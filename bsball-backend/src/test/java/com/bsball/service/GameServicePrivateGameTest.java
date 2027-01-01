/*
 * 任务 #70（数据边界二期）：快录新建私人比赛（GameService.createPrivateGame）与
 * 门户比赛列表收口（GameService.list 的 D1 分支）。
 *
 * 契约：
 *   - createPrivateGame：挂 getOrCreateTeamPrivateEvent 的私人赛事（eventScope=team_private）、
 *     status=scheduled、比分 0:0、gameMode 随赛事、gameday 缺省由 gameTime 前 10 字符派生
 *     （显式传入保留）；主客两队幂等补登 bs_event_team（confirmed）；
 *   - 校验链：assertPrivateGameTeams（主客必填/互异/本租户未软删）→ assertCanCreatePrivateGame
 *     （unrestricted 直通；受限须 quick_record 授权＋主队 ∈ 自有球队）→ 旁路 assertGameTeamsEligible
 *     报名门槛（不走正式赛程 create 主路径）；
 *   - list：门户上下文（非 manage）按 eventId 查询命中 team_private 赛事 → 空页（不泄露赛程与比分）。
 *
 * 风格：外部依赖一律 Mockito mock，不启动 Spring、不连库；GameService 手工 new（15 参构造）。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.core.CurrentUserHolder;
import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.PrivateGameCreateDTO;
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
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings({"rawtypes", "unchecked"})
@DisplayName("GameService：快录新建私人比赛（任务 #70 数据边界二期）")
class GameServicePrivateGameTest {

    private static final long TENANT_ID = 2L;
    private static final long EVENT_ID = 900L;
    private static final long HOME_ID = 100L;
    private static final long AWAY_ID = 200L;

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
                gameFieldingPosStatRepository, fieldingAdjustmentService, revisionAuditService, gameSnapshotRepository);
    }

    @AfterEach
    void tearDown() {
        ScopeContextHolder.clear();
        CurrentUserHolder.clear();
    }

    // ===== createPrivateGame：正常建赛 =====

    @Test
    @DisplayName("建赛：固定值（eventId/租户/scheduled/比分 0/gameMode 随赛事）＋ gameday 派生 ＋ 主客两队登记行")
    void createPrivateGame_fixedValues_andGamedayDerived() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRegistrationService.getOrCreateTeamPrivateEvent(TENANT_ID, HOME_ID)).thenReturn(privateEvent());
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        PrivateGameCreateDTO body = new PrivateGameCreateDTO();
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);
        body.setGameTime("2026-12-20 14:00:00");
        body.setVenue("市体育场");

        Game saved = service.createPrivateGame(body);

        assertEquals(EVENT_ID, saved.getEventId().longValue());
        assertEquals(HOME_ID, saved.getHomeTeamId().longValue());
        assertEquals(AWAY_ID, saved.getAwayTeamId().longValue());
        assertEquals(TENANT_ID, saved.getTenantId().longValue());
        assertEquals("scheduled", saved.getStatus());
        assertEquals(0, saved.getHomeScore().intValue());
        assertEquals(0, saved.getAwayScore().intValue());
        assertEquals("2026-12-20", saved.getGameday());
        assertEquals("BASEBALL", saved.getGameMode());
        assertEquals("市体育场", saved.getVenue());
        // Issue #873：不再为主客队写 bs_event_team 登记（私人赛事仅归属球队按 owner_team_id 可见）
        verify(eventRegistrationService, never()).ensureConfirmedRegistration(anyLong(), any(), any());
        // 旁路报名门槛：不走 assertGameTeamsEligible（私人赛事无报名流程）
        verify(eventRegistrationService, never()).assertGameTeamsEligible(anyLong(), any(), any());
    }

    @Test
    @DisplayName("建赛：显式 gameday 保留（不用 gameTime 派生覆盖）")
    void createPrivateGame_explicitGameday_kept() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRegistrationService.getOrCreateTeamPrivateEvent(TENANT_ID, HOME_ID)).thenReturn(privateEvent());
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        PrivateGameCreateDTO body = new PrivateGameCreateDTO();
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);
        body.setGameTime("2026-12-20 14:00:00");
        body.setGameday("2026-12-21");

        Game saved = service.createPrivateGame(body);

        assertEquals("2026-12-21", saved.getGameday());
    }

    @Test
    @DisplayName("建赛（本队先攻）：ownerTeamId=客队（创建方）→ 赛事仍挂创建方私人赛事，主客按真实先后攻落库")
    void createPrivateGame_ownerAway_createsEventForOwnerAndKeepsHomeAway() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRegistrationService.getOrCreateTeamPrivateEvent(TENANT_ID, AWAY_ID)).thenReturn(privateEvent());
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        PrivateGameCreateDTO body = new PrivateGameCreateDTO();
        body.setOwnerTeamId(AWAY_ID);
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);

        Game saved = service.createPrivateGame(body);

        assertEquals(HOME_ID, saved.getHomeTeamId().longValue());
        assertEquals(AWAY_ID, saved.getAwayTeamId().longValue());
        verify(resourceGuard).assertCanCreatePrivateGame(AWAY_ID);
        verify(eventRegistrationService, never()).getOrCreateTeamPrivateEvent(TENANT_ID, HOME_ID);
        verify(eventRegistrationService).getOrCreateTeamPrivateEvent(TENANT_ID, AWAY_ID);
        verify(eventRegistrationService, never()).ensureConfirmedRegistration(anyLong(), any(), any());
    }

    @Test
    @DisplayName("建赛：归属球队非主/客之一 → 400 且不触达守卫/私人赛事/落库")
    void createPrivateGame_ownerNotInMatch_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        PrivateGameCreateDTO body = new PrivateGameCreateDTO();
        body.setOwnerTeamId(300L);
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.createPrivateGame(body));

        assertEquals(400, ex.getCode());
        assertEquals("归属球队必须是主队或客队之一", ex.getMessage());
        verify(resourceGuard, never()).assertCanCreatePrivateGame(any());
        verify(eventRegistrationService, never()).getOrCreateTeamPrivateEvent(anyLong(), any());
        verify(gameRepository, never()).save(any(Game.class));
    }

    // ===== 校验链传播 =====

    @Test
    @DisplayName("建赛：主客队校验失败 → 400 且不建赛（守卫不触达）")
    void createPrivateGame_teamValidationRejected_noSave() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        doThrow(new BusinessException(400, "对手球队不能与本队相同"))
                .when(eventRegistrationService).assertPrivateGameTeams(TENANT_ID, HOME_ID, HOME_ID, HOME_ID);

        PrivateGameCreateDTO body = new PrivateGameCreateDTO();
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(HOME_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.createPrivateGame(body));

        assertEquals(400, ex.getCode());
        verify(resourceGuard, never()).assertCanCreatePrivateGame(any());
        verify(gameRepository, never()).save(any(Game.class));
    }

    @Test
    @DisplayName("建赛：建赛守卫拒绝 → 403 传播且不查私人赛事、不落库")
    void createPrivateGame_guardRejected_noSave() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        doThrow(new BusinessException(403, "无权创建私人比赛"))
                .when(resourceGuard).assertCanCreatePrivateGame(HOME_ID);

        PrivateGameCreateDTO body = new PrivateGameCreateDTO();
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.createPrivateGame(body));

        assertEquals(403, ex.getCode());
        verify(eventRegistrationService, never()).getOrCreateTeamPrivateEvent(anyLong(), any());
        verify(gameRepository, never()).save(any(Game.class));
    }

    // ===== deletePrivateGame：快录删除私人比赛（按归属队鉴权） =====

    @Test
    @DisplayName("删除（本队先攻）：归属队=客队 → 按归属队守卫放行，软删且不标 platformOwned")
    void deletePrivateGame_ownerAway_softDeletesWithoutPlatformOwned() {
        CurrentUserHolder.set(9L, TENANT_ID);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        Event ev = privateEvent();
        ev.setOwnerTeamId(AWAY_ID);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        service.deletePrivateGame(7L);

        verify(resourceGuard).assertCanDeletePrivateGame(AWAY_ID);
        ArgumentCaptor<Game> captor = ArgumentCaptor.forClass(Game.class);
        verify(gameRepository).save(captor.capture());
        Game saved = captor.getValue();
        assertNotNull(saved.getDeletedAt());
        assertEquals(9L, saved.getDeletedBy().longValue());
        assertNotEquals(Boolean.TRUE, saved.getPlatformOwned());
    }

    @Test
    @DisplayName("删除：归属队为空的历史私人赛事回退主队鉴权")
    void deletePrivateGame_ownerNull_fallsBackToHomeTeam() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        Event ev = privateEvent();
        ev.setOwnerTeamId(null);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        service.deletePrivateGame(7L);

        verify(resourceGuard).assertCanDeletePrivateGame(HOME_ID);
    }

    @Test
    @DisplayName("删除：正式（非 team_private）比赛 → 400「仅可删除私人比赛」且不触守卫不落库")
    void deletePrivateGame_officialGame_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        Event ev = privateEvent();
        ev.setEventScope(Event.SCOPE_OFFICIAL);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.deletePrivateGame(7L));

        assertEquals(400, ex.getCode());
        assertEquals("仅可删除私人比赛", ex.getMessage());
        verifyNoInteractions(resourceGuard);
        verify(gameRepository, never()).save(any(Game.class));
    }

    @Test
    @DisplayName("删除：赛事不存在/不可用 → 403「无权删除该比赛」且不触守卫不落库")
    void deletePrivateGame_eventUnavailable_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> service.deletePrivateGame(7L));

        assertEquals(403, ex.getCode());
        assertEquals("无权删除该比赛", ex.getMessage());
        verifyNoInteractions(resourceGuard);
        verify(gameRepository, never()).save(any(Game.class));
    }

    @Test
    @DisplayName("删除：守卫拒绝（非归属队/无授权）→ 403「无权删除该比赛」传播且不落库")
    void deletePrivateGame_guardRejected_noSave() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(privateEvent()));
        doThrow(new BusinessException(403, "无权删除该比赛"))
                .when(resourceGuard).assertCanDeletePrivateGame(HOME_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.deletePrivateGame(7L));

        assertEquals(403, ex.getCode());
        assertEquals("无权删除该比赛", ex.getMessage());
        verify(gameRepository, never()).save(any(Game.class));
    }

    @Test
    @DisplayName("删除：不存在/已删除幂等返回不触守卫；跨租户 403")
    void deletePrivateGame_idempotentAndTenantGuard() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findById(8L)).thenReturn(Optional.empty());
        assertDoesNotThrow(() -> service.deletePrivateGame(8L));
        Game deleted = privateGameRow(9L);
        deleted.setDeletedAt(java.time.LocalDateTime.now());
        when(gameRepository.findById(9L)).thenReturn(Optional.of(deleted));
        assertDoesNotThrow(() -> service.deletePrivateGame(9L));
        verifyNoInteractions(resourceGuard);
        verify(gameRepository, never()).save(any(Game.class));

        Game other = privateGameRow(10L);
        other.setTenantId(999L);
        when(gameRepository.findById(10L)).thenReturn(Optional.of(other));
        assertEquals(403, assertThrows(BusinessException.class, () -> service.deletePrivateGame(10L)).getCode());
    }

    // ===== list：门户上下文收口（D1） =====

    @Test
    @DisplayName("列表：门戶上下文按 eventId 查私人赛事 → 空页（不泄露赛程与比分）")
    void list_portalContext_privateEvent_empty() {
        Event ev = new Event();
        ev.setId(EVENT_ID);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(ev));

        PageResult<Game> pr = service.list(1, 20, null, null, EVENT_ID, null, null, null, null, null);

        assertEquals(0L, pr.getTotal());
        verifyNoInteractions(gameRepository);
    }

    @Test
    @DisplayName("列表：管理上下文查私人赛事比赛不走 D1 短路（不查赛事、直接 findAll 正常路径）")
    void list_manageContext_privateEvent_notShortCircuited() {
        ScopeContextHolder.setManage(true);
        when(tenantQueryPolicyService.tenantIdOrNullForQuery()).thenReturn(TENANT_ID);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(com.bsball.model.dto.EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), anyLong())).thenReturn(null);
        when(gameRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(java.util.List.of()));

        PageResult<Game> pr = service.list(1, 20, null, null, EVENT_ID, null, null, null, null, null);

        assertEquals(0L, pr.getTotal());
        verify(gameRepository).findAll(any(Specification.class), any(Pageable.class));
        // manage 路径不进 D1 分支（eventId 走 spec 过滤，不需要查赛事 eventScope）
        verifyNoInteractions(eventRepository);
    }

    // ===== list：门戶上下文统一排除私人赛事（PR #813 评审 Major 3） =====

    @Test
    @DisplayName("Major 3：门戶上下文不带 eventId（按 teamId 聚合等路径）→ spec 子查询排除 team_private 赛事")
    void list_portalContext_noEventId_specExcludesTeamPrivate() {
        when(tenantQueryPolicyService.tenantIdOrNullForQuery()).thenReturn(TENANT_ID);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(com.bsball.model.dto.EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), anyLong())).thenReturn(null);
        when(gameRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(java.util.List.of()));

        service.list(1, 20, null, null, null, null, null, HOME_ID, null, null);

        ArgumentCaptor<Specification<Game>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(gameRepository).findAll(captor.capture(), any(Pageable.class));
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Game> root = mock(Root.class);
        Subquery<Long> privateSub = mock(Subquery.class);
        Root<Event> peRoot = mock(Root.class);
        Path<Long> eventIdPath = mock(Path.class);
        when(query.subquery(Long.class)).thenReturn(privateSub);
        when(privateSub.from(Event.class)).thenReturn(peRoot);
        when(peRoot.get("id")).thenReturn(mock(Path.class));
        when(peRoot.get("eventScope")).thenReturn(mock(Path.class));
        // 同名 get(String) 一旦 stub 过，Mockito 严格模式对其他未 stub 属性的调用会 fail-fast，
        // 故 root 上被 toPredicate 触达的属性全部显式 stub。
        when(root.get("deletedAt")).thenReturn(mock(Path.class));
        when(root.get("tenantId")).thenReturn(mock(Path.class));
        when(root.<Long>get("eventId")).thenReturn(eventIdPath);
        when(root.get("homeTeamId")).thenReturn(mock(Path.class));
        when(root.get("awayTeamId")).thenReturn(mock(Path.class));
        when(eventIdPath.in(privateSub)).thenReturn(mock(Predicate.class));

        captor.getValue().toPredicate(root, query, cb);

        // 排除谓词：eventId not in（eventScope='team_private' 赛事子查询）
        verify(query, times(1)).subquery(Long.class);
        verify(privateSub).from(Event.class);
        verify(peRoot).get("eventScope");
        verify(cb).equal(any(Expression.class), eq(Event.SCOPE_TEAM_PRIVATE));
        verify(eventIdPath).in(privateSub);
        verify(cb).not(any(Predicate.class));
        // teamId 主/客条件仍并存
        verify(root).get("homeTeamId");
        verify(root).get("awayTeamId");
    }

    @Test
    @DisplayName("Major 3：管理上下文不带 eventId → 不追加排除子查询（行为不变）")
    void list_manageContext_noEventId_noExclusionSubquery() {
        ScopeContextHolder.setManage(true);
        when(tenantQueryPolicyService.tenantIdOrNullForQuery()).thenReturn(TENANT_ID);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(com.bsball.model.dto.EffectiveScope.unrestricted());
        when(scopeQuerySupport.visibleEventIds(any(), anyLong())).thenReturn(null);
        when(gameRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(java.util.List.of()));

        service.list(1, 20, null, null, null, null, null, HOME_ID, null, null);

        ArgumentCaptor<Specification<Game>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(gameRepository).findAll(captor.capture(), any(Pageable.class));
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        Root<Game> root = mock(Root.class);

        captor.getValue().toPredicate(root, query, cb);

        verify(query, never()).subquery(Long.class);
        verify(root, never()).get("eventId");
    }

    // ===== 辅助 =====

    // ===== Issue #873：私人比赛读取仅归属球队可见（管理员保留管理可见） =====

    @Test
    @DisplayName("私人比赛读取（manage）：归属球队负责人可见")
    void get_privateGame_ownerManager_visible() {
        ScopeContextHolder.setManage(true);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(privateEvent()));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, java.util.Set.of(), java.util.Set.of(HOME_ID)));

        assertEquals(Long.valueOf(7L), service.get(7L).getId());
        verifyNoInteractions(scopeQuerySupport);
    }

    @Test
    @DisplayName("私人比赛读取（manage）：被选对手球队负责人不可见（403），不再依赖bs_event_team登记")
    void get_privateGame_opponentManager_forbidden() {
        ScopeContextHolder.setManage(true);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(privateEvent()));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, java.util.Set.of(), java.util.Set.of(AWAY_ID)));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.get(7L));

        assertEquals(403, ex.getCode());
        verifyNoInteractions(scopeQuerySupport);
    }

    @Test
    @DisplayName("私人比赛读取（非 manage 门户）：一律按不存在处理（关闭按 id 直达宽读）")
    void get_privateGame_portal_returnsNull() {
        ScopeContextHolder.clear();
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(privateEvent()));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        assertEquals(null, service.get(7L));
    }

    @Test
    @DisplayName("私人比赛读取（manage）：管理员不受限可见")
    void get_privateGame_adminUnrestricted_visible() {
        ScopeContextHolder.setManage(true);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(privateGameRow(7L)));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(privateEvent()));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertEquals(Long.valueOf(7L), service.get(7L).getId());
    }

    private static Event privateEvent() {
        Event ev = new Event();
        ev.setId(EVENT_ID);
        ev.setTenantId(TENANT_ID);
        ev.setOwnerTeamId(HOME_ID);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        ev.setGameMode("BASEBALL");
        return ev;
    }

    private static Game privateGameRow(long id) {
        Game g = new Game();
        g.setId(id);
        g.setTenantId(TENANT_ID);
        g.setEventId(EVENT_ID);
        g.setHomeTeamId(HOME_ID);
        g.setAwayTeamId(AWAY_ID);
        return g;
    }
}
