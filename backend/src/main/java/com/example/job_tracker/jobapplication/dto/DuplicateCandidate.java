package com.example.job_tracker.jobapplication.dto;

import com.example.job_tracker.jobapplication.JobApplication;
import com.example.job_tracker.jobapplication.model.RecruitmentStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;

/**
 * An existing application that may be the same offer as the one being added.
 */
public record DuplicateCandidate(
        Long id,
        String position,
        String companyName,
        RecruitmentStatus currentStatus,
        boolean archived,
        LocalDate dateFound,
        @Schema(description = "SAME_URL: the offer URL points to the same page (scheme, www, query and a trailing "
                + "slash ignored). SAME_COMPANY_POSITION: same company and the same position title")
        Reason reason) {

    public enum Reason {
        SAME_URL,
        SAME_COMPANY_POSITION
    }

    public static DuplicateCandidate from(JobApplication application, Reason reason) {
        return new DuplicateCandidate(
                application.getId(),
                application.getPosition(),
                application.getCompany().getName(),
                application.getCurrentStatus(),
                application.isArchived(),
                application.getDateFound(),
                reason);
    }
}
