package com.example.job_tracker.document;

import com.example.job_tracker.common.BaseEntity;
import com.example.job_tracker.document.enums.DocumentType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/**
 * A document used in applications (CV, cover letter) with its metadata; the file itself is in object storage.
 */
@Entity
@Table(name = "document")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Document extends BaseEntity {

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DocumentType type;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private LocalDate uploadDate;

    // An archived document can no longer be attached to new applications.
    @Column(nullable = false)
    private boolean archived;

    @Column(name = "object_key", unique = true, length = 512)
    private @Nullable String objectKey;

    @Column(name = "content_type")
    private @Nullable String contentType;

    @Column(name = "file_size")
    private @Nullable Long fileSize;

    /** @param uploadDate a date in app.timezone; the service takes "today" from the Clock bean */
    public Document(DocumentType type, String name, LocalDate uploadDate) {
        this.type = type;
        this.name = name;
        this.uploadDate = uploadDate;
    }

    public boolean hasFile() {
        return objectKey != null;
    }
}
