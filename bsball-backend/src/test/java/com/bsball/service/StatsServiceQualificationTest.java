/*
 * Issue #763：排行榜「上榜条件」开关与行达标标识接线测试。
 *
 * 覆盖：
 *  - batting/pitching region 重载：applyQualification=true/false 原样透传 Mapper（不再硬编码 true）；
 *  - 行 DTO 的 qualified 映射：达标 true / 未达标 false / 缺值 null → 响应行恒为 boolean；
 *  - 位置守备榜：minOuts=0 关闭门槛仍按标准线（9）计算行 qualified；minOuts 缺省归一为 9；
 *  - 旧签名重载（无大区参数）保持缺省上榜条件语义（true）。
 *
 * 风格：Mockito mock 全部依赖，手工 new StatsService，不启动 Spring、不连库。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.config.TenantProperties;
import com.bsball.core.CurrentUserHolder;
import com.bsball.mapper.PlayerStatsMapper;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.BattingLeaderDTO;
import com.bsball.model.dto.PitchingLeaderDTO;
import com.bsball.repository.TeamRepository;
import com.bsball.utils.LeaderQualification;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("StatsService：上榜条件开关与行达标标识（Issue #763）")
class StatsServiceQualificationTest {

    private static final long TENANT_ID = 1L;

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
        CurrentUserHolder.set(Long.valueOf(1L), Long.valueOf(TENANT_ID));
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    private void givenEmptyBattingPage() {
        when(statsLeadersMapper.countBattingLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any())).thenReturn(0L);
        when(statsLeadersMapper.selectBattingLeadersPage(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());
        when(statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any())).thenReturn(0);
    }

    private void givenEmptyPitchingPage() {
        when(statsLeadersMapper.countPitchingLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any())).thenReturn(0L);
        when(statsLeadersMapper.selectPitchingLeadersPage(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());
        when(statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any())).thenReturn(0);
    }

    private Boolean capturedBattingQualification() {
        ArgumentCaptor<Boolean> captor = ArgumentCaptor.forClass(Boolean.class);
        verifyCountBatting(captor);
        return captor.getValue();
    }

    private void verifyCountBatting(ArgumentCaptor<Boolean> captor) {
        verify(statsLeadersMapper).countBattingLeaders(any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), captor.capture());
    }

    private Boolean capturedPitchingQualification() {
        ArgumentCaptor<Boolean> captor = ArgumentCaptor.forClass(Boolean.class);
        verify(statsLeadersMapper).countPitchingLeaders(any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), captor.capture());
        return captor.getValue();
    }

    @Test
    @DisplayName("打击榜：applyQualification=false 原样透传 Mapper（缺省 true 时透传 true）")
    void battingRegionOverloadPassesThroughQualification() {
        givenEmptyBattingPage();

        service.getBattingLeaders(null, null, null, null, null, null, null, null, null, null,
                1, 20, null, null, null, null, false);
        service.getBattingLeaders(null, null, null, null, null, null, null, null, null, null,
                1, 20, null, null, null, null, true);

        ArgumentCaptor<Boolean> captor = ArgumentCaptor.forClass(Boolean.class);
        verify(statsLeadersMapper, times(2)).countBattingLeaders(
                any(), any(), any(), any(), any(), any(), any(), any(), any(), any(), any(), captor.capture());
        assertEquals(List.of(Boolean.FALSE, Boolean.TRUE), captor.getAllValues());
    }

    @Test
    @DisplayName("打击榜：旧签名（无大区参数）保持缺省上榜条件语义 true")
    void battingLegacyOverloadDefaultsToQualification() {
        givenEmptyBattingPage();

        service.getBattingLeaders(null, null, null, null, null, null, null, null, null, null,
                1, 20, null, null);

        assertEquals(Boolean.TRUE, capturedBattingQualification());
    }

    @Test
    @DisplayName("投球榜：applyQualification=false 原样透传 Mapper（缺省 true 时透传 true）")
    void pitchingRegionOverloadPassesThroughQualification() {
        givenEmptyPitchingPage();

        service.getPitchingLeaders(null, null, null, null, null, null, null, null, null, null,
                1, 20, null, null, null, null, false);
        service.getPitchingLeaders(null, null, null, null, null, null, null, null, null, null,
                1, 20, null, null, null, null, true);

        ArgumentCaptor<Boolean> captor = ArgumentCaptor.forClass(Boolean.class);
        verify(statsLeadersMapper, times(2)).countPitchingLeaders(
                any(), any(), any(), any(), any(), any(), any(), any(), any(), any(), any(), captor.capture());
        assertEquals(List.of(Boolean.FALSE, Boolean.TRUE), captor.getAllValues());
    }

    @Test
    @DisplayName("投球榜：旧签名（无大区参数）保持缺省上榜条件语义 true")
    void pitchingLegacyOverloadDefaultsToQualification() {
        givenEmptyPitchingPage();

        service.getPitchingLeaders(null, null, null, null, null, null, null, null, null, null,
                1, 20, null, null);

        assertEquals(Boolean.TRUE, capturedPitchingQualification());
    }

    @Test
    @DisplayName("打击行：qualified true/false/缺值分别映射为布尔 true/false/false")
    void battingRowsMapQualifiedFlag() {
        when(statsLeadersMapper.countBattingLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any())).thenReturn(3L);
        when(statsLeadersMapper.selectBattingLeadersPage(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong()))
                .thenReturn(List.of(battingRow(1L, Boolean.TRUE), battingRow(2L, Boolean.FALSE), battingRow(3L, null)));
        when(statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any())).thenReturn(10);

        PageResult<Map<String, Object>> page = service.getBattingLeaders(null, null, null, null, null, null,
                null, null, null, null, 1, 20, null, null, null, null, false);

        assertEquals(3, page.getList().size());
        assertEquals(Boolean.TRUE, page.getList().get(0).get("qualified"));
        assertEquals(Boolean.FALSE, page.getList().get(1).get("qualified"));
        // DTO 缺值（旧缓存/异常数据）不得输出 null，前端依赖 === false 判定
        assertEquals(Boolean.FALSE, page.getList().get(2).get("qualified"));
    }

    @Test
    @DisplayName("投球行：qualified 标识随行映射为布尔")
    void pitchingRowsMapQualifiedFlag() {
        when(statsLeadersMapper.countPitchingLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any())).thenReturn(2L);
        when(statsLeadersMapper.selectPitchingLeadersPage(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong()))
                .thenReturn(List.of(pitchingRow(11L, Boolean.FALSE), pitchingRow(12L, Boolean.TRUE)));
        when(statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any())).thenReturn(8);

        PageResult<Map<String, Object>> page = service.getPitchingLeaders(null, null, null, null, null, null,
                null, null, null, null, 1, 20, null, null, null, null, false);

        assertEquals(Boolean.FALSE, page.getList().get(0).get("qualified"));
        assertEquals(Boolean.TRUE, page.getList().get(1).get("qualified"));
    }

    @Test
    @DisplayName("位置守备榜：minOuts=0 透传 0 关闭门槛，同时按标准线（9）传 qualificationMinOuts")
    void fieldingPositionsMinOutsZeroStillUsesStandardQualificationLine() {
        when(statsLeadersMapper.countFieldingPositionLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any())).thenReturn(0L);
        when(statsLeadersMapper.selectFieldingPositionLeadersPage(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());

        service.getFieldingPositionLeaders(null, null, null, null, null, null, null, null,
                Integer.valueOf(0), 1, 20, null, null);

        ArgumentCaptor<Integer> minOuts = ArgumentCaptor.forClass(Integer.class);
        ArgumentCaptor<Integer> qualMin = ArgumentCaptor.forClass(Integer.class);
        verify(statsLeadersMapper).countFieldingPositionLeaders(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), minOuts.capture(), qualMin.capture());
        assertEquals(Integer.valueOf(0), minOuts.getValue());
        assertEquals(Integer.valueOf(LeaderQualification.FIELDING_POSITION_MIN_OUTS), qualMin.getValue());
    }

    @Test
    @DisplayName("位置守备榜：minOuts 缺省归一为标准线 9")
    void fieldingPositionsDefaultMinOutsUsesStandardLine() {
        when(statsLeadersMapper.countFieldingPositionLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any())).thenReturn(0L);
        when(statsLeadersMapper.selectFieldingPositionLeadersPage(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong())).thenReturn(List.of());

        PageResult<Map<String, Object>> page = service.getFieldingPositionLeaders(null, null, null, null, null,
                null, null, null, null, 1, 20, null, null);

        ArgumentCaptor<Integer> minOuts = ArgumentCaptor.forClass(Integer.class);
        verify(statsLeadersMapper).countFieldingPositionLeaders(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), minOuts.capture(), any());
        assertEquals(Integer.valueOf(9), minOuts.getValue());
        assertEquals(Integer.valueOf(9), page.getMeta().get("minOuts"));
    }

    @Test
    @DisplayName("位置守备行：qualified 缺值映射为 false，达标行映射为 true")
    void fieldingPositionRowsMapQualifiedFlag() {
        when(statsLeadersMapper.countFieldingPositionLeaders(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any())).thenReturn(2L);
        when(statsLeadersMapper.selectFieldingPositionLeadersPage(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyString(), anyInt(), anyLong()))
                .thenReturn(List.of(fieldingPositionRow(21L, Boolean.FALSE), fieldingPositionRow(22L, Boolean.TRUE)));

        PageResult<Map<String, Object>> page = service.getFieldingPositionLeaders(null, null, null, null, null,
                null, null, null, Integer.valueOf(0), 1, 20, null, null);

        assertEquals(Boolean.FALSE, page.getList().get(0).get("qualified"));
        assertEquals(Boolean.TRUE, page.getList().get(1).get("qualified"));
        assertTrue(page.getList().get(0).containsKey("qualified"));
    }

    private static BattingLeaderDTO battingRow(long playerId, Boolean qualified) {
        BattingLeaderDTO dto = new BattingLeaderDTO();
        dto.setPlayerId(Long.valueOf(playerId));
        dto.setPlayerName("打者" + playerId);
        dto.setTeamId(Long.valueOf(1L));
        dto.setTeamName("主队");
        dto.setGp(Integer.valueOf(1));
        dto.setPa(Integer.valueOf(3));
        dto.setAb(Integer.valueOf(3));
        dto.setH(Integer.valueOf(1));
        dto.setAvg(Double.valueOf(0.333));
        dto.setQualified(qualified);
        return dto;
    }

    private static PitchingLeaderDTO pitchingRow(long playerId, Boolean qualified) {
        PitchingLeaderDTO dto = new PitchingLeaderDTO();
        dto.setPlayerId(Long.valueOf(playerId));
        dto.setPlayerName("投手" + playerId);
        dto.setTeamId(Long.valueOf(1L));
        dto.setTeamName("主队");
        dto.setGp(Integer.valueOf(1));
        dto.setIp(Double.valueOf(1.0));
        dto.setEra(Double.valueOf(3.0));
        dto.setQualified(qualified);
        return dto;
    }

    private static Map<String, Object> fieldingPositionRow(long playerId, Boolean qualified) {
        Map<String, Object> row = new HashMap<>();
        row.put("playerId", Long.valueOf(playerId));
        row.put("playerName", "外野" + playerId);
        row.put("teamId", Long.valueOf(1L));
        row.put("teamName", "主队");
        row.put("position", "CF");
        row.put("gp", Integer.valueOf(3));
        row.put("gs", Integer.valueOf(2));
        row.put("outs", Integer.valueOf(10));
        row.put("po", Integer.valueOf(5));
        row.put("a", Integer.valueOf(1));
        row.put("e", Integer.valueOf(0));
        row.put("dp", Integer.valueOf(0));
        row.put("pb", Integer.valueOf(0));
        row.put("catcherCs", Integer.valueOf(0));
        row.put("catcherSb", Integer.valueOf(0));
        row.put("qualified", qualified);
        return row;
    }
}
