package com.example.job_tracker.common.exceptions;

/**
 * A failure of an external service, e.g. the language model provider (mapped to HTTP 502).
 * The message reaches the client, so it must not contain secrets.
 */
public class UpstreamServiceException extends RuntimeException {

    public UpstreamServiceException(String message) {
        super(message);
    }
}
