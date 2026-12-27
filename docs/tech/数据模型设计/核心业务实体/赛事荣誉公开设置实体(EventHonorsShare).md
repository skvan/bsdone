# 赛事荣誉公开设置实体（EventHonorsShare）

## 简介

赛事荣誉公开分享设置（Issue #832）：赛事状态为 `ended` 后，主办方可在管理端「赛事荣誉」页开启「公开分享」，开启后门户公开只读荣誉页（`/:tenantCode/events/:eventId/honors`）对游客可见，可分享到微信等平台。

语义：**某赛事存在行且 `enabled=true` = 已公开；无行或关闭 = 未公开**。公开读取还要求赛事已结束且非私人赛事（`event_scope != team_private`），由服务层校验。

## 结构

- 实体：`EventHonorsShare`（继承 BaseEntity，表 `bs_event_honors_share`）
- 数据访问：`EventHonorsShareRepository`（`findFirstByEventIdAndDeletedAtIsNull`；批量入口标记 `findByEventIdInAndEnabledTrueAndDeletedAtIsNull`）
- 服务：`EventHonorsService`（`getShare` / `saveShare` 管理权门禁；`getPublicHonors` 公开读取与裁剪；`fillHonorsPublic` 为门户赛事列表批量装配公开入口标记）
- 接口：`EventHonorsApi`（`GET/PUT /event/{eventId}/honors/share`、`GET /event/{eventId}/honors/public`）
- 迁移：`V20261224100000__event_honors_share.sql`（建表 + 公开接口 `sys_api` 登记与全角色授权）

## 表 bs_event_honors_share

| 字段 | 类型/说明 |
|---|---|
| tenant_id | BIGINT NOT NULL，租户ID |
| event_id | BIGINT NOT NULL，赛事ID（逻辑关联 bs_event.id） |
| enabled | BOOLEAN NOT NULL DEFAULT FALSE，是否公开分享 |
| 审计字段 | created_by/created_at/updated_by/updated_at/deleted_by/deleted_at（随 BaseEntity） |

唯一约束：`(event_id)`（`uk_bs_event_honors_share`）。

## 与 Event 的关系

- Event 1—0/1 EventHonorsShare（按 `event_id` 唯一）：存在行即记录开关状态，无行视为未公开。
- 管理端读写门禁与赛事荣誉一致：赛事存在且未软删；非全局查询模式下赛事租户须等于当前租户；`ResourceGuard.assertCanManageEvent` 校验管理权；赛事状态非 `ended` 时拒绝（400）。保存对赛事行加悲观锁（`EventRepository.findByIdForUpdate`）。
- 公开读取（免登录）：按赛事 ID 查询，赛事不存在/软删或与请求租户不一致返回 404「赛事荣誉不存在」；未结束、私人赛事或未开启公开分享返回 403「该赛事荣誉尚未公开」。公开响应仅由 `EventHonorsService.render` 结果裁剪出 `slots[{position, player}]` 与 `awards[{awardType, position, player}]`，不下发候选池与出场球员池。
- 门户入口（Issue #832 补充）：`GET /event/list` 调 `EventHonorsService.fillHonorsPublic`，对当前页已结束且非 `team_private` 的赛事单次批量查询本表 `enabled=true` 且未软删的行，命中者赛事响应带 `honorsPublic=true`（其余省略）；门户赛事一览据此在「小奖杯」图标旁展示「赛事荣誉」图标入口（`EventHonorsLinkButton`）跳转公开荣誉页。

## 公开接口授权

`V20261224100000__event_honors_share.sql` 将 `GET /event/:eventId/honors/public` 登记到 `sys_api` 并授权全部未删除角色（含 `guest`），与 `V20261119100000__clubhouse_public_api_grant.sql`（公开个人主页）同款写法；`InitDataRunner.isGuestRolePublicGetApi` 增加 `/event/*/honors/public` 兜底，保证新装环境同样授予 guest。

> 本文以代码为准（EventHonorsShare.java / EventHonorsShareRepository.java / EventHonorsService.java / EventHonorsApi.java / V20261224100000__event_honors_share.sql）。
