// 用户行为埋点核心逻辑单测（会话/队列/停留计时/bfcache）
// 运行：node --test tests/analyticsTracker.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTrackCore,
  SESSION_IDLE_MS,
  MAX_DURATION_MS,
  MAX_BATCH,
  SESSION_STORAGE_KEY
} from '../src/domain/analytics/trackCore.js';

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    dump: () => Object.fromEntries(map)
  };
}

function makeCore(overrides = {}) {
  const sent = [];
  const store = overrides.storage || makeStorage();
  const ctx = { t: overrides.startAt != null ? overrides.startAt : 1000000, seq: 0 };
  const core = createTrackCore({
    storage: store,
    now: () => ctx.t,
    newId: () => `sid-${++ctx.seq}-abcdef`,
    send: (events) => {
      sent.push(events);
    },
    getAction: (k) => k === 'clubhouse.share_open'
  });
  return { core, sent, ctx, store };
}

const pageHome = { pageKey: 'PortalHome', featureKey: 'portal_home', channel: 'portal', pagePath: '/:tenantCode' };
const pageStats = { pageKey: 'PortalStats', featureKey: 'stats', channel: 'portal', pagePath: '/:tenantCode/stats' };

test('page_view 进入产生事件，会话内 refPageKey 衔接', () => {
  const { core, sent, ctx } = makeCore();
  core.onPageEnter(pageHome);
  assert.equal(sent.length, 0, '未 flush 前不发请求');
  core.flush();
  assert.equal(sent.length, 1);
  const first = sent[0][0];
  assert.equal(first.type, 'page_view');
  assert.equal(first.pageKey, 'PortalHome');
  assert.equal(first.featureKey, 'portal_home');
  assert.equal(first.channel, 'portal');
  assert.ok(first.sessionId.length >= 8);
  assert.equal(first.refPageKey, null);

  ctx.t += 5000;
  core.onPageEnter(pageStats);
  core.flush();
  const batch = sent[1];
  assert.deepEqual(batch.map((e) => e.type), ['page_leave', 'page_view']);
  assert.equal(batch[0].pageKey, 'PortalHome');
  assert.equal(batch[0].durationMs, 5000);
  assert.equal(batch[1].pageKey, 'PortalStats');
  assert.equal(batch[1].refPageKey, 'PortalHome');
  assert.equal(batch[1].sessionId, first.sessionId);
});

test('空闲超过 30 分钟轮换会话并重置 refPageKey', () => {
  const { core, sent, ctx } = makeCore();
  core.onPageEnter(pageHome);
  core.flush();
  const sid1 = sent[0][0].sessionId;

  ctx.t += SESSION_IDLE_MS + 1;
  core.onPageEnter(pageStats);
  core.flush();
  const batch = sent[1];
  const pv = batch.find((e) => e.type === 'page_view');
  assert.notEqual(pv.sessionId, sid1);
  assert.equal(pv.refPageKey, null);
  const leave = batch.find((e) => e.type === 'page_leave');
  assert.equal(leave.sessionId, sid1);
});

test('队列达到阈值立即冲刷，单批不超过 MAX_BATCH', () => {
  const { core, sent } = makeCore();
  core.onPageEnter(pageHome);
  for (let i = 0; i < 24; i++) {
    assert.equal(core.trackAction('clubhouse.share_open'), true);
  }
  core.flush();
  const all = sent.flat();
  assert.equal(all.length, 25);
  assert.ok(sent.length >= 2);
  assert.ok(sent.every((b) => b.length <= MAX_BATCH));
  assert.equal(all.filter((e) => e.type === 'action').length, 24);
});

test('未进入页面或未登记动作不产生 action 事件', () => {
  const { core, sent } = makeCore();
  assert.equal(core.trackAction('clubhouse.share_open'), false);
  core.onPageEnter(pageHome);
  core.flush();
  assert.equal(sent.length, 1);
  assert.equal(core.trackAction('unknown.action'), false);
  core.flush();
  assert.equal(sent.length, 1);
  assert.equal(core.trackAction('clubhouse.share_open'), true);
  core.flush();
  const act = sent[1][0];
  assert.equal(act.type, 'action');
  assert.equal(act.actionKey, 'clubhouse.share_open');
  assert.equal(act.pageKey, 'PortalHome');
});

test('隐藏暂停计时、可见继续累计；单页停留封顶 30 分钟', () => {
  const { core, sent, ctx } = makeCore();
  core.onPageEnter(pageHome);
  ctx.t += 5000;
  core.onHidden();
  ctx.t += 600000;
  core.onVisible();
  ctx.t += 3000;
  core.onPageEnter(pageStats);
  core.flush();
  const leave = sent.flat().find((e) => e.type === 'page_leave');
  assert.equal(leave.durationMs, 8000);

  const c2 = makeCore();
  c2.core.onPageEnter(pageHome);
  c2.ctx.t += MAX_DURATION_MS + 60000;
  c2.core.onPageEnter(pageStats);
  c2.core.flush();
  assert.equal(c2.sent.flat().find((e) => e.type === 'page_leave').durationMs, MAX_DURATION_MS);
});

test('pagehide 发送离开；bfcache 恢复不重发 page_view，下一次离开补发', () => {
  const { core, sent, ctx } = makeCore();
  core.onPageEnter(pageHome);
  ctx.t += 4000;
  core.onPageHide();
  let events = sent.flat();
  assert.deepEqual(events.map((e) => e.type), ['page_view', 'page_leave']);
  assert.equal(events[1].durationMs, 4000);

  sent.length = 0;
  core.onPageShowPersisted();
  ctx.t += 1500;
  core.onPageEnter(null);
  core.flush();
  events = sent.flat();
  assert.deepEqual(events.map((e) => e.type), ['page_leave']);
  assert.equal(events[0].durationMs, 1500);
});

test('进入未跟踪页面结束当前页（产生 page_leave 且不再记录 action）', () => {
  const { core, sent } = makeCore();
  core.onPageEnter(pageHome);
  core.onPageEnter(null);
  core.flush();
  assert.deepEqual(sent.flat().map((e) => e.type), ['page_view', 'page_leave']);
  assert.equal(core.trackAction('clubhouse.share_open'), false);
});

test('会话持久化到 storage，同窗口内新实例恢复会话与 lastPageKey', () => {
  const store = makeStorage();
  const a = makeCore({ storage: store, startAt: 2000000 });
  a.core.onPageEnter(pageHome);
  a.core.flush();
  const sidA = a.sent[0][0].sessionId;
  const saved = JSON.parse(store.dump()[SESSION_STORAGE_KEY]);
  assert.equal(saved.sid, sidA);
  assert.equal(saved.lastPageKey, 'PortalHome');

  const b = makeCore({ storage: store, startAt: 2000000 + 1000 });
  b.core.onPageEnter(pageStats);
  b.core.flush();
  const pv = b.sent[0].find((e) => e.type === 'page_view');
  assert.equal(pv.sessionId, sidA);
  assert.equal(pv.refPageKey, 'PortalHome');
});

test('storage 中会话过期或损坏时新建会话', () => {
  const expired = makeStorage({
    [SESSION_STORAGE_KEY]: JSON.stringify({ sid: 'sid-old-123456', lastActiveAt: 1000, lastPageKey: 'PortalHome' })
  });
  const a = makeCore({ storage: expired, startAt: 1000 + SESSION_IDLE_MS + 100 });
  a.core.onPageEnter(pageHome);
  a.core.flush();
  assert.notEqual(a.sent[0][0].sessionId, 'sid-old-123456');

  const broken = makeStorage({ [SESSION_STORAGE_KEY]: '{oops' });
  const b = makeCore({ storage: broken, startAt: 5000 });
  b.core.onPageEnter(pageHome);
  b.core.flush();
  assert.equal(b.sent[0][0].type, 'page_view');
});
