package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.core.CurrentUserHolder;
import com.bsball.service.ApiPermissionService;
import com.bsball.service.PortalAnalyticsService;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 用户行为分析后台接口（仅系统超管可见）。
 * 守卫：未登录 401；非超管 403；仅超管可读聚合数据（菜单/API 种子与过滤器层另有门禁）。
 */
@RestController
@RequestMapping(value = "/sys/analytics")
public class SysAnalyticsApi {

    private final PortalAnalyticsService portalAnalyticsService;
    private final ApiPermissionService apiPermissionService;

    public SysAnalyticsApi(PortalAnalyticsService portalAnalyticsService, ApiPermissionService apiPermissionService) {
        this.portalAnalyticsService = portalAnalyticsService;
        this.apiPermissionService = apiPermissionService;
    }

    /**
     * 总览：KPI、按日趋势、用户构成。
     */
    @GetMapping(value = "/overview")
    public Result<?> overview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) String channel) {
        Result<Object> denied = guard();
        if (denied != null) {
            return denied;
        }
        return Result.ok(portalAnalyticsService.overview(from, to, normalizeTenantId(tenantId), channel));
    }

    /**
     * 页面排行。
     */
    @GetMapping(value = "/pages")
    public Result<?> pages(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) String channel,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) Integer limit) {
        Result<Object> denied = guard();
        if (denied != null) {
            return denied;
        }
        return Result.ok(portalAnalyticsService.pages(from, to, normalizeTenantId(tenantId), channel, sort, limit));
    }

    /**
     * 功能热度榜。
     */
    @GetMapping(value = "/features")
    public Result<?> features(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) String channel) {
        Result<Object> denied = guard();
        if (denied != null) {
            return denied;
        }
        return Result.ok(portalAnalyticsService.features(from, to, normalizeTenantId(tenantId), channel));
    }

    /**
     * 访问路径：入口页 / 退出页 / 页面流转 / 典型路径。
     */
    @GetMapping(value = "/flows")
    public Result<?> flows(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) String channel) {
        Result<Object> denied = guard();
        if (denied != null) {
            return denied;
        }
        return Result.ok(portalAnalyticsService.flows(from, to, normalizeTenantId(tenantId), channel));
    }

    private Result<Object> guard() {
        Long uid = CurrentUserHolder.get();
        if (uid == null) {
            return Result.fail(401, "请先登录");
        }
        if (!this.apiPermissionService.isSuperAdmin(uid)) {
            return Result.fail(403, "仅超级管理员可查看");
        }
        return null;
    }

    private static long normalizeTenantId(Long tenantId) {
        return tenantId != null && tenantId > 0 ? tenantId : 0L;
    }
}
