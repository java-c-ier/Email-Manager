package com.emailmanager.dto;

public class LoginResponse {
    private String token;
    private String username;
    private String fullName;
    private String role;
    private long expiresIn;

    public LoginResponse(String token, String username, String fullName, String role, long expiresIn) {
        this.token = token;
        this.username = username;
        this.fullName = fullName;
        this.role = role;
        this.expiresIn = expiresIn;
    }

    public String getToken() { return token; }
    public String getUsername() { return username; }
    public String getFullName() { return fullName; }
    public String getRole() { return role; }
    public long getExpiresIn() { return expiresIn; }
}
