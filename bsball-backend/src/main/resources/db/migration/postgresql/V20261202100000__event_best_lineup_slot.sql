-- 赛事最佳阵容人工调整行（Issue #307）
-- 语义：某赛事某守位存在行 = 以人工选择为准；无行 = 使用系统推荐（系统推荐不落库）
-- 幂等：CREATE TABLE IF NOT EXISTS；空库时表亦可由实体 ddl-auto 创建（以实体列为准）

CREATE TABLE IF NOT EXISTS bs_event_best_lineup_slot (
    id          BIGSERIAL PRIMARY KEY,
    tenant_id   BIGINT NOT NULL,
    event_id    BIGINT NOT NULL,
    position    VARCHAR(8) NOT NULL,
    player_id   BIGINT NOT NULL,
    team_id     BIGINT,
    created_by  BIGINT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by  BIGINT,
    updated_at  TIMESTAMP,
    deleted_by  BIGINT,
    deleted_at  TIMESTAMP,
    CONSTRAINT uk_bs_event_best_lineup_slot UNIQUE (event_id, position)
);
COMMENT ON TABLE  bs_event_best_lineup_slot IS '赛事最佳阵容人工调整行：行存在=人工选择，无行=系统推荐';
COMMENT ON COLUMN bs_event_best_lineup_slot.tenant_id IS '租户ID';
COMMENT ON COLUMN bs_event_best_lineup_slot.event_id IS '赛事ID（bs_event.id，逻辑关联）';
COMMENT ON COLUMN bs_event_best_lineup_slot.position IS '守位代码：C/P/1B/2B/3B/SS/LF/CF/RF/DH（垒球另含 XF）';
COMMENT ON COLUMN bs_event_best_lineup_slot.player_id IS '球员ID（bs_player.id，逻辑关联）';
COMMENT ON COLUMN bs_event_best_lineup_slot.team_id IS '球员赛事归属球队ID（保存时快照，可空）';
