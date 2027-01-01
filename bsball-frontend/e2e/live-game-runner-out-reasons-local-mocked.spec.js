import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1366, height: 900 } });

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

async function openLiveGame(page, bucket) {
  await page.addInitScript(() => {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('bs-ball-live-'))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e'
    }));
  });
  let savedSnapshot = '';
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
    else if (path === '/game/10/live-snapshot' && request.method() === 'GET') data = { snapshotJson: savedSnapshot };
    else if (path === '/game/10/live-snapshot' && request.method() === 'POST') {
      savedSnapshot = request.postDataJSON().snapshotJson;
      bucket.snapshots.push(savedSnapshot);
      data = { snapshotJson: savedSnapshot };
    }
    else if (path === '/game/10/save-live') data = { success: true };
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
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/10/live');
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
}

async function throwBalls(page, count) {
  for (let i = 0; i < count; i++) {
    await page.locator('button[title="坏球 Ball"]').click();
    await expect(page.locator('button[title="坏球 Ball"]')).toBeVisible();
  }
  if (count >= 4) await page.waitForTimeout(800);
}

async function waitForRunnerToken(page, base) {
  const group = page.locator('.runners-group > .runner-draggable-group').nth(base - 1);
  await expect(group.locator('.runner-token-g')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.runner-path-anim-token')).toHaveCount(0, { timeout: 20000 });
}

async function startRunnerDrag(page, base) {
  await waitForRunnerToken(page, base);
  const group = page.locator('.runners-group > .runner-draggable-group:visible').nth(base - 1);
  await group.scrollIntoViewIfNeeded();
  const box = await group.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.move(box.x + box.width / 2 + 28, box.y + box.height / 2 + 28, { steps: 5 });
  await page.waitForTimeout(150);
}

async function dropRunnerOnBase(page, base, half) {
  const rect = page.locator(`rect.runner-drop-zone-rect[data-base="${base}"]:visible`).first();
  await expect(rect).toBeVisible({ timeout: 10000 });
  const box = await rect.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * (half === 'out' ? 0.78 : 0.22), { steps: 6 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(500);
  return page.locator('.rdm__panel', { hasText: '跑者进垒' });
}

async function dragRunner(page, fromBase, toBase, half) {
  await startRunnerDrag(page, fromBase);
  return dropRunnerOnBase(page, toBase, half);
}

async function recordSingle(page) {
  await page.getByRole('button', { name: '击出' }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^滚地球$/ }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^一垒安打$/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '跳过' }).first().click();
  await page.waitForTimeout(500);
}

async function openBipType(page, typeText) {
  await page.getByRole('button', { name: '击出' }).click();
  const bip = page.locator('.lgpm__col--bip');
  await expect(bip).toBeVisible({ timeout: 15000 });
  const typeItem = bip.locator('.lgpm__cn, .lgpm__result').filter({ hasText: new RegExp(`^${typeText}`) });
  await expect(typeItem).toBeVisible({ timeout: 15000 });
  await typeItem.click();
  await page.waitForTimeout(300);
}

async function clickBipItem(page, text) {
  const bip = page.locator('.lgpm__col--bip');
  // 「失误」需精确匹配：滚地球菜单同时可见「失误」与「失误 + 牺牲打」（<2 出局且有人上垒）时不能有歧义（#735）；
  // 其余沿用前缀匹配（如「出局」按钮带 › 后缀）；文本中的正则元字符（如 +）需转义。
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = text === '失误' ? /^失误$/ : new RegExp(`^${escaped}`);
  const item = bip.locator('.lgpm__cn, .lgpm__result').filter({ hasText: pattern });
  await expect(item).toBeVisible({ timeout: 10000 });
  await item.click();
  await page.waitForTimeout(300);
}

async function recordGroundOut(page, fielder = 'SS') {
  await openBipType(page, '滚地球');
  await clickBipItem(page, '出局');
  await clickBipItem(page, '一垒前出局');
  await clickFielder(page, fielder);
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(500);
}

async function recordFlyCatch(page, fielder = 'CF') {
  await openBipType(page, '飞球');
  await clickBipItem(page, '出局');
  await clickBipItem(page, '一垒前出局');
  await clickFielder(page, fielder);
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(500);
}

async function pickMenuItem(page, text) {
  await page.locator('.rdm__item').filter({ hasText: text }).first().click();
  await page.waitForTimeout(200);
}

async function expectUnifiedRunnerOutMenu(menu) {
  await expect(menu.getByText('牵制/触杀出局')).toBeVisible();
  await expect(menu.getByText('盗垒失败')).toBeVisible();
  await expect(menu.getByText('进攻方妨碍')).toBeVisible();
  await expect(menu.getByText('申诉出局')).toBeVisible();
  await expect(menu.getByText('其他')).toBeVisible();
  await expect(menu.getByText('触杀出局', { exact: true })).toHaveCount(0);
  await expect(menu.getByText('封杀出局')).toHaveCount(0);
  await expect(menu.getByText('离垒过远出局')).toHaveCount(0);
}

async function clickFielder(page, pos) {
  await page.locator(`g.defender-hit[data-pos="${pos}"]:visible`).first().click();
  await page.waitForTimeout(250);
}

async function basePoint(page, base) {
  const coords = { 1: [352.5, 445.5], 2: [240, 333], 3: [127.5, 445.5], 4: [240, 555] };
  return page.evaluate(([x, y]) => {
    const svg = document.querySelector('.ballpark-svg');
    const point = svg.createSVGPoint();
    point.x = x; point.y = y;
    const screen = point.matrixTransform(svg.getScreenCTM());
    return { x: screen.x, y: screen.y };
  }, coords[base]);
}

async function dragFielderToBase(page, pos, base) {
  const card = page.locator(`g.defender-hit[data-pos="${pos}"]`).first();
  const box = await card.boundingBox();
  expect(box).toBeTruthy();
  const target = await basePoint(page, base);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(260);
  await page.mouse.move(target.x, target.y, { steps: 14 });
  await page.waitForTimeout(160);
  await page.mouse.up();
  await page.waitForTimeout(420);
}

async function saveGame(page, bucket) {
  const before = bucket.snapshots.length;
  await page.getByRole('button', { name: '保存比赛' }).click();
  await expect.poll(() => bucket.snapshots.length).toBeGreaterThan(before);
  return JSON.parse(bucket.snapshots.at(-1));
}

test('Issue #527：二垒同垒出局走牵制流程，三垒回本垒盗垒失败记 CS', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);

  const toSecond = await dragRunner(page, 1, 2, 'safe');
  await expect(toSecond.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');

  const sameBaseMenu = await dragRunner(page, 2, 2, 'out');
  await expectUnifiedRunnerOutMenu(sameBaseMenu);
  await pickMenuItem(page, '牵制/触杀出局');
  await expect(page.getByText('牵制出局：请按传球顺序点选守备员（发起人→触杀者，可继续点选记录多传）').first()).toBeVisible();
  // 牵制不一定由投手发起：本用例由捕手发起 C→2B，按链记 A/PO
  await clickFielder(page, 'C');
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const pickoffSnapshot = await saveGame(page, bucket);
  const pickoffLog = JSON.stringify(pickoffSnapshot.eventLog);
  expect(pickoffLog).toContain('牵制出局：二垒跑者 T2P1 (#1) 于二垒出局（2-4）');
  expect(pickoffSnapshot.gameState.outs).toBe(1);
  expect(pickoffSnapshot.playerStatsById['102'].fielding).toMatchObject({ a: 1, po: 0 });
  expect(pickoffSnapshot.playerStatsById['104'].fielding).toMatchObject({ a: 0, po: 1, dp: 0 });
  expect(pickoffSnapshot.playerStatsById['101'].fielding).toMatchObject({ a: 0, po: 0 });
  expect(pickoffSnapshot.playerStatsById['101'].pitching.pickoffAttempts ?? 0).toBe(0);
  expect(pickoffSnapshot.playerStatsById['201'].batting.cs).toBe(0);

  await throwBalls(page, 4);
  const toSecondAgain = await dragRunner(page, 1, 2, 'safe');
  await expect(toSecondAgain.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');
  const toThird = await dragRunner(page, 2, 3, 'safe');
  await expect(toThird.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');
  await throwBalls(page, 1);

  const homeMenu = await dragRunner(page, 3, 4, 'out');
  await expectUnifiedRunnerOutMenu(homeMenu);
  await expect(homeMenu.getByText('盗垒被刺杀 (CS)')).toHaveCount(0);
  await pickMenuItem(page, '盗垒失败');
  await expect(page.getByText('盗垒失败：请从捕手（C）开始点选传球链（夹杀可继续点选记录多传）').first()).toBeVisible();
  await clickFielder(page, 'P');
  await expect(page.getByText('盗垒失败请先点捕手（C）发起传球链').first()).toBeVisible();
  await clickFielder(page, 'C');
  await clickFielder(page, 'P');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const homeSnapshot = await saveGame(page, bucket);
  const homeLog = JSON.stringify(homeSnapshot.eventLog);
  expect(homeLog).toContain('盗垒死 (CS)：三垒跑者 T2P2 (#2) 于本垒出局（2-1）');
  expect(homeSnapshot.gameState.outs).toBe(2);
  expect(homeSnapshot.playerStatsById['102'].fielding).toMatchObject({ a: 2, po: 0, catcherCs: 1 });
  expect(homeSnapshot.playerStatsById['101'].fielding).toMatchObject({ a: 0, po: 1 });
  expect(homeSnapshot.playerStatsById['202'].batting.cs).toBe(1);
});

test('Issue #761：飞球接杀后同垒回传走封杀链（入口文案统一）', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const toSecond = await dragRunner(page, 1, 2, 'safe');
  await expect(toSecond.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');

  await page.getByRole('button', { name: '击出' }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^飞球$/ }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^出局/ }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^一垒前出局$/ }).click();
  await page.waitForTimeout(500);
  await clickFielder(page, 'CF');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  const sameBaseMenu = await dragRunner(page, 2, 2, 'out');
  await expectUnifiedRunnerOutMenu(sameBaseMenu);
  await pickMenuItem(page, '牵制/触杀出局');
  await expect(page.getByText('请点击完成该出局的守备员（夹杀可继续点选记录多传）').first()).toBeVisible();
  await clickFielder(page, 'CF');
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('封杀出局：二垒跑者 T2P1 (#1) 于二垒出局（8-4）');
  expect(log).not.toContain('接杀回传');
  expect(snapshot.gameState.outs).toBe(2);
  expect(snapshot.playerStatsById['108'].fielding).toMatchObject({ a: 1, po: 1, dp: 1 });
  expect(snapshot.playerStatsById['104'].fielding).toMatchObject({ a: 0, po: 1, dp: 1 });
});

test('Issue #761：同垒出局菜单统一 5 项', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const menu = await dragRunner(page, 1, 1, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await page.locator('.rdm__cancel:visible').click();
});

test('拖拽时前方垒位有人保持阻塞：不能越过二垒跑者', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await startRunnerDrag(page, 1);
  await expect(page.locator('rect.runner-drop-zone-rect[data-base="2"]:visible')).toHaveCount(0);
  await expect(page.locator('rect.runner-drop-zone-rect[data-base="3"]:visible')).toHaveCount(0);
  await expect(page.locator('rect.runner-drop-zone-rect[data-base="4"]:visible')).toHaveCount(0);
  await expect(page.locator('rect.runner-drop-zone-rect[data-base="1"]:visible')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('rect.runner-drop-zone-rect:visible')).toHaveCount(0);
  await waitForRunnerToken(page, 1);
  await waitForRunnerToken(page, 2);
});

test('#869：同垒选「投手牵制尝试」直接按牵制未果记账，不再弹结果选择框', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const menu = await dragRunner(page, 1, 1, 'safe');
  await expect(menu.getByText('投手牵制尝试')).toBeVisible();
  await pickMenuItem(page, '投手牵制尝试');
  await expect(page.locator('.el-message-box')).toHaveCount(0);
  await expect(page.locator('.rdm__item:visible')).toHaveCount(0);
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['101'].pitching.pickoffAttempts).toBe(1);
  expect(JSON.stringify(snapshot.eventLog)).toContain('牵制一垒（未造成进垒/出局）');
});

test('#869：拖拽进垒选「牵制失误推进」直接以目标垒完成并记牵制企图', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const menu = await dragRunner(page, 1, 2, 'safe');
  await expect(menu.getByText('牵制失误推进')).toBeVisible();
  await pickMenuItem(page, '牵制失误推进');
  const flow = page.locator('.les-flow-card');
  await expect(flow).toContainText('请点击失误责任守备员');
  await clickFielder(page, 'P');
  await expect(flow).toHaveCount(0);
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒有人');
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['101'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['101'].pitching.pickoffAttempts).toBe(1);
});

test('拖拽选失误推进后直接使用拖拽目标垒，不再二次选目标垒', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const menu = await dragRunner(page, 1, 2, 'safe');
  await expect(menu.getByText('传球失误推进')).toBeVisible();
  await pickMenuItem(page, '传球失误推进');
  const flow = page.locator('.les-flow-card');
  await expect(flow).toContainText('请点击失误责任守备员');
  await clickFielder(page, 'SS');
  await expect(flow).toHaveCount(0);
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒有人');
});

test('强迫进垒口径：仅二垒有人时一垒安打不自动上三垒，拖拽上一棒内推进后才进垒', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const toSecond = await dragRunner(page, 1, 2, 'safe');
  await pickMenuItem(page, '盗垒成功 (SB)');
  await recordSingle(page);
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：一垒、二垒有人');
  await waitForRunnerToken(page, 2);
  const menu = await dragRunner(page, 2, 3, 'safe');
  await expect(menu.locator('.rdm__item').first()).toContainText('上一棒内推进（不计打点）');
  await expect(menu.getByText('上一棒内推进（不计打点）')).toBeVisible();
  await pickMenuItem(page, '上一棒内推进（不计打点）');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：一垒、三垒有人');
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.runners[2]).toBeNull();
  expect(snapshot.gameState.runners[3]).toBe(201);
  expect(snapshot.gameState.runners[1]).not.toBeNull();
});

test('#694：安打推进移除后，2→4 得分仍可用上一棒内推进（有打点）记 RBI', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await dragRunner(page, 1, 2, 'safe');
  await pickMenuItem(page, '盗垒成功 (SB)');
  await recordSingle(page);
  await waitForRunnerToken(page, 2);
  const menu = await dragRunner(page, 2, 4, 'safe');
  await expect(menu.getByText('安打推进（不计打点）')).toHaveCount(0);
  await expect(menu.getByText('野手选择局面下推进')).toHaveCount(0);
  await expect(menu.getByText('上一棒内推进（有打点）')).toBeVisible();
  await pickMenuItem(page, '上一棒内推进（有打点）');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：一垒有人');
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.runners[2]).toBeNull();
  expect(snapshot.gameState.runners[3]).toBeNull();
  expect(snapshot.playerStatsById['201'].batting.r).toBe(1);
  expect(snapshot.playerStatsById['202'].batting.rbi).toBe(1);
});

test('#695：失误上垒先选失误者，下一步选落点后按 4→3 记录传球链并记助杀', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '完成记录' }).click();
  await page.waitForTimeout(500);
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('4-3');
  expect(log).toContain('一失上垒');
  expect(snapshot.playerStatsById['103'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['104'].fielding.a).toBe(1);
  expect(snapshot.gameState.runners[1]).toBe(201);
});

test('#695：失误链只点接球失误者时，自动补落点首传并按普通链动画 4→3', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, '2B'); // 落点 4
  await page.waitForTimeout(800); // 等落点动画完全结束、球隐藏，复现真实操作节奏
  await clickFielder(page, '1B'); // 只点接球失误者 3
  await expect(page.locator('.hit-spray-fly-anim')).toBeVisible();
  await expect(page.locator('line.chain-trail')).toHaveCount(1);
  await page.getByRole('button', { name: '完成记录' }).click();
  await page.waitForTimeout(500);
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('4-3');
  expect(log).toContain('一失上垒');
  expect(snapshot.playerStatsById['104'].fielding.a).toBe(1);
  expect(snapshot.playerStatsById['103'].fielding.e).toBe(1);
});

test('#695：失误者不是链尾时，链尾仍记接杀 PO', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '完成记录' }).click();
  await page.waitForTimeout(500);
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['104'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['104'].fielding.a).toBe(0);
  expect(snapshot.playerStatsById['103'].fielding.po).toBe(1);
  expect(snapshot.playerStatsById['103'].fielding.e).toBe(0);
});

test('#695：满垒失误的被迫得分仍保留传球链助杀', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 3);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '完成记录' }).click();
  await expect(page.locator('.hsc-inline__btn--safe')).toBeVisible();
  await page.locator('.hsc-inline__btn--safe').click();
  await page.getByRole('button', { name: /失誤造成/ }).click();
  await page.waitForTimeout(500);
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('4-3');
  expect(snapshot.playerStatsById['103'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['104'].fielding.a).toBe(1);
});

test('Issue #797：满垒 0 出局游击手封杀二垒后传一垒失误——拖垒记 1 出局，打者不记 RBI、游击手记 PO+E', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 3);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, 'SS'); // 失误责任守备员：游击手（传一垒失误）
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, 'SS'); // 落点游击手
  await page.waitForTimeout(300);
  await dragFielderToBase(page, 'SS', 2); // 拖 SS 到二垒：封杀原一垒跑者
  await clickFielder(page, '1B'); // 传球链 6-3：游击手→一垒手
  await page.getByRole('button', { name: '完成记录' }).click();
  await expect(page.locator('.hsc-inline__btn--safe')).toBeVisible();
  await page.locator('.hsc-inline__btn--safe').click();
  await page.waitForTimeout(800);
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.gameState.runners[1]).not.toBeNull();
  expect(snapshot.gameState.runners[2]).toBeNull();
  expect(snapshot.gameState.runners[3]).not.toBeNull();
  const play = snapshot.playEvents.at(-1);
  expect(play.resultCode).toBe('E');
  expect(play.rbi).toBe(0);
  expect(play.scoringRunners[0].origin).toBe('ERROR');
  expect(play.scoringRunners[0].rbiCredit).toBe(false);
  expect(snapshot.playerStatsById[String(play.batterPlayerId)].batting.rbi).toBe(0);
  expect(snapshot.playerStatsById[String(play.batterPlayerId)].batting.ab).toBe(1);
  expect(snapshot.playerStatsById['106'].fielding.po).toBe(1);
  expect(snapshot.playerStatsById['106'].fielding.e).toBe(1);
});

test('Issue #797 边界：满垒 0 出局失误传球链未拖垒包——按 0 出局、仍满垒处理', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 3);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, 'SS');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, 'SS'); // 落点游击手
  await page.waitForTimeout(300);
  await clickFielder(page, '1B'); // 传球链 6-3，但不拖拽到垒包
  await page.getByRole('button', { name: '完成记录' }).click();
  await expect(page.locator('.hsc-inline__btn--safe')).toBeVisible();
  await page.locator('.hsc-inline__btn--safe').click();
  await page.getByRole('button', { name: /失誤造成/ }).click(); // 普通失误得分 RBI 判定
  await page.waitForTimeout(500);
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.outs).toBe(0);
  expect(snapshot.gameState.runners[1]).not.toBeNull();
  expect(snapshot.gameState.runners[2]).not.toBeNull();
  expect(snapshot.gameState.runners[3]).not.toBeNull();
  const play = snapshot.playEvents.at(-1);
  expect(play.resultCode).toBe('E');
  expect(play.rbi).toBe(0);
  expect(snapshot.playerStatsById['106'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['106'].fielding.po).toBe(0);
});

test('Issue #797 延伸：一二垒有人，失误链拖 SS 到二垒封杀一垒跑者——0 得分、1 出局、一三垒有人', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, 'SS');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, 'SS'); // 落点游击手
  await page.waitForTimeout(300);
  await dragFielderToBase(page, 'SS', 2); // 拖 SS 到二垒：封杀原一垒跑者
  await clickFielder(page, '1B'); // 传球链 6-3
  await page.getByRole('button', { name: '完成记录' }).click();
  await page.waitForTimeout(600);
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.gameState.runners[1]).not.toBeNull(); // 打者上一垒
  expect(snapshot.gameState.runners[2]).toBeNull(); // 原一垒跑者出局
  expect(snapshot.gameState.runners[3]).not.toBeNull(); // 原二垒跑者进三垒
  const play = snapshot.playEvents.at(-1);
  expect(play.resultCode).toBe('E');
  expect(play.rbi).toBe(0);
  expect(snapshot.playerStatsById['106'].fielding.po).toBe(1);
  expect(snapshot.playerStatsById['106'].fielding.e).toBe(1);
});

test('#695：失误上垒支持多失误，无传球链可直接完成', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '再记一名失误' }).click();
  await clickFielder(page, '3B');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: '完成记录' }).click();
  await page.waitForTimeout(500);
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['103'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['105'].fielding.e).toBe(1);
  expect(snapshot.playerStatsById['104'].fielding.a).toBe(0);
  expect(snapshot.gameState.runners[1]).toBe(201);
});

test('Issue #527：地滚出局自动推进被迫进垒跑者', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await recordGroundOut(page, 'SS');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒有人');
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.gameState.runners[1]).toBeNull();
  expect(snapshot.gameState.runners[2]).toBe(201);
});

test('满垒地滚出局：三垒跑者自动回本垒并确认，无“不进垒”', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 3);
  await recordGroundOut(page, 'SS');
  await expect(page.locator('.hsc-inline__btn--safe')).toBeVisible();
  await expect(page.locator('.hsc-inline__btn').filter({ hasText: '不进垒' })).toHaveCount(0);
  await page.locator('.hsc-inline__btn--safe').click();
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒、三垒有人');
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.gameState.runners[1]).toBeNull();
  expect(snapshot.gameState.runners[2]).not.toBeNull();
  expect(snapshot.gameState.runners[3]).not.toBeNull();
  const totalRuns = Object.values(snapshot.playerStatsById).reduce(
    (sum, player) => sum + (player.batting?.r ?? 0),
    0
  );
  expect(totalRuns).toBe(1);
});

test('Issue #527：地滚出局一、二垒跑者同时被迫前进', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await throwBalls(page, 4);
  await recordGroundOut(page, 'SS');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒、三垒有人');
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.gameState.runners[1]).toBeNull();
  expect(snapshot.gameState.runners[2]).toBe(202);
  expect(snapshot.gameState.runners[3]).toBe(201);
});

test('Issue #527：地滚出局后 2→3 牵制/触杀记 DP', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const toSecond = await dragRunner(page, 1, 2, 'safe');
  await expect(toSecond.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');
  await recordGroundOut(page, 'SS');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒有人');
  const menu = await dragRunner(page, 2, 3, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await pickMenuItem(page, '牵制/触杀出局');
  await clickFielder(page, '2B');
  await clickFielder(page, '3B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('触杀出局：二垒跑者 T2P1 (#1) 于三垒出局（4-5）');
  for (const id of ['106', '103', '104', '105']) {
    expect(snapshot.playerStatsById[id].fielding.dp).toBe(1);
  }
});

test('Issue #527：打者先出局后的牵制是独立 play，不记 DP', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await recordGroundOut(page, 'SS');
  const menu = await dragRunner(page, 2, 2, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await pickMenuItem(page, '牵制/触杀出局');
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['106'].fielding.dp).toBe(0);
  expect(snapshot.playerStatsById['103'].fielding.dp).toBe(0);
  expect(snapshot.playerStatsById['101'].fielding.dp).toBe(0);
  expect(snapshot.playerStatsById['104'].fielding.dp).toBe(0);
});

test('Issue #527：保存重载后 play 上下文恢复，第二出局仍记 DP', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const toSecond = await dragRunner(page, 1, 2, 'safe');
  await expect(toSecond.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');
  await recordGroundOut(page, 'SS');
  await saveGame(page, bucket);
  await page.reload();
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
  await page.waitForTimeout(1200);
  await waitForRunnerToken(page, 2);
  const menu = await dragRunner(page, 2, 3, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await pickMenuItem(page, '牵制/触杀出局');
  await clickFielder(page, '2B');
  await clickFielder(page, '3B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['106'].fielding.dp).toBe(1);
  expect(snapshot.playerStatsById['103'].fielding.dp).toBe(1);
  expect(snapshot.playerStatsById['104'].fielding.dp).toBe(1);
  expect(snapshot.playerStatsById['105'].fielding.dp).toBe(1);
});

test('Issue #527：飞球接杀不自动推进一垒跑者', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await recordFlyCatch(page, 'CF');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：一垒有人');
});

test('Issue #527：飞球接杀后 2→3 触杀记 DP', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const toSecond = await dragRunner(page, 1, 2, 'safe');
  await expect(toSecond.getByText('盗垒成功 (SB)')).toBeVisible();
  await pickMenuItem(page, '盗垒成功 (SB)');
  await recordFlyCatch(page, 'CF');
  await expect(page.locator('[aria-label^="垒包"]')).toHaveAttribute('aria-label', '垒包：二垒有人');
  const menu = await dragRunner(page, 2, 3, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await pickMenuItem(page, '牵制/触杀出局');
  await clickFielder(page, 'CF');
  await clickFielder(page, '3B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('触杀出局：二垒跑者 T2P1 (#1) 于三垒出局（8-5）');
  expect(snapshot.playerStatsById['108'].fielding).toMatchObject({ a: 1, po: 1, dp: 1 });
  expect(snapshot.playerStatsById['105'].fielding).toMatchObject({ a: 0, po: 1, dp: 1 });
});

test('Issue #527：三振 + 同一球盗垒死记 DP', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  for (let i = 0; i < 3; i++) {
    await page.locator('button[title="好球 Called Strike"]').click();
    await page.waitForTimeout(200);
  }
  await page.getByRole('button', { name: '挥空三振' }).click();
  await page.waitForTimeout(400);
  const menu = await dragRunner(page, 1, 2, 'out');
  await expect(menu.getByText('盗垒失败')).toBeVisible();
  await pickMenuItem(page, '盗垒失败');
  await clickFielder(page, 'C');
  await clickFielder(page, 'SS');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('盗垒死 (CS)：一垒跑者 T2P1 (#1) 于二垒出局（2-6）');
  expect(snapshot.playerStatsById['102'].fielding).toMatchObject({ a: 1, catcherCs: 1, dp: 1 });
  expect(snapshot.playerStatsById['106'].fielding).toMatchObject({ po: 1, dp: 1 });
});

test('Issue #527：三振后同垒牵制不记 DP', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  for (let i = 0; i < 3; i++) {
    await page.locator('button[title="好球 Called Strike"]').click();
    await page.waitForTimeout(200);
  }
  await page.getByRole('button', { name: '挥空三振' }).click();
  await page.waitForTimeout(400);
  const menu = await dragRunner(page, 1, 1, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await pickMenuItem(page, '牵制/触杀出局');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  expect(snapshot.playerStatsById['103'].fielding.dp).toBe(0);
  expect(snapshot.playerStatsById['101'].fielding.dp).toBe(0);
  expect(snapshot.playerStatsById['106'].fielding.dp).toBe(0);
});

test('Issue #527：非满垒三垒跑者不自动回本垒；拖拽出局不提供封杀', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await dragRunner(page, 1, 2, 'safe');
  await pickMenuItem(page, '盗垒成功 (SB)');
  await dragRunner(page, 2, 3, 'safe');
  await pickMenuItem(page, '盗垒成功 (SB)');
  await recordSingle(page);
  // 非强迫进垒：三垒跑者留垒，不弹本垒确认
  await expect(page.locator('.hsc-inline__btn--out')).toHaveCount(0);
  await waitForRunnerToken(page, 3);
  const menu = await dragRunner(page, 3, 4, 'out');
  await expectUnifiedRunnerOutMenu(menu);
  await page.locator('.rdm__head-close:visible').click();
});

test('Issue #527：本垒出局原因，满垒被迫进垒显示封杀', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 3);
  await recordSingle(page);
  await expect(page.locator('.hsc-inline__btn--safe')).toBeVisible();
  await expect(page.locator('.hsc-inline__btn--out')).toBeVisible();
  await expect(page.locator('.hsc-inline__btn').filter({ hasText: '不进垒' })).toHaveCount(0);
  await page.locator('.hsc-inline__btn--out').click();
  const panel = page.locator('.rdm__panel:visible', { hasText: '在本垒出局的原因' }).first();
  await expect(panel).toBeVisible();
  await expect(panel.getByText('封杀出局')).toBeVisible();
  await expect(panel.getByText('触杀出局')).toBeVisible();
  await panel.getByText('封杀出局').click();
  await expect(panel).toBeHidden();
});

test('Issue #527：无投球一垒盗垒失败，C 首发单传记 CS', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const stealOutMenu = await dragRunner(page, 1, 2, 'out');
  await expectUnifiedRunnerOutMenu(stealOutMenu);
  await expect(stealOutMenu.getByText('盗垒被刺杀 (CS)')).toHaveCount(0);
  await pickMenuItem(page, '盗垒失败');
  await expect(page.getByText('盗垒失败：请从捕手（C）开始点选传球链（夹杀可继续点选记录多传）').first()).toBeVisible();
  await clickFielder(page, 'SS');
  await expect(page.getByText('盗垒失败请先点捕手（C）发起传球链').first()).toBeVisible();
  await clickFielder(page, 'C');
  await clickFielder(page, 'C');
  await clickFielder(page, 'SS');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('盗垒死 (CS)：一垒跑者 T2P1 (#1) 于二垒出局（2-6）');
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.playerStatsById['102'].fielding).toMatchObject({ a: 1, po: 0, catcherCs: 1 });
  expect(snapshot.playerStatsById['106'].fielding).toMatchObject({ a: 0, po: 1 });
  expect(snapshot.playerStatsById['201'].batting.cs).toBe(1);
});

test('Issue #527：盗垒失败仅捕手触杀：跑者记 CS，捕手 PO、不记 CCS', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const stealOutMenu = await dragRunner(page, 1, 2, 'out');
  await expect(stealOutMenu.getByText('盗垒失败')).toBeVisible();
  await pickMenuItem(page, '盗垒失败');
  await clickFielder(page, 'C');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('盗垒死 (CS)：一垒跑者 T2P1 (#1) 于二垒出局（捕手 T1P2 (#2)）');
  expect(log).not.toContain('触杀出局：一垒跑者 T2P1 (#1) 于二垒出局');
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.playerStatsById['102'].fielding).toMatchObject({ a: 0, po: 1, catcherCs: 0 });
  expect(snapshot.playerStatsById['201'].batting.cs).toBe(1);
});

test('Issue #656：盗垒失败多传夹杀记跑者 CS（2-5-4）', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await throwBalls(page, 1);
  const stealOutMenu = await dragRunner(page, 1, 2, 'out');
  await expectUnifiedRunnerOutMenu(stealOutMenu);
  await expect(stealOutMenu.getByText('盗垒被刺杀 (CS)')).toHaveCount(0);
  await pickMenuItem(page, '盗垒失败');
  await clickFielder(page, 'C');
  await clickFielder(page, '3B');
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('盗垒死 (CS)：一垒跑者 T2P1 (#1) 于二垒出局（2-5-4）');
  expect(log).not.toContain('触杀出局：一垒跑者 T2P1 (#1) 于二垒出局');
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.playerStatsById['102'].fielding).toMatchObject({ a: 1, po: 0, catcherCs: 1 });
  expect(snapshot.playerStatsById['105'].fielding).toMatchObject({ a: 1, po: 0 });
  expect(snapshot.playerStatsById['104'].fielding).toMatchObject({ a: 0, po: 1 });
  expect(snapshot.playerStatsById['201'].batting.cs).toBe(1);
});

test('Issue #656：双盗垒 2B 跑者趁传上三垒，1B 跑者 CS 2-5-4', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 1);
  const toThird = await dragRunner(page, 2, 3, 'safe');
  await expect(toThird.getByText('传杀过程中进垒')).toBeVisible();
  await pickMenuItem(page, '传杀过程中进垒');
  const stealOutMenu = await dragRunner(page, 1, 2, 'out');
  await expect(stealOutMenu.getByText('盗垒失败')).toBeVisible();
  await pickMenuItem(page, '盗垒失败');
  await clickFielder(page, 'C');
  await clickFielder(page, '3B');
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  const snapshot = await saveGame(page, bucket);
  const log = JSON.stringify(snapshot.eventLog);
  expect(log).toContain('传杀过程中进垒：二垒跑者 T2P1 (#1) 进三垒 — 安全');
  expect(log).toContain('盗垒死 (CS)：一垒跑者 T2P2 (#2) 于二垒出局（2-5-4）');
  expect(snapshot.gameState.outs).toBe(1);
  expect(snapshot.playerStatsById['201'].batting).toMatchObject({ sb: 0, cs: 0 });
  expect(snapshot.playerStatsById['202'].batting.cs).toBe(1);
  expect(snapshot.playerStatsById['102'].fielding).toMatchObject({ a: 1, po: 0, catcherCs: 1, catcherSb: 0 });
  expect(snapshot.playerStatsById['105'].fielding).toMatchObject({ a: 1, po: 0 });
  expect(snapshot.playerStatsById['104'].fielding).toMatchObject({ a: 0, po: 1 });
});

test('Issue #656 追加：出局理由选其他可输入文字，日志可事后编辑并随快照保存', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await recordSingle(page);
  await page.getByRole('button', { name: '全屏显示' }).click();
  await expect(page.locator('.lg-pbp')).toBeVisible();

  // 一垒跑者同垒拖拽出局 → 理由选「其他」→ 弹出输入框
  const menu = await dragRunner(page, 1, 1, 'out');
  await expect(menu).toBeVisible();
  await pickMenuItem(page, '其他');

  const input = page.locator('.el-message-box__input input');
  await expect(input).toBeVisible();
  await input.fill('趁传漏踩垒包');
  await page.getByRole('button', { name: '保存理由' }).click();
  await expect(page.locator('.lg-pbp__text').filter({ hasText: '趁传漏踩垒包' })).toBeVisible();

  // 事后编辑：PBP 行内铅笔，预填原文字，保存后日志跟着变
  await page.getByRole('button', { name: '编辑出局理由' }).first().click();
  const editInput = page.locator('.el-message-box__input input');
  await expect(editInput).toHaveValue('趁传漏踩垒包');
  await editInput.fill('趁传时漏踩二垒');
  await page.getByRole('button', { name: '保存理由' }).click();
  await expect(page.locator('.lg-pbp__text').filter({ hasText: '趁传时漏踩二垒' })).toBeVisible();
  await expect(page.locator('.lg-pbp__text').filter({ hasText: '趁传漏踩垒包' })).toHaveCount(0);
  await expect.poll(() => bucket.snapshots.at(-1) ?? '').toContain('趁传时漏踩二垒');

  // 刷新后从服务器快照恢复，理由仍在且仍可编辑
  await page.reload();
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
  await page.getByRole('button', { name: '全屏显示' }).click();
  await expect(page.locator('.lg-pbp__text').filter({ hasText: '趁传时漏踩二垒' })).toBeVisible();
  await expect(page.getByRole('button', { name: '编辑出局理由' }).first()).toBeVisible();
});

test('Issue #656 追加：取消「其他」输入不产生出局、不写日志', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await recordSingle(page);
  await page.getByRole('button', { name: '全屏显示' }).click();
  await expect(page.locator('.lg-pbp')).toBeVisible();
  const rowsBefore = await page.locator('.lg-pbp__row').count();

  const menu = await dragRunner(page, 1, 1, 'out');
  await expect(menu).toBeVisible();
  await pickMenuItem(page, '其他');
  await page.getByRole('button', { name: '取消' }).click();

  await expect(page.locator('.rdm__panel:visible')).toHaveCount(0);
  await expect(page.locator('.el-message-box')).toHaveCount(0);
  await expect(page.locator('.lg-pbp__text').filter({ hasText: '其他：' })).toHaveCount(0);
  await expect(page.locator('.lg-pbp__row')).toHaveCount(rowsBefore);
  await expect(page.getByRole('img', { name: '垒包：一垒有人' })).toBeVisible();
});

test('全屏模式回归：原因弹窗保持在视口中央', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await page.getByRole('button', { name: '全屏显示' }).click();
  await expect(page.locator('.card-body-fullscreen')).toBeVisible();
  const menu = await dragRunner(page, 1, 2, 'safe');
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  const centerY = box.y + box.height / 2;
  expect(Math.abs(centerY - viewport.height / 2)).toBeLessThanOrEqual(32);
});

test('普通模式回归：原因弹窗保持在视口中央', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  const menu = await dragRunner(page, 1, 2, 'safe');
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  const centerY = box.y + box.height / 2;
  expect(Math.abs(centerY - viewport.height / 2)).toBeLessThanOrEqual(32);
});

async function walkRunnerToThird(page) {
  await throwBalls(page, 4);
  await dragRunner(page, 1, 2, 'safe');
  await pickMenuItem(page, '盗垒成功 (SB)');
  await dragRunner(page, 2, 3, 'safe');
  await pickMenuItem(page, '盗垒成功 (SB)');
}

async function expectNoSacrificeAdvanceReasons(menu) {
  await expect(menu.getByText('牺牲高飞推进（有打点）')).toHaveCount(0);
  await expect(menu.getByText('牺牲触击推进')).toHaveCount(0);
}

test('#654：击球员选 SF，跑者用上一棒内推进（有打点）得分，SF/RBI/pitchSf 准确', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await walkRunnerToThird(page);

  await openBipType(page, '飞球');
  await clickBipItem(page, '高飞牺牲（SF）');
  await clickFielder(page, 'CF');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  const homeMenu = await dragRunner(page, 3, 4, 'safe');
  await expect(homeMenu.getByText('上一棒内推进（有打点）')).toBeVisible();
  await expectNoSacrificeAdvanceReasons(homeMenu);
  await pickMenuItem(page, '上一棒内推进（有打点）');

  const snap = await saveGame(page, bucket);
  expect(snap.gameState.outs).toBe(1);
  expect(snap.playerStatsById['202'].batting).toMatchObject({ sf: 1, rbi: 1, ab: 0 });
  expect(snap.playerStatsById['101'].pitching.pitchSf).toBe(1);
  expect(snap.playerStatsById['201'].batting.r).toBe(1);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('接杀 牺飞');
  expect(log).toContain('上一棒内推进（有打点）');
});

test('#654：击球员选 SH，跑者用上一棒内推进（牺牲打）得分，SH/RBI/pitchSh 准确且不重复改 SF/SH/AB', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await walkRunnerToThird(page);

  await openBipType(page, '短打');
  await clickBipItem(page, '牺牲触击（SH）');
  await clickFielder(page, '3B');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  const homeMenu = await dragRunner(page, 3, 4, 'safe');
  await expect(homeMenu.getByText('上一棒内推进（牺牲打）')).toBeVisible();
  await expectNoSacrificeAdvanceReasons(homeMenu);
  await pickMenuItem(page, '上一棒内推进（牺牲打）');

  const snap = await saveGame(page, bucket);
  expect(snap.gameState.outs).toBe(1);
  expect(snap.playerStatsById['202'].batting).toMatchObject({ sh: 1, sf: 0, rbi: 1, ab: 0 });
  expect(snap.playerStatsById['101'].pitching.pitchSh).toBe(1);
  expect(snap.playerStatsById['201'].batting.r).toBe(1);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('牺牲触击');
  expect(log).toContain('上一棒内推进（牺牲打）');
});

test('#735：飞球「失误 + 牺牲打」记 SF/RBI/pitchSf，飞球菜单不再提供界外球+失误', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await walkRunnerToThird(page);

  await openBipType(page, '飞球');
  const bip = page.locator('.lgpm__col--bip');
  await expect(bip.locator('.lgpm__cn, .lgpm__result').filter({ hasText: /^界外球 \+ 失误$/ })).toHaveCount(0);
  await clickBipItem(page, '失误 + 牺牲打');
  await clickFielder(page, 'RF'); // 失误责任守备员
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, 'RF'); // 落点（落点守备员自动作为首传）
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  // 打者因失误安全上一垒；三垒跑者回本垒选「上一棒内推进（牺牲打）」只补 RBI
  const homeMenu = await dragRunner(page, 3, 4, 'safe');
  await expect(homeMenu.getByText('上一棒内推进（牺牲打）')).toBeVisible();
  await pickMenuItem(page, '上一棒内推进（牺牲打）');

  const snap = await saveGame(page, bucket);
  expect(snap.gameState.outs).toBe(0);
  expect(snap.playerStatsById['202'].batting).toMatchObject({ sf: 1, rbi: 1, ab: 0 });
  expect(snap.playerStatsById['101'].pitching.pitchSf).toBe(1);
  expect(snap.playerStatsById['109'].fielding.e).toBe(1); // RF 失误
  expect(snap.playerStatsById['201'].batting.r).toBe(1);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('失误 + 牺牲打');
  expect(log).toContain('上一棒内推进（牺牲打）');
});

test('#734：滚地球菜单提供「牺牲触击（SH）」，记 SH/pitchSh 且不计 AB', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await walkRunnerToThird(page);

  await openBipType(page, '滚地球');
  await expect(page.locator('.lgpm__col--bip').getByText('牺牲触击（SH）')).toBeVisible();
  await clickBipItem(page, '牺牲触击（SH）');
  await clickFielder(page, '3B');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  const homeMenu = await dragRunner(page, 3, 4, 'safe');
  await expect(homeMenu.getByText('上一棒内推进（牺牲打）')).toBeVisible();
  await pickMenuItem(page, '上一棒内推进（牺牲打）');

  const snap = await saveGame(page, bucket);
  expect(snap.gameState.outs).toBe(1);
  expect(snap.playerStatsById['202'].batting).toMatchObject({ sh: 1, sf: 0, rbi: 1, ab: 0 });
  expect(snap.playerStatsById['101'].pitching.pitchSh).toBe(1);
  expect(snap.playerStatsById['201'].batting.r).toBe(1);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('牺牲触击');
});

test('#735：满垒失误+牺牲打但被迫跑者本垒出局，按规则 9.08(c) 不记牺牲、计 AB', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 1);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 2);
  await throwBalls(page, 4);
  await waitForRunnerToken(page, 3);

  await openBipType(page, '滚地球');
  await clickBipItem(page, '失误 + 牺牲打');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, '2B');
  await page.getByRole('button', { name: '完成记录' }).click();
  await expect(page.locator('.hsc-inline__btn--out')).toBeVisible();
  await page.locator('.hsc-inline__btn--out').click();
  await pickMenuItem(page, '封杀出局'); // 三垒被迫跑者本垒出局
  await page.waitForTimeout(500);

  const snap = await saveGame(page, bucket);
  // 本 play 有跑者出局 → 不记 SF/SH，按普通失误记 AB（规则 9.08(c)/(d)）
  expect(snap.gameState.outs).toBe(1);
  expect(snap.playerStatsById['204'].batting).toMatchObject({ sf: 0, sh: 0, ab: 1 });
  expect(snap.playerStatsById['101'].pitching.pitchSf ?? 0).toBe(0);
  expect(snap.playerStatsById['101'].pitching.pitchSh ?? 0).toBe(0);
  expect(snap.playerStatsById['103'].fielding.e).toBe(1);
  expect(snap.playerStatsById['201'].batting.r ?? 0).toBe(0);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('一失上垒');
  expect(log).not.toContain('失误 + 牺牲打');
});

test('#735：失误+牺牲打后跑者本垒出局，按规则 9.08(c)/(d) 回撤牺牲打并计 AB', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await walkRunnerToThird(page);

  await openBipType(page, '飞球');
  await clickBipItem(page, '失误 + 牺牲打');
  await clickFielder(page, 'RF');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.waitForTimeout(300);
  await clickFielder(page, 'RF');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  // 三垒跑者回本垒被触杀：同一 play 有跑者出局 → 回撤牺牲打
  const homeMenu = await dragRunner(page, 3, 4, 'out');
  await expect(homeMenu.getByText('牵制/触杀出局')).toBeVisible();
  await pickMenuItem(page, '牵制/触杀出局');
  await clickFielder(page, 'RF');
  await clickFielder(page, 'C');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);

  const snap = await saveGame(page, bucket);
  expect(snap.gameState.outs).toBe(1);
  expect(snap.playerStatsById['202'].batting).toMatchObject({ sf: 0, sh: 0, ab: 1 });
  expect(snap.playerStatsById['101'].pitching.pitchSf ?? 0).toBe(0);
  expect(snap.playerStatsById['109'].fielding.e).toBe(1);
  expect(snap.playerStatsById['201'].batting.r ?? 0).toBe(0);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('牺牲打已回撤');
});

test('#735：牺牲短打（安全）因野手选择上垒，按规则 9.08(b) 记 SH 且不计 AB', async ({ page }) => {
  const bucket = { snapshots: [] };
  await openLiveGame(page, bucket);
  await throwBalls(page, 4);

  await openBipType(page, '短打');
  await clickBipItem(page, '牺牲短打（安全）');
  await clickBipItem(page, '因野手选择安全上垒');
  await clickFielder(page, '3B');
  await clickFielder(page, '1B');
  await page.getByRole('button', { name: /完成记录/ }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /^无跑者出局$/ }).click();
  await page.waitForTimeout(500);

  const snap = await saveGame(page, bucket);
  expect(snap.playerStatsById['202'].batting).toMatchObject({ sh: 1, sf: 0, ab: 0 });
  expect(snap.playerStatsById['101'].pitching.pitchSh).toBe(1);
  const log = JSON.stringify(snap.eventLog);
  expect(log).toContain('牺牲短打安全上垒');
});
