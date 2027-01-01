package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.exception.BusinessException;
import com.bsball.model.dto.GameResponseDTO;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.ResourceGuard;
import com.bsball.service.StatsService;
import com.bsball.service.TeamService;
import com.bsball.service.TenantQueryPolicyService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * MY TEAM 私人纪录（Issue #873）：仅本队 owner 的私人赛事/比赛可见；按 gameTime 升序（nullsLast）＋ id 排序。
 * PR #813 评审 Blocker 2：入口按 tid 校验球队归属（requireTeam 口径）＋ owner 路带租户过滤。
 * 纯单元测试（Mockito mock，不启动 Spring）。
 */
@ExtendWith(MockitoExtension.class)
class TeamApiPrivateGameTest {
    private static final long TENANT_ID = 1L;
    private static final long TEAM_A = 100L;
    private static final long TEAM_B = 200L;
    private static final long EVENT_ID = 5L;

    @Mock
    private TeamService teamService;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private StatsService statsService;

    private TeamApi api;

    @BeforeEach
    void setUp() {
        api = new TeamApi(teamService, eventRepository, gameRepository, teamRepository,
                resourceGuard, tenantQueryPolicyService, statsService);
    }

    @Test
    @DisplayName("Issue #873：非 owner（曾作为对手的球队）不聚合他队私人赛事——games 空，不查比赛")
    @SuppressWarnings("unchecked")
    void privateGames_nonOwner_seesNoGames() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_B)).thenReturn(java.util.Optional.of(team(TEAM_B, TENANT_ID)));
        when(eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(TEAM_B, TENANT_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(java.util.Optional.empty());
        when(teamRepository.findForSelectByTenantId(TENANT_ID))
                .thenReturn(List.of(option(TEAM_A, "广州猎豹"), option(TEAM_B, "海珠蓝鸟")));
        when(teamRepository.findQuickTeamOptionsByOwner(TENANT_ID, TEAM_B)).thenReturn(List.of());

        Map<String, Object> data = api.privateGames(TEAM_B).getData();

        assertNull(data.get("eventId"));
        assertNull(data.get("privateEventName"));
        assertTrue(((List<?>) data.get("games")).isEmpty());
        List<TeamOptionDto> opponents = (List<TeamOptionDto>) data.get("opponentOptions");
        assertEquals(List.of(TEAM_A), opponents.stream().map(TeamOptionDto::id).toList());
        verifyNoInteractions(gameRepository);
    }

    @Test
    @DisplayName("Issue #873：owner 仅返回本队 owner 赛事（按 gameTime 升序），opponentOptions 含正式球队 + quickTeams")
    @SuppressWarnings("unchecked")
    void privateGames_ownerPathAndRegistrationPathDedupe() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(java.util.Optional.of(team(TEAM_A, TENANT_ID)));
        when(eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(TEAM_A, TENANT_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(java.util.Optional.of(privateEvent(EVENT_ID, TEAM_A)));
        when(gameRepository.findByEventIdAndDeletedAtIsNullOrderByIdAsc(EVENT_ID))
                .thenReturn(List.of(game(1L, "2026-03-02"), game(2L, "2026-03-01")));
        when(teamRepository.findForSelectByTenantId(TENANT_ID))
                .thenReturn(List.of(option(TEAM_A, "广州猎豹"), option(TEAM_B, "海珠蓝鸟")));
        when(teamRepository.findQuickTeamOptionsByOwner(TENANT_ID, TEAM_A))
                .thenReturn(List.of(option(300L, "周末快速队")));

        Map<String, Object> data = api.privateGames(TEAM_A).getData();

        assertEquals(EVENT_ID, data.get("eventId"));
        assertEquals("私人赛5", data.get("privateEventName"));
        List<GameResponseDTO> games = (List<GameResponseDTO>) data.get("games");
        assertEquals(List.of(2L, 1L), games.stream().map(GameResponseDTO::getId).toList());
        List<TeamOptionDto> quickTeams = (List<TeamOptionDto>) data.get("quickTeams");
        assertEquals(List.of(300L), quickTeams.stream().map(TeamOptionDto::id).toList());
    }

    @Test
    @DisplayName("Issue #873：非 owner 无 owner 赛事 → games 空，不触比赛查询")
    @SuppressWarnings("unchecked")
    void privateGames_pendingRegistrationDoesNotDerivePrivateEvent() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_B)).thenReturn(java.util.Optional.of(team(TEAM_B, TENANT_ID)));
        when(eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(TEAM_B, TENANT_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(java.util.Optional.empty());
        when(teamRepository.findForSelectByTenantId(TENANT_ID))
                .thenReturn(List.of(option(TEAM_A, "广州猎豹"), option(TEAM_B, "海珠蓝鸟")));
        when(teamRepository.findQuickTeamOptionsByOwner(TENANT_ID, TEAM_B)).thenReturn(List.of());

        Map<String, Object> data = api.privateGames(TEAM_B).getData();

        assertNull(data.get("eventId"));
        assertTrue(((List<?>) data.get("games")).isEmpty());
        verifyNoInteractions(gameRepository);
    }

    @Test
    @DisplayName("Blocker 2：跨租户 teamId → 400「球队不存在或不属于当前租户」（不受限 admin 直通守卫也拦），不触赛事/比赛查询")
    void privateGames_crossTenantTeam_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        // B 租户球队 + 本租户（A 租户）不受限 admin：assertCanManageTeam 直通（mock 不抛异常），入口归属校验拦截。
        when(teamRepository.findById(TEAM_A)).thenReturn(java.util.Optional.of(team(TEAM_A, 2L)));

        BusinessException ex = assertThrows(BusinessException.class, () -> api.privateGames(TEAM_A));

        assertEquals(400, ex.getCode());
        assertEquals("球队不存在或不属于当前租户", ex.getMessage());
        verifyNoInteractions(eventRepository, gameRepository);
    }

    @Test
    @DisplayName("Blocker 2：软删球队 → 400（requireTeam 口径）")
    void privateGames_deletedTeam_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        Team deleted = team(TEAM_A, TENANT_ID);
        deleted.setDeletedAt(java.time.LocalDateTime.now());
        when(teamRepository.findById(TEAM_A)).thenReturn(java.util.Optional.of(deleted));

        BusinessException ex = assertThrows(BusinessException.class, () -> api.privateGames(TEAM_A));

        assertEquals(400, ex.getCode());
        verifyNoInteractions(eventRepository, gameRepository);
    }

    // ------------------------------------------------------------------ helpers

    private Event privateEvent(long id, long ownerTeamId) {
        Event e = new Event();
        e.setId(id);
        e.setTenantId(TENANT_ID);
        e.setName("私人赛" + id);
        e.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        e.setOwnerTeamId(ownerTeamId);
        return e;
    }

    private Team team(long id, long tenantId) {
        Team t = new Team();
        t.setId(id);
        t.setTenantId(tenantId);
        return t;
    }

    private Game game(long id, String gameTime) {
        Game g = new Game();
        g.setId(id);
        g.setEventId(EVENT_ID);
        g.setTenantId(TENANT_ID);
        g.setHomeTeamId(TEAM_A);
        g.setAwayTeamId(TEAM_B);
        g.setGameTime(gameTime);
        g.setStatus("scheduled");
        return g;
    }

    private TeamOptionDto option(long id, String name) {
        return new TeamOptionDto(id, name, null, null);
    }
}
