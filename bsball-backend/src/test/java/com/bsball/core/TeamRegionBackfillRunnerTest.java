/*
 * Issue #751 P0 合规补齐：TeamRegionBackfillRunner 纯单元测试。
 *
 * 覆盖分支：
 *  - importChinaRegion=false：直接跳过，不查区划表；
 *  - 区划表为空：仅执行 count 查询后跳过，不发起任何 UPDATE；
 *  - 有数据：依次执行「按市回填」「按省回填」两条 UPDATE，且 SQL 均带幂等守卫
 *    （仅填 province_adcode 与 city_adcode 均为空的球队）；
 *  - 执行异常：吞掉异常不向外抛（启动期不阻断应用）。
 *
 * 风格：Mockito mock EntityManager/Query/InitSeedProperties，不启动 Spring、不连库。
 */
package com.bsball.core;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.config.InitSeedProperties;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("TeamRegionBackfillRunner：球队省/市 adcode 启动期回填")
class TeamRegionBackfillRunnerTest {

    @Mock
    private EntityManager entityManager;
    @Mock
    private InitSeedProperties initSeedProperties;
    @InjectMocks
    private TeamRegionBackfillRunner runner;
    @Captor
    private ArgumentCaptor<String> sqlCaptor;

    private Query queryReturning(Object singleResult) {
        Query query = mock(Query.class);
        when(query.getSingleResult()).thenReturn(singleResult);
        return query;
    }

    @Test
    @DisplayName("关闭区划导入开关时直接跳过，不查询区划表")
    void skipsWhenImportChinaRegionDisabled() {
        when(initSeedProperties.isImportChinaRegion()).thenReturn(false);

        runner.run();

        verify(entityManager, never()).createNativeQuery(anyString());
    }

    @Test
    @DisplayName("区划表为空时仅执行 count 查询后跳过，不执行回填 UPDATE")
    void skipsWhenRegionTableEmpty() {
        when(initSeedProperties.isImportChinaRegion()).thenReturn(true);
        Query countQuery = queryReturning(0L);
        when(entityManager.createNativeQuery(anyString())).thenReturn(countQuery);

        runner.run();

        verify(entityManager, times(1)).createNativeQuery(anyString());
        verify(entityManager, times(1)).createNativeQuery(sqlCaptor.capture());
        org.junit.jupiter.api.Assertions.assertTrue(
                sqlCaptor.getValue().contains("SELECT count(*) FROM sys_china_region"),
                "空表分支只应执行区划表计数查询");
    }

    @Test
    @DisplayName("区划表有数据时依次执行按市、按省两条幂等回填 UPDATE")
    void executesTwoBackfillUpdatesWhenRegionRowsPresent() {
        Query countQuery = queryReturning(31L);
        Query byCityQuery = mock(Query.class);
        Query byProvinceQuery = mock(Query.class);
        when(byCityQuery.executeUpdate()).thenReturn(5);
        when(byProvinceQuery.executeUpdate()).thenReturn(3);
        when(initSeedProperties.isImportChinaRegion()).thenReturn(true);
        when(entityManager.createNativeQuery(anyString()))
                .thenReturn(countQuery, byCityQuery, byProvinceQuery);

        runner.run();

        verify(entityManager, times(3)).createNativeQuery(sqlCaptor.capture());
        java.util.List<String> sqls = sqlCaptor.getAllValues();
        String byCitySql = sqls.get(1);
        String byProvinceSql = sqls.get(2);
        org.junit.jupiter.api.Assertions.assertTrue(byCitySql.contains("SET city_adcode = c.adcode, province_adcode = c.parent_adcode")
                && byCitySql.contains("c.level = 2"), "第二条应为按市级区划回填省/市 adcode");
        org.junit.jupiter.api.Assertions.assertTrue(byProvinceSql.contains("SET province_adcode = p.adcode")
                && byProvinceSql.contains("p.level = 1"), "第三条应为按省级区划回填 province_adcode");
        org.junit.jupiter.api.Assertions.assertTrue(
                byCitySql.contains("t.province_adcode IS NULL AND t.city_adcode IS NULL")
                        && byProvinceSql.contains("t.province_adcode IS NULL AND t.city_adcode IS NULL"),
                "两条回填 SQL 均须保留「两列皆空才填」的幂等守卫");
        verify(byCityQuery, times(1)).executeUpdate();
        verify(byProvinceQuery, times(1)).executeUpdate();
    }

    @Test
    @DisplayName("回填过程抛异常时吞掉不向外抛，避免阻断启动")
    void swallowsExceptionFromBackfill() {
        when(initSeedProperties.isImportChinaRegion()).thenReturn(true);
        Query brokenQuery = mock(Query.class);
        when(brokenQuery.getSingleResult()).thenThrow(new IllegalStateException("relation does not exist"));
        when(entityManager.createNativeQuery(anyString())).thenReturn(brokenQuery);

        assertDoesNotThrow(() -> runner.run());
    }
}
