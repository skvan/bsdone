// Issue #698：同一打席 K 只能记一次（K_CHOOSE/第三好球与 DK3 出局路径共享守卫）
// 运行：node --test tests/liveGameStrikeoutCredit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStrikeoutCreditGuard, makeStrikeoutAbKey, applyStrikeoutCredit } from '../src/utils/liveGameStrikeoutCredit.js';

test('同一打席 K 只允许记一次，下一打席/清空后恢复', () => {
  const guard = createStrikeoutCreditGuard();
  const key = makeStrikeoutAbKey(4, false, 14, 7);
  assert.equal(guard.credit(key), true);
  assert.equal(guard.credit(key), false, '同一打席（同 abSeq）第二次记 K 必须被拦截');
  assert.equal(guard.credit(makeStrikeoutAbKey(4, false, 8, 7)), true, '不同打者不受影响');
  assert.equal(guard.credit(makeStrikeoutAbKey(4, false, 14, 8)), true, '同一打者的下一打席（abSeq 变化）允许');
  assert.equal(guard.credit(makeStrikeoutAbKey(5, false, 14, 8)), true, '下一局不受影响');
  guard.clear();
  assert.equal(guard.credit(key), true, '撤销/重做/快照恢复清空后允许重新记录');
});

test('282 序列可执行复现：同一打席两次 K 记分只落一次', () => {
  const guard = createStrikeoutCreditGuard();
  const player = { id: 14, name: '梁大鹏', stats: { batting: { so: 0, ab: 0, so_swing: 0, so_looking: 0 } } };
  const pitcher = { stats: { pitching: { pitchSo: 0 } } };
  const credit = (abSeq) => applyStrikeoutCredit({
    guard, inning: 4, isTop: false, batterId: 14, abSeq, player, looking: false, pitcher,
  });
  assert.equal(credit(7), true, '第一次 K 应记账');
  assert.deepEqual([player.stats.batting.so, player.stats.batting.ab, pitcher.stats.pitching.pitchSo], [1, 1, 1]);
  assert.equal(credit(7), false, '同一打席（第三好球/K_CHOOSE → DK3 出局）第二次 K 必须被拦截');
  assert.deepEqual([player.stats.batting.so, player.stats.batting.ab, pitcher.stats.pitching.pitchSo], [1, 1, 1],
    '被拦截的第二次不得再改 SO/AB/pitchSo');
  assert.equal(credit(8), true, '下一打席（abSeq 变化）允许重新记 K');
  assert.deepEqual([player.stats.batting.so, player.stats.batting.ab, pitcher.stats.pitching.pitchSo], [2, 2, 2]);
});

test('LiveGame 所有 K 记分入口走统一守卫', () => {
  const src = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');
  const util = fs.readFileSync(new URL('../src/utils/liveGameStrikeoutCredit.js', import.meta.url), 'utf8');
  assert.equal((src.match(/stats\.batting\.so=/g) || []).length, 0, 'LiveGame.js 不得直接自增 K 统计');
  assert.equal((util.match(/batting\.so\s*=/g) || []).length, 1, 'SO 自增只允许出现在统一 helper 内');
  assert.equal((util.match(/batting\.ab\s*=/g) || []).length, 1, 'AB 自增只允许出现在统一 helper 内');
  assert.equal((util.match(/pitchSo\s*=/g) || []).length, 1, 'pitchSo 自增只允许出现在统一 helper 内');
  assert.ok(src.includes('function creditBatterStrikeout('), '缺少统一 K 记分 helper');
  const helper = src.slice(src.indexOf('function creditBatterStrikeout('), src.indexOf('function vo(e){'));
  assert.ok(helper.includes('applyStrikeoutCredit({'), 'helper 未走纯函数记账入口');
  assert.ok(helper.includes('abSeq:Me.value.length'), '守卫 key 未包含已完成打席数');
  assert.ok(src.includes('strikeoutCreditGuard.clear()'), '撤销/重做/快照恢复/重置未清空守卫');
  const nsBody = src.slice(src.indexOf('function ns(e){'), src.indexOf('function io(e){'));
  assert.ok(nsBody.includes('strikeoutCreditGuard.clear()'), '撤销/重做/历史恢复入口 ns 未清空守卫');
  const qeBody = src.slice(src.indexOf('function Qe(){'), src.indexOf('// 落点队列去重'));
  assert.ok(!qeBody.includes('strikeoutCreditGuard.clear()'), 'Qe 不应清空守卫（会造成跨动作重复放行）');
  assert.ok((src.match(/creditBatterStrikeout\(/g) || []).length >= 8, '至少 7 个记分入口 + helper 定义都走统一入口');
});
