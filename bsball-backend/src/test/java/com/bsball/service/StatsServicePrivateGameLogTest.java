package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.config.TenantProperties;
import com.bsball.mapper.PlayerStatsMapper;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.repository.TeamRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Issue #770：StatsService.getTeamPrivatePlayerGameLog（MY TEAM 私人纪录逐场日志）。
 * 参数透传、limit 上限 100 截断、mapper 异常返回空列表、行映射为 PlayerGameLogEntryDTO。
 */
@ExtendWith(MockitoExtension.class)
class StatsServicePrivateGameLogTest {
    @Mock
    private PlayerStatsMapper playerStatsMapper;
    @Mock
    private StatsLeadersMapper statsLeadersMapper;
    @Mock
    private TenantProperties tenantProperties;
    @Mock
    private TeamRepository teamRepository;

    private StatsService service;

    @BeforeEach
    void setUp() {
        service = new StatsService(playerStatsMapper, statsLeadersMapper, tenantProperties, teamRepository);
    }

    @Test
    @DisplayName("参数透传：tenantId/teamId/playerId/limit 直传，gameMode 归一化，行映射为 PlayerGameLogEntryDTO")
    void passesParamsAndMapsRows() {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("gameId", 501L);
        row.put("eventId", 9L);
        row.put("gameday", "2026-12-20");
        row.put("eventName", "广州猎豹私人纪录");
        row.put("homeTeamId", 100L);
        row.put("awayTeamId", 200L);
        row.put("homeScore", 5);
        row.put("awayScore", 3);
        row.put("teamId", 100L);
        row.put("teamName", "广州猎豹");
        row.put("isHome", true);
        row.put("pa", 4);
        row.put("ab", 3);
        row.put("h", 2);
        when(playerStatsMapper.selectPrivatePlayerGameLog(1L, 100L, 7L, 30, "SOFTBALL"))
                .thenReturn(List.of(row));

        List<PlayerGameLogEntryDTO> logs =
                service.getTeamPrivatePlayerGameLog(1L, 100L, 7L, 30, "softball");

        assertEquals(1, logs.size());
        PlayerGameLogEntryDTO dto = logs.get(0);
        assertEquals(501L, dto.getGameId());
        assertEquals(9L, dto.getEventId());
        assertEquals("2026-12-20", dto.getGameday());
        assertEquals("广州猎豹私人纪录", dto.getEventName());
        assertEquals(100L, dto.getHomeTeamId());
        assertEquals(200L, dto.getAwayTeamId());
        assertEquals(5, dto.getHomeScore());
        assertEquals(3, dto.getAwayScore());
        assertEquals(100L, dto.getTeamId());
        assertEquals("广州猎豹", dto.getTeamName());
        assertEquals(Boolean.TRUE, dto.getIsHome());
        assertEquals(4, dto.getBatting().get("pa"));
        assertEquals(3, dto.getBatting().get("ab"));
        assertEquals(2, dto.getBatting().get("h"));
        verify(playerStatsMapper).selectPrivatePlayerGameLog(1L, 100L, 7L, 30, "SOFTBALL");
    }

    @Test
    @DisplayName("limit 超 100 截断为 100；null 原样传 null；非法的 gameMode 归一为 null")
    void clampsLimitTo100() {
        when(playerStatsMapper.selectPrivatePlayerGameLog(1L, 100L, 7L, 100, null))
                .thenReturn(List.of());
        when(playerStatsMapper.selectPrivatePlayerGameLog(1L, 100L, 7L, null, null))
                .thenReturn(List.of());

        assertTrue(service.getTeamPrivatePlayerGameLog(1L, 100L, 7L, 200, "INVALID").isEmpty());
        assertTrue(service.getTeamPrivatePlayerGameLog(1L, 100L, 7L, null, null).isEmpty());

        verify(playerStatsMapper).selectPrivatePlayerGameLog(1L, 100L, 7L, 100, null);
        verify(playerStatsMapper).selectPrivatePlayerGameLog(1L, 100L, 7L, null, null);
    }

    @Test
    @DisplayName("mapper 异常返回空列表（照 loadGameLog 风格记录日志不抛出）")
    void mapperExceptionReturnsEmpty() {
        when(playerStatsMapper.selectPrivatePlayerGameLog(1L, 100L, 7L, 30, null))
                .thenThrow(new RuntimeException("db down"));

        List<PlayerGameLogEntryDTO> logs =
                service.getTeamPrivatePlayerGameLog(1L, 100L, 7L, 30, null);

        assertTrue(logs.isEmpty());
        verify(playerStatsMapper).selectPrivatePlayerGameLog(1L, 100L, 7L, 30, null);
    }

    @Test
    @DisplayName("非正数 limit 直接返回空列表，不查库（与服务层 loadGameLog 口径一致）")
    void nonPositiveLimitReturnsEmpty() {
        assertTrue(service.getTeamPrivatePlayerGameLog(1L, 100L, 7L, 0, null).isEmpty());
        assertTrue(service.getTeamPrivatePlayerGameLog(1L, 100L, 7L, -5, null).isEmpty());
        verifyNoInteractions(playerStatsMapper);
    }

    @Test
    @DisplayName("必填入参缺失直接返回空，不查库")
    void nullArgsReturnEmpty() {
        assertTrue(service.getTeamPrivatePlayerGameLog(null, 100L, 7L, 30, null).isEmpty());
        assertTrue(service.getTeamPrivatePlayerGameLog(1L, null, 7L, 30, null).isEmpty());
        assertTrue(service.getTeamPrivatePlayerGameLog(1L, 100L, null, 30, null).isEmpty());
        verifyNoInteractions(playerStatsMapper);
    }
}
