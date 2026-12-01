package com.example.job_tracker.company.dto;

import com.example.job_tracker.company.Company;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

import java.time.Instant;

public record CompanyResponse(
        Long id,
        String name,
        @Schema(nullable = true) @Nullable String industry,
        @Schema(nullable = true) @Nullable String website,
        @Schema(nullable = true) @Nullable String notes,
        Instant createdAt,
        Instant updatedAt) {

    public static CompanyResponse from(Company company) {
        return new CompanyResponse(
                company.getId(),
                company.getName(),
                company.getIndustry(),
                company.getWebsite(),
                company.getNotes(),
                company.getCreatedAt(),
                company.getUpdatedAt());
    }
}