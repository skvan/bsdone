// 微信注册/登录前端接线守卫（Issue #848）
// 运行：在 bsball-frontend 目录执行 node --test tests/wechatAuthWiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('request.js：isPublicPath 放行 /auth/wechat（公开端点不携带 Authorization）', () => {
  const src = read('../src/api/request.js');
  assert.ok(src.includes('/\\/auth\\/wechat'), 'isPublicPath 应包含 /auth/wechat 正则');
});

test('router：注册顶层 /wechat/callback 路由且 tenantRoute 将 wechat 列为保留字', () => {
  const router = read('../src/router/index.js');
  assert.ok(router.includes("path: '/wechat/callback'"));
  assert.ok(router.includes("name: 'WechatCallback'"));
  const tenantRoute = read('../src/utils/tenantRoute.js');
  assert.ok(/'wechat'/.test(tenantRoute.slice(tenantRoute.indexOf('RESERVED_CODES'), tenantRoute.indexOf(');', tenantRoute.indexOf('RESERVED_CODES')))));
});

test('account.js：wechatBind 显式租户时带租户头与该租户 token（不回落到其他租户）', () => {
  const src = read('../src/api/account.js');
  assert.ok(src.includes("import { getTenantToken } from './tokenStorage'"));
  assert.ok(src.includes("'X-Tenant-Code': tenantCode"));
  assert.ok(src.includes('Authorization: token ? `Bearer ${token}` : \'\''));
  for (const ep of [
    '/api/auth/wechat/config',
    '/api/auth/wechat/authorize',
    '/api/auth/wechat/login',
    '/api/auth/wechat/register',
    '/api/account/wechat/bind/authorize',
    '/api/account/wechat/bind',
    '/api/account/wechat/unbind'
  ]) {
    assert.ok(src.includes(ep), `account.js 缺少 ${ep}`);
  }
});

test('WechatCallback：严格校验 sessionStorage 暂存（缺失或不一致一律拒绝）且绑定失败可返回个人资料', () => {
  const src = read('../src/views/auth/WechatCallback.vue');
  assert.ok(src.includes('if (!stored || stored.state !== state)'));
  assert.ok(src.includes('backToProfile'));
  assert.ok(src.includes('accountApi.wechatBind('));
});

test('登录/注册页与个人资料页已接入微信组件', () => {
  assert.ok(read('../src/views/auth/AccountLogin.js').includes('WechatAuthEntry'));
  assert.ok(read('../src/views/auth/Register.js').includes('WechatAuthEntry'));
  assert.ok(read('../src/views/portal/PortalAccountProfile.js').includes('WechatBindCard'));
});

test('三语 wechatAuth 词条键集合一致', () => {
  const load = (l) => JSON.parse(read(`../src/locales/${l}.json`)).wechatAuth;
  const base = Object.keys(load('zh-CN')).sort();
  assert.ok(base.length > 20);
  for (const l of ['zh-TW', 'en']) {
    assert.deepEqual(Object.keys(load(l)).sort(), base, `${l} wechatAuth 键应与 zh-CN 一致`);
  }
});
