import { test, expect } from '@playwright/test';

// #770 T4 赛后记分表 e2e（390x844 移动视口 · local-mocked）：
// ① 完赛（finalSaved）→ .qbx 记分表挂载 → 完整版 GameDetailContent 渲染：
//    line score 逐局比分/R/H/E 合计、客队打者表（默认面板，9 棒+合计）、客队投手表（1 人+合计）、
//    主队 tab 切换（面板互斥）、撤销/返回赛程按钮仍在、documentElement.scrollWidth ≤ 390（页面不被撐破）；
//    撤销回录制 → 记分表卸载。
// ② stats 拉取失败（HTTP 500）→ 失败提示 + 重试钮 → 重试成功渲染记分表。
// mock 契约与记分表 fixture（buildBoxScoreData）/完赛辅助（finishGameAndAwaitFinal）见 ./quick-record-helpers.js。
// 行选择器先例：live-game-watch-batting-order-700.spec.js（element-plus 2.x fixed 列为 sticky，行 DOM 单份）。

test.describe('快速记录赛后记分表（T4 · local mocked）', () => {
  test.setTimeout(150_000);

  test('完赛→记分表渲染：逐局比分/合计/打者表/投手表/主队切换/撤销与返回按钮/页面不撐破', async ({ page }) => {
    const {
      openRecordedPage, captureRecordPage, setDarkTheme,
      buildBoxScoreData, finishGameAndAwaitFinal,
    } = await import('./quick-record-helpers.js');
    // 存证模式（QR_CAPTURE=1，验证取证用，CI 不触发）：深色主题下截图 gameEnd＋记分表
    if (process.env.QR_CAPTURE === '1') await setDarkTheme(page);
    const m = await openRecordedPage(page, { boxScore: buildBoxScoreData() });

    await finishGameAndAwaitFinal(page, m);

    // 记分表挂载（phase=gameEnd && finalSaved）→ 数据装载完成（模块 chunk + 全部数据请求）
    await expect(page.locator('.qbx')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qbx .line-score-table')).toBeVisible();

    // ── line score：客队行（7 局逐分 + R/H/E 合计）──
    await expect(page.locator('.qbx .line-score-table tbody tr:nth-child(1) .ls-team')).toHaveText('客队E2E');
    await expect(page.locator('.qbx .line-score-table tbody tr:nth-child(1) td.ls-cell')).toHaveText(['1', '0', '2', '0', '0', '0', '0']);
    await expect(page.locator('.qbx .line-score-table tbody tr:nth-child(1) td.ls-total')).toHaveText(['3', '6', '0']);
    // 主队行
    await expect(page.locator('.qbx .line-score-table tbody tr:nth-child(2) .ls-team')).toHaveText('主队E2E');
    await expect(page.locator('.qbx .line-score-table tbody tr:nth-child(2) td.ls-cell')).toHaveText(['1', '0', '2', '0', '2', '0', '0']);
    await expect(page.locator('.qbx .line-score-table tbody tr:nth-child(2) td.ls-total')).toHaveText(['5', '9', '1']);

    // ── 打者表：客队面板默认可见（9 棒 + 合计 = 10 行）；主队面板隐藏（visibility:hidden）──
    const awayBatters = page.locator('.qbx .box-table-batters.box-table-away');
    await expect(awayBatters).toBeVisible();
    await expect(awayBatters.locator('.el-table__row')).toHaveCount(10);
    await expect(page.locator('.qbx .box-table-batters.box-table-home')).not.toBeVisible();

    // ── 投手表：客队投手 1 行 + 合计 = 2 行 ──
    const awayPitchers = page.locator('.qbx .box-table-pitchers.box-table-away');
    await expect(awayPitchers).toBeVisible();
    await expect(awayPitchers.locator('.el-table__row')).toHaveCount(2);

    // ── 主队 tab 切换：打者/投手面板互斥切换 ──
    await page.locator('.qbx .gd-mobile-team-tab--home').click();
    const homeBatters = page.locator('.qbx .box-table-batters.box-table-home');
    await expect(homeBatters).toBeVisible();
    await expect(homeBatters.locator('.el-table__row')).toHaveCount(10);
    await expect(awayBatters).not.toBeVisible();
    const homePitchers = page.locator('.qbx .box-table-pitchers.box-table-home');
    await expect(homePitchers).toBeVisible();
    await expect(homePitchers.locator('.el-table__row')).toHaveCount(2);
    // 切回客队（tab 文本 = 球队名）
    await page.locator('.qbx .gd-mobile-team-tab', { hasText: '客队E2E' }).click();
    await expect(awayBatters).toBeVisible();

    // ── 既有操作保留：撤销 / 返回赛程 ──
    await expect(page.locator('.qr-ended__undo')).toBeVisible();
    await expect(page.locator('.qr-back-link')).toBeVisible();

    // ── 页面不被撐破（390 视口：documentElement 无横向溢出；横滚由表格内部承担）──
    await expect.poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(390);

    // 存证（QR_CAPTURE=1）：gameEnd＋记分表深色完整截图（内部滚动容器展开，不入 test-results）
    if (process.env.QR_CAPTURE === '1') {
      await captureRecordPage(page, 'e2e/__screenshots__/quick-record-boxscore-final-dark.png', { width: 390, height: 844 });
    }

    // ── 撤销回录制（phase 退回 pitch）→ 记分表卸载 ──
    await page.locator('.qr-ended__undo').click();
    await expect(page.locator('.qbx')).toHaveCount(0);
    await expect(page.locator('.qpp__key--ball')).toBeVisible();
  });

  test('stats 拉取失败→失败提示+重试钮→重试成功渲染记分表', async ({ page }) => {
    const { openRecordedPage, buildBoxScoreData, finishGameAndAwaitFinal } = await import('./quick-record-helpers.js');
    const m = await openRecordedPage(page, { boxScore: { ...buildBoxScoreData(), failStatsFirst: 1 } });

    await finishGameAndAwaitFinal(page, m);

    // 第一次 GET /game/10/stats = HTTP 500 → 失败态：提示 + 重试钮
    await expect(page.locator('.qbx')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qbx .qbx__fail')).toBeVisible();
    await expect(page.locator('.qbx .qbx__hint--error')).toBeVisible();
    const retryBtn = page.locator('.qbx .qbx__retry');
    await expect(retryBtn).toBeVisible();

    // 重试 → 第二次 stats 成功 → 记分表渲染、失败态消失
    await retryBtn.click();
    await expect(page.locator('.qbx .line-score-table')).toBeVisible();
    await expect(page.locator('.qbx .qbx__fail')).toHaveCount(0);
  });

  // M2（第二轮 review）：模块 chunk 载入失败后的重试死锁修复——修复本身（contentModulePromise
  // 失败时清空再重抛）无 e2e 覆盖：实测（trace 取证）GameDetailContent.js 在完赛前已被
  // PortalGameDetail.js 预载链拉入浏览器 module map，QrBoxScore 的动态 import 命中
  // module map 不再发网络请求，local-mocked 网络拦截无法模拟模块载入失败，不强行造测试。
});
