-- 任务 #67（数据边界一期·范围语义收口）：赛事类型 event_scope
-- 值域：official=正式赛事（默认，入公开统计）/ team_private=球队私人（不入排行与公开数据）。
-- 排行/球员数据库/积分榜/荣誉等公开统计仅纳入 official（mapper 收口 + 荣誉 repository）；
-- 球队内部查询按上下文分流（管理看全部 + 来源标签；门户仅正式赛事）。
-- 存量数据靠 DEFAULT 即 official，零 UPDATE；二期私人赛事由系统自动维护，一期 admin 可编辑纠偏。
ALTER TABLE bs_event ADD COLUMN IF NOT EXISTS event_scope VARCHAR(20) NOT NULL DEFAULT 'official';
COMMENT ON COLUMN bs_event.event_scope IS '赛事类型：official=正式赛事（默认，入公开统计）/ team_private=球队私人（二期系统自动维护，不入排行与公开数据）';
