package com.emailmanager.service;

import com.emailmanager.dto.EmailDto;
import com.emailmanager.dto.PagedResponse;
import com.emailmanager.entity.MailboxConfig;
import com.emailmanager.exception.GraphApiException;
import jakarta.annotation.PreDestroy;
import jakarta.mail.*;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeUtility;
import jakarta.mail.search.AndTerm;
import jakarta.mail.search.ComparisonTerm;
import jakarta.mail.search.FlagTerm;
import jakarta.mail.search.SearchTerm;
import jakarta.mail.search.SentDateTerm;
import jakarta.mail.search.SubjectTerm;
import org.eclipse.angus.mail.imap.IMAPMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GmailEmailService {

    private static final Logger log = LoggerFactory.getLogger(GmailEmailService.class);
    private static final String IMAP_HOST = "imap.gmail.com";
    private static final int    IMAP_PORT = 993;

    private final MailboxConfigService configService;
    private final ConcurrentHashMap<String, Store> storeCache = new ConcurrentHashMap<>();

    public GmailEmailService(MailboxConfigService configService) {
        this.configService = configService;
    }

    // ── Connection ───────────────────────────────────────────────────────────────

    private Store connectStore(MailboxConfig config) throws MessagingException {
        String appPassword = config.getClientSecret();
        Properties props = new Properties();
        props.put("mail.store.protocol",         "imap");
        props.put("mail.imap.host",              IMAP_HOST);
        props.put("mail.imap.port",              String.valueOf(IMAP_PORT));
        props.put("mail.imap.ssl.enable",        "true");
        props.put("mail.imap.ssl.trust",         IMAP_HOST);
        props.put("mail.imap.connectiontimeout", "10000");
        props.put("mail.imap.timeout",           "10000");
        props.put("mail.imap.writetimeout",      "10000");
        // Default partial-fetch size is 16 KB (one round trip per chunk); larger chunks make big attachments far faster.
        props.put("mail.imap.fetchsize",         "1048576");
        props.put("mail.imap.auth.plain.disable","false");
        Session session = Session.getInstance(props);
        Store store = session.getStore("imap");
        log.info("Connecting IMAP for {}", config.getMailboxEmail());
        store.connect(IMAP_HOST, IMAP_PORT, config.getMailboxEmail(), appPassword);
        log.info("IMAP connected for {}", config.getMailboxEmail());
        return store;
    }

    /** Return a cached live Store, reconnecting automatically if the connection dropped. */
    private Store getStore(MailboxConfig config) throws MessagingException {
        String key = config.getId();
        Store cached = storeCache.get(key);
        if (cached != null && cached.isConnected()) {
            return cached;
        }
        if (cached != null) {
            try { cached.close(); } catch (Exception ignored) {}
            storeCache.remove(key);
        }
        Store fresh = connectStore(config);
        storeCache.put(key, fresh);
        return fresh;
    }

    /** Execute an IMAP operation with one automatic reconnect on failure. */
    private <T> T withStore(MailboxConfig config, StoreOperation<T> op) throws Exception {
        try {
            return op.run(getStore(config));
        } catch (MessagingException e) {
            log.warn("IMAP op failed ({}), reconnecting: {}", config.getMailboxEmail(), e.getMessage());
            storeCache.remove(config.getId());
            return op.run(getStore(config));
        }
    }

    @FunctionalInterface
    private interface StoreOperation<T> {
        T run(Store store) throws Exception;
    }

    /** Drop the cached IMAP connection for a mailbox (e.g. after it is deleted). */
    public void closeStore(String mailboxConfigId) {
        Store s = storeCache.remove(mailboxConfigId);
        if (s != null) { try { s.close(); } catch (Exception ignored) {} }
    }

    @PreDestroy
    public void closeAll() {
        storeCache.values().forEach(s -> { try { s.close(); } catch (Exception ignored) {} });
        storeCache.clear();
    }

    // ── Public API ───────────────────────────────────────────────────────────────

    /** Subject, date range and/or read state search over the whole folder; nextLink is a numeric offset into the (newest-first) hits. */
    private PagedResponse<EmailDto> searchEmails(MailboxConfig config, String folder, String search, Instant from, Instant to, Boolean read,
                                                 String nextLink, int size) throws Exception {
        return withStore(config, store -> {
            Folder imapFolder = store.getFolder(mapFolder(folder));
            try {
                imapFolder.open(Folder.READ_ONLY);
                Message[] hits = imapFolder.search(searchTerm(search, from, to, read));
                if (from != null || to != null) hits = withinRange(imapFolder, hits, search, from, to, read);
                int total = hits.length;
                int offset = 0;
                if (nextLink != null && !nextLink.isBlank()) {
                    try { offset = Integer.parseInt(nextLink); } catch (NumberFormatException ignored) {}
                }
                // IMAP returns ascending sequence order; page from the newest end.
                int end = total - offset;
                if (end < 1) return new PagedResponse<>(List.of(), null, (long) total, null);
                int start = Math.max(0, end - size);
                Message[] page = Arrays.copyOfRange(hits, start, end);
                FetchProfile fp = new FetchProfile();
                fp.add(FetchProfile.Item.ENVELOPE);
                fp.add(FetchProfile.Item.FLAGS);
                fp.add(UIDFolder.FetchProfileItem.UID);
                imapFolder.fetch(page, fp);

                UIDFolder uidFolder = (UIDFolder) imapFolder;
                List<EmailDto> emails = new ArrayList<>();
                for (int i = page.length - 1; i >= 0; i--) {
                    try { emails.add(toListDto(page[i], uidFolder)); }
                    catch (Exception e) { log.warn("Skip message in search: {}", e.getMessage()); }
                }
                int consumed = offset + page.length;
                return new PagedResponse<>(emails, consumed < total ? String.valueOf(consumed) : null, (long) total, null);
            } finally {
                if (imapFolder.isOpen()) imapFolder.close(false);
            }
        });
    }

    public PagedResponse<EmailDto> listEmails(String mailboxConfigId, String folder, String nextLink, int size, String search,
                                              Instant from, Instant to, Boolean read) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        try {
            boolean hasSearch = search != null && !search.isBlank();
            if (hasSearch || from != null || to != null || read != null) {
                return searchEmails(config, folder, hasSearch ? search.trim() : null, from, to, read, nextLink, size);
            }
            return withStore(config, store -> {
                Folder imapFolder = store.getFolder(mapFolder(folder));
                try {
                    imapFolder.open(Folder.READ_ONLY);
                    int total = imapFolder.getMessageCount();
                    long unread = imapFolder.getUnreadMessageCount();
                    if (total == 0) return new PagedResponse<>(List.of(), null, 0L, 0L);

                    int offset = 0;
                    if (nextLink != null && !nextLink.isBlank()) {
                        try { offset = Integer.parseInt(nextLink); } catch (NumberFormatException ignored) {}
                    }

                    int toSeq   = total - offset;
                    int fromSeq = Math.max(1, toSeq - size + 1);
                    if (toSeq < 1) return new PagedResponse<>(List.of(), null, (long) total);

                    Message[] messages = imapFolder.getMessages(fromSeq, toSeq);
                    FetchProfile fp = new FetchProfile();
                    fp.add(FetchProfile.Item.ENVELOPE);
                    fp.add(FetchProfile.Item.FLAGS);
                    fp.add(UIDFolder.FetchProfileItem.UID);
                    imapFolder.fetch(messages, fp);

                    List<Message> reversed = new ArrayList<>(Arrays.asList(messages));
                    Collections.reverse(reversed);

                    List<EmailDto> emails = new ArrayList<>();
                    UIDFolder uidFolder = (UIDFolder) imapFolder;
                    for (Message msg : reversed) {
                        try { emails.add(toListDto(msg, uidFolder)); }
                        catch (Exception e) { log.warn("Skip message in list: {}", e.getMessage()); }
                    }

                    int fetched = toSeq - fromSeq + 1;
                    String newNextLink = (offset + fetched < total) ? String.valueOf(offset + fetched) : null;
                    Long unreadVal = (offset == 0) ? unread : null;
                    return new PagedResponse<>(emails, newNextLink, (long) total, unreadVal);
                } finally {
                    if (imapFolder.isOpen()) imapFolder.close(false);
                }
            });
        } catch (GraphApiException e) {
            throw e;
        } catch (Exception e) {
            log.error("IMAP list failed for {}: {}", mailboxConfigId, e.getMessage(), e);
            throw new GraphApiException("IMAP list failed: " + e.getMessage());
        }
    }

    public EmailDto getEmail(String mailboxConfigId, String messageId) {
        return getEmail(mailboxConfigId, messageId, true);
    }

    public EmailDto getEmail(String mailboxConfigId, String messageId, boolean autoMarkRead) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        try {
            return withStore(config, store -> {
                Folder imapFolder = store.getFolder("INBOX");
                try {
                    imapFolder.open(Folder.READ_WRITE);
                    long uid = Long.parseLong(messageId);
                    UIDFolder uidFolder = (UIDFolder) imapFolder;
                    Message msg = uidFolder.getMessageByUID(uid);
                    if (msg == null) throw new GraphApiException("Message not found: " + messageId);

                    EmailDto dto = toFullDto(msg, uidFolder);
                    if (autoMarkRead && !msg.isSet(Flags.Flag.SEEN)) {
                        msg.setFlag(Flags.Flag.SEEN, true);
                        dto.setRead(true);
                    }
                    return dto;
                } finally {
                    if (imapFolder.isOpen()) imapFolder.close(false);
                }
            });
        } catch (GraphApiException e) {
            throw e;
        } catch (Exception e) {
            log.error("IMAP get failed for {}: {}", mailboxConfigId, e.getMessage(), e);
            throw new GraphApiException("IMAP get failed: " + e.getMessage());
        }
    }

    public void markAsRead(String mailboxConfigId, String messageId, boolean isRead) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        try {
            withStore(config, store -> {
                Folder imapFolder = store.getFolder("INBOX");
                try {
                    imapFolder.open(Folder.READ_WRITE);
                    long uid = Long.parseLong(messageId);
                    Message msg = ((UIDFolder) imapFolder).getMessageByUID(uid);
                    if (msg != null) msg.setFlag(Flags.Flag.SEEN, isRead);
                    return null;
                } finally {
                    if (imapFolder.isOpen()) imapFolder.close(false);
                }
            });
        } catch (Exception e) {
            throw new GraphApiException("IMAP mark-read failed: " + e.getMessage());
        }
    }

    public void deleteEmail(String mailboxConfigId, String messageId) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        try {
            withStore(config, store -> {
                Folder imapFolder = store.getFolder("INBOX");
                try {
                    imapFolder.open(Folder.READ_WRITE);
                    long uid = Long.parseLong(messageId);
                    Message msg = ((UIDFolder) imapFolder).getMessageByUID(uid);
                    if (msg != null) msg.setFlag(Flags.Flag.DELETED, true);
                    return null;
                } finally {
                    // expunge=true moves deleted messages to Trash in Gmail
                    if (imapFolder.isOpen()) imapFolder.close(true);
                }
            });
        } catch (Exception e) {
            throw new GraphApiException("IMAP delete failed: " + e.getMessage());
        }
    }

    // ── Parsing ──────────────────────────────────────────────────────────────────

    /** The date the app displays for a message. */
    private static Date shownDate(Message msg) throws MessagingException {
        return msg.getSentDate() != null ? msg.getSentDate() : msg.getReceivedDate();
    }

    /** IMAP date search is day-only and ignores timezones, so date bounds are widened or narrowed by this much. */
    private static final Duration DATE_PAD = Duration.ofDays(2);

    /**
     * IMAP can't compare times, so check them here — but only for hits near either end of the range.
     * Mails well inside it are identified by a narrower search, so a wide range doesn't fetch every envelope.
     */
    private static Message[] withinRange(Folder folder, Message[] hits, String search, Instant from, Instant to, Boolean read)
            throws MessagingException {
        Instant innerFrom = from == null ? null : from.plus(DATE_PAD.multipliedBy(2));
        Instant innerTo = to == null ? null : to.minus(DATE_PAD.multipliedBy(2));
        Set<Integer> inside = new HashSet<>();
        if (innerFrom == null || innerTo == null || innerFrom.isBefore(innerTo)) {
            // searchTerm() widens by DATE_PAD, leaving a net margin of DATE_PAD inside the real range.
            for (Message msg : folder.search(searchTerm(search, innerFrom, innerTo, read))) inside.add(msg.getMessageNumber());
        }
        Message[] edges = Arrays.stream(hits).filter(m -> !inside.contains(m.getMessageNumber())).toArray(Message[]::new);
        FetchProfile envelope = new FetchProfile();
        envelope.add(FetchProfile.Item.ENVELOPE);
        folder.fetch(edges, envelope);
        List<Message> result = new ArrayList<>();
        for (Message msg : hits) {
            if (inside.contains(msg.getMessageNumber()) || isWithin(shownDate(msg), from, to)) result.add(msg);
        }
        return result.toArray(new Message[0]);
    }

    /** At least one argument must be non-null. Date bounds are widened by DATE_PAD. */
    static SearchTerm searchTerm(String search, Instant from, Instant to, Boolean read) {
        List<SearchTerm> terms = new ArrayList<>();
        if (search != null) terms.add(new SubjectTerm(search));
        if (from != null) terms.add(new SentDateTerm(ComparisonTerm.GE, Date.from(from.minus(DATE_PAD))));
        if (to != null) terms.add(new SentDateTerm(ComparisonTerm.LE, Date.from(to.plus(DATE_PAD))));
        if (read != null) terms.add(new FlagTerm(new Flags(Flags.Flag.SEEN), read));
        return terms.size() == 1 ? terms.get(0) : new AndTerm(terms.toArray(new SearchTerm[0]));
    }

    static boolean isWithin(Date date, Instant from, Instant to) {
        if (date == null) return false;
        Instant at = date.toInstant();
        return (from == null || !at.isBefore(from)) && (to == null || !at.isAfter(to));
    }

    private EmailDto toListDto(Message msg, UIDFolder uidFolder) throws Exception {
        EmailDto dto = new EmailDto();
        dto.setId(String.valueOf(uidFolder.getUID(msg)));
        dto.setSubject(msg.getSubject() != null ? msg.getSubject() : "(no subject)");
        dto.setRead(msg.isSet(Flags.Flag.SEEN));
        dto.setSender(parseSender(msg));
        Date sent = shownDate(msg);
        if (sent != null) dto.setReceivedDateTime(sent.toInstant().toString());
        // Do NOT call getContent() here — triggers individual FETCH BODY per message
        dto.setBodyPreview("");
        dto.setHasAttachments(false);
        dto.setWebLink("https://mail.google.com/mail/#inbox");
        dto.setImportance("normal");
        return dto;
    }

    private EmailDto toFullDto(Message msg, UIDFolder uidFolder) throws Exception {
        EmailDto dto = toListDto(msg, uidFolder);
        Message content = readableContent(msg);
        String[] body = extractBody(content);
        dto.setBodyContent(body[0]);
        dto.setBodyContentType("html".equals(body[1]) ? "html" : "text");
        if ("html".equals(body[1]) && body[0] != null && body[0].contains("cid:")) {
            dto.setBodyContent(resolveInlineImages(content, body[0]));
        }
        dto.setToRecipients(parseRecipients(msg.getRecipients(Message.RecipientType.TO)));
        dto.setCcRecipients(parseRecipients(msg.getRecipients(Message.RecipientType.CC)));
        // Refs are "<folder key>:<index>" — the index is the attachment's position among the message's
        // attachment parts, which downloadAttachment() resolves the same way.
        String folderKey = folderKeyOf(uidFolder);
        List<EmailDto.AttachmentDto> attachments = new ArrayList<>();
        List<BodyPart> parts = attachmentParts(content);
        for (int i = 0; i < parts.size(); i++) {
            BodyPart bp = parts.get(i);
            String type = bp.getContentType().split(";")[0].trim().toLowerCase();
            attachments.add(new EmailDto.AttachmentDto(folderKey + ":" + i,
                MimeUtility.decodeText(bp.getFileName()), type, Math.max(bp.getSize(), 0)));
        }
        dto.setAttachments(attachments);
        dto.setHasAttachments(!attachments.isEmpty());
        return dto;
    }

    /**
     * For some mails Gmail returns a BODYSTRUCTURE that can't be parsed ("Unable to load BODYSTRUCTURE").
     * Those are downloaded whole and parsed here instead.
     */
    static Message readableContent(Message msg) throws MessagingException {
        try {
            msg.getContentType(); // loads BODYSTRUCTURE
            return msg;
        } catch (MessagingException e) {
            log.warn("Reading raw message instead: {}", e.getMessage());
            // peek: downloading must not mark the mail as read
            if (msg instanceof IMAPMessage imap) imap.setPeek(true);
            return new MimeMessage((MimeMessage) msg);
        }
    }

    private static String folderKeyOf(UIDFolder uidFolder) {
        return "INBOX".equalsIgnoreCase(((Folder) uidFolder).getFullName()) ? "inbox" : "all";
    }

    /** Real attachments only (metadata, no bytes read). Inline (cid) images are skipped. */
    private List<BodyPart> attachmentParts(Part part) throws Exception {
        List<BodyPart> out = new ArrayList<>();
        collectAttachmentParts(part, out);
        return out;
    }

    private void collectAttachmentParts(Part part, List<BodyPart> out) throws Exception {
        if (!part.isMimeType("multipart/*")) return;
        Multipart mp = (Multipart) part.getContent();
        for (int i = 0; i < mp.getCount(); i++) {
            BodyPart bp = mp.getBodyPart(i);
            if (bp.isMimeType("multipart/*")) {
                collectAttachmentParts(bp, out);
                continue;
            }
            if (bp.getFileName() == null) continue;
            boolean inlineCid = !Part.ATTACHMENT.equalsIgnoreCase(bp.getDisposition())
                && bp.getHeader("Content-ID") != null;
            if (inlineCid) continue;
            out.add(bp);
        }
    }

    /** Streams one attachment from IMAP to the sink; nothing is buffered in full or stored. */
    public void downloadAttachment(String mailboxConfigId, String messageId, String ref, AttachmentSink sink) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        String[] bits = ref == null ? new String[0] : ref.split(":", 2);
        if (bits.length != 2 || !(bits[0].equals("inbox") || bits[0].equals("all")) || !bits[1].matches("\\d{1,4}")) {
            throw new GraphApiException("Invalid attachment reference");
        }
        int index = Integer.parseInt(bits[1]);
        try {
            withStore(config, store -> {
                Folder folder = store.getFolder("inbox".equals(bits[0]) ? "INBOX" : "[Gmail]/All Mail");
                if (!folder.exists()) folder = store.getFolder("INBOX"); // same fallback as getThread()
                try {
                    folder.open(Folder.READ_ONLY);
                    Message msg = ((UIDFolder) folder).getMessageByUID(Long.parseLong(messageId));
                    if (msg == null) throw new GraphApiException("Message not found: " + messageId);
                    List<BodyPart> parts = attachmentParts(readableContent(msg));
                    if (index >= parts.size()) throw new GraphApiException("Attachment not found");
                    BodyPart bp = parts.get(index);
                    String type = bp.getContentType().split(";")[0].trim().toLowerCase();
                    try (java.io.InputStream in = bp.getInputStream();
                         java.io.OutputStream out = sink.open(MimeUtility.decodeText(bp.getFileName()), type)) {
                        in.transferTo(out);
                    }
                    return null;
                } finally {
                    if (folder.isOpen()) folder.close(false);
                }
            });
        } catch (GraphApiException e) {
            throw e;
        } catch (Exception e) {
            log.error("IMAP attachment download failed for {}: {}", mailboxConfigId, e.getMessage(), e);
            throw new GraphApiException("IMAP attachment download failed: " + e.getMessage());
        }
    }

    /** Earlier messages with the same subject in All Mail (Gmail's own threading rule, approximately), oldest first. Newer ones are excluded. */
    public List<EmailDto> getThread(String mailboxConfigId, String messageId) {
        MailboxConfig config = configService.findOrThrow(mailboxConfigId);
        try {
            return withStore(config, store -> {
                Folder inbox = store.getFolder("INBOX");
                String subject, selfMessageId;
                Date openedAt;
                try {
                    inbox.open(Folder.READ_ONLY);
                    Message self = ((UIDFolder) inbox).getMessageByUID(Long.parseLong(messageId));
                    if (self == null) return List.<EmailDto>of();
                    subject = normalizeSubject(self.getSubject());
                    selfMessageId = headerOf(self, "Message-ID");
                    openedAt = self.getSentDate() != null ? self.getSentDate() : self.getReceivedDate();
                } finally {
                    if (inbox.isOpen()) inbox.close(false);
                }
                if (subject.isEmpty() || openedAt == null) return List.<EmailDto>of();

                Folder all = store.getFolder("[Gmail]/All Mail");
                if (!all.exists()) all = store.getFolder("INBOX");
                try {
                    all.open(Folder.READ_ONLY);
                    Message[] found = all.search(new jakarta.mail.search.SubjectTerm(subject));
                    List<Message> matches = new ArrayList<>();
                    for (Message m : found) {
                        if (!normalizeSubject(m.getSubject()).equalsIgnoreCase(subject)) continue;
                        if (selfMessageId != null && selfMessageId.equals(headerOf(m, "Message-ID"))) continue;
                        Date sent = m.getSentDate();
                        if (sent == null || !sent.before(openedAt)) continue; // only earlier messages
                        matches.add(m);
                    }
                    matches.sort(Comparator.comparing((Message m) -> {
                        try { return m.getSentDate() != null ? m.getSentDate() : new Date(0); }
                        catch (MessagingException e) { return new Date(0); }
                    }));
                    if (matches.size() > 30) matches = matches.subList(matches.size() - 30, matches.size());

                    UIDFolder uidFolder = (UIDFolder) all;
                    List<EmailDto> thread = new ArrayList<>();
                    for (Message m : matches) {
                        try { thread.add(toFullDto(m, uidFolder)); }
                        catch (Exception e) { log.warn("Skip message in thread: {}", e.getMessage()); }
                    }
                    return thread;
                } finally {
                    if (all.isOpen()) all.close(false);
                }
            });
        } catch (Exception e) {
            log.error("IMAP thread failed for {}: {}", mailboxConfigId, e.getMessage(), e);
            throw new GraphApiException("IMAP thread failed: " + e.getMessage());
        }
    }

    private static String normalizeSubject(String subject) {
        if (subject == null) return "";
        return subject.replaceFirst("(?i)^\\s*((re|fwd?|aw|sv)\\s*:\\s*)+", "").replaceAll("\\s+", " ").trim();
    }

    private static String headerOf(Message m, String name) throws MessagingException {
        String[] h = m.getHeader(name);
        return (h != null && h.length > 0) ? h[0].trim() : null;
    }

    private List<EmailDto.RecipientDto> parseRecipients(Address[] addresses) {
        List<EmailDto.RecipientDto> list = new ArrayList<>();
        if (addresses == null) return list;
        for (Address addr : addresses) {
            if (addr instanceof InternetAddress ia) {
                EmailDto.RecipientDto rd = new EmailDto.RecipientDto();
                rd.setName(ia.getPersonal() != null ? ia.getPersonal() : ia.getAddress());
                rd.setAddress(ia.getAddress());
                list.add(rd);
            }
        }
        return list;
    }

    /** Returns [content, "html"|"text"] */
    private String[] extractBody(Part part) throws Exception {
        if (part.isMimeType("text/html")) {
            Object c = part.getContent();
            return new String[]{c instanceof String s ? s : c.toString(), "html"};
        }
        if (part.isMimeType("text/plain")) {
            Object c = part.getContent();
            return new String[]{c instanceof String s ? s : c.toString(), "text"};
        }
        if (part.isMimeType("multipart/*")) {
            Multipart mp = (Multipart) part.getContent();
            String html = null, text = null;
            for (int i = 0; i < mp.getCount(); i++) {
                BodyPart bp = mp.getBodyPart(i);
                String disp = bp.getDisposition();
                if (Part.ATTACHMENT.equalsIgnoreCase(disp)) continue;
                String[] r = extractBody(bp);
                if ("html".equals(r[1]) && html == null) html = r[0];
                else if ("text".equals(r[1]) && text == null) text = r[0];
            }
            if (html != null) return new String[]{html, "html"};
            if (text != null) return new String[]{text, "text"};
        }
        return new String[]{"", "text"};
    }

    private String resolveInlineImages(Message msg, String html) {
        try {
            Object content = msg.getContent();
            if (content instanceof Multipart mp) {
                html = resolveInMultipart(mp, html);
            }
        } catch (Exception e) {
            log.debug("Inline image resolution skipped: {}", e.getMessage());
        }
        return html;
    }

    private String resolveInMultipart(Multipart mp, String html) throws Exception {
        for (int i = 0; i < mp.getCount(); i++) {
            BodyPart bp = mp.getBodyPart(i);
            String[] cids = bp.getHeader("Content-ID");
            if (cids != null && cids.length > 0) {
                String cid = cids[0].replaceAll("[<>]", "").trim();
                String ct  = bp.getContentType().split(";")[0].trim().toLowerCase();
                if (ct.startsWith("image/")) {
                    try {
                        byte[] bytes = bp.getInputStream().readAllBytes();
                        String b64 = Base64.getEncoder().encodeToString(bytes);
                        html = html.replace("cid:" + cid, "data:" + ct + ";base64," + b64);
                    } catch (Exception ignored) {}
                }
            }
            if (bp.isMimeType("multipart/*")) {
                html = resolveInMultipart((Multipart) bp.getContent(), html);
            }
        }
        return html;
    }

    private EmailDto.SenderDto parseSender(Message msg) {
        EmailDto.SenderDto s = new EmailDto.SenderDto();
        try {
            Address[] froms = msg.getFrom();
            if (froms != null && froms.length > 0 && froms[0] instanceof InternetAddress ia) {
                s.setName(ia.getPersonal() != null ? ia.getPersonal() : ia.getAddress());
                s.setAddress(ia.getAddress());
            }
        } catch (Exception ignored) {}
        return s;
    }

    private String mapFolder(String folder) {
        if (folder == null) return "INBOX";
        return switch (folder.toLowerCase()) {
            case "sent"   -> "[Gmail]/Sent Mail";
            case "drafts" -> "[Gmail]/Drafts";
            case "spam"   -> "[Gmail]/Spam";
            case "trash"  -> "[Gmail]/Trash";
            default       -> "INBOX";
        };
    }
}
