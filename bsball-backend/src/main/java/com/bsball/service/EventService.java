/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.common.PageResult
 *  com.bsball.common.PaginationSupport
 *  com.bsball.core.CurrentUserHolder
 *  com.bsball.exception.BusinessException
 *  com.bsball.model.entity.Event
 *  com.bsball.model.entity.League
 *  com.bsball.repository.EventRepository
 *  com.bsball.repository.LeagueRepository
 *  com.bsball.service.EventService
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
import com.bsball.model.entity.Event;
import com.bsball.model.entity.League;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.LeagueRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import lombok.Generated;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class EventService {
    private static final String FORMAT_SINGLE_ROUND_ROBIN = "SINGLE_ROUND_ROBIN";
    private static final Set<String> TOURNAMENT_FORMATS = Set.of(
            FORMAT_SINGLE_ROUND_ROBIN, "DOUBLE_ROUND_ROBIN", "KNOCKOUT", "GROUP_KNOCKOUT");
    private static final Set<Integer> BRACKET_SIZES = Set.of(2, 4, 8, 16, 32);
    /** 任务 #67：赛事类型白名单（official 正式 / team_private 球队私人）。 */
    private static final Set<String> EVENT_SCOPES = Set.of(Event.SCOPE_OFFICIAL, Event.SCOPE_TEAM_PRIVATE);

    private final EventRepository eventRepository;
    private final LeagueRepository leagueRepository;
    private final AccountScopeService accountScopeService;
    private final ScopeQuerySupport scopeQuerySupport;
    private final ResourceGuard resourceGuard;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final GameRepository gameRepository;
    private final LeagueSpecialRuleService leagueSpecialRuleService;
    private final EventSpecialRuleService eventSpecialRuleService;
    private final TeamRepository teamRepository;
    /** 任务 #73（M4）：REQUIRES_NEW 模板——併发首建冲突后原事务已 aborted，重查须新事务。 */
    private final TransactionTemplate requiresNewTemplate;

    public PageResult<Event> list(Integer page, Integer pageSize, String sortProp, String sortOrder, String eventScope) {
        Page result;
        if (this.tenantQueryPolicyService.isGlobalQueryMode()) {
            Pageable gp = this.buildPageable(page, pageSize, sortProp, sortOrder);
            String scopeFilter = this.normalizeScopeFilterOrNull(eventScope);
            Page globalResult = scopeFilter == null
                    ? this.eventRepository.findByDeletedAtIsNull(gp)
                    : this.eventRepository.findByDeletedAtIsNullAndEventScope(scopeFilter, gp);
            return PageResult.of((List)globalResult.getContent(), (long)globalResult.getTotalElements());
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Pageable p = this.buildPageable(page, pageSize, sortProp, sortOrder);
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        // 任务 #36：改以「可见赛事」判定（联盟派生 ∪ 自有球队参赛派生），使球队负责人可读自己球队参与的赛事；
        // 非管理上下文（宽读）与不受限身份仍回 null，行为不变。
        List<Long> visibleEventIds = this.scopeQuerySupport.visibleEventIds(scope, tid);
        if (visibleEventIds != null && visibleEventIds.isEmpty()) {
            return PageResult.of((List)List.of(), (long)0L);
        }
        // 任务 #67（数据边界一期）：门户上下文（非 manage）强制仅正式赛事（私人赛事不公开）；
        // 管理上下文（含不受限 admin 与窄读球队负责人）全量可见，可按 eventScope 参数筛选。
        String scopeFilter = ScopeContextHolder.isManage()
                ? this.normalizeScopeFilterOrNull(eventScope)
                : Event.SCOPE_OFFICIAL;
        if (visibleEventIds != null) {
            result = scopeFilter == null
                    ? this.eventRepository.findByIdInAndTenantIdAndDeletedAtIsNull(visibleEventIds, Long.valueOf(tid), p)
                    : this.eventRepository.findByIdInAndTenantIdAndDeletedAtIsNullAndEventScope(visibleEventIds, Long.valueOf(tid), scopeFilter, p);
        } else {
            result = scopeFilter == null
                    ? this.eventRepository.findByTenantIdAndDeletedAtIsNull(Long.valueOf(tid), p)
                    : this.eventRepository.findByTenantIdAndEventScopeAndDeletedAtIsNull(Long.valueOf(tid), scopeFilter, p);
        }
        return PageResult.of((List)result.getContent(), (long)result.getTotalElements());
    }

    public Event get(Long id) {
        Event entity = this.eventRepository.findById(id).orElse(null);
        if (entity == null || entity.getDeletedAt() != null) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(entity.getTenantId(), tid)) {
            return null;
        }
        // 任务 #70（数据边界二期，D1 收口）：门户上下文（非 manage）对私人赛事一律回 null（API 层 404，
        // 文案与「赛事不存在」一致，隐藏存在性）；管理上下文沿用可见赛事判定（任务 #36），
        // 受限身份经 bs_event_team 参赛派生可见本队私人赛事（方案 A：建赛时维护主客两队登记行）。
        if (!ScopeContextHolder.isManage() && Event.SCOPE_TEAM_PRIVATE.equals(entity.getEventScope())) {
            return null;
        }
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        // 任务 #36：改以「可见赛事」判定（联盟派生 ∪ 自有球队参赛派生），使球队负责人可读自己球队参与的赛事；
        // 非管理上下文（宽读）与不受限身份仍回 null，行为不变。
        List<Long> visibleEventIds = this.scopeQuerySupport.visibleEventIds(scope, tid);
        if (visibleEventIds != null && !visibleEventIds.contains(entity.getId())) {
            throw new BusinessException(403, "\u65e0\u6743\u67e5\u770b\u8be5\u8d5b\u4e8b");
        }
        // 赛事级特殊规则（Issue #275，2026-10-24 口径调整）：随详情响应附带生效值与可用标识。
        // 联赛能力关闭时，已配置规则的赛事仍保留规则；无规则赛事按默认值（extraBatter=false、forceHalf=true、ohtaniRule=false、softballReentry=false）装配。
        boolean hasEventRules = this.eventSpecialRuleService.hasRules(entity.getId());
        Map<String, Boolean> eventRules = hasEventRules
                ? this.eventSpecialRuleService.getEffective(entity.getId())
                : Map.of();
        Map<String, Boolean> specialRules = new LinkedHashMap<>();
        specialRules.put("specialRulesEnabled", this.leagueSpecialRuleService.isSpecialRulesEnabled(entity.getLeagueId()));
        specialRules.put("hasEventRules", hasEventRules);
        specialRules.put("extraBatter", Boolean.TRUE.equals(eventRules.get("extraBatter")));
        specialRules.put("forceHalf", !Boolean.FALSE.equals(eventRules.get("forceHalf")));
        specialRules.put("ohtaniRule", Boolean.TRUE.equals(eventRules.get("ohtaniRule")));
        specialRules.put("softballReentry", Boolean.TRUE.equals(eventRules.get("softballReentry")));
        entity.setSpecialRules(specialRules);
        return entity;
    }

    /**
     * 任务 #70（数据边界二期）：球队私人赛事 lazy 创建（首次使用时建，不批量补历史）。
     * <p>查找锚点 owner_team_id＋event_scope=team_private（name 可被 admin 改，不作匹配依据）；
     * leagueId 恒为 null——ResourceGuard.assertCanManageEvent 的受限分支因此天然不放行联盟管理员，
     * 私人赛事仅租户内不受限 admin 可编辑（admin 控制权）。</p>
     * <p>幂等：先查后建；并发首建由部分唯一索引 uq_event_owner_team_active 兜底，
     * 冲突时重查返回既有行。</p>
     * <p>PR #813 评审 Major 5：「查+建」整体放 REQUIRES_NEW 独立事务——原实现以 REQUIRED
     * 加入外层事务（GameService.createPrivateGame），唯一索引冲突后外层 PG 事务已 aborted
     * （25P02），catch 中 REQUIRES_NEW 重查虽拿到 winner，返回后外层 save 仍在已中止事务上
     * 执行 → 真实链路 500。改后冲突只回滚内层独立事务（异常自然传播触发 rollback-on-exception，
     * 无 aborted-commit 问题），winner 重查再开一层 REQUIRES_NEW；外层事务全程未触失败语句
     * 保持可用 → 并发首建幂等成功。</p>
     * <p>球队软删/解散不级联删除私人赛事（最小做法，规格拍板）：私人赛事与比赛记录保留，
     * admin 控制权管辖不变；球队解散前须先处理未结束比赛（含私人比赛，既有解散守卫自然拦隔）。</p>
     */
    @Transactional(rollbackFor={Exception.class})
    public Event getOrCreateTeamPrivateEvent(long tenantId, Long teamId) {
        if (teamId == null) {
            throw new BusinessException(400, "球队不能为空");
        }
        try {
            if (this.requiresNewTemplate != null) {
                // 有事务管理器：「查+建」整体进 REQUIRES_NEW 内层事务；冲突异常自然传播 →
                // TransactionTemplate 对内层 rollback-on-exception，外层/当前事务不受殃及。
                return this.requiresNewTemplate.execute(status -> this.doGetOrCreateTeamPrivateEvent(tenantId, teamId));
            }
            // 无事务管理器环境（单测手工构造传 null）：直查直建，语义同内层。
            return this.doGetOrCreateTeamPrivateEvent(tenantId, teamId);
        } catch (DataIntegrityViolationException e) {
            // PG 下 IDENTITY 主键 save() 即 INSERT，唯一索引冲突后内层事务 aborted，
            // 重查必须另开新事务（REQUIRES_NEW）；查不到（异常非唯一索引冲突）时抛原异常。
            Event winner = this.requeryTeamPrivateEventInNewTx(teamId);
            if (winner != null) {
                return winner;
            }
            throw e;
        }
    }

    /** 「查+建」主体（无 @Transactional，由调用方事务策略管理）：先查后建，冲突异常直接传播不 catch。 */
    private Event doGetOrCreateTeamPrivateEvent(long tenantId, Long teamId) {
        Event existing = this.eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(teamId, Event.SCOPE_TEAM_PRIVATE).orElse(null);
        if (existing != null) {
            return existing;
        }
        Team team = this.teamRepository.findById(teamId).orElse(null);
        if (team == null || team.getDeletedAt() != null || !Objects.equals(team.getTenantId(), Long.valueOf(tenantId))) {
            throw new BusinessException(400, "球队不存在或无权使用");
        }
        Event ev = new Event();
        ev.setTenantId(Long.valueOf(tenantId));
        // 查找锚点：ownerTeamId 专列（name 可被 admin 改，不作匹配依据）
        ev.setOwnerTeamId(teamId);
        ev.setName(team.getName() + "私人纪录");
        ev.setLeagueId(null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        ev.setStatus("draft");
        // 报名制关闭：私人比赛不走报名名单门槛（快录阵容选人自然回落全量在役行）
        ev.setRequireRoster(Boolean.FALSE);
        // bs_event 赛制/积分制 8 列均 NOT NULL（V20261113120000）：与正式建赛事同口径补齐默认值，
        // 否则 Hibernate 显式插入 NULL → advance_per_group 等约束冲突 → 快录「创建私人比赛」500
        this.normalizeTournamentConfig(ev);
        return this.eventRepository.save(ev);
    }

    /** M4：新事务重查既有私人赛事（原事务 aborted 后同事务任何查询都会失败）。 */
    private Event requeryTeamPrivateEventInNewTx(Long teamId) {
        if (this.requiresNewTemplate == null) {
            // 无事务管理器环境（单测手工构造传 null）兑底：保持直查
            return this.eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(teamId, Event.SCOPE_TEAM_PRIVATE).orElse(null);
        }
        return this.requiresNewTemplate.execute(status ->
                this.eventRepository.findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(teamId, Event.SCOPE_TEAM_PRIVATE).orElse(null));
    }

    @Transactional(rollbackFor={Exception.class})
    public Event create(Event entity) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.normalizeTournamentConfig(entity);
        // 任务 #67：赛事类型白名单校验（缺省归一 official；非法值 400）
        entity.setEventScope(this.normalizeEventScope(entity.getEventScope(), Event.SCOPE_OFFICIAL));
        if (entity.getRequireRoster() == null) {
            // 报名制（Issue #318 决策 11）：新建默认 true；显式 null 归一化，防撞 not null 约束
            entity.setRequireRoster(Boolean.TRUE);
        }
        if (entity.getLeagueId() != null) {
            League league = this.leagueRepository.findById(entity.getLeagueId()).orElse(null);
            if (league == null || league.getDeletedAt() != null || !Objects.equals(league.getTenantId(), tid)) {
                throw new BusinessException(400, "\u8054\u76df\u4e0d\u5b58\u5728\u6216\u65e0\u6743\u4f7f\u7528");
            }
            this.resourceGuard.assertCanManageLeague(entity.getLeagueId());
        }
        Map<String, Boolean> rules = entity.getSpecialRules();
        boolean writeRules = rules != null && !rules.isEmpty();
        if (writeRules) {
            Long leagueId = entity.getLeagueId();
            if (leagueId == null || !this.leagueSpecialRuleService.isSpecialRulesEnabled(leagueId)) {
                throw new BusinessException(400, "该联盟未开放特殊规则能力");
            }
        }
        entity.setTenantId(Long.valueOf(tid));
        Event saved = (Event)this.eventRepository.save(entity);
        if (writeRules) {
            this.eventSpecialRuleService.updateRules(saved.getId(), saved.getTenantId(), rules);
        }
        return saved;
    }

    @Transactional(rollbackFor={Exception.class})
    public Event update(Long id, Event entity) {
        League league;
        Long leagueId;
        Event existing = this.eventRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null) {
            return null;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u4fee\u6539\u8be5\u8d5b\u4e8b");
        }
        Long l = leagueId = entity.getLeagueId() != null ? entity.getLeagueId() : existing.getLeagueId();
        if (!(leagueId == null || (league = (League)this.leagueRepository.findById(leagueId).orElse(null)) != null && league.getDeletedAt() == null && Objects.equals(league.getTenantId(), tid))) {
            throw new BusinessException(400, "\u8054\u76df\u4e0d\u5b58\u5728\u6216\u65e0\u6743\u4f7f\u7528");
        }
        this.resourceGuard.assertCanManageEvent(id);
        if (leagueId != null && !leagueId.equals(existing.getLeagueId())) {
            this.resourceGuard.assertCanManageLeague(leagueId);
        }
        // 赛事结束校验（Issue #318 决策 7）：置为 ended 前，须该赛事全部比赛已终态（final/cancelled）
        if ("ended".equals(entity.getStatus()) && !"ended".equals(existing.getStatus())
                && this.gameRepository.countUnfinishedGamesByEvent(id) > 0L) {
            throw new BusinessException(400, "存在未结束的比赛，无法结束赛事");
        }
        entity.setId(id);
        entity.setCreatedAt(existing.getCreatedAt());
        entity.setTenantId(Long.valueOf(tid));
        // 报名制标记创建时定型（决策 11：不提供 UI 开关）：编辑一律沿用旧值，
        // 防请求体缺省值（实体默认 TRUE）把存量赛事静默翻成报名制。
        entity.setRequireRoster(existing.getRequireRoster());
        // 任务 #67：赛事类型 admin 控制权——显式传入时可改 scope 纠偏；缺省沿用存量（防旧客户端把私人赛事翻回正式）
        entity.setEventScope(this.normalizeEventScope(entity.getEventScope(), existing.getEventScope()));
        this.mergeTournamentConfig(entity, existing);
        Map<String, Boolean> rules = entity.getSpecialRules();
        boolean writeRules = rules != null && !rules.isEmpty();
        if (writeRules && !this.eventSpecialRuleService.hasRules(id)) {
            if (leagueId == null || !this.leagueSpecialRuleService.isSpecialRulesEnabled(leagueId)) {
                throw new BusinessException(400, "该联盟未开放特殊规则能力");
            }
        }
        Event saved = (Event)this.eventRepository.save(entity);
        if (writeRules) {
            this.eventSpecialRuleService.updateRules(id, entity.getTenantId(), rules);
        }
        return saved;
    }

    @Transactional(rollbackFor={Exception.class})
    public void delete(Long id) {
        Event existing = this.eventRepository.findById(id).orElse(null);
        if (existing == null || existing.getDeletedAt() != null) {
            return;
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (!Objects.equals(existing.getTenantId(), tid)) {
            throw new BusinessException(403, "\u65e0\u6743\u5220\u9664\u8be5\u8d5b\u4e8b");
        }
        this.resourceGuard.assertCanManageEvent(id);
        if (!this.resourceGuard.isCurrentUserSuperAdmin()) {
            // 历史数据处置权（spec §6.10）：非超管删除 = 归还（软删 + 平台资产标记），不改 tenant_id
            existing.setPlatformOwned(Boolean.TRUE);
        }
        existing.setDeletedAt(LocalDateTime.now());
        existing.setDeletedBy(CurrentUserHolder.get());
        this.eventRepository.save(existing);
    }

    /**
     * 赛制与积分制默认值归一化（新建赛事）。
     * 存量客户端可只传部分字段；null 一律落到默认值，非法值直接 400。
     */
    private void normalizeTournamentConfig(Event entity) {
        entity.setFormatType(this.normalizeFormatType(entity.getFormatType()));
        entity.setPointsWin(this.normalizePoints(entity.getPointsWin(), 2, "胜场积分"));
        entity.setPointsDraw(this.normalizePoints(entity.getPointsDraw(), 1, "平局积分"));
        entity.setPointsLoss(this.normalizePoints(entity.getPointsLoss(), 0, "负场积分"));
        entity.setGroupCount(this.normalizeGroupCount(entity.getGroupCount()));
        entity.setAdvancePerGroup(this.normalizeAdvancePerGroup(entity.getAdvancePerGroup()));
        entity.setThirdPlace(entity.getThirdPlace() == null ? Boolean.TRUE : entity.getThirdPlace());
        entity.setBracketSize(this.normalizeBracketSize(entity.getBracketSize()));
    }

    /** 编辑赛事时缺省字段沿用存量值，避免旧客户端把赛制配置重置为默认。 */
    private void mergeTournamentConfig(Event entity, Event existing) {
        if (entity.getFormatType() == null) {
            entity.setFormatType(existing.getFormatType());
        }
        if (entity.getPointsWin() == null) {
            entity.setPointsWin(existing.getPointsWin());
        }
        if (entity.getPointsDraw() == null) {
            entity.setPointsDraw(existing.getPointsDraw());
        }
        if (entity.getPointsLoss() == null) {
            entity.setPointsLoss(existing.getPointsLoss());
        }
        if (entity.getGroupCount() == null) {
            entity.setGroupCount(existing.getGroupCount());
        }
        if (entity.getAdvancePerGroup() == null) {
            entity.setAdvancePerGroup(existing.getAdvancePerGroup());
        }
        if (entity.getThirdPlace() == null) {
            entity.setThirdPlace(existing.getThirdPlace());
        }
        if (entity.getBracketSize() == null) {
            entity.setBracketSize(existing.getBracketSize());
        }
        this.normalizeTournamentConfig(entity);
    }

    private String normalizeFormatType(String value) {
        String normalized = value == null || value.isBlank()
                ? FORMAT_SINGLE_ROUND_ROBIN
                : value.trim().toUpperCase(Locale.ROOT);
        if (!TOURNAMENT_FORMATS.contains(normalized)) {
            throw new BusinessException(400, "不支持的赛制：" + value);
        }
        return normalized;
    }

    /** 任务 #67：赛事类型归一（trim+小写）；blank 落到 fallback；非白名单 400。 */
    private String normalizeEventScope(String value, String fallback) {
        String normalized = value == null || value.isBlank()
                ? fallback
                : value.trim().toLowerCase(Locale.ROOT);
        if (normalized == null) {
            // 兼容兜底：迁移 DEFAULT 'official' 后库内不应有 null；实体未带 scope 的旧路径归一为正式赛事
            normalized = Event.SCOPE_OFFICIAL;
        }
        if (!EVENT_SCOPES.contains(normalized)) {
            throw new BusinessException(400, "不支持的赛事类型：" + value);
        }
        return normalized;
    }

    /** 任务 #67：列表查询参数的赛事类型过滤（白名单归一；缺省 null 不过滤；非法 400，与 create/update 同口径——PR #812 评审 Minor 3）。 */
    private String normalizeScopeFilterOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if (!EVENT_SCOPES.contains(normalized)) {
            throw new BusinessException(400, "不支持的赛事类型：" + value);
        }
        return normalized;
    }

    private int normalizePoints(Integer value, int fallback, String label) {
        int points = value == null ? fallback : value;
        if (points < 0 || points > 99) {
            throw new BusinessException(400, label + "必须在 0-99 之间");
        }
        return points;
    }

    private int normalizeGroupCount(Integer value) {
        int count = value == null ? 2 : value;
        if (count < 1 || count > 8) {
            throw new BusinessException(400, "小组数必须在 1-8 之间");
        }
        return count;
    }

    private int normalizeAdvancePerGroup(Integer value) {
        int count = value == null ? 2 : value;
        if (count < 1 || count > 4) {
            throw new BusinessException(400, "每组晋级数必须在 1-4 之间");
        }
        return count;
    }

    private int normalizeBracketSize(Integer value) {
        int size = value == null ? 8 : value;
        if (!BRACKET_SIZES.contains(size)) {
            throw new BusinessException(400, "签表规模必须是 2/4/8/16/32");
        }
        return size;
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
    public EventService(EventRepository eventRepository, LeagueRepository leagueRepository, AccountScopeService accountScopeService, ScopeQuerySupport scopeQuerySupport, ResourceGuard resourceGuard, TenantQueryPolicyService tenantQueryPolicyService, GameRepository gameRepository, LeagueSpecialRuleService leagueSpecialRuleService, EventSpecialRuleService eventSpecialRuleService, TeamRepository teamRepository, PlatformTransactionManager transactionManager) {
        this.eventRepository = eventRepository;
        this.leagueRepository = leagueRepository;
        this.accountScopeService = accountScopeService;
        this.scopeQuerySupport = scopeQuerySupport;
        this.resourceGuard = resourceGuard;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
        this.gameRepository = gameRepository;
        this.leagueSpecialRuleService = leagueSpecialRuleService;
        this.eventSpecialRuleService = eventSpecialRuleService;
        this.teamRepository = teamRepository;
        // 任务 #73（M4）：PROPAGATION_REQUIRES_NEW——原事务 aborted（25P02）后同事务任何查询都失败
        this.requiresNewTemplate = transactionManager == null ? null : new TransactionTemplate(transactionManager);
        if (this.requiresNewTemplate != null) {
            this.requiresNewTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        }
    }
}

