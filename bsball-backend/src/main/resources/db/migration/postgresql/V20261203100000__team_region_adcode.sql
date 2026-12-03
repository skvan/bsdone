-- Issue #751 P0：球队结构化地区（省/市 adcode），作为「分区域展示」过滤的真值来源。
-- 球员地区继承所属球队；未设置 adcode 的球队在分区视图中归入「全區」。
-- 注意：sys_china_region 的数据由 ChinaRegionDataRunner（CommandLineRunner）在启动后才导入，
--       Flyway 迁移执行时该表为空，故此处不回填；回填见 TeamRegionBackfillRunner（@Order 晚于导入）。
ALTER TABLE bs_team ADD COLUMN IF NOT EXISTS province_adcode VARCHAR(12);
ALTER TABLE bs_team ADD COLUMN IF NOT EXISTS city_adcode VARCHAR(12);
CREATE INDEX IF NOT EXISTS idx_bs_team_province_adcode ON bs_team (province_adcode);
CREATE INDEX IF NOT EXISTS idx_bs_team_city_adcode ON bs_team (city_adcode);

COMMENT ON COLUMN bs_team.province_adcode IS '省份行政区划代码（6位，关联 sys_china_region.adcode）；分区域展示真值来源，球员继承所属球队';
COMMENT ON COLUMN bs_team.city_adcode IS '市行政区划代码（6位，关联 sys_china_region.adcode）';
