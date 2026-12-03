package com.bsball.model.dto;

import java.util.List;

/**
 * Issue #751 P1：中国七大区分组返回项。
 *
 * <p>{@code code} 为大区英文代码（NORTH 等），{@code name} 为简体中文名，
 * {@code provinceAdcodes} 为该区下 6 位省份 adcode（均为 {@code XX0000}）。</p>
 */
public class ChinaRegionGroupDto {

    private String code;
    private String name;
    private List<String> provinceAdcodes;

    public ChinaRegionGroupDto() {
    }

    public ChinaRegionGroupDto(String code, String name, List<String> provinceAdcodes) {
        this.code = code;
        this.name = name;
        this.provinceAdcodes = provinceAdcodes;
    }

    public String getCode() {
        return this.code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public List<String> getProvinceAdcodes() {
        return this.provinceAdcodes;
    }

    public void setProvinceAdcodes(List<String> provinceAdcodes) {
        this.provinceAdcodes = provinceAdcodes;
    }
}
