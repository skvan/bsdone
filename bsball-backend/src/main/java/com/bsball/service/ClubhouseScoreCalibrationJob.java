package com.bsball.service;

import com.bsball.model.entity.SysTenant;
import com.bsball.repository.SysTenantRepository;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 个人主场能力评估季度快照任务。
 * <p>每日凌晨检查并补做当季快照：对每个启用租户、每种运动类型，按联盟桶用加权统计、ESS 收缩、
 * 角色规则与橄榄型目标分位生成阈值并冻结对比池；已有当季快照的桶跳过。季度中途部署或跨季度停机后，
 * 次日凌晨自动补齐；样本不足的桶内部回退默认阈值，不影响评分输出。</p>
 */
@Component
@RequiredArgsConstructor
public class ClubhouseScoreCalibrationJob {
    private static final Logger log = LoggerFactory.getLogger(ClubhouseScoreCalibrationJob.class);
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final List<String> GAME_MODES = List.of("BASEBALL", "SOFTBALL");

    private final SysTenantRepository sysTenantRepository;
    private final ClubhouseAbilitySnapshotService snapshotService;
    private final AtomicBoolean running = new AtomicBoolean(false);

    /**
     * 每日 03:30（北京时间）检查并补做当季快照；每个租户/运动类型/联盟桶每季度只生成一次。
     */
    @Scheduled(cron = "${app.clubhouse.score-calibration-cron:0 30 3 * * *}", zone = "Asia/Shanghai")
    public void scheduledCalibration() {
        if (!running.compareAndSet(false, true)) {
            log.info("个人主场能力评分快照任务仍在执行，跳过本轮调度");
            return;
        }
        try {
            int generated = calibrateIfDue(LocalDate.now(ZONE));
            if (generated > 0) {
                log.info("个人主场能力评分季度快照完成：本次生成 {} 个联盟桶快照", generated);
            }
        } catch (RuntimeException ex) {
            log.warn("个人主场能力评分季度快照任务失败：{}", ex.getMessage(), ex);
        } finally {
            running.set(false);
        }
    }

    /**
     * 对指定日期所属季度生成快照；返回本次实际新生成的联盟桶数量。
     *
     * @param date 目标日期；为空时取当天（Asia/Shanghai）
     * @return 本次新生成的快照桶数量
     */
    public int calibrateIfDue(LocalDate date) {
        LocalDate target = date == null ? LocalDate.now(ZONE) : date;
        int count = 0;
        List<SysTenant> tenants = sysTenantRepository.findAll().stream()
                .filter(t -> t != null && t.getId() != null && t.getDeletedAt() == null && t.isActive())
                .toList();
        for (SysTenant tenant : tenants) {
            for (String mode : GAME_MODES) {
                try {
                    count += snapshotService.ensureQuarterSnapshots(tenant.getId(), mode, target);
                } catch (RuntimeException ex) {
                    log.warn("个人主场能力评分快照失败：tenantId={} gameMode={} error={}",
                            tenant.getId(), mode, ex.getMessage(), ex);
                }
            }
        }
        return count;
    }
}
