import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEventHonorsShareMeta,
  buildEventHonorsShareUrl
} from '../src/composables/useEventHonorsShare.js';

function fakeRouter(base = '/bs-ball/') {
  return {
    resolve({ params, query }) {
      const q = query && query.from ? `?from=${query.from}` : '';
      return { href: `${base}${params.tenantCode}/events/${params.eventId}/honors${q}` };
    }
  };
}

beforeEach(() => {
  globalThis.location = { origin: 'https://www.bsdone.com' };
});

test('buildEventHonorsShareUrl：含 base、赛事 ID 与 from 来源', () => {
  const router = fakeRouter();
  assert.equal(
    buildEventHonorsShareUrl(router, 18, 'share', 'team1'),
    'https://www.bsdone.com/bs-ball/team1/events/18/honors?from=share'
  );
  assert.equal(
    buildEventHonorsShareUrl(router, 18, 'poster', 'team1'),
    'https://www.bsdone.com/bs-ball/team1/events/18/honors?from=poster'
  );
});

test('buildEventHonorsShareMeta：标题含赛事名，desc 含 MVP/最佳投手与平台', () => {
  const meta = buildEventHonorsShareMeta({
    eventName: '2026 城市棒球联赛',
    awards: [
      { awardType: 'MVP', position: '', player: { playerId: 1, playerName: '陈伟' } },
      { awardType: 'BEST_PITCHER', position: '', player: { playerId: 2, playerName: '林峰' } },
      { awardType: 'GOLD_GLOVE', position: 'C', player: { playerId: 3, playerName: '陈昊' } }
    ]
  });
  assert.equal(meta.title, '2026 城市棒球联赛 · 赛事荣誉');
  assert.equal(meta.desc, 'MVP 陈伟 · 最佳投手 林峰 · BSD棒垒球数据平台');
  assert.equal(meta.imgUrl, 'https://www.bsdone.com/static/logo/logo2.png');
});

test('buildEventHonorsShareMeta：无 MVP 时仅平台名，缺赛事名返回 null', () => {
  const meta = buildEventHonorsShareMeta({ eventName: '春季赛', awards: [] }, { origin: 'https://x.test' });
  assert.equal(meta.title, '春季赛 · 赛事荣誉');
  assert.equal(meta.desc, 'BSD棒垒球数据平台');
  assert.equal(meta.imgUrl, 'https://x.test/static/logo/logo2.png');
  assert.equal(buildEventHonorsShareMeta(null), null);
  assert.equal(buildEventHonorsShareMeta({ eventName: '' }), null);
});
