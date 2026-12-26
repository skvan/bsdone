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

语义：**某赛事某奖项（某守位）存在行 = 以人工选择为准；无行 = 使用系统推荐（推荐结果不落库）**。最佳阵容不允许同一球员占多个守位；个人奖项按类型内去重：`GOLD_GLOVE` 各守位、`SILVER_SLUGGER` 各守位分别全局去重（同一球员只能占一个守位；人工行先占位，自动守位按达标候选数升序选人，已选球员从后续守位排除；人工守位推荐允许自身）；不同奖项类型之间仍可兼得（MVP / 最佳投手 / 金手套 / 银棒奖可同人）。

## 结构

- 实体：`EventAward`（继承 BaseEntity，表 `bs_event_award`）
- 数据访问：`EventAwardRepository`（findByEventId）
- 服务：`EventHonorsService`（奖项推荐计算、人工行叠加、保存校验与全量替换）
- 接口：`EventHonorsApi`（GET/PUT `/event/{eventId}/honors`，请求体 `awards[]`）
- 迁移：`V20261202110000__event_award.sql`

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

## 推荐口径（个人奖项）

- `MVP`：本次赛事全部有综合评分的球员同池（含投手、二刀流与野手），按本次赛事范围个人主场综合评分最高入选；无位置/打席门槛；同分依次按可靠性降序、球员 ID 升序；候选按同序取前 30；人工选中球员同样附带 `overallScore/overallGrade`。
- `BEST_PITCHER`：整体投球榜（ERA 升序）中第一个投球出局数 ≥ `minIp × 3` 的球员；无人达标回落榜首并 `qualified=false`。
- `GOLD_GLOVE`：按位置守备榜（守备率降序、最多 500 人）逐守位聚合，垒球 XF 合并 `XF/XF1/XF2` 后重算守备率。硬门槛同时满足：守备出局数 ≥ `goldGloveMinOuts`（最多应赛场次 × 9，即场次 × 3 局 × 3 出局）、出场场次 ≥ `goldGloveMinGames`（`ceil(最多应赛场次 ÷ 2)`）、守备机会（PO+A+E）≥ 出场场次；达标者按本次赛事个人主场守备综合评分（`EventOverallScore.fieldingScore`）降序（无分最后，同分依次守备率→守备局数→出场场次→球员 ID），推荐第一个未被同类型其他守位占用的球员；某守位无人达标（或达标者均被占位）时按同一排序回落最高者并 `qualified=false`。老赛事无逐位置数据时回落球员级守备榜（按位置筛选、`inn` 换算出局），口径相同。候选列表 = 达标者（守备综合评分降序）在前 + 未达标（同排序）在后，最多 30 人。响应与页面只展示各项守备数据，不下发/不展示守备综合评分（无 `ggScore`）。
- `SILVER_SLUGGER`：除投手外的各守位使用整体打击榜 + 位置资格，保留打席门槛 `PA ≥ minPa`；打席达标者按本次赛事个人主场进攻综合评分（`EventOverallScore.battingScore`）降序（无分最后，同分按原打击榜顺序 OPS 降序→球员 ID），推荐第一个未被同类型其他守位占用的达标者；无人达标回落同排序最高者并 `qualified=false`。候选列表 = 打席达标者（进攻综合评分降序）在前 + 未达标（同排序）在后，最多 30 人；各守位同类型内全局去重（人工行先占位，自动守位按达标候选数升序选人，已选球员排除；人工守位推荐允许自身）。
- 门槛：`minPa = ceil(最多应赛场次 × 1.3)`（仅银棒奖使用并保留，MVP 与最佳阵容已取消打席门槛）；`minIp = 最多应赛场次 × 1`（`LeaderQualification`）；`goldGloveMinOuts = 最多应赛场次 × 9`；`goldGloveMinGames = ceil(最多应赛场次 ÷ 2)`。

> 本文以代码为准（EventAward.java / EventHonorsService.java / EventHonorsApi.java / V20261202110000__event_award.sql）。
