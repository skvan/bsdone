package com.bsball.mapper;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * PR #812 评审 Major 1 / Minor 5 / Issue #770 SQL 结构断言。
 * <ul>
 *   <li>gameLogSelectBody：公开口径恒排除 team_private 赛事（event_scope 恒 official）；
 *       rankingOnly=true（排行/里程碑复用）仍过滤 include_stats_in_ranking，
 *       rankingOnly=false（展示口径，D2 豁免）仅豁免 include_stats_in_ranking。</li>
 *   <li>selectPrivatePlayerGameLog：MY TEAM 私人纪录专属日志只取 team_private 且不过滤 include_stats_in_ranking。</li>
 *   <li>rankingScopeFilter（生涯合计口径）静态含 event_scope 谓词。</li>
 *   <li>selectTeamNamesByPlayerEvents：GAP-4 防御恒排除 team_private。</li>
 * </ul>
 */
@DisplayName("Issue #770：gameLog 公开口径恒排除 team_private，私人日志走专属 select")
class PlayerStatsMapperSqlTest {

    private static final String NS = "com.bsball.mapper.PlayerStatsMapper.";

    private static Configuration parse() throws IOException {
        Configuration configuration = new Configuration();
        try (InputStream in = PlayerStatsMapperSqlTest.class
                .getResourceAsStream("/mapper/PlayerStatsMapper.xml")) {
            assertNotNull(in, "缺少资源 /mapper/PlayerStatsMapper.xml");
            new XMLMapperBuilder(in, configuration, "mapper/PlayerStatsMapper.xml",
                    configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private static Map<String, Object> params(boolean rankingOnly) {
        Map<String, Object> params = new HashMap<>();
        params.put("playerId", 7L);
        params.put("tenantId", 1L);
        params.put("limit", 30);
        params.put("gameMode", null);
        params.put("rankingOnly", rankingOnly);
        return params;
    }

    @Test
    @DisplayName("rankingOnly=true：gameLog 同时过滤 include_stats_in_ranking 与 event_scope（里程碑不收私人比赛）")
    void gameLogRankingOnlyFiltersEventScope() throws IOException {
        String sql = parse().getMappedStatement(NS + "selectGameLog")
                .getBoundSql(params(true)).getSql();
        assertTrue(sql.contains("COALESCE(g.include_stats_in_ranking, true) = true"),
                "rankingOnly=true 缺少 include_stats_in_ranking 过滤");
        assertTrue(sql.contains("COALESCE(e.event_scope, 'official') = 'official'"),
                "rankingOnly=true 必须排除非 official 赛事（与生涯合计 rankingScopeFilter 同口径）");
    }

    @Test
    @DisplayName("rankingOnly=false：展示分支仍保留 include_stats_in_ranking 豁免，但 event_scope 恒 official")
    void gameLogDisplayModeKeepsRankingExemptionButExcludesPrivate() throws IOException {
        String sql = parse().getMappedStatement(NS + "selectGameLog")
                .getBoundSql(params(false)).getSql();
        assertTrue(sql.contains("AND COALESCE(e.event_scope, 'official') = 'official'"),
                "展示口径也必须恒排除 team_private（event_scope='official' 不可放进 rankingOnly 短路）");
        assertTrue(sql.contains("(? = false OR COALESCE(g.include_stats_in_ranking, true) = true)"),
                "展示分支须保留 D2 豁免：rankingOnly=false 仅豁免 include_stats_in_ranking");
        assertFalse(sql.contains("(? = false OR (COALESCE(g.include_stats_in_ranking, true) = true"),
                "旧结构把 event_scope 包进 rankingOnly 短路，会把 team_private 泄漏到公开 game-log");
    }

    @Test
    @DisplayName("selectPrivatePlayerGameLog：只取 team_private 与 s.team_id，不过滤 include_stats_in_ranking，带 NULLS LAST 排序与 LIMIT")
    void privatePlayerGameLogSqlShape() throws IOException {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("teamId", 100L);
        params.put("playerId", 7L);
        params.put("limit", 30);
        params.put("gameMode", "BASEBALL");
        String sql = parse().getMappedStatement(NS + "selectPrivatePlayerGameLog")
                .getBoundSql(params).getSql();

        assertTrue(sql.contains("e.event_scope = 'team_private'"), "私人日志必须仅取 team_private 赛事");
        assertTrue(sql.contains("s.team_id = ?"), "私人日志须限定代表球队 teamId");
        assertTrue(sql.contains("e.tenant_id = ?"), "私人日志须带租户过滤");
        assertTrue(sql.contains("g.deleted_at IS NULL") && sql.contains("e.deleted_at IS NULL"),
                "私人日志须排除软删比赛与赛事");
        assertTrue(sql.contains("ORDER BY g.gameday DESC NULLS LAST, g.id DESC"),
                "私人日志排序须 gameday DESC NULLS LAST, g.id DESC");
        assertTrue(sql.contains("LIMIT ?"), "传入 limit 时须下推 LIMIT");
        assertTrue(sql.contains("COALESCE(NULLIF(e.game_mode, ''), 'BASEBALL') = ?"),
                "传入 gameMode 时须走共享 gameModeFilter");
        assertFalse(sql.contains("include_stats_in_ranking"),
                "私人日志不过滤 include_stats_in_ranking（私人快录默认不计排行仍展示）");
        assertFalse(sql.contains("? = false"), "私人日志不复用公开 gameLog 的 rankingOnly 短路");
        assertTrue(sql.contains("tm.name AS teamName"), "私人日志复用公共 gameLogColumnsFrom 列定义");
    }

    @Test
    @DisplayName("selectPrivatePlayerGameLog：limit 缺省（null）不输出 LIMIT")
    void privatePlayerGameLogWithoutLimitOmitsLimitClause() throws IOException {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("teamId", 100L);
        params.put("playerId", 7L);
        params.put("limit", null);
        params.put("gameMode", null);
        String sql = parse().getMappedStatement(NS + "selectPrivatePlayerGameLog")
                .getBoundSql(params).getSql();
        assertFalse(sql.contains("LIMIT"), "limit 为 null 时不应生成 LIMIT");
        assertFalse(sql.contains("COALESCE(NULLIF(e.game_mode"),
                "gameMode 为 null 时不应生成 gameModeFilter");
    }

    @Test
    @DisplayName("rankingScopeFilter（生涯合计口径）：静态含 event_scope='official' 谓词")
    void rankingScopeFilterContainsEventScope() throws IOException {
        String xml = new String(PlayerStatsMapperSqlTest.class.getResourceAsStream(
                "/mapper/PlayerStatsMapper.xml").readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        int start = xml.indexOf("<sql id=\"rankingScopeFilter\">");
        int end = xml.indexOf("</sql>", start);
        assertTrue(start >= 0 && end > start, "缺少 rankingScopeFilter 片段");
        String fragment = xml.substring(start, end);
        assertTrue(fragment.contains("COALESCE(e.event_scope, 'official') = 'official'"),
                "生涯合计口径 rankingScopeFilter 必须排除非 official 赛事");
    }

    @Test
    @DisplayName("GAP-4 防御：selectTeamNamesByPlayerEvents 补 official 口径过滤（排除 team_private）")
    void teamNamesByPlayerEventsExcludesPrivate() throws IOException {
        Map<String, Object> params = new HashMap<>();
        params.put("playerId", 7L);
        params.put("tenantId", 1L);
        params.put("eventIds", List.of(11L));
        params.put("gameMode", null);
        params.put("teamId", null);
        String sql = parse().getMappedStatement(NS + "selectTeamNamesByPlayerEvents")
                .getBoundSql(params).getSql();
        assertTrue(sql.contains("COALESCE(e.event_scope, 'official') = 'official'"),
                "selectTeamNamesByPlayerEvents 必须排除 team_private 赛事");
    }
}
