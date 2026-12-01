package com.example.job_tracker.jobapplication.dto;

import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

/**
 * Replaces the notes of an application; null or blank clears them.
 */
public record NotesRequest(@Size(max = 20000) @Nullable String notes) {
}
