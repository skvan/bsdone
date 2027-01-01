# 比赛管理API

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与实时性](#性能与实时性)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：接口清单与示例](#附录接口清单与示例)

## 简介
本文件面向“比赛管理”相关API，覆盖赛事创建、比赛安排、比分更新、比赛结果统计、历史比赛记录查询、精彩时刻标记等能力。文档从系统架构、数据模型、状态流转、CRUD操作、实时同步机制与性能优化等方面给出完整说明，并提供接口清单与调用示例路径，便于前后端对接与运维排障。

## 项目结构
- API层：提供REST接口，负责参数校验、路由分发与统一响应封装
- Service层：业务编排、权限与租户隔离、事务控制、数据一致性保障
- Repository层：数据访问（JPA）
- Model层：实体定义（如比赛、赛事、精彩时刻、历史记录）
- 公共组件：分页、统一返回体、异常处理等

```mermaid
graph TB
Client["客户端"] --> API["API层<br/>GameApi / EventApi / HighlightMomentApi / HistoryRecordApi"]
API --> Svc["Service层<br/>GameService / EventService"]
Svc --> Repo["Repository层<br/>JPA Repositories"]
Repo --> DB["数据库<br/>PostgreSQL/SQLite"]
```

## 核心组件
- 赛事管理：创建、查询、导入比赛结果
- 比赛管理：创建、更新、删除、列表查询、实时快照、比分更新、结果保存
- 精彩时刻：创建、查询、更新、删除
- 历史记录：按多维度查询人员/对象变更历史

## 架构总览
比赛管理采用分层架构：API接收请求并委托Service；Service进行权限校验、租户隔离、业务规则验证与事务控制；Repository完成持久化。关键特性包括：
- 多租户与数据范围控制：通过租户ID与联赛维度限制可访问范围
- 软删除：使用deletedAt字段实现逻辑删除
- 实时快照：比赛支持liveSnapshotJson存储实时比分与局况
- 批量结果导入：支持一次性导入比赛与球员统计数据

```mermaid
sequenceDiagram
participant C as "客户端"
participant G as "GameApi"
participant GS as "GameService"
participant R as "Repository"
participant D as "数据库"
C->>G : POST /game/{id}/save-live
G->>GS : saveLive(id, GameSaveLiveDTO)
GS->>R : 读取/更新比赛与球员统计
R->>D : 写入
D-->>R : 确认
R-->>GS : 成功
GS-->>G : 成功
G-->>C : 200 OK
```

## 详细组件分析

### 赛事管理（Event）
> Issue #665（2026-11-13）：create/update 请求新增 `formatType`、`pointsWin`、`pointsDraw`、`pointsLoss`、`groupCount`、`advancePerGroup`、`thirdPlace`、`bracketSize` 字段，用于赛制、积分制与小组/淘汰赛配置；默认单循环 + 2-1-0。详见 [赛事积分榜与对阵 API](赛事积分榜与对阵API.md)。

- 功能：赛事的增删改查、按联赛与租户过滤、导入比赛结果
- 权限：基于租户与联赛的数据范围控制
- 状态：默认draft，可按需推进
- 详情附带：GET /event/{id} 响应新增 `specialRules` 字段（联赛特殊规则生效值，瞬态、仅详情接口返回；Issue #275，见文末「联赛特殊规则开关与 EP 制」）

```mermaid
classDiagram
class Event {
+Long tenantId
+String name
+Long leagueId
+String season
+String startDate
+String endDate
+String status
+String gameMode
+String description
+Integer sort
}
```

### 比赛管理（Game）
> Issue #665（2026-11-13）：create/update 与 `GameResponseDTO` 新增 `stageCode`、`groupCode`、`roundNo`、`bracketSlot` 字段，用于积分榜与淘汰赛对阵；单/双循环赛事会清空阶段/组别。详见 [赛事积分榜与对阵 API](赛事积分榜与对阵API.md)。
> Issue #686（2026-11-15）：`Game` 实体不再映射 `liveSnapshotJson`（避免列表查询加载大字段），快照正文由同表轻量实体 `GameSnapshot` 按需读写；`GameResponseDTO` 仍返回 `hasLiveSnapshot`，`GET/POST /game/{id}/live-snapshot` 契约不变。

- 功能：创建、更新、删除、列表查询、获取/保存实时快照、比分更新、结果保存、球员统计CRUD
- 状态：status默认scheduled，支持实时更新；inning/topBottom表示当前局与上下半局
- 实时：liveSnapshotJson用于前端轮询或推送展示实时比分
- 统计：每场比赛的球员统计数据独立维护

```mermaid
classDiagram
class Game {
+Long eventId
+Long tenantId
+Long homeTeamId
+Long awayTeamId
+Integer homeScore
+Integer awayScore
+String homeScoreByInning
+String awayScoreByInning
+Integer totalInnings
+Integer inning
+String topBottom
+Boolean hasLiveSnapshot
+String status
+String gameTime
+String gameday
+String venue
+Integer spectatorCount
+String umpireHp
+String gameTag
+String weatherSummary
+Double weatherTempC
+String remark
+Boolean isSpecialResult
+Boolean showRemarkInCard
+Boolean includeStatsInRanking
+String gameMode
}
```

#### 比赛状态流转
```mermaid
stateDiagram-v2
[*] --> 已计划 : "创建比赛"
已计划 --> 进行中 : "开始比赛/更新比分"
进行中 --> 已结束 : "结束比赛/保存结果"
已结束 --> [*]
```

### 精彩时刻（HighlightMoment）
- 功能：创建、查询、更新、删除
- 用途：标记比赛中的高光片段，支持媒体类型与排序权重

```mermaid
classDiagram
class HighlightMoment {
+String subjectType
+Long subjectId
+Long historyEventId
+String displayKey
+Long tenantId
+String title
+String description
+String mediaType
+String mediaSource
+String mediaUrl
+String coverUrl
+String happenedAt
+Integer sortWeight
+Integer pinned
+String status
}
```

### 历史记录（HistoryRecord）
- 功能：按目标类型、关联对象、时间范围等多维度查询变更记录
- 用途：审计与回溯，支持快照与变更内容JSON

```mermaid
classDiagram
class HistoryRecord {
+String recordType
+String type
+String targetType
+Long targetId
+String relatedObjectType
+Long relatedObjectId
+Long tenantId
+String changeDate
+String snapshotJson
+String changePayloadJson
+String remark
}
```

## 依赖关系分析
- API到Service：单向依赖，职责清晰
- Service到Repository：通过JPA进行数据访问
- 权限与租户：Service层集成DataScopeService与TenantQueryPolicyService，确保数据隔离
- 事件与比赛：比赛通过eventId关联赛事，保证上下文一致

```mermaid
graph LR
GameApi --> GameService
EventApi --> EventService
GameService --> GameRepository
GameService --> EventRepository
EventService --> EventRepository
```

## 性能与实时性
- 分页与排序：所有列表接口均支持page、pageSize、sortProp、sortOrder，避免全表扫描
- 条件查询：支持按赛事、年份、球队等多维过滤，减少不必要数据加载
- 实时快照：通过GET/POST /game/{id}/live-snapshot实现轻量级实时比分拉取与更新，适合前端轮询或WebSocket推送
- 批量更新：save-live与save-result支持增量更新比分与统计，降低写放大
- 软删除：使用deletedAt过滤，避免物理删除带来的索引与关联问题
- 建议优化：
  - 对高频查询字段建立复合索引（如tenantId、eventId、gameday）
  - 对liveSnapshotJson做合理分片或缓存策略，避免大对象频繁落库
  - 对统计写入采用批处理或异步队列，削峰填谷

[本节为通用性能建议，不直接引用具体代码行]

## 故障排查指南
- 常见错误码与场景
  - 400 非法参数或缺少必要字段：检查请求体结构与必填项
  - 403 无权限：确认租户与联赛数据范围，检查用户角色与授权
  - 404 资源不存在：核对ID有效性，注意软删除导致不可见
- 定位步骤
  - 查看API日志与Service异常堆栈
  - 检查Repository SQL执行计划与索引命中
  - 核对租户ID、联赛ID、赛事ID是否匹配
- 典型问题
  - 无法修改比赛：可能因非所属租户或已被删除
  - 导入结果失败：校验先发起守备位置唯一性与打序人数要求
  - 实时快照未生效：确认保存接口调用成功且JSON格式正确

## 结论
本套比赛管理API以清晰的层次划分、严格的权限与租户隔离、完善的实时比分与结果管理能力，支撑了从赛事规划到比赛执行与复盘的全流程。通过分页、条件查询与批量更新等手段，兼顾了易用性与性能。建议在部署时结合索引与缓存策略进一步优化高并发场景下的读写性能。

[本节为总结性内容，不直接引用具体代码行]

## 附录：接口清单与示例

### 赛事（Event）
- GET /event/list?page=&pageSize=&sortProp=&sortOrder=&eventScope=
  - 作用：分页查询赛事列表
  - 赛事类型（任务 #67 数据边界一期）：可选 `eventScope` 参数过滤（值域 `official` 正式赛事 / `team_private` 球队私人；非法值按不过滤处理）。上下文行为：门户上下文（无 `X-Scope-Context: manage` 头）强制仅返回 `official`，私人赛事不公开展示；管理上下文（manage 头，含不受限 admin 与窄读球队负责人）全量可见、可按参数筛选，admin 保留编辑纠偏控制权。门户赛事列表（PortalEvents）与管理端共用本端点，靠上下文头分流。
  - 响应字段 `honorsPublic`（瞬态，仅 true 时下发，其余省略；Issue #832 补充）：本页赛事中「已结束、非 `team_private` 且主办方已开启赛事荣誉公开分享」的赛事置 `true`；由 `EventApi.list` 调 `EventHonorsService.fillHonorsPublic` 单次 IN 查询批量装配（无 N+1）。门户赛事一览据此在赛事卡片头部「小奖杯」图标旁展示「赛事荣誉」入口图标（`EventHonorsLinkButton`，跳 `PortalEventHonors`）。
  - 参考：`EventApi.java:53-58`
- GET /event/{id}
  - 作用：获取单个赛事详情
  - 响应：附带 `specialRules` 字段（`{extraBatter, forceHalf, ohtaniRule}` 联赛特殊规则生效值；未挂联赛 / 无记录按默认兜底；Issue #275/#525，见文末专题）
  - 门户 404（任务 #70 数据边界二期 D1）：非管理上下文请求 `event_scope=team_private` 的私人赛事返回 404（文案「赛事不存在或已删除」），与不存在口径一致不泄露存在性；管理上下文（manage 头）不受限可见，admin 保留控制权。契约细节见文末专题「球队私人赛事与私人比赛通道」。
  - 参考：`EventApi.java:60-67`
- POST /event/create
  - 作用：创建赛事
  - 赛事类型（任务 #67）：请求体新增 `eventScope`（值域 `official`/`team_private`），缺省 `official`；白名单校验，非法值返回 400（文案「不支持的赛事类型：xxx」）。私人赛事由系统自动维护（二期）但 admin 保留控制权。
  - 参考：`EventApi.java:69-73`
- PUT /event/update/{id}
  - 作用：更新赛事
  - 赛事类型（任务 #67）：请求体 `eventScope` 缺省时沿用存量值（防旧客户端把 `team_private` 翻回 `official`）；显式传值走白名单校验，非法值 400。
  - 参考：`EventApi.java:81-85`
- DELETE /event/delete/{id}
  - 作用：删除赛事（软删除）
  - 参考：`EventApi.java:87-91`
- POST /event/{eventId}/import-game-result
  - 作用：导入比赛结果（含比赛与统计）
  - 把关：投手行若同时送来 R/ER/UER/PENDING 四栏，必须满足 `R = ER + UER + PENDING` 且 `ER ≤ R`，否则整份导入返回 400；缺任一栏即跳过判定（旧导入端兼容）。口径见《数据模型设计/统计实体》「单一写方」段。
  - 范围：本次只阻断导入链路；`save-result` 仍沿用 §11 结算警告（非阻断），既有保存行为不变。
  - 参考：`EventApi.java:75-79`

### 比赛（Game）
- GET /game/list?page=&pageSize=&sortProp=&sortOrder=&eventId=&eventIds=&years=&teamId=&region=&provinceAdcode=
  - 作用：分页查询比赛列表，支持多维过滤
  - 按区过滤（Issue #751 P1）：`region` 大区 code（大小写不敏感；缺省/空串/`ALL` = 全区不过滤，行为与改动前逐条一致）；主队或客队属于该区即命中（与既有 `teamId` 的 or 口径一致，同一场不重复）；`provinceAdcode` 为 6 位省份 adcode（七大区目录内 31 个之一），与 `region` 同时给出时取交集；非法值返回业务码 400（同时映射 HTTP 400；文案键 `region.group.unknown` / `region.province.invalid` / `region.province.conflict`）
  - 联赛按区过滤（Issue #751 P3）：`GET /league/list` 同样支持 `region` / `provinceAdcode`，语义与球队列表一致；未设置地区 adcode 的联盟只在全区出现
  - 参考：`GameApi.java:62-69`
- GET /game/{id}
  - 作用：获取比赛详情
  - 响应字段 `engineManaged`：该场是否已有 ER 引擎事件；`true` 时前端把 `ER`/`R` 视为引擎只读字段
  - 参考：`GameApi.java:71-75`
- GET /game/{id}/live-snapshot
  - 作用：获取实时快照（比分、局况等）
  - 参考：`GameApi.java:77-81`
- POST /game/{id}/live-snapshot
  - 作用：保存实时快照
  - Issue #234：`snapshotJson` 内增加 `activeAbContext`、`pendingAtBatResultCode`、`pendingAtBatResultText`，保存打席开始时的垒况、球数、比分、守备位置及待定结果；同样写入撤销/重做帧。旧快照缺少这些字段时按恢复现场初始化上下文，无法补出原打席开始状态。接口仍使用 `{snapshotJson}` 包装，不新增表字段。
  - 撤销/证据变短（Issue #713）：可选 `allowEvidenceShrink`（布尔，缺省 false）。撤销/重做后的现场保存由前端显式带 true，允许把逐棒记录变短（含清零）；旧设备/陈旧标签页未标记意图的短档一律返回 409（日志 `reason=snapshot_event_count_shrink_without_intent`，清零沿用 `snapshot_event_count_wiped`）。得分低于记分栏仍拒收。
  - 拒收文案的语言（Issue #713 的后端 i18n 轮）：五条 409 的 `msg` 由服务端按请求语言解析，键为 `snapshot.guard.run.regress`、`snapshot.guard.run.regressUnknown`、`snapshot.guard.events.wiped`、`snapshot.guard.events.shrink`、`snapshot.guard.payload.unreadable`；局部重建守门为 `reconstruct.guard.partialDenominator`。词典是 `messages.properties`（简体中文，兼兜底）、`messages_zh_TW`、`messages_en`。请求语言优先 `X-UI-Locale`，其次 `Accept-Language`，两者都没有用简体中文；`ja`/`ko` 归英文只在 `X-UI-Locale` 路径生效，只发 `Accept-Language` 的其它系统语言会落到简体兜底原文（前端恒发该头，浏览器使用者走不到这一支）。响应形状不变：HTTP 200、`code=409`；不新增 `data.reason` 通道，解不出键退回异常自带原文，不给空串或键名。
  - 解析不出的 payload 单独拒收：`snapshotJson` 完全读不出对象树、且本次要用 0 条覆盖云端已有的逐棒记录时，返回 409（日志 `reason=snapshot_payload_unreadable`）。这一支排在 `allowEvidenceShrink` 放行之前——带撤销意图的坏正文同样不落库，否则等于把「空壳快照」的入口开给任何带该标志的请求。
  - 日志 reason 键（#713 起）：`snapshot_event_count_shrink`（带意图放行）、`snapshot_event_count_shrink_without_intent`、`snapshot_event_count_wiped`、`snapshot_event_count_wiped_allowed`（兼容旧检索）、`snapshot_run_total_regress`；重建守门继续使用既有键 `local_official_runs_lower`、`partial_rebuild_confirmed`、`reconstruct_denominator_short`（本版不改名，历史检索口径不断）。
  - 参考：`GameApi.java:83-87`
- POST /game/create
  - 作用：创建比赛
  - 参考：`GameApi.java:95-99`
- POST /game/private
  - 作用：快录新建私人比赛（任务 #70 数据边界二期；MY TEAM 门户入口，不走正式赛程逻辑）
  - 契约：主队/对手必填，时间/场地可选；固定挂本队私人赛事（lazy 创建）、`status=scheduled`、比分 0:0；返回 `{id, eventId}` 供前端直接跳快速记录页。**旁路排赛报名制门槛**（见「排赛报名制门槛」小节的例外说明）。权限/守卫/可见性见文末专题「球队私人赛事与私人比赛通道」。
  - 参考：`GameApi.java:157-167`
- PUT /game/update/{id}
  - 作用：更新比赛
  - 参考：`GameApi.java:101-105`
- POST /game/{id}/save-live
  - 作用：更新比赛实时比分与部分统计
  - 授权（任务 #36）：`team_manager` / `league_organizer` 角色已补绑本端点及 `GET /game/{id}`、`GET /game/{gameId}/stats`、`POST /game/{id}/lineup-snapshot`、`GET /event/{eventId}/teams/{teamId}/roster-players`；账号在当前租户获 `quick_record` 功能授权时，`ResourceGuard.assertCanRecordGame` 以「或」关系放行本租户内已关联赛事的比赛写入（不放宽租户隔离与存在性/软删校验；逐棒快照缩小意图守门不变）
  - ER 单一写方：若该场已有 `bs_earned_run_play`，请求里的 `er` 被忽略；`pitchR/ER/UER/PENDING` 只由 ER 引擎写。无引擎数据的 legacy 场次仍接受 `er`
  - 纸质表单字段（Issue #347）：打者新增 `io`；投手新增 `pitchDoubles/pitchTriples/pitchSh/pitchSf/pitchIo`，并接收 `pitchBb/pitchIbb/pitchHbp` 分项。`bb`/`pitchBb` 含 IBB；`bbHp=bb+hbp`，`pitchBbHp=pitchBb+pitchHbp`
  - 牵制企图（Issue #668，V20261112100000）：投手统计新增 `pickoffAttempts`，记录投手在两次投球之间向垒上牵制投球的次数；同垒牵制的未果/出局/暴传均计 1，捕手牵制不计。非 WBSC 官方基础统计；缺栏时保留库中原值，显式 0 清零
  - 盒子比分守备表（关联 #446）：`stats` 新增 `firstPosition`（本场首次上场防守的守位，后续换位不覆盖；DH/PH/EP 为空；旧客户端缺栏保留库中原值）。仅在实际守备/换守备落位时写入，代打/代跑未防守前不继承被换下者守位
  - 逐位置守备（2026-10-29，P1/P3）：可选 `fieldingPositions` 数组，元素 `teamId/playerId/position/outs/po/a/e/dp/pb/catcherCs/catcherSb/fieldingGs`（`outs` 为守备出局数，3 outs=1 局；`po/a/e` 为该位置接杀/助杀/失误数；`dp/pb/catcherCs/catcherSb` 为该位置双杀/捕逸/盗垒阻杀/被盗垒数；缺省 0，范围 0..999）。出现该键即视为该场全量替换 `bs_game_fielding_pos_stat`，并按球员 `sum(outs)` 回写 `def_inn`（10 outs→3.1）；`DH/PH/EP` 不接受；缺省不触碰
  - 赛后守备补记（Issue #554）：已完赛保存前先按完整快照复核源 Play，失效补记先扣回；随后按该场仍 `APPROVED` 的 `bs_game_fielding_adjustment` 重新 +1，避免保存把补记的 A/TC 冲掉；仅重放本次 `stats` 实际写入的统计行，部分载荷遗漏的行保留原值。实时录入正常快照路径提交基础统计，故不会重复累计；无快照 `Do()` 重建路径的统计来自 `/stats`（已含补记），前端会带 `statsIncludeFieldingAdjustments=true`，服务端跳过回放
  - 守备表先发排序（V20261031100000）：`stats` 新增 `startingPosition`（本场先发守备位；先发野手/先发投手有值，DH/替补为空）；旧客户端缺栏保留库中原值
  - 换人事务（2026-10-27）：可选 `substitutions` 数组，与 `stats` 同一事务落 `bs_game_substitution_event`；同一 `transactionId` 重试幂等。元素字段：`transactionId/teamId/inning/topBottom/changeType/slot/outPlayerId/inPlayerId/outPosition/inPosition`；`changeType` 为 `SUBSTITUTION/POSITION_CHANGE/PITCHING_CHANGE/DH_CANCEL`。事件只记录净变化，统计事实仍以 `stats` 为准
  - 实时自动写：LiveGame 已自动累加 IBB/BB/HBP 分项、GDP、DP、INN、PB、SB允许、CS、GO/FO、投手 2B/3B/SH/SF/IO 与捕手妨碍 IO；首名投手自动标记 GS。W/L/SV/HLD 仍由管理端补录
  - 参考：`GameApi.java:107-111`
- POST /game/{id}/earned-runs/reconstruct
  - 作用：全量替换并重建指定半局的 ER/UER 判定，返回逐分结果与责任投手汇总
  - 请求：`inning`、`half`（`top`/`bottom`）及按 `sequence` 严格递增的完整 `plays` 列表
  - 完整性守门（Issue #714）：可选 `officialRuns`（客户端当前官方总分）。同一次保存里 `save-live` 尚未落库时用它作证人，撤销/改小本半局得分后不会被旧记分误拒；缺省沿用服务器记分栏。本地为 0 且服务器有分时视为未载入，仍按服务器分守门；本地低于服务器会留 `local_official_runs_lower` 日志。
  - 局部重建（Issue #713）：可选 `confirmPartialRebuild`（布尔，缺省 false）。重建后判定数低于记分栏时默认 409（日志 `reason=reconstruct_denominator_short`，文案键 `reconstruct.guard.partialDenominator`）；明确做局部重建时带 true 越过，留 `partial_rebuild_confirmed` 警告供赛后复核。
  - 判定输入：得分跑者可携带 `wouldScoreWithoutMisplay`（布尔，可空）——记录员对「若没有捕逸等防守失误，该跑者是否仍会得分」的判断；传 `null` 或省略时，捕逸得分保留为 `PENDING` 待人工覆核
  - 注意：该接口不是增量追加；判决待定时应传 `rulingPending=true`，结果会保留为 `PENDING`
  - 累计：按该半局新旧判定差额同步更新责任投手的 `pitchR`、`er`、`unearnedR` 与 `pendingR`，重放不会重复累计；责任投手统计列不存在时自动补建（teamId 取该半局守备方）
  - 响应新增 `pitcherAbsoluteTotals`：每投手应用本次差额后的库内绝对 R/ER/UER/PENDING；前端只覆盖、不累加。旧响应缺少该字段时前端不做本地 ER 变更
  - 权限：沿用比赛写入权限、租户隔离与赛事数据范围校验
- GET /game/{id}/earned-runs/play-keys
  - 作用（Issue #712）：返回该场已落库的定案打席键，供前端重进时校验本地快照是否覆盖云端记录
  - 响应：`{ keys: [{ inning, half, sequence, sourceEventId }] }`；只返回 `sourceEventId` 非空的已落库行，按局/半局/序升序
  - 口径：`sourceEventId` 与前端 `toEarnedRunPlay(event).playId` 同源（`inning*1000000 + half*500000 + sequence`）；空集合表示该场还没有落库定案，前端视为无可校验。只读，无副作用
- GET /game/{id}/earned-runs/decisions
  - 作用：查询该场逐分判定，含半局/跑者/原始责任投手/有效责任投手/人工调整信息
  - 响应新增：`effectivePitcherId/effectivePitcherName`、`adjustmentId/adjustmentAction/adjustmentReason`、`voided`
  - 口径：原始 `responsiblePitcherId/pitcherName` 永不覆盖；有生效改派时有效投手为目标投手，作废时有效投手为空
- PUT /game/{id}/earned-runs/decisions/{decisionId}
  - 作用：人工覆核自责/非自责（现有能力）
  - 校验：若该判定已作废需先恢复；按有效责任投手检查 R/ER 人工覆写冲突
- POST /game/{id}/earned-runs/decisions/{decisionId}/reassign
  - 作用：把该得分的有效责任投手改派给同队另一名投手
  - 请求：`targetPitcherId`（必填）、`reason`（≤200 字，可空）
  - 校验：仅 final；目标必须是本场同队投手；不能等于当前有效责任投手；旧 ACTIVE 调整置 `SUPERSEDED`
- POST /game/{id}/earned-runs/decisions/{decisionId}/void
  - 作用：作废误录判定，该得分不再计入任何投手 R/ER；原始判定保留
  - 请求：`reason`（≤200 字，可空）；重复作废返回 400
- POST /game/{id}/earned-runs/decision-adjustments/{adjustmentId}/revoke
  - 作用：撤销最近一次改派/作废，恢复引擎责任投手
  - 校验：仅 `ACTIVE` 可撤销；撤销后状态置 `REVOKED`
  - 生效：三个写接口均按全场判定绝对重算受影响投手 R/ER；删除/转记守卫按有效责任投手判断
- GET /game/{id}/earned-runs/pitchers
  - 作用：赛后复核列出本场投手的 R/ER/UER/PENDING 合计及生效中的人工覆写，供「比赛复核 → 投手 R/ER」页签使用
  - 前置：仅 `status=final` 的比赛可调用；否则 400「比赛结束后才能复核投手 R/ER」
  - 响应：`List<PitcherRunTotalsDTO>`；字段含 `playerId/playerName/teamId/pitcherOrder/runsAllowed/earnedRuns/unearnedRuns/pendingRuns/engineRunsAllowed/engineEarnedRuns/overrideId/overrideNote/overriddenBy/overriddenAt`；`pitcherOrder` 为登板序（仅统计行存在时有值，用于前端按投手上场顺序排列）
  - 口径：引擎值按该场全量判定计算；有生效覆写时 `runsAllowed/earnedRuns` 取人工值，`unearnedRuns=R−ER`、`pendingRuns=0`；`engineRunsAllowed/engineEarnedRuns` 始终保留引擎值，供撤销预览
- PUT /game/{id}/earned-runs/pitchers/{playerId}/override
  - 作用：保存指定投手的 R/ER 人工覆写（绝对值）
  - 请求：`runsAllowed`、`earnedRuns`（0..99，且 `earnedRuns <= runsAllowed`）、`note`（≤200 字，可空）
  - 校验：仅 final；比赛写入权限 + 租户隔离；该场必须已有 ER 引擎数据（`bs_earned_run_play`），否则 400 提示直接在结果录入编辑；球员必须是本场投手（有投手统计行或责任投手判定）
  - 生效：立即按全场判定重算；有生效覆写的投手按人工值写入 `pitchR/er/unearnedR/pendingR`，其余投手仍按引擎；同一投手已有生效覆写时就地更新，撤销/失效后重新覆写新建审计行
  - 并发：同一投手同时保存撞部分唯一索引时返回业务码 409「该投手已有其他复核结果，请刷新后重试」
- POST /game/{id}/earned-runs/overrides/{overrideId}/revoke
  - 作用：撤销人工覆写，恢复引擎绝对值；该投手无判定时四字段归零
  - 校验：仅 `APPROVED` 可撤销；已撤销/失效返回 400；权限同覆写
  - 失效规则：半局重建时，该半局新旧判定涉及的责任投手，其生效覆写自动置 `INVALIDATED` 并保留原因；已人工覆写的投手拒绝再修改其逐分判定，需先撤销覆写
- GET /game/{id}/fielding-adjustments
  - 作用：查询该场赛后守备补记记录（`bs_game_fielding_adjustment`），供结果补录页「守备补记 A」页签使用
  - 前置：仅 `status=final` 的比赛可调用；否则 400「比赛结束后才能进行守备补记」
  - 响应：`List<FieldingAdjustmentListDTO>`；字段含 `sourceEventId/sourceSequence/inning/half/teamId/playerId/playerName/position/assistCount/status/sourceText/note/revokedBy/revokedAt/invalidReason/sourceValid`
  - 失效：完整快照（`playEventsComplete=true`）中找不到源 Play 的有效补记会先置为 `INVALIDATED` 并扣回统计
- GET /game/{id}/fielding-adjustments/candidates
  - 作用：从比赛 live snapshot 计算守备补记候选，供结果补录页在无现场快照上下文时直接展示
  - 前置：仅 `status=final`；权限同补记新增
  - 响应：`List<FieldingAdjustmentCandidateDTO>`；字段含 `sourceEventId/inning/topBottom/teamId/sequence/inningLabel/outsBefore/baseLabel/resultText/players`
  - 筛选：仅返回失误 Play（`E/ADVANCE_FE/DK3_REACH_E`、`ERROR*` 或文本含「失误」）；守备方按半局推导（上半局主队、下半局客队）
  - 球员：`players[]` 含 `id/name/number/position/positions`，来自本场该守备方统计行，供前端选择补记球员与守位
- POST /game/{id}/fielding-adjustments
  - 作用：在指定失误 Play 上补记 1 次助杀 A
  - 请求：`sourceEventId`（必填，源 Play 的 `id`）、`playerId`、`position`（P/C/1B/2B/3B/SS/LF/CF/RF；缺省取球员当前守位）、`note`（≤200 字）
  - 校验：源 Play 必须存在于当前快照且为失误 Play（`E/ADVANCE_FE/DK3_REACH_E` 或文本含「失误」）；守备方由半局推导（上半局主队、下半局客队）；补记球员必须在本场该队统计行中；同一 `gameId+sourceEventId+playerId`（不区分守位）重复补记返回 409；已撤销/失效的同键记录复用并重新生效
  - 生效：球员行 `a/tc` 与对应位置行 `a` 立即 +1；不改变 R/ER
  - 权限：比赛写入权限 + 租户隔离 + final 门禁
- POST /game/{id}/fielding-adjustments/{adjustmentId}/revoke
  - 作用：撤销一条已生效补记，保留审计行并把球员行 `a/tc` 与位置 `a` 扣回
  - 校验：仅 `APPROVED` 可撤销；已撤销/失效返回 400；权限同新增
- POST /game/{id}/pitcher-transfers
  - 作用：赛后补录把一条投手统计行转记到同队另一名投手；只转记，不删除源行
  - 请求：`sourceStatId`、`targetPlayerId`、`note`（可空）
  - 校验：仅 final；源行必须是本场投手行；目标必须是本场同队投手行；源行 R/ER/UER/PENDING/旧 `earnedR` 必须为 0 且无自责分判定，否则 400（先处理 ER）
  - 合并：目标已有值优先；源行非零、目标为零的投球/守备字段并入目标；源行可转记字段清零；R/ER 不参与转记；逐位置守备按守位合并（目标已有优先，否则移动源位置行）
  - 审计：写 `bs_game_pitcher_transfer`，保存源行/目标行前后快照、操作人、时间；源行保留，等待单独的删除确认
- POST /game/{id}/pitcher-transfers/{transferId}/delete-source
  - 作用：转记成功后单独删除源行（与转记是两个动作）
  - 校验：仅 `TRANSFERRED` 可删除；源行必须全零（含 PA）、无自责分判定、无剩余守备位置数据；删除后转记审计置 `DELETED`
- GET /game/{id}/identity-transfers/preview
  - 作用：整名球员身份转记预览，返回源/目标球员、可转记行、守备位置、ER 判定数与阻断项
  - 参数：`sourcePlayerId`、`targetPlayerId`（必填，同队且不能相同）
  - 前置：仅 `status=final`；比赛写入权限 + 租户隔离
  - 响应：`IdentityTransferPreviewDTO`，字段含 `sourcePlayerId/sourcePlayerName/targetPlayerId/targetPlayerName/teamId/transferable/blockers/rows/fieldingPositions/erDecisionCount/sourceOverride/targetOverride/liveSnapshotAvailable/liveReferenceCount/fieldingAdjustmentCount/liveRosterConflict`
  - `rows[]`：`isPitcher/sourceStatId/targetStatId/targetExists`；目标无对应统计行时表示转记时移动/新建
  - `liveReferenceCount`：现场记录中源球员的 Play/阵容/统计缓存引用数；`fieldingAdjustmentCount`：生效中的守备补记数
  - `liveRosterConflict`：源/目标同时在同一阵容或替补名单；此时仍可转记统计/守备/ER，但 `LIVE_RECORDS` 范围不可用
  - 只读：不写库
- POST /game/{id}/identity-transfers
  - 作用：整名球员身份转记（统计、逐位置守备、ER 判定、现场记录），覆盖“从头到尾选错人”
  - 请求：`sourcePlayerId`、`targetPlayerId`、`scopes`（`STATS/FIELDING/ER_DECISIONS/LIVE_RECORDS`，缺省前三项；显式空数组或未知范围返回 400）、`note`（≤200 字）
  - 校验：仅 final；源/目标必须在本场；同队且不同人；源数据全零时拒绝重复转记；目标无本场统计时必须在源球队名单中；目标同一失误 Play 已有守备补记时阻断；`LIVE_RECORDS` 要求该场有现场记录且源/目标不在同一阵容/替补名单；目标已有统计行时按“目标值优先、源非零补缺”合并；R/ER 覆写随 `ER_DECISIONS` 范围移动；ER 判定通过 `REASSIGN` 调整改派到目标；守备补记随 `FIELDING` 范围改挂目标
  - 现场记录：改写 `playEvents`、阵容/替补名单、`playerStatsById`、`gameState.runners`、`slotSubHistory` 等球员归属；转记前现场记录精简快照写入 `source_before`，undo/redo 历史不参与改写也不入库
  - 审计：写 `bs_game_identity_transfer`，保存源/目标前后快照、范围、操作人、时间；统一台账写 `IDENTITY_TRANSFER/TRANSFER`
  - 响应：`IdentityTransferResultDTO`（`transferId/sourcePlayerId/targetPlayerId/status`）
  - 转记完成不删除源数据；删除是独立动作
- POST /game/{id}/identity-transfers/{transferId}/delete-source
  - 作用：转记成功后单独删除源球员的统计行与逐位置守备（保留现场记录）
  - 校验：仅 `TRANSFERRED` 可删除；`transferId` 必须属于本场本租户；源数据必须全零且无守备位置、有效判定、R/ER 覆写、守备补记；现场记录仍引用源球员时要求先按 `LIVE_RECORDS` 转记；删除后转记审计置 `DELETED`，统一台账写 `DELETE_SOURCE`
- GET /game/{id}/stat-rows/{statId}/delete-check
  - 作用：删除统计行前的结构化诊断，返回剩余字段与领域阻断项
  - 前置：仅 `status=final`；比赛写入权限 + 租户隔离
  - 响应：`StatRowDeleteCheckDTO`，字段含 `statId/playerId/isPitcher/deletable/recommendedAction/blockers`
  - blocker 类型：`DATA_FIELD`（key/label/value）、`ER_DECISION`（有效责任投手判定数）、`FIELDING_ADJUSTMENT`（生效补记数）、`FIELDING_POSITION`（守备位置行数）
  - 推荐动作：有 ER 判定/失分 → `ER_REVIEW`；有守备补记 → `FIELDING_REVIEW`；投手的守备位置可随转记搬移 → `TRANSFER`；仅剩余字段 → 投手 `TRANSFER`、非投手 `CLEAR_FIELDS`；无阻断 → `NONE`
  - 只读：不执行删除；删除仍走原接口并保留原守卫
- GET /game/{id}/adjustments
  - 作用：统一修订台账（结果页字段修改 + ER 判定/R/ER 覆写/守备补记/投手转记）
  - 前置：仅 `status=final`；比赛写入权限 + 租户隔离
  - 响应：`List<GameStatAdjustmentDTO>`；字段含 `scope/action/sourceType/sourceId/teamId/playerId/playerName/isPitcher/fieldKey/fieldLabel/beforeValue/afterValue/status/reason/operatorId/operatedAt`
  - scope：`PLAYER_STAT/ER_DECISION/PITCHER_RUN_OVERRIDE/FIELDING_A/PITCHER_TRANSFER/IDENTITY_TRANSFER`
  - 写入：`save-result` 逐字段 diff；领域动作由 GameService 编排层在成功后写入；写入使用独立事务，失败不阻断原操作
  - 说明：领域表仍是审计权威；统一台账提供跨类型视图，“修订记录”页签保留领域时间线
- GET /game/{id}/stat-base/compare
  - 作用：对比首次 final 保存的基座快照与当前有效值，返回差异字段
  - 前置：仅 `status=final`；比赛写入权限 + 租户隔离
  - 响应：`StatBaseCompareDTO`，字段含 `legacy`（无基座）、`rows[]`（球员/来源/捕获时间/差异字段）
  - 差异字段：`key/label/baseValue/effectiveValue`
  - 口径：基座只在首次 final 保存（`save-result` 或 LiveGame `save-live`）时写入且不覆盖；无基座的历史场次返回 `legacy=true`；无差异的球员不返回
- GET /game/{id}/revision-audit
  - 作用：统一修订记录，聚合 ER 判定改派/作废、投手 R/ER 覆写、守备补记、投手行转记、整名球员身份转记
  - 前置：仅 `status=final`；比赛写入权限 + 租户隔离
  - 响应：`List<GameRevisionAuditDTO>`；字段含 `auditType/recordId/action/status/summary/reason/operatorId/operatedAt`
  - 排序：`operatedAt` 倒序；相同时间按 `recordId` 倒序
  - 只读：撤销/恢复仍从 ER 复核、守备补记 A、投手 R/ER 各自页签操作
- POST /game/{id}/save-result
  - 作用：保存比赛最终结果与统计
  - P/DH 强校验（#478）：`save-result` 与 `import-game-result` 中，同一球队的打击行（`battingOrder>0`，含 `isPitcher=1` 的二刀流合并行）不可同时出现 DH 与打击投手（P）；同一球员既列 DH 又列投手（规则 5.11(b) P/DH 二刀流）放行。门控：`save-result` 仅当库内与本次请求状态都为 `final`（纯赛后补录）时跳过；同请求置 `status=final` 或 final 重开 live 均照常校验。`import-game-result` 仅在导入进行中场次时校验（缺省落 final，特殊赛果不校验）
  - ER 单一写方：引擎场次默认忽略请求里的 `er`/`pitchR`；若某投手笔显式带 `manualPitcherRunOverride=true`，则把该行 R/ER 保存为人工覆写（仅 final，`0 ≤ ER ≤ R ≤ 99`），只更新该投手统计，不触发全场引擎重算，避免用不完整判定改写其他投手。legacy 无引擎数据场次仍允许手工修正
  - 结果页人工覆写 R/ER：同一投手已有生效覆写时就地更新；如需恢复引擎值，到「比赛复核 → 投手 R/ER」撤销。该路径只写覆写与统计，不读写 LiveGame 现场快照
  - 赛后守备补记（Issue #554）：结果页统计来自 `GET /game/{id}/stats`（已含补记后的 A/TC），本接口不再回放补记；若后续客户端改为提交基础统计，需显式约定回放标记，避免重复 +1
  - 守备合计回写（Issue #701）：结果页守备表编辑的是球员级守备合计；保存时按「提交值 − 该球员逐位置合计」的差额回写 `bs_game_fielding_pos_stat`（`po/a/e/dp/pb/catcherCs/catcherSb/outs/fieldingGs`），保证球员级总表与逐位置明细、盒子比分一致；字段缺栏不回写（不误清零）。同一球员多守位时正差额落在出场局数最多的位置行，负差额按出场局数从多到少扣减。二刀流同时提交打者段与投手段时以打者段为准（其合计覆盖全部守备位置）
  - 逐位置守备（Issue #701 后续）：`fieldingPlayerParts` 按球员整体替换该球员的逐位置行，`rows: []` 表示清空该球员全部守位，未出现的球员不动。仅 `final` 接受（非 final 返回 400）；后端按行重算球员级 PO/A/E/DP/PB/CS/SB/INN/TC，并按守位对齐旧/新行写修订台账（`scope=FIELDPOS_STAT`、`sourceType=RESULT_SAVE`、`ADD_ROW/UPDATE_FIELD/DELETE_ROW`，无变化的字段不写）。未携带该字段的旧页面继续按上面的差额回写处理（#704）。守备补记 A 已包含在提交值中，不重放
  - 行删除语义：`stats` 未出现但未列入 `removedStatIds` 的既有行一律保留；只有 `removedStatIds` 显式列出的既有统计行才物理删除。同一行同时出现在 `stats` 与 `removedStatIds` → 400；`removedStatIds` 含本场不存在的 id 或 null 时忽略，重复 id 只删一次。结果页删除打者/投手时由前端带上被删的 `statId`（删除后又补录同一球员则不再提交），旧页面漏带不再触发删除
  - 引擎场次投手行经 `removedStatIds` 删除时仍要求全零且无自责分判定，否则 400（先转记 / 先处理判定）；全零判定现在包含 `pitchPa`（PA 已开放为可编辑列并与 BF 同步）
  - 纸质表单字段（Issue #347）：`StatPart` 新增 `io/pitchDoubles/pitchTriples/pitchSh/pitchSf/pitchIo`；结果页四栏同送数字（`pitchBb/pitchIbb/pitchHbp/pitchBbHp`），后端对缺栏保留既有值、显式 0 清零（#387/#459）
  - 牵制企图（Issue #668）：`StatPart` 新增 `pickoffAttempts`；缺栏保留库中原值，显式 0 清零。结果页可手工修正该列，统计口径见 `数据模型设计/统计实体.md`
  - 注：`gameNumber`（场次）与 `venue`（场地）为整字段覆盖——请求体传 null 或省略即视为清空（用于前台不显示场次/场地，issue #28）；其余比分/统计字段仍为增量更新
  - 参考：`GameApi.java:113-117`
- DELETE /game/delete/{id}
  - 作用：删除比赛（软删除）
  - 参考：`GameApi.java:119-123`
- GET /game/{gameId}/stats
  - 作用：查询某场比赛的球员统计
  - 响应：`PageResult<GamePlayerStat>`；V20261028160000 起含 `firstPosition`（首次上场守位，旧数据为空时前端回退 `position` 展示），V20261031100000 起含 `startingPosition`（先发守备位，旧数据为空时前端回退棒次/列表序）；新增瞬态字段 `fieldingAdjustmentA`（只填在可计入的野手行/仅守备投手行，表示该球员本场已计入的守备补记 A；不落库，供无快照 `Do()` 路径判断统计是否已含补记）
  - 参考：`GameApi.java:89-93`
- GET /game/{gameId}/fielding-positions
  - 作用：查询某场逐位置守备统计（`bs_game_fielding_pos_stat`），供箱线图/详情与位置维度使用；比赛详情守备表据此展示同一球员的逐位置明细（#524）
  - 响应：`PageResult<GameFieldingPosStat>`（`list/total`）；字段见数据模型「逐位置守备统计（GameFieldingPosStat）」
  - 顺序：按 `team_id, player_id, id` 升序；`id` 保留 `save-live` 全量替换时的首次触达顺序。详情端仅在明细与球员级汇总一致时展示展开行
- GET /game/{gameId}/substitutions
  - 作用：按全场 `sequence` 查询换人事务事件（`bs_game_substitution_event`），用于审计、箱线图换人顺序与现场重建
  - 响应：`PageResult<GameSubstitutionEvent>`（`list/total`）；字段见数据模型「换人事务事件（GameSubstitutionEvent）」
- POST /game/stats/create
- PUT /game/stats/update/{id}
- DELETE /game/stats/delete/{id}
  - 作用：球员统计CRUD
  - 引擎场次（已有 `bs_earned_run_play`）：create 把 R/ER/UER/PENDING 归零；update 保留四个字段并拒绝修改比赛/球员/投手身份；delete 对投手行要求“全零且无自责分判定”，否则返回 400（先转记数据 / 先处理判定）；零数据投手行允许删除
  - 全零判定包含 `pitchPa`：结果页新增 PA 列，PA 与 BF 双向同步；`pitchBf`、用球数、安打、失分等实际统计仍参与
  - 参考：`GameApi.java:125-141`

### 精彩时刻（HighlightMoment）
- GET /highlight-moment/list?page=&pageSize=&sortProp=&sortOrder=&subjectType=&subjectId=&mediaType=&status=
  - 作用：分页查询精彩时刻
  - 参考：`HighlightMomentApi.java:46-49`
- POST /highlight-moment/create
  - 作用：创建精彩时刻
  - 参考：`HighlightMomentApi.java:51-55`
- PUT /highlight-moment/update/{id}
  - 作用：更新精彩时刻
  - 参考：`HighlightMomentApi.java:57-61`
- DELETE /highlight-moment/delete/{id}
  - 作用：删除精彩时刻
  - 参考：`HighlightMomentApi.java:63-67`

### 历史记录（HistoryRecord）
- GET /history-record/list?page=&pageSize=&sortProp=&sortOrder=&targetType=&targetId=&relatedObjectType=&relatedObjectId=&type=&recordType=&dateFrom=&dateTo=
  - 作用：分页查询历史记录
  - 参考：`HistoryRecordApi.java:40-44`
- POST /history-record/create
  - 作用：创建历史记录
  - 参考：`HistoryRecordApi.java:46-50`

## 阵容保存与秩序册校验（电子秩序册，Issue #310）

赛事存在任意参赛记录（含仅邀请）后即为「受限赛事」：其比赛录入阵容与统计写入仅可使用各队报名球员。

### 端点

| 方法 | 路径 | 用途 | 说明 |
|---|---|---|---|
| POST | /game/{id}/lineup-snapshot | 阵容专用保存（门①） | body `{snapshotJson}` 同 `/{id}/live-snapshot`；受限赛事解析快照中 `homeLineup/awayLineup/homeBench/awayBench/homeFieldingPitcherId/awayFieldingPitcherId/homeLastDhAddedFromPoolId/awayLastDhAddedFromPoolId` 的球员 id，按主客队分别校验 ⊆ 该队有效报名名单；违规 400（消息含球员名与球队名）。阵容板保存/开始录入走此端点；比赛进行中的高频自动保存仍走 `/{id}/live-snapshot`（不解析校验）。该请求的 payload 不含 `playEvents`，快照守门视同「未提及逐棒记录」：服务器现有的逐棒记录段落并回，不因清零那道拒收；若因其它原因返回 409，文案语言与 `/{id}/live-snapshot` 同一套 |

### 统计写入门（门②）

- `POST /game/{id}/save-live`（stats 部分）、`POST /game/{id}/save-result`（stats 部分）、`POST /game/stats/create`、`PUT /game/stats/update/{id}`：受限赛事下逐条校验 `(teamId, playerId)`。
- **首次引入口径**：仅拦截「为本场首次引入的名单外球员」——若 `(gameId, teamId, playerId)` 已有有效统计行，其更新不受限（保护进行中比赛与历史修正）。
- 违规 400：「球员「X」未在本赛事秩序册名单中，无法记入比赛数据」。
- `save-result` 若同请求迁移 eventId，按**目标赛事**口径校验（`dto.game.eventId` 优先）。
- 无赛事（eventId 为空）或赛事无参赛记录 → 全部跳过（现行为不变）。

### 选人池端点

- `GET /event/{eventId}/teams/{teamId}/roster-players`（见《球队球员API》电子秩序册小节）：受限=报名名单；未受限=该队 current 全量在役（公开名册口径，排除快速记录临时球员；Issue #873）。

### 排赛报名制门槛（Issue #318 决策 8/11）

- 赛事结束校验（决策 7）：`PUT /event/update/{id}` 将状态由非 ended 置为 ended 前，校验该赛事未删比赛全部为终态（final 已结束 / cancelled 取消，与球队解散守卫同口径），否则 400「存在未结束的比赛，无法结束赛事」；反向（ended→其它）不拦。
- 报名制门槛（决策 11）：`bs_event.require_roster=true`（新建赛事默认）时，建比赛/改主客队/`save-result` 改主客队/`import-game-result` 导入建比赛统一校验——该赛事「已确认且锁定名单」球队数 < 2 → 400「该赛事需至少两支球队完成报名（确认并锁定名单）后才能安排比赛」；主/客队须属该集合，否则 400「主/客队须为本赛事已完成报名的球队」。
- 历史赛事（require_roster=false）不校验（决策 8 宽松口径，照顾存量比赛）。
- `require_roster` 创建时定型：编辑赛事一律沿用存量值（无 UI 开关，防请求体缺省把存量 false 赛事翻转）。
- 排赛选队候选：`GET /event/{eventId}/game-team-options`（见《球队球员API》）；联盟解散守卫同步改为「名下赛事全部 ended 才可解散」（决策 6）。
- 例外（任务 #70 数据边界二期）：`POST /game/private` 不走本门槛——私人赛事 `requireRoster=false` 且建赛时主客两队自动补登 `bs_event_team`（confirmed），见文末专题。

## 特殊规则：联赛收费能力 + 赛事级规则（Issue #275 / #274 / #525 / #479）

2026-10-24 口径调整：特殊规则改为两层——
1. 联赛收费能力 `special_rules_enabled`（租户管理员/超管在联赛编辑弹窗开启）；
2. 赛事级实际规则 `extra_batter` / `force_half` / `ohtani_rule` / `softball_reentry`（赛事编辑弹窗配置；`softball_reentry` 仅垒球赛事显示）。
已配置规则的赛事在联赛能力关闭后保留规则；该联赛新建赛事不再提供特殊规则开关。

### 联赛收费能力（联赛级）

| 方法 | 路径 | 用途 | 说明 |
|---|---|---|---|
| GET | /league/{id}/special-rules | 读取生效值（含能力与旧规则默认兜底） | 响应 `Result<Map>`，形状 `{rules:{specialRulesEnabled:boolean, extraBatter:boolean, forceHalf:boolean}}`；`specialRulesEnabled` 无记录默认 false |
| PUT | /league/{id}/special-rules | 更新能力（支持子集 / 全集） | body `{rules:{specialRulesEnabled:boolean}}`；未知键名 / 非布尔值 / 空映射 400，联赛不存在或已软删 404，跨租户 403；`extraBatter`/`forceHalf` 键保留 deprecated（不再影响赛事） |

- 权限点：`business:league:specialRule`（联赛编辑弹窗「特殊规则能力」入口 + 两接口注册）；租管仅可操作本租户联赛，超管可跨租户。
- 迁移 `V20261025100000__event_special_rule.sql`：旧 `extra_batter` / `force_half` 行复制到该联赛下每个赛事；对存在旧规则行的联赛写入 `special_rules_enabled=true`（保持现状）。

### 赛事级规则

- 存储：`bs_event_special_rule`（唯一约束 `(event_id, rule_key)`）；默认 extraBatter=false、forceHalf=true、ohtaniRule=false、softballReentry=false。
- `GET /event/{id}` 的 `specialRules`：`{specialRulesEnabled:boolean, hasEventRules:boolean, extraBatter:boolean, forceHalf:boolean, ohtaniRule:boolean, softballReentry:boolean}`；已有规则赛事能力关闭时仍返回并生效。
- `PUT /event/update/{id}` 请求可携带 `specialRules:{extraBatter, forceHalf, ohtaniRule, softballReentry}`：
  - 赛事已有规则（hasEventRules）→ 允许写入（能力关闭也保留）；
  - 无既有规则 → 要求赛事挂联赛且 `specialRulesEnabled=true`，否则 400「该联盟未开放特殊规则能力」。
- `POST /event/create` 携带规则时同样要求联赛能力开启；不携带则按默认。
- 权限点：复用 `business:event:edit`（赛事编辑入口）。
- 消费口径（编辑先发阵容页 / 实时录入页 / 结果录入页）：`extraBatter` 关闭 → 棒球阵容恰 9 人、垒球恰 10 人；开启 → 棒球 9-12 人（八守位各 1 + P/DH 至少其一 + EP 至多 3，EP 不守备只打击）、垒球 10-11 人；`forceHalf` 关闭 → 实时录入页隐藏「强制换局」按钮；`ohtaniRule` 开启 → 阵容板允许 DH 与先发投手为同一人（打线仍显示 DH，守备表按 P 显示）；本场仍可选择不用 DH；换投后保留 DH，但该球员不可再移防。`softballReentry` 开启 → 垒球换下球员可在替补席再上，必须回到原打序槽位（错槽提示并阻止）；关闭 → 与棒球一致，换下球员进不可再上、替补席灰显。已保存数据不回溯。

## 赛事荣誉：最佳阵容 + 个人奖项（Issue #307）

赛事状态为 `ended` 后，管理台「赛事管理」列表显示「荣誉评选」入口（权限点 `business:event:games`）。页面（标题「赛事荣誉」）含「最佳阵容」与「个人奖项」两个 Tab：系统实时推荐，主办方可人工替换后保存；**仅保存人工调整行，无行=系统推荐**。最佳阵容与 MVP 均按「本次赛事范围内个人主场综合评分」评选（2026-12-25 新口径，复用个人主页评分公式与联盟桶季度快照）；金手套按本次赛事个人主场「守备综合评分」、银棒奖按本次赛事个人主场「进攻综合评分」排序（均保留各自入围门槛），最佳投手按赛事整体 ERA 评选。

个人奖项四类：`MVP`（赛事最有价值球员）、`BEST_PITCHER`（最佳投手）、`GOLD_GLOVE`（金手套，按守位各一项）、`SILVER_SLUGGER`（银棒奖，除投手外按守位各一项）。最佳阵容（系统推荐与人工保存）不允许同一球员占据多个守位；个人奖项按类型内去重：金手套各守位、银棒奖各守位各自不允许同一球员占两个守位（人工行先占位，其余守位按候选稀缺度依次选人，推荐排除已选球员），不同奖项类型之间仍可兼得（如 MVP + 金手套 + 银棒奖可同人）。

### 端点

| 方法 | 路径 | 用途 | 说明 |
|---|---|---|---|
| GET | /event/{eventId}/honors | 读取赛事荣誉 | 系统推荐叠加人工调整；赛事未结束 400；响应含 `version`（人工行状态指纹） |
| PUT | /event/{eventId}/honors | 保存人工调整 | body `{selections:[...], awards:[...], expectedVersion}`，按类别全量替换；`playerId=null` 表示恢复推荐；版本不一致 409 |

### 公开分享与公开读取（Issue #832）

赛事已结束且主办方开启「公开分享」后，门户公开只读荣誉页（`/:tenantCode/events/:eventId/honors`）可免登录查看；管理端「赛事荣誉」页头部提供公开分享开关与复制链接入口。门户赛事一览（`PortalEvents`）在已公开赛事卡片头部「小奖杯」图标旁展示「赛事荣誉」入口图标（`EventHonorsLinkButton`，Medal 图标，跳转公开荣誉页），未公开不展示；数据来自 `GET /event/list` 的 `honorsPublic` 字段。

| 方法 | 路径 | 用途 | 说明 |
|---|---|---|---|
| GET | /event/{eventId}/honors/share | 读取公开分享开关 | 管理权门禁同荣誉读取（已结束赛事）；返回 `{enabled}`，无设置行视为 false |
| PUT | /event/{eventId}/honors/share | 保存公开分享开关 | body `{enabled}`（必填布尔，null 400）；已结束赛事 + 管理权；返回最新 `{enabled}` |
| GET | /event/{eventId}/honors/public | 公开读取赛事荣誉（免登录） | 仅当赛事存在且同请求租户、已结束、非私人赛事且公开开关开启时返回；未公开/不满足条件 403「该赛事荣誉尚未公开」，赛事不存在或跨租户 404「赛事荣誉不存在」；响应带 `Cache-Control: no-store`；已登记 `sys_api` 并授权全部角色（含 guest） |

`GET /event/{eventId}/honors/public` 响应 `Result<EventHonorsPublicDto>`：`eventId/eventName/gameMode` + `slots[{position, player}]` + `awards[{awardType, position, player}]`；`player` 为当前生效球员（同 `EventHonorsPlayerDto`，可为 null），**不下发** `candidates` 与 `participants`。门户公开荣誉页使用 My Home 同款球星卡展示球员：球场各守位 + DH/XF 用缩小版球星卡、最佳阵容明细与各奖项用「左侧竖向球星卡（头像、OVR/等级、守位、投打、队徽）+ 右侧保留数据」卡片；点击任一球员球星卡跳转到该球员公开只读个人主页（`/:tenantCode/players/:id/clubhouse`，路由名 `PortalClubhouseShare`），空位占位不可点击；依赖球员对象下发的 `avatar/throwHand/batHand/primaryPosition/teamLogo` 与 `stats.overallScore/overallGrade`。

### 请求体（PUT，`EventHonorsSaveRequest`）

```json
{
  "selections": [
    { "position": "C", "playerId": 123 },
    { "position": "P", "playerId": null }
  ],
  "awards": [
    { "awardType": "MVP", "playerId": 123 },
    { "awardType": "BEST_PITCHER", "position": null, "playerId": 456 },
    { "awardType": "GOLD_GLOVE", "position": "SS", "playerId": 789 },
    { "awardType": "SILVER_SLUGGER", "position": "DH", "playerId": 123 }
  ],
  "expectedVersion": "读取时返回的 version，可空"
}
```

- `selections`：最佳阵容逐位置选择；`position` 去空格转大写后须属于当前运动类型位置集（棒球：C/P/1B/2B/3B/SS/LF/CF/RF/DH；垒球：C/P/1B/2B/3B/SS/LF/CF/RF/XF/DH；`gameMode` 空值按 BASEBALL）。同一位置不得重复，同一 `playerId` 不得出现在多个位置。
- `awards`：`awardType` 白名单 `MVP/BEST_PITCHER/GOLD_GLOVE/SILVER_SLUGGER`（大小写不敏感）。`MVP`/`BEST_PITCHER` 不得携带 `position`；`GOLD_GLOVE` 位置集为棒球 C/P/1B/2B/3B/SS/LF/CF/RF，垒球另含 XF（不含 DH）；`SILVER_SLUGGER` 位置集为棒球 C/1B/2B/3B/SS/LF/CF/RF/DH，垒球另含 XF（不含 P）。同一 `(awardType, position)` 不得重复；同一 `GOLD_GLOVE` 或同一 `SILVER_SLUGGER` 内同一 `playerId` 不得占据多个守位；跨奖项类型允许同一球员。
- 非空 `playerId` 必须在本赛事出场球员池中；已软删球员的既有手工行（同键同人）放行以保留球队快照。
- **全量替换语义**：`selections`/`awards` 为 `null` 表示本次不修改该类别；非 null 时以请求为准——请求中未出现的既有位置/奖项行会被删除，`playerId=null` 删除该键人工行（恢复推荐）。
- **并发校验**：`expectedVersion` 非空时，服务在赛事行悲观锁内比对当前人工行指纹；不一致返回业务码 409「赛事荣誉已被他人修改，请刷新后重试」。缺省/null 表示不校验（兼容旧客户端）。

### 响应（`Result<EventHonorsDto>`）

- `eventId/eventName/gameMode/status`：赛事信息。
- `maxTeamScheduledGames/minPa/minIp/goldGloveMinOuts/goldGloveMinGames`：评选门槛；`minPa = ceil(最多应赛场次 × 1.3)`（银棒奖保留；最佳阵容与 MVP 无打席门槛），`minIp = 最多应赛场次 × 1`（最佳阵容 P 位与最佳投手共用），`goldGloveMinOuts = 最多应赛场次 × 9`（= 场次 × 3 局 × 3 出局），`goldGloveMinGames = ceil(最多应赛场次 ÷ 2)`（金手套出场场次门槛）。
- `slots[]`：最佳阵容，按运动类型固定位置顺序返回；每项 `position/recommended/selected/manual/qualified/candidates[]`：
  - `recommended`：系统推荐球员（无球员为 null）；`selected`：当前生效球员（有人工行时为人工球员，否则等于 `recommended`）；`manual`：是否存在人工调整；`qualified`：系统推荐是否达标（最佳阵容击球员/捕手/外野/DH 与 MVP 有综合评分即 true，最佳阵容投手为有综合评分且 IP ≥ `minIp`；回落推荐为 false）；`candidates[]`：该位置资格球员，按本次赛事范围个人主场综合评分降序（投手为 IP 达标优先再按综合评分降序；外野为合并外野池；最多 30 人）。
- `awards[]`：四项个人奖项展开后的逐项视图，字段与 `slots` 相同（`awardType` + `position`，非位置类奖项 `position` 为空串）；MVP 候选按本次赛事个人主场综合评分降序（同分按可靠性降序、球员 ID 升序）取前 30，全部有综合评分的球员同池；最佳投手按整体投球榜 ERA 升序（推荐取首个 IP 达标者）；金手套候选按「达标者守备综合评分降序在前、未达标者同排序在后」（同分依次守备率→守备局数→出场场次→球员 ID）；银棒奖候选按「打席达标者进攻综合评分降序在前、未达标者同排序在后」（同分回退原打击榜 OPS 顺序→球员 ID）；位置类奖项最多 30 人。
- 球员对象：`playerId/playerName/number/teamId/teamName/score/qualified/stats`，以及球星卡展示资料 `avatar/throwHand/batHand/primaryPosition/teamLogo`（头像地址、投球手、击球手、档案守位首项/缺失时回退守备位置 positions、归属队队徽地址）；`teamId/teamName` 为球员赛事归属队（按出场场次最多，并列取球队 ID 小者；人工行优先使用保存快照）；`score` 击球员为 OPS、投手为 ERA、守备为守备率（展示兼容字段，金手套排序不按 `score`）；`stats` 键：击球员 `gp,pa,ab,h,hr,rbi,sb,avg,obp,slg,ops`，投手 `gp,gs,w,l,sv,hld,ip,era,whip,so`，守备 `gp,gs,inn,po,a,e,dp,pb,catcherCs,tcPct`（**不下发守备综合评分**）。所有荣誉球员（最佳阵容、个人奖项、候选与人工行兜底）额外并入本次赛事个人主场评价的高权重指标（已有同键统计不覆盖）：打击 `woba,obp,slg,rbiPa,sbPa`、投球 `fip,k9,bb9,whip`、守备 `fpct,tcPerGame,poPerGame,aPerGame,rangeFactor`（无该领域数据时缺省；`participants[]` 各分组 stats 内按领域并入对应键）。页面展示口径：金手套=防守（TC/G、PO/G、A/G、RF/9，FPCT 沿用守备率），银棒奖=打击（wOBA、RBI/PA、SB/PA），最佳投手=投球（FIP、K/9、BB/9），最佳阵容/MVP=综合（按角色/可用领域展示打击+守备+投球高权重指标组，主数据块已展示的同键指标不重复）；所有指标支持悬浮显示 `glossary.term` 术语全称与定义。所有荣誉平铺球员对象（最佳阵容、各奖项、候选与人工行）均附带 `stats.overallScore`（本次赛事范围个人主场综合评分 60–100）与 `stats.overallGrade`（等级；无评分时不下发），`participants[]` 顶层同样附带；MVP 球员展示统计按综合评分角色取数：`PITCHER` 优先投球数据，其余优先打击数据，其次投球/守备数据。
- `participants[]`：本赛事全部出场球员（整体打击榜 ∪ 投球榜 ∪ 守备榜按球员去重），`stats` 为 `{batting,pitching,fielding}` 分组（无数据的组为 null），并顶层附带 `overallScore/overallGrade`（位于 `stats` 对象顶层，与 `batting/pitching/fielding` 同级），供替换对话框使用。
- `version`：当前人工行（最佳阵容 + 个人奖项）状态指纹；无人工行时为空状态指纹。保存时回传可避免并发覆盖。

### 评选口径（2026-12-25 新口径）

- **评分来源**：`ClubhouseEvaluationService.evaluateEventOverallScores(tenantId, eventId, leagueId, gameMode)` 一次加载本赛事全部球员统计行（`ClubhouseAbilityMapper.selectStatRows`，仅正式赛事、计入排行比赛），按球员分组后使用赛事所属联盟桶季度快照调用个人主场评分公式；与个人主页筛选该赛事范围同口径（含场次降权、ESS 收缩、角色权重与橄榄型等级校准）。批量返回 `{score, grade, reliability, role, battingScore, fieldingScore, weightedStats}`：前四项为综合评分/等级/可靠性/角色，`battingScore/fieldingScore` 取自个人主页评价的打击/守备领域卡片分（本次赛事范围，无该领域数据或未给分时为 null），`weightedStats` 为从评价卡片 axes/meta 提取并格式化的高权重展示指标（打击 `woba,obp,slg,rbiPa,sbPa`；投球 `fip,k9,bb9,whip`；守备 `fpct,tcPerGame,poPerGame,aPerGame,rangeFactor`）。最佳阵容与 MVP 使用 `score`；金手套使用 `fieldingScore`；银棒奖使用 `battingScore`。最佳阵容与投手候选同分时依次按原榜单顺序（打者 OPS 降序 / 投手 ERA 升序）、球员 ID 排序。
- **位置资格**：`GamePlayerStatRepository.selectEventPlayerPositions` 返回本赛事「球员×守位」出场场次 `[player_id, position, games]`（逐位置守备统计主 + `bs_game_player_stat.position/first_position` 兜底；SQL 内 `XF1/XF2` 归一 `XF`，非守位码 `PH/PR/EP/OF/IF` 忽略）；过滤软删赛事/比赛/统计行、`include_stats_in_ranking=false` 的比赛与 `event_scope` 非 `official` 的赛事（任务 #67：私人赛事不参与评选）。
- **捕手 C / 一垒 1B / 二垒 2B / 三垒 3B / 游击 SS**：入围须本赛事在该守位出场；无打席门槛，按综合评分最高入选；候选按综合评分降序。
- **外野 LF / CF / RF（垒球含 XF，共 4 个）**：外野手合并为一个候选池（本赛事出场过任一外野守位）按综合评分降序；取前 N 名（N=外野空位数，棒球 3、垒球 4）入选。落位：先按各人本赛事出场最多的外野守位放入空位（场次并列按 LF→CF→RF→XF）；该守位已被更高分球员占据时，其余入选者按综合评分顺序补入剩余空位。人工占用某外野位置时，自动外野只用剩余空位选人。
- **指定打击 DH**：从尚未入选的击球员（本赛事有打击记录的 `battingPool`）中取综合评分最高者；不要求打过 DH。无候选时为空。
- **投手 P**：仅在本次赛事有投球记录的投手（`pitchingPool`）中评选；入围门槛沿用 `IP ≥ minIp`（`minIp = 最多已排场次 × 1`）。IP 达标且可评分者按综合评分最高入选；无人达标回落综合评分最高者并 `qualified=false`；候选按「达标优先 → 综合评分降序 → 原 ERA 顺序」排列。
- **人工调整与去重**：同一球员只进入一个位置；人工行先占位并排除其他自动位置；自动位置按候选稀缺度（可评分候选数，投手按 IP 达标数）升序依次选人；人工位置推荐排除其余已选球员但允许推荐其自身（恢复推荐语义）。外野合并池作为一个自动单元参与稀缺度排序，DH 在自动守位/外野之后取剩余最高分球员。
- **个人奖项**：**MVP**（本次赛事全部有综合评分的球员同池，含投手、二刀流与野手；按综合评分最高入选，无位置/打席门槛；同分依次按可靠性降序、球员 ID 升序；候选按同序取前 30）、最佳投手（整体投球榜第一个投球出局数 ≥ `minIp × 3`）、金手套（按位置守备榜，硬门槛守备出局数 ≥ `goldGloveMinOuts`、出场场次 ≥ `goldGloveMinGames`、守备机会（PO+A+E）≥ 出场场次；达标者按本次赛事个人主场守备综合评分（`fieldingScore`）降序，同分依次守备率→守备局数→出场场次→球员 ID，无人达标回落同排序最高者并 `qualified=false`；老赛事回落球员级守备榜；响应不下发也不展示守备综合评分）、银棒奖（除投手外各守位沿用整体打击榜与守位资格，保留 `PA ≥ minPa` 门槛；打席达标者按本次赛事个人主场进攻综合评分（`battingScore`）降序，同分回退原打击榜顺序→球员 ID，无人达标回落同排序最高者并 `qualified=false`）。位置类奖项同类型内全局去重（人工行先占位，自动守位按达标候选数升序选人）。
- **球队归属**：榜单输出球员当前所属队；服务按本赛事「球员×出场球队」场次覆盖为赛事归属队（并列取球队 ID 小者），保存人工行的 `team_id` 快照同口径；快照缺失时依次回退出场队、球员当前所属队。

### 校验与错误

- 赛事不存在/已软删：404「赛事不存在」。
- 非全局查询模式赛事租户与当前租户不一致：403「无权管理该赛事」；赛事管理权守卫失败：403「无权管理该赛事」；全局查询模式跳过租户比对，统计仍使用赛事 `tenantId`。
- 赛事状态非 `ended`：400「赛事结束后才能评选赛事荣誉」。
- 保存：位置非法 400「无效的位置：X」；位置重复 400「位置重复：X」；球员未在本赛事出场 400「该球员未在本赛事出场」；同一球员占据多个位置 400「同一球员不能占据多个位置」；未知奖项 400「无效的奖项类型：X」；奖项位置不在白名单 400「无效的奖项位置：X」；MVP/最佳投手带位置 400「该奖项无需指定位置：X」；奖项键重复 400「奖项重复：…」；同一球员占据同一 `GOLD_GLOVE`/`SILVER_SLUGGER` 的多个守位 400「同一球员不能获得同一奖项的多个位置」。
- 并发保存：`expectedVersion` 与当前人工行指纹不一致：业务码 409「赛事荣誉已被他人修改，请刷新后重试」。
- 保存对赛事行加悲观锁（`EventRepository.findByIdForUpdate`）串行化并发写入；保存后返回与 GET 相同结构。
- 迁移：`V20261202100000__event_best_lineup_slot.sql`（`bs_event_best_lineup_slot`，唯一约束 `(event_id, position)`，最佳阵容人工行）与 `V20261202110000__event_award.sql`（`bs_event_award`，唯一约束 `(event_id, award_type, position)`，个人奖项人工行）。两表均只存人工调整行，系统推荐不落库。

## 球队私人赛事与私人比赛通道（任务 #70 数据边界二期）

### 私人赛事自动维护（getOrCreateTeamPrivateEvent）

- 归属锚点：`bs_event.owner_team_id`（迁移 `V20261218110000__event_owner_team_id.sql`，BIGINT NULL）。选 owner_team_id 专列而非 name 匹配：name 可被 admin 改，不作查找依据；部分唯一索引 `uq_event_owner_team_active`（`WHERE deleted_at IS NULL AND event_scope='team_private'`）保证每队至多一个在世私人赛事，lazy 首建的并发由唯一约束兜底（捕获冲突后重查，幂等；PR #813 Major 5 后事务结构见下文「任务 #73 边界修复」M4 更新）。
- 创建时机：首次快录建赛触发（`getOrCreateTeamPrivateEvent(tenantId, teamId)`，宿主 `EventService`，`EventRegistrationService` 转发）；不做历史批量补建；未建过时查询端点返回 `eventId=null`（不「浏览即建」）。
- 固定值：`name='{球队名}私人纪录'`（简体）、`leagueId=null`、`eventScope='team_private'`、`status='draft'`（赛事状态不参与统计过滤；门户赛事列表一期已强制 official，天然不可见）、`requireRoster=false`。
- admin 控制权：管理端赛事列表天然可见可编辑（一期机制）；受限身份守卫 `assertCanManageEvent` 对 `leagueId=null` 的私人赛事一律 403（非其联盟举办，联盟管理员无特殊权）。球队软删/解散不级联删除私人赛事（最小做法：私人赛事与比赛记录保留，受 admin 管辖；解散守卫会先被「存在未开打的比赛」拦下）。
- 参考：`EventService.java:173-227`（PR #813 Major 5 后三段式：主入口 + 查+建主体 + 新事务重查）

### POST /game/private（快录新建私人比赛）

- 权限（`ResourceGuard.assertCanCreatePrivateGame(ownerTeamId)`）：不受限 admin 直通；受限身份须同时满足 `quick_record` 功能授权 ＋ 归属球队 `ownerTeamId`（创建方/可写方，可为主队或客队）∈ 自有球队集合，否则 403「无权创建私人比赛」。本端点未登记 `sys_api`（`ApiPermissionService` 对未登记路径默认放行），服务层守卫是唯一权限闸门。
- 请求体：`homeTeamId`（主队＝后攻，必填）、`awayTeamId`（客队＝先攻，必填；校验本租户存在、未软删、与主队互异）、`ownerTeamId`（归属球队＝创建方/可写方，可选，缺省=homeTeamId；须为主队或客队之一，否则 400「归属球队必须是主队或客队之一」；**本队先攻时传 `ownerTeamId=awayTeamId`**，私人赛事仍挂创建方球队）、`gameTime`（可选 String）、`gameday`（可选，缺省由 `gameTime` 前 10 字符派生）、`venue`（可选）、`stadiumId`（可选 Long）。
- 固定行为：挂 `getOrCreateTeamPrivateEvent` 的私人赛事；`status='scheduled'`、比分 0:0、`gameMode` 沿用赛事值、赛制字段走 `normalizeTournamentFields`；**旁路 `assertGameTeamsEligible` 报名门槛**（私人赛事无报名流程），主客两队幂等补登 `bs_event_team`（status=confirmed）。
- 返回：`Result.ok({id, eventId})`——前端直接跳快速记录页 `events/:eventId/games/:gameId/quick`（路由守卫 `meta.feature=quick_record` 走 `hasQuickRecordGate`）。
- 参考：`GameApi.java:157-167`、`GameService.java:629`

### DELETE /game/private/{id}（快录删除私人比赛，2026-12-29）

- 用途：MY TEAM 私人纪录列表「删除」入口，删除本队归属私人赛事下的比赛（误建/重复场次清理）。
- 权限（`ResourceGuard.assertCanDeletePrivateGame(ownerTeamId)`，与创建 `assertCanCreatePrivateGame` 同闸门口径，仅拒绝文案为删除语义）：不受限 admin 直通；受限身份须 `quick_record` 功能授权 ＋ 归属队（`owner_team_id`，历史缺省回退主队）∈ 自有球队集合；归属方可删、对方 403「无权删除该比赛」。未登记 `sys_api`（同 `POST /game/private`），服务层守卫为唯一权限边界。
- 校验：比赛不存在/已删除 → 幂等返回 `Result.ok({})`；跨租户或赛事不可用 → 403「无权删除该比赛」；非 `event_scope=team_private` 赛事 → 400「仅可删除私人比赛」。
- 行为：软删（`deleted_at`/`deleted_by`），**不设 `platform_owned`**（非「归还平台」语义；正式比赛的管理端删除仍走 `DELETE /game/delete/{id}`）。
- 返回：`Result.ok({})`。
- 参考：`GameApi.deletePrivate`、`GameService.deletePrivateGame`

### POST /game/{gameId}/quick-temp-player（快速记录临时球员建档，Issue #873）

- 用途：快速记录赛前「输入建档」（主队 / 客队）与录制中换人浮层「临时加人」统一走本端点，替代原 `POST /player/create`；建档球员标记 `bs_player.quick_record_temp=true`——保留在该场比赛的阵容/记分表/统计中，但**不进入球队名册**（`/player/list`（非 ids 分支）、`roster-players` 选人池、`/player/team-options`、`/team/{teamId}/player-stats` 名册数据均排除；`/player/list?ids=` 显式补集仍返回，供记分表补全姓名）。
- 权限（服务层 `QuickTempPlayerService` 守卫，未登记 `sys_api`，同 `POST /game/private` 先例）：`ResourceGuard.assertCanRecordGame(gameId)`（私人比赛＝归属队负责人/管理员；正式比赛沿用 quick_record OR 通道）→ 比赛存在/未删/同租户 → `teamId` 必须为本场主队或客队之一 → **正式赛事额外保留 `assertCanCreateUnclaimedPlayer(teamId)`**（受限身份仍只能为本队建档，客队 403「无权代建该球员」）；私人赛事（`event_scope=team_private`）由录制守卫放行主客两队临时建档。
- 请求体：`{teamId, number, name?}`（`number` 去首尾空白后必填、≤64 字符；`name` 空白归一为 null）。
- 行为：创建 `bs_player`（`quick_record_temp=true`、`status=active`）并按主注册经历建 `bs_player_team` 当前段（保留背号镜像、`/player/{id}` 数据范围、正式赛事秩序册提交校验与门①/门② 可用），不写球队履历流转事件。
- 返回：`Result.ok({id})`（同 `POST /player/create`）。
- 参考：`GameApi.createQuickTempPlayer`、`QuickTempPlayerService`、`Player.quickRecordTemp`

### GET /team/{teamId}/private-games（MY TEAM 私人纪录分区数据源）

- 守卫：`assertCanManageTeam(teamId)`——依据 EffectiveScope（不受限 admin 直通；受限身份须绑定球队含 teamId，否则 403），与是否显式传 `X-Scope-Context: manage` 头无关；该头仅影响 player-stats 等端点的口径分流与窄读（任务 #815 评审：原表述不准确）。
- 响应（任务 #73 M3，D-1 拍板=聚合）：`{eventId, privateEventName, games[], opponentOptions[]}`——两路聚合：本队为 owner 的私人赛事 ∨ 本队 confirmed 登记派生的私人赛事（含客队参赛场次，方案 A 建赛补登行派生），按 eventId 去重后合并比赛，按 `gameTime` 升序（nullsLast）＋ id 次序排序。`eventId`/`privateEventName` 仅指向本队 owner 赛事（新建私人比赛的挂载点，未建过时 null，不指向他队赛事）；`games` 每项自带 `eventId`（跳转按项取）；`opponentOptions` 仍为本租户未删球队宽投影（已滤本队；对手名由前端主/客判断后按 id→name 映射，契约最小改动未新增映射结构）。本队无 owner 赛事且无 confirmed 登记时 `games=[]`。
- 参考：`TeamApi.java:136-179`（PR #813 Blocker 2 后含入口租户归属校验）

### GET /team/{teamId}/official-games（MY TEAM 联盟口径逐场比赛列表，任务 #806）

- 用途：MY TEAM 数据页联盟口径视图的逐场比赛列表（戰績卡复用 `/stats/standings` 零后端改动，本端点仅承载逐场列表）。
- 守卫：`assertCanManageTeam(teamId)`——依据 EffectiveScope，与 private-games 同模式（不受限 admin 直通；受限身份须绑定球队含 teamId；与是否显式传 manage 头无关）；租户口径取 `requiredTenantId()`。
- 查询参数：`eventIds`（可选，逗号分隔；任务 #815 评审：多值过滤，非法项跳过，优先于 `eventId`）、`eventId`（可选单值，兼容保留）、`years`（可选，重复参数或逗号分隔；按比赛年份 `gameday` 优先、`gameTime` 前缀回退，Java 层过滤）、`gameMode`（可选，任务 #815 评审：`BASEBALL`/`SOFTBALL` 大写归一，非法值不过滤；按赛事 gameMode 过滤，赛事空值回退 BASEBALL，照 standings gameFilterOptions 口径）、`page`（默认 1）、`size`（默认 20，上限 500 对齐 getStandings；任务 #815 评审：分页 long 计算，`page*size` int 溢出不再 500）。
- 口径：本租户 + 未软删（比赛与赛事）+ `event_scope='official'`（空回退 official，JPQL `join Event e on g.eventId = e.id`）+ 主/客队＝teamId；**含全部状态**（scheduled/live/final/…，前端列表显示状态标签）；按 `gameTime` 降序（ISO 字符串降序＝时间降序，null 后置）＋ id 降序。
- 返回：`PageResult`（`list/total`），行字段：`id/eventId/eventName/gameTime/gameday/status/homeTeamId/awayTeamId/homeScore/awayScore/isHome/opponentId/opponentName`——`eventName` 由 eventId→Event.name 映射；对手名含已解散球队（`findByIdInIncludingDissolved`，历史对手仍可读，照 standings 队名口径）；`isHome` 由主/客判断后端算好。总数 0 时返回 `code=1000, msg=no_data` 与空分页。
- 参考：`TeamApi.java` officialGames/officialGameRow、`GameRepository.findOfficialGamesForTeam`

### GET /team/{teamId}/private-player-game-log（MY TEAM 私人纪录逐场日志，Issue #770）

- 用途：MY TEAM 球员数据页「私人纪录」口径的逐场日志（球员在球队私人赛事 `team_private` 中的比赛记录）。公开 `GET /player/{id}/stats/game-log` 与俱乐部主页 `player-stats` 的 `gameLog` 已收口为仅 official，不再包含私人快录比赛，私人数据走本端点。
- 守卫（顺序照 private-games）：`assertCanManageTeam(teamId)` → `requiredTenantId()` → 球队归属校验（`findById(teamId)` 不存在/软删/租户不符 → 400「球队不存在或不属于当前租户」）→ `playerId == null` → 400「playerId 不能为空」。未登记 `sys_api`（与 private-games 一致，非 guest 面）。
- 查询参数：`playerId`（必填 Long）、`limit`（可选 Integer，缺省或 `<=0` → 30，上限 100）、`gameMode`（可选 String，归一化 `BASEBALL`/`SOFTBALL`，非法值不过滤）。
- 口径：`s.player_id=playerId`、`e.tenant_id=当前租户`、比赛与赛事未软删、`e.event_scope='team_private'`、`s.team_id=teamId`；**不过滤 `include_stats_in_ranking`**（私人快录比赛默认不计排行仍须展示）；`gameMode` 走共享 `gameModeFilter`（赛事空值回退 BASEBALL）；排序 `g.gameday DESC NULLS LAST, g.id DESC` 后下推 `LIMIT`。
- 返回：始终数组 `Result.ok(List<PlayerGameLogEntryDTO>)`（空列表仍 `code=200`，不用 `okEmpty`）；元素与 `GET /player/{id}/stats/game-log` 同形：`gameId/eventId/gameday/eventName/homeTeamId/awayTeamId/homeScore/awayScore/teamId/teamName/isHome/batting/pitching/fielding`，由 `StatsService.toGameLogEntries` 映射；列定义复用 `PlayerStatsMapper.xml` 的 `gameLogColumnsFrom`（与公开 game-log 共用 SELECT/FROM/JOIN，WHERE 各自拼装）。
- 参考：`TeamApi.java` privatePlayerGameLog、`StatsService.getTeamPrivatePlayerGameLog`、`PlayerStatsMapper.selectPrivatePlayerGameLog`（XML 同名 select）、测试 `TeamApiPrivatePlayerGameLogTest` / `StatsServicePrivateGameLogTest` / `PlayerStatsMapperSqlTest`

### 归属校验与可见性

- 写入守卫（`ResourceGuard.hasQuickRecordGrantForGame` / `canManageGameByTeam`）：比赛所属赛事 `event_scope=team_private` 时，按**归属队**（`bs_event.owner_team_id`，历史数据缺省回退主队）判定——归属队（创建方，可为主队＝后攻或客队＝先攻）绑定账号可写，对方只读（save-live / live-snapshot / lineup-snapshot 全走此守卫）；正式比赛沿用既有「或」口径不变；不受限 admin 直通。读取端（PR #813 评审 Minor 7 修正：原描述「限主队∨客队∨admin」与实现不符）：比赛详情 `GET /game/{id}` 与 live-snapshot 读在非 manage 上下文按 id 直达宽读（仅存在性/租户校验，无主队∨客队限制，弱边界与下方「公开记分页按比赛 ID 直达仍可看」标注同源）；管理上下文名册/球员统计由既有 manage 域查询（visibleEventIds 可见域）天然包含。
- 赛事级可见（visibleEventIds）：私人比赛创建时主客两队幂等补登 `bs_event_team`（confirmed），`ScopeQuerySupport.visibleEventIds` 的「球队参赛派生」天然覆盖主客两队绑定账号——`GameService.get/list` 管理上下文可见性零特判，前端比赛列表/快录入口自然可见。
- 门户 404 收口（D1）：`EventService.get` 非 manage 上下文对 `team_private` 返回 404（`EventService.java:129`）；`GameService.list` 带 `eventId` 且非 manage 上下文命中 `team_private` 赛事返回空列表（`GameService.java:155`，不泄露）；PR #813 评审 Major 3 后非 manage 上下文进一步在列表 spec 中统一排除 `team_private` 赛事（`GameService.java:171/191`），不带 eventId 的门户聚合路径（teamId/eventIds）同样不泄露。
- 任务 #73 边界修复：B1 `EventRegistrationService.eventRestricted` 对 `team_private` 直接 false（方案 A 补登行不再锁死快录选人池/阵容/统计首记/名单链路，性能：先 exists 快判，仅已判 restricted 场景多一次 findById 主键查）；B2 `ResourceGuard.assertCanManageGame` team 分支对私人比赛仅放行归属队（`owner_team_id`，历史缺省回退主队；归属方＝创建方可为主队或客队，对方负责人 403）；M1 公开个人主页 `ClubhouseService.confirmedEvents` 过滤私人赛事（primaryEventName/standing 连带不命中）；M2 `listEventTeams` 非 manage 上下文命中私人赛事返回 404（roster 端点放行，私人赛空池无实质泄露）；m3 `listTeamRegistrations` 过滤私人赛事行（报名列表语义不含私人赛）；M4（PR #813 Major 5 更新）：`getOrCreateTeamPrivateEvent`「查+建」整体进 REQUIRES_NEW 独立事务（冲突异常自然传播触发内层 rollback-on-exception，外层事务不受殃及），winner 重查再开一层 REQUIRES_NEW（PG 同事务 aborted 25P02 不可重查）；并发首建幂等成功，真实链路不再 500。
- 弱边界（PR 标注）：公开记分页按比赛 ID 直达仍可看——产品口径「不进全库资料」已由统计收口达成，记分表展示不属数据边界。
- MY TEAM 展示：球员数据 tab 顶部「私人纪录」分区（比赛列表：时间/对手/状态/比分；live/scheduled「继续记录」跳快录，final「查看记录表」跳 AdminGameDetail；本队归属且有快录权限的场次另有「删除」按钮——二次确认后 `DELETE /game/private/{id}` 并刷新列表/数据区）＋「正式数据」区块分区展示；i18n 五语 `portal.myTeam.privateGames`。admin 赛程列表（Games）不需改动（admin 不受限天然可见）。

---

> 本文整理自 Qoder RepoWiki（基于代码自动生成），仅供参考，以代码为准。
