-- Issue #751 P2：统计榜 / 积分榜 / 明星球员按大区过滤所需的球队定向索引。
-- 背景：
--   1) 个人榜（batting / pitching / fielding）先把 region 解析为球队 id 集合，
--      再以 bs_player(team_id) IN (teamIds) 收窄，需要 team_id 单列索引（位置榜不查 p.team_id）；
--   2) 球队榜（team-batting / team-pitching / team-fielding）经 bs_game_player_stat 按球队聚合，
--      查询条件为 s.team_id IN (...) 并关联 s.game_id，需要 (team_id, game_id) 复合索引；
--   3) 位置榜（fielding-positions）的事实表是 bs_game_fielding_pos_stat（不是 bs_game_player_stat），
--      查询条件为 f.team_id IN (...) 并关联 f.game_id，同样需要 (team_id, game_id) 复合索引。
-- 既有索引核对结论（不重复创建）：
--   - bs_player 仅有 idx_bs_player_tenant_id(tenant_id)、idx_bs_player_user_id(user_id)，
--     无 team_id 前缀索引，故新建；其软删谓词来自内连接条件 `p.deleted_at IS NULL`，
--     会被下推为 bs_player 的单侧过滤，部分索引可用；
--   - bs_game_player_stat 仅有 idx_bs_game_player_stat_game_player_role
--     (game_id, player_id, team_id, is_pitcher)，team_id 非前缀列，无法服务按球队定向过滤，故新建；
--   - bs_game_fielding_pos_stat 仅有 ux_bs_game_fielding_pos_stat(game_id, team_id, player_id, position)
--     部分唯一索引（前缀 game_id）、ix_bs_game_fielding_pos_stat_game(game_id)
--     与 (tenant_id, player_id|position, ...) 维度索引，team_id 均非前缀列，故新建。
-- 谓词匹配（评审 Minor 2）：
--   球队榜 SQL 的 teamLeaderFilter 只有 `s.team_id IN (...)`，全查询不含 `s.deleted_at` 谓词；
--   部分索引只在查询谓词蕴含索引谓词时才会被 planner 选用，故 (team_id, game_id) 必须是非部分索引。
--   位置榜 SQL 含 `f.deleted_at IS NULL`，部分索引本可用；但与上一条统一为非部分索引，
--   口径一致，且对后续省略软删谓词的查询同样有效。
-- 命名沿用既有 `idx_` 风格，IF NOT EXISTS 保证幂等。

CREATE INDEX IF NOT EXISTS idx_bs_player_team_id
    ON bs_player (team_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_bs_game_player_stat_team_game
    ON bs_game_player_stat (team_id, game_id);

CREATE INDEX IF NOT EXISTS idx_bs_game_fielding_pos_stat_team_game
    ON bs_game_fielding_pos_stat (team_id, game_id);
