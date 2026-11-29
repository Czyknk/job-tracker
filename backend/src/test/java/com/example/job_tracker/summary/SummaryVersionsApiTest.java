package com.example.job_tracker.summary;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.job_tracker.TestcontainersConfiguration;
import com.example.job_tracker.jobapplication.JobApplicationRepository;
import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Summary versions: edit, pin (one per application), unpin and delete. Summaries are stored directly, because
 * generating them would call the AI provider.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class SummaryVersionsApiTest {

    private static final String SUMMARIES = "/api/applications/{applicationId}/summaries";
    private static final String SUMMARY = SUMMARIES + "/{summaryId}";
    private static final String PIN = SUMMARY + "/pin";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JobApplicationRepository applicationRepository;

    @Autowired
    private OfferSummaryRepository summaryRepository;

    @Autowired
    private EntityManager entityManager;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void versionsAreListedNewestFirstAndTheNewestIsCurrent() throws Exception {
        long applicationId = createApplication("List Co");
        long older = storeSummary(applicationId, "Older", "2026-11-01T10:00:00Z");
        long newer = storeSummary(applicationId, "Newer", "2026-11-02T10:00:00Z");

        mockMvc.perform(get(SUMMARIES, applicationId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value(newer))
                .andExpect(jsonPath("$[0].language").value("pl"))
                .andExpect(jsonPath("$[0].pinned").value(false))
                .andExpect(jsonPath("$[0].editedAt").value(nullValue()))
                .andExpect(jsonPath("$[1].id").value(older));
        mockMvc.perform(get(SUMMARIES + "/latest", applicationId))
                .andExpect(jsonPath("$.id").value(newer));
    }

    @Test
    void editingReplacesTheTextAndMarksTheVersionAsEdited() throws Exception {
        long applicationId = createApplication("Edit Co");
        long summaryId = storeSummary(applicationId, "Rola: tester", "2026-11-01T10:00:00Z");

        mockMvc.perform(put(SUMMARY, applicationId, summaryId).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"summaryText\":\"Rola: tester\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.editedAt").value(nullValue()));

        mockMvc.perform(put(SUMMARY, applicationId, summaryId).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"summaryText\":\"  Rola: QA engineer  \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summaryText").value("Rola: QA engineer"))
                .andExpect(jsonPath("$.editedAt").isNotEmpty());

        mockMvc.perform(put(SUMMARY, applicationId, summaryId).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"summaryText\":\"   \"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void pinningSwitchesTheCurrentVersionAndUnpinningFallsBackToTheNewest() throws Exception {
        long applicationId = createApplication("Pin Co");
        long older = storeSummary(applicationId, "Older", "2026-11-01T10:00:00Z");
        long newer = storeSummary(applicationId, "Newer", "2026-11-02T10:00:00Z");

        mockMvc.perform(put(PIN, applicationId, older))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pinned").value(true));
        flushAndClear();
        mockMvc.perform(get(SUMMARIES + "/latest", applicationId)).andExpect(jsonPath("$.id").value(older));

        mockMvc.perform(put(PIN, applicationId, newer)).andExpect(status().isOk());
        flushAndClear();
        mockMvc.perform(get(SUMMARIES, applicationId))
                .andExpect(jsonPath("$[0].pinned").value(true))
                .andExpect(jsonPath("$[1].pinned").value(false));

        mockMvc.perform(put(PIN, applicationId, older)).andExpect(status().isOk());
        mockMvc.perform(delete(PIN, applicationId, older)).andExpect(status().isNoContent());
        flushAndClear();
        mockMvc.perform(get(SUMMARIES, applicationId))
                .andExpect(jsonPath("$[0].pinned").value(false))
                .andExpect(jsonPath("$[1].pinned").value(false));
        mockMvc.perform(get(SUMMARIES + "/latest", applicationId)).andExpect(jsonPath("$.id").value(newer));
    }

    @Test
    void deletingThePinnedVersionMakesTheNewestCurrent() throws Exception {
        long applicationId = createApplication("Delete Co");
        long older = storeSummary(applicationId, "Older", "2026-11-01T10:00:00Z");
        long newer = storeSummary(applicationId, "Newer", "2026-11-02T10:00:00Z");
        mockMvc.perform(put(PIN, applicationId, older)).andExpect(status().isOk());

        mockMvc.perform(delete(SUMMARY, applicationId, older)).andExpect(status().isNoContent());
        flushAndClear();

        mockMvc.perform(get(SUMMARIES, applicationId)).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get(SUMMARIES + "/latest", applicationId)).andExpect(jsonPath("$.id").value(newer));
        mockMvc.perform(delete(SUMMARY, applicationId, older)).andExpect(status().isNotFound());
    }

    @Test
    void aSummaryIsOnlyReachableThroughItsOwnApplication() throws Exception {
        long owner = createApplication("Owner Co");
        long other = createApplication("Other Co");
        long summaryId = storeSummary(owner, "Owned", "2026-11-01T10:00:00Z");

        mockMvc.perform(put(SUMMARY, other, summaryId).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"summaryText\":\"Hijacked\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(put(PIN, other, summaryId)).andExpect(status().isNotFound());
        mockMvc.perform(delete(PIN, other, summaryId)).andExpect(status().isNotFound());
        mockMvc.perform(delete(SUMMARY, other, summaryId)).andExpect(status().isNotFound());
    }

    @Test
    void theDatabaseAllowsOnePinnedSummaryPerApplication() throws Exception {
        long applicationId = createApplication("Index Co");
        OfferSummary first = summary(applicationId, "First", "2026-11-01T10:00:00Z");
        OfferSummary second = summary(applicationId, "Second", "2026-11-02T10:00:00Z");
        first.pin();
        second.pin();
        summaryRepository.saveAndFlush(first);

        assertThatThrownBy(() -> summaryRepository.saveAndFlush(second))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    private long storeSummary(long applicationId, String text, String generatedAt) {
        return summaryRepository.saveAndFlush(summary(applicationId, text, generatedAt)).getId();
    }

    private OfferSummary summary(long applicationId, String text, String generatedAt) {
        return new OfferSummary(applicationRepository.getReferenceById(applicationId), text,
                Instant.parse(generatedAt), "test-model", "pl");
    }

    private long createApplication(String companyName) throws Exception {
        String body = mockMvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\":\"" + companyName + "\",\"position\":\"Java Developer\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }
}
