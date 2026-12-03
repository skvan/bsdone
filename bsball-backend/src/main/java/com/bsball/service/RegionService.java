/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.dto.ChinaRegionItemDto
 *  com.bsball.model.entity.ChinaRegion
 *  com.bsball.repository.ChinaRegionRepository
 *  com.bsball.service.RegionService
 *  lombok.Generated
 *  org.springframework.stereotype.Service
 *  org.springframework.transaction.annotation.Transactional
 */
package com.bsball.service;

import com.bsball.model.dto.ChinaRegionGroupDto;
import com.bsball.model.dto.ChinaRegionItemDto;
import com.bsball.model.entity.ChinaRegion;
import com.bsball.repository.ChinaRegionRepository;
import com.bsball.utils.ChinaRegionGroups;
import java.util.List;
import lombok.Generated;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RegionService {
    private final ChinaRegionRepository chinaRegionRepository;

    @Transactional(readOnly=true)
    public List<ChinaRegionItemDto> listChinaChildren(String parentAdcode) {
        List<ChinaRegion> rows = parentAdcode == null || parentAdcode.isBlank() ? this.chinaRegionRepository.findByLevelOrderByAdcodeAsc(1) : this.chinaRegionRepository.findByParentAdcodeOrderByAdcodeAsc(parentAdcode.trim());
        return rows.stream().map(RegionService::toDto).toList();
    }

    private static ChinaRegionItemDto toDto(ChinaRegion r) {
        return new ChinaRegionItemDto(r.getAdcode(), r.getName(), (int)r.getLevel());
    }

    /**
     * Issue #751 P1：中国大陆七大区静态目录。
     *
     * <p>不查数据库，空库环境亦可返回；固定返回 7 组，不包含 ALL。</p>
     *
     * @return 七大区分组列表
     */
    @Transactional(readOnly=true)
    public List<ChinaRegionGroupDto> listGroups() {
        return ChinaRegionGroups.groups().stream()
                .map(g -> new ChinaRegionGroupDto(g.code(), g.name(), g.provinceAdcodes()))
                .toList();
    }

    @Generated
    public RegionService(ChinaRegionRepository chinaRegionRepository) {
        this.chinaRegionRepository = chinaRegionRepository;
    }
}

