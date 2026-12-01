package com.example.job_tracker.summary;

import com.example.job_tracker.ai.AiProperties;
import com.example.job_tracker.ai.LlmClient;
import com.example.job_tracker.common.exceptions.BadRequestException;
import com.example.job_tracker.common.exceptions.ResourceNotFoundException;
import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.JobApplicationRepository;
import java.time.Clock;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OfferSummaryService {

    private final JobApplicationRepository applicationRepository;
    private final OfferSummaryRepository summaryRepository;
    private final LlmClient llmClient;
    private final AiProperties aiProperties;
    private final Clock clock;

    /**
     * Intentionally without @Transactional: calling an external API takes a long time and should not hold
     * a connection to the database. The read and write have their own, short transactions (on the repository side).
     *
     * @param requestedLanguage BCP 47 tag, or null/blank for {@code app.ai.default-language}
     */
    public OfferSummary generate(Long applicationId, @Nullable String requestedLanguage) {
        // Validated before anything else, so a bad tag never costs an AI call
        SummaryLanguage language = SummaryLanguage.parse(
                requestedLanguage == null || requestedLanguage.isBlank()
                        ? aiProperties.defaultLanguage()
                        : requestedLanguage);
        // With the company: the prompt names it, and the session ends with this call (open-in-view is off)
        JobApplication application = applicationRepository.findWithCompanyById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("JobApplication", applicationId));

        String description = application.getRawDescription();
        if (description == null || description.isBlank()) {
            throw new BadRequestException("The application has no rawDescription to summarize");
        }

        LlmClient.LlmResponse response = llmClient.complete(
                SummaryPrompt.system(language), SummaryPrompt.user(application));

        return summaryRepository.save(
                new OfferSummary(application, response.text(), clock.instant(), response.model(), language.tag()));
    }

    @Transactional(readOnly = true)
    public List<OfferSummary> list(Long applicationId) {
        ensureApplicationExists(applicationId);
        return summaryRepository.findByApplicationIdOrderByGeneratedAtDescIdDesc(applicationId);
    }

    /** The current summary: the pinned one, otherwise the newest. */
    @Transactional(readOnly = true)
    public OfferSummary getLatest(Long applicationId) {
        ensureApplicationExists(applicationId);
        return summaryRepository.findByApplicationIdAndPinnedTrue(applicationId)
                .or(() -> summaryRepository.findFirstByApplicationIdOrderByGeneratedAtDescIdDesc(applicationId))
                .orElseThrow(() -> new ResourceNotFoundException("OfferSummary for application", applicationId));
    }

    @Transactional
    public OfferSummary edit(Long applicationId, Long summaryId, String summaryText) {
        OfferSummary summary = find(applicationId, summaryId);
        summary.edit(summaryText.strip(), clock.instant());
        return summary;
    }

    /** Makes the summary the current one; a previously pinned summary of the same application is unpinned. */
    @Transactional
    public OfferSummary pin(Long applicationId, Long summaryId) {
        OfferSummary summary = find(applicationId, summaryId);
        if (summary.isPinned()) {
            return summary;
        }
        summaryRepository.findByApplicationIdAndPinnedTrue(applicationId).ifPresent(previous -> {
            previous.unpin();
            // The unique index allows one pinned summary per application, so the old pin must go first
            summaryRepository.flush();
        });
        summary.pin();
        return summary;
    }

    /** Without a pinned summary, the newest one is the current one again. */
    @Transactional
    public void unpin(Long applicationId, Long summaryId) {
        find(applicationId, summaryId).unpin();
    }

    @Transactional
    public void delete(Long applicationId, Long summaryId) {
        summaryRepository.delete(find(applicationId, summaryId));
    }

    private OfferSummary find(Long applicationId, Long summaryId) {
        return summaryRepository.findByIdAndApplicationId(summaryId, applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("OfferSummary", summaryId));
    }

    private void ensureApplicationExists(Long applicationId) {
        if (!applicationRepository.existsById(applicationId)) {
            throw new ResourceNotFoundException("JobApplication", applicationId);
        }
    }
}
