package com.emailmanager.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Configuration
public class TrailingSlashConfig {

    @Bean
    public FilterRegistrationBean<OncePerRequestFilter> trailingSlashFilter() {
        FilterRegistrationBean<OncePerRequestFilter> bean = new FilterRegistrationBean<>();
        bean.setFilter(new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest request,
                                            HttpServletResponse response,
                                            FilterChain chain) throws ServletException, IOException {
                String uri = request.getRequestURI();
                if (uri.length() > 1 && uri.endsWith("/")) {
                    String stripped = uri.substring(0, uri.length() - 1);
                    String query = request.getQueryString();
                    String location = query != null ? stripped + "?" + query : stripped;
                    response.setStatus(HttpServletResponse.SC_MOVED_PERMANENTLY);
                    response.setHeader("Location", location);
                    return;
                }
                chain.doFilter(request, response);
            }
        });
        bean.setOrder(1);
        return bean;
    }
}
