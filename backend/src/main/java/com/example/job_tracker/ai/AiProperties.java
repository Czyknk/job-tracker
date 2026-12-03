package com.example.job_tracker.ai;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for AI integration: any server that speaks the OpenAI protocol, hosted or on this
 * computer (such as Ollama). It needs a base URL and a model; the key only if the provider asks for one.
 */
@ConfigurationProperties(prefix = "app.ai")
public record AiProperties(
        @DefaultValue("") String baseUrl,
        @DefaultValue("") String model,
        @DefaultValue("") String fallbackModel,
        @Nullable String apiKey,
        @DefaultValue("60s") Duration timeout,
        // BCP 47 tag of the summary language when a request does not choose one
        @DefaultValue("pl") String defaultLanguage) {

    public boolean hasApiKey() {
        return apiKey != null && !apiKey.isBlank();
    }

    /** Without a base URL and a model there is nothing to call, and the AI features answer 503. */
    public boolean isConfigured() {
        return !baseUrl.isBlank() && !model.isBlank();
    }
}
