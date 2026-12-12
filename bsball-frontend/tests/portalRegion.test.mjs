// 门户分区态纯函数（Issue #751 P2）：
//   ① 默认值 / 脏值归一（ALL 哨兵、大小写、数组形态的 URL query）
//   ② query 生成（ALL/空 → 不产生字段，既有调用方无感）
//   ③ 序列化 / 反序列化（localStorage 兜底，绝不抛错）
//   ④ 初始选区推导 resolveInitialRegion：URL 优先、缺省回落持久值、脏值回退 ALL
//   ⑤ 「仅大区/省份变化」判定 sameQueryExceptRegion（统计页去重口径，评审 M4）
// 运行：node --test tests/portalRegion.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGION_ALL,
  PORTAL_REGION_CODES,
  normalizeRegionCode,
  normalizeProvinceAdcode,
  regionCodeFromProvinceAdcode,
  buildRegionQuery,
  parseRegionQuery,
  reconcileRegionSelection,
  resolveInitialRegion,
  serializeRegionState,
  parseRegionState,
  sameQueryExceptRegion
} from '../src/utils/portalRegionQuery.js';

test('七大区固定顺序与后端目录一致', () => {
  assert.deepEqual(PORTAL_REGION_CODES, [
    'NORTH',
    'NORTHEAST',
    'EAST',
    'CENTRAL',
    'SOUTH',
    'SOUTHWEST',
    'NORTHWEST'
  ]);
  assert.equal(REGION_ALL, 'ALL');
});

test('normalizeRegionCode：缺省/脏值回退 ALL，大小写不敏感，兼容数组 query', () => {
  assert.equal(normalizeRegionCode(undefined), 'ALL');
  assert.equal(normalizeRegionCode(null), 'ALL');
  assert.equal(normalizeRegionCode(''), 'ALL');
  assert.equal(normalizeRegionCode('   '), 'ALL');
  assert.equal(normalizeRegionCode('south'), 'SOUTH');
  assert.equal(normalizeRegionCode(' East '), 'EAST');
  assert.equal(normalizeRegionCode(['CENTRAL']), 'CENTRAL');
  assert.equal(normalizeRegionCode(['']), 'ALL');
  assert.equal(normalizeRegionCode('UNKNOWN'), 'ALL');
  assert.equal(normalizeRegionCode('ALL'), REGION_ALL);
});

test('buildRegionQuery：ALL/空 → 无字段（后端缺省即不过滤）', () => {
  assert.deepEqual(buildRegionQuery('ALL', ''), {});
  assert.deepEqual(buildRegionQuery(undefined, undefined), {});
  assert.deepEqual(buildRegionQuery('', null), {});
  assert.deepEqual(buildRegionQuery('bogus', '44000'), {});
});

test('buildRegionQuery：大区 / 省份 / 冲突口径（省份优先）', () => {
  assert.deepEqual(buildRegionQuery('SOUTH', ''), { region: 'SOUTH' });
  assert.deepEqual(buildRegionQuery('ALL', '440000'), { provinceAdcode: '440000' });
  assert.deepEqual(buildRegionQuery('SOUTH', '440000'), { region: 'SOUTH', provinceAdcode: '440000' });
  // 冲突（华北 + 广东）→ 以省份为准，只带 provinceAdcode（后端两者同时给出会 400）
  assert.deepEqual(buildRegionQuery('NORTH', '440000'), { provinceAdcode: '440000' });
  // 非法省份被丢弃，不影响大区
  assert.deepEqual(buildRegionQuery('SOUTH', '71'), { region: 'SOUTH' });
});

test('provinceAdcode 映射：31 省按地理归属，台湾→ALL（全区）、港澳→SOUTH（华南），九段线不纳入', () => {
  assert.equal(regionCodeFromProvinceAdcode('110000'), 'NORTH');
  assert.equal(regionCodeFromProvinceAdcode('310000'), 'EAST');
  assert.equal(regionCodeFromProvinceAdcode('440000'), 'SOUTH');
  assert.equal(regionCodeFromProvinceAdcode('510000'), 'SOUTHWEST');
  assert.equal(regionCodeFromProvinceAdcode('620000'), 'NORTHWEST');
  assert.equal(regionCodeFromProvinceAdcode('710000'), 'ALL'); // 台湾：可选取，归属全区（不能单独筛出）
  assert.equal(regionCodeFromProvinceAdcode('810000'), 'SOUTH'); // 香港：可选取，归华南
  assert.equal(regionCodeFromProvinceAdcode('820000'), 'SOUTH'); // 澳门：可选取，归华南
  assert.equal(regionCodeFromProvinceAdcode('100000_JD'), ''); // 九段线
  // 港澳台不参与省份下钻：不得作为 provinceAdcode 合法化（防 URL 带出后端不认的省份参数）
  assert.equal(normalizeProvinceAdcode('440000'), '440000');
  assert.equal(normalizeProvinceAdcode('44000'), '');
  assert.equal(normalizeProvinceAdcode('710000'), '');
  assert.equal(normalizeProvinceAdcode('810000'), '');
  assert.equal(normalizeProvinceAdcode('820000'), '');
});

test('parseRegionQuery：URL 脏值归一 + 冲突以省份为准', () => {
  assert.deepEqual(parseRegionQuery({}), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(parseRegionQuery(null), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(parseRegionQuery({ region: 'south' }), { region: 'SOUTH', provinceAdcode: '' });
  assert.deepEqual(parseRegionQuery({ region: ['EAST'] }), { region: 'EAST', provinceAdcode: '' });
  assert.deepEqual(parseRegionQuery({ region: 'NORTH', provinceAdcode: '440000' }), {
    region: 'SOUTH',
    provinceAdcode: '440000'
  });
  assert.deepEqual(parseRegionQuery({ provinceAdcode: ['510000'] }), {
    region: 'SOUTHWEST',
    provinceAdcode: '510000'
  });
});

test('序列化 / 反序列化：roundtrip 与坏值兜底', () => {
  const raw = serializeRegionState('SOUTH', '440000');
  assert.equal(raw, '{"region":"SOUTH","provinceAdcode":"440000"}');
  assert.deepEqual(parseRegionState(raw), { region: 'SOUTH', provinceAdcode: '440000' });
  assert.deepEqual(parseRegionState(null), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(parseRegionState(''), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(parseRegionState('not-json'), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(parseRegionState('{"region":"bogus"}'), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(parseRegionState(serializeRegionState('ALL', '')), { region: 'ALL', provinceAdcode: '' });
});

test('resolveInitialRegion：URL 有合法 region 时优先，URL 缺省用 stored，非法值回退 ALL', () => {
  // Welcome 入口的默认值（持久化）：华南
  const stored = serializeRegionState('SOUTH', '');

  // 1) URL 显式给出合法大区 → 以 URL 为准（即使持久值是华南）
  assert.deepEqual(resolveInitialRegion({ region: 'east' }, stored), { region: 'EAST', provinceAdcode: '' });

  // 2) URL 带省份 → 省份优先并反推所属大区
  assert.deepEqual(resolveInitialRegion({ provinceAdcode: '440000' }, stored), {
    region: 'SOUTH',
    provinceAdcode: '440000'
  });

  // 3) URL 完全没有大区参数 → 回落持久值（分区页 Welcome 入口）
  assert.deepEqual(resolveInitialRegion({}, stored), { region: 'SOUTH', provinceAdcode: '' });
  assert.deepEqual(resolveInitialRegion(undefined, stored), { region: 'SOUTH', provinceAdcode: '' });
  // stored 也接受选区对象形态
  assert.deepEqual(resolveInitialRegion({ tab: 'x' }, { region: 'CENTRAL' }), {
    region: 'CENTRAL',
    provinceAdcode: ''
  });

  // 4) URL 为非法值 → 归一为 ALL，不静默套用持久值（避免「以为清掉了其实还在筛」）
  assert.deepEqual(resolveInitialRegion({ region: 'BOGUS' }, stored), { region: 'ALL', provinceAdcode: '' });

  // 5) 没有持久值 → 全区
  assert.deepEqual(resolveInitialRegion({}, null), { region: 'ALL', provinceAdcode: '' });
  assert.deepEqual(resolveInitialRegion(null, undefined), { region: 'ALL', provinceAdcode: '' });
});

test('sameQueryExceptRegion：仅大区/省份变化才算「仅大区切换」（M4 去重口径）', () => {
  // 1) 仅 region 变 → true（Scope bar 写入，统计页应早退）
  assert.equal(sameQueryExceptRegion({ region: 'SOUTH', tab: 'batting' }, { region: 'EAST', tab: 'batting' }), true);
  // 清除大区（有 → 无）同样属于「仅大区变化」
  assert.equal(sameQueryExceptRegion({ region: 'SOUTH', tab: 'batting' }, { tab: 'batting' }), true);

  // 2) 仅 provinceAdcode 变（省份下钻 / 回全省）→ true
  assert.equal(
    sameQueryExceptRegion({ region: 'SOUTH', provinceAdcode: '440000' }, { region: 'SOUTH', provinceAdcode: '' }),
    true
  );
  assert.equal(
    sameQueryExceptRegion({ region: 'SOUTH' }, { region: 'SOUTH', provinceAdcode: '440000' }),
    true
  );

  // 3) 年份同时变 → false（不只是大区变化，不能吞掉这次重取）
  assert.equal(sameQueryExceptRegion({ region: 'SOUTH', years: '2024' }, { region: 'EAST', years: '2025' }), false);

  // 4) 数组型 query：数组按 join(',') 语义比较；纯数字列表乱序视为相同
  assert.equal(
    sameQueryExceptRegion({ region: ['SOUTH'], years: ['2024', '2025'] }, { region: 'EAST', years: '2025,2024' }),
    true
  );
  assert.equal(sameQueryExceptRegion({ region: ['SOUTH'] }, { region: ['EAST'] }), true);
  assert.equal(
    sameQueryExceptRegion({ region: 'SOUTH', years: '2024,2025' }, { region: 'EAST', years: '2024,2026' }),
    false
  );

  // 5) 无 region：两侧都没有大区参数且其余一致 → true
  assert.equal(sameQueryExceptRegion({ tab: 'standings' }, { tab: 'standings' }), true);
  assert.equal(sameQueryExceptRegion({}, {}), true);
  assert.equal(sameQueryExceptRegion(null, undefined), true);

  // 6) 其余参数增删（翻页/换 tab）→ false，不能被当作「仅大区变化」吞掉
  assert.equal(sameQueryExceptRegion({ tab: 'batting' }, { tab: 'batting', page: '2' }), false);
  assert.equal(sameQueryExceptRegion({ tab: 'batting' }, { tab: 'standings' }), false);

  // 7) 键顺序不影响判定
  assert.equal(
    sameQueryExceptRegion({ region: 'SOUTH', tab: 'x', page: '1' }, { page: '1', tab: 'x', region: 'EAST' }),
    true
  );
});

test('reconcileRegionSelection：切换大区清掉跨区省份，同区保留，ALL 不动省份', () => {
  // 已下钻广东（SOUTH），点华东 → 省份清空并落到 EAST（修复「切换大区无反应」）
  assert.deepEqual(reconcileRegionSelection('EAST', '440000'), { region: 'EAST', provinceAdcode: '' });
  // 点本区（华南）→ 保留省份
  assert.deepEqual(reconcileRegionSelection('SOUTH', '440000'), { region: 'SOUTH', provinceAdcode: '440000' });
  // 点全区 → 不擅自清省份（由调用方显式清，保持既有行为）
  assert.deepEqual(reconcileRegionSelection('ALL', '440000'), { region: 'ALL', provinceAdcode: '440000' });
  // 无省份 / 脏省份 → 归一后返回
  assert.deepEqual(reconcileRegionSelection('northwest', ''), { region: 'NORTHWEST', provinceAdcode: '' });
  assert.deepEqual(reconcileRegionSelection('EAST', '44000'), { region: 'EAST', provinceAdcode: '' });
});
