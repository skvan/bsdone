-- Issue #751 P3：联盟结构化地区（省/市 adcode），作为「联盟分区归属 + 参赛球队默认地区」的真值来源。
-- 默认/覆盖口径：参赛球队两 adcode 均为空时可由 POST /league/{id}/sync-team-regions 回填联盟值；
-- 球队自身已有任一 adcode 时以球队为准（跨区参赛把球队 adcode 改成异地即生效，联盟不变）。
-- 注意：sys_china_region 的数据由 ChinaRegionDataRunner（CommandLineRunner）在启动后才导入，
--       Flyway 迁移执行时该表为空，故此处不做任何与区划表相关的回填/校验。
-- 不加索引：bs_league 为租户内极小表（联盟行数远小于球队/比赛），按区过滤走「先查 id 集合再分页」
--       路径（LeagueRepository.findIdsByRegion），全表谓词扫描成本可忽略；且无下游 join 场景，
--       与 V20261203100000 中 bs_team 两列建索引的考量不同。
ALTER TABLE bs_league ADD COLUMN IF NOT EXISTS province_adcode VARCHAR(12);
ALTER TABLE bs_league ADD COLUMN IF NOT EXISTS city_adcode VARCHAR(12);

COMMENT ON COLUMN bs_league.province_adcode IS '省份行政区划代码（6位，关联 sys_china_region.adcode）；联盟分区归属真值来源，可回填参赛球队默认地区';
COMMENT ON COLUMN bs_league.city_adcode IS '市行政区划代码（6位，关联 sys_china_region.adcode）';
