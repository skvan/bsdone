package com.bsball.mapper;

import com.bsball.model.dto.ClubhouseAbilityStatRow;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ClubhouseAbilityMapper {

    /**
     * 取当前租户、运动类型下存在统计行的联盟桶集合（0 表示未归属联盟）。
     *
     * @param tenantId 租户 ID
     * @param gameMode 运动类型（BASEBALL/SOFTBALL）
     * @return 去重后的联盟 ID 列表
     */
    List<Long> selectLeagueKeys(@Param(value = "tenantId") Long tenantId,
            @Param(value = "gameMode") String gameMode);

    /**
     * 按租户、运动类型与可选范围取统计行；只包含正式赛事且计入排行的比赛。
     *
     * @param tenantId 租户 ID
     * @param gameMode 运动类型（BASEBALL/SOFTBALL）
     * @param playerId 球员 ID，可空（快照生成时为全量）
     * @param teamId   球队 ID，可空
     * @param eventIds 赛事集合，可空
     * @param leagueId 联盟桶 ID，可空（快照生成时传具体桶，含 0 表示无联盟）
     * @return 按球员、日期、比赛、统计行排序的原始统计行
     */
    List<ClubhouseAbilityStatRow> selectStatRows(@Param(value = "tenantId") Long tenantId,
            @Param(value = "gameMode") String gameMode,
            @Param(value = "playerId") Long playerId,
            @Param(value = "teamId") Long teamId,
            @Param(value = "eventIds") List<Long> eventIds,
            @Param(value = "leagueId") Long leagueId);
}
