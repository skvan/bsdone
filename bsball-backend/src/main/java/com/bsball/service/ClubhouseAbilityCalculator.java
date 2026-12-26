package com.bsball.service;

import com.bsball.model.dto.ClubhouseAbilityStatRow;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.DoubleFunction;
import java.util.function.Function;

/**
 * 个人主场能力评估新口径纯计算器：场次降权、加权统计、ESS 收缩、近期角色、联盟桶校准与总分换算。
 * <p>本类不访问数据库，所有输入为原始统计行或快照 Map，便于单测覆盖。</p>
 */
public final class ClubhouseAbilityCalculator {
    private static final double T_SEASON = 1.0;
    private static final double D0 = 0.96;
    private static final double D_MIN = 0.90;
    private static final double D_MAX = 0.985;
    private static final double D_FALLBACK = 0.96;
    private static final double K0_BATTING = 50.0;
    private static final double K0_PITCHING = 15.0;
    private static final double K0_FIELDING = 30.0;
    private static final int BATTING_DISPLAY_PA = 10;
    private static final double PITCHING_DISPLAY_INN = 3.0;
    private static final double FIELDING_DISPLAY_INN = 6.0;
    private static final int RECENT_WINDOW = 10;
    private static final int PITCHER_MIN_GAMES = 2;
    private static final double PITCHER_MIN_INNINGS = 3.0;
    private static final double TWO_WAY_MIN_RECENT_PA = 25.0;
    private static final int MIN_CALIBRATION_SAMPLE = 8;
    private static final int MIN_REGULAR_PLAYERS = 8;
    private static final double MIN_REGULAR_GAME_RATIO = 0.5;
    private static final int MIN_REGULAR_ABSOLUTE_GAMES = 3;
    private static final double[] OLIVE_BANDS = {0.05, 0.20, 0.45, 0.70, 0.85, 0.95, 0.99};
    private static final double[] SCORE_ANCHORS = {60.0, 64.5, 69.5, 74.5, 79.5, 84.5, 89.5, 94.5, 100.0};
    private static final double[] DEFAULT_THRESHOLDS = {40.0, 47.0, 51.0, 55.0, 60.0, 68.0, 78.0};
    private static final String SAMPLE_SUFFICIENT = "样本充足";
    private static final String SAMPLE_REFERENCE = "参考值";
    private static final String SAMPLE_INSUFFICIENT = "样本不足";
    private static final String DEFAULT_COMPARISON = "全租户生涯";
    private static final List<String> DOMAINS = List.of("batting", "pitching", "fielding", "overall");
    private static final Set<String> NON_FIELDING_POSITIONS = Set.of("DH", "PH", "EP");

    private ClubhouseAbilityCalculator() {
    }

    public record LeagueParams(double g, double d, double kBatting, double kPitching, double kFielding) {
    }

    public record RoleInfo(String role, boolean pitcherEligible, int windowGames, int pitchGames,
            double pitchInnings, double batPa) {
    }

    record DomainEval(boolean available, Map<String, Object> card, double rawP,
            double reliability, double adjusted, double nEff) {
        static DomainEval unavailable(String domain, String reason) {
            return new DomainEval(false, unavailableCard(domain, reason), 50.0, 0.0, 50.0, 0.0);
        }
    }

    private record AxisSpec(String key, String label, String abbr, boolean higherBetter, double weight,
            Function<Map<String, Object>, Double> extractor, DoubleFunction<String> formatter) {
    }

    private record DomainResults(RoleInfo role, Map<String, DomainEval> domains, DomainEval battingEval,
            DomainEval fieldingEval, DomainEval pitchingEval, Map<String, double[]> thresholds) {
    }

    // ===== 联盟参数：G / d / K =====
    /**
     * 按联盟统计行计算常规球员赛季出场中位数 G、场次降权系数 d，以及随 d 缩放的 ESS 收缩阈值 K。
     */
    public static LeagueParams leagueParams(List<ClubhouseAbilityStatRow> rows) {
        double g = computeLeagueG(rows);
        double d = g > 0 ? clamp(Math.pow(0.5, 1.0 / (T_SEASON * g)), D_MIN, D_MAX) : D_FALLBACK;
        double ratio = (1.0 - D0) / (1.0 - d);
        return new LeagueParams(g, d, K0_BATTING * ratio, K0_PITCHING * ratio, K0_FIELDING * ratio);
    }

    /**
     * 联盟常规球员一个赛季出场场次中位数 G：按自然年合并该联盟赛事，
     * 常规球员 = 该年度出场场次 ≥ max(3, ceil(年度最高个人出场 × 50%))；
     * 取最近一个有足够常规球员（至少 8 人）的年度；无足够样本时取最近年度全体球员中位数。
     */
    static double computeLeagueG(List<ClubhouseAbilityStatRow> rows) {
        Map<Integer, Map<Long, PlayerYear>> years = new HashMap<>();
        for (ClubhouseAbilityStatRow r : rows) {
            Integer year = yearOf(r.getGameday());
            if (year == null || r.getPlayerId() == null || r.getGameId() == null) {
                continue;
            }
            years.computeIfAbsent(year, k -> new HashMap<>())
                    .computeIfAbsent(r.getPlayerId(), k -> new PlayerYear())
                    .games.add(r.getGameId());
        }
        List<Integer> desc = new ArrayList<>(years.keySet());
        desc.sort(Comparator.reverseOrder());
        for (Integer year : desc) {
            List<Double> all = new ArrayList<>();
            double maxGames = 0.0;
            for (PlayerYear py : years.get(year).values()) {
                double gp = py.games.size();
                all.add(gp);
                maxGames = Math.max(maxGames, gp);
            }
            if (all.isEmpty()) {
                continue;
            }
            int threshold = Math.max(MIN_REGULAR_ABSOLUTE_GAMES,
                    (int) Math.ceil(maxGames * MIN_REGULAR_GAME_RATIO));
            List<Double> regular = new ArrayList<>();
            for (Double gp : all) {
                if (gp >= threshold) {
                    regular.add(gp);
                }
            }
            if (regular.size() >= MIN_REGULAR_PLAYERS) {
                return median(regular);
            }
        }
        for (Integer year : desc) {
            List<Double> all = new ArrayList<>();
            for (PlayerYear py : years.get(year).values()) {
                all.add((double) py.games.size());
            }
            if (!all.isEmpty()) {
                return median(all);
            }
        }
        return 0.0;
    }

    // ===== 快照构建 =====
    /**
     * 为指定联盟桶构建季度冻结快照：联盟参数、加权对比池行、FIP 常数与各领域校准阈值。
     */
    public static Map<String, Object> buildSnapshot(List<ClubhouseAbilityStatRow> leagueRows, long leagueKey,
            String gameMode, String quarter) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("leagueId", leagueKey);
        snapshot.put("gameMode", gameMode);
        snapshot.put("quarter", quarter);
        if (leagueRows == null || leagueRows.isEmpty()) {
            snapshot.put("d", D_FALLBACK);
            snapshot.put("kBatting", K0_BATTING);
            snapshot.put("kPitching", K0_PITCHING);
            snapshot.put("kFielding", K0_FIELDING);
            snapshot.put("fipConstant", 0.0);
            snapshot.put("batting", List.of());
            snapshot.put("pitching", List.of());
            snapshot.put("fielding", List.of());
            snapshot.put("thresholds", defaultThresholdMap());
            return snapshot;
        }
        LeagueParams params = leagueParams(leagueRows);
        Map<Long, Map<Long, Double>> weights = assignWeights(leagueRows, params.d());
        Map<Long, List<ClubhouseAbilityStatRow>> byPlayer = groupByPlayer(leagueRows);
        List<Map<String, Object>> batting = buildBattingRows(byPlayer, weights);
        List<Map<String, Object>> pitching = buildPitchingRows(byPlayer, weights);
        List<Map<String, Object>> fielding = buildFieldingRows(byPlayer, weights, leagueRows);
        double fipC = fipConstant(pitching);
        for (Map<String, Object> row : pitching) {
            row.put("fip", fipOf(row, fipC));
        }
        Map<Long, RoleInfo> roles = new HashMap<>();
        Map<Long, String> primaryPositions = new HashMap<>();
        for (Map.Entry<Long, List<ClubhouseAbilityStatRow>> entry : byPlayer.entrySet()) {
            roles.put(entry.getKey(), recentRole(entry.getValue()));
            primaryPositions.put(entry.getKey(), primaryPositionOf(entry.getValue()));
        }
        Map<String, double[]> thresholds = calibrateThresholds(batting, pitching, fielding, roles,
                primaryPositions, params);
        snapshot.put("g", params.g());
        snapshot.put("d", params.d());
        snapshot.put("kBatting", params.kBatting());
        snapshot.put("kPitching", params.kPitching());
        snapshot.put("kFielding", params.kFielding());
        snapshot.put("fipConstant", fipC);
        snapshot.put("batting", batting);
        snapshot.put("pitching", pitching);
        snapshot.put("fielding", fielding);
        snapshot.put("thresholds", thresholdMapToLists(thresholds));
        return snapshot;
    }

    private static Map<String, double[]> calibrateThresholds(List<Map<String, Object>> batting,
            List<Map<String, Object>> pitching, List<Map<String, Object>> fielding,
            Map<Long, RoleInfo> roles, Map<Long, String> primaryPositions, LeagueParams params) {
        List<Double> batDist = new ArrayList<>();
        for (Map<String, Object> row : batting) {
            batDist.add(evaluateBatting(row, batting, params.kBatting(), null).adjusted());
        }
        List<Double> pitchDist = new ArrayList<>();
        for (Map<String, Object> row : pitching) {
            Long pid = asLong(row.get("playerId"));
            RoleInfo role = roles.get(pid);
            if (role != null && role.pitcherEligible()) {
                pitchDist.add(evaluatePitching(row, pitching, params.kPitching(), null, 0.0).adjusted());
            }
        }
        List<Double> fieldDist = new ArrayList<>();
        for (Map<String, Object> row : fielding) {
            Long pid = asLong(row.get("playerId"));
            fieldDist.add(evaluateFielding(row, fielding, params.kFielding(), null,
                    primaryPositions.get(pid)).adjusted());
        }
        List<Double> overallDist = overallDistribution(batting, pitching, fielding, roles,
                primaryPositions, params);
        Map<String, double[]> out = new LinkedHashMap<>();
        out.put("batting", calibratedOrDefault(batDist));
        out.put("pitching", calibratedOrDefault(pitchDist));
        out.put("fielding", calibratedOrDefault(fieldDist));
        out.put("overall", calibratedOrDefault(overallDist));
        return out;
    }

    private static List<Double> overallDistribution(List<Map<String, Object>> batting,
            List<Map<String, Object>> pitching, List<Map<String, Object>> fielding,
            Map<Long, RoleInfo> roles, Map<Long, String> primaryPositions, LeagueParams params) {
        Map<Long, Map<String, Object>> batBy = indexByPlayer(batting);
        Map<Long, Map<String, Object>> pitchBy = indexByPlayer(pitching);
        Map<Long, Map<String, Object>> fieldBy = indexByPlayer(fielding);
        Set<Long> ids = new LinkedHashSet<>();
        ids.addAll(batBy.keySet());
        ids.addAll(pitchBy.keySet());
        ids.addAll(fieldBy.keySet());
        List<Double> out = new ArrayList<>();
        for (Long pid : ids) {
            RoleInfo role = roles.getOrDefault(pid, new RoleInfo("POSITION_PLAYER", false, 0, 0, 0.0, 0.0));
            Map<String, Double> adjusted = new LinkedHashMap<>();
            Map<String, Object> batRow = batBy.get(pid);
            if (batRow != null && hasBatting(batRow)) {
                adjusted.put("batting", evaluateBatting(batRow, batting, params.kBatting(), null).adjusted());
            }
            Map<String, Object> fieldRow = fieldBy.get(pid);
            if (fieldRow != null && hasFielding(fieldRow)) {
                adjusted.put("fielding", evaluateFielding(fieldRow, fielding, params.kFielding(), null,
                        primaryPositions.get(pid)).adjusted());
            }
            Map<String, Object> pitchRow = pitchBy.get(pid);
            if (role.pitcherEligible() && pitchRow != null && hasPitching(pitchRow)) {
                adjusted.put("pitching", evaluatePitching(pitchRow, pitching, params.kPitching(), null, 0.0).adjusted());
            }
            Map<String, Double> weights = normalizedWeights(role.role(), adjusted.keySet());
            if (weights.isEmpty()) {
                continue;
            }
            double weighted = 0.0;
            for (Map.Entry<String, Double> e : weights.entrySet()) {
                weighted += adjusted.get(e.getKey()) * e.getValue();
            }
            out.add(weighted);
        }
        return out;
    }

    // ===== 评估入口 =====
    /**
     * 按冻结快照评估单个球员：本人范围行按场次降权汇总，各领域经 ESS 收缩后加权，再按快照阈值换算总分。
     */
    public static Map<String, Object> evaluatePlayer(Long playerId, String gameMode,
            List<ClubhouseAbilityStatRow> scopeRows, String primaryPosition,
            Map<String, Object> snapshot, String comparison) {
        if (scopeRows == null || scopeRows.isEmpty() || snapshot == null) {
            return emptyEvaluation(comparison);
        }
        double fipC = dbl(snapshot.get("fipConstant"), 0.0);
        Map<Long, Map<Long, Double>> weights = assignWeights(scopeRows, dbl(snapshot.get("d"), D_FALLBACK));
        Map<Long, List<ClubhouseAbilityStatRow>> byPlayer = groupByPlayer(scopeRows);
        List<Map<String, Object>> battingRows = buildBattingRows(byPlayer, weights);
        List<Map<String, Object>> pitchingRows = buildPitchingRows(byPlayer, weights);
        List<Map<String, Object>> fieldingRows = buildFieldingRows(byPlayer, weights, scopeRows);
        for (Map<String, Object> row : pitchingRows) {
            row.put("fip", fipOf(row, fipC));
        }
        DomainResults results = evaluateDomains(playerId, snapshot, fipC, battingRows, pitchingRows,
                fieldingRows, recentRole(scopeRows), primaryPosition);
        return assembleEvaluation(comparison, results);
    }

    private static DomainResults evaluateDomains(Long playerId, Map<String, Object> snapshot, double fipC,
            List<Map<String, Object>> battingRows, List<Map<String, Object>> pitchingRows,
            List<Map<String, Object>> fieldingRows, RoleInfo role, String primaryPosition) {
        Map<String, double[]> thresholds = parseThresholds(snapshot.get("thresholds"));
        DomainEval battingEval = evaluateBattingOrUnavailable(firstRow(battingRows, playerId),
                listOfMaps(snapshot.get("batting")), dbl(snapshot.get("kBatting"), K0_BATTING),
                thresholds.get("batting"));
        DomainEval fieldingEval = evaluateFieldingOrUnavailable(firstRow(fieldingRows, playerId),
                listOfMaps(snapshot.get("fielding")), dbl(snapshot.get("kFielding"), K0_FIELDING),
                thresholds.get("fielding"), primaryPosition);
        DomainEval pitchingEval = null;
        if (role.pitcherEligible()) {
            pitchingEval = evaluatePitchingOrUnavailable(firstRow(pitchingRows, playerId),
                    listOfMaps(snapshot.get("pitching")), dbl(snapshot.get("kPitching"), K0_PITCHING),
                    thresholds.get("pitching"), fipC);
        }
        Map<String, DomainEval> domains = new LinkedHashMap<>();
        if (battingEval.available()) {
            domains.put("batting", battingEval);
        }
        if (fieldingEval.available()) {
            domains.put("fielding", fieldingEval);
        }
        if (pitchingEval != null && pitchingEval.available()) {
            domains.put("pitching", pitchingEval);
        }
        return new DomainResults(role, domains, battingEval, fieldingEval, pitchingEval, thresholds);
    }

    private static Map<String, Object> assembleEvaluation(String comparison, DomainResults results) {
        Map<String, Double> weightsNorm = normalizedWeights(results.role().role(), results.domains().keySet());
        double weightedAdjusted = 0.0;
        double reliability = 0.0;
        for (Map.Entry<String, Double> e : weightsNorm.entrySet()) {
            DomainEval ev = results.domains().get(e.getKey());
            weightedAdjusted += ev.adjusted() * e.getValue();
            reliability += ev.reliability() * e.getValue();
        }
        Integer overallScore = weightsNorm.isEmpty()
                ? null
                : score(weightedAdjusted, results.thresholds().get("overall"));
        Map<String, Object> overall = new LinkedHashMap<>();
        overall.put("score", overallScore);
        overall.put("grade", overallScore == null ? null : grade(overallScore));
        overall.put("reliability", round2(reliability));
        overall.put("confidenceLabel", confidenceLabel(reliability));
        overall.put("role", results.role().role());
        overall.put("weights", weightsNorm);
        LinkedHashMap<String, Object> sampleSize = new LinkedHashMap<>();
        sampleSize.put("batting", round2(results.battingEval().nEff()));
        sampleSize.put("pitching", results.pitchingEval() == null ? 0.0 : round2(results.pitchingEval().nEff()));
        sampleSize.put("fielding", round2(results.fieldingEval().nEff()));
        overall.put("sampleSize", sampleSize);

        List<Map<String, Object>> cards = new ArrayList<>();
        cards.add(results.battingEval().card());
        cards.add(results.fieldingEval().card());
        if (results.pitchingEval() != null) {
            cards.add(results.pitchingEval().card());
        }
        LinkedHashMap<String, Object> out = baseEvaluation(comparison);
        out.put("available", !weightsNorm.isEmpty());
        out.put("cards", cards);
        out.put("overall", overall);
        return out;
    }

    /**
     * 空评价结果（无比赛行、无租户上下文或快照缺失时使用），保持与正常评价一致的字段形状。
     */
    public static Map<String, Object> emptyEvaluation(String comparison) {
        LinkedHashMap<String, Object> out = baseEvaluation(comparison);
        LinkedHashMap<String, Object> overall = new LinkedHashMap<>();
        overall.put("score", null);
        overall.put("grade", null);
        overall.put("reliability", 0.0);
        overall.put("confidenceLabel", SAMPLE_INSUFFICIENT);
        overall.put("role", "POSITION_PLAYER");
        overall.put("weights", Map.of());
        overall.put("sampleSize", Map.of("batting", 0.0, "pitching", 0.0, "fielding", 0.0));
        out.put("overall", overall);
        return out;
    }

    private static LinkedHashMap<String, Object> baseEvaluation(String comparison) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("available", false);
        out.put("comparison", blank(comparison) ? DEFAULT_COMPARISON : comparison);
        LinkedHashMap<String, Object> minSample = new LinkedHashMap<>();
        minSample.put("batting", BATTING_DISPLAY_PA);
        minSample.put("pitching", (int) PITCHING_DISPLAY_INN);
        minSample.put("fielding", (int) FIELDING_DISPLAY_INN);
        out.put("minSample", minSample);
        out.put("cards", List.of(unavailableCard("batting", "暂无打击数据"),
                unavailableCard("fielding", "暂无守备数据")));
        return out;
    }

    // ===== 领域评估 =====
    private static DomainEval evaluateBattingOrUnavailable(Map<String, Object> row,
            List<Map<String, Object>> poolRows, double k, double[] thresholds) {
        if (row == null || !hasBatting(row)) {
            return DomainEval.unavailable("batting", "暂无打击数据");
        }
        return evaluateBatting(row, poolRows, k, thresholds);
    }

    private static DomainEval evaluatePitchingOrUnavailable(Map<String, Object> row,
            List<Map<String, Object>> poolRows, double k, double[] thresholds, double fipC) {
        if (row == null || !hasPitching(row)) {
            return DomainEval.unavailable("pitching", "暂无投球数据");
        }
        return evaluatePitching(row, poolRows, k, thresholds, fipC);
    }

    private static DomainEval evaluateFieldingOrUnavailable(Map<String, Object> row,
            List<Map<String, Object>> poolRows, double k, double[] thresholds, String primaryPosition) {
        if (row == null || !hasFielding(row)) {
            return DomainEval.unavailable("fielding", "暂无守备数据");
        }
        return evaluateFielding(row, poolRows, k, thresholds, primaryPosition);
    }

    static DomainEval evaluateBatting(Map<String, Object> self, List<Map<String, Object>> allRows,
            double k, double[] thresholds) {
        List<Map<String, Object>> pool = new ArrayList<>();
        for (Map<String, Object> row : allRows) {
            if (hasBatting(row) && dbl(row.get("pa"), 0.0) >= BATTING_DISPLAY_PA) {
                pool.add(row);
            }
        }
        List<Map<String, Object>> axes = axisViews(self, pool, battingDisplaySpecs());
        double rawP = composite(self, pool, battingQualitySpecs());
        double nEff = dbl(self.get("nEff"), 0.0);
        double rel = Math.min(1.0, k > 0 ? nEff / k : 0.0);
        double adjusted = 50.0 + (rawP - 50.0) * rel;
        Map<String, Object> card = baseCard("batting");
        card.put("available", true);
        putScoreAndGrade(card, adjusted, thresholds);
        card.put("sampleSize", pool.size());
        card.put("ownSample", (int) Math.round(nEff));
        card.put("sampleUnit", "PA");
        card.put("reliability", round2(rel));
        card.put("confidenceLabel", confidenceLabel(rel));
        card.put("axes", axes);
        card.put("note", "参考 wOBA");
        LinkedHashMap<String, Object> meta = new LinkedHashMap<>();
        meta.put("woba", round3(dbl(self.get("woba"), 0.0)));
        meta.put("rbiPa", round3(dbl(self.get("rbiPa"), 0.0)));
        meta.put("sbPa", round3(dbl(self.get("sbPa"), 0.0)));
        card.put("meta", meta);
        return new DomainEval(true, card, rawP, rel, adjusted, nEff);
    }

    static DomainEval evaluatePitching(Map<String, Object> self, List<Map<String, Object>> allRows,
            double k, double[] thresholds, double fipC) {
        List<Map<String, Object>> pool = new ArrayList<>();
        for (Map<String, Object> row : allRows) {
            if (hasPitching(row) && dbl(row.get("decInn"), 0.0) >= PITCHING_DISPLAY_INN) {
                pool.add(row);
            }
        }
        List<Map<String, Object>> axes = axisViews(self, pool, pitchingDisplaySpecs());
        double rawP = composite(self, pool, pitchingQualitySpecs());
        double nEff = dbl(self.get("nEff"), 0.0);
        double rel = Math.min(1.0, k > 0 ? nEff / k : 0.0);
        double adjusted = 50.0 + (rawP - 50.0) * rel;
        Map<String, Object> card = baseCard("pitching");
        card.put("available", true);
        putScoreAndGrade(card, adjusted, thresholds);
        card.put("sampleSize", pool.size());
        card.put("ownSample", round1(nEff));
        card.put("sampleUnit", "IP");
        card.put("reliability", round2(rel));
        card.put("confidenceLabel", confidenceLabel(rel));
        card.put("axes", axes);
        card.put("note", "参考 FIP");
        card.put("meta", Map.of("fip", round2(dbl(self.get("fip"), 0.0)), "fipConstant", round2(fipC)));
        return new DomainEval(true, card, rawP, rel, adjusted, nEff);
    }

    static DomainEval evaluateFielding(Map<String, Object> self, List<Map<String, Object>> allRows,
            double k, double[] thresholds, String primaryPosition) {
        List<Map<String, Object>> validPool = new ArrayList<>();
        for (Map<String, Object> row : allRows) {
            if (hasFielding(row) && dbl(row.get("decInn"), 0.0) >= FIELDING_DISPLAY_INN) {
                validPool.add(row);
            }
        }
        String position = blank(primaryPosition) ? text(self.get("position")) : primaryPosition.trim();
        String group = primaryGroup(position);
        List<Map<String, Object>> groupPool = new ArrayList<>();
        for (Map<String, Object> row : validPool) {
            if (inGroup(text(row.get("position")), group)) {
                groupPool.add(row);
            }
        }
        boolean grouped = groupPool.size() >= 5;
        List<Map<String, Object>> pool = grouped ? groupPool : validPool;
        List<AxisSpec> specs = fieldingSpecs();
        List<Map<String, Object>> axes = axisViews(self, pool, specs);
        double rawP = composite(self, pool, specs);
        double nEff = dbl(self.get("nEff"), 0.0);
        double rel = Math.min(1.0, k > 0 ? nEff / k : 0.0);
        double adjusted = 50.0 + (rawP - 50.0) * rel;
        Map<String, Object> card = baseCard("fielding");
        card.put("available", true);
        putScoreAndGrade(card, adjusted, thresholds);
        card.put("sampleSize", pool.size());
        card.put("ownSample", round1(nEff));
        card.put("sampleUnit", "INN");
        card.put("reliability", round2(rel));
        card.put("confidenceLabel", confidenceLabel(rel));
        card.put("axes", axes);
        if (!grouped) {
            card.put("note", "未按守位分组");
        }
        return new DomainEval(true, card, rawP, rel, adjusted, nEff);
    }

    private static void putScoreAndGrade(Map<String, Object> card, double adjusted, double[] thresholds) {
        Integer value = thresholds == null ? null : score(adjusted, thresholds);
        card.put("score", value);
        card.put("grade", value == null ? null : grade(value));
    }

    private static List<Map<String, Object>> axisViews(Map<String, Object> self,
            List<Map<String, Object>> pool, List<AxisSpec> specs) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (AxisSpec spec : specs) {
            double raw = dbl(spec.extractor().apply(self), 0.0);
            List<Double> vals = sortedValues(pool, spec.extractor());
            int pct = percentile(vals, raw, spec.higherBetter());
            LinkedHashMap<String, Object> view = new LinkedHashMap<>();
            view.put("key", spec.key());
            view.put("label", spec.label());
            view.put("abbr", spec.abbr());
            view.put("value", spec.formatter().apply(raw));
            view.put("percentile", pct);
            out.add(view);
        }
        return out;
    }

    private static double composite(Map<String, Object> self, List<Map<String, Object>> pool,
            List<AxisSpec> specs) {
        double sum = 0.0;
        double weightSum = 0.0;
        for (AxisSpec spec : specs) {
            List<Double> vals = sortedValues(pool, spec.extractor());
            if (vals.isEmpty() || spec.weight() <= 0.0) {
                continue;
            }
            double raw = dbl(spec.extractor().apply(self), 0.0);
            sum += percentile(vals, raw, spec.higherBetter()) * spec.weight();
            weightSum += spec.weight();
        }
        return weightSum > 0.0 ? sum / weightSum : 50.0;
    }

    private static List<Double> sortedValues(List<Map<String, Object>> pool,
            Function<Map<String, Object>, Double> extractor) {
        List<Double> vals = new ArrayList<>();
        for (Map<String, Object> row : pool) {
            Double v = extractor.apply(row);
            if (v != null && !v.isNaN() && !v.isInfinite()) {
                vals.add(v);
            }
        }
        vals.sort(Comparator.naturalOrder());
        return vals;
    }

    // ===== 角色、权重与校准 =====
    /**
     * 按最近 10 场判定球员近期角色（投手资格与二刀流门槛）。
     */
    public static RoleInfo recentRole(List<ClubhouseAbilityStatRow> rows) {
        List<Map.Entry<Long, String>> games = distinctGames(rows);
        int n = games.size();
        Set<Long> last = new HashSet<>();
        for (int i = Math.max(0, n - RECENT_WINDOW); i < n; i++) {
            last.add(games.get(i).getKey());
        }
        Set<Long> pitchGames = new HashSet<>();
        double pitchOuts = 0.0;
        double batPa = 0.0;
        for (ClubhouseAbilityStatRow r : rows) {
            if (r.getGameId() == null || !last.contains(r.getGameId())) {
                continue;
            }
            if (isPitcher(r)) {
                if (num(r.getIp()) > 0) {
                    pitchGames.add(r.getGameId());
                    pitchOuts += rowOuts(r);
                }
            } else {
                batPa += r.getPa() != null ? num(r.getPa()) : num(r.getAb());
            }
        }
        double pitchInn = pitchOuts / 3.0;
        boolean eligible = pitchGames.size() >= PITCHER_MIN_GAMES && pitchInn >= PITCHER_MIN_INNINGS;
        String role;
        if (!eligible) {
            role = "POSITION_PLAYER";
        } else if (batPa >= TWO_WAY_MIN_RECENT_PA) {
            role = "TWO_WAY";
        } else {
            role = "PITCHER";
        }
        return new RoleInfo(role, eligible, last.size(), pitchGames.size(), pitchInn, batPa);
    }

    private static List<Map.Entry<Long, String>> distinctGames(List<ClubhouseAbilityStatRow> rows) {
        Map<Long, String> games = new LinkedHashMap<>();
        for (ClubhouseAbilityStatRow r : rows) {
            if (r.getGameId() == null) {
                continue;
            }
            games.putIfAbsent(r.getGameId(), r.getGameday() == null ? "" : r.getGameday());
        }
        return sortedGames(games);
    }

    private static List<Map.Entry<Long, String>> sortedGames(Map<Long, String> games) {
        List<Map.Entry<Long, String>> list = new ArrayList<>(games.entrySet());
        list.sort((a, b) -> {
            int c = String.valueOf(a.getValue()).compareTo(String.valueOf(b.getValue()));
            return c != 0 ? c : Long.compare(a.getKey(), b.getKey());
        });
        return list;
    }

    private static Map<String, Double> normalizedWeights(String role, Set<String> availableKeys) {
        Map<String, Double> base = new LinkedHashMap<>();
        if ("TWO_WAY".equals(role)) {
            base.put("batting", 0.40);
            base.put("pitching", 0.40);
            base.put("fielding", 0.20);
        } else if ("PITCHER".equals(role)) {
            if (availableKeys.contains("batting")) {
                base.put("pitching", 0.70);
                base.put("fielding", 0.15);
                base.put("batting", 0.15);
            } else {
                base.put("pitching", 0.80);
                base.put("fielding", 0.20);
            }
        } else {
            base.put("batting", 0.55);
            base.put("fielding", 0.45);
        }
        double sum = 0.0;
        for (Map.Entry<String, Double> e : base.entrySet()) {
            if (availableKeys.contains(e.getKey())) {
                sum += e.getValue();
            }
        }
        LinkedHashMap<String, Double> out = new LinkedHashMap<>();
        if (sum <= 0.0) {
            return out;
        }
        for (Map.Entry<String, Double> e : base.entrySet()) {
            if (availableKeys.contains(e.getKey())) {
                out.put(e.getKey(), round3(e.getValue() / sum));
            }
        }
        return out;
    }

    static double[] calibratedOrDefault(List<Double> values) {
        double[] calibrated = calibrate(values);
        return calibrated != null ? calibrated : DEFAULT_THRESHOLDS.clone();
    }

    static double[] calibrate(List<Double> values) {
        if (values == null) {
            return null;
        }
        List<Double> sorted = new ArrayList<>();
        for (Double v : values) {
            if (v != null && !v.isNaN() && !v.isInfinite()) {
                sorted.add(v);
            }
        }
        int n = sorted.size();
        if (n < MIN_CALIBRATION_SAMPLE) {
            return null;
        }
        sorted.sort(Comparator.naturalOrder());
        double[] out = new double[OLIVE_BANDS.length];
        for (int i = 0; i < OLIVE_BANDS.length; i++) {
            double pos = OLIVE_BANDS[i] * (n - 1);
            int lo = (int) Math.floor(pos);
            int hi = (int) Math.ceil(pos);
            out[i] = round3(sorted.get(lo) + (sorted.get(hi) - sorted.get(lo)) * (pos - lo));
        }
        return out;
    }

    static int score(double adjusted, double[] thresholds) {
        double[] t = thresholds != null && thresholds.length == 7 ? thresholds : DEFAULT_THRESHOLDS;
        double a = clamp(adjusted, 0.0, 100.0);
        double[] xs = new double[9];
        xs[0] = 0.0;
        System.arraycopy(t, 0, xs, 1, 7);
        xs[8] = 100.0;
        int segment = 7;
        for (int i = 0; i < 8; i++) {
            if (a < xs[i + 1]) {
                segment = i;
                break;
            }
        }
        double x0 = xs[segment];
        double x1 = xs[segment + 1];
        double y0 = SCORE_ANCHORS[segment];
        double y1 = SCORE_ANCHORS[segment + 1];
        double v = x1 <= x0 ? y1 : y0 + (a - x0) / (x1 - x0) * (y1 - y0);
        return (int) Math.round(clamp(v, 60.0, 100.0));
    }

    static String grade(int score) {
        if (score >= 95) {
            return "S";
        }
        if (score >= 90) {
            return "A+";
        }
        if (score >= 85) {
            return "A";
        }
        if (score >= 80) {
            return "B+";
        }
        if (score >= 75) {
            return "B";
        }
        if (score >= 70) {
            return "C+";
        }
        if (score >= 65) {
            return "C";
        }
        return "D";
    }

    static int percentile(List<Double> values, double raw, boolean higherBetter) {
        if (values == null || values.isEmpty()) {
            return 0;
        }
        long less = 0;
        long equal = 0;
        for (Double v : values) {
            if (higherBetter ? v < raw : v > raw) {
                less++;
            }
            if (Double.compare(v, raw) == 0) {
                equal++;
            }
        }
        if (values.size() == 1) {
            return 50;
        }
        double rank = less + Math.max(0, equal - 1) / 2.0;
        return (int) Math.max(0, Math.min(100, Math.round(rank * 100.0 / (values.size() - 1))));
    }

    // ===== 加权聚合 =====
    private static Map<Long, Map<Long, Double>> assignWeights(List<ClubhouseAbilityStatRow> rows, double d) {
        Map<Long, Map<Long, String>> gamesByPlayer = new HashMap<>();
        for (ClubhouseAbilityStatRow r : rows) {
            if (r.getPlayerId() == null || r.getGameId() == null) {
                continue;
            }
            gamesByPlayer.computeIfAbsent(r.getPlayerId(), k -> new HashMap<>())
                    .putIfAbsent(r.getGameId(), r.getGameday() == null ? "" : r.getGameday());
        }
        Map<Long, Map<Long, Double>> out = new HashMap<>();
        for (Map.Entry<Long, Map<Long, String>> e : gamesByPlayer.entrySet()) {
            List<Map.Entry<Long, String>> list = sortedGames(e.getValue());
            Map<Long, Double> wm = new HashMap<>();
            int n = list.size();
            for (int i = 0; i < n; i++) {
                wm.put(list.get(i).getKey(), Math.pow(d, n - 1 - i));
            }
            out.put(e.getKey(), wm);
        }
        return out;
    }

    private static Map<Long, List<ClubhouseAbilityStatRow>> groupByPlayer(List<ClubhouseAbilityStatRow> rows) {
        Map<Long, List<ClubhouseAbilityStatRow>> out = new LinkedHashMap<>();
        for (ClubhouseAbilityStatRow r : rows) {
            if (r.getPlayerId() != null) {
                out.computeIfAbsent(r.getPlayerId(), k -> new ArrayList<>()).add(r);
            }
        }
        return out;
    }

    private static double weight(Map<Long, Map<Long, Double>> weights, ClubhouseAbilityStatRow r) {
        Map<Long, Double> gm = weights.get(r.getPlayerId());
        if (gm == null || r.getGameId() == null) {
            return 0.0;
        }
        return gm.getOrDefault(r.getGameId(), 0.0);
    }

    private static List<Map<String, Object>> buildBattingRows(Map<Long, List<ClubhouseAbilityStatRow>> byPlayer,
            Map<Long, Map<Long, Double>> weights) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<Long, List<ClubhouseAbilityStatRow>> e : byPlayer.entrySet()) {
            BatAcc acc = new BatAcc();
            String position = null;
            for (ClubhouseAbilityStatRow r : e.getValue()) {
                if (isPitcher(r)) {
                    continue;
                }
                boolean hasAb = r.getAb() != null && r.getAb() >= 0;
                boolean hasPa = r.getPa() != null && r.getPa() >= 0;
                if (!hasAb && !hasPa) {
                    continue;
                }
                double w = weight(weights, r);
                if (!(w > 0.0)) {
                    continue;
                }
                if (position == null) {
                    position = positionsFromJson(r.getPositions());
                }
                acc.add(r, w);
            }
            if (acc.hasRows()) {
                out.add(acc.toRow(e.getKey(), position));
            }
        }
        return out;
    }

    private static List<Map<String, Object>> buildPitchingRows(Map<Long, List<ClubhouseAbilityStatRow>> byPlayer,
            Map<Long, Map<Long, Double>> weights) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<Long, List<ClubhouseAbilityStatRow>> e : byPlayer.entrySet()) {
            PitchAcc acc = new PitchAcc();
            String position = null;
            for (ClubhouseAbilityStatRow r : e.getValue()) {
                if (!isPitcher(r) || !(num(r.getIp()) > 0)) {
                    continue;
                }
                double w = weight(weights, r);
                if (!(w > 0.0)) {
                    continue;
                }
                if (position == null) {
                    position = positionsFromJson(r.getPositions());
                }
                acc.add(r, w);
            }
            if (acc.hasRows()) {
                out.add(acc.toRow(e.getKey(), position));
            }
        }
        return out;
    }

    private static List<Map<String, Object>> buildFieldingRows(Map<Long, List<ClubhouseAbilityStatRow>> byPlayer,
            Map<Long, Map<Long, Double>> weights, List<ClubhouseAbilityStatRow> allRows) {
        Set<String> qualifyingNonPitcher = new HashSet<>();
        for (ClubhouseAbilityStatRow r : allRows) {
            if (!isPitcher(r) && isQualifyingFieldRow(r)) {
                qualifyingNonPitcher.add(fieldKey(r));
            }
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<Long, List<ClubhouseAbilityStatRow>> e : byPlayer.entrySet()) {
            FieldAcc acc = new FieldAcc();
            for (ClubhouseAbilityStatRow r : e.getValue()) {
                if (!isQualifyingFieldRow(r)) {
                    continue;
                }
                if (isPitcher(r) && qualifyingNonPitcher.contains(fieldKey(r))) {
                    continue;
                }
                double w = weight(weights, r);
                if (!(w > 0.0)) {
                    continue;
                }
                acc.add(r, w);
            }
            if (acc.hasRows()) {
                out.add(acc.toRow(e.getKey()));
            }
        }
        return out;
    }

    private static String fieldKey(ClubhouseAbilityStatRow r) {
        return r.getGameId() + "|" + r.getPlayerId() + "|" + r.getTeamId();
    }

    private static double fipConstant(List<Map<String, Object>> rows) {
        double hr = 0.0;
        double bb = 0.0;
        double hbp = 0.0;
        double so = 0.0;
        double er = 0.0;
        double ip = 0.0;
        for (Map<String, Object> row : rows) {
            double inn = dbl(row.get("decInn"), 0.0);
            if (inn <= 0.0) {
                continue;
            }
            hr += dbl(row.get("pitchHr"), 0.0) + dbl(row.get("pitchInsideParkHr"), 0.0);
            bb += dbl(row.get("pitchBb"), 0.0);
            hbp += dbl(row.get("pitchHbp"), 0.0);
            so += dbl(row.get("pitchSo"), 0.0);
            er += dbl(row.get("er"), 0.0);
            ip += inn;
        }
        if (ip <= 0.0) {
            return 0.0;
        }
        return er * 9.0 / ip - (13.0 * hr + 3.0 * (bb + hbp) - 2.0 * so) / ip;
    }

    private static double fipOf(Map<String, Object> row, double constant) {
        double ip = dbl(row.get("decInn"), 0.0);
        if (ip <= 0.0) {
            return 0.0;
        }
        return (13.0 * (dbl(row.get("pitchHr"), 0.0) + dbl(row.get("pitchInsideParkHr"), 0.0))
                + 3.0 * (dbl(row.get("pitchBb"), 0.0) + dbl(row.get("pitchHbp"), 0.0))
                - 2.0 * dbl(row.get("pitchSo"), 0.0)) / ip + constant;
    }

    private static final class BatAcc {
        double ab, h, doubles, triples, hr, insideParkHr, sb, sf, rbi, ibb, cs, bbRaw, hbp, bbHp;
        boolean anyPa;
        int rows;
        final Map<Long, double[]> games = new HashMap<>();

        void add(ClubhouseAbilityStatRow r, double w) {
            rows++;
            if (r.getPa() != null) {
                anyPa = true;
            }
            ab += w * num(r.getAb());
            h += w * num(r.getH());
            doubles += w * num(r.getDoubles());
            triples += w * num(r.getTriples());
            hr += w * num(r.getHr());
            insideParkHr += w * num(r.getInsideParkHr());
            sb += w * num(r.getSb());
            sf += w * num(r.getSf());
            rbi += w * num(r.getRbi());
            ibb += w * num(r.getIbb());
            cs += w * num(r.getCs());
            bbRaw += w * num(r.getBb());
            hbp += w * num(r.getHbp());
            bbHp += w * num(r.getBbHp());
            double s = r.getPa() != null ? num(r.getPa()) : num(r.getAb());
            addGameSample(games, r.getGameId(), w, s);
        }

        boolean hasRows() {
            return rows > 0;
        }

        Map<String, Object> toRow(Long pid, String position) {
            SampleStats stats = sampleStats(games);
            double pa = anyPa ? stats.weightedSampleSum() : ab;
            double singles = Math.max(0.0, h - doubles - triples - hr - insideParkHr);
            double tb = singles + 2.0 * doubles + 3.0 * triples + 4.0 * hr + 4.0 * insideParkHr;
            double bb = (bbRaw + hbp > 0.0) ? bbRaw : Math.max(bbHp - hbp, 0.0);
            Double avg = ab > 0.0 ? round3(h / ab) : null;
            double walks = (bbRaw + hbp > 0.0) ? bbRaw + hbp : bbHp;
            double obpDen = ab + walks + sf;
            Double obp = obpDen > 0.0 ? round3((h + walks) / obpDen) : null;
            Double slg = ab > 0.0 ? round3(tb / ab) : null;
            double ops = obp != null && slg != null ? obp + slg : 0.0;
            double wobaDen = ab + bb - ibb + sf + hbp;
            double woba = wobaDen > 0.0 ? (0.70 * bb + 0.70 * hbp + 0.90 * singles + 1.25 * doubles
                    + 1.60 * triples + 2.00 * (hr + insideParkHr) + 0.20 * sb - 0.40 * cs) / wobaDen : 0.0;
            LinkedHashMap<String, Object> row = new LinkedHashMap<>();
            row.put("playerId", pid);
            row.put("position", position);
            row.put("gp", stats.weightSum());
            row.put("pa", pa);
            row.put("ab", ab);
            row.put("rbi", rbi);
            row.put("h", h);
            row.put("singles", singles);
            row.put("doubles", doubles);
            row.put("triples", triples);
            row.put("hr", hr);
            row.put("insideParkHr", insideParkHr);
            row.put("tb", tb);
            row.put("sb", sb);
            row.put("sf", sf);
            row.put("bb", bb);
            row.put("ibb", ibb);
            row.put("hbp", hbp);
            row.put("cs", cs);
            row.put("avg", avg);
            row.put("obp", obp);
            row.put("slg", slg);
            row.put("ops", ops);
            row.put("rbiPa", pa > 0.0 ? rbi / pa : 0.0);
            row.put("sbPa", pa > 0.0 ? sb / pa : 0.0);
            row.put("woba", woba);
            row.put("nEff", stats.nEff());
            return row;
        }
    }

    private static final class PitchAcc {
        double outs, pitchH, pitchBbRaw, pitchHbp, pitchBbHp, er, so, hr, iphr;
        int rows;
        final Map<Long, double[]> games = new HashMap<>();

        void add(ClubhouseAbilityStatRow r, double w) {
            rows++;
            double outsRow = rowOuts(r);
            outs += w * outsRow;
            pitchH += w * num(r.getPitchH());
            pitchBbRaw += w * num(r.getPitchBb());
            pitchHbp += w * num(r.getPitchHbp());
            pitchBbHp += w * num(r.getPitchBbHp());
            er += w * num(r.getEr());
            so += w * num(r.getPitchSo());
            hr += w * num(r.getPitchHr());
            iphr += w * num(r.getPitchInsideParkHr());
            addGameSample(games, r.getGameId(), w, outsRow);
        }

        boolean hasRows() {
            return rows > 0;
        }

        Map<String, Object> toRow(Long pid, String position) {
            double decInn = outs / 3.0;
            double bb = (pitchBbRaw + pitchHbp > 0.0) ? pitchBbRaw : Math.max(pitchBbHp - pitchHbp, 0.0);
            SampleStats stats = sampleStats(games);
            LinkedHashMap<String, Object> row = new LinkedHashMap<>();
            row.put("playerId", pid);
            row.put("position", position);
            row.put("gp", stats.weightSum());
            row.put("outs", outs);
            row.put("decInn", decInn);
            row.put("era", outs > 0.0 ? round2(27.0 * er / outs) : null);
            row.put("whip", outs > 0.0 ? round2((pitchH + bb) * 3.0 / outs) : null);
            row.put("k9", decInn > 0.0 ? so * 9.0 / decInn : 0.0);
            row.put("bb9", decInn > 0.0 ? bb * 9.0 / decInn : 0.0);
            row.put("hr9", decInn > 0.0 ? (hr + iphr) * 9.0 / decInn : 0.0);
            row.put("pitchHr", hr);
            row.put("pitchInsideParkHr", iphr);
            row.put("pitchBb", bb);
            row.put("pitchHbp", pitchHbp);
            row.put("pitchSo", so);
            row.put("er", er);
            row.put("nEff", stats.nEff() / 3.0);
            return row;
        }
    }

    private static final class FieldAcc {
        double defOuts, tc, po, a, e, dp;
        int rows;
        final Set<String> positions = new TreeSet<>();
        final Map<Long, double[]> games = new HashMap<>();

        void add(ClubhouseAbilityStatRow r, double w) {
            rows++;
            double dOuts = sqlOutsFromIp(num(r.getDefInn()));
            defOuts += w * dOuts;
            tc += w * (r.getTc() != null ? num(r.getTc()) : num(r.getPo()) + num(r.getA()) + num(r.getE()));
            po += w * num(r.getPo());
            a += w * num(r.getA());
            e += w * num(r.getE());
            dp += w * num(r.getDp());
            if (r.getPosition() != null) {
                positions.add(r.getPosition());
            }
            addGameSample(games, r.getGameId(), w, dOuts);
        }

        boolean hasRows() {
            return rows > 0;
        }

        Map<String, Object> toRow(Long pid) {
            double decInn = defOuts / 3.0;
            SampleStats stats = sampleStats(games);
            double gp = stats.weightSum();
            LinkedHashMap<String, Object> row = new LinkedHashMap<>();
            row.put("playerId", pid);
            row.put("position", String.join("、", positions));
            row.put("gp", gp);
            row.put("decInn", decInn);
            row.put("tc", tc);
            row.put("po", po);
            row.put("a", a);
            row.put("e", e);
            row.put("dp", dp);
            row.put("fpct", tc > 0.0 ? (po + a) / tc : 0.0);
            row.put("tcPerGame", gp > 0.0 ? tc / gp : 0.0);
            row.put("poPerGame", gp > 0.0 ? po / gp : 0.0);
            row.put("aPerGame", gp > 0.0 ? a / gp : 0.0);
            row.put("dpPerGame", gp > 0.0 ? dp / gp : 0.0);
            row.put("rangeFactor", decInn > 0.0 ? (po + a) * 9.0 / decInn : 0.0);
            row.put("nEff", stats.nEff() / 3.0);
            return row;
        }
    }

    private static SampleStats sampleStats(Map<Long, double[]> games) {
        double sumWs = 0.0;
        double sumW2s = 0.0;
        double sumWeights = 0.0;
        for (double[] g : games.values()) {
            double w = g[0];
            double s = g[1];
            sumWeights += w;
            sumWs += w * s;
            sumW2s += w * w * s;
        }
        double nEff = sumW2s > 0.0 ? sumWs * sumWs / sumW2s : 0.0;
        return new SampleStats(nEff, sumWeights, sumWs);
    }

    private static void addGameSample(Map<Long, double[]> games, Long gameId, double w, double sample) {
        double[] g = games.computeIfAbsent(gameId, k -> new double[]{w, 0.0});
        g[1] += sample;
    }

    private record SampleStats(double nEff, double weightSum, double weightedSampleSum) {
    }

    // ===== 轴定义 =====
    private static List<AxisSpec> battingDisplaySpecs() {
        return List.of(
                new AxisSpec("avg", "打击率", "AVG", true, 0, r -> dbl(r.get("avg"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("obp", "上垒率", "OBP", true, 0, r -> dbl(r.get("obp"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("slg", "长打率", "SLG", true, 0, r -> dbl(r.get("slg"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("ops", "整体攻击", "OPS", true, 0, r -> dbl(r.get("ops"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("rbi", "打点", "RBI", true, 0, r -> dbl(r.get("rbi"), 0.0), v -> integer(v)),
                new AxisSpec("sb", "盗垒", "SB", true, 0, r -> dbl(r.get("sb"), 0.0), v -> integer(v)));
    }

    private static List<AxisSpec> battingQualitySpecs() {
        return List.of(
                new AxisSpec("woba", "加权上垒率", "wOBA", true, 0.50, r -> dbl(r.get("woba"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("obp", "上垒率", "OBP", true, 0.20, r -> dbl(r.get("obp"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("slg", "长打率", "SLG", true, 0.15, r -> dbl(r.get("slg"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("rbiPa", "打点率", "RBI/PA", true, 0.10, r -> dbl(r.get("rbiPa"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("sbPa", "盗垒率", "SB/PA", true, 0.05, r -> dbl(r.get("sbPa"), 0.0), v -> fmtDecimal(v, 3)));
    }

    private static List<AxisSpec> pitchingDisplaySpecs() {
        return List.of(
                new AxisSpec("era", "防御率", "ERA", false, 0, r -> dbl(r.get("era"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("whip", "被上垒率", "WHIP", false, 0, r -> dbl(r.get("whip"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("k9", "夺三振率", "K/9", true, 0, r -> dbl(r.get("k9"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("bb9", "保送率", "BB/9", false, 0, r -> dbl(r.get("bb9"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("hr9", "本垒打率", "HR/9", false, 0, r -> dbl(r.get("hr9"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("ip", "投球局数", "IP", true, 0, r -> dbl(r.get("decInn"), 0.0), v -> baseballInnings(v)));
    }

    private static List<AxisSpec> pitchingQualitySpecs() {
        return List.of(
                new AxisSpec("fip", "防御率独立值", "FIP", false, 0.50, r -> dbl(r.get("fip"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("k9", "夺三振率", "K/9", true, 0.20, r -> dbl(r.get("k9"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("bb9", "保送率", "BB/9", false, 0.15, r -> dbl(r.get("bb9"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("whip", "被上垒率", "WHIP", false, 0.15, r -> dbl(r.get("whip"), 0.0), v -> fmtDecimal(v, 2)));
    }

    private static List<AxisSpec> fieldingSpecs() {
        // 雷达与计分统一使用内野/外野都适用的 5 项指标；DP/G 位置偏差大且贡献已被 PO/A/TC 覆盖，不再纳入。
        return List.of(
                new AxisSpec("fpct", "守备率", "FPCT", true, 0.30, r -> dbl(r.get("fpct"), 0.0), v -> fmtDecimal(v, 3)),
                new AxisSpec("tcPerGame", "场均守备机会", "TC/G", true, 0.15, r -> dbl(r.get("tcPerGame"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("poPerGame", "场均刺杀", "PO/G", true, 0.15, r -> dbl(r.get("poPerGame"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("aPerGame", "场均助杀", "A/G", true, 0.15, r -> dbl(r.get("aPerGame"), 0.0), v -> fmtDecimal(v, 2)),
                new AxisSpec("rangeFactor", "守备范围", "RF/9", true, 0.15, r -> dbl(r.get("rangeFactor"), 0.0), v -> fmtDecimal(v, 2)));
    }

    // ===== 映射与格式化辅助 =====
    private static Map<String, Object> baseCard(String domain) {
        LinkedHashMap<String, Object> card = new LinkedHashMap<>();
        card.put("domain", domain);
        switch (domain) {
            case "batting" -> {
                card.put("title", "打击评价");
                card.put("subtitle", "AVG · OBP · SLG · OPS · RBI · SB");
            }
            case "pitching" -> {
                card.put("title", "投球评价");
                card.put("subtitle", "ERA · WHIP · K/9 · BB/9 · HR/9 · IP");
            }
            default -> {
                card.put("title", "守备评价");
                card.put("subtitle", "FPCT · TC/G · PO/G · A/G · RF/9");
            }
        }
        return card;
    }

    private static Map<String, Object> unavailableCard(String domain, String reason) {
        Map<String, Object> card = baseCard(domain);
        card.put("available", false);
        card.put("score", null);
        card.put("grade", null);
        card.put("sampleSize", 0);
        card.put("ownSample", 0);
        card.put("sampleUnit", switch (domain) {
            case "batting" -> "PA";
            case "fielding" -> "INN";
            default -> "IP";
        });
        card.put("reliability", 0.0);
        card.put("confidenceLabel", SAMPLE_INSUFFICIENT);
        card.put("axes", List.of());
        card.put("reason", reason);
        return card;
    }

    private static boolean hasBatting(Map<String, Object> row) {
        return dbl(row.get("pa"), 0.0) > 0.0 || dbl(row.get("ab"), 0.0) > 0.0;
    }

    private static boolean hasPitching(Map<String, Object> row) {
        return dbl(row.get("decInn"), 0.0) > 0.0;
    }

    private static boolean hasFielding(Map<String, Object> row) {
        return dbl(row.get("gp"), 0.0) > 0.0 || dbl(row.get("tc"), 0.0) > 0.0;
    }

    private static Map<String, Object> firstRow(List<Map<String, Object>> rows, Long playerId) {
        for (Map<String, Object> row : rows) {
            Long id = asLong(row.get("playerId"));
            if (playerId != null && playerId.equals(id)) {
                return row;
            }
        }
        return null;
    }

    private static Map<Long, Map<String, Object>> indexByPlayer(List<Map<String, Object>> rows) {
        Map<Long, Map<String, Object>> out = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            Long id = asLong(row.get("playerId"));
            if (id != null) {
                out.put(id, row);
            }
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> listOfMaps(Object raw) {
        if (!(raw instanceof List<?> list)) {
            return List.of();
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object item : list) {
            if (item instanceof Map<?, ?> map) {
                out.add((Map<String, Object>) map);
            }
        }
        return out;
    }

    private static Map<String, double[]> parseThresholds(Object raw) {
        Map<String, double[]> out = new LinkedHashMap<>();
        if (!(raw instanceof Map<?, ?> map)) {
            return defaultThresholdMap();
        }
        for (String domain : DOMAINS) {
            Object val = map.get(domain);
            if (!(val instanceof List<?> list) || list.size() != 7) {
                out.put(domain, DEFAULT_THRESHOLDS.clone());
                continue;
            }
            double[] t = new double[7];
            boolean ok = true;
            for (int i = 0; i < 7; i++) {
                if (list.get(i) instanceof Number n) {
                    t[i] = n.doubleValue();
                } else {
                    ok = false;
                    break;
                }
            }
            out.put(domain, ok ? t : DEFAULT_THRESHOLDS.clone());
        }
        return out;
    }

    private static Map<String, Object> thresholdMapToLists(Map<String, double[]> thresholds) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        for (String key : DOMAINS) {
            double[] t = thresholds.get(key);
            List<Double> list = new ArrayList<>();
            if (t != null) {
                for (double v : t) {
                    list.add(v);
                }
            }
            out.put(key, list);
        }
        return out;
    }

    private static Map<String, double[]> defaultThresholdMap() {
        Map<String, double[]> out = new LinkedHashMap<>();
        for (String key : DOMAINS) {
            out.put(key, DEFAULT_THRESHOLDS.clone());
        }
        return out;
    }

    private static boolean isPitcher(ClubhouseAbilityStatRow r) {
        return r.getIsPitcher() != null && r.getIsPitcher() == 1;
    }

    private static boolean isQualifyingFieldRow(ClubhouseAbilityStatRow r) {
        if (blank(r.getPosition()) || NON_FIELDING_POSITIONS.contains(r.getPosition().trim())) {
            return false;
        }
        return num(r.getTc()) > 0 || num(r.getPo()) > 0 || num(r.getA()) > 0 || num(r.getE()) > 0
                || num(r.getDp()) > 0 || num(r.getDefInn()) > 0 || num(r.getFieldingGs()) > 0
                || num(r.getPb()) > 0 || num(r.getCatcherCs()) > 0 || num(r.getCatcherSb()) > 0;
    }

    private static double rowOuts(ClubhouseAbilityStatRow r) {
        double ip = num(r.getIp());
        double recorded = num(r.getOutsRecorded());
        return (recorded > 0 || ip <= 0) ? recorded : sqlOutsFromIp(ip);
    }

    static double sqlOutsFromIp(double ip) {
        if (!(ip > 0)) {
            return 0.0;
        }
        double fl = Math.floor(ip);
        double frac = ip - fl;
        double rem = 0.0;
        if (frac >= 0.0000001) {
            long t = Math.round(frac * 10.0);
            if (t == 1) {
                rem = 1.0;
            } else if (t == 2) {
                rem = 2.0;
            } else if (t == 3 && frac < 0.31) {
                rem = 2.0;
            }
        }
        return fl * 3.0 + rem;
    }

    private static String baseballInnings(double decimalInnings) {
        long outs = Math.round(decimalInnings * 3.0);
        return fmtDecimal(Math.floorDiv(outs, 3) + (outs % 3) / 10.0, 1);
    }

    private static String positionsFromJson(String raw) {
        if (raw == null) {
            return null;
        }
        String s = raw.trim();
        if (s.isEmpty() || "[]".equals(s)) {
            return null;
        }
        if (s.startsWith("[") && s.endsWith("]")) {
            s = s.substring(1, s.length() - 1);
        }
        s = s.replace("\"", "").replace("[", "").replace("]", "").trim();
        return s.isEmpty() ? null : s;
    }

    /** 球员资料展示守位首项（优先 profilePositions，其次 positions）；供单球员评估与赛事批量评估复用。 */
    static String primaryPositionOf(List<ClubhouseAbilityStatRow> rows) {
        for (ClubhouseAbilityStatRow r : rows) {
            String p = firstPosition(r.getProfilePositions());
            if (p != null) {
                return p;
            }
        }
        for (ClubhouseAbilityStatRow r : rows) {
            String p = firstPosition(r.getPositions());
            if (p != null) {
                return p;
            }
        }
        return null;
    }

    private static String firstPosition(String raw) {
        String cleaned = positionsFromJson(raw);
        if (cleaned == null) {
            return null;
        }
        for (String part : cleaned.split("[、,，]")) {
            String t = part.trim();
            if (!t.isEmpty()) {
                return t;
            }
        }
        return null;
    }

    private static String positionGroup(String pos) {
        if (pos == null) {
            return "UTIL";
        }
        String n = pos.trim().toUpperCase(Locale.ROOT);
        return switch (n) {
            case "C" -> "C";
            case "1B" -> "1B";
            case "2B", "3B", "SS", "IF" -> "INF";
            case "LF", "CF", "RF", "OF" -> "OF";
            case "DH" -> "DH";
            case "P" -> "P";
            default -> "UTIL";
        };
    }

    private static List<String> positionGroups(String pos) {
        if (blank(pos)) {
            return List.of();
        }
        List<String> out = new ArrayList<>();
        for (String token : pos.split("[、,，]")) {
            String t = token.trim();
            if (!t.isEmpty()) {
                out.add(positionGroup(t));
            }
        }
        return out;
    }

    private static String primaryGroup(String pos) {
        for (String g : positionGroups(pos)) {
            if (!"UTIL".equals(g)) {
                return g;
            }
        }
        return "UTIL";
    }

    private static boolean inGroup(String pos, String group) {
        return positionGroups(pos).contains(group);
    }

    private static Integer yearOf(String gameday) {
        if (gameday == null || gameday.length() < 4) {
            return null;
        }
        try {
            return Integer.parseInt(gameday.substring(0, 4));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static double median(List<Double> values) {
        if (values.isEmpty()) {
            return 0.0;
        }
        List<Double> sorted = new ArrayList<>(values);
        sorted.sort(Comparator.naturalOrder());
        int n = sorted.size();
        return n % 2 == 1 ? sorted.get(n / 2) : (sorted.get(n / 2 - 1) + sorted.get(n / 2)) / 2.0;
    }

    private static double num(Double v) {
        return v == null ? 0.0 : v;
    }

    private static double dbl(Object raw, double fallback) {
        if (raw instanceof Number n) {
            double v = n.doubleValue();
            return Double.isFinite(v) ? v : fallback;
        }
        if (raw == null) {
            return fallback;
        }
        try {
            double v = Double.parseDouble(String.valueOf(raw).trim());
            return Double.isFinite(v) ? v : fallback;
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    /**
     * 将 Map/JSON 中的数值或字符串安全转为 Long；无法解析时返回 null。
     */
    public static Long asLong(Object raw) {
        if (raw instanceof Number n) {
            return n.longValue();
        }
        if (raw == null) {
            return null;
        }
        try {
            return Long.parseLong(String.valueOf(raw).trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static double clamp(double v, double min, double max) {
        return Math.max(min, Math.min(max, v));
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static double round3(double v) {
        return Math.round(v * 1000.0) / 1000.0;
    }

    private static String confidenceLabel(double reliability) {
        if (reliability >= 1.0 - 1e-9) {
            return SAMPLE_SUFFICIENT;
        }
        return reliability > 0.0 ? SAMPLE_REFERENCE : SAMPLE_INSUFFICIENT;
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String text(Object raw) {
        if (raw == null) {
            return null;
        }
        String s = String.valueOf(raw).trim();
        return s.isEmpty() ? null : s;
    }

    private static String fmtDecimal(double value, int decimals) {
        if (!Double.isFinite(value)) {
            return "0";
        }
        String s = String.format(Locale.ROOT, "%." + decimals + "f", value);
        s = s.replaceAll("0+$", "").replaceAll("\\.$", "");
        return "-0".equals(s) ? "0" : s;
    }

    private static String integer(double v) {
        return String.valueOf((int) Math.round(v));
    }

    private static final class PlayerYear {
        final Set<Long> games = new HashSet<>();
    }
}
