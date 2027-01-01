/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.entity.Event
 *  com.bsball.repository.EventRepository
 *  org.springframework.data.domain.Page
 *  org.springframework.data.domain.Pageable
 *  org.springframework.data.jpa.repository.JpaRepository
 */
package com.bsball.repository;

import com.bsball.model.entity.Event;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EventRepository
extends JpaRepository<Event, Long> {
    public Page<Event> findByDeletedAtIsNull(Pageable var1);

    public Page<Event> findByLeagueIdInAndDeletedAtIsNull(Collection<Long> var1, Pageable var2);

    public Page<Event> findByTenantIdAndDeletedAtIsNull(Long var1, Pageable var2);

    public Page<Event> findByTenantIdAndLeagueIdInAndDeletedAtIsNull(Long var1, Collection<Long> var2, Pageable var3);

    public List<Event> findByTenantIdAndLeagueIdInAndDeletedAtIsNull(Long var1, Collection<Long> var2);

    public Page<Event> findByTenantId(Long var1, Pageable var2);

    public Page<Event> findByTenantIdAndLeagueIdIn(Long var1, Collection<Long> var2, Pageable var3);

    public List<Event> findByTenantIdAndLeagueIdIn(Long var1, Collection<Long> var2);

    @Query(value="select e.id from Event e where e.deletedAt is null and e.tenantId = :tenantId and e.leagueId in :leagueIds")
    public List<Long> findIdsByLeagueIdInAndTenantId(@Param(value="leagueIds") Collection<Long> var1, @Param(value="tenantId") Long var2);

    /** 任务 #36：可见赛事集合分页查询（ScopeQuerySupport.visibleEventIds 消费方；联赛派生 ∪ 自有球队参赛派生）。 */
    @Query(value="select e from Event e where e.deletedAt is null and e.tenantId = :tenantId and e.id in :eventIds")
    public Page<Event> findByIdInAndTenantIdAndDeletedAtIsNull(@Param(value="eventIds") Collection<Long> eventIds, @Param(value="tenantId") Long tenantId, Pageable pageable);

    /** Issue #873：可见赛事集合中私人赛事改为按归属球队派生（owner_team_id ∈ 自有球队集合；其他球队不可见）。 */
    @Query(value="select e.id from Event e where e.deletedAt is null and e.tenantId = :tenantId and e.eventScope = 'team_private' and e.ownerTeamId in :teamIds")
    public List<Long> findPrivateEventIdsByOwnerTeamIdInAndTenantId(@Param(value="teamIds") Collection<Long> teamIds, @Param(value="tenantId") Long tenantId);

    /* 任务 #67（数据边界一期）：赛事类型 event_scope 列表查询（门户强制 official / 管理可选过滤）。 */

    /** 全局查询模式：按赛事类型可选过滤。 */
    public Page<Event> findByDeletedAtIsNullAndEventScope(String eventScope, Pageable pageable);

    /** 管理窄读：可见赛事集合内按赛事类型可选过滤。 */
    @Query(value="select e from Event e where e.deletedAt is null and e.tenantId = :tenantId and e.id in :eventIds and e.eventScope = :eventScope")
    public Page<Event> findByIdInAndTenantIdAndDeletedAtIsNullAndEventScope(@Param(value="eventIds") Collection<Long> eventIds, @Param(value="tenantId") Long tenantId, @Param(value="eventScope") String eventScope, Pageable pageable);

    /** 门户上下文（任务 #67）：租户内仅正式赛事（私人赛事不公开）。 */
    public Page<Event> findByTenantIdAndEventScopeAndDeletedAtIsNull(Long tenantId, String eventScope, Pageable pageable);

    /** 超管资产视图（spec §6.10）：平台已归还（platform_owned=true 且已软删）的赛事计数。 */
    public long countByPlatformOwnedTrueAndDeletedAtIsNotNull();

    /** 电子秩序册（Issue #310）：邀请串行化行锁（同一赛事并发邀请互斥，防唯一索引冲突 500）。 */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query(value="select e from Event e where e.id = :id")
    public Optional<Event> findByIdForUpdate(@Param(value="id") Long id);

    /** 去联盟归属（Issue #318 决策 6）：联盟下未结束（status 非 ended，含 NULL ）的未删赛事计数。 */
    @Query(value="select count(e) from Event e where e.leagueId = :leagueId and e.deletedAt is null and (e.status is null or e.status <> 'ended')")
    public long countNotEndedEventsByLeague(@Param(value="leagueId") Long leagueId);

    /** 任务 #70（数据边界二期）：球队私人赛事查找锚点（EventService.getOrCreateTeamPrivateEvent 消费方）。 */
    public Optional<Event> findByOwnerTeamIdAndEventScopeAndDeletedAtIsNull(Long ownerTeamId, String eventScope);

    /** PR #813 评审 Blocker 2：owner 路私人赛事查找带租户过滤（TeamApi.privateGames 消费方，防跨租户读取）。 */
    public Optional<Event> findByOwnerTeamIdAndTenantIdAndEventScopeAndDeletedAtIsNull(Long ownerTeamId, Long tenantId, String eventScope);
}

