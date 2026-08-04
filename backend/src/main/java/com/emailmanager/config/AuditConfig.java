package com.emailmanager.config;

import com.emailmanager.repository.UserRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.AuditorAware;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

@Configuration
public class AuditConfig {

    private final UserRepository userRepository;

    public AuditConfig(@Lazy UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Bean
    public AuditorAware<String> auditorProvider() {
        return () -> {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
                try {
                    return userRepository.findByUsername(auth.getName())
                            .map(user -> user.getEmail())
                            .or(() -> Optional.of(auth.getName()));
                } catch (Exception e) {
                    return Optional.of(auth.getName());
                }
            }
            return Optional.of("system");
        };
    }
}
