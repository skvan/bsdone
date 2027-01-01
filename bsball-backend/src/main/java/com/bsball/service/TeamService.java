/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.common.PageResult
 *  com.bsball.common.PaginationSupport
 *  com.bsball.core.CurrentUserHolder
 *  com.bsball.exception.BusinessException
 *  com.bsball.model.dto.TeamOptionDto
 *  com.bsball.model.entity.League
 *  com.bsball.model.entity.Team
 *  com.bsball.repository.LeagueRepository
 *  com.bsball.repository.TeamRepository
 *  com.bsball.service.PersonnelHistoryRecorder
 *  com.bsball.service.TeamService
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
import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.ManagedTeamDto;
import com.bsball.model.dto.PlayerTeamEntryDto;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.Team;
import com.bsball.model.entity.TeamManager;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamManagerRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.bsball.utils.ChinaRegionGroups;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.Generated;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/*
 * Exception performing whole class analysis ignored.
 */
@Service
public class TeamService {
    private final TeamRepository teamRepository;
    private final AccountScopeService accountScopeService;
    private final ScopeQuerySupport scopeQuerySupport;
    private final ResourceGuard resourceGuard;
    private final PersonnelHistoryRecorder personnelHistoryRecorder;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final TeamManagerRepository teamManagerRepository;
    private final ApiPermissionService apiPermissionService;
    private final GameRepository gameRepository;
    private final PlayerTeamRepository playerTeamRepository;
    private final PlayerRepository playerRepository;
    private final PlayerTeamService playerTeamService;

    /**
     * @deprecated 不带区划过滤的旧重载，仅为兼容存量调用方而保留；
     *             请改用 {@link #list(Integer, Integer, String, String, String, String)} 并显式传
     *             {@code region}/{@code provinceAdcode}（缺省即全区，行为与本方法一致）。
     */
    @Deprecated
    public PageResult<Team> list(Integer page, Integer pageSize, String sortProp, String sortOrder) {
        return this.list(page, pageSize, sortProp, sortOrder, null, null);
    }

    /**
     * Issue #751 P1：球队列表按大区/省份过滤。
     *
     * <p>{@code region} 缺省/空串/{@code ALL} 时与改动前行为完全一致；{@code provinceAdcode} 与
     * {@code region} 同时给出时取交集（省份不属该区已由解析层报 400）。球队地区命中口径见
     * {@link com.bsball.service.query.TeamRegionPredicate}（省份空值时可回退 city 前两位）。</p>
     *
     * @param region         大区 code，如 {@code NORTH}；缺省/空/ALL 表示不过滤
     * @param provinceAdcode 6 位省份 adcode；缺省表示不按省收窄
     * @return 分页结果
     */
    public PageResult<Team> list(Integer page, Integer pageSize, String sortProp, String sortOrder,
            String region, String provinceAdcode) {
        ChinaRegionGroups.Selection regionSelection = ChinaRegionGroups.resolve(region, provinceAdcode);
        boolean global = this.tenantQueryPolicyService.isGlobalQueryMode();
        Long tid = global ? null : Long.valueOf(this.tenantQueryPolicyService.requiredTenantId());
        List<Long> regionTeamIds = this.regionTeamIds(tid, regionSelection);
        if (regionTeamIds != null && regionTeamIds.isEmpty()) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        Pageable p = this.buildPageable(page, pageSize, sortProp, sortOrder);
        Page result;
        if (global) {
            result = regionTeamIds == null
                    ? this.teamRepository.findByDeletedAtIsNull(p)
                    : this.teamRepository.findByIdInAndDeletedAtIsNull((Collection)regionTeamIds, p);
        } else {
            EffectiveScope scope = this.accountScopeService.resolveCurrent();
            List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid.longValue());
            List<Long> effectiveIds = TeamService.intersectIds(visibleTeamIds, regionTeamIds);
            if (effectiveIds != null && effectiveIds.isEmpty()) {
                return PageResult.of((List)List.of(), (long)0L);
            }
            result = effectiveIds == null
                    ? this.teamRepository.findByTenantIdAndDeletedAtIsNull(tid, p)
                    : this.teamRepository.findByTenantIdAndIdInAndDeletedAtIsNull(tid, (Collection)effectiveIds, p);
        }
        return PageResult.of((List)result.getContent(), (long)result.getTotalElements());
    }

    private List<Long> regionTeamIds(Long tid, ChinaRegionGroups.Selection selection) {
        if (selection == null) {
            return null;
        }
        return this.teamRepository.findIdsByRegion(tid, (Collection)selection.cityPrefixes());
    }

    /**
     * 可见球队集合与区域球队集合取交集；{@code visibleTeamIds} 为 {@code null} 表示不受限（直接采用区域集合）。
     */
    static List<Long> intersectIds(List<Long> visibleTeamIds, List<Long> regionTeamIds) {
        if (visibleTeamIds == null) {
            return regionTeamIds;
        }
        if (regionTeamIds == null) {
            return visibleTeamIds;
        }
        List<Long> intersection = new ArrayList<>(visibleTeamIds);
        intersection.retainAll(regionTeamIds);
        return intersection;
    }

    public List<TeamOptionDto> listForSelect() {
        if (this.tenantQueryPolicyService.isGlobalQueryMode()) {
            return this.teamRepository.findAllForSelect();
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid);
        List<TeamOptionDto> out;
        if (visibleTeamIds == null) {
            out = new ArrayList<>(this.teamRepository.findForSelectByTenantId(Long.valueOf(tid)));
        } else if (visibleTeamIds.isEmpty()) {
            out = new ArrayList<>();
        } else {
            out = new ArrayList<>(this.teamRepository.findForSelectByTenantIdAndIdIn(Long.valueOf(tid), visibleTeamIds));
        }
        // Issue #873：非管理上下文（快速记录/公开读取）补充当前账号可用的快速球队；管理上下文保持仅正式球队
        if (!ScopeContextHolder.isManage() && scope != null) {
            List<TeamOptionDto> quick;
            if (scope.isUnrestrictedInTenant()) {
                quick = this.teamRepository.findQuickTeamOptionsByTenant(Long.valueOf(tid));
            } else {
                quick = new ArrayList<>();
                for (Long ownerTeamId : scope.getTeamIds()) {
                    quick.addAll(this.teamRepository.findQuickTeamOptionsByOwner(Long.valueOf(tid), ownerTeamId));
                }
            }
            out.addAll(quick);
        }
        return out;
    }

    public Team get(Long id) {
        Team t = this.teamRepository.findById(id).orElse(null);
        if (t == null || t.getDeletedAt() != null) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(t.getTenantId(), tid)) {
            return null;
        }
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        // Issue #873：快速球队仅归属球队负责人/管理员可见；其他账号隐藏（回 null，不弹权限提示）
        if (Team.SCOPE_QUICK.equals(t.getTeamScope())) {
            if (t.getQuickOwnerTeamId() == null || scope == null
                    || !scope.canManageTeam(t.getQuickOwnerTeamId().longValue())) {
                return null;
            }
            return t;
        }
        List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid);
        if (visibleTeamIds != null && !visibleTeamIds.contains(id)) {
            throw new BusinessException(403, "\u65e0\u6743\u67e5\u770b\u8be5\u7403\u961f");
        }
        return t;
    }

    /**
     * 任务 #36：我管理的球队（GET /team/my-managed）。
     * <p>唯一权威 = bs_team_manager（tenant_id + user_id + status='active' 且未软删）；
     * 绝不以 team list / select-options 的可见范围推断归属（后者受 effective scope 影响，非归属关系）。</p>
     * <p>已解散（软删）与跨租户的球队一律排除；输出顺序沿用关系行顺序（去重）。</p>
     */
    public List<ManagedTeamDto> listMyManaged() {
        Long uid = CurrentUserHolder.get();
        if (uid == null) {
            throw new BusinessException(401, "请先登录");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        List<Long> teamIds = this.teamManagerRepository
                .findByUserIdAndTenantIdAndStatusAndDeletedAtIsNull(uid, Long.valueOf(tid), TeamManager.STATUS_ACTIVE)
                .stream().map(TeamManager::getTeamId).filter(Objects::nonNull).distinct().toList();
        if (teamIds.isEmpty()) {
            return List.of();
        }
        Map<Long, Team> byId = new LinkedHashMap<>();
        for (Team t : this.teamRepository.findByIdInIncludingDissolved(teamIds)) {
            if (t == null || t.getId() == null || t.getDeletedAt() != null) continue;
            if (!Objects.equals(t.getTenantId(), Long.valueOf(tid))) continue;
            byId.put(t.getId(), t);
        }
        List<ManagedTeamDto> out = new ArrayList<>();
        for (Long id : teamIds) {
            Team t = byId.get(id);
            if (t == null || Team.SCOPE_QUICK.equals(t.getTeamScope())) continue;
            out.add(new ManagedTeamDto(t.getId(), t.getName(), t.getShortName(), t.getLogo(), t.getLeagueId()));
        }
        return out;
    }

    /**
     * 创建球队（Issue #318 决策 3：创建即负责）：非超管/租管创建者自动落为球队负责人（幂等判存 + 失效范围缓存）；
     * 去联盟归属后不再接受/校验 leagueId（入参一律忽略，防旧前端回写脏数据）。
     * <p>事务性：整体 {@code @Transactional}，关系落库异常时整体回滚。
     */
    @Transactional(rollbackFor = Exception.class)
    public Team create(Team entity) {
        TeamService.normalizeBlankStringsToNull((Team)entity);
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        // 忽略入参 id（防 body 带 id 触发 merge 覆盖既有行/改写他租户行）
        entity.setId(null);
        entity.setTenantId(Long.valueOf(tid));
        entity.setLeagueId(null);
        // Issue #873：常规建队入口一律正式作用域，快速球队走专用接口
        entity.setTeamScope(Team.SCOPE_OFFICIAL);
        entity.setQuickOwnerTeamId(null);
        Team saved = (Team)this.teamRepository.save(entity);
        Long uid = CurrentUserHolder.get();
        if (uid != null && !this.apiPermissionService.isSuperAdmin(uid) && !this.apiPermissionService.isTenantAdmin(uid)) {
            this.grantCreatorAsManager(saved, uid);
        }
        return saved;
    }

    /**
     * 球队批量代建（Issue #318 起口径）：不再校验/写入联盟；非超管/租管调用者创建的每行为"创建即负责"
     * （逐队幂等落 active 负责人并失效范围缓存）；整体 {@code @Transactional}，任一行异常全量回滚。
     */
    @Transactional(rollbackFor = Exception.class)
    public List<Team> batchCreate(List<Team> items) {
        if (items == null || items.isEmpty()) {
            return List.of();
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Long uid = CurrentUserHolder.get();
        boolean admin = uid != null
                && (this.apiPermissionService.isSuperAdmin(uid) || this.apiPermissionService.isTenantAdmin(uid));
        ArrayList<Team> saved = new ArrayList<Team>(items.size());
        for (Team entity : items) {
            TeamService.normalizeBlankStringsToNull((Team)entity);
            entity.setId(null);
            entity.setTenantId(Long.valueOf(tid));
            entity.setLeagueId(null);
            entity.setTeamScope(Team.SCOPE_OFFICIAL);
            entity.setQuickOwnerTeamId(null);
            Team row = (Team)this.teamRepository.save(entity);
            if (!admin && uid != null) {
                this.grantCreatorAsManager(row, uid);
            }
            saved.add(row);
        }
        return saved;
    }

    /** 创建即负责（Issue #318 决策 3）：受限身份创建球队后落 active 负责人（幂等判存）并失效其范围缓存。 */
    private void grantCreatorAsManager(Team team, Long uid) {
        if (this.teamManagerRepository.findByTeamIdAndUserIdAndDeletedAtIsNull(team.getId(), uid).isEmpty()) {
            LocalDateTime now = LocalDateTime.now();
            TeamManager tm = new TeamManager();
            tm.setTenantId(team.getTenantId());
            tm.setTeamId(team.getId());
            tm.setUserId(uid);
            tm.setStatus(TeamManager.STATUS_ACTIVE);
            tm.setCreatedAt(now);
            tm.setUpdatedAt(now);
            this.teamManagerRepository.save(tm);
        }
        this.accountScopeService.evictUserScopeCacheAfterCommit(uid);
    }

    public Team update(Long id, Team entity) {
        Team existing = this.teamRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null
                || Team.SCOPE_QUICK.equals(existing.getTeamScope())) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u4fee\u6539\u8be5\u7403\u961f");
        }
        this.resourceGuard.assertCanManageTeam(id);
        entity.setId(id);
        entity.setCreatedAt(existing.getCreatedAt());
        entity.setTenantId(Long.valueOf(tid));
        entity.setTeamScope(existing.getTeamScope());
        entity.setQuickOwnerTeamId(existing.getQuickOwnerTeamId());
        TeamService.normalizeBlankStringsToNull((Team)entity);
        // 去联盟归属（Issue #318）：忽略入参 leagueId（球队不再有联盟归属）
        entity.setLeagueId(null);
        Team before = PersonnelHistoryRecorder.snapshotTeam((Team)existing);
        Team saved = (Team)this.teamRepository.save(entity);
        this.personnelHistoryRecorder.afterTeamUpdate(before, saved);
        return saved;
    }

    /**
     * 球队解散（批次 3b，Task 3.11 / spec §6.7）：由“软删一行”升级为完整解散语义。
     * <p>顺序：幂等返回 → 租户校验（跨租户 403）→ ResourceGuard 写权限 → <b>解散守卫</b>（存在未开打比赛则 400）
     * → <b>批量球员离队</b>（复用 PlayerTeamService 流水线，逐球员置解散队经历 current=false、产生 leave 沿革、镜像重算）
     * → <b>负责人指派失效</b>（active → inactive + 软删 + 逐人失效范围缓存）→ 软删球队 + <b>解散沿革</b>。
     * <p>守卫口径：以 Game 的 {@code status} 为准，非 {@code final}/{@code cancelled} 视为“未开打/未完成”。
     */
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        Team existing = this.teamRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null) {
            return;
        }
        if (Team.SCOPE_QUICK.equals(existing.getTeamScope())) {
            throw new BusinessException(400, "\u5feb\u901f\u7403\u961f\u4e0d\u652f\u6301\u89e3\u6563\u64cd\u4f5c");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u5220\u9664\u8be5\u7403\u961f");
        }
        this.resourceGuard.assertCanManageTeam(id);
        if (this.gameRepository.countPendingGamesByTeamId(id) > 0L) {
            throw new BusinessException(400, "\u5b58\u5728\u672a\u5f00\u6253\u7684\u6bd4\u8d5b\uff0c\u8bf7\u5148\u5904\u7406\u8d5b\u7a0b");
        }
        if (!this.resourceGuard.isCurrentUserSuperAdmin()) {
            // 历史数据处置权（spec §6.10）：非超管解散 = 归还（软删 + 平台资产标记），不改 tenant_id
            existing.setPlatformOwned(Boolean.TRUE);
        }
        this.dissolveTeamPlayers(existing);
        this.deactivateTeamManagers(existing);
        existing.setDeletedAt(LocalDateTime.now());
        existing.setDeletedBy(CurrentUserHolder.get());
        this.teamRepository.save(existing);
        this.personnelHistoryRecorder.afterTeamDissolve(existing);
    }

    /**
     * 解散级联（b）：该队所有 {@code current = true} 经历的球员批量离队。
     * 复用 {@link PlayerTeamService} 流水线：desired 保留既有全部经历，仅将“解散队”经历置 current=false（其余原样），
     * 因此 {@code toDelete} 恒空、不产生静默软删；沿革经 {@code recordPlayerTeamTransitions} 产生 leave；
     * 镜像重算（无其他当前队 → 自由球员）。
     */
    private void dissolveTeamPlayers(Team team) {
        List<PlayerTeam> currentEntries = this.playerTeamRepository.findCurrentEntriesByTeamId(team.getId());
        if (currentEntries.isEmpty()) {
            return;
        }
        List<Long> playerIds = currentEntries.stream()
                .map(PlayerTeam::getPlayerId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (playerIds.isEmpty()) {
            return;
        }
        for (Player player : this.playerRepository.findByDeletedAtIsNullAndIdIn(playerIds)) {
            this.dissolvePlayerFromTeam(player, team.getId());
        }
    }

    private void dissolvePlayerFromTeam(Player player, Long teamId) {
        List<PlayerTeam> existing = this.playerTeamRepository
                .findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(player.getId());
        List<PlayerTeamEntryDto> desired = new ArrayList<>(existing.size());
        for (PlayerTeam e : existing) {
            boolean stillCurrent = Boolean.TRUE.equals(e.getCurrent())
                    && !Objects.equals(e.getTeamId(), teamId);
            desired.add(new PlayerTeamEntryDto(e.getId(), e.getTeamId(), null, e.getNumber(),
                    e.getPositionsList(), stillCurrent, e.getSort()));
        }
        PlayerTeamService.PlayerTeamSyncPlan plan = this.playerTeamService.plan(player, desired, true);
        this.playerTeamService.applyMirror(player, plan);
        Player saved = (Player)this.playerRepository.save(player);
        this.playerTeamService.persistPlan(saved.getId(), plan);
        Long joinRecordId = this.personnelHistoryRecorder.recordPlayerTeamTransitions(
                saved, plan.beforeCurrentTeamIds(), plan.afterCurrentTeamIds());
        if (joinRecordId != null) {
            saved.setCurrentJoinRecordId(joinRecordId);
            this.playerRepository.save(saved);
        }
    }

    /** 解散级联（c）：该队 active 负责人指派置 inactive + 软删，逐人记失效沿革 + 失效其范围缓存（后置提交）。 */
    private void deactivateTeamManagers(Team team) {
        List<TeamManager> actives = this.teamManagerRepository
                .findByTeamIdAndStatusAndDeletedAtIsNull(team.getId(), TeamManager.STATUS_ACTIVE);
        if (actives.isEmpty()) {
            return;
        }
        Long uid = CurrentUserHolder.get();
        LocalDateTime now = LocalDateTime.now();
        for (TeamManager tm : actives) {
            tm.setStatus(TeamManager.STATUS_INACTIVE);
            tm.setDeletedAt(now);
            tm.setDeletedBy(uid);
            this.teamManagerRepository.save(tm);
            if (tm.getUserId() != null) {
                this.personnelHistoryRecorder.recordTeamManagerRemoved(
                        team.getId(), team.getTenantId(), tm.getUserId());
                this.accountScopeService.evictUserScopeCacheAfterCommit(tm.getUserId());
            }
        }
    }

    private static void normalizeBlankStringsToNull(Team t) {
        if (t == null) {
            return;
        }
        if (t.getName() != null && t.getName().isBlank()) {
            t.setName(null);
        }
        if (t.getNameEn() != null && t.getNameEn().isBlank()) {
            t.setNameEn(null);
        }
        if (t.getShortName() != null && t.getShortName().isBlank()) {
            t.setShortName(null);
        }
        if (t.getLogo() != null && t.getLogo().isBlank()) {
            t.setLogo(null);
        }
        if (t.getWordmark() != null && t.getWordmark().isBlank()) {
            t.setWordmark(null);
        }
        if (t.getBgImage() != null && t.getBgImage().isBlank()) {
            t.setBgImage(null);
        }
        if (t.getCity() != null && t.getCity().isBlank()) {
            t.setCity(null);
        }
        if (t.getProvinceAdcode() != null && t.getProvinceAdcode().isBlank()) {
            t.setProvinceAdcode(null);
        }
        if (t.getCityAdcode() != null && t.getCityAdcode().isBlank()) {
            t.setCityAdcode(null);
        }
        if (t.getStadium() != null && t.getStadium().isBlank()) {
            t.setStadium(null);
        }
        if (t.getDescription() != null && t.getDescription().isBlank()) {
            t.setDescription(null);
        }
        if (t.getContactPhone() != null && t.getContactPhone().isBlank()) {
            t.setContactPhone(null);
        }
        if (t.getContactEmail() != null && t.getContactEmail().isBlank()) {
            t.setContactEmail(null);
        }
        if (t.getContactPerson() != null && t.getContactPerson().isBlank()) {
            t.setContactPerson(null);
        }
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
    public TeamService(TeamRepository teamRepository, AccountScopeService accountScopeService, ScopeQuerySupport scopeQuerySupport, ResourceGuard resourceGuard, PersonnelHistoryRecorder personnelHistoryRecorder, TenantQueryPolicyService tenantQueryPolicyService, TeamManagerRepository teamManagerRepository, ApiPermissionService apiPermissionService, GameRepository gameRepository, PlayerTeamRepository playerTeamRepository, PlayerRepository playerRepository, PlayerTeamService playerTeamService) {
        this.teamRepository = teamRepository;
        this.accountScopeService = accountScopeService;
        this.scopeQuerySupport = scopeQuerySupport;
        this.resourceGuard = resourceGuard;
        this.personnelHistoryRecorder = personnelHistoryRecorder;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
        this.teamManagerRepository = teamManagerRepository;
        this.apiPermissionService = apiPermissionService;
        this.gameRepository = gameRepository;
        this.playerTeamRepository = playerTeamRepository;
        this.playerRepository = playerRepository;
        this.playerTeamService = playerTeamService;
    }
}

