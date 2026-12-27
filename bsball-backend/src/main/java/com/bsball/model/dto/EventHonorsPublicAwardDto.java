package com.bsball.model.dto;

/**
 * 公开赛事荣誉个人奖项视图（Issue #832）。
 * <p>奖项类型：MVP / BEST_PITCHER（{@code position} 为空串）/ GOLD_GLOVE / SILVER_SLUGGER（按守位）；
 * {@code player} 为当前生效球员（可为 null）。
 */
public record EventHonorsPublicAwardDto(
        String awardType,
        String position,
        EventHonorsPlayerDto player) {
}
