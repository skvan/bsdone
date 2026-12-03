package com.bsball.core;

import com.bsball.config.InitSeedProperties;
import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Issue #751 P0：按现有 bs_team.city 文本，回填结构化省/市 adcode。
 *
 * 必须在 ChinaRegionDataRunner（@Order 20）之后运行——sys_china_region 的数据由该 Runner 在启动后导入，
 * Flyway 迁移阶段该表仍为空，无法在迁移里回填。本 Runner 幂等：仅填 province_adcode 与 city_adcode 均为空的球队，
 * 采用精确/去行政后缀的保守匹配，匹配不到者留空（分区视图归入「全區」），交由管理端级联手动补录。
 */
@Component
@Order(21)
public class TeamRegionBackfillRunner implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(TeamRegionBackfillRunner.class);
    private final EntityManager entityManager;
    private final InitSeedProperties initSeedProperties;

    public TeamRegionBackfillRunner(EntityManager entityManager, InitSeedProperties initSeedProperties) {
        this.entityManager = entityManager;
        this.initSeedProperties = initSeedProperties;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!this.initSeedProperties.isImportChinaRegion()) {
            return;
        }
        try {
            long regionRows = ((Number) this.entityManager.createNativeQuery("SELECT count(*) FROM sys_china_region").getSingleResult()).longValue();
            if (regionRows == 0L) {
                log.warn("球队地区回填跳过：sys_china_region 为空（区划数据未导入），省/市级联亦将无选项");
                return;
            }
            int byCity = this.entityManager.createNativeQuery(
                    "UPDATE bs_team t SET city_adcode = c.adcode, province_adcode = c.parent_adcode "
                            + "FROM sys_china_region c "
                            + "WHERE c.level = 2 AND t.province_adcode IS NULL AND t.city_adcode IS NULL "
                            + "AND t.city IS NOT NULL AND t.city <> '' "
                            + "AND c.name NOT IN ('\u5e02\u8f96\u533a', '\u53bf', '\u7701\u76f4\u8f96\u53bf\u7ea7\u884c\u653f\u533a\u5212', '\u81ea\u6cbb\u533a\u76f4\u8f96\u53bf\u7ea7\u884c\u653f\u533a\u5212') "
                            + "AND (t.city = c.name OR t.city = regexp_replace(c.name, '(\u5e02|\u5730\u533a|\u81ea\u6cbb\u5dde|\u76df)$', ''))")
                    .executeUpdate();
            int byProvince = this.entityManager.createNativeQuery(
                    "UPDATE bs_team t SET province_adcode = p.adcode "
                            + "FROM sys_china_region p "
                            + "WHERE p.level = 1 AND t.province_adcode IS NULL AND t.city_adcode IS NULL "
                            + "AND t.city IS NOT NULL AND t.city <> '' "
                            + "AND (t.city = p.name OR t.city = regexp_replace(p.name, '(\u7701|\u5e02|\u81ea\u6cbb\u533a|\u7279\u522b\u884c\u653f\u533a)$', ''))")
                    .executeUpdate();
            log.info("球队地区回填：区划表 {} 行；按市匹配 {} 支、按省匹配 {} 支（仅填 adcode 均为空者，其余归入全區）", regionRows, byCity, byProvince);
        } catch (Exception e) {
            log.warn("球队地区回填跳过：{}", e.getMessage());
        }
    }
}
