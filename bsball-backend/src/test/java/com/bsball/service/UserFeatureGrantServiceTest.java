/*
 * 任务 #36：账号级功能授权服务（UserFeatureGrantService）单测。
 *
 * 覆盖：
 *  - hasFeature / listFeatureKeys：null 入参短路、命中/未命中、TTL 缓存复用与 evict 后重查；
 *  - replace：整体替换（授予新建 / 撤销软删 / 软删行复活）、白名单 400、用户不存在 404；
 *  - 操作者边界：超管可指定租户（缺上下文 403）、租管限本租户且目标用户须属本租户、其余 403。
 *
 * 风格：外部依赖一律 Mockito mock，不启动 Spring、不连库；CurrentUserHolder 为 ThreadLocal 逐用例清理。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.SysUser;
import com.bsball.model.entity.UserFeatureGrant;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.SysUserTenantRepository;
import com.bsball.repository.UserFeatureGrantRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("UserFeatureGrantService：账号级功能授权（任务 #36）")
class UserFeatureGrantServiceTest {

    private static final long OP_ID = 1L;
    private static final long USER_ID = 7L;
    private static final long TENANT_ID = 10L;
    private static final String QUICK_RECORD = UserFeatureGrantService.FEATURE_QUICK_RECORD;

    @Mock
    private UserFeatureGrantRepository userFeatureGrantRepository;
    @Mock
    private ApiPermissionService apiPermissionService;
    @Mock
    private SysUserTenantRepository sysUserTenantRepository;
    @Mock
    private SysUserRepository sysUserRepository;

    private UserFeatureGrantService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        service = new UserFeatureGrantService(userFeatureGrantRepository, apiPermissionService,
                sysUserTenantRepository, sysUserRepository);
        service.initFeatureCache();
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    // ------------------------------------------------------------------ hasFeature / listFeatureKeys

    @Test
    @DisplayName("hasFeature：null / 空白入参一律 false，且不查库")
    void hasFeature_nullOrBlankArgs_false() {
        assertFalse(service.hasFeature(null, TENANT_ID, QUICK_RECORD));
        assertFalse(service.hasFeature(USER_ID, null, QUICK_RECORD));
        assertFalse(service.hasFeature(USER_ID, TENANT_ID, null));
        assertFalse(service.hasFeature(USER_ID, TENANT_ID, "  "));
        verifyNoInteractions(userFeatureGrantRepository);
    }

    @Test
    @DisplayName("hasFeature：已授予 → true；未授予 → false")
    void hasFeature_grantedAndNotGranted() {
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of(grant(USER_ID, TENANT_ID, QUICK_RECORD, null)));

        assertTrue(service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD));
        assertFalse(service.hasFeature(USER_ID, TENANT_ID, "unknown_feature"));
    }

    @Test
    @DisplayName("缓存：同账号同租户二次判定只查库一次；evict 后重查")
    void cache_reusedUntilEvicted() {
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of(grant(USER_ID, TENANT_ID, QUICK_RECORD, null)));

        assertTrue(service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD));
        assertTrue(service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD));
        assertEquals(List.of(QUICK_RECORD), service.listFeatureKeys(USER_ID, TENANT_ID));
        verify(userFeatureGrantRepository, times(1))
                .findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID);

        service.evictUserFeatureCache(USER_ID);
        assertTrue(service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD));
        verify(userFeatureGrantRepository, times(2))
                .findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID);
    }

    @Test
    @DisplayName("缓存按租户隔离：evict 只清该账号前缀，不误伤他账号")
    void evict_onlyClearsTargetUserPrefix() {
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(any(), any()))
                .thenReturn(List.of(grant(USER_ID, TENANT_ID, QUICK_RECORD, null)));

        service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD);
        service.hasFeature(8L, TENANT_ID, QUICK_RECORD);
        service.evictUserFeatureCache(USER_ID);
        service.hasFeature(8L, TENANT_ID, QUICK_RECORD);
        service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD);

        verify(userFeatureGrantRepository, times(1))
                .findByUserIdAndTenantIdAndDeletedAtIsNull(8L, TENANT_ID);
        verify(userFeatureGrantRepository, times(2))
                .findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID);
    }

    @Test
    @DisplayName("listFeatureKeys：null 入参回空集；软删行不计入（仓储已过滤）")
    void listFeatureKeys_nullArgs_empty() {
        assertEquals(List.of(), service.listFeatureKeys(null, TENANT_ID));
        assertEquals(List.of(), service.listFeatureKeys(USER_ID, null));
        verifyNoInteractions(userFeatureGrantRepository);
    }

    // ------------------------------------------------------------------ replace：整体替换

    @Test
    @DisplayName("replace：超管授予新功能 → 新建行（tenant/user/key 正确、deletedAt 为空、留痕 grantedBy）")
    void replace_superAdmin_grantsNewRow() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.of(user(USER_ID)));
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of());
        when(userFeatureGrantRepository.existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(USER_ID, TENANT_ID, QUICK_RECORD))
                .thenReturn(false);
        when(userFeatureGrantRepository.findByTenantIdAndUserIdAndFeatureKey(TENANT_ID, USER_ID, QUICK_RECORD))
                .thenReturn(Optional.empty());

        assertTrue(service.replace(OP_ID, USER_ID, null, List.of(QUICK_RECORD)));

        ArgumentCaptor<UserFeatureGrant> cap = ArgumentCaptor.forClass(UserFeatureGrant.class);
        verify(userFeatureGrantRepository).save(cap.capture());
        UserFeatureGrant saved = cap.getValue();
        assertEquals(TENANT_ID, saved.getTenantId());
        assertEquals(USER_ID, saved.getUserId());
        assertEquals(QUICK_RECORD, saved.getFeatureKey());
        assertNull(saved.getDeletedAt());
        assertEquals(OP_ID, saved.getGrantedBy());
        assertNotNull(saved.getCreatedAt());
    }

    @Test
    @DisplayName("replace：目标清单外的既有授予一律软删（整体替换语义）")
    void replace_revokesRowsOutsideTarget() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.of(user(USER_ID)));
        UserFeatureGrant existing = grant(USER_ID, TENANT_ID, QUICK_RECORD, null);
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of(existing));

        assertTrue(service.replace(OP_ID, USER_ID, TENANT_ID, List.of()));

        assertNotNull(existing.getDeletedAt(), "不在目标清单 → 撤销（软删）");
        assertEquals(OP_ID, existing.getGrantedBy());
        verify(userFeatureGrantRepository).save(existing);
        verify(userFeatureGrantRepository, never())
                .existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(any(), any(), any());
    }

    @Test
    @DisplayName("replace：既有有效行在目标清单内 → 零写入（幂等）")
    void replace_keepsExistingGrantUntouched() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.of(user(USER_ID)));
        UserFeatureGrant existing = grant(USER_ID, TENANT_ID, QUICK_RECORD, null);
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of(existing));
        when(userFeatureGrantRepository.existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(USER_ID, TENANT_ID, QUICK_RECORD))
                .thenReturn(true);

        assertTrue(service.replace(OP_ID, USER_ID, TENANT_ID, List.of(QUICK_RECORD)));

        assertNull(existing.getDeletedAt());
        verify(userFeatureGrantRepository, never()).save(any(UserFeatureGrant.class));
    }

    @Test
    @DisplayName("replace：撤销后再授予走「复活」——复用软删行，绝不插入重复行（UNIQUE 含软删行）")
    void replace_revivesSoftDeletedRow() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.of(user(USER_ID)));
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of());
        when(userFeatureGrantRepository.existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(USER_ID, TENANT_ID, QUICK_RECORD))
                .thenReturn(false);
        UserFeatureGrant softDeleted = grant(USER_ID, TENANT_ID, QUICK_RECORD, LocalDateTime.now());
        when(userFeatureGrantRepository.findByTenantIdAndUserIdAndFeatureKey(TENANT_ID, USER_ID, QUICK_RECORD))
                .thenReturn(Optional.of(softDeleted));

        assertTrue(service.replace(OP_ID, USER_ID, TENANT_ID, List.of(QUICK_RECORD)));

        ArgumentCaptor<UserFeatureGrant> cap = ArgumentCaptor.forClass(UserFeatureGrant.class);
        verify(userFeatureGrantRepository).save(cap.capture());
        assertSame(softDeleted, cap.getValue(), "应复活既有行而非新建");
        assertNull(cap.getValue().getDeletedAt());
    }

    @Test
    @DisplayName("replace：授予/撤销后缓存失效——再判定须重查库")
    void replace_evictsCache() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.of(user(USER_ID)));
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of());
        when(userFeatureGrantRepository.existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(USER_ID, TENANT_ID, QUICK_RECORD))
                .thenReturn(false);
        when(userFeatureGrantRepository.findByTenantIdAndUserIdAndFeatureKey(TENANT_ID, USER_ID, QUICK_RECORD))
                .thenReturn(Optional.empty());

        assertFalse(service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD));
        service.replace(OP_ID, USER_ID, TENANT_ID, List.of(QUICK_RECORD));
        service.hasFeature(USER_ID, TENANT_ID, QUICK_RECORD);

        // 查库三次：replace 前判定一次 + replace 内撤销扫描一次 + evict 后重查一次
        verify(userFeatureGrantRepository, times(3))
                .findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID);
    }

    @Test
    @DisplayName("replace：白名单外的 feature_key → 400，且零写入")
    void replace_unknownFeatureKey_400() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.replace(OP_ID, USER_ID, TENANT_ID, List.of("not_supported")));
        assertEquals(400, ex.getCode());
        assertEquals("不支持的功能键: not_supported", ex.getMessage());
        verify(userFeatureGrantRepository, never()).save(any(UserFeatureGrant.class));
    }

    @Test
    @DisplayName("replace：目标用户不存在 / 已软删 → 404")
    void replace_userNotFound_404() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.replace(OP_ID, USER_ID, TENANT_ID, List.of(QUICK_RECORD)));
        assertEquals(404, ex.getCode());
        assertEquals("用户不存在", ex.getMessage());
    }

    // ------------------------------------------------------------------ 操作者边界

    @Test
    @DisplayName("边界：非超管非租管 → 403「仅超级管理员或租户管理员可配置功能授权」")
    void replace_plainOperator_403() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(OP_ID)).thenReturn(false);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.replace(OP_ID, USER_ID, TENANT_ID, List.of(QUICK_RECORD)));
        assertEquals(403, ex.getCode());
        assertEquals("仅超级管理员或租户管理员可配置功能授权", ex.getMessage());
        verifyNoInteractions(userFeatureGrantRepository);
    }

    @Test
    @DisplayName("边界：超管缺租户上下文且未指定 tenantId → 403")
    void replace_superAdmin_noTenantContext_403() {
        CurrentUserHolder.set(OP_ID, null);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.replace(OP_ID, USER_ID, null, List.of(QUICK_RECORD)));
        assertEquals(403, ex.getCode());
        assertEquals("缺少租户上下文", ex.getMessage());
    }

    @Test
    @DisplayName("边界：租管指定他租户 → 403「租户管理员仅可管理当前租户」")
    void replace_tenantAdmin_crossTenant_403() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(OP_ID)).thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.replace(OP_ID, USER_ID, 99L, List.of(QUICK_RECORD)));
        assertEquals(403, ex.getCode());
        assertEquals("租户管理员仅可管理当前租户", ex.getMessage());
    }

    @Test
    @DisplayName("边界：租管管理非本租户用户 → 403「只能管理本租户内的用户」")
    void replace_tenantAdmin_userOutsideTenant_403() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(OP_ID)).thenReturn(true);
        when(sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(false);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.replace(OP_ID, USER_ID, TENANT_ID, List.of(QUICK_RECORD)));
        assertEquals(403, ex.getCode());
        assertEquals("只能管理本租户内的用户", ex.getMessage());
    }

    @Test
    @DisplayName("边界：租管本租户内用户 → 放行（缺省 tenantId 用当前上下文）")
    void replace_tenantAdmin_ownTenantUser_allowed() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(OP_ID)).thenReturn(true);
        when(sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(true);
        when(sysUserRepository.findById(USER_ID)).thenReturn(Optional.of(user(USER_ID)));
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of());
        when(userFeatureGrantRepository.existsByUserIdAndTenantIdAndFeatureKeyAndDeletedAtIsNull(USER_ID, TENANT_ID, QUICK_RECORD))
                .thenReturn(false);
        when(userFeatureGrantRepository.findByTenantIdAndUserIdAndFeatureKey(TENANT_ID, USER_ID, QUICK_RECORD))
                .thenReturn(Optional.empty());

        assertTrue(service.replace(OP_ID, USER_ID, null, List.of(QUICK_RECORD)));
        verify(userFeatureGrantRepository).save(any(UserFeatureGrant.class));
    }

    @Test
    @DisplayName("listForManage：租管读取本租户用户授权清单（字典序）")
    void listForManage_tenantAdmin_returnsKeys() {
        CurrentUserHolder.set(OP_ID, TENANT_ID);
        when(apiPermissionService.isSuperAdmin(OP_ID)).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(OP_ID)).thenReturn(true);
        when(sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(true);
        when(userFeatureGrantRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER_ID, TENANT_ID))
                .thenReturn(List.of(grant(USER_ID, TENANT_ID, QUICK_RECORD, null)));

        assertEquals(List.of(QUICK_RECORD), service.listForManage(OP_ID, USER_ID, null));
    }

    // ------------------------------------------------------------------ 辅助

    private static UserFeatureGrant grant(long userId, long tenantId, String key, LocalDateTime deletedAt) {
        UserFeatureGrant g = new UserFeatureGrant();
        g.setUserId(userId);
        g.setTenantId(tenantId);
        g.setFeatureKey(key);
        g.setDeletedAt(deletedAt);
        return g;
    }

    private static SysUser user(long id) {
        SysUser u = new SysUser();
        u.setId(id);
        return u;
    }
}