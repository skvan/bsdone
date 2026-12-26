import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  initWechatShare,
  updateShareData,
  isWechatBrowser,
  stripWechatTrackingParams,
  buildSignatureUrlCandidates
} from '../src/utils/wechatJssdk.js';

const META = {
  title: '张三 | 打击率 .350',
  desc: '雄鹰队 · 春季联赛 · BSD棒垒球数据平台',
  link: 'https://www.bsdone.com/bs-ball/team1/players/9?from=share',
  imgUrl: 'https://www.bsdone.com/files/a.png'
};

function setPage(href) {
  globalThis.window = { location: { href } };
}

// opts.failConfig：true 全部失败；传函数时按第几次 config（从 1 起）决定该次是否失败
function fakeWx(opts = {}) {
  const calls = { config: null, configs: [], configCount: 0, app: [], timeline: [] };
  const wx = {
    config(configOpts) {
      calls.config = configOpts;
      calls.configs.push(configOpts);
      calls.configCount += 1;
      const shouldFail = typeof opts.failConfig === 'function'
        ? opts.failConfig(calls.configCount)
        : opts.failConfig;
      queueMicrotask(() => {
        if (shouldFail) {
          if (wx.__errorCb) wx.__errorCb(new Error('invalid signature'));
        } else if (wx.__readyCb) {
          wx.__readyCb();
        }
      });
    },
    ready(cb) { wx.__readyCb = cb; },
    error(cb) { wx.__errorCb = cb; },
    updateAppMessageShareData(data) { calls.app.push(data); },
    updateTimelineShareData(data) { calls.timeline.push(data); }
  };
  return { wx, calls };
}

function deps(overrides = {}) {
  return {
    isWechat: () => true,
    loadScript: () => Promise.resolve(),
    fetchConfig: async () => ({}),
    getWx: () => undefined,
    warn: () => {},
    ...overrides
  };
}

beforeEach(() => {
  delete globalThis.window;
  delete globalThis.navigator;
});

test('isWechatBrowser：UA 判定（显式参数与 navigator）', () => {
  assert.equal(isWechatBrowser('Mozilla/5.0 MicroMessenger/8.0.0'), true);
  assert.equal(isWechatBrowser('Mozilla/5.0 Chrome/120'), false);
  globalThis.navigator = { userAgent: 'MicroMessenger/8.0' };
  assert.equal(isWechatBrowser(), true);
});

test('非微信环境：不加载脚本、不请求签名', async () => {
  let loaded = 0;
  let fetched = 0;
  await initWechatShare(META, deps({
    isWechat: () => false,
    loadScript: () => { loaded += 1; return Promise.resolve(); },
    fetchConfig: async () => { fetched += 1; return {}; }
  }));
  assert.equal(loaded, 0);
  assert.equal(fetched, 0);
});

test('meta 缺 title/link：提前返回', async () => {
  let loaded = 0;
  await initWechatShare({ title: '' }, deps({ loadScript: () => { loaded += 1; return Promise.resolve(); } }));
  assert.equal(loaded, 0);
});

test('脚本加载失败：静默（warn 一次），不请求签名', async () => {
  const warned = [];
  let fetched = 0;
  await initWechatShare(META, deps({
    loadScript: () => Promise.reject(new Error('load failed')),
    fetchConfig: async () => { fetched += 1; return {}; },
    warn: (e) => warned.push(e)
  }));
  assert.equal(warned.length, 1);
  assert.equal(fetched, 0);
});

test('签名接口失败：静默，不调 wx.config', async () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/900?from=share');
  const warned = [];
  const { wx, calls } = fakeWx();
  await initWechatShare(META, deps({
    fetchConfig: () => Promise.reject(new Error('api down')),
    getWx: () => wx,
    warn: (e) => warned.push(e)
  }));
  assert.equal(warned.length, 1);
  assert.equal(calls.configCount, 0);
  assert.equal(calls.app.length, 0);
});

test('wx.config 失败：静默，不注册分享数据、不记为已配置', async () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/901?from=share');
  const warned = [];
  const { wx, calls } = fakeWx({ failConfig: true });
  await initWechatShare(META, deps({
    fetchConfig: async () => ({ appId: 'wx-app', timestamp: 1700000000, nonceStr: 'n', signature: 's' }),
    getWx: () => wx,
    warn: (e) => warned.push(e)
  }));
  assert.equal(warned.length, 1);
  assert.equal(calls.configCount, 1);
  assert.equal(calls.app.length, 0);
  // 失败未写入活动 URL：updateShareData 必须 no-op
  updateShareData(META, { getWx: () => wx, warn: () => {} });
  assert.equal(calls.app.length, 0);
});

test('happy path：config 参数正确、分享数据注册、url 去掉 # 片段', async () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/902?from=share#section');
  const { wx, calls } = fakeWx();
  let fetchedUrl = '';
  await initWechatShare(META, deps({
    fetchConfig: async (url) => { fetchedUrl = url; return { appId: 'wx-app', timestamp: 1700000000, nonceStr: 'n', signature: 's' }; },
    getWx: () => wx
  }));
  assert.equal(fetchedUrl, 'https://www.bsdone.com/bs-ball/team1/players/902?from=share');
  assert.equal(calls.config.appId, 'wx-app');
  assert.deepEqual(calls.config.jsApiList, ['updateAppMessageShareData', 'updateTimelineShareData']);
  assert.deepEqual(calls.app[0], { title: META.title, desc: META.desc, link: META.link, imgUrl: META.imgUrl });
  // 朋友圈卡片不支持 desc：描述并入标题（Issue #343 补充）
  assert.deepEqual(calls.timeline[0], {
    title: `${META.title} · ${META.desc}`, link: META.link, imgUrl: META.imgUrl
  });
});

test('朋友圈分享：desc 为空时标题保持原值，会话仍携带空 desc', async () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/906?from=share');
  const { wx, calls } = fakeWx();
  await initWechatShare({ ...META, desc: '' }, deps({
    fetchConfig: async () => ({ appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' }),
    getWx: () => wx
  }));
  assert.deepEqual(calls.app[0], { title: META.title, desc: '', link: META.link, imgUrl: META.imgUrl });
  assert.deepEqual(calls.timeline[0], { title: META.title, link: META.link, imgUrl: META.imgUrl });
});

test('updateShareData：已配置页面更新成功（不再请求签名）', async () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/903?from=share');
  const { wx, calls } = fakeWx();
  let fetchCount = 0;
  await initWechatShare(META, deps({
    fetchConfig: async () => { fetchCount += 1; return { appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' }; },
    getWx: () => wx
  }));
  assert.equal(fetchCount, 1);
  assert.equal(calls.app.length, 1);
  updateShareData({ ...META, title: '张三 | 打击率 .350 · 12HR' }, { getWx: () => wx, warn: () => {} });
  assert.equal(fetchCount, 1);
  assert.equal(calls.configCount, 1);
  assert.equal(calls.app.length, 2);
  assert.equal(calls.app[1].title, '张三 | 打击率 .350 · 12HR');
});

test('updateShareData：未配置页面 no-op', () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/904?from=share');
  const { wx, calls } = fakeWx();
  updateShareData(META, { getWx: () => wx, warn: () => {} });
  assert.equal(calls.app.length, 0);
});

test('同 URL 二次 init：不重复签名、不重复 wx.config', async () => {
  setPage('https://www.bsdone.com/bs-ball/team1/players/905?from=share');
  const { wx, calls } = fakeWx();
  let fetchCount = 0;
  const initDeps = deps({
    fetchConfig: async () => { fetchCount += 1; return { appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' }; },
    getWx: () => wx
  });
  await initWechatShare(META, initDeps);
  await initWechatShare({ ...META, title: '张三 | 打击率 .350 · 2H' }, initDeps);
  assert.equal(fetchCount, 1);
  assert.equal(calls.configCount, 1);
  assert.equal(calls.app.length, 2);
  assert.deepEqual(calls.timeline[1], {
    title: `张三 | 打击率 .350 · 2H · ${META.desc}`, link: META.link, imgUrl: META.imgUrl
  });
});

test('stripWechatTrackingParams：剔除微信追踪参数并保留业务 from=share', () => {
  assert.equal(
    stripWechatTrackingParams('https://test.bsdone.com/bs-ball/bs-ball/players/74/clubhouse?from=share&gameMode=BASEBALL&from=singlemessage&isappinstalled=0'),
    'https://test.bsdone.com/bs-ball/bs-ball/players/74/clubhouse?gameMode=BASEBALL&from=share'
  );
  assert.equal(
    stripWechatTrackingParams('https://test.bsdone.com/p?a=1&from=groupmessage&isappinstalled=0'),
    'https://test.bsdone.com/p?a=1'
  );
  assert.equal(stripWechatTrackingParams('https://test.bsdone.com/p?from=share'), 'https://test.bsdone.com/p?from=share');
  assert.equal(stripWechatTrackingParams(''), '');
  assert.equal(stripWechatTrackingParams(null), null);
});

test('buildSignatureUrlCandidates：iOS 先锁定/入口 URL，其他平台先当前 URL，并附带剔除追踪参数候选', () => {
  const locked = 'https://x.test/a?from=share';
  const entry = 'https://x.test/entry?from=share';
  const current = 'https://x.test/b?from=share&isappinstalled=0';
  assert.deepEqual(buildSignatureUrlCandidates({ current, entry, locked, isIOS: true }), [
    locked,
    entry,
    current,
    'https://x.test/b?from=share'
  ]);
  assert.deepEqual(buildSignatureUrlCandidates({ current, entry, isIOS: false }), [
    current,
    'https://x.test/b?from=share',
    entry
  ]);
  assert.deepEqual(buildSignatureUrlCandidates({ current: entry, entry, isIOS: true }), [entry]);
  assert.deepEqual(buildSignatureUrlCandidates({}), []);
});

test('initWechatShare：首个候选 wx.config 失败时换下一候选重试成功', async () => {
  const entry = 'https://www.bsdone.com/bs-ball/team1/players/920?from=share';
  const current = 'https://www.bsdone.com/bs-ball/team1/players/920?from=share&from=singlemessage';
  const { wx, calls } = fakeWx({ failConfig: (count) => count === 1 });
  const fetched = [];
  const warned = [];
  await initWechatShare(META, deps({
    fetchConfig: async (url) => {
      fetched.push(url);
      return { appId: 'a', timestamp: 1, nonceStr: 'n', signature: `sig-${fetched.length}` };
    },
    getWx: () => wx,
    currentUrl: () => current,
    entryUrl: () => entry,
    lockedUrl: () => entry,
    isIOS: () => true,
    warn: (e) => warned.push(e)
  }));
  assert.deepEqual(fetched, [entry, current]);
  assert.equal(calls.configs.length, 2);
  assert.equal(calls.configs[1].signature, 'sig-2');
  assert.equal(warned.length, 0);
  assert.deepEqual(calls.app[0], { title: META.title, desc: META.desc, link: META.link, imgUrl: META.imgUrl });
});

test('initWechatShare：候选全部失败只 warn 一次且不注册分享数据', async () => {
  const url = 'https://www.bsdone.com/bs-ball/team1/players/921?from=share';
  const { wx, calls } = fakeWx({ failConfig: true });
  const warned = [];
  await initWechatShare(META, deps({
    fetchConfig: async () => ({ appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' }),
    getWx: () => wx,
    currentUrl: () => url,
    entryUrl: () => url,
    isIOS: () => false,
    warn: (e) => warned.push(e)
  }));
  assert.equal(calls.configCount, 1);
  assert.equal(warned.length, 1);
  assert.equal(calls.app.length, 0);
});

test('updateShareData：iOS 按入口 URL 配置后当前 URL 不同仍可更新分享数据', async () => {
  const entry = 'https://www.bsdone.com/bs-ball/team1/players/922?from=share';
  const current = 'https://www.bsdone.com/bs-ball/team1/players/922?from=share&from=singlemessage';
  const { wx, calls } = fakeWx();
  const shareDeps = deps({
    fetchConfig: async () => ({ appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' }),
    getWx: () => wx,
    currentUrl: () => current,
    entryUrl: () => entry,
    lockedUrl: () => entry,
    isIOS: () => true
  });
  await initWechatShare(META, shareDeps);
  assert.equal(calls.app.length, 1);
  updateShareData({ ...META, title: '张三 | 打击率 .350 · 12HR' }, shareDeps);
  assert.equal(calls.app.length, 2);
  assert.equal(calls.app[1].title, '张三 | 打击率 .350 · 12HR');
});

test('initWechatShare：iOS 路由切换后沿用锁定 URL 签名，不重复签名且刷新分享数据', async () => {
  const locked = 'https://www.bsdone.com/bs-ball/team1/players/923?from=share';
  let current = locked;
  const { wx, calls } = fakeWx();
  let fetchCount = 0;
  const shareDeps = deps({
    fetchConfig: async () => {
      fetchCount += 1;
      return { appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' };
    },
    getWx: () => wx,
    currentUrl: () => current,
    entryUrl: () => locked,
    lockedUrl: () => locked,
    isIOS: () => true
  });
  await initWechatShare(META, shareDeps);
  assert.equal(fetchCount, 1);
  assert.equal(calls.configCount, 1);
  current = 'https://www.bsdone.com/bs-ball/team1/players/924?from=share';
  await initWechatShare({ ...META, link: current, title: '李四' }, shareDeps);
  assert.equal(fetchCount, 1);
  assert.equal(calls.configCount, 1);
  assert.equal(calls.app.length, 2);
  assert.equal(calls.app[1].title, '李四');
});

test('剔除追踪参数候选成功后：updateShareData 生效且二次 init 不重复配置', async () => {
  const current = 'https://www.bsdone.com/bs-ball/team1/players/925?from=share&from=singlemessage&isappinstalled=0';
  const stripped = 'https://www.bsdone.com/bs-ball/team1/players/925?from=share';
  const { wx, calls } = fakeWx({ failConfig: (count) => count === 1 });
  const fetched = [];
  const shareDeps = deps({
    fetchConfig: async (url) => {
      fetched.push(url);
      return { appId: 'a', timestamp: 1, nonceStr: 'n', signature: 's' };
    },
    getWx: () => wx,
    currentUrl: () => current,
    entryUrl: () => current,
    lockedUrl: () => current,
    isIOS: () => false
  });
  await initWechatShare(META, shareDeps);
  assert.deepEqual(fetched, [current, stripped]);
  assert.equal(calls.configCount, 2);
  assert.equal(calls.app.length, 1);
  updateShareData({ ...META, title: '张三 | 打击率 .350 · 12HR' }, shareDeps);
  assert.equal(calls.app.length, 2);
  assert.equal(calls.app[1].title, '张三 | 打击率 .350 · 12HR');
  await initWechatShare({ ...META, link: current, title: '张三 | 打击率 .350 · 2H' }, shareDeps);
  assert.equal(fetched.length, 2);
  assert.equal(calls.configCount, 2);
  assert.equal(calls.app.length, 3);
});
