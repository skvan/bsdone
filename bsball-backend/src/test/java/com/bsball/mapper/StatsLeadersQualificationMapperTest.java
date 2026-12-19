package com.bsball.mapper;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * Issue #763：排行榜「去上榜条件」Mapper SQL 结构护栏。
 *
 * 不连库：仅解析 StatsLeadersMapper.xml 并检查动态 SQL 产物，断言：
 *  - 打击/投球/位置守备三个有资格线的榜单 SELECT 均产出 qualified 列（按标准线判定）；
 *  - applyQualification=false 且未按守位筛选时，打击榜保留「有统计记录」基础过滤（> 0）；
 *  - applyQualification=true 时打击榜维持资格线 HAVING（既有语义不变）；
 *  - 按守位筛选时两条 HAVING 分支均关闭（既有「位置筛选跳过资格线」行为不变）。
 */
@DisplayName("StatsLeaders Mapper：去上榜条件开关与 qualified 列（#763）")
class StatsLeadersQualificationMapperTest {

    private static final String STATS_LEADERS = "mapper/StatsLeadersMapper.xml";

    private static Configuration configuration;

    @BeforeAll
    static void parseMapper() throws Exception {
        configuration = new Configuration();
        configuration.setDatabaseId("PostgreSQL");
        try (InputStream in = Resources.getResourceAsStream(STATS_LEADERS)) {
            new XMLMapperBuilder(in, configuration, STATS_LEADERS, configuration.getSqlFragments()).parse();
        }
    }

    private static String boundSql(String statementId, Map<String, Object> params) {
        MappedStatement statement = configuration.getMappedStatement(statementId);
        BoundSql boundSql = statement.getBoundSql(params);
        return boundSql.getSql().replaceAll("\\s+", " ").trim();
    }

    private static Map<String, Object> battingParams(boolean applyQualification) {
        Map<String, Object> params = baseParams();
        params.put("applyQualification", Boolean.valueOf(applyQualification));
        params.put("orderBySql", "avg DESC");
        params.put("limit", 20);
        params.put("offset", 0L);
        return params;
    }

    private static Map<String, Object> pitchingParams(boolean applyQualification) {
        Map<String, Object> params = baseParams();
        params.put("applyQualification", Boolean.valueOf(applyQualification));
        params.put("orderBySql", "era ASC");
        params.put("limit", 20);
        params.put("offset", 0L);
        return params;
    }

    private static Map<String, Object> baseParams() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("eventId", null);
        params.put("eventIds", null);
        params.put("years", null);
        params.put("teamIds", null);
        params.put("playerKeyword", null);
        params.put("positionCode", null);
        params.put("homeAway", null);
        params.put("batterHand", null);
        params.put("pitcherHand", null);
        params.put("gameMode", null);
        return params;
    }

    private static String havingSection(String sql) {
        int idx = sql.indexOf("HAVING");
        return idx >= 0 ? sql.substring(idx) : "";
    }

    @Test
    @DisplayName("打击榜：SELECT 恒产出 qualified 列（按标准线 PA >= CEIL(应赛场次*1.3) 判定）")
    void battingSelectAlwaysProducesQualified() {
        String sql = boundSql("com.bsball.mapper.StatsLeadersMapper.selectBattingLeadersPage", battingParams(false));
        assertTrue(sql.contains("AS qualified"), "打击榜 SELECT 缺少 qualified 列：" + sql);
        assertTrue(sql.contains("CEIL(COALESCE(MAX(tsg.scheduled_games), 0) * 1.3)"),
                "打击榜 qualified 未按标准线公式判定：" + sql);
    }

    @Test
    @DisplayName("打击榜：applyQualification=false 且未按守位筛选时保留 > 0 基础过滤、去掉资格线")
    void battingDisabledKeepsBasicRowFilterOnly() {
        String sql = boundSql("com.bsball.mapper.StatsLeadersMapper.selectBattingLeadersPage", battingParams(false));
        String having = havingSection(sql);
        assertTrue(having.contains("HAVING COALESCE(SUM(s.pa), SUM(s.ab), 0) > 0"),
                "去门槛后缺少有统计记录基础过滤：" + sql);
        assertFalse(having.contains("CEIL"), "去门槛后 HAVING 仍残留资格线比较：" + having);
    }

    @Test
    @DisplayName("打击榜：applyQualification=true 维持既有资格线 HAVING 语义")
    void battingEnabledKeepsQualificationHaving() {
        String sql = boundSql("com.bsball.mapper.StatsLeadersMapper.selectBattingLeadersPage", battingParams(true));
        String having = havingSection(sql);
        assertTrue(having.contains("HAVING COALESCE(SUM(s.pa), SUM(s.ab), 0) >="), "开启资格线时 HAVING 缺失：" + having);
        assertTrue(having.contains("CEIL"), "开启资格线时门槛公式缺失：" + having);
    }

    @Test
    @DisplayName("打击榜：按守位筛选时两条 HAVING 分支均关闭（既有跳过资格线行为不变）")
    void battingWithPositionSkipsBothHavings() {
        Map<String, Object> params = battingParams(false);
        params.put("positionCode", "CF");
        String sql = boundSql("com.bsball.mapper.StatsLeadersMapper.selectBattingLeadersPage", params);
        assertFalse(sql.contains("HAVING"), "按守位筛选不应套用任何 HAVING：" + sql);
        assertTrue(sql.contains("AS qualified"), "按守位筛选时仍应产出 qualified 列（供前端标注）：" + sql);
    }

    @Test
    @DisplayName("投球榜：SELECT 恒产出 qualified 列（按标准线 出局数 >= 应赛场次*3 判定），去门槛保留基础过滤")
    void pitchingSelectProducesQualifiedAndKeepsBasicFilter() {
        String sql = boundSql("com.bsball.mapper.StatsLeadersMapper.selectPitchingLeadersPage",
                pitchingParams(false));
        String having = havingSection(sql);
        assertTrue(sql.contains("AS qualified"), "投球榜 SELECT 缺少 qualified 列：" + sql);
        assertTrue(sql.contains("COALESCE(MAX(tsg.scheduled_games), 0) * 3"), "投球榜 qualified 未按标准线判定：" + sql);
        assertTrue(having.contains("HAVING COALESCE(SUM(") && having.contains("> 0"),
                "投球榜去门槛后应保留 outs > 0 基础过滤：" + having);
        assertFalse(having.contains("tsg.scheduled_games"),
                "applyQualification=false 时投球榜 HAVING 不应保留资格线阈值：" + having);
    }

    @Test
    @DisplayName("位置守备榜：qualified 按标准线参数（9）判定，与请求 minOuts 解耦")
    void fieldingPositionsQualifiedUsesStandardLineParam() {
        Map<String, Object> params = baseParams();
        params.put("minOuts", Integer.valueOf(0));
        params.put("qualificationMinOuts", Integer.valueOf(9));
        params.put("orderBySql", "outs DESC");
        params.put("limit", 20);
        params.put("offset", 0L);
        String sql = boundSql("com.bsball.mapper.StatsLeadersMapper.selectFieldingPositionLeadersPage", params);
        assertTrue(sql.contains("AS qualified"), "位置守备榜 SELECT 缺少 qualified 列：" + sql);
        // BoundSql 参数化后 minOuts=0 与 qualificationMinOuts=9 均以 ? 出现；HAVING 门槛为 minOuts，qualified 为标准线
        assertTrue(sql.contains("HAVING COALESCE(SUM(f.outs), 0) >= ?"), "位置守备榜 HAVING 门槛缺失：" + sql);
        assertTrue(sql.contains(">= ? THEN true"), "位置守备榜 qualified 未按标准线参数判定：" + sql);
    }
}
