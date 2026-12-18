// 快速记录·文案构造（纯函数，零依赖）。
// 比赛日志跟随 LiveGame 既有口径输出简体中文（liveGameLogTexts.js 同风格）：
// 行主体「{姓名}: {文案}」、投球行「{投手}: {文案} (B-S)」。
// 界面按钮/标签文案不在此，走 i18n（locales/*.json 的 admin.quickRecord 节点）。

/** 方向九宫格可选值（守备位代码，与 liveGameLogTexts.POS_CN 同源） */
export const DIRECTIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

/** 方向代码 → 日志用方位名（resultText 里「到X」段） */
export const DIR_CN = {
  P: '投手', C: '捕手', '1B': '一垒手', '2B': '二垒手', '3B': '三垒手', SS: '游击',
  LF: '左外野', CF: '中外野', RF: '右外野'
};

/** 逐球文案（对齐 liveGameLogTexts.pitchText 的 PITCH_LABELS 口径） */
const PITCH_LABELS = {
  ball: '坏球',
  strike_called: '好球',
  strike_swing: '挥空',
  foul: '击出界外球',
  walk: '四坏保送',
  hit_by_pitch: '触身球',
  intentional_walk: '故意四坏保送',
  strikeout_called: '第三好球（判进）',
  strikeout_swing: '第三好球（挥空）'
};

/** 打席结果文案（resultText / eventLog 共用；HIT 段对齐 liveGameLogTexts.HIT_CN） */
export const RESULT_LABELS = {
  H1: '一垒安打', H2: '二垒安打', H3: '三垒安打', HR: '全垒打',
  G: '滚地球出局', F: '飞球出局', L: '平飞球出局',
  E: '失误上垒', SH: '牺牲触击 (SH)', SF: '高飞牺牲打 (SF)',
  FC: '野手选择 (FC)', DP: '双杀 (DP)', OTHER: '击出（其他）',
  BB: '四坏保送', HBP: '触身球', IBB: '故意四坏保送 (IBB)',
  K_SWING: '挥空三振 (K)', K_LOOKING: '目送三振 (ꓘ)'
};

/** 逐球行：{投手名}: {文案} (B-S) —— 例「钱乾: 坏球 (1-0)」 */
export function pitchLine({ pitcher, kind, balls = 0, strikes = 0 }) {
  const who = pitcher?.name ?? '投手';
  return `${who}: ${PITCH_LABELS[kind] ?? kind} (${balls}-${strikes})`;
}

/** 打席落定行：{打者名}: {结果}[到{方位}][ N分] */
export function resultText({ code, batter, direction = null, runs = 0 }) {
  const name = batter?.name ?? '击球员';
  const label = RESULT_LABELS[code] ?? code;
  const dir = direction && DIR_CN[direction] ? `到${DIR_CN[direction]}` : '';
  const hrSuffix = code === 'HR' && runs > 0 ? ` ${runs}分` : '';
  return `${name}: ${label}${dir}${hrSuffix}`;
}

/** 半局头（对齐 sysText inning_header）：--- 1局上 --- */
export function inningHeader({ inning, isTop }) {
  return `--- ${inning}局${isTop ? '上' : '下'} ---`;
}

/** 攻守交换行（对齐 sysText switch_sides） */
export function switchSides({ team, nextBatter }) {
  return `攻守交换，进攻方：${team ?? '客队'}，下一棒：${nextBatter ?? '—'}`;
}

/** 「下一棒」跳过打席 */
export function nextBatterLine({ batter, next }) {
  return `换下一棒：跳过 ${batter?.name ?? '—'}（本打席不记录）${next?.name ? `，下一棒 ${next.name}` : ''}`;
}

/** 结束比赛（对齐 sysText game_end） */
export function gameEndLine() {
  return '比赛已结束';
}

// ── 盗垒文案（T2；逐字对齐 liveGameLogTexts.js 权威）──────────

/** 垒位名（对齐 liveGameLogTexts.BASE_CN 中文口径；4=本垒供 CS 盗本垒行） */
const BASE_NAME = { 1: '一垒', 2: '二垒', 3: '三垒', 4: '本垒' };

/** 跑者标签：{姓名} (#N)（number 缺省时只留姓名；对齐 liveGameLogTexts.nameWithNumber） */
function runnerTag(runner) {
  const name = runner?.name ?? '跑者';
  return runner?.number != null && runner?.number !== '' ? `${name} (#${runner.number})` : name;
}

/** 盗垒成功行（对齐 liveGameLogTexts.stealSingleText：{跑者名}: 盗垒成功/盗本垒成功） */
export function stealLine({ name, home = false } = {}) {
  return `${name ?? '跑者'}: ${home ? '盗本垒成功' : '盗垒成功'}`;
}

/** 盗垒死行（对齐 liveGameLogTexts.caughtStealingText 中文格式＋appendOuts 累计附着） */
export function csLine({ fielderPos, runner, from, to, outsCum = 0, total = 0 } = {}) {
  const fromName = BASE_NAME[from] ?? '';
  const toName = BASE_NAME[to] ?? '';
  const head = `盗垒死（CS ${fielderPos ?? '捕手'}）：${fromName}跑者 ${runnerTag(runner)} 自${fromName}盗${toName}`;
  return outsCum > 0 ? `${head}，本棒次${outsCum}人出局，已累计${total}人出局` : head;
}

// ── 跑者移动文案（#803；值域对齐后端 runCause）──────────

/** 跑者移动原因 → 日志用原因名（OTHER=无归属的推进） */
export const MOVE_CAUSE_CN = {
  STOLEN_BASE: '盗垒',
  WILD_PITCH: '暴投',
  PASSED_BALL: '捕手漏接',
  ERROR: '失误',
  OTHER: '推进'
};

/** 跑者移动行：{跑者名}: 自X垒推进到Y垒（原因）/ 自X垒回本垒得分（原因）（to>=4 记本垒） */
export function runnerMoveLine({ name, from, to, cause } = {}) {
  const who = name ?? '跑者';
  const why = MOVE_CAUSE_CN[cause] ?? '推进';
  const fromName = BASE_NAME[Number(from)] ?? `${from}垒`;
  if (Number(to) >= 4) return `${who}: 自${fromName}回本垒得分（${why}）`;
  const toName = BASE_NAME[Number(to)] ?? `${to}垒`;
  return `${who}: 自${fromName}推进到${toName}（${why}）`;
}

/** 跑者回本垒得分 flush 独立 playEvent 的 resultText（完整版 MANUAL_RUN 兜底文案变体；
 * STOLEN_BASE/缺省保持盗本垒原文案，其余 cause 走通用得分文案） */
export function pendingStealRunText({ name, cause } = {}) {
  const who = name ?? '跑者';
  if (!cause || cause === 'STOLEN_BASE') return `${who}: 盗本垒得分（保存前补记自责分）`;
  return `${who}: ${MOVE_CAUSE_CN[cause] ?? '推进'}回本垒得分（保存前补记）`;
}

// ── 换人文案（T3；对齐完整版 liveSubstitutionMode.summarizeTeamDiff 权威）──

/** 换人日志行：`【队名】第N棒 姓名(守位) → 姓名(守位)`（守位缺省渲染「-」，与 summarizeTeamDiff 同口径） */
export function subLine({ team, slot, out, in: subIn } = {}) {
  const prefix = team ? `【${team}】` : '';
  const outTag = `${out?.name ?? '空位'}(${out?.position || '-'})`;
  const inTag = `${subIn?.name ?? '空位'}(${subIn?.position || '-'})`;
  return `${prefix}第${slot ?? '-'}棒 ${outTag} → ${inTag}`;
}

/** 云端快照还原行（restore 后写进日志，标出现场来源） */
export function snapshotRestoredLine() {
  return '已从云端快照恢复现场';
}
