package com.example.job_tracker.jobapplication;

import java.net.URI;
import java.util.Locale;
import java.util.Optional;

import org.jspecify.annotations.Nullable;

/**
 * Comparison key of an offer URL: the same page reached via another scheme, with or without "www.", with tracking
 * parameters or a trailing slash gives the same key.
 */
final class OfferUrls {

    private OfferUrls() {
    }

    /** "https://www.LinkedIn.com/jobs/view/123/?refId=x" becomes "linkedin.com/jobs/view/123". */
    static Optional<String> key(@Nullable String url) {
        if (url == null || url.isBlank()) {
            return Optional.empty();
        }
        String trimmed = url.trim();
        // A pasted URL without a scheme (pracuj.pl/praca/...) still has a host
        String withScheme = trimmed.contains("://") ? trimmed : "https://" + trimmed;
        try {
            URI uri = URI.create(withScheme);
            String host = uri.getHost();
            if (host == null) {
                return Optional.empty();
            }
            host = host.toLowerCase(Locale.ROOT);
            if (host.startsWith("www.")) {
                host = host.substring(4);
            }
            String path = uri.getPath() == null ? "" : uri.getPath().toLowerCase(Locale.ROOT);
            while (path.endsWith("/")) {
                path = path.substring(0, path.length() - 1);
            }
            return Optional.of(host + path);
        } catch (IllegalArgumentException e) {
            // Not a URL we can read (spaces, odd characters): no URL-based hint for it
            return Optional.empty();
        }
    }
}
