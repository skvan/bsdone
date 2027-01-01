package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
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
 * MY TEAM 快速记录虚拟球员建档（Issue #873）。
 *
 * <p>仅用于 {@code event_scope='team_private'} 私人比赛：创建 {@code player_scope='quick'} 的虚拟球员
 * （归属球队 = 赛事 owner 球队，quick_team_id = 快速球队 id（若该侧为快速球队）），不建 bs_player_team
 * 正式名册经历、不写球员履历、不进公开/管理球员档案。虚拟球员仅出现在该场私人比赛记分表/比赛详情中，
 * 不纳入 MY TEAM 球员数据/成长与任何官方统计、个人主场评分。</p>
 */
@Service
@RequiredArgsConstructor
public class QuickTempPlayerService {

    private static final int MAX_NUMBER_LENGTH = 64;

    private final GameRepository gameRepository;
    private final EventRepository eventRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final ResourceGuard resourceGuard;
    private final TenantQueryPolicyService tenantQueryPolicyService;

    /**
     * 为私人快速比赛的一方球队创建虚拟球员。
     *
     * @param gameId 比赛 ID（须属 team_private 赛事）
     * @param body   {teamId, number, name?}
     * @return 已落库的虚拟球员（id 供前端组装阵容/注入板凳池）
     */
    @Transactional(rollbackFor = Exception.class)
    public Player create(Long gameId, QuickTempPlayerRequest body) {
        if (CurrentUserHolder.get() == null) {
            throw new BusinessException(401, "请先登录");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        this.resourceGuard.assertCanRecordGame(gameId);
        Game game = this.requireGame(tid, gameId);
        Event event = game.getEventId() == null ? null : this.eventRepository.findById(game.getEventId()).orElse(null);
        if (event == null || event.getDeletedAt() != null || !Objects.equals(event.getTenantId(), Long.valueOf(tid))
                || !Event.SCOPE_TEAM_PRIVATE.equals(event.getEventScope())) {
            throw new BusinessException(400, "仅私人比赛支持快速球员");
        }
        Long ownerTeamId = event.getOwnerTeamId() != null ? event.getOwnerTeamId() : game.getHomeTeamId();
        if (ownerTeamId == null) {
            throw new BusinessException(400, "比赛归属球队缺失");
        }
        Long teamId = body == null ? null : body.teamId();
        Team team = this.requireGameTeam(tid, game, ownerTeamId, teamId);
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
        player.setTenantId(Long.valueOf(tid));
        player.setTeamId(teamId);
        player.setNumber(number);
        player.setName(name);
        player.setStatus("active");
        player.setSort(Integer.valueOf(0));
        player.setPlayerScope(Player.SCOPE_QUICK);
        player.setQuickOwnerTeamId(ownerTeamId);
        player.setQuickTeamId(Team.SCOPE_QUICK.equals(team.getTeamScope()) ? teamId : null);
        return this.playerRepository.save(player);
    }

    private Game requireGame(long tid, Long gameId) {
        Game game = gameId == null ? null : this.gameRepository.findById(gameId).orElse(null);
        if (game == null || game.getDeletedAt() != null || !Objects.equals(game.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(403, "无权操作该比赛");
        }
        return game;
    }

    private Team requireGameTeam(long tid, Game game, Long ownerTeamId, Long teamId) {
        if (teamId == null || (!Objects.equals(teamId, game.getHomeTeamId())
                && !Objects.equals(teamId, game.getAwayTeamId()))) {
            throw new BusinessException(400, "球队不是本场比赛的参赛球队");
        }
        Team team = this.teamRepository.findById(teamId).orElse(null);
        if (team == null || team.getDeletedAt() != null || !Objects.equals(team.getTenantId(), Long.valueOf(tid))) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        if (Team.SCOPE_QUICK.equals(team.getTeamScope())
                && !Objects.equals(team.getQuickOwnerTeamId(), ownerTeamId)) {
            throw new BusinessException(400, "快速球队不属于当前球队");
        }
        return team;
    }
}
