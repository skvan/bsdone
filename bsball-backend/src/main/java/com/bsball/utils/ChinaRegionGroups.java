package com.bsball.utils;

import com.bsball.exception.BusinessException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Issue #751 P1：中国大陆七大区静态目录。
 *
 * <p>纯静态数据，不查数据库、无 Spring 依赖，空库环境同样可用；省份归属按国标 adcode 前两位判定
 * （省份 adcode 均为 {@code XX0000}）。港澳台（71/81/82）本期不纳入。</p>
 *
 * <p>{@code region} 参数解析：缺省/空串/{@code ALL}（大小写不敏感）= 不过滤；未知值抛 400。
 * {@code provinceAdcode} 必须是本目录内合法的 6 位省份 adcode；与 {@code region} 同时给出时取交集，
 * 省份不属于该大区则抛 400。</p>
 */
public final class ChinaRegionGroups {

    /** 不过滤的哨兵值；大小写不敏感。 */
    public static final String ALL = "ALL";

    /** 文案键：未知大区代码。 */
    public static final String MESSAGE_KEY_UNKNOWN_REGION = "region.group.unknown";

    /** 文案键：非法省份 adcode。 */
    public static final String MESSAGE_KEY_INVALID_PROVINCE = "region.province.invalid";

    /** 文案键：省份不属于指定大区。 */
    public static final String MESSAGE_KEY_PROVINCE_CONFLICT = "region.province.conflict";

    private static final List<Group> GROUPS = List.of(
            new Group("NORTH", "华北", List.of("110000", "120000", "130000", "140000", "150000")),
            new Group("NORTHEAST", "东北", List.of("210000", "220000", "230000")),
            new Group("EAST", "华东", List.of("310000", "320000", "330000", "340000", "350000", "360000", "370000")),
            new Group("CENTRAL", "华中", List.of("410000", "420000", "430000")),
            new Group("SOUTH", "华南", List.of("440000", "450000", "460000")),
            new Group("SOUTHWEST", "西南", List.of("500000", "510000", "520000", "530000", "540000")),
            new Group("NORTHWEST", "西北", List.of("610000", "620000", "630000", "640000", "650000"))
    );

    private static final Map<String, Group> GROUPS_BY_CODE = GROUPS.stream()
            .collect(Collectors.toUnmodifiableMap(Group::code, Function.identity()));

    private static final Map<String, Group> GROUPS_BY_PREFIX = GROUPS.stream()
            .flatMap(g -> g.provinceAdcodes().stream().map(adcode -> Map.entry(adcode.substring(0, 2), g)))
            .collect(Collectors.toUnmodifiableMap(Map.Entry::getKey, Map.Entry::getValue));

    /** 目录内 31 个合法省份 adcode（须精确匹配，如 110001 属区县码不可接受）。 */
    private static final java.util.Set<String> PROVINCE_ADCODES = GROUPS.stream()
            .flatMap(g -> g.provinceAdcodes().stream())
            .collect(Collectors.toUnmodifiableSet());

    private ChinaRegionGroups() {
    }

    /**
     * 七大区目录（固定顺序：华北、东北、华东、华中、华南、西南、西北），不包含 ALL。
     *
     * @return 不可变分组列表
     */
    public static List<Group> groups() {
        return GROUPS;
    }

    /**
     * 按大区 code 取组，大小写不敏感。
     *
     * @param code 大区 code；缺省/空串/{@code ALL} 返回 {@code null}
     * @return 匹配的分组；未知 code 返回 {@code null}
     */
    public static Group byCode(String code) {
        if (code == null) {
            return null;
        }
        String normalized = code.trim().toUpperCase(Locale.ROOT);
        if (normalized.isEmpty() || ALL.equals(normalized)) {
            return null;
        }
        return GROUPS_BY_CODE.get(normalized);
    }

    /**
     * 按省份 adcode 前两位反查所属大区。
     *
     * @param prefix 两位省份前缀，如 {@code 11}
     * @return 匹配的分组；非法或未收录（含港澳台）返回 {@code null}
     */
    public static Group byProvincePrefix(String prefix) {
        if (prefix == null) {
            return null;
        }
        String normalized = prefix.trim();
        if (normalized.length() != 2 || !normalized.chars().allMatch(Character::isDigit)) {
            return null;
        }
        return GROUPS_BY_PREFIX.get(normalized);
    }

    /**
     * 按 6 位省份 adcode 反查所属大区。
     *
     * @param adcode 6 位省份 adcode，如 {@code 110000}
     * @return 匹配的分组；非法或未收录（含港澳台）返回 {@code null}
     */
    public static Group byProvinceAdcode(String adcode) {
        if (adcode == null) {
            return null;
        }
        String normalized = adcode.trim();
        if (!isSixDigitAdcode(normalized) || !PROVINCE_ADCODES.contains(normalized)) {
            return null;
        }
        return GROUPS_BY_PREFIX.get(normalized.substring(0, 2));
    }

    /**
     * 判断 adcode 是否为目录内合法的 6 位省份 adcode。
     *
     * @param adcode 待判断的 adcode
     * @return 属于 31 个省份之一时返回 {@code true}
     */
    public static boolean isKnownProvinceAdcode(String adcode) {
        return byProvinceAdcode(adcode) != null;
    }

    /**
     * 解析列表接口的 {@code region}/{@code provinceAdcode} 过滤参数。
     *
     * @param region         大区 code；缺省/空串/{@code ALL} 表示不过滤
     * @param provinceAdcode 6 位省份 adcode；缺省表示不按省收窄
     * @return 过滤条件；两个参数都表示「不过滤」时返回 {@code null}
     * @throws BusinessException 400：未知大区、非法省份、省份不属于所给大区
     */
    public static Selection resolve(String region, String provinceAdcode) {
        Group group = null;
        String normalizedRegion = region == null ? "" : region.trim();
        if (!normalizedRegion.isEmpty() && !ALL.equalsIgnoreCase(normalizedRegion)) {
            group = GROUPS_BY_CODE.get(normalizedRegion.toUpperCase(Locale.ROOT));
            if (group == null) {
                throw new BusinessException(400,
                        "未知的大区代码：" + normalizedRegion + "；可用值：NORTH/NORTHEAST/EAST/CENTRAL/SOUTH/SOUTHWEST/NORTHWEST/ALL",
                        MESSAGE_KEY_UNKNOWN_REGION, normalizedRegion);
            }
        }
        String province = provinceAdcode == null ? null : provinceAdcode.trim();
        if (province == null || province.isEmpty()) {
            return group == null ? null : new Selection(group.provinceAdcodes());
        }
        if (!isSixDigitAdcode(province)) {
            throw invalidProvince(province);
        }
        Group provinceGroup = byProvinceAdcode(province);
        if (provinceGroup == null) {
            throw invalidProvince(province);
        }
        if (group != null && !group.code().equals(provinceGroup.code())) {
            throw new BusinessException(400,
                    "省份 " + province + " 不属于大区 " + group.code(),
                    MESSAGE_KEY_PROVINCE_CONFLICT, province, group.code());
        }
        return new Selection(List.of(province));
    }

    private static BusinessException invalidProvince(String province) {
        return new BusinessException(400,
                "无效的省份行政区划代码：" + province + "；须为七大区目录内的 6 位省份 adcode",
                MESSAGE_KEY_INVALID_PROVINCE, province);
    }

    private static boolean isSixDigitAdcode(String value) {
        return value.length() == 6 && value.chars().allMatch(Character::isDigit);
    }

    /**
     * 大区分组。
     *
     * @param code            大区 code，如 {@code NORTH}
     * @param name            简体中文名，如 {@code 华北}
     * @param provinceAdcodes 6 位省份 adcode 列表
     */
    public record Group(String code, String name, List<String> provinceAdcodes) {

        public Group {
            provinceAdcodes = List.copyOf(provinceAdcodes);
        }
    }

    /**
     * 列表过滤条件：省份 adcode 集合 + 对应的两位省份前缀（供 cityAdcode 防御性回退匹配）。
     *
     * @param provinceAdcodes 生效的 6 位省份 adcode
     * @param cityPrefixes    省份 adcode 前两位，顺序与 {@code provinceAdcodes} 一致且去重
     */
    public record Selection(List<String> provinceAdcodes, List<String> cityPrefixes) {

        public Selection {
            provinceAdcodes = List.copyOf(provinceAdcodes);
            cityPrefixes = provinceAdcodes.stream().map(adcode -> adcode.substring(0, 2)).distinct().toList();
        }

        /** 区域收窄到单个省份时的便捷构造。 */
        public Selection(List<String> provinceAdcodes) {
            this(provinceAdcodes, List.of());
        }
    }
}
