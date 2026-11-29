package com.example.job_tracker.settings;

import com.example.job_tracker.dashboard.DashboardProperties;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
@Tag(name = "Settings")
public class SettingsController {

    private final DashboardProperties dashboardProperties;

    @GetMapping
    @Operation(summary = "Thresholds for the UI cues (\"no response\", \"deadline soon\"), from app.dashboard "
            + "(read-only, available to every role)")
    public SettingsResponse get() {
        return new SettingsResponse(dashboardProperties.staleDays(), dashboardProperties.deadlineDays());
    }
}
