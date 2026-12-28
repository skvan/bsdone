package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.PlayerHonorsDto;
import com.bsball.service.ClubhouseService;
import com.bsball.service.JwtService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseApiTest {
    private static final String AUTH = "Bearer jwt";

    @Mock
    private ClubhouseService clubhouseService;
    @Mock
    private JwtService jwtService;

    @InjectMocks
    private ClubhouseApi api;

    @Test
    @DisplayName("读接口：传 playerId 时转发超管目标方法，不传时走本人方法")
    void readEndpointsForwardOptionalPlayerId() {
        when(jwtService.parseUserId("jwt")).thenReturn(1L);
        Map<String, Object> data = Map.of("ok", true);
        PlayerHonorsDto honors = new PlayerHonorsDto(10L, 0, 0, 0, List.of());
        PageResult<Map<String, Object>> page = PageResult.of(List.of(), 0L);
        when(clubhouseService.getDashboardForTarget(1L, 10L, 2L, 3L, 4L, "BASEBALL")).thenReturn(data);
        when(clubhouseService.getMilestonesForTarget(1L, 10L)).thenReturn(data);
        when(clubhouseService.getHonorsForTarget(1L, 10L)).thenReturn(honors);
        when(clubhouseService.getSpraysForTarget(1L, 10L, 2L, 3L, 4L, "BASEBALL")).thenReturn(data);
        when(clubhouseService.getPlayerStatsDetailForTarget(1L, 10L, 2L, 3L, 4L, "BASEBALL")).thenReturn(data);
        when(clubhouseService.getPlayerStatsDrillDownForTarget(1L, 10L, "batting", "avg", 1, 20, 2L, 3L, 4L,
                "BASEBALL")).thenReturn(page);

        assertEquals(data, api.dashboard(AUTH, 10L, 2L, 3L, 4L, "BASEBALL").getData());
        assertEquals(data, api.milestones(AUTH, 10L).getData());
        assertEquals(honors, api.honors(AUTH, 10L).getData());
        assertEquals(data, api.sprays(AUTH, 10L, 2L, 3L, 4L, "BASEBALL").getData());
        assertEquals(data, api.playerStats(AUTH, 10L, 2L, 3L, 4L, "BASEBALL").getData());
        assertEquals(page, api.playerStatsDrillDown(AUTH, 10L, "batting", "avg", 1, 20, 2L, 3L, 4L,
                "BASEBALL").getData());

        verify(clubhouseService).getDashboardForTarget(1L, 10L, 2L, 3L, 4L, "BASEBALL");
        verify(clubhouseService).getMilestonesForTarget(1L, 10L);
        verify(clubhouseService).getHonorsForTarget(1L, 10L);
        verify(clubhouseService).getSpraysForTarget(1L, 10L, 2L, 3L, 4L, "BASEBALL");
        verify(clubhouseService).getPlayerStatsDetailForTarget(1L, 10L, 2L, 3L, 4L, "BASEBALL");
        verify(clubhouseService).getPlayerStatsDrillDownForTarget(1L, 10L, "batting", "avg", 1, 20, 2L, 3L, 4L,
                "BASEBALL");

        when(clubhouseService.getDashboard(1L, null, null, null, null)).thenReturn(data);
        assertEquals(data, api.dashboard(AUTH, null, null, null, null, null).getData());
        verify(clubhouseService).getDashboard(1L, null, null, null, null);
    }

    @Test
    @DisplayName("写接口：配置/重置/分享均透传目标 playerId；分享开关非布尔 400 不落服务")
    void writeEndpointsForwardPlayerIdAndValidateShare() {
        when(jwtService.parseUserId("jwt")).thenReturn(1L);
        Map<String, Object> body = Map.of("performance", Map.of("metricKey", "batting.avg", "viz", "line"));
        Map<String, Object> saved = Map.of("saved", true);
        when(clubhouseService.saveConfig(1L, 10L, body)).thenReturn(saved);
        when(clubhouseService.resetConfig(1L, 10L)).thenReturn(saved);
        when(clubhouseService.saveShare(1L, 10L, true)).thenReturn(saved);

        assertEquals(saved, api.saveConfig(AUTH, 10L, body).getData());
        assertEquals(saved, api.resetConfig(AUTH, 10L).getData());
        assertEquals(saved, api.saveShare(AUTH, 10L, Map.of("enabled", true)).getData());

        verify(clubhouseService).saveConfig(1L, 10L, body);
        verify(clubhouseService).resetConfig(1L, 10L);
        verify(clubhouseService).saveShare(1L, 10L, true);

        BusinessException error = assertThrows(BusinessException.class,
                () -> api.saveShare(AUTH, 10L, Map.of("enabled", "yes")));
        assertEquals(400, error.getCode());
        assertEquals("分享开关必须为布尔值", error.getMessage());
        verify(clubhouseService).saveShare(1L, 10L, true);
    }
}
