package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.EventRosterPlayerDto;
import com.bsball.model.dto.EventTeamDto;
import com.bsball.model.dto.RosterPlayersDto;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.dto.TeamPlayerOptionDto;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.EventRosterPlayer;
import com.bsball.model.entity.EventTeam;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerTeam;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventRosterPlayerRepository;
import com.bsball.repository.EventTeamRepository;
import com.bsball.repository.GameLineupSubmissionRepository;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 电子秩序册（Issue #310）核心服务：赛事参赛登记、报名名单、锁定与移除。
 * <p>写守卫：赛事侧（邀请/移除/锁定）= {@link ResourceGuard#assertCanManageEvent(Long)}；
 * 球队侧（确认/谢绝/提交名单/撤销报名）= {@link ResourceGuard#assertCanManageTeam(Long)}
 * （Issue #318 起收敛为「本队负责人或管理员」；办赛方对自有队经「创建即负责」同样可办）。读端点=登录+同租户（读宽写窄）。
 * <p>并发：邀请对赛事行加悲观锁、名单提交/撤销报名对登记行加悲观锁，串行化同键写入防唯一索引冲突。
 */
@Service
public class EventRegistrationService {
    private static final int REMARK_MAX_LENGTH = 500;
    /** 快照 JSON 解析（兼容读取，不承载业务状态）。 */
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final EventRepository eventRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final PlayerTeamRepository playerTeamRepository;
    private final EventTeamRepository eventTeamRepository;
    private final EventRosterPlayerRepository eventRosterPlayerRepository;
    private final GamePlayerStatRepository gamePlayerStatRepository;
    private final GameRepository gameRepository;
    private final GameLineupSubmissionRepository gameLineupSubmissionRepository;
    private final PlayerService playerService;
    private final ResourceGuard resourceGuard;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    /** PR #813 评审 Blocker 1：listEventTeams 可见域校验（与 EventService.get 同款）的两个依赖。 */
    private final AccountScopeService accountScopeService;
    private final ScopeQuerySupport scopeQuerySupport;
    /** 任务 #70（数据边界二期）：球队私人赛事 lazy 创建的真实实现在 EventService；本服务转发供 GameService 消费。 */
    private final EventService eventService;

    public EventRegistrationService(EventRepository eventRepository,
            TeamRepository teamRepository,
            PlayerRepository playerRepository,
            PlayerTeamRepository playerTeamRepository,
            EventTeamRepository eventTeamRepository,
            EventRosterPlayerRepository eventRosterPlayerRepository,
            GamePlayerStatRepository gamePlayerStatRepository,
            GameRepository gameRepository,
            GameLineupSubmissionRepository gameLineupSubmissionRepository,
            PlayerService playerService,
            ResourceGuard resourceGuard,
            TenantQueryPolicyService tenantQueryPolicyService,
            AccountScopeService accountScopeService,
            ScopeQuerySupport scopeQuerySupport,
            EventService eventService) {
        this.eventRepository = eventRepository;
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.playerTeamRepository = playerTeamRepository;
        this.eventTeamRepository = eventTeamRepository;
        this.eventRosterPlayerRepository = eventRosterPlayerRepository;
        this.gamePlayerStatRepository = gamePlayerStatRepository;
        this.gameRepository = gameRepository;
        this.gameLineupSubmissionRepository = gameLineupSubmissionRepository;
        this.playerService = playerService;
        this.resourceGuard = resourceGuard;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
        this.accountScopeService = accountScopeService;
        this.scopeQuerySupport = scopeQuerySupport;
        this.eventService = eventService;
    }

    /**
     * 任务 #70（数据边界二期）：球队私人赛事 lazy 创建——转发 {@link EventService#getOrCreateTeamPrivateEvent}。
     * <p>GameService 已注入本服务；转发避免 GameService 新增对 EventService 的耦合。</p>
     */
    public Event getOrCreateTeamPrivateEvent(long tenantId, Long teamId) {
        return this.eventService.getOrCreateTeamPrivateEvent(tenantId, teamId);
    }
    
    /**
     * 任务 #70（数据边界二期）+ Issue #873：私人比赛主/客队校验——本租户、未软删、互异；
     * 归属队须为正式球队；主/客队可为正式球队，或归属队自己的快速球队（其他球队的快速球队拒绝）。
     */
    public void assertPrivateGameTeams(long tenantId, Long ownerTeamId, Long homeTeamId, Long awayTeamId) {
        if (homeTeamId == null || awayTeamId == null) {
            throw new BusinessException(400, "主队与对手球队均必选");
        }
        if (homeTeamId.equals(awayTeamId)) {
            throw new BusinessException(400, "对手球队不能与本队相同");
        }
        Team owner = ownerTeamId == null ? null : this.teamRepository.findById(ownerTeamId).orElse(null);
        if (owner == null || owner.getDeletedAt() != null
                || !Objects.equals(owner.getTenantId(), Long.valueOf(tenantId))
                || !Team.SCOPE_OFFICIAL.equals(owner.getTeamScope())) {
            throw new BusinessException(400, "球队不存在或无权使用");
        }
        for (Long teamId : new Long[]{homeTeamId, awayTeamId}) {
            Team t = this.teamRepository.findById(teamId).orElse(null);
            if (t == null || t.getDeletedAt() != null || !Objects.equals(t.getTenantId(), Long.valueOf(tenantId))) {
                throw new BusinessException(400, "球队不存在或无权使用");
            }
            if (!Team.SCOPE_OFFICIAL.equals(t.getTeamScope())
                    && !Objects.equals(t.getQuickOwnerTeamId(), ownerTeamId)) {
                throw new BusinessException(400, "快速球队只能由创建球队使用");
            }
        }
    }
    
    /**
     * 任务 #70（数据边界二期）：私人比赛登记行幂等维护（建赛时为主客两队落 confirmed 行）。
     * <p>方案 A：bs_event_team 参赛登记是可见赛事的球队派生源（ScopeQuerySupport.visibleEventIds）——
     * 主队与客队负责人由此天然可见本队私人赛事与比赛；既有登记行（invited/confirmed）一律跳过不写。</p>
     */
    @Transactional(rollbackFor = Exception.class)
    public void ensureConfirmedRegistration(long tenantId, Long eventId, Long teamId) {
        if (eventId == null || teamId == null) {
            return;
        }
        EventTeam existing = this.eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(eventId, teamId).orElse(null);
        if (existing != null) {
            return;
        }
        EventTeam row = new EventTeam();
        row.setTenantId(Long.valueOf(tenantId));
        row.setEventId(eventId);
        row.setTeamId(teamId);
        row.setStatus(EventTeam.STATUS_CONFIRMED);
        row.setConfirmedAt(LocalDateTime.now());
        this.eventTeamRepository.save(row);
    }
    
    /**
     * 邀请球队参赛（幂等）：不存在→新建 invited；declined→重邀重置（清空确认/谢绝/提交时间）；
     * invited/confirmed→跳过不写。被邀球队须与本赛事同租户。赛事行悲观锁串行化 并发邀请。
     */
    @Transactional(rollbackFor = Exception.class)
    public Map<String, Object> inviteTeams(Long eventId, List<Long> teamIds, String remark) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageEvent(eventId);
        if (teamIds == null || teamIds.isEmpty()) {
            throw new BusinessException(400, "请选择要邀请的球队");
        }
        if (remark != null && remark.length() > REMARK_MAX_LENGTH) {
            throw new BusinessException(400, "备注不能超过 500 字");
        }
        this.requireEvent(eventId, tid, true);
        int invited = 0;
        int skipped = 0;
        for (Long teamId : teamIds) {
            if (teamId == null) {
                continue;
            }
            this.requireTeam(teamId, tid);
            EventTeam reg = this.eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(eventId, teamId).orElse(null);
            if (reg == null) {
                reg = new EventTeam();
                reg.setTenantId(Long.valueOf(tid));
                reg.setEventId(eventId);
                reg.setTeamId(teamId);
                reg.setStatus(EventTeam.STATUS_INVITED);
                reg.setInvitedBy(CurrentUserHolder.get());
                reg.setInvitedAt(LocalDateTime.now());
                reg.setRemark(remark);
                this.eventTeamRepository.save(reg);
                ++invited;
            } else if (EventTeam.STATUS_DECLINED.equals(reg.getStatus())) {
                reg.setStatus(EventTeam.STATUS_INVITED);
                reg.setInvitedBy(CurrentUserHolder.get());
                reg.setInvitedAt(LocalDateTime.now());
                reg.setDeclinedAt(null);
                reg.setConfirmedAt(null);
                reg.setRosterSubmittedAt(null);
                if (remark != null) {
                    reg.setRemark(remark);
                }
                this.eventTeamRepository.save(reg);
                ++invited;
            } else {
                ++skipped;
            }
        }
        return Map.of("invited", invited, "skipped", skipped);
    }

    /**
     * 赛事可邀请球队（Issue #315 修复）：返回本租户全部未删球队（id/name/shortName/logo）。
     * 守卫=该赛事管理权；不复用管理域过滤的 /team/select-options（其窄域会漏队）。
     */
    public List<TeamOptionDto> listInvitableTeams(Long eventId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageEvent(eventId);
        this.requireEvent(eventId, tid);
        return this.teamRepository.findForSelectByTenantId(Long.valueOf(tid));
    }

    /**
     * 排赛候选球队（Issue #318 决策 8/11）：require_roster 赛事或已有参赛记录 → 返回"已确认且锁定名单"的球队；
     * 历史赛事（require_roster=false 且无参赛记录）→ 返回本租户全部未删球队。
     */
    public List<TeamOptionDto> gameTeamOptions(Long eventId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageEvent(eventId);
        Event ev = this.requireEvent(eventId, tid);
        if (Boolean.TRUE.equals(ev.getRequireRoster()) || this.eventTeamRepository.existsByEventIdAndDeletedAtIsNull(eventId)) {
            return this.teamRepository.findForSelectByTenantIdAndIdIn(Long.valueOf(tid), this.eligibleTeamIds(eventId));
        }
        return this.teamRepository.findForSelectByTenantId(Long.valueOf(tid));
    }

    /** 已"确认并锁定名单"的球队 ID（报名制门槛与排赛候选共用口径）。 */
    private List<Long> eligibleTeamIds(Long eventId) {
        return this.eventTeamRepository
                .findByEventIdAndStatusAndRosterLockedTrueAndDeletedAtIsNull(eventId, EventTeam.STATUS_CONFIRMED)
                .stream().map(EventTeam::getTeamId).toList();
    }

    /**
     * 报名制门槛（Issue #318 决策 11）：require_roster 赛事须 ≥2 支"已确认且锁定名单"的球队方可排赛，
     * 且被指定的主/客队必须属于该集合；历史赛事（require_roster=false）不校验。
     */
    public void assertGameTeamsEligible(Long eventId, Long homeTeamId, Long awayTeamId) {
        if (eventId == null || (homeTeamId == null && awayTeamId == null)) {
            return;
        }
        Event ev = this.eventRepository.findById(eventId).orElse(null);
        // Issue #873：正式赛事禁止使用快速（虚拟）球队
        if (ev != null && !Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            for (Long tid : new Long[]{homeTeamId, awayTeamId}) {
                Team t = tid == null ? null : this.teamRepository.findById(tid).orElse(null);
                if (t != null && Team.SCOPE_QUICK.equals(t.getTeamScope())) {
                    throw new BusinessException(400, "\u5feb\u901f\u7403\u961f\u4e0d\u80fd\u7528\u4e8e\u6b63\u5f0f\u6bd4\u8d5b");
                }
            }
        }
        if (ev == null || !Boolean.TRUE.equals(ev.getRequireRoster())) {
            return;
        }
        List<Long> eligible = this.eligibleTeamIds(eventId);
        if (eligible.size() < 2) {
            throw new BusinessException(400, "该赛事需至少两支球队完成报名（确认并锁定名单）后才能安排比赛");
        }
        if ((homeTeamId != null && !eligible.contains(homeTeamId))
                || (awayTeamId != null && !eligible.contains(awayTeamId))) {
            throw new BusinessException(400, "主/客队须为本赛事已完成报名的球队");
        }
    }

    /** 赛事侧参赛列表（含球队名/徽与名单人数）。 */
    public List<EventTeamDto> listEventTeams(Long eventId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Event ev = this.requireEvent(eventId, tid);
        // 任务 #73（M2）：匿名/门户直达私人赛事的参赛队列表 → 404（与 EventService.get D1 同款，
        // 隐藏存在性，文案一致）；管理上下文（manage）不收口。roster 端点不在此列
        // （私人赛事情景选人池为空，无实质泄露）。
        if (!ScopeContextHolder.isManage() && Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            throw new BusinessException(404, "赛事不存在");
        }
        // PR #813 评审 Blocker 1：与 EventService.get 同款可见域校验——manage 头对受限身份不构成全量放行，
        // 须命中「可见联盟派生 ∪ 自有球队参赛派生」；域外 → 403（非 manage 上下文与不受限身份仍宽读，行为不变）。
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        List<Long> visibleEventIds = this.scopeQuerySupport.visibleEventIds(scope, tid);
        if (visibleEventIds != null && !visibleEventIds.contains(eventId)) {
            throw new BusinessException(403, "无权查看该赛事");
        }
        List<EventTeam> regs = this.eventTeamRepository.findByEventIdAndDeletedAtIsNullOrderByIdAsc(eventId);
        if (regs.isEmpty()) {
            return List.of();
        }
        Map<Long, Team> teams = this.teamRepository.findAllById(regs.stream().map(EventTeam::getTeamId).toList())
                .stream().collect(Collectors.toMap(Team::getId, x -> x, (a, b) -> a));
        List<EventTeamDto> out = new ArrayList<EventTeamDto>(regs.size());
        for (EventTeam r : regs) {
            long count = this.eventRosterPlayerRepository.countByEventIdAndTeamIdAndDeletedAtIsNull(eventId, r.getTeamId());
            out.add(this.build(r, teams.get(r.getTeamId()), null, count, null));
        }
        return out;
    }

    /**
     * 设置参赛球队的小组组别（小组赛制使用）；传空值表示清除分组。
     *
     * @param eventId 赛事 ID
     * @param teamId 球队 ID
     * @param groupCode 组别，如 A/B
     * @return 更新后的参赛登记视图
     */
    @Transactional(rollbackFor = Exception.class)
    public EventTeamDto updateGroupCode(Long eventId, Long teamId, String groupCode) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageEvent(eventId);
        this.requireEvent(eventId, tid);
        EventTeam reg = this.requireRegistrationForUpdate(eventId, teamId, tid);
        String normalized = groupCode == null ? null : groupCode.trim().toUpperCase(Locale.ROOT);
        if (normalized != null && normalized.isEmpty()) {
            normalized = null;
        }
        if (normalized != null && normalized.length() > 16) {
            throw new BusinessException(400, "组别不能超过 16 个字符");
        }
        reg.setGroupCode(normalized);
        this.eventTeamRepository.save(reg);
        return this.toDto(reg);
    }

    /** 球队侧「我的赛事报名」列表（含赛事名/赛季/模式），按登记倒序；已软删赛事的登记不再展示。 */
    public List<EventTeamDto> listTeamRegistrations(Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Team team = this.requireTeam(teamId, tid);
        List<EventTeam> regs = this.eventTeamRepository.findByTeamIdAndDeletedAtIsNullOrderByIdDesc(teamId);
        if (regs.isEmpty()) {
            return List.of();
        }
        Map<Long, Event> events = this.eventRepository.findAllById(regs.stream().map(EventTeam::getEventId).toList())
                .stream().collect(Collectors.toMap(Event::getId, x -> x, (a, b) -> a));
        Set<Long> startedEventIds = this.startedEventIdsForTeam(
                regs.stream().map(EventTeam::getEventId).distinct().toList(), teamId);
        List<EventTeamDto> out = new ArrayList<EventTeamDto>(regs.size());
        for (EventTeam r : regs) {
            Event ev = events.get(r.getEventId());
            if (ev == null || ev.getDeletedAt() != null) {
                continue;
            }
            // 任务 #73（m3，D-2 拍板=过滤）：报名列表语义不含私人赛事（实为快录纪录容器，
            // 已在 MY TEAM 私人纪录区块展示；方案 A 自动补登的 confirmed 行不再混入报名列表）
            if (Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
                continue;
            }
            long count = this.eventRosterPlayerRepository.countByEventIdAndTeamIdAndDeletedAtIsNull(r.getEventId(), teamId);
            out.add(this.build(r, team, ev, count, Boolean.valueOf(this.withdrawable(r, startedEventIds))));
        }
        return out;
    }

    /** 移除参赛（软删登记 + 全部名单行）。守卫：赛事管理；名单已锁定 → 403（须先解锁）。 */
    @Transactional(rollbackFor = Exception.class)
    public void removeEventTeam(Long eventId, Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageEvent(eventId);
        this.requireEvent(eventId, tid);
        EventTeam reg = this.requireRegistration(eventId, teamId, tid);
        if (Boolean.TRUE.equals(reg.getRosterLocked())) {
            throw new BusinessException(403, "名单已锁定，请先解锁再移除");
        }
        this.softDeleteRegistration(reg);
    }

    /**
     * 撤销报名（球队侧自助退赛，Issue #310 延伸）：仅已确认的登记可撤销；
     * 本队已有“已开赛”比赛（进行中/已结束）→ 400；名单锁定不拦（撤销＝整队退出，名单随登记作废）。
     * 软删登记行 + 全部名单行（留痕），撤销后可被重新邀请。
     */
    @Transactional(rollbackFor = Exception.class)
    public void withdrawRegistration(Long eventId, Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageTeam(teamId);
        Event ev = this.requireEvent(eventId, tid);
        // PR #813 评审 Minor 6：私人赛事（team_private）登记行由方案 A 建赛时幂等补登（confirmed），
        // 撤销会软删该行 → 本队私人纪录消失，主队负责人可能失去 assertCanManageGame 主队分支权限。
        if (Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            throw new BusinessException(400, "私人赛事不支持撤销报名");
        }
        EventTeam reg = this.requireRegistrationForUpdate(eventId, teamId, tid);
        if (!EventTeam.STATUS_CONFIRMED.equals(reg.getStatus())) {
            throw new BusinessException(400, "仅已确认参赛的球队可撤销报名");
        }
        if (this.gameRepository.countStartedGamesByEventAndTeam(eventId, teamId) > 0L) {
            throw new BusinessException(400, "球队已有比赛开赛，不能撤销报名");
        }
        this.softDeleteRegistration(reg);
    }

    /** 软删登记行 + 全部名单行（主办方移除 / 球队撤销共用）。 */
    private void softDeleteRegistration(EventTeam reg) {
        this.softDelete(reg);
        for (EventRosterPlayer row : this.eventRosterPlayerRepository
                .findByEventIdAndTeamIdAndDeletedAtIsNullOrderBySortAscIdAsc(reg.getEventId(), reg.getTeamId())) {
            this.softDelete(row);
        }
        // 撤销报名/移除参赛时一并清理赛前阵容提交，避免重新邀请后出现旧阵容
        this.gameLineupSubmissionRepository.softDeleteByEventIdAndTeamId(
                reg.getEventId(), reg.getTeamId(), LocalDateTime.now(), CurrentUserHolder.get());
    }

    /** 本队在给定赛事中“已开赛”（进行中/已结束）的赛事 ID 集（一次批量查询，防逐行）。 */
    private Set<Long> startedEventIdsForTeam(List<Long> eventIds, Long teamId) {
        if (eventIds.isEmpty()) {
            return Set.of();
        }
        return new HashSet<Long>(this.gameRepository.findStartedEventIdsByEventIdsAndTeamId(eventIds, teamId));
    }

    /** 可否撤销报名：已确认 且 本队在该赛事尚无已开赛比赛。 */
    private boolean withdrawable(EventTeam reg, Set<Long> startedEventIds) {
        return EventTeam.STATUS_CONFIRMED.equals(reg.getStatus()) && !startedEventIds.contains(reg.getEventId());
    }

    /** 锁定/解锁名单（仅办赛方；解锁清空锁定留痕）。 */
    @Transactional(rollbackFor = Exception.class)
    public EventTeamDto lockRoster(Long eventId, Long teamId, boolean locked) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageEvent(eventId);
        this.requireEvent(eventId, tid);
        EventTeam reg = this.requireRegistration(eventId, teamId, tid);
        reg.setRosterLocked(Boolean.valueOf(locked));
        reg.setLockedBy(locked ? CurrentUserHolder.get() : null);
        reg.setLockedAt(locked ? LocalDateTime.now() : null);
        this.eventTeamRepository.save(reg);
        return this.toDto(reg);
    }

    /** 查看报名名单明细（含"是否仍在队"提示；赛事已归还/软删 → 404）。 */
    public List<EventRosterPlayerDto> roster(Long eventId, Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.requireEvent(eventId, tid);
        this.requireRegistration(eventId, teamId, tid);
        List<EventRosterPlayer> rows = this.eventRosterPlayerRepository
                .findByEventIdAndTeamIdAndDeletedAtIsNullOrderBySortAscIdAsc(eventId, teamId);
        if (rows.isEmpty()) {
            return List.of();
        }
        List<Long> ids = rows.stream().map(EventRosterPlayer::getPlayerId).toList();
        Map<Long, Player> players = this.playerRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Player::getId, x -> x, (a, b) -> a));
        Set<Long> currentInTeam = this.playerTeamRepository.findByPlayerIdInAndDeletedAtIsNullAndCurrentTrue(ids).stream()
                .filter(e -> Objects.equals(e.getTeamId(), teamId))
                .map(PlayerTeam::getPlayerId)
                .collect(Collectors.toSet());
        List<EventRosterPlayerDto> out = new ArrayList<EventRosterPlayerDto>(rows.size());
        for (EventRosterPlayer r : rows) {
            Player p = players.get(r.getPlayerId());
            out.add(new EventRosterPlayerDto(
                    r.getPlayerId(),
                    p != null ? p.getName() : null,
                    p != null ? p.getAvatar() : null,
                    this.resolveNumber(r, p),
                    p != null ? p.getPositionsList() : List.of(),
                    p != null ? p.getStatus() : null,
                    Boolean.valueOf(currentInTeam.contains(r.getPlayerId()))));
        }
        return out;
    }

    /** 阵容限制启用判定：赛事存在任意有效参赛记录（含仅邀请）即启用（Issue #310 决策 5）。 */
    public boolean eventRestricted(Long eventId) {
        if (eventId == null) {
            return false;
        }
        if (!this.eventTeamRepository.existsByEventIdAndDeletedAtIsNull(eventId)) {
            return false;
        }
        // 任务 #73（B1）+ Issue #873：私人赛事历史遗留的 bs_event_team 行（新建已不再补登）不构成报名制
        // 阵容门槛——否则 restricted=true 会锁死私人比赛快录链路（选人池空/阵容 400/统计首记 400）。
        // 查询顺序：先 exists（无登记行零附加开销），仅已判 restricted 的赛事情景再多一次主键查。
        Event ev = this.eventRepository.findById(eventId).orElse(null);
        return ev == null || !Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope());
    }

    /**
     * 阵容选人池：受限=该队有效报名名单球员；未受限=本队 current 全量在役
     * （与 {@code /player/list?teamId=} 同口径，前端单路径接入）。
     */
    public RosterPlayersDto rosterPlayers(Long eventId, Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Event ev = this.requireEvent(eventId, tid);
        // Issue #873：私人赛事仅归属球队负责人/管理员可读；快速球队返回归属球队虚拟球员，正式球队返回公开名册
        if (Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            EffectiveScope scope = this.accountScopeService.resolveCurrent();
            Long ownerTeamId = ev.getOwnerTeamId();
            boolean allowed = scope != null && (scope.isUnrestrictedInTenant()
                    || (ownerTeamId != null && scope.canManageTeam(ownerTeamId.longValue())));
            if (!allowed) {
                throw new BusinessException(403, "无权查看该赛事的球员");
            }
            Team team = teamId == null ? null : this.teamRepository.findById(teamId).orElse(null);
            if (team == null || team.getDeletedAt() != null
                    || !Objects.equals(team.getTenantId(), Long.valueOf(tid))) {
                throw new BusinessException(400, "球队不存在或不属于当前租户");
            }
            if (Team.SCOPE_QUICK.equals(team.getTeamScope())) {
                if (!Objects.equals(team.getQuickOwnerTeamId(), ownerTeamId)) {
                    throw new BusinessException(403, "无权查看该球队的球员");
                }
                return new RosterPlayersDto(Boolean.FALSE,
                        this.playerService.listQuickTeamPlayerOptions(teamId, ownerTeamId));
            }
            return new RosterPlayersDto(Boolean.FALSE, this.playerService.listTeamPlayerOptionsForPool(teamId));
        }
        if (!this.eventRestricted(eventId)) {
            // 未受限：复用球队球员选项目径（current 在役，单一口径来源）
            return new RosterPlayersDto(Boolean.FALSE, this.playerService.listTeamPlayerOptionsForPool(teamId));
        }
        List<EventRosterPlayer> rows = this.eventRosterPlayerRepository
                .findByEventIdAndTeamIdAndDeletedAtIsNullOrderBySortAscIdAsc(eventId, teamId);
        Map<Long, Player> players = this.playerRepository
                .findAllById(rows.stream().map(EventRosterPlayer::getPlayerId).toList()).stream()
                .collect(Collectors.toMap(Player::getId, x -> x, (a, b) -> a));
        List<TeamPlayerOptionDto> out = rows.stream().map(r -> {
            Player p = players.get(r.getPlayerId());
            return new TeamPlayerOptionDto(r.getPlayerId(),
                    p != null ? p.getName() : null,
                    this.resolveNumber(r, p),
                    p != null ? p.getPositionsList() : List.of(),
                    p != null ? p.getBatHand() : null,
                    p != null ? p.getThrowHand() : null,
                    p != null ? p.getStatus() : null);
        }).toList();
        return new RosterPlayersDto(Boolean.TRUE, out);
    }

    /**
     * 门①（阵容保存）：赛事受限时校验快照中两队列/替补/DH 池/守备投手均 ∈ 对应球队名单；
     * 正式赛事拒绝快速球队/虚拟球员；非法 JSON 或未受限赛事跳过名单校验（兼容旧数据）。
     */
    public void assertLineupSnapshotInRoster(Long eventId, Long homeTeamId, Long awayTeamId, String snapshotJson) {
        if (snapshotJson == null || snapshotJson.isBlank()) {
            return;
        }
        JsonNode root;
        try {
            root = MAPPER.readTree(snapshotJson);
        } catch (Exception e) {
            return;
        }
        // Issue #873：正式赛事拒绝快速球队/虚拟球员（私人赛事允许归属队虚拟球员）
        this.rejectQuickRefsForOfficialEvent(eventId,
                this.collectLineupPlayerIds(root,
                        List.of("homeLineup", "awayLineup", "homeBench", "awayBench"),
                        List.of("homeFieldingPitcherId", "awayFieldingPitcherId",
                                "homeLastDhAddedFromPoolId", "awayLastDhAddedFromPoolId")),
                homeTeamId, awayTeamId);
        if (!this.eventRestricted(eventId)) {
            return;
        }
        this.assertSideLineupInRoster(eventId, homeTeamId, root, "home");
        this.assertSideLineupInRoster(eventId, awayTeamId, root, "away");
    }

    private void assertSideLineupInRoster(Long eventId, Long teamId, JsonNode root, String side) {
        if (teamId == null) {
            return;
        }
        this.assertIdsInRoster(eventId, teamId, this.collectLineupPlayerIds(root,
                List.of(side + "Lineup", side + "Bench"),
                List.of(side + "FieldingPitcherId", side + "LastDhAddedFromPoolId")));
    }

    /**
     * 门①（球队端赛前阵容提交）：校验本队阵容 JSON 中打线/替补/守备投手/DH 池均 ∈ 报名名单。
     * 赛事未受限、阵容为空或缺席时不拦截。
     */
    public void assertTeamLineupInRoster(Long eventId, Long teamId, JsonNode root) {
        if (teamId == null || root == null) {
            return;
        }
        Set<Long> ids = this.collectLineupPlayerIds(root,
                List.of("lineup", "bench"),
                List.of("fieldingPitcherId", "lastDhAddedFromPoolId"));
        this.rejectQuickRefsForOfficialEvent(eventId, ids, teamId);
        if (!this.eventRestricted(eventId)) {
            return;
        }
        this.assertIdsInRoster(eventId, teamId, ids);
    }

    /** Issue #873：正式赛事禁止快速球队/虚拟球员参与（私人赛事不拦截）。 */
    private void rejectQuickRefsForOfficialEvent(Long eventId, Collection<Long> playerIds, Long... teamIds) {
        Event ev = eventId == null ? null : this.eventRepository.findById(eventId).orElse(null);
        if (ev == null || Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            return;
        }
        if (teamIds != null) {
            for (Long teamId : teamIds) {
                Team t = teamId == null ? null : this.teamRepository.findById(teamId).orElse(null);
                if (t != null && Team.SCOPE_QUICK.equals(t.getTeamScope())) {
                    throw new BusinessException(400, "快速球队不能用于正式比赛");
                }
            }
        }
        if (playerIds != null && !playerIds.isEmpty()) {
            for (Player p : this.playerRepository.findAllById(playerIds)) {
                if (p != null && Player.SCOPE_QUICK.equals(p.getPlayerScope())) {
                    throw new BusinessException(400, "快速球员不能用于正式比赛");
                }
            }
        }
    }

    /** 收集阵容 JSON 内球员 ID：数组字段取行对象 id，单值字段直接取 id；缺失/非法值忽略。 */
    private Set<Long> collectLineupPlayerIds(JsonNode root, List<String> arrayFields, List<String> idFields) {
        Set<Long> ids = new LinkedHashSet<Long>();
        for (String field : arrayFields) {
            JsonNode arr = root.path(field);
            if (!arr.isArray()) {
                continue;
            }
            for (JsonNode node : arr) {
                long id = node.path("id").asLong(0L);
                if (id > 0L) {
                    ids.add(Long.valueOf(id));
                }
            }
        }
        for (String field : idFields) {
            long id = root.path(field).asLong(0L);
            if (id > 0L) {
                ids.add(Long.valueOf(id));
            }
        }
        return ids;
    }

    private void assertIdsInRoster(Long eventId, Long teamId, Set<Long> ids) {
        if (ids.isEmpty()) {
            return;
        }
        Set<Long> rosterIds = this.eventRosterPlayerRepository
                .findByEventIdAndTeamIdAndDeletedAtIsNullOrderBySortAscIdAsc(eventId, teamId).stream()
                .map(EventRosterPlayer::getPlayerId)
                .collect(Collectors.toSet());
        for (Long pid : ids) {
            if (!rosterIds.contains(pid)) {
                throw new BusinessException(400, this.notInRosterMessage(teamId, pid));
            }
        }
    }

    private String notInRosterMessage(Long teamId, Long playerId) {
        Player p = this.playerRepository.findById(playerId).orElse(null);
        Team team = this.teamRepository.findById(teamId).orElse(null);
        String teamName = team != null && team.getName() != null ? team.getName() : String.valueOf(teamId);
        return "球员「" + this.playerDisplayName(p, playerId) + "」不在本赛事秩序册名单中（球队：" + teamName + "），请先在赛事报名中提交名单";
    }

    /** 展示名回落：无姓名时用 id。 */
    private String playerDisplayName(Player player, Long playerId) {
        return player != null && player.getName() != null ? player.getName() : String.valueOf(playerId);
    }

    /** 统计写入门（门②）引用的最小标识。 */
    public record StatsRef(Long teamId, Long playerId) {
    }

    /**
     * 门②（统计写入门）：仅拦截"为本场首次引入名单外球员"——
     * 已存在 (gameId, teamId, playerId) 有效统计行的更新不受限（保护进行中比赛与历史修正）；
     * 正式赛事拒绝快速球队/虚拟球员；无赛事/未受限赛事跳过名单校验。
     */
    public void assertStatsPartsInRoster(Long eventId, Long gameId, Collection<StatsRef> parts) {
        if (gameId == null || parts == null || parts.isEmpty()) {
            return;
        }
        // Issue #873：正式赛事拒绝快速球队/虚拟球员统计数据写入；私人赛事归属队虚拟球员放行
        Set<Long> statPlayerIds = new LinkedHashSet<Long>();
        Set<Long> statTeamIds = new LinkedHashSet<Long>();
        for (StatsRef part : parts) {
            if (part == null) continue;
            if (part.playerId() != null) statPlayerIds.add(part.playerId());
            if (part.teamId() != null) statTeamIds.add(part.teamId());
        }
        this.rejectQuickRefsForOfficialEvent(eventId, statPlayerIds, statTeamIds.toArray(new Long[0]));
        if (!this.eventRestricted(eventId)) {
            return;
        }
        Set<StatsRef> rosterKeys = this.eventRosterPlayerRepository.findByEventIdAndDeletedAtIsNull(eventId).stream()
                .map(r -> new StatsRef(r.getTeamId(), r.getPlayerId()))
                .collect(Collectors.toSet());
        Set<StatsRef> existingKeys = this.gamePlayerStatRepository.findByGameId(gameId).stream()
                .filter(s -> s.getDeletedAt() == null)
                .map(s -> new StatsRef(s.getTeamId(), s.getPlayerId()))
                .collect(Collectors.toSet());
        for (StatsRef part : parts) {
            if (part == null || part.teamId() == null || part.playerId() == null) {
                continue;
            }
            if (!rosterKeys.contains(part) && !existingKeys.contains(part)) {
                Player p = this.playerRepository.findById(part.playerId()).orElse(null);
                throw new BusinessException(400,
                        "球员「" + this.playerDisplayName(p, part.playerId()) + "」未在本赛事秩序册名单中，无法记入比赛数据");
            }
        }
    }

    /** 确认参加（仅 invited 可操作；confirmed 幂等；declined → 400 引导重邀）；
     * PR #813 评审 Minor 6：私人赛事（评审所指 attest 即本方法）直接拒绝——登记行非报名流程产物。 */
    @Transactional(rollbackFor = Exception.class)
    public EventTeamDto confirm(Long eventId, Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageTeam(teamId);
        Event ev = this.requireEvent(eventId, tid);
        if (Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            throw new BusinessException(400, "私人赛事无需报名确认");
        }
        EventTeam reg = this.requireRegistration(eventId, teamId, tid);
        if (EventTeam.STATUS_CONFIRMED.equals(reg.getStatus())) {
            return this.toDto(reg);
        }
        if (EventTeam.STATUS_DECLINED.equals(reg.getStatus())) {
            throw new BusinessException(400, "已谢绝参赛，请联系办赛方重新邀请");
        }
        reg.setStatus(EventTeam.STATUS_CONFIRMED);
        reg.setConfirmedAt(LocalDateTime.now());
        this.eventTeamRepository.save(reg);
        return this.toDto(reg);
    }

    /** 谢绝参赛（仅 invited 可操作；declined 幂等；confirmed → 400 引导联系办赛方）。 */
    @Transactional(rollbackFor = Exception.class)
    public EventTeamDto decline(Long eventId, Long teamId) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageTeam(teamId);
        this.requireEvent(eventId, tid);
        EventTeam reg = this.requireRegistration(eventId, teamId, tid);
        if (EventTeam.STATUS_DECLINED.equals(reg.getStatus())) {
            return this.toDto(reg);
        }
        if (EventTeam.STATUS_CONFIRMED.equals(reg.getStatus())) {
            throw new BusinessException(400, "已确认参赛，不能直接谢绝，请联系办赛方");
        }
        reg.setStatus(EventTeam.STATUS_DECLINED);
        reg.setDeclinedAt(LocalDateTime.now());
        this.eventTeamRepository.save(reg);
        return this.toDto(reg);
    }

    /**
     * 提交/修改报名名单：锁定 403；须已确认；至少 1 人；球员须为本队 current 在役；
     * 差量同步（新增/更新 sort 与背号快照/软删缺省行），并刷新 roster_submitted_at。
     * 登记行悲观锁串行化并发提交。
     */
    @Transactional(rollbackFor = Exception.class)
    public EventTeamDto submitRoster(Long eventId, Long teamId, List<Long> playerIds) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanManageTeam(teamId);
        Event ev = this.requireEvent(eventId, tid);
        // PR #813 评审 Minor 6：私人赛事无报名流程（快录阵容不走名单提交链路），直接拒绝。
        if (Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            throw new BusinessException(400, "私人赛事无需提交报名名单");
        }
        EventTeam reg = this.requireRegistrationForUpdate(eventId, teamId, tid);
        if (Boolean.TRUE.equals(reg.getRosterLocked())) {
            throw new BusinessException(403, "名单已锁定，无法修改");
        }
        if (!EventTeam.STATUS_CONFIRMED.equals(reg.getStatus())) {
            throw new BusinessException(400, "请先确认参加后再提交名单");
        }
        List<Long> incoming = (playerIds == null ? List.<Long>of() : playerIds).stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (incoming.isEmpty()) {
            throw new BusinessException(400, "请至少选择 1 名球员");
        }
        List<PlayerTeam> entries = this.validateRosterPlayers(tid, teamId, incoming);
        this.syncRosterRows(tid, eventId, teamId, incoming, entries);
        reg.setRosterSubmittedAt(LocalDateTime.now());
        this.eventTeamRepository.save(reg);
        return this.toDto(reg);
    }

    /** 校验球员均为本队当前在役（批量取数，违规 400 并列明姓名）；返回该队经历行供背号快照复用。 */
    private List<PlayerTeam> validateRosterPlayers(long tid, Long teamId, List<Long> incoming) {
        Map<Long, Player> players = this.playerRepository.findAllById(incoming).stream()
                .collect(Collectors.toMap(Player::getId, x -> x, (a, b) -> a));
        List<PlayerTeam> entries = this.playerTeamRepository
                .findByTeamIdAndDeletedAtIsNullAndPlayerIdIn(teamId, incoming);
        Set<Long> currentIds = entries.stream()
                .filter(e -> Boolean.TRUE.equals(e.getCurrent()))
                .map(PlayerTeam::getPlayerId)
                .collect(Collectors.toSet());
        List<String> invalid = new ArrayList<String>();
        for (Long pid : incoming) {
            Player p = players.get(pid);
            boolean bad = p == null || p.getDeletedAt() != null
                    || !Objects.equals(p.getTenantId(), Long.valueOf(tid))
                    || !currentIds.contains(pid);
            if (bad) {
                invalid.add(this.playerDisplayName(p, pid));
            }
        }
        if (!invalid.isEmpty()) {
            throw new BusinessException(400, "以下球员当前不在本队：" + String.join("、", invalid));
        }
        return entries;
    }

    /** 名单差量同步：新增/更新 sort 与背号快照/软删缺省行。 */
    private void syncRosterRows(long tid, Long eventId, Long teamId, List<Long> incoming, List<PlayerTeam> entries) {
        Map<Long, EventRosterPlayer> existing = this.eventRosterPlayerRepository
                .findByEventIdAndTeamIdAndDeletedAtIsNullOrderBySortAscIdAsc(eventId, teamId).stream()
                .collect(Collectors.toMap(EventRosterPlayer::getPlayerId, x -> x, (a, b) -> a));
        Map<Long, PlayerTeam> byPlayer = entries.stream()
                .collect(Collectors.toMap(PlayerTeam::getPlayerId, x -> x, (a, b) -> a));
        int sort = 0;
        for (Long pid : incoming) {
            EventRosterPlayer row = existing.get(pid);
            if (row == null) {
                row = new EventRosterPlayer();
                row.setTenantId(Long.valueOf(tid));
                row.setEventId(eventId);
                row.setTeamId(teamId);
                row.setPlayerId(pid);
            }
            row.setSort(Integer.valueOf(sort++));
            PlayerTeam entry = byPlayer.get(pid);
            row.setNumber(entry != null ? entry.getNumber() : null);
            this.eventRosterPlayerRepository.save(row);
        }
        Set<Long> keep = new HashSet<Long>(incoming);
        for (EventRosterPlayer row : existing.values()) {
            if (!keep.contains(row.getPlayerId())) {
                this.softDelete(row);
            }
        }
    }

    private Event requireEvent(Long eventId, long tid) {
        return this.requireEvent(eventId, tid, false);
    }

    private Event requireEvent(Long eventId, long tid, boolean forUpdate) {
        Event ev = eventId == null
                ? null
                : (forUpdate
                        ? this.eventRepository.findByIdForUpdate(eventId)
                        : this.eventRepository.findById(eventId)).orElse(null);
        if (ev == null || ev.getDeletedAt() != null || !Objects.equals(ev.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(404, "赛事不存在");
        }
        return ev;
    }

    private Team requireTeam(Long teamId, long tid) {
        Team team = teamId == null ? null : this.teamRepository.findById(teamId).orElse(null);
        if (team == null || team.getDeletedAt() != null || !Objects.equals(team.getTenantId(), Long.valueOf(tid))
                || !Team.SCOPE_OFFICIAL.equals(team.getTeamScope())) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        return team;
    }

    private EventTeam requireRegistration(Long eventId, Long teamId, long tid) {
        EventTeam reg = eventId == null || teamId == null
                ? null
                : this.eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(eventId, teamId).orElse(null);
        if (reg == null || !Objects.equals(reg.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(404, "该球队未参加本赛事");
        }
        return reg;
    }

    private EventTeam requireRegistrationForUpdate(Long eventId, Long teamId, long tid) {
        EventTeam reg = eventId == null || teamId == null
                ? null
                : this.eventTeamRepository.findForUpdate(eventId, teamId).orElse(null);
        if (reg == null || !Objects.equals(reg.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(404, "该球队未参加本赛事");
        }
        return reg;
    }

    private void softDelete(EventTeam reg) {
        reg.setDeletedAt(LocalDateTime.now());
        reg.setDeletedBy(CurrentUserHolder.get());
        this.eventTeamRepository.save(reg);
    }

    private void softDelete(EventRosterPlayer row) {
        row.setDeletedAt(LocalDateTime.now());
        row.setDeletedBy(CurrentUserHolder.get());
        this.eventRosterPlayerRepository.save(row);
    }

    /** 背号展示：报名快照优先，缺失回落球员档案背号。 */
    private String resolveNumber(EventRosterPlayer row, Player player) {
        if (row.getNumber() != null) {
            return row.getNumber();
        }
        return player != null ? player.getNumber() : null;
    }

    private EventTeamDto toDto(EventTeam reg) {
        Team team = this.teamRepository.findById(reg.getTeamId()).orElse(null);
        long count = this.eventRosterPlayerRepository
                .countByEventIdAndTeamIdAndDeletedAtIsNull(reg.getEventId(), reg.getTeamId());
        return this.build(reg, team, null, count, null);
    }

    /** 组装视图：{@code event} 仅球队侧填充、{@code team} 仅赛事侧填充（另一侧传 null）；canWithdraw 仅球队侧列表计算。 */
    private EventTeamDto build(EventTeam reg, Team team, Event event, long playerCount, Boolean canWithdraw) {
        return new EventTeamDto(
                reg.getId(),
                reg.getEventId(),
                reg.getTeamId(),
                team != null ? team.getName() : null,
                team != null ? team.getLogo() : null,
                reg.getStatus(),
                reg.getGroupCode(),
                reg.getRosterLocked(),
                playerCount,
                reg.getConfirmedAt(),
                reg.getDeclinedAt(),
                reg.getRosterSubmittedAt(),
                reg.getRemark(),
                event != null ? event.getName() : null,
                event != null ? event.getSeason() : null,
                event != null ? event.getGameMode() : null,
                canWithdraw);
    }
}
