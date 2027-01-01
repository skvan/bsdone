#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// #770 快速记录页 · dev-only 互動預覽啟動器（非交付產物）
//
// 用途：在常駐瀏覽器視窗裡實際點擊操作 Issue #770「快速記錄」頁，
//       全程 mock 假資料、免後端、免登入。僅供開發期人工試玩，
//       不進 CI、不影響既有 4 支 quick-record e2e spec、不是交付物。
//
// 用法（於 bsball-frontend 目錄下）：
//   node e2e/quick-record-preview.mjs                              # 互動模式（預設 mobile 390×844）
//   node e2e/quick-record-preview.mjs --viewport desktop           # 桌面 1440×900
//   node e2e/quick-record-preview.mjs --port 3391 --tenant bs-ball --event 1 --game 10
//   node e2e/quick-record-preview.mjs --headless-check --screenshot e2e/__screenshots__/qr-preview.png
//
// 參數：
//   --port <n>              dev server 埠，預設 3390（避開 3000/3124/3210 與其他 worktree 守門）
//   --viewport mobile|desktop  預設 mobile
//   --tenant <code>         預設 bs-ball
//   --event <id>            預設 1
//   --game <id>             預設 10
//   --headless-check        無頭驗證模式（DOM 斷言 + PASS/FAIL）
//   --screenshot <path>     驗證模式截圖路徑（fullPage）；給了此參數即視為驗證模式
//   --no-snapshot           負向對照（僅驗證模式）：讓頁面真的拿不到雲端快照 → 不進入錄製狀態；
//                           預期「等待錄製主介面」守門逾時 → exit 1。互動模式帶此參數 = 參數錯（exit 2）
//   -h, --help              顯示用法
//
// 行為要點：
//   · 自行 spawn `npx vite --host 127.0.0.1 --port <port> --strictPort`（cwd = bsball-frontend）
//   · 輪詢 http://127.0.0.1:<port>/bs-ball/ 直到可用（逾時 60s）
//   · API 一律走 **/bsball-server/** route mock；預設參數時「直接重用」
//     e2e/quick-record-helpers.js 的 installQuickMocks / setAdminAuth / buildRecordSnapshot，
//     確保與既有 spec 同一份假資料；覆寫 --event/--game 時改用本檔內等價的參數化對照表。
//   · 互動模式等瀏覽器關閉或 Ctrl+C；驗證模式印 PASS/FAIL。兩者都會關瀏覽器並 kill vite 行程。
//   · 驗證模式防假綠：先等進場動效（qr-rise 錯落淡入）收斂＋關鍵元素有效不透明度 ≥0.99，
//     斷言改為 opacity 感知（自身 × 祖先鏈 ≥0.9），截圖前把內部捲動容器整段展開／放大入鏡。
//     互動模式不注入任何輔助、不改視口，行為完全不變。
//   · opacity 斷言排除 disabled 節點（disabled 屬性／aria-disabled="true"）：禁用淡色是設計樣式
//     （.qpp__aux-btn:disabled → opacity .4），不是動效未收斂；被略過節點印 skipped=N 與原因，
//     該選擇器全部節點皆 disabled 時印 n/a（不算 FAIL，但其他有效節點仍須達門檻）。
//   · --no-snapshot 負向對照：在 mock 之後再註冊一條更精確的 route 蓋掉 GET live-snapshot
//     （Playwright 後註冊者優先；glob 必須容忍 ?_t= 查詢字串，否則永遠不命中），
//     讓頁面落在 prepMissing／設定流，waitForRecordUi 守門逾時 → exit 1。
// ─────────────────────────────────────────────────────────────────────────────
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..'); // bsball-frontend：vite 必須以此為 cwd

const DEFAULTS = { port: 3390, viewport: 'mobile', tenant: 'bs-ball', event: '1', game: '10' };
const VIEWPORTS = {
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const SERVER_TIMEOUT_MS = 60_000; // dev server 就緒輪詢逾時
const UI_TIMEOUT_MS = 30_000; // 錄製主介面可見逾時
// 進場動效收斂等待（有界逾時；逾時即 FAIL，避免「元素存在但透明」的假綠）
const ANIMATION_SETTLE_TIMEOUT_MS = 8_000;
const SETTLE_MIN_OPACITY = 0.99; // 收斂判定門檻（有效不透明度）
const SETTLE_TARGETS = ['.qr-topbar', '.qr-card--record', '.qr-footer'];
// opacity 感知斷言：門檻 0.9（沿祖先鏈相乘，避免只量自身 opacity 仍假綠）
const OPACITY_MIN = 0.9;
const OPACITY_TARGETS = [
  ['.qr-card--record', '錄製卡'],
  ['.qr-topbar', '頂部標題列'],
  ['.qsb', '狀態列'],
  ['.qpp__key--strike', '好球鍵'],
  ['.qpp__key--ball', '壞球鍵'],
  ['.qpp__key--foul', '界外鍵'],
  ['.qpp__key--hit', '擊出鍵'],
  ['.qpp__aux-btn', '輔助列按鈕'],
  ['.qr-actions', '保存／结束比赛列'],
  ['.qr-footer', '頁尾'],
];
// 截圖涵蓋內部捲動容器：先試放大視口高度（寬度不變），不足再注入 CSS 展開容器（僅驗證模式）
const SCROLL_CONTAINER_HINT = '.admin-body';
const MAX_CAPTURE_HEIGHT = 20_000;

// 錄製主介面關鍵元素（等待用）：頂部標題列 + 狀態條 + 四顆逐球鍵
const RECORD_UI = [
  ['.qr-topbar', '頂部標題列'],
  ['.qsb', '狀態列（比分／球數／壘包）'],
  ['.qpp__key--strike', '好球鍵'],
  ['.qpp__key--ball', '壞球鍵'],
  ['.qpp__key--foul', '界外鍵'],
  ['.qpp__key--hit', '擊出鍵'],
];

// ── CLI 解析（不引入任何新套件）──────────────────────────────────────────────
function parseArgs(argv) {
  const opts = { ...DEFAULTS, headlessCheck: false, screenshot: null, noSnapshot: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const take = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) usageError(`參數 ${arg} 缺少值`);
      i += 1;
      return value;
    };
    switch (arg) {
      case '--port': opts.port = Number(take()); break;
      case '--viewport': opts.viewport = take(); break;
      case '--tenant': opts.tenant = take(); break;
      case '--event': opts.event = take(); break;
      case '--game': opts.game = take(); break;
      case '--screenshot': opts.screenshot = take(); break;
      case '--headless-check': opts.headlessCheck = true; break;
      case '--no-snapshot': opts.noSnapshot = true; break;
      case '-h':
      case '--help': opts.help = true; break;
      default: usageError(`未知參數：${arg}`);
    }
  }
  if (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535) {
    usageError(`--port 必須是 1-65535 的整數（收到：${opts.port}）`);
  }
  if (!VIEWPORTS[opts.viewport]) usageError(`--viewport 只能是 mobile 或 desktop（收到：${opts.viewport}）`);
  if (!opts.tenant || !opts.event || !opts.game) usageError('--tenant / --event / --game 皆不可為空');
  opts.verifyMode = opts.headlessCheck || Boolean(opts.screenshot);
  // --no-snapshot 僅為驗證模式設計：互動模式帶此參數一律視為參數錯（明確報錯，不靜默忽略）
  if (opts.noSnapshot && !opts.verifyMode) {
    usageError('--no-snapshot 僅適用於驗證模式，請搭配 --headless-check 或 --screenshot（互動模式不支援）');
  }
  return opts;
}

function printUsage() {
  console.log(`#770 快速記錄頁 · dev-only 預覽啟動器（非交付產物）

用法：
  node e2e/quick-record-preview.mjs [選項]

選項：
  --port <n>                dev server 埠（預設 ${DEFAULTS.port}）
  --viewport mobile|desktop 視口（預設 mobile = 390×844 @2x；desktop = 1440×900）
  --tenant <code>           租戶碼（預設 ${DEFAULTS.tenant}）
  --event <id>              賽事 id（預設 ${DEFAULTS.event}）
  --game <id>               比賽 id（預設 ${DEFAULTS.game}）
  --headless-check          無頭驗證模式：DOM 斷言 + PASS/FAIL
  --screenshot <path>       驗證模式截圖（fullPage）；給了即視為驗證模式
  --no-snapshot             負向對照（僅驗證模式）：頁面拿不到雲端快照 → 不進入錄製狀態，
                            預期「等待錄製主介面」守門逾時 → exit 1；互動模式帶此參數為參數錯（exit 2）
  -h, --help                顯示本說明

範例：
  node e2e/quick-record-preview.mjs
  node e2e/quick-record-preview.mjs --viewport desktop
  node e2e/quick-record-preview.mjs --headless-check --screenshot e2e/__screenshots__/qr-preview.png
  node e2e/quick-record-preview.mjs --headless-check --no-snapshot   # 負向對照：預期 exit 1`);
}

function usageError(message) {
  console.error(`[quick-record-preview] 參數錯誤：${message}`);
  console.error('用 --help 查看支援的參數。');
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── vite dev server：埠探測 → spawn → 輪詢就緒 ──────────────────────────────
function assertPortFree(port) {
  return new Promise((ok, bad) => {
    const probe = createServer();
    probe.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        bad(new Error(`埠 ${port} 已被占用（--strictPort 會直接失敗）。請改用 --port <其他埠>。`));
      } else {
        bad(new Error(`無法檢查埠 ${port}：${err.message}`));
      }
    });
    probe.listen(port, '127.0.0.1', () => probe.close(() => ok()));
  });
}

function startVite(port) {
  // detached: true → 自成行程組，清理時用 process.kill(-pid) 連同 npx 派生的 vite 一併收掉
  const child = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  const log = [];
  const push = (chunk) => {
    for (const line of String(chunk).split('\n')) {
      if (line.trim()) log.push(line);
    }
    if (log.length > 200) log.splice(0, log.length - 200);
  };
  child.stdout?.on('data', push);
  child.stderr?.on('data', push);
  const state = { exited: false, code: null };
  child.on('exit', (code) => { state.exited = true; state.code = code; });
  child.on('error', (err) => { state.exited = true; state.code = `spawn 失敗：${err.message}`; });
  return { child, state, log };
}

async function waitForServer(url, vite) {
  const deadline = Date.now() + SERVER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (vite.state.exited) {
      const tail = vite.log.slice(-25).join('\n');
      const inUse = /already in use|EADDRINUSE/i.test(tail);
      throw new Error(
        `vite dev server 提前退出（code=${vite.state.code}）${inUse ? '：埠被占用' : ''}\n`
        + `${tail ? `---- vite 輸出（末 25 行）----\n${tail}` : '（無輸出）'}`,
      );
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, redirect: 'manual' });
      if (res.status < 500) return;
    } catch {
      // 尚未就緒，繼續輪詢
    } finally {
      clearTimeout(timer);
    }
    await sleep(500);
  }
  throw new Error(`等待 dev server 逾時（${SERVER_TIMEOUT_MS}ms）：${url}`);
}

async function killVite(vite) {
  const { child } = vite ?? {};
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const killGroup = (signal) => {
    try { process.kill(-child.pid, signal); return true; } catch { return false; }
  };
  if (!killGroup('SIGTERM')) {
    try { child.kill('SIGTERM'); } catch { /* 已消失 */ }
  }
  await new Promise((done) => {
    const timer = setTimeout(() => {
      if (!killGroup('SIGKILL')) {
        try { child.kill('SIGKILL'); } catch { /* 已消失 */ }
      }
      done();
    }, 3000);
    child.once('exit', () => { clearTimeout(timer); done(); });
  });
}

// ── 認證 init script（與 helpers.setAdminAuth 語義一致，租戶碼參數化）────────
function authInitScript() {
  return ({ tenantCode }) => {
    // 現場快取與離線佇列：同時清掉應用硬編碼的 bs-ball-* 與租戶前綴兩種鍵
    const prefixes = ['bs-ball-live-', `${tenantCode}-live-`];
    Object.keys(localStorage)
      .filter((key) => prefixes.some((p) => key.startsWith(p)))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('bs-ball-qr-offline-queue-v1');
    localStorage.removeItem(`${tenantCode}-qr-offline-queue-v1`);
    // 鍵名與 superAdmin 欄位必須與 setAdminAuth() 完全一致
    localStorage.setItem(`admin_token::${tenantCode}`, 'local-e2e-token');
    localStorage.setItem(`admin_user::${tenantCode}`, JSON.stringify({
      id: 1, tenantCode, superAdmin: true, username: 'local-e2e',
    }));
    // 固定簡體中文，避免文案/斷言受機器語系影響
    localStorage.setItem('bs-ball-locale', 'zh-CN');
  };
}

// ── 參數化 mock（僅在覆寫 --event/--game 時使用；對照表與 helpers 等價）─────
function installParameterizedMocks(page, { eventId, gameId, snapshotJson }) {
  const state = { snapshotJson };
  const requestLog = [];
  const homeRoster = Array.from({ length: 12 }, (_, i) => ({
    id: 101 + i, playerId: 101 + i, name: `主册${i + 1}`, number: String(20 + i),
  }));
  const postJson = (req) => {
    try { return req.postDataJSON(); } catch { return null; }
  };

  return page.route('**/bsball-server/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace('/bsball-server', '');
    const method = req.method();
    requestLog.push({ path, method });

    const json = (data) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    });

    if (path === `/game/${gameId}` && method === 'GET') {
      return json({
        id: Number(gameId), eventId: Number(eventId), homeTeamId: 12, awayTeamId: 15,
        status: 'live', gameMode: 'BASEBALL',
        inning: 1, topBottom: 'top', homeScore: 0, awayScore: 0,
      });
    }
    if (path === `/game/${gameId}/live-snapshot` && method === 'GET') {
      return json({ snapshotJson: state.snapshotJson });
    }
    if (path === `/game/${gameId}/live-snapshot` && method === 'POST') {
      const body = postJson(req);
      state.snapshotJson = body?.snapshotJson ?? state.snapshotJson;
      return json({ success: true });
    }
    if (path === `/game/${gameId}/save-live` && method === 'POST') return json({ success: true });
    if (path === `/game/${gameId}/lineup-snapshot` && method === 'POST') {
      const body = postJson(req);
      state.snapshotJson = body?.snapshotJson ?? state.snapshotJson;
      return json({ success: true });
    }
    if (path === `/game/${gameId}/earned-runs/reconstruct` && method === 'POST') return json({ success: true });
    if (path === '/player/create' && method === 'POST') return json({ id: 300 });
    if (path === `/game/${gameId}/quick-temp-player` && method === 'POST') return json({ id: 300 });
    if (path === `/event/${eventId}`) return json({ id: Number(eventId), name: 'Local E2E Event' });
    if (path === '/team/select-options') {
      return json([
        { id: 12, name: '主队E2E', tenantId: 1 },
        { id: 15, name: '客队E2E', tenantId: 1 },
      ]);
    }
    if (path === `/event/${eventId}/teams/12/roster-players`) return json({ restricted: false, players: homeRoster });
    if (path === `/event/${eventId}/teams/15/roster-players`) return json({ restricted: false, players: [] });
    if (path === `/game/${gameId}/stats`) return json({ list: [], total: 0 });
    if (path === `/game/${gameId}/substitutions`) return json([]);
    if (path === '/player/list') return json({ list: [], total: 0 });
    if (path === '/stadium/list') return json({ list: [], total: 0 });
    if (/^\/team\/\d+$/.test(path)) return json({ id: Number(path.split('/').at(-1)), name: '队' });
    return json({}); // 兜底：與 helpers 一致
  }).then(() => ({ state, requestLog }));
}

// ── 負向對照：--no-snapshot 守門 route ───────────────────────────────────────
// 目的：讓頁面「真的拿不到雲端快照」→ bootstrap 走 phase='prepMissing'（設定流），
//       既有的 waitForRecordUi（30s）守門就會被觸發 → exit 1。
//
// 為什麼不能只靠「把 snapshotJson 覆寫成 null」（查證結論）：
//   1) Playwright 1.63 的 page.route 內部是 _routes.unshift(...)，分派時由陣列前端往後比對、
//      handled 即 return → 後註冊者優先。本 route 必須在安裝 mock「之後」註冊才蓋得住。
//   2) glob 會被轉成 ^…$ 的整串 URL 比對，而 gameApi.getLiveSnapshot 實際請求是
//      GET /bsball-server/game/{id}/live-snapshot?_t=<時間戳>（business.js 會帶 ?_t=），
//      所以 **/live-snapshot 這類「以路徑結尾」的 pattern 永遠不命中 → 覆寫形同沒做。
//      本 route 用 **/bsball-server/game/*/live-snapshot*（尾端 * 容忍查詢字串）。
//   3) 不使用 page.unroute：那會把 helpers 的 **/bsball-server/** 兜底一起拔掉，
//      game 詳情／隊伍選項／名冊全部落到真實網路，頁面會因「後端連不上」而非「沒有快照」壞掉，
//      負向對照就不再成立（守門被觸發的原因錯了）。
//   4) 頁面沒有第二快照來源：bootstrap 只有 gameApi.getLiveSnapshot 一條路，
//      snapshotJson 為空即 phase='prepMissing'，且 .qr-card--record 整塊不渲染。
function installNoSnapshotGuard(page) {
  const hits = [];
  const fallbacks = [];
  const handler = async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const isSnapshotGet = method === 'GET' && /\/live-snapshot$/.test(url.pathname);
    if (!isSnapshotGet) {
      // 例如 POST live-snapshot（設定流保存）：交回原本的 mock，避免把其他端點一起蓋掉
      fallbacks.push({ url: req.url(), method });
      return route.fallback();
    }
    const body = JSON.stringify({ code: 200, data: { snapshotJson: '' } });
    hits.push({ url: req.url(), method, status: 200, body });
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  };
  return page.route('**/bsball-server/game/*/live-snapshot*', handler)
    .then(() => ({ hits, fallbacks }));
}

// ── 頁面輔助 ────────────────────────────────────────────────────────────────
function wireDiagnostics(page) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const where = msg.location()?.url ? ` (${msg.location().url})` : '';
    console.log(`[console.error] ${msg.text()}${where}`);
  });
  page.on('pageerror', (err) => {
    console.log(`[pageerror] ${err.message}`);
  });
}

async function waitForRecordUi(page) {
  const deadline = Date.now() + UI_TIMEOUT_MS;
  for (const [selector, label] of RECORD_UI) {
    const remaining = Math.max(1000, deadline - Date.now());
    try {
      await page.locator(selector).first().waitFor({ state: 'visible', timeout: remaining });
    } catch {
      throw new Error(`錄製主介面未就緒：等不到「${label}」（${selector}），逾時 ${UI_TIMEOUT_MS}ms`);
    }
  }
}

// ── 頁面內量測輔助（以 context init script 安裝；僅驗證模式，互動模式不注入）────
function installPageHelpers() {
  // 有效不透明度＝自身 × 所有祖先的 opacity。祖先 opacity 為 0 時子元素 computed opacity 仍是 1，
  // 只量自身會假綠（本次缺陷根因），故必須沿祖先鏈相乘。
  const effectiveOpacity = (el) => {
    let value = 1;
    let node = el;
    while (node && node.nodeType === 1) {
      const cs = window.getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      const own = Number.parseFloat(cs.opacity);
      if (Number.isFinite(own)) value *= own;
      node = node.parentElement;
    }
    return value;
  };
  const isScrollable = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const cs = window.getComputedStyle(el);
    return /(auto|scroll|overlay)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
  };
  const findScrollContainer = (hint) => {
    const hinted = hint ? document.querySelector(hint) : null;
    if (hinted && isScrollable(hinted)) return hinted;
    const start = document.querySelector('.qr-card--record')
      || document.querySelector('.qr-page')
      || document.body;
    let node = start ? start.parentElement : null;
    while (node && node !== document.documentElement) {
      if (isScrollable(node)) return node;
      node = node.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  };
  const describe = (el) => {
    if (!el) return '(null)';
    if (el === document.scrollingElement || el === document.documentElement) return 'document.scrollingElement';
    const cls = String(el.className || '').trim();
    return cls ? `${el.tagName.toLowerCase()}.${cls.split(/\s+/).join('.')}` : el.tagName.toLowerCase();
  };
  window.__qr = { effectiveOpacity, isScrollable, findScrollContainer, describe };
}

// 等進場動效收斂：有限動效全部結束 ＋ 關鍵元素有效不透明度 ≥ 0.99。
// 忽略無限循環的裝飾動效（.qr-live-dot 的 qr-pulse 永不結束，否則會等到逾時）。
async function waitForAnimationsSettled(page, label) {
  try {
    await page.waitForFunction(
      ({ targets, minOpacity }) => {
        const qr = window.__qr;
        if (!qr) return false;
        for (const anim of document.getAnimations()) {
          const timing = anim.effect?.getComputedTiming?.();
          if (!timing) continue;
          if (timing.iterations === Infinity) continue;
          if (anim.playState === 'finished' || anim.playState === 'idle') continue;
          const end = Number(timing.endTime);
          const current = Number(anim.currentTime);
          if (Number.isFinite(end) && Number.isFinite(current) && current >= end) continue;
          return false;
        }
        return targets.every((selector) => {
          const el = document.querySelector(selector);
          return Boolean(el) && qr.effectiveOpacity(el) >= minOpacity;
        });
      },
      { targets: SETTLE_TARGETS, minOpacity: SETTLE_MIN_OPACITY },
      { timeout: ANIMATION_SETTLE_TIMEOUT_MS, polling: 100 },
    );
    return true;
  } catch (err) {
    console.error(
      `[quick-record-preview] 進場動效未在 ${ANIMATION_SETTLE_TIMEOUT_MS}ms 內收斂（${label}）：${err.message}`,
    );
    await dumpAnimationState(page);
    return false;
  }
}

async function dumpAnimationState(page) {
  console.error('---- 動效／不透明度狀態 ----');
  try {
    const info = await page.evaluate((targets) => {
      const qr = window.__qr;
      const animations = document.getAnimations().map((anim) => {
        const timing = anim.effect?.getComputedTiming?.() ?? {};
        const target = anim.effect?.target;
        return {
          name: anim.animationName || anim.transitionProperty || anim.constructor?.name || '?',
          playState: anim.playState,
          currentTime: Number(anim.currentTime),
          endTime: Number(timing.endTime),
          iterations: timing.iterations === Infinity ? 'Infinity' : Number(timing.iterations),
          target: target ? (String(target.className || '').trim() || target.tagName) : '',
        };
      });
      const opacities = {};
      for (const selector of targets) {
        const el = document.querySelector(selector);
        opacities[selector] = el
          ? {
            self: Number.parseFloat(getComputedStyle(el).opacity),
            effective: qr ? qr.effectiveOpacity(el) : null,
          }
          : null;
      }
      return { animations, opacities };
    }, SETTLE_TARGETS);
    for (const a of info.animations) {
      console.error(`  anim ${a.name} state=${a.playState} current=${a.currentTime} end=${a.endTime} iterations=${a.iterations} target="${a.target}"`);
    }
    console.error(`  opacities: ${JSON.stringify(info.opacities)}`);
  } catch (err) {
    console.error(`（無法讀取動效狀態：${err.message}）`);
  }
  console.error('----------------------------');
}

// 量測捲動容器與關鍵元素幾何（供截圖涵蓋性判斷）
async function measureLayout(page) {
  return page.evaluate((hint) => {
    const qr = window.__qr;
    if (!qr) throw new Error('頁面輔助函式未安裝（window.__qr 不存在）');
    const container = qr.findScrollContainer(hint);
    const rect = container.getBoundingClientRect();
    const doc = document.documentElement;
    const box = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY) };
    };
    return {
      container: qr.describe(container),
      containerScrollHeight: container.scrollHeight,
      containerClientHeight: container.clientHeight,
      containerScrollWidth: container.scrollWidth,
      containerClientWidth: container.clientWidth,
      containerTop: Math.round(rect.top + window.scrollY),
      docScrollHeight: doc.scrollHeight,
      docScrollWidth: doc.scrollWidth,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      targets: {
        '.qr-card--record': box('.qr-card--record'),
        '.qr-actions': box('.qr-actions'),
        '.qr-footer': box('.qr-footer'),
      },
    };
  }, SCROLL_CONTAINER_HINT);
}

// 判斷「可拍到的高度」是否涵蓋最底部關鍵元素（關鍵元素缺失一律視為未涵蓋，避免假綠）
function coverageOf(m) {
  const entries = Object.entries(m.targets);
  const missing = entries.filter(([, v]) => !v).map(([k]) => k);
  const bottoms = entries.map(([, v]) => v?.bottom).filter((b) => typeof b === 'number');
  const worstBottom = bottoms.length ? Math.max(...bottoms) : 0;
  const captureHeight = Math.max(m.docScrollHeight, m.viewportHeight);
  return {
    worstBottom,
    captureHeight,
    missing,
    covered: missing.length === 0 && worstBottom <= captureHeight + 2,
  };
}

// 讓內部捲動容器的完整內容入鏡（僅驗證模式使用）
async function prepareFullCapture(page, { width }) {
  const steps = [];
  // 捲動容器復位，避免量測／截圖落在捲動後的位置
  await page.evaluate((hint) => {
    const container = window.__qr?.findScrollContainer(hint);
    if (container) container.scrollTop = 0;
  }, SCROLL_CONTAINER_HINT);

  const before = await measureLayout(page);
  if (coverageOf(before).covered) {
    return { ok: true, method: 'none', before, after: before, steps, reason: '' };
  }

  // 方案 A：放大視口高度（寬度不變）→ 內部捲動容器整段入鏡
  let current = before;
  let target = Math.min(
    MAX_CAPTURE_HEIGHT,
    Math.ceil(Math.max(
      current.containerTop + current.containerScrollHeight,
      current.docScrollHeight,
      current.viewportHeight,
    )),
  );
  while (target > current.viewportHeight) {
    await page.setViewportSize({ width, height: target });
    if (!(await waitForAnimationsSettled(page, `放大視口至 ${width}×${target} 後`))) {
      return {
        ok: false, method: 'viewport-enlarge', before, after: await measureLayout(page), steps,
        reason: '放大視口後動效未收斂',
      };
    }
    current = await measureLayout(page);
    steps.push(`viewport ${width}×${target}：容器 ${current.container} scrollHeight=${current.containerScrollHeight} clientHeight=${current.containerClientHeight} docScrollHeight=${current.docScrollHeight}`);
    if (coverageOf(current).covered) {
      return { ok: true, method: 'viewport-enlarge', before, after: current, steps, reason: '' };
    }
    const next = Math.min(
      MAX_CAPTURE_HEIGHT,
      Math.ceil(Math.max(current.containerTop + current.containerScrollHeight, current.docScrollHeight)),
    );
    if (next <= target) break;
    target = next;
  }

  // 方案 B：注入 CSS 展開捲動容器與 document 層級鎖高（僅影響本次驗證截圖）
  await page.evaluate(() => {
    const qr = window.__qr;
    const start = document.querySelector('.qr-card--record')
      || document.querySelector('.qr-page')
      || document.body;
    let node = start ? start.parentElement : null;
    let index = 0;
    while (node) {
      if (qr?.isScrollable(node)) {
        node.setAttribute('data-qr-capture-expand', `scroller-${index}`);
        index += 1;
      }
      node = node.parentElement;
    }
    document.documentElement.setAttribute('data-qr-capture-expand', 'root');
  });
  await page.addStyleTag({
    content: [
      'html, body { height: auto !important; max-height: none !important; overflow: visible !important; }',
      '[data-qr-capture-expand] { height: auto !important; max-height: none !important; overflow: visible !important; }',
    ].join('\n'),
  });
  if (!(await waitForAnimationsSettled(page, '注入 CSS 展開容器後'))) {
    return {
      ok: false, method: 'css-expand', before, after: await measureLayout(page), steps,
      reason: '展開容器後動效未收斂',
    };
  }
  current = await measureLayout(page);
  if (!coverageOf(current).covered) {
    const need = Math.min(
      MAX_CAPTURE_HEIGHT,
      Math.ceil(Math.max(coverageOf(current).worstBottom, current.docScrollHeight)),
    );
    if (need > current.viewportHeight) {
      await page.setViewportSize({ width, height: need });
      if (!(await waitForAnimationsSettled(page, `展開後放大視口至 ${width}×${need}`))) {
        return {
          ok: false, method: 'css-expand', before, after: await measureLayout(page), steps,
          reason: '展開後放大視口動效未收斂',
        };
      }
      current = await measureLayout(page);
      steps.push(`css-expand + viewport ${width}×${need}：docScrollHeight=${current.docScrollHeight}`);
    }
  }
  steps.push(`css-expand：容器 ${current.container} scrollHeight=${current.containerScrollHeight} clientHeight=${current.containerClientHeight}`);
  const cov = coverageOf(current);
  return {
    ok: cov.covered, method: 'css-expand', before, after: current, steps,
    reason: cov.covered
      ? ''
      : (cov.missing.length ? `關鍵元素缺失：${cov.missing.join('、')}` : '展開後仍無法完整入鏡'),
  };
}

async function dumpDomSummary(page) {
  console.error('---- 當前 DOM 摘要 ----');
  try {
    const info = await page.evaluate(() => {
      const count = (sel) => document.querySelectorAll(sel).length;
      return {
        url: location.href,
        title: document.title,
        counts: {
          '.qr-topbar': count('.qr-topbar'),
          '.qsb': count('.qsb'),
          '.qpp__key--strike': count('.qpp__key--strike'),
          '.qpp__key--ball': count('.qpp__key--ball'),
          '.qpp__key--foul': count('.qpp__key--foul'),
          '.qpp__key--hit': count('.qpp__key--hit'),
          '.qpp__aux-btn': count('.qpp__aux-btn'),
          '.qsf__steps': count('.qsf__steps'),
          '.qr-card-hint': count('.qr-card-hint'),
        },
        bodyText: (document.body?.innerText || '').slice(0, 800),
        bodyHtmlHead: (document.body?.innerHTML || '').slice(0, 1200),
      };
    });
    console.error(`URL   : ${info.url}`);
    console.error(`title : ${info.title}`);
    console.error(`計數  : ${JSON.stringify(info.counts)}`);
    console.error(`文字  :\n${info.bodyText}`);
    console.error(`HTML（頭 1200 字）:\n${info.bodyHtmlHead}`);
  } catch (err) {
    console.error(`（無法讀取 DOM：${err.message}）`);
  }
  console.error('----------------------');
}

// 驗證模式斷言：逐項收集，失敗也把明細印完再決定退出碼
async function runAssertions(page) {
  const checks = [];
  const add = (name, ok, detail = '') => checks.push({
    name, ok: Boolean(ok), status: Boolean(ok) ? 'ok' : 'fail', detail,
  });
  // 不適用（n/a）：不計入 FAIL，但也不計入「通過」，避免用 n/a 架空整體 PASS
  const addNa = (name, detail = '') => checks.push({ name, ok: null, status: 'na', detail });

  // ① 四顆逐球按鈕
  for (const [selector, label] of RECORD_UI.filter(([sel]) => sel.startsWith('.qpp__key--'))) {
    const loc = page.locator(selector).first();
    const visible = await loc.isVisible().catch(() => false);
    const enabled = visible ? await loc.isEnabled().catch(() => false) : false;
    const text = visible ? (await loc.innerText().catch(() => '')).trim() : '';
    add(`逐球按鈕「${label}」可見且可點`, visible && enabled,
      `${selector} visible=${visible} enabled=${enabled} text="${text}"`);
  }

  // ② 狀態列：比分列 + B/S/O 圓點 + 壘包菱形
  const statusVisible = await page.locator('.qsb').first().isVisible().catch(() => false);
  add('狀態列 .qsb 可見', statusVisible, `visible=${statusVisible}`);
  for (const [selector, label] of [
    ['.qsb__score', '比分／局數列'],
    ['.qsb__count--balls', '壞球圓點組'],
    ['.qsb__count--strikes', '好球圓點組'],
    ['.qsb__count--outs', '出局圓點組'],
    ['.qsb__base--first', '一壘'],
    ['.qsb__base--second', '二壘'],
    ['.qsb__base--third', '三壘'],
  ]) {
    const n = await page.locator(selector).count().catch(() => 0);
    add(`狀態列含「${label}」`, n > 0, `${selector} count=${n}`);
  }

  // ③ 撤銷 / 重做 / 下一棒
  const aux = page.locator('.qpp__aux-btn');
  const auxCount = await aux.count().catch(() => 0);
  add('輔助列有 3 顆按鈕（撤銷／重做／下一棒）', auxCount === 3, `.qpp__aux-btn count=${auxCount}`);
  const undoText = auxCount > 0 ? (await aux.nth(0).innerText().catch(() => '')).trim() : '';
  const nextText = auxCount > 2 ? (await aux.nth(2).innerText().catch(() => '')).trim() : '';
  add('第 1 顆為「撤銷」', undoText.includes('撤销'), `text="${undoText}"`);
  add('第 3 顆為「下一棒」', nextText.includes('下一棒'), `text="${nextText}"`);

  // ④ 溢出選單入口（觸身球／故意四壞）
  const moreVisible = await page.locator('.qpp__more').first().isVisible().catch(() => false);
  add('溢出選單鍵 .qpp__more 可見', moreVisible, `visible=${moreVisible}`);

  // ⑤ 錄製卡／底部操作列／頁尾存在且可見
  for (const [selector, label] of [
    ['.qr-card--record', '錄製卡'],
    ['.qr-actions', '保存／结束比赛列'],
    ['.qr-footer', '頁尾'],
  ]) {
    const visible = await page.locator(selector).first().isVisible().catch(() => false);
    add(`「${label}」可見`, visible, `${selector} visible=${visible}`);
  }

  // ⑥ opacity 感知：有效不透明度（自身 × 祖先鏈）≥ 0.9，擋掉「元素存在但透明」的假綠。
  //    disabled 節點必須排除：.qpp__aux-btn:disabled 的 opacity .4 是設計上的禁用淡色
  //    （「撤销」「重做」初始即 disabled），把它算進最小值會造成永久假紅。
  const opacityInfo = await page.evaluate((selectors) => {
    const qr = window.__qr;
    if (!qr) throw new Error('頁面輔助函式未安裝（window.__qr 不存在）');
    return selectors.map((selector) => {
      const nodes = Array.from(document.querySelectorAll(selector));
      const skipped = { disabled: 0, ariaDisabled: 0 };
      const active = [];
      for (const el of nodes) {
        if (el.hasAttribute('disabled')) { skipped.disabled += 1; continue; }
        if (el.getAttribute('aria-disabled') === 'true') { skipped.ariaDisabled += 1; continue; }
        active.push(el);
      }
      if (active.length === 0) {
        return {
          selector, count: nodes.length, activeCount: 0, skipped,
          minEffective: null, minSelf: null,
        };
      }
      let minEffective = Infinity;
      let minSelf = Infinity;
      for (const el of active) {
        minEffective = Math.min(minEffective, qr.effectiveOpacity(el));
        minSelf = Math.min(minSelf, Number.parseFloat(getComputedStyle(el).opacity));
      }
      return {
        selector, count: nodes.length, activeCount: active.length, skipped,
        minEffective, minSelf,
      };
    });
  }, OPACITY_TARGETS.map(([selector]) => selector));

  const fmt = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(3) : 'n/a');
  const skipNote = (skipped) => {
    const total = skipped.disabled + skipped.ariaDisabled;
    if (!total) return '';
    const reasons = [];
    if (skipped.disabled) reasons.push(`disabled=${skipped.disabled}`);
    if (skipped.ariaDisabled) reasons.push(`aria-disabled=${skipped.ariaDisabled}`);
    return ` skipped=${total} ${reasons.join(' ')}`;
  };

  let okOpacity = 0;
  let naOpacity = 0;
  for (const [selector, label] of OPACITY_TARGETS) {
    const info = opacityInfo.find((o) => o.selector === selector) ?? {
      count: 0, activeCount: 0, skipped: { disabled: 0, ariaDisabled: 0 },
      minEffective: null, minSelf: null,
    };
    const detail = `${selector} count=${info.count} enabled=${info.activeCount}`
      + ` effective=${fmt(info.minEffective)} self=${fmt(info.minSelf)}${skipNote(info.skipped)}`;
    const name = `「${label}」有效不透明度 ≥ ${OPACITY_MIN}`;
    if (info.count === 0) {
      add(name, false, `${detail}（節點不存在）`);
      continue;
    }
    if (info.activeCount === 0) {
      // 全部節點皆 disabled → 本項不適用（n/a），不算 FAIL
      naOpacity += 1;
      addNa(name, `${detail}（全部節點 disabled → n/a）`);
      continue;
    }
    const ok = typeof info.minEffective === 'number' && info.minEffective >= OPACITY_MIN;
    if (ok) okOpacity += 1;
    add(name, ok, detail);
  }
  if (okOpacity === 0) {
    // 守門：不得用一整排 n/a 把 PASS 架空——沒有任何一項實質驗到有效節點就是判定無效
    add('opacity 斷言至少一項實質生效', false,
      `有效節點通過 0 項、不適用 ${naOpacity} 項 → 判定無效（不得以 n/a 架空 PASS）`);
  }

  return checks;
}

// ── 主流程 ──────────────────────────────────────────────────────────────────
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printUsage();
    return 0;
  }

  const isDefaultIds = opts.tenant === DEFAULTS.tenant
    && opts.event === DEFAULTS.event
    && opts.game === DEFAULTS.game;
  const { viewport, deviceScaleFactor } = VIEWPORTS[opts.viewport];
  const baseUrl = `http://127.0.0.1:${opts.port}/bs-ball/`;
  const pageUrl = `${baseUrl}${opts.tenant}/admin/events/${opts.event}/games/${opts.game}/quick`;

  // 重用 helpers（預設參數時連 mock 一起重用，確保與既有 spec 同一份假資料）
  let helpers;
  try {
    helpers = await import('./quick-record-helpers.js');
  } catch (err) {
    console.error(`[quick-record-preview] 無法載入 e2e/quick-record-helpers.js：${err.message}`);
    console.error('此預覽工具依賴該檔提供的 mock 與快照 fixture，請確認檔案存在。');
    return 1;
  }
  const mockSource = isDefaultIds
    ? 'e2e/quick-record-helpers.js（installQuickMocks / setAdminAuth / buildRecordSnapshot）'
    : '本檔參數化對照表（等價於 helpers；因 --event/--game 覆寫而改用）';

  let vite = null;
  let browser = null;
  let cleaned = false;
  const cleanup = async () => {
    if (cleaned) return;
    cleaned = true;
    try { await browser?.close(); } catch { /* 已關閉 */ }
    await killVite(vite);
  };
  // 最後防線：行程被直接收掉時也要把 vite 行程組帶走
  process.on('exit', () => {
    const pid = vite?.child?.pid;
    if (pid && vite.child.exitCode === null) {
      try { process.kill(-pid, 'SIGKILL'); } catch { /* 已消失 */ }
    }
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, async () => {
      console.log(`\n[quick-record-preview] 收到 ${sig}，清理中…`);
      await cleanup();
      process.exit(0);
    });
  }

  try {
    await assertPortFree(opts.port);
    console.log(`[quick-record-preview] 啟動 vite dev server：127.0.0.1:${opts.port}（cwd=${ROOT}）`);
    vite = startVite(opts.port);
    await waitForServer(baseUrl, vite);
    console.log('[quick-record-preview] dev server 就緒');

    browser = await chromium.launch({
      headless: opts.verifyMode,
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
        : {}),
    });
    const { defaultBrowserType, ...deviceBase } = devices['Desktop Chrome'] ?? {};
    const context = await browser.newContext({
      ...deviceBase,
      locale: 'zh-CN',
      viewport,
      deviceScaleFactor,
    });
    // 認證：預設租戶直接用 helpers.setAdminAuth；覆寫租戶時用等價參數化版本
    if (opts.tenant === DEFAULTS.tenant) {
      await helpers.setAdminAuth(context);
    } else {
      await context.addInitScript(authInitScript(), { tenantCode: opts.tenant });
    }
    await context.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
    // 驗證模式才安裝頁面內量測輔助（有效不透明度／捲動容器尋找）；互動模式完全不注入
    if (opts.verifyMode) {
      await context.addInitScript(installPageHelpers);
    }

    const page = await context.newPage();
    page.setDefaultTimeout(UI_TIMEOUT_MS);
    wireDiagnostics(page);

    // API mock：有雲端快照 → 直接進錄製（playEventsComplete: true）
    // --no-snapshot：初始快照清空（'' = 無快照），並在 mock 之後再註冊守門 route 蓋掉 GET live-snapshot
    const snapshot = helpers.buildRecordSnapshot();
    if (String(snapshot.gameId) !== String(opts.game)) {
      snapshot.gameId = Number(opts.game) || opts.game;
    }
    const snapshotJson = opts.noSnapshot ? '' : JSON.stringify(snapshot);
    const mocks = isDefaultIds
      ? await helpers.installQuickMocks(page, { snapshotJson })
      : await installParameterizedMocks(page, { eventId: opts.event, gameId: opts.game, snapshotJson });
    // 後註冊者優先：守門 route 必須在安裝 mock 之後才註冊（預設／參數化兩種模式都一樣）
    const guard = opts.noSnapshot ? await installNoSnapshotGuard(page) : null;
    if (guard) {
      console.log('[quick-record-preview] --no-snapshot：已註冊守門 route（GET live-snapshot 一律回空快照）');
      if (opts.screenshot) {
        console.log('[quick-record-preview] --no-snapshot 為負向對照，不產出截圖。');
      }
    }

    console.log(`[quick-record-preview] 導頁：${pageUrl}`);
    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });

    if (guard) {
      // ── 負向對照：頁面「必須」進不了錄製狀態 ──
      let entered = false;
      let gateError = null;
      try {
        await waitForRecordUi(page);
        entered = true;
      } catch (err) {
        gateError = err;
      }
      for (const hit of guard.hits) {
        console.log(`[no-snapshot] 攔截 ${hit.method} ${hit.url} → ${hit.status} ${hit.body}`);
      }
      console.log(`[no-snapshot] 守門 route 命中 ${guard.hits.length} 次；其餘 ${guard.fallbacks.length} 筆交回原 mock`);
      console.log(`mock 攔截請求數：${mocks?.requestLog?.length ?? 0}`);
      if (guard.hits.length === 0) {
        console.error('[quick-record-preview] 負向對照無法確認：--no-snapshot 守門 route 從未命中（頁面未發出 GET live-snapshot）');
        await dumpDomSummary(page);
        await cleanup();
        return 1;
      }
      if (entered) {
        console.error('[quick-record-preview] 負向對照不成立：--no-snapshot 未生效，頁面仍進入錄製狀態（.qpp__key--* 已出現）');
        await dumpDomSummary(page);
        await cleanup();
        return 1;
      }
      console.log('[quick-record-preview] 負向對照成立：頁面未進入錄製狀態（--no-snapshot 生效，守門如預期被觸發）');
      console.log(`[quick-record-preview] 守門訊息：${gateError?.message ?? '(無)'}`);
      console.log('[quick-record-preview] 依規格，負向對照以「等待錄製主介面」逾時 exit 1 收尾（此為預期結果）。');
      await dumpDomSummary(page);
      await cleanup();
      return 1;
    }

    try {
      await waitForRecordUi(page);
    } catch (err) {
      console.error(`[quick-record-preview] 頁面未進入錄製狀態：${err.message}`);
      await dumpDomSummary(page);
      await cleanup();
      return 1;
    }

    if (!opts.verifyMode) {
      console.log('──────────────────────────────────────────────');
      console.log(' 快速記錄預覽已就緒（dev-only，非交付產物）');
      console.log(` URL      : ${pageUrl}`);
      console.log(` 視口     : ${opts.viewport} ${viewport.width}×${viewport.height} @${deviceScaleFactor}x`);
      console.log(` API mock : ${mockSource}`);
      console.log(' 操作     : 直接在視窗裡點擊 好球／壞球／界外／擊出、撤銷、下一棒…');
      console.log(' 假資料   : 全部 API 皆為 mock，不會寫入任何真實後端');
      console.log(' 結束     : 關閉瀏覽器視窗，或在本終端機按 Ctrl+C');
      console.log('──────────────────────────────────────────────');
      await new Promise((done) => {
        browser.once('disconnected', done);
        page.once('close', done);
      });
      await cleanup();
      console.log('[quick-record-preview] 視窗已關閉，vite 已停止。');
      return 0;
    }

    // ── 驗證模式 ──
    // 先等進場動效收斂（qr-rise 錯落淡入），再斷言與截圖；逾時即 FAIL（不得無限期等待）
    if (!(await waitForAnimationsSettled(page, '斷言前'))) {
      await cleanup();
      return 1;
    }
    const checks = await runAssertions(page);
    const addCheck = (name, ok, detail = '') => checks.push({
      name, ok: Boolean(ok), status: Boolean(ok) ? 'ok' : 'fail', detail,
    });

    let shotNote = '（未指定 --screenshot，略過截圖）';
    if (opts.screenshot) {
      const shotPath = resolve(process.cwd(), opts.screenshot);
      await mkdir(dirname(shotPath), { recursive: true });
      const capture = await prepareFullCapture(page, { width: viewport.width });
      for (const step of capture.steps) console.log(`[capture] ${step}`);
      const cov = coverageOf(capture.after);
      addCheck('截圖涵蓋內部捲動容器完整內容', capture.ok && cov.covered,
        `method=${capture.method} 容器=${capture.after.container} 最底元素 bottom=${cov.worstBottom} 可拍高度=${cov.captureHeight}${cov.missing.length ? ` 缺失=${cov.missing.join('、')}` : ''}${capture.reason ? ` reason=${capture.reason}` : ''}`);
      const noHorizontal = capture.after.docScrollWidth <= capture.after.viewportWidth + 1
        && capture.after.containerScrollWidth <= capture.after.containerClientWidth + 1;
      addCheck(`放大／展開後無水平溢出（寬度 ${viewport.width}）`, noHorizontal,
        `docScrollWidth=${capture.after.docScrollWidth} viewportWidth=${capture.after.viewportWidth} 容器 scrollWidth=${capture.after.containerScrollWidth} clientWidth=${capture.after.containerClientWidth}`);
      if (capture.ok) {
        // animations: 'disabled' 為雙保險：有限動效快轉完成、無限動效回到初始狀態
        await page.screenshot({ path: shotPath, fullPage: true, animations: 'disabled' });
        shotNote = shotPath;
      } else {
        console.error(`[quick-record-preview] 截圖前幾何檢查未通過（未截圖）：${capture.reason || '內容未完整入鏡'}`);
        shotNote = '（幾何檢查未通過，未截圖）';
      }
    }
    const mocked = mocks?.requestLog?.length ?? 0;

    console.log('---- 斷言明細 ----');
    for (const c of checks) {
      const tag = c.status === 'ok' ? '  ok  ' : (c.status === 'na' ? '  n/a ' : ' FAIL ');
      console.log(`${tag} ${c.name}${c.detail ? `  [${c.detail}]` : ''}`);
    }
    console.log(`截圖：${shotNote}`);
    console.log(`mock 攔截請求數：${mocked}`);
    const failed = checks.filter((c) => c.status === 'fail');
    const naCount = checks.filter((c) => c.status === 'na').length;
    const passCount = checks.filter((c) => c.status === 'ok').length;
    console.log(failed.length === 0
      ? `PASS（${passCount} 項通過${naCount ? `、${naCount} 項不適用（n/a）` : ''}）`
      : `FAIL（${failed.length}/${checks.length} 項未通過）`);
    await cleanup();
    return failed.length === 0 ? 0 : 1;
  } catch (err) {
    console.error(`[quick-record-preview] 失敗：${err.message}`);
    await cleanup();
    return 1;
  }
}

main().then((code) => process.exit(code));
