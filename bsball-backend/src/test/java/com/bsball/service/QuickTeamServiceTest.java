package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.QuickTeamCreateRequest;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.entity.Team;
import com.bsball.repository.TeamRepository;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * MY TEAM 快速球队（Issue #873）：归属球队负责人/管理员创建与清单可见性。
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("QuickTeamService：快速球队创建与可见性")
class QuickTeamServiceTest {

    private static final long TENANT = 2L;
    private static final long USER = 7L;
    private static final long OWNER_TEAM = 100L;

    @Mock
    private TeamRepository teamRepository;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private UserFeatureGrantService userFeatureGrantService;

    private QuickTeamService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.set(USER, TENANT);
        service = new QuickTeamService(teamRepository, accountScopeService, tenantQueryPolicyService,
                userFeatureGrantService);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("受限球队负责人 + quick_record 授权：创建快速球队（scope=quick、归属本队、不进门户）")
    void create_restrictedOwnerWithFeature_createsQuickTeam() {
        stubTenantAndOwner(Team.SCOPE_OFFICIAL);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(OWNER_TEAM)));
        when(userFeatureGrantService.hasFeature(USER, TENANT, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);
        when(teamRepository.save(any(Team.class))).thenAnswer(inv -> {
            Team t = inv.getArgument(0);
            t.setId(500L);
            return t;
        });

        TeamOptionDto out = service.create(OWNER_TEAM, new QuickTeamCreateRequest(" 周末快速队 "));

        ArgumentCaptor<Team> captor = ArgumentCaptor.forClass(Team.class);
        verify(teamRepository).save(captor.capture());
        Team saved = captor.getValue();
        assertEquals(Long.valueOf(500L), out.id());
        assertEquals("周末快速队", out.name());
        assertEquals(Long.valueOf(TENANT), saved.getTenantId());
        assertEquals("周末快速队", saved.getName());
        assertEquals(Team.SCOPE_QUICK, saved.getTeamScope());
        assertEquals(Long.valueOf(OWNER_TEAM), saved.getQuickOwnerTeamId());
        assertNull(saved.getLeagueId());
        assertEquals(Integer.valueOf(0), saved.getShowInPortal());
    }

    @Test
    @DisplayName("受限球队负责人无 quick_record 授权 → 403，不落库")
    void create_withoutFeature_forbidden() {
        stubTenantAndOwner(Team.SCOPE_OFFICIAL);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(OWNER_TEAM)));
        when(userFeatureGrantService.hasFeature(USER, TENANT, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(false);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(OWNER_TEAM, new QuickTeamCreateRequest("快速队")));

        assertEquals(403, ex.getCode());
        assertEquals("无权操作快速球队", ex.getMessage());
        verify(teamRepository, never()).save(any());
    }

    @Test
    @DisplayName("非归属球队负责人 → 403，不落库")
    void create_nonOwner_forbidden() {
        stubTenantAndOwner(Team.SCOPE_OFFICIAL);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(999L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(OWNER_TEAM, new QuickTeamCreateRequest("快速队")));

        assertEquals(403, ex.getCode());
        verify(teamRepository, never()).save(any());
    }

    @Test
    @DisplayName("admin（租户内不受限）直通，不查 quick_record 授权")
    void create_unrestrictedAdmin_passes() {
        stubTenantAndOwner(Team.SCOPE_OFFICIAL);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(teamRepository.save(any(Team.class))).thenAnswer(inv -> {
            Team t = inv.getArgument(0);
            t.setId(501L);
            return t;
        });

        TeamOptionDto out = service.create(OWNER_TEAM, new QuickTeamCreateRequest("管理员快速队"));

        assertEquals(Long.valueOf(501L), out.id());
        verify(userFeatureGrantService, never()).hasFeature(any(), any(), any());
    }

    @Test
    @DisplayName("名称为空白 → 400")
    void create_blankName_badRequest() {
        stubTenantAndOwner(Team.SCOPE_OFFICIAL);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(OWNER_TEAM, new QuickTeamCreateRequest("   ")));

        assertEquals(400, ex.getCode());
        assertEquals("快速球队名称不能为空", ex.getMessage());
        verify(teamRepository, never()).save(any());
    }

    @Test
    @DisplayName("归属球队本身是快速球队 → 400（快速球队不能再挂快速球队）")
    void create_quickTeamAsOwner_rejected() {
        stubTenantAndOwner(Team.SCOPE_QUICK);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(OWNER_TEAM, new QuickTeamCreateRequest("快速队")));

        assertEquals(400, ex.getCode());
        verify(teamRepository, never()).save(any());
    }

    @Test
    @DisplayName("未登录 → 401")
    void create_unauthenticated_401() {
        CurrentUserHolder.clear();

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(OWNER_TEAM, new QuickTeamCreateRequest("快速队")));

        assertEquals(401, ex.getCode());
        verify(teamRepository, never()).findById(any());
    }

    @Test
    @DisplayName("清单：返回归属球队自己的快速球队选项")
    void list_owner_returnsQuickTeams() {
        stubTenantAndOwner(Team.SCOPE_OFFICIAL);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(OWNER_TEAM)));
        when(userFeatureGrantService.hasFeature(USER, TENANT, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);
        when(teamRepository.findQuickTeamOptionsByOwner(TENANT, OWNER_TEAM))
                .thenReturn(List.of(new TeamOptionDto(600L, "旧快速队", null, null)));

        List<TeamOptionDto> out = service.list(OWNER_TEAM);

        assertEquals(1, out.size());
        assertEquals("旧快速队", out.get(0).name());
    }

    private void stubTenantAndOwner(String scope) {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        Team owner = new Team();
        owner.setId(OWNER_TEAM);
        owner.setTenantId(TENANT);
        owner.setName("本队");
        owner.setTeamScope(scope);
        when(teamRepository.findById(OWNER_TEAM)).thenReturn(Optional.of(owner));
    }
}
