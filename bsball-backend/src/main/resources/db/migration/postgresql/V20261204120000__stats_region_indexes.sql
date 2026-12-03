-- Issue #751 P2：统计榜 / 积分榜 / 明星球员按大区过滤所需的球队定向索引。
-- 背景：
--   1) 个人榜（batting / pitching / fielding / fielding-positions）先把 region 解析为球队 id 集合，
--      再以 bs_player(team_id) IN (teamIds) 收窄，需要 team_id 单列索引；
--   2) 球队榜与位置榜经 bs_game_player_stat 按球队聚合，查询条件为 team_id IN (...)（并关联 game_id），
--      需要 (team_id, game_id) 复合索引。
-- 既有索引核对结论（不重复创建）：
--   - bs_player 仅有 idx_bs_player_tenant_id(tenant_id)、idx_bs_player_user_id(user_id)，
--     无 team_id 前缀索引，故新建；
--   - bs_game_player_stat 仅有 idx_bs_game_player_stat_game_player_role
--     (game_id, player_id, team_id, is_pitcher)，team_id 非前缀列，无法服务按球队定向过滤，故新建。
-- 索引均与查询的软删条件 deleted_at IS NULL 对齐；IF NOT EXISTS 保证幂等。

CREATE INDEX IF NOT EXISTS idx_bs_player_team_id
    ON bs_player (team_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_bs_game_player_stat_team_game
    ON bs_game_player_stat (team_id, game_id) WHERE deleted_at IS NULL;
