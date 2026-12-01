package com.example.job_tracker.jobapplication.dto;

import com.example.job_tracker.jobapplication.model.EmploymentType;
import com.example.job_tracker.jobapplication.model.JobSource;
import com.example.job_tracker.jobapplication.model.SeniorityLevel;
import com.example.job_tracker.jobapplication.model.WorkMode;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import org.jspecify.annotations.Nullable;
import java.time.Instant;
import java.time.LocalDate;

/**
 * A new application. The company is given either by companyId (an existing company) or by companyName (an existing
 * company with that name, case-insensitive, or a new one): exactly one of the two.
 */
public record CreateJobApplicationRequest(
        @Schema(description = "Id of an existing company; give this or companyName", example = "1")
        @Nullable Long companyId,
        @Schema(description = "Company name instead of companyId: an existing company with this name (ignoring case) "
                + "is used, otherwise it is created together with the application", example = "Acme")
        @Size(max = 255) @Nullable String companyName,
        @Schema(example = "Junior Java Developer")
        @NotBlank @Size(max = 255) String position,
        @Size(max = 1000) @Nullable String offerUrl,
        @Schema(description = "Defaults to OTHER when omitted")
        @Nullable JobSource source,
        @Size(max = 255) @Nullable String location,
        @Nullable WorkMode workMode,
        @Nullable EmploymentType employmentType,
        @Nullable SeniorityLevel seniorityLevel,
        @Valid @Nullable SalaryRangeDto salary,
        @Schema(description = "Full pasted job description")
        @Nullable String rawDescription,
        @Nullable LocalDate deadline,
        @Nullable String notes,
        @Schema(description = "Defaults to today (in the application time zone) when omitted")
        @Nullable LocalDate dateFound,
        @Nullable LocalDate dateApplied,
        @Schema(description = "When the next planned step (interview, task, follow-up) happens")
        @Nullable Instant nextStepAt,
        @Schema(description = "Short description of the next step", example = "Technical interview with the team lead")
        @Size(max = 200) @Nullable String nextStepNote) {
}
