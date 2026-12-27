package com.bsball.model.dto;

import java.util.List;

/**
 * 公开赛事荣誉视图（Issue #832）：门户公开只读荣誉页用。
 * <p>仅下发生效（系统推荐叠加人工调整）的最佳阵容与个人奖项，不含管理端候选池与出场球员池；
 * {@code player} 为空表示该位置/奖项暂无人选。
 */
public record EventHonorsPublicDto(
        Long eventId,
        String eventName,
        String gameMode,
        List<EventHonorsPublicSlotDto> slots,
        List<EventHonorsPublicAwardDto> awards) {
}
