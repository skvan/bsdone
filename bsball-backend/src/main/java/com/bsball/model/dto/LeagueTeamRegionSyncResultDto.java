/*
 * Issue #751 P3：POST /league/{id}/sync-team-regions 返回 DTO。
 *
 * 语义：把联盟的省/市 adcode 回填给「两 adcode 均为空」的参赛球队（默认值语义，绝不覆盖）；
 * 已有任一 adcode 的球队计入 skipped（reason 说明跳过原因），幂等可重复执行。
 */
package com.bsball.model.dto;

import java.util.List;

public record LeagueTeamRegionSyncResultDto(
        Long leagueId,
        Adcodes leagueAdcodes,
        List<TeamUpdate> updated,
        List<TeamSkip> skipped,
        int updatedCount,
        int skippedCount) {

    /** 省/市 adcode 对（联盟侧或球队侧通用；回填场景 before 恒为 null/null）。 */
    public record Adcodes(String provinceAdcode, String cityAdcode) {
    }

    /** 已回填的球队：before 为回填前的地区（两列皆空），after 为联盟的省/市 adcode。 */
    public record TeamUpdate(Long teamId, String teamName, Adcodes before, Adcodes after) {
    }

    /** 被跳过的球队及原因（球队自身已有 adcode / 不存在或已删除 / 跨租户脏数据）。 */
    public record TeamSkip(Long teamId, String teamName, String reason) {
    }
}
