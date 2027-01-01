-- Issue #873：快速记录临时球员标记。
-- 快速记录（赛前输入建档 / 录制中临时加人）创建的球员标记 quick_record_temp=true：
-- 仍保留 Player 行与球队经历用于该场比赛记分表/统计，但排除在球队名册、选人池与名册数据列表之外。
ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS quick_record_temp BOOLEAN NOT NULL DEFAULT FALSE;
COMMENT ON COLUMN bs_player.quick_record_temp IS '快速记录临时球员：TRUE=仅用于快速记录比赛（不进入球队名册/名册数据列表）';
