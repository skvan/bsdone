package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.config.TenantProperties;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseScoreCalibrationServiceTest {
    @Mock
    private SysConfigService sysConfigService;
    @Mock
    private TenantProperties tenantProperties;
    @InjectMocks
    private ClubhouseScoreCalibrationService service;

    private static final double[] DEFAULT = {45.2, 51.3, 55.9, 59.7, 64.5, 69.6, 75.8};

    @Test
    @DisplayName("金字塔换算：阈值边界按 64.5/69.5/.../94.5 锚点四舍五入，越界截断到 60–100")
    void scoreMapsAdjustedScoreThroughCalibratedCurve() {
        assertEquals(60, ClubhouseScoreCalibrationService.score(0, DEFAULT));
        assertEquals(60, ClubhouseScoreCalibrationService.score(-10, DEFAULT));
        assertEquals(64, ClubhouseScoreCalibrationService.score(45.19, DEFAULT));
        assertEquals(65, ClubhouseScoreCalibrationService.score(45.2, DEFAULT));
        assertEquals(70, ClubhouseScoreCalibrationService.score(51.3, DEFAULT));
        assertEquals(75, ClubhouseScoreCalibrationService.score(55.9, DEFAULT));
        assertEquals(80, ClubhouseScoreCalibrationService.score(59.7, DEFAULT));
        assertEquals(85, ClubhouseScoreCalibrationService.score(64.5, DEFAULT));
        assertEquals(90, ClubhouseScoreCalibrationService.score(69.6, DEFAULT));
        assertEquals(95, ClubhouseScoreCalibrationService.score(75.8, DEFAULT));
        assertEquals(100, ClubhouseScoreCalibrationService.score(100, DEFAULT));
        assertEquals(100, ClubhouseScoreCalibrationService.score(120, DEFAULT));
        // 非法阈值回退默认
        assertEquals(65, ClubhouseScoreCalibrationService.score(45.2, new double[]{1, 2, 3}));
    }

    @Test
    @DisplayName("分位校准：按 35/59/75/86/93/97/99 累计分位取阈值")
    void calibrateTakesPyramidQuantiles() {
        List<Double> scores = new ArrayList<>();
        for (int i = 1; i <= 100; i++) {
            scores.add((double) i);
        }
        double[] thresholds = service.calibrate(scores);
        assertNotNull(thresholds);
        assertArrayEquals(new double[]{35.65, 59.41, 75.25, 86.14, 93.07, 97.03, 99.01}, thresholds, 0.0001);
        assertEquals(60, ClubhouseScoreCalibrationService.score(0, thresholds));
        // 低于 8 个样本或无法形成递增阈值时返回 null，由调用方保留默认/旧阈值
        assertNull(service.calibrate(List.of(1.0, 2.0, 3.0)));
        assertNull(service.calibrate(List.of(50.0, 50.0, 50.0, 50.0, 50.0, 50.0, 50.0, 50.0)));
        assertNull(service.calibrate(null));
    }

    @Test
    @DisplayName("阈值读取：优先使用 sys_config 中本租户本运动类型校准值，缺失/非法回退默认")
    void thresholdsReadsStoredCalibrationOrFallsBackToDefault() {
        double[] stored = {40.0, 48.0, 54.0, 60.0, 66.0, 72.0, 80.0};
        when(sysConfigService.getConfig(1L)).thenReturn(Map.of(
                ClubhouseScoreCalibrationService.CONFIG_KEY, configWithMode("BASEBALL", stored)));
        Map<String, double[]> values = service.thresholds(1L, "BASEBALL");
        assertArrayEquals(stored, values.get("overall"));
        assertArrayEquals(stored, values.get("batting"));
        assertArrayEquals(stored, values.get("pitching"));
        assertArrayEquals(stored, values.get("fielding"));

        when(sysConfigService.getConfig(2L)).thenReturn(Map.of());
        assertArrayEquals(DEFAULT, service.thresholds(2L, "BASEBALL").get("overall"));

        when(tenantProperties.getDefaultId()).thenReturn(1L);
        assertArrayEquals(stored, service.thresholds(null, "baseball").get("overall"));
    }

    @Test
    @DisplayName("季度校准保存：写入当前模式并保留其他模式与当季标记")
    void saveCalibrationMergesModeAndRecordsQuarter() {
        Map<String, Object> existing = configWithMode("SOFTBALL", new double[]{41, 49, 55, 61, 67, 73, 81});
        when(sysConfigService.getConfig(1L)).thenReturn(Map.of(
                ClubhouseScoreCalibrationService.CONFIG_KEY, existing));
        double[] baseball = {40, 48, 54, 60, 66, 72, 80};
        Map<String, double[]> calibrated = new LinkedHashMap<>();
        for (String domain : ClubhouseScoreCalibrationService.DOMAINS) {
            calibrated.put(domain, baseball);
        }
        Map<String, Integer> samples = Map.of("overall", 396, "batting", 245, "pitching", 107, "fielding", 379);

        service.saveCalibration(1L, "BASEBALL", calibrated, samples, "2026-Q4", "2026-12-17");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(sysConfigService).updateConfig(eq(1L), captor.capture());
        Map<String, Object> root = (Map<String, Object>) captor.getValue()
                .get(ClubhouseScoreCalibrationService.CONFIG_KEY);
        Map<String, Object> modes = (Map<String, Object>) root.get("gameModes");
        assertTrue(modes.containsKey("SOFTBALL"));
        Map<String, Object> baseballMode = (Map<String, Object>) modes.get("BASEBALL");
        assertEquals("2026-Q4", baseballMode.get("quarter"));
        assertEquals("2026-12-17", baseballMode.get("calibratedAt"));
        for (String domain : ClubhouseScoreCalibrationService.DOMAINS) {
            Map<String, Object> entry = (Map<String, Object>) baseballMode.get(domain);
            assertEquals(samples.get(domain), entry.get("sampleCount"));
            assertNotNull(entry.get("thresholds"));
        }
    }

    @Test
    @DisplayName("当季校准判断：季度匹配且四个分项阈值齐全才算完成")
    void isCalibratedForQuarterChecksQuarterAndAllDomains() {
        double[] stored = {40, 48, 54, 60, 66, 72, 80};
        when(sysConfigService.getConfig(1L)).thenReturn(Map.of(
                ClubhouseScoreCalibrationService.CONFIG_KEY, configWithMode("BASEBALL", stored)));
        assertTrue(service.isCalibratedForQuarter(1L, "BASEBALL", "2026-Q4"));
        assertFalse(service.isCalibratedForQuarter(1L, "BASEBALL", "2027-Q1"));
        assertFalse(service.isCalibratedForQuarter(1L, "SOFTBALL", "2026-Q4"));
    }

    @Test
    @DisplayName("季度标识按自然季度划分")
    void quarterOfDateUsesCalendarQuarters() {
        assertEquals("2026-Q1", ClubhouseScoreCalibrationService.quarterOf(LocalDate.of(2026, 1, 1)));
        assertEquals("2026-Q1", ClubhouseScoreCalibrationService.quarterOf(LocalDate.of(2026, 3, 31)));
        assertEquals("2026-Q2", ClubhouseScoreCalibrationService.quarterOf(LocalDate.of(2026, 4, 1)));
        assertEquals("2026-Q4", ClubhouseScoreCalibrationService.quarterOf(LocalDate.of(2026, 10, 1)));
        assertEquals("2026-Q4", ClubhouseScoreCalibrationService.quarterOf(LocalDate.of(2026, 12, 31)));
        assertEquals("2027-Q1", ClubhouseScoreCalibrationService.quarterOf(LocalDate.of(2027, 1, 1)));
    }

    private static Map<String, Object> configWithMode(String mode, double[] thresholds) {
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("thresholds", arrayToList(thresholds));
        entry.put("sampleCount", 100);
        Map<String, Object> modeMap = new LinkedHashMap<>();
        modeMap.put("quarter", "2026-Q4");
        modeMap.put("calibratedAt", "2026-12-17");
        for (String domain : ClubhouseScoreCalibrationService.DOMAINS) {
            modeMap.put(domain, entry);
        }
        Map<String, Object> modes = new LinkedHashMap<>();
        modes.put(mode, modeMap);
        Map<String, Object> root = new LinkedHashMap<>();
        root.put("gameModes", modes);
        return root;
    }

    private static List<Double> arrayToList(double[] values) {
        List<Double> list = new ArrayList<>();
        for (double value : values) {
            list.add(value);
        }
        return list;
    }
}
