package com.example.job_tracker.jobapplication.dto;

import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.model.RecruitmentStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;
import java.time.LocalDate;

/** An application a document is attached to, as listed on the document. */
public record DocumentApplicationItem(
        Long id,
        String position,
        String companyName,
        RecruitmentStatus currentStatus,
        boolean archived,
        @Schema(nullable = true, description = "When the application was sent; null if it was not sent yet")
        @Nullable LocalDate dateApplied) {

    /** The company must be loaded. */
    public static DocumentApplicationItem from(JobApplication application) {
        return new DocumentApplicationItem(
                application.getId(),
                application.getPosition(),
                application.getCompany().getName(),
                application.getCurrentStatus(),
                application.isArchived(),
                application.getDateApplied());
    }
}
