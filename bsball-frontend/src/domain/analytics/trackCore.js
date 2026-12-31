// 用户行为埋点核心逻辑（纯 JS + 依赖注入，便于 node --test 单测）
// 会话：sessionStorage 持久化 { sid, lastActiveAt, lastPageKey }，空闲 30 分钟轮换
// 事件：page_view（进入）/ page_leave（离开，含可见停留时长，上限 30 分钟）/ action（业务动作）
// 口径：docs/superpowers/specs/用户行为埋点统计-设计-2026-12-28.md §4
export const SESSION_IDLE_MS = 30 * 60 * 1000;
export const SESSION_STORAGE_KEY = 'bs-analytics-session-v1';
export const MAX_DURATION_MS = 30 * 60 * 1000;
export const MAX_BATCH = 20;
export const FLUSH_THRESHOLD = 10;

/**
 * 创建埋点核心。
 * @param {object} deps
 * @param {{getItem: Function, setItem: Function}} deps.storage 会话存储（sessionStorage 同形）
 * @param {() => number} deps.now 当前时间戳（毫秒）
 * @param {() => string} deps.newId 新会话 ID 生成器（≥8 位 [A-Za-z0-9_-]）
 * @param {(events: object[]) => void} deps.send 批量发送（fire-and-forget）
 * @param {(actionKey: string) => boolean} [deps.getAction] 动作是否在目录内
 */
export function createTrackCore({ storage, now, newId, send, getAction }) {
  let queue = [];
  let current = null; // { pageKey, featureKey, channel, visibleAccum, visibleSince, leaveSent }
  let sid = null;
  let lastActiveAt = 0;
  let lastPageKey = null;

  function persist() {
    try {
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ sid, lastActiveAt, lastPageKey }));
    } catch {
      // 存储不可用：仅内存会话
    }
  }

  function rotate(t) {
    sid = newId();
    lastActiveAt = t;
    lastPageKey = null;
    persist();
  }

  function loadOrRotate(t) {
    if (sid) {
      if (t - lastActiveAt > SESSION_IDLE_MS) rotate(t);
      return;
    }
    try {
      const raw = storage.getItem(SESSION_STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      if (
        saved &&
        typeof saved.sid === 'string' &&
        saved.sid.length >= 8 &&
        Number.isFinite(Number(saved.lastActiveAt)) &&
        t - Number(saved.lastActiveAt) <= SESSION_IDLE_MS
      ) {
        sid = saved.sid;
        lastActiveAt = Number(saved.lastActiveAt);
        lastPageKey = typeof saved.lastPageKey === 'string' ? saved.lastPageKey : null;
        return;
      }
    } catch {
      // 损坏的存储视为无会话
    }
    rotate(t);
  }

  function touch(t) {
    lastActiveAt = t;
    persist();
  }

  function flush() {
    while (queue.length) {
      const batch = queue.splice(0, MAX_BATCH);
      try {
        send(batch);
      } catch {
        // 上报失败静默丢弃，不重试
      }
    }
  }

  function enqueue(event) {
    queue.push(event);
    if (queue.length >= FLUSH_THRESHOLD) flush();
  }

  function accumulateVisible(t) {
    if (!current || current.visibleSince == null) return;
    const delta = Math.max(0, t - current.visibleSince);
    current.visibleAccum = Math.min(MAX_DURATION_MS, current.visibleAccum + delta);
    current.visibleSince = null;
  }

  function leaveCurrent(t, updateActivity = true) {
    if (!current || current.leaveSent) return;
    accumulateVisible(t);
    const page = current;
    page.leaveSent = true;
    enqueue({
      type: 'page_leave',
      sessionId: sid,
      pageKey: page.pageKey,
      featureKey: page.featureKey,
      channel: page.channel,
      durationMs: page.visibleAccum
    });
    if (updateActivity) touch(t);
  }

  function onPageEnter(page) {
    const t = now();
    // 进入前一页停留超过 30 分钟无事件：旧页离开归旧会话，新页进入轮换新会话（ref 清空）
    const idleBefore = sid != null && t - lastActiveAt > SESSION_IDLE_MS;
    if (idleBefore) {
      leaveCurrent(t, false);
      rotate(t);
    } else {
      leaveCurrent(t);
    }
    if (!page || !page.pageKey) {
      current = null;
      return;
    }
    if (!sid) loadOrRotate(t);
    const ref = lastPageKey;
    current = {
      pageKey: page.pageKey,
      featureKey: page.featureKey || null,
      channel: page.channel || 'portal',
      visibleAccum: 0,
      visibleSince: t,
      leaveSent: false
    };
    enqueue({
      type: 'page_view',
      sessionId: sid,
      pageKey: current.pageKey,
      featureKey: current.featureKey,
      channel: current.channel,
      pagePath: page.pagePath || null,
      refPageKey: ref || null
    });
    lastPageKey = current.pageKey;
    touch(t);
  }

  function onHidden() {
    if (!current) return;
    accumulateVisible(now());
    flush();
  }

  function onVisible() {
    if (!current || current.visibleSince != null) return;
    current.visibleSince = now();
  }

  function onPageHide() {
    leaveCurrent(now());
    flush();
  }

  function onPageShowPersisted() {
    if (!current) return;
    // 从 bfcache 恢复：不重发 page_view，重新开始计时，下一次离开补一条 page_leave
    current.leaveSent = false;
    current.visibleAccum = 0;
    current.visibleSince = now();
  }

  function trackAction(actionKey, props) {
    if (!current || !actionKey) return false;
    if (typeof getAction === 'function' && !getAction(actionKey)) return false;
    const t = now();
    loadOrRotate(t);
    const event = {
      type: 'action',
      sessionId: sid,
      pageKey: current.pageKey,
      featureKey: current.featureKey,
      channel: current.channel,
      actionKey
    };
    if (props && typeof props === 'object' && !Array.isArray(props)) event.props = props;
    enqueue(event);
    touch(t);
    return true;
  }

  return { onPageEnter, onHidden, onVisible, onPageHide, onPageShowPersisted, trackAction, flush };
}
