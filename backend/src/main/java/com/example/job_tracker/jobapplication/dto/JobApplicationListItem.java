package com.example.job_tracker.jobapplication.dto;

import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.model.*;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Lean representation used in lists: no description and no notes (both can be large).
 * Use the detail endpoint to get the full application.
 */
public record JobApplicationListItem(
        Long id,
        Long companyId,
        String companyName,
        String position,
        @Schema(nullable = true) @Nullable String offerUrl,
        JobSource source,
        @Schema(nullable = true) @Nullable String location,
        @Schema(nullable = true) @Nullable WorkMode workMode,
        @Schema(nullable = true) @Nullable EmploymentType employmentType,
        @Schema(nullable = true) @Nullable SeniorityLevel seniorityLevel,
        @Schema(nullable = true) @Nullable SalaryRangeDto salary,
        @Schema(nullable = true) @Nullable LocalDate deadline,
        LocalDate dateFound,
        @Schema(nullable = true) @Nullable LocalDate dateApplied,
        RecruitmentStatus currentStatus,
        Instant lastStatusChangedAt,
        boolean archived,
        @Schema(nullable = true) @Nullable Instant nextStepAt,
        @Schema(nullable = true) @Nullable String nextStepNote,
        Long version,
        Instant createdAt,
        Instant updatedAt) {

    // Expects the company to be loaded already (entity graph), because open-in-view is disabled.
    public static JobApplicationListItem from(JobApplication application) {
        return new JobApplicationListItem(
                application.getId(),
                application.getCompany().getId(),
                application.getCompany().getName(),
                application.getPosition(),
                application.getOfferUrl(),
                application.getSource(),
                application.getLocation(),
                application.getWorkMode(),
                application.getEmploymentType(),
                application.getSeniorityLevel(),
                SalaryRangeDto.from(application.getSalary()),
                application.getDeadline(),
                application.getDateFound(),
                application.getDateApplied(),
                application.getCurrentStatus(),
                application.getLastStatusChangedAt(),
                application.isArchived(),
                application.getNextStepAt(),
                application.getNextStepNote(),
                application.getVersion(),
                application.getCreatedAt(),
                application.getUpdatedAt());
    }
}
