-- 个人主场评分新口径：能力评估季度快照。
-- 每个「租户 + 运动类型 + 联盟桶」每个季度保存一份冻结快照（含 d/K/阈值与加权对比池），
-- 季度内评分只读快照基准；只有本人新比赛/统计修订才更新本人评分。
CREATE TABLE IF NOT EXISTS bs_clubhouse_ability_snapshot (
    id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    game_mode VARCHAR(20) NOT NULL DEFAULT 'BASEBALL',
    league_id BIGINT NOT NULL DEFAULT 0,
    quarter VARCHAR(16) NOT NULL,
    payload TEXT NOT NULL,
    created_by BIGINT,
    created_at TIMESTAMP,
    updated_by BIGINT,
    updated_at TIMESTAMP,
    deleted_by BIGINT,
    deleted_at TIMESTAMP
);

COMMENT ON TABLE bs_clubhouse_ability_snapshot IS '个人主场能力评估季度快照（按租户+运动类型+联盟桶冻结）';
COMMENT ON COLUMN bs_clubhouse_ability_snapshot.league_id IS '联盟ID；0 表示无联盟/未归属联盟桶';

CREATE UNIQUE INDEX IF NOT EXISTS ux_bs_clubhouse_ability_snapshot_bucket
    ON bs_clubhouse_ability_snapshot (tenant_id, game_mode, league_id, quarter)
    WHERE deleted_at IS NULL;
