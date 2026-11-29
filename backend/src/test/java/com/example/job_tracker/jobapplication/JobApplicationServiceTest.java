package com.example.job_tracker.jobapplication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;

import com.example.job_tracker.common.exceptions.ResourceNotFoundException;
import com.example.job_tracker.company.Company;
import com.example.job_tracker.company.CompanyRepository;
import com.example.job_tracker.contact.ContactRepository;
import com.example.job_tracker.jobapplication.dto.CreateJobApplicationRequest;
import com.example.job_tracker.jobapplication.history.InvalidStatusChangeException;
import com.example.job_tracker.jobapplication.history.StatusHistory;
import com.example.job_tracker.jobapplication.history.StatusHistoryRepository;
import com.example.job_tracker.jobapplication.model.RecruitmentStatus;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class  JobApplicationServiceTest {

    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-10-22T10:00:00Z"), ZoneOffset.UTC);

    @Mock
    private EntityManager entityManager;

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private StatusHistoryRepository statusHistoryRepository;

    @Mock
    private CompanyRepository companyRepository;

    @Mock 
    private ContactRepository contactRepository;
    
    private JobApplicationService service;
    private JobApplication application;

    @BeforeEach
    void setUp() {
        service = new JobApplicationService(applicationRepository, statusHistoryRepository, companyRepository, contactRepository, FIXED_CLOCK, entityManager);
        application = new JobApplication(new Company("Acme"), "Junior Java Developer");
    }

    @Test
    void changeStatusSavesHistoryEntryAndUpdatesCurrentStatus() {
        when(applicationRepository.findById(1L)).thenReturn(Optional.of(application));
        when(statusHistoryRepository.save(any(StatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));

        StatusHistory entry = service.changeStatus(1L, RecruitmentStatus.HR_SCREEN, null, "Call scheduled");

        assertThat(application.getCurrentStatus()).isEqualTo(RecruitmentStatus.HR_SCREEN);
        assertThat(entry.getStatus()).isEqualTo(RecruitmentStatus.HR_SCREEN);
        assertThat(entry.getChangedAt()).isEqualTo(FIXED_CLOCK.instant());
        assertThat(entry.getNote()).isEqualTo("Call scheduled");
        assertThat(entry.getApplication()).isSameAs(application);
    }

    @Test
    void movingToAppliedSetsDateAppliedFromChangedAt() {
        when(applicationRepository.findById(1L)).thenReturn(Optional.of(application));
        when(statusHistoryRepository.save(any(StatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));

        service.changeStatus(1L, RecruitmentStatus.APPLIED, Instant.parse("2026-10-20T08:30:00Z"), null);

        assertThat(application.getDateApplied()).isEqualTo(LocalDate.of(2026, 10, 20));
    }

    @Test
    void movingToAppliedDoesNotOverwriteExistingDateApplied() {
        application.setDateApplied(LocalDate.of(2026, 10, 1));
        when(applicationRepository.findById(1L)).thenReturn(Optional.of(application));
        when(statusHistoryRepository.save(any(StatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));

        service.changeStatus(1L, RecruitmentStatus.APPLIED, null, null);

        assertThat(application.getDateApplied()).isEqualTo(LocalDate.of(2026, 10, 1));
    }

    @Test
    void rejectsStatusChangeFromFinalStatus() {
        application.setCurrentStatus(RecruitmentStatus.REJECTED);
        when(applicationRepository.findById(1L)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.changeStatus(1L, RecruitmentStatus.TECH_INTERVIEW, null, null))
                .isInstanceOf(InvalidStatusChangeException.class);

        verifyNoInteractions(statusHistoryRepository);
        assertThat(application.getCurrentStatus()).isEqualTo(RecruitmentStatus.REJECTED);
    }

    @Test
    void throwsWhenApplicationDoesNotExist() {
        when(applicationRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.changeStatus(99L, RecruitmentStatus.APPLIED, null, null))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void createWritesInitialHistoryEntry() {
        when(applicationRepository.save(application)).thenReturn(application);

        service.create(application);

        ArgumentCaptor<StatusHistory> captor = ArgumentCaptor.forClass(StatusHistory.class);
        verify(statusHistoryRepository).save(captor.capture());
        assertThat(captor.getValue().getStatus()).isEqualTo(RecruitmentStatus.FOUND);
        assertThat(captor.getValue().getChangedAt()).isEqualTo(
                application.getDateFound().atStartOfDay(FIXED_CLOCK.getZone()).toInstant());
        assertThat(captor.getValue().getApplication()).isSameAs(application);
    }

    @Test
    void createWithDateAppliedWritesFoundAndAppliedHistoryEntries() {
        application.setDateFound(LocalDate.of(2026, 10, 20));
        application.setDateApplied(LocalDate.of(2026, 10, 22));
        when(applicationRepository.save(application)).thenReturn(application);

        service.create(application);

        ArgumentCaptor<StatusHistory> captor = ArgumentCaptor.forClass(StatusHistory.class);
        verify(statusHistoryRepository, org.mockito.Mockito.times(2)).save(captor.capture());
        assertThat(captor.getAllValues())
                .extracting(StatusHistory::getStatus)
                .containsExactly(RecruitmentStatus.FOUND, RecruitmentStatus.APPLIED);
        assertThat(application.getCurrentStatus()).isEqualTo(RecruitmentStatus.APPLIED);
    }

    @Test
    void createRequestWithoutDateFoundDefaultsToTodayFromTheClock() {
        // 23:30 UTC on Oct 22 is already Oct 23 in Warsaw: the default must follow the clock zone
        Clock lateEvening = Clock.fixed(Instant.parse("2026-10-22T23:30:00Z"), java.time.ZoneId.of("Europe/Warsaw"));
        service = new JobApplicationService(
                applicationRepository, statusHistoryRepository, companyRepository, contactRepository, lateEvening, entityManager);
        when(companyRepository.findById(1L)).thenReturn(Optional.of(new Company("Acme")));
        when(applicationRepository.save(any(JobApplication.class))).thenAnswer(inv -> inv.getArgument(0));

        JobApplication created = service.create(new CreateJobApplicationRequest(
                1L, null, "Junior Java Developer", null, null, null, null, null, null, null, null, null, null,
                null, null, null, null));

        assertThat(created.getDateFound()).isEqualTo(LocalDate.of(2026, 10, 23));
    }
}
