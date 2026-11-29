package com.example.job_tracker.common.exceptions;

/**
 * AI features are switched off on this server because no provider is configured. Answered with HTTP 503 and a stable
 * problem type, so clients can show a neutral note instead of an error.
 */
public class AiUnavailableException extends ServiceUnavailableException {

    public AiUnavailableException(String message) {
        super(message);
    }
}
