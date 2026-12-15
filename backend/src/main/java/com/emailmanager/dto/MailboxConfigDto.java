package com.emailmanager.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDateTime;

public class MailboxConfigDto {
    private String id;
    private String provider;
    private String configName;
    private String mailboxEmail;
    private String clientId;
    private String tenantId;
    private String tokenUrl;
    private String graphBaseUrl;
    private String clientSecret;
    private String status;
    private int sortOrder;
    private LocalDateTime createdDate;
    private LocalDateTime updatedDate;
    // populated only for non-admin /accessible endpoint; null = full access (admin)
    private Boolean canMarkUnread;
    private Boolean canDelete;

    public static class Request {
        @NotBlank private String provider;
        @NotBlank @Email private String mailboxEmail;
        private String clientId;       // Azure only; blank/null for Gmail IMAP
        @NotBlank private String clientSecret; // App Password for Gmail; Client Secret for Azure
        // Azure only
        private String tenantId;
        private String status;         // ACTIVE | INACTIVE (edit only)

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getMailboxEmail() { return mailboxEmail; }
        public void setMailboxEmail(String mailboxEmail) { this.mailboxEmail = mailboxEmail; }
        public String getClientId() { return clientId; }
        public void setClientId(String clientId) { this.clientId = clientId; }
        public String getClientSecret() { return clientSecret; }
        public void setClientSecret(String clientSecret) { this.clientSecret = clientSecret; }
        public String getTenantId() { return tenantId; }
        public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getConfigName() { return configName; }
    public void setConfigName(String configName) { this.configName = configName; }
    public String getMailboxEmail() { return mailboxEmail; }
    public void setMailboxEmail(String mailboxEmail) { this.mailboxEmail = mailboxEmail; }
    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getTokenUrl() { return tokenUrl; }
    public void setTokenUrl(String tokenUrl) { this.tokenUrl = tokenUrl; }
    public String getGraphBaseUrl() { return graphBaseUrl; }
    public void setGraphBaseUrl(String graphBaseUrl) { this.graphBaseUrl = graphBaseUrl; }
    public String getClientSecret() { return clientSecret; }
    public void setClientSecret(String clientSecret) { this.clientSecret = clientSecret; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    public LocalDateTime getCreatedDate() { return createdDate; }
    public void setCreatedDate(LocalDateTime createdDate) { this.createdDate = createdDate; }
    public LocalDateTime getUpdatedDate() { return updatedDate; }
    public void setUpdatedDate(LocalDateTime updatedDate) { this.updatedDate = updatedDate; }
    public Boolean getCanMarkUnread() { return canMarkUnread; }
    public void setCanMarkUnread(Boolean canMarkUnread) { this.canMarkUnread = canMarkUnread; }
    public Boolean getCanDelete() { return canDelete; }
    public void setCanDelete(Boolean canDelete) { this.canDelete = canDelete; }
}
