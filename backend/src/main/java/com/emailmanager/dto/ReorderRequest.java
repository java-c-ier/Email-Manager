package com.emailmanager.dto;

import java.util.List;

public class ReorderRequest {

    private List<Item> items;

    public List<Item> getItems() { return items; }
    public void setItems(List<Item> items) { this.items = items; }

    public static class Item {
        private String id;
        private int sortOrder;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public int getSortOrder() { return sortOrder; }
        public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    }
}
