# 个人主场自录记录实体（MyPageRecord）

## 简介

个人主场 MY PAGE（Issue #856）：当前账号本人自己录入的个人赛后数据记录，一行记录代表一场比赛。数据性质与 MY TEAM 快速记录同类——私人自录，与办赛方录入的官方比赛数据完全隔离：独立表存储，不关联 `bs_game` / `bs_game_player_stat`，不属于 `bs_event` 的 `official` / `team_private` 任何赛事，不参与官方统计、数据排行、个人主场评价、赛事荣誉、公开主页与公开接口。

## 结构

- 实体：`MyPageRecord`（继承 `BaseEntity`，表 `bs_clubhouse_my_page_record`）
- 数据访问：`MyPageRecordRepository`（`findByTenantIdAndUserIdAndDeletedAtIsNullOrderByGamedayDescIdDesc`；`findByIdAndTenantIdAndUserIdAndDeletedAtIsNull`）
- 服务：`MyPageRecordService`（`list` / `create` / `update` / `delete`；`findPlayer` 与个人主场同口径：当前账号未关联球员档案返回 404）
- 接口：`MyPageApi`（`GET/POST /account/clubhouse/my-page/records`；`PUT/DELETE /account/clubhouse/my-page/records/{id}`；JWT 解析 `userId`，仅读写本人租户本人记录；不登记 `sys_api`，已登录用户可访问、匿名请求由过滤器返回 403）
- 迁移：`V20261227100000__clubhouse_my_page_record.sql`

## 表 bs_clubhouse_my_page_record

| 字段 | 类型/说明 |
|---|---|
| id | BIGSERIAL 主键（BaseEntity） |
| tenant_id | BIGINT NOT NULL，租户 ID |
| user_id | BIGINT NOT NULL，记录归属用户 ID（仅本人可读写） |
| player_id | BIGINT NOT NULL，录入时账号已认领球员 ID（仅作归属参考，查询按 user_id 过滤） |
| gameday | VARCHAR(10) NOT NULL，比赛日期 `yyyy-MM-dd`（必填） |
| opponent | VARCHAR(100)，对手（选填，空串归 NULL） |
| score | VARCHAR(50)，比分/结果自由文本（选填，空串归 NULL） |
| remark | VARCHAR(500)，备注（选填，空串归 NULL） |
| stats_json | JSONB NOT NULL DEFAULT '{}'，自录攻守数据键值 |
| 审计字段 | created_by / created_at / updated_by / updated_at / deleted_by / deleted_at（随 BaseEntity；删除为软删） |

索引：`idx_bs_clubhouse_my_page_record_user (tenant_id, user_id, gameday DESC, id DESC) WHERE deleted_at IS NULL`。

## stats_json 字段白名单

缺省/空串按 0；未知键忽略；不存储派生率值。

- 整数 0–999（非数字/负数/超范围 400；小数向下截断；布尔 true/false 视为 1/0）：
  - 打者：`pa, ab, r, h, doubles, triples, hr, insideParkHr, gdp, sh, sf, rbi, bb, ibb, hbp, io, so, sb, cs`
  - 投手：`pitchR, er, pitchH, pitchDoubles, pitchTriples, pitchSo, pitchHr, pitchInsideParkHr, pitchSh, pitchSf, pitchBb, pitchIbb, pitchHbp, pitchIo, pickoffAttempts, wp, bk, go, fo, gs, w, l, sv, svo, hld, cg, pg, np, pitchPa, pitchBf, pitchAb`
  - 守备：`fieldingGs, po, a, e, dp, pb, catcherSb, catcherCs`
- 局数 0–99 一位小数：`ip`（投球局数）、`defInn`（守备局数）；服务端按棒球局数记法归一（出局换算，如 5.3 → 5.2）。
- 派生率值（AVG / OBP / SLG / OPS / ERA / WHIP / 守备率 / TC）不落库，仅前端按官方统计公式（与 `StatsService.formatBatting/formatPitching/formatFielding` 同口径）由自录数据实时计算展示。
- 不做跨字段棒球逻辑校验（「填多少记多少」）；仅校验类型、非负、上限、日期格式与文本长度。

## 与其它实体关系

- `SysUser` 1—N `MyPageRecord`（按 `user_id + tenant_id` 归属，无外键）；`Player` 仅作录入时归属参考；与 `Game` / `Event` / `GamePlayerStat` / `EventHonorsShare` 无任何关联。
- 任何官方统计、排行、个人主场评价、赛事荣誉、公开主页接口都不查询本表；MY TEAM 私人记录（`team_private` 赛事的 `private-games` / `private-player-game-log`）也不查询本表；本表数据只经 `MyPageApi` 返回给记录本人。

> 本文以代码为准（MyPageRecord.java / MyPageRecordRepository.java / MyPageRecordService.java / MyPageApi.java / V20261227100000__clubhouse_my_page_record.sql）。
