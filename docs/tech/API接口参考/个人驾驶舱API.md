# 个人驾驶舱 API

个人驾驶舱（V3 球星年鉴）的模块化数据接口。支持十一个业务模块的显示/隐藏、排序与桌面端宽高调整，以及「表现图」与「队内排名」的指标/图表选择。宽高在服务端白名单范围内校验；手机端忽略宽高，按单列展示。

数据范围默认是**全部球队 + 全部联盟 + 生涯**（当前运动类型下跨全部代表球队、全部赛事），可通过 `gameMode` / `teamId` / `leagueId` / `eventId` 切换到具体运动类型、球队、联盟或赛事。球队、联盟、赛事可组合取交集；选中联盟而未选具体赛事时，范围是该联盟在当前租户、当前运动类型下的全部赛事。

## 认证与前置条件

- 请求头：`Authorization: Bearer <token>`。
- 不传 `playerId` 时，当前账号必须已认领球员档案（`bs_player.user_id = 当前用户`），否则返回 404。
- **超管目标球员（Issue #862）**：下列全部 `/api/account/clubhouse*` 端点均支持可选查询参数 `playerId`（`GET /account/clubhouse`、`/milestones`、`/honors`、`/sprays`、`/player-stats`、`/player-stats/drill-down/{domain}` 及 `PUT /config`、`POST /config/reset`、`PUT /share`）。仅系统超管（`superAdmin`）可传，用于查看/编辑任意球员（含未认领）的完整个人主页：非超管传 `playerId` 返回 403「仅超级管理员可查看或编辑其他球员的主页」；目标球员不存在或已软删返回 404「球员不存在」。目标球员数据与配置按目标球员所属租户处理，不依赖当前请求租户；响应为完整版（含 `config` 等全部模块数据）。
- 门户公开个人主页路由 `/:tenantCode/players/:id/clubhouse`：超管访问且未带 `?preview=1` 时前端进入该球员完整可编辑的「我的主场」（请求上述 `/account/clubhouse*` 并携带 `playerId`）；`?preview=1` 时展示公开只读预览，普通用户/游客始终为公开只读。
- 门户会员默认角色可通过 `/account/*` 自助端点访问；不需要管理台菜单权限。

## GET /api/account/clubhouse

聚合驾驶舱数据。可选参数：

| 参数 | 类型 | 说明 |
|---|---|---|
| `teamId` | Long | 可选；代表球队。不传、非法、不属于本人，或在生效运动类型下既没有已确认赛事也没有本人比赛记录时按「全部球队」处理。 |
| `leagueId` | Long | 可选；联盟。不传、非法，或本人在该运动类型下没有该联盟赛事记录时按「全部联盟」处理。选中后数据范围展开为该联盟在当前租户、当前运动类型下的全部赛事（包含本人未参赛的赛事）。 |
| `eventId` | Long | 可选；赛事。不传、非法，或本人没有该赛事计入排行的比赛记录时按当前联盟全部赛事（未选联盟时为「生涯」）处理。 |
| `gameMode` | String | 可选；`BASEBALL` / `SOFTBALL`，忽略大小写与首尾空白，非法值忽略。优先级：请求参数 → 所选赛事的运动类型 → `BASEBALL`。 |
| `playerId` | Long | 可选；仅系统超管可传，指定查看/编辑的目标球员（含未认领球员）；不传时为当前账号关联球员。 |

- 球队、联盟、赛事可组合：只传 `eventId` 时 `teamId` 仍为全部球队；选中联盟但未选具体赛事时，赛事下拉默认「本联盟全部赛事」。
- `eventId` 必须属于所选 `leagueId`；组合不一致时忽略赛事并保留联盟范围。
- 同一球员在同一赛事代表多支球队时，`events[]` 只出现一次，`teamIds` / `teamNames` 列出全部代表球队。

返回 `Result<Map>`，主要字段：

- `player`：档案安全视图（姓名、简称、英文名、昵称、背号、守位、头像、身高/体重、投打、出生日期/所在地（接口字段为 birthPlace）、学历、选秀、首秀、简介、`claimed` 是否已认领等；不返回联系方式、userId、tenantId）。
- `teams[]`：当前全部代表球队（不按运动类型过滤，前端按 `events[].gameMode` 过滤）；含 `events[]`、`primaryEventId`、`primaryEventName`、`standing`（积分榜名次/胜负/胜率/近况）。前端展示：`全部球队` 时 hero 球队栏与球员卡球队行列出当前运动类型下的全部代表球队（如 `广州猎豹 / 海珠蓝鸟`，用 `/` 连接，徽标显示中性的「全」）；选中具体球队时两处都只显示该队名称与徽标。
- `events[]`：赛事下拉数据源，返回当前 `gameMode` 下该球员有计入排行的比赛记录的赛事（不要求球队当前仍为该赛事的已确认注册）。
  - `id`、`name`、`status`、`startDate`、`endDate`、`gameMode`、`leagueId`、`leagueName`。
  - `teamIds[]` / `teamNames[]`：该球员在该赛事代表的球队，两个数组按球队 ID 升序一一对应；多队赛事合并为一条。
  - `lastGameday`：该球员在该赛事的最后一场比赛日期（`yyyy-MM-dd`，仅计入排行的比赛）；已选球队时取该队在该赛事的最后一场；无比赛为 `null`。
  - `gameCount`：该球员在该赛事的比赛场次。
  - 排序：`lastGameday` 倒序，`null` 排最后；同日期按赛事名升序。
- `gameModes[]`：运动类型选项，为球队已确认赛事与本人比赛记录中出现过的类型并集（`BASEBALL` / `SOFTBALL`），顺序固定棒球在前。
- `scope`：本次数据口径 `{ teamId, teamName, leagueId, leagueName, eventId, eventName, eventCount, gameMode, teamAll, leagueAll, career }`。
  - `teamId=null` 表示全部球队，`teamName` 固定为 `全部球队`；`leagueId=null` 表示全部联盟；`eventId=null` 在联盟范围内表示该联盟全部赛事，未选联盟时表示生涯。
  - `eventCount`：当前有效赛事集合大小；选具体赛事为 `1`，选中联盟未选赛事时为该联盟全部赛事数（按当前运动类型过滤），无联盟/赛事限制时为 `0`。
  - `teamAll = (teamId == null)`；`leagueAll = (leagueId == null)`；`career = (leagueId == null && eventId == null)`。
- `stats`：所选范围下的 `batting` / `pitching` / `fielding` 统计 Map（仅本人数据）。
  - 全部球队 + 生涯：当前运动类型下跨全部代表球队、全部赛事的合计。
  - 全部球队 + 赛事集合：该赛事集合内该球员代表所有球队的合计；联盟范围即传入该联盟全部赛事 ID 的集合。
  - 球队 + 生涯/联盟/赛事：该球队在对应赛事集合内的合计；不使用赛事总合计代替。
  - 球队维度只统计球员在该队出场的比赛；各范围均只计入排行的比赛（`include_stats_in_ranking`），且仅正式赛事（`event_scope=official`，私人比赛不计入公开统计）。
  - 零数据契约：球队维度查询返回完整字段（计数为 `0`、比率类为 `"0"`、投手 `goFo` 为 `"-"`）；全部球队 + 赛事无个人统计时返回三个空 Map，某领域无数据时该领域为空 Map。前端按 `gp` / `ab` / `pa` / `ip` 判断空态，不把 `0` / `0.000` 当成真实表现展示。
- `config`：当前用户配置（version 4；`modules[]` 含维护顺序、`visibility` 三态可见范围与 `x`/`y`/`width`/`height` 像素几何，默认见 PUT 示例；`share.enabled` 为历史兼容字段，默认 `false`，不再控制公开可见性）。
- `moduleCatalog[]`：模块白名单；含 `key`、`label`、`defaultWidth`、`defaultHeight`、`minWidth`、`minHeight`、`maxWidth`（1216）、`maxHeight`（1600），共 11 个模块（含 `honors` 个人荣誉、`playerStats` 数据统计）。
- `milestoneCatalog[]`：生涯里程碑指标白名单；含 `key`、`label`、`shortLabel`、`domain`、`unit`、`defaultSelected`、`thresholds[]`。
- `catalog[]`：指标白名单；含 `key`、`label`、`domain`、`viz[]`、`rankable`、`available`。
- `performance`：`{ metricKey, label, viz, domain, points[], summaryValue, items[], available }`。
  - `points`：按当前球队/联盟/赛事范围先取最近 30 场计入排行的比赛，过滤掉该指标无出场的场次后，保留最近 12 场并按比赛日升序；每点含 `label`、`value`、`gameday`、`eventId`。
  - `summaryValue`：取自当前范围的 `stats`；`available=false` 时 `points` 为空。
  - `items`：仅安打构成（环形图）使用。
- `ranks[]`：四个队内排名位；含 `metricKey`、`label`、`domain`、`value`、`rank`、`total`、`barPct`、`available`。
  - `teamId=null`（全部球队）时返回空数组，前端不渲染「队内坐标」模块。
  - 球队 + 生涯：该球队跨赛事排行榜（按球队过滤、不启用最低打席资格）。
  - 球队 + 联盟/赛事：该球队在对应赛事集合内的排行榜；联盟范围使用该联盟全部赛事 ID。
  - `barPct = round(100 × (total − rank + 1) / total)`；本人不在榜单时不产出 `rank`。
- `evaluation`：总体评价数据（**2026-12-21 新口径：个人能力评估，不是实时排名**）。本人统计取当前范围比赛行并按场次 `w=d^k` 降权；对比基准按「租户 + 运动类型 + 联盟桶」季度快照冻结（`bs_clubhouse_ability_snapshot`），因此只有本人新比赛/统计修订才会改变本人评分，其他人比赛不影响你；季度校准日统一更新全员基准。界面只展示评分、等级、原始指标值与简短口径提示；`axes[].percentile`、`reliability` / `confidenceLabel` 接口仍返回但前端隐藏（预留后续 VIP/付费功能）。完整公式与算例见 [个人主场评分规则与设计](../../个人主场评分规则-设计-2026-12-21.md)、[个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
  - `available`：是否存在可用的总体评分（`overall.score != null`）。
  - `comparison`：比较范围说明；无筛选时为 `全租户生涯`，球队/联盟/赛事范围按当前选择拼接。
  - `minSample`：百分位对比池参考门槛 `{ batting: 10, pitching: 3, fielding: 6 }`（PA / IP / 守备局），只筛池不拦截本人出分。
  - `cards[]`：顺序为 `batting`、`fielding`、`pitching`。打击、守备两张固定返回；投球卡仅在本人具备近期投手资格（最近 10 场≥2 场登板且≥3 局）时返回；否则不返回投球卡、总体不含投球权重。完全无数据时仍返回卡片骨架（`available=false`、`reason` 为 暂无打击/投球/守备数据）。
    - `domain` / `title` / `subtitle`：卡片领域与标题。
    - `score` / `grade`：分项分（60–100 整数，经橄榄型校准曲线换算）与等级（每 5 分一档：S 95–100、A+ 90–94、A 85–89、B+ 80–84、B 75–79、C+ 70–74、C 65–69、D 60–64）。
    - `sampleSize`：对比池人数；`ownSample` / `sampleUnit`：本人加权有效样本量（n_eff，打击 PA、投球/守备十进制局数，保留 1 位）与单位 `PA` / `IP` / `INN`。
    - `reliability` / `confidenceLabel`：0–1 收缩可靠性（n_eff/K）与文案；前端隐藏。
    - `axes[]`：`key`、`label`、`abbr`、`value`、`percentile`（0–100 联盟桶内百分位；前端不展示数字，雷达与强项/提升排序使用）。
    - `note` / `meta`：打击 `参考 wOBA` + `{woba, rbiPa, sbPa}`；投球 `参考 FIP` + `{fip, fipConstant}`；守备回退全体时 `未按守位分组`。
  - 打击轴：`AVG`、`OBP`、`SLG`、`OPS`、`RBI`、`SB`；质量权重 wOBA 0.50 / OBP 0.20 / SLG 0.15 / RBI/PA 0.10 / SB/PA 0.05。
  - 守备轴（统一 5 轴，内外野通用）：`FPCT`、`TC/G`、`PO/G`、`A/G`、`RF/9`；不含 DP/G，也不计分 DP/G（DP/TP 防守贡献已由 PO/A/TC/FPCT/RF/9 体现）；质量权重 FPCT 0.30 / TC/G 0.15 / PO/G 0.15 / A/G 0.15 / RF/9 0.15（合计 0.90 按可用轴归一化）。同守位组有效球员不足 5 人回退全体并标注 `未按守位分组`；对比池门槛 6 守备局。
  - 投球轴：`ERA`、`WHIP`、`K/9`、`BB/9`、`HR/9`、`IP`；质量权重 FIP 0.50 / K/9 0.20 / BB/9 0.15 / WHIP 0.15；对比池门槛 3 IP。
  - 算法细节（场次降权、ESS 收缩、近期角色、橄榄型目标分位 5/20/45/70/85/95/99、联盟桶 d/K）见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
  - `overall`：`score` / `grade`（按角色权重合并分项 adjusted 后经 overall 校准曲线换算）、`reliability` / `confidenceLabel`、`role`（`POSITION_PLAYER` / `PITCHER` / `TWO_WAY`，由最近 10 场出场判定）、`weights`（归一化分项权重）、`sampleSize`（各分项 n_eff，无数据为 0）；无任何可用分项时 `score=null`。
- 生涯里程碑数据不在驾驶舱首屏返回；前端仅在里程碑模块启用时调用 `GET /api/account/clubhouse/milestones` 按需加载，字段见下文独立接口。
- 个人荣誉（`honors` 模块）不在首屏返回；前端在 `honors` 模块可见（非隐藏）时调用 `GET /api/account/clubhouse/honors` 按需加载（公开主页仅在 `publicModules` 包含 `honors` 时调用公开 honors 接口）；全租户生涯已结束赛事的最佳阵容入选与个人奖项，不随顶部范围筛选变化。
- 打击落点同样不在首屏返回；前端仅在 `spray` 模块启用时调用 `GET /api/account/clubhouse/sprays`（带当前 `teamId`/`leagueId`/`eventId`/`gameMode`）按需加载，模块隐藏时零请求。
- 数据统计（`playerStats` 模块）同样不在首屏返回；前端仅在模块启用时调用 `GET /api/account/clubhouse/player-stats`（带当前 `teamId`/`leagueId`/`eventId`/`gameMode`）按需加载，模块隐藏时零请求；指标钻取走 `GET /api/account/clubhouse/player-stats/drill-down/{domain}`。
- `nextGame` / `schedule[]`：当前球队/联盟/赛事范围内的未开赛或进行中比赛，按日期/时间升序，最多 6 场。
  - 选了球队只查该队；全部球队时查全部代表球队。
  - 选了联盟未选赛事时保留该联盟全部赛事；选了具体赛事只保留该赛事；逐场返回实际代表球队。
  - 赛事的运动类型必须与当前 `gameMode` 一致。
- `recentGames[]`：当前球队/联盟/赛事范围内最近 3 场个人比赛记录（先过滤再取 3 场），逐场返回实际代表球队；不受「仅计入排行的比赛」限制（Issue #770 起与 gameLog 同一口径：仅 official 赛事，恒排除 `team_private` 私人赛事）。

数据口径：

1. 范围解析：`teamId` 非法或不属于本人时回落全部球队；`leagueId` 非法或本人在该运动类型下没有该联盟赛事记录时回落全部联盟；`eventId` 非法、本人没有该赛事记录，或不属于所选联盟时，赛事范围回落为当前联盟全部赛事（未选联盟时回落生涯）。只选赛事不改变球队；选择球队时仅当当前赛事/联盟不在新范围才回落。球队与运动类型一致：生效运动类型下该球队既没有已确认赛事也没有本人比赛记录时，球队、联盟与赛事一起回落全部球队/全部联盟/生涯。
2. 运动类型：请求参数优先，其次所选赛事，最后默认棒球；非法值忽略，赛事未设置运动类型时按棒球处理。统计、赛事/联盟下拉、表现、战报、赛程均只取该运动类型的数据。
3. 顶部统计：按球队与有效赛事集合取数——全部球队 + 生涯为跨队跨赛事合计；选中联盟或具体赛事时，赛事范围展开为对应的赛事 ID 集合，再按球队（可选）过滤，本人统计仍只包含本人实际参加的比赛。不得用赛事总合计代替球队维度。
4. 队内排名：全部球队不计算；球队 + 生涯使用该队跨赛事榜单；球队 + 联盟/赛事使用该队在该赛事集合内的榜单。榜单不启用最低打席资格限制，按有统计记录的球员计算。
5. 表现图：先按范围过滤再取最近 30 场计入排行的比赛，剔除该指标无出场的场次后保留最近 12 场。
6. 最近战报：先按球队/联盟/赛事集合过滤，再取最近 3 场。
7. 赛程：取当前范围球队在当前有效赛事集合中的 `scheduled` / `live` 比赛，比赛日不早于今天，且赛事类型与 `gameMode` 一致；按日期/时间升序取前 6 场。
8. 投球指标仅在有投球局数时标记可用；打击指标仅在有打席/打数时可用。
9. 总体评价：按新口径（能力评估 + 季度快照）计算。本人统计取当前范围比赛行，按场次权重 w=d^k（d 按联盟赛季场次自动计算）加权；对比池与阈值按「租户 + 运动类型 + 联盟桶」季度快照冻结，不现场重算；只有本人新比赛或统计修订才更新本人评分，其他人比赛不影响你。分项按加权百分位与有效样本量 n_eff 向联盟中位 50 收缩；角色按最近 10 场出场判定（投手≥2 场登板且≥3 局，二刀流另需≥25 PA）；守备雷达统一 5 轴（FPCT、TC/G、PO/G、A/G、RF/9），不含 DP/G；橄榄型目标分布 D 5% / C 15% / C+ 25% / B 25% / B+ 15% / A 10% / A+ 4% / S 1%。
11. 打击落点：按当前范围（球队/联盟/赛事集合、运动类型、仅计入排行的比赛）取 `bs_hit_spray` 记录；外野按落点相对本垒的极角分 7 条扇带，内野单列一区，详见独立接口。
10. 生涯里程碑：前端仅在 `milestones` 模块启用时按需请求独立接口；全租户生涯，跨全部赛事与代表球队；只汇总计入排行且赛事类型为 `official` 的比赛日志（`event_scope`，与生涯合计同口径；PR #812 评审 Major 1：私人比赛不计入公开生涯里程碑），且不按棒球/垒球模式过滤。累计与时间线使用同一份日志；时间线从系统记录的最早比赛开始，不能补齐系统外历史。
12. 数据统计：本人统计与范围解析同顶部范围（`teamId`/`leagueId`/`eventId`/`gameMode`）；生涯合计、按赛季与钻取仅汇总计入排行的比赛（`include_stats_in_ranking`）且仅正式赛事（`event_scope=official`，私人比赛不计入公开统计），范围比赛日志与旧个人详情页一致包含全部有统计行的比赛（先按球队/赛事集合过滤再取最近 30 场；Issue #770 口径收口：恒排除 `team_private` 私人赛事、仅 official 口径，仍保留 D2「不计入排行仍展示」豁免——不过滤 `include_stats_in_ranking`；私人赛事逐场日志改走 MY TEAM 专属端点 `GET /team/{teamId}/private-player-game-log`）。按赛季与钻取使用同一范围过滤（球队维度只统计该队，联盟/赛事展开为赛事集合）；钻取 `domain` 只接受 `batting` / `pitching` / `fielding`，指标名沿用 `/api/player/{id}/stats/drill-down/*` 的 `metric` 白名单。

## GET /api/account/clubhouse/milestones

按需加载全租户生涯里程碑。仅当前账号已认领球员档案、且前端启用里程碑模块时调用；支持可选 `playerId`（仅超管，见「认证与前置条件」）。

返回 `Result<Map>`：

- `available`：当前是否有可展示的累计指标。
- `scopeLabel`：固定为 `全租户生涯 · 跨赛事与球队`。
- `note`：统计口径说明。
- `reachedCount`：已选指标已达成里程碑总数。
- `items[]`：`metricKey`、`label`、`shortLabel`、`domain`、`unit`、`value`、`nextTarget`、`remaining`、`progressPct`、`reachedCount`。
- `timeline[]`：最近最多 20 项，按比赛日倒序（最新在前），含 `metricKey`、`title`、`gameday`、`eventName`、`opponentName`、`teamName`、`gameId`。
- `pitching.ip` 的 `value`/`remaining` 使用棒球记法；进度按出局数计算。
- 该接口不接收 `teamId`/`eventId`，不受驾驶舱范围栏影响；查询全部比赛模式。


## GET /api/account/clubhouse/sprays

按需加载打击落点分区统计。仅当前账号已认领球员档案、且前端启用 `spray` 模块时调用；范围参数与驾驶舱一致（`teamId`、`leagueId`、`eventId`、`gameMode`）；支持可选 `playerId`（仅超管，见「认证与前置条件」）。

返回 `Result<Map>`：

- `scope`：本次口径，字段同驾驶舱 `scope`。
- `summary`：`{ balls, hits, games, groundRule }`——记录球数、安打数、涉及场次；`groundRule` 预留给场地规则安打结果码。
- `zones[]`：固定 8 项（`IF` + 7 条外野扇带），每项 `{ code, label, hits, balls }`。
- `types[]`：球种统计，固定 7 项（`ld` 平飞 / `fly` 飞球 / `g` 滚地 / `hg` 强袭滚地 / `b` 短打 / `pop` 内野高飞 / `other` 未知），取自 `bip_code` 的第二段，每项 `{ code, label, hits, balls }`。
- `points[]`：最多最近 600 个落点，`{ x, y, resultCode, zone, depth, bipCode, hit }`，坐标沿用录入页场地 viewBox `-300 -150 1080 780`（本垒约 `240,555`）。前端可在「热力图 / 落点动画」两种模式间切换，动画按 `bipCode` 球种弧线与时长播放，颜色与实时录入/回放同一套 `battedBallFlight` 参数；安打落点的圆形内标注 `1` / `2` / `3` / `H` 区分一垒打 / 二垒打 / 三垒打 / 本垒打（`IPHR` 也标 `H`），非安打落点画 `×`。

外野扇带（本垒为原点，正中外野 0°，左负右正）：

| 代码 | 含义 | 角度区间 |
|---|---|---|
| `LL` | 左边线 | -47° ~ -38° |
| `LS` | 左路穿越 | -38° ~ -27° |
| `LC` | 左中路 | -27° ~ -15° |
| `MI` | 中路 | -15° ~ +15° |
| `RC` | 右中路 | +15° ~ +27° |
| `RS` | 右路穿越 | +27° ~ +38° |
| `RL` | 右边线 | +38° ~ +47° |

- 内野优先按 `bs_hit_spray.spray_zone` 判定（`P/C/1B/2B/3B/SS/IF` → `IF`），不参与外野扇带；越界角度贴边归入 `LL`/`RL`。
- 安打结果码：`H1`、`H2`、`H3`、`HR`、`IPHR`。
- 只统计比赛未删除、`include_stats_in_ranking = true`、赛事未删除、赛事类型为 `official`（`event_scope`）且运动类型一致的记录。

## GET /api/account/clubhouse/honors

按需加载当前账号关联球员的生涯个人荣誉（`honors` 模块启用时调用；需登录；支持可选 `playerId`，仅超管，见「认证与前置条件」）。不接收范围参数，始终返回该球员在本租户所有已结束**正式赛事**（`event_scope=official`，私人赛事不参与）中最终生效的最佳阵容入选与个人奖项（系统推荐叠加人工调整），按赛事结束日期（回退开始日期）倒序、再按赛事 ID 倒序。返回 `Result<PlayerHonorsDto>`：

- `playerId`：球员 ID。
- `total` / `bestLineupCount` / `awardCount`：荣誉总数、最佳阵容入选次数、个人奖项获奖数。
- `items[]`：逐条荣誉：
  - `eventId` / `eventName` / `eventEndDate`（结束日期缺失时取开始日期，均无则 `null`）/ `leagueId` / `gameMode`（`BASEBALL` / `SOFTBALL`）。
  - `teamId` / `teamName`：球员在该赛事的归属队（人工行优先保存快照）。
  - `category`：`best_lineup`（入选最佳阵容）或 `award`（个人奖项）。
  - `awardType`：奖项类型 `MVP` / `BEST_PITCHER` / `GOLD_GLOVE` / `SILVER_SLUGGER`；`category=best_lineup` 时为 `null`。
  - `position`：守位代码；最佳阵容为入选守位，金手套/银棒奖为位置类奖项守位，MVP/最佳投手为空串。同一赛事可同时返回最佳阵容与多项个人奖项。
- **个人荣誉模块展示（`ClubhouseHonors.vue`）**：有荣誉时在模块上方展示 MLB 风格「荣誉奖杯」陈列柜：按已获得奖项类型展示奖杯（MVP / 最佳投手 / 金手套 / 银棒奖 / 最佳阵容，仅显示 `count > 0` 的奖杯，未获得的奖项不显示），显示 `×N` 累计次数与该类型最近一次获奖赛事名；下方保留「荣誉详情」按赛事分组并放大显示赛事名与荣誉徽章；公开主页与 `/me` 共用该组件与同一套 clubhouse 词条（zh-CN / zh-TW / en；ja、ko 无驾驶舱词条块）。

## GET /api/account/clubhouse/player-stats

按需加载当前范围的「数据统计」模块数据（`playerStats` 模块启用时调用）。参数为 `teamId` / `leagueId` / `eventId` / `gameMode`，范围解析与 `GET /api/account/clubhouse` 一致；支持可选 `playerId`（仅超管，见「认证与前置条件」）。返回 `Result<Map>`：

- `stats`：当前范围 `batting` / `pitching` / `fielding` 的生涯合计 Map（与驾驶舱聚合 `stats` 同构，字段同 `/api/player/{id}/stats`）。
- `bySeason[]`：当前范围按赛季/赛事分组的列表，结构与 `/api/player/{id}/stats/by-season` 一致（`eventId`、`eventName`、`season`、`teamNames`、`batting` / `pitching` / `fielding`）；`teamNames` 按所选球队过滤。
- `gameLog[]`：当前范围最近 30 场有统计行的比赛日志，结构与 `/api/player/{id}/stats/game-log` 一致（含 `batting` / `pitching` / `fielding` 分场数据）；Issue #770 口径收口：仅 official 赛事（恒排除 `team_private` 私人赛事），仍保留 D2「不计入排行仍展示」豁免（不过滤 `include_stats_in_ranking`）；私人数据走 MY TEAM 专属端点/页面（`GET /team/{teamId}/private-player-game-log`，见 比赛管理API.md）。

## GET /api/account/clubhouse/player-stats/drill-down/{domain}

指标按场钻取，范围参数同上（含可选 `playerId`，仅超管），另需 `metric`（指标名，白名单同 `/api/player/{id}/stats/drill-down/*`）、`page`（默认 1）、`pageSize`（默认 20，上限 100）。`domain` 为 `batting` / `pitching` / `fielding`，其他值返回 400。返回 `Result<PageResult>`，条目字段与 `/api/player/{id}/stats/drill-down/*` 一致（`gameId`、`eventId`、`gameday`、`eventName`、`homeTeamId`、`awayTeamId`、`homeScore`、`awayScore`、`teamId`、`teamName`、`isHome`、`metricValue`）。

## 公开个人主页（免登录只读，全面开放）

公开主页按球员 ID 取数，不需要登录，**所有球员（含未认领）均对外公开**；仅球员不存在/已删除或请求租户与球员租户不一致时返回 404（统一文案，不区分原因，避免枚举；已登录系统超管跨租户/全局 token 预览除外，数据按球员所属租户查询）。公开主页固定展示球星卡（依赖 `evaluation.overall` 的评分/等级）与个人信息（`player` 资料字段及代表球队/赛事/范围元数据），并按主人配置数组中 `visibility=public` 的模块顺序展示公开模块；`hidden`/`private` 模块既不在公开页渲染，其数据也不会随公开聚合接口下发，对应按需接口返回 404。默认仅 `honors` 与 `playerStats` 为公开可见。主人配置本身（`config`）仍不下发。响应统一带 `Cache-Control: no-store`。超管在公开主页路由默认进入完整编辑版（见「认证与前置条件」）；加 `?preview=1` 才按本节公开只读视图展示。

### GET /api/player/{playerId}/clubhouse

参数与 `/api/account/clubhouse` 一致（`teamId` / `leagueId` / `eventId` / `gameMode`）。公开视图返回字段：`player`（含 `claimed` 与资料字段）、`teams`/`scope`/`events`/`gameModes`（个人信息与范围栏固定所需的元数据）、`publicModules`（按配置顺序排列的公开模块 key 数组）与 `evaluation`；`evaluation` 未公开时仅返回 `overall.score`/`overall.grade`（供球星卡展示，不含 `cards`/角色/权重），`evaluation` 公开时返回完整评价数据。`stats` 仅在 `performance` 或 `playerStats` 模块公开可见时下发；`performance`、`ranks`、`schedule`、`nextGame`、`recentGames` 仅在对应模块公开可见时下发；`config`、`moduleCatalog`、`milestoneCatalog` 仍不下发。链接可携带范围参数，公开页按该范围锁定展示。门户旧个人详情页（原 `/players/:id`）已移除，球队页/数据排行/自由球员/个人档案等入口直接指向 `/players/:id/clubhouse`（统一公开个人主页）。

### GET /api/player/{playerId}/clubhouse/milestones

按配置口径读取（已认领按主人 `user_id`、未认领按 `player_id`，无记录默认配置）：仅 `milestones` 模块为 `public` 时返回（结构同 `/api/account/clubhouse/milestones`），隐藏/仅自己可见返回 404。公开主页仅在 `publicModules` 包含 `milestones` 时调用。

### GET /api/player/{playerId}/clubhouse/sprays

配置口径同上：仅 `spray` 模块为 `public` 时返回，范围参数同聚合接口；结构同 `/api/account/clubhouse/sprays`；隐藏/仅自己可见返回 404。公开主页仅在 `publicModules` 包含 `spray` 时调用。

### GET /api/player/{playerId}/clubhouse/honors

仅 `honors` 模块为 `public` 时返回（默认公开）；隐藏/仅自己可见返回 404。不校验分享开关；球员不存在/已删除或跨租户返回 404。无范围参数，返回结构同 `/api/account/clubhouse/honors`（`PlayerHonorsDto`）；公开主页在存在荣誉时展示该模块。

### GET /api/player/{playerId}/clubhouse/player-stats

仅 `playerStats` 模块为 `public` 时返回（默认公开）；隐藏/仅自己可见返回 404。不校验分享开关；范围参数同聚合接口，结构同 `/api/account/clubhouse/player-stats`。

### GET /api/player/{playerId}/clubhouse/player-stats/drill-down/{domain}

仅 `playerStats` 模块为 `public` 时返回（默认公开）；隐藏/仅自己可见返回 404。参数与结构同 `/api/account/clubhouse/player-stats/drill-down/{domain}`。

## PUT /api/account/clubhouse/share

兼容保留：保存 `share.enabled` 开关，但个人主页已全面开放，**该开关不再控制公开可见性**，关闭也不会使公开链接失效。请求体：

```json
{ "enabled": true }
```

- `enabled` 必须为布尔值，否则 400。
- 支持可选查询参数 `playerId`（仅超管）：已认领球员写主人 `userId` 维度配置（本人可见），未认领球员写 `player_id` 维度配置。
- 返回规范化后的完整 `config`（含 `share.enabled`）。

## PUT /api/account/clubhouse/config

保存模块顺序、三态可见范围、桌面像素坐标与尺寸、表现图与队内排名选择；支持可选查询参数 `playerId`（仅超管），配置归属分流同 `PUT /api/account/clubhouse/share`。

请求体示例：

```json
{
  "version": 4,
  "layout": "v4-board",
  "modules": [
    { "key": "ranks", "enabled": true, "visibility": "private", "x": 0, "y": 0, "width": 1216, "height": 220 },
    { "key": "evaluation", "enabled": true, "visibility": "private", "x": 0, "y": 236, "width": 1216, "height": 700 },
    { "key": "honors", "enabled": true, "visibility": "public", "x": 0, "y": 952, "width": 1216, "height": 420 },
    { "key": "spray", "enabled": true, "visibility": "private", "x": 0, "y": 1388, "width": 1216, "height": 520 },
    { "key": "milestones", "enabled": true, "visibility": "private", "x": 0, "y": 1924, "width": 1216, "height": 500 },
    { "key": "performance", "enabled": true, "visibility": "private", "x": 0, "y": 2440, "width": 800, "height": 500 },
    { "key": "playerStats", "enabled": true, "visibility": "public", "x": 0, "y": 2956, "width": 1216, "height": 720 },
    { "key": "teams", "enabled": true, "visibility": "private", "x": 0, "y": 3692, "width": 400, "height": 300 },
    { "key": "schedule", "enabled": true, "visibility": "private", "x": 416, "y": 3692, "width": 800, "height": 560 },
    { "key": "recentGames", "enabled": true, "visibility": "private", "x": 0, "y": 4268, "width": 800, "height": 320 },
    { "key": "quickLinks", "enabled": true, "visibility": "private", "x": 816, "y": 4268, "width": 400, "height": 220 }
  ],
  "milestones": {
    "metricKeys": ["batting.h", "batting.rbi", "batting.sb", "batting.gp", "pitching.ip", "pitching.so"]
  },
  "performance": { "metricKey": "batting.avg", "viz": "line" },
  "ranks": [
    { "metricKey": "batting.avg" },
    { "metricKey": "batting.h" },
    { "metricKey": "batting.obp" },
    { "metricKey": "batting.rbi" }
  ],
  "share": { "enabled": false }
}
```

- 画布逻辑宽度 1216px，任意两个启用模块至少间隔 16px；坐标/尺寸均为整数像素。前端拖动吸附 8px。
- `modules` 数组顺序 = 手机/紧凑端顺序与布局设置抽屉顺序；桌面自由布局只看 `x/y/width/height`。
- 只接受白名单 key，且不能重复，否则返回 400。`visibility` 为 `hidden` / `private` / `public`（三态可见范围）；`enabled` 为兼容布尔字段，缺省视为 `true`，服务端输出时与 `visibility !== "hidden"` 保持一致；允许十一个模块全部隐藏（`visibility=hidden` 或旧 `enabled=false`）。
- 未携带 `visibility` 的旧请求按 `enabled` 与模块默认可见性归一化（`enabled=false` → `hidden`；否则 `honors`/`playerStats` 为 `public`、其余为 `private`）。`quickLinks` 不允许 `public`（返回 400）。
- `x` / `y`：整数，`x >= 0`、`y >= 0`、`x + width <= 1216`、`y <= 12000`；越界、负数、小数或字符串返回 400。
- `width`：整数，范围为该模块 `minWidth`–1216；`height`：整数，范围为该模块 `minHeight`–1600。默认/最小值见 `moduleCatalog` 的 `defaultWidth/defaultHeight/minWidth/minHeight`。
- 桌面高度是固定外框高度，内容超出时模块内部滚动；手机/紧凑端忽略几何按内容自适应。内容不自动撑高，避免与邻居重叠。
- 启用模块之间重叠（含不足 16px 间距）时，服务端按数组顺序把后出现模块下移到已占用区域底部（x=0），返回规范化后的配置；禁用模块保留几何但不参与检测。
- 缺失的模块会按默认顺序追加到所有模块底部，保证始终保存完整十一个模块（新追加模块 `visibility` 取模块默认值）。
- `milestones.metricKeys`：1–6 项、不可重复、只能使用里程碑白名单指标；缺失或空数组回退默认 6 项。
- `modules` 缺省时按默认模块保存，兼容旧客户端。
- 服务端统一输出 `version=4` / `layout=v4-board`；客户端传入的 `layout`/`version` 不作为可信输入。
- 几何仅影响 `>=1320px` 的桌面自由画布；`981–1319px` 使用双列流式，`<=980px` 单列，均忽略几何但保留配置。
- `performance.viz` 必须在指标的兼容列表内；安打构成只允许 `donut`，比率/计数指标允许 `kpi` / `line` / `bar`。
- `ranks` 必须恰好 4 个、不可重复，且只能使用 `rankable=true` 的指标。
- **队内排名不提供全垒打**；默认四格为打击率、安打、上垒率、打点。
- `share` 可选；缺省时服务端回读旧配置保留现状（旧前端保存布局不会静默关闭公开分享）。`share.enabled` 非布尔返回 400。恢复默认配置同样保留分享开关。

### 旧配置兼容

`version: 1` / `layout: v3-fixed`、`version: 2` 以及 `version: 3` / `layout: v3-modular` 的已存配置在读取时保留 `performance`、`ranks`、模块顺序、开关与可见性（旧配置无 `visibility` 时按 `enabled` 与模块默认值派生），把旧列宽/行高迁移为像素几何并按数组装箱，返回 v4；GET 不写库，下次保存时落库。旧列宽转像素为 `round(span * (1216 + 16) / 12) - 16`；旧高度 0 取目录默认高度，非 0 取 `rows * 10` 并收敛到最小/最大高度。

## POST /api/account/clubhouse/config/reset

恢复默认配置，返回默认 `config`；支持可选查询参数 `playerId`（仅超管），已认领球员保留其分享开关，未认领球员读写 `player_id` 维度配置。

## MY PAGE 个人自录记录

个人主场 MY PAGE（Issue #856）用于当前账号自己录入个人赛后数据，一行记录代表一场比赛。数据保存在独立表 `bs_clubhouse_my_page_record`（见 [个人主场自录记录实体(MyPageRecord)](../数据模型设计/核心业务实体/个人主场自录记录实体%28MyPageRecord%29.md)），与办赛方录入的官方比赛数据（`bs_game` / `bs_game_player_stat` / `official` 赛事）及 MY TEAM 私人赛事（`team_private`）完全隔离；不参与官方统计、数据排行、个人主场评价、赛事荣誉、公开主页，任何公开接口都不返回本表数据。

认证与前置条件同 `/api/account/clubhouse`：`Authorization: Bearer <token>`；当前账号必须已关联球员档案，否则 404「当前账号未关联球员档案」。以下端点不登记 `sys_api`：已登录用户可访问，匿名请求由过滤器返回 403。

### GET /api/account/clubhouse/my-page/records

返回当前账号全部未删除自录记录（按 `gameday` 倒序、`id` 倒序）及球员简要信息：

```json
{
  "code": 0,
  "data": {
    "player": { "id": 55, "name": "朱良富", "number": "27" },
    "records": [
      {
        "id": 1,
        "gameday": "2026-12-20",
        "opponent": "广州猎豹",
        "score": "8:5 胜",
        "remark": "发挥不错",
        "stats": { "pa": 4, "ab": 3, "h": 2, "doubles": 1, "ip": 5.1 },
        "createdAt": "2026-12-27T10:00:00",
        "updatedAt": "2026-12-27T10:00:00"
      }
    ]
  }
}
```

`player` 字段：`id` / `name` / `number`（可空）；`records[].stats` 始终包含完整白名单键（见下）。

### POST /api/account/clubhouse/my-page/records

请求体 `MyPageRecordSaveDTO`：`gameday`（必填，`YYYY-MM-DD`，缺失/格式/日期无效 400）、`opponent`（≤100 字）、`score`（≤50 字）、`remark`（≤500 字）、`stats`（对象，字段白名单见下）。空串文本归 `null`。返回创建后的记录（同 `records` 元素）。

### PUT /api/account/clubhouse/my-page/records/{id}

请求体同 POST；仅能更新本人租户本人未删除记录，否则 404「记录不存在」。返回更新后的记录。

### DELETE /api/account/clubhouse/my-page/records/{id}

软删除本人记录（写 `deleted_at` / `deleted_by`）；非本人或不存在 404「记录不存在」。返回 `Result.ok({})`。

### stats 字段白名单与归一

- 整数 0–999（非数字/负数/超范围 400；小数向下截断；布尔 true/false 视为 1/0；缺省或空串按 0；未知键忽略）：
  - 打者：`pa, ab, r, h, doubles, triples, hr, insideParkHr, gdp, sh, sf, rbi, bb, ibb, hbp, io, so, sb, cs`
  - 投手：`pitchR, er, pitchH, pitchDoubles, pitchTriples, pitchSo, pitchHr, pitchInsideParkHr, pitchSh, pitchSf, pitchBb, pitchIbb, pitchHbp, pitchIo, pickoffAttempts, wp, bk, go, fo, gs, w, l, sv, svo, hld, cg, pg, np, pitchPa, pitchBf, pitchAb`
  - 守备：`fieldingGs, po, a, e, dp, pb, catcherSb, catcherCs`
- 局数 0–99 一位小数：`ip`（投球局数）、`defInn`（守备局数）；服务端按棒球局数记法归一（出局换算）。
- 派生率值（AVG / OBP / SLG / OPS / ERA / WHIP / 守备率 / TC）不落库，仅前端按官方统计公式（`StatsService.formatBatting/formatPitching/formatFielding` 同口径）由自录数据实时计算展示。
- 不做跨字段棒球逻辑校验（填多少记多少）；仅校验类型、非负、上限、日期格式与文本长度。

## 错误约定

| 场景 | 返回 |
|---|---|
| 未登录/Token 无效（登录态接口） | 401 |
| 当前账号未关联球员档案 | 404（前端不弹警告，直接跳转 `/:tenantCode/region` 大区选择页） |
| 公开主页球员不存在、已删除或跨租户 | 404（统一文案，不区分原因；未认领与分享开关关闭不再返回 404） |
| 指标、图表、排名数量或重复项非法 | 400 |
| 未知或重复的模块 key、非布尔 enabled、非法 visibility、快捷入口设置 public | 400 |
| 模块坐标/尺寸越界、低于最小宽高、超过 1216×1600、负坐标或非整数 | 400 |
| 里程碑指标超过 6 项、非数组、未知或重复 | 400 |
| MY PAGE 比赛日期缺失/格式无效/日期无效 | 400 |
| MY PAGE 记录不存在/非本人记录 | 404（统一文案「记录不存在」） |
| MY PAGE stats 数值非数字/负数/超范围、文本超长 | 400 |
| 请求的代表球队/联盟/赛事不属于本人，或赛事不属于所选联盟 | 按约定回落到全部球队/联盟/当前联盟全部赛事，不返回越权数据 |

## 当前限制

- 不返回球探笔记（当前无可靠数据源），前端不展示，避免造假数据。
- 生涯里程碑时间线只能从系统记录的比赛开始，不能补齐系统外历史；全量日志只在独立里程碑接口按需读取，不分页；后续数据量大时可改为 SQL 窗口累计。
- 球队维度统计按 `bs_game_player_stat.team_id` 过滤；同一赛事代表多支球队时，「球队 + 赛事」只算该队，「全部球队 + 赛事」为该球员在该赛事的跨队合计，两者不相等。
- `events[]` 只包含当前运动类型下该球员有计入排行的比赛记录的赛事（含已归档的历史赛事）；仅确认报名、尚无出场的赛事不会出现在赛事下拉中。
- 总体评价按新口径：本人统计取当前范围比赛行并按场次权重 d^k 降权；对比基准为「租户 + 运动类型 + 联盟桶」季度快照，季度内不随其他球员比赛变化，季度校准日统一更新；评分依赖系统内已记录的比赛，系统外历史无法补齐。
- 投球卡仅在本人具备近期投手资格（最近 10 场≥2 场登板且≥3 局）时返回；否则不返回投球卡、不参与总体评分。角色判定与界面提示（「参考 wOBA」「参考 FIP」「未按守位分组」）详见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
- 评价算法假设联盟等强度、不设联盟强弱系数；规则差异按 per PA / per 9 局 / per 守备局归一化。wOBA 使用固定业余权重，FIP 常数由对应联盟桶加权投球池反推；两者均标注「参考」，不进入雷达轴。守备雷达与计分统一 5 轴（FPCT、TC/G、PO/G、A/G、RF/9），不含 DP/G；同守位组不足 5 人回退全体并标注「未按守位分组」。评分基准按季度快照冻结，季度内仅本人新比赛/修订重算本人评分，详见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
- 指标/目录标签目前为中文；多语言标签在后续统一。
- 自由画布只在 `>=1320px` 桌面视口生效；`981–1319px` 双列流式，`<=980px` 单列，均不提供编辑入口、选中框或手柄。
- 桌面布局编辑通过「编辑布局」按钮进入：单击模块选中，拖动模块主体移动，拖动八个手柄缩放；坐标吸附 8px，任意两个模块至少间隔 16px。候选位置重叠或越界时停在最近合法位置（选中框变红），松手保存最近合法位置。顶部吸顶栏显示选中模块与像素尺寸、重置尺寸、保存状态与完成；不提供手动宽高输入。
- 桌面高度是固定外框高度，内容超出时模块内部滚动；编辑时暂时禁用内部滚动。最小宽高由 `moduleCatalog` 提供，服务端只做范围校验。
- 除生涯里程碑外，隐藏模块只影响展示，驾驶舱仍返回其余数据；里程碑模块隐藏时前端不发起独立请求，也不读取全量生涯日志。
- 队内坐标模块在「全部球队」时不渲染，但配置中的开关、顺序与几何会保留；查看态会收起其占位以避免页面顶部空白，编辑态显示虚线占位并可拖动/缩放。数据设置抽屉仍显示该项并提示“仅在选择球队后显示”。
- `nextGame` / `schedule[]` 在每种范围内上限为 6 场；所选范围内第 7 场及以后的比赛不会返回。范围固定后不再混入其他赛事，前端按范围显示空态。
