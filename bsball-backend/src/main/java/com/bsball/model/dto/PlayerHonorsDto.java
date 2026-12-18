package com.bsball.model.dto;

import java.util.List;

/**
 * 球员个人荣誉汇总（个人驾驶舱「个人荣誉」模块）：全租户生涯已结束赛事的荣誉，
 * 条目按赛事结束日期（回退开始日期）倒序、再按赛事 ID 倒序；与顶部球队/联盟/赛事筛选无关。
 *
 * <p>{@code bestLineupCount} 为最佳阵容入选次数，{@code awardCount} 为个人奖项获奖数，
 * {@code total} 为二者之和（同一赛事可同时有多项荣誉）；无荣誉时 {@code items} 为空列表。</p>
 */
public record PlayerHonorsDto(
        Long playerId,
        int total,
        int bestLineupCount,
        int awardCount,
        List<PlayerHonorItemDto> items) {
}
