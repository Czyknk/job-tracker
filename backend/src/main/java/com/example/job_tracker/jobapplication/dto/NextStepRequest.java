package com.example.job_tracker.jobapplication.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;
import java.time.Instant;

/**
 * Replaces the planned next step of an application; null (or a blank note) clears that part.
 */
public record NextStepRequest(
        @Schema(description = "When the next planned step (interview, task, follow-up) happens; null clears it",
                example = "2026-12-02T09:00:00Z")
        @Nullable Instant nextStepAt,
        @Schema(description = "Short description of the next step; null or blank clears it",
                example = "HR call with Anna")
        @Size(max = 200) @Nullable String nextStepNote) {
}
