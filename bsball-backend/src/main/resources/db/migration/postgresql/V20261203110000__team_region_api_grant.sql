-- Issue #751 P0：球队「所在地区」省/市级联依赖 GET /region/china/children（原注册在「球场管理」组）。
-- 仅授「球队管理」而不含「球场管理」的角色调用会 403，级联取不到选项。
-- 本迁移：兜底确保该 API 已注册，并授权给所有已能调用 GET /team/list 的角色（即球队管理相关角色）。
-- 幂等：INSERT ... WHERE NOT EXISTS；新装环境即便此处未命中，InitDataRunner 亦会按菜单补齐。

INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/region/china/children', 'GET', '中国行政区划子级（省市县懒加载）', '球场管理', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/region/china/children' AND method = 'GET' AND deleted_at IS NULL
);

INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT ra.role_id, reg.id, now()
FROM sys_role_api ra
JOIN sys_api team_api ON team_api.id = ra.api_id
     AND team_api.path = '/team/list' AND team_api.method = 'GET' AND team_api.deleted_at IS NULL
JOIN sys_api reg ON reg.path = '/region/china/children' AND reg.method = 'GET' AND reg.deleted_at IS NULL
WHERE ra.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api x
      WHERE x.role_id = ra.role_id AND x.api_id = reg.id AND x.deleted_at IS NULL
  );
