# 赛事实体(Event)

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件围绕“赛事（Event）”数据模型与业务实现进行系统化说明，覆盖以下重点：
- 基本信息：名称、描述、开始/结束时间等
- 分类信息：类型、级别、状态等
- 关联关系：联赛（leagueId）、场馆（stadiumId）、主办方（organizerId）
- 统计信息：赛程安排、比赛数量、参与球队数量
- 业务逻辑：报名管理、资格认证、排名计算
- 生命周期：创建流程与状态转换

## 项目结构
围绕 Event 的核心代码分布在以下层次：
- 实体层：Event 定义数据库表结构与字段约束
- 服务层：EventService 封装创建、更新、删除、查询及权限校验
- 接口层：EventApi 暴露 REST 接口
- 数据访问层：EventRepository 提供分页与条件查询能力
- 基础能力：BaseEntity 提供通用审计字段；DbMigrationRunner 维护数据库迁移

```mermaid
graph TB
API["EventApi<br/>REST 接口"] --> SVC["EventService<br/>业务编排与权限校验"]
SVC --> REPO["EventRepository<br/>JPA 查询方法"]
REPO --> DB["数据库<br/>bs_event 表"]
SVC --> ENT["Event<br/>实体模型"]
ENT --> BASE["BaseEntity<br/>审计字段"]
```

## 核心组件
- 实体 Event：定义赛事主数据字段，包括租户隔离、名称、联赛归属、赛季、起止日期、状态、比赛模式、描述、排序等
- 服务 EventService：负责事件 CRUD、分页查询、数据范围控制、租户隔离、联赛有效性校验、软删除
- 接口 EventApi：对外暴露赛事的列表、详情、创建、更新、删除以及导入比赛结果入口
- 仓库 EventRepository：基于 Spring Data JPA 的分页与条件查询方法
- 基类 BaseEntity：统一审计字段（创建/修改/删除时间与操作人）

## 架构总览
下图展示从请求到持久化的完整链路，并标注关键校验点与权限边界。

```mermaid
sequenceDiagram
participant C as "客户端"
participant A as "EventApi"
participant S as "EventService"
participant R as "EventRepository"
participant D as "数据库(bs_event)"
C->>A : POST /event/create
A->>S : create(Event)
S->>S : 解析租户ID/数据范围
S->>S : 校验联赛存在性与权限
S->>R : save(Event)
R->>D : INSERT bs_event
D-->>R : 返回主键
R-->>S : 保存成功
S-->>A : 返回赛事ID
A-->>C : 响应{ id }
```

## 详细组件分析

### 数据模型：Event 实体
- 标识与审计：继承 BaseEntity，包含 id、创建/更新时间、创建/更新/删除操作人等
- 多租户：tenantId 用于租户隔离
- 基本信息：name（名称）、description（描述，最大长度限制）、sort（排序）
- 时间信息：startDate（开始日期）、endDate（结束日期）
- 分类信息：status（状态，默认草稿）、gameMode（比赛模式，如棒球/垒球）
- 关联信息：leagueId（所属联赛）

```mermaid
classDiagram
class BaseEntity {
+Long id
+Long createdBy
+LocalDateTime createdAt
+Long updatedBy
+LocalDateTime updatedAt
+Long deletedBy
+LocalDateTime deletedAt
}
class Event {
+Long tenantId
+String name
+Long leagueId
+String season
+String startDate
+String endDate
+String status
+String gameMode
+String eventScope %official=正式（默认）/ team_private=球队私人（任务 #67）%
+Long ownerTeamId %team_private 私人赛事的归属锚点（任务 #70）%
+Boolean requireRoster
+String description
+Integer sort
+Map~String,Boolean~ specialRules %瞬态：赛事级特殊规则与能力标识（Issue #275）%
+Boolean honorsPublic %瞬态：门户公开荣誉入口标记（Issue #832 补充，仅 true 时下发）%
}
Event --|> BaseEntity : "继承"
```

> 变更（Issue #318，2026-10-14）：`requireRoster`（`bs_event.require_roster`）为**报名制**标记——新建赛事默认 true：至少 2 支「已确认且锁定名单」的球队才能建比赛，且主/客队须属该集合；历史存量赛事由迁移回填 false（沿用宽松口径，照顾历史比赛）。该标记**创建时定型**：编辑赛事一律沿用存量值（无 UI 开关）。状态置为 ended 前须该赛事全部比赛已终态（final/cancelled，与球队解散守卫同口径），否则 400「存在未结束的比赛，无法结束赛事」。

> 变更（Issue #275，2026-10-24 口径调整）：`specialRules` 为**瞬态字段**（`@Transient` + `@JsonInclude(NON_NULL)`，不落表）——赛事级规则与能力标识 `{specialRulesEnabled, hasEventRules, extraBatter, forceHalf, ohtaniRule}`。`GET /event/{id}` 由 EventService 按赛事既有规则和联赛收费能力装配：赛事已有规则时沿用（能力关闭也保留）；否则 `specialRulesEnabled` 为联赛能力，规则默认 extraBatter=false、forceHalf=true、ohtaniRule=false。`update` 请求可携带 `{extraBatter, forceHalf, ohtaniRule}`，在同一事务写入 `bs_event_special_rule`：已有规则赛事始终允许；无规则赛事要求联赛能力开启。`create` 携带规则时要求联赛能力开启。规则数据见 `核心业务实体/赛事特殊规则实体(EventSpecialRule).md`。

> 变更（Issue #665，2026-11-13）：新增赛制与积分制字段，见迁移 `V20261113120000__event_tournament_format.sql`：
> - `format_type`：`SINGLE_ROUND_ROBIN`（单循环，默认）/ `DOUBLE_ROUND_ROBIN`（双循环）/ `KNOCKOUT`（单败淘汰）/ `GROUP_KNOCKOUT`（小组赛+淘汰赛）；
> - `points_win` / `points_draw` / `points_loss`：积分制，默认 2/1/0；创建积分型赛事时可选择 2-1-0 或 3-1-0；
> - `group_count` / `advance_per_group`：小组数与每组晋级数；
> - `third_place` / `bracket_size`：是否三四名、单败淘汰签表规模。
>
> 创建/更新赛事接口携带这些字段；`EventService` 负责默认值和合法性校验（支持赛制、积分 0-99、小组 1-8、晋级 1-4、签表 2/4/8/16/32）。编辑时缺省字段沿用存量值，避免旧客户端把配置重置。存量赛事由迁移回填为单循环 + 2-1-0，零配置即可生成积分榜。

> 变更（任务 #67，数据边界一期，2026-12-18）：`eventScope`（`bs_event.event_scope`，`VARCHAR(20) NOT NULL DEFAULT 'official'`，迁移 `V20261218100000__event_scope.sql`）为**赛事类型**收口字段——取值域 `official`＝正式赛事（默认，入公开统计）／`team_private`＝球队私人赛事（不入排行与公开数据）。排行/球员数据库/积分榜/荣誉等公开统计仅纳入 official（mapper 收口 + 荣誉 repository）；球队内部查询按上下文分流（管理看全部 + 来源标签；门户仅正式赛事）。存量数据靠 DEFAULT 即 official，零 UPDATE；一期 admin 可编辑纠偏，二期由系统自动维护。

> 变更（任务 #70，数据边界二期，2026-12-18）：`ownerTeamId`（`bs_event.owner_team_id`，BIGINT 可空）为**私人赛事归属锚点**——`team_private` 私人赛事由系统按队 lazy 自动维护（`EventService.getOrCreateTeamPrivateEvent`，正式赛事恒为 null，name 可被 admin 改故不作匹配依据）。部分唯一索引 `uq_event_owner_team_active`（`(owner_team_id)` WHERE `deleted_at IS NULL AND event_scope='team_private'`）保证每队至多一个在世私人赛事，lazy 首建的并发由唯一约束兜底（冲突后重查，幂等）；不另建普通索引（查找谓词完全落在部分唯一索引前缀内）。球队软删/解散不级联删除私人赛事（私人赛事与比赛记录保留，受 admin 控制权管辖）。
>
> 补充（先后攻选择，2026-12-29）：归属球队＝**创建方**（可为主队＝后攻或客队＝先攻；`POST /game/private` 的 `ownerTeamId` 缺省=homeTeamId，本队先攻时传 `ownerTeamId=awayTeamId`）——`homeTeamId`/`awayTeamId` 仅表示真实主客/棒次；私人赛事的创建权限与写入守卫（`assertCanCreatePrivateGame` / `canManageGameByTeam` / `hasQuickRecordGrantForGame`）均按归属队判定（历史数据 `owner_team_id` 为空时兜底回退主队），归属方可写、对方只读。

### 接口层：EventApi
- 列表查询：支持分页、排序参数
- 详情获取：按 ID 获取，不存在或已删除返回 404
- 创建：接收 Event 对象，返回新赛事 ID
- 更新：按 ID 更新，使用 @Valid 校验
- 删除：软删除
- 导入比赛结果：转发至 GameService

```mermaid
flowchart TD
Start(["请求进入"]) --> List["GET /event/list"]
Start --> Get["GET /event/{id}"]
Start --> Create["POST /event/create"]
Start --> Update["PUT /event/update/{id}"]
Start --> Delete["DELETE /event/delete/{id}"]
Start --> Import["POST /event/{eventId}/import-game-result"]
List --> End(["返回分页结果"])
Get --> End
Create --> End
Update --> End
Delete --> End
Import --> End
```

### 服务层：EventService
- 列表：根据全局/租户模式与数据范围过滤，支持分页与排序
- 详情：校验租户与数据范围，无权限抛异常；装配赛事级 specialRules（含联赛收费能力标识，Issue #275）
- 创建：校验联赛存在性、租户一致性与数据范围，设置租户后保存；携带 specialRules 时要求联赛收费能力开启，并在同一事务写入赛事规则
- 更新：校验原记录与目标联赛权限，保留审计字段；置为 ended 前校验全部比赛已 final（Issue #318 决策 7）；携带 specialRules 时，赛事已有规则或目标联赛收费能力开启才允许写入
- 删除：软删除，记录删除人与时间

```mermaid
flowchart TD
Enter(["调用 create()"]) --> ResolveTenant["解析租户ID"]
ResolveTenant --> CheckLeague{"是否指定联赛?"}
CheckLeague --> |是| ValidateLeague["校验联赛存在/未删除/同租户"]
ValidateLeague --> ScopeCheck["校验数据范围(可读写该联赛)"]
CheckLeague --> |否| Save["设置租户并保存"]
ScopeCheck --> Save
Save --> Return(["返回赛事实体"])
```

### 数据访问层：EventRepository
- 提供多种分页与条件查询方法，支持按租户、联赛集合、删除标记过滤
- 典型用法：按租户+联赛集合查询、仅按租户查询、忽略删除标记的全局查询

### 数据库迁移与表结构
- 通过 DbMigrationRunner 在启动时执行 SQL 迁移，确保表结构与注释正确
- 涉及人员变更历史等表的字段补齐，间接体现系统对“事件/快照”记录的扩展能力

## 依赖关系分析
- EventApi 依赖 EventService 与 GameService
- EventService 依赖 EventRepository、LeagueRepository、DataScopeService、TenantQueryPolicyService
- EventRepository 依赖 JPA 与数据库
- Event 实体依赖 BaseEntity

```mermaid
graph LR
API["EventApi"] --> SVC["EventService"]
SVC --> REPO["EventRepository"]
SVC --> LREPO["LeagueRepository"]
SVC --> DS["DataScopeService"]
SVC --> TQP["TenantQueryPolicyService"]
REPO --> DB["数据库"]
SVC --> ENT["Event"]
ENT --> BASE["BaseEntity"]
```

## 性能考虑
- 分页与排序：列表查询通过 Pageable 构建，避免全表扫描
- 数据范围过滤：结合租户与联赛集合缩小查询范围，减少不必要的数据加载
- 软删除：通过 deletedAt 过滤，保证查询效率与数据一致性
- 建议：为常用查询条件（tenantId、leagueId、deletedAt）建立索引以提升性能

## 故障排查指南
- 404 未找到：详情接口当赛事不存在或已删除时返回 404
- 403 无权限：更新/删除/创建时若数据范围不允许访问对应联赛，将抛出无权限异常
- 400 参数错误：联赛不存在或未删除或不属于当前租户时，创建/更新会失败
- 软删除：删除接口不会物理删除，而是设置 deletedAt 与 deletedBy

## 结论
Event 作为赛事主数据，具备清晰的字段定义与完善的权限控制。通过服务层的租户隔离与数据范围校验，保障多租户环境下的数据安全。API 层提供完整的 CRUD 与结果导入入口，便于后续赛程与比赛数据的组织。建议在数据库中完善索引以优化查询性能，并在前端配合状态枚举进行可视化展示。

## 附录

### 字段与类型说明（Event）
- 基本标识与审计：id、createdBy、createdAt、updatedBy、updatedAt、deletedBy、deletedAt
- 多租户：tenantId
- 基本信息：name、description（最大长度限制）、sort
- 时间信息：startDate、endDate
- 分类信息：status（默认草稿）、gameMode（BASEBALL/SOFTBALL）
- 报名制：requireRoster（新建默认 true；存量回填 false，Issue #318 决策 11）
- 赛事类型：eventScope（official=正式赛事，默认／team_private=球队私人，任务 #67 一期；不入排行与公开数据，二期由系统自动维护）
- 归属球队：ownerTeamId（team_private 私人赛事的系统维护锚点，正式赛事恒 null，任务 #70 二期；部分唯一索引 uq_event_owner_team_active 保证每队至多一个在世私人赛事；归属方＝创建方，可为主队（后攻）或客队（先攻）——创建权限与写入守卫按归属队判定、对方只读，历史空值兜底回退主队）
- 关联信息：leagueId（所属联赛；team_private 私人赛事 leagueId=null）
- 特殊规则（瞬态）：specialRules（`Map<String,Boolean>`，Issue #275/#525）——GET /event/{id} 详情装配 `{specialRulesEnabled, hasEventRules, extraBatter, forceHalf, ohtaniRule}`；update/create 可携带 `{extraBatter, forceHalf, ohtaniRule}` 写入赛事规则；不落 Event 表
- 公开荣誉入口（瞬态）：honorsPublic（`Boolean`，Issue #832 补充）——`GET /event/list` 由 `EventHonorsService.fillHonorsPublic` 批量装配：仅赛事已结束、非 `team_private` 且主办方已开启赛事荣誉公开分享时置 `true`，其余保持 `null`（`@JsonInclude(NON_NULL)` 省略）；不落 Event 表

### 业务流程：赛事创建
```mermaid
sequenceDiagram
participant U as "用户"
participant A as "EventApi"
participant S as "EventService"
participant R as "EventRepository"
participant D as "数据库"
U->>A : 提交赛事信息
A->>S : create(Event)
S->>S : 解析租户/校验联赛/数据范围
S->>R : save(Event)
R->>D : 写入 bs_event
D-->>R : 返回主键
R-->>S : 成功
S-->>A : 返回赛事ID
A-->>U : 创建成功
```

### 状态转换图（概念）
- 初始状态：草稿（draft）
- 进行中：scheduled/live
- 结束：final
- 其他：postponed/cancelled
说明：上述状态为常见赛事状态语义，具体枚举值与转换规则需结合前端与业务约定。

[本节为概念性说明，不直接映射到具体源码文件]

### 关联关系说明
- 联赛（leagueId）：Event 通过 leagueId 关联 League，服务层在创建/更新时校验联赛存在性与租户一致性
- 场馆（stadiumId）：当前 Event 实体未包含 stadiumId 字段；如需关联可在实体中扩展并补充校验逻辑
- 主办方（organizerId）：当前 Event 实体未包含 organizerId 字段；如需关联可在实体中扩展并补充校验逻辑
- 最佳阵容人工调整（EventBestLineupSlot，Issue #307）：Event 1—N EventBestLineupSlot（按 `(event_id, position)` 唯一）；仅赛事 `ended` 后可读写，系统推荐不落库
- 个人奖项人工调整（EventAward，Issue #307）：Event 1—N EventAward（按 `(event_id, award_type, position)` 唯一）；含 MVP/最佳投手/金手套/银棒奖，仅赛事 `ended` 后可读写，系统推荐不落库

### 统计信息与业务逻辑（现状与建议）
- 赛程安排：可通过赛事的 startDate/endDate 与后续 Game 数据进行编排
- 比赛数量：通过关联 Game 统计
- 参与球队数量：通过关联 Team 与参赛关系统计
- 报名管理：可在赛事维度增加报名相关实体与流程
- 资格认证：可在报名/参赛环节引入资格校验
- 排名计算：可在赛事/联赛维度基于比赛结果计算排名
说明：以上为扩展建议，当前 Event 实体与服务主要聚焦赛事主数据与权限控制。

[本节为概念性说明，不直接映射到具体源码文件]

---

> 本文整理自 Qoder RepoWiki（基于代码自动生成），仅供参考，以代码为准。
