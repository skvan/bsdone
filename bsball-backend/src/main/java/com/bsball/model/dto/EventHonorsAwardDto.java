package com.bsball.model.dto;

import java.util.List;

/**
 * 赛事荣誉个人奖项视图（Issue #307）。
 * <p>奖项类型：MVP / BEST_PITCHER / GOLD_GLOVE / SILVER_SLUGGER。
 * MVP 与最佳投手为非位置类奖项，{@code position} 为空串；金手套/银棒奖按守位各返回一项。
 * {@code recommended} 为系统推荐（可能为 null）；{@code selected} 为当前生效球员；
 * {@code manual} 表示存在人工调整；{@code qualified} 表示推荐是否达到该奖项门槛。
 */
public record EventHonorsAwardDto(
        String awardType,
        String position,
        EventHonorsPlayerDto recommended,
        EventHonorsPlayerDto selected,
        Boolean manual,
        Boolean qualified,
        List<EventHonorsPlayerDto> candidates) {
}
