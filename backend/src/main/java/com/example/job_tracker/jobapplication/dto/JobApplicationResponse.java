package com.example.job_tracker.jobapplication.dto;

import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.model.*;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;

public record JobApplicationResponse(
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
        @Schema(nullable = true) @Nullable String rawDescription,
        @Schema(nullable = true) @Nullable LocalDate deadline,
        LocalDate dateFound,
        @Schema(nullable = true) @Nullable LocalDate dateApplied,
        RecruitmentStatus currentStatus,
        Instant lastStatusChangedAt,
        @Schema(nullable = true) @Nullable String notes,
        boolean archived,
        @Schema(nullable = true) @Nullable Instant nextStepAt,
        @Schema(nullable = true) @Nullable String nextStepNote,
        Long version,
        Instant createdAt,
        Instant updatedAt) {

    // Assumes that company is already loaded (EntityGraph in repository), because open-in-view is disabled.
    public static JobApplicationResponse from(JobApplication application) {
        return new JobApplicationResponse(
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
                application.getRawDescription(),
                application.getDeadline(),
                application.getDateFound(),
                application.getDateApplied(),
                application.getCurrentStatus(),
                application.getLastStatusChangedAt(),
                application.getNotes(),
                application.isArchived(),
                application.getNextStepAt(),
                application.getNextStepNote(),
                application.getVersion(),
                application.getCreatedAt(),
                application.getUpdatedAt());
    }
}
