package com.bsball.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class StatsLeadersOrderByTest {

    @Test
    @DisplayName("非法排序字段回退默认值，输出不包含注入 payload")
    void rejectsInjectionPayload() {
        String order = StatsLeadersOrderBy.batting("avg; DROP TABLE bs_game_player_stat", "asc");
        assertEquals("CASE WHEN q.avg IS NULL THEN 1 ELSE 0 END, q.avg DESC, q.gp DESC, q.playerid ASC", order);
        assertFalse(order.contains("DROP"));
    }

    @Test
    @DisplayName("合法字段与 asc 方向按白名单拼接")
    void acceptsWhitelistedField() {
        // #763：投球排序与打击榜一致带 NULL 置后守卫（去掉资格线后 whip/era 可能为 NULL）
        assertEquals("CASE WHEN q.era IS NULL THEN 1 ELSE 0 END, q.era ASC, q.gp DESC, q.playerid ASC",
                StatsLeadersOrderBy.pitching("era", "asc"));
    }

    @Test
    @DisplayName("非法排序方向回退 DESC")
    void invalidSortOrderFallsBackDesc() {
        assertTrue(StatsLeadersOrderBy.fieldingPositions("inn", "drop")
                .endsWith("q.outs DESC, q.gp DESC, q.playerid ASC, q.position ASC, q.teamid ASC"));
    }
}
