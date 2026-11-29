package com.example.job_tracker.settings;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Server-side thresholds the UI needs to show the same cues as the filters and the dashboard.
 */
public record SettingsResponse(
        @Schema(description = "An application waiting this many days since its last status change has had "
                + "\"no response\" (same as the list filter staleDays and the dashboard)", example = "14")
        int staleDays,
        @Schema(description = "A deadline within this many days from today is \"soon\"", example = "7")
        int deadlineDays) {
}
