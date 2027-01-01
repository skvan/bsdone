# 球员实体(Player)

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
本文件围绕“球员实体（Player）”的数据模型进行系统化说明，覆盖个人身份信息、职业信息、扩展信息、生命周期字段以及与比赛、统计数据、历史记录的多重关联。同时给出导入导出与批量操作的接口约定与实践建议，帮助开发者快速理解并正确使用该模型。

自本版起，球员档案支持“球员-球队经历”多队注册：一位球员可同时注册多支球队（对应不同背号与守备位置），经历段独立存储于 bs_player_team，而 player 上的 teamId/number/positions 变为“主注册”镜像字段（兼容旧页面与旧接口）。

## 项目结构
围绕球员实体的代码主要分布在以下层次：
- 数据模型层：Player 实体定义所有持久化字段及序列化策略
- 接口层：PlayerApi 暴露 REST 接口，包含查询、创建、更新、删除、导入等能力
- 服务层：PlayerService 实现业务逻辑，包括权限校验、数据归一化、统计聚合、历史变更记录等；PlayerTeamService 负责多队经历的校验、差异落库与镜像回写
- DTO 层：PlayerStatsDTO 等用于对外输出统计数据；PlayerTeamEntryDto 输出球队经历条目

```mermaid
graph TB
subgraph "接口层"
API["PlayerApi"]
end
subgraph "服务层"
SVC["PlayerService"]
PTS["PlayerTeamService"]
REC["PersonnelHistoryRecorder"]
end
subgraph "数据模型层"
ENT["Player"]
PTE["PlayerTeam"]
DTO["PlayerStatsDTO"]
end
API --> SVC
SVC --> ENT
SVC --> PTE
SVC --> DTO
SVC --> REC
SVC --> PTS
```

## 核心组件
- Player 实体：定义球员的所有基础与扩展字段，以及位置字段的 JSON 存储与列表转换
- PlayerApi：提供球员数据的增删改查、统计查询、导入导出等接口
- PlayerService：封装业务规则（租户隔离、数据范围、去空值、背景图归一化、重复策略、软删除、批量操作等）
- PersonnelHistoryRecorder：记录球员资料变更的历史轨迹
- PlayerTeamService / PlayerTeam / PlayerTeamEntryDto：球员-球队经历（多队注册）的计划、落库、镜像回写与输出
- PlayerStatsDTO：承载击球、投球、防守等多维统计数据

## 架构总览
下图展示从请求到落库的调用链，以及关键的数据流转点：

```mermaid
sequenceDiagram
participant Client as "客户端"
participant API as "PlayerApi"
participant SVC as "PlayerService"
participant REC as "PersonnelHistoryRecorder"
participant DB as "数据库"
Client->>API : "POST /player/import"
API->>SVC : "batchImport(items, duplicateStrategy)"
SVC->>DB : "读取现有球员(按租户过滤)"
DB-->>SVC : "现有球员集合"
SVC->>SVC : "校验球队归属/租户一致性"
SVC->>SVC : "根据重复策略跳过或覆盖"
SVC->>DB : "保存/更新球员"
SVC->>REC : "recordPlayerTeamTransitions / afterPlayerUpdate"
REC-->>DB : "写入历史变更记录"
SVC-->>API : "返回{created, updated, skipped}"
API-->>Client : "Result<Map>"
```

## 详细组件分析

### 球员实体（Player）数据模型
- 表名与注解：实体映射至表 bs_player，具备注释与 JSONB 列支持
- 个人身份信息
  - 姓名 name、简称 shortName、英文名 nameEn、昵称 nickname
  - 出生日期 birthDate、所在地 birthPlace
  - 身高 height、体重 weight
  - 性别 gender：Integer，非必填；口径 0=未知/未填（默认）、1=男、2=女，NULL 运行态视同未知；实体默认 0，写入路径经钳制将越界值归 0（Issue #532，迁移 `V20261216120000__player_gender.sql` 增加 `bs_player.gender` 列）；个人主页（Clubhouse）仅 1/2 下发 gender 键
- 职业信息
  - 号码 number：镜像字段，取“主注册”经历（“当前”段按 sort,id 排序取第一段）的背号
  - 守备位置 positions：镜像字段，取“主注册”经历的守位；JSON 字符串存储，通过 getter/setter 转换为 List<String> 供外部使用
  - 个人展示守位 profilePositions：本人自助维护（SELF 通道），仅用于个人资料/个人主场展示；JSON 字符串存储；不参与比赛统计与排行；未设置时个人展示回退名册守位
  - 所属球队 teamId：镜像字段，取主注册经历球队；无“当前”经历时置空（自由球员）
  - 球队经历（多队注册）：完整经历段存于 bs_player_team，见下文“球员-球队经历”小节
  - 所属联赛 leagueId：当前实体未直接定义 leagueId；可通过球队或赛事维度间接关联
  - 投手手 throwHand、打者手 batHand
  - 选秀 draft、首秀 debut
- 扩展信息
  - 头像 avatar
  - 背景图 bgImage、背景图配置 bgFocusConfig（JSON）、背景图列表 bgImages（数组）
  - 教育背景 education
  - 简介 intro（长度限制）
  - 排序 sort
- 生命周期与状态
  - playerScope（Issue #873，迁移 `V20270101100000__quick_team_and_virtual_player.sql` 增加 `bs_player.player_scope`，默认 `official`）：`official` 正式球员 / `quick` 快速记录虚拟球员（不建 bs_player_team 正式经历、不进入公开/管理球员档案、名册、邀请/认领/导入、排行榜与个人主场评分；仅归属球队快速记录/私人比赛记分表上下文可见）
  - quickOwnerTeamId / quickTeamId（同上迁移）：虚拟球员归属球队 ID（仅归属球队负责人/管理员可读）；所属快速球队 ID（`bs_team.team_scope='quick'`，本队/正式对手临时球员可为空）
  - 状态 status：默认 active
  - 继承自 BaseEntity 的生命周期字段（如创建时间、更新时间、删除标记等）由基类提供
  - 当前加入记录 currentJoinRecordId：指向最近一次 join/transfer 演进记录（由球队经历流转统一回写）
- 其他
  - 认证用户 userId、租户 tenantId、联系方式 contactPhone/contactEmail
  - 联系方式展示开关 contactPhonePublic/contactEmailPublic（Issue #463）：联系电话/邮箱是否对外展示，integer 0/1（1=公开默认，0=隐藏），落库 bs_player.contact_phone_public/contact_email_public（smallint default 1）；本人经 SELF 通道 PUT /account/player-profile/{playerId} 维护（integer 0/1，可选，缺省保留原值），管理台整体保存与批量导入 overwrite 均继承原值；guest 公开的 /player/{id}、/player/list（含 `?deleted=true` 回收站）出口在 flag=0 且查看者非本人/所属球队管理者/本租户成员租管/超管时脱敏对应联系字段（跨租户管理员不豁免；null/非 0 视为公开，隐藏面只收窄不扩大）

```mermaid
classDiagram
class Player {
+Long userId
+Long teamId
+Long tenantId
+String name
+String shortName
+String nameEn
+String nickname
+String number
+String positions
+String profilePositions
+String avatar
+String bgImage
+Map~String,Object~ bgFocusConfig
+String[] bgImages
+String birthDate
+String birthPlace
+String height
+String weight
+String throwHand
+String batHand
+Integer gender
+String draft
+String debut
+String education
+Long currentJoinRecordId
+String status
+String contactPhone
+String contactEmail
+Integer contactPhonePublic
+Integer contactEmailPublic
+String intro
+Integer sort
+getPositionsList() String[]
+setPositionsList(String[]) void
+getProfilePositionsList() String[]
+setProfilePositionsList(String[]) void
}
```

#### 球员-球队经历（PlayerTeam / bs_player_team）
- 字段：playerId、teamId、tenantId、number（该队背号）、positions（该队守备位置 JSON）、current（是否当前球队，可多选）、sort；审计字段继承 BaseEntity
- 唯一性：同一球员同一球队仅一条未删记录（部分唯一索引）；再次加入时复活已软删记录
- 生命周期：球员软删除不级联删除经历段（查询侧随球员一起隐藏，可随球员恢复）；经历段移除为软删，重加同队时复用原记录
- 保存语义：
  - 提供 teamEntries：全量替换（缺失段软删；current=false 保留经历）
  - 未提供：旧字段兼容（teamId>0 确保该队“当前”段并按请求体更新其号码/位置；teamId 空则取消全部“当前”标记）
- 镜像规则：主注册（“当前”段按 sort,id 第一段）回写 player.teamId/number/positions；无“当前”段时三者置空
- 校验：段内球队重复、球队不存在或跨租户均返回 400

```mermaid
classDiagram
class PlayerTeam {
+Long playerId
+Long teamId
+Long tenantId
+String number
+String positions
+Boolean current
+Integer sort
+getPositionsList() String[]
}
```

### 接口与批量操作（导入/导出）
- 列表查询：支持分页、多条件筛选（关键词、号码、位置、左右手、状态、加入日期区间等）；球队筛选=存在该队“当前”经历，号码/位置筛选按经历段匹配；返回项含 teamEntries
- 详情与统计：获取球员详情（含 teamEntries）、总体统计、按赛季统计、逐场日志、细分指标下钻
- 创建/更新/删除：单条与批量删除（软删除）；创建/更新请求体可携带 teamEntries（提供=全量替换，不提供=旧字段兼容语义）
- 导入：批量导入，支持重复策略（跳过或覆盖），返回创建/更新/跳过计数
- 导出：当前未提供专用导出接口；可复用列表查询接口配合前端导出或自行实现

```mermaid
flowchart TD
Start(["开始"]) --> Parse["解析导入请求<br/>items, duplicateStrategy"]
Parse --> ValidateTeam["校验球队归属与租户一致性"]
ValidateTeam --> LoadExisting["加载现有球员(按租户)"]
LoadExisting --> Loop{"遍历待导入项"}
Loop --> |无姓名| Skip["跳过"]
Loop --> |有姓名| DupKey["计算重复键(姓名+号码)"]
DupKey --> Exists{"是否存在?"}
Exists --> |是 & 覆盖| Update["更新并保留原创建时间"]
Exists --> |是 & 跳过| Skip
Exists --> |否| Create["新建并保存"]
Update --> Next["下一项"]
Skip --> Next
Create --> Next
Next --> Done{"是否结束?"}
Done --> |否| Loop
Done --> |是| Return["返回{created, updated, skipped}"]
```

### 与比赛、统计数据、历史记录的关系
- 统计数据：通过 StatsService 聚合击球、投球、防守等指标，并以 PlayerStatsDTO 形式返回
- 比赛日志：提供逐场比赛的明细条目，便于追踪表现趋势
- 历史记录：通过 PersonnelHistoryRecorder 记录资料变更（如姓名、简称、英文名、昵称、号码等）；球队经历“当前”集合变化时记录 join/leave/transfer 事件并回写 currentJoinRecordId，形成可审计的变更轨迹

```mermaid
sequenceDiagram
participant API as "PlayerApi"
participant SVC as "PlayerService"
participant STATS as "StatsService"
participant REC as "PersonnelHistoryRecorder"
API->>SVC : "getStats(id, gameMode)"
SVC->>STATS : "getPlayerStats(id, gameMode)"
STATS-->>SVC : "PlayerStatsDTO"
SVC-->>API : "Result<PlayerStatsDTO>"
API->>SVC : "update(id, body)"
SVC->>REC : "afterPlayerUpdate(before, after)"
REC-->>SVC : "记录变更"
```

### 数据处理与约束要点
- 位置字段 positions：内部以 JSON 字符串存储，对外暴露为 List<String>，便于前端多选
- 背景图处理：bgImages 最多保留 5 张，自动去重与裁剪；若为空则回退到 bgImage
- 空值归一化：对空白字符串统一转为 null，避免脏数据
- 租户与数据范围：所有查询与写操作均受租户与数据范围控制，确保多租户隔离
- 软删除：删除操作设置 deletedAt 与 deletedBy，支持批量软删除

## 依赖关系分析
- PlayerService 依赖：
  - PlayerRepository：数据访问
  - TeamRepository：球队存在性与租户一致性校验
  - PlayerTeamRepository：球队经历数据访问（当前段查询/计数）
  - PlayerTeamService：经历计划、落库、镜像回写与输出填充
  - StatsService：统计数据聚合
  - DataScopeService/TenantQueryPolicyService：数据范围与租户策略
  - PersonnelHistoryRecorder：变更历史
- 对外暴露：
  - PlayerApi 将 REST 请求路由至 PlayerService
  - 统计数据通过 PlayerStatsDTO 返回

```mermaid
graph LR
API["PlayerApi"] --> SVC["PlayerService"]
SVC --> REP["PlayerRepository"]
SVC --> TREP["TeamRepository"]
SVC --> STAT["StatsService"]
SVC --> SCOPE["DataScopeService"]
SVC --> TENANT["TenantQueryPolicyService"]
SVC --> REC["PersonnelHistoryRecorder"]
SVC --> PTSVC["PlayerTeamService"]
PTSVC --> PTREP["PlayerTeamRepository"]
```

## 性能考虑
- 列表查询采用 Specification 动态构建条件，结合分页与排序，减少不必要数据传输
- 索引（Issue #751 P2，V20261204120000）：`bs_player(team_id)` 部分索引（`deleted_at IS NULL`），支撑统计榜按大区解析出的球队集合定向过滤个人榜（`p.team_id IN (teamIds)`）；既有 `idx_bs_player_tenant_id` / `idx_bs_player_user_id` 均无 team_id 前缀
- 位置字段使用 JSON 模糊匹配，注意在大数据量场景下的索引策略
- 背景图列表限制最大数量与去重，降低存储与传输开销
- 批量导入采用内存中重复键判断，避免多次往返数据库；必要时可增加唯一索引提升冲突检测效率
- 软删除与租户隔离在查询中始终生效，避免额外过滤带来的性能损耗

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 无权访问：当跨租户或超出数据范围时，会抛出业务异常；请检查当前租户与数据范围
- 球队不存在或不一致：创建/更新/导入时若球队不存在或不属于当前租户，将报错；请先创建球队并确保归属正确
- 球队经历校验失败：teamEntries 中出现重复球队、球队不存在或跨租户时返回 400；请核对球队归属与去重
- 镜像字段与经历不一致：teamId/number/positions 仅在保存时由主注册回写；如不一致请检查经历“当前”标记与排序
- 重复导入：根据 duplicateStrategy 决定跳过或覆盖；如需覆盖，请确认策略参数
- 历史变更未记录：确认是否在更新路径中触发了 afterPlayerUpdate；检查 PersonnelHistoryRecorder 是否启用

## 结论
Player 实体提供了完整的球员信息管理模型，涵盖身份、职业、扩展与生命周期字段，并通过 API 与服务层实现了安全的 CRUD、统计查询与批量导入。结合历史变更记录与多维统计数据，可满足运营与数据分析需求。建议在后续版本中按需补充联赛等字段，并完善导出能力以满足更多业务场景。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 常用接口参考
  - 列表查询：GET /player/list
  - 详情：GET /player/{id}
  - 统计概览：GET /player/{id}/stats
  - 按赛季统计：GET /player/{id}/stats/by-season
  - 逐场日志：GET /player/{id}/stats/game-log
  - 创建：POST /player/create
  - 更新：PUT /player/update/{id}
  - 删除：DELETE /player/delete/{id}
  - 批量删除：POST /player/delete-batch
  - 批量导入：POST /player/import
  - 球队经历：随 create/update 请求体嵌套（teamEntries），随详情/列表输出

---

> 本文整理自 Qoder RepoWiki（基于代码自动生成），仅供参考，以代码为准。
