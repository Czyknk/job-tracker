package com.example.job_tracker.common.exceptions;

/**
 * The client sent an outdated {@code version} (optimistic locking): someone else changed the resource since it was
 * read. Still a 409 like any conflict, but with its own problem type, so clients can offer "reload" instead of
 * showing a business-rule message.
 */
public class StaleVersionException extends ConflictException {

    public StaleVersionException(String message) {
        super(message);
    }
}
