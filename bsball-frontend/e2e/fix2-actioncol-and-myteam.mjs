// 任务 #45 实测脚本（真实 Chromium）：
// Part A：设定开关「固定操作列」显式 off（localStorage fixedOperationColumn:false）时，
//         1440 视口赛程列表操作栏仍 sticky 固定且含「快速记录」按钮，并可点击进入快速记录页。
// Part B：teamIds 非空但无 team_manager 角色码且未获 /admin/events 菜单的 persona，
//         MY TEAM 页点「快速记录」→ 出预判 toast 且不导航（不再被守卫拦成死路）。
// 复用 quick-record-helpers.js 认证 fixture 与 mock 安装器；沿 my-team-page.spec.js / gate.spec 范式。
// 用法：node e2e/fix2-actioncol-and-myteam.mjs [--base-url http://127.0.0.1:3410/bs-ball/]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';
import * as H from './quick-record-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SHOT_DIR = path.resolve(ROOT, 'e2e/__screenshots__/account-binding');
fs.mkdirSync(SHOT_DIR, { recursive: true });

function parseArgs(argv) {
  const out = { baseUrl: process.env.E2E_BASE_URL || 'http://127.0.0.1:3410/bs-ball/' };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--base-url') out.baseUrl = argv[i + 1];
  }
  return out;
}
const args = parseArgs(process.argv);

const GAMES_URL = '/bs-ball/bs-ball/admin/events/1/games';
const MY_TEAM_URL = '/bs-ball/bs-ball/my-team';
const QUICK_URL_RE = /\/admin\/events\/1\/games\/10\/quick$/;
const DEADPATH_TOAST = '未获赛事菜单权限';
const GUARD_TOAST = '无权访问该页面';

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
const USER = H.AUTH_FIXTURES.teamManagerQuick;

// Minor 5 死路 persona：teamIds 非空（有管理球队）＋quick_record feature（MY TEAM 资格达标、按钮可见），
// 但无 team_manager 角色码且菜单只授 teams/players（无 events=24、无父级 4 → canAccess('/admin/events')=false）。
const NO_MENU_PERSONA = {
  id: 5, tenantCode: 'bs-ball', username: 'tm-bound-norole', nickname: '球队管理员丙',
  roleCodes: ['user'], teamIds: [12], features: ['quick_record'],
  perms: [], menuIds: [20, 22], menuPaths: ['/admin/teams', '/admin/players'],
};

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

async function measureOpCol(page) {
  return page.evaluate(() => {
    const cells = [...document.querySelectorAll('.el-table__row .col-operation')];
    const btn = cells
      .map((c) => c.querySelector('button'))
      .filter(Boolean)
      .map((b) => ({ text: (b.textContent || '').trim(), box: b.getBoundingClientRect() }))
      .find((b) => b.text === '快速记录');
    return {
      fixedRightCells: document.querySelectorAll('.el-table-fixed-column--right, .el-table__fixed-right').length,
      quickBtn: btn ? { x: Math.round(btn.box.x), right: Math.round(btn.box.right), width: Math.round(btn.box.width) } : null,
    };
  });
}

// ── Part A：开关 off 时赛程列表操作栏仍固定（1440 × light/dark）────────────
async function runGames(browser, { dark }) {
  const tag = `games-1440-${dark ? 'dark' : 'light'}`;
  const shotPath = path.join(SHOT_DIR, `fix2-${tag}.png`);
  const result = { tag, shotPath, ok: false };
  const { defaultBrowserType, ...deviceBase } = devices['Desktop Chrome'] ?? {};
  const context = await browser.newContext({
    ...deviceBase,
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
  });
  try {
    await H.setAdminAuth(context, USER);
    await context.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
    // 显式把「固定操作列」开关关到 off（settings store 与该 localStorage 键对齐）
    await context.addInitScript((theme) => {
      localStorage.setItem('bs-ball-admin-settings', JSON.stringify({ theme, fixedOperationColumn: false }));
    }, dark ? 'dark' : 'light');
    const page = await context.newPage();
    await H.installQuickMocks(page, {
      snapshotJson: JSON.stringify(H.buildRecordSnapshot()),
      authUser: USER,
    });
    await setupGamesList(page);

    await page.goto(new URL(GAMES_URL, args.baseUrl).toString());
    await expect(page.getByText('闸门 E2E 赛事').first()).toBeVisible({ timeout: 20000 });
    const row = page.locator('.el-table__row').filter({ hasText: '10' }).first();
    const btn = row.getByRole('button', { name: '快速记录' });
    await expect(btn).toBeVisible({ timeout: 15000 });

    if (dark) {
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (!isDark) throw new Error('深色主題未套用');
    }
    // 開關 off 的實錘：settings store 讀回 false
    const setting = await page.evaluate(() => {
      try { return JSON.parse(localStorage.getItem('bs-ball-admin-settings') || '{}').fixedOperationColumn; } catch { return 'unreadable'; }
    });
    if (setting !== false) throw new Error(`fixedOperationColumn 開關應為 off（實測 ${setting}）`);

    await page.waitForTimeout(300);
    const m = await measureOpCol(page);
    result.metrics = m;
    if (!m.fixedRightCells) throw new Error('開關 off 下操作欄未固定（無 fixed-right sticky 儲存格）——回歸！');
    if (!m.quickBtn || m.quickBtn.x < 0 || m.quickBtn.right > 1440) {
      throw new Error(`快速記錄按鈕不在視口內：${JSON.stringify(m.quickBtn)}`);
    }
    console.log(`[${tag}] 開關off=${setting} fixedCells=${m.fixedRightCells} 按鈕=${JSON.stringify(m.quickBtn)}`);

    await page.screenshot({ path: shotPath, animations: 'disabled' });
    result.shotSaved = fs.existsSync(shotPath);
    console.log(`[${tag}] 截圖已存：${shotPath}`);

    await btn.click();
    await expect(page).toHaveURL(QUICK_URL_RE, { timeout: 20000 });
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 20000 });
    result.clickedIntoQuick = true;
    console.log(`[${tag}] 點擊快速記錄 → 進入錄製頁 OK`);
    result.ok = true;
  } finally {
    await context.close();
  }
  return result;
}

// ── Part B：死路 persona 点 MY TEAM 快速记录 → toast 且不导航 ───────────────
async function runMyTeam(browser) {
  const tag = 'myteam-deadpath-1440';
  const shotPath = path.join(SHOT_DIR, `fix2-${tag}.png`);
  const result = { tag, shotPath, ok: false };
  const { defaultBrowserType, ...deviceBase } = devices['Desktop Chrome'] ?? {};
  const context = await browser.newContext({
    ...deviceBase,
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
  });
  try {
    await H.setAdminAuth(context, NO_MENU_PERSONA);
    await context.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
    const page = await context.newPage();
    // my-team mocks：managedTeams 两队 + 名册/数据（沿 my-team-page.spec.js openMyTeam 先例）
    await H.installQuickMocks(page, {
      authUser: NO_MENU_PERSONA,
      managedTeams: [{ id: 12, name: '主队E2E', shortName: '主E2E', logo: '', leagueId: 1 }],
      playerStats: { 12: { list: [], total: 0, meta: {} } },
      rosters: { 12: [] },
    });

    await page.goto(new URL(MY_TEAM_URL, args.baseUrl).toString());
    const quickBtn = page.locator('[data-testid="my-team-quick-record"]');
    await expect(quickBtn).toBeVisible({ timeout: 20000 });
    const beforeUrl = page.url();

    await quickBtn.click();
    // 预判分支 toast：页面文案为「未获赛事菜单权限…」，且守卫文案「无权访问该页面」不得出现
    await expect(page.getByText(DEADPATH_TOAST).first()).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(GUARD_TOAST)).toHaveCount(0);
    if (page.url() !== beforeUrl) {
      throw new Error(`點擊後發生了導航：${beforeUrl} → ${page.url()}`);
    }
    console.log(`[${tag}] toast「…${DEADPATH_TOAST}…」已出現、守衛攔截文案未出現、URL 未變（${beforeUrl}）`);

    await page.screenshot({ path: shotPath, animations: 'disabled' });
    result.shotSaved = fs.existsSync(shotPath);
    console.log(`[${tag}] 截圖已存：${shotPath}`);
    result.ok = true;
  } finally {
    await context.close();
  }
  return result;
}

// ── 主流程 ──────────────────────────────────────────────────────────
const browser = await chromium.launch();
const results = [];
let failed = 0;
for (const combo of [{ dark: false }, { dark: true }]) {
  try {
    results.push(await runGames(browser, combo));
  } catch (err) {
    failed += 1;
    const tag = `games-1440-${combo.dark ? 'dark' : 'light'}`;
    console.error(`[${tag}] FAIL: ${err && err.message ? err.message.split('\n')[0] : err}`);
    results.push({ tag, ok: false, error: String(err && err.message ? err.message.split('\n')[0] : err) });
  }
}
try {
  results.push(await runMyTeam(browser));
} catch (err) {
  failed += 1;
  console.error(`[myteam-deadpath-1440] FAIL: ${err && err.message ? err.message.split('\n')[0] : err}`);
  results.push({ tag: 'myteam-deadpath-1440', ok: false, error: String(err && err.message ? err.message.split('\n')[0] : err) });
}
await browser.close();

console.log('\n=== 匯總 ===');
for (const r of results) {
  console.log(r.ok ? `✔ ${r.tag}：截圖=${r.shotPath}` : `✘ ${r.tag}：${r.error || '未知錯誤'}`);
}
if (failed > 0) {
  console.error(`\n${failed} 項失敗`);
  process.exit(1);
}
console.log('\n全部通過');
