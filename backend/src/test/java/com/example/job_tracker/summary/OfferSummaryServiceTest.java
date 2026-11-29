package com.example.job_tracker.summary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.job_tracker.ai.LlmClient;
import com.example.job_tracker.company.Company;
import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.JobApplicationRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class OfferSummaryServiceTest {

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private OfferSummaryRepository summaryRepository;

    @Mock
    private LlmClient llmClient;

    @Test
    void thePromptKeepsEnglishTermsAndWrapsTheDescriptionAsData() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-29T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        OfferSummaryService service = new OfferSummaryService(applicationRepository, summaryRepository, llmClient, clock);
        JobApplication application = new JobApplication(new Company("Acme"), "DevOps Engineer");
        application.setRawDescription("You will own our CI/CD pipeline.");
        when(applicationRepository.findById(1L)).thenReturn(Optional.of(application));
        when(llmClient.complete(anyString(), anyString())).thenReturn(new LlmClient.LlmResponse("Rola: ...", "m"));
        when(summaryRepository.save(any(OfferSummary.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.generate(1L);

        ArgumentCaptor<String> system = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> user = ArgumentCaptor.forClass(String.class);
        verify(llmClient).complete(system.capture(), user.capture());
        // "pipeline" once came back as "rurociąg": technical English stays English in the Polish summary
        assertThat(system.getValue())
                .contains("in Polish")
                .contains("pipeline")
                .contains("in their original English form");
        assertThat(user.getValue()).isEqualTo("<job_posting>\nYou will own our CI/CD pipeline.\n</job_posting>");
    }
}
