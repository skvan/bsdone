import { test, expect } from '@playwright/test';

// #770 输入式开局与临时加人 e2e（390x844 移动视口 · local-mocked）：
// ① B 主队输入建档开局：步骤 1「从名册选择/输入建档」双模式 tab → 背号+姓名行建档
//    （payload 有名含 name、无名行旧形状）→ 行直接进打序、投手=首个建档 id（限打序内）
//    → 自动进客队步骤 → 客队预填 1-9 → 确认开赛 lineup-snapshot payload 断言。
// ② C 私人赛临时加人：换人浮层「临时加人」入口 → 背号(+姓名)建档 → 注入板凳池 →
//    自动进入该队槽位选择（既有换人流）→ 换上 → 新打者统计落行 → 快照持久化
//    （quickRecordBench/awayBench 双形状：已上场不在板凳、被换下者 unavailable 回池）。
// ③ 受限赛回归：eventScope 非 team_private → 临时加人入口不出现。
// 交互与 mock 契约见 ./quick-record-helpers.js。

test.describe('快速记录输入式开局与临时加人（local mocked）', () => {
  test.setTimeout(150_000);

  test('B 主队输入建档开局：步骤1 背号+姓名 → 建档进打序 → 客队预填 → 确认开赛 payload', async ({ page }) => {
    const { installQuickMocks, setAdminAuth, QUICK_URL } = await import('./quick-record-helpers.js');
    const m = await installQuickMocks(page, { snapshotJson: '' });
    await setAdminAuth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUICK_URL);
    await expect(page.locator('.qsf__steps')).toBeVisible();

    // 步骤 1 双模式 tab：默认「从名册选择」；切「输入建档」
    await expect(page.getByRole('tab', { name: '从名册选择' })).toBeVisible();
    await page.getByRole('tab', { name: '输入建档' }).click();
    // 输入 3 行（全角背号＋姓名 / 纯号码）→ 提交建档
    await page.locator('.qsn__textarea').fill('1 张主\n２ 李副\n7');
    await page.locator('.qsn__submit').click();
    // 3 次正式 player/create：teamId=12（主队）；有名行含 name、无名行保持旧形状
    await expect.poll(() => m.playerCreates.length, { timeout: 15000 }).toBe(3);
    expect(m.playerCreatePaths.every((p) => p === '/player/create')).toBe(true);
    expect(m.playerCreates[0]).toEqual({ teamId: 12, number: '1', name: '张主' });
    expect(m.playerCreates[1]).toEqual({ teamId: 12, number: '2', name: '李副' });
    expect(m.playerCreates[2]).toEqual({ teamId: 12, number: '7' });
    // 建档完成自动进入步骤 2（客队默认输入建档）
    await expect(page.locator('.qsn__textarea')).toBeVisible({ timeout: 15000 });
    // 客队预填 1-9 → 提交 → 步骤 3
    await page.getByRole('button', { name: '预填 1-9' }).click();
    await page.locator('.qsn__submit').click();
    await expect.poll(() => m.playerCreates.length, { timeout: 15000 }).toBe(12);
    expect(m.playerCreatePaths.every((p) => p === '/player/create')).toBe(true);
    await page.getByRole('button', { name: '开始录制' }).click();
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });

    // lineup-snapshot payload：主队 3 行建档行（id 来自 mock 自增：主 300-302、客 303-311）
    expect(m.lineupSnapshots.length).toBe(1);
    const payload = JSON.parse(m.lineupSnapshots[0].snapshotJson);
    expect(payload.homeLineup).toHaveLength(3);
    for (const row of payload.homeLineup) expect(Number(row.id)).toBeGreaterThan(0);
    expect(payload.awayLineup).toHaveLength(9);
    expect(Number(payload.homeLineup[0].id)).toBe(300);
    // 投手=各自首个建档球员（默认 1 号、限打序内：打序行含投手 id）
    expect(payload.homeFieldingPitcherId).toBe(300);
    expect(payload.awayFieldingPitcherId).toBe(303);
    expect(payload.homeLineup.some((r) => Number(r.id) === 300)).toBe(true);
  });

  test('Issue #873 私人赛设置流输入建档：走 quick-temp-player 虚拟球员（不建正式名册）', async ({ page }) => {
    const { installQuickMocks, setAdminAuth, QUICK_URL } = await import('./quick-record-helpers.js');
    const m = await installQuickMocks(page, { snapshotJson: '', eventScope: 'team_private' });
    await setAdminAuth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUICK_URL);
    await expect(page.locator('.qsf__steps')).toBeVisible();
    await page.getByRole('tab', { name: '输入建档' }).click();
    await page.locator('.qsn__textarea').fill('1 张主');
    await page.locator('.qsn__submit').click();
    await expect.poll(() => m.playerCreates.length, { timeout: 15000 }).toBe(1);
    expect(m.playerCreatePaths).toEqual(['/game/10/quick-temp-player']);
    expect(m.playerCreates[0]).toEqual({ teamId: 12, number: '1', name: '张主' });
  });

  test('C 私人赛临时加人：建档入口 → player/create → 换上 → 统计落行 + 快照持久化', async ({ page }) => {
    const {
      openRecordedPage, recordStrikeoutSwing,
    } = await import('./quick-record-helpers.js');
    const m = await openRecordedPage(page, { eventScope: 'team_private' });

    // 第 1 打席三振（客 1 出局）→ 打席间隙进攻队可换（#804 门禁解除）
    await recordStrikeoutSwing(page);
    await expect(page.locator('.qsb__count--outs .qsb__dot.is-on')).toHaveCount(1);

    // 打开换人浮层：私人赛 → 阶段 1 出现两队「临时加人」入口（客队池空但入口可用）
    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await expect(page.locator('.qsub__sheet')).toBeVisible();
    const addAway = page.locator('.qsub__add-btn', { hasText: '客队E2E' });
    await expect(addAway).toBeVisible();

    // 临时加人建档：背号+姓名 → Issue #873 私人赛走 quick-temp-player（虚拟球员）→ 自动进入该队槽位选择
    await addAway.click();
    await page.locator('#qsub-add-number').fill('66');
    await page.locator('#qsub-add-name').fill('临时兵');
    await page.locator('.qsub__confirm').click();
    await expect.poll(() => m.playerCreates.length, { timeout: 15000 }).toBe(1);
    expect(m.playerCreatePaths).toEqual(['/game/10/quick-temp-player']);
    expect(m.playerCreates[0]).toEqual({ teamId: 15, number: '66', name: '临时兵' });
    await expect(page.locator('.qsub__row').first()).toBeVisible({ timeout: 5000 });

    // 换下第 2 棒（下一个打席即替补上场）→ 板凳池选临时兵 → 确认（既有换人流）
    await page.locator('.qsub__row', { hasText: '第2棒' }).click();
    await page.locator('.qsub__row', { hasText: '临时兵' }).click();
    await page.locator('.qsub__confirm').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();

    // 新打席＝临时兵 → 三振落定 → 统计落行（真实打席数据）
    await expect(page.locator('.qr-atbat__batter')).toContainText('临时兵');
    await recordStrikeoutSwing(page);

    // 手动保存 → save-live stats：临时球员 so=1、投手 pitchSo 累计 2
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    const dto = m.savedLive.at(-1);
    const tempBatter = dto.stats.find((r) => r.playerId === 300 && r.isPitcher === 0);
    expect(tempBatter).toBeTruthy();
    expect(tempBatter.so).toBe(1);
    expect(dto.stats.find((r) => r.playerId === 101 && r.isPitcher === 1).pitchSo).toBe(2);

    // 快照持久化：临时球员在打序（替补行 battingOrder=null）、不在板凳（互斥）、
    // 被换下者 unavailable 回池——quickRecordBench/awayBench 双形状一致
    const snap = JSON.parse(m.snapshots.at(-1).snapshotJson);
    expect(snap.awayLineup[1]).toMatchObject({ id: 300, playerId: 300, battingOrder: null });
    expect(snap.quickRecordBench.away.some((r) => r.playerId === 300)).toBe(false);
    expect(snap.awayBench.some((r) => r.playerId === 300)).toBe(false);
    expect(snap.awayUnavailablePlayerIds).toContain(202);
  });

  test('受限赛回归：换人浮层无临时加人入口（非 team_private 隐藏）', async ({ page }) => {
    const { openRecordedPage, recordStrikeoutSwing } = await import('./quick-record-helpers.js');
    await openRecordedPage(page); // /event/1 无 eventScope 键 → 受限语义
    // 前置真实动作（三振）确保 loadEventScope 已返回，排除异步竞态假绿
    await recordStrikeoutSwing(page);
    await page.locator('.qpp__more').click();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await expect(page.locator('.qsub__sheet')).toBeVisible();
    await expect(page.locator('.qsub__add-btn')).toHaveCount(0);
  });
});
