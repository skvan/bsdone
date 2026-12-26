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
import com.bsball.model.entity.EventTeam;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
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
 * MY TEAM 私人纪录聚合（任务 #73 M3，D-1 拍板=聚合）：两路合并——本队为 owner 的私人赛事
 * ∨ 本队 confirmed 登记派生的私人赛事；按 gameTime 升序（nullsLast）＋ id 次序排序。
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
    private EventTeamRepository eventTeamRepository;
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
                eventTeamRepository, resourceGuard, tenantQueryPolicyService, statsService);
    }

    @Test
    @DisplayName("M3 聚合：B 队（客队）查自己参赛的私人比赛（A vs B）可见——games 每项自带 eventId，eventId/privateEventName 为 null（非 owner）")
    @SuppressWarnings("unchecked")
    void privateGames_registeredAwayTeamSeesItsPrivateGames() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_B)).thenReturn(java.util.Optional.of(team(TEAM_B, TENANT_ID)));
        when(eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(TEAM_B, TENANT_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(java.util.Optional.empty());
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(TEAM_B))
                .thenReturn(List.of(reg(EVENT_ID, EventTeam.STATUS_CONFIRMED)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(privateEvent(EVENT_ID, TEAM_A)));
        when(gameRepository.findByEventIdAndDeletedAtIsNullOrderByIdAsc(EVENT_ID))
                .thenReturn(List.of(game(1L, "2026-03-02"), game(2L, null), game(3L, "2026-03-01")));
        when(teamRepository.findForSelectByTenantId(TENANT_ID))
                .thenReturn(List.of(option(TEAM_A, "广州猎豹"), option(TEAM_B, "海珠蓝鸟")));

        Map<String, Object> data = api.privateGames(TEAM_B).getData();

        // 非 owner：eventId/privateEventName 为 null（新建私人比赛的挂载点不指向他队赛事）
        assertNull(data.get("eventId"));
        assertNull(data.get("privateEventName"));
        List<GameResponseDTO> games = (List<GameResponseDTO>) data.get("games");
        assertEquals(3, games.size());
        // 排序：gameTime 升序，null 排最后（g3(03-01) → g1(03-02) → g2(null)）
        assertEquals(List.of(3L, 1L, 2L), games.stream().map(GameResponseDTO::getId).toList());
        // 每项自带 eventId（跳转按项取）；主客队 id 齐全（前端主/客判断取对手名）
        assertEquals(EVENT_ID, games.get(0).getEventId());
        assertEquals(TEAM_A, games.get(0).getHomeTeamId());
        assertEquals(TEAM_B, games.get(0).getAwayTeamId());
        // 对手名映射：opponentOptions 含对手 A 队、排除本队 B
        List<TeamOptionDto> opponents = (List<TeamOptionDto>) data.get("opponentOptions");
        assertEquals(List.of(TEAM_A), opponents.stream().map(TeamOptionDto::id).toList());
    }

    @Test
    @DisplayName("M3 聚合：owner 队两路命中同一赛事天然去重——eventId/privateEventName 指向 owner 赛事")
    @SuppressWarnings("unchecked")
    void privateGames_ownerPathAndRegistrationPathDedupe() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(java.util.Optional.of(team(TEAM_A, TENANT_ID)));
        when(eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(TEAM_A, TENANT_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(java.util.Optional.of(privateEvent(EVENT_ID, TEAM_A)));
        // owner 路保底：登记行同样 confirmed（两路同赛事 put 覆盖去重），不移除登记行仍可见
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(TEAM_A))
                .thenReturn(List.of(reg(EVENT_ID, EventTeam.STATUS_CONFIRMED)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(privateEvent(EVENT_ID, TEAM_A)));
        when(gameRepository.findByEventIdAndDeletedAtIsNullOrderByIdAsc(EVENT_ID))
                .thenReturn(List.of(game(1L, "2026-03-02"), game(2L, "2026-03-01")));
        when(teamRepository.findForSelectByTenantId(TENANT_ID))
                .thenReturn(List.of(option(TEAM_A, "广州猎豹"), option(TEAM_B, "海珠蓝鸟")));

        Map<String, Object> data = api.privateGames(TEAM_A).getData();

        assertEquals(EVENT_ID, data.get("eventId"));
        assertEquals("私人赛5", data.get("privateEventName"));
        List<GameResponseDTO> games = (List<GameResponseDTO>) data.get("games");
        // 去重：同一赛事两路命中只合并一份比赛
        assertEquals(List.of(2L, 1L), games.stream().map(GameResponseDTO::getId).toList());
    }

    @Test
    @DisplayName("M3 聚合：pending 登记行不派生私人赛事——games 空，不触比赛查询")
    @SuppressWarnings("unchecked")
    void privateGames_pendingRegistrationDoesNotDerivePrivateEvent() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_B)).thenReturn(java.util.Optional.of(team(TEAM_B, TENANT_ID)));
        when(eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(TEAM_B, TENANT_ID, Event.SCOPE_TEAM_PRIVATE))
                .thenReturn(java.util.Optional.empty());
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(TEAM_B))
                .thenReturn(List.of(reg(EVENT_ID, EventTeam.STATUS_INVITED)));
        when(teamRepository.findForSelectByTenantId(TENANT_ID))
                .thenReturn(List.of(option(TEAM_A, "广州猎豹"), option(TEAM_B, "海珠蓝鸟")));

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
        verifyNoInteractions(eventRepository, gameRepository, eventTeamRepository);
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
        verifyNoInteractions(eventRepository, gameRepository, eventTeamRepository);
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

    private EventTeam reg(long eventId, String status) {
        EventTeam r = new EventTeam();
        r.setEventId(eventId);
        r.setStatus(status);
        return r;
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
