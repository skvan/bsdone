package com.bsball.model.dto;

import java.util.List;

/**
 * 赛事荣誉保存请求（Issue #307）：按类别全量提交人工选择，{@code playerId=null} 表示恢复系统推荐。
 * <p>{@code selections} 为最佳阵容逐位置选择；{@code awards} 为个人奖项选择
 * （MVP/最佳投手的 position 可省略）。某类别为 null 表示本次不修改该类别；
 * 非 null 时以请求为准全量替换（请求中未出现的既有行会被清除）。
 * <p>{@code expectedVersion} 为读取时 {@code EventHonorsDto.version} 的回传值：
 * 非空时代码在赛事行锁内比对当前人工行指纹，不一致返回业务码 409（避免后写静默覆盖先写）；
 * 缺省/null 表示不做并发校验（兼容旧客户端）。
 * <p>位置大小写/首尾空白与奖项类型由服务端归一化。
 */
public record EventHonorsSaveRequest(List<Selection> selections, List<AwardSelection> awards,
        String expectedVersion) {

    /** 兼容旧调用方：不携带并发版本校验。 */
    public EventHonorsSaveRequest(List<Selection> selections, List<AwardSelection> awards) {
        this(selections, awards, null);
    }

    /** 最佳阵容单个位置的选择。 */
    public record Selection(String position, Long playerId) {
    }

    /** 个人奖项选择；MVP/最佳投手 position 留空。 */
    public record AwardSelection(String awardType, String position, Long playerId) {
    }
}
