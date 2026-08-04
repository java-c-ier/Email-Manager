package com.emailmanager.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "mailbox_user_access",
    uniqueConstraints = @UniqueConstraint(name = "uq_mua", columnNames = {"user_id", "mailbox_config_id"}),
    indexes = {
        @Index(name = "idx_mua_user_id",           columnList = "user_id"),
        @Index(name = "idx_mua_mailbox_config_id", columnList = "mailbox_config_id")
    })
public class MailboxUserAccess extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_mua_user"))
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mailbox_config_id", nullable = false, foreignKey = @ForeignKey(name = "fk_mua_mailbox"))
    private MailboxConfig mailboxConfig;

    @Column(name = "can_read", nullable = false)
    private boolean canRead = true;

    @Column(name = "can_mark_unread", nullable = false)
    private boolean canMarkUnread = false;

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public MailboxConfig getMailboxConfig() { return mailboxConfig; }
    public void setMailboxConfig(MailboxConfig mailboxConfig) { this.mailboxConfig = mailboxConfig; }
    public boolean isCanRead() { return canRead; }
    public void setCanRead(boolean canRead) { this.canRead = canRead; }
    public boolean isCanMarkUnread() { return canMarkUnread; }
    public void setCanMarkUnread(boolean canMarkUnread) { this.canMarkUnread = canMarkUnread; }
}
