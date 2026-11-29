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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Quick add: an application can name its company instead of referring to it by id.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class CreateWithCompanyNameApiTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void aNewNameCreatesTheCompanyOnce() throws Exception {
        long first = companyIdOf(create("{\"companyName\":\"  Brand New Co  \",\"position\":\"Java Developer\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyName").value("Brand New Co")));

        // The same name in another case is the same company
        long second = companyIdOf(create("{\"companyName\":\"brand new co\",\"position\":\"QA Engineer\"}")
                .andExpect(status().isCreated()));

        org.assertj.core.api.Assertions.assertThat(second).isEqualTo(first);
        mockMvc.perform(get("/api/companies/lookup").param("q", "Brand New"))
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void anExistingCompanyIsReusedIgnoringCase() throws Exception {
        String body = mockMvc.perform(post("/api/companies").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Existing Co\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long companyId = ((Number) JsonPath.read(body, "$.id")).longValue();

        create("{\"companyName\":\"EXISTING CO\",\"position\":\"Developer\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyId").value(companyId))
                .andExpect(jsonPath("$.companyName").value("Existing Co"));
    }

    @Test
    void exactlyOneOfCompanyIdAndCompanyNameIsRequired() throws Exception {
        create("{\"position\":\"Developer\"}")
                .andExpect(status().isBadRequest());
        create("{\"companyName\":\"   \",\"position\":\"Developer\"}")
                .andExpect(status().isBadRequest());
        create("{\"companyId\":1,\"companyName\":\"Both Co\",\"position\":\"Developer\"}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void anInvalidApplicationCreatesNoCompany() throws Exception {
        create("{\"companyName\":\"Never Saved Co\",\"position\":\"Developer\","
                + "\"dateFound\":\"2026-11-10\",\"dateApplied\":\"2026-11-01\"}")
                .andExpect(status().isBadRequest());
        create("{\"companyName\":\"Never Saved Co\",\"position\":\"  \"}")
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/companies/lookup").param("q", "Never Saved"))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    private ResultActions create(String json) throws Exception {
        return mockMvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static long companyIdOf(ResultActions result) throws Exception {
        String body = result.andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.companyId")).longValue();
    }
}
