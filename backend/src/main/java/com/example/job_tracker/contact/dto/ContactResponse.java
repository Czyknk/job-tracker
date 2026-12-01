package com.example.job_tracker.contact.dto;


import com.example.job_tracker.contact.Contact;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;
import java.time.Instant;

public record ContactResponse(
        Long id,
        Long companyId,
        String companyName,
        String firstName,
        @Schema(nullable = true) @Nullable String lastName,
        @Schema(nullable = true) @Nullable String position,
        @Schema(nullable = true) @Nullable String email,
        @Schema(nullable = true) @Nullable String phone,
        @Schema(nullable = true) @Nullable String linkedinUrl,
        @Schema(nullable = true) @Nullable String notes,
        Instant createdAt,
        Instant updatedAt) {
    
    public static ContactResponse from(Contact contact) {
        return new ContactResponse(
                contact.getId(),
                contact.getCompany().getId(),
                contact.getCompany().getName(),
                contact.getFirstName(),
                contact.getLastName(),
                contact.getPosition(),
                contact.getEmail(),
                contact.getPhone(),
                contact.getLinkedinUrl(),
                contact.getNotes(),
                contact.getCreatedAt(),
                contact.getUpdatedAt());
    }
}
