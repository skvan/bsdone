-- Issue #873：私人快速记录虚拟对阵球队 / 虚拟球员（现有表扩展 scope + owner，不建正式档案）。
-- team_scope='quick' 的球队仅创建球队（quick_owner_team_id）可用可见，不进公开/管理球队列表、联赛、正式赛事与统计；
-- player_scope='quick' 的球员仅用于所属球队的私人快速比赛，不进名册/公开球员/排行榜/个人主场评分。
ALTER TABLE bs_team ADD COLUMN IF NOT EXISTS team_scope VARCHAR(16) NOT NULL DEFAULT 'official';
ALTER TABLE bs_team ADD COLUMN IF NOT EXISTS quick_owner_team_id BIGINT;
COMMENT ON COLUMN bs_team.team_scope IS '球队作用域：official=正式球队（默认），quick=MY TEAM 快速记录虚拟球队';
COMMENT ON COLUMN bs_team.quick_owner_team_id IS '快速球队归属的真实球队ID（team_scope=quick 时有效）';
CREATE INDEX IF NOT EXISTS idx_bs_team_quick_owner
    ON bs_team (tenant_id, quick_owner_team_id)
    WHERE deleted_at IS NULL AND team_scope = 'quick';

ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS player_scope VARCHAR(16) NOT NULL DEFAULT 'official';
ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS quick_owner_team_id BIGINT;
ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS quick_team_id BIGINT;
COMMENT ON COLUMN bs_player.player_scope IS '球员作用域：official=正式球员（默认），quick=快速记录虚拟球员（不建正式名册）';
COMMENT ON COLUMN bs_player.quick_owner_team_id IS '虚拟球员归属的真实球队ID（仅归属球队快速记录上下文可用可见）';
COMMENT ON COLUMN bs_player.quick_team_id IS '虚拟球员所属快速球队ID（team_scope=quick 的 bs_team.id；本队/正式对手临时球员可为空）';
CREATE INDEX IF NOT EXISTS idx_bs_player_quick_owner
    ON bs_player (tenant_id, quick_owner_team_id)
    WHERE deleted_at IS NULL AND player_scope = 'quick';
CREATE INDEX IF NOT EXISTS idx_bs_player_quick_team
    ON bs_player (quick_team_id)
    WHERE deleted_at IS NULL AND player_scope = 'quick';
