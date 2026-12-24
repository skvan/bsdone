// #399/#457 分组归责单测：独立得分行按打席键归回产生它的打席块 ＋ 当前块头部垒包快照扣除。
// 运行：node --test tests/liveGamePlateAttribution.test.mjs
//
// 覆盖面：
//   ① 行尾打点括号引用（（T2P3：1打点）/ (T2P3: 1 RBI)）→ 外向最近同名打席块；
//   ② 无引用回退（上一棒内推进家族、gt 得分行家族）→ 最近已关打席块；
//   ③ 投球行不受影响（投手视角坏球行、暴投/捕逸当前窗口得分行保持原位）；
//   ④ tail 合并路径不变（满垒保送挤回得分文本在 PA 行 tail，无独立行、不移动）；
//   ⑤ 垒包扣除：resolveAtBatGroupBases 快照分支扣 retroScoredBases，实时 liveBases 分支不扣；
//   ⑥ gt()/Pt() 联动：gt 家族行归责后保持「只入 lines」隐藏语义；appendTextSuffix(wt/Pt) 既有行为不回归。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPitchBlocks,
  groupLinesIntoBlocks,
  appendTextSuffix
} from '../src/utils/liveGameFieldLayout.js';
import { resolveAtBatGroupBases } from '../src/utils/liveGameGroupBases.js';

// buildPitchBlocks 输出为 reverse 后（最新块在前）：[0]=当前打席块（或孤儿块），其后按打席逆序。
const findBlockByBatter = (blocks, name) =>
  blocks.find((b) => String(b.batterName ?? '').replace(/\s*\(#\d+\)$/, '') === name) ?? null;

test('① 独立得分行按括号引用归责：场景 A 形态（T2P3 打点）归回第3棒打席块，源块登记 retroScoredBases', () => {
  const rows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空三振' },
    { text: '第3棒 T2P3 (#3): 一垒安打（滚地球到一垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（T2P3：1打点）' }
  ];
  const blocks = buildPitchBlocks(rows);
  const current = blocks[0];
  const b3 = findBlockByBatter(blocks, 'T2P3');
  const b1 = findBlockByBatter(blocks, 'T2P1');

  assert.ok(b3, '第3棒打席块存在');
  // 得分行已从当前块（第4棒窗口）移除
  assert.ok(!current.lines.some((l) => l.text.includes('回本垒得分')), '当前块 lines 不再含得分行');
  assert.ok(!current.pitchLines.some((l) => l.text.includes('回本垒得分')), '当前块 pitchLines 不再含得分行');
  // 得分行进入第3棒打席块（lines＋pitchLines 均可见）
  const moved = b3.lines.filter((l) => l.text.includes('回本垒得分'));
  assert.equal(moved.length, 1, '得分行移入第3棒块 lines');
  assert.ok(b3.pitchLines.some((l) => l.text.includes('回本垒得分')), '非 gt 家族行进 pitchLines（pitch item 显示）');
  assert.ok(b3.lines.at(-1).text.includes('T2P1 (#1) 回本垒得分'), '移入行按时序追加在块尾');
  // 其余块不受影响
  assert.ok(!b1.lines.some((l) => l.text.includes('回本垒得分')), '第1棒块不含得分行');
  // 源块登记回溯得分垒位（供头部快照扣除）
  assert.deepEqual(current.retroScoredBases, { 3: true }, '当前块登记 retroScoredBases={3:true}');
  assert.equal(b3.retroScoredBases, undefined, '目标块不登记 retroScoredBases');
});

test('① 英文形态：Advanced on previous play + (T2P3: 1 RBI) 同样按引用归责', () => {
  const rows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空三振' },
    { text: '第3棒 T2P3 (#3): 一垒安打（滚地球到一垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: 'Advanced on previous play: 3B runner T2P1 (#1) scores (T2P3: 1 RBI)' }
  ];
  const blocks = buildPitchBlocks(rows);
  const current = blocks[0];
  const b3 = findBlockByBatter(blocks, 'T2P3');
  assert.ok(b3, '第3棒打席块存在');
  assert.ok(!current.lines.some((l) => l.text.includes('scores')), '当前块不再含英文得分行');
  assert.equal(b3.lines.filter((l) => l.text.includes('scores')).length, 1, '得分行归入第3棒块');
  assert.deepEqual(current.retroScoredBases, { 3: true }, '源块登记 retroScoredBases={3:true}');
});

test('② 无引用回退最近已关块：上一棒内推进（不计打点）归回上一棒（T2P2）打席块', () => {
  const rows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空三振' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（不计打点）：三垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const blocks = buildPitchBlocks(rows);
  const current = blocks[0];
  const b2 = findBlockByBatter(blocks, 'T2P2');
  const b1 = findBlockByBatter(blocks, 'T2P1');
  assert.ok(!current.lines.some((l) => l.text.includes('回本垒得分')), '当前块不含得分行');
  assert.equal(b2.lines.filter((l) => l.text.includes('回本垒得分')).length, 1, '得分行回退到最近已关块（第2棒）');
  assert.ok(!b1.lines.some((l) => l.text.includes('回本垒得分')), '更早的第1棒块不受影响');
  assert.deepEqual(current.retroScoredBases, { 3: true }, '源块登记 retroScoredBases={3:true}');
});

test('② 上一棒战术结果内推进 变体同样回退；gt 家族（野选推进得分）回退且保持只入 lines 的隐藏语义', () => {
  // 变体：上一棒战术结果内推进
  const variantRows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒战术结果内推进：三垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const variantBlocks = buildPitchBlocks(variantRows);
  const vB1 = findBlockByBatter(variantBlocks, 'T2P1');
  assert.equal(vB1.lines.filter((l) => l.text.includes('回本垒得分')).length, 1, '战术结果变体归回第1棒块');
  assert.deepEqual(variantBlocks[0].retroScoredBases, { 3: true });

  // gt 家族：确认队列在打席行之后写入的野选推进得分（被 gt 过滤器滤出 pitchLines、只留 lines）
  const fcRows = [
    { text: '第1棒 T2P1 (#1): 野手选择上垒 (FC)' },
    { text: '野选推进得分：二垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const fcBlocks = buildPitchBlocks(fcRows);
  const fcB1 = findBlockByBatter(fcBlocks, 'T2P1');
  // Minor-1：该孤儿块唯一行就是 gt 得分行，归责摘走后全空 → 已被剔除（不渲染空「本棒进行中」折叠项）
  assert.equal(
    fcBlocks.filter((b) => b.order == null && !b.lines.length && !b.pitchLines.length).length,
    0,
    '全空孤儿块已剔除'
  );
  assert.equal(fcB1.lines.filter((l) => l.text.includes('回本垒得分')).length, 1, 'gt 得分行归回产生它的打席块 lines');
  assert.equal(fcB1.pitchLines.filter((l) => l.text.includes('回本垒得分')).length, 0, 'gt 家族行不进 pitchLines（隐藏语义不破坏）');
});

test('③ 投球行不受影响：投手视角坏球行留当前块；暴投得分行保持原位不回溯', () => {
  const rows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空三振' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '暴投 (WP)：三垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const blocks = buildPitchBlocks(rows);
  const current = blocks[0];
  const b2 = findBlockByBatter(blocks, 'T2P2');
  // 投球行仍在当前块
  assert.ok(current.pitchLines.some((l) => l.text.includes('坏球')), '坏球投球行留在当前块');
  // 暴投行＝当前打席窗口内的得分（无引用、非回退家族），不得被移到已关块
  assert.ok(current.lines.some((l) => l.text.includes('暴投 (WP)')), '暴投得分行保持当前块');
  assert.ok(!b2.lines.some((l) => l.text.includes('暴投')), '已关块不受影响');
  assert.equal(current.retroScoredBases, undefined, '暴投行不触发快照扣除');
});

test('④ tail 合并路径不变：满垒保送挤回得分文本在 PA 行 tail 内，无独立行、块归属与垒包行为不变', () => {
  const rows = [
    { text: '第1棒 T2P1 (#1): 一垒安打（滚地球到一垒）' },
    { text: '第2棒 T2P2 (#2): 一垒安打（滚地球到一垒）' },
    { text: '第3棒 T2P3 (#3): 一垒安打（滚地球到一垒）' },
    { text: '第4棒 T2P4 (#4): 四坏保送 (BB)', tail: '三垒跑者 T2P1 (#1) 满垒挤回本垒得一分' }
  ];
  const blocks = buildPitchBlocks(rows);
  const b4 = blocks[0];
  const paLine = b4.lines.find((l) => l.text.includes('四坏保送'));
  assert.ok(paLine, 'BB PA 行归属第4棒块');
  assert.equal(paLine.tail, '三垒跑者 T2P1 (#1) 满垒挤回本垒得一分', 'tail 合并文本原样保留');
  // 全块序列中不得出现「满垒挤回」独立行（tail 不参与块行）
  const independent = blocks.flatMap((b) => b.lines).filter((l) => l.text.includes('满垒挤回'));
  assert.equal(independent.length, 0, '无独立得分行产生');
  // 无独立行被移动 → 无 retroScoredBases → 场景 B 的 bases 快照行为不变
  assert.ok(blocks.every((b) => b.retroScoredBases === undefined), '不登记 retroScoredBases');
});

test('⑤ 垒包扣除：retroScoredBases 只扣快照分支，实时 liveBases 回退分支与无 retro 行为不回归', () => {
  // 快照分支（activeBases）扣除被回溯计分垒位
  assert.deepEqual(
    resolveAtBatGroupBases({
      isCurrent: true,
      liveBases: { 1: false, 2: false, 3: false },
      summary: null,
      activeBases: { 1: true, 2: false, 3: true },
      retroScoredBases: { 3: true }
    }),
    { 1: true, 2: false, 3: false },
    '三垒被回溯计分后从快照扣除，一垒保留'
  );
  // 历史块快照（summary.basesBefore）同样扣除
  assert.deepEqual(
    resolveAtBatGroupBases({
      isCurrent: false,
      liveBases: { 1: true, 2: true, 3: true },
      summary: { basesBefore: { 1: false, 2: false, 3: true } },
      retroScoredBases: { 3: true }
    }),
    { 1: false, 2: false, 3: false }
  );
  // 实时 liveBases 回退分支不扣（实时 runners 本身已反映跑者离垒）
  assert.deepEqual(
    resolveAtBatGroupBases({
      isCurrent: true,
      liveBases: { 1: true, 2: false, 3: false },
      summary: null,
      retroScoredBases: { 1: true }
    }),
    { 1: true, 2: false, 3: false },
    'liveBases 分支不扣'
  );
  // 未传 retroScoredBases 时与 #420 既有语义完全一致
  assert.deepEqual(
    resolveAtBatGroupBases({
      isCurrent: true,
      liveBases: { 1: false, 2: false, 3: true },
      summary: null,
      activeBases: { 1: false, 2: false, 3: false }
    }),
    { 1: false, 2: false, 3: false }
  );
  assert.deepEqual(
    resolveAtBatGroupBases({
      isCurrent: false,
      liveBases: { 1: true, 2: true, 3: true },
      summary: { basesBefore: { 1: false, 2: true, 3: false } }
    }),
    { 1: false, 2: true, 3: false }
  );
});

test('⑥ ref 指向源块自身时不动（防回溯误移）；多得分行归同一目标块保持时序', () => {
  // 挥空行（投球形态行）不触发关块 → 与得分行同落孤儿块，孤儿块 batterName 从挥空行解析；
  // 得分行引用 T2P2＝源块自身 → 行已归属正确，不移动、不登记扣除。
  const selfRows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空 (S1)' },
    { text: '上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（T2P2：1打点）' }
  ];
  const selfBlocks = buildPitchBlocks(selfRows);
  const selfCurrent = selfBlocks[0];
  assert.equal(String(selfCurrent.batterName ?? '').replace(/\s*\(#\d+\)$/, ''), 'T2P2', '孤儿块从挥空行解析出打者键');
  assert.ok(selfCurrent.lines.some((l) => l.text.includes('回本垒得分')), 'ref 指向源块自身：得分行保持原位');
  assert.equal(selfCurrent.retroScoredBases, undefined, '不登记 retroScoredBases');

  // 两条得分行（3B/2B 跑者）都引用 T2P2 → 都归第2棒块，块内顺序保持时序
  const multiRows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 一垒安打（滚地球到一垒）' },
    { text: '第3棒 T2P3 (#3): 挥空三振' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（T2P2：1打点）' },
    { text: '上一棒内推进（有打点）：二垒跑者 T2P2 (#2) 回本垒得分（T2P2：1打点）' }
  ];
  const blocks = buildPitchBlocks(multiRows);
  const current = blocks[0];
  const b2 = findBlockByBatter(blocks, 'T2P2');
  const moved = b2.lines.filter((l) => l.text.includes('回本垒得分'));
  assert.equal(moved.length, 2, '两条得分行都归入第2棒块');
  assert.ok(
    moved[0].text.includes('三垒跑者') && moved[1].text.includes('二垒跑者'),
    '块内顺序保持写入时序'
  );
  assert.deepEqual(current.retroScoredBases, { 2: true, 3: true }, '两条跑者垒位都登记扣除');
  assert.ok(!current.lines.some((l) => l.text.includes('回本垒得分')), '当前块已清空得分行');
});

test('⑥ appendTextSuffix（wt/Pt 联动）既有行为不回归：同名旧短语被剔除后拼接新 tail', () => {
  // Pt 先按跑者名剔除旧短语，再拼接新短语——写入侧 tail 合并（第3棒块 tail 已合并得分）依赖此行为
  assert.equal(
    appendTextSuffix('三垒跑者 T2P1 (#1) 进二垒 — 安全', '三垒跑者 T2P1 (#1) 回本垒得分', 'T2P1'),
    '三垒跑者 T2P1 (#1) 回本垒得分'
  );
  assert.equal(
    appendTextSuffix('', '三垒跑者 T2P1 (#1) 回本垒得分', 'T2P1'),
    '三垒跑者 T2P1 (#1) 回本垒得分'
  );
  assert.equal(
    appendTextSuffix('第4棒 T2P4 (#4): 四坏保送，三垒跑者 T2P1 (#1) 留在三垒', '', 'T2P1'),
    '第4棒 T2P4 (#4): 四坏保送',
    '新短语为空时仍按名字剔除旧短语（wt 既有语义：t 为空不追加，Pt 剔除生效）'
  );
});

test('⑥ groupLinesIntoBlocks → buildPitchBlocks 全链路：eventLog 倒序输入下归责结果一致', () => {
  // eventLog 为 unshift 倒序存储（最新在前），与场景 A 真实数据同构
  const eventLog = [
    '[12:00:01] [1下] 上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（T2P3：1打点）',
    '[12:00:00] [1下] 主P: 坏球 (B1-S0)',
    '[11:59:50] [1下] 第3棒 T2P3 (#3): 一垒安打（滚地球到一垒）',
    '[11:59:40] [1下] 第2棒 T2P2 (#2): 挥空三振',
    '[11:59:30] [1下] 第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）'
  ];
  const grouped = groupLinesIntoBlocks(eventLog);
  const chronological = grouped.blocks[1]?.bottom ?? [];
  const blocks = buildPitchBlocks(chronological);
  const current = blocks[0];
  const b3 = findBlockByBatter(blocks, 'T2P3');
  assert.ok(!current.lines.some((l) => l.text.includes('回本垒得分')), '当前块不含得分行');
  assert.equal(b3.lines.filter((l) => l.text.includes('回本垒得分')).length, 1, '得分行归入第3棒块');
  assert.deepEqual(current.retroScoredBases, { 3: true }, '源块登记 retroScoredBases');
});

test('⑦ 空孤儿块过滤：唯一得分行被摘走后的「本棒进行中」孤儿块被剔除；含投球行/有键孤儿块保留', () => {
  // 无键孤儿块：缓冲只有得分行（无投球行、无键行）→ 摘走后行数组全空 → 剔除
  const rows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '上一棒内推进（不计打点）：三垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const blocks = buildPitchBlocks(rows);
  const b1 = findBlockByBatter(blocks, 'T2P1');
  assert.equal(b1.lines.filter((l) => l.text.includes('回本垒得分')).length, 1, '得分行归回第1棒块');
  assert.equal(
    blocks.filter((b) => b.order == null && !b.lines.length && !b.pitchLines.length).length,
    0,
    '全空「本棒进行中」孤儿块已被剔除'
  );

  // 对照：含投球行的孤儿块摘走得分行后仍保留（pitchLines 非空，块视图继续展示投球行）
  const withPitchRows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（不计打点）：三垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const withPitchBlocks = buildPitchBlocks(withPitchRows);
  assert.equal(withPitchBlocks[0].title, '本棒进行中', '含坏球行的孤儿块保留');
  assert.ok(withPitchBlocks[0].pitchLines.some((l) => l.text.includes('坏球')), '坏球投球行仍在');
  assert.ok(!withPitchBlocks[0].lines.some((l) => l.text.includes('回本垒得分')), '得分行已摘走');

  // 对照：从键行解析出真实打席键的孤儿块全空时仍保留（有 title 的块一律保留）
  const keyedRows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空 (S1)' },
    { text: '上一棒内推进（不计打点）：三垒跑者 T2P1 (#1) 回本垒得分' }
  ];
  const keyedBlocks = buildPitchBlocks(keyedRows);
  const keyedOrphan = keyedBlocks.find((b) => String(b.batterName ?? '').replace(/\s*\(#\d+\)$/, '') === 'T2P2');
  assert.ok(keyedOrphan, '解析出打席键的孤儿块保留');
  assert.ok(String(keyedOrphan.title).includes('第2棒'), '该孤儿块 title 为真实打席键');
});

test('⑦ 引用解析放宽：名字含全角括号/冒号不再截断，捕获组只排除所在轨括号', () => {
  // 中文轨：打者名含半角括号/冒号（如「陈(Oscar)」）不再被旧正则的排除类截断
  const zhRows = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（陈(Oscar)：1打点）' }
  ];
  const zhBlocks = buildPitchBlocks(zhRows);
  const zhB1 = findBlockByBatter(zhBlocks, 'T2P1');
  assert.equal(
    zhB1.lines.filter((l) => l.text.includes('回本垒得分')).length, 1,
    '引用无同名块时降级回退最近已关块（仍归对）'
  );
  // 名字含括号且同名打席块存在 → 引用精确归责
  const zhNamed = [
    { text: '第1棒 陈(Oscar) (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空三振' },
    { text: '第3棒 T2P3 (#3): 一垒安打（滚地球到一垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（陈(Oscar)：1打点）' }
  ];
  const namedBlocks = buildPitchBlocks(zhNamed);
  const namedB1 = namedBlocks.find((b) => String(b.batterName ?? '').replace(/\s*\(#\d+\)$/, '') === '陈(Oscar)');
  assert.ok(namedB1, '名字含括号的打席块存在');
  assert.equal(
    namedB1.lines.filter((l) => l.text.includes('回本垒得分')).length, 1,
    '引用名含括号时仍精确归责到同名打席块'
  );
});

test('⑧ 同轨括号名：行尾注记引用名字含全角/半角括号仍解析全名；行在己方块内引用自身时不误搬不误扣', () => {
  // 中文轨全角括号名：FC 得分行写在己方打席块（PA 行紧随其后），注记引用块打者自身 → 原地不动
  const zhSame = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: '野选推进得分：三垒跑者 T2P1 (#1) 回本垒得分（陈（Oscar）：1打点）' },
    { text: '第2棒 陈（Oscar） (#2): 野手选择上垒 (FC)' }
  ];
  const zhSameBlocks = buildPitchBlocks(zhSame);
  const zhSameB2 = zhSameBlocks.find((b) => String(b.batterName ?? '').startsWith('陈（Oscar）'));
  assert.ok(zhSameB2, '第2棒块存在');
  assert.equal(
    zhSameB2.lines.filter((l) => l.text.includes('回本垒得分')).length, 1,
    '得分行留在己方块（不得误搬到第1棒块）'
  );
  assert.equal(zhSameB2.retroScoredBases, undefined, '己方块不误登记 retroScoredBases');
  const zhSameB1 = findBlockByBatter(zhSameBlocks, 'T2P1');
  assert.ok(!zhSameB1.lines.some((l) => l.text.includes('回本垒得分')), '第1棒块不受影响');

  // 英文轨半角括号名：同上
  const enSame = [
    { text: '第1棒 T2P1 (#1): 三垒安打（平飞球到三垒）' },
    { text: "Scored on fielder's choice: 3B runner T2P1 (#1) scores (Chen (Oscar): 1 RBI)" },
    { text: '第2棒 Chen (Oscar) (#2): 野手选择上垒 (FC)' }
  ];
  const enSameBlocks = buildPitchBlocks(enSame);
  const enSameB2 = enSameBlocks.find((b) => String(b.batterName ?? '').startsWith('Chen (Oscar)'));
  assert.ok(enSameB2, '英文轨第2棒块存在');
  assert.equal(enSameB2.lines.filter((l) => l.text.includes('scores')).length, 1, '英文轨得分行留在己方块');
  assert.equal(enSameB2.retroScoredBases, undefined, '英文轨己方块不误登记 retroScoredBases');

  // 跨块引用全角括号名：仍按引用精确归责到同名块，源孤儿块登记扣除
  const zhCross = [
    { text: '第1棒 陈（Oscar） (#1): 三垒安打（平飞球到三垒）' },
    { text: '第2棒 T2P2 (#2): 挥空三振' },
    { text: '第3棒 T2P3 (#3): 一垒安打（滚地球到一垒）' },
    { text: '主P: 坏球 (B1-S0)' },
    { text: '上一棒内推进（有打点）：三垒跑者 T2P1 (#1) 回本垒得分（陈（Oscar）：1打点）' }
  ];
  const zhCrossBlocks = buildPitchBlocks(zhCross);
  const zhCrossB1 = zhCrossBlocks.find((b) => String(b.batterName ?? '').startsWith('陈（Oscar）'));
  assert.ok(zhCrossB1, '全角括号名打席块存在');
  assert.equal(
    zhCrossB1.lines.filter((l) => l.text.includes('回本垒得分')).length, 1,
    '跨块引用全角括号名时精确归责到同名块'
  );
  assert.deepEqual(zhCrossBlocks[0].retroScoredBases, { 3: true }, '源孤儿块登记 retroScoredBases');
});
