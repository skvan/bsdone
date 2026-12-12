// 实时录入比赛计时器（Issue #762）纯函数单测。
// 运行：node --test tests/liveGameTimer.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  LIVE_TIMER_IDLE,
  LIVE_TIMER_RUNNING,
  LIVE_TIMER_PAUSED,
  createLiveTimerState,
  startLiveTimer,
  pauseLiveTimer,
  resumeLiveTimer,
  toggleLiveTimer,
  elapsedLiveTimerMs,
  formatLiveTimer,
  serializeLiveTimer,
  restoreLiveTimer,
  writeLiveTimerBackup,
  readLiveTimerBackup,
  clearLiveTimerBackup
} from '../src/utils/liveGameTimer.js';

test('createLiveTimerState：默认未开始，计时为 0', () => {
  assert.deepEqual(createLiveTimerState(), { status: LIVE_TIMER_IDLE, elapsedMs: 0, resumedAt: null });
  assert.equal(elapsedLiveTimerMs(createLiveTimerState(), 1000), 0);
});

test('开始/暂停/继续：暂停冻结，继续累加，按毫秒计时', () => {
  let state = startLiveTimer(createLiveTimerState(), 1_000);
  assert.equal(state.status, LIVE_TIMER_RUNNING);
  assert.equal(elapsedLiveTimerMs(state, 1_000), 0);
  assert.equal(elapsedLiveTimerMs(state, 6_500), 5_500);

  state = pauseLiveTimer(state, 6_500);
  assert.equal(state.status, LIVE_TIMER_PAUSED);
  assert.equal(elapsedLiveTimerMs(state, 60_000), 5_500, '暂停后经过再久也不增长');

  state = resumeLiveTimer(state, 60_000);
  assert.equal(state.status, LIVE_TIMER_RUNNING);
  assert.equal(elapsedLiveTimerMs(state, 61_200), 6_700, '继续后在已累计 5.5s 上加 1.2s');
});

test('单按钮循环：idle→running→paused→running；非 idle 不重复开始', () => {
  let state = createLiveTimerState();
  state = toggleLiveTimer(state, 1_000);
  assert.equal(state.status, LIVE_TIMER_RUNNING);
  state = toggleLiveTimer(state, 11_000);
  assert.equal(state.status, LIVE_TIMER_PAUSED);
  assert.equal(state.elapsedMs, 10_000);
  state = toggleLiveTimer(state, 21_000);
  assert.equal(state.status, LIVE_TIMER_RUNNING);
  assert.equal(state.resumedAt, 21_000);

  const started = startLiveTimer(state, 31_000);
  assert.equal(started, state, 'running 时再次开始应原样返回');
});

test('formatLiveTimer：HH:MM:SS，秒级向下取整，小时可超过两位', () => {
  assert.equal(formatLiveTimer(0), '00:00:00');
  assert.equal(formatLiveTimer(999), '00:00:00');
  assert.equal(formatLiveTimer(61_000), '00:01:01');
  assert.equal(formatLiveTimer(3_723_000), '01:02:03');
  assert.equal(formatLiveTimer(100 * 3_600_000), '100:00:00');
  assert.equal(formatLiveTimer(-5), '00:00:00');
});

test('serialize / restore：running 保留 resumedAt，恢复后按真实时钟继续', () => {
  const running = startLiveTimer(createLiveTimerState(), 5_000);
  const raw = serializeLiveTimer(running);
  assert.deepEqual(raw, { status: LIVE_TIMER_RUNNING, elapsedMs: 0, resumedAt: 5_000 });
  const restored = restoreLiveTimer(raw);
  assert.equal(elapsedLiveTimerMs(restored, 15_000), 10_000);

  const paused = pauseLiveTimer(running, 9_000);
  const pausedRaw = serializeLiveTimer(paused);
  assert.deepEqual(pausedRaw, { status: LIVE_TIMER_PAUSED, elapsedMs: 4_000, resumedAt: null });
  assert.deepEqual(restoreLiveTimer(pausedRaw), pausedRaw);
});

test('restore：旧快照/脏值回退 idle，running 缺 resumedAt 回退 paused', () => {
  assert.deepEqual(restoreLiveTimer(undefined), createLiveTimerState());
  assert.deepEqual(restoreLiveTimer(null), createLiveTimerState());
  assert.deepEqual(restoreLiveTimer({ status: 'bogus', elapsedMs: 9 }), createLiveTimerState());
  assert.deepEqual(restoreLiveTimer({ status: LIVE_TIMER_RUNNING, elapsedMs: 3_000, resumedAt: 0 }), {
    status: LIVE_TIMER_PAUSED,
    elapsedMs: 3_000,
    resumedAt: null
  });
  assert.deepEqual(restoreLiveTimer({ status: LIVE_TIMER_PAUSED, elapsedMs: -1 }), {
    status: LIVE_TIMER_PAUSED,
    elapsedMs: 0,
    resumedAt: null
  });
});

test('本地备份：写入/读取/清除，savedAt 用于与快照比较', () => {
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
  const key = 'bs-ball-live-1-2-timer';
  const paused = pauseLiveTimer(startLiveTimer(createLiveTimerState(), 1_000), 4_500);

  writeLiveTimerBackup(storage, key, paused, 5_000);
  const backup = readLiveTimerBackup(storage, key);
  assert.equal(backup.savedAt, 5_000);
  assert.deepEqual(backup.timer, { status: LIVE_TIMER_PAUSED, elapsedMs: 3_500, resumedAt: null });

  clearLiveTimerBackup(storage, key);
  assert.equal(readLiveTimerBackup(storage, key), null);
});

test('本地备份：损坏数据/隐私模式写入失败不抛错', () => {
  const badStorage = {
    getItem: () => '{not-json',
    setItem: () => { throw new Error('QuotaExceeded'); },
    removeItem: () => { throw new Error('denied'); }
  };
  assert.equal(readLiveTimerBackup(badStorage, 'k'), null);
  assert.doesNotThrow(() => writeLiveTimerBackup(badStorage, 'k', createLiveTimerState()));
  assert.doesNotThrow(() => clearLiveTimerBackup(badStorage, 'k'));
});

test('LiveGame 接线门禁：组件带 patchFlag 16，首次投球/快照/恢复/退出暂停均在位', () => {
  const src = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(src.includes('Oe(LiveGameTimer,'), '计时组件必须用 createBlock 挂载');
  assert.ok(src.includes('},null,16))'), '计时组件 vnode 必须带 patchFlag 16（否则父级重渲染时 props 不更新）');
  assert.ok(
    src.includes('issue762StartIfIdle(),Me.value.push(w),f.playEvents.push(E),syncEarnedRunHalfInning'),
    '首次投球自动开始接线被改动'
  );
  assert.ok(src.includes('timer:issue762TimerUtil.serializeLiveTimer(issue762Timer.value)'), '快照未写入计时状态');
  assert.ok(src.includes('issue762RestoreTimer(e)'), '快照恢复未接计时状态');
  assert.ok(src.includes('issue762PauseForExit()'), '离开/结束自动暂停未接线');
  const timerBlock = src.indexOf('const issue762TimerKey');
  const returnIndex = src.indexOf('return Ce(()=>[F.value');
  assert.ok(timerBlock > 0 && returnIndex > timerBlock, '计时器块必须位于 setup return 之前（否则 render 函数不会被 setup 返回）');
  assert.ok(src.includes('    ),(e,t)=>{'), 'setup 必须仍返回 render 函数');
});
