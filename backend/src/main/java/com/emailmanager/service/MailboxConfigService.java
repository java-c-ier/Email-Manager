package com.emailmanager.service;

import com.emailmanager.dto.MailboxConfigDto;
import com.emailmanager.dto.ReorderRequest;
import com.emailmanager.entity.MailboxConfig;
import com.emailmanager.entity.MailboxProvider;
import com.emailmanager.exception.AppException;
import com.emailmanager.exception.NotFoundException;
import com.emailmanager.repository.MailboxConfigRepository;
import com.emailmanager.repository.MailboxErrorLogRepository;
import com.emailmanager.repository.MailboxUserAccessRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class MailboxConfigService {

    private final MailboxConfigRepository repo;
    private final MailboxUserAccessRepository accessRepo;
    private final MailboxErrorLogRepository errorLogRepo;
    private final CacheManager cacheManager;
    private final String tokenUrlTemplate;

    public MailboxConfigService(
        MailboxConfigRepository repo,
        MailboxUserAccessRepository accessRepo,
        MailboxErrorLogRepository errorLogRepo,
        CacheManager cacheManager,
        @Value("${app.graph.token-url-template}") String tokenUrlTemplate
    ) {
        this.repo = repo;
        this.accessRepo = accessRepo;
        this.errorLogRepo = errorLogRepo;
        this.cacheManager = cacheManager;
        this.tokenUrlTemplate = tokenUrlTemplate;
    }

    @Transactional(readOnly = true)
    public List<MailboxConfigDto> listActive() {
        return repo.findAllByStatusOrderBySortOrderAscCreatedDateAsc("ACTIVE")
                   .stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<MailboxConfigDto> listAll() {
        return repo.findAllByOrderBySortOrderAscCreatedDateAsc()
                   .stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public void reorder(ReorderRequest req) {
        if (req.getItems() == null || req.getItems().isEmpty()) return;
        java.util.Map<String, Integer> orderMap = new java.util.HashMap<>();
        req.getItems().forEach(item -> orderMap.put(item.getId(), item.getSortOrder()));
        java.util.List<MailboxConfig> toSave = repo.findAllById(orderMap.keySet());
        toSave.forEach(config -> config.setSortOrder(orderMap.get(config.getId())));
        repo.saveAll(toSave);
    }

    @Transactional(readOnly = true)
    public MailboxConfigDto getById(String id) {
        return toDto(findOrThrow(id));
    }

    @Transactional
    public MailboxConfigDto create(MailboxConfigDto.Request req) {
        MailboxProvider provider = parseProvider(req.getProvider());
        validateProviderFields(req, provider, true);

        MailboxConfig config = new MailboxConfig();
        config.setProvider(provider);
        config.setConfigName(deriveConfigName(req.getMailboxEmail()));
        config.setMailboxEmail(req.getMailboxEmail());
        config.setClientSecret(req.getClientSecret());

        if (provider == MailboxProvider.AZURE) {
            config.setClientId(req.getClientId() != null ? req.getClientId() : "");
            config.setTenantId(req.getTenantId());
            config.setTokenUrl(buildAzureTokenUrl(req.getTenantId()));
            config.setGraphBaseUrl("https://graph.microsoft.com/v1.0");
        } else {
            config.setClientId("");
            config.setTenantId("");
            config.setTokenUrl("");
            config.setGraphBaseUrl("");
        }
        return toDto(repo.save(config));
    }

    @Transactional
    public MailboxConfigDto update(String id, MailboxConfigDto.Request req) {
        MailboxConfig config = findOrThrow(id);
        MailboxProvider provider = parseProvider(req.getProvider());
        validateProviderFields(req, provider, false);

        config.setProvider(provider);
        config.setConfigName(deriveConfigName(req.getMailboxEmail()));
        config.setMailboxEmail(req.getMailboxEmail());
        if ("ACTIVE".equals(req.getStatus()) || "INACTIVE".equals(req.getStatus())) {
            config.setStatus(req.getStatus());
        }

        if (req.getClientSecret() != null && !req.getClientSecret().isBlank()) {
            config.setClientSecret(req.getClientSecret());
        }

        if (provider == MailboxProvider.AZURE) {
            config.setClientId(req.getClientId() != null ? req.getClientId() : "");
            config.setTenantId(req.getTenantId());
            config.setTokenUrl(buildAzureTokenUrl(req.getTenantId()));
            config.setGraphBaseUrl("https://graph.microsoft.com/v1.0");
        } else {
            config.setClientId("");
            config.setTenantId("");
            config.setTokenUrl("");
            config.setGraphBaseUrl("");
        }
        evictCachedToken(id); // credentials/tenant may have changed
        return toDto(repo.save(config));
    }

    private void evictCachedToken(String id) {
        var cache = cacheManager.getCache(com.emailmanager.config.CacheConfig.GRAPH_TOKEN_CACHE);
        if (cache != null) cache.evict(id);
    }

    /** Permanently removes the mailbox and the access grants / error logs that reference it. */
    @Transactional
    public void delete(String id) {
        MailboxConfig config = findOrThrow(id);
        accessRepo.deleteAllByMailboxId(id);
        errorLogRepo.deleteAllByMailboxId(id);
        repo.delete(config);
        evictCachedToken(id);
    }

    public MailboxConfig findOrThrow(String id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("MailboxConfig", id));
    }

    private MailboxProvider parseProvider(String provider) {
        try {
            return MailboxProvider.valueOf(provider.toUpperCase());
        } catch (Exception e) {
            throw new AppException("Invalid provider: " + provider, HttpStatus.BAD_REQUEST, "INVALID_PROVIDER");
        }
    }

    private void validateProviderFields(MailboxConfigDto.Request req, MailboxProvider provider, boolean isCreate) {
        if (provider == MailboxProvider.AZURE) {
            if (req.getTenantId() == null || req.getTenantId().isBlank()) {
                throw new AppException("tenantId is required for Azure mailboxes", HttpStatus.BAD_REQUEST, "MISSING_TENANT_ID");
            }
        }
    }

    private String buildAzureTokenUrl(String tenantId) {
        return tokenUrlTemplate.replace("{tenantId}", tenantId);
    }

    private String deriveConfigName(String mailboxEmail) {
        return mailboxEmail != null ? mailboxEmail.split("@")[0] : "mailbox";
    }

    private MailboxConfigDto toDto(MailboxConfig c) {
        MailboxConfigDto dto = new MailboxConfigDto();
        dto.setId(c.getId());
        dto.setProvider(c.getProvider() != null ? c.getProvider().name() : "AZURE");
        dto.setConfigName(c.getConfigName());
        dto.setMailboxEmail(c.getMailboxEmail());
        dto.setClientId(c.getClientId());
        dto.setClientSecret(c.getClientSecret());
        dto.setTenantId(c.getTenantId());
        dto.setTokenUrl(c.getTokenUrl());
        dto.setGraphBaseUrl(c.getGraphBaseUrl());
        dto.setStatus(c.getStatus());
        dto.setSortOrder(c.getSortOrder());
        dto.setCreatedDate(c.getCreatedDate());
        dto.setUpdatedDate(c.getUpdatedDate());
        return dto;
    }
}
