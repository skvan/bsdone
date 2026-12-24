-- 赛事荣誉公开分享设置（Issue #832）
-- 语义：某赛事存在行且 enabled=true = 门户公开只读荣誉页对游客可见；无行或关闭 = 未公开。
-- 幂等：CREATE TABLE IF NOT EXISTS；空库时表亦可由实体 ddl-auto 创建（以实体列为准）。

CREATE TABLE IF NOT EXISTS bs_event_honors_share (
    id          BIGSERIAL PRIMARY KEY,
    tenant_id   BIGINT NOT NULL,
    event_id    BIGINT NOT NULL,
    enabled     BOOLEAN NOT NULL DEFAULT FALSE,
    created_by  BIGINT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by  BIGINT,
    updated_at  TIMESTAMP,
    deleted_by  BIGINT,
    deleted_at  TIMESTAMP,
    CONSTRAINT uk_bs_event_honors_share UNIQUE (event_id)
);
COMMENT ON TABLE  bs_event_honors_share IS '赛事荣誉公开分享设置：enabled=true 时门户公开荣誉页免登录可读';
COMMENT ON COLUMN bs_event_honors_share.tenant_id IS '租户ID';
COMMENT ON COLUMN bs_event_honors_share.event_id IS '赛事ID（bs_event.id，逻辑关联）';
COMMENT ON COLUMN bs_event_honors_share.enabled IS '是否公开分享：true=游客可通过门户荣誉页查看';

-- 公开赛事荣誉接口登记并授权全部角色（含游客 guest）
-- 背景：/event/{eventId}/honors/public 是门户免登录只读能力（需主办方开启公开开关，服务层校验）；
--       已有环境的 InitDataRunner 首装授权不会再跑，必须用迁移补齐。
-- 口径对齐 V20261119100000__clubhouse_public_api_grant.sql：幂等，WHERE NOT EXISTS 防重复。

INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/event/:eventId/honors/public', 'GET', '公开赛事荣誉（游客只读）', '赛事管理', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/event/:eventId/honors/public' AND method = 'GET' AND deleted_at IS NULL
);

INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT r.id, a.id, now()
FROM sys_role r
JOIN sys_api a ON a.path = '/event/:eventId/honors/public' AND a.method = 'GET' AND a.deleted_at IS NULL
WHERE r.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api ra
      WHERE ra.role_id = r.id AND ra.api_id = a.id AND ra.deleted_at IS NULL
  );
