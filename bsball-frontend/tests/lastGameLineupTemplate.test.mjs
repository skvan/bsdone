// 上一场比赛阵容模板（Issue #215）：快照还原纯函数 + 名单池过滤/阵容板应用联动
// 运行：node --test tests/lastGameLineupTemplate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ref } from 'vue';
import {
  pickFinalGamesForTeam,
  templateFromLastGameSnapshot,
} from '../src/utils/lastGameLineupTemplate.js';
import { filterTemplateByPool } from '../src/utils/rosterPool.js';
import { useLineupBoard } from '../src/composables/useLineupBoard.js';
import { isPlaceholder, posOf } from '../src/utils/lineupBoardRules.js';

const P = (id) => ({ id, name: `球员${id}`, number: id, teamId: 7 });

function liveGameSnapshot() {
  return {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    awayLineupStarterIds: [101, 102, 103, 104, 105, 106, 107, 108, 109, null, null, null],
    awayStarterFpId: 109,
    awayFieldingPitcherId: 210, // 当前守备投手已换人：先发投手口径仍取 StarterFpId
    awayLineup: [
      { id: 101, name: 'A', position: 'C', startingPosition: 'C' },
      { id: 102, name: 'B', position: '1B', startingPosition: '1B' },
      { id: 201, name: 'X', position: '2B', startingPosition: '' }, // 顶替先发 103 上场
      { id: 104, name: 'D', position: '3B', startingPosition: '3B' },
      { id: 105, name: 'E', position: '2B', startingPosition: 'SS' }, // 场内调守位：先发 SS、现任 2B
      { id: 106, name: 'F', position: 'LF', startingPosition: 'LF' },
      { id: 107, name: 'G', position: 'CF', startingPosition: 'CF' },
      { id: 108, name: 'H', position: 'RF', startingPosition: 'RF' },
      { id: 210, name: 'Relief', position: 'P', startingPosition: '' },
    ],
    awayBench: [
      { id: 103, name: 'C', position: '2B', startingPosition: '2B' }, // 被换下的先发（冻结先发守位）
      { id: 109, name: 'StarterP', position: 'P', startingPosition: 'P' }, // 先发投手
      { id: 111, name: 'Bench1', position: '', startingPosition: '' },
      { id: 112, name: 'UnavailableNext', position: '', startingPosition: '' },
      { id: 113, name: 'UnavailableFlag', position: '', startingPosition: '', unavailable: true },
      { id: -10000, name: '', position: '', startingPosition: '' }, // 占位行
    ],
    awayUnavailablePlayerIds: [112],
  };
}

test('LiveGame 快照：按 starterIds 还原原始先发棒次与冻结守位，bench 排除被换下先发/先发投手/不可用球员', () => {
  const t = templateFromLastGameSnapshot(liveGameSnapshot(), { teamId: 20 });
  assert.ok(t, '应还原出上一场模板');
  assert.deepEqual(t.slots, [
    { playerId: 101, position: 'C' },
    { playerId: 102, position: '1B' },
    { playerId: 103, position: '2B' },
    { playerId: 104, position: '3B' },
    { playerId: 105, position: 'SS' },
    { playerId: 106, position: 'LF' },
    { playerId: 107, position: 'CF' },
    { playerId: 108, position: 'RF' },
    { playerId: 109, position: 'P' },
  ]);
  assert.ok(!t.slots.some((s) => s.playerId === 210), '替补上场球员不应进入先发模板');
  assert.equal(t.pitcherId, 109, 'pitcherId 应取 StarterFpId 而非当前守备投手');
  assert.deepEqual(t.benchPlayerIds, [111]);
});

test('DH 制：StarterFpId 缺失时 pitcherId 回退 bench 行 startingPosition === P，bench 排除他', () => {
  const snap = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    homeLineupStarterIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, null, null, null],
    homeLineup: [
      { id: 1, position: 'C', startingPosition: 'C' },
      { id: 2, position: '1B', startingPosition: '1B' },
      { id: 3, position: '2B', startingPosition: '2B' },
      { id: 4, position: '3B', startingPosition: '3B' },
      { id: 5, position: 'SS', startingPosition: 'SS' },
      { id: 6, position: 'LF', startingPosition: 'LF' },
      { id: 7, position: 'CF', startingPosition: 'CF' },
      { id: 8, position: 'RF', startingPosition: 'RF' },
      { id: 9, position: 'DH', startingPosition: '' },
    ],
    homeBench: [
      { id: 50, position: 'P', startingPosition: 'P' },
      { id: 51, position: '', startingPosition: '' },
      { id: 52, position: 'SS', startingPosition: '' },
    ],
  };
  const t = templateFromLastGameSnapshot(snap, { teamId: 10 });
  assert.ok(t);
  assert.equal(t.pitcherId, 50);
  assert.equal(t.slots[8].position, 'DH');
  assert.deepEqual(t.benchPlayerIds, [51, 52]);
});

test('无 starterIds 或全 null 的草稿快照：回退当前 lineup 行（startingPosition || position）', () => {
  const base = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    awayLineup: [
      { id: 31, position: 'C', startingPosition: 'C' },
      { id: 32, position: 'SS' },
      { id: 33, position: '1B', startingPosition: '1B' },
      { id: -10000, position: '', startingPosition: '' },
    ],
    awayBench: [{ id: 41, position: '', startingPosition: '' }],
    awayFieldingPitcherId: 33,
  };
  const withNullStarters = { ...base, awayLineupStarterIds: [null, null, null] };
  const withoutStarters = { ...base };
  for (const snap of [withNullStarters, withoutStarters]) {
    const t = templateFromLastGameSnapshot(snap, { teamId: 20 });
    assert.ok(t);
    assert.deepEqual(t.slots, [
      { playerId: 31, position: 'C' },
      { playerId: 32, position: 'SS' },
      { playerId: 33, position: '1B' },
    ]);
    assert.deepEqual(t.benchPlayerIds, [41]);
    assert.equal(t.pitcherId, 33, '无 StarterFpId/P 槽/bench 先发投手时回退 FieldingPitcherId');
  }
});

test('quickRecord 式快照：无 startingPosition 时优先 quickRecord 先发 position，无匹配再回退当前行 position', () => {
  const snap = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    awayLineupStarterIds: [61, 62, 63, null, null],
    awayStarterFpId: 62,
    quickRecordLineupStarters: {
      away: [
        { playerId: 61, position: 'CF', battingOrder: 1 },
        { id: 62, position: 'P', battingOrder: 2 },
      ],
    },
    awayLineup: [
      { playerId: 61, position: '2B' },
      { playerId: 62, position: 'DH' },
      { playerId: 63, position: '1B' },
    ],
    awayBench: [
      { playerId: 71, position: '' },
      { id: 61, position: 'CF' }, // starterIds 中的先发混入 bench 也应排除
    ],
  };
  const t = templateFromLastGameSnapshot(snap, { teamId: 20 });
  assert.ok(t);
  assert.deepEqual(t.slots, [
    { playerId: 61, position: 'CF' },
    { playerId: 62, position: 'P' },
    { playerId: 63, position: '1B' },
  ]);
  assert.deepEqual(t.benchPlayerIds, [71]);
  assert.equal(t.pitcherId, 62);
});

test('LiveGame 快照：先发为 DH（startingPosition 为空串）且赛中改守 LF，仍还原为 DH', () => {
  const snap = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    awayLineupStarterIds: [81, 82, 83, null, null],
    awayStarterFpId: 83,
    awayLineup: [
      { id: 81, position: 'C', startingPosition: 'C' },
      // 真实快照口径：DH 先发 startingPosition 恒为空串（normalizeFieldingPosition 剔除 DH/EP），
      // 赛中改守 LF 只改 position，不回退为 LF
      { id: 82, position: 'LF', startingPosition: '' },
      { id: 83, position: 'P', startingPosition: 'P' },
    ],
    awayBench: [{ id: 84, position: '', startingPosition: '' }],
  };
  const t = templateFromLastGameSnapshot(snap, { teamId: 20 });
  assert.ok(t);
  assert.deepEqual(t.slots, [
    { playerId: 81, position: 'C' },
    { playerId: 82, position: 'DH' },
    { playerId: 83, position: 'P' },
  ]);
  assert.equal(t.pitcherId, 83);
  assert.deepEqual(t.benchPlayerIds, [84]);

  // 草稿回退分支同样：行上有 startingPosition 键（空串）即冻结为非守备先发 → 按 DH/EP 还原
  const draft = {
    setupForm: { awayTeamId: 20 },
    awayLineup: [
      { id: 91, position: 'DH', startingPosition: '' },
      { id: 92, position: '1B' },
    ],
    awayBench: [],
    awayFieldingPitcherId: 92,
  };
  const dt = templateFromLastGameSnapshot(draft, { teamId: 20 });
  assert.deepEqual(dt.slots, [
    { playerId: 91, position: 'DH' },
    { playerId: 92, position: '1B' },
  ]);

  // EP 先发（行上当前守位仍为 EP）保留 EP 而不是回落 DH
  const epSnap = {
    setupForm: { awayTeamId: 20 },
    awayLineupStarterIds: [101, 102],
    awayLineup: [
      { id: 101, position: 'EP', startingPosition: '' },
      { id: 102, position: 'LF', startingPosition: '' },
    ],
    awayBench: [],
  };
  const et = templateFromLastGameSnapshot(epSnap, { teamId: 20 });
  assert.deepEqual(et.slots, [
    { playerId: 101, position: 'EP' },
    { playerId: 102, position: 'DH' },
  ]);
});

test('starterIds 中间有 null：slots 保留空槽对齐后续棒次，末尾空槽截掉', () => {
  const snap = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    awayLineupStarterIds: [1, null, 3, null, null],
    awayLineup: [
      { id: 1, position: 'C', startingPosition: 'C' },
      { id: 3, position: '1B', startingPosition: '1B' },
    ],
    awayBench: [],
  };
  const t = templateFromLastGameSnapshot(snap, { teamId: 20 });
  assert.ok(t);
  assert.deepEqual(t.slots, [
    { playerId: 1, position: 'C' },
    { playerId: null, position: '' },
    { playerId: 3, position: '1B' },
  ]);
  assert.equal(t.pitcherId, null);
});

test('bench 行 unavailable === true 或 id 在 UnavailablePlayerIds 中时排除出 benchPlayerIds', () => {
  const snap = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    awayLineupStarterIds: [1, null, null],
    awayLineup: [{ id: 1, position: 'C', startingPosition: 'C' }],
    awayBench: [
      { id: 2, position: '', startingPosition: '', unavailable: true },
      { id: 3, position: '', startingPosition: '' },
      { id: 4, position: '', startingPosition: '' },
    ],
    awayUnavailablePlayerIds: [3],
  };
  const t = templateFromLastGameSnapshot(snap, { teamId: 20 });
  assert.ok(t);
  assert.deepEqual(t.benchPlayerIds, [4]);
});

test('异常输入：teamId 不匹配 / 空快照 / 非法 JSON / 全是占位或无有效 id 返回 null', () => {
  const snapshot = liveGameSnapshot();
  assert.equal(templateFromLastGameSnapshot(snapshot, { teamId: 999 }), null);
  assert.equal(templateFromLastGameSnapshot(snapshot, {}), null);
  assert.equal(templateFromLastGameSnapshot(null, { teamId: 20 }), null);
  assert.equal(templateFromLastGameSnapshot(undefined, { teamId: 20 }), null);
  assert.equal(templateFromLastGameSnapshot('', { teamId: 20 }), null);
  assert.equal(templateFromLastGameSnapshot('   ', { teamId: 20 }), null);
  assert.equal(templateFromLastGameSnapshot('{bad json', { teamId: 20 }), null);
  assert.equal(templateFromLastGameSnapshot('[]', { teamId: 20 }), null);
  assert.equal(templateFromLastGameSnapshot(123, { teamId: 20 }), null);

  const placeholderOnly = {
    setupForm: { awayTeamId: 20 },
    awayLineupStarterIds: [0, -1, null],
    awayLineup: [{ id: -10000, position: '' }, { playerId: 0, position: '' }],
    awayBench: [],
  };
  assert.equal(templateFromLastGameSnapshot(placeholderOnly, { teamId: 20 }), null);

  const emptyLineup = { setupForm: { awayTeamId: 20 }, awayLineup: [{ id: -10000 }], awayBench: [] };
  assert.equal(templateFromLastGameSnapshot(emptyLineup, { teamId: 20 }), null);
});

test('snapshot 传 JSON 字符串也能解析，并按 String(teamId) 匹配主队侧', () => {
  const snap = {
    setupForm: { homeTeamId: 10, awayTeamId: 20 },
    homeLineupStarterIds: [71, 72, null, null],
    homeStarterFpId: 72,
    homeLineup: [
      { id: 71, position: 'C', startingPosition: 'C' },
      { id: 72, position: 'P', startingPosition: 'P' },
    ],
    homeBench: [{ id: 73, position: '', startingPosition: '' }],
  };
  const t = templateFromLastGameSnapshot(JSON.stringify(snap), { teamId: '10' });
  assert.deepEqual(t, {
    slots: [
      { playerId: 71, position: 'C' },
      { playerId: 72, position: 'P' },
    ],
    benchPlayerIds: [73],
    pitcherId: 72,
  });
});

test('pickFinalGamesForTeam：只留 final、排除当前场、gameTime 倒序（空排后、同时间 id 倒序）、limit 截断、不改原数组', () => {
  const games = [
    { id: 1, status: 'final', gameTime: '2026-03-01 10:00:00' },
    { id: 2, status: 'live', gameTime: '2026-03-05 10:00:00' },
    { id: 3, status: 'final', gameTime: '' },
    { id: 4, status: 'final', gameTime: '2026-03-03 08:00:00' },
    { id: 5, status: 'final', gameTime: '2026-03-04 09:00:00' },
    { id: 6, status: 'scheduled', gameTime: '2026-03-06 09:00:00' },
    { id: 7, status: 'cancelled', gameTime: '2026-03-06 09:00:00' },
    { id: 8, status: 'final', gameTime: '2026-03-04 09:00:00' },
    { id: 9, status: 'final', gameTime: '2026-03-03 08:00:00' },
  ];
  const original = JSON.stringify(games);
  assert.deepEqual(
    pickFinalGamesForTeam(games, { excludeGameId: 4, limit: 3 }).map((g) => g.id),
    [8, 5, 9]
  );
  assert.deepEqual(
    pickFinalGamesForTeam(games, { excludeGameId: 4, limit: 5 }).map((g) => g.id),
    [8, 5, 9, 1, 3],
    'gameTime 缺失的场次排最后'
  );
  assert.equal(JSON.stringify(games), original, '不得修改入参数组');

  const sevenFinals = [...Array(7)].map((_, i) => ({
    id: i + 1,
    status: 'final',
    gameTime: `2026-04-0${i + 1} 10:00:00`,
  }));
  assert.deepEqual(pickFinalGamesForTeam(sevenFinals).map((g) => g.id), [7, 6, 5, 4, 3], '默认取前 5 场');
});

test('联动：上一场模板经 filterTemplateByPool 过滤后应用到阵容板（DH 制先发投手在 bench）', () => {
  const snap = {
    setupForm: { homeTeamId: 7, awayTeamId: 8 },
    homeLineupStarterIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, null, null, null],
    // homeStarterFpId 缺失：先发投手 10 在 bench 行 startingPosition === 'P'
    homeLineup: [
      { id: 1, position: 'C', startingPosition: 'C' },
      { id: 2, position: '1B', startingPosition: '1B' },
      { id: 3, position: '2B', startingPosition: '2B' },
      { id: 4, position: '3B', startingPosition: '3B' },
      { id: 5, position: 'SS', startingPosition: 'SS' },
      { id: 6, position: 'LF', startingPosition: 'LF' },
      { id: 7, position: 'CF', startingPosition: 'CF' },
      { id: 8, position: 'RF', startingPosition: 'RF' },
      { id: 9, position: 'DH', startingPosition: '' },
    ],
    homeBench: [
      { id: 10, position: 'P', startingPosition: 'P' },
      { id: 11, position: '', startingPosition: '' },
      { id: 12, position: '', startingPosition: '' },
    ],
  };
  const template = templateFromLastGameSnapshot(snap, { teamId: 7 });
  assert.equal(template.pitcherId, 10);
  assert.deepEqual(template.benchPlayerIds, [11, 12]);

  const filtered = filterTemplateByPool(template, { restricted: false });
  assert.equal(filtered.pitcherId, 10, 'filterTemplateByPool 应兼容 pitcherId 字段');
  assert.equal(filtered.removedCount, 0);

  const b = useLineupBoard(ref('BASEBALL'), ref(7), {});
  b.setRoster([...Array(15)].map((_, i) => P(i + 1)));
  b.applyTemplate({
    slots: filtered.slots,
    benchPlayerIds: filtered.benchPlayerIds,
    pitcherId: filtered.pitcherId,
  });

  assert.deepEqual(
    b.rows.value.filter((r) => !isPlaceholder(r)).map((r) => ({ id: r.id, position: posOf(r) })),
    [
      { id: 1, position: 'C' },
      { id: 2, position: '1B' },
      { id: 3, position: '2B' },
      { id: 4, position: '3B' },
      { id: 5, position: 'SS' },
      { id: 6, position: 'LF' },
      { id: 7, position: 'CF' },
      { id: 8, position: 'RF' },
      { id: 9, position: 'DH' },
    ]
  );
  assert.equal(b.fieldingPitcherId.value, 10);
  assert.deepEqual(b.bench.value.map((p) => p.id), [11, 12]);
  assert.equal(b.validation.value.ok, true);
  assert.equal(b.lineupComplete.value, true);
});
