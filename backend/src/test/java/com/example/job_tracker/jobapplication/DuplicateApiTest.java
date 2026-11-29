package com.example.job_tracker.jobapplication;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
 * The duplicate hint for quick add (A6): same offer URL, or same company and position.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class DuplicateApiTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void theSameOfferUrlIsFoundDespiteSchemeWwwQueryAndTrailingSlash() throws Exception {
        long companyId = createCompany("Url Co");
        long id = createApplication(companyId, "Java Developer", "https://www.example-jobs.com/offers/java_dev-123");

        for (String variant : new String[] {
                "http://example-jobs.com/offers/java_dev-123/",
                "example-jobs.com/offers/java_dev-123?utm_source=linkedin#apply",
                "HTTPS://WWW.EXAMPLE-JOBS.COM/offers/JAVA_DEV-123"}) {
            mockMvc.perform(get("/api/applications/duplicates").param("offerUrl", variant))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].id").value(id))
                    .andExpect(jsonPath("$[0].companyName").value("Url Co"))
                    .andExpect(jsonPath("$[0].reason").value("SAME_URL"));
        }
    }

    @Test
    void aLongerOfferIdIsNotTheSameOffer() throws Exception {
        long companyId = createCompany("Lookalike Co");
        createApplication(companyId, "Java Developer", "https://jobs.example.org/view/1234");

        // "/view/123" is a substring of "/view/1234", but another offer
        mockMvc.perform(get("/api/applications/duplicates").param("offerUrl", "https://jobs.example.org/view/123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void theSameCompanyAndPositionIsFoundButNotAnotherCompany() throws Exception {
        long companyId = createCompany("Title Co");
        long otherCompanyId = createCompany("Other Title Co");
        long id = createApplication(companyId, "Java   Developer", null);
        createApplication(otherCompanyId, "Java Developer", null);

        mockMvc.perform(get("/api/applications/duplicates")
                        .param("companyId", String.valueOf(companyId))
                        .param("position", "  java developer "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(id))
                .andExpect(jsonPath("$[0].reason").value("SAME_COMPANY_POSITION"));
    }

    @Test
    void aMatchByBothRulesIsListedOnceAsUrlMatch() throws Exception {
        long companyId = createCompany("Both Co");
        createApplication(companyId, "Tester", "https://both.example.com/job/7");

        mockMvc.perform(get("/api/applications/duplicates")
                        .param("offerUrl", "https://both.example.com/job/7")
                        .param("companyId", String.valueOf(companyId))
                        .param("position", "Tester"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].reason").value("SAME_URL"));
    }

    @Test
    void noParametersOrAnUnreadableUrlGiveNoHints() throws Exception {
        createApplication(createCompany("Quiet Co"), "Dev", "https://quiet.example.com/a");

        mockMvc.perform(get("/api/applications/duplicates"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/applications/duplicates").param("offerUrl", "not a url at all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void atMostFiveCandidatesAreReturned() throws Exception {
        long companyId = createCompany("Many Co");
        for (int i = 0; i < 7; i++) {
            createApplication(companyId, "Support Engineer", null);
        }

        mockMvc.perform(get("/api/applications/duplicates")
                        .param("companyId", String.valueOf(companyId))
                        .param("position", "Support Engineer"))
                .andExpect(jsonPath("$", hasSize(ApplicationDuplicateService.LIMIT)));
    }

    private long createCompany(String name) throws Exception {
        String body = mockMvc.perform(post("/api/companies").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private long createApplication(long companyId, String position, String offerUrl) throws Exception {
        String url = offerUrl == null ? "" : ",\"offerUrl\":\"" + offerUrl + "\"";
        String body = mockMvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyId\":" + companyId + ",\"position\":\"" + position + "\"" + url + "}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }
}
