package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.PageResult;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.PlayerEventSummaryDTO;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.model.dto.PlayerHonorsDto;
import com.bsball.model.dto.PlayerStatsByEventDTO;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.EventTeam;
import com.bsball.model.entity.Game;
import com.bsball.model.dto.HitSprayPointRow;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.ClubhouseService.Scope;
import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseServiceTest {
    @Mock
    private PlayerRepository playerRepository;
    @Mock
    private PlayerTeamRepository playerTeamRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private EventTeamRepository eventTeamRepository;
    @Mock
    private GameRepository gameRepository;
    @Mock
    private StatsService statsService;
    @Mock
    private ClubhouseEvaluationService evaluationService;
    @Mock
    private ClubhouseMilestoneService milestoneService;
    @Mock
    private EventHonorsService eventHonorsService;
    @Mock
    private UserClubhouseConfigService configService;
    @Mock
    private ApiPermissionService apiPermissionService;

    private ClubhouseService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        service = new ClubhouseService(
                playerRepository,
                playerTeamRepository,
                teamRepository,
                eventRepository,
                eventTeamRepository,
                gameRepository,
                statsService,
                evaluationService,
                milestoneService,
                eventHonorsService,
                configService,
                apiPermissionService);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("Issue #873：公开个人主页拒绝虚拟快速球员（404）")
    void publicDashboard_quickPlayer_notFound() {
        Player quick = new Player();
        quick.setId(20L);
        quick.setTenantId(1L);
        quick.setPlayerScope(Player.SCOPE_QUICK);
        when(playerRepository.findById(20L)).thenReturn(Optional.of(quick));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.getPublicDashboard(20L, null, null, null, null));

        assertEquals(404, ex.getCode());
        verifyNoInteractions(evaluationService, milestoneService);
    }

    @Test
    @DisplayName("公开档案性别门控：仅 gender=1/2 下发 gender 键，null/0/越界不下发（Issue #532）")
    @SuppressWarnings("unchecked")
    void playerViewGenderGate() throws Exception {
        Method m = ClubhouseService.class.getDeclaredMethod("playerView", Player.class, List.class);
        m.setAccessible(true);
        for (Integer value : new Integer[]{null, 0, 3, -1}) {
            Player p = new Player();
            p.setId(10L);
            p.setGender(value);
            Map<String, Object> out = (Map<String, Object>) m.invoke(service, p, List.of());
            assertFalse(out.containsKey("gender"), "gender=" + value + " 不应下发 gender 键");
        }
        for (Integer value : new Integer[]{1, 2}) {
            Player p = new Player();
            p.setId(10L);
            p.setGender(value);
            Map<String, Object> out = (Map<String, Object>) m.invoke(service, p, List.of());
            assertEquals(value, out.get("gender"), "gender=" + value + " 应下发");
        }
    }

    @Test
    @DisplayName("里程碑按需加载，使用当前用户配置")
    void milestonesLoadOnDemand() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);
        Map<String, Object> milestones = Map.of("available", true);
        when(milestoneService.build(10L, null, config)).thenReturn(milestones);

        assertEquals(milestones, service.getMilestones(7L));
    }

    @Test
    @DisplayName("个人荣誉按需加载：转发当前球员的生涯荣誉")
    void honorsLoadOnDemand() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        PlayerHonorsDto honors = new PlayerHonorsDto(10L, 0, 0, 0, List.of());
        when(eventHonorsService.playerHonors(10L, 1L)).thenReturn(honors);

        assertEquals(honors, service.getHonors(7L));
    }

    @Test
    @DisplayName("公开主页可见性：仅公开模块下发数据，仅自己/隐藏不下发且公开接口 404")
    @SuppressWarnings("unchecked")
    void publicDashboardRespectsModuleVisibility() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(7L);
        player.setName("公开球员");
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        when(teamRepository.findAllById(any())).thenReturn(List.of());
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        setModuleVisibility(config, "ranks", "public");
        setModuleVisibility(config, "evaluation", "public");
        setModuleVisibility(config, "performance", "public");
        setModuleVisibility(config, "schedule", "public");
        setModuleVisibility(config, "recentGames", "public");
        setModuleVisibility(config, "milestones", "public");
        setModuleVisibility(config, "honors", "private");
        setModuleVisibility(config, "playerStats", "hidden");
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        Map<String, Object> stats = emptyStats();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(stats);
        when(statsService.getPlayerGameLogForScope(10L, null, List.of(), 3, "BASEBALL", false))
                .thenReturn(List.of());
        Map<String, Object> evaluation = new LinkedHashMap<>();
        evaluation.put("overall", Map.of("score", 80, "grade", "B+"));
        evaluation.put("cards", List.of(Map.of("domain", "batting")));
        when(evaluationService.buildScoped(10L, "BASEBALL", stats, null, List.of(), List.of(), "全租户生涯"))
                .thenReturn(evaluation);

        Map<String, Object> result = service.getPublicDashboard(10L, null, null, null, null);

        assertEquals(List.of("ranks", "evaluation", "milestones", "performance", "schedule", "recentGames"),
                result.get("publicModules"));
        Map<String, Object> publicEvaluation = (Map<String, Object>) result.get("evaluation");
        assertTrue(publicEvaluation.containsKey("cards"));
        assertTrue(result.containsKey("performance"));
        assertTrue(result.containsKey("recentGames"));
        assertTrue(result.containsKey("schedule"));
        assertTrue(result.containsKey("nextGame"));
        // 未选择球队时 ranks 不构建，公开响应也不下发空 ranks
        assertEquals(false, result.containsKey("ranks"));
        assertEquals(false, result.containsKey("config"));
        assertEquals(false, result.containsKey("moduleCatalog"));
        assertThrows(BusinessException.class, () -> service.getPublicHonors(10L));
        assertThrows(BusinessException.class,
                () -> service.getPublicPlayerStatsDetail(10L, null, null, null, null));
        assertThrows(BusinessException.class,
                () -> service.getPublicPlayerStatsDrillDown(10L, "batting", "avg", 1, 20, null, null, null, null));
        assertThrows(BusinessException.class,
                () -> service.getPublicSprays(10L, null, null, null, "BASEBALL"));
    }

    @Test
    @DisplayName("旧配置无 visibility：enabled=false 的模块在公开接口按隐藏返回 404")
    void legacyDisabledModulesAreNotPublic() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(7L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> modules = (List<Map<String, Object>>) config.get("modules");
        for (Map<String, Object> row : modules) {
            row.remove("visibility");
            if ("honors".equals(row.get("key")) || "playerStats".equals(row.get("key"))) {
                row.put("enabled", false);
            }
        }
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);

        assertThrows(BusinessException.class, () -> service.getPublicHonors(10L));
        assertThrows(BusinessException.class,
                () -> service.getPublicPlayerStatsDetail(10L, null, null, null, null));
        assertThrows(BusinessException.class,
                () -> service.getPublicPlayerStatsDrillDown(10L, "batting", "avg", 1, 20, null, null, null, null));
    }

    @Test
    @DisplayName("公开主页模块全部非公开：不下发 stats，球星卡只保留 score/grade")
    @SuppressWarnings("unchecked")
    void publicDashboardHidesStatsWhenNoStatsModulePublic() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(7L);
        player.setName("公开球员");
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        setModuleVisibility(config, "honors", "private");
        setModuleVisibility(config, "playerStats", "private");
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        Map<String, Object> stats = emptyStats();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(stats);
        Map<String, Object> overall = new LinkedHashMap<>();
        overall.put("score", 81);
        overall.put("grade", "B+");
        overall.put("role", "POSITION_PLAYER");
        overall.put("weights", Map.of("batting", 1));
        Map<String, Object> evaluation = new LinkedHashMap<>();
        evaluation.put("overall", overall);
        evaluation.put("cards", List.of(Map.of("domain", "batting")));
        when(evaluationService.buildScoped(10L, "BASEBALL", stats, null, List.of(), List.of(), "全租户生涯"))
                .thenReturn(evaluation);

        Map<String, Object> result = service.getPublicDashboard(10L, null, null, null, null);

        assertEquals(List.of(), result.get("publicModules"));
        assertEquals(false, result.containsKey("stats"));
        assertEquals(false, result.containsKey("performance"));
        assertEquals(false, result.containsKey("schedule"));
        assertEquals(false, result.containsKey("recentGames"));
        assertTrue(result.containsKey("teams"));
        Map<String, Object> eval = (Map<String, Object>) result.get("evaluation");
        Map<String, Object> cardOverall = (Map<String, Object>) eval.get("overall");
        assertEquals(81, cardOverall.get("score"));
        assertEquals("B+", cardOverall.get("grade"));
        assertEquals(false, cardOverall.containsKey("role"));
        assertEquals(false, cardOverall.containsKey("weights"));
        assertEquals(false, eval.containsKey("cards"));
    }

    @Test
    @DisplayName("公开个人荣誉：全面开放，未认领可读，跨租户 404")
    void publicHonorsOpenToAll() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        PlayerHonorsDto honors = new PlayerHonorsDto(10L, 1, 1, 0, List.of());
        when(eventHonorsService.playerHonors(10L, 1L)).thenReturn(honors);

        assertEquals(honors, service.getPublicHonors(10L));

        CurrentUserHolder.set(9L, 2L);
        BusinessException error = assertThrows(BusinessException.class, () -> service.getPublicHonors(10L));
        assertEquals(404, error.getCode());
    }

    @Test
    @DisplayName("未认领球员的账号访问驾驶舱返回 404")
    void unclaimedUserGets404() {
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(99L)).thenReturn(Optional.empty());

        assertThrows(BusinessException.class, () -> service.getDashboard(99L, null, null));
    }

    @Test
    @DisplayName("已认领但无代表球队时返回默认配置与空数据，展示守位优先个人设置")
    void claimedPlayerWithoutTeamsReturnsDefaults() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setName("林嘉豪");
        player.setPositionsList(List.of("1B"));
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        when(teamRepository.findAllById(any())).thenReturn(List.of());
        when(configService.getOrCreate(7L, 1L)).thenReturn(ClubhouseMetricCatalog.defaultConfig());
        Map<String, Object> emptyStats = new LinkedHashMap<>();
        emptyStats.put("batting", new LinkedHashMap<>());
        emptyStats.put("pitching", new LinkedHashMap<>());
        emptyStats.put("fielding", new LinkedHashMap<>());
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats);
        when(statsService.getPlayerGameLogForScope(10L, null, List.of(), 3, "BASEBALL", false)).thenReturn(List.of());

        Map<String, Object> result = service.getDashboard(7L, null, null);

        @SuppressWarnings("unchecked")
        Map<String, Object> playerView = (Map<String, Object>) result.get("player");
        assertEquals("林嘉豪", playerView.get("name"));
        // 未设置个人展示守位时回退名册守位
        assertEquals(List.of("1B"), playerView.get("positions"));
        assertTrue(((List<?>) result.get("teams")).isEmpty());
        assertNotNull(result.get("catalog"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> moduleCatalog = (List<Map<String, Object>>) result.get("moduleCatalog");
        assertEquals(11, moduleCatalog.size());
        assertEquals("ranks", moduleCatalog.get(0).get("key"));
        assertEquals("evaluation", moduleCatalog.get(1).get("key"));
        assertEquals("honors", moduleCatalog.get(2).get("key"));
        assertEquals("个人荣誉", moduleCatalog.get(2).get("label"));
        assertEquals("spray", moduleCatalog.get(3).get("key"));
        assertEquals("milestones", moduleCatalog.get(4).get("key"));
        assertEquals(1216, moduleCatalog.get(4).get("defaultWidth"));
        assertEquals(500, moduleCatalog.get(4).get("defaultHeight"));
        Map<String, Object> playerStatsModule = moduleCatalog.stream()
                .filter(row -> "playerStats".equals(row.get("key")))
                .findFirst()
                .orElseThrow();
        assertEquals("数据统计", playerStatsModule.get("label"));
        assertEquals(1216, playerStatsModule.get("defaultWidth"));
        assertEquals(720, playerStatsModule.get("defaultHeight"));
        assertEquals(11, ((List<?>) result.get("milestoneCatalog")).size());
        assertTrue(result.containsKey("evaluation"));
        assertTrue(!result.containsKey("milestones"));
        assertTrue(((List<?>) result.get("ranks")).isEmpty());
        @SuppressWarnings("unchecked")
        Map<String, Object> performance = (Map<String, Object>) result.get("performance");
        assertEquals(false, performance.get("available"));
        assertTrue(((List<?>) result.get("schedule")).isEmpty());

        // 本人设置展示守位后，优先于名册守位展示
        player.setProfilePositionsList(List.of("P", "C"));
        Map<String, Object> resultWithProfile = service.getDashboard(7L, null, null);
        @SuppressWarnings("unchecked")
        Map<String, Object> playerViewWithProfile = (Map<String, Object>) resultWithProfile.get("player");
        assertEquals(List.of("P", "C"), playerViewWithProfile.get("positions"));
    }

    @Test
    @DisplayName("默认范围为全部球队与生涯")
    void defaultScopeIsCareer() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        when(teamRepository.findAllById(any())).thenReturn(List.of());
        when(configService.getOrCreate(7L, 1L)).thenReturn(ClubhouseMetricCatalog.defaultConfig());
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats());

        Map<String, Object> result = service.getDashboard(7L, null, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertEquals("全部球队", scope.get("teamName"));
        assertNull(scope.get("eventId"));
        assertEquals("生涯", scope.get("eventName"));
        assertEquals("BASEBALL", scope.get("gameMode"));
        assertEquals(true, scope.get("teamAll"));
        assertEquals(true, scope.get("career"));
    }

    @Test
    @DisplayName("打击落点接口按当前范围返回分区计数与落点")
    void spraysFollowScope() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        when(statsService.getPlayerHitSprays(10L, 1L, 1L, List.of(11L), "BASEBALL"))
                .thenReturn(List.of(hitSpray(240d, 300d, "H1", "CF"), hitSpray(180d, 480d, "OUT_G", "SS")));

        Map<String, Object> result = service.getSprays(7L, 1L, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(1L, scope.get("teamId"));
        assertEquals(11L, scope.get("eventId"));
        @SuppressWarnings("unchecked")
        Map<String, Object> summary = (Map<String, Object>) result.get("summary");
        assertEquals(2, summary.get("balls"));
        assertEquals(1, summary.get("hits"));
        verify(statsService).getPlayerHitSprays(10L, 1L, 1L, List.of(11L), "BASEBALL");
    }

    @Test
    @DisplayName("非法球队与赛事回落到全部球队与生涯")
    void invalidTeamAndEventFallBackToDefaults() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats());

        Map<String, Object> result = service.getDashboard(7L, 999L, 999L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertEquals("全部球队", scope.get("teamName"));
        assertNull(scope.get("eventId"));
        assertEquals("生涯", scope.get("eventName"));
        assertEquals(true, scope.get("teamAll"));
        assertEquals(true, scope.get("career"));
    }

    @Test
    @DisplayName("只选赛事时球队仍为全部球队")
    void eventScopeKeepsAllTeams() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, null);

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertEquals("全部球队", scope.get("teamName"));
        assertEquals(11L, scope.get("eventId"));
        assertEquals("花城联赛", scope.get("eventName"));
        assertEquals(true, scope.get("teamAll"));
        assertEquals(false, scope.get("career"));
    }

    @Test
    @DisplayName("请求的运动类型优先于所选赛事")
    void requestGameModeOverridesEventGameMode() {
        stubSingleTeam("SOFTBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(11L, scope.get("eventId"));
        assertEquals("BASEBALL", scope.get("gameMode"));
    }

    @Test
    @DisplayName("未传运动类型时沿用所选赛事类型")
    void gameModeFallsBackToSelectedEvent() {
        stubSingleTeam("SOFTBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "SOFTBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, null, 11L);

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(11L, scope.get("eventId"));
        assertEquals("SOFTBALL", scope.get("gameMode"));
    }

    @Test
    @DisplayName("同时选择球队与赛事时统计按球队+赛事查询")
    void teamAndEventResolveTogether() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));

        Map<String, Object> result = service.getDashboard(7L, 1L, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(1L, scope.get("teamId"));
        assertEquals("广州猎豹", scope.get("teamName"));
        assertEquals(11L, scope.get("eventId"));
        assertEquals("花城联赛", scope.get("eventName"));
        assertEquals("BASEBALL", scope.get("gameMode"));
        assertEquals(false, scope.get("teamAll"));
        assertEquals(false, scope.get("career"));
        verify(statsService).getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL");
    }

    @Test
    @DisplayName("选中联盟时范围展开为该联盟全部赛事，评分对比池同步使用该赛事集合（GAP-3：排除 team_private 私人赛事）")
    void leagueScopeExpandsAllLeagueEvents() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of(
                eventSummary(11L, "冬季赛A", "BASEBALL", 21L, "花城联盟"),
                eventSummary(12L, "冬季赛B", "BASEBALL", 21L, "花城联盟"),
                eventSummary(13L, "其他联盟赛", "BASEBALL", 22L, "其他联盟")));
        Event privateLeagueEvent = leagueEvent(16L, "隐藏私人赛", "BASEBALL", 21L);
        privateLeagueEvent.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findByTenantIdAndLeagueIdInAndDeletedAtIsNull(1L, List.of(21L)))
                .thenReturn(List.of(
                        leagueEvent(11L, "冬季赛A", "BASEBALL", 21L),
                        leagueEvent(12L, "冬季赛B", "BASEBALL", 21L),
                        leagueEvent(14L, "联盟未参赛站", "BASEBALL", 21L),
                        leagueEvent(15L, "联盟垒球站", "SOFTBALL", 21L),
                        privateLeagueEvent));
        Map<String, Object> scopedStats = emptyStats();
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L, 12L, 14L), "BASEBALL"))
                .thenReturn(scopedStats);
        Map<String, Object> evaluation = Map.of("comparison", "花城联盟 · 全部赛事");
        when(evaluationService.buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(11L, 12L, 14L), List.of(), "花城联盟 · 全部赛事")).thenReturn(evaluation);
        when(gameRepository.findForTeamsAndStatuses(1L, List.of(1L), List.of("scheduled", "live")))
                .thenReturn(List.of(
                        upcomingGame(201L, 11L, 1L, 2L, "2999-05-01"),
                        upcomingGame(202L, 14L, 1L, 2L, "2999-05-02"),
                        upcomingGame(203L, 22L, 1L, 2L, "2999-05-03")));

        Map<String, Object> result = service.getDashboard(7L, null, 21L, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(21L, scope.get("leagueId"));
        assertEquals("花城联盟", scope.get("leagueName"));
        assertNull(scope.get("eventId"));
        assertEquals("全部赛事", scope.get("eventName"));
        assertEquals(3, scope.get("eventCount"));
        assertEquals(false, scope.get("leagueAll"));
        assertEquals(false, scope.get("career"));
        assertEquals(evaluation, result.get("evaluation"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> schedule = (List<Map<String, Object>>) result.get("schedule");
        assertEquals(List.of(201L, 202L), schedule.stream().map((row) -> row.get("gameId")).toList());
        verify(statsService).getPlayerStatsByScope(10L, null, List.of(11L, 12L, 14L), "BASEBALL");
        verify(statsService).getPlayerGameLogForScope(10L, null, List.of(11L, 12L, 14L), 3,
                "BASEBALL", false);
        verify(evaluationService).buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(11L, 12L, 14L), List.of(), "花城联盟 · 全部赛事");
    }

    @Test
    @DisplayName("联盟筛选下打击落点使用该联盟全部赛事（GAP-3：排除 team_private 私人赛事）")
    void leagueSpraysUseAllLeagueEvents() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of(
                eventSummary(11L, "冬季赛A", "BASEBALL", 21L, "花城联盟"),
                eventSummary(12L, "冬季赛B", "BASEBALL", 21L, "花城联盟")));
        Event privateLeagueEvent = leagueEvent(16L, "隐藏私人赛", "BASEBALL", 21L);
        privateLeagueEvent.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findByTenantIdAndLeagueIdInAndDeletedAtIsNull(1L, List.of(21L)))
                .thenReturn(List.of(
                        leagueEvent(11L, "冬季赛A", "BASEBALL", 21L),
                        leagueEvent(12L, "冬季赛B", "BASEBALL", 21L),
                        leagueEvent(14L, "联盟未参赛站", "BASEBALL", 21L),
                        privateLeagueEvent));
        when(statsService.getPlayerHitSprays(10L, 1L, null, List.of(11L, 12L, 14L), "BASEBALL"))
                .thenReturn(List.of(hitSpray(240d, 300d, "H1", "CF")));

        Map<String, Object> result = service.getSprays(7L, null, 21L, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(21L, scope.get("leagueId"));
        assertEquals(3, scope.get("eventCount"));
        verify(statsService).getPlayerHitSprays(10L, 1L, null, List.of(11L, 12L, 14L),
                "BASEBALL");
    }

    @Test
    @DisplayName("只选球队时统计覆盖该队全部赛事，评分对比池限制该队球员")
    void teamOnlyScopeUsesTeamPoolAndAllTeamEvents() {
        stubSingleTeam("BASEBALL");
        Map<String, Object> scopedStats = emptyStats();
        scopedStats.put("batting", Map.of("pa", 60));
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL", 21L, "花城联盟")));
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(), "BASEBALL"))
                .thenReturn(scopedStats);
        when(statsService.getBattingLeaders(isNull(), eq(List.of()), isNull(), eq(List.of(1L)), any(), any(),
                any(), any(), any(), eq("BASEBALL"), anyInt(), anyInt(), any(), any(), eq(false)))
                .thenReturn(PageResult.of(List.of(), 0L));
        Map<String, Object> evaluation = Map.of("comparison", "广州猎豹 · 生涯");
        when(evaluationService.buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(), List.of(1L), "广州猎豹 · 生涯")).thenReturn(evaluation);

        Map<String, Object> result = service.getDashboard(7L, 1L, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(1L, scope.get("teamId"));
        assertNull(scope.get("leagueId"));
        assertNull(scope.get("eventId"));
        assertEquals(0, scope.get("eventCount"));
        assertEquals(true, scope.get("career"));
        assertEquals(evaluation, result.get("evaluation"));
        verify(statsService).getPlayerStatsByScope(10L, 1L, List.of(), "BASEBALL");
        verify(evaluationService).buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(), List.of(1L), "广州猎豹 · 生涯");
    }

    @Test
    @DisplayName("只选赛事时统计只覆盖该赛事，评分对比池限制该赛事参赛球员")
    void eventOnlyScopeUsesEventPool() {
        stubSingleTeam("BASEBALL");
        Map<String, Object> scopedStats = emptyStats();
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL", 21L, "花城联盟")));
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL"))
                .thenReturn(scopedStats);
        Map<String, Object> evaluation = Map.of("comparison", "花城联赛");
        when(evaluationService.buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(11L), List.of(), "花城联赛")).thenReturn(evaluation);

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertNull(scope.get("leagueId"));
        assertEquals(11L, scope.get("eventId"));
        assertEquals(1, scope.get("eventCount"));
        assertEquals(false, scope.get("career"));
        assertEquals(evaluation, result.get("evaluation"));
        verify(statsService).getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL");
        verify(evaluationService).buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(11L), List.of(), "花城联赛");
    }

    @Test
    @DisplayName("评分与雷达使用当前球队/赛事范围和对应对比池")
    void evaluationUsesScopedStatsAndComparators() {
        stubSingleTeam("BASEBALL");
        Map<String, Object> scopedStats = emptyStats();
        scopedStats.put("batting", Map.of("pa", 60));
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL"))
                .thenReturn(scopedStats);
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        when(statsService.getBattingLeaders(isNull(), eq(List.of(11L)), isNull(), eq(List.of(1L)), any(), any(),
                any(), any(), any(), eq("BASEBALL"), anyInt(), anyInt(), any(), any(), eq(false)))
                .thenReturn(PageResult.of(List.of(), 0L));
        Map<String, Object> evaluation = Map.of("comparison", "广州猎豹 · 花城联赛");
        when(evaluationService.buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(11L), List.of(1L), "广州猎豹 · 花城联赛")).thenReturn(evaluation);

        Map<String, Object> result = service.getDashboard(7L, 1L, 11L, "BASEBALL");

        assertEquals(evaluation, result.get("evaluation"));
        verify(evaluationService).buildScoped(10L, "BASEBALL", scopedStats, "CF",
                List.of(11L), List.of(1L), "广州猎豹 · 花城联赛");
        verify(evaluationService, never()).build(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("所选赛事球员没有比赛记录时赛事回落到生涯，球队统计仍按球队")
    void unplayedEventFallsBackToCareer() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(), "BASEBALL")).thenReturn(emptyStats());

        Map<String, Object> result = service.getDashboard(7L, 1L, 12L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(1L, scope.get("teamId"));
        assertEquals("广州猎豹", scope.get("teamName"));
        assertNull(scope.get("eventId"));
        assertEquals("生涯", scope.get("eventName"));
        assertEquals(false, scope.get("teamAll"));
        assertEquals(true, scope.get("career"));
        verify(statsService).getPlayerStatsByScope(10L, 1L, List.of(), "BASEBALL");
    }

    @Test
    @DisplayName("所选球队在当前运动类型下没有赛事时回落到全部球队与生涯")
    void teamWithoutGameModeEventFallsBackToAllTeamsCareer() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStats(10L, "SOFTBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null)).thenReturn(List.of());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "垒球联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, 1L, null, "SOFTBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertEquals("全部球队", scope.get("teamName"));
        assertNull(scope.get("eventId"));
        assertEquals("生涯", scope.get("eventName"));
        assertEquals("SOFTBALL", scope.get("gameMode"));
        assertEquals(true, scope.get("teamAll"));
        assertEquals(true, scope.get("career"));
        verify(statsService).getPlayerStats(10L, "SOFTBALL");
        // 球队被丢弃后赛事下拉按全部球队口径重新取数
        verify(statsService).getPlayerEventSummaries(10L, null, null);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> events = (List<Map<String, Object>>) result.get("events");
        assertEquals(1, events.size());
        assertEquals(11L, events.get(0).get("id"));
    }

    @Test
    @DisplayName("所选球队在该运动类型下有比赛记录时保留球队，即便没有已确认赛事")
    void teamWithoutConfirmedEventKeptByPlayedGames() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(), "SOFTBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "垒球联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, 1L, null, "SOFTBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(1L, scope.get("teamId"));
        assertEquals("SOFTBALL", scope.get("gameMode"));
        assertEquals(true, scope.get("career"));
    }

    @Test
    @DisplayName("赛事下拉只保留当前运动类型的赛事")
    void dashboardFiltersEventsByGameMode() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(
                        eventSummary(11L, "花城联赛", "BASEBALL"),
                        eventSummary(12L, "垒球联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, null, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> events = (List<Map<String, Object>>) result.get("events");
        assertEquals(1, events.size());
        assertEquals(11L, events.get(0).get("id"));
        assertEquals(List.of("BASEBALL", "SOFTBALL"), result.get("gameModes"));
    }

    @Test
    @DisplayName("所选球队与赛事都不属于请求运动类型时一起回落到全部球队与生涯")
    void teamAndEventWithoutGameModeFallBackTogether() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStats(10L, "SOFTBALL")).thenReturn(emptyStats());

        Map<String, Object> result = service.getDashboard(7L, 1L, 11L, "SOFTBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertEquals("全部球队", scope.get("teamName"));
        assertNull(scope.get("eventId"));
        assertEquals("生涯", scope.get("eventName"));
        assertEquals("SOFTBALL", scope.get("gameMode"));
        assertEquals(true, scope.get("teamAll"));
        assertEquals(true, scope.get("career"));
    }

    @Test
    @DisplayName("所选球队在当前运动类型下有赛事时保留球队与赛事")
    void teamWithGameModeEventIsKept() {
        stubSingleTeam("SOFTBALL");
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(11L), "SOFTBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, 1L, 11L, "SOFTBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals(1L, scope.get("teamId"));
        assertEquals(11L, scope.get("eventId"));
        assertEquals("SOFTBALL", scope.get("gameMode"));
        assertEquals(false, scope.get("teamAll"));
        assertEquals(false, scope.get("career"));
    }

    @Test
    @DisplayName("非法球队回落到全部球队时赛事仍然生效")
    void invalidTeamKeepsValidEvent() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));

        Map<String, Object> result = service.getDashboard(7L, 999L, 11L, null);

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertNull(scope.get("teamId"));
        assertEquals("全部球队", scope.get("teamName"));
        assertEquals(11L, scope.get("eventId"));
        assertEquals("花城联赛", scope.get("eventName"));
        assertEquals(true, scope.get("teamAll"));
        assertEquals(false, scope.get("career"));
    }

    @Test
    @DisplayName("未知运动类型回落到所选赛事类型并用于统计查询")
    void unknownGameModeFallsBackToSelectedEvent() {
        stubSingleTeam("SOFTBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "SOFTBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "foo");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals("SOFTBALL", scope.get("gameMode"));
        verify(statsService).getPlayerStatsByScope(10L, null, List.of(11L), "SOFTBALL");
    }

    @Test
    @DisplayName("小写带空白的运动类型归一为 SOFTBALL 并用于统计查询")
    void lowercaseGameModeIsNormalized() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "SOFTBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "SOFTBALL")));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "  softball ");

        @SuppressWarnings("unchecked")
        Map<String, Object> scope = (Map<String, Object>) result.get("scope");
        assertEquals("SOFTBALL", scope.get("gameMode"));
        verify(statsService).getPlayerStatsByScope(10L, null, List.of(11L), "SOFTBALL");
    }

    @Test
    @DisplayName("驾驶舱返回赛事下拉数据，球队聚合为数组且最后一场为日期")
    void dashboardIncludesEventSummaries() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        PlayerEventSummaryDTO summary = new PlayerEventSummaryDTO();
        summary.setEventId(11L);
        summary.setEventName("花城联赛");
        summary.setStatus("ongoing");
        summary.setStartDate("2026-03-01");
        summary.setEndDate("2026-11-30");
        summary.setGameMode("BASEBALL");
        summary.setTeamIds("1,2");
        summary.setTeamNames("猎豹,蓝鸟");
        summary.setTeamIdList(List.of(1L, 2L));
        summary.setTeamNameList(List.of("猎豹", "蓝鸟"));
        summary.setLastGameday("2026-10-20 00:00:00");
        summary.setGameCount(18);
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of(summary));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> events = (List<Map<String, Object>>) result.get("events");
        assertEquals(1, events.size());
        assertEquals(11L, events.get(0).get("id"));
        assertEquals("花城联赛", events.get(0).get("name"));
        assertEquals(List.of(1L, 2L), events.get(0).get("teamIds"));
        assertEquals(List.of("猎豹", "蓝鸟"), events.get(0).get("teamNames"));
        assertEquals("2026-10-20", events.get(0).get("lastGameday"));
        assertEquals(18, events.get(0).get("gameCount"));
        assertEquals(List.of("BASEBALL"), result.get("gameModes"));
    }

    @Test
    @DisplayName("赛事下拉以球员有计入排行的比赛为准：球队已确认注册之外的历史赛事也保留")
    void dashboardKeepsPlayedEventsOutsideConfirmedTeams() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛"), eventSummary(99L, "旧赛事")));

        Map<String, Object> result = service.getDashboard(7L, null, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> events = (List<Map<String, Object>>) result.get("events");
        assertEquals(2, events.size());
        assertEquals(11L, events.get(0).get("id"));
        assertEquals(99L, events.get(1).get("id"));
    }

    @Test
    @DisplayName("选择球队时赛事下拉按该队比赛记录取数，并保留全部打过赛事")
    void dashboardKeepsPlayedEventsOfSelectedTeam() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛"), eventSummary(99L, "旧赛事")));

        Map<String, Object> result = service.getDashboard(7L, 1L, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> events = (List<Map<String, Object>>) result.get("events");
        assertEquals(2, events.size());
        assertEquals(11L, events.get(0).get("id"));
        assertEquals(99L, events.get(1).get("id"));
        verify(statsService).getPlayerEventSummaries(10L, 1L, null);
    }

    @Test
    @DisplayName("球队+生涯使用跨赛事排行榜，且不因 eventId 为空丢弃排名")
    void careerTeamRankUsesEventlessLeaderboard() {
        Scope scope = new Scope(1L, "广州猎豹", null, null, null, "生涯", List.of(), "BASEBALL");
        ClubhouseMetricCatalog.MetricDef def = ClubhouseMetricCatalog.find("batting.avg");
        List<Map<String, Object>> rows = List.of(
                Map.of("playerId", 11L, "avg", ".400"),
                Map.of("playerId", 10L, "avg", ".300"));
        when(statsService.getBattingLeaders(isNull(), any(), any(), eq(List.of(1L)), any(), any(),
                any(), any(), any(), eq("BASEBALL"), anyInt(), anyInt(), any(), any(), eq(false)))
                .thenReturn(PageResult.of(rows, rows.size()));

        Map<String, Object> rank = service.rankOne(10L, scope, def, "BASEBALL", true);

        assertEquals(2, rank.get("rank"));
        assertEquals(2, rank.get("total"));
        assertEquals(".300", rank.get("value"));
    }

    @Test
    @DisplayName("球队+赛事仍使用该赛事的同队排行榜")
    void teamEventRankStillUsesEventLeaderboard() {
        Scope scope = new Scope(1L, "广州猎豹", null, null, 11L, "花城联赛", List.of(11L), "BASEBALL");
        ClubhouseMetricCatalog.MetricDef def = ClubhouseMetricCatalog.find("batting.avg");
        List<Map<String, Object>> rows = List.of(Map.of("playerId", 10L, "avg", ".300"));
        when(statsService.getBattingLeaders(isNull(), eq(List.of(11L)), any(), eq(List.of(1L)), any(), any(),
                any(), any(), any(), eq("BASEBALL"), anyInt(), anyInt(), any(), any(), eq(false)))
                .thenReturn(PageResult.of(rows, rows.size()));

        Map<String, Object> rank = service.rankOne(10L, scope, def, "BASEBALL", true);

        assertEquals(1, rank.get("rank"));
        assertEquals(1, rank.get("total"));
        assertEquals(".300", rank.get("value"));
    }

    @Test
    @DisplayName("最近战报按球队与赛事过滤后取 3 场")
    void recentGamesFollowScope() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        PlayerGameLogEntryDTO log = gameLog(101L, 11L, 1L, "2026-10-20");
        when(statsService.getPlayerGameLogForScope(10L, 1L, List.of(11L), 3, "BASEBALL", false))
                .thenReturn(List.of(log));

        Map<String, Object> result = service.getDashboard(7L, 1L, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> recent = (List<Map<String, Object>>) result.get("recentGames");
        assertEquals(1, recent.size());
        assertEquals(101L, recent.get(0).get("gameId"));
        assertEquals(1L, recent.get(0).get("teamId"));
        assertEquals("广州猎豹", recent.get(0).get("teamName"));
        assertEquals("W", recent.get(0).get("result"));
        verify(statsService).getPlayerGameLogForScope(10L, 1L, List.of(11L), 3, "BASEBALL", false);
    }

    @Test
    @DisplayName("表现走势按范围取排行比赛，保留最近 12 场")
    void performanceFollowsScope() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL"))
                .thenReturn(battingScopeStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        when(statsService.getPlayerGameLogForScope(10L, null, List.of(11L), 30, "BASEBALL", true))
                .thenReturn(battingLogs(13));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> performance = (Map<String, Object>) result.get("performance");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> points = (List<Map<String, Object>>) performance.get("points");
        assertEquals(12, points.size());
        assertEquals("10-02", points.get(0).get("label"));
        assertEquals("10-13", points.get(11).get("label"));
        verify(statsService).getPlayerGameLogForScope(10L, null, List.of(11L), 30, "BASEBALL", true);
    }

    @Test
    @DisplayName("表现走势跳过无打击出场，不占用最近 12 场名额")
    void performanceSkipsGamesWithoutParticipation() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL"))
                .thenReturn(battingScopeStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        List<PlayerGameLogEntryDTO> logs = new ArrayList<>();
        logs.add(emptyBattingLog(113L, "2026-10-13"));
        logs.addAll(battingLogs(12));
        when(statsService.getPlayerGameLogForScope(10L, null, List.of(11L), 30, "BASEBALL", true))
                .thenReturn(logs);

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        Map<String, Object> performance = (Map<String, Object>) result.get("performance");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> points = (List<Map<String, Object>>) performance.get("points");
        // 最新一场未打击被跳过，仍应有 12 个有效点（若先按 12 场截断则只剩 11 个）
        assertEquals(12, points.size());
        assertEquals("10-02", points.get(0).get("label"));
        assertEquals("10-13", points.get(11).get("label"));
    }

    @Test
    @DisplayName("全部球队选赛事时赛程包含该赛事所有代表球队")
    void scheduleIncludesAllTeamsOfSelectedEvent() {
        stubTwoTeamsSameEvent();
        when(statsService.getPlayerStatsByScope(10L, null, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        when(gameRepository.findForTeamsAndStatuses(1L, List.of(1L, 2L), List.of("scheduled", "live")))
                .thenReturn(List.of(
                        upcomingGame(201L, 11L, 1L, 2L, "2999-05-01"),
                        upcomingGame(202L, 11L, 2L, 3L, "2999-05-02"),
                        upcomingGame(203L, 12L, 1L, 2L, "2999-05-03"),
                        upcomingGame(204L, 11L, 1L, 2L, "2000-05-03")));

        Map<String, Object> result = service.getDashboard(7L, null, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> schedule = (List<Map<String, Object>>) result.get("schedule");
        assertEquals(List.of(201L, 202L),
                schedule.stream().map(row -> row.get("gameId")).toList());
        assertEquals(2L, schedule.get(1).get("teamId"));
        assertEquals("海珠蓝鸟", schedule.get(1).get("teamName"));
        assertEquals(201L, ((Map<?, ?>) result.get("nextGame")).get("gameId"));
    }

    @Test
    @DisplayName("赛程只保留与当前运动类型一致的赛事")
    void scheduleExcludesOtherGameMode() {
        stubTeamsWithMixedGameModes();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats());
        when(gameRepository.findForTeamsAndStatuses(1L, List.of(1L, 2L), List.of("scheduled", "live")))
                .thenReturn(List.of(
                        upcomingGame(201L, 11L, 1L, 2L, "2999-05-01"),
                        upcomingGame(202L, 12L, 1L, 4L, "2999-05-02")));

        Map<String, Object> result = service.getDashboard(7L, null, null, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> schedule = (List<Map<String, Object>>) result.get("schedule");
        assertEquals(List.of(201L), schedule.stream().map(row -> row.get("gameId")).toList());
        assertEquals(201L, ((Map<?, ?>) result.get("nextGame")).get("gameId"));
    }

    @Test
    @DisplayName("选择球队时赛程只查该队比赛")
    void scheduleFiltersSelectedTeam() {
        stubTwoTeamsSameEvent();
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL")).thenReturn(emptyStats());
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        when(gameRepository.findForTeamsAndStatuses(1L, List.of(1L), List.of("scheduled", "live")))
                .thenReturn(List.of(upcomingGame(201L, 11L, 1L, 2L, "2999-05-01")));

        Map<String, Object> result = service.getDashboard(7L, 1L, 11L, "BASEBALL");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> schedule = (List<Map<String, Object>>) result.get("schedule");
        assertEquals(1, schedule.size());
        assertEquals(1L, schedule.get(0).get("teamId"));
        assertEquals("广州猎豹", schedule.get(0).get("teamName"));
        verify(gameRepository).findForTeamsAndStatuses(1L, List.of(1L), List.of("scheduled", "live"));
    }

    private PlayerGameLogEntryDTO gameLog(Long gameId, Long eventId, Long teamId, String gameday) {
        PlayerGameLogEntryDTO log = new PlayerGameLogEntryDTO();
        log.setGameId(gameId);
        log.setEventId(eventId);
        log.setGameday(gameday);
        log.setEventName("花城联赛");
        log.setHomeTeamId(1L);
        log.setAwayTeamId(2L);
        log.setHomeScore(5);
        log.setAwayScore(3);
        log.setTeamId(teamId);
        log.setTeamName("广州猎豹");
        log.setIsHome(true);
        log.setBatting(Map.of("ab", 3, "pa", 4, "avg", "0.333"));
        log.setPitching(new LinkedHashMap<>());
        log.setFielding(new LinkedHashMap<>());
        return log;
    }

    /** 按 SQL 返回顺序（新→旧）构造 count 场有打击数据的比赛，日期从 10-13 递减。 */
    private List<PlayerGameLogEntryDTO> battingLogs(int count) {
        List<PlayerGameLogEntryDTO> logs = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            int day = 13 - i;
            logs.add(gameLog(100L + day, 11L, 1L, String.format("2026-10-%02d", day)));
        }
        return logs;
    }

    /** 只上场未打击的比赛：ab/pa 均为 0，应被表现走势的参与口径过滤。 */
    private PlayerGameLogEntryDTO emptyBattingLog(Long gameId, String gameday) {
        PlayerGameLogEntryDTO log = gameLog(gameId, 11L, 1L, gameday);
        log.setBatting(Map.of("ab", 0, "pa", 0, "avg", "-"));
        return log;
    }

    private Game upcomingGame(Long gameId, Long eventId, Long homeTeamId, Long awayTeamId, String gameday) {
        Game game = new Game();
        game.setId(gameId);
        game.setEventId(eventId);
        game.setTenantId(1L);
        game.setHomeTeamId(homeTeamId);
        game.setAwayTeamId(awayTeamId);
        game.setGameday(gameday);
        game.setStatus("scheduled");
        return game;
    }

    @Test
    @DisplayName("公开主页全面开放：未认领与关闭分享均可访问，仅返回球星卡/个人信息/数据所需基础字段")
    void publicDashboardOpenToEveryoneAndMinimalView() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(null);
        player.setName("公开球员");
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        Map<String, Object> emptyStats = emptyStats();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(emptyStats);
        Map<String, Object> evaluation = new LinkedHashMap<>();
        evaluation.put("overall", Map.of("score", 80, "grade", "B+", "role", "POSITION_PLAYER"));
        evaluation.put("cards", List.of(Map.of("domain", "batting")));
        when(evaluationService.buildScoped(10L, "BASEBALL", emptyStats, null, List.of(), List.of(), "全租户生涯"))
                .thenReturn(evaluation);

        Map<String, Object> unclaimed = service.getPublicDashboard(10L, null, null, null, null);
        @SuppressWarnings("unchecked")
        Map<String, Object> unclaimedPlayer = (Map<String, Object>) unclaimed.get("player");
        assertEquals("公开球员", unclaimedPlayer.get("name"));
        assertEquals(false, unclaimedPlayer.get("claimed"));
        assertEquals(false, unclaimedPlayer.containsKey("userId"));
        assertEquals(false, unclaimedPlayer.containsKey("tenantId"));
        assertEquals(false, unclaimedPlayer.containsKey("contactPhone"));
        assertEquals(false, unclaimedPlayer.containsKey("contactEmail"));
        assertEquals(false, unclaimed.containsKey("config"));
        assertEquals(false, unclaimed.containsKey("moduleCatalog"));
        assertEquals(List.of("honors", "playerStats"), unclaimed.get("publicModules"));
        @SuppressWarnings("unchecked")
        Map<String, Object> unclaimedEval = (Map<String, Object>) unclaimed.get("evaluation");
        assertTrue(unclaimedEval.containsKey("overall"));
        assertEquals(false, unclaimedEval.containsKey("cards"));

        player.setUserId(7L);
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);
        Map<String, Object> claimed = service.getPublicDashboard(10L, null, null, null, null);
        @SuppressWarnings("unchecked")
        Map<String, Object> claimedPlayer = (Map<String, Object>) claimed.get("player");
        assertEquals(true, claimedPlayer.get("claimed"));
        assertEquals(false, claimed.containsKey("config"));
        assertEquals(false, claimed.containsKey("ranks"));
        assertEquals(false, claimed.containsKey("performance"));
        assertEquals(false, claimed.containsKey("schedule"));
        assertEquals(false, claimed.containsKey("recentGames"));
        assertEquals(List.of("honors", "playerStats"), claimed.get("publicModules"));

        assertThrows(BusinessException.class, () -> service.getPublicDashboard(99L, null, null, null, null));
        CurrentUserHolder.set(9L, 2L);
        assertThrows(BusinessException.class, () -> service.getPublicDashboard(10L, null, null, null, null));
    }

    @Test
    @DisplayName("超管目标访问：非超管传 playerId 返回 403 且不查询目标球员")
    void targetAccessRequiresSuperAdmin() {
        when(apiPermissionService.isSuperAdmin(99L)).thenReturn(false);

        BusinessException error = assertThrows(BusinessException.class,
                () -> service.getHonorsForTarget(99L, 10L));

        assertEquals(403, error.getCode());
        assertEquals("仅超级管理员可查看或编辑其他球员的主页", error.getMessage());
        verify(playerRepository, never()).findById(10L);
    }

    @Test
    @DisplayName("超管目标访问：可跨租户查看目标球员荣誉与里程碑，未认领按球员维配置")
    void superAdminTargetHonorsAndMilestones() {
        CurrentUserHolder.set(1L, 0L);
        Player target = new Player();
        target.setId(10L);
        target.setTenantId(2L);
        target.setUserId(null);
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(target));
        PlayerHonorsDto honors = new PlayerHonorsDto(10L, 1, 1, 0, List.of());
        when(eventHonorsService.playerHonors(10L, 2L)).thenReturn(honors);
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        when(configService.getOrCreateForPlayer(10L, 2L)).thenReturn(config);
        Map<String, Object> milestones = Map.of("available", true);
        when(milestoneService.build(10L, null, config)).thenAnswer(invocation -> {
            assertEquals(2L, CurrentUserHolder.getTenantId());
            return milestones;
        });

        assertEquals(honors, service.getHonorsForTarget(1L, 10L));
        assertEquals(milestones, service.getMilestonesForTarget(1L, 10L));
        assertEquals(0L, CurrentUserHolder.getTenantId());
        verify(playerRepository, never()).findFirstByUserIdAndTenantIdAndDeletedAtIsNull(any(), any());
    }

    @Test
    @DisplayName("超管目标访问：目标球员不存在或已软删返回 404")
    void superAdminTargetMissingOrDeletedReturns404() {
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        when(playerRepository.findById(404L)).thenReturn(Optional.empty());
        Player deleted = new Player();
        deleted.setId(10L);
        deleted.setDeletedAt(java.time.LocalDateTime.now());
        when(playerRepository.findById(10L)).thenReturn(Optional.of(deleted));

        BusinessException missing = assertThrows(BusinessException.class,
                () -> service.getHonorsForTarget(1L, 404L));
        BusinessException removed = assertThrows(BusinessException.class,
                () -> service.getHonorsForTarget(1L, 10L));

        assertEquals(404, missing.getCode());
        assertEquals("球员不存在", missing.getMessage());
        assertEquals(404, removed.getCode());
        assertEquals("球员不存在", removed.getMessage());
    }

    @Test
    @DisplayName("超管目标驾驶舱：仅按目标球员与球员维配置构建完整数据")
    @SuppressWarnings("unchecked")
    void superAdminTargetDashboardUsesTargetAndPlayerConfig() {
        CurrentUserHolder.set(1L, 0L);
        Player target = new Player();
        target.setId(10L);
        target.setTenantId(2L);
        target.setName("目标球员");
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(target));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        when(teamRepository.findAllById(any())).thenReturn(List.of());
        when(configService.getOrCreateForPlayer(10L, 2L)).thenReturn(ClubhouseMetricCatalog.defaultConfig());
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        Map<String, Object> stats = emptyStats();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenAnswer(invocation -> {
            assertEquals(2L, CurrentUserHolder.getTenantId());
            return stats;
        });
        when(statsService.getPlayerGameLogForScope(10L, null, List.of(), 3, "BASEBALL", false))
                .thenReturn(List.of());
        when(evaluationService.buildScoped(10L, "BASEBALL", stats, null, List.of(), List.of(), "全租户生涯"))
                .thenAnswer(invocation -> {
                    assertEquals(2L, CurrentUserHolder.getTenantId());
                    return Map.of("overall", Map.of("score", 80));
                });

        Map<String, Object> result = service.getDashboardForTarget(1L, 10L, null, null, null, "BASEBALL");

        assertEquals("目标球员", ((Map<String, Object>) result.get("player")).get("name"));
        assertNotNull(result.get("config"));
        assertNotNull(result.get("evaluation"));
        assertEquals(0L, CurrentUserHolder.getTenantId());
        verify(configService, never()).getOrCreate(any(), any());
    }

    @Test
    @DisplayName("公开主页：超管全局 token 跨租户可走公开预览，统计按目标球员租户执行并还原")
    @SuppressWarnings("unchecked")
    void publicDashboardSuperAdminCrossTenantUsesPlayerTenant() {
        CurrentUserHolder.set(1L, 0L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(2L);
        player.setUserId(20L);
        player.setName("跨租户球员");
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of());
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        when(configService.getOrCreate(20L, 2L)).thenReturn(config);
        Map<String, Object> stats = emptyStats();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenAnswer(invocation -> {
            assertEquals(2L, CurrentUserHolder.getTenantId());
            return stats;
        });
        Map<String, Object> evaluation = new LinkedHashMap<>();
        evaluation.put("overall", Map.of("score", 80));
        when(evaluationService.buildScoped(10L, "BASEBALL", stats, null, List.of(), List.of(), "全租户生涯"))
                .thenAnswer(invocation -> {
                    assertEquals(2L, CurrentUserHolder.getTenantId());
                    return evaluation;
                });

        Map<String, Object> result = service.getPublicDashboard(10L, null, null, null, null);

        assertEquals("跨租户球员", ((Map<String, Object>) result.get("player")).get("name"));
        assertTrue(((Map<String, Object>) result.get("evaluation")).containsKey("overall"));
        assertEquals(0L, CurrentUserHolder.getTenantId());
    }

    @Test
    @DisplayName("超管保存配置：已认领写主人用户维，未认领写球员维（含重置与分享）")
    void superAdminConfigRoutesByClaimState() {
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        Player claimed = new Player();
        claimed.setId(10L);
        claimed.setTenantId(2L);
        claimed.setUserId(20L);
        Player unclaimed = new Player();
        unclaimed.setId(11L);
        unclaimed.setTenantId(2L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(claimed));
        when(playerRepository.findById(11L)).thenReturn(Optional.of(unclaimed));
        Map<String, Object> body = Map.of("performance", Map.of("metricKey", "batting.avg", "viz", "line"));
        Map<String, Object> saved = Map.of("ok", true);
        when(configService.save(20L, 2L, body)).thenReturn(saved);
        when(configService.reset(20L, 2L)).thenReturn(saved);
        when(configService.saveShare(20L, 2L, true)).thenReturn(saved);
        when(configService.saveForPlayer(11L, 2L, 1L, body)).thenReturn(saved);
        when(configService.resetForPlayer(11L, 2L, 1L)).thenReturn(saved);
        when(configService.saveShareForPlayer(11L, 2L, 1L, true)).thenReturn(saved);

        assertEquals(saved, service.saveConfig(1L, 10L, body));
        assertEquals(saved, service.resetConfig(1L, 10L));
        assertEquals(saved, service.saveShare(1L, 10L, true));
        assertEquals(saved, service.saveConfig(1L, 11L, body));
        assertEquals(saved, service.resetConfig(1L, 11L));
        assertEquals(saved, service.saveShare(1L, 11L, true));

        verify(configService).save(20L, 2L, body);
        verify(configService).saveForPlayer(11L, 2L, 1L, body);
        verify(configService, never()).save(1L, 0L, body);
    }

    @Test
    @DisplayName("公开里程碑：仅公开可见时返回，仅自己/隐藏返回 404")
    void publicMilestonesRequiresPublicVisibility() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(7L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        config.put("share", Map.of("enabled", true));
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);

        assertThrows(BusinessException.class, () -> service.getPublicMilestones(10L));

        setModuleVisibility(config, "milestones", "public");
        Map<String, Object> milestones = Map.of("available", true);
        when(milestoneService.build(10L, null, config)).thenReturn(milestones);
        assertEquals(milestones, service.getPublicMilestones(10L));
    }

    @Test
    @DisplayName("公开里程碑：未认领球员读取球员维配置（模块关闭时 404）")
    void publicMilestonesUnclaimedUsesPlayerConfig() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(null);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> modules = (List<Map<String, Object>>) config.get("modules");
        modules.stream()
                .filter(row -> "milestones".equals(row.get("key")))
                .forEach(row -> row.put("enabled", false));
        when(configService.getOrCreateForPlayer(10L, 1L)).thenReturn(config);

        assertThrows(BusinessException.class, () -> service.getPublicMilestones(10L));

        verify(configService).getOrCreateForPlayer(10L, 1L);
        verify(configService, never()).getOrCreate(any(), any());
    }

    @Test
    @DisplayName("公开打击落点：模块关闭时不返回数据")
    void publicSpraysRequiresEnabledModule() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(7L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        config.put("share", Map.of("enabled", true));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> modules = (List<Map<String, Object>>) config.get("modules");
        modules.stream()
                .filter(row -> "spray".equals(row.get("key")))
                .forEach(row -> row.put("enabled", false));
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);

        assertThrows(BusinessException.class, () -> service.getPublicSprays(10L, 1L, null, 11L, "BASEBALL"));
    }

    @Test
    @DisplayName("公开打击落点：启用时只返回范围与落点，不下发配置")
    void publicSpraysDoNotExposeConfig() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setUserId(7L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        PlayerTeam entry = new PlayerTeam();
        entry.setTeamId(1L);
        entry.setCurrent(true);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of(entry));
        Team team = new Team();
        team.setId(1L);
        team.setName("广州猎豹");
        when(teamRepository.findAllById(any())).thenReturn(List.of(team));
        EventTeam registration = new EventTeam();
        registration.setEventId(11L);
        registration.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(1L))
                .thenReturn(List.of(registration));
        Event event = new Event();
        event.setId(11L);
        event.setTenantId(1L);
        event.setName("花城联赛");
        event.setStatus("ongoing");
        event.setStartDate("2026-03-01");
        event.setGameMode("BASEBALL");
        when(eventRepository.findAllById(any())).thenReturn(List.of(event));
        when(statsService.getStandings(11L, null, null, "BASEBALL", 1, 100))
                .thenReturn(PageResult.of(List.of(), 0L));
        Map<String, Object> config = ClubhouseMetricCatalog.defaultConfig();
        config.put("share", Map.of("enabled", true));
        setModuleVisibility(config, "spray", "public");
        when(configService.getOrCreate(7L, 1L)).thenReturn(config);
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        when(statsService.getPlayerHitSprays(10L, 1L, 1L, List.of(11L), "BASEBALL"))
                .thenReturn(List.of(hitSpray(240d, 300d, "H1", "CF")));

        Map<String, Object> result = service.getPublicSprays(10L, 1L, null, 11L, "BASEBALL");

        assertTrue(result.containsKey("scope"));
        assertTrue(result.containsKey("summary"));
        assertTrue(!result.containsKey("config"));
    }

    @Test
    @DisplayName("数据统计模块：按当前球队+赛事范围返回生涯合计、范围按赛季与范围比赛日志")
    void playerStatsDetailFollowsScope() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerEventSummaries(10L, 1L, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        Map<String, Object> scopedStats = emptyStats();
        when(statsService.getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL")).thenReturn(scopedStats);
        List<PlayerStatsByEventDTO> bySeason = List.of(new PlayerStatsByEventDTO());
        List<PlayerGameLogEntryDTO> logs = List.of(new PlayerGameLogEntryDTO());
        when(statsService.getPlayerStatsBySeasonByScope(10L, 1L, List.of(11L), "BASEBALL")).thenReturn(bySeason);
        when(statsService.getPlayerGameLogForScope(10L, 1L, List.of(11L), 30, "BASEBALL", false)).thenReturn(logs);

        Map<String, Object> result = service.getPlayerStatsDetail(7L, 1L, null, 11L, "BASEBALL");

        assertEquals(scopedStats, result.get("stats"));
        assertEquals(bySeason, result.get("bySeason"));
        assertEquals(logs, result.get("gameLog"));
        verify(statsService).getPlayerStatsByScope(10L, 1L, List.of(11L), "BASEBALL");
        verify(statsService).getPlayerStatsBySeasonByScope(10L, 1L, List.of(11L), "BASEBALL");
        verify(statsService).getPlayerGameLogForScope(10L, 1L, List.of(11L), 30, "BASEBALL", false);
    }

    @Test
    @DisplayName("数据统计钻取：按当前范围调用对应域的范围钻取，未知域返回 400")
    void playerStatsDrillDownRoutesByDomain() {
        stubSingleTeam("BASEBALL");
        when(statsService.getPlayerEventSummaries(10L, null, null))
                .thenReturn(List.of(eventSummary(11L, "花城联赛", "BASEBALL")));
        PageResult<Map<String, Object>> page = PageResult.of(List.of(Map.of("gameId", 101L)), 1L);
        when(statsService.drillDownBattingInScope(10L, "avg", 1, 20, null, List.of(11L), "BASEBALL"))
                .thenReturn(page);
        when(statsService.drillDownPitchingInScope(10L, "era", 1, 20, null, List.of(11L), "BASEBALL"))
                .thenReturn(page);
        when(statsService.drillDownFieldingInScope(10L, "tc", 1, 20, null, List.of(11L), "BASEBALL"))
                .thenReturn(page);

        assertEquals(page, service.getPlayerStatsDrillDown(7L, "batting", "avg", 1, 20, null, null, 11L, "BASEBALL"));
        assertEquals(page, service.getPlayerStatsDrillDown(7L, "pitching", "era", 1, 20, null, null, 11L, "BASEBALL"));
        assertEquals(page, service.getPlayerStatsDrillDown(7L, "fielding", "tc", 1, 20, null, null, 11L, "BASEBALL"));
        BusinessException error = assertThrows(BusinessException.class,
                () -> service.getPlayerStatsDrillDown(7L, "unknown", "avg", 1, 20, null, null, 11L, "BASEBALL"));
        assertEquals(400, error.getCode());
        verify(statsService).drillDownBattingInScope(10L, "avg", 1, 20, null, List.of(11L), "BASEBALL");
        verify(statsService).drillDownPitchingInScope(10L, "era", 1, 20, null, List.of(11L), "BASEBALL");
        verify(statsService).drillDownFieldingInScope(10L, "tc", 1, 20, null, List.of(11L), "BASEBALL");
    }

    @Test
    @DisplayName("公开数据统计：全面开放，未认领/关闭分享均可读取，跨租户 404")
    void publicPlayerStatsOpenToAll() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L)).thenReturn(List.of());
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        Map<String, Object> empty = emptyStats();
        when(statsService.getPlayerStats(10L, "BASEBALL")).thenReturn(empty);
        when(statsService.getPlayerStatsBySeasonByScope(10L, null, List.of(), "BASEBALL")).thenReturn(List.of());
        when(statsService.getPlayerGameLogForScope(10L, null, List.of(), 30, "BASEBALL", false)).thenReturn(List.of());

        Map<String, Object> result = service.getPublicPlayerStatsDetail(10L, null, null, null, null);

        assertEquals(empty, result.get("stats"));
        assertTrue(result.containsKey("bySeason"));
        assertTrue(result.containsKey("gameLog"));

        CurrentUserHolder.set(9L, 2L);
        assertThrows(BusinessException.class,
                () -> service.getPublicPlayerStatsDetail(10L, null, null, null, null));
    }

    @Test
    @DisplayName("公开数据统计钻取：全面开放，未认领也可按范围转发")
    void publicPlayerStatsDrillDownOpenToAll() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findById(10L)).thenReturn(Optional.of(player));
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L)).thenReturn(List.of());
        when(statsService.getPlayerEventSummaries(10L, null, null)).thenReturn(List.of());
        PageResult<Map<String, Object>> page = PageResult.of(List.of(Map.of("gameId", 101L)), 1L);
        when(statsService.drillDownBattingInScope(10L, "avg", 1, 20, null, List.of(), "BASEBALL"))
                .thenReturn(page);

        assertEquals(page, service.getPublicPlayerStatsDrillDown(
                10L, "batting", "avg", 1, 20, null, null, null, null));
    }

    // ------------------------------------------------------------------ confirmedEvents/buildTeams：私人赛事过滤（任务 #73 M1）

    @Test
    @DisplayName("公开主页球队赛事：方案 A 补登的私人赛事被过滤——guest 主页不下发私人赛事（M1）")
    @SuppressWarnings("unchecked")
    void confirmedEvents_filtersOutTeamPrivateEvents() throws Exception {
        EventTeam privateReg = new EventTeam();
        privateReg.setEventId(12L);
        privateReg.setStatus(EventTeam.STATUS_CONFIRMED);
        EventTeam officialReg = new EventTeam();
        officialReg.setEventId(11L);
        officialReg.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(100L))
                .thenReturn(List.of(privateReg, officialReg));
        Event official = new Event();
        official.setId(11L);
        official.setTenantId(1L);
        official.setName("花城联赛");
        official.setStatus("ongoing");
        official.setStartDate("2026-03-01");
        official.setGameMode("BASEBALL");
        Event privateEvent = new Event();
        privateEvent.setId(12L);
        privateEvent.setTenantId(1L);
        privateEvent.setName("海珠蓝鸟私人赛");
        privateEvent.setStatus("ongoing");
        privateEvent.setStartDate("2026-03-02");
        privateEvent.setGameMode("BASEBALL");
        privateEvent.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        privateEvent.setOwnerTeamId(200L);
        when(eventRepository.findAllById(any())).thenReturn(List.of(privateEvent, official));

        Method m = ClubhouseService.class.getDeclaredMethod("confirmedEvents", Long.class, Long.class);
        m.setAccessible(true);
        List<Event> out = (List<Event>) m.invoke(service, 100L, 1L);

        assertEquals(1, out.size());
        assertEquals(11L, out.get(0).getId());
        assertTrue(out.stream().noneMatch(e -> Event.SCOPE_TEAM_PRIVATE.equals(e.getEventScope())));
    }

    @Test
    @DisplayName("公开主页球队聚合：私人赛事不进 events/primaryEventName，standing 仅按官方赛事查询（M1）")
    @SuppressWarnings("unchecked")
    void buildTeams_privateEventNotInPayloadAndStandingOnlyForOfficial() throws Exception {
        PlayerTeam entry = new PlayerTeam();
        entry.setTeamId(100L);
        entry.setNumber("7");
        Team team = new Team();
        team.setId(100L);
        team.setName("海珠蓝鸟");
        when(teamRepository.findAllById(any())).thenReturn(List.of(team));
        EventTeam privateReg = new EventTeam();
        privateReg.setEventId(12L);
        privateReg.setStatus(EventTeam.STATUS_CONFIRMED);
        EventTeam officialReg = new EventTeam();
        officialReg.setEventId(11L);
        officialReg.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(100L))
                .thenReturn(List.of(privateReg, officialReg));
        Event official = new Event();
        official.setId(11L);
        official.setTenantId(1L);
        official.setName("花城联赛");
        official.setStatus("ongoing");
        official.setStartDate("2026-03-01");
        official.setGameMode("BASEBALL");
        Event privateEvent = new Event();
        privateEvent.setId(12L);
        privateEvent.setTenantId(1L);
        privateEvent.setName("海珠蓝鸟私人赛");
        privateEvent.setStatus("ongoing");
        privateEvent.setStartDate("2026-03-02");
        privateEvent.setGameMode("BASEBALL");
        privateEvent.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findAllById(any())).thenReturn(List.of(privateEvent, official));
        when(statsService.getStandings(11L, null, null, "BASEBALL", 1, 100))
                .thenReturn(PageResult.of(List.of(), 0L));

        Method m = ClubhouseService.class.getDeclaredMethod("buildTeams", List.class, Long.class);
        m.setAccessible(true);
        List<Map<String, Object>> rows = (List<Map<String, Object>>) m.invoke(service, List.of(entry), 1L);

        assertEquals(1, rows.size());
        Map<String, Object> row = rows.get(0);
        assertEquals(1, ((List<?>) row.get("events")).size());
        assertEquals("花城联赛", row.get("primaryEventName"));
        verify(statsService).getStandings(11L, null, null, "BASEBALL", 1, 100);
        // M1 连带：primary 不可能命中私人赛事 → 私人赛事 never 触发 standings 查询
        verifyNoMoreInteractions(statsService);
    }

    private void stubTwoTeamsSameEvent() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        PlayerTeam first = new PlayerTeam();
        first.setTeamId(1L);
        first.setCurrent(true);
        PlayerTeam second = new PlayerTeam();
        second.setTeamId(2L);
        second.setCurrent(true);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of(first, second));
        Team team1 = new Team();
        team1.setId(1L);
        team1.setName("广州猎豹");
        Team team2 = new Team();
        team2.setId(2L);
        team2.setName("海珠蓝鸟");
        when(teamRepository.findAllById(any())).thenReturn(List.of(team1, team2));
        EventTeam firstRegistration = new EventTeam();
        firstRegistration.setEventId(11L);
        firstRegistration.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(1L))
                .thenReturn(List.of(firstRegistration));
        EventTeam secondRegistration = new EventTeam();
        secondRegistration.setEventId(11L);
        secondRegistration.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(2L))
                .thenReturn(List.of(secondRegistration));
        Event event = new Event();
        event.setId(11L);
        event.setTenantId(1L);
        event.setName("花城联赛");
        event.setStatus("ongoing");
        event.setStartDate("2026-03-01");
        event.setGameMode("BASEBALL");
        when(eventRepository.findAllById(any())).thenReturn(List.of(event));
        when(statsService.getStandings(11L, null, null, "BASEBALL", 1, 100))
                .thenReturn(PageResult.of(List.of(), 0L));
        when(configService.getOrCreate(7L, 1L)).thenReturn(ClubhouseMetricCatalog.defaultConfig());
    }

    /** 同一球员两支代表球队：赛事 11 为棒球，赛事 12 只有垒球，用于赛程运动类型过滤。 */
    private void stubTeamsWithMixedGameModes() {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        PlayerTeam first = new PlayerTeam();
        first.setTeamId(1L);
        first.setCurrent(true);
        PlayerTeam second = new PlayerTeam();
        second.setTeamId(2L);
        second.setCurrent(true);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of(first, second));
        Team team1 = new Team();
        team1.setId(1L);
        team1.setName("广州猎豹");
        Team team2 = new Team();
        team2.setId(2L);
        team2.setName("海珠蓝鸟");
        when(teamRepository.findAllById(any())).thenReturn(List.of(team1, team2));
        EventTeam baseballRegistration = new EventTeam();
        baseballRegistration.setEventId(11L);
        baseballRegistration.setStatus(EventTeam.STATUS_CONFIRMED);
        EventTeam softballRegistration = new EventTeam();
        softballRegistration.setEventId(12L);
        softballRegistration.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(1L))
                .thenReturn(List.of(softballRegistration, baseballRegistration));
        EventTeam blueBirdsRegistration = new EventTeam();
        blueBirdsRegistration.setEventId(11L);
        blueBirdsRegistration.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(2L))
                .thenReturn(List.of(blueBirdsRegistration));
        Event baseball = new Event();
        baseball.setId(11L);
        baseball.setTenantId(1L);
        baseball.setName("花城联赛");
        baseball.setStatus("ongoing");
        baseball.setStartDate("2026-03-01");
        baseball.setGameMode("BASEBALL");
        Event softball = new Event();
        softball.setId(12L);
        softball.setTenantId(1L);
        softball.setName("垒球联赛");
        softball.setStatus("ended");
        softball.setStartDate("2026-04-01");
        softball.setGameMode("SOFTBALL");
        when(eventRepository.findAllById(any())).thenReturn(List.of(baseball, softball));
        when(statsService.getStandings(11L, null, null, "BASEBALL", 1, 100))
                .thenReturn(PageResult.of(List.of(), 0L));
        when(configService.getOrCreate(7L, 1L)).thenReturn(ClubhouseMetricCatalog.defaultConfig());
    }

    private static void setModuleVisibility(Map<String, Object> config, String key, String visibility) {
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> modules = (List<Map<String, Object>>) config.get("modules");
        modules.stream()
                .filter(row -> key.equals(row.get("key")))
                .forEach(row -> {
                    row.put("visibility", visibility);
                    row.put("enabled", !"hidden".equals(visibility));
                });
    }

    private PlayerEventSummaryDTO eventSummary(Long eventId, String eventName) {
        return eventSummary(eventId, eventName, "BASEBALL");
    }

    private HitSprayPointRow hitSpray(Double x, Double y, String resultCode, String zone) {
        HitSprayPointRow row = new HitSprayPointRow();
        row.setSprayX(BigDecimal.valueOf(x));
        row.setSprayY(BigDecimal.valueOf(y));
        row.setResultCode(resultCode);
        row.setSprayZone(zone);
        row.setGameId(1L);
        return row;
    }
    private Event leagueEvent(Long eventId, String eventName, String gameMode, Long leagueId) {
        Event event = new Event();
        event.setId(eventId);
        event.setTenantId(1L);
        event.setName(eventName);
        event.setStatus("ongoing");
        event.setStartDate("2026-01-01");
        event.setGameMode(gameMode);
        event.setLeagueId(leagueId);
        return event;
    }

    private PlayerEventSummaryDTO eventSummary(Long eventId, String eventName, String gameMode) {
        return eventSummary(eventId, eventName, gameMode, null, null);
    }

    private PlayerEventSummaryDTO eventSummary(Long eventId, String eventName, String gameMode,
            Long leagueId, String leagueName) {
        PlayerEventSummaryDTO summary = new PlayerEventSummaryDTO();
        summary.setEventId(eventId);
        summary.setEventName(eventName);
        summary.setGameMode(gameMode);
        summary.setLeagueId(leagueId);
        summary.setLeagueName(leagueName);
        summary.setTeamIds("1");
        summary.setTeamNames("广州猎豹");
        summary.setTeamIdList(List.of(1L));
        summary.setTeamNameList(List.of("广州猎豹"));
        summary.setLastGameday("2026-10-20");
        summary.setGameCount(1);
        return summary;
    }

    private void stubSingleTeam(String eventGameMode) {
        CurrentUserHolder.set(7L, 1L);
        Player player = new Player();
        player.setId(10L);
        player.setTenantId(1L);
        player.setPositions("[\"CF\",\"RF\"]");
        when(playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(7L, 1L))
                .thenReturn(Optional.of(player));
        PlayerTeam entry = new PlayerTeam();
        entry.setTeamId(1L);
        entry.setCurrent(true);
        when(playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(10L))
                .thenReturn(List.of(entry));
        Team team = new Team();
        team.setId(1L);
        team.setName("广州猎豹");
        when(teamRepository.findAllById(any())).thenReturn(List.of(team));
        EventTeam registration = new EventTeam();
        registration.setEventId(11L);
        registration.setStatus(EventTeam.STATUS_CONFIRMED);
        when(eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(1L))
                .thenReturn(List.of(registration));
        Event event = new Event();
        event.setId(11L);
        event.setTenantId(1L);
        event.setName("花城联赛");
        event.setStatus("ongoing");
        event.setStartDate("2026-03-01");
        event.setGameMode(eventGameMode);
        when(eventRepository.findAllById(any())).thenReturn(List.of(event));
        when(statsService.getStandings(11L, null, null, eventGameMode, 1, 100))
                .thenReturn(PageResult.of(List.of(), 0L));
        lenient().when(configService.getOrCreate(7L, 1L)).thenReturn(ClubhouseMetricCatalog.defaultConfig());
    }

    private Map<String, Object> emptyStats() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("batting", new LinkedHashMap<>());
        out.put("pitching", new LinkedHashMap<>());
        out.put("fielding", new LinkedHashMap<>());
        return out;
    }

    private Map<String, Object> battingScopeStats() {
        Map<String, Object> out = emptyStats();
        out.put("batting", Map.of("ab", 3, "pa", 4, "avg", "0.333"));
        return out;
    }
}
