import { test, expect } from '@playwright/test';

// 【先红回归 spec】Issue #399 / #457：打席得分行的归属与当前块头部垒包残留。
//
// 场景 A（安打送分，拖拽回本垒）：
//   B1 三垒安打 → B2 三振 → B3 一垒安打（三垒跑者留垒）→ 拖拽三垒跑者回本垒
//   （rdm 安全菜单「上一棒内推进（有打点）」）→ B4 开打记一颗坏球（#869：须在投出下一球前记录）
//   → 得分行写入
//   期望：得分行归属第 3 棒打席块；第 4 棒块头部不残留「三垒有人」。
//   实际（v2.6/dev 74cc66c6）：得分行落在第 4 棒块；第 4 棒块头部 3B 亮。
//   根因：得分行无「第N棒」打者键，buildPitchBlocks 按时间序把 B4 打席动作之后
//   写入的得分行归入最近打席块（第 4 棒当前块）；activeAbContext.basesBefore
//   快照于 B4 入场时（三垒跑者尚在），得分后不回写 → 头部垒包残留三垒有人。
//
// 场景 B（满垒保送）：
//   B1/B2/B3 连续一垒安打 → B4 四坏球 → 确认队列（.hsc-inline）逐项「安全」→ 挤回得分。
//   当前形态：得分文案以 tail 合并在第 4 棒 BB 行（归属天然正确）。
//   本例为回归保护：Phase 2 调整分组逻辑时不得破坏该 tail 归属形态。

const positions = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const players = [1, 2].flatMap((teamId) => positions.map((position, index) => ({
  id: teamId * 100 + index + 1,
  name: `T${teamId}P${index + 1}`,
  number: String(index + 1),
  teamId,
  position,
  positions: [position]
})));

const zeroStats = () => ({
  batting: { ab: 0, r: 0, h: 0, rbi: 0, bb: 0, hbp: 0, so: 0, sf: 0, sh: 0, sb: 0, cs: 0 },
  pitching: { ip: 0, np: 0, pitchH: 0, er: 0, pitchBbHp: 0, pitchSo: 0, pitchHr: 0 },
  fielding: { po: 0, a: 0, e: 0 }
});

const stats = players.map((player, index) => ({
  teamId: player.teamId,
  playerId: player.id,
  position: player.position,
  number: player.number,
  battingOrder: index % positions.length + 1,
  listOrder: index,
  ...zeroStats()
}));

async function setupLiveGame(page, hooks = {}) {
  await page.addInitScript(() => {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('bs-ball-live-'))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e'
    }));
  });

  await page.route('**/bsball-server/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/event/1') data = { id: 1, name: 'Local E2E Event' };
    else if (path === '/team/select-options') data = [
      { id: 1, name: 'Home', tenantId: 1 }, { id: 2, name: 'Away', tenantId: 1 }
    ];
    else if (path === '/game/10') data = {
      id: 10, eventId: 1, homeTeamId: 1, awayTeamId: 2, status: 'live',
      gameMode: 'BASEBALL', inning: 1, topBottom: 'top', homeScore: 0, awayScore: 0
    };
    else if (path === '/game/10/stats') data = { list: stats, total: stats.length };
    else if (path === '/game/10/live-snapshot' && request.method() === 'GET') {
      data = { snapshotJson: hooks.lastSnapshotJson ?? '' };
    } else if (path === '/game/10/live-snapshot' && request.method() === 'POST') {
      hooks.savedSnapshots.push(request.postDataJSON().snapshotJson);
      data = { snapshotJson: '' };
    } else if (path === '/game/10/earned-runs/reconstruct') {
      data = { pitcherAbsoluteTotals: { 101: { runs: 0, earnedRuns: 0, unearnedRuns: 0, pendingRuns: 0 } } };
    } else if (path === '/game/10/save-live') data = { success: true };
    else if (/^\/event\/1\/teams\/[12]\/roster-players$/.test(path)) data = { restricted: false, players: [] };
    else if (path === '/player/list') {
      const teamId = Number(url.searchParams.get('teamId') ?? 1);
      const list = players.filter((player) => player.teamId === teamId);
      data = { list, total: list.length };
    } else if (path === '/stadium/list') data = { list: [], total: 0 };
    else if (/^\/team\/[12]$/.test(path)) {
      const id = Number(path.split('/').at(-1));
      data = { id, name: id === 1 ? 'Home' : 'Away' };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });

  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/10/live');
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
}

async function pickHit(page, bipType, resultText) {
  await page.getByRole('button', { name: '击出' }).click();
  await page.waitForTimeout(600);
  // 第一列：击球形态；第二列：结果
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: new RegExp(`^${bipType}$`) }).first().click();
  await page.waitForTimeout(600);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: new RegExp(`^${resultText}$`) }).first().click();
  await page.waitForTimeout(600);
  const skip = page.getByRole('button', { name: '跳过' });
  let guard = 0;
  while (await skip.count() && guard++ < 3) {
    await skip.first().click();
    await page.waitForTimeout(600);
  }
}

async function strikeout(page) {
  const strike = page.locator('button[title="挥空（计好球）Swing & Miss"]');
  await strike.click();
  await strike.click();
  await strike.click();
  const flowBar = page.locator('.les-flow-card');
  await expect(flowBar).toBeVisible();
  await page.waitForTimeout(350);
  await flowBar.getByRole('button', { name: '挥空三振' }).click();
  await expect(flowBar).toBeHidden();
}

async function recordBall(page) {
  await page.locator('button[title="坏球 Ball"]').click();
  await page.waitForTimeout(300);
}

async function dragRunnerHome(page, runnerChipText) {
  const chip = page.locator('.runners-group g').filter({ hasText: runnerChipText }).first();
  await expect(chip).toBeVisible({ timeout: 10000 });
  // 默认视口 720 高时场地底部（三垒/本垒跑者）在首屏外，先滚动到可见区域
  await chip.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await page.waitForTimeout(150);
  const cb = await chip.boundingBox();
  const start = { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.move(start.x + 28, start.y + 28, { steps: 5 });
  await page.waitForTimeout(150);
  // 用实际的本垒落点区（上半=安全）定位，避免 SVG preserveAspectRatio 留白导致固定坐标偏移
  const zone = page.locator('rect.runner-drop-zone-rect[data-base="4"]:visible').first();
  await expect(zone).toBeVisible({ timeout: 10000 });
  const zb = await zone.boundingBox();
  await page.mouse.move(zb.x + zb.width / 2, zb.y + zb.height * 0.22, { steps: 12 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(700);
}

// 打开观赛页「实时动态」tab，读取每个打席块：
// order/name/summary 文本、块头垒包（watch-bases rect DOM 序：3B → 2B → 1B）、块内行文本
async function readWatchBlocks(page) {
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/10/watch?source=server');
  await page.waitForTimeout(1500);
  const atbatTab = page.getByText('实时动态').first();
  if (await atbatTab.count()) {
    await atbatTab.click().catch(() => {});
    await page.waitForTimeout(600);
  }
  return page.evaluate(() => {
    const items = [...document.querySelectorAll('.pbp-atbat-collapse .el-collapse-item')];
    return items.map((item) => ({
      order: item.querySelector('.pbp-atbat-order')?.textContent.trim() ?? null,
      name: item.querySelector('.pbp-atbat-name')?.textContent.trim() ?? null,
      summary: item.querySelector('.pbp-atbat-summary')?.textContent.trim() ?? null,
      bases: [...item.querySelectorAll('.watch-bases rect')].map((r) => /--on/.test(r.getAttribute('class') ?? '')),
      lines: [...item.querySelectorAll('.pbp-pitch-item')].map((li) => li.textContent.trim())
    }));
  });
}

test('issue-457 A: 安打送分的得分行应归属第3棒打席块，第4棒块头部不残留三垒有人', async ({ page }) => {
  const hooks = { savedSnapshots: [] };
  await setupLiveGame(page, hooks);

  // B1 三垒安打（平飞球）→ T2P1 上三垒
  await pickHit(page, '平飞球', '三垒安打');
  // B2 三振
  await strikeout(page);
  // B3 一垒安打（滚地球）：三垒跑者留垒，T2P3 上一垒
  await pickHit(page, '滚地球', '一垒安打');
  // #869：拖拽三垒跑者（chip 文本为背号 "#1"）回本垒 → rdm 安全菜单「上一棒内推进（有打点）」
  // 须在投手投出下一球前记录（投出下一球后菜单不再提供该原因）
  await dragRunnerHome(page, '#1');
  const rdmItems = page.locator('.rdm__item');
  const rbi = rdmItems.filter({ hasText: '有打点' });
  await expect(rbi.first(), '投手尚未投出下一球时应显示「上一棒内推进（有打点）」').toBeVisible();
  await rbi.first().click();
  await page.waitForTimeout(600);
  // B4 开打：记一颗坏球，让第4棒打席块出现
  await recordBall(page);

  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(0);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);

  const blocks = await readWatchBlocks(page);
  const b4 = blocks.filter((b) => b.order === '第4棒');
  expect(b4.length, '应存在第4棒打席块').toBeGreaterThan(0);

  // 信号自检：第4棒块头部应显示一垒有人（B3 安打上垒的 T2P3），确保块定位正确
  for (const b of b4) {
    expect(b.bases[2], '第4棒块头部应显示一垒有人（T2P3）').toBe(true);
  }

  // 正向断言（Nit-1）：得分行应归属第 3 棒打席块（T2P3 打席产生）
  const b3 = blocks.filter((b) => b.order === '第3棒');
  expect(b3.length, '应存在第3棒打席块').toBeGreaterThan(0);
  for (const b of b3) {
    expect(b.lines.some((t) => t.includes('回本垒得分')), '得分行应归属第3棒打席块').toBe(true);
  }

  // 红断言①：第4棒块不应包含第3棒打席产生的得分行
  // 红断言②：第4棒块头部垒包不应残留三垒有人（跑者已回本垒得分，三垒已空）
  // 用 soft 断言：一次运行同时记录两条红证据
  const misplaced = b4.flatMap((b) => b.lines).filter((t) => t.includes('回本垒得分'));
  expect.soft(misplaced, `第4棒块不应包含第3棒打席产生的得分行（实际落在第4棒块：${JSON.stringify(misplaced)}）`).toEqual([]);
  for (const b of b4) {
    expect.soft(b.bases[0], `第4棒块头部垒包不应显示三垒有人（得分后三垒已空；实际 bases=${JSON.stringify(b.bases)}，DOM 序 3B/2B/1B）`).toBe(false);
  }
});

test('issue-457 B: 满垒保送挤回得分文案归属第4棒块（tail 合并形态回归保护）', async ({ page }) => {
  const hooks = { savedSnapshots: [] };
  await setupLiveGame(page, hooks);

  // B1/B2/B3 连续一垒安打 → 满垒（1B=T2P3、2B=T2P2、3B=T2P1）
  await pickHit(page, '滚地球', '一垒安打');
  await pickHit(page, '滚地球', '一垒安打');
  await pickHit(page, '滚地球', '一垒安打');
  // B4 四坏球 → 挤回确认队列
  for (let i = 0; i < 4; i++) await recordBall(page);
  // 确认队列 UI（.hsc-inline「出局/安全」内联按钮）由 ir() 延时出现；逐跑者点「安全」
  await page.waitForTimeout(2000);
  for (let round = 0; round < 4; round++) {
    const safeBtn = page.locator('.hsc-inline__btn--safe');
    if (await safeBtn.first().isVisible().catch(() => false)) {
      await safeBtn.first().click();
      await page.waitForTimeout(800);
    } else {
      await page.waitForTimeout(900);
      if (!(await safeBtn.first().isVisible().catch(() => false))) break;
    }
  }

  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(0);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);

  const blocks = await readWatchBlocks(page);
  const b4 = blocks.filter((b) => b.order === '第4棒');
  expect(b4.length, '应存在第4棒打席块').toBeGreaterThan(0);
  const b4Text = b4.map((b) => `${b.summary ?? ''}\n${b.lines.join('\n')}`).join('\n');
  expect(b4Text, '满垒挤回得分文案应归属第4棒打席块（tail 合并在 BB 行）').toContain('满垒挤回本垒得一分');
});

// 场景 C（牺牲打菜单拖拽送分，无打点引用）：
//   B1 三垒安打 → B2 三振（上一棒打席落定）→ 拖拽三垒跑者回本垒
//   → rdm 安全菜单「上一棒内推进（牺牲打）」→ B3 记一颗坏球（#869：须在投出下一球前记录该原因）。
//   牺牲打补记对三振不可用（wf 不记打点）
//   → 得分行无打点引用，按「上一棒内推进」家族前缀回退最近已关打席块（第2棒）。
//   期望：得分行归属第2棒块；第3棒当前块无得分行且头部三垒扣除。
test('issue-457 C: 牺牲打菜单拖拽送分（无引用）归回上一棒打席块，当前块头部三垒扣除', async ({ page }) => {
  const hooks = { savedSnapshots: [] };
  await setupLiveGame(page, hooks);

  await pickHit(page, '平飞球', '三垒安打');
  await strikeout(page);
  await dragRunnerHome(page, '#1');
  const rdmItems = page.locator('.rdm__item');
  const sac = rdmItems.filter({ hasText: '牺牲' });
  await expect(sac.first(), 'rdm 安全菜单应含「上一棒内推进（牺牲打）」项').toBeVisible();
  await sac.first().click();
  await page.waitForTimeout(600);
  // B3 开打：记一颗坏球，让第3棒当前打席块出现（#869：投出下一球后不再提供「上一棒内推进」）
  await recordBall(page);

  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(0);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);

  const blocks = await readWatchBlocks(page);
  const b2 = blocks.filter((b) => b.order === '第2棒');
  const b3 = blocks.filter((b) => b.order === '第3棒');
  expect(b2.length, '应存在第2棒打席块').toBeGreaterThan(0);
  expect(b3.length, '应存在第3棒（当前打席）块').toBeGreaterThan(0);
  // 无打点引用 → 按上一棒家族前缀回退最近已关块（第2棒）
  for (const b of b2) {
    expect(b.lines.some((t) => t.includes('回本垒得分')), '得分行应归属第2棒（上一棒）打席块').toBe(true);
  }
  const misplaced = b3.flatMap((b) => b.lines).filter((t) => t.includes('回本垒得分'));
  expect(misplaced, `第3棒当前块不应包含得分行（实际：${JSON.stringify(misplaced)}）`).toEqual([]);
  for (const b of b3) {
    expect(b.bases[0], `第3棒块头部三垒应扣除（实际 bases=${JSON.stringify(b.bases)}，DOM 序 3B/2B/1B）`).toBe(false);
    expect(b.bases[2], '第3棒块头部一垒应无人（B2 三振未上垒）').toBe(false);
  }
});

// 场景 D（暴投拖拽送分）：
//   B1 三垒安打 → B2 三振 → B3 记一颗坏球 → 拖拽三垒跑者回本垒 → rdm 安全菜单「暴投」。
//   暴投得分行写入当前打席窗口（无打点引用、前缀「暴投 (WP)」非回退家族）→ 必须留在当前块。
//   同时验证 #420 快照语义不回退：正常打席内得分不改变头部快照显示（三垒保持亮）。
test('issue-457 D: 暴投拖拽送分留在当前块（不回溯），头部三垒按 #420 快照语义保持', async ({ page }) => {
  const hooks = { savedSnapshots: [] };
  await setupLiveGame(page, hooks);

  await pickHit(page, '平飞球', '三垒安打');
  await strikeout(page);
  await recordBall(page);
  await dragRunnerHome(page, '#1');
  const rdmItems = page.locator('.rdm__item');
  const wildPitch = rdmItems.filter({ hasText: '暴投' });
  await expect(wildPitch.first(), 'rdm 安全菜单应含「暴投」项').toBeVisible();
  await wildPitch.first().click();
  await page.waitForTimeout(600);

  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(0);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);

  const blocks = await readWatchBlocks(page);
  const b3 = blocks.filter((b) => b.order === '第3棒');
  const earlier = blocks.filter((b) => b.order === '第1棒' || b.order === '第2棒');
  expect(b3.length, '应存在第3棒（当前打席）块').toBeGreaterThan(0);
  for (const b of b3) {
    expect(b.lines.some((t) => t.includes('暴投')), '暴投得分行应留在第3棒当前块').toBe(true);
    expect(b.bases[0], `第3棒块头部三垒保持快照显示（正常打席内得分不跳动；实际 bases=${JSON.stringify(b.bases)}）`).toBe(true);
  }
  const leaked = earlier.flatMap((b) => b.lines).filter((t) => t.includes('暴投'));
  expect(leaked, `已关打席块不应含暴投得分行（实际：${JSON.stringify(leaked)}）`).toEqual([]);
});

// 场景 A2（undo→redo→restore 归属稳定性）：
//   重放场景 A 流程后：撤销→重做→保存、reload（服务器快照恢复）→保存，
//   三个时点的打席块归属（summary/bases/lines）必须与基线完全一致。
//   归责是 eventLog 的纯函数导出，undo/redo/restore 改变 eventLog 后重算即可，不得产生漂移。
test('issue-457 A2: 拖拽得分后 undo→redo→restore 的归属稳定性', async ({ page }) => {
  const hooks = { savedSnapshots: [] };
  await setupLiveGame(page, hooks);

  await pickHit(page, '平飞球', '三垒安打');
  await strikeout(page);
  await pickHit(page, '滚地球', '一垒安打');
  await dragRunnerHome(page, '#1');
  const rdmItems = page.locator('.rdm__item');
  const rbi = rdmItems.filter({ hasText: '有打点' });
  await expect(rbi.first(), 'rdm 安全菜单应含「上一棒内推进（有打点）」项').toBeVisible();
  await rbi.first().click();
  await page.waitForTimeout(600);
  // B4 开打：记一颗坏球（#869：上一棒内推进须在投出下一球前记录）
  await recordBall(page);

  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(0);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);
  const baseline = await readWatchBlocks(page);

  // undo → redo → save（连续两次：先撤坏球、再撤拖拽得分，确保覆盖得分行的撤销/重做）
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/10/live');
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
  await page.getByRole('button', { name: /撤销/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /撤销/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /重做/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /重做/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(1);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);
  const redone = await readWatchBlocks(page);

  // restore：录入页 reload 从服务器快照恢复，再保存一次
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/10/live');
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => hooks.savedSnapshots.length).toBeGreaterThan(2);
  hooks.lastSnapshotJson = hooks.savedSnapshots.at(-1);
  const restored = await readWatchBlocks(page);

  const pick = (bs) => bs
    .filter((b) => ['第1棒', '第3棒', '第4棒'].includes(b.order))
    .map((b) => ({ order: b.order, summary: b.summary, bases: b.bases, lines: b.lines }));
  expect(pick(redone), `undo→redo 后块归属应与基线一致（基线=${JSON.stringify(pick(baseline))}，实际=${JSON.stringify(pick(redone))}）`).toEqual(pick(baseline));
  expect(pick(restored), 'restore 后块归属应与基线一致').toEqual(pick(baseline));
});
