-- Issue #751 P3：联盟创建申请单（bs_league_create_request）新增省/市 adcode 两列。
-- 背景：门户自助申请建联盟若走审批链路（portalLeagueCreateRequireApproval=true），
--       此前只透传 name/nameEn/description，申请时填写的省/市 adcode 会丢失，
--       审批通过后联盟地区为空。本次让两字段随申请单落库，approve 时回填 bs_league。
-- 校验口径与 bs_league / bs_team 两列完全同规（实体层 @Size(max=12) + @Pattern("\\d{6,12}")）。
-- 不加索引：申请单为极小表且无按区过滤/join 场景（对齐 V20261206100000 对 bs_league 的考量）。
ALTER TABLE bs_league_create_request ADD COLUMN IF NOT EXISTS province_adcode VARCHAR(12);
ALTER TABLE bs_league_create_request ADD COLUMN IF NOT EXISTS city_adcode VARCHAR(12);

COMMENT ON COLUMN bs_league_create_request.province_adcode IS '省份行政区划代码（6位，关联 sys_china_region.adcode）；门户申请建联盟走审批链路时随申请单透传，审批通过后落库 bs_league.province_adcode';
COMMENT ON COLUMN bs_league_create_request.city_adcode IS '市行政区划代码（6位，关联 sys_china_region.adcode）；随申请单透传，审批通过后落库 bs_league.city_adcode';
