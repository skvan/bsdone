// #770 A/B/C：快速记录「输入式开局与临时加人」契约测试（Issue 评论 8070768003 方案）。
// 覆盖：setup 行解析（背号+姓名/仅背号兼容/非法行带行号/去重/全角归一）、建档 payload
// （name 非空才携带，仅背号行与旧形状逐字一致）、buildRowsFromCreated 落行、受限赛事
// 名单单提交路径（两侧共用）、主队双模式 UI 门禁、换人浮层临时加人接线（私人赛门控）、
// engine 板凳还原与 subAware 解耦、五语新键同构。
// 运行：cd bsball-frontend && node --test tests/quickRecordSetupInput.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseNumberLines, createPlayersByNumbers, buildRowsFromCreated,
  ensureRosterSubmitted, normalizeDigitInput, playerDisplayText
} from '../src/utils/quickRecord/setup.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const readLocale = (lang) => JSON.parse(fs.readFileSync(path.join(SRC, `locales/${lang}.json`), 'utf8'));

// ── A：行解析（parseNumberLines / normalizeDigitInput）──────────────

test('parseNumberLines：仅背号行完全兼容旧行为（entries/numbers/无 invalid）', () => {
  const r = parseNumberLines('7\n23\n042');
  assert.deepEqual(r.entries, [
    { number: '7', name: '' },
    { number: '23', name: '' },
    { number: '042', name: '' }
  ]);
  assert.deepEqual(r.numbers, ['7', '23', '042']);
  assert.deepEqual(r.invalid, []);
  assert.deepEqual(r.duplicates, []);
});

test('parseNumberLines：背号+姓名行（空格分隔、姓名可空；内部多空白归一为单空格）', () => {
  const r = parseNumberLines('7 王小明\n23\t李小红\n42  周 九');
  assert.deepEqual(r.entries, [
    { number: '7', name: '王小明' },
    { number: '23', name: '李小红' },
    { number: '42', name: '周 九' }
  ]);
});

test('parseNumberLines：非法行带 1 起始行号与归一后原样内容；空行跳过不报错', () => {
  const r = parseNumberLines('7\nabc\n\n8x 9\n5 好');
  assert.deepEqual(r.invalid, [
    { line: 'abc', lineNo: 2 },
    { line: '8x 9', lineNo: 4 }
  ]);
  assert.deepEqual(r.numbers, ['7', '5'], '非法行不产出条目，合法行继续解析');
});

test('parseNumberLines：全角归一（含姓名行）后按半角去重（同号取首个、姓名不覆盖）', () => {
  const r = parseNumberLines('７ 张三\n7 李四\n０９ 王');
  assert.deepEqual(r.entries, [
    { number: '7', name: '张三' },
    { number: '09', name: '王' }
  ]);
  assert.deepEqual(r.duplicates, ['7']);
});

test('parseNumberLines：max 截断 entries（超出部分丢弃，与既有行数上限口径一致）', () => {
  const r = parseNumberLines('1\n2\n3\n4\n5', { max: 3 });
  assert.deepEqual(r.numbers, ['1', '2', '3']);
});

test('normalizeDigitInput：全角→半角并 trim（换人浮层临时加人共用此规则）', () => {
  assert.equal(normalizeDigitInput('１２３'), '123');
  assert.equal(normalizeDigitInput('  42 '), '42');
  assert.equal(normalizeDigitInput('４２ 王二'), '42 王二');
});

// ── A：建档 payload（createPlayersByNumbers）─────────────────────

test('createPlayersByNumbers：name 非空才携带 name 键（仅背号行 payload 与旧形状逐字一致）', async () => {
  const calls = [];
  const r = await createPlayersByNumbers({
    teamId: 15,
    entries: [{ number: '1', name: '王五' }, { number: '2', name: '' }],
    createPlayer: async (data) => {
      calls.push(data);
      return { data: { id: 900 + calls.length } };
    }
  });
  assert.deepEqual(calls, [
    { teamId: 15, number: '1', name: '王五' },
    { teamId: 15, number: '2' }
  ], '有名行携带 name；仅背号行保持 {teamId, number} 旧形状');
  assert.deepEqual(r.created, [
    { number: '1', name: '王五', playerId: 901 },
    { number: '2', name: '', playerId: 902 }
  ]);
  assert.deepEqual(r.failures, []);
  assert.equal(r.forbidden, false);
});

test('createPlayersByNumbers：首个 403 即停（后续行不再请求）且 failures 标记 forbidden', async () => {
  const calls = [];
  const r = await createPlayersByNumbers({
    teamId: 1,
    entries: [{ number: '1', name: '' }, { number: '2', name: '' }, { number: '3', name: '' }],
    createPlayer: async (data) => {
      calls.push(data.number);
      if (calls.length >= 2) {
        const e = new Error('forbidden');
        e.apiCode = 403;
        throw e;
      }
      return { data: { id: 700 + calls.length } };
    }
  });
  assert.deepEqual(calls, ['1', '2'], '首个 403 后不再发起请求');
  assert.equal(r.forbidden, true);
  assert.deepEqual(r.failures.map((f) => ({ number: f.number, forbidden: f.forbidden })), [
    { number: '2', forbidden: true },
    { number: '3', forbidden: true }
  ]);
});

test('createPlayersByNumbers：非 403 单条失败不阻塞其余（失败清单带 name）', async () => {
  const r = await createPlayersByNumbers({
    teamId: 1,
    entries: [{ number: '1', name: '' }, { number: '2', name: '赵六' }, { number: '3', name: '' }],
    createPlayer: async (data) => {
      if (data.number === '2') throw new Error('boom');
      return { data: { id: Number(data.number) + 100 } };
    }
  });
  assert.equal(r.created.length, 2);
  assert.equal(r.forbidden, false);
  assert.deepEqual(r.failures, [{ number: '2', name: '赵六', message: 'boom', forbidden: false }]);
});

// ── A：建档结果落行（buildRowsFromCreated / playerDisplayText）─────────

test('buildRowsFromCreated：姓名落行、无名回落 #号码（playerDisplayText 口径）', () => {
  const rows = buildRowsFromCreated(
    [{ number: '7', name: '王五', playerId: 901 }, { number: '23', name: '', playerId: 902 }],
    15
  );
  assert.deepEqual(rows, [
    { id: 901, name: '王五', number: '7', teamId: 15, position: '' },
    { id: 902, name: '', number: '23', teamId: 15, position: '' }
  ]);
  assert.equal(playerDisplayText(rows[0]), '王五', '有名显示名');
  assert.equal(playerDisplayText(rows[1]), '#23', '无名回落 #号码');
});

// ── B：受限赛事名单单提交路径（主队比照客队，同一 ensureRosterSubmitted）─────

test('ensureRosterSubmitted：受限赛事并单提交（既有名单 ∪ 新建 id，单次全量替换）', async () => {
  const calls = [];
  const result = await ensureRosterSubmitted({
    eventId: 1,
    teamId: 2,
    createdIds: [901, 902],
    restricted: true,
    fetchRosterRows: async () => [{ playerId: 101 }, { playerId: 102 }, { playerId: 101 }],
    submitRoster: async (eventId, teamId, playerIds) => { calls.push({ eventId, teamId, playerIds }); }
  });
  assert.equal(result.ok, true);
  assert.deepEqual(calls, [{ eventId: 1, teamId: 2, playerIds: [101, 102, 901, 902] }],
    '既有名单必须并上再单次提交，否则全量替换会清掉球队已报球员');
});

test('ensureRosterSubmitted：私人赛/未知 restricted 跳过；提交 403 上抛 forbidden', async () => {
  let calls = 0;
  const skip = await ensureRosterSubmitted({
    eventId: 1, teamId: 2, createdIds: [901], restricted: null,
    fetchRosterRows: async () => [],
    submitRoster: async () => { calls += 1; }
  });
  assert.deepEqual(skip, { ok: true, skipped: true, forbidden: false, reason: '' });
  assert.equal(calls, 0, '非受限不提交（私人比赛直通）');
  const forbidden = await ensureRosterSubmitted({
    eventId: 1, teamId: 2, createdIds: [901], restricted: true,
    fetchRosterRows: async () => [{ playerId: 101 }],
    submitRoster: async () => {
      const e = new Error('no permission');
      e.apiCode = 403;
      throw e;
    }
  });
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.forbidden, true, '403 → forbidden（组件层引导卡）');
});

// ── B：主队双模式 UI 门禁（源码契约）───────────────────────────

test('UI 门禁：QrSetupFlow 主队双模式 tab + 输入建档走建档链 + 受限单提交（源码契约）', () => {
  const flow = read('components/admin/quick/QrSetupFlow.vue');
  assert.ok(flow.includes("const homeMode = ref('roster')"), '主队默认名册选择（名册通常在册）');
  assert.ok(flow.includes("@created=\"onHomeCreated\""), '主队输入模式接建档回调');
  assert.ok(flow.includes(':team-id="teamIds.home"'), '主队建档传入本队 teamId');
  // 主/客建档回调去重为公共路径 onSideCreated（仅 side 与 goStep 目标不同）
  assert.ok(flow.includes('async function onSideCreated(side, created, nextStep)'), '主/客建档回调去重为公共路径');
  assert.ok(flow.includes("onSideCreated('home', created, 2)"), '主队委托公共路径 → 步骤 2');
  assert.ok(flow.includes("onSideCreated('away', created, 3)"), '客队委托公共路径 → 步骤 3');
  assert.ok(flow.includes('buildRowsFromCreated(created, Number(props.teamIds?.[side]) || null)'), '建档行走 buildRowsFromCreated（side 参数化）');
  assert.ok(flow.includes('sides[side].restricted === true'), '受限判定（restrictedNote + 单提交，side 参数化）');
  assert.ok(flow.includes('fetchRosterRows: () => eventRegistrationApi.roster(props.eventId, Number(props.teamIds?.[side]))'),
    '受限单提交路径主/客同构（ensureRosterSubmitted，side 参数化）');
  // 客队模式兼容：awayMode 仍默认 numbers，建档链共用
  assert.ok(flow.includes("const awayMode = ref('numbers')"));
  // Issue #873：快速记录输入建档走临时球员接口（不入球队名册），不再走正式 player/create
  assert.ok(flow.includes('playerApi.createQuickTemp(props.gameId, data)'), '输入建档走快速记录临时球员接口');
  assert.ok(!flow.includes('playerApi.create(data)'), '输入建档不得再直接调用正式 player/create');
});

test('UI 门禁：主队 tab 复用 tabRoster/tabNumbers 五语键（无新增主队专属键）', () => {
  const flow = read('components/admin/quick/QrSetupFlow.vue');
  assert.equal(flow.split("t('admin.quickRecord.setup.tabNumbers')").length - 1, 2, '客队+主队各一处 tabNumbers');
  assert.equal(flow.split("t('admin.quickRecord.setup.tabRoster')").length - 1, 2, '客队+主队各一处 tabRoster');
});

test('UI 门禁：QrSetupNumbers 显示「背号 姓名」（placeholder 新键 + 预览姓名）', () => {
  const cmp = read('components/admin/quick/QrSetupNumbers.vue');
  assert.ok(cmp.includes("t('admin.quickRecord.setup.numbersPlaceholder')"), 'placeholder 走新键');
  assert.ok(cmp.includes('class="qsn__name"'), '预览列表显示姓名');
  assert.ok(cmp.includes('`#${i.lineNo} ${i.line}`'), '无效行提示带 1 起始行号（语言中立）');
  assert.ok(!cmp.includes('inputmode="numeric"'), 'textarea 不再纯数字（可输入姓名）');
});

// ── C：临时加人接线（源码契约）──────────────────────────────

test('UI 门禁：换人浮层临时加人通道 + 页面私人赛判定 + 注入板凳池（源码契约）', () => {
  const sheet = read('components/admin/quick/QrSubSheet.vue');
  assert.ok(sheet.includes('allowCreatePlayer'), '浮层新增 allowCreatePlayer prop（仅私人赛展示）');
  assert.ok(sheet.includes("emit('created'"), '建档成功 emit created（页面注入板凳池）');
  assert.ok(sheet.includes('Number(e?.apiCode) === 403'), '403 → 浮层内嵌引导卡');
  assert.ok(sheet.includes("t('admin.quickRecord.subAddForbiddenTitle')"), '403 引导卡标题键');
  const page = read('views/admin/LiveGameQuickRecord.vue');
  assert.ok(page.includes(':allow-create-player="canAddTempPlayer"'), '浮层入口由页面门控');
  assert.ok(page.includes("=== 'team_private'"), '私人赛判定 eventScope（GameResponseDTO 不带，读 Event）');
  assert.ok(page.includes('syncBenchPool(side, [{ playerId, name, number, position:'), '建档后注入板凳池（不依赖名册）');
  // Issue #873：录制中临时加人同样走快速记录临时球员接口（不入球队名册）
  assert.ok(page.includes('playerApi.createQuickTemp(gameId.value, data)'), '临时加人走快速记录临时球员接口');
});

test('engine 门禁：restoreFromSnapshot 板凳还原与 subAware 解耦（benchAware 判定）', () => {
  const eng = read('utils/quickRecord/engine.js');
  assert.ok(eng.includes('const benchAware ='), '板凳还原应有独立 benchAware 判定');
  assert.ok(eng.includes('if (benchAware)'), 'benchRows 重建走 benchAware（临时加人未换人场景不丢板凳）');
});

// ── Issue #873：MY TEAM 私有快录/回顾读取对手球队公开数据（不走管理域窄读）──

test('Issue #873 门禁：公开数据读取不带 manage 头 + 快速记录/比赛详情用公开口径取对手球队与球员名单', () => {
  const req = read('api/request.js');
  assert.ok(req.includes('publicRead === true'), 'request 支持 publicRead 选项');
  assert.ok(req.includes('&& !publicRead ?'), 'publicRead 为真时不附加 X-Scope-Context: manage');
  const api = read('api/business.js');
  assert.ok(api.includes('const PUBLIC_READ_OPTIONS = { method: \'GET\', publicRead: true };'), '统一公开读取选项');
  assert.ok(api.includes('getPublic: (id) => fetchPublicData(`/api/team/${id}`)'), '球队信息公开口径读取');
  assert.ok(api.includes('selectOptionsPublic:'), '球队选项公开口径读取');
  assert.ok(api.includes("fetchPublicListResult('/api/player/list'"), '球员名单按公开口径分页读取');
  assert.ok(api.includes('PUBLIC_READ_OPTIONS)).data ?? null'), 'roster-players 走公开口径');
  const flow = read('components/admin/quick/QrSetupFlow.vue');
  assert.ok(flow.includes('teamApi.selectOptionsPublic()'), '赛前设置流球队名走公开口径（对手名可显示）');
  const page = read('views/admin/LiveGameQuickRecord.vue');
  assert.ok(page.includes('teamApi.selectOptionsPublic()'), '快录页对阵名走公开口径');
  const box = read('components/admin/quick/QrBoxScore.vue');
  assert.ok(box.includes('teamApi.getPublic('), '记分表两队信息走公开口径');
  const detail = read('views/admin/GameDetail.js');
  assert.ok(detail.includes('ae.getPublic(Z)') && detail.includes('ae.getPublic(s)'), '比赛详情两队信息走公开口径');
});

// ── 五语 locale 同构 ───────────────────────────────────────

test('i18n：五语 admin.quickRecord 键同构；新键在册；zh-CN 临时加人文案无「私有」；en 无汉字', () => {
  const langs = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'];
  const flat = (obj, prefix = '') =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' ? flat(v, prefix + k + '.') : [prefix + k]
    );
  const base = flat(readLocale('zh-CN').admin.quickRecord).sort();
  for (const lang of langs) {
    assert.deepEqual(flat(readLocale(lang).admin.quickRecord).sort(), base,
      `${lang} admin.quickRecord 键与 zh-CN 不同构`);
  }
  // 新键在册（页面/浮层实际消费）
  const zh = readLocale('zh-CN').admin.quickRecord;
  for (const key of [
    'setup.numbersPlaceholder',
    'subAddBtn', 'subAddHint', 'subAddNumberLabel', 'subAddNameLabel', 'subAddSubmit',
    'subAddCreating', 'subAddInvalid', 'subAddForbiddenTitle', 'subAddForbiddenDesc', 'subAddFailed',
    'subAddWaitAtBat'
  ]) {
    const [group, leaf] = key.includes('.') ? key.split('.') : [null, key];
    const value = group ? zh[group]?.[leaf] : zh[leaf];
    assert.ok(value != null && value !== '', `zh-CN 缺少新键 ${key}`);
  }
  // zh-CN 术语守卫：临时加人文案一律「私人」，不得用「私有」
  const subAddTexts = Object.entries(zh)
    .filter(([k]) => k.startsWith('subAdd'))
    .map(([, v]) => String(v))
    .join('');
  assert.ok(!subAddTexts.includes('私有'), 'zh-CN 临时加人文案不得使用「私有」');
  // en 无汉字（全子树）
  const en = readLocale('en').admin.quickRecord;
  for (const key of flat(en)) {
    const value = key.split('.').reduce((o, k) => o[k], en);
    assert.ok(!/[\u4e00-\u9fff]/.test(String(value)), `en admin.quickRecord.${key} 含汉字`);
  }
});
