package com.example.job_tracker.common.exceptions;

/**
 * An invalid request detected outside Bean Validation (mapped to HTTP 400).
 */
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
