package com.example.job_tracker.summary.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

public record GenerateSummaryRequest(
        @Schema(nullable = true, description = "BCP 47 tag of the summary language, e.g. pl, en or de; "
                + "the server default (app.ai.default-language) when omitted")
        @Size(max = 35) @Nullable String language) {
}
