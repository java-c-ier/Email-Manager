package com.emailmanager.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "mailbox_error_log", indexes = {
    @Index(name = "idx_mel_mailbox_config_id", columnList = "mailbox_config_id"),
    @Index(name = "idx_mel_created_date",      columnList = "created_date"),
    @Index(name = "idx_mel_resolved",          columnList = "resolved")
})
public class MailboxErrorLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mailbox_config_id", nullable = false, foreignKey = @ForeignKey(name = "fk_mel_mailbox"))
    private MailboxConfig mailboxConfig;

    @Column(name = "error_code", length = 100)
    private String errorCode;

    @Column(name = "error_type", length = 200)
    private String errorType;

    @Column(name = "message", nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(name = "stack_trace", columnDefinition = "MEDIUMTEXT")
    private String stackTrace;

    @Column(name = "operation", length = 200)
    private String operation;

    @Column(name = "triggered_by", length = 100)
    private String triggeredBy;

    @Column(name = "resolved", nullable = false)
    private boolean resolved = false;

    @Column(name = "created_date", nullable = false)
    private LocalDateTime createdDate;

    @PrePersist
    void prePersist() {
        if (createdDate == null) createdDate = LocalDateTime.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public MailboxConfig getMailboxConfig() { return mailboxConfig; }
    public void setMailboxConfig(MailboxConfig mailboxConfig) { this.mailboxConfig = mailboxConfig; }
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
