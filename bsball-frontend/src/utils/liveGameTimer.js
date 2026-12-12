// 实时录入比赛计时器（Issue #762）——纯函数状态机，便于 node --test 直测。
//
// 状态：idle（未开始）/ running（计时中）/ paused（已暂停）。
// 计时口径：
//   running：elapsedMs 为「本次继续前已累计」的毫秒，resumedAt 为本次继续的时刻；
//            当前总用时 = elapsedMs + (now - resumedAt)。
//   paused ：elapsedMs 为总用时，resumedAt 为 null。
//   idle   ：elapsedMs=0。
// 该状态随实时快照入库，仅实时录入使用，不进入赛果详情/统计。

export const LIVE_TIMER_IDLE = 'idle';
export const LIVE_TIMER_RUNNING = 'running';
export const LIVE_TIMER_PAUSED = 'paused';

const VALID_STATUSES = new Set([LIVE_TIMER_IDLE, LIVE_TIMER_RUNNING, LIVE_TIMER_PAUSED]);

function safeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

/** 新建未开始状态。 */
export function createLiveTimerState() {
  return { status: LIVE_TIMER_IDLE, elapsedMs: 0, resumedAt: null };
}

/** 从 idle 开始；非 idle 原样返回。 */
export function startLiveTimer(state, now = Date.now()) {
  if (!state || state.status !== LIVE_TIMER_IDLE) return state ?? createLiveTimerState();
  return { status: LIVE_TIMER_RUNNING, elapsedMs: 0, resumedAt: safeNumber(now) };
}

/** running → paused：把当前一段计入 elapsedMs。 */
export function pauseLiveTimer(state, now = Date.now()) {
  if (!state || state.status !== LIVE_TIMER_RUNNING) return state ?? createLiveTimerState();
  const resumedAt = safeNumber(state.resumedAt);
  const segment = resumedAt > 0 ? Math.max(0, safeNumber(now) - resumedAt) : 0;
  return { status: LIVE_TIMER_PAUSED, elapsedMs: safeNumber(state.elapsedMs) + segment, resumedAt: null };
}

/** paused → running：保留已累计。 */
export function resumeLiveTimer(state, now = Date.now()) {
  if (!state || state.status !== LIVE_TIMER_PAUSED) return state ?? createLiveTimerState();
  return { status: LIVE_TIMER_RUNNING, elapsedMs: safeNumber(state.elapsedMs), resumedAt: safeNumber(now) };
}

/** 单按钮循环：idle→开始、running→暂停、paused→继续。 */
export function toggleLiveTimer(state, now = Date.now()) {
  if (!state || state.status === LIVE_TIMER_IDLE) return startLiveTimer(state, now);
  if (state.status === LIVE_TIMER_RUNNING) return pauseLiveTimer(state, now);
  if (state.status === LIVE_TIMER_PAUSED) return resumeLiveTimer(state, now);
  return state ?? createLiveTimerState();
}

/** 当前累计用时（毫秒）。 */
export function elapsedLiveTimerMs(state, now = Date.now()) {
  if (!state) return 0;
  const base = safeNumber(state.elapsedMs);
  if (state.status !== LIVE_TIMER_RUNNING) return base;
  const resumedAt = safeNumber(state.resumedAt);
  if (resumedAt <= 0) return base;
  return base + Math.max(0, safeNumber(now) - resumedAt);
}

/** HH:MM:SS（小时可超过两位，秒级向下取整）。 */
export function formatLiveTimer(ms) {
  const totalSeconds = Math.max(0, Math.floor(safeNumber(ms) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

/** 归一化：合法状态保留；running 缺有效 resumedAt 时降级 paused；脏值回退 idle。 */
function normalizeTimerState(raw) {
  if (!raw || typeof raw !== 'object' || !VALID_STATUSES.has(raw.status)) {
    return createLiveTimerState();
  }
  const elapsedMs = safeNumber(raw.elapsedMs);
  if (raw.status === LIVE_TIMER_RUNNING) {
    const resumedAt = safeNumber(raw.resumedAt);
    if (resumedAt > 0) return { status: LIVE_TIMER_RUNNING, elapsedMs, resumedAt };
    return { status: LIVE_TIMER_PAUSED, elapsedMs, resumedAt: null };
  }
  return { status: raw.status, elapsedMs, resumedAt: null };
}

/** 序列化进实时快照：保持 running 的 resumedAt，恢复后可按真实时钟继续。 */
export function serializeLiveTimer(state) {
  return normalizeTimerState(state);
}

/** 从快照恢复；兼容旧快照（无 timer 字段 → idle）与脏值。 */
export function restoreLiveTimer(raw) {
  return normalizeTimerState(raw);
}

/* ---------------- 同浏览器离场兜底（非数据库；仅防标签页关闭丢暂停态） ---------------- */

/** 写入浏览器本地备份；storage 传入 localStorage 便于测试替身。 */
export function writeLiveTimerBackup(storage, key, state, now = Date.now()) {
  try {
    storage.setItem(key, JSON.stringify({ v: 1, savedAt: safeNumber(now), timer: serializeLiveTimer(state) }));
  } catch {
    // 隐私模式/配额满：忽略，快照仍是主存储
  }
}

/** 读取备份：{ savedAt, timer } 或 null。 */
export function readLiveTimerBackup(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1) return null;
    const savedAt = safeNumber(parsed.savedAt);
    if (savedAt <= 0) return null;
    return { savedAt, timer: restoreLiveTimer(parsed.timer) };
  } catch {
    return null;
  }
}

/** 清除备份（比赛重置/换场时）。 */
export function clearLiveTimerBackup(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}
