package com.example.job_tracker.summary;

import com.example.job_tracker.common.BaseEntity;
import com.example.job_tracker.jobapplication.JobApplication;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/**
 * One version of an AI summary of an application's posting. Every generation adds a version; the user may edit its
 * text, pin one version as the current summary (at most one per application) and delete versions. Without a pinned
 * one, the newest version is the current one.
 */
@Entity
@Table(name = "offer_summary")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OfferSummary extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private JobApplication application;

    @Column(nullable = false, columnDefinition = "text")
    private String summaryText;

    @Column(nullable = false)
    private Instant generatedAt;

    @Column(length = 100)
    private @Nullable String modelUsed;

    /** BCP 47 tag of the language the summary is written in, e.g. "pl" or "en". */
    @Column(nullable = false, length = 35)
    private String language;

    /** When the user last changed the text; null for an untouched AI output. */
    private @Nullable Instant editedAt;

    @Column(nullable = false)
    private boolean pinned;

    public OfferSummary(JobApplication application, String summaryText, Instant generatedAt,
                        @Nullable String modelUsed, String language) {
        this.application = application;
        this.summaryText = summaryText;
        this.generatedAt = generatedAt;
        this.modelUsed = modelUsed;
        this.language = language;
    }

    /** Replaces the text with the user's version; an unchanged text keeps the summary untouched. */
    public void edit(String summaryText, Instant editedAt) {
        if (summaryText.equals(this.summaryText)) {
            return;
        }
        this.summaryText = summaryText;
        this.editedAt = editedAt;
    }

    void pin() {
        this.pinned = true;
    }

    void unpin() {
        this.pinned = false;
    }
}
