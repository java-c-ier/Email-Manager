package com.emailmanager.controller;

import com.emailmanager.dto.ApiResponse;
import com.emailmanager.dto.ChangePasswordRequest;
import com.emailmanager.dto.LoginRequest;
import com.emailmanager.dto.LoginResponse;
import com.emailmanager.entity.User;
import com.emailmanager.repository.UserRepository;
import com.emailmanager.security.JwtService;
import com.emailmanager.service.UserService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthenticationManager authManager;
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final UserService userService;
    private final long jwtExpiration;

    public AuthController(AuthenticationManager authManager, JwtService jwtService,
                          UserRepository userRepository, UserService userService,
                          @Value("${app.jwt.expiration}") long jwtExpiration) {
        this.authManager = authManager;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.userService = userService;
        this.jwtExpiration = jwtExpiration;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest req) {
        authManager.authenticate(new UsernamePasswordAuthenticationToken(req.getUsername(), req.getPassword()));
        User user = userRepository.findByUsername(req.getUsername()).orElseThrow();
        String token = jwtService.generate(user.getUsername(), user.getRole());
        return ApiResponse.ok(new LoginResponse(token, user.getUsername(), user.getFullName(), user.getRole(), jwtExpiration));
    }

    @PostMapping("/change-password")
    public ApiResponse<Void> changePassword(
        @Valid @RequestBody ChangePasswordRequest req,
        @AuthenticationPrincipal UserDetails principal
    ) {
        boolean isAdmin = principal.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        // Admins can change their own password without providing the current one
        userService.changePassword(principal.getUsername(), req.getCurrentPassword(), req.getNewPassword(), !isAdmin);
        return ApiResponse.ok(null);
    }
}
