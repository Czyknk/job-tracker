package com.example.job_tracker.ai;

import com.example.job_tracker.common.exceptions.AiUnavailableException;
import com.example.job_tracker.common.exceptions.UpstreamServiceException;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.http.MediaType;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Client of an OpenAI-format /chat/completions endpoint. Works with Gemini (its compatibility layer),
 * Ollama, LM Studio, llama.cpp, Groq and OpenRouter: only the base URL, the model and the key in the configuration
 * change. The key is sent only when one is configured, since a local server usually needs none.
 */
@Slf4j
public class OpenAiCompatibleLlmClient implements LlmClient {

    private static final Pattern THINKING = Pattern.compile("<think>.*?</think>", Pattern.DOTALL);

    private final RestClient restClient;
    private final AiProperties properties;

    public OpenAiCompatibleLlmClient(RestClient restClient, AiProperties properties) {
        this.restClient = restClient;
        this.properties = properties;
    }

    @Override
    public LlmResponse complete(String systemPrompt, String userPrompt) {
        if (!properties.isConfigured()) {
            throw new AiUnavailableException("AI provider is not configured: set AI_API_KEY for Gemini, "
                    + "or AI_BASE_URL for a server of your own (app.ai.api-key, app.ai.base-url)");
        }

        List<ChatMessage> messages = List.of(
                new ChatMessage("system", systemPrompt), new ChatMessage("user", userPrompt));
        try {
            return completeWithModel(properties.model(), messages);
        } catch (RestClientResponseException e) {
            int status = e.getStatusCode().value();
            log.warn("AI provider responded with HTTP {}: {}", status, e.getResponseBodyAsString());
            if (!isRetryable(status) || !hasFallback()) {
                throw upstreamException(status);
            }
            log.info("Primary AI model {} failed with HTTP {}; trying fallback model {}",
                    properties.model(), status, properties.fallbackModel());
        } catch (ResourceAccessException e) {
            // A timeout (a slow answer, e.g. a model thinking for long) or no connection: the lighter fallback
            // model usually answers in time
            log.warn("AI model {} did not answer: {}", properties.model(), e.getMessage());
            if (!hasFallback()) {
                throw unreachable();
            }
            log.info("Trying fallback model {} after a timeout or connection error", properties.fallbackModel());
        } catch (RestClientException e) {
            log.warn("AI provider call failed", e);
            throw unreachable();
        }
        return completeWithFallback(messages);
    }

    private LlmResponse completeWithFallback(List<ChatMessage> messages) {
        try {
            return completeWithModel(properties.fallbackModel(), messages);
        } catch (RestClientResponseException e) {
            int status = e.getStatusCode().value();
            log.warn("Fallback AI model {} responded with HTTP {}: {}",
                    properties.fallbackModel(), status, e.getResponseBodyAsString());
            throw upstreamException(status);
        } catch (RestClientException e) {
            log.warn("Fallback AI model {} failed: {}", properties.fallbackModel(), e.getMessage());
            throw unreachable();
        }
    }

    private static UpstreamServiceException unreachable() {
        return new UpstreamServiceException("AI provider is unreachable or timed out");
    }

    private LlmResponse completeWithModel(String model, List<ChatMessage> messages) {
        ChatResponse response = restClient.post()
                .uri("/chat/completions")
                .headers(headers -> {
                    String apiKey = properties.apiKey();
                    if (apiKey != null && !apiKey.isBlank()) {
                        headers.setBearerAuth(apiKey);
                    }
                })
                .contentType(MediaType.APPLICATION_JSON)
                .body(new ChatRequest(model, messages, 0.2))
                .retrieve()
                .body(ChatResponse.class);
        if (response == null) {
            throw new UpstreamServiceException("AI provider returned an empty response");
        }
        String text = extractText(response);
        String reportedModel = response.model();
        String responseModel = reportedModel != null && !reportedModel.isBlank() ? reportedModel : model;
        return new LlmResponse(text, responseModel);
    }

    private boolean hasFallback() {
        return !properties.fallbackModel().isBlank() && !properties.fallbackModel().equals(properties.model());
    }

    private static boolean isRetryable(int status) {
        return status == 429 || status >= 500;
    }

    private static UpstreamServiceException upstreamException(int status) {
        String hint = status == 429 ? " (rate limit reached, try again later)" : "";
        return new UpstreamServiceException("AI provider returned HTTP " + status + hint);
    }

    private static String extractText(ChatResponse response) {
        List<Choice> choices = response.choices();
        ChatMessage message = choices == null || choices.isEmpty() ? null : choices.getFirst().message();
        String content = message == null ? null : message.content();
        // Reasoning models (Qwen3, DeepSeek-R1) served locally may put their thinking in the answer itself
        String answer = content == null ? "" : THINKING.matcher(content).replaceAll("").trim();
        if (answer.isEmpty()) {
            throw new UpstreamServiceException("AI provider returned an empty response");
        }
        return answer;
    }

    record ChatRequest(String model, List<ChatMessage> messages, double temperature) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record ChatMessage(String role, @Nullable String content) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Choice(@Nullable ChatMessage message) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record ChatResponse(@Nullable String model, @Nullable List<Choice> choices) {
    }
}
