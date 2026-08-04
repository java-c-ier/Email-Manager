package com.emailmanager.dto;

import jakarta.validation.constraints.NotBlank;

public class AccessGrantRequest {
    @NotBlank private String userId;
    @NotBlank private String mailboxConfigId;
    private boolean canRead = true;
    private boolean canMarkUnread = false;
    private boolean canDelete = false;

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getMailboxConfigId() { return mailboxConfigId; }
    public void setMailboxConfigId(String mailboxConfigId) { this.mailboxConfigId = mailboxConfigId; }
    public boolean isCanRead() { return canRead; }
    public void setCanRead(boolean canRead) { this.canRead = canRead; }
    public boolean isCanMarkUnread() { return canMarkUnread; }
    public void setCanMarkUnread(boolean canMarkUnread) { this.canMarkUnread = canMarkUnread; }
    public boolean isCanDelete() { return canDelete; }
    public void setCanDelete(boolean canDelete) { this.canDelete = canDelete; }
}
