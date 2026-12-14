import { test, expect } from '@playwright/test';

// #770 Task #6 · 快速记录离线链路 e2e（local-mocked）：
// ① 断网录制 → 保存入队（徽章「已离线暂存」+ 离线横幅 + 2 条待上传，无保存失败误报）
//    → 恢复联网自动按序重放（save-live → live-snapshot）→ 横幅消失
// ② save-live 409 → 冲突面板（重试上传，无强推按钮）→ 重试成功
// ③ live-snapshot 409 → 冲突面板（强推按钮）→ allowEvidenceShrink:true 强推成功
// 离线模拟：context.setOffline 驱动 navigator.onLine/offline 事件（横幅语义），
// Node 侧 online 旗标让 route 对白名单写请求 abort（模拟 Failed to fetch → request 层入队）。
// route.fulfill 在离线下仍会成功，因此必须用 abort 让请求真实失败才能走 maybeEnqueue 路径。

test.describe('快速记录离线链路（local mocked）', () => {
  test.setTimeout(150_000);

  /** 断网 → 录一打席（BB）→ 手动保存 → 断言入队徽章与横幅（无失败误报） */
  async function recordOfflinePlatesAppearance(page, m) {
    const { clickPad, expectBases } = await import('./quick-record-helpers.js');
    await page.context().setOffline(true);
    m.state.online = false;
    // 4 坏球 → BB 落定
    await clickPad(page, 'ball', 4);
    await expectBases(page, { 1: 'on' });
    // 手动保存 → 双写被队列收编
    await page.locator('.qr-save-btn').click();
    // 徽章「已离线暂存」而非「保存失败」（无失败误报）
    await expect(page.locator('.qr-save-badge')).toHaveText('已离线暂存', { timeout: 15000 });
    await expect(page.locator('.qr-save-badge--failed')).toHaveCount(0);
    await expect(page.locator('.qr-error')).toHaveCount(0);
    // 离线横幅：标题 + 2 条待上传（save-live + live-snapshot）
    await expect(page.locator('.qr-offline__title')).toHaveText('离线录制中，数据已暂存');
    await expect(page.locator('.qr-offline__count')).toHaveText('2 条待上传');
    // 离线期间请求全部 abort：mock 未收到任何写请求
    expect(m.savedLive.length).toBe(0);
    expect(m.snapshots.length).toBe(0);
  }

  /** 审查 W1 跨比赛 case 专用：game/20 短加 mock（后注册的 route 先匹配；杂项 fallback 给 game/10 安装器） */
  async function installGame20Mocks(page, m) {
    const game20 = { savedLive: [], snapshots: [] };
    await page.route('**/bsball-server/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace('/bsball-server', '');
      const method = req.method();
      const json = (data) => route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 200, data }),
      });
      const isWriteWhitelist =
        method === 'POST' && /\/(save-live|live-snapshot|earned-runs\/reconstruct)$/.test(path);
      if (isWriteWhitelist && !m.state.online) return route.abort('internetdisconnected');
      if (path === '/game/20' && method === 'GET') {
        return json({
          id: 20, eventId: 1, homeTeamId: 12, awayTeamId: 15,
          status: 'live', gameMode: 'BASEBALL',
          inning: 1, topBottom: 'top', homeScore: 0, awayScore: 0,
        });
      }
      if (path === '/game/20/live-snapshot' && method === 'GET') {
        return json({ snapshotJson: m.state.snapshot20 ?? '' });
      }
      if (path === '/game/20/live-snapshot' && method === 'POST') {
        const body = req.postDataJSON();
        game20.snapshots.push(body);
        m.state.snapshot20 = body.snapshotJson;
        return json({ success: true });
      }
      if (path === '/game/20/save-live' && method === 'POST') {
        game20.savedLive.push(req.postDataJSON());
        return json({ success: true });
      }
      if (path === '/game/20/lineup-snapshot' && method === 'POST') {
        const body = req.postDataJSON();
        m.state.snapshot20 = body.snapshotJson;
        return json({ success: true });
      }
      return route.fallback();
    });
    return game20;
  }

  /** 审查 W1 跨比赛 case 专用：仅用 Node 侧 offline 旗标（不用 context.setOffline，
   *  避免连 GET 一起断掉导致跨页导航/bootstrap 失败）；断言入队徽章而非离线横幅 */
  async function recordOfflineBB(page, m) {
    const { clickPad, expectBases } = await import('./quick-record-helpers.js');
    m.state.online = false;
    await clickPad(page, 'ball', 4);
    await expectBases(page, { 1: 'on' });
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已离线暂存', { timeout: 15000 });
    await expect(page.locator('.qr-save-badge--failed')).toHaveCount(0);
  }

  /** W1 跨比赛 case 专用：game/20 的录制快照（gameId:20，lineup 行同款） */
  async function snapshotForGame20(m) {
    const { buildRecordSnapshot } = await import('./quick-record-helpers.js');
    const snap20 = buildRecordSnapshot();
    snap20.gameId = 20;
    m.state.snapshot20 = JSON.stringify(snap20);
  }

  test('断网录制入队 → 恢复联网自动按序重放 → 横幅消失', async ({ page }) => {
    const { openRecordedPage } = await import('./quick-record-helpers.js');
    const online = { value: true };
    const m = await openRecordedPage(page, { online });

    await recordOfflinePlatesAppearance(page, m);

    // 恢复联网：Node 侧旗标 + context.setOffline(false)（触发 online 事件自动重放）
    m.state.online = true;
    await page.context().setOffline(false);
    // 重放请求真实到达 mock：双写成对各一筆（poll 条件＝成对，防 save-live 先到、快照在途误判）
    await expect.poll(
      () => (m.savedLive.length === m.snapshots.length ? m.savedLive.length : -1),
      { timeout: 15000 }
    ).toBe(1);
    // 重放请求序列：save-live 先于 live-snapshot（离线期间 abort 的请求已记 log，取尾部 2 条）
    const writes = m.requestLog
      .filter((r) => r.method === 'POST' && /\/(save-live|live-snapshot)$/.test(r.path))
      .map((r) => r.path);
    expect(writes.slice(-2)).toEqual(['/game/10/save-live', '/game/10/live-snapshot']);
    // 重放成功后队列清空 → 横幅消失
    await expect(page.locator('.qr-offline')).toHaveCount(0, { timeout: 15000 });
    // 重放的 save-live payload 是离线时的完整 DTO
    expect(m.savedLive[0].game.status).toBe('live');
    expect(m.savedLive[0].stats.length).toBeGreaterThan(0);
    expect(JSON.parse(m.snapshots[0].snapshotJson).playEventsComplete).toBe(true);
  });

  test('save-live 409 → 冲突面板重试上传成功（无强推按钮）', async ({ page }) => {
    const { openRecordedPage } = await import('./quick-record-helpers.js');
    const online = { value: true };
    const m = await openRecordedPage(page, {
      online,
      conflictPlan: { 'save-live': 1 },
    });

    await recordOfflinePlatesAppearance(page, m);

    // 恢复联网 → 重放 save-live 撞 409 → 冲突面板
    m.state.online = true;
    await page.context().setOffline(false);
    await expect(page.locator('.qcp__sheet')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qcp__title')).toHaveText('保存冲突，需要确认');
    // save-live 409 无「强制以本地覆盖」按钮（仅 live-snapshot 有）
    await expect(page.locator('.qcp__act--force')).toHaveCount(0);
    // 本地暂存摘要：比分行
    await expect(page.locator('.qcp__fact dd').first()).toContainText('0 : 0');

    // 重试上传 → save-live 成功 → live-snapshot 成功 → 面板与横幅消失
    await page.locator('.qcp__act--retry').click();
    await expect(page.locator('.qcp__sheet')).toHaveCount(0, { timeout: 15000 });
    await expect.poll(
      () => (m.savedLive.length === m.snapshots.length ? m.savedLive.length : -1),
      { timeout: 15000 }
    ).toBe(1);
    await expect(page.locator('.qr-offline')).toHaveCount(0, { timeout: 15000 });
  });

  test('live-snapshot 409 → 强制以本地覆盖（allowEvidenceShrink:true）成功', async ({ page }) => {
    const { openRecordedPage } = await import('./quick-record-helpers.js');
    const online = { value: true };
    const m = await openRecordedPage(page, {
      online,
      conflictPlan: { 'live-snapshot': 1 },
    });

    await recordOfflinePlatesAppearance(page, m);

    // 恢复联网 → save-live 重放成功 → live-snapshot 撞 409 → 冲突面板
    m.state.online = true;
    await page.context().setOffline(false);
    await expect(page.locator('.qcp__sheet')).toBeVisible({ timeout: 15000 });
    // live-snapshot 409 有「强制以本地覆盖」按钮
    const forceBtn = page.locator('.qcp__act--force');
    await expect(forceBtn).toBeVisible();
    // 快照冲突摘要：比分 + 逐棒事件数
    await expect(page.locator('.qcp__fact dd').first()).toContainText('逐棒事件');

    // 强推 → replayOne 带 allowEvidenceShrink:true 重发该条
    await forceBtn.click();
    await expect(page.locator('.qcp__sheet')).toHaveCount(0, { timeout: 15000 });
    await expect.poll(() => m.snapshots.length, { timeout: 15000 }).toBe(1);
    expect(m.snapshots[0].allowEvidenceShrink).toBe(true);
    expect(m.savedLive.length).toBe(1);
    await expect(page.locator('.qr-offline')).toHaveCount(0, { timeout: 15000 });
  });

  test('审查 W1①：两场比赛各自离线入队 → 重放按 gameId 互不覆盖', async ({ page }) => {
    const { openRecordedPage, QUICK_URL } = await import('./quick-record-helpers.js');
    const online = { value: true };
    const m = await openRecordedPage(page, { online });
    const game20 = await installGame20Mocks(page, m);

    // 比赛 10 离线录 BB → 入队 2 条（merged 键 save-live:10 / live-snapshot:10）
    await recordOfflineBB(page, m);

    // 比赛 20 快照（gameId:20）→ 整页导航（入队后无未保存变更，离页守卫放行）
    await snapshotForGame20(m);
    await page.goto('/bs-ball/bs-ball/admin/events/1/games/20/quick');
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });

    // 比赛 20 离线录 BB → 入队 2 条（save-live:20 / live-snapshot:20，与比赛 10 互不覆盖）
    await recordOfflineBB(page, m);

    // 恢复联网 → 回比赛 10 页手动重放全部 4 条
    m.state.online = true;
    await page.goto(QUICK_URL);
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
    await page.locator('.qr-offline__upload').click();

    // 两场各自到达自己的端点：互不覆盖、互不串写（poll 条件＝两场各自成对；
    // 每场一次双写入队 2 条 = 1 save-live + 1 live-snapshot，故 savedLive 总数为 2）
    await expect.poll(
      () => (m.savedLive.length === m.snapshots.length
        && game20.savedLive.length === game20.snapshots.length
        ? m.savedLive.length + game20.savedLive.length : -1),
      { timeout: 15000 }
    ).toBe(2);
    expect(JSON.parse(m.snapshots[0].snapshotJson).gameId).toBe(10);
    expect(JSON.parse(game20.snapshots[0].snapshotJson).gameId).toBe(20);
    await expect(page.locator('.qr-offline')).toHaveCount(0, { timeout: 15000 });
  });

  test('审查 W1①：冲突面板「放弃本地」只清当前比赛暂存（gameId 作用域）', async ({ page }) => {
    const { openRecordedPage, QUICK_URL } = await import('./quick-record-helpers.js');
    const online = { value: true };
    const m = await openRecordedPage(page, { online, conflictPlan: { 'save-live': 1 } });
    const game20 = await installGame20Mocks(page, m);

    // 两场各入队 2 条
    await recordOfflineBB(page, m);
    await snapshotForGame20(m);
    await page.goto('/bs-ball/bs-ball/admin/events/1/games/20/quick');
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
    await recordOfflineBB(page, m);

    // 回比赛 10 → 重放第一笔 save-live 撞 409 → 冲突面板
    m.state.online = true;
    await page.goto(QUICK_URL);
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
    await page.locator('.qr-offline__upload').click();
    await expect(page.locator('.qcp__sheet')).toBeVisible({ timeout: 15000 });

    // 放弃本地 → 只清比赛 10 的 2 条（gameId 作用域），比赛 20 的 2 条保留
    await page.locator('.qcp__act--discard').click();
    // W1 收尾修复：discarded 态出现即代表持久化确认——clear 的 IDB 删除事务
    // 全部 complete 后页面才进入 discardedLocal（横幅换成 discarded 文案），
    // 此时 reload 才不会杀掉删除事务导致已放弃暂存复活（复验 2/2 稳定复现的缺陷）
    await expect(page.locator('.qr-offline__title')).toHaveText(
      '已放弃本地暂存，以服务器现值为准；刷新页面即可还原现场。',
      { timeout: 15000 }
    );
    await expect(page.locator('.qcp__sheet')).toHaveCount(0, { timeout: 15000 });
    // discardedLocal 提示态下横幅计数不显示 → 整页刷新后以 pending 现值展示剩余 2 条
    await page.reload();
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qr-offline__count')).toHaveText('2 条待上传', { timeout: 15000 });

    // 再点上传 → 比赛 20 的 2 条成功重放；比赛 10 端点保持 0 写入（唯一一笔已被放弃清掉）
    await page.locator('.qr-offline__upload').click();
    await expect.poll(
      () => (game20.savedLive.length === game20.snapshots.length ? game20.savedLive.length : -1),
      { timeout: 15000 }
    ).toBe(1);
    expect(JSON.parse(game20.snapshots[0].snapshotJson).gameId).toBe(20);
    expect(m.savedLive.length).toBe(0);
    expect(m.snapshots.length).toBe(0);
    await expect(page.locator('.qr-offline')).toHaveCount(0, { timeout: 15000 });
  });

  test('审查 W3：离线重放成功后基线推进 → undo 的证据缩短带 allowEvidenceShrink（不再假 409）', async ({ page }) => {
    const { openRecordedPage, expectBases } = await import('./quick-record-helpers.js');
    const online = { value: true };
    const m = await openRecordedPage(page, { online });

    await recordOfflineBB(page, m);

    // 恢复联网 → 手动重放成功（save-live + live-snapshot 成对到达）
    m.state.online = true;
    await page.locator('.qr-offline__upload').click();
    await expect.poll(
      () => (m.savedLive.length === m.snapshots.length ? m.savedLive.length : -1),
      { timeout: 15000 }
    ).toBe(1);
    await expect(page.locator('.qr-offline')).toHaveCount(0, { timeout: 15000 });

    // undo 撤掉 BB → 事件 1→0（短于重放成功后的基线 1）→ debounce 自动保存
    // W3 前：基线未推进 → 不带 shrink → 服务器假 409 且无裁决入口；W3 后：带 allowEvidenceShrink:true 正常保存
    await page.locator('.qpp__aux-btn', { hasText: '撤销' }).click();
    await expectBases(page, { 1: null });
    await expect.poll(() => m.snapshots.length, { timeout: 15000 }).toBe(2);
    const shrinkBody = m.snapshots.at(-1);
    expect(shrinkBody.allowEvidenceShrink).toBe(true);
    expect(JSON.parse(shrinkBody.snapshotJson).playEvents).toHaveLength(0);
    // 无冲突面板、无保存失败徽章
    await expect(page.locator('.qcp__sheet')).toHaveCount(0);
    await expect(page.locator('.qr-save-badge--failed')).toHaveCount(0);
  });
});
