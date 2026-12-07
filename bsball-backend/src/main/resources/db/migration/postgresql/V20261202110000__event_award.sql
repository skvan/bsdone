-- 赛事个人奖项人工选择行（Issue #307）
-- 语义：某赛事某奖项（某守位）存在行 = 以人工选择为准；无行 = 使用系统推荐（推荐结果不落库）
-- award_type：MVP / BEST_PITCHER / GOLD_GLOVE / SILVER_SLUGGER
-- position：位置类奖项（金手套/银棒奖）为守位代码；非位置类奖项（MVP/最佳投手）为空串
-- 幂等：CREATE TABLE IF NOT EXISTS；空库时表亦可由实体 ddl-auto 创建（以实体列为准）

CREATE TABLE IF NOT EXISTS bs_event_award (
    id          BIGSERIAL PRIMARY KEY,
    tenant_id   BIGINT NOT NULL,
    event_id    BIGINT NOT NULL,
    award_type  VARCHAR(32) NOT NULL,
    position    VARCHAR(8) NOT NULL DEFAULT '',
    player_id   BIGINT NOT NULL,
    team_id     BIGINT,
    created_by  BIGINT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by  BIGINT,
    updated_at  TIMESTAMP,
    deleted_by  BIGINT,
    deleted_at  TIMESTAMP,
    CONSTRAINT uk_bs_event_award UNIQUE (event_id, award_type, position)
);
COMMENT ON TABLE  bs_event_award IS '赛事个人奖项人工选择行：行存在=人工选择，无行=系统推荐';
COMMENT ON COLUMN bs_event_award.tenant_id IS '租户ID';
COMMENT ON COLUMN bs_event_award.event_id IS '赛事ID（bs_event.id，逻辑关联）';
COMMENT ON COLUMN bs_event_award.award_type IS '奖项类型：MVP/BEST_PITCHER/GOLD_GLOVE/SILVER_SLUGGER';
COMMENT ON COLUMN bs_event_award.position IS '位置类奖项的守位代码；MVP/最佳投手为空串';
COMMENT ON COLUMN bs_event_award.player_id IS '球员ID（bs_player.id，逻辑关联）';
COMMENT ON COLUMN bs_event_award.team_id IS '球员赛事归属球队ID（保存时快照，可空）';
