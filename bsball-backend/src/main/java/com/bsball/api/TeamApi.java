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
import com.bsball.service.TeamService;
import com.bsball.service.TenantQueryPolicyService;
import jakarta.validation.Valid;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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

    @Generated
    public TeamApi(TeamService teamService, EventRepository eventRepository, GameRepository gameRepository, TeamRepository teamRepository, EventTeamRepository eventTeamRepository, ResourceGuard resourceGuard, TenantQueryPolicyService tenantQueryPolicyService) {
        this.teamService = teamService;
        this.eventRepository = eventRepository;
        this.gameRepository = gameRepository;
        this.teamRepository = teamRepository;
        this.eventTeamRepository = eventTeamRepository;
        this.resourceGuard = resourceGuard;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
    }
}

