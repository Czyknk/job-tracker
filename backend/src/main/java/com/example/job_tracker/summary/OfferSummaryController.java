package com.example.job_tracker.summary;

import com.example.job_tracker.summary.dto.EditSummaryRequest;
import com.example.job_tracker.summary.dto.GenerateSummaryRequest;
import com.example.job_tracker.summary.dto.OfferSummaryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/applications/{applicationId}/summaries")
@RequiredArgsConstructor
@Tag(name = "Offer summaries (AI)")
public class OfferSummaryController {

    private final OfferSummaryService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Generate an AI summary of the application's rawDescription",
            description = "Calls the configured LLM with the posting and the application's tracker fields. The body "
                    + "is optional and may choose the summary language. Every call stores a new version; the "
                    + "current summary is the pinned version, otherwise the newest. 400 = no rawDescription or an "
                    + "unknown language, 502 = provider error "
                    + "(e.g. rate limit), 503 with type urn:job-tracker:problem:ai-unavailable = no provider "
                    + "configured (missing API key).")
    public OfferSummaryResponse generate(@PathVariable Long applicationId,
                                         @Valid @RequestBody(required = false)
                                         @Nullable GenerateSummaryRequest request) {
        String language = request == null ? null : request.language();
        return OfferSummaryResponse.from(service.generate(applicationId, language));
    }

    @GetMapping
    @Operation(summary = "List all summary versions of an application, newest first")
    public List<OfferSummaryResponse> list(@PathVariable Long applicationId) {
        return service.list(applicationId).stream().map(OfferSummaryResponse::from).toList();
    }

    @GetMapping("/latest")
    @Operation(summary = "Get the current summary: the pinned version, otherwise the newest (404 if there is none)")
    public OfferSummaryResponse latest(@PathVariable Long applicationId) {
        return OfferSummaryResponse.from(service.getLatest(applicationId));
    }

    @PutMapping("/{summaryId}")
    @Operation(summary = "Replace the text of a summary version", description = "Sets editedAt when the text changes.")
    public OfferSummaryResponse edit(@PathVariable Long applicationId, @PathVariable Long summaryId,
                                     @Valid @RequestBody EditSummaryRequest request) {
        return OfferSummaryResponse.from(service.edit(applicationId, summaryId, request.summaryText()));
    }

    @PutMapping("/{summaryId}/pin")
    @Operation(summary = "Pin a version as the current summary",
            description = "Unpins the previously pinned version of the same application.")
    public OfferSummaryResponse pin(@PathVariable Long applicationId, @PathVariable Long summaryId) {
        return OfferSummaryResponse.from(service.pin(applicationId, summaryId));
    }

    @DeleteMapping("/{summaryId}/pin")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Unpin a version, so the newest one is the current summary again")
    public void unpin(@PathVariable Long applicationId, @PathVariable Long summaryId) {
        service.unpin(applicationId, summaryId);
    }

    @DeleteMapping("/{summaryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a summary version",
            description = "Deleting the pinned version leaves none pinned, so the newest one becomes current.")
    public void delete(@PathVariable Long applicationId, @PathVariable Long summaryId) {
        service.delete(applicationId, summaryId);
    }
}
