package com.emailmanager.dto;

import java.time.LocalDateTime;

public class ErrorLogDto {
    private String id;
    private String mailboxConfigId;
    private String mailboxName;
    private String errorCode;
    private String errorType;
    private String message;
    private String stackTrace;
    private String operation;
    private String triggeredBy;
    private boolean resolved;
    private LocalDateTime createdDate;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getMailboxConfigId() { return mailboxConfigId; }
    public void setMailboxConfigId(String mailboxConfigId) { this.mailboxConfigId = mailboxConfigId; }
    public String getMailboxName() { return mailboxName; }
    public void setMailboxName(String mailboxName) { this.mailboxName = mailboxName; }
    public String getErrorCode() { return errorCode; }
    public void setErrorCode(String errorCode) { this.errorCode = errorCode; }
    public String getErrorType() { return errorType; }
    public void setErrorType(String errorType) { this.errorType = errorType; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getStackTrace() { return stackTrace; }
    public void setStackTrace(String stackTrace) { this.stackTrace = stackTrace; }
    public String getOperation() { return operation; }
    public void setOperation(String operation) { this.operation = operation; }
    public String getTriggeredBy() { return triggeredBy; }
    public void setTriggeredBy(String triggeredBy) { this.triggeredBy = triggeredBy; }
    public boolean isResolved() { return resolved; }
    public void setResolved(boolean resolved) { this.resolved = resolved; }
    public LocalDateTime getCreatedDate() { return createdDate; }
    public void setCreatedDate(LocalDateTime createdDate) { this.createdDate = createdDate; }
}
