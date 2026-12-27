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
import java.util.LinkedHashSet;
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
    @Mock
    private ClubhouseEvaluationService clubhouseEvaluationService;

    private EventHonorsService service;

    @BeforeEach
    void setUp() {
        this.service = new EventHonorsService(this.eventRepository, this.slotRepository,
                this.awardRepository, this.statsLeadersMapper, this.gamePlayerStatRepository,
                this.teamRepository, this.playerRepository, this.resourceGuard,
                this.tenantQueryPolicyService, this.shareRepository, this.clubhouseEvaluationService);
        lenient().when(this.clubhouseEvaluationService.evaluateEventOverallScores(any(), any(), any(), any()))
                .thenReturn(Map.of());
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
    @DisplayName("最佳阵容整体口径：取消打席门槛，按本次赛事综合评分高者入选")
    void get_prefersHigherOverallScoreWithoutPaThreshold() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO leader = this.batting(1L, "少打席高分", 5, 0.600, 0.900);
        BattingLeaderDTO qualified = this.batting(2L, "多打席低分", 20, 0.400, 0.500);
        this.stubBattingPool(event, List.of(leader, qualified));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});
        this.stubOverallScores(Map.of(1L, 88, 2L, 76));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto catcher = this.slot(dto, "C");
        assertEquals(1L, catcher.recommended().playerId());
        assertTrue(catcher.qualified());
        assertEquals(2, catcher.candidates().size());
        assertEquals(1L, catcher.candidates().get(0).playerId());
        assertEquals(88, catcher.recommended().stats().get("overallScore"));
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
    @DisplayName("最佳阵容去重：稀缺位置先占位（SS 仅 1 名候选时先于 C 选人）")
    void get_lineupPrefersScarcePositions() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO catcherOnly = this.batting(1L, "专任捕手", 30, 0.500, 0.800);
        BattingLeaderDTO shared = this.batting(2L, "捕手兼游击", 30, 0.600, 0.900);
        this.stubBattingPool(event, List.of(shared, catcherOnly));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"},
                new Object[]{2L, "SS"});
        this.stubOverallScores(Map.of(1L, 80, 2L, 90));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        // SS 稀缺度 1，先占 shared；C 只剩 catcherOnly（若不按稀缺度排序，C 会抢走 shared，SS 变空）
        assertEquals(2L, this.slot(dto, "SS").recommended().playerId());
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
    @DisplayName("最佳阵容投手位：IP 达标优先于综合分更高但局数不足的投手；最佳投手奖维持 ERA 口径")
    void get_pitcherSlotPrefersInningsQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        PitchingLeaderDTO ace = this.pitching(1L, "王牌", 5.0, 1.00);
        PitchingLeaderDTO workhorse = this.pitching(2L, "吃局数", 12.0, 2.50);
        this.stubPitchingPool(event, List.of(ace, workhorse));
        this.stubOverallScores(Map.of(1L, 95, 2L, 82));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(2L, this.slot(dto, "P").recommended().playerId());
        assertTrue(this.slot(dto, "P").qualified());
        assertEquals(82, this.slot(dto, "P").recommended().stats().get("overallScore"));
        assertEquals(2L, this.award(dto, "BEST_PITCHER", "").recommended().playerId());
    }

    @Test
    @DisplayName("最佳阵容守位资格：内野手未在该守位出场则不入围（综合分再高也不能占该位置）")
    void get_lineupPositionRequiresPositionAppearance() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO star = this.batting(1L, "游击高分", 30, 0.600, 0.900);
        BattingLeaderDTO secondBaseman = this.batting(2L, "二垒手", 30, 0.400, 0.500);
        this.stubBattingPool(event, List.of(star, secondBaseman));
        this.stubEligibility(event, new Object[]{1L, "SS"}, new Object[]{2L, "2B"});
        this.stubOverallScores(Map.of(1L, 95, 2L, 78));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto second = this.slot(dto, "2B");
        assertEquals(2L, second.recommended().playerId());
        assertEquals(1, second.candidates().size());
        assertEquals(1L, this.slot(dto, "SS").recommended().playerId());
    }

    @Test
    @DisplayName("最佳阵容外野合并：按综合分取前 3 名，先按出场最多外野守位落位，占位后补空位")
    void get_outfieldMergedRanksByScoreAndPlacesByPrimaryPosition() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO rfStar = this.batting(1L, "右外高分", 30, 0.600, 0.900);
        BattingLeaderDTO cfStar = this.batting(2L, "中外高分", 30, 0.580, 0.860);
        BattingLeaderDTO cfSecond = this.batting(3L, "中外次高", 30, 0.560, 0.820);
        BattingLeaderDTO lfLow = this.batting(4L, "左外低分", 30, 0.400, 0.500);
        this.stubBattingPool(event, List.of(rfStar, cfStar, cfSecond, lfLow));
        this.stubEligibility(event,
                new Object[]{1L, "RF", 3},
                new Object[]{2L, "CF", 4}, new Object[]{2L, "LF", 1},
                new Object[]{3L, "CF", 3}, new Object[]{3L, "LF", 2},
                new Object[]{4L, "LF", 4});
        this.stubOverallScores(Map.of(1L, 95, 2L, 90, 3L, 88, 4L, 80));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "RF").recommended().playerId());
        assertEquals(2L, this.slot(dto, "CF").recommended().playerId());
        // 次高外野主守位 CF 被占，按综合分补入剩余空位 LF；最低分外野仅留在替换候选、不入选
        assertEquals(3L, this.slot(dto, "LF").recommended().playerId());
        assertEquals(4, this.slot(dto, "LF").candidates().size());
    }

    @Test
    @DisplayName("最佳阵容外野合并：垒球含 XF，前 4 名外野手按出场位置落位")
    void get_outfieldSoftballIncludesXf() {
        Event event = this.stubEvent("ended", "SOFTBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(
                this.batting(1L, "左外", 20, 0.5, 0.8),
                this.batting(2L, "中外", 20, 0.5, 0.8),
                this.batting(3L, "右外", 20, 0.5, 0.8),
                this.batting(4L, "自由守备", 20, 0.5, 0.8)));
        this.stubEligibility(event,
                new Object[]{1L, "LF", 4}, new Object[]{2L, "CF", 4},
                new Object[]{3L, "RF", 4}, new Object[]{4L, "XF", 4});
        this.stubOverallScores(Map.of(1L, 92, 2L, 90, 3L, 88, 4L, 85));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "LF").recommended().playerId());
        assertEquals(2L, this.slot(dto, "CF").recommended().playerId());
        assertEquals(3L, this.slot(dto, "RF").recommended().playerId());
        assertEquals(4L, this.slot(dto, "XF").recommended().playerId());
    }

    @Test
    @DisplayName("最佳阵容外野落位并列：出场最多外野守位并列时按 LF→CF→RF→XF 顺序")
    void get_outfieldPrimaryTieUsesFixedOrder() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(
                this.batting(1L, "并列外野", 20, 0.5, 0.8),
                this.batting(2L, "中外手", 20, 0.5, 0.8)));
        this.stubEligibility(event,
                new Object[]{1L, "LF", 2}, new Object[]{1L, "CF", 2},
                new Object[]{2L, "CF", 4});
        this.stubOverallScores(Map.of(1L, 90, 2L, 85));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "LF").recommended().playerId());
        assertEquals(2L, this.slot(dto, "CF").recommended().playerId());
    }

    @Test
    @DisplayName("最佳阵容 DH：从未入选击球员中取综合评分最高者（不要求打过 DH）")
    void get_dhPicksHighestRemainingHitterWithoutDhAppearance() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO catcher = this.batting(1L, "捕手", 30, 0.6, 0.9);
        BattingLeaderDTO dh = this.batting(2L, "强打", 30, 0.58, 0.88);
        BattingLeaderDTO other = this.batting(3L, "普通", 30, 0.4, 0.5);
        this.stubBattingPool(event, List.of(catcher, dh, other));
        this.stubEligibility(event, new Object[]{1L, "C"});
        this.stubOverallScores(Map.of(1L, 95, 2L, 90, 3L, 82));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "C").recommended().playerId());
        assertEquals(2L, this.slot(dto, "DH").recommended().playerId());
        assertTrue(this.slot(dto, "DH").qualified());
    }

    @Test
    @DisplayName("最佳阵容投手位：均达 IP 门槛时按综合评分最高入选（不按 ERA）")
    void get_pitcherSlotBothQualifiedUsesOverallScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        PitchingLeaderDTO betterEra = this.pitching(1L, "低 ERA", 12.0, 1.50);
        PitchingLeaderDTO betterOverall = this.pitching(2L, "综合高分", 12.0, 3.20);
        this.stubPitchingPool(event, List.of(betterEra, betterOverall));
        this.stubOverallScores(Map.of(1L, 84, 2L, 93));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(2L, this.slot(dto, "P").recommended().playerId());
        assertTrue(this.slot(dto, "P").qualified());
        assertEquals(2L, this.slot(dto, "P").candidates().get(0).playerId());
        // 最佳投手奖仍按 ERA 选低 ERA；最佳阵容与奖项口径相互独立
        assertEquals(1L, this.award(dto, "BEST_PITCHER", "").recommended().playerId());
    }

    @Test
    @DisplayName("最佳阵容投手位：无人达 IP 门槛时回落综合评分最高并标记未达标")
    void get_pitcherSlotFallbackHighestScoreWhenNoneQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        PitchingLeaderDTO highScore = this.pitching(1L, "高分短局", 5.0, 3.50);
        PitchingLeaderDTO lowScore = this.pitching(2L, "低分长局", 6.0, 2.00);
        this.stubPitchingPool(event, List.of(lowScore, highScore));
        this.stubOverallScores(Map.of(1L, 92, 2L, 70));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "P").recommended().playerId());
        assertFalse(this.slot(dto, "P").qualified());
    }

    @Test
    @DisplayName("最佳阵容守位候选：无打席未上打击榜但守位出场且有综合评分的球员可选")
    void get_lineupCandidateWithoutBattingRowUsesOverallScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO batter = this.batting(1L, "有打席一垒", 20, 0.4, 0.5);
        this.stubBattingPool(event, List.of(batter));
        this.stubEligibility(event, new Object[]{1L, "1B"}, new Object[]{2L, "1B"});
        this.stubOverallScores(Map.of(1L, 80, 2L, 92));
        Player noBat = new Player();
        noBat.setId(2L);
        noBat.setName("守备专家");
        noBat.setNumber("23");
        noBat.setTeamId(TEAM_A);
        lenient().when(this.playerRepository.findAllById(any())).thenReturn(List.of(noBat));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto firstBase = this.slot(dto, "1B");
        assertEquals(2L, firstBase.recommended().playerId());
        assertEquals("守备专家", firstBase.recommended().playerName());
        assertEquals(92, firstBase.recommended().stats().get("overallScore"));
    }

    @Test
    @DisplayName("最佳阵容同分兜底：综合评分相同按原打击榜顺序（OPS 降序）优先于球员 ID")
    void get_lineupTieBreaksByOriginalPoolOrder() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        // 原榜顺序在前者用更大 ID，确保排序确实使用原榜顺序而不是退化为球员 ID 升序
        BattingLeaderDTO first = this.batting(2L, "同分一号", 20, 0.5, 0.8);
        BattingLeaderDTO second = this.batting(1L, "同分二号", 20, 0.4, 0.7);
        this.stubBattingPool(event, List.of(first, second));
        this.stubEligibility(event, new Object[]{2L, "C"}, new Object[]{1L, "C"});
        this.stubOverallScores(Map.of(1L, 85, 2L, 85));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(2L, this.slot(dto, "C").recommended().playerId());
        assertEquals(2L, this.slot(dto, "C").candidates().get(0).playerId());
    }

    @Test
    @DisplayName("最佳阵容人工选中：不在该位置候选时仍附带综合评分与等级")
    void get_manualSlotNonCandidateStillCarriesOverallScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO eligible = this.batting(1L, "正选捕手", 20, 0.4, 0.5);
        BattingLeaderDTO other = this.batting(2L, "外野手", 20, 0.5, 0.8);
        this.stubBattingPool(event, List.of(other, eligible));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "CF"});
        this.stubOverallScores(Map.of(1L, 80, 2L, 77));
        when(this.slotRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.lineupRow("C", 2L, TEAM_A)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto catcher = this.slot(dto, "C");
        assertTrue(catcher.manual());
        assertEquals(2L, catcher.selected().playerId());
        assertEquals(77, catcher.selected().stats().get("overallScore"));
        assertEquals("B", catcher.selected().stats().get("overallGrade"));
    }

    @Test
    @DisplayName("最佳阵容人工外野占位：自动外野只用剩余空位选人，人工球员不参与自动占位")
    void get_manualOutfieldSlotLeavesRemainingSlotsForAuto() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO manualStar = this.batting(1L, "人工左外", 30, 0.6, 0.9);
        BattingLeaderDTO rf = this.batting(2L, "右外", 30, 0.5, 0.8);
        BattingLeaderDTO cf = this.batting(3L, "中外", 30, 0.5, 0.8);
        this.stubBattingPool(event, List.of(manualStar, rf, cf));
        this.stubEligibility(event,
                new Object[]{1L, "LF", 5}, new Object[]{1L, "RF", 1},
                new Object[]{2L, "RF", 4}, new Object[]{3L, "CF", 4});
        this.stubOverallScores(Map.of(1L, 99, 2L, 90, 3L, 88));
        when(this.slotRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.lineupRow("LF", 1L, TEAM_A)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1L, this.slot(dto, "LF").selected().playerId());
        assertTrue(this.slot(dto, "LF").manual());
        assertEquals(2L, this.slot(dto, "RF").recommended().playerId());
        assertEquals(3L, this.slot(dto, "CF").recommended().playerId());
    }

    @Test
    @DisplayName("MVP：全部球员同池按综合评分最高入选（取消打席门槛）")
    void get_mvpPicksHighestOverallScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO flash = this.batting(1L, "少打席高分", 4, 0.800, 1.000);
        BattingLeaderDTO steady = this.batting(2L, "多打席低分", 20, 0.420, 0.600);
        this.stubBattingPool(event, List.of(flash, steady));
        this.stubOverallScores(Map.of(1L, 92, 2L, 80));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto mvp = this.award(dto, "MVP", "");
        assertEquals(1L, mvp.recommended().playerId());
        assertTrue(mvp.qualified());
        assertEquals(92, mvp.recommended().stats().get("overallScore"));
        assertEquals(2, mvp.candidates().size());
    }

    @Test
    @DisplayName("MVP：投手与野手同池竞争，投手综合评分最高时当选并按投球数据展示")
    void get_mvpAllowsPitcherWhenHighestOverall() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO batter = this.batting(1L, "强打", 20, 0.6, 0.9);
        BattingLeaderDTO pitcherBat = this.batting(2L, "王牌投手", 20, 0.3, 0.4);
        PitchingLeaderDTO pitcher = this.pitching(2L, "王牌投手", 20.0, 2.0);
        this.stubBattingPool(event, List.of(batter, pitcherBat));
        this.stubPitchingPool(event, List.of(pitcher));
        this.stubOverallScoreEntries(Map.of(
                1L, new ClubhouseEvaluationService.EventOverallScore(88, "B", 0.8, "POSITION_PLAYER"),
                2L, new ClubhouseEvaluationService.EventOverallScore(94, "A", 0.7, "PITCHER")));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto mvp = this.award(dto, "MVP", "");
        assertEquals(2L, mvp.recommended().playerId());
        assertTrue(mvp.qualified());
        assertEquals(94, mvp.recommended().stats().get("overallScore"));
        assertNotNull(mvp.recommended().stats().get("era"));
        assertNull(mvp.recommended().stats().get("ops"));
        assertEquals(2L, mvp.candidates().get(0).playerId());
    }

    @Test
    @DisplayName("MVP：综合评分同分先比可靠性降序，再比球员 ID 升序")
    void get_mvpTieBreaksByReliabilityThenPlayerId() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(
                this.batting(1L, "同分A", 20, 0.4, 0.5),
                this.batting(2L, "同分B", 20, 0.4, 0.5),
                this.batting(3L, "同分C", 20, 0.4, 0.5)));
        this.stubOverallScoreEntries(Map.of(
                1L, new ClubhouseEvaluationService.EventOverallScore(90, "A", 0.50),
                2L, new ClubhouseEvaluationService.EventOverallScore(90, "A", 0.90),
                3L, new ClubhouseEvaluationService.EventOverallScore(90, "A", 0.50)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto mvp = this.award(dto, "MVP", "");
        assertEquals(2L, mvp.recommended().playerId());
        assertEquals(List.of(2L, 1L, 3L),
                mvp.candidates().stream().map(EventHonorsPlayerDto::playerId).toList());
    }

    @Test
    @DisplayName("MVP 人工选中：候选前 30 之外的非候选球员仍附带综合评分与等级")
    void get_manualMvpNonCandidateStillCarriesOverallScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        List<BattingLeaderDTO> pool = new ArrayList<>();
        Map<Long, ClubhouseEvaluationService.EventOverallScore> scores = new LinkedHashMap<>();
        for (long id = 1; id <= 31; id++) {
            pool.add(this.batting(id, "候选" + id, 20, 0.4, 0.5));
            scores.put(id, new ClubhouseEvaluationService.EventOverallScore(90, "A", 0.8, "POSITION_PLAYER"));
        }
        pool.add(this.batting(99L, "人工选中", 20, 0.3, 0.4));
        scores.put(99L, new ClubhouseEvaluationService.EventOverallScore(60, "D", 0.5, "POSITION_PLAYER"));
        this.stubBattingPool(event, pool);
        this.stubOverallScoreEntries(scores);
        when(this.awardRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.awardRow("MVP", "", 99L, TEAM_A)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto mvp = this.award(dto, "MVP", "");
        assertTrue(mvp.manual());
        assertEquals(99L, mvp.selected().playerId());
        assertEquals(60, mvp.selected().stats().get("overallScore"));
        assertEquals("D", mvp.selected().stats().get("overallGrade"));
        assertEquals(30, mvp.candidates().size());
        assertTrue(mvp.candidates().stream().noneMatch(player -> Long.valueOf(99L).equals(player.playerId())));
    }

    // ---------- 高权重数据详情 ----------

    @Test
    @DisplayName("高权重指标：最佳阵容/各奖项/MVP/最佳投手与出场池均附带 weightedStats 且不覆盖已有统计")
    void get_allHonorPlayersCarryWeightedStats() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        this.stubBattingPool(event, List.of(this.batting(1L, "捕手", 20, 0.40, 0.60)));
        this.stubPitchingPool(event, List.of(this.pitching(2L, "投手", 20.0, 2.0)));
        this.stubEligibility(event, new Object[]{1L, "C"});
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(this.fieldingMap(1L, "捕手", 120, 40, 10, 2, 96.2)) : List.of());
        Map<String, Object> weighted = new LinkedHashMap<>();
        weighted.put("woba", "0.412");
        weighted.put("obp", "0.415");
        weighted.put("slg", "0.640");
        weighted.put("rbiPa", "0.125");
        weighted.put("sbPa", "0.03");
        weighted.put("fip", "2.85");
        weighted.put("k9", "9.5");
        weighted.put("bb9", "2.1");
        weighted.put("whip", "1.05");
        weighted.put("fpct", "0.960");
        weighted.put("tcPerGame", "5.2");
        weighted.put("poPerGame", "3.1");
        weighted.put("aPerGame", "0.8");
        weighted.put("rangeFactor", "4.5");
        Map<Long, ClubhouseEvaluationService.EventOverallScore> scores = new LinkedHashMap<>();
        scores.put(1L, new ClubhouseEvaluationService.EventOverallScore(90, "A+", 0.8,
                "POSITION_PLAYER", 92, 91, weighted));
        scores.put(2L, new ClubhouseEvaluationService.EventOverallScore(88, "A", 0.8,
                "PITCHER", null, 85, weighted));
        this.stubOverallScoreEntries(scores);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsSlotDto catcherSlot = this.slot(dto, "C");
        assertEquals("0.412", catcherSlot.recommended().stats().get("woba"));
        assertEquals("0.4", catcherSlot.recommended().stats().get("obp"));
        assertEquals("5.2", catcherSlot.recommended().stats().get("tcPerGame"));
        assertEquals("0.412", catcherSlot.candidates().get(0).stats().get("woba"));
        EventHonorsSlotDto pitcherSlot = this.slot(dto, "P");
        assertEquals("2.85", pitcherSlot.recommended().stats().get("fip"));
        assertEquals("1.1", pitcherSlot.recommended().stats().get("whip"));
        EventHonorsAwardDto goldGlove = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals("5.2", goldGlove.recommended().stats().get("tcPerGame"));
        assertEquals("4.5", goldGlove.recommended().stats().get("rangeFactor"));
        assertEquals("0.412", goldGlove.recommended().stats().get("woba"));
        EventHonorsAwardDto silver = this.award(dto, "SILVER_SLUGGER", "C");
        assertEquals("0.412", silver.recommended().stats().get("woba"));
        assertEquals("0.125", silver.recommended().stats().get("rbiPa"));
        EventHonorsAwardDto bestPitcher = this.award(dto, "BEST_PITCHER", "");
        assertEquals("2.85", bestPitcher.recommended().stats().get("fip"));
        assertEquals("9.5", bestPitcher.recommended().stats().get("k9"));
        EventHonorsAwardDto mvp = this.award(dto, "MVP", "");
        assertEquals(90, mvp.recommended().stats().get("overallScore"));
        assertEquals("0.412", mvp.recommended().stats().get("woba"));
        assertEquals("2.85", mvp.recommended().stats().get("fip"));
        assertEquals("5.2", mvp.recommended().stats().get("tcPerGame"));

        EventHonorsPlayerDto participant = dto.participants().stream()
                .filter(player -> Long.valueOf(1L).equals(player.playerId())).findFirst().orElseThrow();
        @SuppressWarnings("unchecked")
        Map<String, Object> battingGroup = (Map<String, Object>) participant.stats().get("batting");
        assertEquals("0.412", battingGroup.get("woba"));
        assertEquals(90, participant.stats().get("overallScore"));
    }

    @Test
    @DisplayName("球员卡资料：最佳阵容与各奖项球员附带头像、投打、档案守位、队徽及综合评分等级")
    void get_playersCarryCardProfileAndOverallScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Team team = new Team();
        team.setId(TEAM_A);
        team.setName(TEAM_A_NAME);
        team.setLogo("/uploads/team-logo.png");
        lenient().when(this.teamRepository.findAllById(any())).thenReturn(List.of(team));
        Player player = new Player();
        player.setId(1L);
        player.setName("捕手");
        player.setNumber("12");
        player.setTeamId(TEAM_A);
        player.setAvatar("/uploads/avatar.png");
        player.setThrowHand("R");
        player.setBatHand("L");
        player.setProfilePositionsList(List.of("C", "1B"));
        lenient().when(this.playerRepository.findAllById(any())).thenReturn(List.of(player));
        lenient().when(this.playerRepository.findById(1L)).thenReturn(Optional.of(player));
        Player manualPlayer = new Player();
        manualPlayer.setId(77L);
        manualPlayer.setName("人工替补");
        manualPlayer.setTeamId(TEAM_A);
        manualPlayer.setAvatar("/uploads/avatar77.png");
        manualPlayer.setThrowHand("L");
        manualPlayer.setBatHand("B");
        manualPlayer.setPositionsList(List.of("SS", "2B"));
        lenient().when(this.playerRepository.findById(77L)).thenReturn(Optional.of(manualPlayer));
        lenient().when(this.slotRepository.findByEventId(EVENT_ID))
                .thenReturn(List.of(this.lineupRow("P", 77L, TEAM_A)));
        this.stubBattingPool(event, List.of(this.batting(1L, "捕手", 20, 0.40, 0.60)));
        this.stubEligibility(event, new Object[]{1L, "C"});
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(this.fieldingMap(1L, "捕手", 120, 40, 10, 2, 96.2)) : List.of());
        Map<String, Object> weighted = Map.of("woba", "0.412");
        this.stubOverallScoreEntries(Map.of(1L, new ClubhouseEvaluationService.EventOverallScore(90, "A+", 0.8,
                "POSITION_PLAYER", 92, 91, weighted)));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsPlayerDto slotRec = this.slot(dto, "C").recommended();
        EventHonorsPlayerDto ggRec = this.award(dto, "GOLD_GLOVE", "C").recommended();
        EventHonorsPlayerDto ssRec = this.award(dto, "SILVER_SLUGGER", "C").recommended();
        EventHonorsPlayerDto mvpRec = this.award(dto, "MVP", "").recommended();
        assertNotNull(slotRec, "slot recommended");
        assertNotNull(ggRec, "gold glove recommended");
        assertNotNull(ssRec, "silver recommended");
        assertNotNull(mvpRec, "mvp recommended");
        for (EventHonorsPlayerDto playerDto : List.of(slotRec, ggRec, ssRec, mvpRec)) {
            assertEquals("/uploads/avatar.png", playerDto.avatar());
            assertEquals("R", playerDto.throwHand());
            assertEquals("L", playerDto.batHand());
            assertEquals("C", playerDto.primaryPosition());
            assertEquals("/uploads/team-logo.png", playerDto.teamLogo());
            assertEquals(90, playerDto.stats().get("overallScore"));
            assertEquals("A+", playerDto.stats().get("overallGrade"));
        }
        EventHonorsPlayerDto manualSelected = this.slot(dto, "P").selected();
        assertEquals(77L, manualSelected.playerId());
        assertEquals("/uploads/avatar77.png", manualSelected.avatar());
        assertEquals("L", manualSelected.throwHand());
        assertEquals("B", manualSelected.batHand());
        assertEquals("SS", manualSelected.primaryPosition());
        assertEquals("/uploads/team-logo.png", manualSelected.teamLogo());
        assertNull(manualSelected.stats());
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
        assertNotNull(award.recommended().stats().get("tcPct"));
        assertNotNull(award.recommended().stats().get("po"));
        assertFalse(award.recommended().stats().containsKey("ggScore"));
    }

    @Test
    @DisplayName("金手套：按本次赛事守备综合评分排序，而非旧综合分（守备率 + 2 × 场均守备局数）")
    void get_goldGloveRanksByFieldingCompositeScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        // 场次=10：局数门槛 90 出局、出场门槛 5 场；旧公式偏向 1 号（100 + 2×6），守备综合评分 2 号更高
        Map<String, Object> highRate = this.fieldingMap(1L, "守备率满分", 180, 60, 5, 0, 100.0, 10);
        Map<String, Object> highScore = this.fieldingMap(2L, "守备评分高", 90, 30, 10, 2, 95.2, 6);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(highRate, highScore) : List.of());
        this.stubDomainScores(null, Map.of(1L, 80, 2L, 92));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertTrue(award.qualified());
        assertEquals(2L, award.candidates().get(0).playerId());
        assertEquals(1L, award.candidates().get(1).playerId());
        assertTrue(award.candidates().stream().allMatch(EventHonorsPlayerDto::qualified));
        assertFalse(award.recommended().stats().containsKey("ggScore"));
    }

    @Test
    @DisplayName("金手套排序：有守备综合评分者优先于无评分者（无分最后）")
    void get_goldGlovePutsUnscoredCandidatesLast() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> unscored = this.fieldingMap(1L, "无评分", 120, 35, 10, 1, 100.0, 8);
        Map<String, Object> scored = this.fieldingMap(2L, "有评分", 120, 30, 10, 2, 92.0, 8);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(unscored, scored) : List.of());
        this.stubDomainScores(null, Map.of(2L, 70));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertTrue(award.qualified());
        assertEquals(2L, award.candidates().get(0).playerId());
        assertEquals(1L, award.candidates().get(1).playerId());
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
    @DisplayName("金手套无人达标：回落守备综合评分最高并标记未达标")
    void get_goldGloveFallsBackToTopFieldingScoreWhenNobodyQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        Map<String, Object> lowerScore = this.fieldingMap(1L, "评分低", 60, 20, 0, 0, 100.0, 4);
        Map<String, Object> higherScore = this.fieldingMap(2L, "评分高", 60, 20, 0, 1, 95.2, 4);
        this.stubPositionFielding(event, position -> "C".equals(position)
                ? List.of(lowerScore, higherScore) : List.of());
        this.stubDomainScores(null, Map.of(1L, 70, 2L, 84));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto award = this.award(dto, "GOLD_GLOVE", "C");
        assertEquals(2L, award.recommended().playerId());
        assertFalse(award.qualified());
        assertEquals(2L, award.candidates().get(0).playerId());
        assertFalse(award.candidates().get(0).qualified());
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
    @DisplayName("银棒奖：按本次赛事进攻综合评分排序，而非 OPS 顺序")
    void get_silverSluggerRanksByBattingCompositeScore() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO higherOps = this.batting(1L, "OPS更高", 20, 0.50, 0.70);
        BattingLeaderDTO higherScore = this.batting(2L, "进攻评分更高", 20, 0.40, 0.50);
        this.stubBattingPool(event, List.of(higherOps, higherScore));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});
        this.stubDomainScores(Map.of(1L, 72, 2L, 91), null);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto catcher = this.award(dto, "SILVER_SLUGGER", "C");
        assertEquals(2L, catcher.recommended().playerId());
        assertTrue(catcher.qualified());
        assertEquals(2L, catcher.candidates().get(0).playerId());
        assertEquals(1L, catcher.candidates().get(1).playerId());
    }

    @Test
    @DisplayName("银棒奖排序：有进攻综合评分者优先于无评分者（无分最后）")
    void get_silverSluggerPutsUnscoredCandidatesLast() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO higherOps = this.batting(1L, "无评分", 20, 0.50, 0.70);
        BattingLeaderDTO lowerOps = this.batting(2L, "有评分", 20, 0.30, 0.40);
        this.stubBattingPool(event, List.of(higherOps, lowerOps));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});
        this.stubDomainScores(Map.of(2L, 64), null);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto catcher = this.award(dto, "SILVER_SLUGGER", "C");
        assertEquals(2L, catcher.recommended().playerId());
        assertTrue(catcher.qualified());
        assertEquals(2L, catcher.candidates().get(0).playerId());
        assertEquals(1L, catcher.candidates().get(1).playerId());
    }

    @Test
    @DisplayName("银棒奖保留打席门槛：未达标的高分打者不优先于打席达标者")
    void get_silverSluggerRequiresPaThreshold() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO flash = this.batting(1L, "少打席高分", 5, 0.80, 1.00);
        BattingLeaderDTO steady = this.batting(2L, "打席达标", 20, 0.40, 0.50);
        this.stubBattingPool(event, List.of(flash, steady));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});
        this.stubDomainScores(Map.of(1L, 98, 2L, 80), null);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto catcher = this.award(dto, "SILVER_SLUGGER", "C");
        assertEquals(2L, catcher.recommended().playerId());
        assertTrue(catcher.qualified());
        assertEquals(2L, catcher.candidates().get(0).playerId());
        assertTrue(catcher.candidates().get(0).qualified());
        assertEquals(1L, catcher.candidates().get(1).playerId());
        assertFalse(catcher.candidates().get(1).qualified());
    }

    @Test
    @DisplayName("银棒奖无人达打席门槛：回落进攻综合评分最高并标记未达标")
    void get_silverSluggerFallsBackToTopBattingScoreWhenNobodyQualified() {
        Event event = this.stubEvent("ended", "BASEBALL", TENANT_ID, 10);
        BattingLeaderDTO lower = this.batting(1L, "低分", 5, 0.30, 0.40);
        BattingLeaderDTO higher = this.batting(2L, "高分", 6, 0.20, 0.30);
        this.stubBattingPool(event, List.of(lower, higher));
        this.stubEligibility(event, new Object[]{1L, "C"}, new Object[]{2L, "C"});
        this.stubDomainScores(Map.of(1L, 70, 2L, 88), null);

        EventHonorsDto dto = this.service.get(EVENT_ID);

        EventHonorsAwardDto catcher = this.award(dto, "SILVER_SLUGGER", "C");
        assertEquals(2L, catcher.recommended().playerId());
        assertFalse(catcher.qualified());
        assertEquals(2L, catcher.candidates().get(0).playerId());
        assertFalse(catcher.candidates().get(0).qualified());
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
        assertFalse(award.selected().stats().containsKey("ggScore"));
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
        this.stubOverallScores(Map.of(1L, 87));

        EventHonorsDto dto = this.service.get(EVENT_ID);

        assertEquals(1, dto.participants().size());
        EventHonorsPlayerDto participant = dto.participants().get(0);
        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) participant.stats();
        assertNotNull(stats.get("batting"));
        assertNotNull(stats.get("pitching"));
        assertNotNull(stats.get("fielding"));
        assertEquals(87, stats.get("overallScore"));
        assertEquals("B", stats.get("overallGrade"));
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
        this.stubOverallScores(Map.of(7L, 88));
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

    private void stubOverallScores(Map<Long, Integer> scores) {
        Map<Long, ClubhouseEvaluationService.EventOverallScore> result = new LinkedHashMap<>();
        for (Map.Entry<Long, Integer> entry : scores.entrySet()) {
            result.put(entry.getKey(),
                    new ClubhouseEvaluationService.EventOverallScore(entry.getValue(), "B"));
        }
        this.stubOverallScoreEntries(result);
    }

    private void stubOverallScoreEntries(Map<Long, ClubhouseEvaluationService.EventOverallScore> scores) {
        lenient().when(this.clubhouseEvaluationService.evaluateEventOverallScores(any(), any(), any(), any()))
                .thenReturn(scores);
    }

    private void stubDomainScores(Map<Long, Integer> battingScores, Map<Long, Integer> fieldingScores) {
        Map<Long, Integer> batting = battingScores == null ? Map.of() : battingScores;
        Map<Long, Integer> fielding = fieldingScores == null ? Map.of() : fieldingScores;
        Set<Long> ids = new LinkedHashSet<>(batting.keySet());
        ids.addAll(fielding.keySet());
        Map<Long, ClubhouseEvaluationService.EventOverallScore> result = new LinkedHashMap<>();
        for (Long playerId : ids) {
            result.put(playerId, new ClubhouseEvaluationService.EventOverallScore(85, "B+", 0.7,
                    "POSITION_PLAYER", batting.get(playerId), fielding.get(playerId)));
        }
        this.stubOverallScoreEntries(result);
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
