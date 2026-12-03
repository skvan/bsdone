package com.bsball.service.query;

import com.bsball.model.entity.Team;
import com.bsball.utils.ChinaRegionGroups;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;

/**
 * Issue #751 P1：球队地区命中谓词（Team/Game/Player 列表共用）。
 *
 * <p>口径：{@code province_adcode} 命中省份集合即归该区；若 {@code province_adcode} 为空但
 * {@code city_adcode} 有值，则用 {@code city_adcode} 前两位推导省份（防御性回退）。两者皆空或
 * 不匹配的球队不归任何大区，只在全区（{@code region} 缺省/ALL）出现。</p>
 */
public final class TeamRegionPredicate {

    private TeamRegionPredicate() {
    }

    /**
     * 构造「球队属于所选大区/省份」的谓词。
     *
     * @param cb        CriteriaBuilder
     * @param team      球队根/路径
     * @param selection 已解析的区域条件（省份 adcode + 两位前缀）
     * @return 命中谓词
     */
    public static Predicate matches(CriteriaBuilder cb, Path<Team> team, ChinaRegionGroups.Selection selection) {
        List<Predicate> cityFallbacks = new ArrayList<>();
        for (String prefix : selection.cityPrefixes()) {
            cityFallbacks.add(cb.like(team.<String>get("cityAdcode"), prefix + "%"));
        }
        Predicate byCity = cb.and(
                cb.isNull(team.get("provinceAdcode")),
                cb.isNotNull(team.get("cityAdcode")),
                cb.or(cityFallbacks.toArray(new Predicate[0])));
        return cb.or(team.<String>get("provinceAdcode").in(selection.provinceAdcodes()), byCity);
    }
}
