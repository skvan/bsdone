-- 用户行为埋点事件表（设计：docs/superpowers/specs/用户行为埋点统计-设计-2026-12-28.md §6.1）
-- 用途：门户公开页 + 登录后个人功能页的页面浏览/离开/关键动作埋点，供超管「用户行为分析」聚合查询；不改现有 portal_visit_hit。
CREATE TABLE IF NOT EXISTS portal_track_event (
    id            BIGSERIAL PRIMARY KEY,
    tenant_id     BIGINT       NOT NULL,
    event_date    DATE         NOT NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
    visitor_id    VARCHAR(64)  NOT NULL,
    user_id       BIGINT,
    session_id    VARCHAR(64)  NOT NULL,
    channel       VARCHAR(16)  NOT NULL,
    event_type    VARCHAR(16)  NOT NULL,
    page_key      VARCHAR(64),
    page_path     VARCHAR(256),
    feature_key   VARCHAR(64),
    action_key    VARCHAR(64),
    ref_page_key  VARCHAR(64),
    duration_ms   INTEGER,
    props         JSONB,
    device_type   VARCHAR(16)
);

COMMENT ON TABLE  portal_track_event IS '门户用户行为埋点事件（页面浏览/离开/功能动作）';
COMMENT ON COLUMN portal_track_event.tenant_id    IS '租户ID';
COMMENT ON COLUMN portal_track_event.event_date   IS '统计日（服务端时区）';
COMMENT ON COLUMN portal_track_event.created_at   IS '服务端接收时间';
COMMENT ON COLUMN portal_track_event.visitor_id   IS '访客匿名 ID（portal_vid Cookie）';
COMMENT ON COLUMN portal_track_event.user_id      IS '登录用户 ID（后端登录态解析，游客为空）';
COMMENT ON COLUMN portal_track_event.session_id   IS '前端会话 ID（标签页级，空闲 30 分钟轮换）';
COMMENT ON COLUMN portal_track_event.channel      IS '渠道：portal 公开页 / member 登录功能页';
COMMENT ON COLUMN portal_track_event.event_type   IS '事件类型：page_view / page_leave / action';
COMMENT ON COLUMN portal_track_event.page_key     IS '页面标识=路由 name';
COMMENT ON COLUMN portal_track_event.page_path    IS '页面路径模板（:param 占位，不含 query/hash）';
COMMENT ON COLUMN portal_track_event.feature_key  IS '功能标识（前端功能目录）';
COMMENT ON COLUMN portal_track_event.action_key   IS '动作标识（仅 action）';
COMMENT ON COLUMN portal_track_event.ref_page_key IS '会话内上一页 page_key（入口页为空）';
COMMENT ON COLUMN portal_track_event.duration_ms  IS '页面可见停留毫秒（仅 page_leave，上限 30 分钟）';
COMMENT ON COLUMN portal_track_event.props        IS '动作附加参数（白名单标量，≤1KB）';
COMMENT ON COLUMN portal_track_event.device_type  IS '设备大类：mobile / tablet / desktop / other';

CREATE INDEX IF NOT EXISTS idx_portal_track_event_tenant_date ON portal_track_event (tenant_id, event_date);
CREATE INDEX IF NOT EXISTS idx_portal_track_event_date_type   ON portal_track_event (event_date, event_type);
CREATE INDEX IF NOT EXISTS idx_portal_track_event_page        ON portal_track_event (page_key, event_date);
CREATE INDEX IF NOT EXISTS idx_portal_track_event_feature     ON portal_track_event (feature_key, event_date);
CREATE INDEX IF NOT EXISTS idx_portal_track_event_session     ON portal_track_event (session_id);
CREATE INDEX IF NOT EXISTS idx_portal_track_event_user        ON portal_track_event (user_id, event_date);
CREATE INDEX IF NOT EXISTS idx_portal_track_event_visitor     ON portal_track_event (visitor_id, created_at);
