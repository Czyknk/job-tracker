package com.example.job_tracker.summary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.example.job_tracker.ai.AiProperties;
import com.example.job_tracker.ai.LlmClient;
import com.example.job_tracker.common.exceptions.BadRequestException;
import com.example.job_tracker.company.Company;
import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.JobApplicationRepository;
import com.example.job_tracker.jobapplication.SalaryRange;
import com.example.job_tracker.jobapplication.model.EmploymentType;
import com.example.job_tracker.jobapplication.model.SalaryBasis;
import com.example.job_tracker.jobapplication.model.SalaryPeriod;
import com.example.job_tracker.jobapplication.model.SeniorityLevel;
import com.example.job_tracker.jobapplication.model.WorkMode;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * What the model is asked: the language and its section labels, the English-terms rule, and the tracker facts next
 * to the posting.
 */
@ExtendWith(MockitoExtension.class)
class OfferSummaryServiceTest {

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private OfferSummaryRepository summaryRepository;

    @Mock
    private LlmClient llmClient;

    private OfferSummaryService service;

    private JobApplication application;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-29T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        AiProperties properties = new AiProperties(
                "https://ai.example/v1", "model", "", "key", Duration.ofSeconds(60), "pl");
        service = new OfferSummaryService(applicationRepository, summaryRepository, llmClient, properties, clock);
        application = new JobApplication(new Company("Acme"), "DevOps Engineer");
        application.setRawDescription("You will own our CI/CD pipeline.");
    }

    @Test
    void theDefaultLanguageIsPolishWithPolishLabelsAndEnglishTerms() {
        OfferSummary summary = generate(null);

        String system = systemPrompt();
        // "pipeline" once came back as "rurociąg": technical English stays English in the Polish summary
        assertThat(system)
                .contains("Write the summary in Polish")
                .contains("pipeline")
                .contains("in their original English form")
                .contains("Rola:", "Wymagania:", "Technologie:", "Warunki:");
        assertThat(summary.getLanguage()).isEqualTo("pl");
    }

    @Test
    void englishGetsEnglishLabels() {
        OfferSummary summary = generate("en");

        assertThat(systemPrompt())
                .contains("Write the summary in English")
                .contains("Role:", "Requirements:", "Technologies:", "Conditions:")
                .doesNotContain("Rola:");
        assertThat(summary.getLanguage()).isEqualTo("en");
    }

    @Test
    void anotherLanguageIsNormalizedAndGetsTranslatedLabels() {
        OfferSummary summary = generate("PT-br");

        assertThat(systemPrompt())
                .contains("Write the summary in Portuguese (Brazil)")
                .contains("\"Role\" translated into Portuguese (Brazil):");
        assertThat(summary.getLanguage()).isEqualTo("pt-BR");
    }

    @ParameterizedTest
    @ValueSource(strings = {"xx", "not a language", "1234", "-en"})
    void anUnknownLanguageIsRejectedBeforeAnyLookupOrAiCall(String language) {
        assertThatThrownBy(() -> service.generate(1L, language)).isInstanceOf(BadRequestException.class);

        verifyNoInteractions(applicationRepository, llmClient);
    }

    @Test
    void trackerFactsPrecedeThePostingAsData() {
        application.setLocation("Warsaw");
        application.setWorkMode(WorkMode.HYBRID);
        application.setEmploymentType(EmploymentType.B2B);
        application.setSeniorityLevel(SeniorityLevel.MID);
        application.setSalary(new SalaryRange(
                new BigDecimal("12000.00"), new BigDecimal("15000"), "PLN", SalaryPeriod.MONTH, SalaryBasis.GROSS));

        generate(null);

        assertThat(userPrompt()).isEqualTo("""
                <tracker_facts>
                Company: Acme
                Position: DevOps Engineer
                Location: Warsaw
                Work mode: hybrid
                Employment: B2B contract
                Seniority: mid
                Salary: 12000-15000 PLN per month, gross
                </tracker_facts>
                <job_posting>
                You will own our CI/CD pipeline.
                </job_posting>""");
        assertThat(systemPrompt()).contains("the posting wins");
    }

    @Test
    void unknownTrackerFieldsAreLeftOut() {
        application.setEmploymentType(EmploymentType.OTHER);
        application.setSalary(new SalaryRange(null, new BigDecimal("90"), "EUR", SalaryPeriod.HOUR, null));

        generate(null);

        assertThat(userPrompt()).startsWith("""
                <tracker_facts>
                Company: Acme
                Position: DevOps Engineer
                Salary: up to 90 EUR per hour
                </tracker_facts>
                """);
    }

    private OfferSummary generate(String language) {
        when(applicationRepository.findWithCompanyById(1L)).thenReturn(Optional.of(application));
        when(llmClient.complete(anyString(), anyString())).thenReturn(new LlmClient.LlmResponse("Rola: ...", "m"));
        when(summaryRepository.save(any(OfferSummary.class))).thenAnswer(invocation -> invocation.getArgument(0));
        return service.generate(1L, language);
    }

    private String systemPrompt() {
        ArgumentCaptor<String> system = ArgumentCaptor.forClass(String.class);
        verify(llmClient).complete(system.capture(), anyString());
        return system.getValue();
    }

    private String userPrompt() {
        ArgumentCaptor<String> user = ArgumentCaptor.forClass(String.class);
        verify(llmClient).complete(anyString(), user.capture());
        return user.getValue();
    }
}
