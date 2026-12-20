package com.bsball.mapper;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * PR #812 评审 Major 1 / Minor 5：PlayerStatsMapper SQL 结构断言。
 * <ul>
 *   <li>gameLogSelectBody：rankingOnly=true（排行/生涯里程碑复用）必须排除非 official 赛事，
 *       与生涯合计 rankingScopeFilter 同口径；rankingOnly=false（展示口径，D2 豁免）不过滤。</li>
 *   <li>rankingScopeFilter（生涯合计口径）静态含 event_scope 谓词。</li>
 * </ul>
 */
@DisplayName("PR #812 Major 1：gameLog rankingOnly 排行/里程碑口径含 event_scope 过滤")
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
    @DisplayName("rankingOnly=false：gameLog 为展示口径（D2 豁免）——靠 SQL 短路不过滤，排行分支含双谓词")
    void gameLogDisplayModeKeepsAllGames() throws IOException {
        String sql = parse().getMappedStatement(NS + "selectGameLog")
                .getBoundSql(params(false)).getSql();
        assertTrue(sql.contains("(? = false OR (COALESCE(g.include_stats_in_ranking, true) = true"),
                "展示口径靠 SQL 短路（占位符 = false OR ...），条件结构缺失");
        assertTrue(sql.contains("AND COALESCE(e.event_scope, 'official') = 'official'))"),
                "排行分支须同时收口 include_stats_in_ranking 与 event_scope");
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
}
