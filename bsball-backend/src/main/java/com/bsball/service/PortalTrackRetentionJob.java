package com.bsball.service;

import com.bsball.repository.PortalTrackEventRepository;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 用户行为埋点过期清理任务。
 * 配置 app.analytics.retention-days（默认 0 = 不清理）；开启后每日按 event_date 清理早于 today - retentionDays 的事件。
 */
@Component
public class PortalTrackRetentionJob {

    private final PortalTrackEventRepository portalTrackEventRepository;

    @Value(value = "${app.analytics.retention-days:0}")
    private int retentionDays;

    public PortalTrackRetentionJob(PortalTrackEventRepository portalTrackEventRepository) {
        this.portalTrackEventRepository = portalTrackEventRepository;
    }

    /**
     * 定时入口：每日 03:45 按 retention-days 清理过期事件。
     */
    @Scheduled(cron = "${app.analytics.retention-cron:0 45 3 * * *}", zone = "Asia/Shanghai")
    @Transactional
    public void scheduledPurge() {
        purgeExpired(LocalDate.now());
    }

    /**
     * 清理早于 today - retentionDays 的事件。
     *
     * @param today 基准日
     * @return 删除行数；未开启（retentionDays ≤ 0）返回 0
     */
    public int purgeExpired(LocalDate today) {
        if (this.retentionDays <= 0) {
            return 0;
        }
        LocalDate cutoff = today.minusDays(this.retentionDays);
        return this.portalTrackEventRepository.deleteByEventDateBefore(cutoff);
    }
}
