-- 任务 #36：账号级功能授权（bs_user_feature_grant）＋ team_manager 录制链路授权补齐。
-- 幂等：CREATE TABLE/INDEX IF NOT EXISTS；禁用 DO $$ 块（空库时列由实体 ddl-auto 创建，本脚本为兜底/补建）。

CREATE TABLE IF NOT EXISTS public.bs_user_feature_grant (
    id           BIGSERIAL PRIMARY KEY,
    tenant_id    BIGINT NOT NULL,
    user_id      BIGINT NOT NULL,
    feature_key  VARCHAR(64) NOT NULL,
    granted_by   BIGINT,
    created_at   TIMESTAMP,
    updated_at   TIMESTAMP,
    deleted_at   TIMESTAMP,
    CONSTRAINT uk_bs_user_feature_grant UNIQUE (tenant_id, user_id, feature_key)
);
CREATE INDEX IF NOT EXISTS idx_bs_user_feature_grant_user ON public.bs_user_feature_grant (tenant_id, user_id);
COMMENT ON TABLE public.bs_user_feature_grant IS '账号级功能授权：按 (租户, 用户, feature_key) 授予附加能力，首波 feature_key=quick_record';
COMMENT ON COLUMN public.bs_user_feature_grant.tenant_id IS '租户ID：授权生效范围';
COMMENT ON COLUMN public.bs_user_feature_grant.user_id IS '用户ID：被授权账号';
COMMENT ON COLUMN public.bs_user_feature_grant.feature_key IS '功能键：首波仅 quick_record（快速纪录）';
COMMENT ON COLUMN public.bs_user_feature_grant.granted_by IS '授权操作人用户ID';
COMMENT ON COLUMN public.bs_user_feature_grant.deleted_at IS '软删时间：非空表示已撤销（UNIQUE 含软删行，撤销后再授予走复活）';

-- ---------------------------------------------------------------------------
-- team_manager 录制链路 sys_role_api 补绑（既有库升级必需；只改种子码对既有环境无效）。
-- 明确列举 5 个「已登录 sys_api」端点，绝不整包放行 /game 前缀。
-- 首装时 sys_api 尚为空 → 本段为 no-op，由 InitDataRunner.ensurePortalRoleBindingsIfNeeded 补绑。
-- 刻意不 INSERT sys_api：seedApis 无判存，重复插入会造成同 (path, method) 多行，
-- pickBestMatchingApi 任选其一将导致角色绑定落空 → 403。
-- ---------------------------------------------------------------------------
INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT r.id, a.id, now()
FROM sys_role r
JOIN sys_api a ON a.deleted_at IS NULL
   AND (
        (a.path = '/game/:id'                                  AND a.method = 'GET')
     OR (a.path = '/game/:gameId/stats'                         AND a.method = 'GET')
     OR (a.path = '/game/:id/save-live'                         AND a.method = 'POST')
     OR (a.path = '/game/:id/lineup-snapshot'                   AND a.method = 'POST')
     OR (a.path = '/event/:eventId/teams/:teamId/roster-players' AND a.method = 'GET')
   )
WHERE r.code = 'team_manager'
  AND r.tenant_id IS NULL
  AND r.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api x
      WHERE x.role_id = r.id AND x.api_id = a.id AND x.deleted_at IS NULL
  );

-- league_organizer 同步补绑（其谓词委派 team_manager，保持两角色口径一致；幂等）。
INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT r.id, a.id, now()
FROM sys_role r
JOIN sys_api a ON a.deleted_at IS NULL
   AND (
        (a.path = '/game/:id'                                  AND a.method = 'GET')
     OR (a.path = '/game/:gameId/stats'                         AND a.method = 'GET')
     OR (a.path = '/game/:id/save-live'                         AND a.method = 'POST')
     OR (a.path = '/game/:id/lineup-snapshot'                   AND a.method = 'POST')
     OR (a.path = '/event/:eventId/teams/:teamId/roster-players' AND a.method = 'GET')
   )
WHERE r.code = 'league_organizer'
  AND r.tenant_id IS NULL
  AND r.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api x
      WHERE x.role_id = r.id AND x.api_id = a.id AND x.deleted_at IS NULL
  );

-- ---------------------------------------------------------------------------
-- /sys/user-feature/* 管理端点：对既有 admin / tenant_admin 角色幂等补绑。
-- sys_api 行由 InitDataRunner（seedApis 首装 + ensureUserFeatureGrantApisIfNeeded 升级）注册；
-- 本段仅在行已存在时生效（首装为 no-op），属防御性兜底，不插入 sys_api。
-- ---------------------------------------------------------------------------
INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT r.id, a.id, now()
FROM sys_role r
JOIN sys_api a ON a.deleted_at IS NULL
   AND a.path IN ('/sys/user-feature/list', '/sys/user-feature/replace')
WHERE r.deleted_at IS NULL
  AND r.tenant_id IS NULL
  AND r.code IN ('admin', 'tenant_admin')
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api x
      WHERE x.role_id = r.id AND x.api_id = a.id AND x.deleted_at IS NULL
  );