-- 个人主场 MY PAGE：用户自录个人赛后数据（仅本人可见，与官方比赛数据隔离）。
-- 独立表存储，不接入 bs_game / bs_game_player_stat / team_private 私人赛事，
-- 不参与任何公开统计、数据排行、个人主场评价、赛事荣誉与公开主页。
CREATE TABLE IF NOT EXISTS bs_clubhouse_my_page_record (
    id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    player_id BIGINT NOT NULL,
    gameday VARCHAR(10) NOT NULL,
    opponent VARCHAR(100),
    score VARCHAR(50),
    remark VARCHAR(500),
    stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by BIGINT,
    created_at TIMESTAMP,
    updated_by BIGINT,
    updated_at TIMESTAMP,
    deleted_by BIGINT,
    deleted_at TIMESTAMP
);

COMMENT ON TABLE bs_clubhouse_my_page_record IS '个人主场 MY PAGE 自录个人赛后数据记录（仅本人可见，与官方数据隔离）';
COMMENT ON COLUMN bs_clubhouse_my_page_record.tenant_id IS '租户ID';
COMMENT ON COLUMN bs_clubhouse_my_page_record.user_id IS '记录归属用户ID（仅本人可读写）';
COMMENT ON COLUMN bs_clubhouse_my_page_record.player_id IS '录入时账号已认领的球员ID';
COMMENT ON COLUMN bs_clubhouse_my_page_record.gameday IS '比赛日期（yyyy-MM-dd）';
COMMENT ON COLUMN bs_clubhouse_my_page_record.opponent IS '对手（选填）';
COMMENT ON COLUMN bs_clubhouse_my_page_record.score IS '比分/结果自由文本（选填）';
COMMENT ON COLUMN bs_clubhouse_my_page_record.remark IS '备注（选填）';
COMMENT ON COLUMN bs_clubhouse_my_page_record.stats_json IS '自录攻守数据 JSON（打者/投手/守备字段键值，与官方统计表无关）';

CREATE INDEX IF NOT EXISTS idx_bs_clubhouse_my_page_record_user
    ON bs_clubhouse_my_page_record (tenant_id, user_id, gameday DESC, id DESC)
    WHERE deleted_at IS NULL;
