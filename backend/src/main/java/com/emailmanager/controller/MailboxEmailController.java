package com.emailmanager.controller;

import com.emailmanager.dto.ApiResponse;
import com.emailmanager.dto.EmailDto;
import com.emailmanager.dto.MailboxConfigDto;
import com.emailmanager.dto.PagedResponse;
import com.emailmanager.entity.MailboxConfig;
import com.emailmanager.entity.MailboxProvider;
import com.emailmanager.entity.MailboxUserAccess;
import com.emailmanager.entity.User;
import com.emailmanager.exception.ForbiddenException;
import com.emailmanager.service.GmailEmailService;
import com.emailmanager.service.MailboxConfigService;
import com.emailmanager.service.MailboxEmailService;
import com.emailmanager.service.MailboxErrorService;
import com.emailmanager.service.UserService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/mailbox")
public class MailboxEmailController {

    private final MailboxEmailService azureEmailService;
    private final GmailEmailService   gmailEmailService;
    private final MailboxConfigService mailboxConfigService;
    private final UserService userService;
    private final MailboxErrorService errorService;

    public MailboxEmailController(MailboxEmailService azureEmailService,
                                  GmailEmailService gmailEmailService,
                                  MailboxConfigService mailboxConfigService,
                                  UserService userService,
                                  MailboxErrorService errorService) {
        this.azureEmailService   = azureEmailService;
        this.gmailEmailService   = gmailEmailService;
        this.mailboxConfigService = mailboxConfigService;
        this.userService  = userService;
        this.errorService = errorService;
    }

    private boolean isGmail(String mailboxConfigId) {
        MailboxConfig cfg = mailboxConfigService.findOrThrow(mailboxConfigId);
        return cfg.getProvider() == MailboxProvider.GMAIL;
    }

    @GetMapping("/accessible")
    public ApiResponse<List<MailboxConfigDto>> myMailboxes(@AuthenticationPrincipal UserDetails principal) {
        if (isAdmin(principal)) {
            return ApiResponse.ok(userService.getAllActiveMailboxes());
        }
        User user = userService.findUserByUsername(principal.getUsername());
        return ApiResponse.ok(userService.getAccessibleMailboxes(user.getId()));
    }

    @GetMapping("/{mailboxConfigId}/emails")
    public ApiResponse<PagedResponse<EmailDto>> listEmails(
        @PathVariable String mailboxConfigId,
        @RequestParam(defaultValue = "inbox") String folder,
        @RequestParam(required = false) String nextLink,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) String search,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanRead()) {
                throw new ForbiddenException("Read permission not granted for this mailbox");
            }
        }
        try {
            PagedResponse<EmailDto> result = isGmail(mailboxConfigId)
                ? gmailEmailService.listEmails(mailboxConfigId, folder, nextLink, size, search)
                : azureEmailService.listEmails(mailboxConfigId, folder, nextLink, size, search);
            return ApiResponse.ok(result);
        } catch (Exception ex) {
            errorService.logAsync(mailboxConfigId, "LIST_EMAILS", "PROVIDER_ERROR", user.getUsername(), ex);
            throw ex;
        }
    }

    @GetMapping("/{mailboxConfigId}/emails/{messageId}")
    public ApiResponse<EmailDto> getEmail(
        @PathVariable String mailboxConfigId,
        @PathVariable String messageId,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        // Admins can always mark read; for regular users gate on canMarkUnread permission.
        // If user cannot mark unread they cannot undo a read-mark, so skip auto-marking.
        boolean autoMarkRead = true;
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanRead()) {
                throw new ForbiddenException("Read permission not granted for this mailbox");
            }
            autoMarkRead = access.isCanMarkUnread();
        }
        try {
            EmailDto result = isGmail(mailboxConfigId)
                ? gmailEmailService.getEmail(mailboxConfigId, messageId, autoMarkRead)
                : azureEmailService.getEmail(mailboxConfigId, messageId, autoMarkRead);
            return ApiResponse.ok(result);
        } catch (Exception ex) {
            errorService.logAsync(mailboxConfigId, "GET_EMAIL", "PROVIDER_ERROR", user.getUsername(), ex);
            throw ex;
        }
    }

    @GetMapping("/{mailboxConfigId}/emails/{messageId}/thread")
    public ApiResponse<List<EmailDto>> getThread(
        @PathVariable String mailboxConfigId,
        @PathVariable String messageId,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanRead()) {
                throw new ForbiddenException("Read permission not granted for this mailbox");
            }
        }
        try {
            List<EmailDto> result = isGmail(mailboxConfigId)
                ? gmailEmailService.getThread(mailboxConfigId, messageId)
                : azureEmailService.getThread(mailboxConfigId, messageId);
            return ApiResponse.ok(result);
        } catch (Exception ex) {
            errorService.logAsync(mailboxConfigId, "GET_THREAD", "PROVIDER_ERROR", user.getUsername(), ex);
            throw ex;
        }
    }

    @PatchMapping("/{mailboxConfigId}/emails/{messageId}/mark-unread")
    public ApiResponse<Void> markUnread(
        @PathVariable String mailboxConfigId,
        @PathVariable String messageId,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanMarkUnread()) {
                throw new ForbiddenException("Mark-unread permission not granted for this mailbox");
            }
        }
        try {
            if (isGmail(mailboxConfigId)) gmailEmailService.markAsRead(mailboxConfigId, messageId, false);
            else azureEmailService.markAsRead(mailboxConfigId, messageId, false);
            return ApiResponse.ok(null);
        } catch (Exception ex) {
            errorService.logAsync(mailboxConfigId, "MARK_UNREAD", "PROVIDER_ERROR", user.getUsername(), ex);
            throw ex;
        }
    }

    @DeleteMapping("/{mailboxConfigId}/emails/{messageId}")
    public ApiResponse<Void> deleteEmail(
        @PathVariable String mailboxConfigId,
        @PathVariable String messageId,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanDelete()) {
                throw new ForbiddenException("Delete permission not granted for this mailbox");
            }
        }
        try {
            if (isGmail(mailboxConfigId)) gmailEmailService.deleteEmail(mailboxConfigId, messageId);
            else azureEmailService.deleteEmail(mailboxConfigId, messageId);
            return ApiResponse.ok(null);
        } catch (Exception ex) {
            errorService.logAsync(mailboxConfigId, "DELETE_EMAIL", "PROVIDER_ERROR", user.getUsername(), ex);
            throw ex;
        }
    }

    @PatchMapping("/{mailboxConfigId}/emails/{messageId}/mark-read")
    public ApiResponse<Void> markRead(
        @PathVariable String mailboxConfigId,
        @PathVariable String messageId,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanRead()) {
                throw new ForbiddenException("Read permission not granted for this mailbox");
            }
        }
        try {
            if (isGmail(mailboxConfigId)) gmailEmailService.markAsRead(mailboxConfigId, messageId, true);
            else azureEmailService.markAsRead(mailboxConfigId, messageId, true);
            return ApiResponse.ok(null);
        } catch (Exception ex) {
            errorService.logAsync(mailboxConfigId, "MARK_READ", "PROVIDER_ERROR", user.getUsername(), ex);
            throw ex;
        }
    }

    private boolean isAdmin(UserDetails principal) {
        return principal.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }
}
