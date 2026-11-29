package com.example.job_tracker.common;

import java.net.URI;

/**
 * Stable {@code type} values of ProblemDetail responses that clients may branch on. Every other problem keeps the
 * default {@code about:blank}, and its {@code detail} is meant for people only.
 */
public final class ProblemTypes {

    /** 409: the resource changed since the client read it; reload and try again. */
    public static final URI STALE_VERSION = URI.create("urn:job-tracker:problem:stale-version");

    /** 503: no AI provider is configured on this server, so AI features are off (not a temporary failure). */
    public static final URI AI_UNAVAILABLE = URI.create("urn:job-tracker:problem:ai-unavailable");

    private ProblemTypes() {
    }
}
