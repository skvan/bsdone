/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.dto.TeamOptionDto
 *  com.bsball.model.entity.Team
 *  com.bsball.repository.TeamRepository
 *  org.springframework.data.domain.Page
 *  org.springframework.data.domain.Pageable
 *  org.springframework.data.jpa.repository.JpaRepository
 *  org.springframework.data.jpa.repository.Query
 *  org.springframework.data.repository.query.Param
 */
package com.bsball.repository;

import com.bsball.model.dto.TeamOptionDto;
import com.bsball.model.entity.Team;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TeamRepository
extends JpaRepository<Team, Long> {
    @Query(value="select new com.bsball.model.dto.TeamOptionDto(t.id, t.name, t.shortName, t.logo) from Team t where t.deletedAt is null and t.teamScope = 'official' order by coalesce(t.sort, 0) asc, t.id asc")
    public List<TeamOptionDto> findAllForSelect();

    @Query(value="select new com.bsball.model.dto.TeamOptionDto(t.id, t.name, t.shortName, t.logo) from Team t where t.deletedAt is null and t.teamScope = 'official' and t.tenantId = :tenantId order by coalesce(t.sort, 0) asc, t.id asc")
    public List<TeamOptionDto> findForSelectByTenantId(@Param(value="tenantId") Long var1);

    @Query(value="select new com.bsball.model.dto.TeamOptionDto(t.id, t.name, t.shortName, t.logo) from Team t where t.deletedAt is null and t.teamScope = 'official' and t.tenantId = :tenantId and t.id in :ids order by coalesce(t.sort, 0) asc, t.id asc")
    public List<TeamOptionDto> findForSelectByTenantIdAndIdIn(@Param(value="tenantId") Long var1, @Param(value="ids") Collection<Long> var2);

    @Query(value="select new com.bsball.model.dto.TeamOptionDto(t.id, t.name, t.shortName, t.logo) from Team t where t.deletedAt is null and t.teamScope = 'official' and t.id in :ids order by coalesce(t.sort, 0) asc, t.id asc")
    public List<TeamOptionDto> findForSelectByIdIn(@Param(value="ids") Collection<Long> var1);

    @Query(value="select new com.bsball.model.dto.TeamOptionDto(t.id, t.name, t.shortName, t.logo) from Team t where t.deletedAt is null and t.teamScope = 'quick' and t.tenantId = :tenantId and t.quickOwnerTeamId = :ownerTeamId order by coalesce(t.sort, 0) asc, t.id asc")
    public List<TeamOptionDto> findQuickTeamOptionsByOwner(@Param(value="tenantId") Long tenantId, @Param(value="ownerTeamId") Long ownerTeamId);

    @Query(value="select new com.bsball.model.dto.TeamOptionDto(t.id, t.name, t.shortName, t.logo) from Team t where t.deletedAt is null and t.teamScope = 'quick' and t.tenantId = :tenantId order by coalesce(t.sort, 0) asc, t.id asc")
    public List<TeamOptionDto> findQuickTeamOptionsByTenant(@Param(value="tenantId") Long tenantId);

    @Query(value="select t from Team t where t.deletedAt is null and t.teamScope = 'official'")
    public Page<Team> findByDeletedAtIsNull(Pageable var1);

    @Query(value="select t from Team t where t.deletedAt is null and t.teamScope = 'official' and t.id in :ids")
    public Page<Team> findByIdInAndDeletedAtIsNull(@Param(value="ids") Collection<Long> var1, Pageable var2);

    @Query(value="select t from Team t where t.deletedAt is null and t.teamScope = 'official' and t.tenantId = :tenantId")
    public Page<Team> findByTenantIdAndDeletedAtIsNull(@Param(value="tenantId") Long var1, Pageable var2);

    @Query(value="select t from Team t where t.deletedAt is null and t.teamScope = 'official' and t.tenantId = :tenantId and t.id in :ids")
    public Page<Team> findByTenantIdAndIdInAndDeletedAtIsNull(@Param(value="tenantId") Long var1, @Param(value="ids") Collection<Long> var2, Pageable var3);

    public Page<Team> findByTenantId(Long var1, Pageable var2);

    public Page<Team> findByTenantIdAndIdIn(Long var1, Collection<Long> var2, Pageable var3);

    @Query(value="select t.id from Team t where t.deletedAt is null and t.teamScope = 'official' and t.leagueId = :leagueId and t.tenantId = :tenantId")
    public List<Long> findIdsByLeagueIdAndTenantId(@Param(value="leagueId") Long var1, @Param(value="tenantId") Long var2);

    @Query(value="select t from Team t where t.deletedAt is null and t.teamScope = 'official' and t.tenantId = :tenantId order by coalesce(t.sort, 0) asc, t.id asc")
    public List<Team> findByTenantIdAndDeletedAtIsNullOrderBySortAscIdAsc(@Param(value="tenantId") Long var1);

    /**
     * 含已解散（不过滤 deletedAt）的名称查询：供积分榜与历史展示解析“曾出现过”的球队名，
     * 并携带 deletedAt 供调用方判定“已解散”标记。与“可选集合”选择器查询（一律带 deletedAt is null）语义不同，
     * 解散球队仍可解析名字（spec §6.7 历史口径：队名解析允许解析已解散球队名）。
     */
    @Query(value="select t from Team t where t.id in :ids")
    public List<Team> findByIdInIncludingDissolved(@Param(value="ids") Collection<Long> var1);

    /** 超管资产视图（spec §6.10）：平台已归还（platform_owned=true 且已软删）的球队计数。 */
    public long countByPlatformOwnedTrueAndDeletedAtIsNotNull();

    /**
     * Issue #751 P1：按大区/省份过滤的球队 id 集合。
     *
     * <p>{@code tenantId} 为 {@code null} 表示全局查询（超管）。命中口径与
     * {@code TeamRegionPredicate} 完全一致：{@code substring(coalesce(provinceAdcode, cityAdcode), 1, 2)}
     * 落在 {@code cityPrefixes} 内，即省份优先、为空回退城市，均只比对前两位（误填市码也不会漏）。</p>
     *
     * @param tenantId     租户 ID；全局查询传 {@code null}
     * @param cityPrefixes 省份 adcode 前两位集合
     * @return 命中球队 id 列表
     */
    @Query(value="select t.id from Team t where t.deletedAt is null and t.teamScope = 'official' "
            + "and (:tenantId is null or t.tenantId = :tenantId) "
            + "and substring(coalesce(t.provinceAdcode, t.cityAdcode), 1, 2) in :cityPrefixes")
    public List<Long> findIdsByRegion(@Param(value="tenantId") Long tenantId,
            @Param(value="cityPrefixes") Collection<String> cityPrefixes);

    // 去联盟归属（Issue #318）：countByLeagueIdAndDeletedAtIsNull 已移除（联盟解散守卫改为"赛事全部结束"口径）
}

