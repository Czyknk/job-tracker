package com.example.job_tracker.auth.user.dto;

import com.example.job_tracker.auth.user.AppUser;
import com.example.job_tracker.auth.user.Role;

public record CurrentUserResponse(Long id, String email, Role role) {

    public static CurrentUserResponse from(AppUser user) {
        return new CurrentUserResponse(user.getId(), user.getEmail(), user.getRole());
    }
}
