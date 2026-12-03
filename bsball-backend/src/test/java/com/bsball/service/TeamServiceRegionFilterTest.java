/*
 * Issue #751 P1：TeamService 列表按大区/省份过滤接线测试。
 *
 * 覆盖：
 *  - region 缺省：与改动前完全一致（不查区域球队集合，直接原分页查询）；
 *  - region 给出（全局上下文）：先查区域球队 id，再按 id 集合分页；
 *  - region + 受限可见域：区域集合与可见集合取交集后再分页；
 *  - 区域命中集合为空：直接空页，不发起分页查询；
 *  - 未知 region：解析层抛 400，不触达仓储；
 *  - intersectIds 纯函数边界（null 表示不受限）。
 *
 * 风格：Mockito mock 全部依赖，手工 new TeamService，不启动 Spring、不连库。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.entity.Team;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamManagerRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

@ExtendWith(MockitoExtension.class)
@DisplayName("TeamService：列表按大区/省份过滤（Issue #751 P1）")
class TeamServiceRegionFilterTest {

    private static final long TENANT_ID = 10L;

    @Mock
    private TeamRepository teamRepository;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private TeamManagerRepository teamManagerRepository;
    @Mock
    private ApiPermissionService apiPermissionService;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private PlayerTeamRepository playerTeamRepository;
    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private PlayerTeamService playerTeamService;

    private TeamService service;

    @BeforeEach
    void setUp() {
        service = new TeamService(teamRepository, accountScopeService, scopeQuerySupport,
                resourceGuard, personnelHistoryRecorder, tenantQueryPolicyService, teamManagerRepository,
                apiPermissionService, gameRepository, playerTeamRepository, playerRepository, playerTeamService);
    }

    private static Team team(long id) {
        Team t = new Team();
        t.setId(id);
        return t;
    }

    @Test
    @DisplayName("region 缺省：保持原行为，不查区域球队集合")
    void listWithoutRegionKeepsBaseline() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(teamRepository.findByDeletedAtIsNull(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(team(1L), team(2L))));

        PageResult<Team> result = service.list(1, 10, null, null, null, null);

        assertEquals(2, result.getList().size());
        assertEquals(2L, result.getTotal());
        verify(teamRepository, never()).findIdsByRegion(any(), anyCollection(), anyCollection());
        verify(teamRepository).findByDeletedAtIsNull(any(Pageable.class));
    }

    @Test
    @DisplayName("region 给出（全局上下文）：按区域省份集合查球队 id 后按 id 分页")
    void listByRegionQueriesRegionTeamIdsThenPages() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(teamRepository.findIdsByRegion(isNull(), anyCollection(), anyCollection()))
                .thenReturn(List.of(1L, 2L));
        when(teamRepository.findByIdInAndDeletedAtIsNull(anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(team(1L), team(2L))));

        PageResult<Team> result = service.list(1, 10, null, null, "east", null);

        assertEquals(2, result.getList().size());
        assertEquals(2L, result.getTotal());
        ArgumentCaptor<Collection<String>> provinceCaptor = ArgumentCaptor.forClass(Collection.class);
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(teamRepository).findIdsByRegion(isNull(), provinceCaptor.capture(), prefixCaptor.capture());
        assertEquals(List.of("310000", "320000", "330000", "340000", "350000", "360000", "370000"),
                List.copyOf(provinceCaptor.getValue()));
        assertEquals(List.of("31", "32", "33", "34", "35", "36", "37"), List.copyOf(prefixCaptor.getValue()));
        verify(teamRepository).findByIdInAndDeletedAtIsNull(eq(List.of(1L, 2L)), any(Pageable.class));
        verify(teamRepository, never()).findByDeletedAtIsNull(any(Pageable.class));
    }

    @Test
    @DisplayName("省份 adcode 单独给出：区域集合收窄到单省")
    void listByProvinceNarrowsToSingleProvince() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(teamRepository.findIdsByRegion(isNull(), anyCollection(), anyCollection()))
                .thenReturn(List.of(3L));
        when(teamRepository.findByIdInAndDeletedAtIsNull(anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(team(3L))));

        service.list(1, 10, null, null, null, "310000");

        ArgumentCaptor<Collection<String>> provinceCaptor = ArgumentCaptor.forClass(Collection.class);
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(teamRepository).findIdsByRegion(isNull(), provinceCaptor.capture(), prefixCaptor.capture());
        assertEquals(List.of("310000"), List.copyOf(provinceCaptor.getValue()));
        assertEquals(List.of("31"), List.copyOf(prefixCaptor.getValue()));
    }

    @Test
    @DisplayName("受限可见域 + region：区域集合与可见集合取交集后分页")
    void listByRegionIntersectsVisibleTeams() {
        EffectiveScope scope = EffectiveScope.restricted(false, Set.of(), Set.of(2L, 3L));
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findIdsByRegion(eq(TENANT_ID), anyCollection(), anyCollection()))
                .thenReturn(List.of(1L, 2L));
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleTeamIds(scope, TENANT_ID)).thenReturn(List.of(2L, 3L));
        when(teamRepository.findByTenantIdAndIdInAndDeletedAtIsNull(eq(TENANT_ID), anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(team(2L))));

        PageResult<Team> result = service.list(1, 10, null, null, "EAST", null);

        assertEquals(1, result.getList().size());
        verify(teamRepository).findByTenantIdAndIdInAndDeletedAtIsNull(eq(TENANT_ID), eq(List.of(2L)), any(Pageable.class));
        verify(teamRepository, never()).findByTenantIdAndDeletedAtIsNull(any(), any());
    }

    @Test
    @DisplayName("区域命中集合为空：直接空页，不发起分页查询")
    void listByRegionEmptyTeamIdsReturnsEmptyPage() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(teamRepository.findIdsByRegion(isNull(), anyCollection(), anyCollection()))
                .thenReturn(List.of());

        PageResult<Team> result = service.list(1, 10, null, null, "SOUTH", null);

        assertTrue(result.getList().isEmpty());
        assertEquals(0L, result.getTotal());
        verify(teamRepository, never()).findByDeletedAtIsNull(any(Pageable.class));
        verify(teamRepository, never()).findByIdInAndDeletedAtIsNull(anyCollection(), any(Pageable.class));
    }

    @Test
    @DisplayName("未知 region：抛 400 且不触达仓储")
    void listUnknownRegionRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 10, null, null, "MIDDLE", null));

        assertEquals(400, ex.getCode());
        verifyNoInteractions(teamRepository);
    }

    @Test
    @DisplayName("intersectIds：null 语义为不受限，双集合取交集")
    void intersectIdsHandlesNullAndIntersection() {
        assertNull(TeamService.intersectIds(null, null));
        assertEquals(List.of(1L), TeamService.intersectIds(null, List.of(1L)));
        assertEquals(List.of(2L), TeamService.intersectIds(List.of(2L), null));
        assertEquals(List.of(2L), TeamService.intersectIds(List.of(2L, 3L), List.of(1L, 2L)));
        assertTrue(TeamService.intersectIds(List.of(3L), List.of(1L, 2L)).isEmpty());
    }
}
