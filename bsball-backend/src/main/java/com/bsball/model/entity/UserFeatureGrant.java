/*
 * 任务 #36：账号级功能授权（bs_user_feature_grant）。
 *
 * 语义：一行 = 在某租户内授予某账号某项附加功能能力（feature_key）。
 *       软删（deleted_at 非空）= 撤销；UNIQUE(tenant_id, user_id, feature_key) 含软删行，
 *       故「撤销后再授予」必须复活既有行而非插入新行。
 * 刻意不继承 BaseEntity：与 TenantRoleMenuConfig 同范式，手工维护时间戳与授权人。
 * 首波 feature_key 仅 quick_record（快速纪录）。
 */
package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;

@Entity
@Table(name="bs_user_feature_grant", uniqueConstraints={@UniqueConstraint(columnNames={"tenant_id", "user_id", "feature_key"})})
public class UserFeatureGrant {
    /** 首波唯一功能键：快速纪录。 */
    public static final String FEATURE_QUICK_RECORD = "quick_record";

    @Id
    @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @Column(name="tenant_id", nullable=false)
    private Long tenantId;
    @Column(name="user_id", nullable=false)
    private Long userId;
    @Column(name="feature_key", nullable=false, length=64)
    private String featureKey;
    @Column(name="granted_by")
    private Long grantedBy;
    @Column(name="created_at", updatable=false)
    private LocalDateTime createdAt;
    @Column(name="updated_at")
    private LocalDateTime updatedAt;
    @Column(name="deleted_at")
    private LocalDateTime deletedAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = LocalDateTime.now();
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return this.id;
    }

    public Long getTenantId() {
        return this.tenantId;
    }

    public Long getUserId() {
        return this.userId;
    }

    public String getFeatureKey() {
        return this.featureKey;
    }

    public Long getGrantedBy() {
        return this.grantedBy;
    }

    public LocalDateTime getCreatedAt() {
        return this.createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return this.updatedAt;
    }

    public LocalDateTime getDeletedAt() {
        return this.deletedAt;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public void setFeatureKey(String featureKey) {
        this.featureKey = featureKey;
    }

    public void setGrantedBy(Long grantedBy) {
        this.grantedBy = grantedBy;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public void setDeletedAt(LocalDateTime deletedAt) {
        this.deletedAt = deletedAt;
    }
}