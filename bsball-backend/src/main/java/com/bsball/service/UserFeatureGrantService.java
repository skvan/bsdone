/*
 * 任务 #36：账号级功能授权服务（UserFeatureGrantService）。
 *
 * 职责：
 *  - hasFeature(userId, tenantId, key)：供 Controller / Service 做「附加能力」判定（与既有权限为「或」关系）；
 *  - listFeatureKeys(userId, tenantId)：供 /auth/me 的 features 与管理端 /sys/user-feature/list；
 *  - replace(operatorUserId, userId, tenantId, featureKeys)：整体替换（不在清单内者视为撤销），授予/撤销均 evict 缓存。
 *
 * 缓存：Caffeine，key = userId#tenantId，value = 该账号在该租户的有效 feature_key 集合；
 *       TTL 对齐专案既有 30s（app.feature-grant.cache-ttl-sec，下限 5s，与 AccountScopeService 同范式）。
 *       写入后于事务提交后失效（无事务时立即失效），避免脏读回填。
 *
 * 授权边界：仅系统超管与租户管理员可配置；租户管理员限当前租户上下文且目标用户须属本租户。
 */
package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.UserFeatureGrant;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.SysUserTenantRepository;
import com.bsball.repository.UserFeatureGrantRepository;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import lombok.Generated;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class UserFeatureGrantService {

    /** 首波唯一功能键：快速纪录。 */
    public static final String FEATURE_QUICK_RECORD = UserFeatureGrant.FEATURE_QUICK_RECORD;
    /** 服务端白名单：未列入的 feature_key 一律 400（防前端任意字串落库）。 */
    public static final Set<String> SUPPORTED_FEATURE_KEYS = Set.of(FEATURE_QUICK_RECORD);

    private final UserFeatureGrantRepository userFeatureGrantRepository;
    private final ApiPermissionService apiPermissionService;
    private final SysUserTenantRepository sysUserTenantRepository;
    private final SysUserRepository sysUserRepository;

    @Value(value = "${app.feature-grant.cache-ttl-sec:30}")
    private int featureCacheTtlSec;
    private Cache<String, Set<String>> featureCache;

    @PostConstruct
    void initFeatureCache() {   // 包级可见：单测直接调用（沿用 AccountScopeService.initScopeCache 风格）
        int ttl = Math.max(5, this.featureCacheTtlSec);
        this.featureCache = Caffeine.newBuilder().expireAfterWrite((long) ttl, TimeUnit.SECONDS).maximumSize(20000L).build();
    }

    /** 账号是否已被授予某功能（null 入参一律 false，绝不抛例外）。 */
    public boolean hasFeature(Long userId, Long tenantId, String featureKey) {
        if (userId == null || tenantId == null || featureKey == null || featureKey.isBlank()) {
            return false;
        }
        return this.resolveKeys(userId, tenantId).contains(featureKey);
    }

    /** 账号在该租户的全部有效功能键（去重、字典序）。 */
    public List<String> listFeatureKeys(Long userId, Long tenantId) {
        if (userId == null || tenantId == null) {
            return List.of();
        }
        return this.resolveKeys(userId, tenantId).stream().sorted().collect(Collectors.toList());
    }

    private Set<String> resolveKeys(Long userId, Long tenantId) {
        String cacheKey = userId + "#" + tenantId;
        if (this.featureCache == null) {
            return this.loadKeys(userId, tenantId);
        }
        return this.featureCache.get(cacheKey, k -> this.loadKeys(userId, tenantId));
    }

    private Set<String> loadKeys(Long userId, Long tenantId) {
        return this.userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(userId, tenantId).stream()
                .map(UserFeatureGrant::getFeatureKey)
                .filter(k -> k != null && !k.isBlank())
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    /**
     * 管理端读取：仅超管 / 租管可查；租管限本租户上下文内的用户。
     */
    public List<String> listForManage(long operatorUserId, long userId, Long tenantId) {
        long tid = this.requireManageableTenant(operatorUserId, userId, tenantId);
        return this.listFeatureKeys(Long.valueOf(userId), Long.valueOf(tid));
    }

    /**
     * 整体替换：featureKeys 为最终态，不在清单内者视为撤销（软删）。
     * <p>UNIQUE 含软删行 → 撤销后再授予走「复活」（deleted_at 置 null），绝不插入重复行。</p>
     *
     * @return 恒为 true（失败以 BusinessException 表达）
     */
    @Transactional
    public boolean replace(long operatorUserId, long userId, Long tenantId, List<String> featureKeys) {
        long tid = this.requireManageableTenant(operatorUserId, userId, tenantId);
        Set<String> target = new LinkedHashSet<>();
        if (featureKeys != null) {
            for (String k : featureKeys) {
                if (k == null || k.isBlank()) continue;
                String key = k.trim();
                if (!SUPPORTED_FEATURE_KEYS.contains(key)) {
                    throw new BusinessException(400, "不支持的功能键: " + key);
                }
                target.add(key);
            }
        }
        if (this.sysUserRepository.findById(Long.valueOf(userId)).filter(u -> u.getDeletedAt() == null).isEmpty()) {
            throw new BusinessException(404, "用户不存在");
        }
        LocalDateTime now = LocalDateTime.now();
        // 撤销：现存有效行中不在目标清单者软删
        for (UserFeatureGrant row : this.userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(Long.valueOf(userId), Long.valueOf(tid))) {
            if (target.contains(row.getFeatureKey())) continue;
            row.setDeletedAt(now);
            row.setGrantedBy(Long.valueOf(operatorUserId));
            this.userFeatureGrantRepository.save(row);
        }
        // 授予：目标清单中尚无有效行者，复活既有软删行或新建
        for (String key : target) {
            if (this.userFeatureGrantRepository.existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(Long.valueOf(userId), Long.valueOf(tid), key)) {
                continue;
            }
            UserFeatureGrant row = this.userFeatureGrantRepository
                    .findByTenantIdAndUserIdAndFeatureKey(Long.valueOf(tid), Long.valueOf(userId), key)
                    .orElse(null);
            if (row == null) {
                row = new UserFeatureGrant();
                row.setTenantId(Long.valueOf(tid));
                row.setUserId(Long.valueOf(userId));
                row.setFeatureKey(key);
                row.setCreatedAt(now);
            }
            row.setDeletedAt(null);
            row.setGrantedBy(Long.valueOf(operatorUserId));
            row.setUpdatedAt(now);
            this.userFeatureGrantRepository.save(row);
        }
        this.evictUserFeatureCacheAfterCommit(Long.valueOf(userId));
        return true;
    }

    /**
     * 操作人授权 + 租户解析（与 SysUserTenantManageService 同口径）：
     * 超管可指定任意租户（缺省用当前上下文）；租管限当前租户且目标用户须属本租户；其余 403。
     */
    private long requireManageableTenant(long operatorUserId, long userId, Long tenantId) {
        Long cur = CurrentUserHolder.getTenantId();
        if (this.apiPermissionService.isSuperAdmin(Long.valueOf(operatorUserId))) {
            Long tid = tenantId != null ? tenantId : cur;
            if (tid == null) {
                throw new BusinessException(403, "缺少租户上下文");
            }
            return tid.longValue();
        }
        if (this.apiPermissionService.isTenantAdmin(Long.valueOf(operatorUserId))) {
            if (cur == null) {
                throw new BusinessException(403, "缺少租户上下文");
            }
            if (tenantId != null && !Objects.equals(tenantId, cur)) {
                throw new BusinessException(403, "租户管理员仅可管理当前租户");
            }
            if (!this.sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(Long.valueOf(userId), cur)) {
                throw new BusinessException(403, "只能管理本租户内的用户");
            }
            return cur.longValue();
        }
        throw new BusinessException(403, "仅超级管理员或租户管理员可配置功能授权");
    }

    public void evictUserFeatureCache(Long userId) {
        if (userId == null || this.featureCache == null) return;
        String prefix = userId + "#";
        this.featureCache.asMap().keySet().removeIf(k -> k.startsWith(prefix));
    }

    /** 缓存失效后置到事务提交后；无事务时立即失效。 */
    public void evictUserFeatureCacheAfterCommit(Long userId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    UserFeatureGrantService.this.evictUserFeatureCache(userId);
                }
            });
        } else {
            this.evictUserFeatureCache(userId);
        }
    }

    public void clearFeatureCache() {
        if (this.featureCache != null) this.featureCache.invalidateAll();
    }

    @Generated
    public UserFeatureGrantService(UserFeatureGrantRepository userFeatureGrantRepository,
            ApiPermissionService apiPermissionService, SysUserTenantRepository sysUserTenantRepository,
            SysUserRepository sysUserRepository) {
        this.userFeatureGrantRepository = userFeatureGrantRepository;
        this.apiPermissionService = apiPermissionService;
        this.sysUserTenantRepository = sysUserTenantRepository;
        this.sysUserRepository = sysUserRepository;
    }
}