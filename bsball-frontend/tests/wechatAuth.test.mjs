import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  WECHAT_PENDING_KEY,
  isWechatInApp,
  isMobileBrowser,
  buildWechatPending,
  saveWechatPending,
  readWechatPending,
  clearWechatPending,
  resolveWechatScene,
  resolvePostAuthPath,
  resolveLoginTenantCode,
  loadWxLogin
} from '../src/utils/wechatAuth.js';

function fakeSessionStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
}

beforeEach(() => {
  globalThis.sessionStorage = fakeSessionStorage();
});

test('isWechatInApp / isMobileBrowser：UA 判定', () => {
  assert.equal(isWechatInApp('Mozilla/5.0 MicroMessenger/8.0.50'), true);
  assert.equal(isWechatInApp('Mozilla/5.0 Chrome/120'), false);
  assert.equal(isWechatInApp(null), false);
  assert.equal(isMobileBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148'), true);
  assert.equal(isMobileBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);
});

test('buildWechatPending：拒绝不安全 redirect（如 /admin），保留合法站内路径', () => {
  const unsafe = buildWechatPending({ scene: 'mp', state: 's1', redirect: '/bs-ball/admin/users', tenantCode: 'bs-ball' });
  assert.equal(unsafe.redirect, null);
  assert.equal(unsafe.purpose, 'login');
  assert.equal(unsafe.mode, 'login');
  const ok = buildWechatPending({ scene: 'web', state: 's2', purpose: 'bind', mode: 'login', redirect: '/bs-ball/me', tenantCode: 'bs-ball' });
  assert.equal(ok.redirect, '/bs-ball/me');
  assert.equal(ok.purpose, 'bind');
  assert.equal(ok.tenantCode, 'bs-ball');
  const def = buildWechatPending({ scene: 'mp', state: 's3' });
  assert.equal(def.tenantCode, 'bs-ball');
});

test('saveWechatPending / readWechatPending / clearWechatPending：存取与非法数据兜底', () => {
  const pending = saveWechatPending({ scene: 'web', state: 'st-1', purpose: 'login', tenantCode: 'bs-ball' });
  assert.equal(pending.state, 'st-1');
  assert.equal(readWechatPending().state, 'st-1');
  globalThis.sessionStorage.setItem(WECHAT_PENDING_KEY, '{bad json');
  assert.equal(readWechatPending(), null);
  globalThis.sessionStorage.setItem(WECHAT_PENDING_KEY, JSON.stringify({ scene: 'mp' }));
  assert.equal(readWechatPending(), null);
  saveWechatPending(pending);
  clearWechatPending();
  assert.equal(readWechatPending(), null);
});

test('resolveWechatScene：优先取 state 匹配的暂存场景，否则按 UA 推断', () => {
  const pending = { scene: 'mp', state: 'st-1' };
  assert.equal(resolveWechatScene({ pending, queryState: 'st-1', userAgent: 'Chrome' }), 'mp');
  assert.equal(resolveWechatScene({ pending, queryState: 'other', userAgent: 'MicroMessenger' }), 'mp');
  assert.equal(resolveWechatScene({ pending: null, queryState: 'st-1', userAgent: 'MicroMessenger/8' }), 'mp');
  assert.equal(resolveWechatScene({ pending: null, queryState: 'st-1', userAgent: 'Chrome/120' }), 'web');
});

test('resolvePostAuthPath：安全 redirect 优先，其次 defaultPath，最后回租户首页', () => {
  assert.equal(resolvePostAuthPath({ tenantCode: 'bs-ball', redirect: '/bs-ball/me' }), '/bs-ball/me');
  assert.equal(resolvePostAuthPath({ tenantCode: 'bs-ball', redirect: '/admin/users' }), '/bs-ball/');
  assert.equal(
    resolvePostAuthPath({ tenantCode: 't1', redirect: null, defaultPath: '/t1/account/profile' }),
    '/t1/account/profile'
  );
  assert.equal(resolvePostAuthPath({ tenantCode: 't1', redirect: null, defaultPath: '/admin/x' }), '/t1/');
  assert.equal(resolvePostAuthPath({ tenantCode: '', redirect: null }), '/bs-ball/');
});

test('resolveLoginTenantCode：用户 tenantCode / tenants 匹配 / 暂存租户 / 默认', () => {
  assert.equal(resolveLoginTenantCode({ tenantCode: 't2' }, null), 't2');
  assert.equal(resolveLoginTenantCode({ tenantId: 3, tenants: [{ id: 1, code: 'a' }, { id: 3, code: 'c' }] }, null), 'c');
  assert.equal(resolveLoginTenantCode({}, { tenantCode: 't3' }), 't3');
  assert.equal(resolveLoginTenantCode(null, null), 'bs-ball');
});

test('loadWxLogin：脚本加载超时后拒绝并允许后续重试', async () => {
  let appended = 0;
  globalThis.window = {};
  globalThis.document = {
    createElement: () => ({}),
    head: {
      appendChild: () => {
        appended += 1;
      }
    }
  };
  try {
    await assert.rejects(() => loadWxLogin(20), /timeout/i);
    assert.equal(appended, 1);
    // 超时后 loader 重置：再次调用应重新插入脚本（而非永远复用失败 Promise）
    await assert.rejects(() => loadWxLogin(20), /timeout/i);
    assert.equal(appended, 2);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
