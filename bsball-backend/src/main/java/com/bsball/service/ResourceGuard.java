/*
 * 账号权限重构（批次 2）：统一写保护组件（ResourceGuard）。
 *
 * 职责：为写路径提供统一的数据级 403 / 404 判定，供 T2.4 十项服务接线消费。
 *  - 语义铁律：只认「租户内不受限 ∪ 集合命中」，绝不读 guest 读标志（读语义不参与写判定）；
 *  - 全部拒绝均抛 BusinessException(403, "...")（文案逐字对齐 spec §5.5 表）；
 *  - 资源 → 维度映射：联盟=leagueIds；赛事=事件所属联盟；比赛=经赛事所属联盟；
 *    球队=teamIds；球员=TEAM（当前经历）或 SELF（本人 userId）；认领=当前球队 ∈ teamIds。
 *
 * 错误边界（有意设计）：
 *  - 赛事 / 比赛链路：对「不存在 / 缺联盟 / 越权」统一 403（隐藏存在性；文案不区分原因，排障依赖日志上下文）；
 *  - 球员档案 / 认领链路：对「球员不存在」（含 playerId 为空）返回 404（文案逐字「球员不存在」）。
 *
 * 批次 3b（spec §6.9）扩展：球员档案写分档（已认领 → 上级只读 403；未认领 → 本队可写）
 * 与球员「代建」守卫 assertCanCreateUnclaimedPlayer。
 *
 * Issue #318（球队去联盟归属）：球队维度写保护收敛为「不受限 ∪ 命中自有球队集合」——
 * 原「联盟接管 / 代管无主」分支与 assertCanStewardOrManageTeam 一并移除（与 assertCanManageTeam 同义合并）。
 */
package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerClaim;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import java.util.Objects;
import lombok.Generated;
import org.springframework.stereotype.Service;

@Service
public class ResourceGuard {

    /** 球员档案编辑通道：本人（SELF）或球队赛务（ROSTER）。 */
    public enum PlayerEditChannel { SELF, ROSTER }

    private final AccountScopeService accountScopeService;
    private final EventRepository eventRepository;
    private final GameRepository gameRepository;
    private final PlayerRepository playerRepository;
    private final PlayerTeamService playerTeamService;
    private final ApiPermissionService apiPermissionService;
    private final EventTeamRepository eventTeamRepository;
    private final UserFeatureGrantService userFeatureGrantService;

    /** 联盟写保护：受限身份需命中自有联盟集合。 */
    public void assertCanManageLeague(Long leagueId) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (leagueId == null || !s.canManageLeague(leagueId)) throw new BusinessException(403, "无权管理该联盟");
    }

    /**
     * 球队写保护（Issue #318 起：接管/代管与直接管理收敛为同一判定）：
     * 受限身份需命中自有球队集合（含「创建即负责」落下的 team_manager 关系）；无主球队由租管/超管指派负责人。
     */
    public void assertCanManageTeam(Long teamId) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (teamId == null || !s.canManageTeam(teamId)) throw new BusinessException(403, "无权管理该球队");
    }

    /** 赛事写保护：经赛事所属联盟判定。 */
    public void assertCanManageEvent(Long eventId) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (eventId == null) throw new BusinessException(403, "无权管理该赛事");
        Event ev = eventRepository.findById(eventId).orElse(null);
        if (ev == null || ev.getLeagueId() == null || !s.canManageLeague(ev.getLeagueId())) throw new BusinessException(403, "无权管理该赛事");
    }

    /**
     * 比赛写保护：比赛 → 赛事 → 所属联盟判定；
     * 任务 #36 追加 team 维度：主/客队 ∈ 自有球队集合，且该队确为该赛事的参赛球队（防越权改他队）。
     */
    public void assertCanManageGame(Long gameId) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (gameId == null) throw new BusinessException(403, "无权管理该比赛");
        Game g = gameRepository.findById(gameId).orElse(null);
        if (g == null || g.getEventId() == null) throw new BusinessException(403, "无权管理该比赛");
        Event ev = eventRepository.findById(g.getEventId()).orElse(null);
        if (ev == null) throw new BusinessException(403, "无权管理该比赛");
        if (ev.getLeagueId() != null && s.canManageLeague(ev.getLeagueId())) return;
        if (canManageGameByTeam(s, g, ev)) return;
        throw new BusinessException(403, "无权管理该比赛");
    }

    /**
     * team 维度分支（任务 #36）：仅当 home/away teamId 命中自有球队集合，
     * 且 bs_event_team 存在同赛事同球队的未软删参赛登记时才放行。
     * <p>双重核对缺一不可：光命中 teamIds 不足以证明该队参与该赛事（防跨赛事越权）。</p>
     * <p>任务 #73（B2）：私人比赛（eventScope=team_private）仅归属队（创建方，owner_team_id）放行——
     * 对方负责人借 team 分支＋登记行（方案 A 建赛时自动补登）越权写私人比赛，须拦（归属方可写、对方只读规格；
     * 归属队可为后攻主队或先攻客队，与主客棒次解耦）。</p>
     */
    private boolean canManageGameByTeam(EffectiveScope s, Game g, Event ev) {
        if (ev.getId() == null) return false;
        // Issue #873：私人比赛仅归属队（owner_team_id）可写/可读，不再依赖 bs_event_team 登记行
        if (Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            Long ownerTeamId = privateOwnerTeamId(g, ev);
            return ownerTeamId != null && s.canManageTeam(ownerTeamId.longValue());
        }
        if (eventTeamRepository == null) return false;
        Long[] sides = new Long[]{g.getHomeTeamId(), g.getAwayTeamId()};
        for (Long teamId : sides) {
            if (teamId == null || !s.canManageTeam(teamId)) continue;
            if (eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(ev.getId(), teamId).isPresent()) return true;
        }
        return false;
    }

    /**
     * 私人比赛归属队（创建方/可写方）：ownerTeamId 优先；历史数据缺省回退主队
     * （owner_team_id 落地前私人赛事均由当时的主队创建，为空时等价于主队）。
     */
    private static Long privateOwnerTeamId(Game g, Event ev) {
        return ev.getOwnerTeamId() != null ? ev.getOwnerTeamId() : g.getHomeTeamId();
    }

    /**
     * 任务 #70（数据边界二期）：快录新建私人比赛写保护（POST /game/private 唯一权限闸门）。
     * <p>不受限（超管/租管）直通；受限身份须同时满足：本租户 quick_record 功能授权 ＋ 归属球队（创建方，
     * 可为主队或客队）∈ 自有球队集合（规格：归属方可写、对方只读、他队 403；联盟管理员对私人赛事无特殊权
     * ——赛事非其联盟举办）。</p>
     * <p>该端点不在 sys_api 登记（canUserAccessApi 对未登记路径默认放行过滤器层），服务层守卫是唯一权限边界。</p>
     */
    public void assertCanCreatePrivateGame(Long ownerTeamId) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        Long uid = CurrentUserHolder.get();
        Long tid = CurrentUserHolder.getTenantId();
        if (uid == null || tid == null || userFeatureGrantService == null
                || !userFeatureGrantService.hasFeature(uid, tid, UserFeatureGrantService.FEATURE_QUICK_RECORD)) {
            throw new BusinessException(403, "无权创建私人比赛");
        }
        if (ownerTeamId == null || !s.canManageTeam(ownerTeamId)) throw new BusinessException(403, "无权创建私人比赛");
    }

    /**
     * 任务 #70：快录删除私人比赛写保护（DELETE /game/private/{id}）——与创建同闸门口径
     * （quick_record 授权＋归属队 ∈ 自有球队集合；不受限直通），仅拒绝文案改为删除语义。
     */
    public void assertCanDeletePrivateGame(Long ownerTeamId) {
        try {
            assertCanCreatePrivateGame(ownerTeamId);
        } catch (BusinessException e) {
            if (e.getCode() == 403) {
                throw new BusinessException(403, "无权删除该比赛");
            }
            throw e;
        }
    }

    /**
     * 快速纪录通道写保护（任务 #36）：与既有管理权判定为「或」关系。
     * <p>先走 {@link #assertCanManageGame}（不受限 / 联盟 / 球队维度）；被拒时，
     * 若当前账号在本租户已被授予 quick_record 功能，且比赛属本租户、已关联赛事，则放行。</p>
     * <p>功能授权只放宽「资料范围」，不放宽租户隔离与存在性校验。</p>
     * <p>任务 #70（数据边界二期）收紧：私人比赛（eventScope=team_private）的 quick_record 通道
     * 额外要求操作者绑定球队含归属队（owner_team_id，缺省回退主队；保存/快照/换人全走此守卫；
     * 归属队负责人经 assertCanManageGame 的 team 分支已放行，此处兜底拦截「他队绑定账号借 quick_record
     * 越权写私人比赛」）。</p>
     */
    public void assertCanRecordGame(Long gameId) {
        try {
            assertCanManageGame(gameId);
            return;
        } catch (BusinessException e) {
            if (!hasQuickRecordGrantForGame(gameId)) throw e;
        }
    }

    private boolean hasQuickRecordGrantForGame(Long gameId) {
        if (userFeatureGrantService == null || gameId == null) return false;
        Long uid = CurrentUserHolder.get();
        Long tid = CurrentUserHolder.getTenantId();
        if (uid == null || tid == null) return false;
        if (!userFeatureGrantService.hasFeature(uid, tid, UserFeatureGrantService.FEATURE_QUICK_RECORD)) return false;
        Game g = gameRepository.findById(gameId).orElse(null);
        if (g == null || g.getDeletedAt() != null || g.getEventId() == null || !Objects.equals(g.getTenantId(), tid)) return false;
        // 任务 #70（数据边界二期）：私人比赛 quick_record 通道要求归属队 ∈ 自有球队集合（缺省回退主队）；
        // 正式比赛沿用既有口径（功能授权只放宽资料范围，不问归属）。
        Event ev = eventRepository.findById(g.getEventId()).orElse(null);
        if (ev != null && Event.SCOPE_TEAM_PRIVATE.equals(ev.getEventScope())) {
            EffectiveScope s = accountScopeService.resolveCurrent();
            Long ownerTeamId = privateOwnerTeamId(g, ev);
            return ownerTeamId != null && s.canManageTeam(ownerTeamId);
        }
        return true;
    }

    /**
     * 球员「代建」写保护（供 PlayerService.create / batchImport 共用，Issue #318 起口径）：
     *  - 租户内不受限（超管 / 租管）→ 直通；
     *  - 受限：teamId 为空 → 403（仅不受限可建无队球员）；
     *  - 受限：teamId ∈ 自有球队集合（含"创建即负责"）→ 放行；
     *  - 其余 → 403（"联盟代建"分支已随"去联盟归属"移除）。
     */
    public void assertCanCreateUnclaimedPlayer(Long teamId) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (teamId == null) throw new BusinessException(403, "无权代建该球员");
        if (s.canManageTeam(teamId)) return;
        throw new BusinessException(403, "无权代建该球员");
    }

    /**
     * 球员档案编辑写保护：SELF 通道认本人 userId；ROSTER 通道认球员当前经历所在球队 ∈ teamIds。
     */
    public void assertCanEditPlayerProfile(Long playerId, PlayerEditChannel channel) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (playerId == null) throw new BusinessException(404, "球员不存在");
        Player p = playerRepository.findById(playerId).orElse(null);
        if (p == null) throw new BusinessException(404, "球员不存在");
        if (channel == PlayerEditChannel.SELF) {
            Long uid = CurrentUserHolder.get();
            if (uid != null && uid.equals(p.getUserId())) return;
            throw new BusinessException(403, "只能编辑本人档案");
        }
        // ROSTER 通道（Issue #318 起）：已认领 → 球队不可直接改档案；未认领 → 仅"本人球队集合"可写。
        if (p.getUserId() != null) {
            throw new BusinessException(403, "球队/联盟不可直接修改已认领球员信息");
        }
        for (Long teamId : playerTeamService.currentTeamIds(playerId)) {
            if (s.canManageTeam(teamId)) return;
        }
        throw new BusinessException(403, "无权修改该球员的赛务信息");
    }

    /** 认领审核写保护：reviewerType 须为 team_manager，且球员当前经历所在球队 ∈ teamIds。 */
    public void assertCanReviewClaim(PlayerClaim claim) {
        EffectiveScope s = accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) return;
        if (claim == null || !PlayerClaim.REVIEWER_TEAM_MANAGER.equals(claim.getReviewerType())) throw new BusinessException(403, "无权审核该认领");
        Long pid = claim.getPlayerId();
        if (pid == null) throw new BusinessException(404, "球员不存在");
        Player p = playerRepository.findById(pid).orElse(null);
        if (p == null) throw new BusinessException(404, "球员不存在");
        for (Long teamId : playerTeamService.currentTeamIds(p.getId())) {
            if (s.canManageTeam(teamId)) return;
        }
        throw new BusinessException(403, "无权审核该认领");
    }

    /**
     * 解除认领写保护（Feature 解除认领）：球员本人（player.userId == 当前登录人）自助放行；
     * 超管放行；租户管理员限本租户（player.tenantId == 当前请求租户，防 IDOR）；其余 403。
     */
    public void assertCanReleasePlayerClaim(Player player) {
        if (player == null) throw new BusinessException(404, "\u7403\u5458\u4e0d\u5b58\u5728");
        Long uid = CurrentUserHolder.get();
        if (uid != null && uid.equals(player.getUserId())) return;
        if (this.isCurrentUserSuperAdmin()) return;
        EffectiveScope s = this.accountScopeService.resolveCurrent();
        if (s.isUnrestrictedInTenant()) {
            Long curTenant = CurrentUserHolder.getTenantId();
            if (curTenant != null && curTenant.equals(player.getTenantId())) return;
        }
        throw new BusinessException(403, "\u65e0\u6743\u89e3\u9664\u8be5\u8ba4\u9886");
    }

    /**
     * 历史数据销毁（最终处置）守卫（批次 3b，spec §6.10）：
     * <p>历史数据属平台资产；租户管理员及以下的「删除」仅为归还（软删 + platform_owned 置位），
     * 最终销毁权仅归系统超管，且须审计。
     * <p><b>仅超管</b>放行（以 {@link ApiPermissionService#isSuperAdmin} 独立判定，
     * 不可用 effective scope 的「租户内不受限」——后者合并超管与租管）；非超管一律 403。
     * <p><b>预留通道</b>：待纠错/合规销毁立项后启用，当前无生产调用点（本批不新增销毁端点）。
     */
    public void assertCanPurgeHistoricalData() {
        if (!isCurrentUserSuperAdmin()) throw new BusinessException(403, "仅系统超管可销毁历史数据");
    }

    /**
     * 当前调用者是否系统超管（独立于 effective scope）：供删除路径决定是否置 platform_owned 归还标记。
     * 超管为最终处置方，软删不置归还标记。
     */
    public boolean isCurrentUserSuperAdmin() {
        return apiPermissionService.isSuperAdmin(CurrentUserHolder.get());
    }

    /**
     * 当前调用者是否租户管理员（独立于 effective scope）：球员删除/恢复的角色边界判定（2026-10-09 收窄）。
     */
    public boolean isCurrentUserTenantAdmin() {
        return apiPermissionService.isTenantAdmin(CurrentUserHolder.get());
    }

    @Generated
    public ResourceGuard(AccountScopeService accountScopeService, EventRepository eventRepository,
            GameRepository gameRepository, PlayerRepository playerRepository, PlayerTeamService playerTeamService,
            ApiPermissionService apiPermissionService, EventTeamRepository eventTeamRepository,
            UserFeatureGrantService userFeatureGrantService) {
        this.accountScopeService = accountScopeService;
        this.eventRepository = eventRepository;
        this.gameRepository = gameRepository;
        this.playerRepository = playerRepository;
        this.playerTeamService = playerTeamService;
        this.apiPermissionService = apiPermissionService;
        this.eventTeamRepository = eventTeamRepository;
        this.userFeatureGrantService = userFeatureGrantService;
    }
}
