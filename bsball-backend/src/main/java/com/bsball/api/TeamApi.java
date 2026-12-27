/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.api.TeamApi
 *  com.bsball.common.PageResult
 *  com.bsball.common.Result
 *  com.bsball.model.dto.TeamOptionDto
 *  com.bsball.model.entity.Team
 *  com.bsball.service.TeamService
 *  jakarta.validation.Valid
 *  lombok.Generated
 *  org.springframework.web.bind.annotation.DeleteMapping
 *  org.springframework.web.bind.annotation.GetMapping
 *  org.springframework.web.bind.annotation.PathVariable
 *  org.springframework.web.bind.annotation.PostMapping
 *  org.springframework.web.bind.annotation.PutMapping
 *  org.springframework.web.bind.annotation.RequestBody
 *  org.springframework.web.bind.annotation.RequestMapping
 *  org.springframework.web.bind.annotation.RequestParam
 *  org.springframework.web.bind.annotation.RestController
 */
package com.bsball.api;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.model.dto.GameResponseDTO;
import com.bsball.model.dto.ManagedTeamDto;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.EventTeam;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Team;
import com.bsball.exception.BusinessException;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.ResourceGuard;
import com.bsball.service.StatsService;
import com.bsball.service.TeamService;
import com.bsball.service.TenantQueryPolicyService;
import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.Generated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(value={"/team"})
public class TeamApi {
    private final TeamService teamService;
    private final EventRepository eventRepository;
    private final GameRepository gameRepository;
    private final TeamRepository teamRepository;
    private final EventTeamRepository eventTeamRepository;
    private final ResourceGuard resourceGuard;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final StatsService statsService;

    @GetMapping(value={"/select-options"})
    public Result<List<TeamOptionDto>> selectOptions() {
        return Result.ok(this.teamService.listForSelect());
    }

    /**
     * 任务 #36：我管理的球队（需登录）。
     * <p>刻意不登录 sys_api：本路径为 GET 且含 /team，一旦登录会被 isGuestRolePublicGetApi
     * 自动授予 guest → 匿名可读。未登录时 canUserAccessApi 无匹配回 true（登入者可呼），
     * 归属与登入守衛由 TeamService.listMyManaged 自带（未登入 401）。</p>
     */
    @GetMapping(value={"/my-managed"})
    public Result<List<ManagedTeamDto>> myManaged() {
        return Result.ok(this.teamService.listMyManaged());
    }

    @GetMapping(value={"/list"})
    public Result<PageResult<Team>> list(@RequestParam(required=false) Integer page, @RequestParam(required=false) Integer pageSize, @RequestParam(required=false) String sortProp, @RequestParam(required=false) String sortOrder, @RequestParam(required=false) String region, @RequestParam(required=false) String provinceAdcode) {
        PageResult data = this.teamService.list(page, pageSize, sortProp, sortOrder, region, provinceAdcode);
        return Result.ok(data);
    }

    @GetMapping(value={"/{id}"})
    public Result<Team> get(@PathVariable Long id) {
        Team data = this.teamService.get(id);
        return Result.ok(data);
    }

    @PostMapping(value={"/create"})
    public Result<Map<String, Object>> create(@RequestBody @Valid Team body) {
        Team created = this.teamService.create(body);
        return Result.ok(Map.of("id",created.getId()));
    }

    @PostMapping(value={"/batch-create"})
    public Result<Map<String, Object>> batchCreate(@RequestBody List<Team> body) {
        List<Team> created = this.teamService.batchCreate(body);
        return Result.ok(Map.of("created", created.size(), "ids", created.stream().map(Team::getId).toList()));
    }

    @PutMapping(value={"/update/{id}"})
    public Result<Object> update(@PathVariable Long id, @RequestBody @Valid Team body) {
        this.teamService.update(id, body);
        return Result.ok(Map.of());
    }

    @DeleteMapping(value={"/delete/{id}"})
    public Result<Object> delete(@PathVariable Long id) {
        this.teamService.delete(id);
        return Result.ok(Map.of());
    }

    /**
     * 任务 #70/#73：MY TEAM 私人纪录分区数据（门户页显式带 X-Scope-Context: manage 调用）。
     * <p>任务 #73（M3，D-1 拍板=聚合）：两路合并——本队为 owner 的私人赛事 ∨ 本队 confirmed 登记
     * 派生的私人赛事（含客队参赛场次，方案 A 建赛补登行派生）；跨赛事比赛按 gameTime 升序
     * （nullsLast）＋ id 次序聚合。eventId/privateEventName 仅指向本队 owner 赛事（新建私人比赛
     * 的挂载点，未建过时 null）；games 每项自带 eventId，跳转按项取。</p>
     * <p>权限：assertCanManageTeam（unrestricted 直通；受限须 teamIds 命中本队）＋入口按 tid
     * 校验球队归属（PR #813 评审 Blocker 2，沿用 requireTeam 口径——不受限 admin 直通时不校验
     * 球队租户，A 租户管理员传 B 租户 teamId 原可读取 B 租户私人赛事名与全部比赛）；owner 路
     * 查询带租户过滤作防御纵深。</p>
     * <p>返回：{eventId, privateEventName, games[], opponentOptions[]}——opponentOptions 为本租户
     * 全量未删球队（排除本队；GameResponseDTO 无队名，对手名（主/客判断后）由其 id→name 映射）。</p>
     */
    @GetMapping(value={"/{teamId}/private-games"})
    public Result<Map<String, Object>> privateGames(@PathVariable Long teamId) {
        this.resourceGuard.assertCanManageTeam(teamId);
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        // PR #813 评审 Blocker 2：入口先按 tid 校验球队归属（沿用 requireTeam 口径）——
        // assertCanManageTeam 对不受限 admin 直通且不校验球队租户，跨租户 teamId 在此拦截。
        Team team = this.teamRepository.findById(teamId).orElse(null);
        if (team == null || team.getDeletedAt() != null || !Objects.equals(team.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        // 路一：本队为 owner 的私人赛事（带租户过滤作防御纵深；保底：登记行被移除仍可看到自己 owner 的赛事）
        Event owned = this.eventRepository.findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(teamId, Long.valueOf(tid), Event.SCOPE_TEAM_PRIVATE).orElse(null);
        Map<Long, Event> privateEvents = new LinkedHashMap<Long, Event>();
        if (owned != null) {
            privateEvents.put(owned.getId(), owned);
        }
        // 路二：本队 confirmed 登记派生的私人赛事（含客队参赛场次；owner 路已含时天然去重）
        List<Long> registeredEventIds = this.eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(teamId).stream()
                .filter(reg -> EventTeam.STATUS_CONFIRMED.equals(reg.getStatus()))
                .map(EventTeam::getEventId)
                .distinct()
                .toList();
        if (!registeredEventIds.isEmpty()) {
            this.eventRepository.findAllById(registeredEventIds).stream()
                    .filter(e -> e.getDeletedAt() == null && Event.SCOPE_TEAM_PRIVATE.equals(e.getEventScope())
                            && Objects.equals(e.getTenantId(), Long.valueOf(tid)))
                    .forEach(e -> privateEvents.put(e.getId(), e));
        }
        List<GameResponseDTO> games = privateEvents.values().stream()
                .flatMap(e -> this.gameRepository.findByEventIdAndDeletedAtIsNullOrderByIdAsc(e.getId()).stream())
                .sorted(Comparator.comparing((Game g) -> g.getGameTime(), Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Game::getId))
                .map(GameResponseDTO::from)
                .collect(Collectors.toList());
        List<TeamOptionDto> opponents = this.teamRepository.findForSelectByTenantId(Long.valueOf(tid)).stream()
                .filter(o -> !teamId.equals(o.id()))
                .collect(Collectors.toList());
        Map<String, Object> data = new LinkedHashMap<String, Object>();
        data.put("eventId", owned != null ? owned.getId() : null);
        data.put("privateEventName", owned != null ? owned.getName() : null);
        data.put("games", games);
        data.put("opponentOptions", opponents);
        return Result.ok(data);
    }

    /**
     * Issue #770：MY TEAM 私人纪录逐场日志（球员在球队私人赛事 team_private 中的比赛日志）。
     * <p>守卫顺序照 private-games：assertCanManageTeam → requiredTenantId → 球队归属校验
     * （不存在/软删/租户不符 → 400「球队不存在或不属于当前租户」）→ playerId 必填
     * （缺失 → 400「playerId 不能为空」）。</p>
     * <p>参数：playerId（必填）、limit（可选，缺省或 &lt;=0 → 30，上限 100）、
     * gameMode（可选，归一化后按赛事 gameMode 过滤）。</p>
     * <p>口径：仅 event_scope='team_private' 且 s.team_id=teamId 的比赛，不过滤
     * include_stats_in_ranking（私人快录默认不计排行仍展示）；列定义与公开 game-log 共用
     * gameLogColumnsFrom，返回元素复用 PlayerGameLogEntryDTO，始终数组。</p>
     */
    @GetMapping(value={"/{teamId}/private-player-game-log"})
    public Result<List<PlayerGameLogEntryDTO>> privatePlayerGameLog(@PathVariable Long teamId,
            @RequestParam(required=false) Long playerId,
            @RequestParam(required=false) Integer limit,
            @RequestParam(required=false) String gameMode) {
        this.resourceGuard.assertCanManageTeam(teamId);
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Team team = this.teamRepository.findById(teamId).orElse(null);
        if (team == null || team.getDeletedAt() != null || !Objects.equals(team.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        if (playerId == null) {
            throw new BusinessException(400, "playerId 不能为空");
        }
        int effectiveLimit = (limit == null || limit <= 0) ? 30 : Math.min(limit, 100);
        return Result.ok(this.statsService.getTeamPrivatePlayerGameLog(
                Long.valueOf(tid), teamId, playerId, effectiveLimit, gameMode));
    }

    /**
     * 任务 #806：球队正式赛事逐场比赛列表（MY TEAM 联盟口径视图）。
     * <p>口径：本租户 + 未软删（比赛与赛事）+ event_scope='official'（空回退 official）+
     * 主/客队=teamId；含全部状态（scheduled/live/final/…，前端列表显示状态标签）；
     * 按 gameTime 降序（SQL 层，ISO 字符串降序=时间降序，null 后置）。</p>
     * <p>过滤：eventIds（逗号分隔，优先）/eventId（单值，兼容）/years/gameMode 可选——
     * years 按比赛年份（gameday 优先、gameTime 前缀回退）Java 层过滤；gameMode 归一化
     * （BASEBALL/SOFTBALL）后按赛事 gameMode 过滤（空值回退 BASEBALL，照 standings
     * gameFilterOptions 口径）；内存分页（照 getStandings 模式）。</p>
     * <p>任务 #815 评审：分页 long 计算（page*size int 溢出不再 500）＋size 上限 500
     * （对齐 getStandings）；多选赛事 eventIds 全量下推（过滤器与逐场列表口径对应）。</p>
     * <p>权限：assertCanManageTeam（unrestricted 直通；受限须 teamIds 命中本队）——与
     * private-games 同模式（MY TEAM 页专用端点，门户不暴露）。</p>
     * <p>行：id/eventId/eventName/gameTime/gameday/status/homeTeamId/awayTeamId/homeScore/
     * awayScore/isHome/opponentId/opponentName——对手名含已解散球队
     * （findByIdInIncludingDissolved，历史对手仍可读）；PageResult 分页（list/total）。</p>
     */
    @GetMapping(value={"/{teamId}/official-games"})
    public Result<PageResult<Map<String, Object>>> officialGames(@PathVariable Long teamId,
            @RequestParam(required=false) Long eventId,
            @RequestParam(required=false) String eventIds,
            @RequestParam(required=false) List<String> years,
            @RequestParam(required=false) String gameMode,
            @RequestParam(required=false) Integer page,
            @RequestParam(required=false) Integer size) {
        this.resourceGuard.assertCanManageTeam(teamId);
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Set<Long> parsedEventIds = TeamApi.parseEventIdSet(eventIds);
        Set<Long> eventFilter = (parsedEventIds.isEmpty() && eventId != null) ? Set.of(eventId) : parsedEventIds;
        String gm = TeamApi.normalizeGameModeParam(gameMode);
        Set<String> yearSet = years == null ? Set.of() : years.stream()
                .filter(y -> y != null && !y.isBlank())
                .map(String::trim)
                .collect(Collectors.toSet());
        List<Game> kept = this.gameRepository.findOfficialGamesForTeam(Long.valueOf(tid), teamId).stream()
                .filter(g -> eventFilter.isEmpty() || (g.getEventId() != null && eventFilter.contains(g.getEventId())))
                .filter(g -> yearSet.isEmpty() || yearSet.contains(this.gameYear(g)))
                .toList();
        if (kept.isEmpty()) {
            return Result.okEmpty(PageResult.of(List.of(), 0L));
        }
        // 赛事映射一次查询复用：gameMode 过滤（空值回退 BASEBALL，照 standings gameFilterOptions 口径）＋赛事名映射；
        // 对手名映射含已解散球队（历史对手仍可读，照 standings 队名口径）
        List<Long> keptEventIds = kept.stream().map(Game::getEventId).filter(Objects::nonNull).distinct().toList();
        Map<Long, Event> eventMap = keptEventIds.isEmpty() ? Map.of()
                : this.eventRepository.findAllById(keptEventIds).stream()
                        .collect(Collectors.toMap(Event::getId, e -> e, (a, b) -> a));
        kept = kept.stream().filter(g -> TeamApi.matchesGameMode(g, eventMap, gm)).toList();
        if (kept.isEmpty()) {
            return Result.okEmpty(PageResult.of(List.of(), 0L));
        }
        Map<Long, String> eventNames = new LinkedHashMap<Long, String>();
        for (Event ev : eventMap.values()) {
            eventNames.put(ev.getId(), Objects.toString(ev.getName(), ""));
        }
        List<Long> opponentIds = kept.stream()
                .map(g -> teamId.equals(g.getHomeTeamId()) ? g.getAwayTeamId() : g.getHomeTeamId())
                .filter(Objects::nonNull).distinct().toList();
        Map<Long, String> opponentNames = opponentIds.isEmpty() ? Map.of()
                : this.teamRepository.findByIdInIncludingDissolved(opponentIds).stream()
                        .collect(Collectors.toMap(Team::getId, t -> Objects.toString(t.getName(), ""), (a, b) -> a));
        List<Map<String, Object>> rows = kept.stream()
                .map(g -> this.officialGameRow(g, teamId, eventNames, opponentNames))
                .collect(Collectors.toList());
        long total = rows.size();
        // 任务 #815 评审：分页 long 计算（page*size int 溢出不再 500）＋size 上限 500（对齐 getStandings）
        int p = Math.max(1, page == null ? 1 : page);
        int ps = Math.min(500, Math.max(1, size == null ? 20 : size));
        long from = (long)(p - 1) * (long)ps;
        if (from >= total) {
            return Result.ok(PageResult.of(List.of(), total));
        }
        int to = (int)Math.min(from + (long)ps, total);
        return Result.ok(PageResult.of(new ArrayList<>(rows.subList((int)from, to)), total));
    }

    /** 任务 #815 评审：逗号分隔 eventIds 解析（非法项跳过，空串回空集）。 */
    private static Set<Long> parseEventIdSet(String eventIds) {
        if (eventIds == null || eventIds.isBlank()) {
            return Set.of();
        }
        Set<Long> out = new LinkedHashSet<Long>();
        for (String s : eventIds.split(",")) {
            String t = s.trim();
            if (t.isEmpty()) continue;
            try {
                out.add(Long.valueOf(t));
            } catch (NumberFormatException ignored) {
            }
        }
        return out;
    }

    /** 任务 #815 评审：gameMode 归一化（照 StatsService.normalizeGameMode：BASEBALL/SOFTBALL 之外回 null）。 */
    private static String normalizeGameModeParam(String gameMode) {
        if (gameMode == null) {
            return null;
        }
        String t = gameMode.trim().toUpperCase(Locale.ROOT);
        if ("BASEBALL".equals(t) || "SOFTBALL".equals(t)) {
            return t;
        }
        return null;
    }

    /** 任务 #815 评审：gameMode 过滤——赛事 gameMode 空值回退 BASEBALL，照 standings gameFilterOptions SQL 口径。 */
    private static boolean matchesGameMode(Game g, Map<Long, Event> eventMap, String gm) {
        if (gm == null) {
            return true;
        }
        Event ev = g.getEventId() == null ? null : (Event)eventMap.get(g.getEventId());
        String em = ev == null || ev.getGameMode() == null || ev.getGameMode().isBlank()
                ? "BASEBALL" : ev.getGameMode();
        return gm.equals(em);
    }

    /** 比赛年份：gameday 优先、gameTime 前缀回退；两者都缺时 null（不会命中年份过滤）。 */
    private String gameYear(Game g) {
        if (g.getGameday() != null && g.getGameday().length() >= 4) {
            return g.getGameday().substring(0, 4);
        }
        return g.getGameTime() != null && g.getGameTime().length() >= 4
                ? g.getGameTime().substring(0, 4) : null;
    }

    /** 任务 #806：official-games 行构造（isHome 由主客判断；映射缺省 null）。 */
    private Map<String, Object> officialGameRow(Game g, Long teamId, Map<Long, String> eventNames, Map<Long, String> opponentNames) {
        boolean isHome = teamId.equals(g.getHomeTeamId());
        Long opponentId = isHome ? g.getAwayTeamId() : g.getHomeTeamId();
        Map<String, Object> row = new LinkedHashMap<String, Object>();
        row.put("id", g.getId());
        row.put("eventId", g.getEventId());
        row.put("eventName", g.getEventId() == null ? null : eventNames.get(g.getEventId()));
        row.put("gameTime", g.getGameTime());
        row.put("gameday", g.getGameday());
        row.put("status", g.getStatus());
        row.put("homeTeamId", g.getHomeTeamId());
        row.put("awayTeamId", g.getAwayTeamId());
        row.put("homeScore", g.getHomeScore());
        row.put("awayScore", g.getAwayScore());
        row.put("isHome", isHome);
        row.put("opponentId", opponentId);
        row.put("opponentName", opponentId == null ? null : opponentNames.get(opponentId));
        return row;
    }

    @Generated
    public TeamApi(TeamService teamService, EventRepository eventRepository, GameRepository gameRepository, TeamRepository teamRepository, EventTeamRepository eventTeamRepository, ResourceGuard resourceGuard, TenantQueryPolicyService tenantQueryPolicyService, StatsService statsService) {
        this.teamService = teamService;
        this.eventRepository = eventRepository;
        this.gameRepository = gameRepository;
        this.teamRepository = teamRepository;
        this.eventTeamRepository = eventTeamRepository;
        this.resourceGuard = resourceGuard;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
        this.statsService = statsService;
    }
}

