/*
 * Issue #751 P1 评审 m3：球队地区命中口径统一为「前两位」。
 *
 * 覆盖：
 *  - Criteria 侧：substring(coalesce(provinceAdcode, cityAdcode), 1, 2) in (前缀)，不再用 6 位省份 in + like；
 *  - JPQL 侧（TeamRepository.findIdsByRegion）：注解里的查询文本与 Criteria 同一规则，参数缩为 2 个；
 *  - 数据侧：省份误填市码（440300）、省份为空回退城市、两者皆空 三种情形；
 *  - 港澳台前缀（71）不在目录内，不归任何大区。
 *
 * 风格：纯 JUnit5 + Mockito，只读注解文本、不执行 SQL、不连库。
 */
package com.bsball.service.query;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.model.entity.Team;
import com.bsball.repository.TeamRepository;
import com.bsball.utils.ChinaRegionGroups;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import java.lang.reflect.Method;
import java.util.Collection;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;

@SuppressWarnings({"rawtypes", "unchecked"})
@DisplayName("TeamRegionPredicate：球队地区「前两位」口径（Issue #751 P1 m3）")
class TeamRegionPredicateTest {

    private static Team team(String provinceAdcode, String cityAdcode) {
        Team t = new Team();
        t.setProvinceAdcode(provinceAdcode);
        t.setCityAdcode(cityAdcode);
        return t;
    }

    private static boolean matches(ChinaRegionGroups.Selection selection, Team team) {
        return selection.matches(team.getProvinceAdcode(), team.getCityAdcode());
    }

    @Test
    @DisplayName("Criteria：coalesce(省份, 城市) 取前两位后 in 前缀集合，不再 like / 不再比对 6 位省份")
    void criteriaUsesCoalesceSubstringPrefixIn() {
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Path<Team> teamPath = mock(Path.class);
        Path<String> provincePath = mock(Path.class);
        Path<String> cityPath = mock(Path.class);
        Expression<String> provinceAs = mock(Expression.class);
        Expression<String> cityAs = mock(Expression.class);
        Expression<String> effective = mock(Expression.class);
        Expression<String> prefix = mock(Expression.class);
        when(teamPath.<String>get("provinceAdcode")).thenReturn(provincePath);
        when(teamPath.<String>get("cityAdcode")).thenReturn(cityPath);
        lenient().when(provincePath.as(String.class)).thenReturn(provinceAs);
        lenient().when(cityPath.as(String.class)).thenReturn(cityAs);
        lenient().when(cb.<String>coalesce(any(Expression.class), any(Expression.class))).thenReturn(effective);
        lenient().when(cb.<String>substring(eq(effective), eq(1), eq(2))).thenReturn(prefix);

        ChinaRegionGroups.Selection selection = ChinaRegionGroups.resolve("EAST", null);
        TeamRegionPredicate.matches(cb, teamPath, selection);

        // 省份优先、城市回退
        verify(cb).coalesce(eq(provinceAs), eq(cityAs));
        verify(cb).substring(eq(effective), eq(1), eq(2));
        org.mockito.ArgumentCaptor<Collection<String>> captor =
                org.mockito.ArgumentCaptor.forClass(Collection.class);
        verify(prefix).in(captor.capture());
        assertEquals(List.of("31", "32", "33", "34", "35", "36", "37"), List.copyOf(captor.getValue()));
        // 旧口径必须已移除
        verify(cb, never()).like(any(Expression.class), any(String.class));
        verify(provincePath, never()).in(any(Collection.class));
    }

    @Test
    @DisplayName("JPQL：findIdsByRegion 只收 tenantId + 两位前缀，规则与 Criteria 完全一致")
    void repositoryQueryUsesSameCoalesceSubstringRule() throws Exception {
        Method method = TeamRepository.class.getMethod("findIdsByRegion", Long.class, Collection.class);
        Query query = method.getAnnotation(Query.class);

        assertEquals(2, method.getParameterCount(), "m3 后只保留 tenantId 与前缀集合两个参数");
        String jpql = query.value().replaceAll("\\s+", " ");
        assertTrue(jpql.contains("substring(coalesce(t.provinceAdcode, t.cityAdcode), 1, 2) in :cityPrefixes"),
                "JPQL 未按「前两位」口径实现：" + jpql);
        assertFalse(jpql.contains(":provinceAdcodes"), "JPQL 仍残留 6 位省份集合参数：" + jpql);
        assertFalse(jpql.contains(" like "), "JPQL 仍残留 like 回退：" + jpql);
    }

    @Test
    @DisplayName("数据口径：省份误填市码 440300、省份为空回退城市、两者皆空 三种情形")
    void threeTeamRegionShapes() {
        ChinaRegionGroups.Selection south = ChinaRegionGroups.resolve("SOUTH", null);
        ChinaRegionGroups.Selection north = ChinaRegionGroups.resolve("NORTH", null);

        // 情形一：province_adcode 误填市码 440300，前两位 44 仍应命中华南（修复前会从所有分区消失）
        Team misdated = team("440300", null);
        assertTrue(matches(south, misdated), "市码误填在省份列时必须按前两位命中");
        assertFalse(matches(north, misdated));

        // 情形二：province_adcode 为空，回退 city_adcode
        Team cityOnly = team(null, "440300");
        assertTrue(matches(south, cityOnly), "省份为空时必须回退城市前两位");
        assertFalse(matches(north, cityOnly));

        // 情形三：两者皆空，不归任何大区（仅全区可见）
        Team empty = team(null, null);
        assertFalse(matches(south, empty));
        assertFalse(matches(north, empty));

        // 港澳台前缀 71 不在目录内，也不归任何大区
        assertFalse(matches(south, team("710000", null)));
    }
}