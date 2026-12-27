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
import com.emailmanager.exception.AppException;
import com.emailmanager.service.AttachmentSink;
import com.emailmanager.service.DownloadTokenStore;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/mailbox")
public class MailboxEmailController {

    private final MailboxEmailService azureEmailService;
    private final GmailEmailService   gmailEmailService;
    private final MailboxConfigService mailboxConfigService;
    private final UserService userService;
    private final MailboxErrorService errorService;
    private final DownloadTokenStore downloadTokens;

    public MailboxEmailController(MailboxEmailService azureEmailService,
                                  GmailEmailService gmailEmailService,
                                  MailboxConfigService mailboxConfigService,
                                  UserService userService,
                                  MailboxErrorService errorService,
                                  DownloadTokenStore downloadTokens) {
        this.azureEmailService   = azureEmailService;
        this.gmailEmailService   = gmailEmailService;
        this.mailboxConfigService = mailboxConfigService;
        this.userService  = userService;
        this.errorService = errorService;
        this.downloadTokens = downloadTokens;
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
        @RequestParam(required = false) Instant from,
        @RequestParam(required = false) Instant to,
        @RequestParam(required = false) Boolean read,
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
                ? gmailEmailService.listEmails(mailboxConfigId, folder, nextLink, size, search, from, to, read)
                : azureEmailService.listEmails(mailboxConfigId, folder, nextLink, size, search, from, to, read);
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

    /**
     * Step 1 of an attachment download (authenticated): checks read access and issues a short-lived,
     * single-use link, because a browser's native download cannot send the Authorization header.
     */
    @PostMapping("/{mailboxConfigId}/emails/{messageId}/attachment-link")
    public ApiResponse<Map<String, String>> attachmentLink(
        @PathVariable String mailboxConfigId,
        @PathVariable String messageId,
        @RequestParam String ref,
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String contentType,
        @AuthenticationPrincipal UserDetails principal
    ) {
        User user = userService.findUserByUsername(principal.getUsername());
        if (!isAdmin(principal)) {
            MailboxUserAccess access = userService.getAccessOrThrow(user.getId(), mailboxConfigId);
            if (!access.isCanRead()) {
                throw new ForbiddenException("Read permission not granted for this mailbox");
            }
        }
        String token = downloadTokens.issue(new DownloadTokenStore.Grant(
            mailboxConfigId, messageId, ref, name, contentType, principal.getUsername()));
        return ApiResponse.ok(Map.of("url", "/mailbox/attachment/" + token));
    }

    /**
     * Step 2 (public — the one-time token is the credential): streams the attachment straight from the
     * mailbox to the browser as a native download. Nothing is stored on the server.
     */
    @GetMapping("/attachment/{token}")
    public void downloadAttachment(@PathVariable String token, HttpServletResponse response) {
        DownloadTokenStore.Grant g = downloadTokens.redeem(token);
        if (g == null) {
            throw new AppException("Download link expired or already used", HttpStatus.GONE, "LINK_EXPIRED");
        }
        AttachmentSink sink = (name, type) -> {
            String safeType = "application/octet-stream";
            try { if (type != null && !type.isBlank()) safeType = MediaType.parseMediaType(type).toString(); }
            catch (Exception ignored) {}
            response.setContentType(safeType);
            response.setHeader(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                .filename(name != null && !name.isBlank() ? name : "attachment", StandardCharsets.UTF_8).build().toString());
            response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
            return response.getOutputStream();
        };
        try {
            if (isGmail(g.mailboxConfigId())) {
                gmailEmailService.downloadAttachment(g.mailboxConfigId(), g.messageId(), g.ref(), sink);
            } else {
                azureEmailService.downloadAttachment(g.mailboxConfigId(), g.messageId(), g.ref(), g.fileName(), g.contentType(), sink);
            }
        } catch (Exception ex) {
            errorService.logAsync(g.mailboxConfigId(), "DOWNLOAD_ATTACHMENT", "PROVIDER_ERROR", g.username(), ex);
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
