package com.example.job_tracker.common;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.job_tracker.common.exceptions.AiUnavailableException;
import com.example.job_tracker.common.exceptions.ServiceUnavailableException;
import com.example.job_tracker.common.exceptions.UpstreamServiceException;
import org.junit.jupiter.api.Test;
import org.springframework.http.ProblemDetail;

/**
 * Only problems a client may branch on carry a stable type; the rest have none (read as
 * about:blank, RFC 9457) and are for people to read.
 */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void aMissingAiProviderHasTheAiUnavailableType() {
        ProblemDetail problem = handler.handleAiUnavailable(new AiUnavailableException("not configured"));

        assertThat(problem.getStatus()).isEqualTo(503);
        assertThat(problem.getType()).isEqualTo(ProblemTypes.AI_UNAVAILABLE);
        assertThat(problem.getDetail()).isEqualTo("not configured");
    }

    @Test
    void aFailingAiProviderIsABadGatewayWithoutAType() {
        ProblemDetail problem = handler.handleUpstream(new UpstreamServiceException("AI provider returned HTTP 500"));

        assertThat(problem.getStatus()).isEqualTo(502);
        assertThat(problem.getType()).isNull();
    }

    @Test
    void otherUnavailableServicesKeepTheDefaultType() {
        ProblemDetail problem = handler.handleUnavailable(new ServiceUnavailableException("off"));

        assertThat(problem.getStatus()).isEqualTo(503);
        assertThat(problem.getType()).isNull();
    }
}
