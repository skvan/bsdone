package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.mapper.StatsLeadersMapper;
import com.bsball.model.dto.BattingLeaderDTO;
import com.bsball.model.dto.EventHonorsAwardDto;
import com.bsball.model.dto.EventHonorsDto;
import com.bsball.model.dto.EventHonorsPlayerDto;
import com.bsball.model.dto.EventHonorsPublicAwardDto;
import com.bsball.model.dto.EventHonorsPublicDto;
import com.bsball.model.dto.EventHonorsPublicSlotDto;
import com.bsball.model.dto.EventHonorsSaveRequest;
import com.bsball.model.dto.EventHonorsShareDto;
import com.bsball.model.dto.EventHonorsSlotDto;
import com.bsball.model.dto.FieldingLeaderDTO;
import com.bsball.model.dto.PitchingLeaderDTO;
import com.bsball.model.dto.PlayerHonorItemDto;
import com.bsball.model.dto.PlayerHonorsDto;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.EventAward;
import com.bsball.model.entity.EventBestLineupSlot;
import com.bsball.model.entity.EventHonorsShare;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventAwardRepository;
import com.bsball.repository.EventBestLineupSlotRepository;
import com.bsball.repository.EventHonorsShareRepository;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.TeamRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

/**
 * 赛事荣誉（Issue #307）纯单元测试：不启动 Spring、不连接数据库，全部依赖用 Mockito 模拟。
 * <p>覆盖：整体口径门槛优先、位置资格过滤、XF 归一与合并、金手套局数门槛与老赛事回落、
 * 个人奖项选人/位置白名单、跨奖项重复球员、最佳阵容跳位置重复、已删球员手工行容错、
 * 未结束/租户/管理权门禁、全局模式、PUT 全量替换语义与球队快照。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("EventHonorsService：赛事最佳阵容与个人奖项评选")
class EventHonorsServiceTest {

    private static final long EVENT_ID = 100L;
    private static final long TENANT_ID = 1L;
    private static final long TEAM_A = 10L;
    private static final long TEAM_B = 20L;
    private static final String TEAM_A_NAME = "猛虎队";
    private static final String TEAM_B_NAME = "飞鹰队";

    @Mock
    private EventRepository eventRepository;
    @Mock
    private EventBestLineupSlotRepository slotRepository;
    @Mock
    private EventAwardRepository awardRepository;
    @Mock
    private StatsLeadersMapper statsLeadersMapper;
    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private ResourceGuard resourceGuard;
    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;
    @Mock
    private EventHonorsShareRepository shareRepository;

    private EventHonorsService service;

    @BeforeEach
    void setUp() {
        this.service = new EventHonorsService(this.eventRepository, this.slotRepository,
                this.awardRepository, this.statsLeadersMapper, this.gamePlayerStatRepository,
                this.teamRepository, this.playerRepository, this.resourceGuard,
                this.tenantQueryPolicyService, this.shareRepository);
        lenient().when(this.tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);
        lenient().when(this.tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(false);
        lenient().when(this.statsLeadersMapper.selectFieldingPositionLeadersPage(any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(List.of());
        lenient().when(this.statsLeadersMapper.selectFieldingLeadersPage(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(List.of());
        lenient().when(this.teamRepository.findAllById(any())).thenReturn(List.of());
        lenient().when(this.playerRepository.findById(any())).thenReturn(Optional.empty());
    }

    @AfterEach
    void clearCurrentUser() {
        CurrentUserHolder.clear();
    }

    // ---------- 最佳阵容：整体口径与位置资格 ----------

    @Test
    @DisplayName("整体口径：打席达标者优先于 OPS 榜首，未达标榜首仅作候选")
    void get_prefersQualifiedBatterOverOpsLeader() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO leader = this.batting(1L, "榜首", 5, 0.600, 0.900);
        BattingLeaderDTO qualified = this.batting(2L, "达标", 20, 0.400, 0.500);
        this.stubBattingPool(event, List.of(leader, qualified));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto catcher = this.slot(dto, "C");
        assertEquals(2L, catcher.recommended().playerId());
        assertTrue(catcher.qualified());
        assertEquals(2, catcher.candidates().size());
        assertEquals(1L, catcher.candidates().get(0).playerId());
    }

    @Test
    @DisplayName("位置资格：未在该守位出赛的头号球员不进入该位置候选")
    void get_filtersIneligiblePlayersFromPositionCandidates() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO infielder = this.batting(1L, "游击手", 30, 0.500, 0.800);
        BattingLeaderDTO catcher = this.batting(2L, "捕手", 30, 0.300, 0.400);
        this.stubBattingPool(event, List.of(infielder, catcher));
        this.stubEligibility(event, new Object[]{1L, "SS"}, new Object[]{2L, "C"});

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto shortStop = this.slot(dto, "SS");
        assertEquals(1, shortStop.candidates().size());
        assertEquals(1L, shortStop.recommended().playerId());
        assertEquals(1, this.slot(dto, "C").candidates().size());
        assertEquals(2L, this.slot(dto, "C").recommended().playerId());
        assertTrue(this.slot(dto, "1B").candidates().isEmpty());
        assertNull(this.slot(dto, "1B").recommended());
    }

    @Test
    @DisplayName("最佳阵容去重：同一球员在多位置具备资格时只进入一个位置")
    void get_lineupAssignsSharedPlayerOnlyOnce() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO shared = this.batting(1L, "多面手", 30, 0.500, 0.800);
        BattingLeaderDTO firstBaseOnly = this.batting(2L, "一垒手", 30, 0.400, 0.500);
        BattingLeaderDTO catcherOnly = this.batting(3L, "捕手", 30, 0.300, 0.400);
        this.stubBattingPool(event, List.of(shared, firstBaseOnly, catcherOnly));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{1L, "1B"},
                new Object[]{2L, "1B"}, new Object[]{3L, "C"});

        EventHonorsDto dto = this.service.get(EVENT_ID);

        Set<Long> selectedIds = new HashSet<>();
        for (EventHonorsSlotDto slot : dto.slots()) {
            if (slot.selected() != null) {
                assertTrue(selectedIds.add(slot.selected().playerId()),
                        "同一球员不应出现在多个位置：" + slot.selected().playerId());
            }
        }
        // 稀缺度同为 2，按固定位置顺序 C 先占：多面手进 C，一垒手进 1B
        assertEquals(1L, this.slot(dto, "C").selected().playerId());
        assertEquals(2L, this.slot(dto, "1B").selected().playerId());
    }

    @Test
    @DisplayName("最佳阵容去重：人工位置球员不再被其他位置自动推荐")
    void get_manualLineupPlayerExcludedFromAutoSlots() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO star = this.batting(1L, "头号球星", 30, 0.600, 0.900);
        BattingLeaderDTO reserve = this.batting(2L, "替补游击", 30, 0.300, 0.400);
        this.stubBattingPool(event, List.of(star, reserve));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{1L, "SS"},
                new Object[]{2L, "SS"});
        when(this.slotRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.lineupRow("C", 1L, TEAM_A)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "C").selected().playerId());
        assertTrue(this.slot(dto, "C").manual());
        assertEquals(2L, this.slot(dto, "SS").recommended().playerId());
        assertEquals(2L, this.slot(dto, "SS").selected().playerId());
    }

    @Test
    @DisplayName("最佳阵容去重：稀缺位置先占位（DH 仅 1 名候选时先于 C 选人）")
    void get_lineupPrefersScarcePositions() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO catcherOnly = this.batting(1L, "专任捕手", 30, 0.500, 0.800);
        BattingLeaderDTO shared = this.batting(2L, "捕手兼DH", 30, 0.600, 0.900);
        this.stubBattingPool(event, List.of(shared, catcherOnly));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"},
                new Object[]{2L, "DH"});

        EventHonorsDto dto = this.service.get(EVENT_ID);

        // DH 稀缺度 1，先占 shared；C 只剩 catcherOnly（若不按稀缺度排序，C 会抢走 shared，DH 变空）
        assertEquals(2L, this.slot(dto, "DH").recommended().playerId());
        assertEquals(1L, this.slot(dto, "C").recommended().playerId());
    }

    @Test
    @DisplayName("最佳阵容去重：人工位置的推荐允许其自身（恢复推荐语义）")
    void get_manualSlotRecommendedAllowsItself() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO best = this.batting(1L, "头号捕手", 30, 0.600, 0.900);
        BattingLeaderDTO backup = this.batting(2L, "替补捕手", 30, 0.300, 0.400);
        this.stubBattingPool(event, List.of(best, backup));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});
        when(this.slotRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.lineupRow("C", 1L, TEAM_A)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "C").selected().playerId());
        assertEquals(1L, this.slot(dto, "C").recommended().playerId());
    }

    @Test
    @DisplayName("推荐选人：排除已占位球员后取下一个达标者，全部占位时返回 null")
    void chooseBatting_skipsExcludedPlayers() {
        BattingLeaderDTO first = this.batting(1L, "一号", 30, 0.600, 0.900);
        BattingLeaderDTO second = this.batting(2L, "二号", 30, 0.400, 0.500);

        EventHonorsService.Pick<BattingLeaderDTO> pick =
                EventHonorsService.chooseBatting(List.of(first, second), 13, Set.of(1L));

        assertNotNull(pick);
        assertEquals(2L, pick.row().getPlayerId());
        assertTrue(pick.qualified());
        assertNull(EventHonorsService.chooseBatting(List.of(first), 13, Set.of(1L)));
    }

    @Test
    @DisplayName("投手推荐：排除已占位球员后取下一个达标者")
    void choosePitching_skipsExcludedPlayers() {
        PitchingLeaderDTO ace = this.pitching(1L, "王牌", 12.0, 1.00);
        PitchingLeaderDTO second = this.pitching(2L, "二号", 12.0, 2.50);

        EventHonorsService.Pick<PitchingLeaderDTO> pick =
                EventHonorsService.choosePitching(List.of(ace, second), 10, Set.of(1L));

        assertNotNull(pick);
        assertEquals(2L, pick.row().getPlayerId());
        assertTrue(pick.qualified());
    }

    @Test
    @DisplayName("投手位：整体投球局数达标者优先于 ERA 榜首")
    void get_pitcherSlotPrefersInningsQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        PitchingLeaderDTO ace = this.pitching(1L, "王牌", 5.0, 1.00);
        PitchingLeaderDTO workhorse = this.pitching(2L, "吃局数", 12.0, 2.50);
        this.stubPitchingPool(event, List.of(ace, workhorse));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(2L, this.slot(dto, "P").recommended().playerId());
        assertTrue(this.slot(dto, "P").qualified());
        assertEquals(2L, this.award(dto, "BEST_PITCHER", "").recommended().playerId());
    }

    @Test
    @DisplayName("MVP：取整体 OPS 降序中第一个打席达标者，无位置资格限制")
    void get_mvpPicksQualifiedOpsLeader() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO flash = this.batting(1L, "小样本", 4, 0.800, 1.000);
        BattingLeaderDTO steady = this.batting(2L, "稳定输出", 20, 0.420, 0.600);
        this.stubBattingPool(event, List.of(flash, steady));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto mvp = this.award(dto, "MVP", "");
        assertEquals(2L, mvp.recommended().playerId());
        assertTrue(mvp.qualified());
        assertEquals(2, mvp.candidates().size());
    }

    // ---------- 金手套 ----------

    @Test
    @DisplayName("金手套：取守备出局数达标的第一个球员（场次×9 出局）")
    void get_goldGloveUsesOutsThreshold() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> few = this.fieldingMap(1L, "局数不足", 60, 20, 0, 0, 100.0);
        Map<String, Object> enough = this.fieldingMap(2L, "局数达标", 120, 40, 0, 1, 97.6);
        this.stubPositionFielding(event, position -> List.of(few, enough));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertTrue(award.qualified());
        assertNotNull(award.recommended().stats().get("ggScore"));
    }

    @Test
    @DisplayName("金手套综合分：达标主力（场均局数高、守备率 97.5%）压过刚够门槛的 100%")
    void get_goldGloveCompositeScorePrefersRegularOverBarelyQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        // 场次=10：局数门槛 90 出局、出场门槛 5 场；刚够门槛综合分 100+6=106，主力 97.5+10=107.5
        Map<String, Object> barely = this.fieldingMap(1L, "刚够门槛", 90, 9, 0, 0, 100.0, 5);
        Map<String, Object> regular = this.fieldingMap(2L, "主力", 150, 40, 10, 1, 97.5, 8);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(barely, regular) : List.of());

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertTrue(award.qualified());
        EventHonorsPlayerDto barelyCandidate = award.candidates().stream()
                .filter(player -> Long.valueOf(1L).equals(player.playerId())).findFirst().orElseThrow();
        assertTrue(barelyCandidate.qualified());
        assertEquals(2L, award.candidates().get(0).playerId());
    }

    @Test
    @DisplayName("金手套门槛：只打 1 场、守备率 100% 的球员不参评（出场场次不足）")
    void get_goldGloveExcludesOneGamePerfectSample() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        // 局数达标（90 出局）且守备机会足够，仅出场场次 1 < 5 未达标：单独钉住出场场次门槛
        Map<String, Object> oneGame = this.fieldingMap(1L, "一场完美", 90, 8, 0, 0, 100.0, 1);
        Map<String, Object> regular = this.fieldingMap(2L, "长期主力", 120, 30, 10, 2, 95.2, 8);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(oneGame, regular) : List.of());

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertTrue(award.qualified());
        assertFalse(award.candidates().stream()
                .filter(player -> Long.valueOf(1L).equals(player.playerId())).findFirst().orElseThrow().qualified());
    }

    @Test
    @DisplayName("金手套门槛：守备机会少于出场场次（PO+A+E < GP）不参评")
    void get_goldGloveRequiresChancesAtLeastGames() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> passive = this.fieldingMap(1L, "少机会", 120, 1, 1, 0, 100.0, 6);
        Map<String, Object> regular = this.fieldingMap(2L, "正常", 120, 30, 10, 2, 95.2, 6);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(passive, regular) : List.of());

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertTrue(award.qualified());
    }

    @Test
    @DisplayName("金手套无人达标：回落守备率第 1 并标记未达标")
    void get_goldGloveFallsBackToTopRateWhenNobodyQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> lower = this.fieldingMap(1L, "低率", 60, 20, 0, 1, 95.2, 10);
        Map<String, Object> top = this.fieldingMap(2L, "高率", 60, 20, 0, 0, 100.0, 10);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(lower, top) : List.of());

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertFalse(award.qualified());
    }

    @Test
    @DisplayName("金手套同类型去重：稀缺守位先选，同一球员不会占两个守位")
    void get_goldGloveDedupesPlayerAcrossPositions() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> star = this.fieldingMap(1L, "多面手", 120, 40, 0, 1, 97.6);
        Map<String, Object> catcher = this.fieldingMap(2L, "专职捕手", 120, 35, 0, 2, 94.6);
        // SS 仅球员 1 达标（稀缺 1），C 有球员 1、2 达标（稀缺 2）
        this.stubPositionFielding(event, position -> switch (position) {
            case "C" -> List.of(star, catcher);
            case "SS" -> List.of(star);
            default -> List.of();
        });

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.award(dto, "GOLD_GLOVE", "SS").recommended().playerId());
        assertEquals(2L, this.award(dto, "GOLD_GLOVE", "C").recommended().playerId());
    }

    @Test
    @DisplayName("金手套去重：人工位置球员占位，其他守位不再推荐；人工位置允许恢复自身")
    void get_goldGloveManualOccupiesPlayerAcrossPositions() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> starC = this.fieldingMap(1L, "多面手", 120, 40, 0, 1, 97.6);
        Map<String, Object> catcher = this.fieldingMap(2L, "专职捕手", 120, 35, 0, 2, 94.6);
        Map<String, Object> starSS = this.fieldingMap(1L, "多面手", 120, 40, 0, 1, 97.6);
        this.stubPositionFielding(event, position -> switch (position) {
            case "C" -> List.of(starC, catcher);
            case "SS" -> List.of(starSS);
            default -> List.of();
        });
        EventAward manual = this.awardRow("GOLD_GLOVE", "SS", 1L, TEAM_A);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(manual));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto ss = this.award(dto, "GOLD_GLOVE", "SS");
        assertTrue(ss.manual());
        assertEquals(1L, ss.selected().playerId());
        assertEquals(1L, ss.recommended().playerId());
        assertEquals(2L, this.award(dto, "GOLD_GLOVE", "C").recommended().playerId());
    }

    @Test
    @DisplayName("银棒奖同类型去重：稀缺守位先选，同一球员不会占两个守位")
    void get_silverSluggerDedupesPlayerAcrossPositions() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO star = this.batting(1L, "强打", 30, 0.5, 0.9);
        BattingLeaderDTO infielder = this.batting(2L, "游击", 30, 0.4, 0.5);
        this.stubBattingPool(event, List.of(star, infielder));
        this.stubEligibility(event, new Object[]{1L, "SS"}, new Object[]{1L, "2B"}, new Object[]{2L, "SS"});

        EventHonorsDto dto = this.service.get(EVENT_ID);

        // 2B 达标候选仅球员 1（稀缺 1），SS 有球员 1、2（稀缺 2）
        assertEquals(1L, this.award(dto, "SILVER_SLUGGER", "2B").recommended().playerId());
        assertEquals(2L, this.award(dto, "SILVER_SLUGGER", "SS").recommended().playerId());
    }

    @Test
    @DisplayName("金手套老赛事回落：无逐位置数据时按球员级守备榜与 inn 门槛选人")
    void get_goldGloveFallsBackToPlayerLevelWhenNoPositionData() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        FieldingLeaderDTO shortInnings = this.fielding(5L, "替补", 20.0, 96.0);
        FieldingLeaderDTO regular = this.fielding(6L, "主力", 35.0, 95.0);
        lenient().when(this.statsLeadersMapper.selectFieldingLeadersPage(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenAnswer(invocation -> "1B".equals(invocation.getArgument(6))
                        ? List.of(shortInnings, regular) : List.of());

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "1B");
        assertEquals(6L, award.recommended().playerId());
        assertTrue(award.qualified());
    }

    @Test
    @DisplayName("金手套人工替换：球员不在该守位候选时按守备榜展示（不混入打击数据）")
    void get_manualGoldGloveOutsideCandidatesUsesFieldingStats() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        // 同一球员在打击池也有数据：修复前会按打击口径回落（stats 出现 ops），本用例钉住回归
        this.stubBattingPool(event, List.of(this.batting(77L, "替补捕手", 30, 0.4, 0.6)));
        // 该守位候选只有 88 号；人工选择的 77 号不在候选，但仍在球员级守备榜
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(this.fieldingMap(88L, "候选捕手", 120, 50, 2, 1, 98.1)) : List.of());
        lenient().when(this.statsLeadersMapper.selectFieldingLeadersPage(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(List.of(this.fielding(77L, "替补捕手", 40.0, 97.0)));
        EventAward manual = this.awardRow("GOLD_GLOVE", "C", 77L, TEAM_A);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(manual));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertTrue(award.manual());
        assertEquals(77L, award.selected().playerId());
        assertEquals(97.0, award.selected().score());
        assertNotNull(award.selected().stats().get("tcPct"));
        assertNotNull(award.selected().stats().get("po"));
        assertNull(award.selected().stats().get("ops"));
        assertTrue(award.selected().qualified());
    }

    @Test
    @DisplayName("金手套垒球 XF：分别查询 XF/XF1/XF2 后按球员合并 PO/A/E 并重算守备率")
    void get_goldGloveMergesXfVariants() {
        Event event = this.stubEvent("ended", "SOFTBALL", TENANT_ID, 10);
        Map<String, Object> xf = this.fieldingMap(9L, "外野", 20, 10, 0, 1, 90.9);
        Map<String, Object> xf1 = this.fieldingMap(9L, "外野", 20, 20, 0, 1, 95.2);
        this.stubPositionFielding(event, position -> switch (position) {
            case "XF" -> List.of(xf);
            case "XF1" -> List.of(xf1);
            default -> List.of();
        });

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsPlayerDto recommended = this.award(dto, "GOLD_GLOVE", "XF").recommended();
        assertEquals(9L, recommended.playerId());
        assertEquals(30, recommended.stats().get("po"));
        assertEquals(2, recommended.stats().get("e"));
    }

    // ---------- 位置集合与运动类型 ----------

    @Test
    @DisplayName("垒球：最佳阵容/金手套含 XF，银棒奖含 XF 与 DH 且不含投手")
    void get_softballIncludesXfPositions() {
        Event event = this.stubEvent("ended", "SOFTBALL", TENANT_ID, 10);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertNotNull(this.slot(dto, "XF"));
        assertNotNull(this.award(dto, "GOLD_GLOVE", "XF"));
        assertNotNull(this.award(dto, "SILVER_SLUGGER", "XF"));
        assertNotNull(this.award(dto, "SILVER_SLUGGER", "DH"));
        assertNull(this.awardOrNull(dto, "SILVER_SLUGGER", "P"));
        assertNull(this.awardOrNull(dto, "GOLD_GLOVE", "DH"));
    }

    @Test
    @DisplayName("运动类型为空按棒球处理：无 XF 位置")
    void get_emptyGameModeTreatedAsBaseball() {
        Event event = this.stubEvent("ended", "", TENANT_ID, 10);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals("BASEBALL", dto.gameMode());
        assertNull(this.slotOrNull(dto, "XF"));
        assertNull(this.awardOrNull(dto, "SILVER_SLUGGER", "P"));
        assertEquals(90, dto.goldGloveMinOuts());
        assertEquals(5, dto.goldGloveMinGames());
    }

    @Test
    @DisplayName("守位码归一：XF1/XF2 归为 XF，非法码返回 null")
    void normalizeEligiblePosition_normalizesCodes() {
        assertEquals("XF", EventHonorsService.normalizeEligiblePosition(" xf1 "));
        assertEquals("XF", EventHonorsService.normalizeEligiblePosition("XF2"));
        assertEquals("C", EventHonorsService.normalizeEligiblePosition(" c "));
        assertNull(EventHonorsService.normalizeEligiblePosition("PH"));
        assertNull(EventHonorsService.normalizeEligiblePosition("OF"));
        assertNull(EventHonorsService.normalizeEligiblePosition(""));
    }

    // ---------- 门禁 ----------

    @Test
    @DisplayName("未结束赛事：读取返回 400")
    void get_notEndedThrows400() {
        this.stubEvent("ongoing", "BASEBALL", TENANT_ID, 10);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.get(EVENT_ID));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("赛事不存在：返回 404")
    void get_missingEventThrows404() {
        when(this.eventRepository.findById(EVENT_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.get(EVENT_ID));
        assertEquals(404, ex.getCode());
    }

    @Test
    @DisplayName("跨租户：非全局模式返回 403")
    void get_tenantMismatchThrows403() {
        Event event = this.stubEvent("ended", "BASEBALL", 2L, 10);
        lenient().when(this.tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.get(event.getId()));
        assertEquals(403, ex.getCode());
    }

    @Test
    @DisplayName("全局查询模式：跳过租户比对，统计仍使用赛事租户")
    void get_globalModeSkipsTenantCheck() {
        Event event = this.stubEvent("ended", "BASEBALL", 2L, 10);
        when(this.tenantQueryPolicyService.isGlobalQueryMode()).thenReturn(true);
        lenient().when(this.tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT_ID);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(EVENT_ID, dto.eventId());
        verify(this.statsLeadersMapper).selectMaxTeamScheduledGames(
                org.mockito.ArgumentMatchers.eq(2L), org.mockito.ArgumentMatchers.eq(EVENT_ID),
                any(), any(), any());
    }

    // ---------- 保存：最佳阵容校验与全量替换 ----------

    @Test
    @DisplayName("保存最佳阵容：位置非法返回 400")
    void save_rejectsInvalidLineupPosition() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(
                        List.of(new EventHonorsSaveRequest.Selection("XX", null)), null)));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("保存最佳阵容：位置重复返回 400")
    void save_rejectsDuplicateLineupPosition() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(List.of(
                        new EventHonorsSaveRequest.Selection("C", null),
                        new EventHonorsSaveRequest.Selection(" c ", null)), null)));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("保存最佳阵容：同一球员占据多个位置返回 400")
    void save_rejectsPlayerInMultipleLineupPositions() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "多面手", 30, 0.4, 0.5)));

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(List.of(
                        new EventHonorsSaveRequest.Selection("C", 1L),
                        new EventHonorsSaveRequest.Selection("1B", 1L)), null)));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("保存最佳阵容：非本赛事出场球员返回 400")
    void save_rejectsNonParticipantPlayer() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(List.of(
                        new EventHonorsSaveRequest.Selection("C", 99L)), null)));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("已删球员容错：既有手工行同键同人时放行，并保留球队快照")
    void save_allowsSoftDeletedPlayerWithExistingRow() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventBestLineupSlot existing = this.lineupRow("C", 77L, 88L);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));

        this.service.save(event.getId(), new EventHonorsSaveRequest(List.of(
                new EventHonorsSaveRequest.Selection("C", 77L)), null));

        ArgumentCaptor<EventBestLineupSlot> captor = ArgumentCaptor.forClass(EventBestLineupSlot.class);
        verify(this.slotRepository).save(captor.capture());
        assertEquals(88L, captor.getValue().getTeamId());
        assertEquals(77L, captor.getValue().getPlayerId());
    }

    @Test
    @DisplayName("保存最佳阵容：请求外既有位置被清除，null 选择即恢复推荐")
    void save_fullReplaceDeletesMissingAndNullRows() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "捕手", 30, 0.4, 0.5)));
        EventBestLineupSlot catcher = this.lineupRow("C", 1L, TEAM_A);
        EventBestLineupSlot firstBase = this.lineupRow("1B", 2L, TEAM_A);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of(catcher, firstBase));

        this.service.save(event.getId(), new EventHonorsSaveRequest(List.of(
                new EventHonorsSaveRequest.Selection("C", 1L),
                new EventHonorsSaveRequest.Selection("1B", null)), null));

        verify(this.slotRepository).delete(firstBase);
        verify(this.slotRepository, never()).delete(catcher);
    }

    @Test
    @DisplayName("保存最佳阵容：类别为 null 时不修改该类别任何行")
    void save_nullCategoryDoesNotTouchRows() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventAward award = this.awardRow("MVP", "", 1L, TEAM_A);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(award));

        this.service.save(event.getId(), new EventHonorsSaveRequest(
                List.of(new EventHonorsSaveRequest.Selection("C", null)), null));

        verify(this.awardRepository, never()).delete(any());
        verify(this.awardRepository, never()).save(any());
    }

    @Test
    @DisplayName("保存最佳阵容：球队快照优先取赛事出场队，其次球员所属队")
    void save_snapshotsTeamFromAttribution() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "捕手", 30, 0.4, 0.5)));
        when(this.gamePlayerStatRepository.countEventPlayerTeamGames(EVENT_ID))
                .thenReturn(List.of(new Object[]{1L, TEAM_A, 9L}, new Object[]{1L, TEAM_B, 3L}));

        this.service.save(event.getId(), new EventHonorsSaveRequest(List.of(
                new EventHonorsSaveRequest.Selection("C", 1L)), null));

        ArgumentCaptor<EventBestLineupSlot> captor = ArgumentCaptor.forClass(EventBestLineupSlot.class);
        verify(this.slotRepository).save(captor.capture());
        assertEquals(TEAM_A, captor.getValue().getTeamId());
    }

    @Test
    @DisplayName("保存最佳阵容：既有手工行快照优先于球员当前球队（无赛事出场队归属）")
    void save_keepsManualSnapshotOverCurrentTeam() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventBestLineupSlot existing = this.lineupRow("C", 77L, 88L);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));
        Player player = new Player();
        player.setId(77L);
        player.setTeamId(TEAM_B);
        when(this.playerRepository.findById(77L)).thenReturn(Optional.of(player));

        this.service.save(event.getId(), new EventHonorsSaveRequest(List.of(
                new EventHonorsSaveRequest.Selection("C", 77L)), null));

        ArgumentCaptor<EventBestLineupSlot> captor = ArgumentCaptor.forClass(EventBestLineupSlot.class);
        verify(this.slotRepository).save(captor.capture());
        assertEquals(88L, captor.getValue().getTeamId());
    }

    @Test
    @DisplayName("保存最佳阵容：无同球员旧快照时仍优先赛事出场队而非球员当前球队")
    void save_prefersAttributionWhenNoSamePlayerSnapshot() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(77L, "捕手", 30, 0.4, 0.5)));
        EventBestLineupSlot existing = this.lineupRow("C", 76L, 88L);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));
        when(this.gamePlayerStatRepository.countEventPlayerTeamGames(EVENT_ID))
                .thenReturn(List.<Object[]>of(new Object[]{77L, TEAM_A, 9L}));
        Player player = new Player();
        player.setId(77L);
        player.setTeamId(TEAM_B);
        when(this.playerRepository.findById(77L)).thenReturn(Optional.of(player));

        this.service.save(event.getId(), new EventHonorsSaveRequest(List.of(
                new EventHonorsSaveRequest.Selection("C", 77L)), null));

        ArgumentCaptor<EventBestLineupSlot> captor = ArgumentCaptor.forClass(EventBestLineupSlot.class);
        verify(this.slotRepository).save(captor.capture());
        assertEquals(TEAM_A, captor.getValue().getTeamId());
    }

    @Test
    @DisplayName("保存：对赛事行加悲观锁查询（串行化并发保存）")
    void save_usesEventRowLock() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        this.service.save(event.getId(), new EventHonorsSaveRequest(List.of(), List.of()));

        verify(this.eventRepository).findByIdForUpdate(EVENT_ID);
        verify(this.eventRepository, never()).findById(EVENT_ID);
    }

    @Test
    @DisplayName("save：expectedVersion 与当前人工行指纹一致时允许保存")
    void save_acceptsMatchingVersion() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventBestLineupSlot existing = this.lineupRow("C", 77L, 88L);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));
        String version = EventHonorsService.versionOf(List.of(existing), List.of());

        this.service.save(event.getId(), new EventHonorsSaveRequest(
                List.of(new EventHonorsSaveRequest.Selection("C", 77L)), null, version));

        ArgumentCaptor<EventBestLineupSlot> captor = ArgumentCaptor.forClass(EventBestLineupSlot.class);
        verify(this.slotRepository).save(captor.capture());
        assertEquals(77L, captor.getValue().getPlayerId());
    }

    @Test
    @DisplayName("save：expectedVersion 过期时返回 409 且不写入")
    void save_rejectsStaleVersion() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of());

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(List.of(new EventHonorsSaveRequest.Selection("C", 77L)), null,
                        "stale-version")));

        assertEquals(409, ex.getCode());
        verify(this.slotRepository, never()).save(any());
    }

    @Test
    @DisplayName("save：expectedVersion 指纹包含奖项行（奖项变更同样触发 409）")
    void save_staleVersionDetectsAwardChanges() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventAward existing = this.awardRow("MVP", "", 1L, TEAM_A);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));
        String stale = EventHonorsService.versionOf(List.of(), List.of());

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(), stale)));

        assertEquals(409, ex.getCode());
        verify(this.awardRepository, never()).save(any());
    }

    @Test
    @DisplayName("save：expectedVersion 为空白时跳过并发校验（兼容旧客户端）")
    void save_blankExpectedVersionSkipsVersionCheck() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        assertDoesNotThrow(() -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(List.of(), List.of(), "   ")));
    }

    @Test
    @DisplayName("get：version 随人工行变化，系统推荐不参与指纹")
    void get_versionReflectsManualRows() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventHonorsDto empty = this.service.get(EVENT_ID);
        EventBestLineupSlot row = this.lineupRow("C", 77L, 88L);
        when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of(row));

        EventHonorsDto withManual = this.service.get(EVENT_ID);

        assertNotNull(empty.version());
        assertNotEquals(empty.version(), withManual.version());
        assertEquals(EventHonorsService.versionOf(List.of(row), List.of()), withManual.version());
    }

    // ---------- 保存：个人奖项 ----------

    @Test
    @DisplayName("奖项位置白名单：棒球金手套不接受 DH、银棒奖不接受投手")
    void save_rejectsUnsupportedAwardPosition() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException gold = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(
                        new EventHonorsSaveRequest.AwardSelection("GOLD_GLOVE", "DH", null)))));
        assertEquals(400, gold.getCode());

        BusinessException silver = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(
                        new EventHonorsSaveRequest.AwardSelection("SILVER_SLUGGER", "P", null)))));
        assertEquals(400, silver.getCode());
    }

    @Test
    @DisplayName("MVP/最佳投手不接受位置参数")
    void save_rejectsPositionForMvp() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(
                        new EventHonorsSaveRequest.AwardSelection("MVP", "C", null)))));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("奖项类型白名单：未知奖项返回 400")
    void save_rejectsUnknownAwardType() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException ex = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(
                        new EventHonorsSaveRequest.AwardSelection("GOLDEN_GLOVE", "", null)))));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("跨奖项重复球员允许：同一球员可同时获 MVP 与最佳投手")
    void save_allowsSamePlayerAcrossAwards() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "二刀流", 30, 0.4, 0.6)));

        assertDoesNotThrow(() -> this.service.save(event.getId(), new EventHonorsSaveRequest(null, List.of(
                new EventHonorsSaveRequest.AwardSelection("MVP", "", 1L),
                new EventHonorsSaveRequest.AwardSelection("BEST_PITCHER", null, 1L)))));

        ArgumentCaptor<EventAward> captor = ArgumentCaptor.forClass(EventAward.class);
        verify(this.awardRepository, org.mockito.Mockito.times(2)).save(captor.capture());
        assertEquals(2, captor.getAllValues().size());
    }

    @Test
    @DisplayName("保存奖项：跨奖项类型同一球员仍可兼得（同类型内才去重）")
    void save_allowsSamePlayerAcrossAwardTypes() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "双料", 30, 0.4, 0.6)));

        assertDoesNotThrow(() -> this.service.save(event.getId(), new EventHonorsSaveRequest(null, List.of(
                new EventHonorsSaveRequest.AwardSelection("MVP", "", 1L),
                new EventHonorsSaveRequest.AwardSelection("GOLD_GLOVE", "SS", 1L),
                new EventHonorsSaveRequest.AwardSelection("SILVER_SLUGGER", "SS", 1L)))));

        ArgumentCaptor<EventAward> captor = ArgumentCaptor.forClass(EventAward.class);
        verify(this.awardRepository, org.mockito.Mockito.times(3)).save(captor.capture());
        assertEquals(3, captor.getAllValues().size());
    }

    @Test
    @DisplayName("保存奖项：同一球员占据同一奖项的多个位置返回 400")
    void save_rejectsSamePlayerTwiceInSameAwardType() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        BusinessException gold = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(
                        new EventHonorsSaveRequest.AwardSelection("GOLD_GLOVE", "C", 1L),
                        new EventHonorsSaveRequest.AwardSelection("GOLD_GLOVE", "SS", 1L)))));
        assertEquals(400, gold.getCode());

        BusinessException silver = assertThrows(BusinessException.class, () -> this.service.save(event.getId(),
                new EventHonorsSaveRequest(null, List.of(
                        new EventHonorsSaveRequest.AwardSelection("SILVER_SLUGGER", "SS", 1L),
                        new EventHonorsSaveRequest.AwardSelection("SILVER_SLUGGER", "2B", 1L)))));
        assertEquals(400, silver.getCode());
    }

    @Test
    @DisplayName("奖项全量替换：请求外既有奖项被清除")
    void save_awardsFullReplaceDeletesMissingRows() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "球员甲", 30, 0.4, 0.6)));
        EventAward mvp = this.awardRow("MVP", "", 1L, TEAM_A);
        EventAward bestPitcher = this.awardRow("BEST_PITCHER", "", 2L, TEAM_A);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(mvp, bestPitcher));

        this.service.save(event.getId(), new EventHonorsSaveRequest(null, List.of(
                new EventHonorsSaveRequest.AwardSelection("MVP", "", 1L))));

        verify(this.awardRepository).delete(bestPitcher);
        verify(this.awardRepository, never()).delete(mvp);
    }

    @Test
    @DisplayName("奖项球队快照：已删球员既有奖项行保留旧球队快照")
    void save_keepsAwardSnapshotForSoftDeletedPlayer() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventAward existing = this.awardRow("MVP", "", 66L, 55L);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));

        this.service.save(event.getId(), new EventHonorsSaveRequest(null, List.of(
                new EventHonorsSaveRequest.AwardSelection("MVP", "", 66L))));

        ArgumentCaptor<EventAward> captor = ArgumentCaptor.forClass(EventAward.class);
        verify(this.awardRepository).save(captor.capture());
        assertEquals(55L, captor.getValue().getTeamId());
    }

    @Test
    @DisplayName("奖项球队快照：既有奖项行快照优先于球员当前球队（无赛事出场队归属）")
    void save_keepsAwardSnapshotOverCurrentTeam() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventAward existing = this.awardRow("MVP", "", 66L, 55L);
        when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of(existing));
        Player player = new Player();
        player.setId(66L);
        player.setTeamId(TEAM_B);
        when(this.playerRepository.findById(66L)).thenReturn(Optional.of(player));

        this.service.save(event.getId(), new EventHonorsSaveRequest(null, List.of(
                new EventHonorsSaveRequest.AwardSelection("MVP", "", 66L))));

        ArgumentCaptor<EventAward> captor = ArgumentCaptor.forClass(EventAward.class);
        verify(this.awardRepository).save(captor.capture());
        assertEquals(55L, captor.getValue().getTeamId());
    }

    // ---------- 人员池 ----------

    @Test
    @DisplayName("出场球员池：同一球员的打击/投球/守备数据按分组合并")
    void get_participantsMergePools() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "二刀流", 30, 0.4, 0.6)));
        this.stubPitchingPool(event, List.of(this.pitching(1L, "二刀流", 20.0, 2.0)));
        when(this.statsLeadersMapper.selectFieldingLeadersPage(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(List.of(this.fielding(1L, "二刀流", 40.0, 98.0)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1, dto.participants().size());
        EventHonorsPlayerDto participant = dto.participants().get(0);
        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) participant.stats();
        assertNotNull(stats.get("batting"));
        assertNotNull(stats.get("pitching"));
        assertNotNull(stats.get("fielding"));
    }

    @Test
    @DisplayName("无任何统计：位置推荐为空且不报错")
    void get_emptyPoolsReturnsNullRecommendations() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertTrue(dto.slots().stream().allMatch(slot -> slot.recommended() == null));
        assertFalse(dto.slots().isEmpty());
        assertEquals(10, dto.slots().size());
    }

    // ---------- 个人荣誉（个人驾驶舱） ----------

    @Test
    @DisplayName("球员个人荣誉：无参赛记录且无人工行时返回空汇总")
    void playerHonors_emptyWhenNoEvents() {
        when(this.gamePlayerStatRepository.selectEndedEventIdsByPlayerAndTenant(7L, TENANT_ID))
                .thenReturn(List.of());
        when(this.slotRepository.findByPlayerIdAndDeletedAtIsNull(7L)).thenReturn(List.of());
        when(this.awardRepository.findByPlayerIdAndDeletedAtIsNull(7L)).thenReturn(List.of());

        PlayerHonorsDto honors = this.service.playerHonors(7L, TENANT_ID);

        assertEquals(7L, honors.playerId());
        assertEquals(0, honors.total());
        assertEquals(0, honors.bestLineupCount());
        assertEquals(0, honors.awardCount());
        assertTrue(honors.items().isEmpty());
    }

    @Test
    @DisplayName("球员个人荣誉：汇总入选最佳阵容与个人奖项并携带赛事/球队信息")
    void playerHonors_collectsBestLineupAndAwards() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        event.setName("2026 冬季赛");
        event.setLeagueId(5L);
        event.setStartDate("2026-11-01");
        event.setEndDate("2026-12-01");
        this.stubBattingPool(event, List.of(this.batting(7L, "张三", 20, 0.500, 0.800)));
        this.stubEligibility(event, new Object[]{7L, "C"});
        when(this.gamePlayerStatRepository.selectEndedEventIdsByPlayerAndTenant(7L, TENANT_ID))
                .thenReturn(List.of(EVENT_ID));
        when(this.slotRepository.findByPlayerIdAndDeletedAtIsNull(7L)).thenReturn(List.of());
        when(this.awardRepository.findByPlayerIdAndDeletedAtIsNull(7L)).thenReturn(List.of());
        when(this.eventRepository.findAllById(any())).thenReturn(List.of(event));

        PlayerHonorsDto honors = this.service.playerHonors(7L, TENANT_ID);

        assertEquals(3, honors.total());
        assertEquals(1, honors.bestLineupCount());
        assertEquals(2, honors.awardCount());
        assertEquals(3, honors.items().size());
        assertTrue(honors.items().stream().anyMatch(item -> "best_lineup".equals(item.category())
                && "C".equals(item.position())));
        assertTrue(honors.items().stream().anyMatch(item -> "award".equals(item.category())
                && "MVP".equals(item.awardType())));
        assertTrue(honors.items().stream().anyMatch(item -> "award".equals(item.category())
                && "SILVER_SLUGGER".equals(item.awardType()) && "C".equals(item.position())));
        PlayerHonorItemDto first = honors.items().get(0);
        assertEquals(EVENT_ID, first.eventId());
        assertEquals("2026 冬季赛", first.eventName());
        assertEquals("2026-12-01", first.eventEndDate());
        assertEquals(5L, first.leagueId());
        assertEquals("BASEBALL", first.gameMode());
        assertEquals(TEAM_A, first.teamId());
        assertEquals(TEAM_A_NAME, first.teamName());
    }

    @Test
    @DisplayName("球员个人荣誉：私人赛事（team_private）不进入候选（防公开接口泄露）")
    void playerHonors_excludesTeamPrivateEvents() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        event.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        this.stubBattingPool(event, List.of(this.batting(7L, "张三", 20, 0.500, 0.800)));
        this.stubEligibility(event, new Object[]{7L, "C"});
        when(this.gamePlayerStatRepository.selectEndedEventIdsByPlayerAndTenant(7L, TENANT_ID))
                .thenReturn(List.of(EVENT_ID));
        when(this.slotRepository.findByPlayerIdAndDeletedAtIsNull(7L)).thenReturn(List.of());
        when(this.awardRepository.findByPlayerIdAndDeletedAtIsNull(7L)).thenReturn(List.of());
        when(this.eventRepository.findAllById(any())).thenReturn(List.of(event));

        PlayerHonorsDto honors = this.service.playerHonors(7L, TENANT_ID);

        assertEquals(0, honors.total());
        assertTrue(honors.items().isEmpty());
    }

    // ---------- 公开分享（Issue #832）----------

    @Test
    @DisplayName("分享开关：保存后返回最新状态并新建设置行")
    void saveShare_createsRowAndReturnsEnabled() {
        this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        when(this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(EVENT_ID)).thenReturn(Optional.empty());
        when(this.shareRepository.save(any(EventHonorsShare.class))).thenAnswer(inv -> inv.getArgument(0));

        EventHonorsShareDto dto = this.service.saveShare(EVENT_ID, true);

        assertEquals(Boolean.TRUE, dto.enabled());
        ArgumentCaptor<EventHonorsShare> captor = ArgumentCaptor.forClass(EventHonorsShare.class);
        verify(this.shareRepository).save(captor.capture());
        assertEquals(Long.valueOf(TENANT_ID), captor.getValue().getTenantId());
        assertEquals(Long.valueOf(EVENT_ID), captor.getValue().getEventId());
        assertEquals(Boolean.TRUE, captor.getValue().getEnabled());
    }

    @Test
    @DisplayName("分享开关：已有设置行时原地更新为关闭")
    void saveShare_updatesExistingRow() {
        this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        EventHonorsShare row = new EventHonorsShare();
        row.setId(5L);
        row.setTenantId(TENANT_ID);
        row.setEventId(EVENT_ID);
        row.setEnabled(true);
        when(this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(EVENT_ID)).thenReturn(Optional.of(row));
        when(this.shareRepository.save(any(EventHonorsShare.class))).thenAnswer(inv -> inv.getArgument(0));

        EventHonorsShareDto dto = this.service.saveShare(EVENT_ID, false);

        assertEquals(Boolean.FALSE, dto.enabled());
        assertEquals(Long.valueOf(5L), row.getId());
        assertEquals(Boolean.FALSE, row.getEnabled());
    }

    @Test
    @DisplayName("分享开关：enabled 为空返回 400")
    void saveShare_rejectsNullEnabled() {
        this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BusinessException ex = assertThrows(BusinessException.class,
                () -> this.service.saveShare(EVENT_ID, null));
        assertEquals(400, ex.getCode());
    }

    @Test
    @DisplayName("分享开关：赛事未结束不可读取/保存（400）")
    void share_requiresEndedEvent() {
        this.stubEvent("ongoing", "BASEBALL", TENANT_ID, 10);
        BusinessException read = assertThrows(BusinessException.class, () -> this.service.getShare(EVENT_ID));
        assertEquals(400, read.getCode());
        BusinessException write = assertThrows(BusinessException.class,
                () -> this.service.saveShare(EVENT_ID, true));
        assertEquals(400, write.getCode());
    }

    @Test
    @DisplayName("分享开关：无设置行读取为 false，开启后读取为 true")
    void getShare_readsRowState() {
        this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        when(this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(EVENT_ID)).thenReturn(Optional.empty());
        assertEquals(Boolean.FALSE, this.service.getShare(EVENT_ID).enabled());

        this.stubShareEnabled(true);
        assertEquals(Boolean.TRUE, this.service.getShare(EVENT_ID).enabled());
    }

    @Test
    @DisplayName("公开荣誉：未开启公开分享返回 403")
    void getPublicHonors_rejectsWhenNotShared() {
        this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        CurrentUserHolder.set(null, TENANT_ID);
        when(this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(EVENT_ID)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> this.service.getPublicHonors(EVENT_ID));
        assertEquals(403, ex.getCode());
    }

    @Test
    @DisplayName("公开荣誉：未结束或私人赛事即使开启开关也拒绝（403）")
    void getPublicHonors_rejectsNotEndedOrPrivateEvent() {
        this.stubEvent("ongoing", "BASEBALL", TENANT_ID, 10);
        CurrentUserHolder.set(null, TENANT_ID);
        this.stubShareEnabled(true);
        BusinessException ongoing = assertThrows(BusinessException.class,
                () -> this.service.getPublicHonors(EVENT_ID));
        assertEquals(403, ongoing.getCode());

        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        event.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        BusinessException privateEvent = assertThrows(BusinessException.class,
                () -> this.service.getPublicHonors(EVENT_ID));
        assertEquals(403, privateEvent.getCode());
    }

    @Test
    @DisplayName("公开荣誉：赛事不存在或跨租户返回 404")
    void getPublicHonors_rejectsMissingOrCrossTenant() {
        when(this.eventRepository.findById(EVENT_ID)).thenReturn(Optional.empty());
        CurrentUserHolder.set(null, TENANT_ID);
        BusinessException missing = assertThrows(BusinessException.class,
                () -> this.service.getPublicHonors(EVENT_ID));
        assertEquals(404, missing.getCode());

        this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        CurrentUserHolder.set(null, TENANT_ID + 1);
        BusinessException crossTenant = assertThrows(BusinessException.class,
                () -> this.service.getPublicHonors(EVENT_ID));
        assertEquals(404, crossTenant.getCode());
    }

    @Test
    @DisplayName("公开荣誉：开启开关后返回生效的最佳阵容与个人奖项（不下发候选池）")
    void getPublicHonors_returnsTrimmedView() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        CurrentUserHolder.set(null, TENANT_ID);
        this.stubShareEnabled(true);
        BattingLeaderDTO batter = this.batting(1L, "头号捕手", 30, 0.600, 0.900);
        this.stubBattingPool(event, List.of(batter));
        this.stubEligibility(event, new Object[]{1L, "C"});
        when(this.slotRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.lineupRow("C", 1L, TEAM_A)));
        when(this.awardRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.awardRow("MVP", "", 1L, TEAM_A)));

        EventHonorsPublicDto dto = this.service.getPublicHonors(EVENT_ID);

        assertEquals(Long.valueOf(EVENT_ID), dto.eventId());
        assertEquals("2026 春季联赛", dto.eventName());
        assertEquals("BASEBALL", dto.gameMode());
        EventHonorsPublicSlotDto catcher = dto.slots().stream()
                .filter(item -> "C".equals(item.position())).findFirst().orElse(null);
        assertNotNull(catcher);
        assertNotNull(catcher.player());
        assertEquals(1L, catcher.player().playerId());
        EventHonorsPublicAwardDto mvp = dto.awards().stream()
                .filter(item -> "MVP".equals(item.awardType())).findFirst().orElse(null);
        assertNotNull(mvp);
        assertNotNull(mvp.player());
        assertEquals(1L, mvp.player().playerId());
    }

    // ---------- 门户赛事列表：公开荣誉入口标记 ----------

    @Test
    @DisplayName("门户入口标记：已结束正式赛事且开启公开分享才置 honorsPublic=true")
    void fillHonorsPublic_marksOnlyEnabledEndedOfficialEvents() {
        Event shared = this.portalEvent(101L, "ended", Event.SCOPE_OFFICIAL);
        Event unshared = this.portalEvent(102L, "ended", Event.SCOPE_OFFICIAL);
        Event ongoing = this.portalEvent(103L, "ongoing", Event.SCOPE_OFFICIAL);
        Event privateEvent = this.portalEvent(104L, "ended", Event.SCOPE_TEAM_PRIVATE);
        EventHonorsShare row = new EventHonorsShare();
        row.setEventId(101L);
        row.setTenantId(TENANT_ID);
        row.setEnabled(Boolean.TRUE);
        when(this.shareRepository.findByEventIdInAndEnabledTrueAndDeletedAtIsNull(List.of(101L, 102L)))
                .thenReturn(List.of(row));

        this.service.fillHonorsPublic(List.of(shared, unshared, ongoing, privateEvent));

        assertEquals(Boolean.TRUE, shared.getHonorsPublic());
        assertNull(unshared.getHonorsPublic());
        assertNull(ongoing.getHonorsPublic());
        assertNull(privateEvent.getHonorsPublic());
        verify(this.shareRepository).findByEventIdInAndEnabledTrueAndDeletedAtIsNull(List.of(101L, 102L));
    }

    @Test
    @DisplayName("门户入口标记：已结束正式赛事无公开分享行时保持 null（序列化省略）")
    void fillHonorsPublic_leavesUnsharedEventsNull() {
        Event first = this.portalEvent(201L, "ended", Event.SCOPE_OFFICIAL);
        Event second = this.portalEvent(202L, "ended", Event.SCOPE_OFFICIAL);
        when(this.shareRepository.findByEventIdInAndEnabledTrueAndDeletedAtIsNull(List.of(201L, 202L)))
                .thenReturn(List.of());

        this.service.fillHonorsPublic(List.of(first, second));

        assertNull(first.getHonorsPublic());
        assertNull(second.getHonorsPublic());
    }

    @Test
    @DisplayName("门户入口标记：空列表或无可候选赛事时不查询分享表")
    void fillHonorsPublic_skipsQueryWhenNoCandidates() {
        this.service.fillHonorsPublic(List.of());
        this.service.fillHonorsPublic(null);
        this.service.fillHonorsPublic(List.of(
                this.portalEvent(301L, "ongoing", Event.SCOPE_OFFICIAL),
                this.portalEvent(302L, "ended", Event.SCOPE_TEAM_PRIVATE)));

        verify(this.shareRepository, never())
                .findByEventIdInAndEnabledTrueAndDeletedAtIsNull(any());
    }

    // ---------- 测试辅助 ----------

    private Event portalEvent(long id, String status, String scope) {
        Event event = new Event();
        event.setId(id);
        event.setTenantId(TENANT_ID);
        event.setName("赛事" + id);
        event.setStatus(status);
        event.setEventScope(scope);
        return event;
    }

    private void stubShareEnabled(boolean enabled) {
        EventHonorsShare row = new EventHonorsShare();
        row.setEventId(EVENT_ID);
        row.setTenantId(TENANT_ID);
        row.setEnabled(enabled);
        lenient().when(this.shareRepository.findFirstByEventIdAndDeletedAtIsNull(EVENT_ID))
                .thenReturn(Optional.of(row));
    }

    private Event stubEvent(String status, String gameMode, long tenantId, int maxGames) {
        Event event = new Event();
        event.setId(EVENT_ID);
        event.setName("2026 春季联赛");
        event.setTenantId(tenantId);
        event.setStatus(status);
        event.setGameMode(gameMode);
        lenient().when(this.eventRepository.findById(EVENT_ID)).thenReturn(Optional.of(event));
        lenient().when(this.eventRepository.findByIdForUpdate(EVENT_ID)).thenReturn(Optional.of(event));
        lenient().when(this.statsLeadersMapper.selectMaxTeamScheduledGames(any(), any(), any(), any(), any()))
                .thenReturn(maxGames);
        this.stubBattingPool(event, List.of());
        this.stubPitchingPool(event, List.of());
        lenient().when(this.statsLeadersMapper.selectFieldingLeadersPage(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(List.of());
        lenient().when(this.gamePlayerStatRepository.countEventPlayerTeamGames(any())).thenReturn(List.of());
        this.stubEligibility(event);
        lenient().when(this.slotRepository.findByEventId(EVENT_ID)).thenReturn(List.of());
        lenient().when(this.awardRepository.findByEventId(EVENT_ID)).thenReturn(List.of());
        Team teamA = new Team();
        teamA.setId(TEAM_A);
        teamA.setName(TEAM_A_NAME);
        Team teamB = new Team();
        teamB.setId(TEAM_B);
        teamB.setName(TEAM_B_NAME);
        lenient().when(this.teamRepository.findAllById(any())).thenReturn(List.of(teamA, teamB));
        return event;
    }

    private void stubBattingPool(Event event, List<BattingLeaderDTO> rows) {
        lenient().when(this.statsLeadersMapper.selectBattingLeadersPage(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(rows);
    }

    private void stubPitchingPool(Event event, List<PitchingLeaderDTO> rows) {
        lenient().when(this.statsLeadersMapper.selectPitchingLeadersPage(any(), any(), any(), any(),
                any(), any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyLong()))
                .thenReturn(rows);
    }

    private void stubEligibility(Event event, Object[]... rows) {
        lenient().when(this.gamePlayerStatRepository.selectEventPlayerPositions(event.getId()))
                .thenReturn(new ArrayList<>(List.of(rows)));
    }

    private void stubPositionFielding(Event event,
            java.util.function.Function<String, List<Map<String, Object>>> byPosition) {
        lenient().when(this.statsLeadersMapper.selectFieldingPositionLeadersPage(any(), any(), any(),
                any(), any(), any(), org.mockito.ArgumentMatchers.anyString(), any(), any(), any(),
                any(), any(), anyInt(), anyLong()))
                .thenAnswer(invocation -> byPosition.apply(invocation.getArgument(6)));
    }

    private BattingLeaderDTO batting(long playerId, String name, int pa, double obp, double slg) {
        BattingLeaderDTO dto = new BattingLeaderDTO();
        dto.setPlayerId(playerId);
        dto.setPlayerName(name);
        dto.setTeamId(TEAM_A);
        dto.setTeamName(TEAM_A_NAME);
        dto.setNumber("7");
        dto.setGp(10);
        dto.setPa(pa);
        dto.setAb(pa);
        dto.setH(8);
        dto.setHr(3);
        dto.setRbi(10);
        dto.setObp(obp);
        dto.setSlg(slg);
        return dto;
    }

    private PitchingLeaderDTO pitching(long playerId, String name, double ip, double era) {
        PitchingLeaderDTO dto = new PitchingLeaderDTO();
        dto.setPlayerId(playerId);
        dto.setPlayerName(name);
        dto.setTeamId(TEAM_A);
        dto.setTeamName(TEAM_A_NAME);
        dto.setNumber("18");
        dto.setGp(10);
        dto.setGs(8);
        dto.setIp(ip);
        dto.setEra(era);
        dto.setWhip(1.10);
        dto.setPitchSo(30);
        return dto;
    }

    private FieldingLeaderDTO fielding(long playerId, String name, double inn, double tcPct) {
        FieldingLeaderDTO dto = new FieldingLeaderDTO();
        dto.setPlayerId(playerId);
        dto.setPlayerName(name);
        dto.setTeamId(TEAM_A);
        dto.setTeamName(TEAM_A_NAME);
        dto.setNumber("6");
        dto.setGp(10);
        dto.setGs(10);
        dto.setInn(inn);
        dto.setPo(40);
        dto.setA(5);
        dto.setE(1);
        dto.setDp(2);
        dto.setPb(0);
        dto.setCatcherCs(0);
        dto.setTcPct(tcPct);
        return dto;
    }

    private Map<String, Object> fieldingMap(long playerId, String name, int outs, int po, int a, int e,
            double tcPct) {
        return this.fieldingMap(playerId, name, outs, po, a, e, tcPct, 10);
    }

    private Map<String, Object> fieldingMap(long playerId, String name, int outs, int po, int a, int e,
            double tcPct, int gp) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("playerId", playerId);
        map.put("playerName", name);
        map.put("teamId", TEAM_A);
        map.put("teamName", TEAM_A_NAME);
        map.put("outs", outs);
        map.put("gp", gp);
        map.put("gs", gp);
        map.put("po", po);
        map.put("a", a);
        map.put("e", e);
        map.put("dp", 0);
        map.put("pb", 0);
        map.put("catcherCs", 0);
        map.put("tcPct", tcPct);
        return map;
    }

    private EventBestLineupSlot lineupRow(String position, long playerId, long teamId) {
        EventBestLineupSlot row = new EventBestLineupSlot();
        row.setEventId(EVENT_ID);
        row.setTenantId(TENANT_ID);
        row.setPosition(position);
        row.setPlayerId(playerId);
        row.setTeamId(teamId);
        return row;
    }

    private EventAward awardRow(String type, String position, long playerId, long teamId) {
        EventAward row = new EventAward();
        row.setEventId(EVENT_ID);
        row.setTenantId(TENANT_ID);
        row.setAwardType(type);
        row.setPosition(position);
        row.setPlayerId(playerId);
        row.setTeamId(teamId);
        return row;
    }

    private EventHonorsSlotDto slot(EventHonorsDto dto, String position) {
        EventHonorsSlotDto slot = this.slotOrNull(dto, position);
        assertNotNull(slot, "缺少位置：" + position);
        return slot;
    }

    private EventHonorsSlotDto slotOrNull(EventHonorsDto dto, String position) {
        return dto.slots().stream().filter(item -> position.equals(item.position())).findFirst().orElse(null);
    }

    private EventHonorsAwardDto award(EventHonorsDto dto, String type, String position) {
        EventHonorsAwardDto award = this.awardOrNull(dto, type, position);
        assertNotNull(award, "缺少奖项：" + type + " " + position);
        return award;
    }

    private EventHonorsAwardDto awardOrNull(EventHonorsDto dto, String type, String position) {
        return dto.awards().stream()
                .filter(item -> type.equals(item.awardType()) && position.equals(item.position()))
                .findFirst().orElse(null);
    }
}
