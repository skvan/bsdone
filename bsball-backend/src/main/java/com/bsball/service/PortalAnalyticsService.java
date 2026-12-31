package com.bsball.service;

import com.bsball.repository.PortalTrackEventRepository;
import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * 用户行为分析聚合服务（仅超管接口调用）。
 * 口径见设计文档 §7：区间 [from, to] 按 event_date 闭区间；tenantId = 0 表示全部租户；channel 空串表示全部。
 */
@Service
public class PortalAnalyticsService {

    static final int DEFAULT_RANGE_DAYS = 14;
    static final int MAX_RANGE_DAYS = 366;
    static final int DEFAULT_PAGE_LIMIT = 20;
    static final int MAX_PAGE_LIMIT = 100;
    static final int FLOW_LIMIT = 10;
    static final int TRANSITION_LIMIT = 20;

    private final PortalTrackEventRepository portalTrackEventRepository;

    public PortalAnalyticsService(PortalTrackEventRepository portalTrackEventRepository) {
        this.portalTrackEventRepository = portalTrackEventRepository;
    }

    // ---------- 区间 ----------

    /**
     * 解析统计区间：from/to 同时提供才生效（颠倒交换、跨度上限 366 天），否则按近 14 天。
     *
     * @param from 起始日（可空）
     * @param to   结束日（可空）
     * @return 归一化区间
     */
    public static AnalyticsRange resolveRange(LocalDate from, LocalDate to) {
        return resolveRange(from, to, LocalDate.now());
    }

    static AnalyticsRange resolveRange(LocalDate from, LocalDate to, LocalDate today) {
        if (from != null && to != null) {
            boolean reversed = from.isAfter(to);
            LocalDate f = reversed ? to : from;
            LocalDate t = reversed ? from : to;
            if (ChronoUnit.DAYS.between(f, t) + 1 > MAX_RANGE_DAYS) {
                f = t.minusDays(MAX_RANGE_DAYS - 1L);
            }
            int days = (int) (ChronoUnit.DAYS.between(f, t) + 1);
            return new AnalyticsRange(f, t, days);
        }
        LocalDate end = today != null ? today : LocalDate.now();
        LocalDate start = end.minusDays(DEFAULT_RANGE_DAYS - 1L);
        return new AnalyticsRange(start, end, DEFAULT_RANGE_DAYS);
    }

    static String normalizeChannel(String channel) {
        if (channel == null) {
            return "";
        }
        String c = channel.trim();
        return "portal".equals(c) || "member".equals(c) ? c : "";
    }

    // ---------- 总览 ----------

    /**
     * 总览：KPI、按日趋势（补零）、用户构成。
     *
     * @param from     起始日（可空）
     * @param to       结束日（可空）
     * @param tenantId 租户 ID（0=全部租户）
     * @param channel  渠道（空=全部）
     * @return 总览 DTO
     */
    public OverviewDto overview(LocalDate from, LocalDate to, long tenantId, String channel) {
        AnalyticsRange range = resolveRange(from, to);
        String ch = normalizeChannel(channel);
        PortalTrackEventRepository.OverviewTotalsProjection totals =
                portalTrackEventRepository.aggregateOverviewTotals(tenantId, range.from(), range.to(), ch);
        long pv = totals == null ? 0L : totals.getPv();
        long uv = totals == null ? 0L : totals.getUv();
        long sessions = totals == null ? 0L : totals.getSessions();
        long loggedUsers = totals == null ? 0L : totals.getLoggedUsers();
        double avgDurationMs = totals == null ? 0.0 : totals.getAvgDurationMs();
        long loggedUv = portalTrackEventRepository.countLoggedVisitors(tenantId, range.from(), range.to(), ch);
        long newUv = portalTrackEventRepository.countNewVisitors(tenantId, range.from(), range.to(), ch);
        long bounceSessions = portalTrackEventRepository.countBounceSessions(tenantId, range.from(), range.to(), ch);

        Kpis kpis = new Kpis(
                pv, uv, sessions, loggedUsers,
                ratio(loggedUv, uv),
                ratio(newUv, uv),
                ratio(pv, sessions),
                avgDurationMs,
                ratio(bounceSessions, sessions));
        List<DailyPoint> series = buildSeries(range, tenantId, ch);
        Composition composition = buildComposition(range, tenantId, ch, uv, loggedUv, newUv);
        return new OverviewDto(range, kpis, series, composition);
    }

    private List<DailyPoint> buildSeries(AnalyticsRange range, long tenantId, String ch) {
        Map<LocalDate, PortalTrackEventRepository.DailyProjection> byDate = new HashMap<>();
        for (PortalTrackEventRepository.DailyProjection row
                : nullToEmpty(portalTrackEventRepository.aggregateDaily(tenantId, range.from(), range.to(), ch))) {
            if (row != null && row.getEventDate() != null) {
                byDate.put(row.getEventDate(), row);
            }
        }
        List<DailyPoint> series = new ArrayList<>();
        for (LocalDate d = range.from(); !d.isAfter(range.to()); d = d.plusDays(1)) {
            PortalTrackEventRepository.DailyProjection r = byDate.get(d);
            series.add(r == null
                    ? new DailyPoint(d, 0L, 0L, 0L, 0L)
                    : new DailyPoint(d, r.getPv(), r.getUv(), r.getSessions(), r.getLoggedUsers()));
        }
        return series;
    }

    private Composition buildComposition(AnalyticsRange range, long tenantId, String ch, long uv, long loggedUv, long newUv) {
        List<DeviceItem> devices = new ArrayList<>();
        for (PortalTrackEventRepository.DeviceProjection r
                : nullToEmpty(portalTrackEventRepository.aggregateDevice(tenantId, range.from(), range.to(), ch))) {
            if (r != null) {
                devices.add(new DeviceItem(r.getDeviceType(), r.getUv(), r.getPv()));
            }
        }
        long[] buckets = new long[4];
        long totalUsers = 0L;
        long revisitUsers = 0L;
        for (PortalTrackEventRepository.ActiveDaysProjection r
                : nullToEmpty(portalTrackEventRepository.aggregateActiveDays(tenantId, range.from(), range.to(), ch))) {
            if (r == null) {
                continue;
            }
            long d = r.getActiveDays();
            long u = r.getUsers();
            totalUsers += u;
            if (d <= 1) {
                buckets[0] += u;
            } else {
                revisitUsers += u;
                if (d <= 3) {
                    buckets[1] += u;
                } else if (d <= 7) {
                    buckets[2] += u;
                } else {
                    buckets[3] += u;
                }
            }
        }
        List<ActiveDaysItem> activeDays = List.of(
                new ActiveDaysItem("1", buckets[0]),
                new ActiveDaysItem("2-3", buckets[1]),
                new ActiveDaysItem("4-7", buckets[2]),
                new ActiveDaysItem("8+", buckets[3]));
        return new Composition(
                new AuthSplit(Math.max(0L, uv - loggedUv), loggedUv),
                new VisitorTypeSplit(newUv, Math.max(0L, uv - newUv)),
                devices,
                activeDays,
                ratio(revisitUsers, totalUsers));
    }

    // ---------- 页面排行 ----------

    /**
     * 页面排行（合并平均停留与登录用户占比，按 sort 倒序截断 limit）。
     *
     * @param from     起始日
     * @param to       结束日
     * @param tenantId 租户 ID（0=全部）
     * @param channel  渠道（空=全部）
     * @param sort     排序：pv（默认）/ uv / duration
     * @param limit    条数（默认 20，上限 100）
     * @return 页面排行
     */
    public List<PageItem> pages(LocalDate from, LocalDate to, long tenantId, String channel, String sort, Integer limit) {
        AnalyticsRange range = resolveRange(from, to);
        String ch = normalizeChannel(channel);
        int lim = limit == null || limit <= 0 ? DEFAULT_PAGE_LIMIT : Math.min(limit, MAX_PAGE_LIMIT);
        List<PortalTrackEventRepository.PageAggProjection> aggs =
                nullToEmpty(portalTrackEventRepository.aggregatePages(tenantId, range.from(), range.to(), ch));
        Map<String, Double> durations = new HashMap<>();
        for (PortalTrackEventRepository.PageDurationProjection d
                : nullToEmpty(portalTrackEventRepository.aggregatePageDurations(tenantId, range.from(), range.to(), ch))) {
            if (d != null && d.getPageKey() != null) {
                durations.put(d.getPageKey(), d.getAvgDurationMs());
            }
        }
        List<PageItem> items = new ArrayList<>();
        for (PortalTrackEventRepository.PageAggProjection a : aggs) {
            if (a == null || a.getPageKey() == null) {
                continue;
            }
            items.add(new PageItem(a.getPageKey(), a.getFeatureKey(), a.getPagePath(), a.getPv(), a.getUv(),
                    a.getSessions(), durations.getOrDefault(a.getPageKey(), 0.0),
                    a.getLoggedUv(), ratio(a.getLoggedUv(), a.getUv())));
        }
        String sortKey = sort == null ? "pv" : sort.trim().toLowerCase(Locale.ROOT);
        items.sort(pageComparator(sortKey));
        return items.size() > lim ? new ArrayList<>(items.subList(0, lim)) : items;
    }

    private static Comparator<PageItem> pageComparator(String sortKey) {
        if ("uv".equals(sortKey)) {
            return Comparator.comparingLong(PageItem::uv).reversed()
                    .thenComparing(Comparator.comparingLong(PageItem::pv).reversed());
        }
        if ("duration".equals(sortKey)) {
            return Comparator.comparingDouble(PageItem::avgDurationMs).reversed()
                    .thenComparing(Comparator.comparingLong(PageItem::pv).reversed());
        }
        return Comparator.comparingLong(PageItem::pv).reversed()
                .thenComparing(Comparator.comparingLong(PageItem::uv).reversed());
    }

    // ---------- 功能热度 ----------

    /**
     * 功能热度榜：按 PV 倒序，share = feature pv / 区间全部 page_view。
     *
     * @param from     起始日
     * @param to       结束日
     * @param tenantId 租户 ID（0=全部）
     * @param channel  渠道（空=全部）
     * @return 功能热度
     */
    public List<FeatureItem> features(LocalDate from, LocalDate to, long tenantId, String channel) {
        AnalyticsRange range = resolveRange(from, to);
        String ch = normalizeChannel(channel);
        List<PortalTrackEventRepository.FeatureAggProjection> rows =
                nullToEmpty(portalTrackEventRepository.aggregateFeatures(tenantId, range.from(), range.to(), ch));
        // 口径：share 分母为区间全部 page_view（含 feature_key 为空的页面浏览）
        PortalTrackEventRepository.OverviewTotalsProjection totals =
                portalTrackEventRepository.aggregateOverviewTotals(tenantId, range.from(), range.to(), ch);
        long totalPv = totals == null ? 0L : totals.getPv();
        List<FeatureItem> items = new ArrayList<>();
        for (PortalTrackEventRepository.FeatureAggProjection r : rows) {
            if (r == null || r.getFeatureKey() == null) {
                continue;
            }
            items.add(new FeatureItem(r.getFeatureKey(), r.getPv(), r.getUv(), r.getSessions(),
                    r.getLoggedUsers(), r.getActionCount(), r.getActionUsers(), r.getAvgDurationMs(),
                    ratio(r.getPv(), totalPv)));
        }
        items.sort(Comparator.comparingLong(FeatureItem::pv).reversed()
                .thenComparing(Comparator.comparingLong(FeatureItem::actionCount).reversed()));
        return items;
    }

    // ---------- 访问路径 ----------

    /**
     * 访问路径：入口页 / 退出页 / 页面流转 / 典型路径。
     *
     * @param from     起始日
     * @param to       结束日
     * @param tenantId 租户 ID（0=全部）
     * @param channel  渠道（空=全部）
     * @return 访问路径 DTO
     */
    public FlowsDto flows(LocalDate from, LocalDate to, long tenantId, String channel) {
        AnalyticsRange range = resolveRange(from, to);
        String ch = normalizeChannel(channel);
        long totalSessions = portalTrackEventRepository.countPageViewSessions(tenantId, range.from(), range.to(), ch);
        List<FlowItem> entries = toFlowItems(
                portalTrackEventRepository.aggregateEntryPages(tenantId, range.from(), range.to(), ch, FLOW_LIMIT), totalSessions);
        List<FlowItem> exits = toFlowItems(
                portalTrackEventRepository.aggregateExitPages(tenantId, range.from(), range.to(), ch, FLOW_LIMIT), totalSessions);
        List<TransitionItem> transitions = new ArrayList<>();
        for (PortalTrackEventRepository.TransitionProjection t
                : nullToEmpty(portalTrackEventRepository.aggregateTransitions(tenantId, range.from(), range.to(), ch, TRANSITION_LIMIT))) {
            if (t != null) {
                transitions.add(new TransitionItem(t.getFromPageKey(), t.getToPageKey(), t.getCount(), t.getFromShare()));
            }
        }
        List<PathItem> paths = new ArrayList<>();
        for (PortalTrackEventRepository.PathProjection p
                : nullToEmpty(portalTrackEventRepository.aggregatePaths(tenantId, range.from(), range.to(), ch, FLOW_LIMIT))) {
            if (p == null || p.getSteps() == null) {
                continue;
            }
            List<String> steps = Arrays.stream(p.getSteps().split(" > "))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            if (!steps.isEmpty()) {
                paths.add(new PathItem(steps, p.getSessions(), ratio(p.getSessions(), totalSessions)));
            }
        }
        return new FlowsDto(entries, exits, transitions, paths);
    }

    private static List<FlowItem> toFlowItems(List<PortalTrackEventRepository.FlowPageProjection> rows, long totalSessions) {
        List<FlowItem> out = new ArrayList<>();
        for (PortalTrackEventRepository.FlowPageProjection r : nullToEmpty(rows)) {
            if (r != null && r.getPageKey() != null) {
                out.add(new FlowItem(r.getPageKey(), r.getSessions(), ratio(r.getSessions(), totalSessions)));
            }
        }
        return out;
    }

    // ---------- 工具 ----------

    private static double ratio(long numerator, long denominator) {
        return denominator > 0L ? (double) numerator / denominator : 0.0;
    }

    private static <T> List<T> nullToEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }

    // ---------- DTO ----------

    /** 归一化统计区间。 */
    public record AnalyticsRange(
            @JsonFormat(pattern = "yyyy-MM-dd") LocalDate from,
            @JsonFormat(pattern = "yyyy-MM-dd") LocalDate to,
            int days) {
    }

    /** 总览 KPI。 */
    public record Kpis(
            long pv,
            long uv,
            long sessions,
            long loggedUsers,
            double loggedUserRatio,
            double newVisitorRatio,
            double pagesPerSession,
            double avgDurationMs,
            double bounceRate) {
    }

    /** 每日趋势点。 */
    public record DailyPoint(
            @JsonFormat(pattern = "yyyy-MM-dd") LocalDate date,
            long pv,
            long uv,
            long sessions,
            long loggedUsers) {
    }

    /** 游客/登录访客 UV。 */
    public record AuthSplit(long guestUv, long loggedUv) {
    }

    /** 新访客/回访客 UV。 */
    public record VisitorTypeSplit(long newUv, long returningUv) {
    }

    /** 设备分布项。 */
    public record DeviceItem(String deviceType, long uv, long pv) {
    }

    /** 登录用户活跃天数分桶项。 */
    public record ActiveDaysItem(String bucket, long users) {
    }

    /** 用户构成。 */
    public record Composition(
            AuthSplit auth,
            VisitorTypeSplit visitorType,
            List<DeviceItem> device,
            List<ActiveDaysItem> activeDays,
            double revisitRate) {
    }

    /** 总览 DTO。 */
    public record OverviewDto(AnalyticsRange range, Kpis kpis, List<DailyPoint> series, Composition composition) {
    }

    /** 页面排行项。 */
    public record PageItem(
            String pageKey,
            String featureKey,
            String pagePath,
            long pv,
            long uv,
            long sessions,
            double avgDurationMs,
            long loggedUv,
            double loggedRatio) {
    }

    /** 功能热度项。 */
    public record FeatureItem(
            String featureKey,
            long pv,
            long uv,
            long sessions,
            long loggedUsers,
            long actionCount,
            long actionUsers,
            double avgDurationMs,
            double share) {
    }

    /** 入口/退出页项。 */
    public record FlowItem(String pageKey, long sessions, double share) {
    }

    /** 页面流转项。 */
    public record TransitionItem(String fromPageKey, String toPageKey, long count, double fromShare) {
    }

    /** 典型路径项。 */
    public record PathItem(List<String> steps, long sessions, double share) {
    }

    /** 访问路径 DTO。 */
    public record FlowsDto(
            List<FlowItem> entries,
            List<FlowItem> exits,
            List<TransitionItem> transitions,
            List<PathItem> paths) {
    }
}
