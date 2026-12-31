package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * 门户用户行为埋点事件（页面浏览 / 页面离开 / 功能动作）。
 * 表结构见 V20261228100000__portal_track_event.sql；采集口径与字段语义见设计文档。
 */
@Entity
@Table(name = "portal_track_event", indexes = {
    @Index(name = "idx_portal_track_event_tenant_date", columnList = "tenant_id,event_date"),
    @Index(name = "idx_portal_track_event_date_type", columnList = "event_date,event_type"),
    @Index(name = "idx_portal_track_event_page", columnList = "page_key,event_date"),
    @Index(name = "idx_portal_track_event_feature", columnList = "feature_key,event_date"),
    @Index(name = "idx_portal_track_event_session", columnList = "session_id"),
    @Index(name = "idx_portal_track_event_user", columnList = "user_id,event_date"),
    @Index(name = "idx_portal_track_event_visitor", columnList = "visitor_id,created_at")
})
@Comment(value = "门户用户行为埋点事件（页面浏览/离开/功能动作）")
public class PortalTrackEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment(value = "主键ID")
    private Long id;

    @Column(name = "tenant_id", nullable = false)
    @Comment(value = "租户ID")
    private Long tenantId;

    @Column(name = "event_date", nullable = false)
    @Comment(value = "统计日（服务端时区）")
    private LocalDate eventDate;

    @Column(name = "created_at", nullable = false)
    @Comment(value = "服务端接收时间")
    private LocalDateTime createdAt;

    @Column(name = "visitor_id", nullable = false, length = 64)
    @Comment(value = "访客匿名 ID（portal_vid Cookie）")
    private String visitorId;

    @Column(name = "user_id")
    @Comment(value = "登录用户 ID（后端登录态解析，游客为空）")
    private Long userId;

    @Column(name = "session_id", nullable = false, length = 64)
    @Comment(value = "前端会话 ID（标签页级，空闲 30 分钟轮换）")
    private String sessionId;

    @Column(name = "channel", nullable = false, length = 16)
    @Comment(value = "渠道：portal 公开页 / member 登录功能页")
    private String channel;

    @Column(name = "event_type", nullable = false, length = 16)
    @Comment(value = "事件类型：page_view / page_leave / action")
    private String eventType;

    @Column(name = "page_key", length = 64)
    @Comment(value = "页面标识=路由 name")
    private String pageKey;

    @Column(name = "page_path", length = 256)
    @Comment(value = "页面路径模板（:param 占位，不含 query/hash）")
    private String pagePath;

    @Column(name = "feature_key", length = 64)
    @Comment(value = "功能标识（前端功能目录）")
    private String featureKey;

    @Column(name = "action_key", length = 64)
    @Comment(value = "动作标识（仅 action）")
    private String actionKey;

    @Column(name = "ref_page_key", length = 64)
    @Comment(value = "会话内上一页 page_key（入口页为空）")
    private String refPageKey;

    @Column(name = "duration_ms")
    @Comment(value = "页面可见停留毫秒（仅 page_leave，上限 30 分钟）")
    private Integer durationMs;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "props", columnDefinition = "jsonb")
    @Comment(value = "动作附加参数（白名单标量，≤1KB）")
    private Map<String, Object> props;

    @Column(name = "device_type", length = 16)
    @Comment(value = "设备大类：mobile / tablet / desktop / other")
    private String deviceType;

    @PrePersist
    void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        if (this.eventDate == null) {
            this.eventDate = now.toLocalDate();
        }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getTenantId() {
        return tenantId;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public LocalDate getEventDate() {
        return eventDate;
    }

    public void setEventDate(LocalDate eventDate) {
        this.eventDate = eventDate;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public String getVisitorId() {
        return visitorId;
    }

    public void setVisitorId(String visitorId) {
        this.visitorId = visitorId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }

    public String getChannel() {
        return channel;
    }

    public void setChannel(String channel) {
        this.channel = channel;
    }

    public String getEventType() {
        return eventType;
    }

    public void setEventType(String eventType) {
        this.eventType = eventType;
    }

    public String getPageKey() {
        return pageKey;
    }

    public void setPageKey(String pageKey) {
        this.pageKey = pageKey;
    }

    public String getPagePath() {
        return pagePath;
    }

    public void setPagePath(String pagePath) {
        this.pagePath = pagePath;
    }

    public String getFeatureKey() {
        return featureKey;
    }

    public void setFeatureKey(String featureKey) {
        this.featureKey = featureKey;
    }

    public String getActionKey() {
        return actionKey;
    }

    public void setActionKey(String actionKey) {
        this.actionKey = actionKey;
    }

    public String getRefPageKey() {
        return refPageKey;
    }

    public void setRefPageKey(String refPageKey) {
        this.refPageKey = refPageKey;
    }

    public Integer getDurationMs() {
        return durationMs;
    }

    public void setDurationMs(Integer durationMs) {
        this.durationMs = durationMs;
    }

    public Map<String, Object> getProps() {
        return props;
    }

    public void setProps(Map<String, Object> props) {
        this.props = props;
    }

    public String getDeviceType() {
        return deviceType;
    }

    public void setDeviceType(String deviceType) {
        this.deviceType = deviceType;
    }
}
