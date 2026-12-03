/*
 * Issue #751 P1：中国大陆七大区静态目录纯单元测试。
 *
 * 覆盖：7 组固定顺序与名称、31 省全覆盖/无重复/无遗漏、按 code/前缀/6 位 adcode 反查、
 * 未知前缀（含港澳台）返回 null、region/provinceAdcode 参数解析（缺省/空/ALL/大小写/未知值/跨区冲突）。
 *
 * 风格：纯 JUnit5，不启动 Spring、不连库、不联网。
 */
package com.bsball.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.bsball.exception.BusinessException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("ChinaRegionGroups：中国七大区静态目录与参数解析")
class ChinaRegionGroupsTest {

    @Test
    @DisplayName("目录固定 7 组，code 与简体名一一对应且不含 ALL")
    void exposesSevenGroupsInFixedOrder() {
        List<ChinaRegionGroups.Group> groups = ChinaRegionGroups.groups();

        assertEquals(7, groups.size());
        assertEquals(List.of("NORTH", "NORTHEAST", "EAST", "CENTRAL", "SOUTH", "SOUTHWEST", "NORTHWEST"),
                groups.stream().map(ChinaRegionGroups.Group::code).toList());
        assertEquals(List.of("华北", "东北", "华东", "华中", "华南", "西南", "西北"),
                groups.stream().map(ChinaRegionGroups.Group::name).toList());
        assertTrue(groups.stream().noneMatch(g -> ChinaRegionGroups.ALL.equals(g.code())), "目录不应包含 ALL");
    }

    @Test
    @DisplayName("31 个省份全覆盖：无重复、无遗漏、均为 XX0000 形式")
    void coversAllThirtyOneProvinces() {
        Set<String> expected = new HashSet<>();
        int[] provincePrefixes = {
            11, 12, 13, 14, 15,
            21, 22, 23,
            31, 32, 33, 34, 35, 36, 37,
            41, 42, 43, 44, 45, 46,
            50, 51, 52, 53, 54,
            61, 62, 63, 64, 65
        };
        for (int prefix : provincePrefixes) {
            expected.add(prefix + "0000");
        }
        Set<String> actual = new HashSet<>();
        for (ChinaRegionGroups.Group group : ChinaRegionGroups.groups()) {
            for (String adcode : group.provinceAdcodes()) {
                assertTrue(adcode.matches("\\d{2}0000"), "省份 adcode 必须为 XX0000：" + adcode);
                assertTrue(actual.add(adcode), "省份 adcode 重复：" + adcode);
                assertNotNull(ChinaRegionGroups.byProvinceAdcode(adcode), "省份未命中反查：" + adcode);
            }
        }
        assertEquals(31, actual.size(), "省份总数必须为 31");
        assertEquals(expected, actual, "省份集合必须与七大区目录完全一致");
    }

    @Test
    @DisplayName("按 code 取组大小写不敏感，ALL/空串/缺省返回 null")
    void findsGroupByCodeIgnoringCase() {
        assertEquals("NORTH", ChinaRegionGroups.byCode("north").code());
        assertEquals("EAST", ChinaRegionGroups.byCode("  East  ").code());
        assertNull(ChinaRegionGroups.byCode(null));
        assertNull(ChinaRegionGroups.byCode(""));
        assertNull(ChinaRegionGroups.byCode("all"));
        assertNull(ChinaRegionGroups.byCode("ALL"));
        assertNull(ChinaRegionGroups.byCode("UNKNOWN"));
    }

    @Test
    @DisplayName("按省份前缀/6 位 adcode 反查大区，未知前缀（含港澳台）返回 null")
    void resolvesGroupByProvinceAdcode() {
        assertEquals("NORTH", ChinaRegionGroups.byProvincePrefix("11").code());
        assertEquals("EAST", ChinaRegionGroups.byProvinceAdcode("310000").code());
        assertEquals("SOUTHWEST", ChinaRegionGroups.byProvinceAdcode(" 500000 ").code());
        assertEquals("NORTHWEST", ChinaRegionGroups.byProvincePrefix("65").code());

        assertNull(ChinaRegionGroups.byProvincePrefix("71"), "港澳台本期不纳入");
        assertNull(ChinaRegionGroups.byProvincePrefix("99"));
        assertNull(ChinaRegionGroups.byProvincePrefix("1"));
        assertNull(ChinaRegionGroups.byProvincePrefix("ab"));
        assertNull(ChinaRegionGroups.byProvinceAdcode("710000"));
        assertNull(ChinaRegionGroups.byProvinceAdcode("11000"));
        assertNull(ChinaRegionGroups.byProvinceAdcode("11000a"));
        assertNull(ChinaRegionGroups.byProvinceAdcode(null));
    }

    @Test
    @DisplayName("isKnownProvinceAdcode 仅认目录内 31 个省份")
    void checksKnownProvinceAdcode() {
        assertTrue(ChinaRegionGroups.isKnownProvinceAdcode("110000"));
        assertTrue(ChinaRegionGroups.isKnownProvinceAdcode("650000"));
        assertFalse(ChinaRegionGroups.isKnownProvinceAdcode("710000"));
        assertFalse(ChinaRegionGroups.isKnownProvinceAdcode("110001"));
        assertFalse(ChinaRegionGroups.isKnownProvinceAdcode(null));
    }

    @Test
    @DisplayName("region 缺省/空串/ALL（大小写不敏感）均不过滤返回 null")
    void resolveReturnsNullWhenNoFilter() {
        assertNull(ChinaRegionGroups.resolve(null, null));
        assertNull(ChinaRegionGroups.resolve("", ""));
        assertNull(ChinaRegionGroups.resolve("   ", null));
        assertNull(ChinaRegionGroups.resolve("ALL", null));
        assertNull(ChinaRegionGroups.resolve("all", ""));
    }

    @Test
    @DisplayName("region 单独给出时展开为该区全部省份与两位前缀")
    void resolveExpandsRegionToProvinces() {
        ChinaRegionGroups.Selection selection = ChinaRegionGroups.resolve("east", null);

        assertNotNull(selection);
        assertEquals(7, selection.provinceAdcodes().size());
        assertEquals(List.of("31", "32", "33", "34", "35", "36", "37"), selection.cityPrefixes());
        assertTrue(selection.provinceAdcodes().contains("310000"));
    }

    @Test
    @DisplayName("provinceAdcode 单独给出时收窄到单省")
    void resolveNarrowsToSingleProvince() {
        ChinaRegionGroups.Selection selection = ChinaRegionGroups.resolve(null, "310000");

        assertNotNull(selection);
        assertEquals(List.of("310000"), selection.provinceAdcodes());
        assertEquals(List.of("31"), selection.cityPrefixes());
    }

    @Test
    @DisplayName("region 与 provinceAdcode 一致时取单省交集")
    void resolveAcceptsProvinceInsideRegion() {
        ChinaRegionGroups.Selection selection = ChinaRegionGroups.resolve("EAST", "310000");

        assertEquals(List.of("310000"), selection.provinceAdcodes());
    }

    @Test
    @DisplayName("未知 region 抛 400，文案键为 region.group.unknown")
    void resolveRejectsUnknownRegion() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> ChinaRegionGroups.resolve("NORTHX", null));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_UNKNOWN_REGION, ex.getMessageKey());
    }

    @Test
    @DisplayName("非法省份 adcode 抛 400，文案键为 region.province.invalid")
    void resolveRejectsInvalidProvince() {
        BusinessException nonSix = assertThrows(BusinessException.class,
                () -> ChinaRegionGroups.resolve(null, "11000"));
        assertEquals(400, nonSix.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_INVALID_PROVINCE, nonSix.getMessageKey());

        BusinessException hk = assertThrows(BusinessException.class,
                () -> ChinaRegionGroups.resolve(null, "710000"));
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_INVALID_PROVINCE, hk.getMessageKey());
    }

    @Test
    @DisplayName("省份不属于所给大区时抛 400，文案键为 region.province.conflict")
    void resolveRejectsProvinceOutsideRegion() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> ChinaRegionGroups.resolve("NORTH", "310000"));

        assertEquals(400, ex.getCode());
        assertEquals(ChinaRegionGroups.MESSAGE_KEY_PROVINCE_CONFLICT, ex.getMessageKey());
        assertEquals(2, ex.getMessageArgs().length);
        assertEquals("310000", ex.getMessageArgs()[0]);
        assertEquals("NORTH", ex.getMessageArgs()[1]);
    }
}
