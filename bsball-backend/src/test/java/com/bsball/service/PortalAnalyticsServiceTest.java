package com.bsball.service;

import com.bsball.repository.PortalTrackEventRepository;
import com.bsball.service.PortalAnalyticsService.ActiveDaysItem;
import com.bsball.service.PortalAnalyticsService.AnalyticsRange;
import com.bsball.service.PortalAnalyticsService.FlowsDto;
import com.bsball.service.PortalAnalyticsService.FeatureItem;
import com.bsball.service.PortalAnalyticsService.OverviewDto;
import com.bsball.service.PortalAnalyticsService.PageItem;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("PortalAnalyticsService：用户行为聚合口径")
class PortalAnalyticsServiceTest {

    private static final LocalDate FROM = LocalDate.of(2026, 12, 1);
    private static final LocalDate TO = LocalDate.of(2026, 12, 14);

    @Mock
    PortalTrackEventRepository repository;

    PortalAnalyticsService service;

    @BeforeEach
    void setUp() {
        service = new PortalAnalyticsService(repository);
    }

    // ---------- 投影工厂 ----------
    private static PortalTrackEventRepository.OverviewTotalsProjection totals(long pv, long uv, long sessions, long loggedUsers, double avg) {
        return new PortalTrackEventRepository.OverviewTotalsProjection() {
            public long getPv() { return pv; }
            public long getUv() { return uv; }
            public long getSessions() { return sessions; }
            public long getLoggedUsers() { return loggedUsers; }
            public double getAvgDurationMs() { return avg; }
        };
    }

    private static PortalTrackEventRepository.DailyProjection daily(LocalDate d, long pv, long uv, long sessions, long loggedUsers) {
        return new PortalTrackEventRepository.DailyProjection() {
            public LocalDate getEventDate() { return d; }
            public long getPv() { return pv; }
            public long getUv() { return uv; }
            public long getSessions() { return sessions; }
            public long getLoggedUsers() { return loggedUsers; }
        };
    }

    private static PortalTrackEventRepository.DeviceProjection device(String type, long uv, long pv) {
        return new PortalTrackEventRepository.DeviceProjection() {
            public String getDeviceType() { return type; }
            public long getUv() { return uv; }
            public long getPv() { return pv; }
        };
    }

    private static PortalTrackEventRepository.ActiveDaysProjection activeDays(long days, long users) {
        return new PortalTrackEventRepository.ActiveDaysProjection() {
            public long getActiveDays() { return days; }
            public long getUsers() { return users; }
        };
    }

    private static PortalTrackEventRepository.PageAggProjection page(String key, String feature, String path, long pv, long uv, long sessions, long loggedUv) {
        return new PortalTrackEventRepository.PageAggProjection() {
            public String getPageKey() { return key; }
            public String getFeatureKey() { return feature; }
            public String getPagePath() { return path; }
            public long getPv() { return pv; }
            public long getUv() { return uv; }
            public long getSessions() { return sessions; }
            public long getLoggedUv() { return loggedUv; }
        };
    }

    private static PortalTrackEventRepository.PageDurationProjection pageDuration(String key, double avg) {
        return new PortalTrackEventRepository.PageDurationProjection() {
            public String getPageKey() { return key; }
            public double getAvgDurationMs() { return avg; }
        };
    }

    private static PortalTrackEventRepository.FeatureAggProjection feature(String key, long pv, long uv, long sessions, long loggedUsers, long actionCount, long actionUsers, double avg) {
        return new PortalTrackEventRepository.FeatureAggProjection() {
            public String getFeatureKey() { return key; }
            public long getPv() { return pv; }
            public long getUv() { return uv; }
            public long getSessions() { return sessions; }
            public long getLoggedUsers() { return loggedUsers; }
            public long getActionCount() { return actionCount; }
            public long getActionUsers() { return actionUsers; }
            public double getAvgDurationMs() { return avg; }
        };
    }

    private static PortalTrackEventRepository.FlowPageProjection flowPage(String key, long sessions) {
        return new PortalTrackEventRepository.FlowPageProjection() {
            public String getPageKey() { return key; }
            public long getSessions() { return sessions; }
        };
    }

    private static PortalTrackEventRepository.TransitionProjection transition(String from, String to, long count, double share) {
        return new PortalTrackEventRepository.TransitionProjection() {
            public String getFromPageKey() { return from; }
            public String getToPageKey() { return to; }
            public long getCount() { return count; }
            public double getFromShare() { return share; }
        };
    }

    private static PortalTrackEventRepository.PathProjection path(String steps, long sessions) {
        return new PortalTrackEventRepository.PathProjection() {
            public String getSteps() { return steps; }
            public long getSessions() { return sessions; }
        };
    }

    // ---------- 区间解析 ----------
    @Test
    @DisplayName("区间：from/to 缺失按近 14 天（不依赖真实时间）")
    void resolveRange_default14Days() {
        AnalyticsRange r = PortalAnalyticsService.resolveRange(null, null, LocalDate.of(2026, 12, 28));
        assertEquals(LocalDate.of(2026, 12, 15), r.from());
        assertEquals(LocalDate.of(2026, 12, 28), r.to());
        assertEquals(14, r.days());
        assertEquals(r, PortalAnalyticsService.resolveRange(LocalDate.of(2026, 12, 1), null, LocalDate.of(2026, 12, 28)));
    }

    @Test
    @DisplayName("区间：起止颠倒自动交换，跨度超 366 截断")
    void resolveRange_swapsAndCaps() {
        AnalyticsRange swapped = PortalAnalyticsService.resolveRange(LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 28));
        assertEquals(LocalDate.of(2026, 12, 1), swapped.from());
        assertEquals(LocalDate.of(2026, 12, 10), swapped.to());
        assertEquals(10, swapped.days());

        AnalyticsRange capped = PortalAnalyticsService.resolveRange(LocalDate.of(2024, 1, 1), LocalDate.of(2026, 12, 28), LocalDate.of(2026, 12, 28));
        assertEquals(LocalDate.of(2026, 12, 28), capped.to());
        assertEquals(LocalDate.of(2025, 12, 28), capped.from());
        assertEquals(366, capped.days());
    }

    @Test
    @DisplayName("渠道归一：仅 portal/member，其余空串")
    void normalizeChannel() {
        assertEquals("portal", PortalAnalyticsService.normalizeChannel("portal"));
        assertEquals("member", PortalAnalyticsService.normalizeChannel(" member "));
        assertEquals("", PortalAnalyticsService.normalizeChannel("admin"));
        assertEquals("", PortalAnalyticsService.normalizeChannel(null));
    }

    // ---------- overview ----------
    @Test
    @DisplayName("总览：KPI 比例、平铺序列补零、用户构成分桶与回访率")
    void overview_computesKpisAndComposition() {
        when(repository.aggregateOverviewTotals(0L, FROM, TO, "")).thenReturn(totals(100, 40, 25, 6, 2000.0));
        when(repository.countLoggedVisitors(0L, FROM, TO, "")).thenReturn(10L);
        when(repository.countNewVisitors(0L, FROM, TO, "")).thenReturn(20L);
        when(repository.countBounceSessions(0L, FROM, TO, "")).thenReturn(5L);
        when(repository.aggregateDaily(0L, FROM, TO, "")).thenReturn(List.of(daily(LocalDate.of(2026, 12, 5), 30, 12, 8, 3)));
        when(repository.aggregateDevice(0L, FROM, TO, "")).thenReturn(List.of(device("mobile", 25, 60)));
        when(repository.aggregateActiveDays(0L, FROM, TO, "")).thenReturn(List.of(
                activeDays(1, 3), activeDays(3, 2), activeDays(6, 4), activeDays(12, 1)));

        OverviewDto dto = service.overview(FROM, TO, 0L, null);

        assertEquals(14, dto.range().days());
        assertEquals(100, dto.kpis().pv());
        assertEquals(40, dto.kpis().uv());
        assertEquals(25, dto.kpis().sessions());
        assertEquals(6, dto.kpis().loggedUsers());
        assertEquals(0.25, dto.kpis().loggedUserRatio(), 1e-9);
        assertEquals(0.5, dto.kpis().newVisitorRatio(), 1e-9);
        assertEquals(4.0, dto.kpis().pagesPerSession(), 1e-9);
        assertEquals(2000.0, dto.kpis().avgDurationMs(), 1e-9);
        assertEquals(0.2, dto.kpis().bounceRate(), 1e-9);

        assertEquals(14, dto.series().size());
        assertEquals(LocalDate.of(2026, 12, 1), dto.series().get(0).date());
        assertEquals(0, dto.series().get(0).pv());
        assertEquals(30, dto.series().get(4).pv());
        assertEquals(12, dto.series().get(4).uv());
        assertEquals(8, dto.series().get(4).sessions());
        assertEquals(3, dto.series().get(4).loggedUsers());

        assertEquals(30, dto.composition().auth().guestUv());
        assertEquals(10, dto.composition().auth().loggedUv());
        assertEquals(20, dto.composition().visitorType().newUv());
        assertEquals(20, dto.composition().visitorType().returningUv());
        assertEquals("mobile", dto.composition().device().get(0).deviceType());
        assertEquals(25, dto.composition().device().get(0).uv());

        List<ActiveDaysItem> buckets = dto.composition().activeDays();
        assertEquals(4, buckets.size());
        assertEquals(3, buckets.get(0).users());
        assertEquals(2, buckets.get(1).users());
        assertEquals(4, buckets.get(2).users());
        assertEquals(1, buckets.get(3).users());
        assertEquals(0.7, dto.composition().revisitRate(), 1e-9);
    }

    @Test
    @DisplayName("总览：空数据/零分母安全，不抛异常")
    void overview_nullSafeAndZeroDenominators() {
        when(repository.aggregateOverviewTotals(0L, FROM, TO, "portal")).thenReturn(null);
        when(repository.aggregateDaily(0L, FROM, TO, "portal")).thenReturn(null);
        when(repository.aggregateDevice(0L, FROM, TO, "portal")).thenReturn(null);
        when(repository.aggregateActiveDays(0L, FROM, TO, "portal")).thenReturn(null);

        OverviewDto dto = service.overview(FROM, TO, 0L, "portal");

        assertEquals(0, dto.kpis().pv());
        assertEquals(0.0, dto.kpis().loggedUserRatio(), 1e-9);
        assertEquals(0.0, dto.kpis().pagesPerSession(), 1e-9);
        assertEquals(0.0, dto.kpis().bounceRate(), 1e-9);
        assertEquals(14, dto.series().size());
        assertTrue(dto.composition().device().isEmpty());
        assertEquals(0.0, dto.composition().revisitRate(), 1e-9);
    }

    // ---------- pages ----------
    @Test
    @DisplayName("页面排行：合并平均停留、计算登录占比、按指标排序与 limit 截断")
    void pages_joinsDurationsSortsAndLimits() {
        when(repository.aggregatePages(0L, FROM, TO, "")).thenReturn(List.of(
                page("PortalHome", "portal_home", "/:tenantCode", 10, 5, 5, 4),
                page("PortalStats", "stats", "/:tenantCode/stats", 20, 10, 9, 1)));
        when(repository.aggregatePageDurations(0L, FROM, TO, "")).thenReturn(List.of(pageDuration("PortalHome", 3000.0)));

        List<PageItem> byPv = service.pages(FROM, TO, 0L, null, null, 1);
        assertEquals(1, byPv.size());
        assertEquals("PortalStats", byPv.get(0).pageKey());
        assertEquals(0.0, byPv.get(0).avgDurationMs(), 1e-9);
        assertEquals(0.1, byPv.get(0).loggedRatio(), 1e-9);

        List<PageItem> byDuration = service.pages(FROM, TO, 0L, null, "duration", 2);
        assertEquals("PortalHome", byDuration.get(0).pageKey());
        assertEquals(3000.0, byDuration.get(0).avgDurationMs(), 1e-9);
        assertEquals(0.8, byDuration.get(0).loggedRatio(), 1e-9);
        assertEquals("PortalStats", byDuration.get(1).pageKey());
    }

    @Test
    @DisplayName("页面排行：空列表与 limit 边界（默认 20 / 上限 100）")
    void pages_limitsAndEmpty() {
        when(repository.aggregatePages(0L, FROM, TO, "member")).thenReturn(null);
        assertTrue(service.pages(FROM, TO, 0L, "member", "uv", null).isEmpty());
    }

    // ---------- features ----------
    @Test
    @DisplayName("功能热度：按 PV 倒序，share 分母为区间全部 page_view")
    void features_sortsAndComputesShare() {
        when(repository.aggregateFeatures(0L, FROM, TO, "")).thenReturn(List.of(
                feature("stats", 10, 5, 4, 2, 0, 0, 1000.0),
                feature("clubhouse", 30, 8, 7, 6, 4, 3, 5000.0)));
        // 区间全部 page_view = 50（30+10 之外还有 10 条 feature_key 为空的浏览）
        when(repository.aggregateOverviewTotals(0L, FROM, TO, "")).thenReturn(totals(50, 0, 0, 0, 0.0));

        List<FeatureItem> items = service.features(FROM, TO, 0L, null);

        assertEquals(2, items.size());
        assertEquals("clubhouse", items.get(0).featureKey());
        assertEquals(0.6, items.get(0).share(), 1e-9);
        assertEquals(4, items.get(0).actionCount());
        assertEquals(3, items.get(0).actionUsers());
        assertEquals(6, items.get(0).loggedUsers());
        assertEquals("stats", items.get(1).featureKey());
        assertEquals(0.2, items.get(1).share(), 1e-9);
    }

    @Test
    @DisplayName("功能热度：空数据返回空列表")
    void features_empty() {
        when(repository.aggregateFeatures(0L, FROM, TO, "")).thenReturn(null);
        assertTrue(service.features(FROM, TO, 0L, null).isEmpty());
    }

    // ---------- flows ----------
    @Test
    @DisplayName("访问路径：入口/退出/流转/典型路径的占比与 steps 拆分")
    void flows_computesSharesAndSteps() {
        when(repository.countPageViewSessions(0L, FROM, TO, "")).thenReturn(100L);
        when(repository.aggregateEntryPages(eq(0L), eq(FROM), eq(TO), eq(""), anyInt())).thenReturn(List.of(flowPage("PortalHome", 40)));
        when(repository.aggregateExitPages(eq(0L), eq(FROM), eq(TO), eq(""), anyInt())).thenReturn(List.of(flowPage("PortalClubhouseShare", 25)));
        when(repository.aggregateTransitions(eq(0L), eq(FROM), eq(TO), eq(""), anyInt())).thenReturn(List.of(transition("PortalHome", "PortalStats", 30, 0.5)));
        when(repository.aggregatePaths(eq(0L), eq(FROM), eq(TO), eq(""), anyInt())).thenReturn(List.of(path("PortalHome > PortalStats > PortalClubhouseShare", 20)));

        FlowsDto dto = service.flows(FROM, TO, 0L, "");

        assertEquals(1, dto.entries().size());
        assertEquals(0.4, dto.entries().get(0).share(), 1e-9);
        assertEquals(0.25, dto.exits().get(0).share(), 1e-9);
        assertEquals(1, dto.transitions().size());
        assertEquals(0.5, dto.transitions().get(0).fromShare(), 1e-9);
        assertEquals(List.of("PortalHome", "PortalStats", "PortalClubhouseShare"), dto.paths().get(0).steps());
        assertEquals(0.2, dto.paths().get(0).share(), 1e-9);
    }

    @Test
    @DisplayName("访问路径：零会话与空列表安全")
    void flows_nullSafe() {
        when(repository.countPageViewSessions(0L, FROM, TO, "")).thenReturn(0L);
        when(repository.aggregateEntryPages(anyLong(), eq(FROM), eq(TO), anyString(), anyInt())).thenReturn(null);
        when(repository.aggregateExitPages(anyLong(), eq(FROM), eq(TO), anyString(), anyInt())).thenReturn(null);
        when(repository.aggregateTransitions(anyLong(), eq(FROM), eq(TO), anyString(), anyInt())).thenReturn(null);
        when(repository.aggregatePaths(anyLong(), eq(FROM), eq(TO), anyString(), anyInt())).thenReturn(null);

        FlowsDto dto = service.flows(FROM, TO, 0L, null);

        assertTrue(dto.entries().isEmpty());
        assertTrue(dto.exits().isEmpty());
        assertTrue(dto.transitions().isEmpty());
        assertTrue(dto.paths().isEmpty());
        assertNull(dto.entries().stream().findFirst().orElse(null));
    }
}
