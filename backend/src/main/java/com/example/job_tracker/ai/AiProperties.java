package com.example.job_tracker.ai;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for AI integration: Gemini by default (with an API key), or any server that speaks the
 * OpenAI protocol (a base URL, and a key only if that server wants one), such as a local Ollama.
 */
@ConfigurationProperties(prefix = "app.ai")
public record AiProperties(
        // Empty: Gemini's OpenAI-compatible endpoint
        @DefaultValue("") String baseUrl,
        String model,
        @DefaultValue("") String fallbackModel,
        @Nullable String apiKey,
        @DefaultValue("60s") Duration timeout,
        // BCP 47 tag of the summary language when a request does not choose one
        @DefaultValue("pl") String defaultLanguage) {

    public static final String GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";

    public String effectiveBaseUrl() {
        return hasCustomBaseUrl() ? baseUrl : GEMINI_BASE_URL;
    }

    public boolean hasApiKey() {
        return apiKey != null && !apiKey.isBlank();
    }

    /** Gemini needs a key; a server of your own may run without one. */
    public boolean isConfigured() {
        return hasApiKey() || hasCustomBaseUrl();
    }

    private boolean hasCustomBaseUrl() {
        return !baseUrl.isBlank();
    }
}
