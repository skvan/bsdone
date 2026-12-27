package com.bsball.model.dto;

import java.util.Map;

/**
 * 赛事荣誉球员视图（Issue #307）。
 * <p>{@code teamId/teamName} 为球员在本赛事的归属队：人工行球员优先取保存时的球队快照，
 * 其次按本赛事出场场次最多取（并列取球队 ID 小者），最后回落球员当前所属队。
 * <p>{@code score}：击球员/银棒奖为 OPS，投手为 ERA，金手套为守备率（百分数）；
 * {@code qualified} 表示是否达到该奖项/位置的评选门槛；{@code stats} 为展示用关键数据。
 * <p>{@code avatar/throwHand/batHand/primaryPosition/teamLogo} 为球员卡展示资料；{@code teamLogo}
 * 为归属队队徽地址；{@code primaryPosition} 取档案守位首项（无则回退守备位置 positions）。
 * <p>出场球员池（participants）的 {@code stats} 为分组结构：{@code batting/pitching/fielding}
 * 三个子 Map（无该组数据时为 null），{@code score/qualified} 为 null。
 */
public record EventHonorsPlayerDto(
        Long playerId,
        String playerName,
        String number,
        Long teamId,
        String teamName,
        Double score,
        Boolean qualified,
        Map<String, Object> stats,
        String avatar,
        String throwHand,
        String batHand,
        String primaryPosition,
        String teamLogo) {
    public EventHonorsPlayerDto(Long playerId, String playerName, String number, Long teamId,
            String teamName, Double score, Boolean qualified, Map<String, Object> stats) {
        this(playerId, playerName, number, teamId, teamName, score, qualified, stats,
                null, null, null, null, null);
    }
}
