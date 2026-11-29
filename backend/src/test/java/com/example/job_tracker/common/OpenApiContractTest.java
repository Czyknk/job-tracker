package com.example.job_tracker.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;

import com.example.job_tracker.TestcontainersConfiguration;
import com.jayway.jsonpath.DocumentContext;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * The OpenAPI document is the source of the frontend types (npm run api:generate), so these checks guard what the
 * generated TypeScript will say: response fields are always present, nullable ones are marked as such, and optional
 * request fields accept null.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class OpenApiContractTest {

    @Autowired
    private WebApplicationContext context;

    private DocumentContext docs;

    @BeforeAll
    void loadDocs() throws Exception {
        String body = MockMvcBuilders.webAppContextSetup(context).build()
                .perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        docs = JsonPath.parse(body);
    }

    @Test
    void everyResponseFieldIsRequired() {
        for (String name : List.of("JobApplicationResponse", "JobApplicationListItem", "DashboardResponse",
                "CompanyResponse", "CompanyOption", "StatusHistoryResponse", "PageResponseJobApplicationListItem")) {
            Map<String, Object> properties = docs.read(schema(name) + ".properties");
            List<String> required = docs.read(schema(name) + ".required");
            assertThat(required).as(name).containsExactlyInAnyOrderElementsOf(properties.keySet());
        }
    }

    @Test
    void nullableResponseFieldsAreMarked() {
        String application = schema("JobApplicationResponse") + ".properties";
        assertThat(types(application + ".offerUrl")).containsExactlyInAnyOrder("string", "null");
        assertThat(types(application + ".nextStepAt")).containsExactlyInAnyOrder("string", "null");
        assertThat(types(application + ".id")).containsExactly("integer");
        assertThat(types(application + ".lastStatusChangedAt")).containsExactly("string");

        // an enum lists null as an allowed value, a reference becomes anyOf [ref, null]
        List<Object> workModes = docs.read(application + ".workMode.enum");
        assertThat(workModes).contains("REMOTE").containsNull();
        List<Map<String, Object>> salary = docs.read(application + ".salary.anyOf");
        assertThat(salary).containsExactly(
                Map.of("$ref", "#/components/schemas/SalaryRangeDto"), Map.of("type", "null"));
    }

    @Test
    void optionalRequestFieldsAcceptNull() {
        String request = schema("CreateJobApplicationRequest");
        List<String> required = docs.read(request + ".required");
        // the company comes as companyId or companyName (checked by the service), so neither is required
        assertThat(required).containsExactly("position");
        assertThat(types(request + ".properties.position")).containsExactly("string");
        assertThat(types(request + ".properties.offerUrl")).containsExactlyInAnyOrder("string", "null");
        assertThat(types(request + ".properties.companyId")).containsExactlyInAnyOrder("integer", "null");
        assertThat(types(request + ".properties.companyName")).containsExactlyInAnyOrder("string", "null");
    }

    private static String schema(String name) {
        return "$.components.schemas." + name;
    }

    // OpenAPI 3.1 writes "type" as a single string or as an array
    private List<String> types(String path) {
        Object type = docs.read(path + ".type");
        if (type instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return List.of(String.valueOf(type));
    }
}
