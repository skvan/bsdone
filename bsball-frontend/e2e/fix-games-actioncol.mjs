// 任务 #43：Games.js 赛程列表操作栏 1440/1280 视口可见性实测（真实 Chromium）。
// 复用 quick-record-helpers.js 认证 fixture 与 mock 安装器；列表页 mock 沿 quick-record-gate.spec.js setupGamesList 范式。
// 断言口径（吸取 #770 截图假绿教训）：DOM isVisible 不含视口裁剪，必须以 boundingBox 在视口内 ＋ 真实 click 进入快速记录页双证。
// 用法：node e2e/fix-games-actioncol.mjs [--base-url http://127.0.0.1:3410/bs-ball/] [--width 1440] [--dark-only]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';
import * as H from './quick-record-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SHOT_DIR = path.resolve(ROOT, 'e2e/__screenshots__/account-binding');
fs.mkdirSync(SHOT_DIR, { recursive: true });

// ── CLI 参数 ────────────────────────────────────────────────────────
function parseArgs(argv) {
  const out = { baseUrl: process.env.E2E_BASE_URL || 'http://127.0.0.1:3410/bs-ball/', width: null, darkOnly: false };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--base-url') out.baseUrl = argv[i + 1];
    else if (argv[i] === '--width') out.width = Number(argv[i + 1]);
    else if (argv[i] === '--dark-only') out.darkOnly = true;
  }
  return out;
}
const args = parseArgs(process.argv);

const GAMES_URL = '/bs-ball/bs-ball/admin/events/1/games';
const QUICK_URL_RE = /\/admin\/events\/1\/games\/10\/quick$/;

// 行数据与 gate.spec (a) 用例一致：id 10 live，quick mock 服务 gameId 10 快照
function gameRow(overrides = {}) {
  return {
    id: 10, eventId: 1, homeTeamId: 12, awayTeamId: 15,
    homeTeamName: '主队E2E', awayTeamName: '客队E2E',
    gameday: '2026-12-01', gameTime: '2026-12-01 12:00:00', gameNumber: 1,
    venue: 'E2E Park', status: 'live', gameMode: 'BASEBALL', totalInnings: 9,
    homeScore: 0, awayScore: 0, hasLiveSnapshot: false,
    createdAt: '2026-12-01T00:00:00', updatedAt: '2026-12-01T00:00:00',
    ...overrides,
  };
}
const ROW = gameRow();
const USER = H.AUTH_FIXTURES.teamManagerQuick; // 主目标 persona：team_manager + quick_record + teamIds 非空

// ── 列表页 mock（后注册优先；未命中 fallback 到 installQuickMocks）────────
async function setupGamesList(page) {
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace('/bsball-server', '');
    let data = [];
    let matched = true;
    if (p === '/auth/me') data = USER;
    else if (p === '/event/1') data = { id: 1, name: '闸门 E2E 赛事', gameMode: 'BASEBALL', specialRules: {} };
    else if (p === '/team/select-options') {
      data = [{ id: 12, name: '主队E2E', tenantId: 1 }, { id: 15, name: '客队E2E', tenantId: 1 }];
    } else if (p === '/game/list') data = { list: [ROW], total: 1 };
    else if (p === '/event/1/game-team-options') data = [];
    else if (p === '/stadium/list') data = { list: [], total: 0 };
    else matched = false;
    if (!matched) return route.fallback();
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    });
  });
}

// ── DOM 量测：按钮盒、表格容器、滚动容器、fixed 列 sticky 佐证 ────────────
async function measure(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const table = document.querySelector('.admin-page .el-table, .el-table');
    const tableBox = table ? table.getBoundingClientRect() : null;
    const wrapper = document.querySelector('.el-table__body-wrapper');
    const cells = [...document.querySelectorAll('.el-table__row .col-operation')];
    const btn = cells
      .map((c) => c.querySelector('button'))
      .filter(Boolean)
      .map((b) => ({ text: (b.textContent || '').trim(), box: b.getBoundingClientRect() }));
    const th = [...document.querySelectorAll('.el-table__header th.col-operation')]
      .map((h) => h.getBoundingClientRect());
    return {
      viewportWidth: vw,
      tableBox: tableBox ? { x: tableBox.x, right: tableBox.right, width: tableBox.width } : null,
      wrapper: wrapper ? {
        clientWidth: wrapper.clientWidth, scrollWidth: wrapper.scrollWidth,
        overflowX: getComputedStyle(wrapper).overflowX,
        scrollLeft: wrapper.scrollLeft,
      } : null,
      fixedRightCells: document.querySelectorAll('.el-table-fixed-column--right, .el-table__fixed-right').length,
      opButtons: btn.map((b) => ({ text: b.text, x: Math.round(b.box.x), right: Math.round(b.box.right), width: Math.round(b.box.width) })),
      opHeader: th.map((b) => ({ x: Math.round(b.x), right: Math.round(b.right) })),
    };
  });
}

function inViewport(box, vw) {
  return box && box.x >= 0 && box.x + box.width <= vw;
}

// ── 单一组合执行 ────────────────────────────────────────────────────
async function runCombo(browser, { width, height, dark }) {
  const tag = `${width}-${dark ? 'dark' : 'light'}`;
  const shotPath = path.join(SHOT_DIR, `fix-games-actioncol-${tag}.png`);
  const result = { tag, width, dark, shotPath, ok: false };
  const { defaultBrowserType, ...deviceBase } = devices['Desktop Chrome'] ?? {};
  const context = await browser.newContext({
    ...deviceBase,
    viewport: { width, height },
    locale: 'zh-CN',
  });
  try {
    await H.setAdminAuth(context, USER);
    await context.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
    if (dark) await H.setDarkTheme(context);
    const page = await context.newPage();
    // quick mock 先注册（/game/10、live-snapshot）；列表 mock 后注册优先，未命中 fallback 穿透
    await H.installQuickMocks(page, {
      snapshotJson: JSON.stringify(H.buildRecordSnapshot()),
      authUser: USER,
    });
    await setupGamesList(page);

    await page.goto(new URL(GAMES_URL, args.baseUrl).toString());
    await expect(page.getByText('闸门 E2E 赛事').first()).toBeVisible({ timeout: 20000 });

    const row = page.locator('.el-table__row').filter({ hasText: '10' }).first();
    const btn = row.getByRole('button', { name: '快速记录' });
    await expect(btn).toBeVisible({ timeout: 15000 }); // DOM 可见（不含视口裁剪）

    if (dark) {
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (!isDark) throw new Error('深色主題未套用（documentElement 無 dark class）');
    }
    // 动效收敛后再量测/截图（animations:'disabled' 双保险）
    await page.waitForTimeout(300);

    const m = await measure(page);
    result.metrics = m;
    const box = await btn.boundingBox();
    result.buttonBox = box ? { x: Math.round(box.x), right: Math.round(box.x + box.width), width: Math.round(box.width), y: Math.round(box.y) } : null;
    result.inViewport = inViewport(box, width);
    console.log(`[${tag}] 按钮盒=${JSON.stringify(result.buttonBox)} 视口宽=${width} 視口內=${result.inViewport}`);
    console.log(`[${tag}] 量測=${JSON.stringify(m)}`);

    if (!result.inViewport) {
      throw new Error(`快速记录按钮超出可视区：${JSON.stringify(result.buttonBox)} vs 视口宽 ${width}`);
    }

    await page.screenshot({ path: shotPath, animations: 'disabled' });
    result.shotSaved = fs.existsSync(shotPath);
    console.log(`[${tag}] 截图已存：${shotPath}（存在=${result.shotSaved}）`);

    // 真实点击 → 进入快速记录页（可点击性证明）
    await btn.click();
    await expect(page).toHaveURL(QUICK_URL_RE, { timeout: 20000 });
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 20000 });
    result.clickedIntoQuick = true;
    console.log(`[${tag}] 點擊快速記錄 → 進入錄製頁 OK（.qpp__key--ball 可見）`);
    result.ok = true;
  } finally {
    await context.close();
  }
  return result;
}

// ── 主流程 ──────────────────────────────────────────────────────────
const ALL = [
  { width: 1440, height: 900, dark: false },
  { width: 1440, height: 900, dark: true },
  { width: 1280, height: 800, dark: false },
  { width: 1280, height: 800, dark: true },
];
const combos = args.darkOnly ? ALL.filter((c) => c.dark) : ALL;
if (args.width) for (const c of combos) c.width = args.width;

const browser = await chromium.launch();
const results = [];
let failed = 0;
for (const combo of combos) {
  try {
    results.push(await runCombo(browser, combo));
  } catch (err) {
    failed += 1;
    const tag = `${combo.width}-${combo.dark ? 'dark' : 'light'}`;
    console.error(`[${tag}] FAIL: ${err && err.message ? err.message.split('\n')[0] : err}`);
    results.push({ tag, ok: false, error: String(err && err.message ? err.message.split('\n')[0] : err) });
  }
}
await browser.close();

console.log('\n=== 匯總 ===');
for (const r of results) {
  if (r.ok) {
    console.log(`✔ ${r.tag}：按鈕視口內（${JSON.stringify(r.buttonBox)}）、截圖=${r.shotPath}、點擊進 quick 頁 OK`);
  } else {
    console.log(`✘ ${r.tag}：${r.error || '未知錯誤'}`);
  }
}
if (failed > 0) {
  console.error(`\n${failed}/${combos.length} 組合失敗`);
  process.exit(1);
}
console.log(`\n全部 ${combos.length} 組合通過`);
