package com.example.job_tracker.jobapplication.dto;

import com.example.job_tracker.jobapplication.model.EmploymentType;
import com.example.job_tracker.jobapplication.model.JobSource;
import com.example.job_tracker.jobapplication.model.SeniorityLevel;
import com.example.job_tracker.jobapplication.model.WorkMode;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import org.jspecify.annotations.Nullable;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Full replacement of editable fields (PUT semantics): omitted optional fields will be cleared.
 * Status is changed via a separate /status endpoint, because each change goes to the history.
 */
public record UpdateJobApplicationRequest(
        @Schema(example = "1")
        @NotNull Long companyId,
        @Schema(example = "Junior Java Developer")
        @NotBlank @Size(max = 255) String position,
        @Size(max = 1000) @Nullable String offerUrl,
        @NotNull JobSource source,
        @Size(max = 255) @Nullable String location,
        @Nullable WorkMode workMode,
        @Nullable EmploymentType employmentType,
        @Nullable SeniorityLevel seniorityLevel,
        @Valid @Nullable SalaryRangeDto salary,
        @Nullable String rawDescription,
        @Nullable LocalDate deadline,
        @Nullable String notes,
        @NotNull Long version,
        @NotNull LocalDate dateFound,
        @Nullable LocalDate dateApplied,
        @Schema(description = "When the next planned step (interview, task, follow-up) happens")
        @Nullable Instant nextStepAt,
        @Schema(description = "Short description of the next step", example = "Technical interview with the team lead")
        @Size(max = 200) @Nullable String nextStepNote) {
}
