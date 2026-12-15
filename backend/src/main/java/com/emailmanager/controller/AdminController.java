package com.emailmanager.controller;

import com.emailmanager.dto.*;
import com.emailmanager.service.GmailEmailService;
import com.emailmanager.service.MailboxConfigService;
import com.emailmanager.service.MailboxErrorService;
import com.emailmanager.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final MailboxConfigService mailboxConfigService;
    private final UserService userService;
    private final MailboxErrorService errorService;
    private final GmailEmailService gmailEmailService;

    public AdminController(MailboxConfigService mailboxConfigService, UserService userService,
                           MailboxErrorService errorService, GmailEmailService gmailEmailService) {
        this.gmailEmailService = gmailEmailService;
        this.mailboxConfigService = mailboxConfigService;
        this.userService = userService;
        this.errorService = errorService;
    }

    // ---- Mailbox Config ----

    @GetMapping("/mailboxes")
    public ApiResponse<List<MailboxConfigDto>> listMailboxes() {
        return ApiResponse.ok(mailboxConfigService.listAll());
    }

    @GetMapping("/mailboxes/{id}")
    public ApiResponse<MailboxConfigDto> getMailbox(@PathVariable String id) {
        return ApiResponse.ok(mailboxConfigService.getById(id));
    }

    @PostMapping("/mailboxes")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<MailboxConfigDto> createMailbox(@Valid @RequestBody MailboxConfigDto.Request req) {
        return ApiResponse.ok(mailboxConfigService.create(req));
    }

    @PutMapping("/mailboxes/{id}")
    public ApiResponse<MailboxConfigDto> updateMailbox(@PathVariable String id,
                                                       @Valid @RequestBody MailboxConfigDto.Request req) {
        return ApiResponse.ok(mailboxConfigService.update(id, req));
    }

    @DeleteMapping("/mailboxes/{id}")
    public ApiResponse<Void> deleteMailbox(@PathVariable String id) {
        mailboxConfigService.delete(id);
        gmailEmailService.closeStore(id);
        return ApiResponse.ok(null);
    }

    @PutMapping("/mailboxes/reorder")
    public ApiResponse<Void> reorderMailboxes(@RequestBody ReorderRequest req) {
        mailboxConfigService.reorder(req);
        return ApiResponse.ok(null);
    }

    // ---- Users ----

    @GetMapping("/users")
    public ApiResponse<List<UserDto>> listUsers() {
        return ApiResponse.ok(userService.listAll());
    }

    @GetMapping("/users/{id}")
    public ApiResponse<UserDto> getUser(@PathVariable String id) {
        return ApiResponse.ok(userService.getById(id));
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserDto> createUser(@Valid @RequestBody UserDto.CreateRequest req) {
        return ApiResponse.ok(userService.create(req));
    }

    @PutMapping("/users/{id}")
    public ApiResponse<UserDto> updateUser(@PathVariable String id,
                                           @RequestBody UserDto.UpdateRequest req) {
        return ApiResponse.ok(userService.update(id, req));
    }

    @DeleteMapping("/users/{id}")
    public ApiResponse<Void> deleteUser(@PathVariable String id) {
        userService.delete(id);
        return ApiResponse.ok(null);
    }

    // ---- Access Management ----

    @PostMapping("/access")
    public ApiResponse<Void> grantAccess(@Valid @RequestBody AccessGrantRequest req) {
        userService.grantAccess(req);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/access")
    public ApiResponse<Void> revokeAccess(@RequestParam String userId, @RequestParam String mailboxConfigId) {
        userService.revokeAccess(userId, mailboxConfigId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/access/user/{userId}")
    public ApiResponse<List<MailboxConfigDto>> getUserMailboxes(@PathVariable String userId) {
        return ApiResponse.ok(userService.getAccessibleMailboxes(userId));
    }

    // ---- Error Logs ----

    @GetMapping("/errors")
    public ApiResponse<List<ErrorLogDto>> getAllErrors(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "50") int size
    ) {
        return ApiResponse.ok(errorService.getAll(page, size));
    }

    @GetMapping("/errors/mailbox/{mailboxId}")
    public ApiResponse<List<ErrorLogDto>> getMailboxErrors(
        @PathVariable String mailboxId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "50") int size
    ) {
        return ApiResponse.ok(errorService.getByMailbox(mailboxId, page, size));
    }

    @PatchMapping("/errors/{errorId}/resolve")
    public ApiResponse<Void> resolveError(@PathVariable String errorId) {
        errorService.markResolved(errorId);
        return ApiResponse.ok(null);
    }
}
