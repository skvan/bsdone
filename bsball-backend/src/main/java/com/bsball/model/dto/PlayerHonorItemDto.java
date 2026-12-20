package com.bsball.model.dto;

/**
 * 球员个人荣誉条目（个人驾驶舱「个人荣誉」模块）：来自已结束赛事的最终荣誉结果
 * （系统推荐叠加人工调整后的最佳阵容/个人奖项）。
 *
 * <p>{@code category}：{@code best_lineup} 表示入选赛事最佳阵容，{@code award} 表示获得个人奖项；
 * {@code awardType} 仅奖项条目有值（MVP/BEST_PITCHER/GOLD_GLOVE/SILVER_SLUGGER）；
 * {@code eventEndDate} 为赛事结束日期（缺失时回退开始日期，均无则为 {@code null}）；
 * {@code position} 为守位代码：最佳阵容为入选守位，金手套/银棒奖为位置类奖项守位，
 * MVP/最佳投手为空串。</p>
 */
public record PlayerHonorItemDto(
        Long eventId,
        String eventName,
        String eventEndDate,
        Long leagueId,
        String gameMode,
        Long teamId,
        String teamName,
        String category,
        String awardType,
        String position) {
}
