package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.service.AccountScopeService;
import com.bsball.service.StatsService;
import com.bsball.service.TenantQueryPolicyService;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("TeamPlayerStatsApi：GET /team/{teamId}/player-stats 参数解析与 scope 透传")
class TeamPlayerStatsApiTest {
    @Mock
    private StatsService statsService;
    @Mock
    private AccountScopeService accountScopeService;
    @Mock
    private ScopeQuerySupport scopeQuerySupport;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;

    @InjectMocks
    private TeamPlayerStatsApi api;

    private void stubScope(EffectiveScope scope, List<Long> visible) {
        when(accountScopeService.resolveCurrent()).thenReturn(scope);
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(1L);
        when(scopeQuerySupport.visibleTeamIds(scope, 1L)).thenReturn(visible);
    }

    @Test
    @DisplayName("eventIds 重复参数与逗号分隔混合解析；years 逗号分隔解析")
    void parsesRepeatedAndCommaSeparatedParams() {
        stubScope(EffectiveScope.unrestricted(), null);
        when(statsService.getTeamPlayerStats(eq(2L), isNull(), isNull(),
                eq(List.of(1L, 2L, 3L)), eq(List.of("2025", "2026")), eq("BASEBALL"),
                eq(1), eq(20), eq("hr"), eq("desc")))
                .thenReturn(PageResult.of(List.of(Map.of("playerId", 10L)), 1L));

        Result<PageResult<Map<String, Object>>> result = api.playerStats(
                2L, null, List.of("1,2", "3"), List.of("2025,2026"), "BASEBALL",
                1, 20, "hr", "desc");

        assertEquals(200, result.getCode());
        assertEquals(1L, result.getData().getTotal());
        verify(statsService).getTeamPlayerStats(eq(2L), isNull(), isNull(),
                eq(List.of(1L, 2L, 3L)), eq(List.of("2025", "2026")), eq("BASEBALL"),
                eq(1), eq(20), eq("hr"), eq("desc"));
    }

    @Test
    @DisplayName("eventId 单值与 eventIds 并存时各自透传")
    void singleEventIdPassedAlongsideEventIds() {
        stubScope(EffectiveScope.unrestricted(), null);
        when(statsService.getTeamPlayerStats(eq(2L), isNull(), eq(5L),
                eq(List.of(6L)), isNull(), isNull(), eq(1), eq(20), isNull(), isNull()))
                .thenReturn(PageResult.of(List.of(), 0L));

        Result<PageResult<Map<String, Object>>> result = api.playerStats(
                2L, 5L, List.of("6"), null, null, 1, 20, null, null);

        assertEquals(1000, result.getCode());
        verify(statsService).getTeamPlayerStats(eq(2L), isNull(), eq(5L),
                eq(List.of(6L)), isNull(), isNull(), eq(1), eq(20), isNull(), isNull());
    }

    @Test
    @DisplayName("非法 eventIds 抛 400")
    void invalidEventIdsRejected() {
        BusinessException ex = assertThrows(BusinessException.class, () -> api.playerStats(
                2L, null, List.of("1,abc"), null, null, 1, 20, null, null));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("管理窄域：visibleTeamIds 原样透传给 service（越权由 service 短路空页）")
    void manageNarrowScopePassedThrough() {
        EffectiveScope scope = EffectiveScope.restricted(false, Set.of(), Set.of(9L));
        stubScope(scope, List.of(9L));
        when(statsService.getTeamPlayerStats(eq(2L), eq(List.of(9L)), isNull(),
                isNull(), isNull(), isNull(), eq(1), eq(20), isNull(), isNull()))
                .thenReturn(PageResult.of(List.of(), 0L));

        Result<PageResult<Map<String, Object>>> result = api.playerStats(
                2L, null, null, null, null, 1, 20, null, null);

        assertEquals(1000, result.getCode());
        assertEquals(0L, result.getData().getTotal());
        verify(statsService).getTeamPlayerStats(eq(2L), eq(List.of(9L)), isNull(),
                isNull(), isNull(), isNull(), eq(1), eq(20), isNull(), isNull());
    }

    @Test
    @DisplayName("门户宽读：visibleTeamIds=null 透传，不另造过滤")
    void portalWideReadPassesNull() {
        EffectiveScope scope = EffectiveScope.restricted(true, Set.of(), Set.of());
        stubScope(scope, null);
        when(statsService.getTeamPlayerStats(eq(2L), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(1), eq(20), isNull(), isNull()))
                .thenReturn(PageResult.of(List.of(Map.of("playerId", 10L)), 1L));

        Result<PageResult<Map<String, Object>>> result = api.playerStats(
                2L, null, null, null, null, 1, 20, null, null);

        assertEquals(200, result.getCode());
        verify(statsService).getTeamPlayerStats(eq(2L), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(1), eq(20), isNull(), isNull());
    }

    @Test
    @DisplayName("空结果回 okEmpty（code 1000），有数据回 ok（code 200）")
    void emptyResultUsesOkEmpty() {
        stubScope(EffectiveScope.unrestricted(), null);
        when(statsService.getTeamPlayerStats(any(), any(), any(), any(), any(), any(),
                anyInt(), anyInt(), any(), any()))
                .thenReturn(PageResult.of(List.of(), 0L));

        Result<PageResult<Map<String, Object>>> result = api.playerStats(
                2L, null, null, null, null, 1, 20, null, null);

        assertEquals(1000, result.getCode());
        assertEquals("no_data", result.getMsg());
        assertEquals(0L, result.getData().getTotal());
    }
}