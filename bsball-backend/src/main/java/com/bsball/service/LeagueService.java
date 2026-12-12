/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.common.PageResult
 *  com.bsball.common.PaginationSupport
 *  com.bsball.core.CurrentUserHolder
 *  com.bsball.exception.BusinessException
 *  com.bsball.model.entity.League
 *  com.bsball.repository.LeagueRepository
 *  com.bsball.service.LeagueService
 *  com.bsball.service.PersonnelHistoryRecorder
 *  com.bsball.service.TenantQueryPolicyService
 *  lombok.Generated
 *  org.springframework.data.domain.Page
 *  org.springframework.data.domain.PageRequest
 *  org.springframework.data.domain.Pageable
 *  org.springframework.data.domain.Sort
 *  org.springframework.data.domain.Sort$Direction
 *  org.springframework.stereotype.Service
 *  org.springframework.transaction.annotation.Transactional
 */
package com.bsball.service;

import com.bsball.common.PageResult;
import com.bsball.common.PaginationSupport;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.LeagueTeamRegionSyncResultDto;
import com.bsball.model.entity.League;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.bsball.utils.ChinaRegionGroups;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import lombok.Generated;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeagueService {
    private final LeagueRepository leagueRepository;
    private final AccountScopeService accountScopeService;
    private final ScopeQuerySupport scopeQuerySupport;
    private final ResourceGuard resourceGuard;
    private final PersonnelHistoryRecorder personnelHistoryRecorder;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final LeagueProvisionService leagueProvisionService;
    private final ApiPermissionService apiPermissionService;
    private final EventRepository eventRepository;
    private final GameRepository gameRepository;
    private final TeamRepository teamRepository;

    /**
     * @deprecated 不带区划过滤的旧重载，仅为兼容存量调用方而保留；
     *             请改用 {@link #list(Integer, Integer, String, String, String, String)} 并显式传
     *             {@code region}/{@code provinceAdcode}（缺省即全区，行为与本方法一致）。
     */
    @Deprecated
    public PageResult<League> list(Integer page, Integer pageSize, String sortProp, String sortOrder) {
        return this.list(page, pageSize, sortProp, sortOrder, null, null);
    }

    /**
     * Issue #751 P3：联盟列表按大区/省份过滤（与 TeamService.list 的 region 过滤语义逐字一致）。
     *
     * <p>{@code region} 缺省/空串/{@code ALL} 时与改动前行为完全一致；{@code provinceAdcode} 与
     * {@code region} 同时给出时取交集（省份不属该区已由解析层报 400）。联盟地区命中口径见
     * {@link LeagueRepository#findIdsByRegion}（与 {@code TeamRepository.findIdsByRegion} 同一规则：
     * {@code substring(coalesce(provinceAdcode, cityAdcode), 1, 2)} 命中目标前缀集合）；
     * 无 adcode 的联盟 {@code substring(null)} 不参与匹配即自然不命中，只在全区出现。</p>
     *
     * @param region         大区 code，如 {@code NORTH}；缺省/空/ALL 表示不过滤
     * @param provinceAdcode 6 位省份 adcode；缺省表示不按省收窄
     * @return 分页结果
     */
    public PageResult<League> list(Integer page, Integer pageSize, String sortProp, String sortOrder,
            String region, String provinceAdcode) {
        ChinaRegionGroups.Selection regionSelection = ChinaRegionGroups.resolve(region, provinceAdcode);
        boolean global = this.tenantQueryPolicyService.isGlobalQueryMode();
        Long tid = global ? null : Long.valueOf(this.tenantQueryPolicyService.requiredTenantId());
        List<Long> regionLeagueIds = this.regionLeagueIds(tid, regionSelection);
        if (regionLeagueIds != null && regionLeagueIds.isEmpty()) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        Pageable p = this.buildPageable(page, pageSize, sortProp, sortOrder);
        Page result;
        if (global) {
            result = regionLeagueIds == null
                    ? this.leagueRepository.findByDeletedAtIsNull(p)
                    : this.leagueRepository.findByIdInAndDeletedAtIsNull((Collection)regionLeagueIds, p);
        } else {
            EffectiveScope scope = this.accountScopeService.resolveCurrent();
            List<Long> visibleLeagueIds = this.scopeQuerySupport.visibleLeagueIds(scope);
            List<Long> effectiveIds = LeagueService.intersectIds(visibleLeagueIds, regionLeagueIds);
            if (effectiveIds != null && effectiveIds.isEmpty()) {
                return PageResult.of((List)List.of(), (long)0L);
            }
            result = effectiveIds == null
                    ? this.leagueRepository.findByTenantIdAndDeletedAtIsNull(Long.valueOf(tid), p)
                    : this.leagueRepository.findByTenantIdAndIdInAndDeletedAtIsNull(Long.valueOf(tid), (Collection)effectiveIds, p);
        }
        return PageResult.of((List)result.getContent(), (long)result.getTotalElements());
    }

    private List<Long> regionLeagueIds(Long tid, ChinaRegionGroups.Selection selection) {
        if (selection == null) {
            return null;
        }
        return this.leagueRepository.findIdsByRegion(tid, (Collection)selection.cityPrefixes());
    }

    /**
     * 可见联盟集合与区域联盟集合取交集；{@code visibleLeagueIds} 为 {@code null} 表示不受限（直接采用区域集合）。
     */
    static List<Long> intersectIds(List<Long> visibleLeagueIds, List<Long> regionLeagueIds) {
        if (visibleLeagueIds == null) {
            return regionLeagueIds;
        }
        if (regionLeagueIds == null) {
            return visibleLeagueIds;
        }
        List<Long> intersection = new ArrayList<>(visibleLeagueIds);
        intersection.retainAll(regionLeagueIds);
        return intersection;
    }

    public League get(Long id) {
        League league = this.leagueRepository.findById(id).orElse(null);
        if (league == null || league.getDeletedAt() != null) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(league.getTenantId(), tid)) {
            return null;
        }
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        List<Long> visibleLeagueIds = this.scopeQuerySupport.visibleLeagueIds(scope);
        if (visibleLeagueIds != null && !visibleLeagueIds.contains(id)) {
            throw new BusinessException(403, "\u65e0\u6743\u67e5\u770b\u8be5\u8054\u76df");
        }
        return league;
    }

    public League create(League entity) {
        return this.createInternal(entity);
    }

    /**
     * 门户自助建联盟入口（批次 3a，Task 3.3）：按当前登录用户角色分派。
     * 门户角色（member / team_manager / league_organizer）且非超管 / 租管 → 走审批链路
     * （LeagueProvisionService.submitOrCreate，按租户开关落申请或直建）；
     * 其余（超管 / 租管 / 未登录 / 无门户角色）→ 直建并返回。
     */
    public Map<String, Object> createForCurrentUser(League body) {
        Long uid = CurrentUserHolder.get();
        if (uid != null
                && !this.apiPermissionService.isSuperAdmin(uid)
                && !this.apiPermissionService.isTenantAdmin(uid)
                && this.apiPermissionService.hasAnyRoleCode(uid, "member", "team_manager", "league_organizer")) {
            return this.leagueProvisionService.submitOrCreate(uid, body);
        }
        League created = this.createInternal(body);
        return Map.of("pending", false, "id", created.getId());
    }

    /** 供批次 3 自助建联盟流程复用（本批仅拆分，行为不变）：租户取自当前请求上下文。 */
    public League createInternal(League entity) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        return this.createInternalForTenant(entity, tid);
    }

    /**
     * 指定租户建联盟（批次 3a 评审修复 I1）：供跨租户审批（LeagueProvisionService.approve）复用，
     * 确保联盟落库租户 == 申请租户，而非审核者上下文租户（超管全局 token 下上下文租户为 0）。
     * createInternal 保持原语义（上下文租户）；本方法仅新增显式租户入参，不改变原路径行为。
     * 批 3a 沉淀⑪硬化：直建路径补 name 长度守卫（len>200 → 400），与 submitOrCreate 待审分支同口径
     * （bs_league.name 列定义 length=200）。
     * Issue #751 P3 评审 Minor 2：本方法是「审批回填」与「免审批直建」两条路径的唯一收口点，故在此对
     * provinceAdcode/cityAdcode 做空串/空白串→null 归一（口径来源 TeamService.normalizeBlankStringsToNull），
     * 保证同一份表单在两种租户开关下落库一致——否则按区过滤用 substring(coalesce(province,city),1,2)，
     * coalesce 不跳空串，'' 会让联盟在任何大区都不命中。
     */
    public League createInternalForTenant(League entity, long tenantId) {
        entity.setTenantId(Long.valueOf(tenantId));
        String name = entity.getName() == null ? "" : entity.getName().trim();
        if (name.isEmpty()) {
            throw new BusinessException(400, "\u8054\u76df\u540d\u79f0\u4e0d\u80fd\u4e3a\u7a7a");
        }
        if (name.length() > 200) {
            throw new BusinessException(400, "\u8054\u76df\u540d\u79f0\u8fc7\u957f");
        }
        entity.setName(name);
        // Issue #751 P3：adcode 空串/空白串归一为 null（口径同 TeamService.normalizeBlankStringsToNull）。
        if (LeagueService.isBlank(entity.getProvinceAdcode())) {
            entity.setProvinceAdcode(null);
        }
        if (LeagueService.isBlank(entity.getCityAdcode())) {
            entity.setCityAdcode(null);
        }
        if (this.leagueRepository.existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNull(Long.valueOf(tenantId), name)) {
            throw new BusinessException(400, "\u8054\u76df\u540d\u79f0\u5df2\u5b58\u5728");
        }
        return (League)this.leagueRepository.save(entity);
    }

    public League update(Long id, League entity) {
        String name;
        League existing = this.leagueRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u4fee\u6539\u8be5\u8054\u76df");
        }
        this.resourceGuard.assertCanManageLeague(id);
        String string = name = entity.getName() == null ? "" : entity.getName().trim();
        if (name.isEmpty()) {
            throw new BusinessException(400, "\u8054\u76df\u540d\u79f0\u4e0d\u80fd\u4e3a\u7a7a");
        }
        entity.setName(name);
        if (this.leagueRepository.existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNullAndIdNot(Long.valueOf(tid), name, id)) {
            throw new BusinessException(400, "\u8054\u76df\u540d\u79f0\u5df2\u5b58\u5728");
        }
        entity.setId(id);
        entity.setCreatedAt(existing.getCreatedAt());
        entity.setTenantId(Long.valueOf(tid));
        League before = PersonnelHistoryRecorder.snapshotLeague((League)existing);
        League saved = (League)this.leagueRepository.save(entity);
        this.personnelHistoryRecorder.afterLeagueUpdate(before, saved);
        return saved;
    }

    /**
     * Issue #751 P3：把联盟的省/市 adcode 回填给参赛球队（默认值语义，绝不覆盖）。
     *
     * <p>守卫路径与 {@link #update} 一致：联赛存在且未删除（不存在/已删 404，对齐 getSpecialRules）、
     * 租户一致（否则 403）、{@code resourceGuard.assertCanManageLeague}（受限身份 403）。
     * 联盟两 adcode 任一为空 → 400（{@link ChinaRegionGroups#MESSAGE_KEY_LEAGUE_NO_ADCODE}）。</p>
     *
     * <p>参赛球队集合：league → bs_event(league_id，未删) → games（未删）→ 主/客队 id 去重。
     * 仅回填「两 adcode 均为空」的球队；已有任一 adcode → 跳过（球队自身 adcode 优先：
     * 跨区参赛把球队 adcode 改成异地即生效，联盟不变）。幂等：重复执行时全部命中 skipped。</p>
     */
    @Transactional(rollbackFor={Exception.class})
    public LeagueTeamRegionSyncResultDto syncTeamRegions(Long leagueId) {
        League league = this.leagueRepository.findById(leagueId).orElse(null);
        if (league == null || league.getDeletedAt() != null) {
            throw new BusinessException(404, "\u8054\u8d5b\u4e0d\u5b58\u5728");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(league.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u7ba1\u7406\u8be5\u8054\u76df");
        }
        this.resourceGuard.assertCanManageLeague(leagueId);
        String leagueProvince = league.getProvinceAdcode();
        String leagueCity = league.getCityAdcode();
        if (LeagueService.isBlank(leagueProvince) || LeagueService.isBlank(leagueCity)) {
            throw new BusinessException(400, "联盟未设置省/市行政区划代码，无法同步参赛球队地区",
                    ChinaRegionGroups.MESSAGE_KEY_LEAGUE_NO_ADCODE, leagueId);
        }
        List<Long> eventIds = this.eventRepository.findIdsByLeagueIdInAndTenantId(List.of(leagueId), Long.valueOf(tid));
        Set<Long> teamIds = new LinkedHashSet<>();
        if (!eventIds.isEmpty()) {
            teamIds.addAll(this.gameRepository.findDistinctHomeTeamIdsByEventIds(eventIds));
            teamIds.addAll(this.gameRepository.findDistinctAwayTeamIdsByEventIds(eventIds));
            teamIds.remove(null);
        }
        List<LeagueTeamRegionSyncResultDto.TeamUpdate> updated = new ArrayList<>();
        List<LeagueTeamRegionSyncResultDto.TeamSkip> skipped = new ArrayList<>();
        for (Long teamId : teamIds) {
            Team team = this.teamRepository.findById(teamId).orElse(null);
            if (team == null || team.getDeletedAt() != null) {
                skipped.add(new LeagueTeamRegionSyncResultDto.TeamSkip(teamId, null, "球队不存在或已删除"));
                continue;
            }
            if (!Objects.equals(team.getTenantId(), Long.valueOf(tid))) {
                skipped.add(new LeagueTeamRegionSyncResultDto.TeamSkip(teamId, team.getName(), "球队不属于本租户"));
                continue;
            }
            if (!LeagueService.isBlank(team.getProvinceAdcode()) || !LeagueService.isBlank(team.getCityAdcode())) {
                skipped.add(new LeagueTeamRegionSyncResultDto.TeamSkip(teamId, team.getName(),
                        "球队已有行政区划代码，按「球队自身 adcode 优先」不覆盖"));
                continue;
            }
            team.setProvinceAdcode(leagueProvince);
            team.setCityAdcode(leagueCity);
            this.teamRepository.save(team);
            updated.add(new LeagueTeamRegionSyncResultDto.TeamUpdate(teamId, team.getName(),
                    new LeagueTeamRegionSyncResultDto.Adcodes(null, null),
                    new LeagueTeamRegionSyncResultDto.Adcodes(leagueProvince, leagueCity)));
        }
        return new LeagueTeamRegionSyncResultDto(leagueId,
                new LeagueTeamRegionSyncResultDto.Adcodes(leagueProvince, leagueCity),
                updated, skipped, updated.size(), skipped.size());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @Transactional(rollbackFor={Exception.class})
    public void delete(Long id) {
        League existing = this.leagueRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null) {
            return;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u5220\u9664\u8be5\u8054\u76df");
        }
        this.resourceGuard.assertCanManageLeague(id);
        // 去联盟归属（Issue #318 决策 6）：解散守卫改为"名下赛事须全部已结束"，不再受球队归属阻挡
        if (this.eventRepository.countNotEndedEventsByLeague(id) > 0L) {
            throw new BusinessException(400, "请先结束联盟内全部赛事");
        }
        if (!this.resourceGuard.isCurrentUserSuperAdmin()) {
            // 历史数据处置权（spec §6.10）：非超管删除 = 归还（软删 + 平台资产标记），不改 tenant_id
            existing.setPlatformOwned(Boolean.TRUE);
        }
        existing.setDeletedAt(LocalDateTime.now());
        existing.setDeletedBy(CurrentUserHolder.get());
        this.leagueRepository.save(existing);
        this.personnelHistoryRecorder.afterLeagueDissolve(existing);
    }

    private Pageable buildPageable(Integer page, Integer pageSize, String sortProp, String sortOrder) {
        int p = page != null && page > 0 ? page : 1;
        int ps = PaginationSupport.resolvePageSize((Integer)pageSize);
        if (sortProp != null && !sortProp.isEmpty()) {
            Sort.Direction dir = "desc".equalsIgnoreCase(sortOrder) ? Sort.Direction.DESC : Sort.Direction.ASC;
            return PageRequest.of((int)(p - 1), (int)ps, (Sort)Sort.by((Sort.Direction)dir, (String[])new String[]{sortProp}));
        }
        return PageRequest.of((int)(p - 1), (int)ps);
    }

    @Generated
    public LeagueService(LeagueRepository leagueRepository, AccountScopeService accountScopeService, ScopeQuerySupport scopeQuerySupport, ResourceGuard resourceGuard, PersonnelHistoryRecorder personnelHistoryRecorder, TenantQueryPolicyService tenantQueryPolicyService, LeagueProvisionService leagueProvisionService, ApiPermissionService apiPermissionService, EventRepository eventRepository, GameRepository gameRepository, TeamRepository teamRepository) {
        this.leagueRepository = leagueRepository;
        this.accountScopeService = accountScopeService;
        this.scopeQuerySupport = scopeQuerySupport;
        this.resourceGuard = resourceGuard;
        this.personnelHistoryRecorder = personnelHistoryRecorder;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
        this.leagueProvisionService = leagueProvisionService;
        this.apiPermissionService = apiPermissionService;
        this.eventRepository = eventRepository;
        this.gameRepository = gameRepository;
        this.teamRepository = teamRepository;
    }
}

