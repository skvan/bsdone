# 区划数据 API

本文记录中国行政区划目录与「门户列表按区过滤」相关接口（Issue #751 P0/P1），以代码为准。

- `GET /region/china/children`：行政区划级联（读库 `sys_china_region`，P0 已有）。
- `GET /region/china/groups`：中国大陆七大区静态分组目录（P1 新增，不查库）。
- `region` / `provinceAdcode` 过滤参数：作用于 `GET /team/list`、`GET /game/list`、`GET /player/list`，详见 `球队球员API.md`、`比赛管理API.md`。
- **统计接口按区过滤（P2 新增）**：`GET /stats/leaders/batting`、`/stats/leaders/pitching`、`/stats/leaders/fielding`、`/stats/leaders/fielding-positions`、`/stats/leaders/team-batting`、`/stats/leaders/team-pitching`、`/stats/leaders/team-fielding`、`/stats/standings`、`/stats/star/toplist` 也支持 `region` / `provinceAdcode`，详见 `统计分析API.md` 与下文第五节。

> **League 本期不接区划过滤**：`GET /league/list` 的签名与行为完全不变，「联盟按区过滤」另行处理。

## 一、GET /region/china/children

按 `parentAdcode` 返回下一级行政区划（省级 → 市级 → 区县级）。数据来自 `sys_china_region` 表，由 `importChinaRegion` 开关控制是否导入；未导入时返回空列表。

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| parentAdcode | String | 否 | 父级 adcode；缺省返回全国省级列表 |

**响应 `Result<List<ChinaRegionItemDto>>`**

```json
{
  "code": 200,
  "msg": "success",
  "data": [
    { "adcode": "440000", "name": "广东省", "level": 1 },
    { "adcode": "450000", "name": "广西壮族自治区", "level": 1 }
  ],
  "timestamp": 1764810000000
}
```

**字段说明**

- `adcode`：国标行政区划代码，省份为 `XX0000`（6 位）。
- `level`：1 省 / 2 市 / 3 区县。

## 二、GET /region/china/groups

返回中国大陆七大区静态目录（**固定返回 7 组，不返回 `ALL`**），不查数据库，空库环境同样可用。实现见 `com.bsball.utils.ChinaRegionGroups`。

**查询参数**：无。

**响应 `Result<List<ChinaRegionGroupDto>>`**

```json
{
  "code": 200,
  "msg": "success",
  "data": [
    { "code": "NORTH",      "name": "华北", "provinceAdcodes": ["110000", "120000", "130000", "140000", "150000"] },
    { "code": "NORTHEAST",  "name": "东北", "provinceAdcodes": ["210000", "220000", "230000"] },
    { "code": "EAST",       "name": "华东", "provinceAdcodes": ["310000", "320000", "330000", "340000", "350000", "360000", "370000"] },
    { "code": "CENTRAL",    "name": "华中", "provinceAdcodes": ["410000", "420000", "430000"] },
    { "code": "SOUTH",      "name": "华南", "provinceAdcodes": ["440000", "450000", "460000"] },
    { "code": "SOUTHWEST",  "name": "西南", "provinceAdcodes": ["500000", "510000", "520000", "530000", "540000"] },
    { "code": "NORTHWEST",  "name": "西北", "provinceAdcodes": ["610000", "620000", "630000", "640000", "650000"] }
  ],
  "timestamp": 1764810000000
}
```

**字段说明**

- `code`：大区代码，取值范围 `NORTH / NORTHEAST / EAST / CENTRAL / SOUTH / SOUTHWEST / NORTHWEST`。
- `name`：简体中文名。
- `provinceAdcodes`：该区下 6 位省份 adcode（均为 `XX0000`），合计 31 省、互不重复、无遗漏。

## 三、七大区静态映射

省份归属按 adcode 前两位判定；港澳台（71/81/82）本期不纳入。

| code | 名称 | 省份 adcode 前两位 | 省份 adcode |
|---|---|---|---|
| NORTH | 华北 | 11,12,13,14,15 | 110000,120000,130000,140000,150000 |
| NORTHEAST | 东北 | 21,22,23 | 210000,220000,230000 |
| EAST | 华东 | 31,32,33,34,35,36,37 | 310000,320000,330000,340000,350000,360000,370000 |
| CENTRAL | 华中 | 41,42,43 | 410000,420000,430000 |
| SOUTH | 华南 | 44,45,46 | 440000,450000,460000 |
| SOUTHWEST | 西南 | 50,51,52,53,54 | 500000,510000,520000,530000,540000 |
| NORTHWEST | 西北 | 61,62,63,64,65 | 610000,620000,630000,640000,650000 |

## 四、列表按区过滤参数（team / game / player）

`GET /team/list`、`GET /game/list`、`GET /player/list` 新增两个可选参数，命名沿用 camelCase：

| 参数 | 类型 | 说明 |
|---|---|---|
| region | String | 大区 code；缺省 / 空串 / `ALL`（大小写不敏感）= **全区不过滤，行为与改动前完全一致** |
| provinceAdcode | String | 6 位省份 adcode；必须是上表 31 个之一，用于在区内收窄到单省 |

**语义与校验**

1. `region` 缺省 / 空串 / `ALL` → 与改动前逐 id、`total` 完全一致。
2. `region` 为未知值 → 业务码 400，同时映射 HTTP 400（`region.group.unknown`）。
3. `provinceAdcode` 非法（非 6 位数字、不在 31 省目录内、含港澳台）→ 业务码 400，同时映射 HTTP 400（`region.province.invalid`）。
4. 两者同时给出时取交集；省份不属于所给 `region` → 业务码 400，同时映射 HTTP 400（`region.province.conflict`）。
5. 过滤只收窄可见数据集，tenant / 软删 / 数据可见域（`AccountScopeService`、`ScopeQuerySupport`）约束不变。
6. `GET /player/list?deleted=true`（回收站）**不支持实际区划过滤**：仅当与实际过滤条件同时出现时返回业务码 400 且映射 HTTP 400（`region.player.deleted.unsupported`）——`region` 为七大区之一（非 `ALL`/空串/纯空格），或 `provinceAdcode` 非空；`region=ALL`/不传时保持既有回收站分页行为。

**各接口命中口径**

- `GET /team/list`：统一按「前两位」判定——取 `substring(coalesce(province_adcode, city_adcode), 1, 2)` 命中目标大区的前缀集合（与 `TeamRegionPredicate`、`TeamRepository.findIdsByRegion` 同一规则，不比对 6 位省份全码）。因此省份列误填市码（如 `440300`）仍能按前两位命中，不会从所有分区静默消失；两者皆空或不匹配的球队不归任何大区，仅在全区（不传 `region`）时出现。
- `GET /game/list`：主队 `homeTeamId` 或客队 `awayTeamId` 属于该区即命中（与既有 `teamId` 的 or 口径一致），同一场比赛只返回一次，`total` 与分页一致。
- `GET /player/list`：按「当前球队经历」（`bs_player_team.is_current = true`）命中，即球员当前所属球队在该区即返回（球队侧同样按上述前两位口径）；与 `teamId` 组合时取交集；`ids` 参数分支同样按当前球队做内存交集过滤，无当前球队（自由球员）不归任何大区，过滤后 `total` 与内容一致；`teamId=0`（自由球员）叠加 `region` 返回空页；不传 `region` 时既有行为逐条不变。
- `GET /player/list?deleted=true`（回收站）：与 `region` / `provinceAdcode` 互斥，同时传入返回 400（`region.player.deleted.unsupported`）；不传时保持既有回收站分页行为。

**错误文案（i18n）**

| messageKey | 简体（messages.properties） | 繁体（messages_zh_TW） | 英文（messages_en） |
|---|---|---|---|
| `region.group.unknown` | 未知的大区代码：{0}；可用值：…/ALL | 未知的大區代碼：{0}；… | Unknown China region code: {0}. … |
| `region.province.invalid` | 无效的省份行政区划代码：{0}；须为七大区目录内的 6 位省份 adcode | 無效的省份行政區劃代碼：{0}；… | Invalid province adcode: {0}. … |
| `region.province.conflict` | 省份 {0} 不属于大区 {1}（{1} 为大区简体中文名，如「华北」） | 省份 {0} 不屬於大區 {1} | Province {0} does not belong to region {1}. |
| `region.player.deleted.unsupported` | 已删除球员列表不支持按区过滤：{0}；请先清除 region/provinceAdcode | 已刪除球員列表不支援按區過濾：{0}；請先清除 region/provinceAdcode | Filtering deleted players by region is not supported: {0}. Clear region/provinceAdcode and retry. |

四条 `region.*` 均为参数校验错误：业务码 400，同时由 `GlobalExceptionHandler` 映射为 HTTP 400；`msg` 按 `X-UI-Locale` / `Accept-Language` 解析。

## 五、统计接口按区过滤（Issue #751 P2）

九个统计端点新增可选 `region` / `provinceAdcode`，参数语义、校验与错误文案与列表接口完全一致（见上文「四、列表按区过滤参数」第 1–4 条）：

- 个人榜：`GET /stats/leaders/batting`、`GET /stats/leaders/pitching`、`GET /stats/leaders/fielding`、`GET /stats/leaders/fielding-positions`
- 球队榜：`GET /stats/leaders/team-batting`、`GET /stats/leaders/team-pitching`、`GET /stats/leaders/team-fielding`
- 积分榜：`GET /stats/standings`（行级过滤：战绩仍按全部比赛计算，只保留本区球队行后再分页，`total` 为过滤后行数）
- 明星球员榜：`GET /stats/star/toplist`（已支持；区域队集作为内部击球/投球榜的 `teamIds`）

**与 teamIds 的交集规则**

1. `region`/`provinceAdcode` 解析出区域球队集合后，与既有 `teamIds`/`teamId` 取交集，再交给统计 SQL；任一侧缺省表示不限制。
2. 交集为空（或区域内没有球队）→ 直接返回空页/空列表，不会生成 `IN ()`，也不会退化为不过滤。
3. 不传 `region`/`provinceAdcode`（或传 `ALL`/空串/纯空格）时，九条统计接口结果与改动前逐行、`total` 完全一致。
4. 未知大区 / 非法省码 / 省份不属于所给大区仍复用既有三条 messageKey（业务码 400，同时映射 HTTP 400），未新增消息键。

**索引**：`V20261204120000__stats_region_indexes.sql` 新增 `bs_player(team_id)` 部分索引（`WHERE deleted_at IS NULL`，个人榜内连接可下推）、`bs_game_player_stat(team_id, game_id)` 与 `bs_game_fielding_pos_stat(team_id, game_id)` 非部分索引（球队榜查询不含软删谓词，部分索引不会被 planner 选用；位置榜与之统一口径）。

## 六、权限

| 接口 | sys_api 登记 | 授权对象 |
|---|---|---|
| `GET /region/china/children` | 已有（P0 `V20261203110000` 前后登记） | 拥有 children 授权的角色 |
| `GET /region/china/groups` | 新增 `V20261204100000__region_china_groups_api_grant.sql` | 与 children 完全对齐：迁移中把所有已拥有 children 授权的角色同步授予 groups |

- 启动期 `InitDataRunner` 的 `sys_api` 种子清单已同步登记 `GET /region/china/groups`（与 children 同一 `api_group`），新装环境随种子生成。
- guest（匿名门户）：`isGuestRolePublicGetApi` 默认只放行 stadium/league/team/event/game/stats/player/coach 等前缀，`/region/china/*` 不在默认集合内；groups 与 children 口径一致，不存在 groups 比 children 更严格导致的 403。
- 管理员角色启动时自动补绑全部 API；门户受限角色（team_manager / league_organizer / member）与 children 现状一致，不额外授予。

## 七、数据库迁移

| 版本 | 内容 |
|---|---|
| `V20261204100000__region_china_groups_api_grant.sql` | 登记 `sys_api`（`GET /region/china/groups`）并按 children 授权集合同步 `sys_role_api` |
| `V20261204110000__region_filter_indexes.sql` | 按区过滤索引：`idx_bs_game_home_team_id`、`idx_bs_game_away_team_id`、`idx_player_team_player_current (player_id, is_current)`，均为 `WHERE deleted_at IS NULL` 部分索引 |
| `V20261204120000__stats_region_indexes.sql` | 统计接口按区过滤索引（P2）：`idx_bs_player_team_id (team_id)` 为 `WHERE deleted_at IS NULL` 部分索引；`idx_bs_game_player_stat_team_game (team_id, game_id)`、`idx_bs_game_fielding_pos_stat_team_game (team_id, game_id)` 为非部分索引 |

## 八、回归基线

- 不传 `region` / `provinceAdcode` 时，`team/list`、`game/list`、`player/list` 的结果与改动前逐 id、`total` 完全一致（单测覆盖）。
- 统计接口（9 条）不传 `region`/`provinceAdcode` 时结果与改动前一致；按区过滤与 `teamIds` 取交集，交集为空直接空页（单测 `StatsServiceRegionFilterTest` 覆盖）。
- `league/list` 无任何新增参数与行为变化。
