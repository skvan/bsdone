package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.bsball.model.dto.ClubhouseAbilityStatRow;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ClubhouseAbilityCalculatorTest {

    @Test
    @DisplayName("联盟参数：常规球员按出场≥max(3,50%最高出场)判定，G 取中位数并按 d 缩放 K")
    void leagueParamsUsesSeasonMedianAndScalesK() {
        List<ClubhouseAbilityStatRow> rows = new ArrayList<>();
        long gameId = 1;
        // 3 名只打 1~3 场的体验球员 + 10 名出场 9~18 场的常规球员；最高 18，阈值 9
        int[] games = {1, 2, 3, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18};
        for (int p = 0; p < games.length; p++) {
            for (int g = 0; g < games[p]; g++) {
                ClubhouseAbilityStatRow r = baseRow(100L + p, gameId++, "2026-04-0" + ((g % 8) + 1));
                r.setPa(3.0);
                r.setAb(2.0);
                rows.add(r);
            }
        }
        ClubhouseAbilityCalculator.LeagueParams params = ClubhouseAbilityCalculator.leagueParams(rows);
        assertEquals(13.5, params.g(), 1e-9);
        double expectedD = Math.pow(0.5, 1 / 13.5);
        assertEquals(expectedD, params.d(), 1e-9);
        assertEquals(50.0 * (1 - 0.96) / (1 - expectedD), params.kBatting(), 1e-9);
    }

    @Test
    @DisplayName("近期角色：最近 10 场判定投手资格与二刀流门槛")
    void recentRoleUsesRecentGames() {
        List<ClubhouseAbilityStatRow> twoWay = new ArrayList<>();
        long game = 1;
        for (int i = 0; i < 8; i++) {
            ClubhouseAbilityStatRow r = baseRow(1L, game++, "2026-05-0" + (i + 1));
            r.setPa(4.0);
            r.setAb(3.0);
            twoWay.add(r);
        }
        ClubhouseAbilityStatRow p1 = baseRow(1L, game++, "2026-06-01");
        p1.setIsPitcher(1);
        p1.setIp(2.0);
        p1.setOutsRecorded(6.0);
        twoWay.add(p1);
        ClubhouseAbilityStatRow p2 = baseRow(1L, game, "2026-06-02");
        p2.setIsPitcher(1);
        p2.setIp(1.0);
        p2.setOutsRecorded(3.0);
        twoWay.add(p2);
        ClubhouseAbilityCalculator.RoleInfo role = ClubhouseAbilityCalculator.recentRole(twoWay);
        assertEquals("TWO_WAY", role.role());
        assertTrue(role.pitcherEligible());
        assertEquals(2, role.pitchGames());
        assertEquals(3.0, role.pitchInnings(), 1e-9);

        // 仅保留 5 场打击（20 PA）+ 2 场投球
        List<ClubhouseAbilityStatRow> pitcher = new ArrayList<>();
        long g = 1;
        for (int i = 0; i < 5; i++) {
            ClubhouseAbilityStatRow r = baseRow(2L, g++, "2026-05-0" + (i + 1));
            r.setPa(4.0);
            r.setAb(3.0);
            pitcher.add(r);
        }
        ClubhouseAbilityStatRow q1 = baseRow(2L, g++, "2026-06-01");
        q1.setIsPitcher(1);
        q1.setIp(2.0);
        q1.setOutsRecorded(6.0);
        pitcher.add(q1);
        ClubhouseAbilityStatRow q2 = baseRow(2L, g, "2026-06-02");
        q2.setIsPitcher(1);
        q2.setIp(1.0);
        q2.setOutsRecorded(3.0);
        pitcher.add(q2);
        assertEquals("PITCHER", ClubhouseAbilityCalculator.recentRole(pitcher).role());

        List<ClubhouseAbilityStatRow> position = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            ClubhouseAbilityStatRow r = baseRow(3L, i + 1, "2026-05-01");
            r.setPa(3.0);
            r.setAb(2.0);
            position.add(r);
        }
        ClubhouseAbilityCalculator.RoleInfo pos = ClubhouseAbilityCalculator.recentRole(position);
        assertEquals("POSITION_PLAYER", pos.role());
        assertFalse(pos.pitcherEligible());
    }

    @Test
    @DisplayName("守备雷达：内外野统一 5 轴，DP/G 不进入雷达与计分")
    void fieldingUsesUniversalFiveAxes() {
        List<Map<String, Object>> pool = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            pool.add(fieldingRow(200L + i, i));
        }
        for (String position : List.of("CF", "SS", "1B", "C")) {
            ClubhouseAbilityCalculator.DomainEval ev = ClubhouseAbilityCalculator.evaluateFielding(
                    fieldingRow(1L, 2), pool, 100.0, null, position);
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> axes = (List<Map<String, Object>>) ev.card().get("axes");
            assertEquals(5, axes.size(), position);
            assertFalse(axes.stream().anyMatch(a -> "dpPerGame".equals(a.get("key"))), position);
            assertTrue(axes.stream().anyMatch(a -> "fpct".equals(a.get("key"))), position);
            assertTrue(axes.stream().anyMatch(a -> "rangeFactor".equals(a.get("key"))), position);
        }
    }

    @Test
    @DisplayName("匹配百分比、橄榄型校准与分数锚点")
    void percentileCalibrateAndScore() {
        assertEquals(50, ClubhouseAbilityCalculator.percentile(List.of(1.0), 5.0, true));
        assertEquals(0, ClubhouseAbilityCalculator.percentile(List.of(), 5.0, true));
        assertEquals(50, ClubhouseAbilityCalculator.percentile(List.of(1.0, 2.0, 3.0), 2.0, true));
        assertEquals(100, ClubhouseAbilityCalculator.percentile(List.of(1.0, 2.0, 3.0), 1.0, false));

        List<Double> values = new ArrayList<>();
        for (int i = 0; i < 100; i++) {
            values.add((double) i);
        }
        double[] t = ClubhouseAbilityCalculator.calibrate(values);
        assertNotNull(t);
        assertEquals(4.95, t[0], 1e-9);
        assertEquals(19.8, t[1], 1e-9);
        assertEquals(98.01, t[6], 1e-9);

        double[] thresholds = {20, 30, 40, 50, 60, 70, 80};
        assertEquals(60, ClubhouseAbilityCalculator.score(0, thresholds));
        assertEquals(65, ClubhouseAbilityCalculator.score(20, thresholds));
        assertEquals(70, ClubhouseAbilityCalculator.score(30, thresholds));
        assertEquals(95, ClubhouseAbilityCalculator.score(80, thresholds));
        assertEquals(100, ClubhouseAbilityCalculator.score(100, thresholds));
        assertEquals("S", ClubhouseAbilityCalculator.grade(95));
        assertEquals("D", ClubhouseAbilityCalculator.grade(60));
    }

    @Test
    @DisplayName("场次级降权与有效样本：新比赛使旧场比赛权重乘 d，并向联盟中位收缩")
    void gameStepWeightsAndShrink() {
        long pid = 8L;
        List<ClubhouseAbilityStatRow> league = new ArrayList<>();
        long gid = 1;
        for (int p = 0; p < 10; p++) {
            ClubhouseAbilityStatRow r = baseRow(100L + p, gid, "2026-04-01");
            r.setPa(20.0);
            r.setAb(18.0);
            r.setH(5.0 + p * 0.1);
            r.setDoubles(1.0);
            r.setSb(1.0);
            r.setRbi(3.0);
            r.setBb(1.0);
            r.setHbp(1.0);
            league.add(r);
            gid++;
        }
        // 目标球员：两场比赛，较新场 0/2，较旧场 2/2；d=0.5 → avg=(0*1 + 2*0.5)/(2*1+2*0.5)=1/3
        ClubhouseAbilityStatRow old = baseRow(pid, 1000L, "2026-04-01");
        old.setPa(2.0);
        old.setAb(2.0);
        old.setH(2.0);
        ClubhouseAbilityStatRow recent = baseRow(pid, 1001L, "2026-04-02");
        recent.setPa(2.0);
        recent.setAb(2.0);
        recent.setH(0.0);
        league.add(old);
        league.add(recent);

        Map<String, Object> snapshot = ClubhouseAbilityCalculator.buildSnapshot(league, 2L, "BASEBALL", "2026-Q4");
        snapshot.put("kBatting", 10.0);
        snapshot.put("d", 0.5);

        List<ClubhouseAbilityStatRow> scope = List.of(old, recent);
        Map<String, Object> eval = ClubhouseAbilityCalculator.evaluatePlayer(pid, "BASEBALL", scope, "CF",
                snapshot, "花城联盟 · 生涯");
        Map<String, Object> battingCard = card(eval, "batting");
        @SuppressWarnings("unchecked")
        Map<String, Object> battingMeta = (Map<String, Object>) battingCard.get("meta");
        assertTrue(battingMeta.containsKey("rbiPa"));
        assertTrue(battingMeta.containsKey("sbPa"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> axes = (List<Map<String, Object>>) battingCard.get("axes");
        Map<String, Object> avgAxis = axes.stream().filter(a -> "avg".equals(a.get("key"))).findFirst().orElseThrow();
        assertEquals("0.333", avgAxis.get("value"));
        assertTrue((Double) battingCard.get("reliability") < 1.0);

        // 新增一场最新比赛 2/2：此前两场权重 ×0.5，加权 avg 变为 (2*1 + 0*0.5 + 2*0.25)/(2*1+1+0.5)=2.5/3.5
        ClubhouseAbilityStatRow newest = baseRow(pid, 1002L, "2026-04-03");
        newest.setPa(2.0);
        newest.setAb(2.0);
        newest.setH(2.0);
        List<ClubhouseAbilityStatRow> scope2 = List.of(old, recent, newest);
        Map<String, Object> eval2 = ClubhouseAbilityCalculator.evaluatePlayer(pid, "BASEBALL", scope2, "CF",
                snapshot, "花城联盟 · 生涯");
        Map<String, Object> battingCard2 = card(eval2, "batting");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> axes2 = (List<Map<String, Object>>) battingCard2.get("axes");
        Map<String, Object> avgAxis2 = axes2.stream().filter(a -> "avg".equals(a.get("key"))).findFirst().orElseThrow();
        assertEquals("0.714", avgAxis2.get("value"));
    }

    @Test
    @DisplayName("空评价返回打击/守备不可用骨架卡，整体 available=false")
    void emptyEvaluationContainsSkeletonCards() {
        Map<String, Object> ev = ClubhouseAbilityCalculator.emptyEvaluation("花城联盟 · 生涯");
        assertEquals(false, ev.get("available"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> cards = (List<Map<String, Object>>) ev.get("cards");
        assertEquals(2, cards.size());
        assertEquals("batting", cards.get(0).get("domain"));
        assertEquals(false, cards.get(0).get("available"));
        assertEquals("fielding", cards.get(1).get("domain"));
        assertEquals(false, cards.get(1).get("available"));
        @SuppressWarnings("unchecked")
        Map<String, Object> overall = (Map<String, Object>) ev.get("overall");
        assertEquals(null, overall.get("score"));
    }

    @Test
    @DisplayName("仅有保送无打数（AB=0, PA>0）的打击行不会在 avg 空值处 NPE")
    void walkOnlyBatterDoesNotThrowOnSnapshotAndEvaluation() {
        List<ClubhouseAbilityStatRow> rows = new ArrayList<>();
        long gid = 1;
        for (int i = 0; i < 8; i++) {
            ClubhouseAbilityStatRow r = baseRow(200L + i, gid++, "2026-04-01");
            r.setPa(3.0);
            r.setAb(2.0);
            r.setH(1.0);
            rows.add(r);
        }
        ClubhouseAbilityStatRow walkOnly = baseRow(300L, gid, "2026-04-02");
        walkOnly.setPa(1.0);
        walkOnly.setAb(0.0);
        walkOnly.setH(0.0);
        walkOnly.setBb(1.0);
        rows.add(walkOnly);

        Map<String, Object> snapshot = ClubhouseAbilityCalculator.buildSnapshot(rows, 2L, "BASEBALL", "2026-Q4");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> batting = (List<Map<String, Object>>) snapshot.get("batting");
        assertTrue(batting.stream().anyMatch(r -> Long.valueOf(300L).equals(r.get("playerId")) && r.get("avg") == null));

        Map<String, Object> eval = ClubhouseAbilityCalculator.evaluatePlayer(300L, "BASEBALL", List.of(walkOnly),
                null, snapshot, "花城联盟 · 生涯");
        assertEquals(true, eval.get("available"));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> card(Map<String, Object> eval, String domain) {
        List<Map<String, Object>> cards = (List<Map<String, Object>>) eval.get("cards");
        return cards.stream().filter(c -> domain.equals(c.get("domain"))).findFirst().orElseThrow();
    }

    private static ClubhouseAbilityStatRow baseRow(Long playerId, long gameId, String gameday) {
        ClubhouseAbilityStatRow r = new ClubhouseAbilityStatRow();
        r.setPlayerId(playerId);
        r.setGameId(gameId);
        r.setTeamId(1L);
        r.setEventId(1L);
        r.setLeagueId(2L);
        r.setGameday(gameday);
        r.setIsPitcher(0);
        return r;
    }

    private static Map<String, Object> fieldingRow(Long playerId, double factor) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("playerId", playerId);
        row.put("position", "CF、LF");
        row.put("gp", 10.0);
        row.put("decInn", 50.0);
        row.put("tc", 20.0 + factor);
        row.put("po", 10.0 + factor);
        row.put("a", 5.0);
        row.put("e", 1.0);
        row.put("dp", 0.0);
        row.put("fpct", (15.0 + factor) / (20.0 + factor));
        row.put("tcPerGame", (20.0 + factor) / 10.0);
        row.put("poPerGame", (10.0 + factor) / 10.0);
        row.put("aPerGame", 0.5);
        row.put("dpPerGame", 0.0);
        row.put("rangeFactor", (15.0 + factor) * 9.0 / 50.0);
        row.put("nEff", 40.0);
        return row;
    }
}
