package com.bsball.service;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.dto.QuickTeamCreateRequest;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.entity.Team;
import com.bsball.repository.TeamRepository;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * MY TEAM 快速球队服务（Issue #873）。
 *
 * <p>快速球队是仅归属球队可用的虚拟球队（{@code team_scope='quick'} + {@code quick_owner_team_id}）：
 * 不进公开/管理球队列表、联赛、正式赛事与统计；仅归属球队负责人在快速记录对手选择中可见可用可复用。</p>
 */
@Service
@RequiredArgsConstructor
public class QuickTeamService {

    private static final int MAX_NAME_LENGTH = 100;

    private final TeamRepository teamRepository;
    private final AccountScopeService accountScopeService;
    private final TenantQueryPolicyService tenantQueryPolicyService;
    private final UserFeatureGrantService userFeatureGrantService;

    /** 归属球队的快速球队清单（仅该球队负责人/管理员）。 */
    public List<TeamOptionDto> list(Long ownerTeamId) {
        long tid = this.requireOwnerTeamAccess(ownerTeamId);
        return this.teamRepository.findQuickTeamOptionsByOwner(Long.valueOf(tid), ownerTeamId);
    }

    /** 创建归属球队的快速球队（仅该球队负责人/管理员 + quick_record 授权；管理员直通）。 */
    @Transactional(rollbackFor = Exception.class)
    public TeamOptionDto create(Long ownerTeamId, QuickTeamCreateRequest body) {
        long tid = this.requireOwnerTeamAccess(ownerTeamId);
        String name = body == null || body.name() == null ? "" : body.name().trim();
        if (name.isEmpty()) {
            throw new BusinessException(400, "快速球队名称不能为空");
        }
        if (name.length() > MAX_NAME_LENGTH) {
            throw new BusinessException(400, "快速球队名称不能超过 100 个字符");
        }
        Team team = new Team();
        team.setTenantId(Long.valueOf(tid));
        team.setName(name);
        team.setTeamScope(Team.SCOPE_QUICK);
        team.setQuickOwnerTeamId(ownerTeamId);
        team.setLeagueId(null);
        team.setShowInPortal(Integer.valueOf(0));
        team.setSort(Integer.valueOf(0));
        Team saved = this.teamRepository.save(team);
        return new TeamOptionDto(saved.getId(), saved.getName(), saved.getShortName(), saved.getLogo());
    }

    /** 校验登录、租户、归属球队为正式球队且当前账号可管理（受限身份还需 quick_record 授权）。 */
    private long requireOwnerTeamAccess(Long ownerTeamId) {
        Long uid = CurrentUserHolder.get();
        if (uid == null) {
            throw new BusinessException(401, "请先登录");
        }
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        if (ownerTeamId == null) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        Team owner = this.teamRepository.findById(ownerTeamId).orElse(null);
        if (owner == null || owner.getDeletedAt() != null
                || !Objects.equals(owner.getTenantId(), Long.valueOf(tid))
                || !Team.SCOPE_OFFICIAL.equals(owner.getTeamScope())) {
            throw new BusinessException(400, "球队不存在或不属于当前租户");
        }
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        if (scope != null && scope.isUnrestrictedInTenant()) {
            return tid;
        }
        if (scope == null || !scope.canManageTeam(ownerTeamId.longValue())
                || !this.userFeatureGrantService.hasFeature(uid, Long.valueOf(tid), UserFeatureGrantService.FEATURE_QUICK_RECORD)) {
            throw new BusinessException(403, "无权操作快速球队");
        }
        return tid;
    }
}
