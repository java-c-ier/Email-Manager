package com.emailmanager.repository;

import com.emailmanager.entity.MailboxConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MailboxConfigRepository extends JpaRepository<MailboxConfig, String> {
    List<MailboxConfig> findAllByStatus(String status);
    boolean existsByMailboxEmail(String mailboxEmail);
}
