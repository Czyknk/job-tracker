package com.example.job_tracker.auth.security;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for security settings, including JWT and admin account details.
 */
@ConfigurationProperties(prefix = "app.security")
public record SecurityProperties(@DefaultValue Jwt jwt, @DefaultValue Admin admin) {

    public record Jwt(
            @Nullable String secret,
            @DefaultValue("job-tracker") String issuer,
            @DefaultValue("15m") Duration accessTokenTtl) {
    }

    /**
     * Data for the first admin account, created on startup when no users exist in the database.
     */
    public record Admin(@Nullable String email, @Nullable String password) {
    }
}
