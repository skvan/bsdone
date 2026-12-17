package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.model.entity.SysTenant;
import com.bsball.repository.SysTenantRepository;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 个人驾驶舱评分金字塔季度校准任务。
 *
 * <p>每日凌晨检查当前季度：对每个启用租户、每种运动类型（BASEBALL / SOFTBALL），若本季度尚未校准，
 * 则用全量球员生涯口径重算 overall / batting / pitching / fielding 的调整分分布，取分位阈值并写入
 * sys_config。季度中途部署或跨季度停机后，次日凌晨会自动补做本季度校准；样本不足的租户保留默认/旧阈值，
 * 不影响评分输出。</p>
 */
@Component
@RequiredArgsConstructor
public class ClubhouseScoreCalibrationJob {
    private static final Logger log = LoggerFactory.getLogger(ClubhouseScoreCalibrationJob.class);
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final List<String> GAME_MODES = List.of("BASEBALL", "SOFTBALL");

    private final SysTenantRepository sysTenantRepository;
    private final ClubhouseEvaluationService evaluationService;
    private final ClubhouseScoreCalibrationService calibrationService;
    private final AtomicBoolean running = new AtomicBoolean(false);

    /**
     * 每日 03:30（北京时间）检查并补做当季校准；实际每个季度每租户每运动类型只重算一次。
     */
    @Scheduled(cron = "${app.clubhouse.score-calibration-cron:0 30 3 * * *}", zone = "Asia/Shanghai")
    public void scheduledCalibration() {
        if (!running.compareAndSet(false, true)) {
            log.info("个人驾驶舱评分校准任务仍在执行，跳过本轮调度");
            return;
        }
        try {
            int calibrated = calibrateIfDue(LocalDate.now(ZONE));
            if (calibrated > 0) {
                log.info("个人驾驶舱评分季度校准完成：本次校准 {} 个租户/运动类型", calibrated);
            }
        } catch (RuntimeException ex) {
            log.warn("个人驾驶舱评分季度校准任务失败：{}", ex.getMessage(), ex);
        } finally {
            running.set(false);
        }
    }

    /**
     * 对指定日期所属季度执行校准；返回本次实际重算的租户/运动类型数量。
     *
     * @param date 目标日期；为空时取当天（Asia/Shanghai）
     * @return 本次实际重算并写入配置的租户/运动类型数量
     */
    public int calibrateIfDue(LocalDate date) {
        LocalDate target = date == null ? LocalDate.now(ZONE) : date;
        String quarter = ClubhouseScoreCalibrationService.quarterOf(target);
        int count = 0;
        List<SysTenant> tenants = sysTenantRepository.findAll().stream()
                .filter(t -> t != null && t.getId() != null && t.getDeletedAt() == null && t.isActive())
                .toList();
        for (SysTenant tenant : tenants) {
            for (String mode : GAME_MODES) {
                try {
                    if (calibrateTenantMode(tenant.getId(), mode, quarter, target)) {
                        count++;
                    }
                } catch (RuntimeException ex) {
                    log.warn("个人驾驶舱评分校准失败：tenantId={} gameMode={} error={}",
                            tenant.getId(), mode, ex.getMessage(), ex);
                }
            }
        }
        return count;
    }

    private boolean calibrateTenantMode(long tenantId, String gameMode, String quarter,
            LocalDate date) {
        if (calibrationService.isCalibratedForQuarter(tenantId, gameMode, quarter)) {
            return false;
        }
        CurrentUserHolder.set(null, tenantId);
        try {
            Map<String, List<Double>> distributions = evaluationService.calibrationDistributions(gameMode);
            Map<String, double[]> thresholds = new LinkedHashMap<>();
            Map<String, Integer> sampleCounts = new LinkedHashMap<>();
            for (String domain : ClubhouseScoreCalibrationService.DOMAINS) {
                List<Double> values = distributions == null ? null : distributions.get(domain);
                double[] calibrated = calibrationService.calibrate(values);
                if (calibrated != null) {
                    thresholds.put(domain, calibrated);
                    sampleCounts.put(domain, values.size());
                }
            }
            if (thresholds.size() < ClubhouseScoreCalibrationService.DOMAINS.size()) {
                log.info("个人驾驶舱评分校准样本不足，保留原阈值：tenantId={} gameMode={} domains={}",
                        tenantId, gameMode, thresholds.keySet());
                return false;
            }
            calibrationService.saveCalibration(tenantId, gameMode, thresholds, sampleCounts,
                    quarter, date.toString());
            return true;
        } finally {
            CurrentUserHolder.clear();
        }
    }
}
