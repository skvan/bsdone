package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.mapper.ClubhouseAbilityMapper;
import com.bsball.model.dto.ClubhouseAbilityStatRow;
import com.bsball.utils.StatsFormatUtil;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 个人驾驶舱「总体评价」新口径入口：个人能力评估，不是实时排名。
 * <p>评分对比基准按「联盟 + 运动类型」季度快照冻结；球员统计取本人当前范围的比赛行，
 * 按比赛场次 d 次幂降权后与冻结快照对比。因此只有本人新比赛/统计修订才改变本人评分，
 * 其他球员的比赛不会改变你的评分。公开方法签名保持与旧实现兼容，调用方无需修改。</p>
 */
@Service
@RequiredArgsConstructor
public class ClubhouseEvaluationService {
    private static final String COMPARISON = "全租户生涯";

    /**
     * 赛事荣誉批量评分结果（仅本次赛事范围）：综合评分、等级、可靠性与角色；
     * {@code battingScore/fieldingScore} 为个人主场评价中本次赛事的打击/守备领域卡片分（无该领域数据或未给分时为 null）；
     * {@code weightedStats} 为各领域权重最高的展示指标（wOBA/OBP/SLG/RBI/PA/SB/PA、FIP/K9/BB9/WHIP、FPCT/TC/G/PO/G/A/G/RF9，
     * 已格式化为展示字符串，无该领域数据时缺省）。
     */
    public record EventOverallScore(Integer score, String grade, Double reliability, String role,
            Integer battingScore, Integer fieldingScore, Map<String, Object> weightedStats) {
        public EventOverallScore(Integer score, String grade) {
            this(score, grade, null, null, null, null, Map.of());
        }

        public EventOverallScore(Integer score, String grade, Double reliability) {
            this(score, grade, reliability, null, null, null, Map.of());
        }

        public EventOverallScore(Integer score, String grade, Double reliability, String role) {
            this(score, grade, reliability, role, null, null, Map.of());
        }

        public EventOverallScore(Integer score, String grade, Double reliability, String role,
                Integer battingScore, Integer fieldingScore) {
            this(score, grade, reliability, role, battingScore, fieldingScore, Map.of());
        }
    }

    private final ClubhouseAbilityMapper abilityMapper;
    private final ClubhouseAbilitySnapshotService snapshotService;

    /**
     * 构建全生涯评价（兼容旧调用口径）。
     */
    public Map<String, Object> buildCareer(Long playerId, String gameMode,
            Map<String, Object> careerStats, String primaryPosition) {
        return buildScoped(playerId, gameMode, careerStats, primaryPosition,
                List.of(), List.of(), COMPARISON);
    }

    /**
     * 构建当前筛选范围评价。签名保持旧实现兼容：eventIds/teamIds 决定本人统计范围；
     * 对比基准按联盟桶季度快照读取。
     */
    public Map<String, Object> buildScoped(Long playerId, String gameMode,
            Map<String, Object> scopeStats, String primaryPosition, List<Long> eventIds,
            List<Long> teamIds, String comparison) {
        if (playerId == null) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        String mode = ClubhouseAbilitySnapshotService.normalizeMode(gameMode);
        Long tenantId = CurrentUserHolder.getTenantId();
        if (tenantId == null) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        Long teamId = teamIds == null || teamIds.isEmpty() ? null : teamIds.get(0);
        List<Long> scopeEventIds = eventIds == null || eventIds.isEmpty() ? null : eventIds;
        List<ClubhouseAbilityStatRow> rows = abilityMapper.selectStatRows(
                tenantId, mode, playerId, teamId, scopeEventIds, null);
        if (rows.isEmpty()) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        Long leagueKey = latestLeagueKey(rows);
        Map<String, Object> snapshot = snapshotService.getOrCreateSnapshot(tenantId, mode, leagueKey);
        if (snapshot == null) {
            return ClubhouseAbilityCalculator.emptyEvaluation(comparison);
        }
        return ClubhouseAbilityCalculator.evaluatePlayer(playerId, mode, rows, primaryPosition, snapshot, comparison);
    }

    /**
     * 赛事荣誉（最佳阵容/MVP/金手套/银棒奖）：按「仅本次赛事」范围批量评估全部球员的个人主场评分。
     * 与个人主页筛选该赛事同口径：本人统计行仅取本赛事，对比基准按赛事所属联盟桶季度快照；
     * 一次 IN 查询加载全部球员行后按球员分组复用评分公式，避免逐人查询。
     *
     * @return playerId → 综合评分、等级、可靠性、角色及打击/守备领域分；无统计行、快照缺失或无法评分（score 为空）的球员不返回
     */
    public Map<Long, EventOverallScore> evaluateEventOverallScores(Long tenantId, Long eventId, Long leagueId,
            String gameMode) {
        if (tenantId == null || eventId == null) {
            return Map.of();
        }
        String mode = ClubhouseAbilitySnapshotService.normalizeMode(gameMode);
        List<ClubhouseAbilityStatRow> rows = this.abilityMapper.selectStatRows(
                tenantId, mode, null, null, List.of(eventId), null);
        if (rows == null || rows.isEmpty()) {
            return Map.of();
        }
        Map<String, Object> snapshot = this.snapshotService.getOrCreateSnapshot(tenantId, mode, leagueId);
        if (snapshot == null) {
            return Map.of();
        }
        Map<Long, List<ClubhouseAbilityStatRow>> byPlayer = new LinkedHashMap<>();
        for (ClubhouseAbilityStatRow row : rows) {
            if (row != null && row.getPlayerId() != null) {
                byPlayer.computeIfAbsent(row.getPlayerId(), id -> new ArrayList<>()).add(row);
            }
        }
        Map<Long, EventOverallScore> scores = new LinkedHashMap<>();
        for (Map.Entry<Long, List<ClubhouseAbilityStatRow>> entry : byPlayer.entrySet()) {
            List<ClubhouseAbilityStatRow> playerRows = entry.getValue();
            String primaryPosition = ClubhouseAbilityCalculator.primaryPositionOf(playerRows);
            Map<String, Object> evaluation = ClubhouseAbilityCalculator.evaluatePlayer(entry.getKey(), mode,
                    playerRows, primaryPosition, snapshot, COMPARISON);
            EventOverallScore score = overallScoreOf(evaluation);
            if (score != null) {
                scores.put(entry.getKey(), score);
            }
        }
        return scores;
    }

    private static EventOverallScore overallScoreOf(Map<String, Object> evaluation) {
        if (evaluation == null || !(evaluation.get("overall") instanceof Map<?, ?> overall)
                || !(overall.get("score") instanceof Number value)) {
            return null;
        }
        String grade = overall.get("grade") == null ? null : String.valueOf(overall.get("grade"));
        Double reliability = overall.get("reliability") instanceof Number rel
                ? Double.valueOf(rel.doubleValue()) : null;
        String role = overall.get("role") == null ? null : String.valueOf(overall.get("role"));
        Map<String, Integer> domainScores = domainScoresOf(evaluation.get("cards"));
        return new EventOverallScore(Integer.valueOf(value.intValue()), grade, reliability, role,
                domainScores.get("batting"), domainScores.get("fielding"),
                weightedStatsOf(evaluation.get("cards")));
    }

    /** 从个人主场评价的领域卡片提取打击/守备分（按卡片 domain 索引；不可用卡片无 score 则跳过）。 */
    private static Map<String, Integer> domainScoresOf(Object rawCards) {
        if (!(rawCards instanceof List<?> cards)) {
            return Map.of();
        }
        Map<String, Integer> scores = new LinkedHashMap<>();
        for (Object item : cards) {
            if (!(item instanceof Map<?, ?> card)) {
                continue;
            }
            Object domain = card.get("domain");
            Object score = card.get("score");
            if (domain != null && score instanceof Number number) {
                scores.put(String.valueOf(domain), Integer.valueOf(number.intValue()));
            }
        }
        return scores;
    }

    /** 从领域卡片提取各领域权重最高的展示指标（axes 已格式化值 + meta 参考值补齐），供荣誉页展示高权重数据详情。 */
    private static Map<String, Object> weightedStatsOf(Object rawCards) {
        if (!(rawCards instanceof List<?> cards)) {
            return Map.of();
        }
        Map<String, Object> out = new LinkedHashMap<>();
        for (Object item : cards) {
            if (!(item instanceof Map<?, ?> card)) {
                continue;
            }
            String domain = card.get("domain") == null ? "" : String.valueOf(card.get("domain"));
            Map<String, Object> axes = axisValuesOf(card.get("axes"));
            Map<?, ?> meta = card.get("meta") instanceof Map<?, ?> map ? map : Map.of();
            switch (domain) {
                case "batting" -> {
                    putFormatted(out, "woba", meta.get("woba"), 3);
                    putAllFormatted(out, axes, "obp", "slg");
                    putFormatted(out, "rbiPa", meta.get("rbiPa"), 3);
                    putFormatted(out, "sbPa", meta.get("sbPa"), 3);
                }
                case "pitching" -> {
                    putFormatted(out, "fip", meta.get("fip"), 2);
                    putAllFormatted(out, axes, "k9", "bb9", "whip");
                }
                case "fielding" -> putAllFormatted(out, axes, "fpct", "tcPerGame", "poPerGame",
                        "aPerGame", "rangeFactor");
                default -> {
                    // 未知领域跳过
                }
            }
        }
        return out;
    }

    private static Map<String, Object> axisValuesOf(Object rawAxes) {
        if (!(rawAxes instanceof List<?> axes)) {
            return Map.of();
        }
        Map<String, Object> values = new LinkedHashMap<>();
        for (Object item : axes) {
            if (item instanceof Map<?, ?> axis && axis.get("key") != null && axis.get("value") != null) {
                values.put(String.valueOf(axis.get("key")), axis.get("value"));
            }
        }
        return values;
    }

    private static void putAllFormatted(Map<String, Object> out, Map<?, ?> source, String... keys) {
        for (String key : keys) {
            putFormatted(out, key, source.get(key), null);
        }
    }

    private static void putFormatted(Map<String, Object> out, String key, Object raw, Integer decimals) {
        if (raw == null) {
            return;
        }
        if (raw instanceof Number number) {
            out.put(key, decimals == null ? String.valueOf(number)
                    : StatsFormatUtil.fmtDecimal(number.doubleValue(), decimals));
            return;
        }
        String text = String.valueOf(raw).trim();
        if (!text.isEmpty()) {
            out.put(key, text);
        }
    }

    /**
     * 旧调用兼容层：忽略球队/赛事参数，统一走全生涯口径。
     */
    public Map<String, Object> build(Long playerId, Long teamId, Long eventId, String gameMode,
            Map<String, Object> stats) {
        return buildCareer(playerId, gameMode, stats, null);
    }

    private static Long latestLeagueKey(List<ClubhouseAbilityStatRow> rows) {
        ClubhouseAbilityStatRow latest = null;
        for (ClubhouseAbilityStatRow row : rows) {
            if (latest == null || isLater(row, latest)) {
                latest = row;
            }
        }
        return latest == null || latest.getLeagueId() == null ? 0L : latest.getLeagueId();
    }

    private static boolean isLater(ClubhouseAbilityStatRow row, ClubhouseAbilityStatRow latest) {
        String a = row.getGameday() == null ? "" : row.getGameday();
        String b = latest.getGameday() == null ? "" : latest.getGameday();
        int c = a.compareTo(b);
        if (c != 0) {
            return c > 0;
        }
        long rowGame = row.getGameId() == null ? 0L : row.getGameId();
        long latestGame = latest.getGameId() == null ? 0L : latest.getGameId();
        return rowGame > latestGame;
    }
}
