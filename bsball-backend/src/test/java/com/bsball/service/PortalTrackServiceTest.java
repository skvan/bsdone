package com.bsball.service;

import com.bsball.model.dto.PortalTrackEventCommand;
import com.bsball.model.dto.PortalTrackIngestContext;
import com.bsball.model.entity.PortalTrackEvent;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("PortalTrackService：埋点入库编排与限流")
class PortalTrackServiceTest {

    @Mock
    PortalTrackWriter writer;
    @Mock
    CountAntiAbuseService countAntiAbuseService;

    PortalTrackService service;

    @BeforeEach
    void setUp() {
        service = new PortalTrackService(writer, countAntiAbuseService);
    }

    private static PortalTrackEventCommand cmd(String type, String actionKey, Integer durationMs, Map<String, Object> props) {
        return new PortalTrackEventCommand(type, "s-abc12345", "PortalHome", "/:tenantCode", "portal_home",
                actionKey, "PortalStats", "portal", durationMs, props);
    }

    private static PortalTrackIngestContext ctx() {
        return new PortalTrackIngestContext(7L, "visitor-12345678", 99L, "mobile");
    }

    @Test
    @DisplayName("空指令列表返回 0，不写库也不触发限流")
    void ingest_empty_returnsZero() {
        assertEquals(0, service.ingest(List.of(), ctx()));
        assertEquals(0, service.ingest(null, ctx()));
        verifyNoInteractions(writer, countAntiAbuseService);
    }

    @Test
    @DisplayName("空白访客 ID 返回 0 且不写库")
    void ingest_blankVisitor_returnsZero() {
        PortalTrackIngestContext bad = new PortalTrackIngestContext(7L, "  ", 99L, "mobile");
        assertEquals(0, service.ingest(List.of(cmd("page_view", null, null, null)), bad));
        verifyNoInteractions(writer, countAntiAbuseService);
    }

    @Test
    @DisplayName("正常入库：服务端填充租户/访客/用户/设备/日期并异步写入")
    void ingest_fillsServerFieldsAndWrites() {
        when(countAntiAbuseService.acquirePortalTrack("visitor-12345678")).thenReturn(true);

        int n = service.ingest(List.of(cmd("page_view", null, null, null)), ctx());

        assertEquals(1, n);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<PortalTrackEvent>> captor = ArgumentCaptor.forClass(List.class);
        verify(writer).saveAllAsync(captor.capture());
        PortalTrackEvent e = captor.getValue().get(0);
        assertEquals(7L, e.getTenantId());
        assertEquals("visitor-12345678", e.getVisitorId());
        assertEquals(99L, e.getUserId());
        assertEquals("mobile", e.getDeviceType());
        assertNotNull(e.getEventDate());
        assertNotNull(e.getCreatedAt());
        assertEquals("page_view", e.getEventType());
        assertEquals("PortalHome", e.getPageKey());
        assertEquals("/:tenantCode", e.getPagePath());
        assertEquals("portal_home", e.getFeatureKey());
        assertEquals("PortalStats", e.getRefPageKey());
        assertEquals("portal", e.getChannel());
        assertEquals("s-abc12345", e.getSessionId());
        assertNull(e.getDurationMs());
        assertNull(e.getProps());
    }

    @Test
    @DisplayName("page_leave 时长与 action 动作/参数透传；游客 userId 为空")
    void ingest_leaveAndActionFields() {
        when(countAntiAbuseService.acquirePortalTrack("visitor-12345678")).thenReturn(true);
        PortalTrackIngestContext guest = new PortalTrackIngestContext(7L, "visitor-12345678", null, "desktop");

        int n = service.ingest(List.of(
                cmd("page_leave", null, 1200, null),
                cmd("action", "clubhouse.share_open", null, Map.of("source", "header"))
        ), guest);

        assertEquals(2, n);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<PortalTrackEvent>> captor = ArgumentCaptor.forClass(List.class);
        verify(writer).saveAllAsync(captor.capture());
        PortalTrackEvent leave = captor.getValue().get(0);
        PortalTrackEvent action = captor.getValue().get(1);
        assertEquals(1200, leave.getDurationMs());
        assertNull(leave.getUserId());
        assertEquals("clubhouse.share_open", action.getActionKey());
        assertEquals("header", action.getProps().get("source"));
        assertNull(action.getDurationMs());
        assertEquals("desktop", action.getDeviceType());
    }

    @Test
    @DisplayName("访客限流命中后停止逐条入库")
    void ingest_visitorLimitBreaks() {
        when(countAntiAbuseService.acquirePortalTrack("visitor-12345678")).thenReturn(true, true, false, true);

        int n = service.ingest(List.of(
                cmd("page_view", null, null, null),
                cmd("page_view", null, null, null),
                cmd("page_view", null, null, null),
                cmd("page_view", null, null, null)
        ), ctx());

        assertEquals(2, n);
        verify(countAntiAbuseService, times(3)).acquirePortalTrack("visitor-12345678");
        verify(writer, times(1)).saveAllAsync(anyList());
    }

    @Test
    @DisplayName("全部被限流时不调用写入器")
    void ingest_allLimited_noWrite() {
        when(countAntiAbuseService.acquirePortalTrack("visitor-12345678")).thenReturn(false);

        int n = service.ingest(List.of(cmd("page_view", null, null, null)), ctx());

        assertEquals(0, n);
        verify(writer, never()).saveAllAsync(anyList());
    }
}
