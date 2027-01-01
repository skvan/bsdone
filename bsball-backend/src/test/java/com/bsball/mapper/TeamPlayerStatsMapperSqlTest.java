package com.bsball.mapper;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("任务 #37：team player-stats SQL 结构（资格线关闭 / bs_player_team 当前段 / PG 列名）")
class TeamPlayerStatsMapperSqlTest {

    private static final String NS = "com.bsball.mapper.StatsLeadersMapper.";

    private static Configuration parse(String databaseId) throws IOException {
        Configuration configuration = new Configuration();
        configuration.setDatabaseId(databaseId);
        try (InputStream in = TeamPlayerStatsMapperSqlTest.class
                .getResourceAsStream("/mapper/StatsLeadersMapper.xml")) {
            assertNotNull(in, "缺少资源 /mapper/StatsLeadersMapper.xml");
            new XMLMapperBuilder(in, configuration, "mapper/StatsLeadersMapper.xml",
                    configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private static Map<String, Object> params() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("teamId", 2L);
        params.put("eventId", null);
        params.put("eventIds", null);
        params.put("years", null);
        params.put("gameMode", null);
        params.put("internalView", false);
        params.put("orderBySql", "q.playerId DESC, q.playerid ASC");
        params.put("limit", 20);
        params.put("offset", 0L);
        return params;
    }

    private static String sql(Configuration configuration, String id, Map<String, Object> params) {
        return configuration.getMappedStatement(NS + id).getBoundSql(params).getSql();
    }

    @Test
    @DisplayName("不套资格线：无 HAVING / scheduled_games；名册走 bs_player_team 当前段而非 p.team_id")
    void noQualificationLineAndCurrentRosterScope() throws IOException {
        String sql = sql(parse(null), "selectTeamPlayerStatsPage", params());
        String upper = sql.toUpperCase();
        assertFalse(upper.contains("HAVING"), "player-stats 不得套用排行资格线 HAVING");
        assertFalse(sql.contains("scheduled_games"), "player-stats 不得引用 scheduled_games");
        assertTrue(sql.contains("FROM bs_player_team pt"), "名册应以 bs_player_team 为主表");
        assertTrue(sql.contains("pt.deleted_at IS NULL"), "缺少 deleted_at IS NULL 谓词");
        assertTrue(sql.contains("pt.is_current = true"), "缺少 is_current = true 谓词");
        assertTrue(sql.contains("pt.team_id = ?"), "缺少 pt.team_id 谓词");
        assertTrue(sql.contains("p.tenant_id = ?"), "缺少租户过滤");
        assertTrue(sql.contains("t.tenant_id = ?"), "缺少球队租户过滤（同租户校验）");
        assertTrue(sql.contains("t.deleted_at IS NULL"), "缺少球队未软删过滤");
        assertFalse(sql.contains("p.team_id"), "不得使用旧镜像 p.team_id 判定名册");
    }

    @Test
    @DisplayName("无逐场纪录者仍回传：聚合子查询 LEFT JOIN + 数值 COALESCE 0")
    void zeroRecordPlayersKeptViaLeftJoin() throws IOException {
        String sql = sql(parse(null), "selectTeamPlayerStatsPage", params());
        assertTrue(sql.contains(") b ON b.player_id = pt.player_id"), "打击聚合应为 LEFT JOIN");
        assertTrue(sql.contains(") pi ON pi.player_id = pt.player_id"), "投球聚合应为 LEFT JOIN");
        assertTrue(sql.contains("COALESCE(b.gp, 0) AS battingGp"));
        assertTrue(sql.contains("COALESCE(pi.gp, 0) AS pitchingGp"));
        assertTrue(sql.contains("COALESCE(b.pa, 0) AS pa"));
        assertTrue(sql.contains("COALESCE(pi.ip, 0) AS ip"));
        assertTrue(sql.contains("pt.is_current AS isCurrent"), "应输出 isCurrent 供前端判定");
    }

    @Test
    @DisplayName("PostgreSQL 分支复用旧列名；默认分支使用新列名")
    void postgresBranchUsesLegacyColumns() throws IOException {
        String pg = sql(parse("PostgreSQL"), "selectTeamPlayerStatsPage", params());
        assertTrue(pg.contains("s.pitchh"), "PG 分支应使用 s.pitchh");
        assertTrue(pg.contains("s.pitchr"), "PG 分支应使用 s.pitchr");
        assertTrue(pg.contains("s.unearnedr"), "PG 分支应使用 s.unearnedr");
        assertTrue(pg.contains("s.pendingr"), "PG 分支应使用 s.pendingr");
        assertFalse(Pattern.compile("s\\.pitch_h\\b").matcher(pg).find(),
                "PG 分支不得引用 s.pitch_h（s.pitch_hr/s.pitch_hbp 除外）");
        assertFalse(Pattern.compile("s\\.unearned_r\\b").matcher(pg).find(),
                "PG 分支不得引用 s.unearned_r");

        String def = sql(parse(null), "selectTeamPlayerStatsPage", params());
        assertTrue(Pattern.compile("s\\.pitch_h\\b").matcher(def).find(), "默认分支应使用 s.pitch_h");
        assertTrue(Pattern.compile("s\\.pitch_r\\b").matcher(def).find(), "默认分支应使用 s.pitch_r");
    }

    @Test
    @DisplayName("赛事 / 年份 / gameMode 过滤条件按参数渲染")
    void gameFiltersRenderedWhenParamsPresent() throws IOException {
        Map<String, Object> params = params();
        params.put("eventId", 5L);
        params.put("eventIds", List.of(1L, 2L));
        params.put("years", List.of("2025", "2026"));
        params.put("gameMode", "SOFTBALL");
        String sql = sql(parse(null), "selectTeamPlayerStatsPage", params);
        assertTrue(sql.contains("g.event_id = ?"), "eventId 未渲染");
        assertTrue(sql.contains("g.event_id IN"), "eventIds 未渲染");
        assertTrue(sql.contains("SUBSTR(COALESCE(g.gameday, g.game_time), 1, 4) ="), "years 未渲染");
        assertTrue(sql.contains("COALESCE(NULLIF(e.game_mode, ''), 'BASEBALL') = ?"), "gameMode 未渲染");
    }

    @Test
    @DisplayName("count 与分页查询同名册口径；count 不依赖逐场统计")
    void countUsesSameRosterScope() throws IOException {
        Configuration configuration = parse(null);
        String count = sql(configuration, "countTeamPlayerStats", params());
        assertTrue(count.contains("FROM bs_player_team pt"));
        assertTrue(count.contains("pt.deleted_at IS NULL"));
        assertTrue(count.contains("pt.is_current = true"));
        assertTrue(count.contains("pt.team_id = ?"));
        assertTrue(count.contains("p.tenant_id = ?"));
        assertTrue(count.contains("t.tenant_id = ?"), "count 缺少球队租户过滤");
        assertTrue(count.contains("t.deleted_at IS NULL"), "count 缺少球队未软删过滤");
        assertFalse(count.contains("bs_game_player_stat"), "名册总数不应依赖逐场统计表");
        assertFalse(count.toUpperCase().contains("HAVING"));

        String page = sql(configuration, "selectTeamPlayerStatsPage", params());
        assertTrue(page.contains("ORDER BY q.playerId DESC, q.playerid ASC"), "排序未生效");
        assertTrue(page.contains("LIMIT ? OFFSET ?"), "分页未生效");
    }

    @Test
    @DisplayName("PR #812 Minor 5：internalView=false（门户上下文）渲染 otherwise 分支——含 include_stats_in_ranking 与 event_scope 双谓词")
    void portalViewRendersOfficialScopePredicates() throws IOException {
        Configuration configuration = parse(null);
        String page = sql(configuration, "selectTeamPlayerStatsPage", params());
        assertTrue(page.contains("COALESCE(g.include_stats_in_ranking, true) = true"),
                "门户上下文须过滤不计排行比赛（teamRosterGameFilter otherwise 分支）");
        assertTrue(page.contains("COALESCE(e.event_scope, 'official') = 'official'"),
                "门户上下文须排除非 official 赛事");
    }

    @Test
    @DisplayName("Issue #873：internalView=true（管理上下文）看正式赛事全部 + 本队归属私人赛事，不渲染 include_stats_in_ranking 谓词")
    void internalViewRendersNoScopePredicates() throws IOException {
        Configuration configuration = parse(null);
        Map<String, Object> params = params();
        params.put("internalView", true);
        String page = sql(configuration, "selectTeamPlayerStatsPage", params);
        assertTrue(page.contains("e.event_scope = 'team_private' AND e.owner_team_id"),
                "管理上下文仅纳入本队归属私人赛事（Issue #873），他队私人赛事不可见");
        assertTrue(page.contains("COALESCE(e.event_scope, 'official') = 'official'"),
                "管理上下文仍纳入正式赛事（含不计排行比赛）");
        assertFalse(page.contains("include_stats_in_ranking"),
                "管理上下文含不计排行正式比赛，不得渲染 include_stats_in_ranking 谓词");
    }
}