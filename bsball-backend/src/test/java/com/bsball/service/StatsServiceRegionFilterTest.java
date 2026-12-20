/*
 * Issue #751 P2：StatsService 统计榜按大区/省份过滤接线测试。
 *
 * 覆盖：
 *  - region 缺省 / ALL / 纯空格：与改动前完全一致（teamIds 原样透传，不查区域球队集合）；
 *  - region 给出：先查区域球队 id，与请求 teamIds 求交（保留请求侧顺序）后交给 mapper；
 *  - 交集为空 / 区域内无球队：直接空页，不触达 mapper（避免 MyBatis 空集合退化为不过滤）；
 *  - 未知 region / 非法省码 / 跨区冲突：复用 ChinaRegionGroups 的 400 与既有 messageKey；
 *  - standings：整表产出后按区域球队行级过滤，total 与分页切片基于过滤后行数；
 *    区域队集与其他统计端点一致排除已解散球队（不按区时仍保留历史解散行）；
 *  - 非 standings 端点：区域队集仍排除已解散球队（teamIds 下推给 mapper 时不包含解散队）；
 *  - star/toplist：内部 leader 查询收到的是求交后的队集（不是 null），区域无球队时不触达 mapper。
 *
 * 风格：Mockito mock 全部依赖，手工 new StatsService，不启动 Spring、不连库。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.config.TenantProperties;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.mapper.PlayerStatsMapper;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.StandingGameRowDTO;
import com.bsball.model.entity.Team;
import com.bsball.repository.TeamRepository;
import com.bsball.utils.ChinaRegionGroups;
import java.time.LocalDateTime;
import java.util.Collection;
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
@DisplayName("StatsService：统计榜按大区/省份过滤（Issue #751 P2）")
class StatsServiceRegionFilterTest {

    private static final long TENANT_ID = 1L;
    private static final List<String> SOUTH_PREFIXES = List.of("44", "45", "46");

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

    private void givenBattingQueryEmptyResult(long count) {
        when(statsLeadersMapper.countBattingLeaders(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any())).thenReturn(Long.valueOf(count));
        when(statsLeadersMapper.selectBattingLeadersPage(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyInt(), anyLong())).thenReturn(List.of());
        when(statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any())).thenReturn(0);
    }

    private static PageResult<?> callBattingLegacy(StatsService service, List<Long> teamIds) {
        return service.getBattingLeaders(null, null, null, teamIds, null, null, null, null, null, null,
                1, 20, null, null);
    }

    private static PageResult<?> callBattingWithRegion(StatsService service, List<Long> teamIds,
            String region, String provinceAdcode) {
        // Issue #763：region 重载新增 applyQualification 透传参数；本测试沿用缺省语义 true
        return service.getBattingLeaders(null, null, null, teamIds, null, null, null, null, null, null,
                1, 20, null, null, region, provinceAdcode, true);
    }

    @Test
    @DisplayName("region 缺省（旧签名）：teamIds 原样透传，不查区域球队集合")
    void battingWithoutRegionKeepsBaselineTeamIds() {
        givenBattingQueryEmptyResult(2L);
        List<Long> requested = List.of(1L, 2L);

        callBattingLegacy(service, requested);

        ArgumentCaptor<List<Long>> captor = ArgumentCaptor.forClass(List.class);
        verify(statsLeadersMapper).countBattingLeaders(any(), any(), any(), any(), captor.capture(), any(), any(),
                any(), any(), any(), any(), any());
        assertEquals(requested, List.copyOf(captor.getValue()));
        verify(teamRepository, never()).findIdsByRegion(any(), anyCollection());
    }

    @Test
    @DisplayName("region=ALL（大小写不敏感）且省份为纯空格：等价于不过滤，teamIds 原样透传")
    void battingAllRegionKeepsBaselineTeamIds() {
        givenBattingQueryEmptyResult(2L);
        List<Long> requested = List.of(1L, 2L);

        callBattingWithRegion(service, requested, " all ", "   ");

        ArgumentCaptor<List<Long>> captor = ArgumentCaptor.forClass(List.class);
        verify(statsLeadersMapper).countBattingLeaders(any(), any(), any(), any(), captor.capture(), any(), any(),
                any(), any(), any(), any(), any());
        assertEquals(requested, List.copyOf(captor.getValue()));
        verify(teamRepository, never()).findIdsByRegion(any(), anyCollection());
    }

    @Test
    @DisplayName("region=SOUTH：区域球队集合与请求 teamIds 求交，按请求顺序交给 mapper")
    void battingRegionIntersectsRequestedTeamIds() {
        givenBattingQueryEmptyResult(2L);
        // 区域仓储返回乱序，交集结果应保留请求侧顺序
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of(3L, 2L));

        callBattingWithRegion(service, List.of(1L, 2L, 3L, 9L), "SOUTH", null);

        ArgumentCaptor<Collection<String>> prefixCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(teamRepository).findIdsByRegion(eq(Long.valueOf(TENANT_ID)), prefixCaptor.capture());
        assertEquals(SOUTH_PREFIXES, List.copyOf(prefixCaptor.getValue()));
        ArgumentCaptor<List<Long>> teamIdsCaptor = ArgumentCaptor.forClass(List.class);
        verify(statsLeadersMapper).countBattingLeaders(any(), any(), any(), any(), teamIdsCaptor.capture(), any(),
                any(), any(), any(), any(), any(), any());
        assertEquals(List.of(2L, 3L), List.copyOf(teamIdsCaptor.getValue()));
    }

    @Test
    @DisplayName("请求 teamIds 与区域队集交集为空：直接空页，不调用 mapper（无 IN ()）")
    void teamBattingEmptyIntersectionReturnsEmptyPageWithoutMapper() {
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of(5L));

        PageResult<Map<String, Object>> result = service.getTeamBattingLeaders(null, null, null,
                List.of(1L, 2L), null, null, 1, 20, null, null, "SOUTH", null);

        assertTrue(result.getList().isEmpty());
        assertEquals(0L, result.getTotal());
        verifyNoInteractions(statsLeadersMapper);
    }

    @Test
    @DisplayName("区域内没有球队（未带 teamIds）：同样直接空页，不调用 mapper")
    void teamFieldingEmptyRegionReturnsEmptyPageWithoutMapper() {
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of());

        PageResult<Map<String, Object>> result = service.getTeamFieldingLeaders(null, null, null,
                null, null, null, 1, 20, null, null, "SOUTH", "440000");

        assertTrue(result.getList().isEmpty());
        assertEquals(0L, result.getTotal());
        verifyNoInteractions(statsLeadersMapper);
    }

    @Test
    @DisplayName("未知 region：抛 400 且 messageKey 为 region.group.unknown，不触达仓储/mapper")
    void unknownRegionRejectedWithExistingMessageKey() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> callBattingWithRegion(service, List.of(1L), "MIDDLE", null));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_UNKNOWN_REGION, ex.getMessageKey());
        verifyNoInteractions(teamRepository, statsLeadersMapper);
    }

    @Test
    @DisplayName("非法省份 adcode：抛 400 且 messageKey 为 region.province.invalid")
    void invalidProvinceRejectedWithExistingMessageKey() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> callBattingWithRegion(service, List.of(1L), null, "999999"));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_INVALID_PROVINCE, ex.getMessageKey());
        verifyNoInteractions(teamRepository, statsLeadersMapper);
    }

    @Test
    @DisplayName("省份不属于指定大区：抛 400 且 messageKey 为 region.province.conflict")
    void crossRegionProvinceRejectedWithExistingMessageKey() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> callBattingWithRegion(service, List.of(1L), "NORTH", "440000"));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_PROVINCE_CONFLICT, ex.getMessageKey());
        verifyNoInteractions(teamRepository, statsLeadersMapper);
    }

    @Test
    @DisplayName("standings：行级过滤后 total 为过滤后行数，分页切片与之一致")
    void standingsFiltersRowsThenPaginatesConsistently() {
        List<StandingGameRowDTO> games = List.of(
                game(1L, 1L, 2L, 5, 3),
                game(2L, 2L, 3L, 1, 4),
                game(3L, 3L, 4L, 2, 2),
                game(4L, 4L, 1L, 0, 7));
        when(statsLeadersMapper.selectStandingGames(any(), any(), any(), any(), any())).thenReturn(games);
        when(teamRepository.findByIdInIncludingDissolved(anyCollection())).thenReturn(List.of(
                team(1L, "A队"), team(2L, "B队"), team(3L, "C队"), team(4L, "D队")));
        // 本区仅 1、3 两队；战绩仍按全部 4 场比赛计算（区域队集与其他统计端点一致：排除已解散）
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of(1L, 3L));

        PageResult<Map<String, Object>> page1 = service.getStandings(null, null, null, null,
                1, 1, "SOUTH", null);
        PageResult<Map<String, Object>> page2 = service.getStandings(null, null, null, null,
                2, 1, "SOUTH", null);

        assertEquals(2L, page1.getTotal());
        assertEquals(1, page1.getList().size());
        assertEquals(Long.valueOf(1L), page1.getList().get(0).get("teamId"));
        // 1 队两胜 4 分居首，3 队一胜一平 3 分次席；2/4 队被行过滤掉
        assertEquals(2L, page2.getTotal());
        assertEquals(1, page2.getList().size());
        assertEquals(Long.valueOf(3L), page2.getList().get(0).get("teamId"));
        // 每页都重新产出整表一次，但只查询一次比赛行；分页不改变 total
        verify(statsLeadersMapper, times(2)).selectStandingGames(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("standings：按区过滤排除已解散球队（与其他 8 个统计端点口径一致）")
    void standingsRegionExcludesDissolvedTeam() {
        // 1 队（在用）主场 5:3 胜 2 队（已解散）
        when(statsLeadersMapper.selectStandingGames(any(), any(), any(), any(), any()))
                .thenReturn(List.of(game(1L, 1L, 2L, 5, 3)));
        when(teamRepository.findByIdInIncludingDissolved(anyCollection()))
                .thenReturn(List.of(team(1L, "A队"), dissolvedTeam(2L, "B队")));
        // 区域队集走「排除已解散」口径：仅 1 队（2 队已解散不参与按区统计）
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of(1L));

        PageResult<Map<String, Object>> page = service.getStandings(null, null, null, null, 1, 20, "SOUTH", null);

        assertEquals(1L, page.getTotal());
        assertEquals(1, page.getList().size());
        Map<String, Object> winner = page.getList().get(0);
        assertEquals(Long.valueOf(1L), winner.get("teamId"));
        assertEquals("A队", winner.get("teamName"));
        assertEquals(Boolean.FALSE, winner.get("dissolved"));
        assertEquals(Integer.valueOf(2), winner.get("points"));
        verify(teamRepository).findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection());
    }

    @Test
    @DisplayName("standings：teamId 行级过滤（任务 #815 评审 Major 1）——只保留本队行，total 与分页一致")
    void standingsTeamIdFiltersRowsToTargetTeam() {
        // 1 队 5:3 胜 2 队；3 队 4:1 胜 2 队——整榜含 1/2/3 三队行
        List<StandingGameRowDTO> games = List.of(
                game(1L, 1L, 2L, 5, 3),
                game(2L, 2L, 3L, 1, 4));
        when(statsLeadersMapper.selectStandingGames(any(), any(), any(), any(), any())).thenReturn(games);
        when(teamRepository.findByIdInIncludingDissolved(anyCollection())).thenReturn(List.of(
                team(1L, "A队"), team(2L, "B队"), team(3L, "C队")));

        PageResult<Map<String, Object>> page = service.getStandings(null, null, null, null,
                1, 20, null, null, Long.valueOf(2L));

        assertEquals(1L, page.getTotal());
        assertEquals(1, page.getList().size());
        assertEquals(Long.valueOf(2L), page.getList().get(0).get("teamId"));
        assertEquals("B队", page.getList().get(0).get("teamName"));

        // teamId 无对应行：空页（total=0），前端不再静默无数据而是拿得到明确空结果
        PageResult<Map<String, Object>> miss = service.getStandings(null, null, null, null,
                1, 20, null, null, Long.valueOf(9L));
        assertEquals(0L, miss.getTotal());
        assertTrue(miss.getList().isEmpty());
    }

    @Test
    @DisplayName("位置守备榜：区域交集为空 → 空页且保留 meta.minOuts")
    void fieldingPositionsEmptyRegionKeepsMinOutsMeta() {
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of());

        PageResult<Map<String, Object>> page = service.getFieldingPositionLeaders(
                null, null, null, null, null, null, null, null, Integer.valueOf(18), 1, 20, null, null,
                "SOUTH", null);

        assertEquals(0L, page.getTotal());
        assertTrue(page.getList().isEmpty());
        assertEquals(Integer.valueOf(18), page.getMeta().get("minOuts"));
        verifyNoInteractions(statsLeadersMapper);
    }

    @Test
    @DisplayName("非 standings 端点：区域队集仍排除已解散球队，teamIds 不含解散队")
    void nonStandingsEndpointsExcludeDissolvedTeams() {
        // 区域内含 1 队（在用）与 2 队（已解散）；仓储口径只返回在用球队
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of(1L));
        when(statsLeadersMapper.countTeamBattingLeaders(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Long.valueOf(1L));
        HashMap<String, Object> row = new HashMap<>();
        row.put("teamId", Long.valueOf(1L));
        row.put("teamName", "A队");
        row.put("gp", Integer.valueOf(1));
        row.put("avg", Double.valueOf(0.5));
        row.put("obp", Double.valueOf(0.6));
        row.put("slg", Double.valueOf(0.8));
        when(statsLeadersMapper.selectTeamBattingLeadersPage(any(), any(), any(), any(), any(), any(), any(),
                any(), anyInt(), anyLong())).thenReturn(List.of(row));

        PageResult<Map<String, Object>> result = service.getTeamBattingLeaders(null, null, null,
                List.of(1L, 2L), null, null, 1, 20, null, null, "SOUTH", null);

        assertEquals(1L, result.getTotal());
        assertEquals(1, result.getList().size());
        assertEquals(Long.valueOf(1L), result.getList().get(0).get("teamId"));
        ArgumentCaptor<List<Long>> teamIdsCaptor = ArgumentCaptor.forClass(List.class);
        verify(statsLeadersMapper).countTeamBattingLeaders(any(), any(), any(), any(), teamIdsCaptor.capture(),
                any(), any());
        assertEquals(List.of(1L), List.copyOf(teamIdsCaptor.getValue()));
    }

    @Test
    @DisplayName("star/toplist：内部 batting/pitching leader 查询收到求交后的队集（非 null）")
    void starTopListPassesIntersectedTeamIdsToLeaderQueries() {
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of(2L, 3L));
        when(statsLeadersMapper.countBattingLeaders(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any())).thenReturn(Long.valueOf(0L));
        when(statsLeadersMapper.selectBattingLeadersPage(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyInt(), anyLong())).thenReturn(List.of());
        when(statsLeadersMapper.countPitchingLeaders(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any())).thenReturn(Long.valueOf(0L));
        when(statsLeadersMapper.selectPitchingLeadersPage(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), anyInt(), anyLong())).thenReturn(List.of());
        when(statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any())).thenReturn(0);

        Map<String, Object> data = service.getStarTopList(null, null, null, null, Integer.valueOf(5),
                List.of("hr", "era"), "SOUTH", null);

        ArgumentCaptor<List<Long>> battingCaptor = ArgumentCaptor.forClass(List.class);
        verify(statsLeadersMapper).countBattingLeaders(any(), any(), any(), any(), battingCaptor.capture(), any(),
                any(), any(), any(), any(), any(), any());
        assertEquals(List.of(2L, 3L), List.copyOf(battingCaptor.getValue()));
        ArgumentCaptor<List<Long>> pitchingCaptor = ArgumentCaptor.forClass(List.class);
        verify(statsLeadersMapper).countPitchingLeaders(any(), any(), any(), any(), pitchingCaptor.capture(), any(),
                any(), any(), any(), any(), any(), any());
        assertEquals(List.of(2L, 3L), List.copyOf(pitchingCaptor.getValue()));
        List<?> metrics = (List<?>) data.get("metrics");
        assertEquals(2, metrics.size());
        assertEquals("era", ((Map<?, ?>) metrics.get(0)).get("key"));
        assertEquals("hr", ((Map<?, ?>) metrics.get(1)).get("key"));
    }

    @Test
    @DisplayName("star/toplist：区域内无球队时全部指标空 rows，不触达 mapper")
    void starTopListEmptyRegionShortCircuitsWithoutMapper() {
        when(teamRepository.findIdsByRegion(eq(Long.valueOf(TENANT_ID)), anyCollection()))
                .thenReturn(List.of());

        Map<String, Object> data = service.getStarTopList(null, null, null, null, Integer.valueOf(5),
                List.of("hr", "era"), "SOUTH", null);

        verifyNoInteractions(statsLeadersMapper);
        List<?> metrics = (List<?>) data.get("metrics");
        assertEquals(2, metrics.size());
        for (Object item : metrics) {
            assertTrue(((List<?>) ((Map<?, ?>) item).get("rows")).isEmpty());
        }
    }

    private static StandingGameRowDTO game(long id, long homeTeamId, long awayTeamId, int homeScore, int awayScore) {
        StandingGameRowDTO g = new StandingGameRowDTO();
        g.setId(Long.valueOf(id));
        g.setGameday("2026-04-0" + id);
        g.setHomeTeamId(Long.valueOf(homeTeamId));
        g.setAwayTeamId(Long.valueOf(awayTeamId));
        g.setHomeScore(Integer.valueOf(homeScore));
        g.setAwayScore(Integer.valueOf(awayScore));
        return g;
    }

    private static Team team(long id, String name) {
        Team t = new Team();
        t.setId(Long.valueOf(id));
        t.setName(name);
        return t;
    }

    private static Team dissolvedTeam(long id, String name) {
        Team t = team(id, name);
        t.setDeletedAt(LocalDateTime.of(2026, 1, 31, 12, 0));
        return t;
    }
}
