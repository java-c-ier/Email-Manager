package com.emailmanager.repository;

import com.emailmanager.entity.MailboxConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MailboxConfigRepository extends JpaRepository<MailboxConfig, String> {
    List<MailboxConfig> findAllByStatusOrderBySortOrderAscCreatedDateAsc(String status);
    List<MailboxConfig> findAllByOrderBySortOrderAscCreatedDateAsc();
    boolean existsByMailboxEmail(String mailboxEmail);
}
