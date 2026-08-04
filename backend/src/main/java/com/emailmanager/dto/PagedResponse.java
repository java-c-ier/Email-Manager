package com.emailmanager.dto;

import java.util.List;

public class PagedResponse<T> {
    private List<T> items;
    private String nextLink;
    private int count;
    private Long totalCount;
    private Long unreadCount;

    public PagedResponse(List<T> items, String nextLink, Long totalCount) {
        this.items = items;
        this.nextLink = nextLink;
        this.count = items != null ? items.size() : 0;
        this.totalCount = totalCount;
    }

    public PagedResponse(List<T> items, String nextLink, Long totalCount, Long unreadCount) {
        this(items, nextLink, totalCount);
        this.unreadCount = unreadCount;
    }

    public List<T> getItems() { return items; }
    public String getNextLink() { return nextLink; }
    public int getCount() { return count; }
    public Long getTotalCount() { return totalCount; }
    public Long getUnreadCount() { return unreadCount; }
}
