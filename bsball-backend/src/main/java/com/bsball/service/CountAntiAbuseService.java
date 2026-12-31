/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.service.CountAntiAbuseService
 *  com.bsball.utils.PortalVisitPathUtil
 *  com.github.benmanes.caffeine.cache.Cache
 *  com.github.benmanes.caffeine.cache.Caffeine
 *  jakarta.annotation.PostConstruct
 *  org.springframework.beans.factory.annotation.Value
 *  org.springframework.stereotype.Service
 */
package com.bsball.service;

import com.bsball.utils.PortalVisitPathUtil;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.annotation.PostConstruct;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/*
 * Exception performing whole class analysis ignored.
 */
@Service
public class CountAntiAbuseService {
    @Value(value="${app.count-abuse.enabled:true}")
    private boolean enabled;
    @Value(value="${app.count-abuse.portal-pv-dedup-sec:20}")
    private int portalPvDedupSec;
    @Value(value="${app.count-abuse.notice-view-dedup-sec:300}")
    private int noticeViewDedupSec;
    @Value(value="${app.count-abuse.devtools-report-dedup-sec:600}")
    private int devtoolsReportDedupSec;
    @Value(value="${app.count-abuse.portal-feedback-dedup-sec:45}")
    private int portalFeedbackDedupSec;
    @Value(value="${app.count-abuse.portal-feedback-captcha-dedup-sec:3}")
    private int portalFeedbackCaptchaDedupSec;
    @Value(value="${app.count-abuse.portal-track-limit:240}")
    private int portalTrackLimit;
    @Value(value="${app.count-abuse.portal-track-window-sec:60}")
    private int portalTrackWindowSec;
    private Cache<String, Boolean> portalPvDedup;
    private Cache<String, Boolean> noticeViewDedup;
    private Cache<String, Boolean> devtoolsReportDedup;
    private Cache<String, Boolean> portalFeedbackDedup;
    private Cache<String, Boolean> portalFeedbackCaptchaDedup;
    private Cache<String, AtomicInteger> portalTrackCounter;

    @PostConstruct
    void init() {
        int pvSec = Math.max(5, this.portalPvDedupSec);
        int nvSec = Math.max(30, this.noticeViewDedupSec);
        int dtSec = Math.max(60, this.devtoolsReportDedupSec);
        int fbSec = Math.max(15, this.portalFeedbackDedupSec);
        int fbCaptchaSec = Math.max(1, this.portalFeedbackCaptchaDedupSec);
        int ptSec = Math.max(10, this.portalTrackWindowSec);
        this.portalPvDedup = Caffeine.newBuilder().expireAfterWrite((long)pvSec, TimeUnit.SECONDS).maximumSize(200000L).build();
        this.noticeViewDedup = Caffeine.newBuilder().expireAfterWrite((long)nvSec, TimeUnit.SECONDS).maximumSize(200000L).build();
        this.devtoolsReportDedup = Caffeine.newBuilder().expireAfterWrite((long)dtSec, TimeUnit.SECONDS).maximumSize(100000L).build();
        this.portalFeedbackDedup = Caffeine.newBuilder().expireAfterWrite((long)fbSec, TimeUnit.SECONDS).maximumSize(100000L).build();
        this.portalFeedbackCaptchaDedup = Caffeine.newBuilder().expireAfterWrite((long)fbCaptchaSec, TimeUnit.SECONDS).maximumSize(100000L).build();
        this.portalTrackCounter = Caffeine.newBuilder().expireAfterWrite((long)ptSec, TimeUnit.SECONDS).maximumSize(200000L).build();
    }

    /**
     * 用户行为埋点访客级限流：同一访客在窗口内最多入库 portal-track-limit 条（默认 60 秒 240 条）。
     * 注意：窗口按 key 首次写入起算（expireAfterWrite），超限后窗口内持续拒绝。
     *
     * @param visitorId 访客匿名 ID（portal_vid）
     * @return true 表示允许本条入库
     */
    public boolean acquirePortalTrack(String visitorId) {
        if (!this.enabled) {
            return true;
        }
        String key = visitorId != null && !visitorId.isBlank() ? visitorId : "unknown";
        AtomicInteger counter = this.portalTrackCounter.get(key, k -> new AtomicInteger(0));
        return counter.incrementAndGet() <= this.portalTrackLimit;
    }

    public boolean acquirePortalPv(String visitorId, String clientIp, String path) {
        if (!this.enabled) {
            return true;
        }
        String p = CountAntiAbuseService.normalizePath((String)path);
        String key = visitorId != null && !visitorId.isBlank() ? "v:" + visitorId + ":" + p : "ip:" + CountAntiAbuseService.safeIp((String)clientIp) + ":" + p;
        return this.portalPvDedup.asMap().putIfAbsent(key, Boolean.TRUE) == null;
    }

    public boolean acquireNoticeView(String clientIp, Long noticeId) {
        if (!this.enabled) {
            return true;
        }
        if (noticeId == null) {
            return false;
        }
        String key = CountAntiAbuseService.safeIp((String)clientIp) + ":n:" + noticeId;
        return this.noticeViewDedup.asMap().putIfAbsent(key, Boolean.TRUE) == null;
    }

    public boolean acquireDevtoolsReport(String visitorId, String clientIp) {
        if (!this.enabled) {
            return true;
        }
        String key = visitorId != null && !visitorId.isBlank() ? "devtools:v:" + visitorId : "devtools:ip:" + CountAntiAbuseService.safeIp((String)clientIp);
        return this.devtoolsReportDedup.asMap().putIfAbsent(key, Boolean.TRUE) == null;
    }

    public boolean acquirePortalFeedback(String clientIp, long tenantId) {
        if (!this.enabled) {
            return true;
        }
        String key = "fb:" + tenantId + ":" + CountAntiAbuseService.safeIp((String)clientIp);
        return this.portalFeedbackDedup.asMap().putIfAbsent(key, Boolean.TRUE) == null;
    }

    public boolean acquirePortalFeedbackCaptcha(String clientIp, long tenantId) {
        if (!this.enabled) {
            return true;
        }
        String key = "fb-captcha:" + tenantId + ":" + CountAntiAbuseService.safeIp((String)clientIp);
        return this.portalFeedbackCaptchaDedup.asMap().putIfAbsent(key, Boolean.TRUE) == null;
    }

    private static String safeIp(String ip) {
        if (ip == null || ip.isBlank()) {
            return "unknown";
        }
        return ip.length() > 128 ? ip.substring(0, 128) : ip;
    }

    private static String normalizePath(String path) {
        String p = PortalVisitPathUtil.normalizeForPv((String)path);
        if (p == null || p.isBlank()) {
            return "/";
        }
        return p;
    }
}

