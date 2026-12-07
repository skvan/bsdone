package com.bsball.model.dto;

import java.util.List;

/**
 * 赛事荣誉视图（Issue #307）：赛事结束后展示系统推荐的最佳阵容与个人奖项，并叠加人工调整。
 * <p>{@code maxTeamScheduledGames} 与门槛元数据：
 * {@code minPa = ceil(最多应赛场次 × 1.3)}、{@code minIp = 最多应赛场次 × 1}、
 * {@code goldGloveMinOuts = 最多应赛场次 × 9}（= 场次 × 3 局 × 3 出局）。
 * {@code slots} 为按运动类型固定顺序的最佳阵容；{@code awards} 为四项个人奖项；
 * {@code participants} 为本赛事全部出场球员池（含打击/投球/守备分组数据）。
 */
public record EventHonorsDto(
        Long eventId,
        String eventName,
        String gameMode,
        String status,
        Integer maxTeamScheduledGames,
        Integer minPa,
        Integer minIp,
        Integer goldGloveMinOuts,
        List<EventHonorsSlotDto> slots,
        List<EventHonorsAwardDto> awards,
        List<EventHonorsPlayerDto> participants) {
}
