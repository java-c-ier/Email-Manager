package com.emailmanager.service;

import com.emailmanager.config.CacheConfig;
import com.emailmanager.dto.EmailDto;
import com.emailmanager.dto.PagedResponse;
import com.emailmanager.entity.MailboxConfig;
import com.emailmanager.exception.GraphApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.http.*;

import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;

@Service
public class MailboxEmailService {

    private static final Logger log = LoggerFactory.getLogger(MailboxEmailService.class);

    private final RestTemplate restTemplate;
    private final MailboxConfigService configService;
    private final ObjectMapper objectMapper;
    private final int pageSize;
    private final CacheManager cacheManager;
    private final Executor graphExecutor;

    public MailboxEmailService(
        RestTemplate graphRestTemplate,
        MailboxConfigService configService,
        ObjectMapper objectMapper,
        CacheManager cacheManager,
        @Qualifier("graphExecutor") Executor graphExecutor,
        @Value("${app.graph.page-size:50}") int pageSize
    ) {
        this.restTemplate = graphRestTemplate;
        this.configService = configService;
        this.objectMapper = objectMapper;
        this.cacheManager = cacheManager;
        this.graphExecutor = graphExecutor;
        this.pageSize = pageSize;
    }

    // The token cache is used programmatically: @Cacheable/@CacheEvict on methods called from within
    // this class are skipped by Spring's proxy, so every Graph request used to fetch a fresh token.
    private Cache tokenCache() {
        return cacheManager.getCache(CacheConfig.GRAPH_TOKEN_CACHE);
    }

    public void evictToken(String mailboxConfigId) {
        log.info("Evicting expired Graph token for {}", mailboxConfigId);
        tokenCache().evict(mailboxConfigId);
    }

    /** Waits for a parallel Graph call, rethrowing its original exception (e.g. GraphApiException). */
    private static <T> T await(CompletableFuture<T> future) {
        try {
            return future.join();
        } catch (CompletionException e) {
            if (e.getCause() instanceof RuntimeException re) throw re;
            throw e;
        }
    }

    /** graphGet with automatic token-refresh on 401. */
    private JsonNode graphGetAutoRefresh(String url, String mailboxConfigId, HttpHeaders extraHeaders) {
        String token = acquireToken(mailboxConfigId);
        try {
            return graphGet(url, token, extraHeaders);
        } catch (GraphApiException e) {
            if (e.getGraphStatusCode() == 401) {
                log.warn("Graph token expired for {}, refreshing", mailboxConfigId);
                evictToken(mailboxConfigId);
                return graphGet(url, acquireToken(mailboxConfigId), extraHeaders);
            }
            throw e;
        }
    }

    public String acquireToken(String mailboxConfigId) {
        String cached = tokenCache().get(mailboxConfigId, String.class);
        if (cached != null) return cached;
        String token = fetchToken(mailboxConfigId);
        tokenCache().put(mailboxConfigId, token);
        return token;
    }

    private String fetchToken(String mailboxConfigId) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        String clientSecret = config.getClientSecret();

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", config.getClientId());
        form.add("client_secret", clientSecret);
        form.add("scope", "https://graph.microsoft.com/.default");
        form.add("grant_type", "client_credentials");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        try {
            ResponseEntity<JsonNode> response = restTemplate.exchange(
                config.getTokenUrl(), HttpMethod.POST,
                new HttpEntity<>(form, headers), JsonNode.class);

            JsonNode body = response.getBody();
            if (body == null || !body.has("access_token")) {
                throw new GraphApiException("Token response missing access_token");
            }
            return body.get("access_token").asText();
        } catch (HttpStatusCodeException e) {
            throw new GraphApiException("Token acquisition failed: " + e.getResponseBodyAsString(), e.getStatusCode().value());
        } catch (GraphApiException e) {
            throw e;
        } catch (Exception e) {
            throw new GraphApiException("Token acquisition error: " + e.getMessage());
        }
    }

    /** Builds a KQL subject query, e.g. "foo bar" -> subject:foo subject:bar. Returns null if nothing searchable. */
    private static String subjectSearchParam(String search) {
        if (search == null) return null;
        String terms = java.util.Arrays.stream(search.split("\\s+"))
            .map(w -> w.replaceAll("[\"\\\\():]", ""))
            .filter(w -> !w.isEmpty())
            .map(w -> "subject:" + w)
            .collect(java.util.stream.Collectors.joining(" "));
        if (terms.isEmpty()) return null;
        return URLEncoder.encode("\"" + terms + "\"", StandardCharsets.UTF_8).replace("+", "%20");
    }

    /**
     * $filter for a received date range, read state and subject words (any of them may be null).
     * Graph requires the $orderby property (receivedDateTime) to come first.
     */
    private static String messageFilter(Instant from, Instant to, Boolean read, String search) {
        List<String> clauses = new ArrayList<>();
        if (from != null) clauses.add("receivedDateTime ge " + from);
        if (to != null) clauses.add("receivedDateTime le " + to);
        if (clauses.isEmpty()) clauses.add("receivedDateTime ge 1900-01-01T00:00:00Z");
        if (read != null) clauses.add("isRead eq " + read);
        if (search != null) {
            for (String word : search.trim().split("\\s+")) {
                if (!word.isEmpty()) clauses.add("contains(subject,'" + word.replace("'", "''") + "')");
            }
        }
        return URLEncoder.encode(String.join(" and ", clauses), StandardCharsets.UTF_8).replace("+", "%20");
    }

    public PagedResponse<EmailDto> listEmails(String mailboxConfigId, String folder, String nextLink, int size, String search, Instant from, Instant to, Boolean read) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        int top = (size > 0) ? size : pageSize;

        String url;
        boolean isFirstPage = (nextLink == null || nextLink.isBlank());
        // $search can't be combined with $filter, so with a date or read filter the subject words go into the filter.
        boolean filtered = from != null || to != null || read != null;
        String searchParam = filtered ? null : subjectSearchParam(search);

        if (isFirstPage) {
            // $search can't be combined with $orderby; Graph returns search hits newest-first.
            url = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail()
                + "/mailFolders/" + folder
                + "/messages?$top=" + top
                + "&$count=true"
                + "&$select=id,subject,bodyPreview,isRead,receivedDateTime,sentDateTime,sender,toRecipients,hasAttachments,importance,webLink"
                + (searchParam != null ? "&$search=" + searchParam : "&$orderby=receivedDateTime%20desc")
                + (filtered ? "&$filter=" + messageFilter(from, to, read, search) : "");
        } else {
            url = nextLink;
        }

        HttpHeaders extraHeaders = new HttpHeaders();
        if (isFirstPage) extraHeaders.set("ConsistencyLevel", "eventual");

        // Unread count is a separate Graph call — run it alongside the message list instead of after it.
        CompletableFuture<Long> unreadFuture = null;
        if (isFirstPage && searchParam == null && !filtered) {
            String folderUrl = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail()
                + "/mailFolders/" + folder + "?$select=unreadItemCount";
            unreadFuture = CompletableFuture.supplyAsync(() -> {
                try {
                    JsonNode folderNode = graphGetAutoRefresh(folderUrl, mailboxConfigId, null);
                    return folderNode.path("unreadItemCount").isMissingNode() ? null : folderNode.path("unreadItemCount").asLong();
                } catch (Exception ignored) {
                    return null;
                }
            }, graphExecutor);
        }

        JsonNode response = graphGetAutoRefresh(url, mailboxConfigId, extraHeaders);
        List<EmailDto> emails = parseEmailList(response.path("value"));
        String next = extractNextLink(response);
        Long totalCount = isFirstPage ? extractTotalCount(response) : null;
        Long unreadCount = unreadFuture != null ? unreadFuture.join() : null;
        return new PagedResponse<>(emails, next, totalCount, unreadCount);
    }

    public EmailDto getEmail(String mailboxConfigId, String messageId) {
        return getEmail(mailboxConfigId, messageId, true);
    }

    public EmailDto getEmail(String mailboxConfigId, String messageId, boolean autoMarkRead) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        String url = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail()
            + "/messages/" + messageId + "?$select=id,subject,body,isRead,receivedDateTime,sentDateTime,sender,toRecipients,ccRecipients,hasAttachments,importance,webLink";
        JsonNode node = graphGetAutoRefresh(url, mailboxConfigId, null);
        // acquireToken returns the cached (possibly just-refreshed) token
        String token = acquireToken(mailboxConfigId);
        EmailDto dto = parseEmail(node);

        // The attachment list, mark-as-read and inline-image lookups are independent — run them together.
        CompletableFuture<List<EmailDto.AttachmentDto>> attachmentsFuture = dto.isHasAttachments()
            ? CompletableFuture.supplyAsync(() -> fetchAttachments(config, token, messageId), graphExecutor)
            : null;
        CompletableFuture<Void> markReadFuture = null;
        if (autoMarkRead && !dto.isRead()) {
            String patchUrl = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail() + "/messages/" + messageId;
            markReadFuture = CompletableFuture.runAsync(() -> graphPatch(patchUrl, token, "{\"isRead\":true}"), graphExecutor);
        }

        if ("html".equalsIgnoreCase(dto.getBodyContentType())
                && dto.getBodyContent() != null
                && dto.getBodyContent().contains("cid:")) {
            dto.setBodyContent(resolveInlineImages(config, token, messageId, dto.getBodyContent()));
        }

        if (attachmentsFuture != null) dto.setAttachments(await(attachmentsFuture));
        if (markReadFuture != null) {
            await(markReadFuture);
            dto.setRead(true);
        }
        return dto;
    }

    /** Attachment names/types/sizes only ($select excludes contentBytes). Inline images are skipped. */
    private List<EmailDto.AttachmentDto> fetchAttachments(MailboxConfig config, String token, String messageId) {
        List<EmailDto.AttachmentDto> list = new ArrayList<>();
        String url = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail()
            + "/messages/" + messageId + "/attachments?$select=id,name,contentType,size,isInline";
        try {
            for (JsonNode att : graphGet(url, token, null).path("value")) {
                if (att.path("isInline").asBoolean(false)) continue;
                list.add(new EmailDto.AttachmentDto(text(att, "id"), text(att, "name"), text(att, "contentType"), att.path("size").asLong(0)));
            }
        } catch (Exception e) {
            log.warn("Could not list attachments for {}: {}", messageId, e.getMessage());
        }
        return list;
    }

    /** Earlier messages in the same conversation (all folders), oldest first. The opened message and anything newer are excluded. */
    public List<EmailDto> getThread(String mailboxConfigId, String messageId) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        String base = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail() + "/messages";

        JsonNode self = graphGetAutoRefresh(base + "/" + messageId + "?$select=conversationId,receivedDateTime", mailboxConfigId, null);
        String conversationId = text(self, "conversationId");
        String openedAt = text(self, "receivedDateTime");
        if (conversationId == null || openedAt == null) return List.of();

        // $orderby can't be combined with a conversationId filter (InefficientFilter), so sort below.
        String filter = URLEncoder.encode("conversationId eq '" + conversationId.replace("'", "''") + "'", StandardCharsets.UTF_8)
            .replace("+", "%20");
        String url = base + "?$filter=" + filter + "&$top=50"
            + "&$select=id,subject,bodyPreview,body,isRead,receivedDateTime,sentDateTime,sender,toRecipients,ccRecipients,hasAttachments,importance,webLink";
        List<EmailDto> thread = parseEmailList(graphGetAutoRefresh(url, mailboxConfigId, null).path("value"));
        // ISO-8601 UTC timestamps compare correctly as strings; drops the opened message itself and newer ones.
        thread.removeIf(e -> e.getReceivedDateTime() == null || e.getReceivedDateTime().compareTo(openedAt) >= 0);
        thread.sort(Comparator.comparing(e -> e.getReceivedDateTime() == null ? "" : e.getReceivedDateTime()));

        String token = acquireToken(mailboxConfigId);
        List<CompletableFuture<Void>> lookups = new ArrayList<>();
        for (EmailDto e : thread) {
            if (e.isHasAttachments()) {
                lookups.add(CompletableFuture.runAsync(() -> e.setAttachments(fetchAttachments(config, token, e.getId())), graphExecutor));
            }
        }
        lookups.forEach(CompletableFuture::join);
        return thread;
    }

    /**
     * Streams one attachment straight from Graph to the sink; nothing is buffered in full or stored.
     * fileName/contentType come from the attachment list the page already has, so no metadata call is needed.
     */
    public void downloadAttachment(String mailboxConfigId, String messageId, String attachmentId,
                                   String fileName, String contentType, AttachmentSink sink) {
        if (attachmentId == null || !attachmentId.matches("[A-Za-z0-9_=+/\\-]{1,1024}")) {
            throw new GraphApiException("Invalid attachment reference");
        }
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        URI url = URI.create(config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail()
            + "/messages/" + messageId + "/attachments/"
            + URLEncoder.encode(attachmentId, StandardCharsets.UTF_8).replace("+", "%20") + "/$value");

        for (int attempt = 1; ; attempt++) {
            String token = acquireToken(mailboxConfigId);
            try {
                restTemplate.execute(url, HttpMethod.GET,
                    req -> req.getHeaders().setBearerAuth(token),
                    resp -> {
                        try (java.io.InputStream in = resp.getBody();
                             java.io.OutputStream out = sink.open(fileName, contentType)) {
                            in.transferTo(out);
                        }
                        return null;
                    });
                return;
            } catch (HttpStatusCodeException e) {
                if (e.getStatusCode().value() == 401 && attempt == 1) { // cached token expired — refresh once
                    evictToken(mailboxConfigId);
                    continue;
                }
                throw new GraphApiException("Attachment download failed: " + e.getResponseBodyAsString(), e.getStatusCode().value());
            } catch (GraphApiException e) {
                throw e;
            } catch (Exception e) {
                throw new GraphApiException("Attachment download error: " + e.getMessage());
            }
        }
    }

    private String resolveInlineImages(MailboxConfig config, String token, String messageId, String html) {
        String attUrl = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail()
            + "/messages/" + messageId + "/attachments";
        try {
            JsonNode response = graphGet(attUrl, token, null);
            JsonNode attachments = response.path("value");
            if (!attachments.isArray()) return html;
            for (JsonNode att : attachments) {
                if (!att.path("isInline").asBoolean(false)) continue;
                String contentId = text(att, "contentId");
                String contentType = text(att, "contentType");
                String contentBytes = text(att, "contentBytes");
                if (contentId == null || contentType == null || contentBytes == null) continue;
                String dataUri = "data:" + contentType + ";base64," + contentBytes;
                // contentId may appear with or without angle brackets in the HTML src
                html = html.replace("cid:" + contentId, dataUri);
                // strip angle brackets variant: src="cid:<id>"
                if (contentId.startsWith("<") && contentId.endsWith(">")) {
                    html = html.replace("cid:" + contentId.substring(1, contentId.length() - 1), dataUri);
                } else {
                    html = html.replace("cid:<" + contentId + ">", dataUri);
                }
            }
        } catch (Exception e) {
            log.warn("Could not resolve inline images for {}: {}", messageId, e.getMessage());
        }
        return html;
    }

    public void markAsRead(String mailboxConfigId, String messageId, boolean isRead) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        String token = acquireToken(mailboxConfigId);
        String url = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail() + "/messages/" + messageId;
        graphPatch(url, token, "{\"isRead\":" + isRead + "}");
    }

    public void deleteEmail(String mailboxConfigId, String messageId) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        String token = acquireToken(mailboxConfigId);
        String url = config.getGraphBaseUrl() + "/users/" + config.getMailboxEmail() + "/messages/" + messageId;
        graphDelete(url, token);
    }

    private JsonNode graphGet(String url, String token, HttpHeaders extraHeaders) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        if (extraHeaders != null) headers.addAll(extraHeaders);
        try {
            // Use URI.create() so RestTemplate skips its UriTemplateHandler / encode() step.
            // Without this, percent-encoded chars in @odata.nextLink get double-encoded (%20 → %2520).
            ResponseEntity<JsonNode> response = restTemplate.exchange(
                URI.create(url), HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
            return response.getBody();
        } catch (HttpStatusCodeException e) {
            throw new GraphApiException("GET failed: " + e.getResponseBodyAsString(), e.getStatusCode().value());
        } catch (Exception e) {
            throw new GraphApiException("GET error: " + e.getMessage());
        }
    }

    private void graphPatch(String url, String token, String body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);
        try {
            restTemplate.exchange(URI.create(url), HttpMethod.PATCH, new HttpEntity<>(body, headers), Void.class);
        } catch (HttpStatusCodeException e) {
            throw new GraphApiException("PATCH failed: " + e.getResponseBodyAsString(), e.getStatusCode().value());
        } catch (Exception e) {
            throw new GraphApiException("PATCH error: " + e.getMessage());
        }
    }

    private void graphDelete(String url, String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        try {
            restTemplate.exchange(URI.create(url), HttpMethod.DELETE, new HttpEntity<>(headers), Void.class);
        } catch (HttpStatusCodeException e) {
            throw new GraphApiException("DELETE failed: " + e.getResponseBodyAsString(), e.getStatusCode().value());
        } catch (Exception e) {
            throw new GraphApiException("DELETE error: " + e.getMessage());
        }
    }

    private List<EmailDto> parseEmailList(JsonNode values) {
        List<EmailDto> list = new ArrayList<>();
        if (values != null && values.isArray()) {
            for (JsonNode node : values) {
                list.add(parseEmail(node));
            }
        }
        return list;
    }

    private EmailDto parseEmail(JsonNode node) {
        EmailDto dto = new EmailDto();
        dto.setId(text(node, "id"));
        dto.setSubject(text(node, "subject"));
        dto.setBodyPreview(text(node, "bodyPreview"));
        dto.setRead(node.path("isRead").asBoolean(false));
        dto.setReceivedDateTime(text(node, "receivedDateTime"));
        dto.setSentDateTime(text(node, "sentDateTime"));
        dto.setHasAttachments(node.path("hasAttachments").asBoolean(false));
        dto.setImportance(text(node, "importance"));
        dto.setWebLink(text(node, "webLink"));

        JsonNode body = node.path("body");
        if (!body.isMissingNode()) {
            dto.setBodyContent(text(body, "content"));
            dto.setBodyContentType(text(body, "contentType"));
        }

        JsonNode sender = node.path("sender").path("emailAddress");
        if (!sender.isMissingNode()) {
            EmailDto.SenderDto s = new EmailDto.SenderDto();
            s.setName(text(sender, "name"));
            s.setAddress(text(sender, "address"));
            dto.setSender(s);
        }

        JsonNode recipients = node.path("toRecipients");
        if (recipients.isArray()) {
            List<EmailDto.RecipientDto> rcpts = new ArrayList<>();
            for (JsonNode r : recipients) {
                JsonNode ea = r.path("emailAddress");
                EmailDto.RecipientDto rd = new EmailDto.RecipientDto();
                rd.setName(text(ea, "name"));
                rd.setAddress(text(ea, "address"));
                rcpts.add(rd);
            }
            dto.setToRecipients(rcpts);
        }

        JsonNode cc = node.path("ccRecipients");
        if (cc.isArray()) {
            List<EmailDto.RecipientDto> ccList = new ArrayList<>();
            for (JsonNode r : cc) {
                JsonNode ea = r.path("emailAddress");
                EmailDto.RecipientDto rd = new EmailDto.RecipientDto();
                rd.setName(text(ea, "name"));
                rd.setAddress(text(ea, "address"));
                ccList.add(rd);
            }
            dto.setCcRecipients(ccList);
        }
        return dto;
    }

    private String text(JsonNode node, String field) {
        JsonNode f = node.path(field);
        return f.isMissingNode() || f.isNull() ? null : f.asText();
    }

    private String extractNextLink(JsonNode response) {
        JsonNode nextLink = response.path("@odata.nextLink");
        if (nextLink.isMissingNode() || nextLink.isNull()) return null;
        return nextLink.asText();
    }

    private Long extractTotalCount(JsonNode response) {
        JsonNode count = response.path("@odata.count");
        if (count.isMissingNode() || count.isNull()) return null;
        return count.asLong();
    }
}
