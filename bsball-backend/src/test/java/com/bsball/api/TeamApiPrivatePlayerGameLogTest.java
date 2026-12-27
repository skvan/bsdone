package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.Result;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.ResourceGuard;
import com.bsball.service.StatsService;
import com.bsball.service.TeamService;
import com.bsball.service.TenantQueryPolicyService;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Issue #770：GET /team/{teamId}/private-player-game-log（MY TEAM 私人纪录逐场日志）。
 * <p>守卫顺序照 private-games：assertCanManageTeam → requiredTenantId → 球队归属校验
 * （不存在/软删/跨租户 400）→ playerId 必填；limit 缺省或 &lt;=0 → 30、上限 100；
 * 返回 Result.ok 数组（空列表仍 code=200）。纯单元测试（Mockito mock，不启动 Spring）。</p>
 */
@ExtendWith(MockitoExtension.class)
class TeamApiPrivatePlayerGameLogTest {
    private static final long TENANT_ID = 1L;
    private static final long TEAM_A = 100L;
    private static final long PLAYER_ID = 7L;

    @Mock
    private TeamService teamService;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private EventTeamRepository eventTeamRepository;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private StatsService statsService;

    private TeamApi api;

    @BeforeEach
    void setUp() {
        api = new TeamApi(teamService, eventRepository, gameRepository, teamRepository,
                eventTeamRepository, resourceGuard, tenantQueryPolicyService, statsService);
    }

    @Test
    @DisplayName("正常返回：调用 assertCanManageTeam，limit 缺省传 30，gameMode 透传，Result.ok 返回日志列表")
    void privatePlayerGameLog_returnsEntries() {
        PlayerGameLogEntryDTO dto = new PlayerGameLogEntryDTO();
        dto.setGameId(501L);
        dto.setEventId(9L);
        dto.setGameday("2026-12-20");
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.of(team(TEAM_A, TENANT_ID)));
        when(statsService.getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 30, "SOFTBALL"))
                .thenReturn(List.of(dto));

        Result<List<PlayerGameLogEntryDTO>> result =
                api.privatePlayerGameLog(TEAM_A, PLAYER_ID, null, "SOFTBALL");

        verify(resourceGuard).assertCanManageTeam(TEAM_A);
        assertEquals(200, result.getCode());
        assertEquals(1, result.getData().size());
        assertEquals(501L, result.getData().get(0).getGameId());
        assertEquals("2026-12-20", result.getData().get(0).getGameday());
        verify(statsService).getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 30, "SOFTBALL");
    }

    @Test
    @DisplayName("limit 归一：缺省/<=0 → 30，超 100 截断为 100，正常正数透传")
    void privatePlayerGameLog_limitNormalization() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.of(team(TEAM_A, TENANT_ID)));
        when(statsService.getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 30, null))
                .thenReturn(List.of());
        when(statsService.getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 100, null))
                .thenReturn(List.of());
        when(statsService.getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 12, null))
                .thenReturn(List.of());

        api.privatePlayerGameLog(TEAM_A, PLAYER_ID, 0, null);
        api.privatePlayerGameLog(TEAM_A, PLAYER_ID, 200, null);
        api.privatePlayerGameLog(TEAM_A, PLAYER_ID, 12, null);

        verify(statsService).getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 30, null);
        verify(statsService).getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 100, null);
        verify(statsService).getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 12, null);
    }

    @Test
    @DisplayName("空列表仍返回 code=200（始终数组，不使用 okEmpty）")
    void privatePlayerGameLog_emptyListStillOk() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.of(team(TEAM_A, TENANT_ID)));
        when(statsService.getTeamPrivatePlayerGameLog(TENANT_ID, TEAM_A, PLAYER_ID, 30, null))
                .thenReturn(List.of());

        Result<List<PlayerGameLogEntryDTO>> result = api.privatePlayerGameLog(TEAM_A, PLAYER_ID, null, null);

        assertEquals(200, result.getCode());
        assertTrue(result.getData().isEmpty());
    }

    @Test
    @DisplayName("跨租户球队 → 400「球队不存在或不属于当前租户」，不触 statsService")
    void privatePlayerGameLog_crossTenantTeam_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.of(team(TEAM_A, 2L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> api.privatePlayerGameLog(TEAM_A, PLAYER_ID, null, null));

        assertEquals(400, ex.getCode());
        assertEquals("球队不存在或不属于当前租户", ex.getMessage());
        verifyNoInteractions(statsService);
    }

    @Test
    @DisplayName("软删球队 → 400「球队不存在或不属于当前租户」，不触 statsService")
    void privatePlayerGameLog_deletedTeam_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        Team deleted = team(TEAM_A, TENANT_ID);
        deleted.setDeletedAt(LocalDateTime.now());
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.of(deleted));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> api.privatePlayerGameLog(TEAM_A, PLAYER_ID, null, null));

        assertEquals(400, ex.getCode());
        assertEquals("球队不存在或不属于当前租户", ex.getMessage());
        verifyNoInteractions(statsService);
    }

    @Test
    @DisplayName("球队不存在 → 400「球队不存在或不属于当前租户」，不触 statsService")
    void privatePlayerGameLog_missingTeam_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> api.privatePlayerGameLog(TEAM_A, PLAYER_ID, null, null));

        assertEquals(400, ex.getCode());
        assertEquals("球队不存在或不属于当前租户", ex.getMessage());
        verifyNoInteractions(statsService);
    }

    @Test
    @DisplayName("playerId 缺失 → 400「playerId 不能为空」，不触 statsService")
    void privatePlayerGameLog_missingPlayerId_rejected() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        when(teamRepository.findById(TEAM_A)).thenReturn(Optional.of(team(TEAM_A, TENANT_ID)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> api.privatePlayerGameLog(TEAM_A, null, 30, null));

        assertEquals(400, ex.getCode());
        assertEquals("playerId 不能为空", ex.getMessage());
        verifyNoInteractions(statsService);
    }

    @Test
    @DisplayName("无管理权（assertCanManageTeam 403）→ 直接抛出，不触租户/球队/统计服务（守卫顺序优先）")
    void privatePlayerGameLog_noManagePermission_shortCircuits() {
        doThrow(new BusinessException(403, "无权管理该球队"))
                .when(resourceGuard).assertCanManageTeam(TEAM_A);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> api.privatePlayerGameLog(TEAM_A, PLAYER_ID, null, null));

        assertEquals(403, ex.getCode());
        assertEquals("无权管理该球队", ex.getMessage());
        verifyNoInteractions(tenantQueryPolicyService, teamRepository, statsService);
    }

    // ------------------------------------------------------------------ helpers

    private Team team(long id, long tenantId) {
        Team t = new Team();
        t.setId(id);
        t.setTenantId(tenantId);
        return t;
    }
}
