package com.emailmanager.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.TimeUnit;

@Configuration
public class CacheConfig {

    public static final String GRAPH_TOKEN_CACHE = "graphTokens";

    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager(GRAPH_TOKEN_CACHE);
        manager.setCaffeine(Caffeine.newBuilder()
            .expireAfterWrite(55, TimeUnit.MINUTES)
            .maximumSize(500)
        );
        return manager;
    }
}
