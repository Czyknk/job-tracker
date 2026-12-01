package com.example.job_tracker.jobapplication.history.dto;

import com.example.job_tracker.contact.Contact;
import com.example.job_tracker.contact.dto.ContactResponse;
import com.example.job_tracker.jobapplication.history.StatusHistory;
import com.example.job_tracker.jobapplication.model.RecruitmentStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

public record StatusHistoryResponse(Long id, RecruitmentStatus status, Instant changedAt,
                                    @Schema(nullable = true) @Nullable String note, List<ContactResponse> contacts) {
    public static StatusHistoryResponse from(StatusHistory entry) {
        return new StatusHistoryResponse(entry.getId(), entry.getStatus(), entry.getChangedAt(), entry.getNote(),
                entry.getContacts().stream()
                        .sorted(Comparator.comparing(Contact::getFirstName))
                        .map(ContactResponse::from).toList());
    }
}
