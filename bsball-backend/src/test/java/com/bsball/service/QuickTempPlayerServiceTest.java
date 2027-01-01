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
import com.bsball.model.dto.QuickTempPlayerRequest;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.TeamRepository;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * 私人快速记录虚拟球员建档（Issue #873）：仅 team_private；scope=quick + 归属球队；不建正式名册。
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("QuickTempPlayerService：私人快速比赛虚拟球员建档")
class QuickTempPlayerServiceTest {

    private static final long TENANT = 9L;
    private static final long GAME_ID = 311L;
    private static final long EVENT_ID = 64L;
    private static final long HOME_TEAM_ID = 100L;
    private static final long AWAY_TEAM_ID = 200L;
    private static final long OWNER_TEAM_ID = 100L;

    @Mock
    private GameRepository gameRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;

    private QuickTempPlayerService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.set(7L, TENANT);
        service = new QuickTempPlayerService(gameRepository, eventRepository, teamRepository, playerRepository,
                resourceGuard, tenantQueryPolicyService);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("私人比赛：为正式对手球队创建虚拟球员（owner=归属队、无 quickTeamId、写入档案字段）")
    void create_privateGame_officialOpponent_createsQuickPlayer() {
        stubTenantAndPrivateGame();
        when(teamRepository.findById(AWAY_TEAM_ID))
                .thenReturn(Optional.of(team(AWAY_TEAM_ID, Team.SCOPE_OFFICIAL, null)));
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> {
            Player p = inv.getArgument(0);
            p.setId(77L);
            return p;
        });

        Player saved = service.create(GAME_ID, new QuickTempPlayerRequest(AWAY_TEAM_ID, " 66 ", " 临时兵 "));

        ArgumentCaptor<Player> captor = ArgumentCaptor.forClass(Player.class);
        verify(playerRepository).save(captor.capture());
        Player p = captor.getValue();
        assertEquals(Long.valueOf(77L), saved.getId());
        assertEquals(Long.valueOf(TENANT), p.getTenantId());
        assertEquals(Long.valueOf(AWAY_TEAM_ID), p.getTeamId());
        assertEquals("66", p.getNumber());
        assertEquals("临时兵", p.getName());
        assertEquals(Player.SCOPE_QUICK, p.getPlayerScope());
        assertEquals(Long.valueOf(OWNER_TEAM_ID), p.getQuickOwnerTeamId());
        assertNull(p.getQuickTeamId());
        verify(resourceGuard).assertCanRecordGame(GAME_ID);
    }

    @Test
    @DisplayName("私人比赛：为归属队自己的快速球队创建虚拟球员（quickTeamId=该快速球队）")
    void create_privateGame_quickTeam_linksQuickTeamId() {
        stubTenantAndPrivateGame();
        when(teamRepository.findById(AWAY_TEAM_ID))
                .thenReturn(Optional.of(team(AWAY_TEAM_ID, Team.SCOPE_QUICK, OWNER_TEAM_ID)));
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> {
            Player p = inv.getArgument(0);
            p.setId(78L);
            return p;
        });

        service.create(GAME_ID, new QuickTempPlayerRequest(AWAY_TEAM_ID, "9", "  "));

        ArgumentCaptor<Player> captor = ArgumentCaptor.forClass(Player.class);
        verify(playerRepository).save(captor.capture());
        Player p = captor.getValue();
        assertEquals(Long.valueOf(AWAY_TEAM_ID), p.getQuickTeamId());
        assertNull(p.getName());
        assertEquals(Player.SCOPE_QUICK, p.getPlayerScope());
    }

    @Test
    @DisplayName("私人比赛：使用他队快速球队 → 400，不落库")
    void create_privateGame_otherTeamsQuickTeam_rejected() {
        stubTenantAndPrivateGame();
        when(teamRepository.findById(AWAY_TEAM_ID))
                .thenReturn(Optional.of(team(AWAY_TEAM_ID, Team.SCOPE_QUICK, 999L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(AWAY_TEAM_ID, "9", null)));

        assertEquals(400, ex.getCode());
        assertEquals("快速球队不属于当前球队", ex.getMessage());
        verify(playerRepository, never()).save(any());
    }

    @Test
    @DisplayName("正式赛事 → 400「仅私人比赛支持快速球员」，不落库")
    void create_officialEvent_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(game()));
        Event official = event("official");
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(official));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "1", null)));

        assertEquals(400, ex.getCode());
        assertEquals("仅私人比赛支持快速球员", ex.getMessage());
        verify(playerRepository, never()).save(any());
    }

    @Test
    @DisplayName("球队不属于本场主/客队 → 400，不落库")
    void create_teamNotInGame_badRequest() {
        stubTenantAndPrivateGame();

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(300L, "1", null)));

        assertEquals(400, ex.getCode());
        assertEquals("球队不是本场比赛的参赛球队", ex.getMessage());
        verify(playerRepository, never()).save(any());
    }

    @Test
    @DisplayName("背号为空白 → 400，不落库")
    void create_blankNumber_badRequest() {
        stubTenantAndPrivateGame();
        when(teamRepository.findById(HOME_TEAM_ID))
                .thenReturn(Optional.of(team(HOME_TEAM_ID, Team.SCOPE_OFFICIAL, null)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "  ", null)));

        assertEquals(400, ex.getCode());
        assertEquals("背号不能为空", ex.getMessage());
        verify(playerRepository, never()).save(any());
    }

    @Test
    @DisplayName("未登录 → 401，不触达守卫与落库")
    void create_unauthenticated_401() {
        CurrentUserHolder.clear();

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.create(GAME_ID, new QuickTempPlayerRequest(HOME_TEAM_ID, "1", null)));

        assertEquals(401, ex.getCode());
        verify(resourceGuard, never()).assertCanRecordGame(any());
        verify(playerRepository, never()).save(any());
    }

    private void stubTenantAndPrivateGame() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(gameRepository.findById(GAME_ID)).thenReturn(Optional.of(game()));
        when(eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event("team_private")));
    }

    private static Game game() {
        Game g = new Game();
        g.setId(GAME_ID);
        g.setEventId(EVENT_ID);
        g.setHomeTeamId(HOME_TEAM_ID);
        g.setAwayTeamId(AWAY_TEAM_ID);
        g.setTenantId(TENANT);
        return g;
    }

    private static Event event(String scope) {
        Event e = new Event();
        e.setId(EVENT_ID);
        e.setTenantId(TENANT);
        e.setEventScope(scope);
        e.setOwnerTeamId(OWNER_TEAM_ID);
        return e;
    }

    private static Team team(long id, String scope, Long quickOwnerTeamId) {
        Team t = new Team();
        t.setId(id);
        t.setTenantId(TENANT);
        t.setName("球队" + id);
        t.setTeamScope(scope);
        t.setQuickOwnerTeamId(quickOwnerTeamId);
        return t;
    }
}
