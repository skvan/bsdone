package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.model.entity.Event;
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
 * 任务 #806：GET /team/{teamId}/official-games（联盟口径逐场比赛列表）。
 * 过滤：本租户＋未软删＋event_scope='official'＋主客=teamId（repository 承担）；
 * 行构造：主客判断＋赛事名/对手名映射（对手含已解散队）＋状态含全部（scheduled/live/final）。
 * 纯单元测试（Mockito mock，不启动 Spring）。
 */
@ExtendWith(MockitoExtension.class)
class TeamApiOfficialGamesTest {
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
    @DisplayName("行构造：主客判断（isHome）＋赛事名/对手名映射＋比分状态透传；管理守卫被调用")
    void officialGames_rowConstructionAndMappings() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A))
                .thenReturn(List.of(game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02",
                        "2026-03-02 14:00:00", "final", 5, 3)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(event(EVENT_ID, "花城联赛")));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_B))).thenReturn(List.of(team(TEAM_B, "海珠蓝鸟")));

        Result<PageResult<Map<String, Object>>> result = api.officialGames(TEAM_A, null, null, null, null, null, null);

        verify(resourceGuard).assertCanManageTeam(TEAM_A);
        assertEquals(200, result.getCode());
        PageResult<Map<String, Object>> pr = result.getData();
        assertEquals(1L, pr.getTotal());
        Map<String, Object> row = pr.getList().get(0);
        assertEquals(1L, row.get("id"));
        assertEquals(EVENT_ID, row.get("eventId"));
        assertEquals("花城联赛", row.get("eventName"));
        assertEquals("2026-03-02 14:00:00", row.get("gameTime"));
        assertEquals("2026-03-02", row.get("gameday"));
        assertEquals("final", row.get("status"));
        assertEquals(TEAM_A, row.get("homeTeamId"));
        assertEquals(TEAM_B, row.get("awayTeamId"));
        assertEquals(5, row.get("homeScore"));
        assertEquals(3, row.get("awayScore"));
        assertEquals(Boolean.TRUE, row.get("isHome"));
        assertEquals(TEAM_B, row.get("opponentId"));
        assertEquals("海珠蓝鸟", row.get("opponentName"));
    }

    @Test
    @DisplayName("客队视角：isHome=false，对手=主队")
    void officialGames_awayTeamPerspective() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_B))
                .thenReturn(List.of(game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02", null, "live", 2, null)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(event(EVENT_ID, "花城联赛")));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_A))).thenReturn(List.of(team(TEAM_A, "广州猎豹")));

        Map<String, Object> row = api.officialGames(TEAM_B, null, null, null, null, null, null).getData().getList().get(0);

        assertEquals(Boolean.FALSE, row.get("isHome"));
        assertEquals(TEAM_A, row.get("opponentId"));
        assertEquals("广州猎豹", row.get("opponentName"));
        assertEquals("live", row.get("status"));
        assertNull(row.get("awayScore"));
    }

    @Test
    @DisplayName("过滤：eventId 不匹配剔除；年份 gameday 优先、gameTime 前缀回退（gameday 缺）")
    void officialGames_eventIdAndYearsFilter() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A))
                .thenReturn(List.of(
                        game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02", "2026-03-02 14:00:00", "final", 5, 3),
                        game(2L, 9L, TEAM_A, TEAM_B, "2026-03-01", "2026-03-01 10:00:00", "final", 1, 1),
                        game(3L, EVENT_ID, TEAM_A, TEAM_B, "2025-08-01", "2025-08-01 09:00:00", "final", 2, 4),
                        game(4L, EVENT_ID, TEAM_A, TEAM_B, null, "2026-07-01 18:00:00", "scheduled", null, null)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(event(EVENT_ID, "花城联赛")));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_B))).thenReturn(List.of(team(TEAM_B, "海珠蓝鸟")));

        // eventId=5 保留 1/3/4；years=2026 保留 1/4（3 属 2025；4 无 gameday 走 gameTime 回退）
        Result<PageResult<Map<String, Object>>> result = api.officialGames(TEAM_A, EVENT_ID, null, List.of("2026"), null, null, null);

        assertEquals(2L, result.getData().getTotal());
        assertEquals(List.of(1L, 4L),
                result.getData().getList().stream().map(r -> r.get("id")).toList());
    }

    @Test
    @DisplayName("分页：page/size 截取；page 超界回空页保留 total；空结果 okEmpty（code 1000）")
    void officialGames_pagingAndEmpty() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A))
                .thenReturn(List.of(
                        game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02", null, "final", 5, 3),
                        game(2L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-01", null, "final", 1, 1),
                        game(3L, EVENT_ID, TEAM_A, TEAM_B, "2026-02-01", null, "scheduled", null, null)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(event(EVENT_ID, "花城联赛")));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_B))).thenReturn(List.of(team(TEAM_B, "海珠蓝鸟")));

        Result<PageResult<Map<String, Object>>> page2 = api.officialGames(TEAM_A, null, null, null, null, 2, 2);
        assertEquals(3L, page2.getData().getTotal());
        assertEquals(List.of(3L), page2.getData().getList().stream().map(r -> r.get("id")).toList());

        Result<PageResult<Map<String, Object>>> over = api.officialGames(TEAM_A, null, null, null, null, 9, 2);
        assertEquals(200, over.getCode());
        assertEquals(3L, over.getData().getTotal());
        assertTrue(over.getData().getList().isEmpty());
    }

    @Test
    @DisplayName("空结果：code=1000 no_data，不触发赛事/球队名映射查询")
    void officialGames_emptyResultUsesOkEmpty() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A)).thenReturn(List.of());

        Result<PageResult<Map<String, Object>>> result = api.officialGames(TEAM_A, null, null, null, null, null, null);

        assertEquals(1000, result.getCode());
        assertEquals(0L, result.getData().getTotal());
        verify(eventRepository, org.mockito.Mockito.never()).findAllById(org.mockito.ArgumentMatchers.any());
        verify(teamRepository, org.mockito.Mockito.never())
                .findByIdInIncludingDissolved(org.mockito.ArgumentMatchers.any());
    }

    @Test
    @DisplayName("任务 #815 评审：分页溢出（page 极大值 long 计算）不 500；size 上限裁剪 500")
    void officialGames_pagingOverflowAndSizeCap() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A))
                .thenReturn(List.of(game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02", null, "final", 5, 3)));
        when(eventRepository.findAllById(List.of(EVENT_ID))).thenReturn(List.of(event(EVENT_ID, "花城联赛")));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_B))).thenReturn(List.of(team(TEAM_B, "海珠蓝鸟")));

        // page=107374184&size=20：旧实现 (p-1)*ps int 溢出为负 → subList 抛 IndexOutOfBoundsException（500）；
        // 新实现 long 计算回空页保留 total
        Result<PageResult<Map<String, Object>>> overflow = api.officialGames(TEAM_A, null, null, null, null, 107374184, 20);
        assertEquals(200, overflow.getCode());
        assertEquals(1L, overflow.getData().getTotal());
        assertTrue(overflow.getData().getList().isEmpty());

        // size=1000 裁剪到 500（对齐 getStandings 上限口径）：单行结果不受影响
        Result<PageResult<Map<String, Object>>> capped = api.officialGames(TEAM_A, null, null, null, null, 1, 1000);
        assertEquals(1L, capped.getData().getTotal());
        assertEquals(List.of(1L), capped.getData().getList().stream().map(r -> r.get("id")).toList());
    }

    @Test
    @DisplayName("任务 #815 评审：eventIds 多值过滤（逗号分隔，非法项跳过）")
    void officialGames_eventIdsMultiValueFilter() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A))
                .thenReturn(List.of(
                        game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02", null, "final", 5, 3),
                        game(2L, 9L, TEAM_A, TEAM_B, "2026-03-01", null, "final", 1, 4)));
        when(eventRepository.findAllById(List.of(EVENT_ID, 9L)))
                .thenReturn(List.of(event(EVENT_ID, "花城联赛"), event(9L, "春季杯")));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_B))).thenReturn(List.of(team(TEAM_B, "海珠蓝鸟")));

        Result<PageResult<Map<String, Object>>> multi = api.officialGames(TEAM_A, null, "5, 9, abc", null, null, null, null);

        assertEquals(2L, multi.getData().getTotal());
        assertEquals(List.of(1L, 2L), multi.getData().getList().stream().map(r -> r.get("id")).toList());
        assertEquals("春季杯", multi.getData().getList().get(1).get("eventName"));
    }

    @Test
    @DisplayName("任务 #815 评审：gameMode 过滤（大写归一＋赛事空值回退 BASEBALL，照 standings 口径）")
    void officialGames_gameModeFilter() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(gameRepository.findOfficialGamesForTeam(TENANT_ID, TEAM_A))
                .thenReturn(List.of(
                        game(1L, EVENT_ID, TEAM_A, TEAM_B, "2026-03-02", null, "final", 5, 3),
                        game(2L, 9L, TEAM_A, TEAM_B, "2026-03-01", null, "final", 1, 4),
                        game(3L, 10L, TEAM_A, TEAM_B, "2026-02-01", null, "final", 2, 2)));
        Event softball = event(9L, "垒球联赛");
        softball.setGameMode("SOFTBALL");
        Event blankMode = event(10L, "空模式联赛");
        blankMode.setGameMode("");
        when(eventRepository.findAllById(List.of(EVENT_ID, 9L, 10L)))
                .thenReturn(List.of(event(EVENT_ID, "花城联赛"), softball, blankMode));
        when(teamRepository.findByIdInIncludingDissolved(List.of(TEAM_B))).thenReturn(List.of(team(TEAM_B, "海珠蓝鸟")));

        // SOFTBALL：仅 event 9 的比赛
        Result<PageResult<Map<String, Object>>> sb = api.officialGames(TEAM_A, null, null, null, "SOFTBALL", null, null);
        assertEquals(List.of(2L), sb.getData().getList().stream().map(r -> r.get("id")).toList());

        // 小写归一为 BASEBALL；event 10 gameMode 空串回退 BASEBALL：event 5 与 event 10 的比赛
        Result<PageResult<Map<String, Object>>> bb = api.officialGames(TEAM_A, null, null, null, "baseball", null, null);
        assertEquals(List.of(1L, 3L), bb.getData().getList().stream().map(r -> r.get("id")).toList());

        // 非法值归一化后不过滤：全部保留
        Result<PageResult<Map<String, Object>>> all = api.officialGames(TEAM_A, null, null, null, "INVALID", null, null);
        assertEquals(3L, all.getData().getTotal());
    }

    // ------------------------------------------------------------------ helpers

    private Event event(long id, String name) {
        Event e = new Event();
        e.setId(id);
        e.setTenantId(TENANT_ID);
        e.setName(name);
        return e;
    }

    private Team team(long id, String name) {
        Team t = new Team();
        t.setId(id);
        t.setName(name);
        return t;
    }

    private Game game(long id, long eventId, long homeTeamId, long awayTeamId,
            String gameday, String gameTime, String status, Integer homeScore, Integer awayScore) {
        Game g = new Game();
        g.setId(id);
        g.setEventId(eventId);
        g.setTenantId(TENANT_ID);
        g.setHomeTeamId(homeTeamId);
        g.setAwayTeamId(awayTeamId);
        g.setGameday(gameday);
        g.setGameTime(gameTime);
        g.setStatus(status);
        g.setHomeScore(homeScore);
        g.setAwayScore(awayScore);
        return g;
    }
}
