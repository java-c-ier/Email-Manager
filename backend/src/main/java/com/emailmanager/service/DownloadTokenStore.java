package com.emailmanager.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.concurrent.TimeUnit;

/**
 * Short-lived, single-use tokens for attachment downloads. A browser's native download can't send the
 * Authorization header, so an authenticated request first obtains a token and the browser then downloads
 * from /mailbox/attachment/{token}. Tokens live in memory only and expire after 60 seconds.
 */
@Component
public class DownloadTokenStore {

    public record Grant(String mailboxConfigId, String messageId, String ref,
                        String fileName, String contentType, String username) {}

    private final SecureRandom random = new SecureRandom();
    private final Cache<String, Grant> grants = Caffeine.newBuilder()
        .expireAfterWrite(60, TimeUnit.SECONDS)
        .maximumSize(1000)
        .build();

    public String issue(Grant grant) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        grants.put(token, grant);
        return token;
    }

    /** Returns the grant and invalidates the token, or null if unknown/expired/already used. */
    public Grant redeem(String token) {
        return grants.asMap().remove(token);
    }
}
