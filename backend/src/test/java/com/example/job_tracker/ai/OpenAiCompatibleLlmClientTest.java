package com.example.job_tracker.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.endsWith;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.headerDoesNotExist;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withBadRequest;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServiceUnavailable;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.example.job_tracker.common.exceptions.AiUnavailableException;
import com.example.job_tracker.common.exceptions.UpstreamServiceException;
import java.net.SocketTimeoutException;
import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Fallback rules of the AI client: the second model is tried after HTTP 429/5xx and after a timeout or a
 * connection error, not after other client errors. Also when the client counts as configured, when it sends the
 * key, and what it keeps of the answer.
 */
class OpenAiCompatibleLlmClientTest {

    private static final String ANSWER = """
            {"model":"%s","choices":[{"message":{"role":"assistant","content":"  Rola: tester  "}}]}""";

    private MockRestServiceServer server;

    private OpenAiCompatibleLlmClient client(String fallbackModel) {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://ai.example/v1");
        server = MockRestServiceServer.bindTo(builder).build();
        AiProperties properties = new AiProperties(
                "https://ai.example/v1", "primary-model", fallbackModel, "test-key", Duration.ofSeconds(60), "pl");
        return new OpenAiCompatibleLlmClient(builder.build(), properties);
    }

    private OpenAiCompatibleLlmClient client(String baseUrl, @Nullable String apiKey) {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://ai.example/v1");
        server = MockRestServiceServer.bindTo(builder).build();
        AiProperties properties = new AiProperties(
                baseUrl, "primary-model", "", apiKey, Duration.ofSeconds(60), "pl");
        return new OpenAiCompatibleLlmClient(builder.build(), properties);
    }

    @Test
    void withNeitherAKeyNorABaseUrlAiIsUnavailableAndNothingIsSent() {
        OpenAiCompatibleLlmClient client = client("", " ");

        assertThatThrownBy(() -> client.complete("system", "user")).isInstanceOf(AiUnavailableException.class);
        server.verify();
    }

    @Test
    void theKeyIsSentAsABearerToken() {
        OpenAiCompatibleLlmClient client = client("", "test-key");
        server.expect(requestTo(endsWith("/chat/completions")))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-key"))
                .andRespond(withSuccess(ANSWER.formatted("primary-model"), MediaType.APPLICATION_JSON));

        client.complete("system", "user");
        server.verify();
    }

    @Test
    void aServerOfYourOwnWorksWithoutAKeyAndGetsNoAuthorizationHeader() {
        OpenAiCompatibleLlmClient client = client("http://localhost:11434/v1", null);
        server.expect(requestTo(endsWith("/chat/completions")))
                .andExpect(headerDoesNotExist(HttpHeaders.AUTHORIZATION))
                .andRespond(withSuccess(ANSWER.formatted("primary-model"), MediaType.APPLICATION_JSON));

        assertThat(client.complete("system", "user").text()).isEqualTo("Rola: tester");
        server.verify();
    }

    @Test
    void theThinkingOfAReasoningModelIsLeftOut() {
        OpenAiCompatibleLlmClient client = client("");
        server.expect(requestTo(endsWith("/chat/completions")))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"<think>\\nThe offer says...\\n</think>\\n\\nRola: tester"}}]}""",
                        MediaType.APPLICATION_JSON));

        assertThat(client.complete("system", "user").text()).isEqualTo("Rola: tester");
        server.verify();
    }

    @Test
    void anAnswerOfOnlyThinkingCountsAsEmpty() {
        OpenAiCompatibleLlmClient client = client("");
        server.expect(requestTo(endsWith("/chat/completions")))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"<think>Hmm.</think>"}}]}""", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.complete("system", "user"))
                .isInstanceOf(UpstreamServiceException.class)
                .hasMessage("AI provider returned an empty response");
        server.verify();
    }

    @Test
    void anEmptyBaseUrlMeansGemini() {
        AiProperties gemini = new AiProperties("", "m", "", "key", Duration.ofSeconds(60), "pl");
        AiProperties own = new AiProperties("http://localhost:11434/v1", "m", "", null, Duration.ofSeconds(60), "pl");

        assertThat(gemini.effectiveBaseUrl()).isEqualTo(AiProperties.GEMINI_BASE_URL);
        assertThat(own.effectiveBaseUrl()).isEqualTo("http://localhost:11434/v1");
        assertThat(own.isConfigured()).isTrue();
    }

    @Test
    void aTimeoutOfThePrimaryModelFallsBackToTheSecondOne() {
        OpenAiCompatibleLlmClient client = client("fallback-model");
        server.expect(requestTo(endsWith("/chat/completions")))
                .andExpect(jsonPath("$.model").value("primary-model"))
                .andRespond(withException(new SocketTimeoutException("Read timed out")));
        server.expect(requestTo(endsWith("/chat/completions")))
                .andExpect(jsonPath("$.model").value("fallback-model"))
                .andRespond(withSuccess(ANSWER.formatted("fallback-model"), MediaType.APPLICATION_JSON));

        LlmClient.LlmResponse response = client.complete("system", "user");

        assertThat(response.text()).isEqualTo("Rola: tester");
        assertThat(response.model()).isEqualTo("fallback-model");
        server.verify();
    }

    @Test
    void aTimeoutWithoutAFallbackModelIsReportedAsUnreachable() {
        OpenAiCompatibleLlmClient client = client("");
        server.expect(requestTo(endsWith("/chat/completions")))
                .andRespond(withException(new SocketTimeoutException("Read timed out")));

        assertThatThrownBy(() -> client.complete("system", "user"))
                .isInstanceOf(UpstreamServiceException.class)
                .hasMessage("AI provider is unreachable or timed out");
        server.verify();
    }

    @Test
    void whenBothModelsTimeOutTheCallFails() {
        OpenAiCompatibleLlmClient client = client("fallback-model");
        server.expect(requestTo(endsWith("/chat/completions")))
                .andRespond(withException(new SocketTimeoutException("Read timed out")));
        server.expect(requestTo(endsWith("/chat/completions")))
                .andRespond(withException(new SocketTimeoutException("Read timed out")));

        assertThatThrownBy(() -> client.complete("system", "user"))
                .isInstanceOf(UpstreamServiceException.class)
                .hasMessage("AI provider is unreachable or timed out");
        server.verify();
    }

    @Test
    void aServerErrorStillFallsBack() {
        OpenAiCompatibleLlmClient client = client("fallback-model");
        server.expect(requestTo(endsWith("/chat/completions"))).andRespond(withServiceUnavailable());
        server.expect(requestTo(endsWith("/chat/completions")))
                .andExpect(jsonPath("$.model").value("fallback-model"))
                .andRespond(withSuccess(ANSWER.formatted("fallback-model"), MediaType.APPLICATION_JSON));

        assertThat(client.complete("system", "user").model()).isEqualTo("fallback-model");
        server.verify();
    }

    @Test
    void aBadRequestDoesNotFallBack() {
        OpenAiCompatibleLlmClient client = client("fallback-model");
        server.expect(requestTo(endsWith("/chat/completions"))).andRespond(withBadRequest());

        // The same request would be just as wrong for the other model
        assertThatThrownBy(() -> client.complete("system", "user"))
                .isInstanceOf(UpstreamServiceException.class)
                .hasMessage("AI provider returned HTTP 400");
        server.verify();
    }
}
