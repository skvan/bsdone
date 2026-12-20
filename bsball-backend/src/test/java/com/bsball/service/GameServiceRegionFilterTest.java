/*
 * Issue #751 P1：GameService 列表按大区/省份过滤测试。
 *
 * 覆盖：
 *  - region 缺省：不产生球队子查询（回归基线，predicate 与改动前同口径）；
 *  - region 给出：主队/客队任一属于该区即命中（球队子查询 + 双向 in）；
 *  - teamId 与 region 同时给出：两条件并存（or 口径不变）且同时生效；
 *  - provinceAdcode 单独给出：收窄到单省；
 *  - 未知 region：抛 400 且不触达仓储。
 *
 * 风格：Mockito mock 全部依赖与 Criteria 对象，不启动 Spring、不连库。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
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

import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameFieldingPosStatRepository;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.GameSnapshotRepository;
import com.bsball.repository.GameSubstitutionEventRepository;
import com.bsball.repository.StadiumRepository;
import com.bsball.service.query.ScopeQuerySupport;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.Collection;
import java.util.List;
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
@DisplayName("GameService：列表按大区/省份过滤（Issue #751 P1）")
class GameServiceRegionFilterTest {

    private static final long TENANT = 1L;

    @Mock
    private GameRepository gameRepository;
    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;
    @Mock
    private GameSubstitutionEventRepository gameSubstitutionEventRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private StadiumRepository stadiumRepository;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private EarnedRunReconstructionService earnedRunReconstructionService;
    @Mock
    private EventRegistrationService eventRegistrationService;
    @Mock
    private GameFieldingPosStatRepository gameFieldingPosStatRepository;
    @Mock
    private GameFieldingAdjustmentService fieldingAdjustmentService;
    @Mock
    private GameRevisionAuditService revisionAuditService;
    @Mock
    private GameSnapshotRepository gameSnapshotRepository;

    private GameService service;

    @BeforeEach
    void setUp() {
        service = new GameService(gameRepository, gamePlayerStatRepository, gameSubstitutionEventRepository,
                eventRepository, stadiumRepository, accountScopeService, scopeQuerySupport, resourceGuard,
                tenantQueryPolicyService, earnedRunReconstructionService, eventRegistrationService,
                gameFieldingPosStatRepository, fieldingAdjustmentService, revisionAuditService,
                gameSnapshotRepository);
    }

    @AfterEach
    void tearDown() {
        ScopeContextHolder.clear();
    }

    private void stubListContext() {
        // manage 上下文：本文件聚焦 region/province 过滤语义，与 PR #813 Major 3 的门户排除
        // team_private 子查询无关（门户上下文会给 spec 追加排除谓词，改变 subquery 交互次数）。
        ScopeContextHolder.setManage(true);
        when(tenantQueryPolicyService.tenantIdOrNullForQuery()).thenReturn(TENANT);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(accountScopeService.resolveCurrent()).thenReturn(mock(com.bsball.model.dto.EffectiveScope.class));
        when(scopeQuerySupport.visibleEventIds(any(), eq(TENANT))).thenReturn(null);
        when(gameRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
    }

    private Specification<Game> captureSpec() {
        ArgumentCaptor<Specification<Game>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(gameRepository).findAll(captor.capture(), any(Pageable.class));
        return captor.getValue();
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
    @DisplayName("region 缺省：不产生球队子查询（回归基线）")
    void withoutRegionBuildsNoTeamSubquery() {
        stubListContext();

        service.list(1, 20, null, null, null, null, null, null);

        Specification<Game> spec = captureSpec();
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Game> root = mock(Root.class);

        spec.toPredicate(root, query, cb);

        verify(query, never()).subquery(Long.class);
        verify(root, never()).get("homeTeamId");
        verify(root, never()).get("awayTeamId");
    }

    @Test
    @DisplayName("region 单独给出：主队或客队属于该区即命中")
    void regionMatchesHomeOrAwayTeam() {
        stubListContext();

        service.list(1, 20, null, null, null, null, null, null, "east", null);

        Specification<Game> spec = captureSpec();
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Game> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<Team> teamRoot = mock(Root.class);
        Path<Long> homePath = mock(Path.class);
        Path<Long> awayPath = mock(Path.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(Team.class)).thenReturn(teamRoot);
        lenient().when(root.<Long>get("homeTeamId")).thenReturn(homePath);
        lenient().when(root.<Long>get("awayTeamId")).thenReturn(awayPath);
        lenient().when(teamRoot.<Object>get("id")).thenReturn(mock(Path.class));
        Expression<String> prefix = stubRegionPredicate(cb, teamRoot, provincePath, cityPath);

        spec.toPredicate(root, query, cb);

        verify(query, times(1)).subquery(Long.class);
        verify(subquery).from(Team.class);
        verify(homePath).in(eq(subquery));
        verify(awayPath).in(eq(subquery));
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(prefixCaptor.capture());
        assertEquals(List.of("31", "32", "33", "34", "35", "36", "37"), List.copyOf(prefixCaptor.getValue()));
        // 旧口径（6 位省份 in + city like 回退）必须已移除
        verify(provincePath, never()).in(any(Collection.class));
        verify(cb, never()).like(any(Expression.class), anyString());
    }

    @Test
    @DisplayName("teamId 与 region 同时给出：两条件并存且同时生效")
    void teamIdAndRegionCoexist() {
        stubListContext();

        service.list(1, 20, null, null, null, null, null, 9L, "NORTH", null);

        Specification<Game> spec = captureSpec();
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Game> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<Team> teamRoot = mock(Root.class);
        Path<Long> homePath = mock(Path.class);
        Path<Long> awayPath = mock(Path.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(Team.class)).thenReturn(teamRoot);
        lenient().when(root.<Long>get("homeTeamId")).thenReturn(homePath);
        lenient().when(root.<Long>get("awayTeamId")).thenReturn(awayPath);
        lenient().when(teamRoot.<Object>get("id")).thenReturn(mock(Path.class));
        Expression<String> prefix = stubRegionPredicate(cb, teamRoot, provincePath, cityPath);

        spec.toPredicate(root, query, cb);

        verify(query, times(1)).subquery(Long.class);
        verify(cb).equal(eq(homePath), eq(9L));
        verify(cb).equal(eq(awayPath), eq(9L));
        verify(homePath).in(eq(subquery));
        verify(awayPath).in(eq(subquery));
        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(prefixCaptor.capture());
        assertEquals(List.of("11", "12", "13", "14", "15"), List.copyOf(prefixCaptor.getValue()));
    }

    @Test
    @DisplayName("provinceAdcode 单独给出：球队子查询收窄到单省")
    void provinceAdcodeNarrowsTeamSubquery() {
        stubListContext();

        service.list(1, 20, null, null, null, null, null, null, null, "310000");

        Specification<Game> spec = captureSpec();
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Game> root = mock(Root.class);
        Subquery<Long> subquery = mock(Subquery.class);
        Root<Team> teamRoot = mock(Root.class);
        Path<Long> homePath = mock(Path.class);
        Path<Long> awayPath = mock(Path.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(subquery);
        when(subquery.from(Team.class)).thenReturn(teamRoot);
        lenient().when(root.<Long>get("homeTeamId")).thenReturn(homePath);
        lenient().when(root.<Long>get("awayTeamId")).thenReturn(awayPath);
        lenient().when(teamRoot.<Object>get("id")).thenReturn(mock(Path.class));
        Expression<String> prefix = stubRegionPredicate(cb, teamRoot, provincePath, cityPath);

        spec.toPredicate(root, query, cb);

        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(prefixCaptor.capture());
        assertEquals(List.of("31"), List.copyOf(prefixCaptor.getValue()));
    }

    @Test
    @DisplayName("未知 region：抛 400 且不触达仓储")
    void unknownRegionRejected() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.list(1, 20, null, null, null, null, null, null, "MIDDLE", null));

        assertEquals(400, ex.getCode());
        verifyNoInteractions(gameRepository);
    }
}
