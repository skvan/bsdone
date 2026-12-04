package com.bsball.model.dto;

import java.util.List;

/**
 * 赛事荣誉最佳阵容单个位置视图（Issue #307，“最佳阵容”Tab）。
 * <p>{@code recommended} 为系统推荐（可能为 null）；{@code selected} 为当前生效球员
 * （存在人工行时为人工球员，否则等于 recommended）；{@code manual} 表示该位置存在人工调整；
 * {@code qualified} 表示系统推荐是否达到打席/投球局数门槛；
 * {@code candidates} 为该位置资格球员（整体口径 OPS 降序 / 投手 ERA 升序，最多 30 人）。
 */
public record EventHonorsSlotDto(
        String position,
        EventHonorsPlayerDto recommended,
        EventHonorsPlayerDto selected,
        Boolean manual,
        Boolean qualified,
        List<EventHonorsPlayerDto> candidates) {
}
