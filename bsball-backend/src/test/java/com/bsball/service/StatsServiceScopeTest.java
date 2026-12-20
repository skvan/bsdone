package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.config.TenantProperties;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.mapper.PlayerStatsMapper;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.EventStatRow;
import com.bsball.model.dto.PlayerEventSummaryDTO;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.model.dto.PlayerStatsByEventDTO;
import com.bsball.model.dto.PlayerStatsDTO;
import com.bsball.repository.TeamRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StatsServiceScopeTest {
    @Mock
    private PlayerStatsMapper playerStatsMapper;
    @Mock
    private StatsLeadersMapper statsLeadersMapper;
    @Mock
    private TenantProperties tenantProperties;
    @Mock
    private TeamRepository teamRepository;

    private StatsService statsService;

    @BeforeEach
    void setUp() {
        statsService = new StatsService(playerStatsMapper, statsLeadersMapper, tenantProperties, teamRepository);
        CurrentUserHolder.set(7L, 1L);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("赛事摘要按球员最后一场倒序，多队赛事合并")
    void eventSummariesSortByLastGameday() {
        when(playerStatsMapper.selectPlayerEventSummaries(10L, 1L, 1L, "BASEBALL"))
                .thenReturn(List.of(
                        eventRow(12L, "城市杯", "2026-09-18", "1", "猎豹"),
                        eventRow(11L, "花城联赛", "2026-10-20", "1,2", "猎豹,蓝鸟")));

        List<PlayerEventSummaryDTO> rows = statsService.getPlayerEventSummaries(10L, 1L, "BASEBALL");

        assertEquals(List.of(11L, 12L), rows.stream().map(PlayerEventSummaryDTO::getEventId).toList());
        assertEquals("1,2", rows.get(0).getTeamIds());
        assertEquals(List.of(1L, 2L), rows.get(0).getTeamIdList());
        assertEquals(List.of("猎豹", "蓝鸟"), rows.get(0).getTeamNameList());
    }

    @Test
    @DisplayName("赛事球队 ID 与名称按同一球队顺序配对，不按文本或名称各自排序")
    void eventTeamIdsAndNamesPairByTeamIdOrder() {
        when(playerStatsMapper.selectPlayerEventSummaries(10L, 1L, null, "BASEBALL"))
                .thenReturn(List.of(
                        eventRow(31L, "城市杯", "2026-09-18", "2,10", "猎豹,斑马")));

        List<PlayerEventSummaryDTO> rows = statsService.getPlayerEventSummaries(10L, null, "BASEBALL");

        List<Long> ids = rows.get(0).getTeamIdList();
        List<String> names = rows.get(0).getTeamNameList();
        assertEquals(List.of(2L, 10L), ids);
        assertEquals("猎豹", names.get(ids.indexOf(2L)));
        assertEquals("斑马", names.get(ids.indexOf(10L)));
    }

    @Test
    @DisplayName("最后一场为空的赛事排在最后")
    void eventSummariesPlaceMissingLastGamedayLast() {
        when(playerStatsMapper.selectPlayerEventSummaries(10L, 1L, null, "BASEBALL"))
                .thenReturn(List.of(
                        eventRow(21L, "未来杯", null, "1", "猎豹"),
                        eventRow(22L, "城市杯", "2026-09-18", "1", "猎豹")));

        List<PlayerEventSummaryDTO> rows = statsService.getPlayerEventSummaries(10L, null, "BASEBALL");

        assertEquals(List.of(22L, 21L), rows.stream().map(PlayerEventSummaryDTO::getEventId).toList());
    }

    @Test
    @DisplayName("球队+赛事统计使用球队过滤，不拿赛事合计代替")
    void teamEventStatsUseTeamFilter() {
        when(playerStatsMapper.selectBattingStatsByScope(10L, 1L, 2L, List.of(3L), "BASEBALL"))
                .thenReturn(batting());
        when(playerStatsMapper.selectPitchingStatsByScope(10L, 1L, 2L, List.of(3L), "BASEBALL"))
                .thenReturn(pitching());
        when(playerStatsMapper.selectFieldingStatsByScope(10L, 1L, 2L, List.of(3L), "BASEBALL"))
                .thenReturn(fielding());

        Map<String, Object> stats = statsService.getPlayerStatsByTeam(10L, 2L, 3L, "BASEBALL");

        verify(playerStatsMapper).selectBattingStatsByScope(10L, 1L, 2L, List.of(3L), "BASEBALL");
        verify(playerStatsMapper).selectPitchingStatsByScope(10L, 1L, 2L, List.of(3L), "BASEBALL");
        verify(playerStatsMapper).selectFieldingStatsByScope(10L, 1L, 2L, List.of(3L), "BASEBALL");
        assertTeamStatsFormatted(stats);
    }

    @Test
    @DisplayName("球队生涯统计赛事集合传空，只按球队过滤")
    void teamCareerStatsPassEmptyEventSet() {
        when(playerStatsMapper.selectBattingStatsByScope(10L, 1L, 2L, List.of(), "BASEBALL"))
                .thenReturn(batting());
        when(playerStatsMapper.selectPitchingStatsByScope(10L, 1L, 2L, List.of(), "BASEBALL"))
                .thenReturn(pitching());
        when(playerStatsMapper.selectFieldingStatsByScope(10L, 1L, 2L, List.of(), "BASEBALL"))
                .thenReturn(fielding());

        Map<String, Object> stats = statsService.getPlayerStatsByTeam(10L, 2L, null, "BASEBALL");

        verify(playerStatsMapper).selectBattingStatsByScope(10L, 1L, 2L, List.of(), "BASEBALL");
        verify(playerStatsMapper).selectPitchingStatsByScope(10L, 1L, 2L, List.of(), "BASEBALL");
        verify(playerStatsMapper).selectFieldingStatsByScope(10L, 1L, 2L, List.of(), "BASEBALL");
        assertTeamStatsFormatted(stats);
    }

    @Test
    @DisplayName("联盟范围跨多个赛事汇总，且不限制球队")
    void multiEventStatsUseEventSet() {
        when(playerStatsMapper.selectBattingStatsByScope(10L, 1L, null, List.of(3L, 4L), "BASEBALL"))
                .thenReturn(batting());
        when(playerStatsMapper.selectPitchingStatsByScope(10L, 1L, null, List.of(3L, 4L), "BASEBALL"))
                .thenReturn(pitching());
        when(playerStatsMapper.selectFieldingStatsByScope(10L, 1L, null, List.of(3L, 4L), "BASEBALL"))
                .thenReturn(fielding());

        Map<String, Object> stats = statsService.getPlayerStatsByScope(10L, null, List.of(3L, 4L), "BASEBALL");

        verify(playerStatsMapper).selectBattingStatsByScope(10L, 1L, null, List.of(3L, 4L), "BASEBALL");
        verify(playerStatsMapper).selectPitchingStatsByScope(10L, 1L, null, List.of(3L, 4L), "BASEBALL");
        verify(playerStatsMapper).selectFieldingStatsByScope(10L, 1L, null, List.of(3L, 4L), "BASEBALL");
        assertTeamStatsFormatted(stats);
    }

    @Test
    @DisplayName("战报先按球队/赛事集合过滤再取最近 3 场")
    void recentGamesFilterBeforeLimit() {
        when(playerStatsMapper.selectGameLogForScope(10L, 1L, 2L, List.of(3L), 3, "BASEBALL", false))
                .thenReturn(List.of(gameLogRow(101L, 3L, 2L, "2026-10-20")));

        List<PlayerGameLogEntryDTO> rows = statsService.getPlayerGameLogForScope(
                10L, 2L, List.of(3L), 3, "BASEBALL", false);

        assertEquals(1, rows.size());
        assertEquals(101L, rows.get(0).getGameId());
        assertEquals(3L, rows.get(0).getEventId());
        assertEquals(2L, rows.get(0).getTeamId());
        verify(playerStatsMapper).selectGameLogForScope(10L, 1L, 2L, List.of(3L), 3, "BASEBALL", false);
    }

    @Test
    @DisplayName("生涯范围不传球队/赛事，按排行口径取最近 12 场")
    void careerScopePassesNullFilters() {
        when(playerStatsMapper.selectGameLogForScope(10L, 1L, null, List.of(), 12, "BASEBALL", true))
                .thenReturn(List.of(gameLogRow(102L, 11L, 1L, "2026-10-18")));

        List<PlayerGameLogEntryDTO> rows = statsService.getPlayerGameLogForScope(
                10L, null, List.of(), 12, "BASEBALL", true);

        assertEquals(1, rows.size());
        assertEquals(102L, rows.get(0).getGameId());
        verify(playerStatsMapper).selectGameLogForScope(10L, 1L, null, List.of(), 12, "BASEBALL", true);
    }

    @Test
    @DisplayName("非正数 limit 不查库直接返回空")
    void nonPositiveLimitSkipsQuery() {
        assertTrue(statsService.getPlayerGameLogForScope(
                10L, 2L, List.of(3L), 0, "BASEBALL", false).isEmpty());
        verifyNoInteractions(playerStatsMapper);
    }

    // ===== 任務 #37：名冊全體球員數據 getTeamPlayerStats（任務 #67：internalView 上下文分流） =====

    @Test
    @DisplayName("名冊數據：完全無逐場紀錄的球員仍回傳，數值 0、率值 0/-")
    void teamPlayerStatsKeepsZeroRecordPlayer() {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("playerid", 10L);
        row.put("playername", "张三");
        row.put("uniformno", "7");
        row.put("position", "SS");
        row.put("iscurrent", true);
        row.put("teamid", 2L);
        row.put("teamname", "猎豹");
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, false, null)).thenReturn(1L);
        when(statsLeadersMapper.selectTeamPlayerStatsPage(1L, 2L, null, null, null, null, false, null,
                "q.playerId DESC, q.playerid ASC", 20, 0L)).thenReturn(List.of(row));

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, null, false, null, null, null, null, null, 1, 20, null, null);

        assertEquals(1L, pr.getTotal());
        assertEquals("official", pr.getMeta().get("statsScope"));
        assertEquals(1, pr.getList().size());
        Map<String, Object> out = pr.getList().get(0);
        assertEquals(10L, out.get("playerId"));
        assertEquals("张三", out.get("playerName"));
        assertEquals("7", out.get("uniformNo"));
        assertEquals("SS", out.get("position"));
        assertEquals(true, out.get("isCurrent"));
        assertEquals(0, out.get("pa"));
        assertEquals(0, out.get("ab"));
        assertEquals(0, out.get("hr"));
        assertEquals(0, out.get("battingGp"));
        assertEquals(0, out.get("pitchingGp"));
        assertEquals("0", out.get("avg"));
        assertEquals("0", out.get("obp"));
        assertEquals("0", out.get("slg"));
        assertEquals("0", out.get("ops"));
        assertEquals(0.0, out.get("ip"));
        assertEquals("-", out.get("era"));
        assertEquals("-", out.get("whip"));
    }

    @Test
    @DisplayName("名冊數據：visibleTeamIds 不含目標球隊 → 空頁且不查庫")
    void teamPlayerStatsScopeBlocksOtherTeam() {
        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, List.of(9L), false, null, null, null, null, null, 1, 20, null, null);

        assertEquals(0L, pr.getTotal());
        assertTrue(pr.getList().isEmpty());
        verifyNoInteractions(statsLeadersMapper);
    }

    @Test
    @DisplayName("名冊數據：visibleTeamIds 空集 → 空頁且不查庫")
    void teamPlayerStatsScopeEmptySetShortCircuits() {
        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, List.of(), false, null, null, null, null, null, 1, 20, null, null);

        assertEquals(0L, pr.getTotal());
        assertTrue(pr.getList().isEmpty());
        verifyNoInteractions(statsLeadersMapper);
    }

    @Test
    @DisplayName("名冊數據：visibleTeamIds 命中目標球隊 → 正常查詢")
    void teamPlayerStatsScopeAllowsOwnTeam() {
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, false, null)).thenReturn(0L);

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, List.of(2L, 9L), false, null, null, null, null, null, 1, 20, null, null);

        assertEquals(0L, pr.getTotal());
        verify(statsLeadersMapper).countTeamPlayerStats(1L, 2L, null, null, null, null, false, null);
    }

    @Test
    @DisplayName("名冊數據：分頁 offset/limit 與排序白名單透傳")
    void teamPlayerStatsPaginationAndSort() {
        when(statsLeadersMapper.countTeamPlayerStats(any(), any(), any(), any(), any(), any(), anyBoolean(), any())).thenReturn(45L);
        when(statsLeadersMapper.selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());

        statsService.getTeamPlayerStats(2L, null, false, null, null, null, null, null, 3, 10, "hr", "asc");

        ArgumentCaptor<String> orderBy = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Integer> limit = ArgumentCaptor.forClass(Integer.class);
        ArgumentCaptor<Long> offset = ArgumentCaptor.forClass(Long.class);
        verify(statsLeadersMapper).selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), orderBy.capture(), limit.capture(), offset.capture());
        assertEquals("q.hr ASC, q.playerid ASC", orderBy.getValue());
        assertEquals(10, limit.getValue());
        assertEquals(20L, offset.getValue());
    }

    @Test
    @DisplayName("名冊數據：非法 sortProp 回退 playerId DESC（契約預設 desc）")
    void teamPlayerStatsInvalidSortPropFallsBack() {
        when(statsLeadersMapper.countTeamPlayerStats(any(), any(), any(), any(), any(), any(), anyBoolean(), any())).thenReturn(1L);
        when(statsLeadersMapper.selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());

        statsService.getTeamPlayerStats(2L, null, false, null, null, null, null, null, 1, 20, "dropTable", "asc");

        ArgumentCaptor<String> orderBy = ArgumentCaptor.forClass(String.class);
        verify(statsLeadersMapper).selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), orderBy.capture(), anyInt(), anyLong());
        assertEquals("q.playerId DESC, q.playerid ASC", orderBy.getValue());
    }

    @Test
    @DisplayName("名冊數據：total=0 不查頁；teamId=null 直接空頁")
    void teamPlayerStatsZeroTotalSkipsPageQuery() {
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, false, null)).thenReturn(0L);

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, null, false, null, null, null, null, null, 1, 20, null, null);

        assertEquals(0L, pr.getTotal());
        verify(statsLeadersMapper, never()).selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), anyString(), anyInt(), anyLong());

        PageResult<Map<String, Object>> nullTeam = statsService.getTeamPlayerStats(
                null, null, false, null, null, null, null, null, 1, 20, null, null);
        assertEquals(0L, nullTeam.getTotal());
        assertEquals("official", nullTeam.getMeta().get("statsScope"));

        PageResult<Map<String, Object>> nullTeamInternal = statsService.getTeamPlayerStats(
                null, null, true, null, null, null, null, null, 1, 20, null, null);
        assertEquals("all", nullTeamInternal.getMeta().get("statsScope"));
    }

    @Test
    @DisplayName("名冊數據：internalView=true 管理上下文透傳 mapper，meta.statsScope=all")
    void teamPlayerStatsInternalViewTagsMetaAll() {
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, true, null)).thenReturn(1L);
        when(statsLeadersMapper.selectTeamPlayerStatsPage(1L, 2L, null, null, null, null, true, null,
                "q.playerId DESC, q.playerid ASC", 20, 0L)).thenReturn(List.of(Map.of("playerid", 10L)));

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, null, true, null, null, null, null, null, 1, 20, null, null);

        assertEquals("all", pr.getMeta().get("statsScope"));
        verify(statsLeadersMapper).countTeamPlayerStats(1L, 2L, null, null, null, null, true, null);
        verify(statsLeadersMapper).selectTeamPlayerStatsPage(1L, 2L, null, null, null, null, true, null,
                "q.playerId DESC, q.playerid ASC", 20, 0L);
    }

    // ===== 任務 #806：statsScope 三態分流＋守備聚合映射 =====

    @Test
    @DisplayName("名冊數據：statsScope=private 透傳 mapper，meta.statsScope=private")
    void teamPlayerStatsPrivateScopePassesToMapper() {
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, false, "private")).thenReturn(0L);

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, null, false, "private", null, null, null, null, 1, 20, null, null);

        assertEquals("private", pr.getMeta().get("statsScope"));
        verify(statsLeadersMapper).countTeamPlayerStats(1L, 2L, null, null, null, null, false, "private");
    }

    @Test
    @DisplayName("名冊數據：statsScope=official → mapper 私人參數為 null（走 official 過濾），meta.statsScope=official")
    void teamPlayerStatsOfficialScopeTagsMetaOfficial() {
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, false, null)).thenReturn(0L);

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, null, false, "official", null, null, null, null, 1, 20, null, null);

        assertEquals("official", pr.getMeta().get("statsScope"));
        verify(statsLeadersMapper).countTeamPlayerStats(1L, 2L, null, null, null, null, false, null);
    }

    @Test
    @DisplayName("名冊數據：守備聚合映射（gp 資格行口徑分列 fieldingGp；tcPct 守備率百分比字串）")
    void teamPlayerStatsFieldingMapping() {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("playerid", 10L);
        row.put("playername", "张三");
        row.put("fieldinggp", 3);
        row.put("fieldinggs", 1);
        row.put("inn", 6.0);
        row.put("tc", 5);
        row.put("po", 3);
        row.put("a", 1);
        row.put("e", 1);
        row.put("dp", 1);
        row.put("pb", 0);
        row.put("catchercs", 0);
        row.put("catchersb", 0);
        row.put("tcpct", 0.5);
        when(statsLeadersMapper.countTeamPlayerStats(1L, 2L, null, null, null, null, false, null)).thenReturn(1L);
        when(statsLeadersMapper.selectTeamPlayerStatsPage(1L, 2L, null, null, null, null, false, null,
                "q.playerId DESC, q.playerid ASC", 20, 0L)).thenReturn(List.of(row));

        PageResult<Map<String, Object>> pr = statsService.getTeamPlayerStats(
                2L, null, false, null, null, null, null, null, 1, 20, null, null);

        Map<String, Object> out = pr.getList().get(0);
        assertEquals(3, out.get("fieldingGp"));
        assertEquals(1, out.get("fieldingGs"));
        assertEquals(6.0, out.get("inn"));
        assertEquals(5, out.get("tc"));
        assertEquals(3, out.get("po"));
        assertEquals(1, out.get("a"));
        assertEquals(1, out.get("e"));
        assertEquals(1, out.get("dp"));
        assertEquals(0, out.get("pb"));
        // 任务 #815 评审 Minor 4：mapper 0-1 率值 ×100 fmtPct 百分比口径（与其他端点同名字段一致）
        assertEquals("50.0%", out.get("tcPct"));
    }

    @Test
    @DisplayName("名冊數據：排序白名單含守備欄（fieldingGp）")
    void teamPlayerStatsFieldingSortWhitelist() {
        when(statsLeadersMapper.countTeamPlayerStats(any(), any(), any(), any(), any(), any(), anyBoolean(), any())).thenReturn(1L);
        when(statsLeadersMapper.selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());

        statsService.getTeamPlayerStats(2L, null, false, null, null, null, null, null, 1, 20, "fieldingGp", "desc");

        ArgumentCaptor<String> orderBy = ArgumentCaptor.forClass(String.class);
        verify(statsLeadersMapper).selectTeamPlayerStatsPage(any(), any(), any(), any(), any(), any(), anyBoolean(),
                any(), orderBy.capture(), anyInt(), anyLong());
        assertEquals("q.fieldingGp DESC, q.playerid ASC", orderBy.getValue());
    }

    @Test
    @DisplayName("范围按赛季：球队与赛事集合透传到三张分域查询，球队名同样按范围聚合")
    void statsBySeasonByScopePassesScopeFilters() {
        EventStatRow bat = eventStatRow(11L, "花城联赛", "2026", 4, 3, 2);
        bat.setDoubles(1);
        EventStatRow pit = eventStatRow(11L, "花城联赛", "2026", 1, 0, 0);
        pit.setIp(4.0);
        pit.setOutsRecorded(12);
        EventStatRow fld = eventStatRow(11L, "花城联赛", "2026", 2, 0, 0);
        when(playerStatsMapper.selectBattingStatsByEvent(10L, 1L, "BASEBALL", 2L, List.of(11L)))
                .thenReturn(List.of(bat));
        when(playerStatsMapper.selectPitchingStatsByEvent(10L, 1L, "BASEBALL", 2L, List.of(11L)))
                .thenReturn(List.of(pit));
        when(playerStatsMapper.selectFieldingStatsByEvent(10L, 1L, "BASEBALL", 2L, List.of(11L)))
                .thenReturn(List.of(fld));
        when(playerStatsMapper.selectTeamNamesByPlayerEvents(10L, 1L, List.of(11L), "BASEBALL", 2L))
                .thenReturn(List.of(Map.of("eventId", 11L, "teamNames", "广州猎豹")));

        List<PlayerStatsByEventDTO> rows = statsService.getPlayerStatsBySeasonByScope(
                10L, 2L, List.of(11L), "BASEBALL");

        assertEquals(1, rows.size());
        assertEquals(11L, rows.get(0).getEventId());
        assertEquals("广州猎豹", rows.get(0).getTeamNames());
        assertEquals(2, rows.get(0).getBatting().get("h"));
        assertEquals(4.0, rows.get(0).getPitching().get("ip"));
        assertTrue(rows.get(0).getFielding().containsKey("tcPct"));
    }

    @Test
    @DisplayName("范围钻取：按球队与赛事集合过滤并分页；指标非法返回 400")
    void drillDownInScopePassesScopeFilters() {
        when(playerStatsMapper.countBattingDrillDown(10L, 1L, null, null, "BASEBALL", 2L, List.of(11L)))
                .thenReturn(1L);
        when(playerStatsMapper.selectBattingDrillDownPage(10L, 1L, null, null,
                "COALESCE(s.h, 0)", 20, 0L, "BASEBALL", 2L, List.of(11L)))
                .thenReturn(List.of(Map.of("gameId", 101L, "metricValue", 2)));

        PageResult<Map<String, Object>> page = statsService.drillDownBattingInScope(
                10L, "h", 1, 20, 2L, List.of(11L), "BASEBALL");

        assertEquals(1L, page.getTotal());
        assertEquals(101L, page.getList().get(0).get("gameId"));
        verify(playerStatsMapper).countBattingDrillDown(10L, 1L, null, null, "BASEBALL", 2L, List.of(11L));
        verify(playerStatsMapper).selectBattingDrillDownPage(10L, 1L, null, null,
                "COALESCE(s.h, 0)", 20, 0L, "BASEBALL", 2L, List.of(11L));

        assertThrows(BusinessException.class,
                () -> statsService.drillDownPitchingInScope(10L, "bad-metric", 1, 20, 2L, List.of(11L), "BASEBALL"));
    }

    @Test
    @DisplayName("旧球员钻取保持 eventId/season 过滤，teamId 为空且赛事集合为空")
    void legacyDrillDownKeepsEventAndSeasonFilters() {
        when(playerStatsMapper.countBattingDrillDown(10L, 1L, 11L, "2026", "BASEBALL", null, List.of()))
                .thenReturn(1L);
        when(playerStatsMapper.selectBattingDrillDownPage(10L, 1L, 11L, "2026",
                "COALESCE(s.h, 0)", 20, 0L, "BASEBALL", null, List.of()))
                .thenReturn(List.of(Map.of("gameId", 101L)));

        PageResult<Map<String, Object>> page = statsService.drillDownBatting(
                10L, "h", 1, 20, 11L, "2026", "BASEBALL");

        assertEquals(1L, page.getTotal());
        verify(playerStatsMapper).countBattingDrillDown(10L, 1L, 11L, "2026", "BASEBALL", null, List.of());
        verify(playerStatsMapper).selectBattingDrillDownPage(10L, 1L, 11L, "2026",
                "COALESCE(s.h, 0)", 20, 0L, "BASEBALL", null, List.of());
    }

    private EventStatRow eventStatRow(Long eventId, String eventName, String season,
            int gp, int pa, int hits) {
        EventStatRow row = new EventStatRow();
        row.setEventId(eventId);
        row.setEventName(eventName);
        row.setSeason(season);
        row.setGp(gp);
        row.setPa(pa);
        row.setAb(pa == 0 ? 0 : Math.max(0, pa - 1));
        row.setH(hits);
        return row;
    }

    private Map<String, Object> gameLogRow(Long gameId, Long eventId, Long teamId, String gameday) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("gameId", gameId);
        row.put("eventId", eventId);
        row.put("teamId", teamId);
        row.put("gameday", gameday);
        row.put("eventName", "花城联赛");
        row.put("teamName", "广州猎豹");
        row.put("isHome", true);
        row.put("pa", 4);
        row.put("ab", 3);
        return row;
    }

    @SuppressWarnings("unchecked")
    private void assertTeamStatsFormatted(Map<String, Object> stats) {
        Map<String, Object> batting = (Map<String, Object>) stats.get("batting");
        Map<String, Object> pitching = (Map<String, Object>) stats.get("pitching");
        Map<String, Object> fielding = (Map<String, Object>) stats.get("fielding");

        assertEquals(5, batting.get("gp"));
        assertEquals("0.4", batting.get("avg"));
        assertEquals(2, pitching.get("gp"));
        assertEquals(4.0, pitching.get("ip"));
        assertEquals("6.75", pitching.get("era"));
        assertEquals(4, fielding.get("gp"));
        assertEquals(9.0, fielding.get("inn"));
        assertEquals("90.0%", fielding.get("tcPct"));
    }

    private PlayerStatsDTO.Batting batting() {
        PlayerStatsDTO.Batting b = new PlayerStatsDTO.Batting();
        b.setGp(5);
        b.setPa(12);
        b.setAb(10);
        b.setH(4);
        return b;
    }

    private PlayerStatsDTO.Pitching pitching() {
        PlayerStatsDTO.Pitching p = new PlayerStatsDTO.Pitching();
        p.setGp(2);
        p.setIp(4.0);
        p.setEr(3);
        p.setPitchH(4);
        p.setPitchBbHp(5);
        p.setPitchSo(3);
        return p;
    }

    private PlayerStatsDTO.Fielding fielding() {
        PlayerStatsDTO.Fielding f = new PlayerStatsDTO.Fielding();
        f.setGp(4);
        f.setInn(9.0);
        f.setTc(10);
        f.setPo(8);
        f.setA(1);
        f.setE(1);
        return f;
    }

    private PlayerEventSummaryDTO eventRow(Long id, String name, String lastGameday,
            String teamIds, String teamNames) {
        PlayerEventSummaryDTO row = new PlayerEventSummaryDTO();
        row.setEventId(id);
        row.setEventName(name);
        row.setLastGameday(lastGameday);
        row.setTeamIds(teamIds);
        row.setTeamNames(teamNames);
        row.setGameCount(1);
        return row;
    }
}
