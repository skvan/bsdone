// 前端单测：赛事荣誉（Issue #307）位置集合、候选合并、保存载荷与草稿比较
// 运行：在 bsball-frontend 目录执行  node --test tests/honorsOptions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeGameMode,
  lineupPositions,
  goldGlovePositions,
  silverSluggerPositions,
  awardPositions,
  awardKey,
  goldGloveInnings,
  buildReplacementOptions,
  detectLineupConflict,
  detectAwardConflict,
  isHonorsDirty,
  countManual,
  buildHonorsPayload
} from '../src/utils/honorsOptions.js';

const player = (playerId, playerName, extra = {}) => ({ playerId, playerName, ...extra });

test('空/未知赛制按棒球处理', () => {
  assert.equal(normalizeGameMode(undefined), 'BASEBALL');
  assert.equal(normalizeGameMode(''), 'BASEBALL');
  assert.equal(normalizeGameMode('unknown'), 'BASEBALL');
  assert.equal(normalizeGameMode('softball'), 'SOFTBALL');
});

test('棒球位置集合：阵容 10、金手套 9（无 DH）、银棒 9（无 P 有 DH）', () => {
  assert.deepEqual(lineupPositions('BASEBALL'), ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH']);
  assert.deepEqual(goldGlovePositions(''), ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF']);
  assert.deepEqual(silverSluggerPositions('BASEBALL'), ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH']);
  assert.ok(!silverSluggerPositions('BASEBALL').includes('P'));
});

test('垒球位置集合：阵容/金手套/银棒均含 XF，银棒不含 P 含 DH', () => {
  assert.deepEqual(lineupPositions('SOFTBALL'), ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'XF', 'DH']);
  assert.deepEqual(goldGlovePositions('SOFTBALL'), ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'XF']);
  assert.deepEqual(silverSluggerPositions('SOFTBALL'), ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'XF', 'DH']);
});

test('奖项位置集合：MVP/最佳投手不按位置拆分', () => {
  assert.deepEqual(awardPositions('MVP', 'BASEBALL'), []);
  assert.deepEqual(awardPositions('BEST_PITCHER', 'SOFTBALL'), []);
  assert.deepEqual(awardPositions('GOLD_GLOVE', 'BASEBALL'), goldGlovePositions('BASEBALL'));
  assert.deepEqual(awardPositions('SILVER_SLUGGER', 'SOFTBALL'), silverSluggerPositions('SOFTBALL'));
  assert.equal(awardKey('MVP', ''), 'MVP|');
  assert.equal(awardKey('GOLD_GLOVE', 'SS'), 'GOLD_GLOVE|SS');
});

test('金手套门槛由出局数换算为局', () => {
  assert.equal(goldGloveInnings(63), 21);
  assert.equal(goldGloveInnings(0), 0);
  assert.equal(goldGloveInnings(null), 0);
});

test('候选保持服务端顺序并按 playerId 去重', () => {
  const target = { candidates: [player(3, 'Cara'), player(1, 'Alice'), player(3, 'Cara')] };
  const { candidates } = buildReplacementOptions(target, []);
  assert.deepEqual(candidates.map((p) => p.playerId), [3, 1]);
});

test('其他出场球员剔除候选并按姓名排序，脏数据忽略', () => {
  const target = { candidates: [player(3, 'Cara'), player(1, 'Alice')] };
  const participants = [
    player(5, 'Eve'),
    player(3, 'Cara'),
    player(2, 'Bob'),
    player(2, 'Bob 重复'),
    { playerId: null, playerName: '无 id' }
  ];
  const { others } = buildReplacementOptions(target, participants);
  assert.deepEqual(others.map((p) => p.playerName), ['Bob', 'Eve']);
  assert.deepEqual(buildReplacementOptions(null, null), { candidates: [], others: [] });
});

test('跨位置冲突：同一球员不允许占据多个位置', () => {
  const draft = { SS: 7, '2B': null };
  assert.equal(detectLineupConflict(draft, '2B', 7), 'SS');
  assert.equal(detectLineupConflict(draft, 'SS', 7), null);
  assert.equal(detectLineupConflict(draft, '2B', 8), null);
  assert.equal(detectLineupConflict(draft, '2B', null), null);
});

test('同类型奖项冲突：金手套/银棒奖内同一球员不允许占两个守位，跨类型不冲突', () => {
  const effective = {
    'GOLD_GLOVE|SS': 7,
    'GOLD_GLOVE|C': null,
    'SILVER_SLUGGER|DH': 7,
    'MVP|': 7
  };
  assert.equal(detectAwardConflict(effective, 'GOLD_GLOVE', 'C', 7), 'SS');
  assert.equal(detectAwardConflict(effective, 'GOLD_GLOVE', 'SS', 7), null);
  assert.equal(detectAwardConflict(effective, 'SILVER_SLUGGER', 'SS', 7), 'DH');
  assert.equal(detectAwardConflict(effective, 'SILVER_SLUGGER', 'DH', 7), null);
  assert.equal(detectAwardConflict(effective, 'GOLD_GLOVE', 'C', 8), null);
  assert.equal(detectAwardConflict(effective, 'MVP', '', 7), null);
  assert.equal(detectAwardConflict(effective, 'GOLD_GLOVE', 'C', null), null);
  assert.equal(detectAwardConflict(null, 'GOLD_GLOVE', 'C', 7), null);
});

test('草稿比较：空值/缺失键等价，数字与字符串 id 等价', () => {
  assert.equal(isHonorsDirty({ P: null }, {}, {}, {}), false);
  assert.equal(isHonorsDirty({ P: null }, { P: '' }, {}, {}), false);
  assert.equal(isHonorsDirty({ P: 5 }, { P: '5' }, {}, {}), false);
  assert.equal(isHonorsDirty({ P: 5 }, { P: 6 }, {}, {}), true);
  assert.equal(isHonorsDirty({}, {}, { 'MVP|': 9 }, {}), true);
});

test('人工调整计数只统计非空项', () => {
  assert.equal(countManual({ P: 1, C: null, DH: '' }), 1);
  assert.equal(countManual(null), 0);
});

test('保存载荷为全量：每个位置/奖项键各一条，未调整传 null', () => {
  const slots = [{ position: 'C' }, { position: 'P' }, { position: 'DH' }];
  const awards = [
    { awardType: 'MVP', position: '' },
    { awardType: 'GOLD_GLOVE', position: 'C' }
  ];
  const payload = buildHonorsPayload(
    slots,
    awards,
    { C: 11, P: null, DH: '' },
    { 'MVP|': 21, 'GOLD_GLOVE|C': null }
  );
  assert.deepEqual(payload.selections, [
    { position: 'C', playerId: 11 },
    { position: 'P', playerId: null },
    { position: 'DH', playerId: null }
  ]);
  assert.deepEqual(payload.awards, [
    { awardType: 'MVP', position: '', playerId: 21 },
    { awardType: 'GOLD_GLOVE', position: 'C', playerId: null }
  ]);
});

test('保存载荷兼容缺省参数', () => {
  assert.deepEqual(buildHonorsPayload(null, undefined, null, null), { selections: [], awards: [] });
});
