/*
 * Issue #751 P1：PlayerService 列表按大区/省份过滤测试。
 *
 * 覆盖：
 *  - teamId=0（自由球员）叠加 region：直接空页，不查库；
 *  - 未知 region：解析层抛 400，不触达仓储；
 *  - region 单独给出：Specification 内产生「当前球队经历 + 球队地区」子查询；
 *  - teamId 与 region 同时给出：同一当前经历子查询内取交集；
 *  - region 缺省：不产生球队/地区子查询（回归基线）。
 *
 * 风格：Mockito mock 全部依赖与 Criteria 对象，不启动 Spring、不连库。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.Team;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.bsball.utils.ChinaRegionGroups;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings({"rawtypes", "unchecked"})
@DisplayName("PlayerService：列表按大区/省份过滤（Issue #751 P1）")
class PlayerServiceRegionFilterTest {

    private static final long TENANT = 1L;
    private static final long USER = 14L;

    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private PlayerTeamRepository playerTeamRepository;
    @Mock
    private StatsService statsService;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;
    @Mock
    private PlayerTeamService playerTeamService;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private SysConfigService sysConfigService;
    @Mock
    private PlayerClaimRepository playerClaimRepository;
    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;

    private PlayerService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.set(USER, TENANT);
        service = new PlayerService(playerRepository, teamRepository, playerTeamRepository, statsService,
                accountScopeService, scopeQuerySupport, resourceGuard, personnelHistoryRecorder,
                playerTeamService, tenantQueryPolicyService, sysConfigService, playerClaimRepository,
                gamePlayerStatRepository, null);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    private void stubGlobalListContext() {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER, TENANT)).thenReturn(List.of());
        when(playerRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
    }

    private void stubIdsBranchContext(List<Player> rows) {
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(accountScopeService.resolveCurrent()).thenReturn(mock(com.bsball.model.dto.EffectiveScope.class));
        when(scopeQuerySupport.visibleTeamIds(any(), eq(TENANT))).thenReturn(null);
        when(playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(USER, TENANT)).thenReturn(List.of());
        when(playerRepository.findByDeletedAtIsNullAndIdIn(any())).thenReturn(rows);
    }

    private static Player player(long id) {
        Player p = new Player();
        p.setId(id);
        p.setTenantId(TENANT);
        return p;
    }

    private static Team team(long id, String provinceAdcode, String cityAdcode) {
        Team t = new Team();
        t.setId(id);
        t.setProvinceAdcode(provinceAdcode);
        t.setCityAdcode(cityAdcode);
        return t;
    }

    /**
     * Review m3：球队地区谓词已统一为 {@code substring(coalesce(provinceAdcode, cityAdcode), 1, 2) in (前缀)}。
     * 返回最终承载 {@code in(...)} 的前缀表达式，供调用方捕获前缀集合。
     */
    private Expression<String> stubRegionPredicate(CriteriaBuilder cb, Root<Team> teamRoot,
            Path<String> provincePath, Path<String> cityPath) {
        Expression<String> provinceAs = mock(Expression.class);
        Expression<String> cityAs = mock(Expression.class);
        Expression<String> effective = mock(Expression.class);
        Expression<String> prefix = mock(Expression.class);
        lenient().when(teamRoot.<String>get("provinceAdcode")).thenReturn(provincePath);
        lenient().when(teamRoot.<String>get("cityAdcode")).thenReturn(cityPath);
        lenient().when(provincePath.as(String.class)).thenReturn(provinceAs);
        lenient().when(cityPath.as(String.class)).thenReturn(cityAs);
        lenient().when(cb.<String>coalesce(any(Expression.class), any(Expression.class))).thenReturn(effective);
        lenient().when(cb.<String>substring(eq(effective), eq(1), eq(2))).thenReturn(prefix);
        return prefix;
    }

    @Test
    @DisplayName("teamId=0（自由球员）叠加 region：直接空页，不触达仓储与范围查询")
    void freeAgentWithRegionReturnsEmptyPage() {
        var result = service.list(1, 20, null, null, 0L, null, null, null, null, null, null, null, null, null,
                "NORTH", null);

        assertEquals(0L, result.getTotal());
        assertTrue(result.getList().isEmpty());
        verifyNoInteractions(playerRepository, scopeQuerySupport, playerTeamService);
    }

    @Test
    @DisplayName("未知 region：抛 400 且不触达仓储")
    void unknownRegionRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 20, null, null, null, null, null, null, null, null, null, null, null, null,
                        "MIDDLE", null));

        assertEquals(400, ex.getCode());
        verifyNoInteractions(playerRepository);
    }

    @Test
    @DisplayName("region 缺省：不产生球队/地区子查询（回归基线）")
    void withoutRegionBuildsNoTeamSubquery() {
        stubGlobalListContext();

        service.list(1, 20, null, null, null, null, null, null, null, null, null, null, null, null);

        ArgumentCaptor<Specification<Player>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(playerRepository).findAll(captor.capture(), any(Pageable.class));
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Player> root = mock(Root.class);

        captor.getValue().toPredicate(root, query, cb);

        verify(query, never()).subquery(Long.class);
        verify(cb, never()).exists(any(Subquery.class));
    }

    @Test
    @DisplayName("region 单独给出：当前球队经历子查询关联球队并按区命中")
    void regionOnlyBuildsCurrentTeamRegionSubquery() {
        stubGlobalListContext();

        service.list(1, 20, null, null, null, null, null, null, null, null, null, null, null, null, "east", null);

        ArgumentCaptor<Specification<Player>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(playerRepository).findAll(captor.capture(), any(Pageable.class));

        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Player> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<PlayerTeam> entry = mock(Root.class);
        Root<Team> teamRoot = mock(Root.class);
        Path<Object> entryTeamIdPath = mock(Path.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(PlayerTeam.class)).thenReturn(entry);
        when(subquery.from(Team.class)).thenReturn(teamRoot);
        lenient().when(entry.<Object>get("teamId")).thenReturn(entryTeamIdPath);
        lenient().when(teamRoot.<Object>get("id")).thenReturn(mock(Path.class));
        Expression<String> prefix = stubRegionPredicate(cb, teamRoot, provincePath, cityPath);

        captor.getValue().toPredicate(root, query, cb);

        verify(query, times(1)).subquery(Long.class);
        verify(subquery).from(PlayerTeam.class);
        verify(subquery).from(Team.class);
        verify(cb).equal(eq(entryTeamIdPath), any(Expression.class));
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(prefixCaptor.capture());
        assertEquals(List.of("31", "32", "33", "34", "35", "36", "37"), List.copyOf(prefixCaptor.getValue()));
        // 旧口径（6 位省份 in + city like 回退）必须已移除
        verify(provincePath, never()).in(any(Collection.class));
        verify(cb, never()).like(any(Expression.class), anyString());
        verify(cb, times(1)).exists(eq(subquery));
        verify(entryTeamIdPath, never()).in(any(Collection.class));
    }

    @Test
    @DisplayName("teamId 与 region 同时给出：同一子查询内取交集")
    void teamIdAndRegionIntersectInSameSubquery() {
        stubGlobalListContext();

        service.list(1, 20, null, null, 9L, null, null, null, null, null, null, null, null, null, "NORTH", null);

        ArgumentCaptor<Specification<Player>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(playerRepository).findAll(captor.capture(), any(Pageable.class));

        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Player> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<PlayerTeam> entry = mock(Root.class);
        Root<Team> teamRoot = mock(Root.class);
        Path<Object> entryTeamIdPath = mock(Path.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(PlayerTeam.class)).thenReturn(entry);
        when(subquery.from(Team.class)).thenReturn(teamRoot);
        lenient().when(entry.<Object>get("teamId")).thenReturn(entryTeamIdPath);
        lenient().when(teamRoot.<Object>get("id")).thenReturn(mock(Path.class));
        Expression<String> prefix = stubRegionPredicate(cb, teamRoot, provincePath, cityPath);

        captor.getValue().toPredicate(root, query, cb);

        verify(query, times(1)).subquery(Long.class);
        verify(cb).equal(eq(entryTeamIdPath), eq(9L));
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(prefixCaptor.capture());
        assertEquals(List.of("11", "12", "13", "14", "15"), List.copyOf(prefixCaptor.getValue()));
        verify(cb, times(1)).exists(eq(subquery));
    }

    @Test
    @DisplayName("省份 adcode 单独给出：地区子查询收窄到单省")
    void provinceAdcodeNarrowsRegionSubquery() {
        stubGlobalListContext();

        service.list(1, 20, null, null, null, null, null, null, null, null, null, null, null, null,
                null, "310000");

        ArgumentCaptor<Specification<Player>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(playerRepository).findAll(captor.capture(), any(Pageable.class));

        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Player> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<PlayerTeam> entry = mock(Root.class);
        Root<Team> teamRoot = mock(Root.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(PlayerTeam.class)).thenReturn(entry);
        when(subquery.from(Team.class)).thenReturn(teamRoot);
        lenient().when(teamRoot.<Object>get("id")).thenReturn(mock(Path.class));
        Expression<String> prefix = stubRegionPredicate(cb, teamRoot, provincePath, cityPath);

        captor.getValue().toPredicate(root, query, cb);

        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(prefixCaptor.capture());
        assertEquals(List.of("31"), List.copyOf(prefixCaptor.getValue()));
    }

    @Test
    @DisplayName("ids + region 命中：按当前球队地区过滤，total 等于过滤后条数（Review M1）")
    void idsWithRegionKeepsOnlyHittingPlayers() {
        Player north = player(1L);
        Player east = player(2L);
        stubIdsBranchContext(List.of(north, east));
        when(playerTeamService.currentTeamIdsByPlayerIds(any()))
                .thenReturn(Map.of(1L, Set.of(100L), 2L, Set.of(200L)));
        when(teamRepository.findByIdInIncludingDissolved(any())).thenReturn(List.of(
                team(100L, "110000", null), team(200L, "310000", null)));

        PageResult<Player> result = service.list(1, 20, null, null, null, List.of(1L, 2L),
                null, null, null, null, null, null, null, null, "NORTH", null);

        assertEquals(List.of(1L), result.getList().stream().map(Player::getId).toList());
        assertEquals(1L, result.getTotal(), "total 必须是过滤后条数，不能是 ids 原条数");
        verify(playerTeamService).attachEntries(result.getList());
    }

    @Test
    @DisplayName("ids + region 未命中：全部剔除，返回空页且 total=0（Review M1）")
    void idsWithRegionExcludesNonHittingPlayers() {
        stubIdsBranchContext(List.of(player(1L), player(2L)));
        when(playerTeamService.currentTeamIdsByPlayerIds(any()))
                .thenReturn(Map.of(1L, Set.of(100L), 2L, Set.of(200L)));
        // 两支球队都在华南，查华北应全部落空
        when(teamRepository.findByIdInIncludingDissolved(any())).thenReturn(List.of(
                team(100L, "440300", null), team(200L, null, "440300")));

        PageResult<Player> result = service.list(1, 20, null, null, null, List.of(1L, 2L),
                null, null, null, null, null, null, null, null, "NORTH", null);

        assertTrue(result.getList().isEmpty());
        assertEquals(0L, result.getTotal());
    }

    @Test
    @DisplayName("ids + region：自由球员（无当前球队）不归任何大区，直接空页且不查球队（Review M1）")
    void idsWithRegionExcludesFreeAgents() {
        stubIdsBranchContext(List.of(player(7L)));
        when(playerTeamService.currentTeamIdsByPlayerIds(any())).thenReturn(Map.of());

        PageResult<Player> result = service.list(1, 20, null, null, null, List.of(7L),
                null, null, null, null, null, null, null, null, "NORTH", null);

        assertTrue(result.getList().isEmpty());
        assertEquals(0L, result.getTotal());
        verify(teamRepository, never()).findByIdInIncludingDissolved(any());
    }

    @Test
    @DisplayName("deleted=true + region：400 且 messageKey=region.player.deleted.unsupported，不查库（Review M2）")
    void deletedWithRegionRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.listDeleted(1, 20, null, "NORTH", null));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_DELETED_LIST_UNSUPPORTED, ex.getMessageKey());
        assertEquals("NORTH", ex.getMessageArgs()[0]);
        verifyNoInteractions(playerRepository, resourceGuard);
    }

    @Test
    @DisplayName("deleted=true 不传 region（含 ALL）：既有回收站分页行为不变（Review M2）")
    void deletedWithoutRegionKeepsBaseline() {
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(true);
        when(tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(playerRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(player(9L))));

        PageResult<Player> result = service.listDeleted(1, 20, "kw", "ALL", null);

        assertEquals(1L, result.getTotal());
        verify(playerRepository).findAll(any(Specification.class), any(Pageable.class));
        verify(playerTeamService).attachEntries(any(List.class));
    }
}