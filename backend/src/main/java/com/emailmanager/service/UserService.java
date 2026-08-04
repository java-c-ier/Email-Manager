package com.emailmanager.service;

import com.emailmanager.dto.AccessGrantRequest;
import com.emailmanager.dto.MailboxConfigDto;
import com.emailmanager.dto.UserDto;
import com.emailmanager.entity.MailboxConfig;
import com.emailmanager.entity.MailboxUserAccess;
import com.emailmanager.entity.User;
import com.emailmanager.exception.AppException;
import com.emailmanager.exception.NotFoundException;
import com.emailmanager.repository.MailboxUserAccessRepository;
import com.emailmanager.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserRepository userRepo;
    private final MailboxUserAccessRepository accessRepo;
    private final MailboxConfigService mailboxConfigService;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepo, MailboxUserAccessRepository accessRepo,
                       MailboxConfigService mailboxConfigService, PasswordEncoder passwordEncoder) {
        this.userRepo = userRepo;
        this.accessRepo = accessRepo;
        this.mailboxConfigService = mailboxConfigService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UserDto> listAll() {
        return userRepo.findAll().stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public UserDto getById(String id) {
        return toDto(findUserOrThrow(id));
    }

    @Transactional
    public UserDto create(UserDto.CreateRequest req) {
        if (userRepo.existsByUsername(req.getUsername())) {
            throw new AppException("Username already exists: " + req.getUsername(), HttpStatus.CONFLICT, "DUPLICATE_USERNAME");
        }
        if (userRepo.existsByEmail(req.getEmail())) {
            throw new AppException("Email already exists: " + req.getEmail(), HttpStatus.CONFLICT, "DUPLICATE_EMAIL");
        }
        User user = new User();
        user.setUsername(req.getUsername());
        user.setEmail(req.getEmail());
        user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        user.setFullName(req.getFullName());
        user.setRole(req.getRole() != null ? req.getRole() : "User");
        return toDto(userRepo.save(user));
    }

    @Transactional
    public UserDto update(String id, UserDto.UpdateRequest req) {
        User user = findUserOrThrow(id);
        if (req.getEmail() != null) user.setEmail(req.getEmail());
        if (req.getFullName() != null) user.setFullName(req.getFullName());
        if (req.getPassword() != null && !req.getPassword().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        }
        if (req.getStatus() != null) user.setStatus(req.getStatus());
        return toDto(userRepo.save(user));
    }

    @Transactional
    public void delete(String id) {
        User user = findUserOrThrow(id);
        accessRepo.deleteAllByUserId(id);
        userRepo.delete(user);
    }

    @Transactional
    public void grantAccess(AccessGrantRequest req) {
        User user = findUserOrThrow(req.getUserId());
        MailboxConfig config = mailboxConfigService.findOrThrow(req.getMailboxConfigId());

        MailboxUserAccess access = accessRepo
            .findByUser_IdAndMailboxConfig_Id(req.getUserId(), req.getMailboxConfigId())
            .orElse(new MailboxUserAccess());

        access.setUser(user);
        access.setMailboxConfig(config);
        access.setCanRead(req.isCanRead());
        access.setCanMarkUnread(req.isCanMarkUnread());
        access.setCanDelete(req.isCanDelete());
        access.setStatus("ACTIVE");
        accessRepo.save(access);
    }

    @Transactional
    public void revokeAccess(String userId, String mailboxConfigId) {
        MailboxUserAccess access = accessRepo.findByUser_IdAndMailboxConfig_Id(userId, mailboxConfigId)
            .orElseThrow(() -> new NotFoundException("MailboxUserAccess", userId + "/" + mailboxConfigId));
        access.setStatus("REVOKED");
        accessRepo.save(access);
    }

    @Transactional(readOnly = true)
    public List<MailboxConfigDto> getAllActiveMailboxes() {
        return mailboxConfigService.listActive();
    }

    @Transactional(readOnly = true)
    public List<MailboxConfigDto> getAccessibleMailboxes(String userId) {
        return accessRepo.findActiveByUserId(userId).stream()
            .map(a -> {
                MailboxConfigDto dto = new MailboxConfigDto();
                MailboxConfig c = a.getMailboxConfig();
                dto.setId(c.getId());
                dto.setConfigName(c.getConfigName());
                dto.setMailboxEmail(c.getMailboxEmail());
                dto.setProvider(c.getProvider() != null ? c.getProvider().name() : null);
                dto.setStatus(c.getStatus());
                dto.setSortOrder(c.getSortOrder());
                // include per-mailbox permissions so frontend can adapt behaviour
                dto.setCanMarkUnread(a.isCanMarkUnread());
                dto.setCanDelete(a.isCanDelete());
                return dto;
            })
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public MailboxUserAccess getAccessOrThrow(String userId, String mailboxConfigId) {
        return accessRepo.findByUser_IdAndMailboxConfig_Id(userId, mailboxConfigId)
            .filter(a -> "ACTIVE".equals(a.getStatus()))
            .orElseThrow(() -> new AppException("No active access for this mailbox", HttpStatus.FORBIDDEN, "ACCESS_DENIED"));
    }

    public User findUserByUsername(String username) {
        return userRepo.findByUsername(username)
            .orElseThrow(() -> new NotFoundException("User", username));
    }

    @Transactional
    public void changePassword(String username, String currentPassword, String newPassword, boolean requireCurrentPassword) {
        User user = findUserByUsername(username);
        if (requireCurrentPassword) {
            if (currentPassword == null || currentPassword.isBlank()) {
                throw new AppException("Current password is required", HttpStatus.BAD_REQUEST, "MISSING_CURRENT_PASSWORD");
            }
            if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
                throw new AppException("Current password is incorrect", HttpStatus.BAD_REQUEST, "WRONG_PASSWORD");
            }
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepo.save(user);
    }

    private User findUserOrThrow(String id) {
        return userRepo.findById(id).orElseThrow(() -> new NotFoundException("User", id));
    }

    private UserDto toDto(User u) {
        UserDto dto = new UserDto();
        dto.setId(u.getId());
        dto.setUsername(u.getUsername());
        dto.setEmail(u.getEmail());
        dto.setFullName(u.getFullName());
        dto.setRole(u.getRole());
        dto.setStatus(u.getStatus());
        dto.setCreatedDate(u.getCreatedDate());
        return dto;
    }
}
