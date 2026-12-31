package com.bsball.repository;

import com.bsball.model.entity.PortalTrackEvent;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * 门户用户行为埋点事件仓库：写入（saveAll / 清理）与 super-admin 聚合查询（native SQL）。
 * 约定：channel 传空串表示全部；tenantId = 0 表示全部租户；camelCase 别名均加双引号以保留大小写。
 */
public interface PortalTrackEventRepository extends JpaRepository<PortalTrackEvent, Long> {

    @Query(value = "SELECT CAST(COUNT(*) FILTER (WHERE event_type = 'page_view') AS bigint) AS pv,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN visitor_id END) AS bigint) AS uv,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS bigint) AS sessions,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' AND user_id IS NOT NULL THEN user_id END) AS bigint) AS \"loggedUsers\",\n"
            + "       CAST(COALESCE(AVG(duration_ms) FILTER (WHERE event_type = 'page_leave'), 0) AS double precision) AS \"avgDurationMs\"\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to AND (:channel = '' OR channel = :channel)",
            nativeQuery = true)
    OverviewTotalsProjection aggregateOverviewTotals(@Param("tenantId") long tenantId,
                                                     @Param("from") LocalDate from,
                                                     @Param("to") LocalDate to,
                                                     @Param("channel") String channel);

    @Query(value = "SELECT CAST(COUNT(DISTINCT visitor_id) AS bigint)\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND user_id IS NOT NULL",
            nativeQuery = true)
    long countLoggedVisitors(@Param("tenantId") long tenantId,
                             @Param("from") LocalDate from,
                             @Param("to") LocalDate to,
                             @Param("channel") String channel);

    @Query(value = "SELECT CAST(COUNT(DISTINCT e.visitor_id) AS bigint) FROM portal_track_event e\n"
            + "WHERE (:tenantId = 0 OR e.tenant_id = :tenantId) AND e.event_date >= :from AND e.event_date <= :to "
            + "AND (:channel = '' OR e.channel = :channel) AND e.event_type = 'page_view'\n"
            + "AND NOT EXISTS (SELECT 1 FROM portal_track_event p WHERE p.visitor_id = e.visitor_id "
            + "AND p.event_type = 'page_view' AND p.event_date < :from)",
            nativeQuery = true)
    long countNewVisitors(@Param("tenantId") long tenantId,
                          @Param("from") LocalDate from,
                          @Param("to") LocalDate to,
                          @Param("channel") String channel);

    @Query(value = "SELECT CAST(COUNT(*) AS bigint) FROM (\n"
            + "  SELECT session_id FROM portal_track_event\n"
            + "  WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view'\n"
            + "  GROUP BY session_id HAVING COUNT(*) = 1\n"
            + ") t",
            nativeQuery = true)
    long countBounceSessions(@Param("tenantId") long tenantId,
                             @Param("from") LocalDate from,
                             @Param("to") LocalDate to,
                             @Param("channel") String channel);

    @Query(value = "SELECT CAST(COUNT(DISTINCT session_id) AS bigint)\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view'",
            nativeQuery = true)
    long countPageViewSessions(@Param("tenantId") long tenantId,
                               @Param("from") LocalDate from,
                               @Param("to") LocalDate to,
                               @Param("channel") String channel);

    @Query(value = "SELECT event_date AS \"eventDate\",\n"
            + "       CAST(COUNT(*) FILTER (WHERE event_type = 'page_view') AS bigint) AS pv,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN visitor_id END) AS bigint) AS uv,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS bigint) AS sessions,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' AND user_id IS NOT NULL THEN user_id END) AS bigint) AS \"loggedUsers\"\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to AND (:channel = '' OR channel = :channel)\n"
            + "GROUP BY event_date ORDER BY event_date",
            nativeQuery = true)
    List<DailyProjection> aggregateDaily(@Param("tenantId") long tenantId,
                                         @Param("from") LocalDate from,
                                         @Param("to") LocalDate to,
                                         @Param("channel") String channel);

    @Query(value = "SELECT COALESCE(device_type, 'other') AS \"deviceType\",\n"
            + "       CAST(COUNT(DISTINCT visitor_id) AS bigint) AS uv,\n"
            + "       CAST(COUNT(*) AS bigint) AS pv\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view'\n"
            + "GROUP BY COALESCE(device_type, 'other') ORDER BY uv DESC",
            nativeQuery = true)
    List<DeviceProjection> aggregateDevice(@Param("tenantId") long tenantId,
                                           @Param("from") LocalDate from,
                                           @Param("to") LocalDate to,
                                           @Param("channel") String channel);

    @Query(value = "SELECT CAST(t.cnt AS bigint) AS \"activeDays\", CAST(COUNT(*) AS bigint) AS \"users\" FROM (\n"
            + "  SELECT user_id, COUNT(DISTINCT event_date) AS cnt FROM portal_track_event\n"
            + "  WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND user_id IS NOT NULL\n"
            + "  GROUP BY user_id\n"
            + ") t GROUP BY t.cnt ORDER BY t.cnt",
            nativeQuery = true)
    List<ActiveDaysProjection> aggregateActiveDays(@Param("tenantId") long tenantId,
                                                   @Param("from") LocalDate from,
                                                   @Param("to") LocalDate to,
                                                   @Param("channel") String channel);

    @Query(value = "SELECT page_key AS \"pageKey\",\n"
            + "       MAX(feature_key) AS \"featureKey\",\n"
            + "       MAX(page_path) AS \"pagePath\",\n"
            + "       CAST(COUNT(*) AS bigint) AS pv,\n"
            + "       CAST(COUNT(DISTINCT visitor_id) AS bigint) AS uv,\n"
            + "       CAST(COUNT(DISTINCT session_id) AS bigint) AS sessions,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN user_id IS NOT NULL THEN visitor_id END) AS bigint) AS \"loggedUv\"\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view' AND page_key IS NOT NULL\n"
            + "GROUP BY page_key",
            nativeQuery = true)
    List<PageAggProjection> aggregatePages(@Param("tenantId") long tenantId,
                                           @Param("from") LocalDate from,
                                           @Param("to") LocalDate to,
                                           @Param("channel") String channel);

    @Query(value = "SELECT page_key AS \"pageKey\",\n"
            + "       CAST(COALESCE(AVG(duration_ms), 0) AS double precision) AS \"avgDurationMs\"\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_leave' AND page_key IS NOT NULL\n"
            + "GROUP BY page_key",
            nativeQuery = true)
    List<PageDurationProjection> aggregatePageDurations(@Param("tenantId") long tenantId,
                                                        @Param("from") LocalDate from,
                                                        @Param("to") LocalDate to,
                                                        @Param("channel") String channel);

    @Query(value = "SELECT feature_key AS \"featureKey\",\n"
            + "       CAST(COUNT(*) FILTER (WHERE event_type = 'page_view') AS bigint) AS pv,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN visitor_id END) AS bigint) AS uv,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS bigint) AS sessions,\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN user_id IS NOT NULL THEN user_id END) AS bigint) AS \"loggedUsers\",\n"
            + "       CAST(COUNT(*) FILTER (WHERE event_type = 'action') AS bigint) AS \"actionCount\",\n"
            + "       CAST(COUNT(DISTINCT CASE WHEN event_type = 'action' THEN visitor_id END) AS bigint) AS \"actionUsers\",\n"
            + "       CAST(COALESCE(AVG(duration_ms) FILTER (WHERE event_type = 'page_leave'), 0) AS double precision) AS \"avgDurationMs\"\n"
            + "FROM portal_track_event\n"
            + "WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND feature_key IS NOT NULL\n"
            + "GROUP BY feature_key ORDER BY pv DESC, \"actionCount\" DESC",
            nativeQuery = true)
    List<FeatureAggProjection> aggregateFeatures(@Param("tenantId") long tenantId,
                                                 @Param("from") LocalDate from,
                                                 @Param("to") LocalDate to,
                                                 @Param("channel") String channel);

    @Query(value = "SELECT page_key AS \"pageKey\", CAST(COUNT(*) AS bigint) AS sessions FROM (\n"
            + "  SELECT session_id, page_key, ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY created_at, id) AS rn\n"
            + "  FROM portal_track_event\n"
            + "  WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view' AND page_key IS NOT NULL\n"
            + ") t WHERE rn = 1\n"
            + "GROUP BY page_key ORDER BY sessions DESC LIMIT :limit",
            nativeQuery = true)
    List<FlowPageProjection> aggregateEntryPages(@Param("tenantId") long tenantId,
                                                 @Param("from") LocalDate from,
                                                 @Param("to") LocalDate to,
                                                 @Param("channel") String channel,
                                                 @Param("limit") int limit);

    @Query(value = "SELECT page_key AS \"pageKey\", CAST(COUNT(*) AS bigint) AS sessions FROM (\n"
            + "  SELECT session_id, page_key, ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY created_at DESC, id DESC) AS rn\n"
            + "  FROM portal_track_event\n"
            + "  WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view' AND page_key IS NOT NULL\n"
            + ") t WHERE rn = 1\n"
            + "GROUP BY page_key ORDER BY sessions DESC LIMIT :limit",
            nativeQuery = true)
    List<FlowPageProjection> aggregateExitPages(@Param("tenantId") long tenantId,
                                                @Param("from") LocalDate from,
                                                @Param("to") LocalDate to,
                                                @Param("channel") String channel,
                                                @Param("limit") int limit);

    @Query(value = "SELECT t.from_key AS \"fromPageKey\", t.page_key AS \"toPageKey\",\n"
            + "       CAST(COUNT(*) AS bigint) AS \"count\",\n"
            + "       CAST(COUNT(*) * 1.0 / SUM(COUNT(*)) OVER (PARTITION BY t.from_key) AS double precision) AS \"fromShare\"\n"
            + "FROM (\n"
            + "  SELECT page_key, LAG(page_key) OVER (PARTITION BY session_id ORDER BY created_at, id) AS from_key\n"
            + "  FROM portal_track_event\n"
            + "  WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view' AND page_key IS NOT NULL\n"
            + ") t WHERE t.from_key IS NOT NULL\n"
            + "GROUP BY t.from_key, t.page_key ORDER BY \"count\" DESC LIMIT :limit",
            nativeQuery = true)
    List<TransitionProjection> aggregateTransitions(@Param("tenantId") long tenantId,
                                                    @Param("from") LocalDate from,
                                                    @Param("to") LocalDate to,
                                                    @Param("channel") String channel,
                                                    @Param("limit") int limit);

    @Query(value = "SELECT s.steps AS steps, CAST(COUNT(*) AS bigint) AS sessions FROM (\n"
            + "  SELECT session_id, string_agg(page_key, ' > ' ORDER BY created_at, id) AS steps FROM (\n"
            + "    SELECT session_id, page_key, created_at, id,\n"
            + "           ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY created_at, id) AS rn\n"
            + "    FROM portal_track_event\n"
            + "    WHERE (:tenantId = 0 OR tenant_id = :tenantId) AND event_date >= :from AND event_date <= :to "
            + "AND (:channel = '' OR channel = :channel) AND event_type = 'page_view' AND page_key IS NOT NULL\n"
            + "  ) t WHERE rn <= 8 GROUP BY session_id\n"
            + ") s GROUP BY s.steps ORDER BY sessions DESC LIMIT :limit",
            nativeQuery = true)
    List<PathProjection> aggregatePaths(@Param("tenantId") long tenantId,
                                        @Param("from") LocalDate from,
                                        @Param("to") LocalDate to,
                                        @Param("channel") String channel,
                                        @Param("limit") int limit);

    @Modifying
    @Query(value = "DELETE FROM portal_track_event WHERE event_date < :cutoff", nativeQuery = true)
    int deleteByEventDateBefore(@Param("cutoff") LocalDate cutoff);

    interface OverviewTotalsProjection {
        long getPv();
        long getUv();
        long getSessions();
        long getLoggedUsers();
        double getAvgDurationMs();
    }

    interface DailyProjection {
        LocalDate getEventDate();
        long getPv();
        long getUv();
        long getSessions();
        long getLoggedUsers();
    }

    interface DeviceProjection {
        String getDeviceType();
        long getUv();
        long getPv();
    }

    interface ActiveDaysProjection {
        long getActiveDays();
        long getUsers();
    }

    interface PageAggProjection {
        String getPageKey();
        String getFeatureKey();
        String getPagePath();
        long getPv();
        long getUv();
        long getSessions();
        long getLoggedUv();
    }

    interface PageDurationProjection {
        String getPageKey();
        double getAvgDurationMs();
    }

    interface FeatureAggProjection {
        String getFeatureKey();
        long getPv();
        long getUv();
        long getSessions();
        long getLoggedUsers();
        long getActionCount();
        long getActionUsers();
        double getAvgDurationMs();
    }

    interface FlowPageProjection {
        String getPageKey();
        long getSessions();
    }

    interface TransitionProjection {
        String getFromPageKey();
        String getToPageKey();
        long getCount();
        double getFromShare();
    }

    interface PathProjection {
        String getSteps();
        long getSessions();
    }
}
