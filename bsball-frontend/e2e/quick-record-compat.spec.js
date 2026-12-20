import { test, expect } from '@playwright/test';

// #770 Task #6 · 快速记录 ↔ LiveGame 快照互操作 e2e（local-mocked）：
// 用 quick 页录制 2 个打席产生云端快照（拦截 POST live-snapshot 捕获 payload），
// 把该 snapshotJson 喂给 LiveGame 页的还原路径（mock GET live-snapshot 返回它），
// 断言 LiveGame 能解析还原（成功 toast「已从云端录入快照恢复现场」+ 换人模式按钮可渲染）。
// 同时在 quick 侧静态断言快照 payload 含 LiveGame Vl() 还原所需关键键位
// （lineup 行 {id, playerId} 双键、fieldingPositionsBaseline、teamsData、gameState）。

test.describe('快速记录 ↔ LiveGame 快照互操作（local mocked）', () => {
  test.setTimeout(150_000);

  test('quick 录制的快照可被 LiveGame 页还原', async ({ page }) => {
    const {
      openRecordedPage, clickPad, recordStrikeoutSwing, LIVE_URL,
    } = await import('./quick-record-helpers.js');
    const m = await openRecordedPage(page);

    // ── quick 页录 2 个打席：BB（301 保送）+ 挥空三振（302），各手动保存一次 ──
    await clickPad(page, 'ball', 4);
    await expect(page.locator('.qsb__base--first')).toHaveClass(/is-on/);
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() => m.snapshots.length).toBe(1);

    await recordStrikeoutSwing(page);
    await expect(page.locator('.qsb__count--outs .qsb__dot.is-on')).toHaveCount(1);
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() => m.snapshots.length).toBe(2);

    // mock 在 POST live-snapshot 时已把 state.snapshotJson 更新为最新 payload（前端序列化原样）
    const quickSnapshotJson = m.state.snapshotJson;
    expect(quickSnapshotJson).toBeTruthy();

    // ── 静态键位断言：LiveGame Vl() 还原所需关键键位 ──
    const snap = JSON.parse(quickSnapshotJson);
    // lineup 行 {id, playerId} 双键（id 供 Vl()、playerId 供 quick 引擎）
    expect(snap.homeLineup).toHaveLength(9);
    expect(snap.awayLineup).toHaveLength(9);
    for (const row of [...snap.homeLineup, ...snap.awayLineup]) {
      expect(row.id).toBe(row.playerId);
      expect(row.id).toBeGreaterThan(0);
      expect(row.name).toBeTruthy();
    }
    expect(snap.fieldingPositionsBaseline).toBe(true);
    expect(snap.teamsData).toHaveProperty('home');
    expect(snap.teamsData).toHaveProperty('away');
    expect(snap.gameState).toHaveProperty('inning');
    expect(snap.gameState).toHaveProperty('isTop');
    expect(snap.gameState).toHaveProperty('runners');
    expect(snap.gameStarted).toBe(true);
    expect(snap.awayFieldingPitcherId).toBe(201);
    expect(snap.homeFieldingPitcherId).toBe(101);
    // 录制的 2 个打席证据完整
    expect(snap.playEvents).toHaveLength(2);
    expect(snap.playEventsComplete).toBe(true);
    expect(snap.quickRecordStats).toBeTruthy();

    // ── 端到端：把该 snapshotJson 喂给 LiveGame 页还原路径 ──
    // 同一 page 的 mock 中 GET live-snapshot 已返回 state.snapshotJson（即最新 quick 快照）。
    // 进页自动恢复链路：yc() → _c()（GET game status=live → getLiveSnapshot → 本地缓存被清空
    // → source:"server" → Vl(quick 快照)），发 serverRestored toast「已从服务器恢复录入现场」。
    // （「已从云端录入快照恢复现场」是 ER 缺口 → bc() 手动从云端恢复路径的文案，进页自动还原不经过。）
    await page.goto(LIVE_URL);
    // 还原成功标志 1：LiveGame 正常渲染（换人模式入口可见）
    await expect(page.getByRole('button', { name: '换人模式' })).toBeVisible({ timeout: 20000 });
    // 还原成功标志 2：服务器恢复 toast（观测到 vite dev 首次编译慢时可能双发（wc() 3s 节流窗外
    // 二次触发），还原幂等无数据问题 → 用 .first() 兼容单/双 toast，双发记入报告观察项）
    await expect(page.getByText('已从服务器恢复录入现场').first()).toBeVisible({ timeout: 20000 });
    // 还原成功标志 3（持久证据，不依赖短命 toast）：记分牌容器聚合断言——
    // BB 后 301 在一垒（垒包：一垒有人）、两打席后下一棒「客3 3棒」、主队投手「主1」
    await expect(page.getByRole('img', { name: '垒包：一垒有人' })).toBeVisible();
    const scoreboard = page.getByRole('group', { name: '实时记分牌' });
    await expect(scoreboard).toBeVisible();
    await expect(scoreboard).toContainText('客3');
    await expect(scoreboard).toContainText('3棒');
    await expect(scoreboard).toContainText('主1');
    // 无还原失败类提示（功能缺陷会被这些断言捕获）
    await expect(page.getByText('该比赛无法继续录入')).toHaveCount(0);
    await expect(page.getByText('该场暂无可恢复的录入数据，请先确认先发阵容')).toHaveCount(0);
    await expect(page.getByText('从云端恢复失败')).toHaveCount(0);
  });

  test('审查 C1：LiveGame 三分制 ip（0.1/0.2/1.0）→ 还原 outsRecorded 1/2/3 → 保存出口回到同值', async ({ page }) => {
    const {
      installQuickMocks, setAdminAuth, buildRecordSnapshot, QUICK_URL,
    } = await import('./quick-record-helpers.js');
    const m = await installQuickMocks(page, { snapshotJson: '' });
    await setAdminAuth(page);
    await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
    await page.setViewportSize({ width: 390, height: 844 });

    // LiveGame kf() 形状的 playerStatsById fixture：投手行 ip 为三分制记法（0.1=1 出局）。
    // 无 quickRecordStats（引擎原生统计）→ 引擎走 statsFromPlayerStatsById 换算通道（审查 C1 场景）
    function snapshotWithPitcherIp(ip) {
      const snap = buildRecordSnapshot();
      delete snap.quickRecordStats;
      snap.playerStatsById = {
        101: {
          id: 101, name: '主1', position: 'P', teamId: 12,
          stats: { batting: {}, pitching: { ip, np: 9, pitchSo: 0, pitchBf: 3, er: 0 } },
        },
      };
      return snap;
    }

    const cases = [
      { ip: 0.1, outs: 1 },
      { ip: 0.2, outs: 2 },
      { ip: 1.0, outs: 3 },
    ];
    let savedCount = 0;
    for (const { ip, outs } of cases) {
      m.state.snapshotJson = JSON.stringify(snapshotWithPitcherIp(ip));
      await page.goto(QUICK_URL);
      await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });

      await page.locator('.qr-save-btn').click();
      await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
      await expect.poll(() => m.savedLive.length).toBeGreaterThan(savedCount);
      savedCount = m.savedLive.length;

      // 还原侧：三分制 ip 逆运算为出局真值（引擎内只落 outsRecorded，不落 ip）
      const snapOut = JSON.parse(m.snapshots.at(-1).snapshotJson);
      expect(snapOut.quickRecordStats['12_101_1'].outsRecorded).toBe(outs);

      // 出口侧：save-live DTO 投手行 ip 按三分制公式生成，回到输入同值（不再产出真小数 0.333）
      const pitcherRow = m.savedLive.at(-1).stats.find(
        (r) => r.playerId === 101 && r.isPitcher === 1
      );
      expect(pitcherRow, `ip=${ip} 出口行`).toBeTruthy();
      expect(pitcherRow.ip).toBe(ip);
    }
  });

  test('T3 换人 → quick 重进还原：占用者/棒次/名册池正确；undo 撤销新换人（旧台账幂等重传）', async ({ page }) => {
    const {
      openRecordedPage, QUICK_URL,
    } = await import('./quick-record-helpers.js');
    const m = await openRecordedPage(page);

    // 第一次进页：UI 换人（第 2 棒 主2 → 主册10）＋手动保存
    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
    await page.locator('.qsub__row', { hasText: '第2棒' }).click();
    await page.locator('.qsub__row', { hasText: '主册10' }).click();
    await page.locator('.qsub__confirm').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() => m.snapshots.length).toBeGreaterThan(0);
    const firstTx = JSON.parse(m.snapshots.at(-1).snapshotJson)
      .quickRecordSubstitutions.at(-1).transactionId;

    // 重进：mock GET live-snapshot 已是最新 → restore 现场还原（还原成功横幅）
    await page.goto(QUICK_URL);
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qr-restore-ok')).toBeVisible();

    // 占用者/棒次/名册池：槽位 2 行＝主册10（替补占用者）；#804 再上场放开后被换下者主2 回池，
    // 池＝主2（回池）/主册11/主册12（3 人可上场）
    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await expect(page.locator('.qsub__team', { hasText: '主队E2E' })).toContainText('3 人可上场');
    await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
    await expect(page.locator('.qsub__row', { hasText: '第2棒' })).toContainText('主册10');

    // 还原后继续换人（第 3 棒 主3 → 主册11）：还原现场可正常续录
    await page.locator('.qsub__row', { hasText: '第3棒' }).click();
    await page.locator('.qsub__row', { hasText: '主册11' }).click();
    await page.locator('.qsub__confirm').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();

    // DTO：还原带回的旧台账（transactionId 不变，后端幂等去重）＋新换人（新 uuid）
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() => m.savedLive.length).toBeGreaterThan(0);
    const dto = m.savedLive.at(-1);
    expect(dto.substitutions).toHaveLength(2);
    expect(dto.substitutions[0].transactionId).toBe(firstTx);
    expect(dto.substitutions[1].transactionId).not.toBe(firstTx);
    const batRow = (id) => dto.stats.find(
      (r) => r.teamId === 12 && r.isPitcher === 0 && r.playerId === id
    );
    // 棒次口径：被换下者保留棒次（GS=1）；替补 battingOrder=null（GS=0）紧排其下
    expect(batRow(102)).toMatchObject({ battingOrder: 2, fieldingGs: 1 });
    expect(batRow(110)).toMatchObject({ battingOrder: null, fieldingGs: 0 });
    expect(batRow(103)).toMatchObject({ battingOrder: 3, fieldingGs: 1 });
    expect(batRow(111)).toMatchObject({ battingOrder: null, fieldingGs: 0 });

    // undo 撤销第二次换人 → 保存后台账只剩还原带回那笔、阵容回 103
    await page.locator('.qpp__aux-btn', { hasText: '撤销' }).click();
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() => m.savedLive.length).toBeGreaterThan(1);
    const dto2 = m.savedLive.at(-1);
    expect(dto2.substitutions).toHaveLength(1);
    expect(dto2.substitutions[0].transactionId).toBe(firstTx);
    const row2 = (id) => dto2.stats.find(
      (r) => r.teamId === 12 && r.isPitcher === 0 && r.playerId === id
    );
    expect(row2(103)).toMatchObject({ battingOrder: 3, fieldingGs: 1 });
    expect(row2(111)).toBeUndefined(); // 撤回板凳零统计替补行 Oo 过滤
    expect(row2(110)).toMatchObject({ battingOrder: null, fieldingGs: 0 }); // 第一次换人仍在
  });

  test('T3 换人快照 → LiveGame 跨页还原：toast/换人模式入口/守备板占用者（C 位背号 29）', async ({ page }) => {
    const {
      installQuickMocks, setAdminAuth, buildRecordSnapshot, QUICK_URL, LIVE_URL,
    } = await import('./quick-record-helpers.js');
    const m = await installQuickMocks(page, { snapshotJson: '' });
    await setAdminAuth(page);
    await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
    await page.setViewportSize({ width: 390, height: 844 });

    // 本测试快照：给阵容行补守位（完整版守备板 nf 按 position 映射；共享 fixture 守位为空，
    // 守位不影响换人元数据还原，仅影响守备板显示，故只在本测试内补）
    const snap0 = buildRecordSnapshot();
    const POS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
    for (const side of ['home', 'away']) {
      snap0[`${side}Lineup`].forEach((row, i) => { row.position = POS[i] ?? ''; });
    }
    m.state.snapshotJson = JSON.stringify(snap0);

    await page.goto(QUICK_URL);
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });

    // UI 换人（第 2 棒 主2(C) → 主册10，继承守位 C）＋手动保存
    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
    await page.locator('.qsub__row', { hasText: '第2棒' }).click();
    await page.locator('.qsub__row', { hasText: '主册10' }).click();
    // 摘要三段式：【队名】第N棒／换下 #2 主2 (C)／换上 #29 主册10 (-)
    // （innerText 中 #号 紧贴「换下/换上」，无空格）
    await expect(page.locator('.qsub__summary')).toContainText('【主队E2E】第2棒');
    await expect(page.locator('.qsub__summary')).toContainText('换下#2 主2 (C)');
    await expect(page.locator('.qsub__summary')).toContainText('换上#29 主册10');
    await page.locator('.qsub__confirm').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() => m.snapshots.length).toBeGreaterThan(0);

    // 跨页：同一 page 的 mock GET live-snapshot 已返回含换人元数据的快照
    // → LiveGame Vl() 消费 lineupStarterIds/slotSubHistory/bench/unavailablePlayerIds 还原
    await page.goto(LIVE_URL);
    await expect(page.getByRole('button', { name: '换人模式' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('已从服务器恢复录入现场').first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('该比赛无法继续录入')).toHaveCount(0);
    await expect(page.getByText('该场暂无可恢复的录入数据，请先确认先发阵容')).toHaveCount(0);
    await expect(page.getByText('从云端恢复失败')).toHaveCount(0);
    // 占用者正确：守备板 C 位（第 2 槽）＝替补主册10（号 29）；先发主2（号 2）已被换下
    const cDef = page.locator('g.defender-hit[data-pos="C"]');
    await expect(cDef).toBeVisible();
    await expect(cDef).toContainText('#29');
  });
});
