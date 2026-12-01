package com.example.job_tracker.summary.dto;

import com.example.job_tracker.summary.OfferSummary;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;
import java.time.Instant;

public record OfferSummaryResponse(
        Long id,
        String summaryText,
        Instant generatedAt,
        @Schema(nullable = true) @Nullable String modelUsed,
        @Schema(description = "BCP 47 language tag, e.g. pl or en") String language,
        @Schema(nullable = true, description = "When the text was last edited by hand") @Nullable Instant editedAt,
        @Schema(description = "Chosen as the current summary; at most one per application") boolean pinned) {

    public static OfferSummaryResponse from(OfferSummary summary) {
        return new OfferSummaryResponse(
                summary.getId(), summary.getSummaryText(), summary.getGeneratedAt(), summary.getModelUsed(),
                summary.getLanguage(), summary.getEditedAt(), summary.isPinned());
    }
}
