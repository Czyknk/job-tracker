package com.example.job_tracker.common.exceptions;

/**
 * A feature that is unavailable because it is not configured (mapped to HTTP 503).
 */
public class ServiceUnavailableException extends RuntimeException {

    public ServiceUnavailableException(String message) {
        super(message);
    }
}
