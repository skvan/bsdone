package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.core.CurrentUserHolder;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseEvaluationServiceTest {
    @Mock
    private StatsService statsService;
    @Mock
    private ClubhouseScoreCalibrationService calibrationService;

    @InjectMocks
    private ClubhouseEvaluationService service;

    @Test
    @DisplayName("三张雷达各 6 轴，并输出全租户总体评分")
    void buildsSixAxisCardsAndOverall() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", bigCareerStats(), "CF");
        List<Map<String, Object>> cards = cards(evaluation);

        assertEquals(3, cards.size());
        assertEquals(List.of("AVG", "OBP", "SLG", "OPS", "RBI", "SB"),
                abbrs(card(cards, "batting")));
        assertEquals(List.of("FPCT", "TC/G", "PO/G", "A/G", "DP/G", "RF/9"),
                abbrs(card(cards, "fielding")));
        assertEquals(List.of("ERA", "WHIP", "K/9", "BB/9", "HR/9", "IP"),
                abbrs(card(cards, "pitching")));
        assertEquals(6, axes(card(cards, "batting")).size());
        assertEquals(6, axes(card(cards, "fielding")).size());
        assertEquals(6, axes(card(cards, "pitching")).size());

        assertEquals("全租户生涯", evaluation.get("comparison"));
        assertEquals(Map.of("batting", 10, "pitching", 3, "fielding", 6),
                evaluation.get("minSample"));
        Map<String, Object> battingCard = card(cards, "batting");
        assertEquals(2, battingCard.get("sampleSize"));
        assertEquals(60, battingCard.get("ownSample"));
        assertEquals("PA", battingCard.get("sampleUnit"));
        Map<String, Object> pitchingCard = card(cards, "pitching");
        assertEquals(2, pitchingCard.get("sampleSize"));
        assertEquals(20.0, pitchingCard.get("ownSample"));
        assertEquals("IP", pitchingCard.get("sampleUnit"));
        Map<String, Object> fieldingCard = card(cards, "fielding");
        assertEquals(2, fieldingCard.get("sampleSize"));
        assertEquals(40.0, fieldingCard.get("ownSample"));
        assertEquals("INN", fieldingCard.get("sampleUnit"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals(100, overall.get("score"));
        assertEquals("S", overall.get("grade"));
        assertEquals(1.0, overall.get("reliability"));
        assertEquals("样本充足", overall.get("confidenceLabel"));
        assertEquals("TWO_WAY", overall.get("role"));
        assertEquals(Map.of("batting", 0.4, "pitching", 0.4, "fielding", 0.2),
                overall.get("weights"));
        assertEquals(Map.of("batting", 60.0, "pitching", 20.0, "fielding", 40.0),
                overall.get("sampleSize"));
    }

    @Test
    @DisplayName("雷达池固定使用全租户生涯查询，并输出 wOBA/FIP 说明")
    void careerPoolsAreAllTenantAndExposeQualityMeta() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", bigCareerStats(), "CF");
        List<Map<String, Object>> cards = cards(evaluation);

        verifyAllTenantPools();
        Map<String, Object> battingMeta = meta(card(cards, "batting"));
        assertNotNull(battingMeta.get("woba"));
        assertEquals("参考 wOBA", card(cards, "batting").get("note"));
        Map<String, Object> pitchingMeta = meta(card(cards, "pitching"));
        assertNotNull(pitchingMeta.get("fip"));
        assertNotNull(pitchingMeta.get("fipConstant"));
        assertEquals("参考 FIP", card(cards, "pitching").get("note"));
    }

    @Test
    @DisplayName("评分与雷达对比池使用当前球队和赛事集合")
    void scopedPoolsUseSelectedRange() {
        List<Long> eventIds = List.of(11L, 12L);
        List<Long> teamIds = List.of(1L);
        when(statsService.getBattingLeaders(isNull(), eq(eventIds), isNull(), eq(teamIds), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq("BASEBALL"), eq(1), eq(500), eq("pa"), eq("desc"), eq(false)))
                .thenReturn(PageResult.of(bigBattingPool(), bigBattingPool().size()));
        when(statsService.getPitchingLeaders(isNull(), eq(eventIds), isNull(), eq(teamIds), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq("BASEBALL"), eq(1), eq(500), eq("ip"), eq("desc"), eq(false)))
                .thenReturn(PageResult.of(bigPitchingPool(), bigPitchingPool().size()));
        when(statsService.getFieldingLeaders(isNull(), eq(eventIds), isNull(), eq(teamIds), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq("BASEBALL"), eq(1), eq(500), eq("inn"), eq("desc")))
                .thenReturn(PageResult.of(bigFieldingPool(), bigFieldingPool().size()));

        Map<String, Object> evaluation = service.buildScoped(
                10L, "BASEBALL", bigCareerStats(), "CF", eventIds, teamIds, "花城联盟 · 全部赛事");

        assertEquals("花城联盟 · 全部赛事", evaluation.get("comparison"));
        verify(statsService).getBattingLeaders(isNull(), eq(eventIds), isNull(), eq(teamIds), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq("BASEBALL"), eq(1), eq(500), eq("pa"), eq("desc"), eq(false));
        verify(statsService).getPitchingLeaders(isNull(), eq(eventIds), isNull(), eq(teamIds), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq("BASEBALL"), eq(1), eq(500), eq("ip"), eq("desc"), eq(false));
        verify(statsService).getFieldingLeaders(isNull(), eq(eventIds), isNull(), eq(teamIds), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq("BASEBALL"), eq(1), eq(500), eq("inn"), eq("desc"));
    }

    @Test
    @DisplayName("小样本向 50 分收缩并按可靠性标注参考值")
    void shrinksSmallSampleTowardFifty() {
        Map<String, Object> self = battingRow(10L, "CF", 25, 20, 8, 2, 0, 2,
                4, 1, 0, 15, 5, 0);
        List<Map<String, Object>> pool = List.of(self,
                battingRow(11L, "CF", 25, 25, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0));
        Map<String, Object> career = careerStats(self, Map.of(), Map.of());
        stubBattingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");
        Map<String, Object> batting = card(cards(evaluation), "batting");

        assertEquals(true, batting.get("available"));
        assertEquals(94, batting.get("score"));
        assertEquals("A+", batting.get("grade"));
        assertEquals(0.5, batting.get("reliability"));
        assertEquals("参考值", batting.get("confidenceLabel"));
        assertEquals(2, batting.get("sampleSize"));
        assertEquals(25, batting.get("ownSample"));
        assertEquals("PA", batting.get("sampleUnit"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals(94, overall.get("score"));
        assertEquals(0.5, overall.get("reliability"));
        assertEquals("参考值", overall.get("confidenceLabel"));
        assertEquals("POSITION_PLAYER", overall.get("role"));
        assertEquals(Map.of("batting", 1.0), overall.get("weights"));
    }

    @Test
    @DisplayName("百分位为 0 的最差分项落在 60 分（D），评分不跌破 60")
    void worstPercentileScoresSixty() {
        Map<String, Object> self = battingRow(10L, "CF", 50, 40, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0);
        List<Map<String, Object>> pool = List.of(self,
                battingRow(11L, "CF", 25, 25, 2, 0, 0, 0, 0, 0, 0, 1, 1, 0));
        stubBattingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", careerStats(self, Map.of(), Map.of()), "CF");
        Map<String, Object> batting = card(cards(evaluation), "batting");

        assertEquals(1.0, batting.get("reliability"));
        assertEquals(60, batting.get("score"));
        assertEquals("D", batting.get("grade"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals(60, overall.get("score"));
        assertEquals("D", overall.get("grade"));
    }

    @Test
    @DisplayName("混合分项总体评分：最差打击与最佳守备按调整分 55/45 合成 64 分（D）")
    void overallCombinesWorstAndBestDomainScores() {
        Map<String, Object> batting = battingRow(10L, "CF", 50, 40, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0);
        Map<String, Object> fielding = fieldingRow(10L, "CF", 10, 40.0, 20, 18, 2, 4);
        stubBattingPool(List.of(batting,
                battingRow(11L, "CF", 25, 25, 2, 0, 0, 0, 0, 0, 0, 1, 1, 0)));
        stubFieldingPool(List.of(fielding,
                fieldingRow(11L, "CF", 10, 30.0, 10, 8, 5, 0)));

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", careerStats(batting, Map.of(), fielding), "CF");

        assertEquals(60, card(cards(evaluation), "batting").get("score"));
        assertEquals(100, card(cards(evaluation), "fielding").get("score"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals(64, overall.get("score"));
        assertEquals("D", overall.get("grade"));
    }

    @Test
    @DisplayName("60–100 分制等级边界：每 5 分一档，S 为 95–100")
    void gradeBoundariesUseSixtyToHundredScale() {
        assertEquals("D", ClubhouseEvaluationService.grade(60));
        assertEquals("D", ClubhouseEvaluationService.grade(64));
        assertEquals("C", ClubhouseEvaluationService.grade(65));
        assertEquals("C", ClubhouseEvaluationService.grade(69));
        assertEquals("C+", ClubhouseEvaluationService.grade(70));
        assertEquals("C+", ClubhouseEvaluationService.grade(74));
        assertEquals("B", ClubhouseEvaluationService.grade(75));
        assertEquals("B", ClubhouseEvaluationService.grade(79));
        assertEquals("B+", ClubhouseEvaluationService.grade(80));
        assertEquals("B+", ClubhouseEvaluationService.grade(84));
        assertEquals("A", ClubhouseEvaluationService.grade(85));
        assertEquals("A", ClubhouseEvaluationService.grade(89));
        assertEquals("A+", ClubhouseEvaluationService.grade(90));
        assertEquals("A+", ClubhouseEvaluationService.grade(94));
        assertEquals("S", ClubhouseEvaluationService.grade(95));
        assertEquals("S", ClubhouseEvaluationService.grade(100));
    }

    @Test
    @DisplayName("达到稳定门槛时可靠性为 1 并显示样本充足")
    void fullReliabilityShowsSufficientSample() {
        Map<String, Object> self = battingRow(10L, "CF", 50, 40, 16, 4, 0, 4,
                8, 1, 0, 30, 10, 0);
        List<Map<String, Object>> pool = List.of(self,
                battingRow(11L, "CF", 25, 25, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0));
        stubBattingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", careerStats(self, Map.of(), Map.of()), "CF");
        Map<String, Object> batting = card(cards(evaluation), "batting");

        assertEquals(100, batting.get("score"));
        assertEquals(1.0, batting.get("reliability"));
        assertEquals("样本充足", batting.get("confidenceLabel"));
        assertEquals(50, batting.get("ownSample"));
        assertEquals(2, batting.get("sampleSize"));
    }

    @Test
    @DisplayName("投手无打击样本时按投球 80%、守备 20% 计算总体")
    void pitcherWithoutBattingUsesEightyTwentyWeights() {
        stubPitchingPool(bigPitchingPool());
        stubFieldingPool(bigFieldingPool());
        Map<String, Object> career = careerStats(Map.of(), bigPitchingRow(), bigFieldingRow());

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "P");

        assertEquals(false, card(cards(evaluation), "batting").get("available"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals("PITCHER", overall.get("role"));
        assertEquals(Map.of("pitching", 0.8, "fielding", 0.2), overall.get("weights"));
        assertEquals(100, overall.get("score"));
        verifyBattingPoolNotFetched();
    }

    @Test
    @DisplayName("野手按打击 55%、守备 45% 合并总体")
    void positionPlayerUsesBattingFieldingWeights() {
        stubBattingPool(bigBattingPool());
        stubFieldingPool(bigFieldingPool());
        Map<String, Object> career = careerStats(bigBattingRow(), Map.of(), bigFieldingRow());

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");

        Map<String, Object> overall = overall(evaluation);
        assertEquals("POSITION_PLAYER", overall.get("role"));
        assertEquals(Map.of("batting", 0.55, "fielding", 0.45), overall.get("weights"));
        verifyPitchingPoolNotFetched();
    }

    @Test
    @DisplayName("低于原展示门槛的分项仍出评分且不再返回样本不足提示；非投手仍不返回投球卡")
    void belowDisplayThresholdStillScoresWithoutSampleInsufficientReason() {
        Map<String, Object> lowBatting = battingRow(10L, "CF", 5, 4, 1, 0, 0, 0,
                1, 0, 0, 0, 0, 0);
        Map<String, Object> lowPitching = pitchingRow(10L, 1.0, 2, 0, 1, 0, 1, 1.5);
        Map<String, Object> lowFielding = fieldingRow(10L, "CF", 1, 3.0, 3, 1, 1, 0);
        Map<String, Object> career = careerStats(lowBatting, lowPitching, lowFielding);
        stubBattingPool(List.of(lowBatting));
        stubFieldingPool(List.of(lowFielding));

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");
        List<Map<String, Object>> cards = cards(evaluation);

        assertEquals(2, cards.size());
        assertEquals(false, cards.stream().anyMatch(row -> "pitching".equals(row.get("domain"))));
        Map<String, Object> batting = card(cards, "batting");
        assertEquals(true, batting.get("available"));
        assertEquals(68, batting.get("score"));
        assertEquals("C", batting.get("grade"));
        assertNull(batting.get("reason"));
        Map<String, Object> fielding = card(cards, "fielding");
        assertEquals(true, fielding.get("available"));
        assertEquals(68, fielding.get("score"));
        assertNull(fielding.get("reason"));
        assertEquals(true, evaluation.get("available"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals(68, overall.get("score"));
        assertEquals("C", overall.get("grade"));
        assertEquals(0.1, overall.get("reliability"));
        assertEquals(Map.of("batting", 0.55, "fielding", 0.45), overall.get("weights"));
        verifyPitchingPoolNotFetched();
    }

    @Test
    @DisplayName("非投手生涯 4.2 局（4⅔）不足 5 局：不返回投球卡，按野手 55/45 计算")
    void nonPitcherWithFourPointTwoInningsIsExcluded() {
        stubBattingPool(bigBattingPool());
        stubFieldingPool(bigFieldingPool());
        Map<String, Object> career = careerStats(bigBattingRow(),
                pitchingRow(10L, 4.2, 6, 1, 4, 0, 8, 1.4), bigFieldingRow());

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");
        List<Map<String, Object>> cards = cards(evaluation);

        assertEquals(2, cards.size());
        assertTrue(cards.stream().noneMatch(row -> "pitching".equals(row.get("domain"))));
        Map<String, Object> overall = overall(evaluation);
        assertEquals("POSITION_PLAYER", overall.get("role"));
        assertEquals(Map.of("batting", 0.55, "fielding", 0.45), overall.get("weights"));
        assertEquals(0.0, ((Map<?, ?>) overall.get("sampleSize")).get("pitching"));
        verifyPitchingPoolNotFetched();
    }

    @Test
    @DisplayName("非投手生涯 5.0 局达标：返回投球卡，打击达 50 PA 时按二刀流 40/40/20")
    void nonPitcherWithFiveInningsIsIncluded() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());
        Map<String, Object> career = careerStats(bigBattingRow(),
                pitchingRow(10L, 5.0, 6, 1, 4, 0, 8, 1.4), bigFieldingRow());

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");
        Map<String, Object> pitching = card(cards(evaluation), "pitching");

        assertEquals(true, pitching.get("available"));
        assertEquals(5.0, pitching.get("ownSample"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals("TWO_WAY", overall.get("role"));
        assertEquals(Map.of("batting", 0.4, "pitching", 0.4, "fielding", 0.2),
                overall.get("weights"));
    }

    @Test
    @DisplayName("非投手 5 局但打击不足 50 PA：按投手 70/15/15，无打击时 80/20")
    void nonPitcherWithFiveInningsUsesPitcherWeights() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());
        Map<String, Object> lowPa = careerStats(
                battingRow(10L, "CF", 30, 24, 9, 2, 0, 2, 4, 1, 0, 15, 4, 0),
                pitchingRow(10L, 5.0, 6, 1, 4, 0, 8, 1.4), bigFieldingRow());

        Map<String, Object> overall = overall(
                service.buildCareer(10L, "BASEBALL", lowPa, "CF"));

        assertEquals("PITCHER", overall.get("role"));
        assertEquals(Map.of("pitching", 0.7, "fielding", 0.15, "batting", 0.15),
                overall.get("weights"));
    }

    @Test
    @DisplayName("主要守位为 P 但没有投球样本：仍返回不可用的投球卡并计为投手")
    void primaryPitcherWithoutPitchingSampleStillReturnsCard() {
        stubBattingPool(bigBattingPool());
        stubFieldingPool(bigFieldingPool());
        Map<String, Object> career = careerStats(bigBattingRow(), Map.of(), bigFieldingRow());

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "p");
        List<Map<String, Object>> cards = cards(evaluation);

        assertEquals(3, cards.size());
        Map<String, Object> pitching = card(cards, "pitching");
        assertEquals(false, pitching.get("available"));
        assertEquals("暂无投球数据", pitching.get("reason"));
        Map<String, Object> overall = overall(evaluation);
        assertEquals("PITCHER", overall.get("role"));
        assertEquals(Map.of("batting", 0.5, "fielding", 0.5), overall.get("weights"));
        verifyPitchingPoolNotFetched();
    }

    @Test
    @DisplayName("守位组不足 5 人时回退全体并标注未按守位分组")
    void fallsBackToAllFieldersWhenPositionGroupIsSmall() {
        List<Map<String, Object>> pool = new ArrayList<>();
        pool.add(fieldingRow(10L, "SS", 10, 40.0, 20, 18, 2, 4));
        pool.add(fieldingRow(11L, "2B", 8, 30.0, 28, 4, 0, 1));
        pool.add(fieldingRow(12L, "CF", 8, 30.0, 12, 10, 2, 1));
        pool.add(fieldingRow(13L, "LF", 8, 26.0, 10, 8, 2, 1));
        pool.add(fieldingRow(14L, "RF", 8, 24.0, 8, 6, 2, 0));
        pool.add(fieldingRow(15L, "OF", 8, 22.0, 6, 5, 2, 0));
        pool.add(fieldingRow(16L, "CF", 8, 20.0, 5, 4, 2, 0));
        Map<String, Object> career = careerStats(Map.of(), Map.of(),
                fieldingRow(10L, "SS", 10, 40.0, 20, 18, 2, 4));
        stubFieldingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "SS");
        Map<String, Object> fielding = card(cards(evaluation), "fielding");

        assertEquals(true, fielding.get("available"));
        assertEquals("未按守位分组", fielding.get("note"));
    }

    @Test
    @DisplayName("守位组达到 5 人时只用组内百分位，不受其他守位影响")
    void comparesWithinPositionGroupWhenEnoughPeers() {
        List<Map<String, Object>> pool = new ArrayList<>();
        pool.add(fieldingRow(10L, "CF", 10, 40.0, 20, 18, 2, 4));
        pool.add(fieldingRow(11L, "LF", 8, 30.0, 12, 10, 2, 1));
        pool.add(fieldingRow(12L, "RF", 8, 28.0, 11, 9, 2, 1));
        pool.add(fieldingRow(13L, "CF", 8, 26.0, 9, 7, 2, 1));
        pool.add(fieldingRow(14L, "OF", 8, 24.0, 7, 6, 2, 0));
        pool.add(fieldingRow(15L, "SS", 10, 40.0, 30, 10, 0, 5));
        pool.add(fieldingRow(16L, "2B", 10, 40.0, 28, 8, 0, 4));
        Map<String, Object> career = careerStats(Map.of(), Map.of(),
                fieldingRow(10L, "CF", 10, 40.0, 20, 18, 2, 4));
        stubFieldingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");
        Map<String, Object> fielding = card(cards(evaluation), "fielding");

        assertNull(fielding.get("note"));
        assertEquals(100, axes(fielding).get(0).get("percentile"));
        assertEquals(100, axes(fielding).get(5).get("percentile"));
    }

    @Test
    @DisplayName("本人不在 500 人池中时用生涯统计补齐本人行")
    void fallsBackToCareerStatsWhenSelfIsOutsidePool() {
        List<Map<String, Object>> batting = List.of(
                battingRow(11L, "CF", 40, 30, 6, 1, 0, 0, 2, 0, 0, 8, 1, 0),
                battingRow(12L, "CF", 30, 25, 4, 0, 0, 0, 1, 0, 0, 5, 0, 0));
        List<Map<String, Object>> pitching = List.of(
                pitchingRow(11L, 10.0, 6, 1, 4, 0, 8, 1.4),
                pitchingRow(12L, 8.0, 6, 1, 4, 0, 6, 1.6));
        List<Map<String, Object>> fielding = List.of(
                fieldingRow(11L, "CF", 8, 30.0, 15, 13, 3, 2),
                fieldingRow(12L, "CF", 6, 20.0, 10, 8, 2, 1));
        stubCareerPools(batting, pitching, fielding);

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", bigCareerStats(), "CF");
        List<Map<String, Object>> cards = cards(evaluation);
        Map<String, Object> battingCard = card(cards, "batting");

        assertEquals(true, battingCard.get("available"));
        assertEquals("0.36", axes(battingCard).get(0).get("value"));
        assertEquals(100, axes(battingCard).get(1).get("percentile"));
        assertNotNull(overall(evaluation).get("score"));
        assertEquals("TWO_WAY", overall(evaluation).get("role"));
    }

    @Test
    @DisplayName("多守位行（CF、LF）只要含目标组守位就参与同组比较")
    void multiPositionPeerJoinsTargetGroup() {
        List<Map<String, Object>> pool = new ArrayList<>();
        pool.add(fieldingRow(10L, "CF", 10, 40.0, 20, 18, 2, 4));
        pool.add(fieldingRow(11L, "CF、LF", 8, 30.0, 9, 8, 1, 1));
        pool.add(fieldingRow(12L, "RF", 8, 30.0, 8, 7, 1, 1));
        pool.add(fieldingRow(13L, "LF", 8, 28.0, 7, 6, 1, 1));
        pool.add(fieldingRow(14L, "OF", 8, 24.0, 6, 5, 1, 0));
        pool.add(fieldingRow(15L, "SS", 10, 40.0, 30, 10, 0, 5));
        Map<String, Object> career = careerStats(Map.of(), Map.of(),
                fieldingRow(10L, "CF", 10, 40.0, 20, 18, 2, 4));
        stubFieldingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(10L, "BASEBALL", career, "CF");
        Map<String, Object> fielding = card(cards(evaluation), "fielding");

        assertNull(fielding.get("note"));
        assertEquals(5, fielding.get("sampleSize"));
        assertEquals(100, axes(fielding).get(0).get("percentile"));
        assertEquals(100, axes(fielding).get(5).get("percentile"));
    }

    @Test
    @DisplayName("分项权重生效：各轴百分位不同时按 50/20/15/10/5 加权")
    void qualityScoreUsesDeclaredAxisWeights() {
        Map<String, Object> self = weightedBattingRow(
                10L, 60, 10, 10, 10, 8, ".100", ".500", 10);
        List<Map<String, Object>> pool = List.of(self,
                weightedBattingRow(11L, 20, 10, 0, 5, 1, ".500", ".300", 30),
                weightedBattingRow(12L, 20, 10, 0, 4, 5, ".400", ".600", 20),
                weightedBattingRow(13L, 20, 10, 0, 3, 3, ".300", ".200", 5),
                weightedBattingRow(14L, 20, 10, 0, 2, 2, ".200", ".400", 15));
        stubBattingPool(pool);

        Map<String, Object> evaluation = service.buildCareer(
                10L, "BASEBALL", careerStats(self, Map.of(), Map.of()), "CF");
        Map<String, Object> batting = card(cards(evaluation), "batting");

        assertEquals(0, axes(batting).get(1).get("percentile"));
        assertEquals(75, axes(batting).get(2).get("percentile"));
        assertEquals(25, axes(batting).get(4).get("percentile"));
        assertEquals(100, axes(batting).get(5).get("percentile"));
        assertEquals(89, batting.get("score"));
        assertEquals("A", batting.get("grade"));
        assertEquals(89, overall(evaluation).get("score"));
    }

    @Test
    @DisplayName("overall 可靠性按角色权重合并各分项自有样本")
    void overallReliabilityUsesRoleWeights() {
        Map<String, Object> self = battingRow(10L, "CF", 25, 20, 8, 2, 0, 2,
                4, 1, 0, 15, 5, 0);
        List<Map<String, Object>> battingPool = List.of(self,
                battingRow(11L, "CF", 25, 25, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0));
        stubBattingPool(battingPool);
        stubFieldingPool(List.of());
        Map<String, Object> career = careerStats(self, Map.of(),
                fieldingRow(10L, "CF", 10, 30.0, 20, 18, 2, 4));

        Map<String, Object> overall = overall(
                service.buildCareer(10L, "BASEBALL", career, "CF"));

        assertEquals("POSITION_PLAYER", overall.get("role"));
        assertEquals(Map.of("batting", 0.55, "fielding", 0.45), overall.get("weights"));
        assertEquals(84, overall.get("score"));
        assertEquals(0.73, overall.get("reliability"));
    }

    @Test
    @DisplayName("主守位 P 的打击 PA 与投球 IP 均达门槛时按二刀流 40/40/20")
    void twoWayRequiresBothThresholds() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());
        Map<String, Object> career = careerStats(
                battingRow(10L, "P", 50, 40, 16, 4, 0, 4, 8, 1, 0, 30, 10, 0),
                pitchingRow(10L, 15.0, 6, 1, 4, 0, 8, 1.4),
                bigFieldingRow());

        Map<String, Object> overall = overall(
                service.buildCareer(10L, "BASEBALL", career, "P"));

        assertEquals("TWO_WAY", overall.get("role"));
        assertEquals(Map.of("batting", 0.4, "pitching", 0.4, "fielding", 0.2),
                overall.get("weights"));
    }

    @Test
    @DisplayName("投手有打击但未达二刀流门槛时按投球 70%、守备 15%、打击 15%")
    void pitcherWithBattingBelowTwoWayThresholdUsesSeventyFifteenFifteen() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());
        Map<String, Object> lowPa = careerStats(
                battingRow(10L, "P", 30, 24, 9, 2, 0, 2, 4, 1, 0, 15, 4, 0),
                bigPitchingRow(), bigFieldingRow());
        Map<String, Object> lowIp = careerStats(
                bigBattingRow(), pitchingRow(10L, 10.0, 6, 1, 4, 0, 8, 1.4), bigFieldingRow());

        Map<String, Object> lowPaOverall = overall(
                service.buildCareer(10L, "BASEBALL", lowPa, "P"));
        Map<String, Object> lowIpOverall = overall(
                service.buildCareer(10L, "BASEBALL", lowIp, "P"));

        for (Map<String, Object> overall : List.of(lowPaOverall, lowIpOverall)) {
            assertEquals("PITCHER", overall.get("role"));
            assertEquals(Map.of("pitching", 0.7, "fielding", 0.15, "batting", 0.15),
                    overall.get("weights"));
        }
    }

    @Test
    @DisplayName("gameMode 透传到对比池查询（SOFTBALL 不混棒球）")
    void passesGameModeToPoolQueries() {
        stubPools("SOFTBALL", bigBattingPool(), bigPitchingPool(), bigFieldingPool());

        Map<String, Object> evaluation = service.buildCareer(
                10L, "Softball", bigCareerStats(), "CF");

        assertEquals("全租户生涯", evaluation.get("comparison"));
        verifyPools("SOFTBALL");
    }

    @Test
    @DisplayName("旧 build 调用兼容为全租户生涯口径")
    void legacyBuildDelegatesToCareer() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());

        Map<String, Object> evaluation = service.build(10L, 1L, 2L, "BASEBALL", bigCareerStats());

        assertEquals("全租户生涯", evaluation.get("comparison"));
        assertEquals(3, cards(evaluation).size());
        assertNotNull(overall(evaluation).get("score"));
        verifyAllTenantPools();
    }

    @Test
    @DisplayName("季度校准分布：按分项与总体收集全部可评分球员的调整分")
    void calibrationDistributionsCollectAllDomainAndOverallScores() {
        stubCareerPools(bigBattingPool(), bigPitchingPool(), bigFieldingPool());

        Map<String, List<Double>> distributions = service.calibrationDistributions("BASEBALL");

        assertEquals(4, distributions.size());
        for (String domain : List.of("batting", "pitching", "fielding", "overall")) {
            List<Double> values = distributions.get(domain);
            assertEquals(2, values.size(), domain);
            assertTrue(values.stream().allMatch(value -> value >= 0.0 && value <= 100.0), domain);
        }
        assertTrue(distributions.get("batting").contains(100.0), String.valueOf(distributions.get("batting")));
        assertTrue(distributions.get("batting").contains(10.0), String.valueOf(distributions.get("batting")));
    }

    @Test
    @DisplayName("评分读取当前租户的校准阈值：自定义阈值会改变分项与总体展示分")
    void storedCalibrationThresholdsDriveScoresForCurrentTenant() {
        Map<String, Object> lowBatting = battingRow(10L, "CF", 5, 4, 1, 0, 0, 0,
                1, 0, 0, 0, 0, 0);
        stubBattingPool(List.of(lowBatting));
        Map<String, double[]> custom = new LinkedHashMap<>();
        for (String domain : ClubhouseScoreCalibrationService.DOMAINS) {
            custom.put(domain, new double[]{10, 20, 30, 40, 50, 60, 70});
        }
        when(calibrationService.thresholds(9L, "BASEBALL")).thenReturn(custom);
        CurrentUserHolder.set(1L, 9L);
        try {
            Map<String, Object> evaluation = service.buildScoped(
                    10L, "BASEBALL", careerStats(lowBatting, Map.of(), Map.of()), "CF",
                    List.of(), List.of(), "全租户生涯");
            // 低样本且对比池为空 → 调整分 50；默认阈值约 68 分，自定义阈值 50 为 C 段下界 → 85 分
            assertEquals(85, card(cards(evaluation), "batting").get("score"));
            assertEquals(85, overall(evaluation).get("score"));
            verify(calibrationService).thresholds(9L, "BASEBALL");
        } finally {
            CurrentUserHolder.clear();
        }
    }

    @Test
    @DisplayName("百分位支持并列、反向指标和单样本")
    void percentileHandlesTiesReverseAndSingleSample() {
        assertEquals(100, ClubhouseEvaluationService.percentile(List.of(1.0, 2.0, 3.0), 3.0, true));
        assertEquals(0, ClubhouseEvaluationService.percentile(List.of(1.0, 2.0, 3.0), 1.0, true));
        assertEquals(100, ClubhouseEvaluationService.percentile(List.of(1.0, 2.0, 3.0), 1.0, false));
        assertEquals(50, ClubhouseEvaluationService.percentile(List.of(1.0, 2.0, 2.0, 3.0), 2.0, true));
        assertEquals(50, ClubhouseEvaluationService.percentile(List.of(2.0), 2.0, true));
        assertEquals(0, ClubhouseEvaluationService.percentile(List.of(), 2.0, true));
    }

    private void stubCareerPools(List<Map<String, Object>> batting,
            List<Map<String, Object>> pitching, List<Map<String, Object>> fielding) {
        stubPools("BASEBALL", batting, pitching, fielding);
    }

    private void stubPools(String mode, List<Map<String, Object>> batting,
            List<Map<String, Object>> pitching, List<Map<String, Object>> fielding) {
        stubBattingPool(mode, batting);
        stubPitchingPool(mode, pitching);
        stubFieldingPool(mode, fielding);
    }

    private void stubBattingPool(List<Map<String, Object>> batting) {
        stubBattingPool("BASEBALL", batting);
    }

    private void stubBattingPool(String mode, List<Map<String, Object>> batting) {
        when(statsService.getBattingLeaders(isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(mode), eq(1), eq(500), eq("pa"), eq("desc"),
                eq(false))).thenReturn(PageResult.of(batting, batting.size()));
    }

    private void stubPitchingPool(List<Map<String, Object>> pitching) {
        stubPitchingPool("BASEBALL", pitching);
    }

    private void stubPitchingPool(String mode, List<Map<String, Object>> pitching) {
        when(statsService.getPitchingLeaders(isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(mode), eq(1), eq(500), eq("ip"), eq("desc"),
                eq(false))).thenReturn(PageResult.of(pitching, pitching.size()));
    }

    private void stubFieldingPool(List<Map<String, Object>> fielding) {
        stubFieldingPool("BASEBALL", fielding);
    }

    private void stubFieldingPool(String mode, List<Map<String, Object>> fielding) {
        when(statsService.getFieldingLeaders(isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(mode), eq(1), eq(500), eq("inn"), eq("desc")))
                .thenReturn(PageResult.of(fielding, fielding.size()));
    }

    private void verifyAllTenantPools() {
        verifyPools("BASEBALL");
    }

    private void verifyPools(String mode) {
        verify(statsService).getBattingLeaders(isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(mode), eq(1), eq(500), eq("pa"), eq("desc"),
                eq(false));
        verify(statsService).getPitchingLeaders(isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(mode), eq(1), eq(500), eq("ip"), eq("desc"),
                eq(false));
        verify(statsService).getFieldingLeaders(isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(mode), eq(1), eq(500), eq("inn"), eq("desc"));
    }

    private void verifyBattingPoolNotFetched() {
        verify(statsService, never()).getBattingLeaders(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), anyInt(), anyInt(), any(), any(), anyBoolean());
    }

    private void verifyPitchingPoolNotFetched() {
        verify(statsService, never()).getPitchingLeaders(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), anyInt(), anyInt(), any(), any(), anyBoolean());
    }

    private List<Map<String, Object>> bigBattingPool() {
        return List.of(bigBattingRow(),
                battingRow(11L, "CF", 40, 30, 6, 1, 0, 0, 2, 0, 0, 8, 1, 0));
    }

    private List<Map<String, Object>> bigPitchingPool() {
        return List.of(bigPitchingRow(),
                pitchingRow(11L, 10.0, 6, 1, 4, 0, 8, 1.4));
    }

    private List<Map<String, Object>> bigFieldingPool() {
        return List.of(bigFieldingRow(),
                fieldingRow(11L, "CF", 8, 30.0, 15, 13, 3, 2));
    }

    private Map<String, Object> bigBattingRow() {
        return battingRow(10L, "CF", 60, 50, 18, 5, 1, 2, 8, 1, 1, 30, 8, 1);
    }

    private Map<String, Object> bigPitchingRow() {
        return pitchingRow(10L, 20.0, 8, 2, 6, 1, 18, 1.2);
    }

    private Map<String, Object> bigFieldingRow() {
        return fieldingRow(10L, "CF", 10, 40.0, 20, 18, 2, 4);
    }

    private Map<String, Object> bigCareerStats() {
        return careerStats(bigBattingRow(), bigPitchingRow(), bigFieldingRow());
    }

    private Map<String, Object> careerStats(Map<String, Object> batting,
            Map<String, Object> pitching, Map<String, Object> fielding) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("batting", batting);
        out.put("pitching", pitching);
        out.put("fielding", fielding);
        return out;
    }

    private Map<String, Object> battingRow(Long playerId, String position, int pa, int ab, int h,
            int doubles, int triples, int hr, int bb, int hbp, int sf, int rbi, int sb, int cs) {
        int singles = Math.max(0, h - doubles - triples - hr);
        int totalBases = singles + doubles * 2 + triples * 3 + hr * 4;
        double avg = ab > 0 ? (double) h / ab : 0.0;
        double obp = obpDenominator(ab, bb, hbp, sf) > 0
                ? (double) (h + bb + hbp) / obpDenominator(ab, bb, hbp, sf) : 0.0;
        double slg = ab > 0 ? (double) totalBases / ab : 0.0;
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("playerId", playerId);
        row.put("position", position);
        row.put("pa", pa);
        row.put("ab", ab);
        row.put("h", h);
        row.put("rbi", rbi);
        row.put("sb", sb);
        row.put("cs", cs);
        row.put("singles", singles);
        row.put("doubles", doubles);
        row.put("triples", triples);
        row.put("hr", hr);
        row.put("insideParkHr", 0);
        row.put("bb", bb);
        row.put("hbp", hbp);
        row.put("sf", sf);
        row.put("ibb", 0);
        row.put("tb", totalBases);
        row.put("avg", format3(avg));
        row.put("obp", format3(obp));
        row.put("slg", format3(slg));
        row.put("ops", format3(obp + slg));
        return row;
    }

    private int obpDenominator(int ab, int bb, int hbp, int sf) {
        return ab + bb + hbp + sf;
    }

    /** 显式指定 OBP/SLG 的打击行，用于让各轴百分位互不相同以验证权重。 */
    private Map<String, Object> weightedBattingRow(Long playerId, int pa, int ab, int bb,
            int singles, int sb, String obp, String slg, int rbi) {
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("playerId", playerId);
        row.put("position", "CF");
        row.put("pa", pa);
        row.put("ab", ab);
        row.put("h", singles);
        row.put("bb", bb);
        row.put("hbp", 0);
        row.put("sf", 0);
        row.put("ibb", 0);
        row.put("singles", singles);
        row.put("doubles", 0);
        row.put("triples", 0);
        row.put("hr", 0);
        row.put("insideParkHr", 0);
        row.put("sb", sb);
        row.put("cs", 0);
        row.put("obp", obp);
        row.put("slg", slg);
        row.put("ops", format3(Double.parseDouble(obp) + Double.parseDouble(slg)));
        row.put("rbi", rbi);
        return row;
    }

    private Map<String, Object> pitchingRow(Long playerId, double ip, int er, int hr,
            int walks, int hitByPitch, int strikeouts, double whip) {
        double decimalInnings = StatsFormatUtilTestSupport.decimalInnings(ip);
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("playerId", playerId);
        row.put("ip", ip);
        row.put("er", er);
        row.put("pitchHr", hr);
        row.put("pitchInsideParkHr", 0);
        row.put("pitchBb", walks);
        row.put("pitchHbp", hitByPitch);
        row.put("pitchSo", strikeouts);
        row.put("pitchH", Math.max(0, (int) Math.round(whip * decimalInnings) - walks));
        row.put("era", format2(decimalInnings > 0 ? 9.0 * er / decimalInnings : 0.0));
        row.put("whip", format2(whip));
        return row;
    }

    private Map<String, Object> fieldingRow(Long playerId, String position, int gp, double inn,
            int po, int assists, int errors, int dp) {
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("playerId", playerId);
        row.put("position", position);
        row.put("gp", gp);
        row.put("inn", inn);
        row.put("tc", po + assists + errors);
        row.put("po", po);
        row.put("a", assists);
        row.put("e", errors);
        row.put("dp", dp);
        return row;
    }

    private static String format3(double value) {
        return String.format("%.3f", value).replaceAll("0+$", "").replaceAll("\\.$", "");
    }

    private static String format2(double value) {
        return String.format("%.2f", value);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> cards(Map<String, Object> evaluation) {
        return (List<Map<String, Object>>) evaluation.get("cards");
    }

    private Map<String, Object> card(List<Map<String, Object>> cards, String domain) {
        return cards.stream()
                .filter(row -> domain.equals(row.get("domain")))
                .findFirst()
                .orElseThrow();
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> axes(Map<String, Object> card) {
        return (List<Map<String, Object>>) card.get("axes");
    }

    private List<Object> abbrs(Map<String, Object> card) {
        return axes(card).stream().map(axis -> axis.get("abbr")).toList();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> overall(Map<String, Object> evaluation) {
        return (Map<String, Object>) evaluation.get("overall");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> meta(Map<String, Object> card) {
        Object raw = card.get("meta");
        return raw instanceof Map<?, ?> ? (Map<String, Object>) raw : Map.of();
    }

    /** 测试内独立换算棒球记法局数，避免与生产代码共用实现。 */
    private static final class StatsFormatUtilTestSupport {
        private static double decimalInnings(double ip) {
            int whole = (int) Math.floor(ip);
            int outs = Math.round((float) ((ip - whole) * 10.0));
            return whole + outs / 3.0;
        }
    }
}
