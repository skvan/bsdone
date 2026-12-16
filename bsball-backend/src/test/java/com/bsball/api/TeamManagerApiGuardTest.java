/*
 * 任务 #36：GET /team/{teamId}/managers 权限与租户检查（原完全无检查，属资讯外洩）。
 *
 * 收斂後口徑：
 *  需登入（401）→ 球队存在且未软删（404）→ 超管直通；
 *  其余需同租户（403）；租管限本租户；受限角色另需 ResourceGuard.assertCanManageTeam（本队）。
 *
 * 风格：外部依赖一律 Mockito mock，不启动 Spring、不连库；CurrentUserHolder 逐用例清理。
 */
package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.Result;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Team;
import com.bsball.model.entity.TeamManager;
import com.bsball.repository.TeamManagerRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.AccountScopeService;
import com.bsball.service.ApiPermissionService;
import com.bsball.service.JwtService;
import com.bsball.service.ResourceGuard;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("TeamManagerApi.list：球队负责人列表的权限与租户收口（任务 #36）")
class TeamManagerApiGuardTest {

    private static final long OP_ID = 7L;
    private static final long TEAM_ID = 100L;
    private static final long TENANT_ID = 10L;
    private static final long OTHER_TENANT = 99L;
    private static final String AUTH = "Bearer token-abc";

    @Mock
    private TeamManagerRepository teamManagerRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private ApiPermissionService apiPermissionService;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private JwtService jwtService;
    @Mock
    private ResourceGuard resourceGuard;

    private TeamManagerApi api;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        api = new TeamManagerApi(teamManagerRepository, teamRepository, apiPermissionService,
                accountScopeService, jwtService, resourceGuard);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("未登入：401「请先登录」，且不查球队/负责人")
    void list_notLoggedIn_401() {
        // Mockito 对 Long 等包装型别预设回 0（非 null），故须显式桩为 null 以模拟 token 无效
        when(jwtService.parseUserId(null)).thenReturn(null);

        BusinessException ex = assertThrows(BusinessException.class, () -> api.list(null, Long.valueOf(TEAM_ID)));

        assertEquals(401, ex.getCode());
        assertEquals("请先登录", ex.getMessage());
        verifyNoInteractions(teamRepository, teamManagerRepository, resourceGuard);
    }

    @Test
    @DisplayName("球队不存在：404「球队不存在」")
    void list_teamNotFound_404() {
        givenLoggedIn(TENANT_ID);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> api.list(AUTH, Long.valueOf(TEAM_ID)));

        assertEquals(404, ex.getCode());
        assertEquals("球队不存在", ex.getMessage());
        verifyNoInteractions(teamManagerRepository);
    }

    @Test
    @DisplayName("球队已软删：404「球队不存在」（不洩漏已解散球队的负责人）")
    void list_softDeletedTeam_404() {
        givenLoggedIn(TENANT_ID);
        Team t = team(TEAM_ID, TENANT_ID);
        t.setDeletedAt(LocalDateTime.now());
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(t));

        assertEquals(404, assertThrows(BusinessException.class,
                () -> api.list(AUTH, Long.valueOf(TEAM_ID))).getCode());
        verifyNoInteractions(teamManagerRepository);
    }

    @Test
    @DisplayName("跨租户：403「无权查看该球队负责人」，且守卫与负责人查询均不被触达")
    void list_crossTenant_403() {
        givenLoggedIn(OTHER_TENANT);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(apiPermissionService.isSuperAdmin(Long.valueOf(OP_ID))).thenReturn(false);

        BusinessException ex = assertThrows(BusinessException.class, () -> api.list(AUTH, Long.valueOf(TEAM_ID)));

        assertEquals(403, ex.getCode());
        assertEquals("无权查看该球队负责人", ex.getMessage());
        verify(resourceGuard, never()).assertCanManageTeam(any());
        verifyNoInteractions(teamManagerRepository);
    }

    @Test
    @DisplayName("缺租户上下文：403（非超管一律须有当前租户）")
    void list_noTenantContext_403() {
        givenLoggedIn(null);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(apiPermissionService.isSuperAdmin(Long.valueOf(OP_ID))).thenReturn(false);

        assertEquals(403, assertThrows(BusinessException.class,
                () -> api.list(AUTH, Long.valueOf(TEAM_ID))).getCode());
        verifyNoInteractions(teamManagerRepository);
    }

    @Test
    @DisplayName("超管直通：跨租户亦可读，且不走租户判定与守卫")
    void list_superAdmin_crossTenant_allowed() {
        givenLoggedIn(OTHER_TENANT);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(apiPermissionService.isSuperAdmin(Long.valueOf(OP_ID))).thenReturn(true);
        List<TeamManager> rows = List.of(manager(TEAM_ID, OP_ID));
        when(teamManagerRepository.findByTeamIdAndStatusAndDeletedAtIsNull(Long.valueOf(TEAM_ID), "active"))
                .thenReturn(rows);

        Result<List<TeamManager>> r = api.list(AUTH, Long.valueOf(TEAM_ID));

        assertEquals(200, r.getCode());
        assertSame(rows, r.getData());
        verifyNoInteractions(resourceGuard);
        verify(apiPermissionService, never()).isTenantAdmin(any());
    }

    @Test
    @DisplayName("租管本租户：放行且不需 canManageTeam（租户内全量可读）")
    void list_tenantAdmin_ownTenant_allowed() {
        givenLoggedIn(TENANT_ID);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(apiPermissionService.isSuperAdmin(Long.valueOf(OP_ID))).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(Long.valueOf(OP_ID))).thenReturn(true);
        when(teamManagerRepository.findByTeamIdAndStatusAndDeletedAtIsNull(Long.valueOf(TEAM_ID), "active"))
                .thenReturn(List.of());

        assertEquals(200, api.list(AUTH, Long.valueOf(TEAM_ID)).getCode());
        verify(resourceGuard, never()).assertCanManageTeam(any());
    }

    @Test
    @DisplayName("受限角色本队：接线到 ResourceGuard.assertCanManageTeam，守卫放行后回 active 负责人")
    void list_restrictedRole_ownTeam_guardCalled() {
        givenLoggedIn(TENANT_ID);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(apiPermissionService.isSuperAdmin(Long.valueOf(OP_ID))).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(Long.valueOf(OP_ID))).thenReturn(false);
        List<TeamManager> rows = List.of(manager(TEAM_ID, OP_ID));
        when(teamManagerRepository.findByTeamIdAndStatusAndDeletedAtIsNull(Long.valueOf(TEAM_ID), "active"))
                .thenReturn(rows);

        Result<List<TeamManager>> r = api.list(AUTH, Long.valueOf(TEAM_ID));

        assertEquals(200, r.getCode());
        assertSame(rows, r.getData());
        verify(resourceGuard).assertCanManageTeam(Long.valueOf(TEAM_ID));
    }

    @Test
    @DisplayName("受限角色他队：守卫 403 原样抛出，且负责人查询不被触达")
    void list_restrictedRole_otherTeam_guard403() {
        givenLoggedIn(TENANT_ID);
        when(teamRepository.findById(Long.valueOf(TEAM_ID))).thenReturn(Optional.of(team(TEAM_ID, TENANT_ID)));
        when(apiPermissionService.isSuperAdmin(Long.valueOf(OP_ID))).thenReturn(false);
        when(apiPermissionService.isTenantAdmin(Long.valueOf(OP_ID))).thenReturn(false);
        doThrow(new BusinessException(403, "无权管理该球队"))
                .when(resourceGuard).assertCanManageTeam(Long.valueOf(TEAM_ID));

        BusinessException ex = assertThrows(BusinessException.class, () -> api.list(AUTH, Long.valueOf(TEAM_ID)));

        assertEquals(403, ex.getCode());
        assertEquals("无权管理该球队", ex.getMessage());
        verifyNoInteractions(teamManagerRepository);
    }

    // ------------------------------------------------------------------ helpers

    private void givenLoggedIn(Long tenantId) {
        CurrentUserHolder.set(Long.valueOf(OP_ID), tenantId);
        when(jwtService.parseUserId("token-abc")).thenReturn(Long.valueOf(OP_ID));
    }

    private static Team team(long id, long tenantId) {
        Team t = new Team();
        t.setId(Long.valueOf(id));
        t.setTenantId(Long.valueOf(tenantId));
        t.setName("球队" + id);
        return t;
    }

    private static TeamManager manager(long teamId, long userId) {
        TeamManager tm = new TeamManager();
        tm.setTeamId(Long.valueOf(teamId));
        tm.setUserId(Long.valueOf(userId));
        tm.setStatus(TeamManager.STATUS_ACTIVE);
        return tm;
    }
}