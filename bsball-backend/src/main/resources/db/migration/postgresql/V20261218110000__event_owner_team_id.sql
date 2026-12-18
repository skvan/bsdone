-- 任务 #70（数据边界二期）：球队私人赛事归属列。
-- owner_team_id 是 getOrCreateTeamPrivateEvent 的稳定查找锚点（name 可被 admin 改，不作匹配依据）；
-- 部分唯一索引保证「每支球队至多一个在世私人赛事」→ lazy 创建天然幂等（并发首建由唯一约束兜底）。
-- 任务 #73（m1）：不另建普通索引——查找谓词（owner_team_id 等值 + event_scope + deleted_at）
-- 完全落在部分唯一索引前缀内，冗余索引徒增写入开销。
-- 球队软删/解散不级联删除私人赛事（最小做法）：私人赛事与比赛记录保留，受 admin 控制权管辖。
ALTER TABLE bs_event ADD COLUMN IF NOT EXISTS owner_team_id BIGINT;
COMMENT ON COLUMN bs_event.owner_team_id IS '归属球队ID（team_private 私人赛事专用，系统自动维护）';
CREATE UNIQUE INDEX IF NOT EXISTS uq_event_owner_team_active ON bs_event (owner_team_id)
    WHERE deleted_at IS NULL AND event_scope = 'team_private';
