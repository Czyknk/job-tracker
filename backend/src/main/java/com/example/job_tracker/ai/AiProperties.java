package com.example.job_tracker.ai;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for AI integration.
 */
@ConfigurationProperties(prefix = "app.ai")
public record AiProperties(
        String baseUrl,
        String model,
        @DefaultValue("") String fallbackModel,
        @Nullable String apiKey,
        @DefaultValue("60s") Duration timeout,
        // BCP 47 tag of the summary language when a request does not choose one
        @DefaultValue("pl") String defaultLanguage) {
}
