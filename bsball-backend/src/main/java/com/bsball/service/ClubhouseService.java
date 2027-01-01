package com.bsball.service;

import com.bsball.common.PageResult;
import com.bsball.common.json.PositionsJsonUtil;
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
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 个人驾驶舱数据聚合（模块化布局 v3-modular）。
 * <p>数据范围：顶部数据按所选球队/联盟/赛事集合（未选则全部赛事）聚合；队内排名必须落到
 * 「代表球队 + 赛事集合」；表现、战报与赛程按所选球队/联盟/赛事集合过滤，且只取当前运动类型。
 * 服务端只接受白名单指标与模块。</p>
 */
@Service
@RequiredArgsConstructor
public class ClubhouseService {
    private static final String DEFAULT_GAME_MODE = "BASEBALL";
    private static final int RANK_PAGE_SIZE = 100;
    private static final int MAX_PERFORMANCE_POINTS = 12;
    /** 表现走势取数窗口：先按范围取该场数，再按打击/投球参与口径过滤，最后保留最近 12 场。 */
    private static final int PERFORMANCE_LOG_WINDOW = 30;
    private static final int MAX_SCHEDULE = 6;
    private static final int MAX_RECENT = 3;
    private static final int PLAYER_STATS_GAME_LOG_LIMIT = 30;
    private static final List<String> UPCOMING_STATUSES = List.of("scheduled", "live");

    private final PlayerRepository playerRepository;
    private final PlayerTeamRepository playerTeamRepository;
    private final TeamRepository teamRepository;
    private final EventRepository eventRepository;
    private final EventTeamRepository eventTeamRepository;
    private final GameRepository gameRepository;
    private final StatsService statsService;
    private final ClubhouseEvaluationService evaluationService;
    private final ClubhouseMilestoneService milestoneService;
    private final EventHonorsService eventHonorsService;
    private final UserClubhouseConfigService configService;
    private final ApiPermissionService apiPermissionService;

    public Map<String, Object> getDashboard(Long userId, Long teamId, Long eventId) {
        return getDashboard(userId, teamId, eventId, null);
    }

    public Map<String, Object> getDashboard(Long userId, Long teamId, Long eventId, String requestedGameMode) {
        return getDashboard(userId, teamId, null, eventId, requestedGameMode);
    }

    /**
     * 驾驶舱首屏聚合。
     *
     * @param userId      当前登录用户
     * @param teamId      代表球队；为空表示全部球队
     * @param leagueId    联盟；为空表示不限联盟，选中后范围是该联盟在当前租户、当前运动类型下的全部赛事
     * @param eventId     赛事；为空表示当前联盟全部赛事（未选联盟时为生涯）
     * @param requestedGameMode 运动类型；为空时取所选赛事，再回落到棒球
     */
    public Map<String, Object> getDashboard(Long userId, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        return dashboardFor(resolveAccessiblePlayer(userId, null), userId, teamId, leagueId, eventId,
                requestedGameMode);
    }

    /** 超管查看指定球员的完整驾驶舱（仅系统超管可传 targetPlayerId）。 */
    public Map<String, Object> getDashboardForTarget(Long operatorUserId, Long targetPlayerId, Long teamId,
            Long leagueId, Long eventId, String requestedGameMode) {
        Player target = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        return withTenantContext(target.getTenantId(), () -> dashboardFor(target, target.getUserId(),
                teamId, leagueId, eventId, requestedGameMode));
    }

    private Map<String, Object> dashboardFor(Player player, Long ownerUserId, Long teamId, Long leagueId,
            Long eventId, String requestedGameMode) {
        return buildDashboard(player, ownerUserId, null, null, teamId, leagueId, eventId, requestedGameMode);
    }

    private Map<String, Object> buildDashboard(Player player, Long ownerUserId,
            Map<String, Object> configOverride, Set<String> modulesToBuild, Long teamId, Long leagueId,
            Long eventId, String requestedGameMode) {
        Long tenantId = player.getTenantId();
        List<PlayerTeam> entries = currentEntries(player.getId());
        List<Map<String, Object>> teams = buildTeams(entries, tenantId);
        Map<String, Object> requestedTeam = findTeam(teams, teamId);
        List<PlayerEventSummaryDTO> playedSummaries =
                statsService.getPlayerEventSummaries(player.getId(), teamIdOf(requestedTeam), null);
        Scope scope = resolveScope(tenantId, requestedTeam, playedSummaries, leagueId, eventId,
                requestedGameMode);
        if (requestedTeam != null && scope.teamId() == null) {
            // 所选球队在当前运动类型下既无已确认赛事也无比赛记录：与球队选项同口径回落到全部球队
            playedSummaries = statsService.getPlayerEventSummaries(player.getId(), null, null);
        }
        Map<String, Object> config = configOverride != null
                ? configOverride
                : configFor(player, ownerUserId);
        String gameMode = scope.gameMode();
        Map<String, Object> stats = loadStats(player.getId(), scope.teamId(), scope.eventIds(), gameMode);
        boolean battingAvailable = hasBatting(stats);
        boolean pitchingAvailable = hasPitching(stats);
        List<Long> evaluationTeamIds = scope.teamId() == null ? List.of() : List.of(scope.teamId());

        boolean buildAll = modulesToBuild == null;
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("player", playerView(player, entries));
        out.put("teams", teams);
        out.put("scope", scopeView(scope));
        out.put("events", eventViews(eventSummariesOf(playedSummaries, gameMode)));
        out.put("gameModes", availableGameModes(teams, playedSummaries));
        out.put("config", config);
        out.put("stats", stats);
        out.put("catalog", ClubhouseMetricCatalog.catalog(battingAvailable, pitchingAvailable));
        out.put("moduleCatalog", ClubhouseModuleCatalog.catalog());
        out.put("milestoneCatalog", ClubhouseMilestoneCatalog.catalog());
        if (buildAll || modulesToBuild.contains("performance")) {
            out.put("performance", performance(player.getId(), scope, config, stats, gameMode));
        }
        if (buildAll || (modulesToBuild.contains("ranks") && scope.teamId() != null)) {
            out.put("ranks",
                    ranks(player.getId(), scope, config, battingAvailable, pitchingAvailable, gameMode));
        }
        if (buildAll || modulesToBuild.contains("evaluation")) {
            out.put("evaluation", evaluationService.buildScoped(
                    player.getId(), gameMode, stats, firstPosition(player),
                    scope.eventIds(), evaluationTeamIds, comparisonLabel(scope)));
        }
        if (buildAll || modulesToBuild.contains("schedule")) {
            List<Map<String, Object>> schedule = schedule(tenantId, teams, scope.teamId(), scope.eventIds(),
                    gameMode);
            out.put("nextGame", schedule.isEmpty() ? null : schedule.get(0));
            out.put("schedule", schedule);
        }
        if (buildAll || modulesToBuild.contains("recentGames")) {
            out.put("recentGames", recentGames(player, scope.teamId(), scope.eventIds(), gameMode));
        }
        return out;
    }

    /** 生涯里程碑按需加载；与顶部赛事/球队范围无关，也不参与驾驶舱首屏聚合。 */
    public Map<String, Object> getMilestones(Long userId) {
        return milestonesFor(resolveAccessiblePlayer(userId, null), userId);
    }

    /** 超管查看指定球员的生涯里程碑。 */
    public Map<String, Object> getMilestonesForTarget(Long operatorUserId, Long targetPlayerId) {
        Player target = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        return withTenantContext(target.getTenantId(),
                () -> milestonesFor(target, target.getUserId()));
    }

    private Map<String, Object> milestonesFor(Player player, Long ownerUserId) {
        return milestoneService.build(player.getId(), null, configFor(player, ownerUserId));
    }

    /** 个人荣誉按需加载：全租户生涯已结束赛事的最佳阵容与个人奖项，不随顶部范围筛选变化。 */
    public PlayerHonorsDto getHonors(Long userId) {
        return honorsFor(resolveAccessiblePlayer(userId, null));
    }

    /** 超管查看指定球员的生涯荣誉。 */
    public PlayerHonorsDto getHonorsForTarget(Long operatorUserId, Long targetPlayerId) {
        return honorsFor(resolveAccessiblePlayer(operatorUserId, targetPlayerId));
    }

    private PlayerHonorsDto honorsFor(Player player) {
        return eventHonorsService.playerHonors(player.getId(), player.getTenantId());
    }

    /** 公开个人主页个人荣誉：仅 honors 模块公开可见时返回。 */
    public PlayerHonorsDto getPublicHonors(Long playerId) {
        Player player = resolvePublicPlayer(playerId);
        return withTenantContext(player.getTenantId(), () -> {
            requirePublicModule(loadConfig(player), "honors");
            return honorsFor(player);
        });
    }

    public Map<String, Object> getSprays(Long userId, Long teamId, Long eventId, String requestedGameMode) {
        return getSprays(userId, teamId, null, eventId, requestedGameMode);
    }

    /** 打击落点按需加载：跟随顶部球队/联盟/赛事/运动类型范围，模块隐藏时零请求。 */
    public Map<String, Object> getSprays(Long userId, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        return buildSprays(resolveAccessiblePlayer(userId, null), teamId, leagueId, eventId, requestedGameMode);
    }

    /** 超管查看指定球员的打击落点（范围同顶部筛选）。 */
    public Map<String, Object> getSpraysForTarget(Long operatorUserId, Long targetPlayerId, Long teamId,
            Long leagueId, Long eventId, String requestedGameMode) {
        Player target = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        return withTenantContext(target.getTenantId(),
                () -> buildSprays(target, teamId, leagueId, eventId, requestedGameMode));
    }

    private Map<String, Object> buildSprays(Player player, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        Long tenantId = player.getTenantId();
        List<PlayerTeam> entries = currentEntries(player.getId());
        List<Map<String, Object>> teams = buildTeams(entries, tenantId);
        Map<String, Object> requestedTeam = findTeam(teams, teamId);
        List<PlayerEventSummaryDTO> playedSummaries =
                statsService.getPlayerEventSummaries(player.getId(), teamIdOf(requestedTeam), null);
        Scope scope = resolveScope(tenantId, requestedTeam, playedSummaries, leagueId, eventId,
                requestedGameMode);
        List<HitSprayPointRow> sprays = statsService.getPlayerHitSprays(
                player.getId(), tenantId, scope.teamId(), scope.eventIds(), scope.gameMode());
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("scope", scopeView(scope));
        out.putAll(ClubhouseSprayReport.build(sprays));
        return out;
    }

    /**
     * 公开主页聚合（全面开放）：按球员 ID 取数，不依赖当前登录用户，任意球员（含未认领）均可查看；
     * 球员不存在/已删除或跨租户时 404。非本人只返回球星卡（evaluation.overall）、个人信息与数据统计模块
     * 所需基础字段，不下发其他模块数据与主人配置。
     */
    public Map<String, Object> getPublicDashboard(Long playerId, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        Player player = resolvePublicPlayer(playerId);
        return withTenantContext(player.getTenantId(), () -> {
            Map<String, Object> config = loadConfig(player);
            Set<String> publicKeys = publicModuleKeys(config);
            Set<String> modulesToBuild = new LinkedHashSet<>(publicKeys);
            // 球星卡始终需要 evaluation.overall；模块是否公开由 publicDashboardView 控制
            modulesToBuild.add("evaluation");
            Map<String, Object> dashboard = buildDashboard(player, null, config,
                    modulesToBuild, teamId, leagueId, eventId, requestedGameMode);
            return publicDashboardView(dashboard, publicKeys);
        });
    }

    /** 公开生涯里程碑：仅 milestones 模块公开可见时返回（未认领球员读球员维配置，无则默认）。 */
    public Map<String, Object> getPublicMilestones(Long playerId) {
        Player player = resolvePublicPlayer(playerId);
        return withTenantContext(player.getTenantId(), () -> {
            Map<String, Object> config = loadConfig(player);
            requirePublicModule(config, "milestones");
            return milestoneService.build(player.getId(), null, config);
        });
    }

    /** 公开打击落点：仅 spray 模块公开可见时返回（未认领球员读球员维配置，无则默认）。 */
    public Map<String, Object> getPublicSprays(Long playerId, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        Player player = resolvePublicPlayer(playerId);
        return withTenantContext(player.getTenantId(), () -> {
            Map<String, Object> config = loadConfig(player);
            requirePublicModule(config, "spray");
            return buildSprays(player, teamId, leagueId, eventId, requestedGameMode);
        });
    }

    /** 个人主页「数据统计」模块（本人）：当前范围内生涯合计、按赛季与范围比赛日志。 */
    public Map<String, Object> getPlayerStatsDetail(Long userId, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        return buildPlayerStatsDetail(resolveAccessiblePlayer(userId, null), teamId, leagueId, eventId,
                requestedGameMode);
    }

    /** 超管查看指定球员的数据统计模块。 */
    public Map<String, Object> getPlayerStatsDetailForTarget(Long operatorUserId, Long targetPlayerId,
            Long teamId, Long leagueId, Long eventId, String requestedGameMode) {
        Player target = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        return withTenantContext(target.getTenantId(),
                () -> buildPlayerStatsDetail(target, teamId, leagueId, eventId, requestedGameMode));
    }

    /** 公开个人主页「数据统计」模块：仅 playerStats 模块公开可见时返回。 */
    public Map<String, Object> getPublicPlayerStatsDetail(Long playerId, Long teamId, Long leagueId,
            Long eventId, String requestedGameMode) {
        Player player = resolvePublicPlayer(playerId);
        return withTenantContext(player.getTenantId(), () -> {
            requirePublicModule(loadConfig(player), "playerStats");
            return buildPlayerStatsDetail(player, teamId, leagueId, eventId, requestedGameMode);
        });
    }

    /** 个人主页按场钻取：domain=batting/pitching/fielding，在当前范围内分页。 */
    public PageResult<Map<String, Object>> getPlayerStatsDrillDown(Long userId, String domain, String metric,
            Integer page, Integer pageSize, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        return drillDownFor(resolveAccessiblePlayer(userId, null), domain, metric, page, pageSize,
                teamId, leagueId, eventId, requestedGameMode);
    }

    /** 超管查看指定球员的按场钻取。 */
    public PageResult<Map<String, Object>> getPlayerStatsDrillDownForTarget(Long operatorUserId,
            Long targetPlayerId, String domain, String metric, Integer page, Integer pageSize,
            Long teamId, Long leagueId, Long eventId, String requestedGameMode) {
        Player target = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        return withTenantContext(target.getTenantId(), () -> drillDownFor(target, domain, metric, page,
                pageSize, teamId, leagueId, eventId, requestedGameMode));
    }

    private PageResult<Map<String, Object>> drillDownFor(Player player, String domain, String metric,
            Integer page, Integer pageSize, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        Scope scope = resolveRequestScope(player, teamId, leagueId, eventId, requestedGameMode);
        return playerStatsDrillDown(player, domain, metric, page, pageSize, scope);
    }

    /** 保存本人/目标球员配置：已认领写主人 userId 维度，未认领写 player_id 维度（仅超管可指定目标）。 */
    public Map<String, Object> saveConfig(Long operatorUserId, Long targetPlayerId, Map<String, Object> body) {
        Player player = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        if (player.getUserId() != null) {
            return configService.save(player.getUserId(), player.getTenantId(), body);
        }
        return configService.saveForPlayer(player.getId(), player.getTenantId(), operatorUserId, body);
    }

    /** 恢复本人/目标球员默认配置（保留分享开关）。 */
    public Map<String, Object> resetConfig(Long operatorUserId, Long targetPlayerId) {
        Player player = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        if (player.getUserId() != null) {
            return configService.reset(player.getUserId(), player.getTenantId());
        }
        return configService.resetForPlayer(player.getId(), player.getTenantId(), operatorUserId);
    }

    /** 单独修改本人/目标球员的公开分享开关。 */
    public Map<String, Object> saveShare(Long operatorUserId, Long targetPlayerId, boolean enabled) {
        Player player = resolveAccessiblePlayer(operatorUserId, targetPlayerId);
        if (player.getUserId() != null) {
            return configService.saveShare(player.getUserId(), player.getTenantId(), enabled);
        }
        return configService.saveShareForPlayer(player.getId(), player.getTenantId(), operatorUserId, enabled);
    }

    private Player resolveAccessiblePlayer(Long operatorUserId, Long targetPlayerId) {
        if (targetPlayerId == null) {
            return findPlayer(operatorUserId);
        }
        if (!apiPermissionService.isSuperAdmin(operatorUserId)) {
            throw new BusinessException(403, "仅超级管理员可查看或编辑其他球员的主页");
        }
        Player player = playerRepository.findById(targetPlayerId).orElse(null);
        if (player == null || player.getDeletedAt() != null) {
            throw new BusinessException(404, "球员不存在");
        }
        return player;
    }

    /**
     * 以目标球员所属租户执行统计/评价聚合（Issue #862）：下游 StatsService / 评价服务与既有租户范围
     * 查询从 CurrentUserHolder 读取租户；超管全局 token（租户 0）或跨租户代管时临时切换并在 finally 还原。
     */
    private <T> T withTenantContext(Long tenantId, Supplier<T> action) {
        Long previousUser = CurrentUserHolder.get();
        Long previousTenant = CurrentUserHolder.getTenantId();
        if (Objects.equals(previousTenant, tenantId)) {
            return action.get();
        }
        CurrentUserHolder.set(previousUser, tenantId);
        try {
            return action.get();
        } finally {
            CurrentUserHolder.set(previousUser, previousTenant);
        }
    }

    /** 公开个人主页按场钻取：仅 playerStats 模块公开可见时返回。 */
    public PageResult<Map<String, Object>> getPublicPlayerStatsDrillDown(Long playerId, String domain,
            String metric, Integer page, Integer pageSize, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        Player player = resolvePublicPlayer(playerId);
        return withTenantContext(player.getTenantId(), () -> {
            requirePublicModule(loadConfig(player), "playerStats");
            return drillDownFor(player, domain, metric, page, pageSize, teamId, leagueId, eventId,
                    requestedGameMode);
        });
    }

    private Map<String, Object> buildPlayerStatsDetail(Player player, Long teamId, Long leagueId,
            Long eventId, String requestedGameMode) {
        Scope scope = resolveRequestScope(player, teamId, leagueId, eventId, requestedGameMode);
        String gameMode = scope.gameMode();
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("stats", loadStats(player.getId(), scope.teamId(), scope.eventIds(), gameMode));
        out.put("bySeason", statsService.getPlayerStatsBySeasonByScope(
                player.getId(), scope.teamId(), scope.eventIds(), gameMode));
        out.put("gameLog", statsService.getPlayerGameLogForScope(
                player.getId(), scope.teamId(), scope.eventIds(), PLAYER_STATS_GAME_LOG_LIMIT,
                gameMode, false));
        return out;
    }

    private PageResult<Map<String, Object>> playerStatsDrillDown(Player player, String domain, String metric,
            Integer page, Integer pageSize, Scope scope) {
        String key = domain == null ? "" : domain.trim().toLowerCase(Locale.ROOT);
        return switch (key) {
            case "batting" -> statsService.drillDownBattingInScope(
                    player.getId(), metric, page, pageSize, scope.teamId(), scope.eventIds(), scope.gameMode());
            case "pitching" -> statsService.drillDownPitchingInScope(
                    player.getId(), metric, page, pageSize, scope.teamId(), scope.eventIds(), scope.gameMode());
            case "fielding" -> statsService.drillDownFieldingInScope(
                    player.getId(), metric, page, pageSize, scope.teamId(), scope.eventIds(), scope.gameMode());
            default -> throw new BusinessException(400, "不支持的数据统计类型: " + domain);
        };
    }

    /** 范围解析（与驾驶舱聚合同口径）：球队/联盟/赛事/运动类型；无效或不属于本人时按约定回落。 */
    private Scope resolveRequestScope(Player player, Long teamId, Long leagueId, Long eventId,
            String requestedGameMode) {
        Long tenantId = player.getTenantId();
        List<PlayerTeam> entries = currentEntries(player.getId());
        List<Map<String, Object>> teams = buildTeams(entries, tenantId);
        Map<String, Object> requestedTeam = findTeam(teams, teamId);
        List<PlayerEventSummaryDTO> playedSummaries =
                statsService.getPlayerEventSummaries(player.getId(), teamIdOf(requestedTeam), null);
        return resolveScope(tenantId, requestedTeam, playedSummaries, leagueId, eventId,
                requestedGameMode);
    }

    private Player resolvePublicPlayer(Long playerId) {
        Player player = playerId == null ? null : playerRepository.findById(playerId).orElse(null);
        // Issue #873：虚拟快速球员不进入公开个人主页（按不存在处理，避免泄露）
        if (player == null || player.getDeletedAt() != null
                || !Player.SCOPE_OFFICIAL.equals(player.getPlayerScope())) {
            throw publicNotFound();
        }
        Long requestTenantId = CurrentUserHolder.getTenantId();
        if (Objects.equals(requestTenantId, player.getTenantId())) {
            return player;
        }
        Long currentUser = CurrentUserHolder.get();
        if (currentUser != null && apiPermissionService.isSuperAdmin(currentUser)) {
            return player;
        }
        throw publicNotFound();
    }

    /** 按球员自身归属读配置：已认领沿用主人 userId 维度；未认领使用 player_id 维度（无记录返回内存默认，不写库）。 */
    private Map<String, Object> loadConfig(Player player) {
        if (player.getUserId() != null) {
            return configService.getOrCreate(player.getUserId(), player.getTenantId());
        }
        return configService.getOrCreateForPlayer(player.getId(), player.getTenantId());
    }

    /** 已知主人 userId 时按其维度读取配置（本人/已认领目标球员），否则按球员归属读取。 */
    private Map<String, Object> configFor(Player player, Long ownerUserId) {
        if (ownerUserId != null) {
            return configService.getOrCreate(ownerUserId, player.getTenantId());
        }
        return loadConfig(player);
    }

    private void requirePublicModule(Map<String, Object> config, String moduleKey) {
        if (!publicModuleKeys(config).contains(moduleKey)) {
            throw publicNotFound();
        }
    }

    private BusinessException publicNotFound() {
        return new BusinessException(404, "该主页不存在或已失效");
    }

    /**
     * 公开个人主页展示口径（非本人）：球星卡始终保留 evaluation.overall；公开可见的模块
     * 才下发对应数据，未公开模块（含仅自己可见/隐藏）不下发；主人配置本身仍不暴露。
     */
    private Map<String, Object> publicDashboardView(Map<String, Object> dashboard, Set<String> publicKeys) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("player", dashboard.get("player"));
        out.put("teams", dashboard.get("teams"));
        out.put("scope", dashboard.get("scope"));
        out.put("events", dashboard.get("events"));
        out.put("gameModes", dashboard.get("gameModes"));
        // stats 仅在统计/表现模块公开时下发（表现模块矩阵也需要基础统计）
        if (publicKeys.contains("performance") || publicKeys.contains("playerStats")) {
            out.put("stats", dashboard.get("stats"));
        }
        out.put("publicModules", new ArrayList<>(publicKeys));
        Object evaluation = dashboard.get("evaluation");
        if (evaluation instanceof Map<?, ?> map) {
            if (publicKeys.contains("evaluation")) {
                out.put("evaluation", evaluation);
            } else {
                out.put("evaluation", cardSummaryEvaluation(map));
            }
        }
        if (publicKeys.contains("performance")) {
            out.put("performance", dashboard.get("performance"));
        }
        if (publicKeys.contains("ranks") && dashboard.get("ranks") != null) {
            out.put("ranks", dashboard.get("ranks"));
        }
        if (publicKeys.contains("schedule")) {
            out.put("nextGame", dashboard.get("nextGame"));
            out.put("schedule", dashboard.get("schedule"));
        }
        if (publicKeys.contains("recentGames")) {
            out.put("recentGames", dashboard.get("recentGames"));
        }
        return out;
    }

    /** 未公开评价模块时，球星卡只需要 overall 的 score/grade。 */
    private Map<String, Object> cardSummaryEvaluation(Map<?, ?> evaluation) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        Object overall = evaluation.get("overall");
        if (overall instanceof Map<?, ?> overallMap) {
            LinkedHashMap<String, Object> summary = new LinkedHashMap<>();
            if (overallMap.containsKey("score")) {
                summary.put("score", overallMap.get("score"));
            }
            if (overallMap.containsKey("grade")) {
                summary.put("grade", overallMap.get("grade"));
            }
            out.put("overall", summary);
        } else {
            out.put("overall", overall);
        }
        return out;
    }

    /** 公开可见模块 key（按配置顺序）；快捷入口永不公开；空配置按默认配置兜底。 */
    private Set<String> publicModuleKeys(Map<String, Object> config) {
        Map<String, Object> effective = config != null ? config : ClubhouseMetricCatalog.defaultConfig();
        Set<String> keys = new LinkedHashSet<>();
        Object rawModules = effective.get("modules");
        if (rawModules instanceof List<?> modules) {
            for (Object item : modules) {
                if (!(item instanceof Map<?, ?> row) || row.get("key") == null) {
                    continue;
                }
                String key = String.valueOf(row.get("key"));
                if (!ClubhouseModuleCatalog.allowsPublic(key)) {
                    continue;
                }
                if (ClubhouseModuleCatalog.VISIBILITY_PUBLIC.equals(moduleRowVisibility(row, key))) {
                    keys.add(key);
                }
            }
        } else {
            for (ClubhouseModuleCatalog.ModuleDef def : ClubhouseModuleCatalog.all()) {
                if (ClubhouseModuleCatalog.allowsPublic(def.key())
                        && ClubhouseModuleCatalog.VISIBILITY_PUBLIC.equals(
                                ClubhouseModuleCatalog.defaultVisibility(def.key()))) {
                    keys.add(def.key());
                }
            }
        }
        return keys;
    }

    /** 兼容旧配置（无 visibility）：enabled=false 视为隐藏，否则按模块默认可见性。 */
    private static String moduleRowVisibility(Map<?, ?> row, String key) {
        Object raw = row.get("visibility");
        if (raw instanceof String text) {
            String visibility = text.trim();
            if (ClubhouseModuleCatalog.isValidVisibility(visibility)) {
                return visibility;
            }
        }
        if (Boolean.FALSE.equals(row.get("enabled"))) {
            return ClubhouseModuleCatalog.VISIBILITY_HIDDEN;
        }
        return ClubhouseModuleCatalog.defaultVisibility(key);
    }

    private Player findPlayer(Long userId) {
        Long tenantId = CurrentUserHolder.getTenantId();
        Player player = tenantId == null
                ? playerRepository.findFirstByUserIdAndDeletedAtIsNull(userId).orElse(null)
                : playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(userId, tenantId).orElse(null);
        if (player == null) {
            throw new BusinessException(404, "当前账号未关联球员档案");
        }
        return player;
    }

    private List<PlayerTeam> currentEntries(Long playerId) {
        return playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(playerId)
                .stream()
                .filter(entry -> Boolean.TRUE.equals(entry.getCurrent()))
                .toList();
    }

    private List<Map<String, Object>> buildTeams(List<PlayerTeam> entries, Long tenantId) {
        if (entries.isEmpty()) {
            return List.of();
        }
        List<Long> teamIds = entries.stream().map(PlayerTeam::getTeamId).toList();
        Map<Long, Team> teams = teamRepository.findAllById(teamIds).stream()
                .collect(java.util.stream.Collectors.toMap(Team::getId, team -> team, (a, b) -> a));
        List<Map<String, Object>> out = new ArrayList<>();
        for (PlayerTeam entry : entries) {
            Team team = teams.get(entry.getTeamId());
            if (team == null || team.getDeletedAt() != null) {
                continue;
            }
            List<Event> events = confirmedEvents(team.getId(), tenantId);
            Event primary = events.isEmpty() ? null : events.get(0);
            Map<String, Object> standing = primary == null
                    ? Map.of()
                    : standing(primary.getId(), team.getId(), gameMode(primary));

            LinkedHashMap<String, Object> row = new LinkedHashMap<>();
            row.put("id", team.getId());
            row.put("name", team.getName());
            row.put("shortName", team.getShortName());
            row.put("logo", team.getLogo());
            row.put("leagueId", team.getLeagueId());
            row.put("number", entry.getNumber());
            row.put("positions", PositionsJsonUtil.parseList(entry.getPositions()));
            row.put("events", events.stream().map(this::eventView).toList());
            row.put("primaryEventId", primary == null ? null : primary.getId());
            row.put("primaryEventName", primary == null ? null : primary.getName());
            row.put("gameMode", primary == null ? DEFAULT_GAME_MODE : gameMode(primary));
            row.put("standing", standing);
            out.add(row);
        }
        return out;
    }

    private List<Event> confirmedEvents(Long teamId, Long tenantId) {
        List<Long> eventIds = eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(teamId)
                .stream()
                .filter(reg -> EventTeam.STATUS_CONFIRMED.equals(reg.getStatus()))
                .map(EventTeam::getEventId)
                .toList();
        if (eventIds.isEmpty()) {
            return List.of();
        }
        return eventRepository.findAllById(eventIds).stream()
                .filter(event -> event.getDeletedAt() == null && Objects.equals(tenantId, event.getTenantId()))
                // 任务 #73（M1）：公开个人主页（guest 可达）不下发私人赛事（confirmed 登记行
                // 来自方案 A 建赛自动补登）——泄露私人赛事名/积分排名；随 events 过滤，
                // primaryEventName/standing 自然不会命中私人赛事实例。
                .filter(event -> !Event.SCOPE_TEAM_PRIVATE.equals(event.getEventScope()))
                .sorted(this::compareEventPriority)
                .toList();
    }

    private int compareEventPriority(Event left, Event right) {
        int byStatus = Integer.compare(eventPriority(left), eventPriority(right));
        if (byStatus != 0) {
            return byStatus;
        }
        String leftDate = left.getStartDate() == null ? "" : left.getStartDate();
        String rightDate = right.getStartDate() == null ? "" : right.getStartDate();
        return rightDate.compareTo(leftDate);
    }

    private int eventPriority(Event event) {
        if ("ongoing".equals(event.getStatus())) {
            return 0;
        }
        if ("ended".equals(event.getStatus())) {
            return 2;
        }
        return 1;
    }

    private Map<String, Object> eventView(Event event) {
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("id", event.getId());
        row.put("name", event.getName());
        row.put("status", event.getStatus());
        row.put("startDate", event.getStartDate());
        row.put("endDate", event.getEndDate());
        row.put("gameMode", gameMode(event));
        row.put("leagueId", event.getLeagueId());
        return row;
    }

    /**
     * 赛事下拉数据源：球员有计入排行的比赛即可选（不再要求仍在球队已确认注册中）；
     * 球队聚合输出为数组，最后一场统一为 yyyy-MM-dd。
     */
    private List<Map<String, Object>> eventViews(List<PlayerEventSummaryDTO> summaries) {
        if (summaries == null || summaries.isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> rows = new ArrayList<>();
        for (PlayerEventSummaryDTO summary : summaries) {
            LinkedHashMap<String, Object> row = new LinkedHashMap<>();
            row.put("id", summary.getEventId());
            row.put("name", summary.getEventName());
            row.put("status", summary.getStatus());
            row.put("startDate", summary.getStartDate());
            row.put("endDate", summary.getEndDate());
            row.put("gameMode", blank(summary.getGameMode()) ? DEFAULT_GAME_MODE : summary.getGameMode());
            row.put("leagueId", summary.getLeagueId());
            row.put("leagueName", summary.getLeagueName());
            row.put("teamIds", summary.getTeamIdList());
            row.put("teamNames", summary.getTeamNameList());
            row.put("lastGameday", gamedayDate(summary.getLastGameday()));
            row.put("gameCount", summary.getGameCount());
            rows.add(row);
        }
        return rows;
    }

    /** 赛程赛事集合来源：当前全部代表球队的已确认赛事，或所选球队的已确认赛事。 */
    private Set<Long> confirmedEventIds(List<Map<String, Object>> teams, Long teamId) {
        Set<Long> ids = new LinkedHashSet<>();
        for (Map<String, Object> team : teams) {
            if (teamId != null && !teamId.equals(asLong(team.get("id")))) {
                continue;
            }
            if (team.get("events") instanceof List<?> events) {
                for (Object event : events) {
                    Long id = asLong(asMap(event).get("id"));
                    if (id != null) {
                        ids.add(id);
                    }
                }
            }
        }
        return ids;
    }

    /** 数据库日期若带时间部分，仅保留日期，保证前端按 yyyy-MM-dd 解析。 */
    private String gamedayDate(String gameday) {
        if (blank(gameday)) {
            return null;
        }
        String value = gameday.trim();
        return value.length() >= 10 ? value.substring(0, 10) : value;
    }

    private String gameMode(Event event) {
        return blank(event.getGameMode()) ? DEFAULT_GAME_MODE : event.getGameMode();
    }

    private Map<String, Object> standing(Long eventId, Long teamId, String gameMode) {
        List<Map<String, Object>> rows = statsService.getStandings(eventId, null, null, gameMode, 1, 100).getList();
        if (rows == null) {
            return Map.of();
        }
        for (int i = 0; i < rows.size(); i++) {
            Map<String, Object> row = rows.get(i);
            if (teamId.equals(asLong(row.get("teamId")))) {
                LinkedHashMap<String, Object> out = new LinkedHashMap<>(row);
                out.put("rank", i + 1);
                out.put("totalTeams", rows.size());
                return out;
            }
        }
        return Map.of();
    }

    /**
     * 解析筛选范围：null 表示全部球队/全部联盟/生涯；非法或不匹配的入参回落到不限，不自动选中第一项。
     * 球队、联盟、赛事相互独立但取交集；选中联盟而未选赛事时，范围是该联盟在当前租户、
     * 当前运动类型下的全部赛事。gameMode 优先级为请求参数 → 所选赛事 → 棒球。
     * 赛事以球员有计入排行的比赛为准；所选球队在该运动类型下既无已确认赛事也无比赛记录时，
     * 球队、联盟与赛事一起回落到全部（与球队选项同一口径）。
     */
    private Scope resolveScope(Long tenantId, Map<String, Object> team,
            List<PlayerEventSummaryDTO> playedSummaries, Long requestedLeagueId, Long requestedEventId,
            String requestedGameMode) {
        List<PlayerEventSummaryDTO> played = playedSummaries == null ? List.of() : playedSummaries;
        PlayerEventSummaryDTO event = requestedEventId == null ? null : played.stream()
                .filter(row -> requestedEventId.equals(row.getEventId()))
                .findFirst()
                .orElse(null);
        String eventGameMode = normalizeGameMode(event == null ? null : event.getGameMode());
        String gameMode = resolveGameMode(normalizeGameMode(requestedGameMode), eventGameMode);
        boolean teamUnavailable = team != null && !hasGameModeEvent(team, gameMode)
                && !playedGameMode(played, gameMode);
        if (teamUnavailable) {
            // 所选球队在当前运动类型下既无已确认赛事也无比赛记录：与球队选项同口径回落到全部
            team = null;
            event = null;
        }
        Long leagueFilter = teamUnavailable ? null : requestedLeagueId;
        Long leagueId = null;
        String leagueName = null;
        if (leagueFilter != null) {
            List<PlayerEventSummaryDTO> leagueEvents = played.stream()
                    .filter(row -> gameMode.equals(eventGameMode(row))
                            && leagueFilter.equals(row.getLeagueId()))
                    .toList();
            if (!leagueEvents.isEmpty()) {
                leagueId = leagueFilter;
                leagueName = leagueEvents.stream()
                        .map(PlayerEventSummaryDTO::getLeagueName)
                        .filter(name -> !blank(name))
                        .findFirst()
                        .orElse(null);
            }
        }
        if (event != null && leagueId != null && !leagueId.equals(event.getLeagueId())) {
            event = null;
        }
        List<Long> eventIds = resolveEventIds(tenantId, event, leagueId, gameMode);
        String eventName;
        if (event != null) {
            eventName = event.getEventName();
        } else if (eventIds.isEmpty()) {
            leagueId = null;
            leagueName = null;
            eventName = "生涯";
        } else {
            eventName = "全部赛事";
        }
        return new Scope(
                teamIdOf(team),
                team == null ? null : asString(team.get("name")),
                leagueId,
                leagueName,
                event == null ? null : event.getEventId(),
                eventName,
                eventIds,
                gameMode);
    }

    /** 当前范围赛事集合：具体赛事只取该场；选中联盟取该联盟全部赛事；未限制时为空。 */
    private List<Long> resolveEventIds(Long tenantId, PlayerEventSummaryDTO event, Long leagueId,
            String gameMode) {
        if (event != null) {
            return List.of(event.getEventId());
        }
        return leagueId == null ? List.of() : leagueEventIds(tenantId, leagueId, gameMode);
    }

    /** 联盟范围赛事集合：该联盟在当前租户、当前运动类型下的全部赛事，按赛事 ID 升序。
     *  Issue #770 GAP-3 防御：排除私人赛事（team_private），公开俱乐部主页口径不因联盟展开而纳入私人赛事。 */
    private List<Long> leagueEventIds(Long tenantId, Long leagueId, String gameMode) {
        return eventRepository.findByTenantIdAndLeagueIdInAndDeletedAtIsNull(tenantId, List.of(leagueId))
                .stream()
                .filter(item -> !Event.SCOPE_TEAM_PRIVATE.equals(item.getEventScope()))
                .filter(item -> gameMode.equals(gameMode(item)))
                .map(Event::getId)
                .filter(Objects::nonNull)
                .sorted()
                .toList();
    }

    private String eventGameMode(PlayerEventSummaryDTO row) {
        String mode = normalizeGameMode(row.getGameMode());
        return mode == null ? DEFAULT_GAME_MODE : mode;
    }

    private Map<String, Object> findTeam(List<Map<String, Object>> teams, Long teamId) {
        if (teamId == null) {
            return null;
        }
        return teams.stream()
                .filter(row -> teamId.equals(asLong(row.get("id"))))
                .findFirst()
                .orElse(null);
    }

    private Long teamIdOf(Map<String, Object> team) {
        return team == null ? null : asLong(team.get("id"));
    }

    /** 球员是否有该运动类型下计入排行的比赛；未知或空类型按棒球处理。 */
    private boolean playedGameMode(List<PlayerEventSummaryDTO> played, String gameMode) {
        if (played == null) {
            return false;
        }
        for (PlayerEventSummaryDTO row : played) {
            if (gameMode.equals(eventGameMode(row))) {
                return true;
            }
        }
        return false;
    }

    /** 赛事下拉按当前运动类型过滤；摘要已按最后一场倒序，这里只做筛选不打乱顺序。 */
    private List<PlayerEventSummaryDTO> eventSummariesOf(List<PlayerEventSummaryDTO> played, String gameMode) {
        if (played == null) {
            return List.of();
        }
        List<PlayerEventSummaryDTO> out = new ArrayList<>();
        for (PlayerEventSummaryDTO row : played) {
            if (gameMode.equals(eventGameMode(row))) {
                out.add(row);
            }
        }
        return out;
    }

    /** 运动类型选项：球队已确认赛事与球员比赛记录中出现的类型并集，顺序固定棒球、垒球。 */
    private List<String> availableGameModes(List<Map<String, Object>> teams,
            List<PlayerEventSummaryDTO> played) {
        Set<String> modes = new LinkedHashSet<>();
        for (Map<String, Object> team : teams) {
            if (team.get("events") instanceof List<?> events) {
                for (Object item : events) {
                    String mode = normalizeGameMode(asString(asMap(item).get("gameMode")));
                    modes.add(mode == null ? DEFAULT_GAME_MODE : mode);
                }
            }
        }
        if (played != null) {
            for (PlayerEventSummaryDTO row : played) {
                String mode = normalizeGameMode(row.getGameMode());
                modes.add(mode == null ? DEFAULT_GAME_MODE : mode);
            }
        }
        List<String> out = new ArrayList<>();
        for (String mode : List.of("BASEBALL", "SOFTBALL")) {
            if (modes.contains(mode)) {
                out.add(mode);
            }
        }
        return out;
    }

    /** 球队在该运动类型下是否有已确认赛事；未知或空类型按棒球处理，与前端 eventGameMode 一致。 */
    private boolean hasGameModeEvent(Map<String, Object> team, String gameMode) {
        if (!(team.get("events") instanceof List<?> events)) {
            return false;
        }
        for (Object item : events) {
            String mode = normalizeGameMode(asString(asMap(item).get("gameMode")));
            if (gameMode.equals(mode == null ? DEFAULT_GAME_MODE : mode)) {
                return true;
            }
        }
        return false;
    }

    /** 规范化运动类型：仅接受 BASEBALL/SOFTBALL（忽略大小写与首尾空白），其余返回 null。 */
    private static String normalizeGameMode(String raw) {
        if (blank(raw)) {
            return null;
        }
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        return "BASEBALL".equals(normalized) || "SOFTBALL".equals(normalized) ? normalized : null;
    }

    /** 请求类型优先（已过白名单），其次所选赛事类型，最后回落到棒球。 */
    private static String resolveGameMode(String requested, String eventGameMode) {
        if (requested != null) {
            return requested;
        }
        return eventGameMode == null ? DEFAULT_GAME_MODE : eventGameMode;
    }

    private Map<String, Object> scopeView(Scope scope) {
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("teamId", scope.teamId());
        row.put("teamName", scope.teamId() == null ? "全部球队" : scope.teamName());
        row.put("leagueId", scope.leagueId());
        row.put("leagueName", scope.leagueId() == null ? "全部联盟" : scope.leagueName());
        row.put("eventId", scope.eventId());
        row.put("eventName", scope.eventName());
        row.put("eventCount", scope.eventIds().size());
        row.put("gameMode", scope.gameMode());
        row.put("teamAll", scope.teamId() == null);
        row.put("leagueAll", scope.leagueId() == null);
        row.put("career", scope.eventId() == null && scope.leagueId() == null);
        return row;
    }

    /** 评分/雷达对比范围说明：无筛选为全租户生涯，其余按当前球队/联盟/赛事拼接。 */
    private String comparisonLabel(Scope scope) {
        if (scope.teamId() == null && scope.leagueId() == null && scope.eventId() == null) {
            return "全租户生涯";
        }
        List<String> parts = new ArrayList<>();
        if (scope.teamId() != null) {
            parts.add(scope.teamName());
        }
        if (scope.leagueId() != null) {
            parts.add(scope.leagueName() == null ? "联盟" : scope.leagueName());
        }
        parts.add(scope.eventName());
        return String.join(" · ", parts);
    }

    /** 顶部统计按范围取数；球队或赛事集合至少有一个限制时走范围查询，否则沿用全生涯统计。 */
    private Map<String, Object> loadStats(Long playerId, Long teamId, List<Long> eventIds, String gameMode) {
        if (teamId != null || !eventIds.isEmpty()) {
            return statsService.getPlayerStatsByScope(playerId, teamId, eventIds, gameMode);
        }
        return statsService.getPlayerStats(playerId, gameMode);
    }

    private boolean hasBatting(Map<String, Object> stats) {
        Map<String, Object> batting = asMap(stats.get("batting"));
        return toInt(batting.get("ab")) > 0 || toInt(batting.get("pa")) > 0;
    }

    private boolean hasPitching(Map<String, Object> stats) {
        Double innings = toDouble(asMap(stats.get("pitching")).get("ip"));
        return innings != null && innings > 0.0;
    }

    private Map<String, Object> performance(Long playerId, Scope scope, Map<String, Object> config,
            Map<String, Object> stats, String gameMode) {
        Map<String, Object> perf = asMap(config.get("performance"));
        ClubhouseMetricCatalog.MetricDef def = ClubhouseMetricCatalog.find(asString(perf.get("metricKey")));
        if (def == null) {
            def = ClubhouseMetricCatalog.find(ClubhouseMetricCatalog.DEFAULT_PERFORMANCE_KEY);
        }
        String viz = asString(perf.get("viz"));
        if (viz == null || !ClubhouseMetricCatalog.supportsViz(def.key(), viz)) {
            viz = def.viz().get(0);
        }
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("metricKey", def.key());
        out.put("label", def.label());
        out.put("viz", viz);
        out.put("domain", def.domain());
        boolean domainAvailable = "pitching".equals(def.domain()) ? hasPitching(stats) : hasBatting(stats);
        if (!domainAvailable) {
            out.put("items", List.of());
            out.put("points", List.of());
            out.put("summaryValue", null);
            out.put("available", false);
            return out;
        }
        if ("batting.hitTypes".equals(def.key())) {
            List<Map<String, Object>> items = hitTypes(stats);
            out.put("items", items);
            out.put("points", List.of());
            out.put("summaryValue", null);
            out.put("available", !items.isEmpty());
            return out;
        }
        List<Map<String, Object>> points = performancePoints(playerId, scope.teamId(), scope.eventIds(),
                gameMode, def);
        Object summary = metricValue(stats, def);
        out.put("points", points);
        out.put("summaryValue", summary);
        out.put("available", !points.isEmpty() || !emptyMetric(summary));
        return out;
    }

    /** 表现走势：先按球队/赛事集合过滤再取窗口内计入排行的比赛，保留最近 12 场有效出场。 */
    private List<Map<String, Object>> performancePoints(Long playerId, Long teamId, List<Long> eventIds,
            String gameMode, ClubhouseMetricCatalog.MetricDef def) {
        List<PlayerGameLogEntryDTO> logs = statsService.getPlayerGameLogForScope(
                playerId, teamId, eventIds, PERFORMANCE_LOG_WINDOW, gameMode, true);
        if (logs == null || logs.isEmpty()) {
            return List.of();
        }
        List<PlayerGameLogEntryDTO> filtered = logs.stream()
                .filter(log -> participated(log, def.domain()))
                .toList();
        List<PlayerGameLogEntryDTO> chronological = new ArrayList<>(filtered);
        chronological.sort(Comparator.comparing(PlayerGameLogEntryDTO::getGameday,
                Comparator.nullsLast(Comparator.naturalOrder())));
        int from = Math.max(0, chronological.size() - MAX_PERFORMANCE_POINTS);
        List<Map<String, Object>> points = new ArrayList<>();
        for (PlayerGameLogEntryDTO log : chronological.subList(from, chronological.size())) {
            Map<String, Object> domain = "pitching".equals(def.domain()) ? log.getPitching() : log.getBatting();
            Object raw = domain == null ? null : domain.get(def.field());
            Double value = toDouble(raw);
            if (value == null) {
                continue;
            }
            LinkedHashMap<String, Object> point = new LinkedHashMap<>();
            point.put("label", shortGameday(log.getGameday()));
            point.put("value", value);
            point.put("gameday", log.getGameday());
            point.put("eventId", log.getEventId());
            points.add(point);
        }
        return points;
    }

    private boolean participated(PlayerGameLogEntryDTO log, String domain) {
        if ("pitching".equals(domain)) {
            Map<String, Object> pitching = log.getPitching();
            Double innings = pitching == null ? null : toDouble(pitching.get("ip"));
            return innings != null && innings > 0;
        }
        Map<String, Object> batting = log.getBatting();
        return batting != null && (toInt(batting.get("ab")) > 0 || toInt(batting.get("pa")) > 0);
    }

    private List<Map<String, Object>> hitTypes(Map<String, Object> stats) {
        Map<String, Object> batting = asMap(stats.get("batting"));
        int singles = toInt(batting.get("singles"));
        int doubles = toInt(batting.get("doubles"));
        int triples = toInt(batting.get("triples"));
        int homeRuns = toInt(batting.get("hr")) + toInt(batting.get("insideParkHr"));
        int total = singles + doubles + triples + homeRuns;
        if (total <= 0) {
            return List.of();
        }
        List<Map<String, Object>> items = new ArrayList<>();
        addHitType(items, "一垒安打", singles);
        addHitType(items, "二垒安打", doubles);
        addHitType(items, "三垒安打", triples);
        addHitType(items, "全垒打", homeRuns);
        return items;
    }

    private void addHitType(List<Map<String, Object>> items, String label, int value) {
        if (value <= 0) {
            return;
        }
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("label", label);
        row.put("value", value);
        items.add(row);
    }

    private Object metricValue(Map<String, Object> stats, ClubhouseMetricCatalog.MetricDef def) {
        if (stats == null || def == null || def.field() == null) {
            return null;
        }
        Map<String, Object> domain = asMap(stats.get("batting"));
        if ("pitching".equals(def.domain())) {
            domain = asMap(stats.get("pitching"));
        } else if ("fielding".equals(def.domain())) {
            domain = asMap(stats.get("fielding"));
        }
        return domain.get(def.field());
    }

    private List<Map<String, Object>> ranks(Long playerId, Scope scope, Map<String, Object> config,
            boolean battingAvailable, boolean pitchingAvailable, String gameMode) {
        if (scope.teamId() == null) {
            return List.of();
        }
        List<Map<String, Object>> configured = configRanks(config);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> row : configured) {
            ClubhouseMetricCatalog.MetricDef def = ClubhouseMetricCatalog.find(asString(row.get("metricKey")));
            boolean available = def != null && (("batting".equals(def.domain()) && battingAvailable)
                    || ("pitching".equals(def.domain()) && pitchingAvailable));
            out.add(rankOne(playerId, scope, def, gameMode, available));
        }
        return out;
    }

    private List<Map<String, Object>> configRanks(Map<String, Object> config) {
        List<?> raw = config.get("ranks") instanceof List<?> list ? list : List.of();
        List<Map<String, Object>> ranks = raw.stream()
                .map(this::asMap)
                .filter(row -> ClubhouseMetricCatalog.isRankable(asString(row.get("metricKey"))))
                .limit(4)
                .toList();
        if (ranks.size() == 4) {
            return ranks;
        }
        return ClubhouseMetricCatalog.defaultRankEntries();
    }

    Map<String, Object> rankOne(Long playerId, Scope scope, ClubhouseMetricCatalog.MetricDef def,
            String gameMode, boolean available) {
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("metricKey", def == null ? null : def.key());
        out.put("label", def == null ? "" : def.label());
        out.put("domain", def == null ? null : def.domain());
        out.put("available", available);
        out.put("value", "-");
        out.put("rank", null);
        out.put("total", 0);
        out.put("barPct", 0);
        if (!available || def == null || scope.teamId() == null) {
            return out;
        }
        List<Map<String, Object>> rows = leaderRows(scope, def, gameMode);
        for (int i = 0; i < rows.size(); i++) {
            Map<String, Object> row = rows.get(i);
            if (!playerId.equals(asLong(row.get("playerId")))) {
                continue;
            }
            int rank = i + 1;
            int total = rows.size();
            out.put("value", row.get(def.field()));
            out.put("rank", rank);
            out.put("total", total);
            out.put("barPct", total == 0 ? 0 : Math.max(0, Math.min(100,
                    Math.round(100f * (total - rank + 1) / total))));
            return out;
        }
        return out;
    }

    private List<Map<String, Object>> leaderRows(Scope scope, ClubhouseMetricCatalog.MetricDef def,
            String gameMode) {
        List<Long> teamIds = List.of(scope.teamId());
        List<Map<String, Object>> rows = "pitching".equals(def.domain())
                ? statsService.getPitchingLeaders(null, scope.eventIds(), null, teamIds, null, null, null,
                        null, null, gameMode, 1, RANK_PAGE_SIZE, def.sortProp(), def.sortOrder(), false).getList()
                : statsService.getBattingLeaders(null, scope.eventIds(), null, teamIds, null, null, null,
                        null, null, gameMode, 1, RANK_PAGE_SIZE, def.sortProp(), def.sortOrder(), false).getList();
        return rows == null ? List.of() : rows;
    }

    /**
     * 比赛计划：只取当前范围内未开赛/进行中的比赛。
     * <p>选了球队只查该队；全部球队时查全部代表球队，选了赛事则只保留该赛事的比赛
     * （多球队赛事逐场展示实际代表球队）；赛事运动类型必须与当前 scope 一致。</p>
     */
    private List<Map<String, Object>> schedule(Long tenantId, List<Map<String, Object>> teams,
            Long teamId, List<Long> scopeEventIds, String gameMode) {
        List<Long> allTeamIds = teams.stream()
                .map(row -> asLong(row.get("id")))
                .filter(Objects::nonNull)
                .toList();
        List<Long> teamIds = teamId == null ? allTeamIds : List.of(teamId);
        Set<Long> eventIds = scheduleEventIds(teams, teamId, scopeEventIds, gameMode);
        if (teamIds.isEmpty() || eventIds.isEmpty()) {
            return List.of();
        }
        List<Game> games = gameRepository.findForTeamsAndStatuses(tenantId, teamIds, UPCOMING_STATUSES);
        String today = LocalDate.now().toString();
        List<Game> upcoming = games.stream()
                .filter(game -> game.getEventId() != null && eventIds.contains(game.getEventId()))
                .filter(game -> game.getGameday() != null && game.getGameday().compareTo(today) >= 0)
                .limit(MAX_SCHEDULE)
                .toList();
        if (upcoming.isEmpty()) {
            return List.of();
        }
        Map<Long, String> teamNames = teamNames(upcoming);
        Map<Long, String> eventNames = eventNames(upcoming);
        return upcoming.stream()
                .map(game -> scheduleRow(game, teamIds, teamNames, eventNames))
                .toList();
    }

    /** 赛程赛事集合：先按球队/赛事集合收窄，再剔除运动类型与 scope 不一致的赛事。 */
    private Set<Long> scheduleEventIds(List<Map<String, Object>> teams, Long teamId,
            List<Long> scopeEventIds, String gameMode) {
        Set<Long> candidates = scopeEventIds.isEmpty()
                ? confirmedEventIds(teams, teamId)
                : new LinkedHashSet<>(scopeEventIds);
        Set<Long> out = new LinkedHashSet<>();
        for (Long id : candidates) {
            if (matchesGameMode(teams, id, gameMode)) {
                out.add(id);
            }
        }
        return out;
    }

    /** 赛事运动类型取自 teams[].events[].gameMode，避免为赛程额外查库。 */
    private boolean matchesGameMode(List<Map<String, Object>> teams, Long eventId, String gameMode) {
        for (Map<String, Object> team : teams) {
            if (!(team.get("events") instanceof List<?> events)) {
                continue;
            }
            for (Object raw : events) {
                Map<String, Object> event = asMap(raw);
                if (!eventId.equals(asLong(event.get("id")))) {
                    continue;
                }
                String eventGameMode = normalizeGameMode(asString(event.get("gameMode")));
                return eventGameMode == null || eventGameMode.equals(gameMode);
            }
        }
        return true;
    }

    private Map<Long, String> teamNames(List<Game> games) {
        Set<Long> ids = new LinkedHashSet<>();
        for (Game game : games) {
            if (game.getHomeTeamId() != null) {
                ids.add(game.getHomeTeamId());
            }
            if (game.getAwayTeamId() != null) {
                ids.add(game.getAwayTeamId());
            }
        }
        return teamNamesByIds(ids);
    }

    private Map<Long, String> teamNamesForRecent(List<PlayerGameLogEntryDTO> logs) {
        Set<Long> ids = new LinkedHashSet<>();
        for (PlayerGameLogEntryDTO log : logs) {
            if (log.getHomeTeamId() != null) {
                ids.add(log.getHomeTeamId());
            }
            if (log.getAwayTeamId() != null) {
                ids.add(log.getAwayTeamId());
            }
        }
        return teamNamesByIds(ids);
    }

    private Map<Long, String> teamNamesByIds(Collection<Long> ids) {
        LinkedHashMap<Long, String> out = new LinkedHashMap<>();
        teamRepository.findAllById(ids).forEach(team -> out.put(team.getId(), team.getName()));
        return out;
    }

    private Map<Long, String> eventNames(List<Game> games) {
        Set<Long> ids = new LinkedHashSet<>();
        for (Game game : games) {
            if (game.getEventId() != null) {
                ids.add(game.getEventId());
            }
        }
        LinkedHashMap<Long, String> out = new LinkedHashMap<>();
        eventRepository.findAllById(ids).forEach(event -> out.put(event.getId(), event.getName()));
        return out;
    }

    private Map<String, Object> scheduleRow(Game game, List<Long> teamIds, Map<Long, String> teamNames,
            Map<Long, String> eventNames) {
        boolean isHome = teamIds.contains(game.getHomeTeamId());
        Long teamId = isHome ? game.getHomeTeamId() : game.getAwayTeamId();
        Long opponentId = isHome ? game.getAwayTeamId() : game.getHomeTeamId();
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("gameId", game.getId());
        row.put("eventId", game.getEventId());
        row.put("eventName", eventNames.get(game.getEventId()));
        row.put("gameday", game.getGameday());
        row.put("gameTime", game.getGameTime());
        row.put("status", game.getStatus());
        row.put("venue", game.getVenue());
        row.put("homeTeamId", game.getHomeTeamId());
        row.put("homeTeamName", teamNames.getOrDefault(game.getHomeTeamId(), "#" + game.getHomeTeamId()));
        row.put("awayTeamId", game.getAwayTeamId());
        row.put("awayTeamName", teamNames.getOrDefault(game.getAwayTeamId(), "#" + game.getAwayTeamId()));
        row.put("homeScore", game.getHomeScore());
        row.put("awayScore", game.getAwayScore());
        row.put("teamId", teamId);
        row.put("teamName", teamNames.getOrDefault(teamId, "#" + teamId));
        row.put("opponentName", teamNames.getOrDefault(opponentId, "#" + opponentId));
        row.put("isHome", isHome);
        return row;
    }

    /** 最近战报：先按球队/赛事集合过滤再取最近 3 场，逐场展示实际代表球队。 */
    private List<Map<String, Object>> recentGames(Player player, Long teamId, List<Long> eventIds,
            String gameMode) {
        List<PlayerGameLogEntryDTO> logs = statsService.getPlayerGameLogForScope(
                player.getId(), teamId, eventIds, MAX_RECENT, gameMode, false);
        if (logs == null || logs.isEmpty()) {
            return List.of();
        }
        Map<Long, String> teamNames = teamNamesForRecent(logs);
        return logs.stream().map(log -> recentRow(log, teamNames)).toList();
    }

    private Map<String, Object> recentRow(PlayerGameLogEntryDTO log, Map<Long, String> teamNames) {
        boolean isHome = Boolean.TRUE.equals(log.getIsHome());
        Integer scoreFor = isHome ? log.getHomeScore() : log.getAwayScore();
        Integer scoreAgainst = isHome ? log.getAwayScore() : log.getHomeScore();
        Long opponentId = isHome ? log.getAwayTeamId() : log.getHomeTeamId();
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("gameId", log.getGameId());
        row.put("eventId", log.getEventId());
        row.put("eventName", log.getEventName());
        row.put("gameday", log.getGameday());
        row.put("teamId", log.getTeamId());
        row.put("teamName", log.getTeamName());
        row.put("opponentName", teamNames.getOrDefault(opponentId, "#" + opponentId));
        row.put("isHome", isHome);
        row.put("scoreFor", scoreFor);
        row.put("scoreAgainst", scoreAgainst);
        row.put("result", result(scoreFor, scoreAgainst));
        row.put("batting", log.getBatting());
        row.put("pitching", log.getPitching());
        return row;
    }

    private String result(Integer scoreFor, Integer scoreAgainst) {
        if (scoreFor == null || scoreAgainst == null) {
            return "—";
        }
        return scoreFor > scoreAgainst ? "W" : scoreFor < scoreAgainst ? "L" : "D";
    }

    /**
     * 个人展示守位：本人自助维护的 profilePositions 优先；未设置时回退球队名册守位。
     * 仅用于个人资料/个人主场展示，不参与比赛统计与排行。
     */
    private List<String> displayPositions(Player player) {
        List<String> own = player.getProfilePositionsList();
        return own.isEmpty() ? player.getPositionsList() : own;
    }

    /** 雷达守位分组取个人展示守位的第一项；无守位时返回 null，由评价服务回退全体口径。 */
    private String firstPosition(Player player) {
        List<String> positions = this.displayPositions(player);
        return positions.isEmpty() ? null : positions.get(0);
    }

    private Map<String, Object> playerView(Player player, List<PlayerTeam> entries) {
        Map<Long, String> teamNames = teamNamesByIds(entries.stream().map(PlayerTeam::getTeamId).toList());
        List<Map<String, Object>> teamEntries = new ArrayList<>();
        for (PlayerTeam entry : entries) {
            LinkedHashMap<String, Object> row = new LinkedHashMap<>();
            row.put("teamId", entry.getTeamId());
            row.put("teamName", teamNames.get(entry.getTeamId()));
            row.put("number", entry.getNumber());
            row.put("positions", PositionsJsonUtil.parseList(entry.getPositions()));
            row.put("current", entry.getCurrent());
            teamEntries.add(row);
        }
        LinkedHashMap<String, Object> out = new LinkedHashMap<>();
        out.put("id", player.getId());
        out.put("name", player.getName());
        out.put("shortName", player.getShortName());
        out.put("nameEn", player.getNameEn());
        out.put("nickname", player.getNickname());
        out.put("number", player.getNumber());
        out.put("positions", this.displayPositions(player));
        out.put("avatar", player.getAvatar());
        out.put("bgImage", player.getBgImage());
        out.put("height", player.getHeight());
        out.put("weight", player.getWeight());
        out.put("throwHand", player.getThrowHand());
        out.put("batHand", player.getBatHand());
        // 性别公开口径：未知（null/0）及越界值不下发，仅 1=男 / 2=女 展示（Issue #532）
        Integer gender = player.getGender();
        if (Integer.valueOf(1).equals(gender) || Integer.valueOf(2).equals(gender)) out.put("gender", gender);
        out.put("birthDate", player.getBirthDate());
        out.put("birthPlace", player.getBirthPlace());
        out.put("education", player.getEducation());
        out.put("draft", player.getDraft());
        out.put("debut", player.getDebut());
        out.put("claimed", player.getUserId() != null);
        out.put("intro", player.getIntro());
        out.put("teamEntries", teamEntries);
        return out;
    }

    private String shortGameday(String gameday) {
        if (gameday == null) {
            return "";
        }
        return gameday.length() >= 10 ? gameday.substring(5) : gameday;
    }

    private static boolean emptyMetric(Object raw) {
        if (raw == null) {
            return true;
        }
        String value = String.valueOf(raw).trim();
        return value.isEmpty() || "-".equals(value);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> asMap(Object raw) {
        return raw instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    private static Long asLong(Object raw) {
        if (raw instanceof Number number) {
            return number.longValue();
        }
        if (raw == null) {
            return null;
        }
        try {
            return Long.parseLong(String.valueOf(raw).trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String asString(Object raw) {
        if (raw == null) {
            return null;
        }
        String value = String.valueOf(raw).trim();
        return value.isEmpty() ? null : value;
    }

    private static Double toDouble(Object raw) {
        if (raw instanceof Number number) {
            return number.doubleValue();
        }
        if (raw == null) {
            return null;
        }
        String value = String.valueOf(raw).trim().replace("%", "");
        if (value.isEmpty() || "-".equals(value)) {
            return null;
        }
        try {
            return Double.parseDouble(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static int toInt(Object raw) {
        Double value = toDouble(raw);
        return value == null ? 0 : value.intValue();
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    record Scope(Long teamId, String teamName, Long leagueId, String leagueName, Long eventId,
            String eventName, List<Long> eventIds, String gameMode) {
    }
}
