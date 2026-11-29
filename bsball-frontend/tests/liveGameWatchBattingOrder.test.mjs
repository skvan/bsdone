import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLiveWatchBattingOrder } from '../src/utils/liveGameWatchBattingOrder.js';

const summary = (half, batterOrder, batterPlayerId) => ({ half, batterOrder, batterPlayerId });

test('无换人：每棒只有当前先发', () => {
  const slots = buildLiveWatchBattingOrder({
    lineup: [{ id: 11 }, { id: 12 }],
    starterIds: [11, 12],
    slotSubHistory: [[], []],
    atBatSummaries: [],
    half: 'top',
  });
  assert.deepEqual(slots, [
    { order: 1, ids: [11] },
    { order: 2, ids: [12] },
  ]);
});

test('单替补：原先发在首行，替补缩进在后', () => {
  const slots = buildLiveWatchBattingOrder({
    lineup: [{ id: 21 }, { id: 12 }],
    starterIds: [11, 12],
    slotSubHistory: [[11], []],
    atBatSummaries: [summary('bottom', 1, 11), summary('bottom', 1, 21)],
    half: 'bottom',
  });
  assert.deepEqual(slots[0], { order: 1, ids: [11, 21] });
  assert.deepEqual(slots[1], { order: 2, ids: [12] });
});

test('连续替补：先发 → 换下顺序 → 当前占位者', () => {
  const slots = buildLiveWatchBattingOrder({
    lineup: [{ id: 31 }],
    starterIds: [11],
    slotSubHistory: [[11, 21]],
    atBatSummaries: [],
    half: 'top',
  });
  assert.deepEqual(slots[0], { order: 1, ids: [11, 21, 31] });
});

test('缺 starterIds 时用换人史首项当先发', () => {
  const slots = buildLiveWatchBattingOrder({
    lineup: [{ id: 31 }],
    starterIds: [],
    slotSubHistory: [[11, 21]],
    atBatSummaries: [],
    half: 'top',
  });
  assert.deepEqual(slots[0], { order: 1, ids: [11, 21, 31] });
});

test('旧快照无先发/换人史：当前占位者为先发，打席摘要补替补', () => {
  const slots = buildLiveWatchBattingOrder({
    lineup: [{ id: 21 }],
    starterIds: [],
    slotSubHistory: [],
    atBatSummaries: [summary('bottom', 1, 11), summary('bottom', 1, 21)],
    half: 'bottom',
  });
  assert.deepEqual(slots[0], { order: 1, ids: [21, 11] });
});

test('打席摘要按半局过滤，跨半局不混入', () => {
  const slots = buildLiveWatchBattingOrder({
    lineup: [{ id: 21 }],
    starterIds: [11],
    slotSubHistory: [[11]],
    atBatSummaries: [summary('top', 1, 99), summary('bottom', 1, 11)],
    half: 'bottom',
  });
  assert.deepEqual(slots[0], { order: 1, ids: [11, 21] });
});

test('无当前打线时仍按先发/换人史输出；无效输入安全', () => {
  assert.deepEqual(
    buildLiveWatchBattingOrder({
      lineup: [],
      starterIds: [11],
      slotSubHistory: [[11, 21]],
      atBatSummaries: [],
      half: 'top',
    }),
    [{ order: 1, ids: [11, 21] }]
  );
  assert.deepEqual(buildLiveWatchBattingOrder({}), []);
  assert.deepEqual(
    buildLiveWatchBattingOrder({ lineup: [{ id: null }], starterIds: [0], slotSubHistory: [[-1]] }),
    []
  );
});
