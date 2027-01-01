/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.common.PageResult
 *  com.bsball.common.PaginationSupport
 *  com.bsball.common.json.PositionsJsonUtil
 *  com.bsball.core.CurrentUserHolder
 *  com.bsball.exception.BusinessException
 *  com.bsball.model.dto.PlayerGameLogEntryDTO
 *  com.bsball.model.dto.PlayerOptionDto
 *  com.bsball.model.dto.PlayerStatsByEventDTO
 *  com.bsball.model.dto.TeamPlayerOptionDto
 *  com.bsball.model.entity.HistoryRecord
 *  com.bsball.model.entity.Player
 *  com.bsball.model.entity.Team
 *  com.bsball.repository.PlayerRepository
 *  com.bsball.repository.TeamRepository
 *  com.bsball.service.PersonnelHistoryRecorder
 *  com.bsball.service.PlayerService
 *  com.bsball.service.StatsService
 *  com.bsball.service.TenantQueryPolicyService
 *  jakarta.persistence.criteria.Expression
 *  jakarta.persistence.criteria.Predicate
 *  jakarta.persistence.criteria.Root
 *  jakarta.persistence.criteria.Subquery
 *  lombok.Generated
 *  org.springframework.data.domain.Page
 *  org.springframework.data.domain.PageRequest
 *  org.springframework.data.domain.Pageable
 *  org.springframework.data.domain.Sort
 *  org.springframework.data.domain.Sort$Direction
 *  org.springframework.data.jpa.domain.Specification
 *  org.springframework.stereotype.Service
 *  org.springframework.transaction.annotation.Transactional
 */
package com.bsball.service;

import com.bsball.common.PageResult;
import com.bsball.common.PaginationSupport;
import com.bsball.common.json.PositionsJsonUtil;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.PlayerGameLogEntryDTO;
import com.bsball.model.dto.PlayerOptionDto;
import com.bsball.model.dto.PlayerStatsByEventDTO;
import com.bsball.model.dto.PlayerTeamEntryDto;
import com.bsball.model.dto.TeamPlayerOptionDto;
import com.bsball.model.entity.HistoryRecord;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.Team;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.SysUserTenantRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.bsball.service.query.TeamRegionPredicate;
import com.bsball.utils.ChinaRegionGroups;
import com.bsball.service.PersonnelHistoryRecorder;
import com.bsball.service.StatsService;
import com.bsball.service.TenantQueryPolicyService;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.Generated;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/*
 * Exception performing whole class analysis ignored.
 */
@Service
public class PlayerService {
    private final PlayerRepository playerRepository;
    private final TeamRepository teamRepository;
    private final StatsService statsService;
    private final AccountScopeService accountScopeService;
    private final ScopeQuerySupport scopeQuerySupport;
    private final ResourceGuard resourceGuard;
    private final PersonnelHistoryRecorder personnelHistoryRecorder;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final PlayerTeamService playerTeamService;
    private final PlayerTeamRepository playerTeamRepository;
    private final SysConfigService sysConfigService;
    private final PlayerClaimRepository playerClaimRepository;
    private final GamePlayerStatRepository gamePlayerStatRepository;
    private final SysUserTenantRepository sysUserTenantRepository;
    private static final int PLAYER_BG_IMAGES_MAX = 5;

    /** 本人档案（SELF 通道）可编辑字段白名单；白名单外的键一律忽略。 */
    private static final Set<String> SELF_EDITABLE = Set.of(
            "height", "weight", "throwHand", "batHand", "avatar", "bgImage", "bgImages", "bgFocusConfig",
            "nickname", "nameEn", "birthDate", "birthPlace", "education", "intro", "contactPhone", "contactEmail",
            "draft", "debut", "name", "gender", "profilePositions", "contactPhonePublic", "contactEmailPublic");

    public List<PlayerOptionDto> listForSelect() {
        if (this.tenantQueryPolicyService.isGlobalQueryMode()) {
            return this.playerRepository.findAllForSelect();
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid);
        if (visibleTeamIds == null) {
            return this.playerRepository.findAllForSelectByTenantId(tid);
        }
        if (visibleTeamIds.isEmpty()) {
            return List.of();
        }
        return this.playerRepository.findAllForSelectByTenantIdAndTeamIdIn(tid, visibleTeamIds);
    }

    public List<TeamPlayerOptionDto> listTeamPlayerOptions(long teamId) {
        if (teamId <= 0L) {
            throw new BusinessException(400, "\u5fc5\u987b\u4f20\u5165\u7403\u961f ID\uff08teamId\uff09");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid);
        if (visibleTeamIds != null && !visibleTeamIds.contains(teamId)) {
            throw new BusinessException(403, "\u65e0\u6743\u67e5\u770b\u8be5\u7403\u961f\u7684\u7403\u5458");
        }
        return this.queryTeamPlayerOptions(tid, teamId);
    }

    /**
     * 阵容选人池口径的正式球队球员选项（Issue #873）：不按管理上下文可见球队过滤，返回该队正式名册。
     * <p>球员名单属门户公开数据；{@code /player/team-options} 仍走 {@link #listTeamPlayerOptions(long)} 保持 403。</p>
     */
    public List<TeamPlayerOptionDto> listTeamPlayerOptionsForPool(long teamId) {
        if (teamId <= 0L) {
            throw new BusinessException(400, "\u5fc5\u987b\u4f20\u5165\u7403\u961f ID\uff08teamId\uff09");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        return this.queryTeamPlayerOptions(tid, teamId);
    }

    /** 快速球队虚拟球员选项（Issue #873，仅归属球队快速记录上下文调用）。 */
    public List<TeamPlayerOptionDto> listQuickTeamPlayerOptions(long teamId, long ownerTeamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        List<Player> rows = this.playerRepository.findQuickTeamPlayers(tid, Long.valueOf(ownerTeamId), Long.valueOf(teamId));
        ArrayList<TeamPlayerOptionDto> out = new ArrayList<TeamPlayerOptionDto>(rows.size());
        for (Player p : rows) {
            out.add(new TeamPlayerOptionDto(p.getId(), p.getName(), p.getNumber(), p.getPositionsList(),
                    p.getBatHand(), p.getThrowHand(), p.getStatus()));
        }
        return out;
    }

    private List<TeamPlayerOptionDto> queryTeamPlayerOptions(long tid, long teamId) {
        List<Object[]> rows = this.playerTeamRepository.findTeamPlayerOptionFields(tid, teamId);
        ArrayList<TeamPlayerOptionDto> out = new ArrayList<TeamPlayerOptionDto>(rows.size());
        for (Object[] r : rows) {
            Long id = r[0] != null ? Long.valueOf(((Number)r[0]).longValue()) : null;
            String name = r[1] != null ? String.valueOf(r[1]) : null;
            String number = r[2] != null ? String.valueOf(r[2]) : null;
            String positionsRaw = r[3] != null ? String.valueOf(r[3]) : null;
            String batHand = r[4] != null ? String.valueOf(r[4]) : null;
            String throwHand = r[5] != null ? String.valueOf(r[5]) : null;
            String status = r[6] != null ? String.valueOf(r[6]) : null;
            out.add(new TeamPlayerOptionDto(id, name, number, PlayerService.parsePositionsList((String)positionsRaw), batHand, throwHand, status));
        }
        return out;
    }

    private static List<String> parsePositionsList(String raw) {
        return PositionsJsonUtil.parseList((String)raw);
    }

    /**
     * @deprecated 不带区划过滤的旧重载，仅为兼容存量调用方而保留；
     *             请改用 {@link #list(Integer, Integer, String, String, Long, List, String, String, String, String, String, String, String, String, String, String)}
     *             并显式传 {@code region}/{@code provinceAdcode}（缺省即全区，行为与本方法一致）。
     */
    @Deprecated
    public PageResult<Player> list(Integer page, Integer pageSize, String sortProp, String sortOrder, Long teamId, List<Long> ids, String keyword, String number, String position, String throwHand, String batHand, String status, String joinDateFrom, String joinDateTo) {
        return this.list(page, pageSize, sortProp, sortOrder, teamId, ids, keyword, number, position, throwHand, batHand, status, joinDateFrom, joinDateTo, null, null);
    }

    /**
     * Issue #751 P1：球员列表按大区/省份过滤。
     *
     * <p>口径：球员存在「当前球队」（{@code bs_player_team.is_current = true}）属于该区即命中；
     * 与既有 {@code teamId} 组合时取交集（同一当前经历段同时满足）。{@code teamId=0}（自由球员）
     * 叠加 region 时返回空页。{@code region} 缺省/空串/{@code ALL} 时与改动前行为完全一致。</p>
     *
     * @param region         大区 code，如 {@code NORTH}；缺省/空/ALL 表示不过滤
     * @param provinceAdcode 6 位省份 adcode；缺省表示不按省收窄
     * @return 分页结果
     */
    public PageResult<Player> list(Integer page, Integer pageSize, String sortProp, String sortOrder, Long teamId, List<Long> ids, String keyword, String number, String position, String throwHand, String batHand, String status, String joinDateFrom, String joinDateTo, String region, String provinceAdcode) {
        ChinaRegionGroups.Selection regionSelection = ChinaRegionGroups.resolve(region, provinceAdcode);
        if (teamId != null && teamId == 0L && regionSelection != null) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        boolean global = this.tenantQueryPolicyService.isGlobalQueryMode();
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        // Issue #873：快速球队（虚拟）名册查询——仅归属球队负责人/管理员可读，其他账号返回空页
        if (teamId != null && teamId > 0L) {
            Team quickTeam = this.teamRepository.findById(teamId).orElse(null);
            if (quickTeam != null && Team.SCOPE_QUICK.equals(quickTeam.getTeamScope())) {
                return this.listQuickTeamPlayers(quickTeam, tid, scope, global, page, pageSize,
                        keyword, regionSelection);
            }
        }
        List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid);
        List<Long> selfPlayerIds = this.claimedPlayerIds(tid);
        if (!global && visibleTeamIds != null && visibleTeamIds.isEmpty() && selfPlayerIds.isEmpty()) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        if (!(global || visibleTeamIds == null || teamId == null || teamId == 0L || visibleTeamIds.contains(teamId)) && selfPlayerIds.isEmpty()) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        // 受限角色（manage 窄读）不提供「自由球员」视图：无当前归属的球员（含已离队且未加入新队者）
        // 不属于任何授权球队，一律空页（找自由球员走「邀请球员」候选搜索，不属球员管理列表）
        if (!global && visibleTeamIds != null && teamId != null && teamId == 0L) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        if (ids != null && !ids.isEmpty()) {
            List<Player> rows = this.playerRepository.findByDeletedAtIsNullAndIdIn(ids);
            List<Player> list;
            if (global) {
                list = rows;
            } else {
                List<Player> tenantRows = rows.stream()
                        .filter(p -> Objects.equals(p.getTenantId(), tid))
                        .filter(p -> !Player.SCOPE_QUICK.equals(p.getPlayerScope()) || this.canAccessQuickPlayer(p, scope))
                        .toList();
                if (visibleTeamIds == null) {
                    list = tenantRows;
                } else {
                    Map<Long, Set<Long>> currentTeams = this.playerTeamService.currentTeamIdsByPlayerIds(tenantRows.stream().map(Player::getId).toList());
                    list = tenantRows.stream()
                            .filter(p -> Player.SCOPE_QUICK.equals(p.getPlayerScope())
                                    || selfPlayerIds.contains(p.getId())
                                    || this.visibleInScope(visibleTeamIds, currentTeams.get(p.getId())))
                            .toList();
                }
            }
            list = this.filterIdsBranchByRegion(list, regionSelection);
            this.playerTeamService.attachEntries(list);
            return PageResult.of((List)list, (long)list.size());
        }
        boolean hasFilter = keyword != null && !keyword.isBlank() || number != null && !number.isBlank() || position != null && !position.isBlank() || throwHand != null && !throwHand.isBlank() || batHand != null && !batHand.isBlank() || status != null && !status.isBlank() || joinDateFrom != null && !joinDateFrom.isBlank() || joinDateTo != null && !joinDateTo.isBlank() || teamId != null || regionSelection != null;
        Pageable p2 = this.buildPageable(page, pageSize, sortProp, sortOrder);
        Specification spec = this.buildListSpec(teamId, keyword, number, position, throwHand, batHand, status, joinDateFrom, joinDateTo, tid, visibleTeamIds, selfPlayerIds, hasFilter, global, regionSelection);
        Page result = this.playerRepository.findAll(spec, p2);
        List<Player> content = result.getContent();
        this.playerTeamService.attachEntries(content);
        return PageResult.of((List)content, (long)result.getTotalElements());
    }

    /**
     * M1（Issue #751 P1 评审）：{@code ids} 分支的内存区域判定。
     *
     * <p>与分页路径的 SQL 子查询同口径：取球员当前球队（{@code is_current = true}）的
     * {@code provinceAdcode}（为空时回退 {@code cityAdcode}）前两位，命中目标前缀集合即归该区；
     * 无当前球队（自由球员）不归任何大区，区域过滤下即被剔除。过滤后 total 等于过滤后条数。</p>
     *
     * @param players   已按租户/可见域过滤的球员
     * @param selection 区域条件；{@code null} 表示不过滤
     * @return 过滤后的球员（区域不命中或自由球员均被剔除）
     */
    private List<Player> filterIdsBranchByRegion(List<Player> players, ChinaRegionGroups.Selection selection) {
        if (selection == null || players.isEmpty()) {
            return players;
        }
        Map<Long, Set<Long>> currentTeams = this.playerTeamService
                .currentTeamIdsByPlayerIds(players.stream().map(Player::getId).toList());
        Set<Long> candidateTeamIds = currentTeams.values().stream()
                .flatMap(Set::stream)
                .collect(Collectors.toSet());
        if (candidateTeamIds.isEmpty()) {
            return List.of();
        }
        Set<Long> regionTeamIds = this.teamRepository.findByIdInIncludingDissolved(candidateTeamIds).stream()
                .filter(team -> selection.matches(team.getProvinceAdcode(), team.getCityAdcode()))
                .map(Team::getId)
                .collect(Collectors.toSet());
        if (regionTeamIds.isEmpty()) {
            return List.of();
        }
        return players.stream()
                .filter(player -> {
                    Set<Long> teamIds = currentTeams.get(player.getId());
                    return teamIds != null && teamIds.stream().anyMatch(regionTeamIds::contains);
                })
                .toList();
    }

    private Specification<Player> buildListSpec(Long teamId, String keyword, String number, String position, String throwHand, String batHand, String status, String joinDateFrom, String joinDateTo, long tid, List<Long> visibleTeamIds, List<Long> selfPlayerIds, boolean applyExtraFilters, boolean global, ChinaRegionGroups.Selection regionSelection) {
        return (root, q, cb) -> {
            ArrayList<Predicate> preds = new ArrayList<Predicate>();
            preds.add(cb.isNull((Expression)root.get("deletedAt")));
            preds.add(cb.equal((Expression)root.get("playerScope"), (Object)Player.SCOPE_OFFICIAL));
            if (!global) {
                preds.add(cb.equal((Expression)root.get("tenantId"), (Object)tid));
            }
            this.applyTeamScope(preds, cb, q, root, teamId, visibleTeamIds, selfPlayerIds, global, regionSelection);
            if (applyExtraFilters) {
                this.applyAttributeFilters(preds, cb, q, root, keyword, number, position, throwHand, batHand, status, joinDateFrom, joinDateTo);
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };
    }

    private void applyTeamScope(ArrayList<Predicate> preds, CriteriaBuilder cb, CriteriaQuery<?> q, Root<Player> root,
            Long teamId, List<Long> visibleTeamIds, List<Long> selfPlayerIds, boolean global,
            ChinaRegionGroups.Selection regionSelection) {
        boolean freeAgentOnly = teamId != null && teamId == 0L;
        if (!(global || visibleTeamIds == null || freeAgentOnly)) {
            Predicate teamScoped = cb.exists(this.currentTeamSubquery(cb, q, root, visibleTeamIds, null));
            preds.add(selfPlayerIds.isEmpty() ? teamScoped : cb.or(teamScoped, root.get("id").in(selfPlayerIds)));
        }
        if (teamId != null && teamId != 0L) {
            // 显式球队筛选保持严格；与 region 同时给出时要求同一当前经历段同时命中
            preds.add(cb.exists(this.currentTeamSubquery(cb, q, root, null, teamId, regionSelection)));
        } else if (freeAgentOnly) {
            preds.add(cb.not(cb.exists(this.currentTeamSubquery(cb, q, root, null, null))));
        } else if (regionSelection != null) {
            preds.add(cb.exists(this.currentTeamSubquery(cb, q, root, null, null, regionSelection)));
        }
    }

    private void applyAttributeFilters(ArrayList<Predicate> preds, CriteriaBuilder cb, CriteriaQuery<?> q, Root<Player> root,
            String keyword, String number, String position, String throwHand, String batHand, String status,
            String joinDateFrom, String joinDateTo) {
        if (keyword != null && !keyword.isBlank()) {
            String k = "%" + keyword.toLowerCase() + "%";
            preds.add(cb.or(new Predicate[]{cb.like(cb.lower((Expression)root.get("name")), k), cb.like(cb.lower((Expression)root.get("nickname")), k), cb.like(cb.lower((Expression)root.get("shortName")), k)}));
        }
        if (number != null && !number.isBlank()) {
            preds.add(this.entryFieldExists(cb, q, root, "number", "%" + number + "%"));
        }
        if (position != null && !position.isBlank()) {
            preds.add(this.entryFieldExists(cb, q, root, "positions", "%\"" + position + "\"%"));
        }
        if (throwHand != null && !throwHand.isBlank()) {
            preds.add(cb.equal((Expression)root.get("throwHand"), (Object)throwHand));
        }
        if (batHand != null && !batHand.isBlank()) {
            preds.add(cb.equal((Expression)root.get("batHand"), (Object)batHand));
        }
        if (status != null && !status.isBlank()) {
            preds.add(cb.equal((Expression)root.get("status"), (Object)status));
        }
        if (joinDateFrom != null && !joinDateFrom.isBlank() || joinDateTo != null && !joinDateTo.isBlank()) {
            Subquery sq = q.subquery(Long.class);
            Root pcRoot = sq.from(HistoryRecord.class);
            sq.select((Expression)pcRoot.get("id"));
            ArrayList<Predicate> sqPreds = new ArrayList<Predicate>();
            if (joinDateFrom != null && !joinDateFrom.isBlank()) {
                sqPreds.add(cb.greaterThanOrEqualTo((Expression)pcRoot.get("changeDate"), (Comparable)((Object)joinDateFrom)));
            }
            if (joinDateTo != null && !joinDateTo.isBlank()) {
                sqPreds.add(cb.lessThanOrEqualTo((Expression)pcRoot.get("changeDate"), (Comparable)((Object)joinDateTo)));
            }
            sq.where((Expression)cb.and(sqPreds.toArray(new Predicate[0])));
            preds.add(root.get("currentJoinRecordId").in(new Expression[]{sq}));
        }
    }

    private Subquery<Long> currentTeamSubquery(CriteriaBuilder cb, CriteriaQuery<?> q, Root<Player> root, Collection<Long> teamIds, Long teamId) {
        return this.currentTeamSubquery(cb, q, root, teamIds, teamId, null);
    }

    private Subquery<Long> currentTeamSubquery(CriteriaBuilder cb, CriteriaQuery<?> q, Root<Player> root, Collection<Long> teamIds, Long teamId, ChinaRegionGroups.Selection regionSelection) {
        Subquery<Long> sq = q.subquery(Long.class);
        Root<PlayerTeam> entry = sq.from(PlayerTeam.class);
        sq.select((Expression)entry.get("id"));
        ArrayList<Predicate> conditions = new ArrayList<Predicate>();
        conditions.add(cb.isNull((Expression)entry.get("deletedAt")));
        conditions.add(cb.equal(entry.get("playerId"), root.get("id")));
        conditions.add(cb.isTrue(entry.get("current")));
        if (teamId != null) {
            conditions.add(cb.equal(entry.get("teamId"), (Object)teamId));
        }
        if (teamIds != null) {
            if (teamIds.isEmpty()) {
                conditions.add(cb.disjunction());
            } else {
                conditions.add(entry.get("teamId").in((Collection)teamIds));
            }
        }
        if (regionSelection != null) {
            Root<Team> team = sq.from(Team.class);
            conditions.add(cb.equal(entry.get("teamId"), team.get("id")));
            conditions.add(TeamRegionPredicate.matches(cb, team, regionSelection));
        }
        sq.where((Expression)cb.and(conditions.toArray(new Predicate[0])));
        return sq;
    }

    private Predicate entryFieldExists(CriteriaBuilder cb, CriteriaQuery<?> q, Root<Player> root, String field, String pattern) {
        Subquery<Long> sq = q.subquery(Long.class);
        Root<PlayerTeam> entry = sq.from(PlayerTeam.class);
        sq.select((Expression)entry.get("id"));
        sq.where((Expression)cb.and(
                cb.isNull((Expression)entry.get("deletedAt")),
                cb.equal(entry.get("playerId"), root.get("id")),
                cb.like(entry.get(field).as(String.class), pattern)));
        return cb.exists(sq);
    }

    /** 当前账号在本租户认领的球员档案 id（不受球队范围限制，始终在球员管理中可见）。 */
    private List<Long> claimedPlayerIds(long tenantId) {
        Long userId = CurrentUserHolder.get();
        if (userId == null) {
            return List.of();
        }
        return this.playerRepository.findByUserIdAndTenantIdAndDeletedAtIsNull(userId, Long.valueOf(tenantId)).stream()
                .map(Player::getId)
                .filter(Objects::nonNull)
                .toList();
    }

    private boolean visibleInScope(Collection<Long> visibleTeamIds, Set<Long> currentTeamIds) {
        if (currentTeamIds == null || currentTeamIds.isEmpty()) {
            return true;
        }
        for (Long teamId : currentTeamIds) {
            if (visibleTeamIds.contains(teamId)) {
                return true;
            }
        }
        return false;
    }

    /** Issue #873：虚拟球员仅归属球队负责人（或不受限管理员）可读；其他账号一律不可见。 */
    private boolean canAccessQuickPlayer(Player p, EffectiveScope scope) {
        return p != null && Player.SCOPE_QUICK.equals(p.getPlayerScope())
                && p.getQuickOwnerTeamId() != null && scope != null
                && scope.canManageTeam(p.getQuickOwnerTeamId().longValue());
    }

    /** 快速球队名册查询（Issue #873）：仅归属球队负责人/管理员可见，返回该快速球队虚拟球员分页。 */
    private PageResult<Player> listQuickTeamPlayers(Team quickTeam, long tid, EffectiveScope scope, boolean global,
            Integer page, Integer pageSize, String keyword, ChinaRegionGroups.Selection regionSelection) {
        boolean allowed = global || (scope != null && quickTeam.getQuickOwnerTeamId() != null
                && scope.canManageTeam(quickTeam.getQuickOwnerTeamId().longValue()));
        if (!allowed || regionSelection != null) {
            return PageResult.of(List.of(), 0L);
        }
        List<Player> rows = this.playerRepository.findQuickTeamPlayers(tid, quickTeam.getQuickOwnerTeamId(), quickTeam.getId());
        if (keyword != null && !keyword.isBlank()) {
            String k = keyword.trim().toLowerCase();
            rows = rows.stream().filter(p -> (p.getName() != null && p.getName().toLowerCase().contains(k))
                    || (p.getShortName() != null && p.getShortName().toLowerCase().contains(k))
                    || (p.getNickname() != null && p.getNickname().toLowerCase().contains(k))).toList();
        }
        long total = rows.size();
        int p = page != null && page > 0 ? page : 1;
        int ps = PaginationSupport.resolvePageSize(pageSize);
        int from = Math.min((p - 1) * ps, rows.size());
        int to = Math.min(from + ps, rows.size());
        return PageResult.of(rows.subList(from, to), total);
    }

    public Player get(Long id) {
        Player p = this.playerRepository.findById(id).orElse(null);
        if (p == null || p.getDeletedAt() != null) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(p.getTenantId(), tid)) {
            return null;
        }
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        if (Player.SCOPE_QUICK.equals(p.getPlayerScope())) {
            if (!this.canAccessQuickPlayer(p, scope)) {
                return null;
            }
            this.playerTeamService.attachEntries(p);
            return p;
        }
        List<Long> visibleTeamIds = this.scopeQuerySupport.visibleTeamIds(scope, tid);
        // 认领人始终可查看本人档案（不受球队范围限制）
        Long currentUserId = CurrentUserHolder.get();
        boolean selfClaimed = currentUserId != null && currentUserId.equals(p.getUserId());
        if (!selfClaimed && visibleTeamIds != null
                && this.playerTeamService.countCurrentEntriesInTeams(p.getId(), visibleTeamIds) == 0L) {
            throw new BusinessException(403, "\u65e0\u6743\u67e5\u770b\u8be5\u7403\u5458");
        }
        this.playerTeamService.attachEntries(p);
        return p;
    }

    /**
     * Issue #463：公开出口（guest 可达的 GET /player/{id}、GET /player/list）联系方式脱敏。
     *
     * <p><b>仅供公开读出口调用</b>（PlayerApi 的 list/get），本人通道（/account/player-profile）
     * 与统计出口不走此方法。豁免口径（不脱敏）：认领人本人（uid == player.userId）、
     * 所属球队管理者（{@link EffectiveScope#canManageTeam}，纯读豁免，不套 ResourceGuard 的
     * 「已认领不可写」限制）、租户内不受限者（超管/租管，超管另经
     * {@link ResourceGuard#isCurrentUserSuperAdmin} 提前豁免）。
     *
     * <p>隐私开关 flag 为 {@code null} 或非 0 一律视为公开（隐藏面只收窄不扩大：既有数据
     * 缺列时行为与改动前完全一致）。脱敏仅置空内存对象字段，不落库。
     *
     * <p>短路：整页无任何隐藏 flag（phone/email 均非 0）→ 直接返回，不做范围解析与球队
     * 映射查询、不变异任何字段；匿名（uid == null）无任何豁免口径 → 跳过
     * {@link PlayerTeamService#currentTeamIdsByPlayerIds} 球队映射查询，直接对 flag==0
     * 的字段置空。仅「已登录且整页存在隐藏 flag」才走完整豁免判定与球队映射查询。
     *
     * <p>性能：登录且存在隐藏 flag 时用 {@link PlayerTeamService#currentTeamIdsByPlayerIds}
     * 批量取当前球队映射，无逐球员 N+1（分页页容量小）。
     */
    public void maskContactForPublicView(List<Player> players) {
        if (players == null || players.isEmpty()) {
            return;
        }
        // 短路一：整页无任何隐藏 flag（phone/email 均非 0）→ 不查询、不变异直接返回
        boolean hasHiddenFlag = players.stream().anyMatch(p -> p != null
                && (Integer.valueOf(0).equals(p.getContactPhonePublic())
                        || Integer.valueOf(0).equals(p.getContactEmailPublic())));
        if (!hasHiddenFlag) {
            return;
        }
        Long uid = CurrentUserHolder.get();
        if (uid != null && this.resourceGuard.isCurrentUserSuperAdmin()) {
            return;
        }
        if (uid == null) {
            // 短路二：匿名无任何豁免口径，跳过范围/球队映射查询，直接脱敏 flag==0 的字段
            PlayerService.maskHiddenContactFields(players);
            return;
        }
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        if (scope.isUnrestrictedInTenant()) {
            // 租管豁免须确认查看者确属当前租户成员：/player/* 为 guest 白名单，防跨租户管理员
            // 借 X-Tenant-Id 沿用 unrestricted 范围读取隐藏联系方式（超管已在上方提前豁免）。
            if (this.isCurrentUserTenantMember(uid)) {
                return;
            }
            PlayerService.maskHiddenContactFields(players);
            return;
        }
        Map<Long, Set<Long>> currentTeams = this.playerTeamService.currentTeamIdsByPlayerIds(
                players.stream().map(Player::getId).filter(Objects::nonNull).toList());
        for (Player p : players) {
            if (p == null || p.getId() == null) {
                continue;
            }
            // 认领人本人豁免
            if (uid.equals(p.getUserId())) {
                continue;
            }
            // 所属球队管理者豁免（纯读，不套「已认领不可写」限制）
            Set<Long> teamIds = currentTeams.get(p.getId());
            if (teamIds != null) {
                boolean managedByViewer = false;
                for (Long teamId : teamIds) {
                    if (scope.canManageTeam(teamId)) {
                        managedByViewer = true;
                        break;
                    }
                }
                if (managedByViewer) {
                    continue;
                }
            }
            // flag 为 null 或非 0 一律视为公开（隐藏面只收窄不扩大）
            PlayerService.maskPlayerHiddenContact(p);
        }
    }

    private static void maskHiddenContactFields(List<Player> players) {
        for (Player p : players) {
            if (p == null || p.getId() == null) {
                continue;
            }
            PlayerService.maskPlayerHiddenContact(p);
        }
    }

    private static void maskPlayerHiddenContact(Player p) {
        if (Integer.valueOf(0).equals(p.getContactPhonePublic())) {
            p.setContactPhone(null);
        }
        if (Integer.valueOf(0).equals(p.getContactEmailPublic())) {
            p.setContactEmail(null);
        }
    }

    private boolean isCurrentUserTenantMember(Long uid) {
        Long tid = CurrentUserHolder.getTenantId();
        return this.sysUserTenantRepository != null && uid != null && tid != null
                && this.sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(uid, tid);
    }

    public Map<String, Object> getStats(Long id, String gameMode) {
        if (id == null) {
            return this.statsService.emptyPlayerStats();
        }
        Player p = this.get(id);
        if (p == null) {
            return this.statsService.emptyPlayerStats();
        }
        return this.statsService.getPlayerStats(id, gameMode);
    }

    public List<PlayerStatsByEventDTO> getStatsBySeason(Long id, String gameMode) {
        if (id == null || this.get(id) == null) {
            return List.of();
        }
        return this.statsService.getPlayerStatsBySeason(id, gameMode);
    }

    public List<PlayerGameLogEntryDTO> getGameLog(Long id, int limit, String gameMode) {
        if (id == null || this.get(id) == null) {
            return List.of();
        }
        return this.statsService.getPlayerGameLog(id, limit, gameMode);
    }

    public PageResult<Map<String, Object>> drillDownBatting(Long id, String metric, Integer page, Integer pageSize, Long eventId, String season, String gameMode) {
        if (id == null || this.get(id) == null) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        return this.statsService.drillDownBatting(id, metric, page, pageSize, eventId, season, gameMode);
    }

    public PageResult<Map<String, Object>> drillDownPitching(Long id, String metric, Integer page, Integer pageSize, Long eventId, String season, String gameMode) {
        if (id == null || this.get(id) == null) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        return this.statsService.drillDownPitching(id, metric, page, pageSize, eventId, season, gameMode);
    }

    public PageResult<Map<String, Object>> drillDownFielding(Long id, String metric, Integer page, Integer pageSize, Long eventId, String season, String gameMode) {
        if (id == null || this.get(id) == null) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        return this.statsService.drillDownFielding(id, metric, page, pageSize, eventId, season, gameMode);
    }

    @Transactional(rollbackFor={Exception.class})
    public Player create(Player entity) {
        // Issue #873：虚拟球员只能通过快速记录专用通道创建，普通新增一律为正式球员
        entity.setPlayerScope(Player.SCOPE_OFFICIAL);
        entity.setQuickOwnerTeamId(null);
        entity.setQuickTeamId(null);
        if (entity.getName() != null) {
            String n = entity.getName().trim();
            entity.setName(n.isEmpty() ? null : n);
        }
        this.applyTenantFromTeam(entity);
        this.validateTeamId(entity.getTeamId());
        // 批次 3b（spec §6.9）：代建守卫——受限身份仅可为本队（team_manager）/ 本联盟域内球队（league_organizer）代建未认领球员。
        this.resourceGuard.assertCanCreateUnclaimedPlayer(entity.getTeamId());
        PlayerService.normalizeBlankStringsToNull((Player)entity);
        PlayerService.normalizePlayerBackgroundFields((Player)entity);
        PlayerTeamService.PlayerTeamSyncPlan plan = this.playerTeamService.plan(entity, entity.getTeamEntries(), entity.getTeamEntries() != null);
        this.playerTeamService.applyMirror(entity, plan);
        Player saved = (Player)this.playerRepository.save(entity);
        this.playerTeamService.persistPlan(saved.getId(), plan);
        Long joinRecordId = this.personnelHistoryRecorder.recordPlayerTeamTransitions(saved, plan.beforeCurrentTeamIds(), plan.afterCurrentTeamIds());
        if (joinRecordId != null) {
            saved.setCurrentJoinRecordId(joinRecordId);
            saved = (Player)this.playerRepository.save(saved);
        }
        this.playerTeamService.attachEntries(saved);
        return saved;
    }

    public boolean isFullNameDuplicate(String name, Long excludeId) {
        if (name == null || name.isBlank()) {
            return false;
        }
        String n = name.trim();
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (excludeId != null) {
            return this.playerRepository.countActiveByTenantIdAndFullNameExcludingId(tid, n, excludeId.longValue()) > 0L;
        }
        return this.playerRepository.countActiveByTenantIdAndFullName(tid, n) > 0L;
    }

    @Transactional(rollbackFor={Exception.class})
    public Player update(Long id, Player entity) {
        Player existing = this.playerRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null
                || Player.SCOPE_QUICK.equals(existing.getPlayerScope())) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u4fee\u6539\u8be5\u7403\u5458");
        }
        this.resourceGuard.assertCanEditPlayerProfile(id, ResourceGuard.PlayerEditChannel.ROSTER);
        this.applyTenantFromTeam(entity);
        this.validateTeamId(entity.getTeamId());
        entity.setId(id);
        entity.setCreatedAt(existing.getCreatedAt());
        // 认领关系、租户与当前经历指针由服务端维护：编辑表单不提交这些字段，整体保存时须继承原值
        entity.setUserId(existing.getUserId());
        entity.setTenantId(existing.getTenantId());
        entity.setCreatedBy(existing.getCreatedBy());
        entity.setCurrentJoinRecordId(existing.getCurrentJoinRecordId());
        // Issue #873：虚拟作用域字段由服务端维护，编辑整体保存时继承原值
        entity.setPlayerScope(existing.getPlayerScope());
        entity.setQuickOwnerTeamId(existing.getQuickOwnerTeamId());
        entity.setQuickTeamId(existing.getQuickTeamId());
        // 个人展示守位由本人 SELF 通道维护，管理台整体保存时须继承原值
        entity.setProfilePositions(existing.getProfilePositions());
        // 联系方式展示开关由本人 SELF 通道维护（Issue #463），管理台整体保存时须继承原值：
        // 防止编辑表单未提交这两列时全量回传把公开标志清库。
        entity.setContactPhonePublic(existing.getContactPhonePublic());
        entity.setContactEmailPublic(existing.getContactEmailPublic());
        if (entity.getName() != null) {
            String n = entity.getName().trim();
            entity.setName(n.isEmpty() ? null : n);
        }
        PlayerService.normalizeBlankStringsToNull((Player)entity);
        PlayerService.normalizePlayerBackgroundFields((Player)entity);
        Player before = PersonnelHistoryRecorder.snapshotPlayer((Player)existing);
        PlayerTeamService.PlayerTeamSyncPlan plan = this.playerTeamService.plan(entity, entity.getTeamEntries(), entity.getTeamEntries() != null);
        this.assertEntriesDeletable(id, plan.toDelete());
        this.playerTeamService.applyMirror(entity, plan);
        Player saved = (Player)this.playerRepository.save(entity);
        this.playerTeamService.persistPlan(saved.getId(), plan);
        this.personnelHistoryRecorder.afterPlayerUpdate(before, saved);
        Long joinRecordId = this.personnelHistoryRecorder.recordPlayerTeamTransitions(saved, plan.beforeCurrentTeamIds(), plan.afterCurrentTeamIds());
        if (joinRecordId != null) {
            saved.setCurrentJoinRecordId(joinRecordId);
            saved = (Player)this.playerRepository.save(saved);
        }
        for (PlayerTeam removedEntry : plan.toDelete()) {
            this.personnelHistoryRecorder.recordPlayerTeamEntryRemoval(saved.getId(), saved.getTenantId(), removedEntry);
        }
        this.playerTeamService.attachEntries(saved);
        return saved;
    }

    /**
     * 取本人（SELF）关联的球员档案；无关联时返回 {@code null}。
     *
     * @param userId 当前登录用户 ID
     * @return 本人档案或 {@code null}
     */
    public Player getSelfProfile(Long userId) {
        Long tenantId = CurrentUserHolder.getTenantId();
        if (tenantId != null) {
            return this.playerRepository.findFirstByUserIdAndTenantIdAndDeletedAtIsNull(userId, tenantId).orElse(null);
        }
        return this.playerRepository.findFirstByUserIdAndDeletedAtIsNull(userId).orElse(null);
    }

    /**
     * 取可编辑档案：未传 {@code targetPlayerId} 时等同 {@link #getSelfProfile(Long)}；
     * 传目标球员时仅系统超管可查看任意球员档案（Issue #862）。
     *
     * @param operatorUserId 当前登录用户 ID
     * @param targetPlayerId 目标球员 ID；为空表示本人
     * @return 可编辑的球员档案
     */
    public Player getEditableProfile(Long operatorUserId, Long targetPlayerId) {
        if (targetPlayerId == null) {
            return getSelfProfile(operatorUserId);
        }
        if (!this.resourceGuard.isCurrentUserSuperAdmin()) {
            throw new BusinessException(403, "仅超级管理员可查看其他球员档案");
        }
        Player player = this.playerRepository.findById(targetPlayerId).orElse(null);
        if (player == null || player.getDeletedAt() != null) {
            throw new BusinessException(404, "球员不存在");
        }
        return player;
    }

    /**
     * 自助建档：为当前用户创建一份归属自身的球员档案。
     * <p>依次校验：租户开关、是否已有本人档案、是否已认领球员、同租户内同名同生日去重；
     * 通过后置入 tenantId/userId/status 并落库。
     *
     * @param userId 当前登录用户 ID
     * @param draft  档案草稿（由控制器反序列化）
     * @return 落库后的球员档案
     */
    @Transactional(rollbackFor={Exception.class})
    public Player createSelfProfile(Long userId, Player draft) {
        // TODO(批3b硬化)：并发双击可能双建档（bs_player.user_id 无唯一约束）；随唯一索引 ux_bs_player_user_active 迁移硬化。
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!this.sysConfigService.getBoolean(tid, "portalPlayerSelfCreateEnabled", true)) {
            throw new BusinessException(400, "自助建档未开放");
        }
        if (this.playerRepository.findFirstByUserIdAndDeletedAtIsNull(userId).isPresent()) {
            throw new BusinessException(400, "您已有关联的球员档案");
        }
        if (this.playerClaimRepository.existsByUserIdAndStatusAndDeletedAtIsNull(userId, "approved")) {
            throw new BusinessException(400, "您已认领球员，不能重复建档");
        }
        if (draft.getName() != null && draft.getBirthDate() != null
                && !this.playerRepository.findByNameAndBirthDateAndTenantIdAndDeletedAtIsNull(
                        draft.getName(), draft.getBirthDate(), tid).isEmpty()) {
            throw new BusinessException(400, "存在同名同生日的球员档案，请改用认领流程");
        }
        draft.setTenantId(tid);
        draft.setUserId(userId);
        draft.setStatus("active");
        draft.setPlayerScope(Player.SCOPE_OFFICIAL);
        draft.setQuickOwnerTeamId(null);
        draft.setQuickTeamId(null);
        // 对齐 admin create() 做法：裁剪客户端可注入字段——
        // 置空 id 以防注入走 update 语义；显式置空 ROSTER 语义字段（自助建档未入队，
        // 编号/镜像/经历由 T3.7/T3.10 入队流产生）。自助/认领建档收 gender，normalize 钳制兜底。
        draft.setId(null);
        draft.setTeamId(null);
        draft.setNumber(null);
        draft.setPositions(null);
        draft.setCurrentJoinRecordId(null);
        draft.setSort(null);
        draft.setDeletedAt(null);
        draft.setDeletedBy(null);
        // 复用与 updateSelfProfile/admin create 同一归一化链（create() 的
        // applyTenantFromTeam/validateTeamId 面向有队场景，自助建档无队，跳过）。
        PlayerService.normalizeBlankStringsToNull(draft);
        PlayerService.normalizePlayerBackgroundFields(draft);
        return this.playerRepository.save(draft);
    }

    /**
     * 本人档案编辑（SELF 通道）：先经写保护守卫，再按 {@link #SELF_EDITABLE} 白名单逐字段适配；
     * 白名单外的键一律忽略；组图 / JSON 字段复用既有归一化链。
     *
     * <p>身份以写保护守卫（{@link ResourceGuard#assertCanEditPlayerProfile}，基于
     * {@code CurrentUserHolder} 的当前登录用户）为准，方法不再接收 userId 形参。
     *
     * @param playerId 目标球员档案 ID
     * @param body     请求体（仅白名单键生效）
     * @return 落库后的球员档案
     */
    @Transactional(rollbackFor={Exception.class})
    public Player updateSelfProfile(Long playerId, Map<String, Object> body) {
        this.resourceGuard.assertCanEditPlayerProfile(playerId, ResourceGuard.PlayerEditChannel.SELF);
        Player p = this.playerRepository.findById(playerId).orElseThrow(() -> new BusinessException(404, "球员不存在"));
        // 与 GET 返 null 一致：软删档案不可编辑。
        if (p.getDeletedAt() != null) {
            throw new BusinessException(404, "球员不存在");
        }
        // 经历（teamEntries）自助白名单：仅当显式提供 List 时才进入；
        // 与既有经历逐条比对，先校验后落库（违规 403 发生在任何写之前）。
        List<PlayerTeamEntryDto> incomingEntries = null;
        if (body != null && body.containsKey("teamEntries")) {
            // M-2：显式提供 teamEntries 即进入解析（非 List 由 parseSelfTeamEntries 抛 400），消除旧 instanceof 死分支/静默忽略。
            incomingEntries = PlayerService.parseSelfTeamEntries(body.get("teamEntries"));
            this.validateSelfTeamEntriesMutation(p, incomingEntries);
        }
        if (body != null) {
            for (Map.Entry<String, Object> e : body.entrySet()) {
                if (!SELF_EDITABLE.contains(e.getKey())) continue;
                this.applySelfEditableField(p, e.getKey(), e.getValue());
            }
        }
        PlayerService.normalizeBlankStringsToNull(p);
        PlayerService.normalizePlayerBackgroundFields(p);
        if (incomingEntries == null) {
            // 兼容 3a：body 无 teamEntries 时行为完全不变，仅按白名单编辑字段。
            return this.playerRepository.save(p);
        }
        // 自助经历流水线：plan → 删除守卫（先校验）→ 镜像 → 落库 → 保存计划 → 沿革 → 回写 → 删除审计。
        PlayerTeamService.PlayerTeamSyncPlan plan = this.playerTeamService.plan(p, incomingEntries, true);
        this.assertEntriesDeletable(playerId, plan.toDelete());
        this.playerTeamService.applyMirror(p, plan);
        Player saved = this.playerRepository.save(p);
        this.playerTeamService.persistPlan(saved.getId(), plan);
        Long joinRecordId = this.personnelHistoryRecorder.recordPlayerTeamTransitions(saved, plan.beforeCurrentTeamIds(), plan.afterCurrentTeamIds());
        if (joinRecordId != null) {
            saved.setCurrentJoinRecordId(joinRecordId);
            saved = this.playerRepository.save(saved);
        }
        for (PlayerTeam removedEntry : plan.toDelete()) {
            this.personnelHistoryRecorder.recordPlayerTeamEntryRemoval(saved.getId(), saved.getTenantId(), removedEntry);
        }
        return saved;
    }

    /**
     * 删除守卫（管理端与自助两路径共用，亦供邀请入队防御性复用）：对“将被删除”的经历逐条校验；
     * 若该“球员+球队”已有有效比赛记录（口径与统计一致），抛 400 阻断删除，改为引导“取消当前球队”。
     */
    void assertEntriesDeletable(Long playerId, List<PlayerTeam> toDelete) {
        if (toDelete == null || toDelete.isEmpty()) {
            return;
        }
        for (PlayerTeam entry : toDelete) {
            long count = this.gamePlayerStatRepository.countValidByPlayerIdAndTeamId(playerId, entry.getTeamId());
            if (count > 0L) {
                throw new BusinessException(400, "该经历已参加 " + count + " 场比赛，不可删除；离队请取消当前球队");
            }
        }
    }

    /**
     * 球员删除权收窄（2026-10-09）：删除/批量删除仅限超级管理员/租户管理员；
     * 球队管理员/赛事主办方请使用「移除出球队」（POST /player/remove-from-team/:id）。
     */
    private void assertRoleCanDeletePlayer() {
        if (!this.resourceGuard.isCurrentUserSuperAdmin() && !this.resourceGuard.isCurrentUserTenantAdmin()) {
            throw new BusinessException(403, "删除球员仅限租户管理员/超级管理员；球队侧请使用「移除出球队」");
        }
    }

    /**
     * 自助经历变更白名单：仅放行 ① 本人经历 current true→false；② 删除无比赛记录经历（守卫另处）。
     * 新增行 / 复活 / current→true / 改 number / 改 positions 一律 403 并给出明确指引。
     */
    private void validateSelfTeamEntriesMutation(Player p, List<PlayerTeamEntryDto> incoming) {
        List<PlayerTeam> existing = this.playerTeamRepository
                .findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(p.getId());
        LinkedHashMap<Long, PlayerTeam> existingByTeam = new LinkedHashMap<>();
        for (PlayerTeam e : existing) {
            existingByTeam.put(e.getTeamId(), e);
        }
        // M-1：自去重——incoming 重复 teamId 直接 400（与 plan 端文案对齐），消除 400/403 漂移。
        LinkedHashSet<Long> seen = new LinkedHashSet<>();
        for (PlayerTeamEntryDto dto : incoming) {
            Long teamId = dto.teamId();
            if (teamId == null || teamId <= 0L) {
                throw new BusinessException(400, "球队经历缺少有效球队 ID（teamId）");
            }
            if (!seen.add(teamId)) {
                throw new BusinessException(400, "球队经历存在重复球队：ID " + teamId);
            }
            PlayerTeam current = existingByTeam.get(teamId);
            if (current == null) {
                boolean revived = this.playerTeamRepository
                        .findFirstByPlayerIdAndTeamIdAndDeletedAtIsNotNullOrderByIdDesc(p.getId(), teamId)
                        .isPresent();
                throw new BusinessException(403, revived ? "重新入队请通过球队邀请" : "新增球队经历请通过球队邀请");
            }
            boolean wantCurrent = dto.current() != null && dto.current();
            if (wantCurrent && !Boolean.TRUE.equals(current.getCurrent())) {
                throw new BusinessException(403, "重新入队请通过球队邀请");
            }
            String newNumber = dto.number() == null || dto.number().isBlank() ? null : dto.number().trim();
            if (!Objects.equals(current.getNumber(), newNumber)) {
                throw new BusinessException(403, "背号/守位请通过球队管理");
            }
            List<String> newPositions = dto.positions() == null ? List.of() : dto.positions();
            if (!Objects.equals(current.getPositionsList(), newPositions)) {
                throw new BusinessException(403, "背号/守位请通过球队管理");
            }
        }
    }

    /** 解析自助请求体中的 teamEntries（List<Map>）为经历 DTO 列表；非数组结构 → 400。 */
    private static List<PlayerTeamEntryDto> parseSelfTeamEntries(Object raw) {
        if (!(raw instanceof List<?> list)) {
            throw new BusinessException(400, "球队经历格式不正确");
        }
        ArrayList<PlayerTeamEntryDto> out = new ArrayList<>(list.size());
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> m)) {
                throw new BusinessException(400, "球队经历格式不正确");
            }
            out.add(new PlayerTeamEntryDto(
                    PlayerService.asLong(m.get("id")),
                    PlayerService.asLong(m.get("teamId")),
                    m.get("teamName") == null ? null : String.valueOf(m.get("teamName")),
                    m.get("number") == null ? null : String.valueOf(m.get("number")),
                    PlayerService.asStringList(m.get("positions")),
                    PlayerService.asBoolean(m.get("current")),
                    PlayerService.asInteger(m.get("sort"))));
        }
        return out;
    }

    private static Long asLong(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.longValue();
        String s = String.valueOf(v).trim();
        if (s.isEmpty()) return null;
        try {
            return Long.valueOf(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Integer asInteger(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.intValue();
        String s = String.valueOf(v).trim();
        if (s.isEmpty()) return null;
        try {
            return Integer.valueOf(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * M-3：current 取值严格化——Boolean 原样；Number 明确 {@code intValue()!=0}；字符串仅接受 true/false
     * （忽略大小写 + trim）；其余（含 "1" 等）抛 400，消除 {@code Boolean.valueOf("1") == false} 的静默降级。
     */
    private static Boolean asBoolean(Object v) {
        if (v == null) return null;
        if (v instanceof Boolean b) return b;
        if (v instanceof Number n) return n.intValue() != 0;
        String s = String.valueOf(v).trim();
        if (s.isEmpty()) return null;
        if ("true".equalsIgnoreCase(s)) return Boolean.TRUE;
        if ("false".equalsIgnoreCase(s)) return Boolean.FALSE;
        throw new BusinessException(400, "字段取值非法：current");
    }

    private static List<String> asStringList(Object v) {
        if (!(v instanceof List<?> raw)) {
            return null;
        }
        ArrayList<String> out = new ArrayList<>(raw.size());
        for (Object o : raw) {
            if (o != null) out.add(String.valueOf(o));
        }
        return out;
    }

    /** 按白名单键将请求体原始值适配到 Player 字段（组图 / JSON 字段走既有 JSON/归一化工具）。 */
    private void applySelfEditableField(Player p, String key, Object value) {
        switch (key) {
            case "height" -> PlayerService.applyScalarText(value, p::setHeight);
            case "weight" -> PlayerService.applyScalarText(value, p::setWeight);
            case "throwHand" -> PlayerService.applyScalarText(value, p::setThrowHand);
            case "batHand" -> PlayerService.applyScalarText(value, p::setBatHand);
            case "avatar" -> PlayerService.applyScalarText(value, p::setAvatar);
            case "bgImage" -> PlayerService.applyScalarText(value, p::setBgImage);
            case "nickname" -> PlayerService.applyScalarText(value, p::setNickname);
            case "nameEn" -> PlayerService.applyScalarText(value, p::setNameEn);
            case "birthDate" -> PlayerService.applyScalarText(value, p::setBirthDate);
            case "birthPlace" -> PlayerService.applyScalarText(value, p::setBirthPlace);
            case "education" -> PlayerService.applyScalarText(value, p::setEducation);
            case "intro" -> PlayerService.applyScalarText(value, p::setIntro);
            case "contactPhone" -> PlayerService.applyScalarText(value, p::setContactPhone);
            case "contactEmail" -> PlayerService.applyScalarText(value, p::setContactEmail);
            case "contactPhonePublic" -> {
                Integer flag = PlayerService.normalizePublicFlag(value);
                if (flag != null) {
                    p.setContactPhonePublic(flag);
                }
            }
            case "contactEmailPublic" -> {
                Integer flag = PlayerService.normalizePublicFlag(value);
                if (flag != null) {
                    p.setContactEmailPublic(flag);
                }
            }
            case "draft" -> PlayerService.applyScalarText(value, p::setDraft);
            case "debut" -> PlayerService.applyScalarText(value, p::setDebut);
            case "name" -> PlayerService.applyScalarText(value, p::setName);
            case "gender" -> {
                // 非标量跳过保持原值（同 applyScalarText 的 isNonScalar 防线语义），不写 null；
                // null 透传允许清空；越界值由 normalize 链统一钳 0。
                if (!PlayerService.isNonScalar(value)) {
                    p.setGender(PlayerService.asGender(value));
                }
            }
            case "profilePositions" -> p.setProfilePositions(PlayerService.asPositionsStorage(value));
            case "bgImages" -> p.setBgImages(PlayerService.asTextList(value));
            case "bgFocusConfig" -> p.setBgFocusConfig(PlayerService.asTextObjectMap(value));
            default -> { }
        }
    }
    
    /**
     * 标量字段写入：值经 {@link #asText} 适配后写入 setter。
     * <p>M-2：对象/数组等“非标量”值传入标量字段时跳过该键（保持原值），
     * 避免写入 {@code String.valueOf(map)} 之类的坏值。
     */
    private static void applyScalarText(Object value, java.util.function.Consumer<String> setter) {
        if (PlayerService.isNonScalar(value)) {
            return;
        }
        setter.accept(PlayerService.asText(value));
    }
    
    /** 非标量判定：Map / 集合 / 数组等结构值，不可写入标量字段。 */
    private static boolean isNonScalar(Object v) {
        return v instanceof Map || v instanceof Collection || v != null && v.getClass().isArray();
    }

    /**
     * 展示开关归一（Issue #463，仿 gender 钳制惯例）：{@code null} → 跳过（保留库值）；
     * 数值 → 非 0 归 1、0 归 0；非数值类型跳过（隐藏面只收窄不扩大，非法值不改变现状）。
     */
    private static Integer normalizePublicFlag(Object value) {
        if (!(value instanceof Number n)) {
            return null;
        }
        return n.intValue() == 0 ? 0 : 1;
    }

    /**
     * 性别值适配（SELF 通道，对齐 AccountProfileService 口径）：Number→intValue；
     * 字符串 trim 后 parseInt；解析失败归 0（未知）；null 透传（允许清空为未填）。
     * 非标量由调用方提前跳过；越界值由 normalize 链统一钳 0，此处不重复钳制。
     */
    private static Integer asGender(Object value) {
        if (value == null) {
            return null;
        }
        try {
            if (value instanceof Number number) {
                return number.intValue();
            }
            return Integer.parseInt(String.valueOf(value).trim());
        }
        catch (NumberFormatException e) {
            return 0;
        }
    }
    
    /**
     * 标量文本转换（{@code null} 透传以支持清空）；非标量由 {@link #applyScalarText} 提前跳过，
     * 此处对非标量返回 {@code null} 兜底，确保绝不产出坏值。
     */
    private static String asText(Object v) {
        return v == null || PlayerService.isNonScalar(v) ? null : String.valueOf(v);
    }

    private static List<String> asTextList(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof List<?> raw) {
            ArrayList<String> out = new ArrayList<String>();
            for (Object o : raw) {
                if (o != null) out.add(String.valueOf(o));
            }
            return out;
        }
        if (v instanceof String s) {
            List<String> parsed = PositionsJsonUtil.parseList(s);
            if (!parsed.isEmpty()) {
                return parsed;
            }
            return s.isBlank() ? List.of() : List.of(s);
        }
        return List.of(String.valueOf(v));
    }

    private static Map<String, Object> asTextObjectMap(Object v) {
        if (!(v instanceof Map<?, ?> raw)) {
            return null;
        }
        HashMap<String, Object> out = new HashMap<String, Object>();
        for (Map.Entry<?, ?> e : raw.entrySet()) {
            out.put(String.valueOf(e.getKey()), e.getValue());
        }
        return out;
    }

    private static String asPositionsStorage(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof List<?> raw) {
            ArrayList<String> out = new ArrayList<String>();
            for (Object o : raw) {
                if (o != null) out.add(String.valueOf(o));
            }
            return PositionsJsonUtil.toStorage(out);
        }
        return String.valueOf(v);
    }

    private static void normalizeBlankStringsToNull(Player p) {
        if (p == null) {
            return;
        }
        if (p.getName() != null && p.getName().isBlank()) {
            p.setName(null);
        }
        if (p.getShortName() != null && p.getShortName().isBlank()) {
            p.setShortName(null);
        }
        if (p.getNameEn() != null && p.getNameEn().isBlank()) {
            p.setNameEn(null);
        }
        if (p.getNickname() != null && p.getNickname().isBlank()) {
            p.setNickname(null);
        }
        if (p.getNumber() != null && p.getNumber().isBlank()) {
            p.setNumber(null);
        }
        if (p.getPositions() != null && p.getPositions().isBlank()) {
            p.setPositions(null);
        }
        if (p.getProfilePositions() != null && p.getProfilePositions().isBlank()) {
            p.setProfilePositions(null);
        }
        if (p.getAvatar() != null && p.getAvatar().isBlank()) {
            p.setAvatar(null);
        }
        if (p.getBgImage() != null && p.getBgImage().isBlank()) {
            p.setBgImage(null);
        }
        if (p.getBgFocusConfig() != null && p.getBgFocusConfig().isEmpty()) {
            p.setBgFocusConfig(null);
        }
        if (p.getBgImages() != null && p.getBgImages().isEmpty()) {
            p.setBgImages(null);
        }
        if (p.getBirthDate() != null && p.getBirthDate().isBlank()) {
            p.setBirthDate(null);
        }
        if (p.getBirthPlace() != null && p.getBirthPlace().isBlank()) {
            p.setBirthPlace(null);
        }
        if (p.getHeight() != null && p.getHeight().isBlank()) {
            p.setHeight(null);
        }
        if (p.getWeight() != null && p.getWeight().isBlank()) {
            p.setWeight(null);
        }
        if (p.getThrowHand() != null && p.getThrowHand().isBlank()) {
            p.setThrowHand(null);
        }
        if (p.getBatHand() != null && p.getBatHand().isBlank()) {
            p.setBatHand(null);
        }
        if (p.getDraft() != null && p.getDraft().isBlank()) {
            p.setDraft(null);
        }
        if (p.getDebut() != null && p.getDebut().isBlank()) {
            p.setDebut(null);
        }
        if (p.getEducation() != null && p.getEducation().isBlank()) {
            p.setEducation(null);
        }
        if (p.getStatus() != null && p.getStatus().isBlank()) {
            p.setStatus(null);
        }
        if (p.getContactPhone() != null && p.getContactPhone().isBlank()) {
            p.setContactPhone(null);
        }
        if (p.getContactEmail() != null && p.getContactEmail().isBlank()) {
            p.setContactEmail(null);
        }
        if (p.getIntro() != null && p.getIntro().isBlank()) {
            p.setIntro(null);
        }
        // gender 钳制（对齐 AccountProfileService 口径）：null 保持不动（DB 可空，运行态视同未知），越界一律归 0
        PlayerService.normalizeGender(p);
    }

    /**
     * 性别钳制（对齐 AccountProfileService 口径）：null 保持不动（DB 可空，运行态视同未知），
     * 越界一律归 0。create / update / createSelfProfile / updateSelfProfile 经
     * {@link #normalizeBlankStringsToNull} 调用；batchImport 新增分支显式调用补导入路径缺口。
     */
    private static void normalizeGender(Player p) {
        if (p == null) {
            return;
        }
        if (p.getGender() != null && (p.getGender() < 0 || p.getGender() > 2)) {
            p.setGender(0);
        }
    }

    private static void normalizePlayerBackgroundFields(Player p) {
        if (p == null) {
            return;
        }
        if (p.getBgImages() != null && !p.getBgImages().isEmpty()) {
            ArrayList<String> normalized = new ArrayList<String>();
            HashSet<String> seen = new HashSet<String>();
            for (String u : p.getBgImages()) {
                String t;
                if (u == null || u.isBlank() || !seen.add(t = u.trim())) continue;
                normalized.add(t);
                if (normalized.size() < 5) continue;
                break;
            }
            if (normalized.isEmpty()) {
                p.setBgImages(null);
                p.setBgImage(null);
                return;
            }
            p.setBgImages(normalized);
            p.setBgImage((String)normalized.get(0));
            return;
        }
        if (p.getBgImage() != null && !p.getBgImage().isBlank()) {
            p.setBgImages(List.of(p.getBgImage().trim()));
        }
    }

    @Transactional(rollbackFor={Exception.class})
    public void delete(Long id) {
        this.assertRoleCanDeletePlayer();
        Player existing = this.playerRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null) {
            return;
        }
        if (!Objects.equals(existing.getTenantId(), this.tenantQueryPolicyService.requiredTenantId())) {
            throw new BusinessException(403, "\u65e0\u6743\u5220\u9664\u8be5\u7403\u5458");
        }
        this.resourceGuard.assertCanEditPlayerProfile(id, ResourceGuard.PlayerEditChannel.ROSTER);
        if (!this.resourceGuard.isCurrentUserSuperAdmin()) {
            // 历史数据处置权（spec §6.10）：非超管删除 = 归还（软删 + 平台资产标记），不改 tenant_id
            existing.setPlatformOwned(Boolean.TRUE);
        }
        Long uid = CurrentUserHolder.get();
        LocalDateTime now = LocalDateTime.now();
        existing.setDeletedAt(now);
        existing.setDeletedBy(uid);
        this.playerRepository.save(existing);
    }

    @Transactional(rollbackFor={Exception.class})
    public void deleteBatch(List<Long> ids) {
        this.assertRoleCanDeletePlayer();
        if (ids == null || ids.isEmpty()) {
            return;
        }
        List<Long> validIds = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (validIds.isEmpty()) {
            return;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Long uid = CurrentUserHolder.get();
        LocalDateTime now = LocalDateTime.now();
        List<Player> toSoftDelete = this.playerRepository.findAllById(validIds).stream().filter(p -> Objects.equals(p.getTenantId(), tid)).filter(p -> p.getDeletedAt() == null).toList();
        boolean superAdmin = this.resourceGuard.isCurrentUserSuperAdmin();
        for (Player p2 : toSoftDelete) {
            this.resourceGuard.assertCanEditPlayerProfile(p2.getId(), ResourceGuard.PlayerEditChannel.ROSTER);
            if (!superAdmin) {
                // 历史数据处置权（spec §6.10）：非超管删除 = 归还（软删 + 平台资产标记），不改 tenant_id
                p2.setPlatformOwned(Boolean.TRUE);
            }
            p2.setDeletedAt(now);
            p2.setDeletedBy(uid);
        }
        this.playerRepository.saveAll(toSoftDelete);
    }

    /**
     * 恢复已删除球员（2026-10-09）：仅超管/租户管理员；租管限本租户。
     * 清 deletedAt/deletedBy 并还原 platformOwned（归还标记撤销），球员回到正常列表。
     */
    @Transactional(rollbackFor={Exception.class})
    public void restore(Long id) {
        boolean superAdmin = this.resourceGuard.isCurrentUserSuperAdmin();
        if (!superAdmin && !this.resourceGuard.isCurrentUserTenantAdmin()) {
            throw new BusinessException(403, "仅租户管理员/超级管理员可恢复球员");
        }
        Player existing = this.playerRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() == null) {
            throw new BusinessException(400, "该球员未被删除");
        }
        if (!superAdmin && !Objects.equals(existing.getTenantId(), this.tenantQueryPolicyService.requiredTenantId())) {
            throw new BusinessException(403, "无权恢复该球员");
        }
        existing.setDeletedAt(null);
        existing.setDeletedBy(null);
        existing.setPlatformOwned(Boolean.FALSE);
        this.playerRepository.save(existing);
    }

    /**
     * 移除球员出球队（2026-10-09）：球队管理员（自有球队）/赛事主办方（域内）与租管/超管可用。
     * 语义：无有效比赛记录 → 删除该球队经历（写删经历沿革）；有记录 → 取消当前球队（current=false，写离队沿革）。
     * 不限制认领状态（确认口径：已认领球员同样可被移除）。
     */
    @Transactional(rollbackFor={Exception.class})
    public void removeFromTeam(Long playerId, Long teamId) {
        if (teamId == null || teamId <= 0L) {
            throw new BusinessException(400, "缺少球队 ID");
        }
        Player player = this.playerRepository.findById(playerId).orElse(null);
        if (player == null || player.getDeletedAt() != null) {
            throw new BusinessException(404, "球员不存在");
        }
        boolean superAdmin = this.resourceGuard.isCurrentUserSuperAdmin();
        if (!superAdmin && !Objects.equals(player.getTenantId(), this.tenantQueryPolicyService.requiredTenantId())) {
            throw new BusinessException(403, "无权移除该球员");
        }
        Team team = this.teamRepository.findById(teamId).orElse(null);
        if (team == null) {
            throw new BusinessException(400, "球队不存在");
        }
        EffectiveScope s = this.accountScopeService.resolveCurrent();
        // 去联盟归属（Issue #318）：移除球员仅限"不受限 或 本队负责人"（联盟分支移除）
        boolean allowed = s.isUnrestrictedInTenant() || s.canManageTeam(teamId);
        if (!allowed) {
            throw new BusinessException(403, "无权将该球员移出该球队");
        }
        List<PlayerTeam> existing = this.playerTeamRepository.findByPlayerIdAndDeletedAtIsNullOrderBySortAscIdAsc(playerId);
        PlayerTeam target = existing.stream()
                .filter(e -> Objects.equals(e.getTeamId(), teamId) && Boolean.TRUE.equals(e.getCurrent()))
                .findFirst().orElse(null);
        if (target == null) {
            throw new BusinessException(400, "该球员当前不在该球队");
        }
        long played = this.gamePlayerStatRepository.countValidByPlayerIdAndTeamId(playerId, teamId);
        ArrayList<PlayerTeamEntryDto> incoming = new ArrayList<PlayerTeamEntryDto>();
        for (PlayerTeam e : existing) {
            boolean isTarget = Objects.equals(e.getTeamId(), teamId);
            if (isTarget && played <= 0L) {
                continue;
            }
            Boolean cur = isTarget ? Boolean.FALSE : Boolean.valueOf(Boolean.TRUE.equals(e.getCurrent()));
            incoming.add(new PlayerTeamEntryDto(e.getId(), e.getTeamId(), null, e.getNumber(), e.getPositionsList(), cur, e.getSort()));
        }
        PlayerTeamService.PlayerTeamSyncPlan plan = this.playerTeamService.plan(player, incoming, true);
        this.playerTeamService.applyMirror(player, plan);
        Player saved = this.playerRepository.save(player);
        this.playerTeamService.persistPlan(saved.getId(), plan);
        Long joinRecordId = this.personnelHistoryRecorder.recordPlayerTeamTransitions(saved, plan.beforeCurrentTeamIds(), plan.afterCurrentTeamIds());
        if (joinRecordId != null) {
            saved.setCurrentJoinRecordId(joinRecordId);
            this.playerRepository.save(saved);
        }
        for (PlayerTeam removed : plan.toDelete()) {
            this.personnelHistoryRecorder.recordPlayerTeamEntryRemoval(saved.getId(), saved.getTenantId(), removed);
        }
    }

    /**
     * 已删除球员分页（2026-10-09）：仅超管/租户管理员。超管全局模式跨租户，租管限本租户。
     * 支持 keyword（姓名/英文名/简称/昵称模糊）；固定按 deletedAt 倒序。
     *
     * <p>Issue #751 P1 评审 M2：已删除列表与区划过滤显式互斥——先按常规语义校验
     * {@code region}/{@code provinceAdcode}（未知大区/非法省份仍抛既有 400），携实际过滤条件时
     * 抛 {@code region.player.deleted.unsupported}（400），避免静默返回全量。</p>
     *
     * @param region         大区 code；必须为空/ALL
     * @param provinceAdcode 6 位省份 adcode；必须为空
     * @throws BusinessException 400：参数非法，或携带了实际过滤条件
     */
    public PageResult<Player> listDeleted(Integer page, Integer pageSize, String keyword, String region, String provinceAdcode) {
        ChinaRegionGroups.rejectFilterForDeletedList(region, provinceAdcode);
        return this.listDeleted(page, pageSize, keyword);
    }

    public PageResult<Player> listDeleted(Integer page, Integer pageSize, String keyword) {
        if (!this.resourceGuard.isCurrentUserSuperAdmin() && !this.resourceGuard.isCurrentUserTenantAdmin()) {
            throw new BusinessException(403, "仅租户管理员/超级管理员可查看已删除球员");
        }
        int p = page == null || page < 1 ? 1 : page;
        int ps = pageSize == null || pageSize < 1 ? 20 : Math.min(pageSize, 200);
        boolean global = this.tenantQueryPolicyService.isGlobalQueryMode();
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        String kw = keyword == null || keyword.isBlank() ? null : keyword.trim();
        Specification<Player> spec = (root, q, cb) -> {
            ArrayList<Predicate> preds = new ArrayList<Predicate>();
            preds.add(cb.isNotNull((Expression)root.get("deletedAt")));
            if (!global) {
                preds.add(cb.equal((Expression)root.get("tenantId"), (Object)Long.valueOf(tid)));
            }
            if (kw != null) {
                String like = "%" + kw + "%";
                preds.add(cb.or(cb.like((Expression)root.get("name"), like), cb.like((Expression)root.get("nameEn"), like),
                        cb.like((Expression)root.get("shortName"), like), cb.like((Expression)root.get("nickname"), like)));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };
        Pageable pg = PageRequest.of(p - 1, ps, Sort.by(Sort.Direction.DESC, "deletedAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<Player> result = this.playerRepository.findAll(spec, pg);
        List<Player> content = result.getContent();
        this.playerTeamService.attachEntries(content);
        return PageResult.of((List)content, (long)result.getTotalElements());
    }

    private void validateTeamId(Long teamId) {
        if (teamId != null && teamId > 0L && !this.teamRepository.existsById(teamId)) {
            throw new BusinessException(400, "\u7403\u961f\u4e0d\u5b58\u5728\uff0c\u8bf7\u5148\u521b\u5efa\u7403\u961f");
        }
    }

    private void applyTenantFromTeam(Player entity) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (entity.getTeamId() != null && entity.getTeamId() > 0L) {
            Team team = this.teamRepository.findById(entity.getTeamId()).orElse(null);
            if (team == null) {
                throw new BusinessException(400, "\u7403\u961f\u4e0d\u5b58\u5728\uff0c\u8bf7\u5148\u521b\u5efa\u7403\u961f");
            }
            if (!Objects.equals(team.getTenantId(), tid)) {
                throw new BusinessException(400, "\u7403\u961f\u4e0e\u5f53\u524d\u79df\u6237\u4e0d\u4e00\u81f4");
            }
            if (!Team.SCOPE_OFFICIAL.equals(team.getTeamScope())) {
                throw new BusinessException(400, "\u5feb\u901f\u7403\u961f\u4e0d\u80fd\u6dfb\u52a0\u6b63\u5f0f\u7403\u5458");
            }
            entity.setTenantId(team.getTenantId());
        } else {
            entity.setTenantId(Long.valueOf(tid));
        }
    }

    @Transactional(rollbackFor={Exception.class})
    public Map<String, Object> batchImport(List<Player> items, String duplicateStrategy) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Set<Long> teamIds = items.stream().map(Player::getTeamId).filter(Objects::nonNull).filter(id -> id > 0L).collect(Collectors.toSet());
        HashSet<Long> invalidTeamIds = new HashSet<Long>();
        for (Long x : teamIds) {
            Team t = this.teamRepository.findById(x).orElse(null);
            if (t != null && Objects.equals(t.getTenantId(), tid)) continue;
            invalidTeamIds.add(x);
        }
        if (!invalidTeamIds.isEmpty()) {
            throw new BusinessException(400, "\u4ee5\u4e0b\u7403\u961f\u4e0d\u5b58\u5728\u6216\u4e0d\u5c5e\u4e8e\u5f53\u524d\u79df\u6237\uff1aID " + String.valueOf(invalidTeamIds));
        }
        // 批次 3b（spec §6.9）：去重键对齐自助建档口径——同租户 name+birthDate（仅双非空参与）。
        // 命中源①：既有同租户未删除档案（findByDeletedAtIsNullAndTenantId 预载后按新键归一化，
        // 等价于 findByNameAndBirthDateAndTenantIdAndDeletedAtIsNull 的“既有同键档案”语义）。
        HashMap<String, Player> existingByKey = new HashMap<String, Player>();
        for (Player p : this.playerRepository.findByDeletedAtIsNullAndTenantId(tid)) {
            String existingKey = this.dupKey(p);
            if (existingKey != null) {
                existingByKey.put(existingKey, p);
            }
        }
        boolean overwrite = "overwrite".equalsIgnoreCase(duplicateStrategy);
        int created = 0;
        int updated = 0;
        int skipped = 0;
        for (Player p : items) {
            if (p.getName() == null || p.getName().isBlank()) {
                ++skipped;
                continue;
            }
            this.applyTenantFromTeam(p);
            p.setPlayerScope(Player.SCOPE_OFFICIAL);
            p.setQuickOwnerTeamId(null);
            p.setQuickTeamId(null);
            // 批次 3b（spec §6.9）：逐行代建守卫——受限身份仅可为本队 / 本联盟域内球队代建（越权整体 403 并事务回滚）。
            this.resourceGuard.assertCanCreateUnclaimedPlayer(p.getTeamId());
            // 命中源①/②统一：键为空（name 或 birthDate 任一为空）不参与去重，照常建档。
            String dupKey = this.dupKey(p);
            Player existing = dupKey != null ? (Player)existingByKey.get(dupKey) : null;
            if (existing != null) {
                if (overwrite) {
                    p.setId(existing.getId());
                    p.setCreatedAt(existing.getCreatedAt());
                    // 个人展示守位由本人维护，导入覆盖不得清空
                    p.setProfilePositions(existing.getProfilePositions());
                    // 联系方式对外展示开关由本人维护，导入覆盖不得把隐藏开关重置为默认公开
                    p.setContactPhonePublic(existing.getContactPhonePublic());
                    p.setContactEmailPublic(existing.getContactEmailPublic());
                    // 批量导入不改性别，防止 overwrite merge 冲掉已填值
                    p.setGender(existing.getGender());
                    Player savedOverwrite = (Player)this.playerRepository.save(p);
                    this.playerTeamService.syncLegacyEntry(savedOverwrite);
                    ++updated;
                    continue;
                }
                ++skipped;
                continue;
            }
            // 导入路径补 gender 钳制缺口：新增行越界值（如 99）入库前归 0（overwrite/skip 不改性别）。
            PlayerService.normalizeGender(p);
            Player savedNew = (Player)this.playerRepository.save(p);
            this.playerTeamService.syncLegacyEntry(savedNew);
            // 命中源②：本次导入文件内同键行——建后回填，供后续同键行去重。
            if (dupKey != null) {
                existingByKey.put(dupKey, savedNew);
            }
            ++created;
        }
        return Map.of("created",created, "updated",updated, "skipped", (Object)skipped);
    }

    /**
     * 批量代建去重键（批次 3b，spec §6.9）：同租户 {@code name+birthDate}，与自助建档
     * {@link #createSelfProfile} 口径一致——<b>仅当 name 与 birthDate 均非空（trim 后）</b>才构成
     * 去重键；任一为空则返回 {@code null}，该行不参与去重（照常建档）。
     *
     * @param p 待判定球员（导入行或既有档案）
     * @return 归一化去重键 {@code name|birthDate}；name / birthDate 任一为空时为 {@code null}
     */
    private String dupKey(Player p) {
        if (p.getName() == null || p.getName().isBlank()) {
            return null;
        }
        if (p.getBirthDate() == null || p.getBirthDate().isBlank()) {
            return null;
        }
        return p.getName().trim() + "|" + p.getBirthDate().trim();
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
    public PlayerService(PlayerRepository playerRepository, TeamRepository teamRepository, PlayerTeamRepository playerTeamRepository, StatsService statsService, AccountScopeService accountScopeService, ScopeQuerySupport scopeQuerySupport, ResourceGuard resourceGuard, PersonnelHistoryRecorder personnelHistoryRecorder, PlayerTeamService playerTeamService, TenantQueryPolicyService tenantQueryPolicyService, SysConfigService sysConfigService, PlayerClaimRepository playerClaimRepository, GamePlayerStatRepository gamePlayerStatRepository, SysUserTenantRepository sysUserTenantRepository) {
        this.playerRepository = playerRepository;
        this.teamRepository = teamRepository;
        this.playerTeamRepository = playerTeamRepository;
        this.statsService = statsService;
        this.accountScopeService = accountScopeService;
        this.scopeQuerySupport = scopeQuerySupport;
        this.resourceGuard = resourceGuard;
        this.personnelHistoryRecorder = personnelHistoryRecorder;
        this.playerTeamService = playerTeamService;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
        this.sysConfigService = sysConfigService;
        this.playerClaimRepository = playerClaimRepository;
        this.gamePlayerStatRepository = gamePlayerStatRepository;
        this.sysUserTenantRepository = sysUserTenantRepository;
    }
}

