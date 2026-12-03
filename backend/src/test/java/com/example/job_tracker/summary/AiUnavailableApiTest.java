package com.example.job_tracker.summary;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.job_tracker.TestcontainersConfiguration;
import com.example.job_tracker.common.ProblemTypes;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Without an API key or a server of your own the summary endpoint answers 503 with a stable problem type, so the UI
 * can tell "AI is not set up here" apart from a failing provider. Both are blanked explicitly, so an AI key or base
 * URL in the developer's environment cannot turn this into a real, paid call. The language of the request is checked
 * before that.
 */
@SpringBootTest(properties = {"app.ai.api-key=", "app.ai.base-url="})
@Import(TestcontainersConfiguration.class)
@Transactional
class AiUnavailableApiTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void generatingWithoutAProviderIsAnAiUnavailableProblem() throws Exception {
        long applicationId = createApplicationWithDescription();

        mockMvc.perform(post("/api/applications/{id}/summaries", applicationId))
                .andExpect(status().isServiceUnavailable())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.type").value(ProblemTypes.AI_UNAVAILABLE.toString()))
                .andExpect(jsonPath("$.title").value("AI unavailable"));
    }

    @Test
    void aChosenLanguageIsAcceptedAndAnUnknownOneIsRejectedFirst() throws Exception {
        long applicationId = createApplicationWithDescription();

        mockMvc.perform(post("/api/applications/{id}/summaries", applicationId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"language\":\"en\"}"))
                .andExpect(status().isServiceUnavailable());
        mockMvc.perform(post("/api/applications/{id}/summaries", applicationId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"language\":\"xx\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Unknown language 'xx'")));
    }

    private long createApplicationWithDescription() throws Exception {
        String company = mockMvc.perform(post("/api/companies").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"No AI Co\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long companyId = ((Number) JsonPath.read(company, "$.id")).longValue();

        String application = mockMvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyId\":" + companyId + ",\"position\":\"Java Developer\","
                                + "\"rawDescription\":\"We are looking for a Java developer.\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(application, "$.id")).longValue();
    }
}
