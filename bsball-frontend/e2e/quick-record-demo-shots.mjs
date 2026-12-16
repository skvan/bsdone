#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// #770 快速記錄頁 · 效果展示截圖產生器（dev-only，非交付產物）
//
// 用途：為使用者產出一組「效果展示截圖」——
//   ① 主錄製介面（T1 狀態條：球數燈直排 S/B/O、局數「1上/1下」單行 chip）
//   ② 盜壘面板（QrStealSheet，壘上有人時開啟）兩階段
//   ③ 換人面板（QrSubSheet）四階段
//   ④ 賽後記分表（QrBoxScore，完賽 final 保存成功後）
//   各含 390（行動）與 1440（桌面）兩種斷點；主介面與記分表另出深色主題版本。
//
// 與 e2e/quick-record-preview.mjs 的關係：
//   · 沿用同一份 mock（e2e/quick-record-helpers.js：installQuickMocks / setAdminAuth /
//     buildRecordSnapshot / buildBoxScoreData / finishGameAndAwaitFinal）。
//   · 沿用同一套截圖守門（helpers.captureRecordPage：內部捲動容器展開＋進場動效收斂）。
//   · 預覽啟動器只到得了「錄製主介面」；盜壘/換人/記分表需額外互動，故另寫本檔。
//   · **不改 src/ 產品代碼**；輸出檔名一律 demo-*.png，不覆寫既有 4 張正式視覺基線。
//
// 用法（於 bsball-frontend 目錄下）：
//   node e2e/quick-record-demo-shots.mjs                    # 全部場景
//   node e2e/quick-record-demo-shots.mjs --only main        # 只跑某組（main|steal|sub|boxscore）
//   node e2e/quick-record-demo-shots.mjs --port 3392        # 換埠（預設 3390，避開 3124/3210）
//
// 已知陷阱（與 preview 啟動器同源，務必遵守）：
//   · 截圖前必須讓進場動效收斂（qr-rise 錯落淡入），否則拍到 opacity 0 的空白卡。
//   · fullPage 拍不到內部捲動容器（390 是 .admin-body、1440 是 .el-main.admin-main--mix）
//     → 主介面/記分表走 captureRecordPage（沿祖先鏈找 scrollable 並放大視口）。
//   · 浮層（盜壘/換人）是 position:fixed 底部面板 → 刻意用「視口截圖」而非 fullPage，
//     否則面板會被推到放大後視口的最底、脫離真實使用情境。
//   · DOM 斷言全綠不代表截圖正確：產出後必須實際 Read 讀圖 ＋ sips 核對像素尺寸。
// ─────────────────────────────────────────────────────────────────────────────
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';
import * as H from './quick-record-helpers.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..'); // bsball-frontend：vite 必須以此為 cwd
const SHOT_DIR = resolve(ROOT, 'e2e/__screenshots__');

const DEFAULTS = { port: 3390, only: '' };
const VIEWPORTS = {
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const SERVER_TIMEOUT_MS = 60_000;
const UI_TIMEOUT_MS = 30_000;
const SETTLE_TIMEOUT_MS = 8_000;

// ── CLI ────────────────────────────────────────────────────────────────────
function parseArgs(argv) {
  const opts = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const take = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        console.error(`[demo-shots] 參數 ${arg} 缺少值`);
        process.exit(2);
      }
      i += 1;
      return value;
    };
    if (arg === '--port') opts.port = Number(take());
    else if (arg === '--only') opts.only = take();
    else if (arg === '-h' || arg === '--help') {
      console.log('用法：node e2e/quick-record-demo-shots.mjs [--port <n>] [--only main|steal|sub|boxscore]');
      process.exit(0);
    } else {
      console.error(`[demo-shots] 未知參數：${arg}`);
      process.exit(2);
    }
  }
  if (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535) {
    console.error(`[demo-shots] --port 必須是 1-65535 的整數（收到：${opts.port}）`);
    process.exit(2);
  }
  if (opts.only && !['main', 'steal', 'sub', 'boxscore'].includes(opts.only)) {
    console.error(`[demo-shots] --only 只能是 main|steal|sub|boxscore（收到：${opts.only}）`);
    process.exit(2);
  }
  return opts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── vite dev server（埠探測 → spawn → 輪詢就緒 → 行程組清理）──────────────
function assertPortFree(port) {
  return new Promise((ok, bad) => {
    const probe = createServer();
    probe.once('error', (err) => {
      if (err.code === 'EADDRINUSE') bad(new Error(`埠 ${port} 已被占用，請改用 --port <其他埠>`));
      else bad(new Error(`無法檢查埠 ${port}：${err.message}`));
    });
    probe.listen(port, '127.0.0.1', () => probe.close(() => ok()));
  });
}

function startVite(port) {
  const child = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  const log = [];
  const push = (chunk) => {
    for (const line of String(chunk).split('\n')) if (line.trim()) log.push(line);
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
      throw new Error(`vite dev server 提前退出（code=${vite.state.code}）\n${tail}`);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, redirect: 'manual' });
      if (res.status < 500) return;
    } catch { /* 尚未就緒 */ } finally { clearTimeout(timer); }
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

// ── 假資料（僅 mock 層，不動 src/）─────────────────────────────────────────
const POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

/** 錄製快照：補上守位（換人面板階段 2 才看得到守位/現任投手徽標） */
function demoSnapshot() {
  const snap = H.buildRecordSnapshot();
  snap.homeLineup.forEach((row, i) => { row.position = POSITIONS[i] ?? ''; });
  snap.awayLineup.forEach((row, i) => { row.position = POSITIONS[i] ?? ''; });
  return snap;
}

/** 客隊名冊（helpers 預設回空 → 換人面板客隊禁用）；本檔另註冊較精確 route 覆寫成 3 人 */
const AWAY_ROSTER = Array.from({ length: 3 }, (_, i) => ({
  id: 301 + i,
  playerId: 301 + i,
  name: `客册${i + 1}`,
  number: String(30 + i),
}));

// ── 頁面輔助 ──────────────────────────────────────────────────────────────
function wireDiagnostics(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    console.log(`[${tag}][console.error] ${msg.text()}`);
  });
  page.on('pageerror', (err) => console.log(`[${tag}][pageerror] ${err.message}`));
}

/** 等進場動效收斂（排除 .qr-live-dot 的 qr-pulse 無限動效） */
async function settleAnimations(page, label) {
  try {
    await page.waitForFunction(() => {
      for (const anim of document.getAnimations()) {
        const timing = anim.effect?.getComputedTiming?.();
        if (!timing) continue;
        if (timing.iterations === Infinity) continue;
        if (anim.playState === 'finished' || anim.playState === 'idle') continue;
        const end = Number(timing.endTime);
        const cur = Number(anim.currentTime);
        if (Number.isFinite(end) && Number.isFinite(cur) && cur >= end) continue;
        return false;
      }
      return true;
    }, null, { timeout: SETTLE_TIMEOUT_MS, polling: 100 });
  } catch (err) {
    throw new Error(`進場動效未在 ${SETTLE_TIMEOUT_MS}ms 內收斂（${label}）：${err.message}`);
  }
}

/** 有效不透明度（自身 × 祖先鏈）守門：擋掉「元素存在但透明」的假綠 */
async function assertOpaque(page, selector, label) {
  const value = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    let v = 1;
    let node = el;
    while (node && node.nodeType === 1) {
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      const own = Number.parseFloat(cs.opacity);
      if (Number.isFinite(own)) v *= own;
      node = node.parentElement;
    }
    return v;
  }, selector);
  if (value === null) throw new Error(`「${label}」節點不存在（${selector}）`);
  if (value < 0.99) throw new Error(`「${label}」有效不透明度不足：${value.toFixed(3)}（${selector}）`);
  return value;
}

async function logGeometry(page, selector, label) {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      top: Math.round(r.top), bottom: Math.round(r.bottom),
      left: Math.round(r.left), right: Math.round(r.right),
      vw: window.innerWidth, vh: window.innerHeight,
    };
  }, selector);
  console.log(`    幾何 ${label}：${JSON.stringify(box)}`);
  return box;
}

async function newContext(browser, viewportKey, dark) {
  const { viewport, deviceScaleFactor } = VIEWPORTS[viewportKey];
  const { defaultBrowserType, ...deviceBase } = devices['Desktop Chrome'] ?? {};
  const context = await browser.newContext({
    ...deviceBase,
    locale: 'zh-CN',
    viewport,
    deviceScaleFactor,
  });
  await H.setAdminAuth(context);
  await context.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
  if (dark) await H.setDarkTheme(context);
  return context;
}

async function openPage(context, pageUrl, { snapshot, boxScore = null, tag }) {
  const page = await context.newPage();
  page.setDefaultTimeout(UI_TIMEOUT_MS);
  wireDiagnostics(page, tag);
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
  const m = await H.installQuickMocks(page, {
    snapshotJson: JSON.stringify(snapshot ?? demoSnapshot()),
    boxScore,
  });
  // 後註冊者優先：客隊名冊覆寫成 3 人（換人面板兩隊皆可選，展示較完整）
  await page.route('**/bsball-server/event/1/teams/15/roster-players*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 200, data: { restricted: false, players: AWAY_ROSTER } }),
  }));
  await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
  await page.locator('.qpp__key--ball').first().waitFor({ state: 'visible', timeout: UI_TIMEOUT_MS });
  return { page, m };
}

/** 完整頁面截圖（內部捲動容器展開＋動效收斂；沿用 helpers.captureRecordPage） */
async function captureFull(page, file, viewport, label) {
  await assertOpaque(page, '.qr-card--record', '錄製卡');
  const path = resolve(SHOT_DIR, file);
  await H.captureRecordPage(page, path, viewport);
  console.log(`  ✔ ${file}  （${label}）`);
  return path;
}

/**
 * 浮層截圖前把「背景頁」捲回頂端。
 * Playwright 的 click 會先 scrollIntoView，點 .qpp__more（位於錄製卡底部）會把
 * 內部捲動容器（390=.admin-body / 1440=.el-main.admin-main--mix）帶走，
 * 導致視口截圖裡頂部 header 被裁掉。浮層本體（.qst/.qsub，Teleport to body +
 * position:fixed）不受影響，故刻意排除其子樹，保留面板內部捲動的自然狀態。
 */
async function resetBackgroundScroll(page) {
  const before = await page.evaluate(() => {
    const overlays = ['.qst', '.qsub'].map((s) => document.querySelector(s)).filter(Boolean);
    const inOverlay = (el) => overlays.some((o) => o.contains(el));
    const moved = [];
    for (const el of document.querySelectorAll('*')) {
      if (el.scrollTop > 0 && !inOverlay(el)) {
        moved.push(`${el.className || el.tagName}=${el.scrollTop}`);
        el.scrollTop = 0;
      }
    }
    window.scrollTo(0, 0);
    return moved;
  });
  if (before.length) console.log(`    背景捲動復位：${before.join('、')}`);
}

/** 視口截圖（浮層情境：底部面板須貼齊視口底部，不可 fullPage） */
async function captureViewport(page, file, label) {
  await resetBackgroundScroll(page);
  await settleAnimations(page, label);
  const path = resolve(SHOT_DIR, file);
  await page.screenshot({ path, animations: 'disabled' });
  console.log(`  ✔ ${file}  （${label}）`);
  return path;
}

async function assertDark(page) {
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (!isDark) throw new Error('深色主題未套用（documentElement 無 dark class）');
}

// ── 場景 ① 主錄製介面（T1 狀態條）─────────────────────────────────────────
async function runMain(browser, pageUrl, shots) {
  const state = '1 出局 + 一壘有人 + B1/S1（球數燈 S/B/O 皆亮、局數 chip「1上」）';
  for (const [viewportKey, dark] of [
    ['mobile', false], ['mobile', true], ['desktop', false], ['desktop', true],
  ]) {
    const tag = `main-${viewportKey}-${dark ? 'dark' : 'light'}`;
    const { viewport } = VIEWPORTS[viewportKey];
    const context = await newContext(browser, viewportKey, dark);
    const { page } = await openPage(context, pageUrl, { tag });
    if (dark) await assertDark(page);

    await H.recordStrikeoutSwing(page); // 1 出局（O 燈亮）
    await H.clickPad(page, 'ball', 4); // 保送客2 → 一壘有人
    await H.clickPad(page, 'ball', 1); // B1
    await H.clickPad(page, 'strike', 1); // S1
    await page.locator('.qsb').first().waitFor({ state: 'visible' });
    await logGeometry(page, '.qsb', '狀態列 .qsb');

    const file = `demo-main-${viewportKey === 'mobile' ? '390' : '1440'}-${dark ? 'dark' : 'light'}.png`;
    shots.push(await captureFull(page, file, viewport, `主錄製介面 · ${state}`));
    await context.close();
  }

  // 加碼：1 局下（局數 chip「1下」）——三振三次翻局
  {
    const { viewport } = VIEWPORTS.mobile;
    const context = await newContext(browser, 'mobile', false);
    const { page } = await openPage(context, pageUrl, { tag: 'main-bottom' });
    await H.recordStrikeoutSwing(page);
    await H.recordStrikeoutSwing(page);
    await H.recordStrikeoutSwing(page); // 3 出局 → 翻局
    await page.locator('.qsb__inning-label').first().waitFor({ state: 'visible' });
    const label = (await page.locator('.qsb__inning-label').first().innerText()).trim();
    console.log(`    局數 chip：${label}`);
    shots.push(await captureFull(page, 'demo-main-390-inning-bottom.png', viewport, `主錄製介面 · 局數 chip「${label}」`));
    await context.close();
  }
}

// ── 場景 ② 盜壘面板（QrStealSheet）───────────────────────────────────────
async function runSteal(browser, pageUrl, shots) {
  for (const viewportKey of ['mobile', 'desktop']) {
    const w = viewportKey === 'mobile' ? '390' : '1440';
    const context = await newContext(browser, viewportKey, false);
    const { page } = await openPage(context, pageUrl, { tag: `steal-${viewportKey}` });

    await H.clickPad(page, 'ball', 4); // 保送客1 → 一壘有人
    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '盗垒' }).click();
    await page.locator('.qst__sheet').waitFor({ state: 'visible' });
    await assertOpaque(page, '.qst__sheet', '盜壘面板');
    await logGeometry(page, '.qst__sheet', '盜壘面板 .qst__sheet');
    shots.push(await captureViewport(page, `demo-steal-${w}-list.png`, `盜壘面板階段1 跑者清單（${w}）`));

    await page.locator('.qst__row').first().click(); // 階段 2：SB/CS 二擇
    await page.locator('.qst__ask').waitFor({ state: 'visible' });
    await assertOpaque(page, '.qst__sheet', '盜壘面板（階段2）');
    shots.push(await captureViewport(page, `demo-steal-${w}-ask.png`, `盜壘面板階段2 SB/CS 二擇（${w}）`));
    await context.close();
  }
}

// ── 場景 ③ 換人面板（QrSubSheet）──────────────────────────────────────────
async function runSub(browser, pageUrl, shots) {
  const plan = [
    { viewportKey: 'mobile', steps: [1, 2, 3, 4] },
    { viewportKey: 'desktop', steps: [1, 4] },
  ];
  const stepLabel = {
    1: '階段1 選球隊',
    2: '階段2 選槽位（換下＝現任占用者）',
    3: '階段3 選換上球員（名冊池）',
    4: '階段4 確認摘要',
  };
  for (const { viewportKey, steps } of plan) {
    const w = viewportKey === 'mobile' ? '390' : '1440';
    const context = await newContext(browser, viewportKey, false);
    const { page } = await openPage(context, pageUrl, { tag: `sub-${viewportKey}` });

    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await page.locator('.qsub__sheet').waitFor({ state: 'visible' });

    if (steps.includes(1)) {
      await assertOpaque(page, '.qsub__sheet', '換人面板（階段1）');
      await logGeometry(page, '.qsub__sheet', '換人面板 .qsub__sheet');
      shots.push(await captureViewport(page, `demo-sub-${w}-step1-team.png`, `換人面板 ${stepLabel[1]}（${w}）`));
    }
    await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
    if (steps.includes(2)) {
      await page.locator('.qsub__row').first().waitFor({ state: 'visible' });
      shots.push(await captureViewport(page, `demo-sub-${w}-step2-slot.png`, `換人面板 ${stepLabel[2]}（${w}）`));
    }
    await page.locator('.qsub__row', { hasText: '第2棒' }).click();
    if (steps.includes(3)) {
      await page.locator('.qsub__row', { hasText: '主册10' }).waitFor({ state: 'visible' });
      shots.push(await captureViewport(page, `demo-sub-${w}-step3-pool.png`, `換人面板 ${stepLabel[3]}（${w}）`));
    }
    await page.locator('.qsub__row', { hasText: '主册10' }).click();
    await page.locator('.qsub__summary').waitFor({ state: 'visible' });
    if (steps.includes(4)) {
      await assertOpaque(page, '.qsub__sheet', '換人面板（階段4）');
      shots.push(await captureViewport(page, `demo-sub-${w}-step4-confirm.png`, `換人面板 ${stepLabel[4]}（${w}）`));
    }
    await context.close();
  }
}

// ── 場景 ④ 賽後記分表（QrBoxScore）───────────────────────────────────────
async function runBoxScore(browser, pageUrl, shots) {
  for (const [viewportKey, dark] of [
    ['mobile', false], ['mobile', true], ['desktop', false], ['desktop', true],
  ]) {
    const tag = `boxscore-${viewportKey}-${dark ? 'dark' : 'light'}`;
    const { viewport } = VIEWPORTS[viewportKey];
    const context = await newContext(browser, viewportKey, dark);
    const { page, m } = await openPage(context, pageUrl, {
      tag,
      boxScore: H.buildBoxScoreData(),
    });
    if (dark) await assertDark(page);

    await H.finishGameAndAwaitFinal(page, m); // 兩次點擊結束比賽 → final 雙寫
    await page.locator('.qbx').waitFor({ state: 'visible', timeout: UI_TIMEOUT_MS });
    await page.locator('.qbx .line-score-table').waitFor({ state: 'visible', timeout: UI_TIMEOUT_MS });
    await page.locator('.qbx .box-table-batters.box-table-away').waitFor({ state: 'visible' });
    await settleAnimations(page, tag);
    await logGeometry(page, '.qbx', '記分表 .qbx');

    const file = `demo-boxscore-${viewportKey === 'mobile' ? '390' : '1440'}-${dark ? 'dark' : 'light'}.png`;
    shots.push(await captureFull(page, file, viewport, `賽後記分表 · 完賽 final 保存成功（${tag}）`));
    await context.close();
  }
}

// ── 主流程 ────────────────────────────────────────────────────────────────
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const baseUrl = `http://127.0.0.1:${opts.port}/bs-ball/`;
  const pageUrl = `${baseUrl}bs-ball/admin/events/1/games/10/quick`;

  let vite = null;
  let browser = null;
  let cleaned = false;
  const cleanup = async () => {
    if (cleaned) return;
    cleaned = true;
    try { await browser?.close(); } catch { /* 已關閉 */ }
    await killVite(vite);
  };
  process.on('exit', () => {
    const pid = vite?.child?.pid;
    if (pid && vite.child.exitCode === null) {
      try { process.kill(-pid, 'SIGKILL'); } catch { /* 已消失 */ }
    }
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, async () => {
      console.log(`\n[demo-shots] 收到 ${sig}，清理中…`);
      await cleanup();
      process.exit(0);
    });
  }

  const shots = [];
  try {
    await assertPortFree(opts.port);
    console.log(`[demo-shots] 啟動 vite dev server：127.0.0.1:${opts.port}（cwd=${ROOT}）`);
    vite = startVite(opts.port);
    await waitForServer(baseUrl, vite);
    console.log('[demo-shots] dev server 就緒');
    await mkdir(SHOT_DIR, { recursive: true });

    browser = await chromium.launch({
      headless: true,
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
        : {}),
    });

    const groups = {
      main: runMain,
      steal: runSteal,
      sub: runSub,
      boxscore: runBoxScore,
    };
    for (const [name, fn] of Object.entries(groups)) {
      if (opts.only && opts.only !== name) continue;
      console.log(`\n── 場景：${name} ──`);
      await fn(browser, pageUrl, shots);
    }

    console.log('\n==== 產出清單 ====');
    for (const p of shots) console.log(p);
    console.log(`共 ${shots.length} 張`);
    await cleanup();
    return 0;
  } catch (err) {
    console.error(`[demo-shots] 失敗：${err.message}`);
    console.error(err.stack ?? '');
    await cleanup();
    return 1;
  }
}

main().then((code) => process.exit(code));
