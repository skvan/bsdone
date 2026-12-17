// 【契约反转记录】2026-12-11 任务 #38：原「门户下线个人主页入口」需求已反转——
// 账号绑定 + MY TEAM 上线后，门户入口恢复：新增 /:tenantCode/portal-entry 三态入口页，
// 顶部导航与用户下拉恢复「我的主场」，并在具备资格时追加「MY TEAM」。
// 本文件由「入口已下线」旧契约改写为「入口已恢复」新契约（保留 goAfterLogin 语义保真断言）。
// MY TEAM 资格口径（拍板，不得放宽）：（roleCodes 含 team_manager 或 teamIds 非空）且 features 含 quick_record。
// 运行：cd bsball-frontend && node --test tests/portalClubhouseEntryOff.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hasMyTeamAccess } from '../src/utils/myTeamAccess.js';
import { isSafeRedirect } from '../src/utils/tenantRoute.js';

function read(rel) {
  return fs.readFileSync(new URL('../src/' + rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
}
function readLocale(lang) {
  return JSON.parse(fs.readFileSync(new URL(`../src/locales/${lang}.json`, import.meta.url), 'utf8'));
}

test('入口已恢复：PortalLayout 顶部导航与下拉渲染我的主场，MY TEAM 受资格闸门', () => {
  const src = read('components/portal/PortalLayout.js');
  assert.ok(src.includes("import { useMyTeamAccess } from '../../composables/useMyTeamAccess'"), '缺少资格 composable 接线');
  assert.ok(src.includes('const{eligible:mtEligible,refresh:mtRefresh}=useMyTeamAccess()'), '缺少资格解构');
  assert.ok(src.includes('e&&mtRefresh()'), '登录后未触发 /auth/me 刷新资格字段');
  assert.ok(src.includes('portal.myTeam.nav.myClubhouse'), '缺少「我的主场」导航文案键');
  assert.ok(src.includes('portal.myTeam.nav.myTeam'), '缺少「MY TEAM」导航文案键');
  // 主导航：我的主场仅登录可见；MY TEAM 须登录且具资格
  assert.ok(src.includes('Fe.value?(m(),N(r,{\n        key:0,to:t(l)("me")'), '主导航「我的主场」未按登录态渲染');
  assert.ok(src.includes('Fe.value&&mtEligible.value?(m(),N(r,{\n        key:1,to:t(l)("my-team")'), '主导航 MY TEAM 未受登录+资格双闸门');
  // 下拉：MY TEAM 项受资格闸门
  assert.ok(src.includes('mtEligible.value?(m(),N(V,{'), '下拉 MY TEAM 未受资格闸门');
});

test('登录分流保真：goAfterLogin 显式 redirect 优先，默认仍跳门户首页；白名单放宽为 isSafeRedirect', () => {
  const src = read('views/auth/AccountLogin.js');
  const start = src.indexOf('async function goAfterLogin(){');
  assert.ok(start >= 0, '找不到 goAfterLogin');
  const end = src.indexOf('\n    }', start);
  assert.ok(end > start, 'goAfterLogin 代码段不完整');
  const body = src.slice(start, end);
  assert.ok(!body.includes('getPlayerProfile'), '登录不应探测球员档案');
  assert.ok(body.includes('ne.value') && body.includes('push(ne.value)'), '显式 redirect 回跳被破坏');
  assert.ok(body.includes('`/${v.value}/`'), '默认未跳门户首页');
  // 白名单：由只认 /claim/ 放宽为 isSafeRedirect（仍排除 /admin）
  assert.ok(src.includes("import { resolveTenantCodeFromRoute as Je, isSafeRedirect } from '../../utils/tenantRoute'"), '未导入 isSafeRedirect');
  assert.ok(src.includes('return isSafeRedirect(r)?r:""'), 'redirect 白名单未走 isSafeRedirect');
  // isSafeRedirect 行为：入口页/门户路径放行，管理端与异常页拒绝
  assert.equal(isSafeRedirect('/bs-ball/portal-entry'), true);
  assert.equal(isSafeRedirect('/bs-ball/me'), true);
  assert.equal(isSafeRedirect('/bs-ball/admin/users'), false);
  assert.equal(isSafeRedirect('/admin/login'), false);
  assert.equal(isSafeRedirect('/404'), false);
  assert.equal(isSafeRedirect('/service-unavailable'), false);
  assert.equal(isSafeRedirect(''), false);
});

test('入口路由已建：portal-entry 在门户外壳内；me 路由/组件/API 保留', () => {
  const router = read('router/index.js');
  assert.ok(router.includes("import PortalEntry from '../views/portal/PortalEntry.vue'"), 'PortalEntry 未接线');
  assert.ok(router.includes("{ path: 'portal-entry', name: 'PortalEntry', component: PortalEntry, meta: { titleKey: 'portal.entry.title' } }"), 'portal-entry 路由定义不符');
  assert.ok(router.includes("import PortalClubhouse from '../views/portal/PortalClubhouse.vue'"), 'PortalClubhouse 组件被误删');
  assert.ok(/path:\s*'me'[^\n]*name:\s*'PortalClubhouse'/.test(router), '/<tenantCode>/me 路由被误删');
  assert.ok(fs.existsSync(new URL('../src/views/portal/PortalClubhouse.vue', import.meta.url)), 'PortalClubhouse.vue 被误删');
  assert.ok(fs.existsSync(new URL('../src/api/clubhouse.js', import.meta.url)), 'clubhouse API 被误删');
});

test('入口页三态契约：未登入分流／有资格选择页／无资格导 /me', () => {
  const src = read('views/portal/PortalEntry.vue');
  // 会话权威：/auth/me（旧会话 localStorage 可能缺 roleCodes/teamIds/features）；
  // 响应为包装形状 data={user:{...}}（对齐真实后端 AuthService，与 App.vue 消费口径一致）
  assert.ok(src.includes('authApi.me()') && src.includes('const user = res.data?.user ?? res.data;'), '未以 /auth/me 为会话权威（缺包装形状解包）');
  assert.ok(src.includes('auth.setUser(user, tenantCode.value)'), '会话未存解包后的 user');
  assert.ok(src.includes("import { hasMyTeamAccess } from '../../utils/myTeamAccess'"), '资格判断未走唯一实现');
  // 无资格：直接导我的主场
  assert.ok(src.includes("if (!hasMyTeamAccess(user))") && src.includes("router.replace(portalPath('me'))"), '无资格未导往 /me');
  // 未登入：免登入→region；登入→AccountLogin 带 redirect 回本页
  assert.ok(src.includes("router.push(portalPath('region'))"), '免登入未落 region');
  assert.ok(src.includes("name: 'PortalAccountLogin'") && src.includes('query: { redirect: route.fullPath }'), '登入未带 redirect 回入口页');
  // 有资格：MY TEAM／我的主场选择＋先逛逛门户
  assert.ok(src.includes("router.push(portalPath('my-team'))"), '缺少 MY TEAM 入口');
  assert.ok(src.includes("router.push(portalPath('me'))"), '缺少我的主场入口');
  assert.ok(src.includes("router.push(portalPath(''))") && src.includes('portal.entry.browsePortal'), '缺少「先逛逛门户」次要连结');
});

test('未关联球员档案：不弹警告，直接返回大区选择页（PortalRegionSelect）', () => {
  const src = read('views/portal/PortalClubhouse.vue');
  const start = src.indexOf('async function goUnclaimed()');
  assert.ok(start >= 0, '找不到 goUnclaimed');
  const end = src.indexOf('\n}', start);
  assert.ok(end > start, 'goUnclaimed 代码段不完整');
  const body = src.slice(start, end);
  assert.ok(!body.includes('ElMessage'), '未关联仍弹提示（应完全静默）');
  assert.ok(!body.includes('toast.unclaimed'), '仍在引用已移除的未关联警告文案');
  assert.ok(body.includes("name: 'PortalRegionSelect'"), '未关联未跳转大区选择页');
  assert.ok(!body.includes('PortalHome'), '未关联仍返回门户首页');
});

test('Welcome「进入门户」改软导航：goPortal 用 router.push 落 PortalEntry，无 location.href 硬跳', () => {
  const src = read('views/portal/Welcome.vue');
  const start = src.indexOf('function goPortal()');
  assert.ok(start >= 0, '找不到 goPortal');
  const body = src.slice(start, src.indexOf('\n', start));
  assert.ok(body.includes("router.push({ name: 'PortalEntry'"), 'goPortal 未按命名路由软导航');
  assert.ok(!body.includes('location.href'), 'goPortal 仍硬跳整页重载');
});

test('MY TEAM 资格口径（行为）：球队绑定 AND quick_record，缺一不可', () => {
  // team_manager + quick_record → 有资格
  assert.equal(hasMyTeamAccess({ roleCodes: ['team_manager'], teamIds: [], features: ['quick_record'] }), true);
  // teamIds 非空 + quick_record → 有资格
  assert.equal(hasMyTeamAccess({ roleCodes: [], teamIds: [7], features: ['quick_record'] }), true);
  // 纯 quick_record 但无任何球队绑定 → 无资格（后端读取仍 403，不得放行入口）
  assert.equal(hasMyTeamAccess({ roleCodes: ['user'], teamIds: [], features: ['quick_record'] }), false);
  // 有球队绑定但无 quick_record → 无资格
  assert.equal(hasMyTeamAccess({ roleCodes: ['team_manager'], teamIds: [7], features: [] }), false);
  // 缺字段/空值防御
  assert.equal(hasMyTeamAccess({}), false);
  assert.equal(hasMyTeamAccess(null), false);
  assert.equal(hasMyTeamAccess({ roleCodes: null, teamIds: 'x', features: 'quick_record' }), false);
});

test('管理端功能授权：Users 页接线对话框，API 走 list/replace 契约', () => {
  const api = read('api/userFeature.js');
  assert.ok(api.includes('/api/sys/user-feature/list?userId='), '缺少 GET list 端点');
  assert.ok(api.includes("put('/api/sys/user-feature/replace', { userId, featureKeys })"), '缺少 PUT replace 端点');
  assert.ok(api.includes("export const FEATURE_KEY_QUICK_RECORD = 'quick_record'"), '缺少 quick_record 常量');
  const users = read('views/admin/Users.js');
  assert.ok(users.includes("import UserFeatureGrantDialog from '../../components/admin/UserFeatureGrantDialog.vue'"), 'Users 页未接线对话框');
  assert.ok(users.includes('功能授权'), 'Users 页缺少功能授权按钮文案');
  assert.ok(users.includes('(L.user?.superAdmin===!0||L.user?.tenantAdmin===!0)'), '功能授权未按超管/租管闸门');
  const dialog = read('components/admin/UserFeatureGrantDialog.vue');
  assert.ok(dialog.includes('userFeatureApi.list(props.user.id)'), '对话框未加载既有授权');
  assert.ok(dialog.includes('userFeatureApi.replace(props.user.id, featureKeys)'), '对话框未整体替换保存');
  assert.ok(dialog.includes('FEATURE_KEY_QUICK_RECORD'), '对话框未消费 quick_record 常量');
});

test('i18n 五语齐全：portal.entry.* 与 portal.myTeam.nav.*；en 不得混入中文', () => {
  const entryKeys = ['title', 'lead', 'guestBrowse', 'guestBrowseDesc', 'login', 'loginDesc',
    'chooseTitle', 'chooseLead', 'myTeamDesc', 'myClubhouseDesc', 'browsePortal', 'loading'];
  for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
    const locale = readLocale(lang);
    assert.ok(locale.portal?.entry, `${lang} 缺少 portal.entry`);
    for (const key of entryKeys) {
      assert.equal(typeof locale.portal.entry[key], 'string', `${lang} 缺少 portal.entry.${key}`);
      assert.ok(locale.portal.entry[key].length > 0, `${lang} portal.entry.${key} 为空`);
    }
    assert.ok(locale.portal.entry.chooseTitle.includes('{name}'), `${lang} chooseTitle 缺少 {name} 插值`);
    assert.equal(typeof locale.portal.myTeam?.nav?.myTeam, 'string', `${lang} 缺少 portal.myTeam.nav.myTeam`);
    assert.equal(typeof locale.portal.myTeam?.nav?.myClubhouse, 'string', `${lang} 缺少 portal.myTeam.nav.myClubhouse`);
  }
  const en = readLocale('en');
  assert.ok(!/[\u4e00-\u9fff]/.test(JSON.stringify(en.portal)), 'en portal 区块混入中文');
});