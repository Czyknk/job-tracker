package com.example.job_tracker.common.exceptions;

/**
 * A broken business rule or a conflict with the resource's current state (mapped to HTTP 409).
 */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
