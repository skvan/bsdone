# 赛事最佳阵容实体（EventBestLineupSlot）

## 简介

赛事最佳阵容人工调整行（Issue #307）：赛事状态为 `ended` 后，管理台「赛事管理」的「赛事荣誉」页面（「最佳阵容」Tab）展示系统推荐的最佳阵容（参考 MLB All-Star / All-MLB Team），主办方可逐位置替换球员并保存。页面的个人奖项人工行见《赛事奖项实体(EventAward)》。

语义：**某赛事某位置存在行 = 以人工选择为准；无行 = 使用系统推荐（推荐结果不落库）**。同一赛事同一位置至多一行。

## 结构

- 实体：`EventBestLineupSlot`（继承 BaseEntity，表 `bs_event_best_lineup_slot`）
- 数据访问：`EventBestLineupSlotRepository`（findByEventId / findByEventIdAndPosition / deleteByEventIdAndPosition）
- 服务：`EventHonorsService`（最佳阵容与个人奖项统一推荐计算、人工行叠加、保存校验与全量替换）
- 接口：`EventHonorsApi`（GET/PUT `/event/{eventId}/honors`；最佳阵容与个人奖项共用同一接口，请求体按 `selections`/`awards` 分类）
- 迁移：`V20261202100000__event_best_lineup_slot.sql`

## 表 bs_event_best_lineup_slot

| 字段 | 类型/说明 |
|---|---|
| tenant_id | BIGINT NOT NULL，租户ID |
| event_id | BIGINT NOT NULL，赛事ID（逻辑关联 bs_event.id） |
| position | VARCHAR(8) NOT NULL，守位代码；棒球 C/P/1B/2B/3B/SS/LF/CF/RF/DH，垒球另含 XF |
| player_id | BIGINT NOT NULL，球员ID（逻辑关联 bs_player.id） |
| team_id | BIGINT，球员赛事归属球队ID（保存时快照，可空） |
| 审计字段 | created_by/created_at/updated_by/updated_at/deleted_by/deleted_at（随 BaseEntity） |

唯一约束：`(event_id, position)`（uk_bs_event_best_lineup_slot）。

## 与 Event 的关系

- Event 1—N EventBestLineupSlot（按 `(event_id, position)` 唯一），仅存最佳阵容人工调整行；系统推荐由统计榜单实时计算，不落库。
- 读写门禁：赛事须存在且未软删；非全局查询模式下赛事租户须等于当前租户；写路径走赛事管理权守卫（`ResourceGuard.assertCanManageEvent`）；赛事状态非 `ended` 时拒绝（400）。
- 保存对赛事行加悲观锁（`EventRepository.findByIdForUpdate`）串行化并发写入，按 `(event_id, position)` 全量替换：请求内 `playerId=null` 删除该位置人工行（恢复推荐），请求未出现的位置清除既有行。
- 已软删球员的既有手工行（同位置同人）允许重复保存以保留原球队快照。

## 推荐口径与快照（最佳阵容，2026-12-25 新口径）

- **综合评分**：按「本次赛事范围内个人主场综合评分」从高到低选人（`ClubhouseEvaluationService.evaluateEventOverallScores`，统计行仅取本赛事、按赛事所属联盟桶季度快照，与个人主页筛选该赛事同口径）；不设打席门槛（综合评分已含场次降权/ESS 收缩）。同分依次按原榜单顺序（打者 OPS 降序 / 投手 ERA 升序）、球员 ID 排序。
- **位置资格**：`GamePlayerStatRepository.selectEventPlayerPositions` 返回本赛事「球员×守位」出场场次（逐位置守备统计主 + `bs_game_player_stat.position/first_position` 兜底；SQL 内 `XF1/XF2` 归一 `XF`，`PH/PR/EP/OF/IF` 忽略）；过滤软删赛事/比赛/统计行、`include_stats_in_ranking=false` 的比赛与 `event_scope` 非 `official` 的赛事。
- **捕手/内野（C、1B、2B、3B、SS）**：须本赛事在该守位出场，按综合评分最高入选。
- **外野（LF/CF/RF，垒球含 XF）**：合并为一个外野候选池按综合评分降序，取前 N 名（N=外野空位数，棒球 3、垒球 4）；落位先按本赛事出场最多的外野守位（场次并列按 LF→CF→RF→XF），该守位被更高分球员占据后其余入选者按综合评分顺序补入剩余空位。
- **DH**：从尚未入选的击球员（本赛事有打击记录）中取综合评分最高者，不要求打过 DH。
- **投手 P**：仅在本次赛事有投球记录的投手中评选；入围门槛 `IP ≥ minIp`（`minIp = 最多应赛场次 × 1`，`LeaderQualification`）；达标者按综合评分最高入选，无人达标回落综合评分最高者并 `qualified=false`。
- **全局去重**：同一球员只占一个位置；人工行先占位，自动位置按候选稀缺度升序依次选人（外野合并池作为一个自动单元），人工位置推荐排除其余已选球员但允许自身。`minPa` 门槛仅个人奖项（MVP / 银棒奖）使用，不再用于最佳阵容。
- **球队归属**：按本赛事「球员×出场球队」场次取最多者（并列取 teamId 小者），保存人工行时把该归属队写入 `team_id` 快照；展示时优先使用快照，其次赛事归属队、球员当前所属队。

> 本文以代码为准（EventBestLineupSlot.java / EventHonorsService.java / EventHonorsApi.java / GamePlayerStatRepository.java / ClubhouseEvaluationService.java / V20261202100000__event_best_lineup_slot.sql）。
