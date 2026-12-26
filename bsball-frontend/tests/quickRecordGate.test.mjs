// 任务 #40：快速记录入口闸门契约（2026-12-11 拍板，不得自行放宽或收紧）
// 口径：hasPerm('business:game:saveResult') || (features.includes('quick_record') && teamIds.length > 0)
// teamIds 非空为 Leader 裁定：后端 quick_record OR 守卫只作用写入通道，读取仍走 team/league 维度，
// 纯 quick_record 无球队绑定账号可写不可读，前端不得让其看到按钮/进入页面。
// 运行：cd bsball-frontend && node --test tests/quickRecordGate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hasQuickRecordGate } from '../src/utils/quickRecordGate.js';

function read(rel) {
  return fs.readFileSync(new URL('../src/' + rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
}

const noPerm = () => false;
const saveResultPerm = (code) => code === 'business:game:saveResult';

test('闸门行为：saveResult 权限直通（无论 feature/球队绑定）', () => {
  assert.equal(hasQuickRecordGate({}, saveResultPerm), true);
  assert.equal(hasQuickRecordGate(null, saveResultPerm), true);
  assert.equal(hasQuickRecordGate({ features: [], teamIds: [] }, saveResultPerm), true);
});

test('闸门行为：team_manager + quick_record + teamIds 非空 → 放行（主目标 persona）', () => {
  const user = { roleCodes: ['team_manager'], teamIds: [12], features: ['quick_record'] };
  assert.equal(hasQuickRecordGate(user, noPerm), true);
});

test('闸门行为：有球队绑定但无 quick_record feature → 拒绝', () => {
  const user = { roleCodes: ['team_manager'], teamIds: [12], features: [] };
  assert.equal(hasQuickRecordGate(user, noPerm), false);
});

test('闸门行为：纯 quick_record 但 teamIds 空 → 拒绝（可写不可读，不得看到按钮）', () => {
  const user = { roleCodes: ['user'], teamIds: [], features: ['quick_record'] };
  assert.equal(hasQuickRecordGate(user, noPerm), false);
  // roleCodes 含 team_manager 但 teamIds 空同样拒绝（闸门口径只看 teamIds，与 MY TEAM 入口口径不同）
  assert.equal(hasQuickRecordGate({ roleCodes: ['team_manager'], teamIds: [], features: ['quick_record'] }, noPerm), false);
});

test('闸门行为：缺字段/非数组防御', () => {
  assert.equal(hasQuickRecordGate(null, noPerm), false);
  assert.equal(hasQuickRecordGate(undefined, noPerm), false);
  assert.equal(hasQuickRecordGate({}, noPerm), false);
  assert.equal(hasQuickRecordGate({ features: 'quick_record', teamIds: 'x' }, noPerm), false);
  assert.equal(hasQuickRecordGate({ features: ['quick_record'], teamIds: null }, noPerm), false);
  // hasPerm 缺席时仅走 feature 分支
  assert.equal(hasQuickRecordGate({ features: ['quick_record'], teamIds: [7] }, undefined), true);
});

test('Games.js：列表快速记录按钮（key:8）改走共用闸门，不再仅看 saveResult', () => {
  const src = read('views/admin/Games.js');
  assert.ok(src.includes("import { hasQuickRecordGate } from '../../utils/quickRecordGate'"), 'Games.js 未导入共用闸门');
  assert.ok(src.includes("import { useAuthStore } from '../../stores/auth'"), 'Games.js 未导入 auth store');
  assert.ok(src.includes('qrGate=M(()=>hasQuickRecordGate(qrAuth.user,ie))'), 'Games.js 卡片组件未建闸门 computed');
  assert.ok(
    src.includes('(K.status==="live"||K.status==="scheduled")&&Y(qrGate)?(a(),V(he,{\n              key:8,link:"",type:"warning",onClick:ne=>$.$emit("quickRecord",K)'),
    '快速记录按钮（key:8）显示条件未走 qrGate'
  );
  // 其余按钮（继续录入/数据补录等）仍维持 saveResult 权限口径，不被本次改动波及
  assert.ok(src.includes('K.status==="live"&&Y(ie)("business:game:saveResult")'), '继续录入按钮权限口径被误改');
});

test('LiveGame.js：顶栏快速记录切换按钮改走共用闸门（保留 finalReviewMode 守卫）', () => {
  const src = read('views/admin/LiveGame.js');
  assert.ok(src.includes("import { hasQuickRecordGate } from '../../utils/quickRecordGate'"), 'LiveGame.js 未导入共用闸门');
  assert.ok(src.includes('const qrAuth=useAuthStore(),canQuickRecord=$(()=>hasQuickRecordGate(qrAuth.user,Ns));'), 'LiveGame.js 未建闸门 computed');
  assert.ok(
    src.includes('c(canQuickRecord)&&!finalReviewMode?(h(),Oe(s,{\n          key:"quick-record"'),
    'quick-record 按钮显示条件未走 canQuickRecord'
  );
  // goQuickRecord 跳转目标不变
  assert.ok(src.includes('name:"AdminLiveGameQuickRecord"'), 'goQuickRecord 跳转目标被误改');
});

test('router：AdminLiveGameQuickRecord 路由带 meta.feature = quick_record', () => {
  const src = read('router/index.js');
  assert.ok(
    src.includes("{ path: 'events/:eventId/games/:gameId/quick', name: 'AdminLiveGameQuickRecord', component: () => import('../views/admin/LiveGameQuickRecord.vue'), meta: { feature: 'quick_record' } }"),
    'quick 路由缺少 meta.feature 登记'
  );
});

test('guards：既有 needAuth 流程尊重 meta.feature，quick_record 走共用闸门且首次导航不豁免', () => {
  const src = read('router/guards.js');
  assert.ok(src.includes("import { hasQuickRecordGate } from '../utils/quickRecordGate'"), 'guards 未导入共用闸门');
  assert.ok(src.includes('const requiredFeature = to.meta?.feature;'), 'guards 未读 meta.feature');
  assert.ok(src.includes("requiredFeature === 'quick_record'\n          ? hasQuickRecordGate(current, (code) => auth.hasPerm(code))"), 'quick_record 未走拍板口径');
  assert.ok(src.includes('features.includes(requiredFeature)'), '其余 feature 键未按 features 包含判定');
  // 闸门位于 canAccess 之前（不受首次导航豁免影响）
  const featureAt = src.indexOf('const requiredFeature = to.meta?.feature;');
  const canAccessAt = src.indexOf('!auth.canAccess(to.path)');
  assert.ok(featureAt >= 0 && canAccessAt > featureAt, 'feature 闸门须先于 canAccess 判定');
  // M-1：quick_record feature 闸门通过后置标志，跳过后续 canAccess 菜单复核（无 admin events 菜单的球队负责人主路径可达）
  assert.ok(src.includes('let quickRecordGatePassed = false;'), 'M-1 缺少 quick_record 闸门通过标志');
  assert.ok(
    src.includes('!quickRecordGatePassed && !auth.canAccess(to.path)'),
    'M-1 quick_record 闸门通过后未跳过 canAccess 菜单复核'
  );
});

test('M-1 路由：AdminGameDetail 带 meta.quickRecordAccess（无 meta.feature），guards 免 admin events 菜单放行', () => {
  const router = read('router/index.js');
  const line = router.split('\n').find((l) => l.includes("name: 'AdminGameDetail'"));
  assert.ok(line, '缺少 AdminGameDetail 路由');
  assert.ok(line.includes('meta: { quickRecordAccess: true }'), 'AdminGameDetail 缺少 quickRecordAccess 标记');
  assert.ok(!line.includes('feature'), 'AdminGameDetail 不得加 meta.feature（避免误伤仅 events 菜单管理员）');
  const guards = read('router/guards.js');
  assert.ok(guards.includes('to.meta?.quickRecordAccess === true'), 'guards 未识别 quickRecordAccess 路由标记');
  assert.ok(
    guards.includes('quickRecordGatePassed = hasQuickRecordGate(auth.user, (code) => auth.hasPerm(code));'),
    'quickRecordAccess 路由未按 hasQuickRecordGate 放行'
  );
});

test('legacy-meta：快速记录页标题已登记（简体中文）', () => {
  const src = read('router/legacy-meta.js');
  assert.ok(src.includes('AdminLiveGameQuickRecord: "快速记录"'), 'legacy-meta 缺少快速记录页标题');
});