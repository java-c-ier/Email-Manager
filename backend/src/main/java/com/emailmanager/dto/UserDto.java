package com.emailmanager.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public class UserDto {
    private String id;
    private String username;
    private String email;
    private String fullName;
    private String role;
    private String status;
    private LocalDateTime createdDate;

    public static class CreateRequest {
        @NotBlank private String username;
        @NotBlank @Email private String email;
        @NotBlank @Size(min = 8) private String password;
        @NotBlank private String fullName;
        private String role = "User";

        public String getUsername() { return username; }
        public void setUsername(String u) { this.username = u; }
        public String getEmail() { return email; }
        public void setEmail(String e) { this.email = e; }
        public String getPassword() { return password; }
        public void setPassword(String p) { this.password = p; }
        public String getFullName() { return fullName; }
        public void setFullName(String f) { this.fullName = f; }
        public String getRole() { return role; }
        public void setRole(String r) { this.role = r; }
    }

    public static class UpdateRequest {
        private String email;
        private String fullName;
        private String password;
        private String status;

        public String getEmail() { return email; }
        public void setEmail(String e) { this.email = e; }
        public String getFullName() { return fullName; }
        public void setFullName(String f) { this.fullName = f; }
        public String getPassword() { return password; }
        public void setPassword(String p) { this.password = p; }
        public String getStatus() { return status; }
        public void setStatus(String s) { this.status = s; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getCreatedDate() { return createdDate; }
    public void setCreatedDate(LocalDateTime createdDate) { this.createdDate = createdDate; }
}
