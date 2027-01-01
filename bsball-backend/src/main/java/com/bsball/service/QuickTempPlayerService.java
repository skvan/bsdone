package com.bsball.service;

import com.bsball.exception.BusinessException;
import com.bsball.model.dto.QuickTempPlayerRequest;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.Team;
import com.bsball.repository.EventRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.TeamRepository;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 快速记录临时球员建档（Issue #873）。
 *
 * <p>口径：快速记录（赛前输入建档 / 录制中临时加人）新增的球员标记
 * {@code quick_record_temp=true}——保留 Player 行与球队经历用于该场比赛的阵容/记分表/统计，
 * 但排除在球队名册、选人池与名册数据列表之外（不进入球队名册）。</p>
 *
 * <p>守卫顺序：{@link ResourceGuard#assertCanRecordGame(Long)}（私人比赛＝归属队负责人/管理员；
 * 正式比赛沿用 quick_record OR 通道）→ 比赛存在且同租户/未软删 → 球队 ∈ 本场主客队
 * → 正式赛事额外保留 {@link ResourceGuard#assertCanCreateUnclaimedPlayer(Long)}
 * （受限身份仍只能为本队建档；私人赛事由录制守卫放行主客两队临时建档）。</p>
 */
@Service
@RequiredArgsConstructor
public class QuickTempPlayerService {

    private static final int MAX_NUMBER_LENGTH = 64;

    private final GameRepository gameRepository;
    private final EventRepository eventRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final PlayerTeamService playerTeamService;
    private final ResourceGuard resourceGuard;
    private final TenantQueryPolicyService tenantQueryPolicyService;

    /**
     * 为指定比赛的一方球队创建快速记录临时球员。
     *
     * @param gameId 比赛 ID
     * @param body   请求体（teamId 必填、number 必填、name 可选）
     * @return 已落库的临时球员（id 供前端组装阵容/注入板凳池）
     */
    @Transactional(rollbackFor = Exception.class)
    public Player create(Long gameId, QuickTempPlayerRequest body) {
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        Long tenantId = Long.valueOf(tid);
        this.resourceGuard.assertCanRecordGame(gameId);
        Game game = gameId == null ? null : this.gameRepository.findById(gameId).orElse(null);
        if (game == null || game.getDeletedAt() != null || !Objects.equals(game.getTenantId(), tenantId)) {
            throw new BusinessException(403, "无权操作该比赛");
        }
        Long teamId = body == null ? null : body.teamId();
        if (teamId == null || (!Objects.equals(teamId, game.getHomeTeamId())
                && !Objects.equals(teamId, game.getAwayTeamId()))) {
            throw new BusinessException(400, "球队不是本场比赛的参赛球队");
        }
        Event event = game.getEventId() == null ? null : this.eventRepository.findById(game.getEventId()).orElse(null);
        boolean privateEvent = event != null && Event.SCOPE_TEAM_PRIVATE.equals(event.getEventScope());
        if (!privateEvent) {
            // 正式赛事保持既有代建守卫（受限身份仅可为可管理球队建档），不因快速记录通道放宽
            this.resourceGuard.assertCanCreateUnclaimedPlayer(teamId);
        }
        Team team = this.teamRepository.findById(teamId).orElse(null);
        if (team == null || team.getDeletedAt() != null || !Objects.equals(team.getTenantId(), tenantId)) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        String number = body.number() == null ? "" : body.number().trim();
        if (number.isEmpty()) {
            throw new BusinessException(400, "背号不能为空");
        }
        if (number.length() > MAX_NUMBER_LENGTH) {
            throw new BusinessException(400, "背号不能超过 64 个字符");
        }
        String name = body.name() == null ? null : body.name().trim();
        if (name != null && name.isEmpty()) {
            name = null;
        }
        Player player = new Player();
        player.setTenantId(tenantId);
        player.setTeamId(teamId);
        player.setNumber(number);
        player.setName(name);
        player.setStatus("active");
        player.setQuickRecordTemp(Boolean.TRUE);
        PlayerTeamService.PlayerTeamSyncPlan plan = this.playerTeamService.plan(player, null, false);
        this.playerTeamService.applyMirror(player, plan);
        Player saved = this.playerRepository.save(player);
        this.playerTeamService.persistPlan(saved.getId(), plan);
        this.playerTeamService.attachEntries(saved);
        return saved;
    }
}
