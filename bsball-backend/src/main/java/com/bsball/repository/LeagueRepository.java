/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.entity.League
 *  com.bsball.repository.LeagueRepository
 *  org.springframework.data.domain.Page
 *  org.springframework.data.domain.Pageable
 *  org.springframework.data.jpa.repository.JpaRepository
 */
package com.bsball.repository;

import com.bsball.model.entity.League;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeagueRepository
extends JpaRepository<League, Long> {
    public Page<League> findByDeletedAtIsNull(Pageable var1);

    public Page<League> findByIdInAndDeletedAtIsNull(Collection<Long> var1, Pageable var2);

    public Page<League> findByTenantIdAndDeletedAtIsNull(Long var1, Pageable var2);

    public Page<League> findByTenantIdAndIdInAndDeletedAtIsNull(Long var1, Collection<Long> var2, Pageable var3);

    @Deprecated
    public Page<League> findByTenantId(Long var1, Pageable var2);

    @Deprecated
    public Page<League> findByTenantIdAndIdIn(Long var1, Collection<Long> var2, Pageable var3);

    public List<League> findByTenantIdAndDeletedAtIsNullOrderBySortAscIdAsc(Long var1);

    public boolean existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNull(Long var1, String var2);

    public boolean existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNullAndIdNot(Long var1, String var2, Long var3);

    public long countByTenantIdAndDeletedAtIsNull(Long var1);

    /** 超管资产视图（spec §6.10）：平台已归还（platform_owned=true 且已软删）的联盟计数。 */
    public long countByPlatformOwnedTrueAndDeletedAtIsNotNull();

    /**
     * Issue #751 P3：按大区/省份过滤的联盟 id 集合。
     *
     * <p>命中口径与球队列表逐字一致（{@code TeamRepository.findIdsByRegion}）：
     * {@code substring(coalesce(province_adcode, city_adcode), 1, 2)} 命中目标两位前缀集合；
     * 省份为空回退市码，两者皆空（或前缀不匹配）的联盟不归任何大区，仅在全区
     * （{@code region} 缺省/ALL）出现——{@code substring(null)} 不参与匹配即自然不命中。</p>
     *
     * @param tenantId     租户 ID；全局查询传 {@code null}
     * @param cityPrefixes 省份 adcode 前两位集合
     * @return 命中联盟 id 列表
     */
    @Query(value="select l.id from League l where l.deletedAt is null "
            + "and (:tenantId is null or l.tenantId = :tenantId) "
            + "and substring(coalesce(l.provinceAdcode, l.cityAdcode), 1, 2) in :cityPrefixes")
    public List<Long> findIdsByRegion(@Param(value="tenantId") Long tenantId,
            @Param(value="cityPrefixes") Collection<String> cityPrefixes);
}

