package com.emailmanager.repository;

import com.emailmanager.entity.MailboxUserAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MailboxUserAccessRepository extends JpaRepository<MailboxUserAccess, String> {

    @Query("SELECT a FROM MailboxUserAccess a JOIN FETCH a.mailboxConfig WHERE a.user.id = :userId AND a.status = 'ACTIVE'")
    List<MailboxUserAccess> findActiveByUserId(@Param("userId") String userId);

    @Query("SELECT a FROM MailboxUserAccess a JOIN FETCH a.user WHERE a.mailboxConfig.id = :mailboxId AND a.status = 'ACTIVE'")
    List<MailboxUserAccess> findActiveByMailboxId(@Param("mailboxId") String mailboxId);

    Optional<MailboxUserAccess> findByUser_IdAndMailboxConfig_Id(String userId, String mailboxConfigId);

    boolean existsByUser_IdAndMailboxConfig_Id(String userId, String mailboxConfigId);

    @Modifying
    @Query("DELETE FROM MailboxUserAccess a WHERE a.user.id = :userId")
    void deleteAllByUserId(@Param("userId") String userId);

    @Modifying
    @Query("DELETE FROM MailboxUserAccess a WHERE a.mailboxConfig.id = :mailboxId")
    void deleteAllByMailboxId(@Param("mailboxId") String mailboxId);
}
