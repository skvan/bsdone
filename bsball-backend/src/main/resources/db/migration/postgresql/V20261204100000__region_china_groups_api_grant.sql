-- Issue #751 P1：七大区目录接口（GET /region/china/groups）登记与授权。
-- 背景：该接口返回静态七大区目录（不查库），门户/管理端口径的「按区筛选」共用。
-- 授权口径：与 GET /region/china/children 完全对齐——能看省市级联的角色即可看大区目录；
--           游客角色（guest）若已获 children 授权（门户匿名可调），本迁移会一并补 groups，
--           避免 P2 上线后匿名/游客调用 403（未授 children 的角色不会被额外放开）。
-- 幂等：INSERT ... WHERE NOT EXISTS；新装环境 InitDataRunner 也会按 /region/china 前缀补齐登记。

INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/region/china/groups', 'GET', '中国七大区分组目录（静态，不查库）', '球场管理', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/region/china/groups' AND method = 'GET' AND deleted_at IS NULL
);

-- 授权给「当前能调用 GET /region/china/children」的全部角色（含游客角色，若其已有 children 授权）
INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT ra.role_id, grp.id, now()
FROM sys_role_api ra
JOIN sys_api child_api ON child_api.id = ra.api_id
     AND child_api.path = '/region/china/children' AND child_api.method = 'GET' AND child_api.deleted_at IS NULL
JOIN sys_api grp ON grp.path = '/region/china/groups' AND grp.method = 'GET' AND grp.deleted_at IS NULL
WHERE ra.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api x
      WHERE x.role_id = ra.role_id AND x.api_id = grp.id AND x.deleted_at IS NULL
  );
