-- Issue #751 P3：POST /league/:id/sync-team-regions（按联盟行政区划回填参赛球队地区）登记与授权。
-- 授权口径：与 PUT /league/update/:id 完全对齐——syncTeamRegions 的服务内守卫路径与联盟更新一致
--           （资源守卫 resourceGuard.assertCanManageLeague），能改联盟的角色即应能触发球队地区回填。
-- 幂等：INSERT ... WHERE NOT EXISTS；新装环境由 InitDataRunner（「联盟管理」组）再兜底。
-- 版本号：V20261206110000，与 V20261206100000（league_region_adcode）同批，不与现有迁移冲突。

INSERT INTO sys_api (path, method, description, api_group, created_at)
SELECT '/league/:id/sync-team-regions', 'POST', '按联盟行政区划回填参赛球队地区', '联盟管理', now()
WHERE NOT EXISTS (
    SELECT 1 FROM sys_api
    WHERE path = '/league/:id/sync-team-regions' AND method = 'POST' AND deleted_at IS NULL
);

INSERT INTO sys_role_api (role_id, api_id, created_at)
SELECT ra.role_id, sync_api.id, now()
FROM sys_role_api ra
JOIN sys_api upd_api ON upd_api.id = ra.api_id
     AND upd_api.path = '/league/update/:id' AND upd_api.method = 'PUT' AND upd_api.deleted_at IS NULL
JOIN sys_api sync_api ON sync_api.path = '/league/:id/sync-team-regions' AND sync_api.method = 'POST' AND sync_api.deleted_at IS NULL
WHERE ra.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_api x
      WHERE x.role_id = ra.role_id AND x.api_id = sync_api.id AND x.deleted_at IS NULL
  );
