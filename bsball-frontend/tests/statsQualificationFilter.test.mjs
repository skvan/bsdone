// 防回归：#763 排行榜「上榜条件」开关接线（API 透传、URL qual=0、行徽标、5 语种）
// 运行：node --test tests/statsQualificationFilter.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const business = read('../src/api/business.js');
const portalStats = read('../src/views/portal/PortalStats.js');
const cascade = read('../src/components/portal/statsEventCascade.js');
const board = read('../src/views/portal/PortalFieldingPositions.vue');

const locales = Object.fromEntries(
  ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'].map((name) => [name, JSON.parse(read(`../src/locales/${name}.json`))])
);
const pick = (obj, path) => path.split('.').reduce((o, key) => (o == null ? undefined : o[key]), obj);

test('API 客户端：仅取消勾选时透传 applyQualification=false（勾选=缺省不传）', () => {
  assert.ok(
    business.includes("if (params?.applyQualification === false) parts.push('applyQualification=false')"),
    'statsQuery 未按 === false 透传 applyQualification'
  );
  assert.ok(
    !business.includes("if (params?.applyQualification) parts.push"),
    '不得在 true 时也透传（勾选应保持与现请求完全一致）'
  );
});

test('PortalStats：开关状态 ref、URL 写入与回填接线齐全', () => {
  assert.ok(portalStats.includes('const zq=n(!0)'), '缺少默认勾选的上榜条件开关状态');
  assert.ok(portalStats.includes('zq.value||(e.qual="0")'), 'ut() 未在取消勾选时写 qual=0');
  assert.ok(portalStats.includes('zq.value=qp!=="0"'), 'ka() 未按 qual=0 回填开关状态');
  assert.ok(
    portalStats.includes('applyQualification:zq.value?void 0:!1'),
    'Ba() 未按开关透传 applyQualification'
  );
  // 位置筛选时 checkbox 置灰 + 提示
  assert.ok(portalStats.includes('disabled:!!ee.value'), '选中位置筛选时未禁用开关');
  assert.ok(portalStats.includes('stats.qualificationDisabledByPosition'), '缺少位置筛选禁用提示文案');
  // 提示文案随开关切换
  assert.ok(portalStats.includes('zq.value?k(ml.value):k(i(o)("stats.qualificationDisabled"))'), '投球榜取消勾选提示缺失');
  assert.ok(portalStats.includes('zq.value?k(fl.value):k(i(o)("stats.qualificationDisabled"))'), '打击榜取消勾选提示缺失');
  // 开关切换重置页码并重载
  assert.ok(/function Jq\(a\)\{[\s\S]*?zq\.value=a,L\.value=1,C\.value=1,E\.value=1/.test(portalStats), '开关切换未重置页码');
});

test('PortalLeadersTable：qualified === false 行显示「未达上榜条件」徽标', () => {
  assert.ok(cascade.includes('a.qualified===!1'), '缺少按行 qualified 判定');
  assert.ok(cascade.includes('class:"leader-qual-badge"'), '缺少未达标行徽标');
  assert.ok(cascade.includes('gt("stats.qualificationNotMet")'), '徽标未使用 i18n 文案');
  assert.ok(cascade.includes('const{ t:gt }=Z()'), 'PortalLeadersTable 未接入 i18n');
});

test('位置守备榜：minOuts 9/0 切换、双向接线、球队 scope 隐藏与徽标', () => {
  assert.ok(
    board.includes("minOuts: props.scope === 'team' || qualifyOn.value ? FIELDING_POSITION_MIN_OUTS : 0"),
    'minOuts 未按 scope/开关切换'
  );
  assert.ok(board.includes("v-if=\"row.qualified === false\""), '位置守备榜缺少未达标行徽标');
  assert.ok(board.includes('qualificationOn: { type: Boolean, default: true }'), '缺少 qualificationOn prop');
  // 双向接线：勾选变化 emit 给父组件，由父级 zq 统一写 URL（跨页签共享状态）
  assert.ok(board.includes("defineEmits(['update:qualificationOn'])"), '子组件缺少 update:qualificationOn 事件');
  assert.ok(portalStats.includes('"onUpdate:qualificationOn":Jq'), '父组件未监听位置守备榜开关事件');
  // 仅球员 scope 显示开关；球队 scope 保持改动前行为（请求恒 minOuts=9）
  assert.ok(board.includes("v-if=\"scope !== 'team'\""), '球队 scope 下未隐藏开关');
  // a11y：三处 checkbox 带稳定 id/name（同一时间只渲染其一，可重名）
  assert.ok(board.includes('id="fp-qualification-toggle"') && board.includes('name="fp-qualification-toggle"'), '位置守备榜开关缺少 id/name');
  assert.ok(portalStats.includes('id:"leader-qualification-toggle",name:"leader-qualification-toggle"'), '球员榜开关缺少 id/name');
});

test('5 语种：开关/未达标提示/位置筛选禁用提示齐全', () => {
  const keys = [
    'stats.qualificationToggleLabel',
    'stats.qualificationDisabled',
    'stats.qualificationNotMet',
    'stats.qualificationDisabledByPosition',
    'stats.fieldingPositionsHintOff',
  ];
  for (const [name, dict] of Object.entries(locales)) {
    for (const key of keys) {
      const value = pick(dict, key);
      assert.ok(typeof value === 'string' && value.length > 0, `${name} 缺少键 ${key}`);
    }
  }
});
