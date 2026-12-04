# 赛事奖项实体（EventAward）

## 简介

赛事个人奖项人工调整行（Issue #307）：赛事状态为 `ended` 后，管理台「赛事管理」的「赛事荣誉」页面（「个人奖项」Tab）展示系统推荐的四项奖项，主办方可逐项替换球员并保存。最佳阵容的人工行见《赛事最佳阵容实体(EventBestLineupSlot)》。

奖项类型（`award_type`）：

| 奖项 | 说明 | 位置 |
|---|---|---|
| `MVP` | 赛事最有价值球员 | 非位置类，`position` 存空串 |
| `BEST_PITCHER` | 最佳投手 | 非位置类，`position` 存空串 |
| `GOLD_GLOVE` | 金手套 | 按守位各一项：棒球 C/P/1B/2B/3B/SS/LF/CF/RF；垒球另含 XF |
| `SILVER_SLUGGER` | 银棒奖 | 按守位各一项：棒球 C/1B/2B/3B/SS/LF/CF/RF/DH；垒球另含 XF（不含 P） |

语义：**某赛事某奖项（某守位）存在行 = 以人工选择为准；无行 = 使用系统推荐（推荐结果不落库）**。同一球员可同时获得多个奖项（不允许的是最佳阵容同一球员占多个守位）。

## 结构

- 实体：`EventAward`（继承 BaseEntity，表 `bs_event_award`）
- 数据访问：`EventAwardRepository`（findByEventId）
- 服务：`EventHonorsService`（奖项推荐计算、人工行叠加、保存校验与全量替换）
- 接口：`EventHonorsApi`（GET/PUT `/event/{eventId}/honors`，请求体 `awards[]`）
- 迁移：`V20261203100000__event_award.sql`

## 表 bs_event_award

| 字段 | 类型/说明 |
|---|---|
| tenant_id | BIGINT NOT NULL，租户ID |
| event_id | BIGINT NOT NULL，赛事ID（逻辑关联 bs_event.id） |
| award_type | VARCHAR(32) NOT NULL，奖项类型：MVP/BEST_PITCHER/GOLD_GLOVE/SILVER_SLUGGER |
| position | VARCHAR(8) NOT NULL DEFAULT ''，位置类奖项的守位代码；MVP/最佳投手为空串 |
| player_id | BIGINT NOT NULL，球员ID（逻辑关联 bs_player.id） |
| team_id | BIGINT，球员赛事归属球队ID（保存时快照，可空） |
| 审计字段 | created_by/created_at/updated_by/updated_at/deleted_by/deleted_at（随 BaseEntity） |

唯一约束：`(event_id, award_type, position)`（uk_bs_event_award）。

## 与 Event 的关系

- Event 1—N EventAward（按 `(event_id, award_type, position)` 唯一），仅存个人奖项人工调整行；系统推荐由统计榜单实时计算，不落库。
- 读写门禁与最佳阵容共用：赛事存在且未软删；非全局查询模式下赛事租户须等于当前租户；写路径走 `ResourceGuard.assertCanManageEvent`；赛事状态非 `ended` 时拒绝（400）。
- 保存对赛事行加悲观锁（`EventRepository.findByIdForUpdate`）串行化并发写入，按 `(event_id, award_type, position)` 全量替换：请求内 `playerId=null` 删除该奖项人工行（恢复推荐），请求未出现的奖项键清除既有行。
- 已软删球员的既有手工行（同键同人）允许重复保存以保留原球队快照。

## 推荐口径（赛事整体）

- `MVP`：整体打击榜（OPS 降序）中第一个打席数 ≥ `minPa` 的球员；无位置资格限制；无人达标回落榜首并 `qualified=false`。
- `BEST_PITCHER`：整体投球榜（ERA 升序）中第一个投球出局数 ≥ `minIp × 3` 的球员；无人达标回落榜首并 `qualified=false`。
- `GOLD_GLOVE`：按位置守备榜（守备率降序、最多 30 人），推荐第一个守备出局数 ≥ `goldGloveMinOuts`（= 最多应赛场次 × 9，即场次 × 3 局 × 3 出局）的球员；垒球 XF 合并 `XF/XF1/XF2` 后重算守备率；老赛事无逐位置数据时回落球员级守备榜（按 `inn` 换算出局），仍无人达标取第一名并 `qualified=false`。
- `SILVER_SLUGGER`：除投手外的各守位使用与最佳阵容相同的整体打击榜 + 位置资格，取第一个打席达标者。
- 门槛：`minPa = ceil(最多应赛场次 × 1.3)`；`minIp = 最多应赛场次 × 1`（`LeaderQualification`）。

> 本文以代码为准（EventAward.java / EventHonorsService.java / EventHonorsApi.java / V20261203100000__event_award.sql）。
