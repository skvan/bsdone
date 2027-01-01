package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.exception.BusinessException;
import com.bsball.model.dto.QuickTempPlayerRequest;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.TeamRepository;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * 快速记录临时球员建档（Issue #873）：守卫矩阵、字段归一化与临时标记落库。
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("QuickTempPlayerService：快速记录临时球员建档")
class QuickTempPlayerServiceTest {

    private static final long TENANT = 9L;
    private static final long GAME_ID = 311L;
    private static final long EVENT_ID = 64L;
    private static final long HOME_TEAM_ID = 100L;
    private static final long AWAY_TEAM_ID = 200L;

    @Mock
    private GameRepository gameRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private PlayerTeamService playerTeamService;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;

    private QuickTempPlayerService service;

    @BeforeEach
    void setUp() {
        service = new QuickTempPlayerService(gameRepository, eventRepository, teamRepository, playerRepository,
                playerTeamService, resourceGuard, tenantQueryPolicyService);
    }

    @Test
    @DisplayName("私人赛事：录制守卫放行主客两队，不查代建守卫；建档写临时标记 + 经历计划")
    void create_privateEvent_bothTeamsAllowedAndMarkedTemp() {
        stubTenantAndGame(TENANT);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event(Event.SCOPE_TEAM_PRIVATE)));
        when(teamRepository.findById(AWAY_TEAM_ID)).thenReturn(Optional.of(team(AWAY_TEAM_ID, TENANT)));
        PlayerTeamService.PlayerTeamSyncPlan plan = plan();
        when(playerTeamService.plan(any(Player.class), isNull(), eq(false))).thenReturn(plan);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> {
            Player p = invocation.getArgument(0);
            p.setId(77L);
            return p;
        });

        Player saved = service.create(GAME_ID, new QuickTempPlayerRequest(AWAY_TEAM_ID, " 66 ", " 临时兵 "));

        verify(resourceGuard).assertCanRecordGame(GAME_ID);
        verify(resourceGuard, never()).assertCanCreateUnclaimedPlayer(any());
        ArgumentCaptor<Player> captor = ArgumentCaptor.forClass(Player.class);
        verify(playerRepository).save(captor.capture());
        Player entity = captor.getValue();
        assertEquals(Boolean.TRUE, entity.getQuickRecordTemp());
        assertEquals(Long.valueOf(TENANT), entity.getTenantId());
        assertEquals(Long.valueOf(AWAY_TEAM_ID), entity.getTeamId());
        assertEquals("66", entity.getNumber());
        assertEquals("临时兵", entity.getName());
        assertEquals("active", entity.getStatus());
        assertEquals(Long.valueOf(77L), saved.getId());
        verify(playerTeamService).applyMirror(entity, plan);
        verify(playerTeamService).persistPlan(77L, plan);
        verify(playerTeamService).attachEntries(saved);
    }

    @Test
    @DisplayName("私人赛事：仅背号无姓名 → name 归一为 null，主队同样可建")
    void create_privateEvent_blankNameNormalizedToNull() {
        stubTenantAndGame(TENANT);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event(Event.SCOPE_TEAM_PRIVATE)));
        when(teamRepository.findById(HOME_TEAM_ID)).thenReturn(Optional.of(team(HOME_TEAM_ID, TENANT)));
        when(playerTeamService.plan(any(Player.class), isNull(), eq(false))).thenReturn(plan());
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> {
            Player p = invocation.getArgument(0);
            p.setId(78L);
            return p;
        });

        service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "7", "   "));

        ArgumentCaptor<Player> captor = ArgumentCaptor.forClass(Player.class);
        verify(playerRepository).save(captor.capture());
        assertNull(captor.getValue().getName());
        assertEquals(Boolean.TRUE, captor.getValue().getQuickRecordTemp());
    }

    @Test
    @DisplayName("正式赛事：保留代建守卫（为本队建档放行；创建临时球员仍打标记）")
    void create_officialEvent_enforcesCreateGuard() {
        stubTenantAndGame(TENANT);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event("official")));
        when(teamRepository.findById(HOME_TEAM_ID)).thenReturn(Optional.of(team(HOME_TEAM_ID, TENANT)));
        when(playerTeamService.plan(any(Player.class), isNull(), eq(false))).thenReturn(plan());
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> {
            Player p = invocation.getArgument(0);
            p.setId(79L);
            return p;
        });

        service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "9", "正式兵"));

        verify(resourceGuard).assertCanCreateUnclaimedPlayer(HOME_TEAM_ID);
        ArgumentCaptor<Player> captor = ArgumentCaptor.forClass(Player.class);
        verify(playerRepository).save(captor.capture());
        assertEquals(Boolean.TRUE, captor.getValue().getQuickRecordTemp());
    }

    @Test
    @DisplayName("正式赛事：代建守卫 403 透传且不落库（受限身份不可为客队建档）")
    void create_officialEvent_guardDenied_propagatesWithoutSave() {
        stubTenantAndGame(TENANT);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event("official")));
        doThrow(new BusinessException(403, "无权代建该球员"))
                .when(resourceGuard).assertCanCreateUnclaimedPlayer(AWAY_TEAM_ID);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(AWAY_TEAM_ID, "66", null)));

        assertEquals(403, ex.getCode());
        assertEquals("无权代建该球员", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("球队不属于本场主/客队 → 400，不落库")
    void create_teamNotInGame_badRequest() {
        stubTenantAndGame(TENANT);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(300L, "1", null)));

        assertEquals(400, ex.getCode());
        assertEquals("球队不是本场比赛的参赛球队", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("背号为空白 → 400，不落库")
    void create_blankNumber_badRequest() {
        stubTenantAndGame(TENANT);
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event(Event.SCOPE_TEAM_PRIVATE)));
        when(teamRepository.findById(HOME_TEAM_ID)).thenReturn(Optional.of(team(HOME_TEAM_ID, TENANT)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "  ", null)));

        assertEquals(400, ex.getCode());
        assertEquals("背号不能为空", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("比赛不存在 → 403（即便守卫被 mock 放行也不越权建球员）")
    void create_gameMissing_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "1", null)));

        assertEquals(403, ex.getCode());
        assertEquals("无权操作该比赛", ex.getMessage());
        verify(playerRepository, never()).save(any(Player.class));
    }

    @Test
    @DisplayName("比赛属他租户 → 403，不落库")
    void create_gameOtherTenant_forbidden() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(game(999L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "1", null)));

        assertEquals(403, ex.getCode());
        verify(playerRepository, never()).save(any(Player.class));
    }

    private void stubTenantAndGame(long tenantId) {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(game(tenantId)));
    }

    private static Game game(long tenantId) {
        Game g = new Game();
        g.setId(GAME_ID);
        g.setEventId(EVENT_ID);
        g.setHomeTeamId(HOME_TEAM_ID);
        g.setAwayTeamId(AWAY_TEAM_ID);
        g.setTenantId(tenantId);
        return g;
    }

    private static Event event(String scope) {
        Event e = new Event();
        e.setId(EVENT_ID);
        e.setTenantId(TENANT);
        e.setEventScope(scope);
        return e;
    }

    private static Team team(long id, long tenantId) {
        Team t = new Team();
        t.setId(id);
        t.setTenantId(tenantId);
        t.setName("球队" + id);
        return t;
    }

    private static PlayerTeamService.PlayerTeamSyncPlan plan() {
        return new PlayerTeamService.PlayerTeamSyncPlan(List.of(), List.of(), List.of(), null, Set.of(),
                Set.of(AWAY_TEAM_ID), List.of());
    }
}
