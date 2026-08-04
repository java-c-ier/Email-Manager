package com.emailmanager.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "mailbox_config", indexes = {
    @Index(name = "idx_mailbox_config_status", columnList = "status")
})
public class MailboxConfig extends BaseEntity {

    @Enumerated(EnumType.STRING)
    @Column(name = "provider", nullable = false, length = 20)
    private MailboxProvider provider = MailboxProvider.AZURE;

    @Column(name = "config_name", nullable = false, length = 200)
    private String configName;

    @Column(name = "mailbox_email", nullable = false, length = 200)
    private String mailboxEmail;

    @Column(name = "client_id", nullable = false, length = 200)
    private String clientId;

    @Column(name = "client_secret", columnDefinition = "TEXT")
    private String clientSecret;

    /** Azure only — store empty string for Gmail */
    @Column(name = "tenant_id", length = 200)
    private String tenantId;

    @Column(name = "token_url", length = 500)
    private String tokenUrl;

    @Column(name = "graph_base_url", length = 200)
    private String graphBaseUrl;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

public MailboxProvider getProvider() { return provider; }
    public void setProvider(MailboxProvider provider) { this.provider = provider; }
    public String getConfigName() { return configName; }
    public void setConfigName(String configName) { this.configName = configName; }
    public String getMailboxEmail() { return mailboxEmail; }
    public void setMailboxEmail(String mailboxEmail) { this.mailboxEmail = mailboxEmail; }
    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
    public String getClientSecret() { return clientSecret; }
    public void setClientSecret(String clientSecret) { this.clientSecret = clientSecret; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getTokenUrl() { return tokenUrl; }
    public void setTokenUrl(String tokenUrl) { this.tokenUrl = tokenUrl; }
    public String getGraphBaseUrl() { return graphBaseUrl; }
    public void setGraphBaseUrl(String graphBaseUrl) { this.graphBaseUrl = graphBaseUrl; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}
