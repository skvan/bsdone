package com.bsball.service.query;

import com.bsball.model.entity.Team;
import com.bsball.utils.ChinaRegionGroups;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;

/**
 * Issue #751 P1：球队地区命中谓词（Team/Game/Player 列表共用）。
 *
 * <p>口径（与 {@code TeamRepository.findIdsByRegion} 的 JPQL 完全一致）：
 * {@code substring(coalesce(province_adcode, city_adcode), 1, 2)} 命中目标前缀集合即归该区。
 * 即优先取 {@code province_adcode}（无论是否写成 6 位省份码，均只比对前两位，因此误填市码
 * {@code 440300} 同样命中华南）；省份为空时回退 {@code city_adcode}。两者皆空或前缀不匹配的
 * 球队不归任何大区，只在全区（{@code region} 缺省/ALL）出现。</p>
 */
public final class TeamRegionPredicate {

    private TeamRegionPredicate() {
    }

    /**
     * 构造「球队属于所选大区/省份」的谓词。
     *
     * @param cb        CriteriaBuilder
     * @param team      球队根/路径
     * @param selection 已解析的区域条件（两位前缀集合）
     * @return 命中谓词
     */
    public static Predicate matches(CriteriaBuilder cb, Path<Team> team, ChinaRegionGroups.Selection selection) {
        Path<String> province = team.get("provinceAdcode");
        Path<String> city = team.get("cityAdcode");
        Expression<String> effective = cb.coalesce(province.as(String.class), city.as(String.class));
        return cb.substring(effective, 1, 2).in(selection.cityPrefixes());
    }
}
