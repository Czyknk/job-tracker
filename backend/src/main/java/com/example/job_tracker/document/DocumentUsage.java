package com.example.job_tracker.document;

import java.time.LocalDate;

/**
 * Where a document went: the number of applications it is attached to (archived ones included) and the latest
 * date one of them was sent.
 */
public record DocumentUsage(long applicationCount, LocalDate lastSentOn) {

    public static final DocumentUsage NONE = new DocumentUsage(0, null);
}
