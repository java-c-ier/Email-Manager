package com.emailmanager.repository;

import com.emailmanager.entity.MailboxErrorLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MailboxErrorLogRepository extends JpaRepository<MailboxErrorLog, String> {

    @Query("SELECT e FROM MailboxErrorLog e WHERE e.mailboxConfig.id = :mailboxId ORDER BY e.createdDate DESC")
    Page<MailboxErrorLog> findByMailboxConfigId(@Param("mailboxId") String mailboxId, Pageable pageable);

    @Query("SELECT e FROM MailboxErrorLog e JOIN FETCH e.mailboxConfig ORDER BY e.createdDate DESC")
    Page<MailboxErrorLog> findAllWithMailbox(Pageable pageable);

    @Modifying
    @Query("DELETE FROM MailboxErrorLog e WHERE e.mailboxConfig.id = :mailboxId")
    void deleteAllByMailboxId(@Param("mailboxId") String mailboxId);

    long countByMailboxConfig_IdAndResolved(String mailboxConfigId, boolean resolved);
}
