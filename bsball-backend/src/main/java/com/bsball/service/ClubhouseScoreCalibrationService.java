package com.bsball.service;

import com.bsball.config.TenantProperties;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 个人驾驶舱评分校准：金字塔分数曲线、季度校准阈值读写与分位计算。
 *
 * <p>评分不再使用 60 + 0.4a 的线性换算，而是把综合调整分 a（0–100 百分位制，经可靠性收缩）
 * 按分段线性曲线映射到 60–100 展示分，使各等级（固定 5 分一档）的球员占比呈金字塔。
 * 每个租户、运动类型、分项（overall / batting / pitching / fielding）各自保存一组 7 个分位阈值，
 * 由季度校准任务从全量球员的调整分分布计算，存放在 sys_config 的 {@value #CONFIG_KEY} 键中；
 * 缺失或非法时回退默认阈值。</p>
 */
@Service
@RequiredArgsConstructor
public class ClubhouseScoreCalibrationService {
    /** sys_config 中的校准配置键。 */
    public static final String CONFIG_KEY = "clubhouseScoreCalibration";
    public static final String DOMAIN_OVERALL = "overall";
    public static final String DOMAIN_BATTING = "batting";
    public static final String DOMAIN_PITCHING = "pitching";
    public static final String DOMAIN_FIELDING = "fielding";
    public static final List<String> DOMAINS = List.of(
            DOMAIN_OVERALL, DOMAIN_BATTING, DOMAIN_PITCHING, DOMAIN_FIELDING);

    /**
     * 目标金字塔累计占比（从低到高）：D 35%、C 24%、C+ 16%、B 11%、B+ 7%、A 4%、A+ 2%、S 1%。
     * 对应等级边界的累计分位：35 / 59 / 75 / 86 / 93 / 97 / 99。
     */
    static final double[] BAND_CUMULATIVE = {0.35, 0.59, 0.75, 0.86, 0.93, 0.97, 0.99};

    /**
     * 默认阈值（生产数据校准的初始值）：低于 c1 为 D(60–64)，c1..c7 依次为
     * C(65–69)、C+(70–74)、B(75–79)、B+(80–84)、A(85–89)、A+(90–94)、S(95–100)。
     */
    static final double[] DEFAULT_THRESHOLDS = {45.2, 51.3, 55.9, 59.7, 64.5, 69.6, 75.8};

    /** 校准样本下限：低于该数量的租户/运动类型不重算阈值（评分仍按默认/旧阈值正常输出）。 */
    private static final int MIN_CALIBRATION_SAMPLE = 8;

    private static final double[] SCORE_ANCHORS = {60.0, 64.5, 69.5, 74.5, 79.5, 84.5, 89.5, 94.5, 100.0};

    private final SysConfigService sysConfigService;
    private final TenantProperties tenantProperties;

    /**
     * 读取租户 + 运动类型 + 分项的 7 个阈值；配置缺失/非法时回退默认阈值。
     *
     * @param tenantId 租户 ID；为空时回退默认租户
     * @param gameMode BASEBALL / SOFTBALL
     * @return 分项到阈值数组的映射（四个分项都存在）
     */
    public Map<String, double[]> thresholds(Long tenantId, String gameMode) {
        long tid = tenantId != null ? tenantId : tenantProperties.getDefaultId();
        Map<String, double[]> out = defaultByDomain();
        try {
            Map<String, Object> modeMap = modeConfig(tid, gameMode);
            for (String domain : DOMAINS) {
                double[] parsed = readThresholds(modeMap.get(domain));
                if (parsed != null) {
                    out.put(domain, parsed);
                }
            }
        } catch (RuntimeException ignored) {
            // 配置读取失败时保持默认阈值，评分不受影响
        }
        return out;
    }

    /**
     * 判断租户 + 运动类型在指定季度是否已完成四个分项的校准。
     *
     * @param tenantId 租户 ID
     * @param gameMode BASEBALL / SOFTBALL
     * @param quarter  季度标识（如 2026-Q4）
     * @return 季度匹配且四个分项阈值均有效时为 true
     */
    public boolean isCalibratedForQuarter(long tenantId, String gameMode, String quarter) {
        if (quarter == null || quarter.isBlank()) {
            return false;
        }
        Map<String, Object> modeMap = modeConfig(tenantId, gameMode);
        if (!quarter.equals(String.valueOf(modeMap.get("quarter")))) {
            return false;
        }
        for (String domain : DOMAINS) {
            if (readThresholds(modeMap.get(domain)) == null) {
                return false;
            }
        }
        return true;
    }

    /**
     * 保存某租户 + 运动类型的当季校准结果（保留其他运动类型配置）。
     *
     * @param tenantId     租户 ID
     * @param gameMode     BASEBALL / SOFTBALL
     * @param calibrated   分项到 7 个阈值数组的映射；非法分项会被忽略
     * @param sampleCounts 分项到校准样本数的映射，可为空
     * @param quarter      季度标识（如 2026-Q4）
     * @param calibratedAt 校准日期（如 2026-12-17）
     */
    public void saveCalibration(long tenantId, String gameMode, Map<String, double[]> calibrated,
            Map<String, Integer> sampleCounts, String quarter, String calibratedAt) {
        String mode = normalizeMode(gameMode);
        Map<String, Object> config = sysConfigService.getConfig(tenantId);
        Map<String, Object> root = new LinkedHashMap<>(asMap(config.get(CONFIG_KEY)));
        Map<String, Object> modes = new LinkedHashMap<>(asMap(root.get("gameModes")));
        Map<String, Object> modeMap = new LinkedHashMap<>();
        modeMap.put("quarter", quarter);
        modeMap.put("calibratedAt", calibratedAt == null ? "" : calibratedAt);
        for (String domain : DOMAINS) {
            double[] values = calibrated == null ? null : calibrated.get(domain);
            if (!isValid(values)) {
                continue;
            }
            List<Double> list = new ArrayList<>();
            for (double value : values) {
                list.add(value);
            }
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("thresholds", list);
            entry.put("sampleCount", sampleCounts == null ? 0 : sampleCounts.getOrDefault(domain, 0));
            modeMap.put(domain, entry);
        }
        modes.put(mode, modeMap);
        root.put("gameModes", modes);
        Map<String, Object> update = new LinkedHashMap<>();
        update.put(CONFIG_KEY, root);
        sysConfigService.updateConfig(tenantId, update);
    }

    /**
     * 从调整分样本计算 7 个分位阈值；样本不足或无法形成严格递增阈值时返回 null。
     *
     * @param adjustedScores 调整分样本，允许 null 或含空值/非有限值
     * @return 7 个严格递增阈值；样本不足（少于 8 个）或无效时返回 null
     */
    public double[] calibrate(List<Double> adjustedScores) {
        if (adjustedScores == null) {
            return null;
        }
        List<Double> values = new ArrayList<>();
        for (Double score : adjustedScores) {
            if (score != null && !score.isNaN() && !score.isInfinite()) {
                values.add(score);
            }
        }
        int n = values.size();
        if (n < MIN_CALIBRATION_SAMPLE) {
            return null;
        }
        Collections.sort(values);
        double[] result = new double[BAND_CUMULATIVE.length];
        for (int i = 0; i < BAND_CUMULATIVE.length; i++) {
            double pos = BAND_CUMULATIVE[i] * (n - 1);
            int lo = (int) Math.floor(pos);
            int hi = (int) Math.ceil(pos);
            double low = values.get(lo);
            double high = values.get(hi);
            double value = low + (high - low) * (pos - lo);
            result[i] = Math.round(value * 1000.0) / 1000.0;
        }
        return isValid(result) ? result : null;
    }

    /**
     * 把综合调整分（0–100 百分位制）按分段线性曲线换算为 60–100 展示分。
     *
     * <p>阈值 c1..c7 对应等级边界：c1→64.5（四舍五入为 65 分 C），c2→69.5（70 分 C+），依此类推，
     * c7→94.5（95 分 S）；低于 c1 落到 60–64 D，高于 c7 落到 95–100 S。</p>
     *
     * @param adjusted   综合调整分（0–100 百分位制，越界截断）
     * @param thresholds 7 个校准阈值；缺失或非法时回退默认阈值
     * @return 60–100 的整数展示分
     */
    public static int score(double adjusted, double[] thresholds) {
        double[] t = isValid(thresholds) ? thresholds : DEFAULT_THRESHOLDS;
        double a = Math.max(0.0, Math.min(100.0, adjusted));
        double[] xs = {0.0, t[0], t[1], t[2], t[3], t[4], t[5], t[6], 100.0};
        int segment = xs.length - 2;
        for (int i = 0; i < xs.length - 1; i++) {
            if (a < xs[i + 1]) {
                segment = i;
                break;
            }
        }
        double x0 = xs[segment];
        double x1 = xs[segment + 1];
        double y0 = SCORE_ANCHORS[segment];
        double y1 = SCORE_ANCHORS[segment + 1];
        double value = x1 <= x0 ? y1 : y0 + (a - x0) / (x1 - x0) * (y1 - y0);
        return (int) Math.round(Math.max(60.0, Math.min(100.0, value)));
    }

    /**
     * 默认分项阈值映射（每次返回新数组副本）。
     *
     * @return 四个分项各自的默认 7 阈值
     */
    public static Map<String, double[]> defaultByDomain() {
        Map<String, double[]> out = new LinkedHashMap<>();
        for (String domain : DOMAINS) {
            out.put(domain, DEFAULT_THRESHOLDS.clone());
        }
        return out;
    }

    /**
     * 默认阈值副本。
     *
     * @return 默认 7 阈值数组的新副本
     */
    public static double[] defaultThresholds() {
        return DEFAULT_THRESHOLDS.clone();
    }

    /**
     * 当前日期所属季度标识（如 2026-Q4）。
     *
     * @param date 日期；为空时取当天
     * @return 季度标识
     */
    public static String quarterOf(LocalDate date) {
        LocalDate value = date == null ? LocalDate.now() : date;
        int quarter = (value.getMonthValue() - 1) / 3 + 1;
        return value.getYear() + "-Q" + quarter;
    }

    static boolean isValid(double[] thresholds) {
        if (thresholds == null || thresholds.length != BAND_CUMULATIVE.length) {
            return false;
        }
        for (int i = 0; i < thresholds.length; i++) {
            double v = thresholds[i];
            if (Double.isNaN(v) || Double.isInfinite(v) || v <= 0.0 || v >= 100.0) {
                return false;
            }
            if (i > 0 && v <= thresholds[i - 1]) {
                return false;
            }
        }
        return true;
    }

    private Map<String, Object> modeConfig(long tenantId, String gameMode) {
        Map<String, Object> root = asMap(sysConfigService.getConfig(tenantId).get(CONFIG_KEY));
        return asMap(asMap(root.get("gameModes")).get(normalizeMode(gameMode)));
    }

    private static String normalizeMode(String raw) {
        if (raw == null || raw.isBlank()) {
            return "BASEBALL";
        }
        String mode = raw.trim().toUpperCase(Locale.ROOT);
        return "SOFTBALL".equals(mode) ? "SOFTBALL" : "BASEBALL";
    }

    private static double[] readThresholds(Object raw) {
        Object value = raw;
        if (raw instanceof Map<?, ?> map) {
            value = map.get("thresholds");
        }
        if (!(value instanceof List<?> list) || list.size() != BAND_CUMULATIVE.length) {
            return null;
        }
        double[] out = new double[BAND_CUMULATIVE.length];
        for (int i = 0; i < BAND_CUMULATIVE.length; i++) {
            Object item = list.get(i);
            if (!(item instanceof Number number)) {
                return null;
            }
            out[i] = number.doubleValue();
        }
        return isValid(out) ? out : null;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object raw) {
        return raw instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }
}
