package com.emailmanager.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public class EmailDto {
    private String id;
    private String subject;
    private String bodyPreview;
    private String bodyContent;
    private String bodyContentType;
    @JsonProperty("isRead")
    private boolean isRead;
    private String receivedDateTime;
    private String sentDateTime;
    private SenderDto sender;
    private List<RecipientDto> toRecipients;
    private List<RecipientDto> ccRecipients;
    private boolean hasAttachments;
    private String importance;
    private String webLink;
    private List<AttachmentDto> attachments;

    /** Metadata only — attachment bytes are never read or stored. */
    public static class AttachmentDto {
        /** Opaque reference the download endpoint resolves back to this attachment. */
        private String ref;
        private String name;
        private String contentType;
        private long size;
        public AttachmentDto() {}
        public AttachmentDto(String ref, String name, String contentType, long size) {
            this.ref = ref;
            this.name = name;
            this.contentType = contentType;
            this.size = size;
        }
        public String getRef() { return ref; }
        public String getName() { return name; }
        public String getContentType() { return contentType; }
        public long getSize() { return size; }
    }

    public static class SenderDto {
        private String name;
        private String address;
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getAddress() { return address; }
        public void setAddress(String address) { this.address = address; }
    }

    public static class RecipientDto {
        private String name;
        private String address;
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getAddress() { return address; }
        public void setAddress(String address) { this.address = address; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    public String getBodyPreview() { return bodyPreview; }
    public void setBodyPreview(String bodyPreview) { this.bodyPreview = bodyPreview; }
    public String getBodyContent() { return bodyContent; }
    public void setBodyContent(String bodyContent) { this.bodyContent = bodyContent; }
    public String getBodyContentType() { return bodyContentType; }
    public void setBodyContentType(String bodyContentType) { this.bodyContentType = bodyContentType; }
    @JsonProperty("isRead")
    public boolean isRead() { return isRead; }
    public void setRead(boolean read) { isRead = read; }
    public String getReceivedDateTime() { return receivedDateTime; }
    public void setReceivedDateTime(String receivedDateTime) { this.receivedDateTime = receivedDateTime; }
    public String getSentDateTime() { return sentDateTime; }
    public void setSentDateTime(String sentDateTime) { this.sentDateTime = sentDateTime; }
    public SenderDto getSender() { return sender; }
    public void setSender(SenderDto sender) { this.sender = sender; }
    public List<RecipientDto> getToRecipients() { return toRecipients; }
    public void setToRecipients(List<RecipientDto> toRecipients) { this.toRecipients = toRecipients; }
    public List<RecipientDto> getCcRecipients() { return ccRecipients; }
    public void setCcRecipients(List<RecipientDto> ccRecipients) { this.ccRecipients = ccRecipients; }
    public boolean isHasAttachments() { return hasAttachments; }
    public void setHasAttachments(boolean hasAttachments) { this.hasAttachments = hasAttachments; }
    public String getImportance() { return importance; }
    public void setImportance(String importance) { this.importance = importance; }
    public String getWebLink() { return webLink; }
    public void setWebLink(String webLink) { this.webLink = webLink; }
    public List<AttachmentDto> getAttachments() { return attachments; }
    public void setAttachments(List<AttachmentDto> attachments) { this.attachments = attachments; }
}
