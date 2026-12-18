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
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.ResourceGuard;
import com.bsball.service.TeamService;
import com.bsball.service.TenantQueryPolicyService;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
     * 任务 #70（数据边界二期）：MY TEAM 私人纪录分区数据（门户页显式带 X-Scope-Context: manage 调用）。
     * <p>编排说明：TeamService 与 EventService 无既有耦合，端点薄编排（本构造器扩注入，零测试改动）。
     * 私人赛事 lazy 创建只在 POST /game/private 首次建赛触发；本端点只读——未建过时 eventId=null、
     * games 空，避免浏览即建赛事。</p>
     * <p>权限：assertCanManageTeam（unrestricted 直通；受限须 teamIds 命中本队）。</p>
     * <p>返回：{eventId, privateEventName, games[], opponentOptions[]}——games 为私人赛事全部未删比赛
     * （id 升序，GameResponseDTO）；opponentOptions 为本租户全量未删球队（排除本队；
     * 宽读投影查询，供「新建私人比赛」对手下拉——受限身份对 /team/list 窄读看不到他队，故内嵌下发）。</p>
     */
    @GetMapping(value={"/{teamId}/private-games"})
    public Result<Map<String, Object>> privateGames(@PathVariable Long teamId) {
        this.resourceGuard.assertCanManageTeam(teamId);
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Event ev = this.eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(teamId, Event.SCOPE_TEAM_PRIVATE).orElse(null);
        List<GameResponseDTO> games = ev == null ? List.of()
                : this.gameRepository.findByEventIdAndDeletedAtIsNullOrderByIdAsc(ev.getId()).stream()
                        .map(GameResponseDTO::from).collect(Collectors.toList());
        List<TeamOptionDto> opponents = this.teamRepository.findForSelectByTenantId(Long.valueOf(tid)).stream()
                .filter(o -> !teamId.equals(o.id()))
                .collect(Collectors.toList());
        Map<String, Object> data = new LinkedHashMap<String, Object>();
        data.put("eventId", ev != null ? ev.getId() : null);
        data.put("privateEventName", ev != null ? ev.getName() : null);
        data.put("games", games);
        data.put("opponentOptions", opponents);
        return Result.ok(data);
    }

    @Generated
    public TeamApi(TeamService teamService, EventRepository eventRepository, GameRepository gameRepository, TeamRepository teamRepository, ResourceGuard resourceGuard, TenantQueryPolicyService tenantQueryPolicyService) {
        this.teamService = teamService;
        this.eventRepository = eventRepository;
        this.gameRepository = gameRepository;
        this.teamRepository = teamRepository;
        this.resourceGuard = resourceGuard;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
    }
}

