package com.emailmanager.exception;

import org.springframework.http.HttpStatus;

public class NotFoundException extends AppException {
    public NotFoundException(String entity, String id) {
        super(entity + " not found: " + id, HttpStatus.NOT_FOUND, "NOT_FOUND");
    }
}
