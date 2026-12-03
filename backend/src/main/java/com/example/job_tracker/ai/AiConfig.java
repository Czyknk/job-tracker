package com.example.job_tracker.ai;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;


@Configuration
@EnableConfigurationProperties(AiProperties.class)
public class AiConfig {

    // A dedicated client with its own timeouts, built with RestClient.builder() rather than the injected
    // RestClient.Builder
    @Bean
    public RestClient aiRestClient(AiProperties properties) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.timeout());
        RestClient.Builder builder = RestClient.builder().requestFactory(requestFactory);
        // Without a base URL AI is not configured and the client sends nothing
        if (!properties.baseUrl().isBlank()) {
            builder.baseUrl(properties.baseUrl());
        }
        return builder.build();
    }

    @Bean
    public LlmClient llmClient(RestClient aiRestClient, AiProperties properties) {
        return new OpenAiCompatibleLlmClient(aiRestClient, properties);
    }
}
