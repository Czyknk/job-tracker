package com.example.job_tracker.document.dto;

import com.example.job_tracker.document.Document;
import com.example.job_tracker.document.DocumentUsage;
import com.example.job_tracker.document.enums.DocumentType;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;

public record DocumentResponse(
        Long id,
        DocumentType type,
        String name,
        LocalDate uploadDate,
        boolean archived,
        boolean hasFile,
        @Schema(nullable = true) @Nullable String contentType,
        @Schema(nullable = true) @Nullable Long fileSize,
        Instant createdAt,
        Instant updatedAt,
        @Schema(description = "Number of applications the document is attached to, archived ones included")
        long applicationCount,
        @Schema(nullable = true, description = "Latest dateApplied among those applications; null if none was sent")
        @Nullable LocalDate lastSentOn) {

    public static DocumentResponse from(Document document, DocumentUsage usage) {
        return new DocumentResponse(
                document.getId(),
                document.getType(),
                document.getName(),
                document.getUploadDate(),
                document.isArchived(),
                document.hasFile(),
                document.getContentType(),
                document.getFileSize(),
                document.getCreatedAt(),
                document.getUpdatedAt(),
                usage.applicationCount(),
                usage.lastSentOn());
    }
}
