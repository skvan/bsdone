# 个人驾驶舱 API

个人驾驶舱（V3 球星年鉴）的模块化数据接口。支持十一个业务模块的显示/隐藏、排序与桌面端宽高调整，以及「表现图」与「队内排名」的指标/图表选择。宽高在服务端白名单范围内校验；手机端忽略宽高，按单列展示。

数据范围默认是**全部球队 + 全部联盟 + 生涯**（当前运动类型下跨全部代表球队、全部赛事），可通过 `gameMode` / `teamId` / `leagueId` / `eventId` 切换到具体运动类型、球队、联盟或赛事。球队、联盟、赛事可组合取交集；选中联盟而未选具体赛事时，范围是该联盟在当前租户、当前运动类型下的全部赛事。

## 认证与前置条件

- 请求头：`Authorization: Bearer <token>`。
- 当前账号必须已认领球员档案（`bs_player.user_id = 当前用户`），否则返回 404。
- 门户会员默认角色可通过 `/account/*` 自助端点访问；不需要管理台菜单权限。

## GET /api/account/clubhouse

聚合驾驶舱数据。可选参数：

| 参数 | 类型 | 说明 |
|---|---|---|
| `teamId` | Long | 可选；代表球队。不传、非法、不属于本人，或在生效运动类型下既没有已确认赛事也没有本人比赛记录时按「全部球队」处理。 |
| `leagueId` | Long | 可选；联盟。不传、非法，或本人在该运动类型下没有该联盟赛事记录时按「全部联盟」处理。选中后数据范围展开为该联盟在当前租户、当前运动类型下的全部赛事（包含本人未参赛的赛事）。 |
| `eventId` | Long | 可选；赛事。不传、非法，或本人没有该赛事计入排行的比赛记录时按当前联盟全部赛事（未选联盟时为「生涯」）处理。 |
| `gameMode` | String | 可选；`BASEBALL` / `SOFTBALL`，忽略大小写与首尾空白，非法值忽略。优先级：请求参数 → 所选赛事的运动类型 → `BASEBALL`。 |

- 球队、联盟、赛事可组合：只传 `eventId` 时 `teamId` 仍为全部球队；选中联盟但未选具体赛事时，赛事下拉默认「本联盟全部赛事」。
- `eventId` 必须属于所选 `leagueId`；组合不一致时忽略赛事并保留联盟范围。
- 同一球员在同一赛事代表多支球队时，`events[]` 只出现一次，`teamIds` / `teamNames` 列出全部代表球队。

返回 `Result<Map>`，主要字段：

- `player`：档案安全视图（姓名、简称、英文名、昵称、背号、守位、头像、身高/体重、投打、出生日期/出生地、学历、选秀、首秀、简介、`claimed` 是否已认领等；不返回联系方式、userId、tenantId）。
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
- `config`：当前用户配置（version 4；`modules[]` 含 `x`/`y`/`width`/`height` 像素几何，默认见 PUT 示例；`share.enabled` 为公开主页开关，默认 `false`）。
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
- `evaluation`：总体评价数据，**本人统计与对比池都跟随当前球队/联盟/赛事范围**：对比池为当前租户、同一运动类型、当前有效赛事集合（选球队时再限制该球队）内的球员，每个分项取排行榜前 500 名（上限 500 人），不跨租户、不混棒球/垒球；无筛选时保持全租户生涯口径。本对象始终返回打击、守备两张卡与 `overall` 对象，投球卡仅在本人具备投手资格时返回。界面只展示评分、等级、原始指标值与简短口径提示；`axes[].percentile`、`reliability` / `confidenceLabel` 接口仍返回，但前端当前隐藏分位数字与可靠性/置信提示（预留后续 VIP/付费功能），完整公式见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
  - `available`：是否存在可用的总体评分（`overall.score != null`）。
  - `comparison`：比较范围说明；无筛选时为 `全租户生涯`，球队/联盟/赛事范围会按当前选择拼接（例如 `广州猎豹 · 花城联盟 · 全部赛事`）。
  - 对比范围口径：只选球队时，对比池为该球队有统计记录的全部球员、赛事为球队全部比赛；只选联盟时，本人只汇总其实际参加过的该联盟比赛，对比池为该联盟全部赛事中的所有参赛球员；只选赛事时，对比池为该赛事的所有参赛球员；多个条件同时选择时取交集。
  - `minSample`：对比池参考门槛 `{ batting: 10, pitching: 3, fielding: 6 }`，单位分别为 PA / IP / 守备局；仅用于筛选百分位对比池，不再作为出分门槛。
  - `cards[]`：顺序为 `batting`、`fielding`、`pitching`。前两张固定返回；**投球卡仅在本人具备投手资格时存在**（球员档案主要守位为 `P`，或生涯投球局数 ≥ 5.0 局），否则不出现该元素、不查询投球对比池、总体也不含投球权重。只要该分项有数据即 `available=true` 并出评分（低于原 10 PA / 3 IP / 6 局仍出分，由可靠性收缩；不再返回「样本不足」提示）；仅完全无数据时 `available=false`，仍返回完整卡片骨架：`axes: []`、`score: null`、`grade: null`、`sampleSize: 0`、`ownSample: 0`、`reliability: 0.0`，并以 `reason` 说明原因。
    - `domain`：`batting` / `fielding` / `pitching`。
    - `title` / `subtitle`：卡片标题与指标缩写。
    - `available`、`reason`：`available=false` 仅表示暂无该项数据（`暂无打击数据` / `暂无投球数据` / `暂无守备数据`），不再出现「样本不足」文案。
    - `score` / `grade`：分项评分（60–100 整数；调整分 `a` 经金字塔校准分段曲线换算，见算法文档 7.3）与等级（每 5 分一档：`S` 95–100、`A+` 90–94、`A` 85–89、`B+` 80–84、`B` 75–79、`C+` 70–74、`C` 65–69、`D` 60–64）。
    - `sampleSize`：**对比池人数**（参与百分位的球员数），不是本人样本量。
    - `ownSample` / `sampleUnit`：**本人样本量**与单位；打击为整数 PA，投球与守备为十进制局数（保留 1 位小数），单位分别为 `PA` / `IP` / `INN`。
    - `reliability` / `confidenceLabel`：0–1 可靠性系数（保留 2 位小数）与文案 `样本充足` / `参考值` / `样本不足`；接口字段保留，前端当前隐藏（预留后续 VIP/付费功能）。
    - `axes[]`：`key`、`label`、`abbr`、`value`（格式化后的原始值）、`percentile`（0–100 当前对比范围百分位；前端当前不展示该数字，雷达形状与强项/提升排序仍使用它，预留后续 VIP 功能）。并列取平均名次；单样本给 50；空池给 0。
    - `note`：口径提示。打击固定为 `参考 wOBA`，投球固定为 `参考 FIP`；守备仅在回退全体守备池时为 `未按守位分组`（`P` / `DH` 组当前必然回退）。
    - `meta`：打击 `{ woba }`（3 位小数）；投球 `{ fip, fipConstant }`（`fip` 与租户常数 `C` 均为 2 位小数）；守备无 `meta`。
  - 打击轴（6 轴，均越高越好）：`AVG`、`OBP`、`SLG`、`OPS`、`RBI`、`SB`；对比池参考门槛 10 PA，稳定门槛 50 PA。
  - 守备轴（6 轴，均越高越好）：`FPCT`、`TC/G`、`PO/G`、`A/G`、`DP/G`、`RF/9`；对比池参考门槛 6 守备局，稳定门槛 30 守备局。优先在同守位组（C / 1B / INF / OF / DH / P）内比较，组内有效球员不足 5 人时回退全体守备池并标注 `未按守位分组`；守备排行榜查询排除 `P` / `DH` / `PH`，因此 `P` / `DH` 组的池恒为空、当前必然回退。`IF`（内野）与 2B / 3B / SS 同归 `INF` 组。
  - 投球轴（6 轴）：`ERA`、`WHIP`、`K/9`、`BB/9`、`HR/9`、`IP`；`ERA` / `WHIP` / `BB/9` / `HR/9` 越低越好，服务端已反向换算百分位；`IP` 越高越好。对比池参考门槛 3 IP，稳定门槛 15 IP。`IP` 展示保留棒球记法（如 `5.2` 表示 5⅔ 局），百分位与阈值按十进制局数换算。
  - wOBA / FIP **只作为分项质量项**，不进入雷达轴：打击评分权重 wOBA 0.50 / OBP 0.20 / SLG 0.15 / RBI 0.10 / SB 0.05；投球评分权重 FIP 0.50 / K/9 0.20 / BB/9 0.15 / WHIP 0.15；守备六轴权重 FPCT 0.30 / TC/G 0.15 / PO/G 0.15 / A/G 0.15 / DP/G 0.10 / RF/9 0.15。
  - 算法细节（百分位、wOBA/FIP 公式、角色权重、收缩与等级）见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
  - `overall`：总体评分对象。
    - `score` / `grade`：按角色权重合并各分项**调整分**后经总体金字塔校准曲线换算的 60–100 整数与等级；无任何可用分项时为 `null`。
    - `reliability` / `confidenceLabel`：按分项权重加权的总体可靠性（保留 2 位小数）与文案；接口字段保留，前端当前隐藏（预留后续 VIP/付费功能）。
    - `role`：角色 `POSITION_PLAYER`（野手）/ `PITCHER`（投手）/ `TWO_WAY`（二刀流）。只有具备投手资格（主要守位 `P` 或生涯投球局数 ≥ 5.0）才可能是投手 / 二刀流；主要守位 `P` 需本人 PA ≥ 50、IP ≥ 15 才是二刀流，非 `P` 靠 5 局资格时打击可用且 PA ≥ 50 即为二刀流；其余按投手权重。不具备投手资格时固定 `POSITION_PLAYER`。
    - `weights`：实际参与评分的分项权重（已归一化，保留 3 位小数）。野手 0.55 / 0.45（打击/守备）；投手 0.70 / 0.15 / 0.15 或 0.80 / 0.20（无打击时）；二刀流 0.40 / 0.40 / 0.20（打击/投球/守备）。
    - `sampleSize`：对象 `{ batting, pitching, fielding }`，为各分项**本人样本量**（PA / IP / 守备局），用于前端展示「本人 PA · IP · 局」；投球、守备为未四舍五入的原始十进制局数，可能与卡片 `ownSample`（保留 1 位小数）不同。某分项无数据（`available=false`）时该字段固定为 `0`，不代表真实样本量。
- 生涯里程碑数据不在驾驶舱首屏返回；前端仅在里程碑模块启用时调用 `GET /api/account/clubhouse/milestones` 按需加载，字段见下文独立接口。
- 个人荣誉（`honors` 模块）不在首屏返回；前端在 `honors` 模块启用时调用 `GET /api/account/clubhouse/honors` 按需加载（公开主页固定只读展示时调用公开 honors 接口）；全租户生涯已结束赛事的最佳阵容入选与个人奖项，不随顶部范围筛选变化。
- 打击落点同样不在首屏返回；前端仅在 `spray` 模块启用时调用 `GET /api/account/clubhouse/sprays`（带当前 `teamId`/`leagueId`/`eventId`/`gameMode`）按需加载，模块隐藏时零请求。
- 数据统计（`playerStats` 模块）同样不在首屏返回；前端仅在模块启用时调用 `GET /api/account/clubhouse/player-stats`（带当前 `teamId`/`leagueId`/`eventId`/`gameMode`）按需加载，模块隐藏时零请求；指标钻取走 `GET /api/account/clubhouse/player-stats/drill-down/{domain}`。
- `nextGame` / `schedule[]`：当前球队/联盟/赛事范围内的未开赛或进行中比赛，按日期/时间升序，最多 6 场。
  - 选了球队只查该队；全部球队时查全部代表球队。
  - 选了联盟未选赛事时保留该联盟全部赛事；选了具体赛事只保留该赛事；逐场返回实际代表球队。
  - 赛事的运动类型必须与当前 `gameMode` 一致。
- `recentGames[]`：当前球队/联盟/赛事范围内最近 3 场个人比赛记录（先过滤再取 3 场），逐场返回实际代表球队；不受「仅计入排行的比赛」限制。

数据口径：

1. 范围解析：`teamId` 非法或不属于本人时回落全部球队；`leagueId` 非法或本人在该运动类型下没有该联盟赛事记录时回落全部联盟；`eventId` 非法、本人没有该赛事记录，或不属于所选联盟时，赛事范围回落为当前联盟全部赛事（未选联盟时回落生涯）。只选赛事不改变球队；选择球队时仅当当前赛事/联盟不在新范围才回落。球队与运动类型一致：生效运动类型下该球队既没有已确认赛事也没有本人比赛记录时，球队、联盟与赛事一起回落全部球队/全部联盟/生涯。
2. 运动类型：请求参数优先，其次所选赛事，最后默认棒球；非法值忽略，赛事未设置运动类型时按棒球处理。统计、赛事/联盟下拉、表现、战报、赛程均只取该运动类型的数据。
3. 顶部统计：按球队与有效赛事集合取数——全部球队 + 生涯为跨队跨赛事合计；选中联盟或具体赛事时，赛事范围展开为对应的赛事 ID 集合，再按球队（可选）过滤，本人统计仍只包含本人实际参加的比赛。不得用赛事总合计代替球队维度。
4. 队内排名：全部球队不计算；球队 + 生涯使用该队跨赛事榜单；球队 + 联盟/赛事使用该队在该赛事集合内的榜单。榜单不启用最低打席资格限制，按有统计记录的球员计算。
5. 表现图：先按范围过滤再取最近 30 场计入排行的比赛，剔除该指标无出场的场次后保留最近 12 场。
6. 最近战报：先按球队/联盟/赛事集合过滤，再取最近 3 场。
7. 赛程：取当前范围球队在当前有效赛事集合中的 `scheduled` / `live` 比赛，比赛日不早于今天，且赛事类型与 `gameMode` 一致；按日期/时间升序取前 6 场。
8. 投球指标仅在有投球局数时标记可用；打击指标仅在有打席/打数时可用。
9. 总体评价：本人统计和对比池都跟随当前球队/联盟/赛事范围；无筛选时为全租户生涯。对比池取当前租户、同一运动类型、当前有效赛事集合（选球队时限制该球队）的排行榜前 500 名（打击按 PA、投球按 IP、守备按守备局降序），再按对比池参考门槛（打击 10 PA、守备 6 局、投球 3 IP）过滤用于百分位；该门槛不再拦截出分，有数据即出分。稳定门槛分别为 50 PA、30 局、15 IP，未达稳定门槛时调整分向 50 收缩（`confidenceLabel=参考值`），前端不显示「样本不足」提示，也不展示可靠性数值与置信文案（字段保留，预留后续 VIP/付费功能）。投球卡只在本人具备投手资格（主要守位 `P` 或当前范围投球局数 ≥ 5.0；4.2 = 4⅔ 不足 5.0）时返回，否则不返回投球卡、不查投球池、总体不含投球权重。各轴百分位按池内名次计算，ERA/WHIP/BB/9/HR/9 等反向指标先取反；守备优先同守位组，组内不足 5 人回退全体（`P` / `DH` 必然回退）。各分项调整分经金字塔校准分段曲线换算为 60–100 展示分；总体按角色权重合并各分项调整分后再经 overall 校准曲线换算一次。校准阈值按「租户 + 运动类型 + 分项」存于 `sys_config.clubhouseScoreCalibration`，由季度任务自动重算（每日 03:30 Asia/Shanghai 检查当季是否已校准，目标金字塔占比 D 35% / C 24% / C+ 16% / B 11% / B+ 7% / A 4% / A+ 2% / S 1%），缺失/样本不足时使用默认阈值；等级仍每 5 分一档（S 为 95–100）。
11. 打击落点：按当前范围（球队/联盟/赛事集合、运动类型、仅计入排行的比赛）取 `bs_hit_spray` 记录；外野按落点相对本垒的极角分 7 条扇带，内野单列一区，详见独立接口。
10. 生涯里程碑：前端仅在 `milestones` 模块启用时按需请求独立接口；全租户生涯，跨全部赛事与代表球队；只汇总计入排行且赛事类型为 `official` 的比赛日志（`event_scope`，与生涯合计同口径；PR #812 评审 Major 1：私人比赛不计入公开生涯里程碑），且不按棒球/垒球模式过滤。累计与时间线使用同一份日志；时间线从系统记录的最早比赛开始，不能补齐系统外历史。
12. 数据统计：本人统计与范围解析同顶部范围（`teamId`/`leagueId`/`eventId`/`gameMode`）；生涯合计、按赛季与钻取仅汇总计入排行的比赛（`include_stats_in_ranking`）且仅正式赛事（`event_scope=official`，私人比赛不计入公开统计），范围比赛日志与旧个人详情页一致包含全部有统计行的比赛（先按球队/赛事集合过滤再取最近 30 场）。按赛季与钻取使用同一范围过滤（球队维度只统计该队，联盟/赛事展开为赛事集合）；钻取 `domain` 只接受 `batting` / `pitching` / `fielding`，指标名沿用 `/api/player/{id}/stats/drill-down/*` 的 `metric` 白名单。

## GET /api/account/clubhouse/milestones

按需加载全租户生涯里程碑。仅当前账号已认领球员档案、且前端启用里程碑模块时调用。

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

按需加载打击落点分区统计。仅当前账号已认领球员档案、且前端启用 `spray` 模块时调用；范围参数与驾驶舱一致（`teamId`、`leagueId`、`eventId`、`gameMode`）。

返回 `Result<Map>`：

- `scope`：本次口径，字段同驾驶舱 `scope`。
- `summary`：`{ balls, hits, games, groundRule }`——记录球数、安打数、涉及场次；`groundRule` 预留给场地规则安打结果码。
- `zones[]`：固定 8 项（`IF` + 7 条外野扇带），每项 `{ code, label, hits, balls }`。
- `types[]`：球种统计，固定 7 项（`ld` 平飞 / `fly` 飞球 / `g` 滚地 / `hg` 强袭滚地 / `b` 短打 / `pop` 内野高飞 / `other` 未知），取自 `bip_code` 的第二段，每项 `{ code, label, hits, balls }`。
- `points[]`：最多最近 600 个落点，`{ x, y, resultCode, zone, depth, bipCode, hit }`，坐标沿用录入页场地 viewBox `-300 -150 1080 780`（本垒约 `240,555`）。前端可在「热力图 / 落点动画」两种模式间切换，动画按 `bipCode` 球种弧线与时长播放，颜色与实时录入/回放同一套 `battedBallFlight` 参数。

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

按需加载当前账号关联球员的生涯个人荣誉（`honors` 模块启用时调用；需登录）。不接收范围参数，始终返回该球员在本租户所有已结束**正式赛事**（`event_scope=official`，私人赛事不参与）中最终生效的最佳阵容入选与个人奖项（系统推荐叠加人工调整），按赛事结束日期（回退开始日期）倒序、再按赛事 ID 倒序。返回 `Result<PlayerHonorsDto>`：

- `playerId`：球员 ID。
- `total` / `bestLineupCount` / `awardCount`：荣誉总数、最佳阵容入选次数、个人奖项获奖数。
- `items[]`：逐条荣誉：
  - `eventId` / `eventName` / `eventEndDate`（结束日期缺失时取开始日期，均无则 `null`）/ `leagueId` / `gameMode`（`BASEBALL` / `SOFTBALL`）。
  - `teamId` / `teamName`：球员在该赛事的归属队（人工行优先保存快照）。
  - `category`：`best_lineup`（入选最佳阵容）或 `award`（个人奖项）。
  - `awardType`：奖项类型 `MVP` / `BEST_PITCHER` / `GOLD_GLOVE` / `SILVER_SLUGGER`；`category=best_lineup` 时为 `null`。
  - `position`：守位代码；最佳阵容为入选守位，金手套/银棒奖为位置类奖项守位，MVP/最佳投手为空串。同一赛事可同时返回最佳阵容与多项个人奖项。

## GET /api/account/clubhouse/player-stats

按需加载当前范围的「数据统计」模块数据（`playerStats` 模块启用时调用）。参数为 `teamId` / `leagueId` / `eventId` / `gameMode`，范围解析与 `GET /api/account/clubhouse` 一致。返回 `Result<Map>`：

- `stats`：当前范围 `batting` / `pitching` / `fielding` 的生涯合计 Map（与驾驶舱聚合 `stats` 同构，字段同 `/api/player/{id}/stats`）。
- `bySeason[]`：当前范围按赛季/赛事分组的列表，结构与 `/api/player/{id}/stats/by-season` 一致（`eventId`、`eventName`、`season`、`teamNames`、`batting` / `pitching` / `fielding`）；`teamNames` 按所选球队过滤。
- `gameLog[]`：当前范围最近 30 场有统计行的比赛日志，结构与 `/api/player/{id}/stats/game-log` 一致（含 `batting` / `pitching` / `fielding` 分场数据）。

## GET /api/account/clubhouse/player-stats/drill-down/{domain}

指标按场钻取，范围参数同上，另需 `metric`（指标名，白名单同 `/api/player/{id}/stats/drill-down/*`）、`page`（默认 1）、`pageSize`（默认 20，上限 100）。`domain` 为 `batting` / `pitching` / `fielding`，其他值返回 400。返回 `Result<PageResult>`，条目字段与 `/api/player/{id}/stats/drill-down/*` 一致（`gameId`、`eventId`、`gameday`、`eventName`、`homeTeamId`、`awayTeamId`、`homeScore`、`awayScore`、`teamId`、`teamName`、`isHome`、`metricValue`）。

## 公开个人主页（免登录只读，全面开放）

公开主页按球员 ID 取数，不需要登录，**所有球员（含未认领）均对外公开**；仅球员不存在/已删除或请求租户与球员租户不一致时返回 404（统一文案，不区分原因，避免枚举）。非本人固定只读展示四块：球星卡（依赖 `evaluation.overall` 的评分/等级）、个人信息（`player` 资料字段）、个人荣誉（`honors` 接口，仅有荣誉时展示）与数据统计（`player-stats`）；聚合响应仍不下发其他模块数据与主人配置。响应统一带 `Cache-Control: no-store`。

### GET /api/player/{playerId}/clubhouse

参数与 `/api/account/clubhouse` 一致（`teamId` / `leagueId` / `eventId` / `gameMode`）。公开视图仅返回所需字段：`player`（含 `claimed` 与资料字段）、`teams`、`scope`、`events`、`gameModes`、`stats` 与 `evaluation.overall`（仅总览字段，不含 `cards`）；不下发 `config`、`moduleCatalog`、`milestoneCatalog`、`performance`、`ranks`、`schedule`、`nextGame`、`recentGames`。链接可携带范围参数，公开页按该范围锁定展示。门户旧个人详情页（原 `/players/:id`）已移除，球队页/数据排行/自由球员/个人档案等入口直接指向 `/players/:id/clubhouse`（统一公开个人主页）。

### GET /api/player/{playerId}/clubhouse/milestones

兼容保留：已认领球员按主人配置、未认领球员按默认配置，启用 `milestones` 模块时返回，结构同 `/api/account/clubhouse/milestones`；否则 404。公开主页当前不调用该接口。

### GET /api/player/{playerId}/clubhouse/sprays

兼容保留：配置口径同上，启用 `spray` 模块时返回，范围参数同聚合接口；结构同 `/api/account/clubhouse/sprays`；否则 404。公开主页当前不调用该接口。

### GET /api/player/{playerId}/clubhouse/honors

全面开放：任意球员（含未认领）均可读取，不校验分享开关或模块开关；仅球员不存在/已删除或跨租户时 404。无范围参数，返回结构同 `/api/account/clubhouse/honors`（`PlayerHonorsDto`）；公开主页在存在荣誉时展示该模块。

### GET /api/player/{playerId}/clubhouse/player-stats

全面开放：任意球员（含未认领）均可读取，不再校验分享开关或模块开关；范围参数同聚合接口，结构同 `/api/account/clubhouse/player-stats`。

### GET /api/player/{playerId}/clubhouse/player-stats/drill-down/{domain}

全面开放：任意球员（含未认领）均可读取，参数与结构同 `/api/account/clubhouse/player-stats/drill-down/{domain}`。

## PUT /api/account/clubhouse/share

兼容保留：保存 `share.enabled` 开关，但个人主页已全面开放，**该开关不再控制公开可见性**，关闭也不会使公开链接失效。请求体：

```json
{ "enabled": true }
```

- `enabled` 必须为布尔值，否则 400。
- 返回规范化后的完整 `config`（含 `share.enabled`）。

## PUT /api/account/clubhouse/config

保存模块顺序/开关、桌面像素坐标与尺寸、表现图与队内排名选择。

请求体示例：

```json
{
  "version": 4,
  "layout": "v4-board",
  "modules": [
    { "key": "ranks", "enabled": true, "x": 0, "y": 0, "width": 1216, "height": 220 },
    { "key": "evaluation", "enabled": true, "x": 0, "y": 236, "width": 1216, "height": 700 },
    { "key": "honors", "enabled": true, "x": 0, "y": 952, "width": 1216, "height": 420 },
    { "key": "spray", "enabled": true, "x": 0, "y": 1388, "width": 1216, "height": 520 },
    { "key": "milestones", "enabled": true, "x": 0, "y": 1924, "width": 1216, "height": 500 },
    { "key": "performance", "enabled": true, "x": 0, "y": 2440, "width": 800, "height": 500 },
    { "key": "playerStats", "enabled": true, "x": 0, "y": 2956, "width": 1216, "height": 720 },
    { "key": "teams", "enabled": true, "x": 0, "y": 3692, "width": 400, "height": 300 },
    { "key": "schedule", "enabled": true, "x": 416, "y": 3692, "width": 800, "height": 560 },
    { "key": "recentGames", "enabled": true, "x": 0, "y": 4268, "width": 800, "height": 320 },
    { "key": "quickLinks", "enabled": true, "x": 816, "y": 4268, "width": 400, "height": 220 }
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
- `modules` 数组顺序 = 手机/紧凑端顺序与设置抽屉顺序；桌面自由布局只看 `x/y/width/height`。
- 只接受白名单 key，且不能重复，否则返回 400。`enabled` 必须是布尔值；缺省视为 `true`。允许十一个模块全部关闭。
- `x` / `y`：整数，`x >= 0`、`y >= 0`、`x + width <= 1216`、`y <= 12000`；越界、负数、小数或字符串返回 400。
- `width`：整数，范围为该模块 `minWidth`–1216；`height`：整数，范围为该模块 `minHeight`–1600。默认/最小值见 `moduleCatalog` 的 `defaultWidth/defaultHeight/minWidth/minHeight`。
- 桌面高度是固定外框高度，内容超出时模块内部滚动；手机/紧凑端忽略几何按内容自适应。内容不自动撑高，避免与邻居重叠。
- 启用模块之间重叠（含不足 16px 间距）时，服务端按数组顺序把后出现模块下移到已占用区域底部（x=0），返回规范化后的配置；禁用模块保留几何但不参与检测。
- 缺失的模块会按默认顺序追加到所有模块底部，保证始终保存完整十一个模块。
- `milestones.metricKeys`：1–6 项、不可重复、只能使用里程碑白名单指标；缺失或空数组回退默认 6 项。
- `modules` 缺省时按默认模块保存，兼容旧客户端。
- 服务端统一输出 `version=4` / `layout=v4-board`；客户端传入的 `layout`/`version` 不作为可信输入。
- 几何仅影响 `>=1320px` 的桌面自由画布；`981–1319px` 使用双列流式，`<=980px` 单列，均忽略几何但保留配置。
- `performance.viz` 必须在指标的兼容列表内；安打构成只允许 `donut`，比率/计数指标允许 `kpi` / `line` / `bar`。
- `ranks` 必须恰好 4 个、不可重复，且只能使用 `rankable=true` 的指标。
- **队内排名不提供全垒打**；默认四格为打击率、安打、上垒率、打点。
- `share` 可选；缺省时服务端回读旧配置保留现状（旧前端保存布局不会静默关闭公开分享）。`share.enabled` 非布尔返回 400。恢复默认配置同样保留分享开关。

### 旧配置兼容

`version: 1` / `layout: v3-fixed`、`version: 2` 以及 `version: 3` / `layout: v3-modular` 的已存配置在读取时保留 `performance`、`ranks`、模块顺序与开关，把旧列宽/行高迁移为像素几何并按数组装箱，返回 v4；GET 不写库，下次保存时落库。旧列宽转像素为 `round(span * (1216 + 16) / 12) - 16`；旧高度 0 取目录默认高度，非 0 取 `rows * 10` 并收敛到最小/最大高度。

## POST /api/account/clubhouse/config/reset

恢复默认配置，返回默认 `config`。

## 错误约定

| 场景 | 返回 |
|---|---|
| 未登录/Token 无效（登录态接口） | 401 |
| 当前账号未关联球员档案 | 404（前端不弹警告，直接跳转 `/:tenantCode/region` 大区选择页） |
| 公开主页球员不存在、已删除或跨租户 | 404（统一文案，不区分原因；未认领与分享开关关闭不再返回 404） |
| 指标、图表、排名数量或重复项非法 | 400 |
| 未知或重复的模块 key、非布尔 enabled | 400 |
| 模块坐标/尺寸越界、低于最小宽高、超过 1216×1600、负坐标或非整数 | 400 |
| 里程碑指标超过 6 项、非数组、未知或重复 | 400 |
| 请求的代表球队/联盟/赛事不属于本人，或赛事不属于所选联盟 | 按约定回落到全部球队/联盟/当前联盟全部赛事，不返回越权数据 |

## 当前限制

- 不返回球探笔记（当前无可靠数据源），前端不展示，避免造假数据。
- 生涯里程碑时间线只能从系统记录的比赛开始，不能补齐系统外历史；全量日志只在独立里程碑接口按需读取，不分页；后续数据量大时可改为 SQL 窗口累计。
- 球队维度统计按 `bs_game_player_stat.team_id` 过滤；同一赛事代表多支球队时，「球队 + 赛事」只算该队，「全部球队 + 赛事」为该球员在该赛事的跨队合计，两者不相等。
- `events[]` 只包含当前运动类型下该球员有计入排行的比赛记录的赛事（含已归档的历史赛事）；仅确认报名、尚无出场的赛事不会出现在赛事下拉中。
- 总体评价/雷达的本人统计与对比池跟随当前球队/联盟/赛事范围，无筛选时为「全租户生涯」；每个分项对比池上限 500 人，超出部分不参与百分位。评分依赖系统内已记录的比赛，系统外历史无法补齐。
- 非投手（主要守位非 `P` 且生涯投球 < 5.0 局，如 4.2 = 4⅔ 局）不返回投球卡，也不参与总体评分；界面不展开 wOBA / FIP 等公式，只在卡片上保留「参考 wOBA」「参考 FIP」「未按守位分组」等简短提示，完整算法见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
- 评价算法无球场/联盟校正，wOBA 使用固定业余权重，FIP 常数为租户级近似值；两者均标注「参考」，且不进入雷达轴。`P` / `DH` 守备组当前必然回退到全体守备百分位并标注「未按守位分组」（守备排行榜排除 `P` / `DH` / `PH`）。评分实时计算、无缓存与历史快照，详见 [个人驾驶舱评价算法](../个人驾驶舱评价算法.md)。
- 指标/目录标签目前为中文；多语言标签在后续统一。
- 自由画布只在 `>=1320px` 桌面视口生效；`981–1319px` 双列流式，`<=980px` 单列，均不提供编辑入口、选中框或手柄。
- 桌面布局编辑通过「编辑布局」按钮进入：单击模块选中，拖动模块主体移动，拖动八个手柄缩放；坐标吸附 8px，任意两个模块至少间隔 16px。候选位置重叠或越界时停在最近合法位置（选中框变红），松手保存最近合法位置。顶部吸顶栏显示选中模块与像素尺寸、重置尺寸、保存状态与完成；不提供手动宽高输入。
- 桌面高度是固定外框高度，内容超出时模块内部滚动；编辑时暂时禁用内部滚动。最小宽高由 `moduleCatalog` 提供，服务端只做范围校验。
- 除生涯里程碑外，隐藏模块只影响展示，驾驶舱仍返回其余数据；里程碑模块隐藏时前端不发起独立请求，也不读取全量生涯日志。
- 队内坐标模块在「全部球队」时不渲染，但配置中的开关、顺序与几何会保留；查看态会收起其占位以避免页面顶部空白，编辑态显示虚线占位并可拖动/缩放。数据设置抽屉仍显示该项并提示“仅在选择球队后显示”。
- `nextGame` / `schedule[]` 在每种范围内上限为 6 场；所选范围内第 7 场及以后的比赛不会返回。范围固定后不再混入其他赛事，前端按范围显示空态。
