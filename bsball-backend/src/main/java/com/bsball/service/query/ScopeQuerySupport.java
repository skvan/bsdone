/*
 * 账号权限重构（批次 2，Task 2.2）：查询层统一收口组件（ScopeQuerySupport）。
 *
 * 职责：把「管理视图读」统一收窄到调用方所属域，供 T2.4 的十项服务接线复用，
 * 避免各处重复拼装可见 ID 集合导致的语义漂移。
 *
 * 核心语义（务必精确）：
 *  - 非管理上下文（ScopeContextHolder.isManage() == false）或 租户内不受限身份 → 返回 null（= 不限制，宽读）；
 *  - 管理上下文 + 受限身份 → 返回窄域 ID 列表；
 *  - 空集 → 原样返回空集（调用方据此渲染空页），绝不把空集「优化」成 null。
 *
 * 与 EffectiveScope（批次 1）配合：本类只读其 leagueIds / teamIds 与 unrestrictedInTenant 语义，
 * 不涉及 guestLikeRead（门户只读放行由读路径另行处理）。
 *
 * 消费范式（三项约定，务必遵守）：
 *  - null ⇒ 跳过过滤谓词（不限制/宽读，勿当空集处理）；
 *  - 空集 ⇒ 直接短路返回空页（勿再查库）；
 *  - 非空 ⇒ 作为 IN 集合使用。
 * 返回值顺序不保证：仅供 IN 过滤 / contains 判定使用，勿依赖顺序。
 */
package com.bsball.service.query;

import com.bsball.core.ScopeContextHolder;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class ScopeQuerySupport {

    private final EventRepository eventRepository;
    private final EventTeamRepository eventTeamRepository;

    public ScopeQuerySupport(EventRepository eventRepository, EventTeamRepository eventTeamRepository) {
        this.eventRepository = eventRepository;
        this.eventTeamRepository = eventTeamRepository;
    }

    /**
     * 可见联盟 ID 列表。
     *
     * @return null = 不限制（宽读）；空集 = 空页；非空 = 窄域
     */
    public List<Long> visibleLeagueIds(EffectiveScope s) {
        if (!ScopeContextHolder.isManage() || s.isUnrestrictedInTenant()) {
            return null;
        }
        return List.copyOf(s.getLeagueIds());
    }

    /**
     * 可见球队 ID 列表：仅显式授予的 teamIds（关系驱动；Issue #318 起不再由联盟派生球队）。
     *
     * @return null = 不限制（宽读）；空集 = 空页；非空 = 窄域
     */
    public List<Long> visibleTeamIds(EffectiveScope s, long tenantId) {
        if (!ScopeContextHolder.isManage() || s.isUnrestrictedInTenant()) {
            return null;
        }
        return List.copyOf(s.getTeamIds());
    }

    /**
     * 可见赛事 ID 列表：由可见联盟派生 ∪ 由自有球队派生（同租户、未删除）。
     * <p>任务 #36：球队负责人无自有联盟，但可经由 bs_event_team 参赛登记看到自己球队参与的赛事；
     * 两者皆空即空集（绝不把空集「优化」成 null）。</p>
     *
     * @return null = 不限制（宽读）；空集 = 空页；非空 = 窄域
     */
    public List<Long> visibleEventIds(EffectiveScope s, long tenantId) {
        if (!ScopeContextHolder.isManage() || s.isUnrestrictedInTenant()) {
            return null;
        }
        Set<Long> ids = new LinkedHashSet<>();
        if (!s.getLeagueIds().isEmpty()) {
            ids.addAll(this.eventRepository.findIdsByLeagueIdInAndTenantId(s.getLeagueIds(), tenantId));
        }
        if (!s.getTeamIds().isEmpty() && this.eventTeamRepository != null) {
            // Issue #873：参赛登记派生已排除 team_private；私人赛事改由归属球队 owner_team_id 派生
            ids.addAll(this.eventTeamRepository.findEventIdsByTeamIdInAndTenantId(s.getTeamIds(), Long.valueOf(tenantId)));
            ids.addAll(this.eventRepository
                    .findPrivateEventIdsByOwnerTeamIdInAndTenantId(s.getTeamIds(), Long.valueOf(tenantId)));
        }
        return List.copyOf(ids);
    }
}
