package com.example.job_tracker.ai;

/**
 * A thin abstraction over a language model: "send a prompt, get text back".
 * Prompts belong to the business features (e.g. the offer summary), not to the client.
 */
public interface LlmClient {

    LlmResponse complete(String systemPrompt, String userPrompt);

    record LlmResponse(String text, String model) {
    }
}
