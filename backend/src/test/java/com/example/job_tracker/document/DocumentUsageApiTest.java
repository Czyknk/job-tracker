package com.example.job_tracker.document;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.job_tracker.TestcontainersConfiguration;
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
 * Document usage (A8): how many applications use a document, when it was last sent, and which applications those are.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class DocumentUsageApiTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void aDocumentCountsEveryApplicationAndRemembersTheLatestSendDate() throws Exception {
        long cv = createDocument("CV usage");
        long unused = createDocument("CV unused");
        long older = createApplication("Older Co");
        long newer = createApplication("Newer Co");
        long notSent = createApplication("Draft Co");
        apply(older, cv, "2026-11-10T09:00:00Z");
        apply(newer, cv, "2026-11-20T09:00:00Z");
        mockMvc.perform(put("/api/applications/{a}/documents/{d}", notSent, cv)).andExpect(status().isNoContent());
        // An archived application still counts: the document was used there
        mockMvc.perform(post("/api/applications/{id}/archive", older)).andExpect(status().isOk());

        mockMvc.perform(get("/api/documents/{id}", cv))
                .andExpect(jsonPath("$.applicationCount").value(3))
                .andExpect(jsonPath("$.lastSentOn").value("2026-11-20"));
        mockMvc.perform(get("/api/documents/{id}", unused))
                .andExpect(jsonPath("$.applicationCount").value(0))
                .andExpect(jsonPath("$.lastSentOn").value(nullValue()));
        mockMvc.perform(get("/api/documents"))
                .andExpect(jsonPath("$[?(@.id == " + cv + ")].applicationCount").value(3))
                .andExpect(jsonPath("$[?(@.id == " + unused + ")].applicationCount").value(0));
        mockMvc.perform(get("/api/applications/{id}/documents", newer))
                .andExpect(jsonPath("$[0].applicationCount").value(3))
                .andExpect(jsonPath("$[0].lastSentOn").value("2026-11-20"));
    }

    @Test
    void theApplicationsOfADocumentListSentOnesFirstNewestFirst() throws Exception {
        long cv = createDocument("CV list");
        long older = createApplication("First Co");
        long newer = createApplication("Second Co");
        long notSent = createApplication("Third Co");
        apply(older, cv, "2026-11-10T09:00:00Z");
        apply(newer, cv, "2026-11-20T09:00:00Z");
        mockMvc.perform(put("/api/applications/{a}/documents/{d}", notSent, cv)).andExpect(status().isNoContent());
        mockMvc.perform(post("/api/applications/{id}/archive", older)).andExpect(status().isOk());

        mockMvc.perform(get("/api/documents/{id}/applications", cv))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].id").value(newer))
                .andExpect(jsonPath("$[0].companyName").value("Second Co"))
                .andExpect(jsonPath("$[0].currentStatus").value("APPLIED"))
                .andExpect(jsonPath("$[0].dateApplied").value("2026-11-20"))
                .andExpect(jsonPath("$[1].id").value(older))
                .andExpect(jsonPath("$[1].archived").value(true))
                .andExpect(jsonPath("$[2].id").value(notSent))
                .andExpect(jsonPath("$[2].currentStatus").value("FOUND"))
                .andExpect(jsonPath("$[2].dateApplied").value(nullValue()));
    }

    @Test
    void anUnusedDocumentHasNoApplicationsAndAnUnknownOneIsNotFound() throws Exception {
        long unused = createDocument("CV alone");

        mockMvc.perform(get("/api/documents/{id}/applications", unused))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/documents/{id}/applications", 999_999)).andExpect(status().isNotFound());
    }

    private void apply(long applicationId, long documentId, String appliedAt) throws Exception {
        mockMvc.perform(post("/api/applications/{id}/apply", applicationId).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"appliedAt\":\"" + appliedAt + "\",\"documentIds\":[" + documentId + "]}"))
                .andExpect(status().isOk());
    }

    private long createDocument(String name) throws Exception {
        String body = mockMvc.perform(post("/api/documents").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"type\":\"CV\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private long createApplication(String companyName) throws Exception {
        String body = mockMvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\":\"" + companyName + "\",\"position\":\"Java Developer\","
                                + "\"dateFound\":\"2026-11-01\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }
}
