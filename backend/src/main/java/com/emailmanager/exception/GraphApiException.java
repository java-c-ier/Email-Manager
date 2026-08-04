package com.emailmanager.exception;

import org.springframework.http.HttpStatus;

public class GraphApiException extends AppException {
    private final int graphStatusCode;

    public GraphApiException(String message, int graphStatusCode) {
        super("Graph API error: " + message, HttpStatus.BAD_GATEWAY, "GRAPH_API_ERROR");
        this.graphStatusCode = graphStatusCode;
    }

    public GraphApiException(String message) {
        super("Graph API error: " + message, HttpStatus.BAD_GATEWAY, "GRAPH_API_ERROR");
        this.graphStatusCode = 0;
    }

    public int getGraphStatusCode() { return graphStatusCode; }
}
