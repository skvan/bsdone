-- 任务 #70（数据边界二期）：球队私人赛事归属列。
-- owner_team_id 是 getOrCreateTeamPrivateEvent 的稳定查找锚点（name 可被 admin 改，不作匹配依据）；
-- 部分唯一索引保证「每支球队至多一个在世私人赛事」→ lazy 创建天然幂等（并发首建由唯一约束兜底）。
-- 球队软删/解散不级联删除私人赛事（最小做法）：私人赛事与比赛记录保留，受 admin 控制权管辖。
ALTER TABLE bs_event ADD COLUMN IF NOT EXISTS owner_team_id BIGINT;
COMMENT ON COLUMN bs_event.owner_team_id IS '归属球队ID（team_private 私人赛事专用，系统自动维护）';
CREATE INDEX IF NOT EXISTS idx_event_owner_team_id ON bs_event (owner_team_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_event_owner_team_active ON bs_event (owner_team_id)
    WHERE deleted_at IS NULL AND event_scope = 'team_private';
