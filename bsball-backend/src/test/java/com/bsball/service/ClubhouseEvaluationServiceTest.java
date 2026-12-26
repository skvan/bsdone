package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.mapper.ClubhouseAbilityMapper;
import com.bsball.model.dto.ClubhouseAbilityStatRow;
import com.bsball.utils.StatsFormatUtil;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseEvaluationServiceTest {
    @Mock
    private ClubhouseAbilityMapper abilityMapper;
    @Mock
    private ClubhouseAbilitySnapshotService snapshotService;

    @InjectMocks
    private ClubhouseEvaluationService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.set(null, 1L);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("按当前租户/范围读取本人比赛行，并使用最新赛季所属联盟桶快照")
    void buildScopedUsesScopeRowsAndLeagueSnapshot() {
        List<ClubhouseAbilityStatRow> rows = new ArrayList<>();
        rows.add(battingRow(7L, 1L, "2026-04-01", 2L, 3.0, 2.0, 1.0));
        rows.add(battingRow(7L, 2L, "2026-05-01", 3L, 4.0, 3.0, 2.0));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, 5L, List.of(11L), null)).thenReturn(rows);
        Map<String, Object> snapshot = snapshot();
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 3L)).thenReturn(snapshot);

        Map<String, Object> result = service.buildScoped(7L, "BASEBALL", Map.of(), null,
                List.of(11L), List.of(5L), "花城联盟 · 全部赛事");

        assertEquals("花城联盟 · 全部赛事", result.get("comparison"));
        assertEquals(true, result.get("available"));
        @SuppressWarnings("unchecked")
        Map<String, Object> overall = (Map<String, Object>) result.get("overall");
        assertNotNull(overall.get("score"));
        assertEquals("POSITION_PLAYER", overall.get("role"));
        verify(abilityMapper).selectStatRows(1L, "BASEBALL", 7L, 5L, List.of(11L), null);
        verify(snapshotService).getOrCreateSnapshot(1L, "BASEBALL", 3L);
    }

    @Test
    @DisplayName("没有比赛行时直接返回空评价，不生成/读取快照")
    void emptyRowsReturnEmptyEvaluation() {
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, null, null, null)).thenReturn(List.of());

        Map<String, Object> result = service.buildScoped(7L, "BASEBALL", Map.of(), null,
                List.of(), List.of(), "全租户生涯");

        assertEquals(false, result.get("available"));
        @SuppressWarnings("unchecked")
        Map<String, Object> overall = (Map<String, Object>) result.get("overall");
        assertNull(overall.get("score"));
        verify(snapshotService, never()).getOrCreateSnapshot(any(), any(), any());
    }

    @Test
    @DisplayName("buildCareer 兼容旧调用并使用默认对比标签")
    void buildCareerUsesCareerScope() {
        List<ClubhouseAbilityStatRow> rows = List.of(battingRow(7L, 1L, "2026-04-01", 2L, 3.0, 2.0, 1.0));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, null, null, null)).thenReturn(rows);
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(snapshot());

        Map<String, Object> result = service.buildCareer(7L, "BASEBALL", Map.of(), "CF");

        assertEquals("全租户生涯", result.get("comparison"));
        verify(abilityMapper).selectStatRows(1L, "BASEBALL", 7L, null, null, null);
        verify(snapshotService).getOrCreateSnapshot(1L, "BASEBALL", 2L);
    }

    @Test
    @DisplayName("无租户上下文或快照缺失时返回空评价")
    void missingContextOrSnapshotReturnsEmpty() {
        CurrentUserHolder.clear();
        Map<String, Object> noTenant = service.buildScoped(7L, "BASEBALL", Map.of(), null,
                List.of(), List.of(), "x");
        assertEquals(false, noTenant.get("available"));

        CurrentUserHolder.set(null, 1L);
        List<ClubhouseAbilityStatRow> rows = List.of(battingRow(7L, 1L, "2026-04-01", 2L, 3.0, 2.0, 1.0));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, null, null, null)).thenReturn(rows);
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(null);
        Map<String, Object> noSnapshot = service.buildScoped(7L, "BASEBALL", Map.of(), null,
                List.of(), List.of(), "x");
        assertEquals(false, noSnapshot.get("available"));
        assertTrue(noSnapshot.containsKey("overall"));
    }

    @Test
    @DisplayName("赛事批量评分：一次加载本赛事全部球员行，按球员分组使用赛事联盟桶快照计算综合分")
    void evaluateEventOverallScoresGroupsPlayersWithEventScopeSnapshot() {
        List<ClubhouseAbilityStatRow> rows = new ArrayList<>();
        rows.add(battingRow(7L, 1L, "2026-04-01", 2L, 30.0, 25.0, 8.0));
        rows.add(battingRow(8L, 2L, "2026-04-02", 2L, 30.0, 25.0, 10.0));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null)).thenReturn(rows);
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(snapshot());

        Map<Long, ClubhouseEvaluationService.EventOverallScore> scores =
                service.evaluateEventOverallScores(1L, 11L, 2L, "BASEBALL");

        assertEquals(2, scores.size());
        assertNotNull(scores.get(7L));
        assertNotNull(scores.get(7L).score());
        assertNotNull(scores.get(7L).grade());
        assertNotNull(scores.get(7L).reliability());
        assertEquals("POSITION_PLAYER", scores.get(7L).role());
        assertNotNull(scores.get(7L).battingScore());
        assertNull(scores.get(7L).fieldingScore());
        assertNotNull(scores.get(8L));
        assertNotNull(scores.get(8L).score());
        verify(abilityMapper).selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null);
        verify(snapshotService).getOrCreateSnapshot(1L, "BASEBALL", 2L);
    }

    @Test
    @DisplayName("赛事批量评分：同时提取本次赛事打击/守备领域分（与个人主页该赛事卡片分一致）")
    void evaluateEventOverallScoresExtractsDomainScores() {
        ClubhouseAbilityStatRow row = battingRow(7L, 1L, "2026-04-01", 2L, 30.0, 25.0, 8.0);
        row.setPosition("C");
        row.setDefInn(30.0);
        row.setTc(20.0);
        row.setPo(15.0);
        row.setA(4.0);
        row.setE(1.0);
        row.setDp(1.0);
        when(abilityMapper.selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null))
                .thenReturn(List.of(row));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, null, List.of(11L), null))
                .thenReturn(List.of(row));
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(snapshot());

        Map<Long, ClubhouseEvaluationService.EventOverallScore> batch =
                service.evaluateEventOverallScores(1L, 11L, 2L, "BASEBALL");
        Map<String, Object> scoped = service.buildScoped(7L, "BASEBALL", Map.of(), "C",
                List.of(11L), List.of(), "本次赛事");

        ClubhouseEvaluationService.EventOverallScore score = batch.get(7L);
        assertNotNull(score);
        assertNotNull(score.battingScore());
        assertNotNull(score.fieldingScore());
        assertEquals(domainScore(scoped, "batting"), score.battingScore());
        assertEquals(domainScore(scoped, "fielding"), score.fieldingScore());
        Map<String, Object> weighted = score.weightedStats();
        assertNotNull(weighted);
        assertEquals(metaFormatted(scoped, "batting", "woba", 3), weighted.get("woba"));
        assertEquals(axisValue(scoped, "batting", "obp"), weighted.get("obp"));
        assertEquals(axisValue(scoped, "batting", "slg"), weighted.get("slg"));
        assertEquals(metaFormatted(scoped, "batting", "rbiPa", 3), weighted.get("rbiPa"));
        assertEquals(metaFormatted(scoped, "batting", "sbPa", 3), weighted.get("sbPa"));
        assertEquals(axisValue(scoped, "fielding", "fpct"), weighted.get("fpct"));
        assertEquals(axisValue(scoped, "fielding", "tcPerGame"), weighted.get("tcPerGame"));
        assertEquals(axisValue(scoped, "fielding", "poPerGame"), weighted.get("poPerGame"));
        assertEquals(axisValue(scoped, "fielding", "aPerGame"), weighted.get("aPerGame"));
        assertEquals(axisValue(scoped, "fielding", "rangeFactor"), weighted.get("rangeFactor"));
        assertNull(weighted.get("fip"));
    }

    @Test
    @DisplayName("赛事批量评分：投手卡片的 FIP/K9/BB9/WHIP 权重指标同样提取")
    void evaluateEventOverallScoresExtractsPitchingWeightedStats() {
        ClubhouseAbilityStatRow first = battingRow(7L, 1L, "2026-04-01", 2L, 0.0, 0.0, 0.0);
        first.setIsPitcher(1);
        first.setIp(2.0);
        first.setOutsRecorded(6.0);
        first.setPitchH(4.0);
        first.setPitchBb(1.0);
        first.setPitchSo(3.0);
        first.setEr(1.0);
        ClubhouseAbilityStatRow second = battingRow(7L, 2L, "2026-04-02", 2L, 0.0, 0.0, 0.0);
        second.setIsPitcher(1);
        second.setIp(2.0);
        second.setOutsRecorded(6.0);
        second.setPitchH(3.0);
        second.setPitchBb(1.0);
        second.setPitchSo(4.0);
        second.setEr(1.0);
        List<ClubhouseAbilityStatRow> rows = new ArrayList<>();
        rows.add(first);
        rows.add(second);
        when(abilityMapper.selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null)).thenReturn(rows);
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, null, List.of(11L), null)).thenReturn(rows);
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(snapshot());

        Map<Long, ClubhouseEvaluationService.EventOverallScore> batch =
                service.evaluateEventOverallScores(1L, 11L, 2L, "BASEBALL");
        Map<String, Object> scoped = service.buildScoped(7L, "BASEBALL", Map.of(), null,
                List.of(11L), List.of(), "本次赛事");

        Map<String, Object> weighted = batch.get(7L).weightedStats();
        assertNotNull(weighted);
        assertEquals(metaFormatted(scoped, "pitching", "fip", 2), weighted.get("fip"));
        assertEquals(axisValue(scoped, "pitching", "k9"), weighted.get("k9"));
        assertEquals(axisValue(scoped, "pitching", "bb9"), weighted.get("bb9"));
        assertEquals(axisValue(scoped, "pitching", "whip"), weighted.get("whip"));
        assertNull(weighted.get("woba"));
    }

    @Test
    @DisplayName("赛事批量评分：无比赛行直接返回空，不读取/生成快照")
    void evaluateEventOverallScoresWithoutRowsReturnsEmpty() {
        when(abilityMapper.selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null))
                .thenReturn(List.of());

        assertTrue(service.evaluateEventOverallScores(1L, 11L, 2L, "BASEBALL").isEmpty());
        verify(snapshotService, never()).getOrCreateSnapshot(any(), any(), any());
    }

    @Test
    @DisplayName("赛事批量评分：快照缺失返回空")
    void evaluateEventOverallScoresWithoutSnapshotReturnsEmpty() {
        List<ClubhouseAbilityStatRow> rows = List.of(
                battingRow(7L, 1L, "2026-04-01", 2L, 30.0, 25.0, 8.0));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null)).thenReturn(rows);
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(null);

        assertTrue(service.evaluateEventOverallScores(1L, 11L, 2L, "BASEBALL").isEmpty());
    }

    @Test
    @DisplayName("赛事批量评分：与个人主页筛选该赛事 buildScoped 的总体评分/等级口径一致")
    void evaluateEventOverallScoresMatchesBuildScoped() {
        List<ClubhouseAbilityStatRow> rows = new ArrayList<>();
        rows.add(battingRow(7L, 1L, "2026-04-01", 2L, 30.0, 25.0, 8.0));
        rows.add(battingRow(8L, 2L, "2026-04-02", 2L, 30.0, 25.0, 10.0));
        when(abilityMapper.selectStatRows(1L, "BASEBALL", null, null, List.of(11L), null)).thenReturn(rows);
        when(abilityMapper.selectStatRows(1L, "BASEBALL", 7L, null, List.of(11L), null))
                .thenReturn(List.of(rows.get(0)));
        when(snapshotService.getOrCreateSnapshot(1L, "BASEBALL", 2L)).thenReturn(snapshot());

        Map<Long, ClubhouseEvaluationService.EventOverallScore> batch =
                service.evaluateEventOverallScores(1L, 11L, 2L, "BASEBALL");
        Map<String, Object> scoped = service.buildScoped(7L, "BASEBALL", Map.of(), null,
                List.of(11L), List.of(), "本次赛事");

        @SuppressWarnings("unchecked")
        Map<String, Object> overall = (Map<String, Object>) scoped.get("overall");
        assertNotNull(overall.get("score"));
        assertEquals(overall.get("score"), batch.get(7L).score());
        assertEquals(overall.get("grade"), batch.get(7L).grade());
        assertEquals(overall.get("reliability"), batch.get(7L).reliability());
        assertEquals(overall.get("role"), batch.get(7L).role());
        assertEquals(domainScore(scoped, "batting"), batch.get(7L).battingScore());
        assertNull(batch.get(7L).fieldingScore());
    }

    private static Object domainScore(Map<String, Object> evaluation, String domain) {
        if (evaluation == null || !(evaluation.get("cards") instanceof List<?> cards)) {
            return null;
        }
        for (Object item : cards) {
            if (item instanceof Map<?, ?> card && domain.equals(card.get("domain"))) {
                return card.get("score");
            }
        }
        return null;
    }

    private static Object axisValue(Map<String, Object> evaluation, String domain, String key) {
        if (evaluation == null || !(evaluation.get("cards") instanceof List<?> cards)) {
            return null;
        }
        for (Object item : cards) {
            if (!(item instanceof Map<?, ?> card) || !domain.equals(card.get("domain"))) {
                continue;
            }
            if (card.get("axes") instanceof List<?> axes) {
                for (Object axis : axes) {
                    if (axis instanceof Map<?, ?> entry && key.equals(entry.get("key"))) {
                        return entry.get("value");
                    }
                }
            }
        }
        return null;
    }

    private static String metaFormatted(Map<String, Object> evaluation, String domain, String key,
            int decimals) {
        if (evaluation == null || !(evaluation.get("cards") instanceof List<?> cards)) {
            return null;
        }
        for (Object item : cards) {
            if (!(item instanceof Map<?, ?> card) || !domain.equals(card.get("domain"))) {
                continue;
            }
            if (card.get("meta") instanceof Map<?, ?> meta && meta.get(key) instanceof Number number) {
                return StatsFormatUtil.fmtDecimal(number.doubleValue(), decimals);
            }
        }
        return null;
    }

    private static ClubhouseAbilityStatRow battingRow(Long pid, long gameId, String day, Long leagueId,
            double pa, double ab, double h) {
        ClubhouseAbilityStatRow r = new ClubhouseAbilityStatRow();
        r.setPlayerId(pid);
        r.setGameId(gameId);
        r.setTeamId(5L);
        r.setEventId(11L);
        r.setLeagueId(leagueId);
        r.setGameday(day);
        r.setIsPitcher(0);
        r.setPa(pa);
        r.setAb(ab);
        r.setH(h);
        r.setDoubles(0.0);
        r.setTriples(0.0);
        r.setHr(0.0);
        r.setInsideParkHr(0.0);
        r.setSb(0.0);
        r.setCs(0.0);
        r.setBb(0.0);
        r.setHbp(0.0);
        r.setSf(0.0);
        r.setRbi(0.0);
        r.setIbb(0.0);
        return r;
    }

    private static Map<String, Object> snapshot() {
        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("d", 0.96);
        snap.put("kBatting", 50.0);
        snap.put("kPitching", 15.0);
        snap.put("kFielding", 30.0);
        snap.put("fipConstant", 0.0);
        List<Map<String, Object>> batting = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("playerId", 100L + i);
            row.put("pa", 30.0);
            row.put("ab", 25.0);
            row.put("avg", 0.25 + i * 0.005);
            row.put("obp", 0.32 + i * 0.005);
            row.put("slg", 0.38 + i * 0.005);
            row.put("ops", 0.70 + i * 0.01);
            row.put("rbi", 4.0 + i);
            row.put("sb", 1.0);
            row.put("woba", 0.33 + i * 0.005);
            row.put("rbiPa", 0.12);
            row.put("sbPa", 0.03);
            row.put("nEff", 30.0);
            batting.add(row);
        }
        snap.put("batting", batting);
        snap.put("pitching", List.of());
        snap.put("fielding", List.of());
        Map<String, Object> thresholds = new LinkedHashMap<>();
        for (String key : List.of("batting", "pitching", "fielding", "overall")) {
            thresholds.put(key, List.of(40.0, 47.0, 51.0, 55.0, 60.0, 68.0, 78.0));
        }
        snap.put("thresholds", thresholds);
        return snap;
    }
}
