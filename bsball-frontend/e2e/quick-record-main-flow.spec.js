import { test, expect } from '@playwright/test';

// #770 Task #6 · 快速记录主流程 e2e（390x844 移动视口 · local-mocked）：
// ① 设置流：无快照进场 → 主队选人＋投手 → 客队「仅号码快速建档」（断言 9 次 player/create）
//    → 确认开赛（断言 lineup-snapshot payload：awayLineup 9 行 id>0、FieldingPitcherId、bench）
// ② 录制：4 坏球 → BB；擊出 → 左外野 → 二垒打 → 垒包确认落定；撤销回退；三振×3 换半局；
//    payload 断言（双写成对、playEvents 恒在、playEventsComplete===true、stats 关键字段）；
//    结束比赛 → save-live status=final。
// 交互与 mock 契约见 ./quick-record-helpers.js。

test.describe('快速记录主流程（local mocked）', () => {
  test.setTimeout(150_000);

  test('设置流：主队选 3 人＋投手 → 客队预填 1-9 建档 → 确认开赛 payload 断言', async ({ page }) => {
    const { installQuickMocks, setAdminAuth, finishSetupFlow, QUICK_URL } =
      await import('./quick-record-helpers.js');
    // 无快照进场 → 赛前准备三步设置流
    const m = await installQuickMocks(page, { snapshotJson: '' });
    await setAdminAuth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUICK_URL);

    // 步骤条可见（主队名单 → 客队名单 → 确认开赛）
    await expect(page.locator('.qsf__steps')).toBeVisible();

    await finishSetupFlow(page);

    // ── 断言 9 次 player/create：{teamId, number} 逐号建档 ──
    await expect.poll(() => m.playerCreates.length, { timeout: 15000 }).toBe(9);
    m.playerCreates.forEach((body, i) => {
      expect(body).toEqual({ teamId: 15, number: String(i + 1) });
    });

    // ── 断言 lineup-snapshot payload ──
    expect(m.lineupSnapshots.length).toBe(1);
    const payload = JSON.parse(m.lineupSnapshots[0].snapshotJson);
    // awayLineup 9 行、id > 0（来自建档返回的自增 id）
    expect(payload.awayLineup).toHaveLength(9);
    for (const row of payload.awayLineup) {
      expect(Number(row.id)).toBeGreaterThan(0);
    }
    // FieldingPitcherId：主队 = 打序中指定的 101；客队 = 第一名建档球员
    expect(payload.homeFieldingPitcherId).toBe(101);
    expect(payload.awayFieldingPitcherId).toBe(300);
    expect(payload.homeFieldingPitcherRow?.position).toBe('P');
    expect(payload.awayFieldingPitcherRow?.position).toBe('P');
    // bench 恒空（快速记录无替补概念）
    expect(payload.homeBench).toEqual([]);
    expect(payload.awayBench).toEqual([]);
    // 门① 契约关键位
    expect(payload.gameStarted).toBe(true);
    expect(payload.setupForm.homeTeamId).toBe(12);
    expect(payload.setupForm.awayTeamId).toBe(15);
    expect(payload.gameMode).toBe('BASEBALL');
    expect(payload.teamsData.home.score).toBe(0);
    expect(payload.gameState.isTop).toBe(true);
  });

  // #770 A：客队建档行升级为「背号 姓名」——有名行 payload 含 name、无名行保持旧形状
  test('#770 A 客队建档：背号＋姓名混合行 payload（有名含 name、无名保持 {teamId,number}）', async ({ page }) => {
    const { installQuickMocks, setAdminAuth, QUICK_URL } = await import('./quick-record-helpers.js');
    const m = await installQuickMocks(page, { snapshotJson: '' });
    await setAdminAuth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUICK_URL);
    await expect(page.locator('.qse__pool-item').first()).toBeVisible({ timeout: 15000 });
    // 步骤 1：主队名册选 3 人＋投手（与主流程同口径）
    for (let i = 0; i < 3; i += 1) await page.locator('.qse__pool-item').nth(i).click();
    await page.locator('#qr-pitcher-select').selectOption('101');
    await page.getByRole('button', { name: '下一步' }).click();
    // 步骤 2：混合行——全角背号＋姓名 / 多空格姓名内部归一 / 纯号码（旧形状）
    // placeholder 提示「背号 姓名」（稳定属性断言；建档进度姓名为瞬态 UI，契约由 payload 断言覆盖）
    await expect(page.locator('.qsn__textarea')).toHaveAttribute('placeholder', /背号 姓名/);
    await page.locator('.qsn__textarea').fill('10 王一\n２３ 李二\n42  周 三\n77');
    await page.locator('.qsn__submit').click();
    // 有名行 payload 含 name；全角归一；无名行保持 {teamId, number}
    await expect.poll(() => m.playerCreates.length, { timeout: 15000 }).toBe(4);
    expect(m.playerCreates[0]).toEqual({ teamId: 15, number: '10', name: '王一' });
    expect(m.playerCreates[1]).toEqual({ teamId: 15, number: '23', name: '李二' });
    expect(m.playerCreates[2]).toEqual({ teamId: 15, number: '42', name: '周 三' });
    expect(m.playerCreates[3]).toEqual({ teamId: 15, number: '77' });
    // 建档完成自动进入步骤 3（开始录制按钮可见）
    await expect(page.getByRole('button', { name: '开始录制' })).toBeVisible({ timeout: 15000 });
  });

  test('录制全链：BB → 二垒打 → 撤销回退 → 三振×3 换半局 → 双写 payload 断言 → 结束比赛 final', async ({ page }) => {
    const {
      openRecordedPage, clickPad, recordStrikeoutSwing, recordHitFlow,
      expectBases, expectCounts,
    } = await import('./quick-record-helpers.js');
    const m = await openRecordedPage(page);

    // ── 溢出菜单抽查：触身球 / 故意四坏 可达（不实际使用）──
    await page.locator('.qpp__more').click();
    await expect(page.locator('.qpp__menu-item', { hasText: '触身球' })).toBeVisible();
    await expect(page.locator('.qpp__menu-item', { hasText: '故意四坏' })).toBeVisible();
    await page.locator('.qpp__more').click();
    await expect(page.locator('.qpp__menu-item')).toHaveCount(0);

    // ── 4 坏球 → 自动四坏 BB：打者上一垒、球数归零、0 出局 ──
    await clickPad(page, 'ball', 4);
    await expectBases(page, { 1: 'on' });
    await expectCounts(page, { balls: 0, strikes: 0, outs: 0 });

    // ── 擊出 → 左外野 → 二垒打 → 垒包确认落定 ──
    // 预推语义（advancement.js H2）：既有跑者同名次推进 2 壘（1→3），打者上 2 壘；0 分
    await recordHitFlow(page, { directionText: '左外野', resultText: '二垒打' });
    await expectBases(page, { 1: null, 2: 'on', 3: 'on' });
    await expectCounts(page, { balls: 0, strikes: 0, outs: 0 });
    await expect(page.locator('.qsb__team-runs').first()).toHaveText('0');
    await expect(page.locator('.qsb__team-runs').last()).toHaveText('0');

    // ── 手动保存建立基线：本次会话首次成功上送（playEvents=2 条，无旧基线 → 不带 shrink）──
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    const baselineSnapshots = m.snapshots.length;
    expect(baselineSnapshots).toBeGreaterThanOrEqual(1);

    // ── 撤销回退：回到「确认局面」阶段（打席未收尾的快照还原语义）──
    await page.locator('.qpp__aux-btn', { hasText: '撤销' }).click();
    await expect(page.locator('.qbc__confirm')).toBeVisible();
    await expectBases(page, { 1: 'on', 2: null, 3: null });
    // 事件变短（2→1，剩 BB 事件）→ debounce 自动保存带 allowEvidenceShrink:true
    await expect.poll(() => m.snapshots.length).toBeGreaterThan(baselineSnapshots);
    const shrinkBody = m.snapshots.at(-1);
    expect(shrinkBody.allowEvidenceShrink).toBe(true);
    expect(JSON.parse(shrinkBody.snapshotJson).playEvents).toHaveLength(1);

    // ── 再确认落定恢复 H2 局面（打者 302 上二垒、跑者 301 推三垒）──
    await page.locator('.qbc__confirm').click();
    await expectBases(page, { 1: null, 2: 'on', 3: 'on' });

    // ── 三振×3（第 3/4/5 打席：客队 303/304/305 挥空 K）→ 换半局 ──
    await recordStrikeoutSwing(page);
    await expectCounts(page, { balls: 0, strikes: 0, outs: 1 });
    await recordStrikeoutSwing(page);
    await expectCounts(page, { balls: 0, strikes: 0, outs: 2 });
    await recordStrikeoutSwing(page);
    // 第 3 出局 → 半局结束：下半、主队进攻、出局数清零（T1 后 inning label 合并为「1下」格式）
    await expect(page.locator('.qsb__inning-label')).toHaveText('1下');
    await expectCounts(page, { balls: 0, strikes: 0, outs: 0 });
    await expect(page.locator('.qr-atbat__batter')).toContainText('主1');

    // ── 半局自责分重建 payload ──
    await expect.poll(() => m.reconstructs.length).toBe(1);
    const rec = m.reconstructs[0];
    expect(rec.inning).toBe(1);
    expect(rec.half).toBe('top');
    expect(rec.halfComplete).toBe(true);
    expect(rec.officialRuns).toBe(0);
    expect(rec.plays.length).toBeGreaterThan(0);

    // ── 手动保存：双写成对 + payload 铁律断言 ──
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    // 成对：每次保存 save-live 与 live-snapshot 各一筆（链式串行）
    expect(m.savedLive.length).toBe(m.snapshots.length);
    expect(m.savedLive.length).toBeGreaterThanOrEqual(1);

    const lastLive = m.savedLive.at(-1);
    // stats 行关键栏位名（Eo 对齐口径）
    expect(lastLive.stats.length).toBeGreaterThan(0);
    for (const row of lastLive.stats) {
      expect(row).toHaveProperty('playerId');
      expect(row).toHaveProperty('teamId');
      expect(row).toHaveProperty('pa');
      expect(row).toHaveProperty('h');
      expect(row).toHaveProperty('so');
      expect(row).toHaveProperty('pitchBbHp');
    }
    // BB 打者 201：bb=1、bbHp=1、pa=1
    const bbRow = lastLive.stats.find((r) => r.playerId === 201 && r.isPitcher === 0);
    expect(bbRow).toBeTruthy();
    expect(bbRow.bb).toBe(1);
    expect(bbRow.bbHp).toBe(1);
    expect(bbRow.pa).toBe(1);
    // 二垒打打者 202：h=1、doubles=1
    const h2Row = lastLive.stats.find((r) => r.playerId === 202 && r.isPitcher === 0);
    expect(h2Row).toBeTruthy();
    expect(h2Row.h).toBe(1);
    expect(h2Row.doubles).toBe(1);
    // 三振打者 203：so=1、soSwing=1
    const soRow = lastLive.stats.find((r) => r.playerId === 203 && r.isPitcher === 0);
    expect(soRow).toBeTruthy();
    expect(soRow.so).toBe(1);
    expect(soRow.soSwing).toBe(1);
    // 主队投手 101：pitchBbHp=1（一次 BB）、pitchSo=3、pitchBf=5
    const pitcherRow = lastLive.stats.find((r) => r.playerId === 101 && r.isPitcher === 1);
    expect(pitcherRow).toBeTruthy();
    expect(pitcherRow.pitchBbHp).toBe(1);
    expect(pitcherRow.pitchSo).toBe(3);
    expect(pitcherRow.pitchBf).toBe(5);
    expect(lastLive.game.status).toBe('live');
    expect(lastLive.game.inning).toBe(1);
    expect(lastLive.game.topBottom).toBe('bottom');

    const lastSnapBody = m.snapshots.at(-1);
    const snap = JSON.parse(lastSnapBody.snapshotJson);
    // 铁律 1/2：playEvents 键恒在 + playEventsComplete 显式 true
    expect(Array.isArray(snap.playEvents)).toBe(true);
    expect(snap.playEvents.length).toBeGreaterThan(0);
    expect(snap.playEventsComplete).toBe(true);
    // LiveGame Vl() 还原所需关键键位：lineup 行 {id, playerId} 双键、baseline、teamsData、gameState
    expect(snap.fieldingPositionsBaseline).toBe(true);
    expect(snap.homeLineup[0]).toMatchObject({ id: 101, playerId: 101 });
    expect(snap.awayLineup[0]).toMatchObject({ id: 201, playerId: 201 });
    expect(snap.teamsData.home).toBeTruthy();
    expect(snap.teamsData.away).toBeTruthy();
    expect(snap.gameState.inning).toBe(1);
    expect(snap.gameState.isTop).toBe(false);
    expect(snap.quickRecordStats).toBeTruthy();

    // ── 结束比赛：二次点击确认 → markGameEnd → final + gameEndTime ──
    await page.locator('.qr-end-btn').click();
    await expect(page.locator('.qr-end-btn')).toHaveText('再点一次确认结束');
    await page.locator('.qr-end-btn').click();
    await expect(page.locator('.qr-ended__text')).toHaveText('比赛已结束');
    // poll 条件＝双写成对且最后一笔 final（否则 save-live 先到、配对快照在途时就会误判完成）
    await expect.poll(() =>
      (m.savedLive.length === m.snapshots.length ? m.savedLive.at(-1)?.game?.status : null)
    ).toBe('final');
    const finalDto = m.savedLive.at(-1);
    expect(finalDto.game.status).toBe('final');
    expect(finalDto.game.gameEndTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    // 终局快照同样成对上送
    expect(m.savedLive.length).toBe(m.snapshots.length);
    expect(JSON.parse(m.snapshots.at(-1).snapshotJson).gameState.isGameEnd).toBe(true);
  });

  test('审查 C2：一垒有人击出「其他」→ 挤压链预览一二垒有人原跑者不消失，且可循环微调', async ({ page }) => {
    const {
      openRecordedPage, clickPad, expectBases, expectCounts,
    } = await import('./quick-record-helpers.js');
    await openRecordedPage(page);

    // 4 坏球 → BB：打者 201（#11）上一垒
    await clickPad(page, 'ball', 4);
    await expect(page.locator('.qsb__base--first')).toHaveClass(/is-on/);

    // 202 击出 → 左外野 → 「其他」（resOTHER）→ 停在预览（不点确认）
    await page.locator('.qpp__key--hit').click();
    await page.locator('.qdp__cell', { hasText: '左外野' }).click();
    await page.locator('.qrp__opt', { hasText: '其他' }).click();
    await expect(page.locator('.qbc__confirm')).toBeVisible();

    // 挤压链：打者 202（#12）上一垒、原跑者 201（#11）被挤到二垒——原跑者不再无声消失
    await expect(page.locator('.qbc__base--1')).toHaveText('12');
    await expect(page.locator('.qbc__base--2')).toHaveText('11');

    // 微调可救回（applyPreviewBaseCycle 放宽）：点二垒 = 完整循环（占垒→得分→出局→空→回预推原位）
    await page.locator('.qbc__base--2').click(); // base2 → score：二垒空、得分摘要出现
    await expect(page.locator('.qbc__base--2')).toHaveText('');
    await expect(page.locator('.qbc__chip--score')).toBeVisible();
    for (let i = 0; i < 3; i += 1) await page.locator('.qbc__base--2').click(); // score→out→gone→回预推原位 base2
    await expect(page.locator('.qbc__base--2')).toHaveText('11');

    // 确认落定：一垒（打者）＋二垒（原跑者）有人、无人出局、无得分（微调循环已回到原位）
    await page.locator('.qbc__confirm').click();
    await expectBases(page, { 1: 'on', 2: 'on', 3: null });
    await expectCounts(page, { balls: 0, strikes: 0, outs: 0 });
    await expect(page.locator('.qsb__team-runs').first()).toHaveText('0');
  });

  test('审查 S3：三振落定后一次 undo 直接回到第三好球前（不留在确认层）', async ({ page }) => {
    const {
      openRecordedPage, clickPad, expectCounts,
    } = await import('./quick-record-helpers.js');
    await openRecordedPage(page);

    // 2 坏球 → 第三好球 → 三振确认浮层 → 挥空 K 落定（1 出局）
    await clickPad(page, 'ball', 2);
    await clickPad(page, 'strike', 3);
    await expect(page.locator('.qsk__sheet')).toBeVisible({ timeout: 5000 });
    await page.locator('.qsk__pick--swing').click();
    await expectCounts(page, { balls: 0, strikes: 0, outs: 1 });

    // 一次 undo：直接回到第三好球前（球数 2 坏 2 好、0 出局），三振确认浮层不再弹出
    // （修复前：落定与确认两层各有一次快照，undo 一次停在「三振已定待确认」层（0 坏 3 好＋浮层），感知撤销失灵）
    await page.locator('.qpp__aux-btn', { hasText: '撤销' }).click();
    await expectCounts(page, { balls: 2, strikes: 2, outs: 0 });
    await expect(page.locator('.qsk__sheet')).toHaveCount(0);

    // 撤销后录制流程可正常继续（回 pitch 态；再一颗好球重新触发三振确认）
    await clickPad(page, 'strike', 1);
    await expect(page.locator('.qsk__sheet')).toBeVisible({ timeout: 5000 });
  });

  // ── M1 完赛重载出口（第二轮 review）：finalSaved 死锁修复 ──
  test('M1 场景 A：final 保存成功 → 重载页面 → 记分表＋返回赛程入口可见（完赛态不死锁）', async ({ page }) => {
    const {
      openRecordedPage, buildBoxScoreData, finishGameAndAwaitFinal,
    } = await import('./quick-record-helpers.js');
    const m = await openRecordedPage(page, { boxScore: buildBoxScoreData() });

    await finishGameAndAwaitFinal(page, m);

    // 修复前：finalSaved 只在会话记忆中，重载后丢失 → 记分表/返回赛程/保存入口全部消失（死锁）
    await page.reload();
    // bootstrap 从 isGameEnd 快照还原成功 → finalSaved 恢复 → 完赛态出口齐备
    await expect(page.locator('.qr-ended__text')).toHaveText('比赛已结束', { timeout: 15000 });
    await expect(page.locator('.qbx .line-score-table')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qr-back-link')).toBeVisible();
    await expect(page.locator('.qr-ended__undo')).toBeVisible();
  });

  test('M1 场景 B：完赛 final 未落库 → gameEnd 相位保存入口兜底可达 → 重触发 final 补落库', async ({ page }) => {
    const {
      openRecordedPage, buildBoxScoreData,
    } = await import('./quick-record-helpers.js');
    // conflictPlan：save-live 前 1 次 POST 回 409 —— 完赛的首次 final 保存即被拒（未落库、快照也不上送）
    const m = await openRecordedPage(page, {
      boxScore: buildBoxScoreData(),
      conflictPlan: { 'save-live': 1 },
    });

    await page.locator('.qr-end-btn').click();
    await expect(page.locator('.qr-end-btn')).toHaveText('再点一次确认结束');
    await page.locator('.qr-end-btn').click();
    await expect(page.locator('.qr-ended__text')).toHaveText('比赛已结束');
    // final 保存 409 失败：savedLive/快照均未入库，finalSaved=false → 记分表/返回赛程不出现
    await expect.poll(() => m.savedLive.length).toBe(0);
    // M1 兜底入口：gameEnd 相位保留保存按钮（修复前 v-if 仅 pitch → 不可见，完赛态死锁）
    await expect(page.locator('.qr-save-btn')).toBeVisible();
    await expect(page.locator('.qbx')).toHaveCount(0);
    await expect(page.locator('.qr-back-link')).toHaveCount(0);

    // 重触发 final：onManualSave 按引擎 gameEnd 送 status='final'（save-live 全量 upsert 冪等安全）
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    await expect.poll(() =>
      (m.savedLive.length === m.snapshots.length ? m.savedLive.at(-1)?.game?.status : null)
    ).toBe('final');
    // final 落库 → finalSaved=true → 记分表/返回赛程出现（出口闭环）
    await expect(page.locator('.qbx .line-score-table')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qr-back-link')).toBeVisible();

    // 再重载：isGameEnd 快照已落库 → bootstrap 恢复 finalSaved → 出口仍在
    await page.reload();
    await expect(page.locator('.qr-ended__text')).toHaveText('比赛已结束', { timeout: 15000 });
    await expect(page.locator('.qbx')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qr-back-link')).toBeVisible();
  });
});
