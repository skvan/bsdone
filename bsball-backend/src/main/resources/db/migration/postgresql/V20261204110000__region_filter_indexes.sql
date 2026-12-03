-- Issue #751 P1：门户列表按大区/省份过滤所需的连接列索引。
-- 背景：
--   1) /game/list 按 region 过滤时，通过球队子查询命中 home_team_id / away_team_id；
--   2) /player/list 复用「当前球队经历」子查询（bs_player_team is_current = true），
--      叠加大区时按 (player_id, is_current) 定位当前所属球队；
--   3) /team/list 的按区过滤走 bs_team(province_adcode / city_adcode)，
--      索引已在 V20261203100000__team_region_adcode.sql 中创建（idx_bs_team_province_adcode、idx_bs_team_city_adcode）。
-- 命名与既有索引风格一致；均使用 IF NOT EXISTS 保证幂等。
-- 既有 idx_player_team_team_current (team_id) WHERE deleted_at IS NULL AND is_current
-- 已覆盖「按球队 + 当前经历」方向，此处不再重复创建 team_id 复合索引。

CREATE INDEX IF NOT EXISTS idx_bs_game_home_team_id
    ON bs_game (home_team_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_bs_game_away_team_id
    ON bs_game (away_team_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_player_team_player_current
    ON bs_player_team (player_id, is_current) WHERE deleted_at IS NULL;
