-- Issue #862：超管可编辑未认领球员的「我的主场」配置。
-- 已认领球员继续按 (user_id, tenant_id) 存储；未认领球员无主人账号，按 (player_id, tenant_id) 存储（user_id 为空）。
ALTER TABLE bs_user_clubhouse_config ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE bs_user_clubhouse_config ADD COLUMN IF NOT EXISTS player_id BIGINT;
COMMENT ON COLUMN bs_user_clubhouse_config.player_id IS '未认领球员配置归属球员ID（已认领球员沿用 user_id 维度，player_id 为空）';
CREATE UNIQUE INDEX IF NOT EXISTS ux_bs_user_clubhouse_config_player_tenant
    ON bs_user_clubhouse_config (player_id, tenant_id)
    WHERE deleted_at IS NULL;
