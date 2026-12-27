-- 微信注册/登录（Issue #848）：账号 ↔ 微信绑定 + OAuth 一次性票据（state / 首次注册票据）
-- 语义：
--   sys_user_wechat：一个用户至多一条有效绑定；同一微信（unionid 或各端 openid）仅能绑定一个账号；软删后可重新绑定。
--   sys_wechat_auth_ticket：ticket_type=state 为授权一次性 state（登录/绑定）；ticket_type=register 为首次注册票据。
-- 幂等：CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS；空库时表亦可由实体 ddl-auto 先建（以实体列为准）。

CREATE TABLE IF NOT EXISTS sys_user_wechat (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    unionid     VARCHAR(64),
    openid_mp   VARCHAR(64),
    openid_web  VARCHAR(64),
    nickname    VARCHAR(128),
    avatar_url  VARCHAR(512),
    bound_at    TIMESTAMP,
    created_by  BIGINT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by  BIGINT,
    updated_at  TIMESTAMP,
    deleted_by  BIGINT,
    deleted_at  TIMESTAMP
);
COMMENT ON TABLE  sys_user_wechat IS '用户微信绑定（Issue #848）：同一微信仅绑定一个账号，软删后可重新绑定';
COMMENT ON COLUMN sys_user_wechat.user_id IS '用户ID（sys_user.id）';
COMMENT ON COLUMN sys_user_wechat.unionid IS '微信开放平台 UnionID（服务号绑定开放平台后可得，跨公众号/网站应用统一）';
COMMENT ON COLUMN sys_user_wechat.openid_mp IS '服务号网页授权 OpenID';
COMMENT ON COLUMN sys_user_wechat.openid_web IS '网站应用扫码登录 OpenID';
COMMENT ON COLUMN sys_user_wechat.nickname IS '微信昵称快照';
COMMENT ON COLUMN sys_user_wechat.avatar_url IS '微信头像 URL 快照';
COMMENT ON COLUMN sys_user_wechat.bound_at IS '绑定时间';

CREATE UNIQUE INDEX IF NOT EXISTS ux_sys_user_wechat_user_active
    ON sys_user_wechat (user_id)
    WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_sys_user_wechat_unionid_active
    ON sys_user_wechat (unionid)
    WHERE deleted_at IS NULL AND unionid IS NOT NULL AND unionid <> '';
CREATE UNIQUE INDEX IF NOT EXISTS ux_sys_user_wechat_openid_mp_active
    ON sys_user_wechat (openid_mp)
    WHERE deleted_at IS NULL AND openid_mp IS NOT NULL AND openid_mp <> '';
CREATE UNIQUE INDEX IF NOT EXISTS ux_sys_user_wechat_openid_web_active
    ON sys_user_wechat (openid_web)
    WHERE deleted_at IS NULL AND openid_web IS NOT NULL AND openid_web <> '';

CREATE TABLE IF NOT EXISTS sys_wechat_auth_ticket (
    id          BIGSERIAL PRIMARY KEY,
    ticket      VARCHAR(64) NOT NULL,
    ticket_type VARCHAR(16) NOT NULL,
    scene       VARCHAR(16) NOT NULL,
    purpose     VARCHAR(16) NOT NULL,
    tenant_id   BIGINT,
    user_id     BIGINT,
    unionid     VARCHAR(64),
    openid_mp   VARCHAR(64),
    openid_web  VARCHAR(64),
    nickname    VARCHAR(128),
    avatar_url  VARCHAR(512),
    expires_at  TIMESTAMP NOT NULL,
    used_at     TIMESTAMP,
    created_by  BIGINT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by  BIGINT,
    updated_at  TIMESTAMP,
    deleted_by  BIGINT,
    deleted_at  TIMESTAMP
);
COMMENT ON TABLE  sys_wechat_auth_ticket IS '微信 OAuth 一次性票据（Issue #848）：授权 state 与首次注册票据';
COMMENT ON COLUMN sys_wechat_auth_ticket.ticket IS '票据值（随机 32 位十六进制）';
COMMENT ON COLUMN sys_wechat_auth_ticket.ticket_type IS '票据类型：state=授权状态 / register=首次注册票据';
COMMENT ON COLUMN sys_wechat_auth_ticket.scene IS '授权场景：mp=服务号网页授权 / web=网站应用扫码';
COMMENT ON COLUMN sys_wechat_auth_ticket.purpose IS '用途：login=登录 / bind=绑定 / register=注册';
COMMENT ON COLUMN sys_wechat_auth_ticket.tenant_id IS '租户ID（登录/注册归属租户）';
COMMENT ON COLUMN sys_wechat_auth_ticket.user_id IS '发起绑定的用户ID（bind 场景）';
COMMENT ON COLUMN sys_wechat_auth_ticket.unionid IS '微信 UnionID（注册票据携带）';
COMMENT ON COLUMN sys_wechat_auth_ticket.openid_mp IS '服务号网页授权 OpenID（注册票据携带）';
COMMENT ON COLUMN sys_wechat_auth_ticket.openid_web IS '网站应用扫码 OpenID（注册票据携带）';
COMMENT ON COLUMN sys_wechat_auth_ticket.nickname IS '微信昵称（注册票据携带）';
COMMENT ON COLUMN sys_wechat_auth_ticket.avatar_url IS '微信头像 URL（注册票据携带）';
COMMENT ON COLUMN sys_wechat_auth_ticket.expires_at IS '过期时间';
COMMENT ON COLUMN sys_wechat_auth_ticket.used_at IS '使用时间';

CREATE UNIQUE INDEX IF NOT EXISTS ux_sys_wechat_auth_ticket_ticket
    ON sys_wechat_auth_ticket (ticket)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sys_wechat_auth_ticket_expires
    ON sys_wechat_auth_ticket (expires_at);

-- 微信注册/登录公开接口登记并授权全部角色（含游客 guest）
-- 背景：/auth/wechat 为门户免登录认证入口；默认在 guest-whitelist 中，
--       若部署环境用 APP_GUEST_WHITELIST 覆盖了默认值，仍可通过 sys_api + guest 角色授权放行。
-- 口径对齐 V20261106120000__wechat_jssdk_api_grant.sql：幂等，WHERE NOT EXISTS 防重复。
INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/auth/wechat/config', 'GET', '微信登录入口配置', '认证', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/auth/wechat/config' AND method = 'GET' AND deleted_at IS NULL
);
INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/auth/wechat/authorize', 'POST', '发起微信登录授权', '认证', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/auth/wechat/authorize' AND method = 'POST' AND deleted_at IS NULL
);
INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/auth/wechat/login', 'POST', '微信授权回调登录', '认证', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/auth/wechat/login' AND method = 'POST' AND deleted_at IS NULL
);
INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/auth/wechat/register', 'POST', '首次微信注册建号', '认证', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/auth/wechat/register' AND method = 'POST' AND deleted_at IS NULL
);

INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT r.id, a.id, now()
FROM sys_role r
JOIN sys_api a ON a.path IN ('/auth/wechat/config', '/auth/wechat/authorize', '/auth/wechat/login', '/auth/wechat/register')
    AND a.deleted_at IS NULL
WHERE r.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api ra
      WHERE ra.role_id = r.id AND ra.api_id = a.id AND ra.deleted_at IS NULL
  );
