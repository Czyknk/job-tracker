package com.example.job_tracker.settings;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.job_tracker.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * The UI thresholds come from app.dashboard, so the list cues match the server-side filters.
 */
@SpringBootTest(properties = {"app.dashboard.stale-days=21", "app.dashboard.deadline-days=3"})
@Import(TestcontainersConfiguration.class)
class SettingsApiTest {

    @Autowired
    private WebApplicationContext context;

    @Test
    void theThresholdsFollowTheConfiguration() throws Exception {
        MockMvcBuilders.webAppContextSetup(context).build()
                .perform(get("/api/settings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.staleDays").value(21))
                .andExpect(jsonPath("$.deadlineDays").value(3));
    }
}
