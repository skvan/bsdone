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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameFieldingPosStatRepository;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.GameSnapshotRepository;
import com.bsball.repository.GameSubstitutionEventRepository;
import com.bsball.repository.StadiumRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

@ExtendWith(MockitoExtension.class)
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
    }

    // ===== createPrivateGame：正常建赛 =====

    @Test
    @DisplayName("建赛：固定值（eventId/租户/scheduled/比分 0/gameMode 随赛事）＋ gameday 派生 ＋ 主客两队登记行")
    void createPrivateGame_fixedValues_andGamedayDerived() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRegistrationService.getOrCreateTeamPrivateEvent(TENANT_ID, HOME_ID)).thenReturn(privateEvent());
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Game body = new Game();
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
        // 方案 A：主客两队幂等补登 bs_event_team（confirmed）→ visibleEventIds 球队派生天然覆盖
        verify(eventRegistrationService).ensureConfirmedRegistration(TENANT_ID, EVENT_ID, HOME_ID);
        verify(eventRegistrationService).ensureConfirmedRegistration(TENANT_ID, EVENT_ID, AWAY_ID);
        // 旁路报名门槛：不走 assertGameTeamsEligible（私人赛事无报名流程）
        verify(eventRegistrationService, never()).assertGameTeamsEligible(anyLong(), any(), any());
    }

    @Test
    @DisplayName("建赛：显式 gameday 保留（不用 gameTime 派生覆盖）")
    void createPrivateGame_explicitGameday_kept() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(eventRegistrationService.getOrCreateTeamPrivateEvent(TENANT_ID, HOME_ID)).thenReturn(privateEvent());
        when(gameRepository.save(any(Game.class))).thenAnswer((invocation) -> invocation.getArgument(0));

        Game body = new Game();
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);
        body.setGameTime("2026-12-20 14:00:00");
        body.setGameday("2026-12-21");

        Game saved = service.createPrivateGame(body);

        assertEquals("2026-12-21", saved.getGameday());
    }

    // ===== 校验链传播 =====

    @Test
    @DisplayName("建赛：主客队校验失败 → 400 且不建赛（守卫不触达）")
    void createPrivateGame_teamValidationRejected_noSave() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        doThrow(new BusinessException(400, "对手球队不能与本队相同"))
                .when(eventRegistrationService).assertPrivateGameTeams(TENANT_ID, HOME_ID, HOME_ID);

        Game body = new Game();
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

        Game body = new Game();
        body.setHomeTeamId(HOME_ID);
        body.setAwayTeamId(AWAY_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.createPrivateGame(body));

        assertEquals(403, ex.getCode());
        verify(eventRegistrationService, never()).getOrCreateTeamPrivateEvent(anyLong(), any());
        verify(gameRepository, never()).save(any(Game.class));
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

    // ===== 辅助 =====

    private static Event privateEvent() {
        Event ev = new Event();
        ev.setId(EVENT_ID);
        ev.setTenantId(TENANT_ID);
        ev.setOwnerTeamId(HOME_ID);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        ev.setGameMode("BASEBALL");
        return ev;
    }
}
