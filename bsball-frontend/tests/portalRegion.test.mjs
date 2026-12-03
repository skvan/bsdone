// 门户分区态纯函数（Issue #751 P2）：
//   ① 默认值 / 脏值归一（ALL 哨兵、大小写、数组形态的 URL query）
//   ② query 生成（ALL/空 → 不产生字段，既有调用方无感）
//   ③ 序列化 / 反序列化（localStorage 兜底，绝不抛错）
//   ④ URL 优先于本地默认值（Welcome 入口只读持久值）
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
  serializeRegionState,
  parseRegionState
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

test('provinceAdcode 映射：31 省可映射，港澳台/九段线不纳入', () => {
  assert.equal(regionCodeFromProvinceAdcode('110000'), 'NORTH');
  assert.equal(regionCodeFromProvinceAdcode('310000'), 'EAST');
  assert.equal(regionCodeFromProvinceAdcode('440000'), 'SOUTH');
  assert.equal(regionCodeFromProvinceAdcode('510000'), 'SOUTHWEST');
  assert.equal(regionCodeFromProvinceAdcode('620000'), 'NORTHWEST');
  assert.equal(regionCodeFromProvinceAdcode('710000'), ''); // 台湾
  assert.equal(regionCodeFromProvinceAdcode('810000'), ''); // 香港
  assert.equal(regionCodeFromProvinceAdcode('820000'), ''); // 澳门
  assert.equal(regionCodeFromProvinceAdcode('100000_JD'), ''); // 九段线
  assert.equal(normalizeProvinceAdcode('440000'), '440000');
  assert.equal(normalizeProvinceAdcode('44000'), '');
  assert.equal(normalizeProvinceAdcode('710000'), '');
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

test('URL 优先于本地默认值：URL 有参数时以 URL 为准，无参数才回落持久值', () => {
  // Welcome 入口的默认值（持久化）
  const stored = parseRegionState(serializeRegionState('SOUTH', ''));
  // 运行时真相：直接访问 ?region=EAST
  const fromRoute = parseRegionQuery({ region: 'EAST' });
  const winner = fromRoute.region !== 'ALL' || fromRoute.provinceAdcode ? fromRoute : stored;
  assert.deepEqual(winner, { region: 'EAST', provinceAdcode: '' });

  // 反向：URL 无大区参数时才采用持久值（分区页 hydrateFromStorage 分支）
  const emptyRoute = parseRegionQuery({});
  const fallback = emptyRoute.region !== 'ALL' || emptyRoute.provinceAdcode ? emptyRoute : stored;
  assert.deepEqual(fallback, stored);
});
