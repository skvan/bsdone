package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.Comment;

/**
 * 赛事荣誉公开分享设置（Issue #832）：控制门户公开只读荣誉页是否对游客可见。
 * <p>某赛事存在行且 {@code enabled=true} 表示已公开；无行或关闭表示未公开。
 * 同一赛事至多一行（唯一约束 {@code (event_id)}）；软删列随 BaseEntity 保留。
 */
@Entity
@Table(name = "bs_event_honors_share",
        uniqueConstraints = {@UniqueConstraint(columnNames = {"event_id"})})
@Comment(value = "赛事荣誉公开分享设置")
public class EventHonorsShare
extends BaseEntity {
    @Comment(value = "租户ID")
    @Column(nullable = false)
    private Long tenantId;
    @Comment(value = "赛事ID（bs_event.id，逻辑关联）")
    @Column(nullable = false)
    private Long eventId;
    @Comment(value = "是否公开分享：true=游客可通过门户荣誉页查看")
    @Column(nullable = false)
    private Boolean enabled = Boolean.FALSE;

    public Long getTenantId() {
        return this.tenantId;
    }

    public Long getEventId() {
        return this.eventId;
    }

    public Boolean getEnabled() {
        return this.enabled;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public void setEventId(Long eventId) {
        this.eventId = eventId;
    }

    public void setEnabled(Boolean enabled) {
        this.enabled = enabled;
    }
}
