// 用户行为埋点功能目录单测
// 运行：node --test tests/featureCatalog.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURES,
  ROUTE_FEATURES,
  ACTIONS,
  resolveTrackedPage,
  getFeatureName,
  getFeatureGroup,
  getActionName,
  hasAction,
  buildPagePath
} from '../src/domain/analytics/featureCatalog.js';

test('目录内所有路由都指向已登记功能，且 channel 合法', () => {
  for (const [routeName, featureKey] of Object.entries(ROUTE_FEATURES)) {
    const feature = FEATURES[featureKey];
    assert.ok(feature, `未登记功能: ${featureKey} (来自 ${routeName})`);
    assert.ok(['portal', 'member'].includes(feature.channel), `非法 channel: ${featureKey}`);
  }
});

test('动作 key 唯一、格式合法且所属功能存在', () => {
  const keys = Object.keys(ACTIONS);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.length >= 12);
  for (const [key, def] of Object.entries(ACTIONS)) {
    assert.match(key, /^[a-z][a-z0-9_]*(\.[a-z0-9_]+){1,3}$/);
    assert.ok(FEATURES[def.featureKey], `动作 ${key} 的功能未登记`);
    assert.ok(def.name);
  }
});

test('resolveTrackedPage：门户公开页 → portal，路径模板由 matched 拼接', () => {
  const page = resolveTrackedPage({
    name: 'PortalHome',
    matched: [{ path: '/:tenantCode' }, { path: '' }]
  });
  assert.deepEqual(page, {
    pageKey: 'PortalHome',
    featureKey: 'portal_home',
    channel: 'portal',
    pagePath: '/:tenantCode'
  });
});

test('resolveTrackedPage：会员功能页与快速记录归 member', () => {
  const me = resolveTrackedPage({
    name: 'PortalClubhouse',
    matched: [{ path: '/:tenantCode' }, { path: '' }, { path: 'me' }]
  });
  assert.equal(me.featureKey, 'clubhouse');
  assert.equal(me.channel, 'member');
  assert.equal(me.pagePath, '/:tenantCode/me');

  const quick = resolveTrackedPage({
    name: 'AdminLiveGameQuickRecord',
    meta: { feature: 'quick_record' },
    matched: [
      { path: '/:tenantCode' },
      { path: 'admin' },
      { path: 'events/:eventId/games/:gameId/quick' }
    ]
  });
  assert.equal(quick.featureKey, 'quick_record');
  assert.equal(quick.channel, 'member');
  assert.equal(quick.pagePath, '/:tenantCode/admin/events/:eventId/games/:gameId/quick');
});

test('resolveTrackedPage：meta.feature 可作为 route name 未登记时的兜底', () => {
  const page = resolveTrackedPage({ name: 'SomeFutureQuickRoute', meta: { feature: 'quick_record' }, matched: [] });
  assert.equal(page.featureKey, 'quick_record');
  assert.equal(page.pageKey, 'SomeFutureQuickRoute');
});

test('resolveTrackedPage：未登记路由不采集（含普通管理端页面与 404）', () => {
  assert.equal(resolveTrackedPage({ name: 'AdminUsers', matched: [] }), null);
  assert.equal(resolveTrackedPage({ name: 'AdminDashboard', matched: [] }), null);
  assert.equal(resolveTrackedPage({ name: 'NotFound', matched: [] }), null);
  assert.equal(resolveTrackedPage({ name: 'AdminGameDetail', meta: { quickRecordAccess: true }, matched: [] }), null);
  assert.equal(resolveTrackedPage(null), null);
  assert.equal(resolveTrackedPage({ matched: [] }), null);
});

test('buildPagePath：保留参数占位、去多余斜杠', () => {
  assert.equal(
    buildPagePath([{ path: '/:tenantCode' }, { path: 'players/:id/clubhouse' }]),
    '/:tenantCode/players/:id/clubhouse'
  );
  assert.equal(buildPagePath([{ path: '/' }]), '/');
  assert.equal(buildPagePath(null), '/');
});

test('名称回退：未知 key 原样返回', () => {
  assert.equal(getFeatureName('clubhouse'), '我的主场');
  assert.equal(getFeatureName('unknown_x'), 'unknown_x');
  assert.equal(getFeatureGroup('clubhouse'), '个人功能');
  assert.equal(getFeatureGroup('unknown_x'), '其他');
  assert.equal(getActionName('clubhouse.share_open'), '打开分享面板');
  assert.equal(getActionName('x.y'), 'x.y');
  assert.equal(hasAction('clubhouse.share_open'), true);
  assert.equal(hasAction('x.y'), false);
});
