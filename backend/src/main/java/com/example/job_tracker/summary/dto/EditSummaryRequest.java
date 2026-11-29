package com.example.job_tracker.summary.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EditSummaryRequest(@NotBlank @Size(max = 20000) String summaryText) {
}
