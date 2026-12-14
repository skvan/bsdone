// 快速记录·离线暂存队列（#770 task5）。
// 职责：录制期间网络失败时把 save-live / live-snapshot / earned-runs-reconstruct 三类写请求
// 暂存到本地（IndexedDB，缺失时降级 localStorage），恢复联网后按序重放。
//
// ═══ 设计约定 ═══
// 1) 零依赖纯模块：不 import 任何 API/框架文件 —— 请求发送器由 request.js 注入
//    （setOfflineRequestSender，复用同一 request 封装：自动带 Authorization / X-Tenant-Code /
//    X-UI-Locale / X-Scope-Context，token 在 localStorage 离线可读），存储适配器可注入
//    （冒烟测试用 createMemoryStorage()），因此本文件可在 node 下直接验证。
// 2) 暂存语义：
//    · save-live / live-snapshot：全量 payload —— 合并保留最新一筆（离线期间持续覆盖同键记录）
//    · earned-runs/reconstruct：半局定案证据，不可合并 —— 逐笔追加（playId 幂等保证重放安全，
//      重放按入队序 = 半局定案顺序）
// 3) 重放顺序：reconstruct（按序）→ save-live（最新）→ live-snapshot（最新）；
//    逐条成功即从队列删除；遇失败（网络再断或 409）立即停止，未成功项全部保留；
//    409 通过 onConflict 回调上报（带 messageKey/apiCode/记录摘要），由页面弹冲突面板人工裁决。
// 4) 重放中（isReplaying）request.js 的拦截不再入队 —— 否则重放失败会把同一条记录再写一遍。
// 5) 绝不缓存任何 API 响应：本期只做请求侧暂存，SW/PWA 是二期。
//
// 存储标识（自定）：IndexedDB 库 bs-ball-qr-offline / 版本 1 / store requests（keyPath id）；
// localStorage 降级键 bs-ball-qr-offline-queue-v1（整队 JSON 快照，读写即持久化）。

// 端点键：与白名单一一对应；merged=true 的键在队列里只保留最新一筆
export const OFFLINE_ENDPOINT_KEYS = Object.freeze({
  SAVE_LIVE: 'save-live',
  SNAPSHOT: 'live-snapshot',
  RECONSTRUCT: 'earned-runs/reconstruct'
});

const MERGED_KEYS = new Set([OFFLINE_ENDPOINT_KEYS.SAVE_LIVE, OFFLINE_ENDPOINT_KEYS.SNAPSHOT]);
const KNOWN_KEYS = new Set(Object.values(OFFLINE_ENDPOINT_KEYS));

// 重放顺序权重：半局定案证据最先（比分/统计依赖它的自责分结论），save-live 次之，快照收尾
const REPLAY_RANK = {
  [OFFLINE_ENDPOINT_KEYS.RECONSTRUCT]: 0,
  [OFFLINE_ENDPOINT_KEYS.SAVE_LIVE]: 1,
  [OFFLINE_ENDPOINT_KEYS.SNAPSHOT]: 2
};

// 409 冲突的 messageKey（与 persistence.js 口径一致；i18n 文案在语言包）
export const CONFLICT_MESSAGE_KEYS = Object.freeze({
  [OFFLINE_ENDPOINT_KEYS.SAVE_LIVE]: 'admin.quickRecord.saveConflict',
  [OFFLINE_ENDPOINT_KEYS.SNAPSHOT]: 'admin.quickRecord.saveConflict',
  [OFFLINE_ENDPOINT_KEYS.RECONSTRUCT]: 'admin.quickRecord.erReconstructFailed'
});

// ── 白名单：方法+路径尾段精确匹配（防误伤 GET live-snapshot 读取等） ──
const ENDPOINT_MATCHERS = [
  { key: OFFLINE_ENDPOINT_KEYS.SAVE_LIVE, method: 'POST', pattern: /\/save-live$/ },
  { key: OFFLINE_ENDPOINT_KEYS.SNAPSHOT, method: 'POST', pattern: /\/live-snapshot$/ },
  { key: OFFLINE_ENDPOINT_KEYS.RECONSTRUCT, method: 'POST', pattern: /\/earned-runs\/reconstruct$/ }
];

/** 命中离线暂存白名单返回端点键，否则 null（调用方按原语义抛网络错误） */
export function matchOfflineEndpoint(url, method) {
  if (String(method || 'GET').toUpperCase() !== 'POST') return null;
  const path = String(url || '').split('?')[0];
  for (const it of ENDPOINT_MATCHERS) {
    if (it.pattern.test(path)) return it.key;
  }
  return null;
}

// W1①：从请求 URL 提取比赛 id（/game/{id}/ 段）——佇列记录与 merged 合并键都带 gameId，
// 避免跨比赛 save-live/live-snapshot 暂存互相覆盖、放棄本地誤清他场。
export function gameIdFromUrl(url) {
  const m = /\/game\/(\d+)\//.exec(String(url || '').split('?')[0]);
  return m ? Number(m[1]) : null;
}

// 來源標記：入队时的页面来源（不参与合并键，仅供日志/冲突面板排查）
function detectSource() {
  try {
    const p = String(globalThis.location?.pathname ?? '');
    if (p.includes('/quick')) return 'quick-record';
    if (p.includes('/lineup')) return 'lineup';
    if (p.includes('/live')) return 'live-game';
  } catch {
    // 非浏览器环境
  }
  return 'unknown';
}

// ── 存储适配器（接口：getAll/put/delete/clear/deleteMatching，全异步） ───────────

// 冒烟测试用：内存替身
export function createMemoryStorage() {
  const map = new Map();
  return {
    kind: 'memory',
    async getAll() { return [...map.values()]; },
    async put(record) { map.set(record.id, record); },
    async delete(id) { map.delete(id); },
    async clear() { map.clear(); },
    async deleteMatching(predicate) {
      let removed = 0;
      for (const [id, record] of [...map.entries()]) {
        if (predicate(record)) { map.delete(id); removed += 1; }
      }
      return removed;
    }
  };
}

// IndexedDB 适配器：惰性 open，open/首次事务失败由 auto 适配器降级 localStorage
function createIdbStorage() {
  const DB_NAME = 'bs-ball-qr-offline';
  const DB_VERSION = 1;
  const STORE_NAME = 'requests';

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('indexedDB open failed'));
      req.onblocked = () => reject(new Error('indexedDB blocked'));
    });
  }

  async function withStore(mode, fn) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const st = tx.objectStore(STORE_NAME);
        let result;
        const out = fn(st, (v) => { result = v; });
        tx.oncomplete = () => resolve(result === undefined ? undefined : result);
        tx.onerror = () => reject(tx.error || new Error('indexedDB tx failed'));
        tx.onabort = () => reject(tx.error || new Error('indexedDB tx aborted'));
        void out;
      });
    } finally {
      db.close();
    }
  }

  return {
    kind: 'indexeddb',
    // 就绪探测（open + 一次只读事务）：auto 适配器用它决定是否降级
    async ready() {
      await withStore('readonly', () => undefined);
      return true;
    },
    async getAll() {
      return withStore('readonly', (st, set) => {
        const req = st.getAll();
        req.onsuccess = () => set(req.result ?? []);
      });
    },
    async put(record) {
      await withStore('readwrite', (st) => { st.put(record); });
    },
    async delete(id) {
      await withStore('readwrite', (st) => { st.delete(id); });
    },
    async clear() {
      await withStore('readwrite', (st) => { st.clear(); });
    },
    // #770 收尾（复验缺陷）：单次 readwrite 事务内完成 getAll→筛选→逐条 delete——
    // 事务 complete 即全部持久化；调用方（clear/discardMerged）await 返回值后才
    // 允许 reload/关页，避免杀掉删除事务导致已清除暂存“复活”。
    async deleteMatching(predicate) {
      return withStore('readwrite', (st, set) => {
        const req = st.getAll();
        req.onsuccess = () => {
          const victims = (req.result ?? []).filter(predicate);
          for (const r of victims) st.delete(r.id);
          set(victims.length);
        };
      });
    }
  };
}

// localStorage 降级适配器：整队 JSON 快照（浏览器缺 IndexedDB / 私密模式 open 失败时）
function createLsStorage() {
  const LS_KEY = 'bs-ball-qr-offline-queue-v1';
  const readAll = () => {
    try {
      const raw = globalThis.localStorage?.getItem(LS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };
  const writeAll = (arr) => {
    globalThis.localStorage?.setItem(LS_KEY, JSON.stringify(arr));
  };
  return {
    kind: 'localstorage',
    async ready() { return true; },
    async getAll() { return readAll(); },
    async put(record) {
      const arr = readAll().filter((r) => r.id !== record.id);
      arr.push(record);
      writeAll(arr);
    },
    async delete(id) { writeAll(readAll().filter((r) => r.id !== id)); },
    async clear() { writeAll([]); },
    // #770 收尾：localStorage 路径写入即持久化（writeAll 原子覆盖整队快照），同步返回
    async deleteMatching(predicate) {
      const arr = readAll();
      const kept = arr.filter((r) => !predicate(r));
      writeAll(kept);
      return arr.length - kept.length;
    }
  };
}

// 默认存储：有 indexedDB 就先探测可用性，失败自动降级 localStorage（各方法均惰性解析）
function createAutoStorage() {
  let chosen = null;
  let choosing = null;
  function resolve() {
    if (chosen) return Promise.resolve(chosen);
    if (!choosing) {
      choosing = (async () => {
        if (typeof indexedDB !== 'undefined' && indexedDB) {
          try {
            const s = createIdbStorage();
            await s.ready();
            chosen = s;
            return s;
          } catch {
            // open 失败（隐私模式/配额等）→ 降级
          }
        }
        chosen = createLsStorage();
        return chosen;
      })();
    }
    return choosing;
  }
  const wrap = (name) => (...args) => resolve().then((s) => s[name](...args));
  return {
    kind: 'auto',
    ready: () => resolve().then((s) => s.kind),
    getAll: wrap('getAll'),
    put: wrap('put'),
    delete: wrap('delete'),
    clear: wrap('clear'),
    deleteMatching: wrap('deleteMatching')
  };
}

// ── 队列核心 ────────────────────────────────────────────────

/**
 * 创建离线暂存队列实例。
 * @param {{storage?: object, sender?: (url: string, options: object) => Promise<any>}} options
 *   storage：存储适配器（默认 IndexedDB→localStorage 自动降级）；sender：重放发送器（request.js 注入 request 封装）
 */
export function createOfflineQueue({ storage, sender } = {}) {
  const store = storage || createAutoStorage();
  let senderRef = typeof sender === 'function' ? sender : null;
  let seqCounter = 0;           // 单调递增序号：重放顺序与合并覆盖的依据（从存量记录续接）
  let seqInit = null;
  let replaying = false;
  let lastPendingCount = 0;
  const listeners = new Set();
  // W3：重放成功鉤子（persistence.js 据此推进 lastPushedPlayEventCounts 基线，
  // 否则重放后的撤销触发假 shrink 409 且无裁決入口）
  const successListeners = new Set();

  function notifySuccess(item) {
    for (const fn of successListeners) {
      try { fn(item); } catch { /* 鉤子异常不影响重放循环 */ }
    }
  }

  function notify(pendingCount = lastPendingCount) {
    lastPendingCount = pendingCount;
    const state = { pending: pendingCount, replaying };
    for (const fn of listeners) {
      try { fn(state); } catch { /* 监听器异常不影响队列 */ }
    }
  }

  async function countPending() {
    const all = await store.getAll();
    return all.length;
  }

  async function ensureSeq() {
    if (!seqInit) {
      seqInit = (async () => {
        try {
          const all = await store.getAll();
          seqCounter = all.reduce((m, r) => Math.max(m, Number(r?.seq) || 0), 0);
        } catch {
          seqCounter = 0;
        }
      })();
    }
    await seqInit;
  }

  function buildRecord(endpointKey, url, payload, seq) {
    const merged = MERGED_KEYS.has(endpointKey);
    const gameId = gameIdFromUrl(url);
    return {
      // W1①：merged 类按「端点+比赛」合并（跨比赛不再互相覆盖）；reconstruct 逐笔追加
      id: merged ? `${endpointKey}:${gameId ?? 'unknown'}` : `${endpointKey}:${seq}`,
      endpointKey,
      gameId,
      source: detectSource(),
      url: String(url || ''),
      method: 'POST',
      payload: payload === undefined ? null : payload,
      timestamp: Date.now(),
      seq
    };
  }

  /** 暂存一筆。save-live/live-snapshot 按键覆盖（合并保留最新），reconstruct 追加。 */
  async function enqueue(endpointKey, url, payload) {
    if (!KNOWN_KEYS.has(endpointKey)) {
      throw new Error(`offlineQueue.enqueue: unknown endpointKey "${endpointKey}"`);
    }
    await ensureSeq();
    const seq = ++seqCounter;
    const record = buildRecord(endpointKey, url, payload, seq);
    await store.put(record);
    notify(await countPending());
    return { queued: true, id: record.id, endpointKey, pendingCount: lastPendingCount };
  }

  /**
   * request.js 拦截入口：网络失败时调用。命中白名单（POST + 路径尾段）即入队并返回
   * {queued:true,...}；未命中或入队本身失败返回 null（调用方按原语义抛网络错误）。
   * body 为请求侧原始 JSON 字符串，解析后落库（保证 JSON 往返无损）。
   * 重放期间（replayAll/replayOne 走的就是这条 request 链路）不入队：
   * 否则重放失败会把同一条记录再写一遍；保持原错误让重放循环记失败并保留队列。
   */
  async function maybeEnqueue(url, method, bodyString) {
    if (replaying) return null;
    const endpointKey = matchOfflineEndpoint(url, method);
    if (!endpointKey) return null;
    let payload = null;
    if (bodyString) {
      try {
        payload = JSON.parse(bodyString);
      } catch {
        payload = { __rawBody: String(bodyString) };
      }
    }
    try {
      return await enqueue(endpointKey, url, payload);
    } catch {
      return null;
    }
  }

  /** 待重放记录（重放顺序：reconstruct 按半局序 → save-live 最新 → live-snapshot 最新） */
  async function getPending() {
    const all = await store.getAll();
    return all.sort(
      (a, b) =>
        ((REPLAY_RANK[a.endpointKey] ?? 9) - (REPLAY_RANK[b.endpointKey] ?? 9)) ||
        ((Number(a.seq) || 0) - (Number(b.seq) || 0))
    );
  }

  function requireSender() {
    if (typeof senderRef !== 'function') {
      throw new Error('offlineQueue: request sender not wired (request.js 注入缺失)');
    }
    return senderRef;
  }

  // ── W1③：重放前守门 ────────────────────────────────
  // merged 类发送前先 GET 该场比赛的服务器现值快照比对：服务器 savedAt 更晚或
  // 逐棒事件更多 ⇒ 本地暂存是旧 payload，重放只会覆盖服务器新数据，弃掉该笔（记 log）。
  async function serverSnapshotOf(gameId, send) {
    const gid = Number(gameId);
    if (!Number.isFinite(gid) || gid <= 0) return null;
    try {
      const res = await send(`/api/game/${gid}/live-snapshot?_t=${Date.now()}`, { method: 'GET' });
      const data = res?.data;
      const raw = typeof data === 'string' ? data : (data?.snapshotJson ?? data ?? null);
      const snap = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return snap && typeof snap === 'object' ? snap : null;
    } catch {
      // 取不到现值（网络仍不稳/权限）不拦截：按原语义尝试发送，失败仍会保留队列
      return null;
    }
  }

  function isStaleAgainstServer(item, server) {
    if (!server) return false;
    const serverSavedAt = Number(server.savedAt) || 0;
    const payload = item.payload ?? {};
    // 快照 payload 自带 savedAt；save-live DTO 没有，用入队时间当同钟参考
    const localSavedAt = Number(payload.savedAt) || Number(item.timestamp) || 0;
    if (serverSavedAt > localSavedAt) return true;
    // 事件数守门只对带 playEvents 的快照 payload 有意义（save-live DTO 无该键）
    if (Array.isArray(payload.playEvents)
      && Array.isArray(server.playEvents)
      && server.playEvents.length > payload.playEvents.length) return true;
    return false;
  }

  function conflictOf(item, error) {
    return {
      record: item,
      endpointKey: item.endpointKey,
      apiCode: Number(error?.apiCode) || 409,
      messageKey: CONFLICT_MESSAGE_KEYS[item.endpointKey] ?? 'admin.quickRecord.saveConflict',
      serverMessage: error?.message ?? ''
    };
  }

  /**
   * 全量重放：按 getPending() 顺序逐条发送；成功即删；失败（网络/409）立即停止并保留其余。
   * merged 类发送前先与服务器现值比对（W1③），旧 payload 弃掉不重放。
   * @returns {{ok:boolean, succeeded:number, discarded:number, failed?:object, conflict?:object, skipped?:boolean}}
   */
  async function replayAll(opts = {}) {
    if (replaying) return { ok: false, skipped: true, reason: 'already-replaying', succeeded: 0, discarded: 0 };
    replaying = true;
    notify();
    try {
      const send = requireSender();
      const items = await getPending();
      let succeeded = 0;
      let discarded = 0;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        // W1③：merged 类（save-live/live-snapshot）先比对服务器现值，旧 payload 弃掉防覆盖新数据
        if (MERGED_KEYS.has(item.endpointKey)) {
          const server = await serverSnapshotOf(item.gameId, send);
          if (isStaleAgainstServer(item, server)) {
            await store.delete(item.id);
            discarded += 1;
            console.warn(`[offlineQueue] discard stale ${item.endpointKey} (gameId=${item.gameId ?? 'unknown'}, source=${item.source ?? 'unknown'}): server snapshot is newer`);
            notify(items.length - succeeded - discarded);
            continue;
          }
        }
        try {
          opts.onProgress?.({ item, index: i, total: items.length });
          await send(item.url, { method: item.method || 'POST', body: JSON.stringify(item.payload) });
          await store.delete(item.id);
          succeeded += 1;
          notifySuccess(item); // W3：重放成功鉤子（基线推进等）
          notify(items.length - succeeded - discarded);
        } catch (e) {
          const conflict = Number(e?.apiCode) === 409 ? conflictOf(item, e) : null;
          if (conflict) opts.onConflict?.(conflict); // 不 await：面板只负责开 UI，重放循环到此为止
          notify(items.length - succeeded - discarded);
          return { ok: false, succeeded, discarded, failed: item, conflict, reason: Number(e?.apiCode) === 409 ? 'conflict' : 'network' };
        }
      }
      notify(0);
      return { ok: true, succeeded, discarded };
    } finally {
      replaying = false;
      notify();
    }
  }

  /**
   * 单条重放（冲突面板「强制以本地覆盖」用）：patchPayload 可改写 payload
   * （如 live-snapshot 带 allowEvidenceShrink:true 强推）；成功删除该条，失败原样上抛。
   */
  async function replayOne(id, opts = {}) {
    const send = requireSender();
    const all = await store.getAll();
    const item = all.find((r) => r.id === id);
    if (!item) return { ok: false, reason: 'not-found' };
    const payload = typeof opts.patchPayload === 'function' ? opts.patchPayload(item.payload) : item.payload;
    await send(item.url, { method: item.method || 'POST', body: JSON.stringify(payload) });
    await store.delete(item.id);
    notifySuccess({ ...item, payload }); // W3：强推成功同样推进基线
    notify(await countPending());
    return { ok: true, id };
  }

  /**
   * 清空队列。W1①：传 gameId 时只清该场比赛的暂存（衝突面板「放棄本地」用），
   * 不误伤他场；不传保持全清语义。
   * @returns {Promise<number>} 实际清除的记录数
   */
  async function clear(gameId = null) {
    if (gameId == null) {
      await store.clear();
      notify(0);
      return -1;
    }
    const target = Number(gameId);
    const wanted = Number.isFinite(target) ? target : null;
    // W1 收尾（复验缺陷）：原「getAll→逐条 delete」多步异步链在页面 reload/关页时
    // 会被杀掉中止，已放弃的暂存复活；改单次 deleteMatching 原子完成，
    // resolve 即已持久化，UI（冲突面板 discard）必须 await 它后才进入已放弃态。
    // 事务失败 reject 且 IDB 原子回滚：原状态保留，调用方按失败重试。
    const removed = await store.deleteMatching((r) => (Number(r.gameId) || null) === wanted);
    notify(await countPending());
    return removed;
  }

  /**
   * 丢弃合并类暂存（save-live / live-snapshot）——真正的 saveGame 成功后调用：
   * 新成功保存是更新的全量状态，队列里旧的全量 payload 重放反而会触发比分回退 409。
   * W1①：传 gameId 时只丢弃该场比赛的合并项，他场暂存不受影响。
   * reconstruct 逐笔定案证据不受影响，继续保留重放。
   * @returns {Promise<number>} 实际丢弃的记录数
   */
  async function discardMerged(gameId = null) {
    const target = Number(gameId);
    const scoped = gameId != null && Number.isFinite(target);
    // W1 收尾：同 clear 改单次 deleteMatching（saveGame 成功后 fire-and-forget 调用
    // 也不留跨事务窗口；removed=0 时不 notify，避免无谓重算 pending）
    const removed = await store.deleteMatching((r) => MERGED_KEYS.has(r.endpointKey)
      && (!scoped || (Number(r.gameId) || null) === target));
    if (removed) notify(await countPending());
    return removed;
  }

  /** 订阅状态变化（{pending, replaying}），返回退订函数；供页面徽章/横幅反应 pending 数 */
  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    listener({ pending: lastPendingCount, replaying });
    return () => listeners.delete(listener);
  }

  /** 订阅「单条重放成功」事件（W3：基线推进）；返回退订函数 */
  function onRecordSuccess(listener) {
    if (typeof listener !== 'function') return () => {};
    successListeners.add(listener);
    return () => successListeners.delete(listener);
  }

  return {
    enqueue,
    maybeEnqueue,
    getPending,
    replayAll,
    replayOne,
    clear,
    discardMerged,
    subscribe,
    onRecordSuccess,
    setSender(fn) { senderRef = typeof fn === 'function' ? fn : null; },
    isReplaying: () => replaying,
    storageKind: () => (store && typeof store.ready === 'function' ? store.ready() : Promise.resolve(store?.kind ?? 'unknown'))
  };
}

// ── 页面/请求层共用的单例 ──────────────────────────────────────
// request.js（拦截入队 + 注入重放发送器）、persistence.js（保存成功后丢弃过期合并项）
// 与 LiveGameQuickRecord.vue（徽章/重放/冲突面板）共用同一实例。
export const offlineQueue = createOfflineQueue();

/** request.js 注入重放发送器（= request 封装本身，自动带鉴权/租户/语言/管理域头） */
export function setOfflineRequestSender(fn) {
  offlineQueue.setSender(fn);
}
