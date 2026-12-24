package com.bsball.model.dto;

/**
 * 公开赛事荣誉最佳阵容单个位置视图（Issue #832）。
 * <p>{@code position} 为守位代码；{@code player} 为当前生效球员（可为 null）。
 */
public record EventHonorsPublicSlotDto(
        String position,
        EventHonorsPlayerDto player) {
}
