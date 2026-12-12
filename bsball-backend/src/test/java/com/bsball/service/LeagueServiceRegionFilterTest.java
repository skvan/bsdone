/*
 * Issue #751 P3：LeagueService 列表按大区/省份过滤接线测试。
 *
 * 覆盖：
 *  - region 缺省 / ALL：与改动前完全一致（不查区域联盟集合，直接原分页查询）；
 *  - region 给出（全局上下文）：先查区域联盟 id（两位前缀集合），再按 id 集合分页；
 *  - provinceAdcode 单独给出：区域集合收窄到单省（2 位前缀）；
 *  - region + 受限可见域：区域集合与可见集合取交集后再分页；
 *  - 区域命中集合为空：直接空页，不发起分页查询；
 *  - 未知 region / 非法省码：解析层抛 400（复用既有 messageKey），不触达仓储；
 *  - intersectIds 纯函数边界（null 表示不受限）。
 *
 * 说明：「无 adcode 联盟在 region 过滤时自然不命中」由 JPQL substring(null) 不参与 IN
 *       匹配保证（LeagueRepository.findIdsByRegion），服务层只透传命中 id 集合——
 *       本类以「命中集合不含该联盟」等效覆盖，语义与球队列表（P1）一致。
 *
 * 风格：Mockito mock 全部依赖，手工 new LeagueService，不启动 Spring、不连库
 *       （对齐 TeamServiceRegionFilterTest）。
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
import com.bsball.model.entity.League;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.bsball.utils.ChinaRegionGroups;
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
@DisplayName("LeagueService：列表按大区/省份过滤（Issue #751 P3）")
class LeagueServiceRegionFilterTest {

    private static final long TENANT_ID = 10L;

    @Mock
    private LeagueRepository leagueRepository;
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
    private LeagueProvisionService leagueProvisionService;
    @Mock
    private ApiPermissionService apiPermissionService;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private TeamRepository teamRepository;

    private LeagueService service;

    @BeforeEach
    void setUp() {
        service = new LeagueService(leagueRepository, accountScopeService, scopeQuerySupport,
                resourceGuard, personnelHistoryRecorder, tenantQueryPolicyService, leagueProvisionService,
                apiPermissionService, eventRepository, gameRepository, teamRepository);
    }

    private static League league(long id) {
        League l = new League();
        l.setId(id);
        return l;
    }

    @Test
    @DisplayName("region 缺省：保持原行为，不查区域联盟集合")
    void listWithoutRegionKeepsBaseline() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(leagueRepository.findByDeletedAtIsNull(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(league(1L), league(2L))));

        PageResult<League> result = service.list(1, 10, null, null, null, null);

        assertEquals(2, result.getList().size());
        assertEquals(2L, result.getTotal());
        verify(leagueRepository, never()).findIdsByRegion(any(), anyCollection());
        verify(leagueRepository).findByDeletedAtIsNull(any(Pageable.class));
    }

    @Test
    @DisplayName("region=ALL：不过滤，行为与缺省完全一致")
    void allRegionKeepsBaseline() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(leagueRepository.findByDeletedAtIsNull(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(league(1L))));

        PageResult<League> result = service.list(1, 10, null, null, "ALL", null);

        assertEquals(1, result.getList().size());
        verify(leagueRepository, never()).findIdsByRegion(any(), anyCollection());
        verify(leagueRepository).findByDeletedAtIsNull(any(Pageable.class));
    }

    @Test
    @DisplayName("超管全局模式 + region：tenantId=null 走 findIdsByRegion 前缀集合，再按 id 集合分页")
    void superAdminGlobalRegionQueriesWithNullTenantThenPagesByIds() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(leagueRepository.findIdsByRegion(isNull(), anyCollection()))
                .thenReturn(List.of(1L, 2L));
        when(leagueRepository.findByIdInAndDeletedAtIsNull(anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(league(1L), league(2L))));

        PageResult<League> result = service.list(1, 10, null, null, "EAST", null);

        assertEquals(2, result.getList().size());
        assertEquals(2L, result.getTotal());
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(leagueRepository).findIdsByRegion(isNull(), prefixCaptor.capture());
        // 口径与球队列表一致：substring(coalesce(provinceAdcode, cityAdcode), 1, 2) 命中两位前缀
        assertEquals(List.of("31", "32", "33", "34", "35", "36", "37"), List.copyOf(prefixCaptor.getValue()));
        verify(leagueRepository).findByIdInAndDeletedAtIsNull(eq(List.of(1L, 2L)), any(Pageable.class));
        verify(leagueRepository, never()).findByDeletedAtIsNull(any(Pageable.class));
        // 全局模式不解析账号可见域，也不限定租户
        verify(leagueRepository, never()).findByTenantIdAndDeletedAtIsNull(any(), any());
    }

    @Test
    @DisplayName("provinceAdcode 单独给出：区域集合收窄到单省（2 位前缀）")
    void listByProvinceNarrowsToSingleProvince() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(leagueRepository.findIdsByRegion(isNull(), anyCollection()))
                .thenReturn(List.of(3L));
        when(leagueRepository.findByIdInAndDeletedAtIsNull(anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(league(3L))));

        service.list(1, 10, null, null, null, "310000");

        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(leagueRepository).findIdsByRegion(isNull(), prefixCaptor.capture());
        assertEquals(List.of("31"), List.copyOf(prefixCaptor.getValue()));
    }

    @Test
    @DisplayName("受限可见域 + region：区域集合与可见集合取交集后分页")
    void listByRegionIntersectsVisibleLeagues() {
        EffectiveScope scope = EffectiveScope.restricted(false, Set.of(2L, 3L), Set.of());
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(leagueRepository.findIdsByRegion(eq(TENANT_ID), anyCollection()))
                .thenReturn(List.of(1L, 2L));
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(scopeQuerySupport.visibleLeagueIds(scope)).thenReturn(List.of(2L, 3L));
        when(leagueRepository.findByTenantIdAndIdInAndDeletedAtIsNull(eq(TENANT_ID), anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(league(2L))));

        PageResult<League> result = service.list(1, 10, null, null, "EAST", null);

        assertEquals(1, result.getList().size());
        verify(leagueRepository).findByTenantIdAndIdInAndDeletedAtIsNull(eq(TENANT_ID), eq(List.of(2L)), any(Pageable.class));
        verify(leagueRepository, never()).findByTenantIdAndDeletedAtIsNull(any(), any());
    }

    @Test
    @DisplayName("区域命中集合为空（如仅有的联盟无 adcode）：直接空页，不发起分页查询")
    void listByRegionEmptyLeagueIdsReturnsEmptyPage() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(leagueRepository.findIdsByRegion(isNull(), anyCollection()))
                .thenReturn(List.of());

        PageResult<League> result = service.list(1, 10, null, null, "SOUTH", null);

        assertTrue(result.getList().isEmpty());
        assertEquals(0L, result.getTotal());
        verify(leagueRepository, never()).findByDeletedAtIsNull(any(Pageable.class));
        verify(leagueRepository, never()).findByIdInAndDeletedAtIsNull(anyCollection(), any(Pageable.class));
    }

    @Test
    @DisplayName("未知 region：抛 400 且 messageKey 为 region.group.unknown，不触达仓储")
    void listUnknownRegionRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 10, null, null, "MIDDLE", null));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_UNKNOWN_REGION, ex.getMessageKey());
        verifyNoInteractions(leagueRepository);
    }

    @Test
    @DisplayName("非法省份 adcode：抛 400 且 messageKey 为 region.province.invalid，不触达仓储")
    void listInvalidProvinceRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 10, null, null, null, "999999"));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_INVALID_PROVINCE, ex.getMessageKey());
        verifyNoInteractions(leagueRepository);
    }

    @Test
    @DisplayName("省份与 region 跨区冲突：抛 400 且 messageKey 为 region.province.conflict")
    void listCrossRegionProvinceRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 10, null, null, "NORTH", "440000"));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_PROVINCE_CONFLICT, ex.getMessageKey());
        verifyNoInteractions(leagueRepository);
    }

    @Test
    @DisplayName("intersectIds：null 语义为不受限，双集合取交集")
    void intersectIdsHandlesNullAndIntersection() {
        assertNull(LeagueService.intersectIds(null, null));
        assertEquals(List.of(1L), LeagueService.intersectIds(null, List.of(1L)));
        assertEquals(List.of(2L), LeagueService.intersectIds(List.of(2L), null));
        assertEquals(List.of(2L), LeagueService.intersectIds(List.of(2L, 3L), List.of(1L, 2L)));
        assertTrue(LeagueService.intersectIds(List.of(3L), List.of(1L, 2L)).isEmpty());
    }
}
