# 统计分析API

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
本文件面向“统计分析API”，覆盖击球排行榜、投球排行榜、防守数据统计、击球热区（Hit Spray）等统计接口。文档重点说明：
- 各统计指标的计算方法与数据聚合逻辑
- 查询条件与分页排序能力
- 多维度分析与数据钻取（按事件/赛季/位置/主客场/左右打者/左右投手/比赛模式，以及大区/省份 `region`/`provinceAdcode`（Issue #751 P2）等）
- 复杂统计查询的性能优化策略与缓存机制
- 统计数据的JSON结构定义与查询示例

## 项目结构
统计分析相关代码主要分布在以下层次：
- API层：对外暴露REST接口，负责参数解析与结果封装
- 服务层：业务编排、指标计算、排序与分页、元数据组装
- 数据访问层：MyBatis Mapper接口，对应SQL实现（XML未在本仓库中展示）
- 统计维度枚举：用于数据钻取的指标映射与SQL片段生成
- 配置与监控：缓存配置与缓存监控能力

```mermaid
graph TB
Client["客户端"] --> API["StatsLeadersApi / HitSprayApi"]
API --> Service["StatsService"]
Service --> MapperA["StatsLeadersMapper"]
Service --> MapperB["PlayerStatsMapper"]
Service --> EnumBat["PlayerStatDrillBattingMetric"]
Service --> EnumPit["PlayerStatDrillPitchingMetric"]
Service --> EnumFld["PlayerStatDrillFieldingMetric"]
MapperA --> DB["数据库"]
MapperB --> DB
```

## 核心组件
- StatsLeadersApi：提供排行榜、积分榜、明星榜单、团队统计等REST接口
- StatsService：实现统计口径、排序规则、分页、元数据（如资格线）与钻取指标
- StatsLeadersMapper / PlayerStatsMapper：数据访问抽象，承载具体SQL
- 钻取指标枚举：将API传入的指标名映射为SQL片段，支持安全可控的动态列
- 缓存与监控：Redis缓存配置与缓存监控能力

## 架构总览
统计类请求的典型调用链如下：

```mermaid
sequenceDiagram
participant C as "客户端"
participant A as "StatsLeadersApi"
participant S as "StatsService"
participant M as "StatsLeadersMapper"
participant D as "数据库"
C->>A : GET /stats/leaders/batting?eventId=...&years=...&teamIds=...
A->>S : getBattingLeaders(...)
S->>M : countBattingLeaders(...)
M-->>S : total
S->>M : selectBattingLeadersPage(..., orderBy, limit, offset)
M-->>S : rows
S-->>A : PageResult(列表, total, meta)
A-->>C : Result<PageResult>
```

## 详细组件分析

### 按大区/省份过滤（9 个统计端点通用，Issue #751 P2）

`batting`、`pitching`、`fielding`、`fielding-positions`、`team-batting`、`team-pitching`、`team-fielding`、`star/toplist`、`standings` 均新增两个可选参数：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| region | String | 否 | 大区 code（`NORTH/NORTHEAST/EAST/CENTRAL/SOUTH/SOUTHWEST/NORTHWEST`）；缺省 / 空串 / 纯空格 / `ALL`（大小写不敏感）= **全区不过滤，结果与改动前完全一致** |
| provinceAdcode | String | 否 | 6 位省份 adcode（31 省目录内）；用于在区内收窄到单省 |

**语义与求交规则**

1. `region` 缺省 / 空串 / 纯空格 / `ALL` → 与改动前逐行、`total` 完全一致（零回归）。
2. `region` 未知 → 业务码 400 且映射 HTTP 400（`region.group.unknown`）；`provinceAdcode` 非法 → 业务码 400 且 HTTP 400（`region.province.invalid`）；省份不属于所给 `region` → 业务码 400 且 HTTP 400（`region.province.conflict`）。三条均为既有 messageKey，未新增消息键。
3. 与既有 `teamIds`/`teamId` 同时给出时取**交集**后下推给统计 SQL：任一侧缺省表示「不限制」；两侧都有但交集为空 → 直接返回空页/空列表，不会生成 `IN ()`，也不会退化为不过滤。
4. 球队命中口径与列表接口一致：`substring(coalesce(province_adcode, city_adcode), 1, 2)` 落在区域前缀集合内（前两位判定），租户约束不变；已解散（软删）球队在 9 个统计端点按区过滤时**统一排除**；`standings` 不按区时仍保留历史已解散球队行并标注 `dissolved`。
5. `standings` 为**行级过滤**：战绩仍按全部比赛计算，产出整张积分榜后只保留本区球队行，再分页；`total` 等于过滤后的总行数，分页切片与之一致。
6. `star/toplist` 只解析一次区域球队集合，随后作为 `teamIds` 传入既有击球/投球榜查询（10 指标 × 2 查询结构不变）；区域无球队时全部指标返回空 `rows`，不触达 Mapper。

**错误码**

| 场景 | 业务码 | HTTP | messageKey |
|---|---|---|---|
| 未知大区 | 400 | 400 | `region.group.unknown` |
| 非法省份 adcode | 400 | 400 | `region.province.invalid` |
| 省份不属于指定大区 | 400 | 400 | `region.province.conflict` |

> 九条端点均已接线；`league/list` 等非统计接口不在此范围。

### 击球排行榜接口
- 路径与方法：GET /stats/leaders/batting
- 关键参数
  - eventId/eventIds：单场或多场比赛ID
  - years：赛季年份集合
  - teamIds/teamId：队伍过滤
  - region/provinceAdcode：大区/省份过滤（语义与求交规则见上节「按大区/省份过滤」）
  - playerName：选手关键词
  - position：位置过滤（选中位置时跳过资格线，见下）
  - homeAway：主客场
  - batterHand/pitcherHand：左右打者/左右投手
  - gameMode：BASEBALL/SOFTBALL
  - page/pageSize：分页
  - sortProp/sortOrder：排序字段与方向
  - applyQualification（可选，默认 true，Issue #763）：是否套用上榜资格线。缺省或 true = 既有行为（PA ≥ ⌈球队已赛场次×1.3⌉）；false = 去掉资格线，展示「有打击统计记录但未达门槛」的球员（仍排除 0 打席/0 打数的空行；0 出场球员不展示）
- 返回结构：Result<PageResult<Map<String,Object>>>，包含数据列表、总数与元信息（如资格线）
- 行字段新增 `qualified`（boolean，Issue #763）：是否达到**标准上榜线**，与请求的 applyQualification 解耦——即使 applyQualification=false 或按位置筛选（该路径本就跳过资格线），仍按标准线逐行判定，供前端标注「未达上榜条件」；判定口径与资格线 HAVING 完全一致（由聚合 SQL 用同一表达式产出）
- 处理流程
  - 参数归一化（空值、大小写、范围限制）
  - 动态排序构建（白名单校验）
  - 计数与分页查询
  - 组装元数据（最大计划场次、资格线）
  - 行转Map并返回

```mermaid
flowchart TD
Start(["进入接口"]) --> Parse["参数解析与归一化"]
Parse --> BuildSort["构建排序SQL白名单校验"]
BuildSort --> Count["countBattingLeaders"]
Count --> Query["selectBattingLeadersPage"]
Query --> Meta["获取最大计划场次/资格线"]
Meta --> MapRows["行转Map并格式化"]
MapRows --> Return["返回PageResult"]
```

### 投球排行榜接口
- 路径与方法：GET /stats/leaders/pitching
- 参数与返回结构与击球排行榜一致，同样支持 region/provinceAdcode（与 teamIds 取交集）
- 特殊点
  - 支持ERA、WHIP、UER（unearnedR）、PENDING（pendingR）等指标的排序
  - ERA = 9×ER/IP；WHIP = (H+BB)/IP，不含 HBP；旧数据只有 BBHP 合计时用合计减 HBP 回退
  - 资格线与最大计划场次同样参与元数据
  - 默认排序按 ERA 升序，使用投手榜专用排序器
  - applyQualification（可选，默认 true，Issue #763）：false = 去掉资格线（出局数 ≥ 球队已赛场次×3），保留「有投球记录」基础过滤（ip>0 且出局数>0），0 投球局球员不展示；行字段同样返回 `qualified`（按标准线判定，与请求解耦）
  - 去资格线后 whip/era 可能为 NULL（0 出局行），排序器已统一加 NULL 置后守卫（与打击榜一致），空值行不会在 DESC 时置顶

### 防守数据统计接口
- 路径与方法：GET /stats/leaders/fielding
- 支持防守基本项（PO/A/E/DP）与捕手专项（PB、CS、SB允许）
- 防守成功率TC_PCT由 (PO+A)/TC 计算
- 守备行口径：仅统计 `position` 非空且非 DH/PH/EP 的行；`is_pitcher=0` 的球员行计入（`position=P` 不再排除，野手改投后整行守备数据保留）；投手并行行仅在该球员本场没有带守备数据（TC/PO/A/E/DP/PB/CS/SB/INN/GS）的可计入球员行时补计，避免二刀流重复累计；补计要求该行上述任一项有值。显式按 P 筛选时，零动作投手行也会补入，但同位置已有带数据球员行时不重复
- 捕手专项 PB/CS/SB 为捕手动作，按行无条件累计（不因最终守位变成 P 而丢失）；显式按 C 筛选时，除 `position=C` 外也纳入 `first_position='C'` 或 PB/CS/SB 有值的球员
- 默认排序按 TC 降序，使用守备榜专用排序器；支持 tcPct/dp/pb/catcherCs/catcherSb 等排序
- 同样支持 region/provinceAdcode（与 teamIds 取交集；交集为空直接返回空页）

### 团队统计接口
- 路径与方法
  - GET /stats/leaders/team-batting
  - GET /stats/leaders/team-pitching
  - GET /stats/leaders/team-fielding
- 支持按OPS/ERA/TC_PCT等默认指标排序，允许在白名单内自定义排序字段
- 返回结构与个人排行榜一致，同样支持 region/provinceAdcode（与 teamIds 取交集）

### 按位置守备统计接口
- 路径与方法：GET /stats/leaders/fielding-positions
- 数据来源：`bs_game_fielding_pos_stat`（save-live 全量替换写入的逐位置守备片段），按 球员×球队×位置 聚合（球队取该场守备球队 `f.team_id`，赛季中转队不合并）
- 关键参数
  - position（可选）：守备位置码（P/C/1B…LF/RF，区分大小写，与 save-live 写入的大写位置码一致；OF/IF/DH 无对应逐位置行），不传为全部位置
  - homeAway（可选）：home/away，按 `f.team_id` 与比赛主客队比较
  - minOuts（可选，默认 9）：资格线，按 `SUM(outs) >= minOuts` 过滤；传 0 关闭资格线（Issue #763 前端「取消上榜条件」即传 0，有位置记录的行全部入榜）
  - 其余筛选（年份/赛事/球队/比赛模式/关键字/大区 region、provinceAdcode）与个人排行榜一致；区域队集与 teamIds 取交集，为空直接空页
- 返回行字段：playerId、playerName、teamId、teamName、position、gp（该位置出场场次）、gs（该位置先发场次）、inn（局数，3 出局=1.0 口径）、po/a/e（该位置接杀/助杀/失误）、dp/pb/catcherCs/catcherSb（该位置双杀/捕逸/盗垒阻杀/被盗垒）、tc（守备机会=po+a+e）、tcPct（守备率，tc=0 时为 0）、qualified（boolean，Issue #763：是否达到标准线 9 出局，与请求 minOuts 解耦——即使 minOuts=0 仍按标准线判定，供前端标注）；不返回原始 outs
- 排序白名单：gp/gs/inn/tc/po/a/e/dp/pb/catcherCs/catcherSb/tcPct（默认 `SUM(outs) DESC`，即局数降序；`inn` 排序按 outs、`tcPct` 排序按派生守备率）；非法字段回落默认
- 返回 meta 含 `minOuts`，便于前端展示资格线

### 积分榜接口
- 路径与方法：GET /stats/standings
- 逻辑要点
  - 基于赛事/年份/比赛模式筛选比赛
  - 聚合队伍胜负、得分、失分等形成排名
  - 新增可选 region/provinceAdcode：**行级过滤**——战绩仍按全部比赛计算，产出整张积分榜后只保留本区/本省球队行（**排除已解散球队**，与其余 8 个统计端点口径一致；不按区时仍保留历史已解散球队行并标注 `dissolved`），再分页；`total` 为过滤后的总行数，分页切片与之一致
  - 任务 #815 评审：新增可选 teamId：**行级过滤**（与 region 同模式）——战绩仍按全部比赛计算，产出整张积分榜后只保留本队行，`total` 为过滤后的行数；用于 MY TEAM 战绩卡（不再拉前 N 行后前端 find，租户球队数超过分页截断时本队行不会丢失）
  - 内存中完成排序与分页

### 明星榜单接口
- 路径与方法：GET /stats/star/toplist
- 支持指定limit与includeMetrics，从内置指标集选择输出
- 内置指标涵盖ERA、AVG、W、H、SV、HR、HLD、RBI、SO、SB等
- 投手指标（ERA/W/SV/HLD/SO）走投手榜排序器，默认不再回退到打击 avg
- 已支持 region/provinceAdcode（Issue #751 P2）：区域球队集合只解析一次，作为 `teamIds` 传给内部击球/投球榜查询；区域无球队时全部指标返回空 rows

### 击球热区（Hit Spray）接口
- 路径与方法
  - POST /hit-spray：保存单条热区数据
  - POST /hit-spray/batch：批量保存
  - GET /hit-spray/game/{gameId}：按比赛查询
  - GET /hit-spray/player/{playerId}/game/{gameId}：按选手+比赛查询
  - GET /hit-spray/team/{teamId}/game/{gameId}：按队伍+比赛查询
- 用途：记录每次击球的落点坐标，用于可视化与分析（管理端热力图、管理端与门户的比赛详情「打击落点回放」）
- 幂等：`POST /hit-spray` 与 `/hit-spray/batch` 支持可选字段 `rid`（客户端唯一键）；服务端按 `(gameId, rid)` 去重，重复提交直接跳过。`rid` 查重不过滤 `deleted_at`（已软删行同样命中），保证旧 `rid` 延迟重试不会复活成新行。历史无 `rid` 的记录仍按原语义插入
- 同打席去重（#717）：打席键 = `gameId + inning + half + batterOrder + playerId + outsBefore + runnersBefore`（`runnersBefore` 的 `null` 与空串等价，`teamId` 不参与）。同场同键已有活跃行且 `rid` 不同时，服务端软删旧行（`deletedAt`/`deletedBy`）后插入新行，保留旧 `rid` 供延迟重试识别；不原地覆盖旧行。同一批次内同键只落最后一条；键字段缺失时退回 `rid`/插入语义
- 读取：三个 `GET` 查询均只返回 `deleted_at IS NULL` 的活跃行；历史同键重复已由迁移 `V20261122100000__hit_spray_soft_delete_duplicates_20261122.sql` 软删清理，读取侧不再做内容去重
- 权限：`GET /hit-spray/game/{gameId}` 已注册至 sys_api 并对游客角色（guest）及全部角色授权（Flyway `V20261011090000__hit_spray_api_guest_grant.sql`），门户匿名访客可读；其余 hit-spray 接口未注册（对登录用户默认放行，游客不可访问）

### 数据钻取与多维分析
- 钻取能力通过PlayerStatsMapper提供的分页接口实现，支持按事件/赛季/位置/主客场/左右打者/左右投手/比赛模式等多维切分
- 指标通过枚举映射为SQL片段，避免任意SQL注入风险
  - 击球：AVG/OBP/SLG/OPS/TB/SB%等
  - 投球：ERA/WHIP/PITCH_AB等
  - 防守：TC_PCT/捕手PB/CS等

```mermaid
classDiagram
class PlayerStatDrillBattingMetric {
+getValueSql() String
+fromApi(raw) PlayerStatDrillBattingMetric
}
class PlayerStatDrillPitchingMetric {
+getValueSql() String
+fromApi(raw) PlayerStatDrillPitchingMetric
}
class PlayerStatDrillFieldingMetric {
+getValueSql() String
+fromApi(raw) PlayerStatDrillFieldingMetric
}
```

## 依赖关系分析
- API层仅做参数解析与结果包装，不直接操作数据
- 服务层集中实现统计口径、排序与分页、元数据组装
- Mapper层屏蔽SQL细节，统一以参数化方式传递条件
- 钻取指标枚举确保动态列的安全性与可维护性

```mermaid
graph LR
API["StatsLeadersApi"] --> SVC["StatsService"]
SVC --> MAP1["StatsLeadersMapper"]
SVC --> MAP2["PlayerStatsMapper"]
SVC --> MET1["PlayerStatDrillBattingMetric"]
SVC --> MET2["PlayerStatDrillPitchingMetric"]
SVC --> MET3["PlayerStatDrillFieldingMetric"]
```

## 性能考虑
- 分页与限流
  - 页码最小为1，pageSize上限为500，防止过大分页导致DB压力
- 排序白名单
  - 所有排序字段均经过白名单校验，避免全表扫描或危险排序
- 动态列安全
  - 钻取指标通过枚举映射为固定SQL片段，杜绝任意SQL拼接
- 统计口径前置
  - 大量衍生指标（如ERA、WHIP、OPS、TC_PCT）在服务层或SQL层计算，减少应用层开销
- 缓存机制
  - 启用Spring Cache，支持Redis后端；默认TTL为10分钟，禁止缓存null值
  - 可通过缓存监控查看命中率、近似内存占用等指标
- 建议
  - 对热点排行榜（如赛季初）结合缓存预热
  - 对大分页场景限制最大pageSize，必要时采用游标式分页
  - 针对高频查询增加索引（如event_id、year、team_id、position、batter_hand、pitcher_hand、home_away、game_mode）

## 故障排查指南
- 排行榜为空
  - 检查eventId/eventIds/years/teamIds是否有效
  - 确认游戏模式gameMode是否为BASEBALL或SOFTBALL
  - 检查选手关键词、位置、主客场、左右打/投者过滤是否过严
- 排序异常
  - 确认sortProp在白名单内，否则将回退到默认排序
- 钻取指标无效
  - 使用枚举支持的别名（如sb%、tcpct、era、whip等），避免非法字段
- 缓存问题
  - 通过缓存监控查看缓存类型、命中率、近似内存占用
  - 若使用Redis，确认连接与TTL配置正确

## 结论
该统计分析API提供了完整的击球、投球、防守及团队统计能力，具备灵活的多维过滤、安全的动态列钻取、合理的分页与排序控制，以及可选的Redis缓存与监控能力。建议在数据量增长时配合索引优化与缓存预热，以获得更稳定的响应性能。

## 附录

### 接口清单与查询示例
- 以下 9 个统计端点均可追加 `&region=SOUTH`（或 `&provinceAdcode=440000`），语义见「按大区/省份过滤」；示例中部分条目已带该参数
- 击球排行榜
  - GET /stats/leaders/batting?eventId=123&years=2024&teamIds=10,11&page=1&pageSize=20&sortProp=avg&sortOrder=desc
- 投球排行榜
  - GET /stats/leaders/pitching?eventId=123&years=2024&teamIds=10&page=1&pageSize=20&sortProp=era&sortOrder=asc
- 防守排行榜
  - GET /stats/leaders/fielding?eventId=123&years=2024&teamIds=10&page=1&pageSize=20&sortProp=tcPct&sortOrder=desc
- 团队击球/投球/防守
  - GET /stats/leaders/team-batting?years=2024&gameMode=BASEBALL
  - GET /stats/leaders/team-pitching?years=2024&gameMode=BASEBALL
  - GET /stats/leaders/team-fielding?years=2024&gameMode=BASEBALL
- 按位置守备榜
  - GET /stats/leaders/fielding-positions?years=2024&position=C&minOuts=9&page=1&pageSize=20&sortProp=inn&sortOrder=desc
- 积分榜
  - GET /stats/standings?eventId=123&years=2024&gameMode=BASEBALL&region=SOUTH（行过滤，战绩仍按全部比赛）
  - GET /stats/standings?years=2024&teamId=456&pageSize=200（任务 #815 评审：战绩卡只取本队行）
- 明星榜单
  - GET /stats/star/toplist?eventId=123&years=2024&limit=10&includeMetrics=era,avg,hr,rbi,so&region=SOUTH
- 击球热区
  - POST /hit-spray（提交HitSprayDTO）
  - POST /hit-spray/batch（提交数组）
  - GET /hit-spray/game/{gameId}
  - GET /hit-spray/player/{playerId}/game/{gameId}
  - GET /hit-spray/team/{teamId}/game/{gameId}

### JSON结构定义（摘要）
- 排行榜通用返回
  - Result<PageResult<Map<String,Object>>>
  - PageResult包含：data（List<Map>）、total（Long）、meta（Map，可能包含qualification等）
- 击球/投球/防守行字段
  - 击球：gp、pa、ab、r、h、rbi、hr、insideParkHr、sb、bbHp、so、doubles、triples、e、gdp、sh、sf、bb、ibb、hbp、io、cs、singles、tb、avg、obp、slg、ops、sbPct
  - 投球：gp、ip、outsRecorded、er、pitchH、pitchDoubles、pitchTriples、pitchBbHp、pitchSo、pitchHr、pitchInsideParkHr、pitchSh、pitchSf、pitchIo、pickoffAttempts、gs、svo、cg、pg、w、l、sv、hld、pitchPa、pitchBf、np、pitchBb、pitchIbb、pitchHbp、wp、bk、pitchR、go、fo、whip、era、goFo、pitchAb
  - 防守：gp、inn、tc、po、a、e、dp、pb、catcherCs、catcherSb、tcPct
- 团队统计行字段
  - 击球：teamId、teamName、gp、pa、ab、r、h、rbi、doubles、triples、hr、insideParkHr、sb、cs、so、bb、ibb、hbp、io、tb、avg、obp、slg、ops
  - 投球：teamId、teamName、gp、gs、w、l、sv、hld、ip、whip、era、pitchBf、np、pitchH、pitchDoubles、pitchTriples、pitchHr、pitchInsideParkHr、pitchSh、pitchSf、pitchBb、pitchIbb、pitchHbp、pitchIo、pitchSo、wp、bk、pitchR、er
  - 防守：teamId、teamName、gp、gs、inn、tc、po、a、e、dp、pb、catcherCs、catcherSb、tcPct

### 指标计算方法（摘要）
- 击球
  - PA = AB + BB + HBP + SF + SH + IO（BB 含 IBB）
  - AVG = H / AB（AB>0）
  - OBP = (H + BB + HBP) / (AB + BB + HBP + SF)（分母>0；旧数据缺 BB/HBP 分项时用 BBHP 合计回退）
  - SLG = TB / AB（AB>0）
  - OPS = OBP + SLG（AB>0且OBP分母>0）
  - SB% = SB / (SB + CS) * 100（SB+CS>0）
- 投球
  - 出局数以 `bs_game_player_stat.outs_recorded` 为准（旧数据缺值/为 0 且 IP>0 时回退按 ip 换算）；个人/赛事/榜单的 IP、ERA、WHIP 与投手榜资格线统一按出局数聚合
  - PitchBbHp = PitchBb + PitchHbp（PitchBb 含 IBB）
  - ERA = ER * 27 / IP_outs（IP_outs>0）
  - WHIP = (H + BB) / IP_outs（IP_outs>0；HBP 不计入，旧数据缺 BB/HBP 分项时用 BBHP 合计减 HBP 回退）
  - GO/FO比率 = GO / FO（FO>0）
- 防守
  - TC_PCT = (PO + A) / TC * 100（TC>0）

---

> 本文整理自 Qoder RepoWiki（基于代码自动生成），仅供参考，以代码为准。
