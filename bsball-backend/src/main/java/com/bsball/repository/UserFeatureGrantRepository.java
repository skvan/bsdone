package com.bsball.repository;

import com.bsball.model.entity.UserFeatureGrant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * 任务 #36：账号级功能授权仓储。
 * <p>注意 {@link #findByTenantIdAndUserIdAndFeatureKey} 刻意不过滤 deletedAt：
 * UNIQUE(tenant_id, user_id, feature_key) 含软删行，撤销后再授予须复活既有行。</p>
 */
public interface UserFeatureGrantRepository
extends JpaRepository<UserFeatureGrant, Long> {
    List<UserFeatureGrant> findByUserIdAndTenantIdAndDeletedAtIsNull(Long userId, Long tenantId);

    boolean existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(Long userId, Long tenantId, String featureKey);

    Optional<UserFeatureGrant> findByTenantIdAndUserIdAndFeatureKey(Long tenantId, Long userId, String featureKey);
}