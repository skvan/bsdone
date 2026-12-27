// 静态契约：个人主场 MY PAGE 入口 / 路由 / 页面 / 接口 / 五语词条
// 运行：cd bsball-frontend && node --test tests/portalMyPage.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'];

function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
}
function readLocale(lang) {
  return JSON.parse(read(`locales/${lang}.json`));
}
function getPath(obj, keyPath) {
  return keyPath.split('.').reduce((cur, key) => (cur == null ? undefined : cur[key]), obj);
}
function styleBlocks(src) {
  return [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
}

test('路由：my-page 为门户受保护路由（PortalMyPage / titleKey / requiresPortalAuth）', () => {
  const router = read('router/index.js');
  assert.ok(router.includes("import PortalMyPage from '../views/portal/PortalMyPage.vue';"), '缺少 PortalMyPage import');
  const line = router.split('\n').find((l) => l.includes("path: 'my-page'"));
  assert.ok(line, '缺少 my-page 路由');
  assert.ok(line.includes("name: 'PortalMyPage'"), '路由 name 不符');
  assert.ok(line.includes('component: PortalMyPage'), '路由组件未接线');
  assert.ok(line.includes("titleKey: 'portal.myPage.title'"), '路由 titleKey 不符');
  assert.ok(line.includes('requiresPortalAuth: true'), '路由缺 requiresPortalAuth');
});

test('我的主场入口：顶部操作栏 + 快捷链接（只读公开主页不出现）', () => {
  const src = read('views/portal/PortalClubhouse.vue');
  assert.ok(src.includes('class="my-page-entry"'), '页头操作栏缺少 My Page 入口');
  assert.ok(src.includes("translate('clubhouse.header.myPage')"), '页头入口未走词条');
  assert.ok(src.includes("translate('clubhouse.quickLinks.myPage')"), '快捷链接模块缺少 My Page 入口');
  assert.ok(src.includes('function goMyPage()'), '缺少 goMyPage');
  assert.ok(src.includes("name: 'PortalMyPage'"), 'goMyPage 未跳转 PortalMyPage');
  // readonly 分支（公开只读主页）不得出现入口跳转
  const readonlyBlock = src.slice(src.indexOf('<template v-if="readonly">'), src.indexOf('<template v-else>'));
  assert.ok(readonlyBlock.length > 0, '找不到 readonly 分支');
  assert.ok(!readonlyBlock.includes('goMyPage'), '只读公开主页不应出现 My Page 入口');
  // 非只读页头操作栏在快捷链接之前包含 My Page 入口
  const headerPos = src.indexOf('class="my-page-entry"');
  const quickPos = src.indexOf("translate('clubhouse.quickLinks.myPage')");
  assert.ok(headerPos > 0 && quickPos > headerPos, '入口位置不符');
});

test('MY PAGE 页面：消费 myPageApi，汇总 + 逐场列表 + 编辑弹窗；仅 --bs-* 令牌无硬编码色值', () => {
  const src = read('views/portal/PortalMyPage.vue');
  assert.ok(src.includes("import { myPageApi } from '../../api/clubhouse'"), '未接入 myPageApi');
  assert.ok(src.includes('aggregateMyPageRecords'), '缺少页首汇总');
  assert.ok(src.includes('buildRecordRowSummary'), '缺少逐场摘要');
  assert.ok(src.includes('MyPageRecordDialog'), '缺少新增/编辑弹窗');
  assert.ok(src.includes("data-testid=\"mp-summary\"") && src.includes("data-testid=\"mp-table\""), '缺少汇总/列表锚点');
  assert.ok(src.includes("t('portal.myPage.privateNote')"), '缺少私人记录隔离说明');
  assert.ok(src.includes("name: 'PortalAccountLogin'"), '缺少未登录跳登录处理');
  assert.ok(src.includes("name: 'PortalRegionSelect'"), '缺少未关联球员档案回大区处理');
  for (const block of styleBlocks(src)) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), '样式中不应出现硬编码 hex 色值');
  }
});

test('编辑弹窗：复用打者/投手/守备三组字段，含 PA↔BF 同步与 AB 自动计算', () => {
  const src = read('components/portal/MyPageRecordDialog.vue');
  for (const need of [
    'MY_PAGE_BATTING_FIELDS',
    'MY_PAGE_PITCHING_FIELDS',
    'MY_PAGE_FIELDING_FIELDS',
    'syncPitchPaBf',
    'syncPitchAb',
    'applyDecision',
    'portal.myPage.dialog.gamedayRequired',
    'toPayloadStats'
  ]) {
    assert.ok(src.includes(need), `缺少弹窗接线：${need}`);
  }
  for (const block of styleBlocks(src)) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), '弹窗样式不应出现硬编码 hex 色值');
  }
});

test('API：myPageApi 四个端点为 /api/account/clubhouse/my-page/records', () => {
  const src = read('api/clubhouse.js');
  for (const need of [
    "list: () => get('/api/account/clubhouse/my-page/records')",
    "create: (payload) => post('/api/account/clubhouse/my-page/records', payload)",
    'update: (id, payload) => put(`/api/account/clubhouse/my-page/records/${id}`, payload)',
    'remove: (id) => del(`/api/account/clubhouse/my-page/records/${id}`)'
  ]) {
    assert.ok(src.includes(need), `缺少接口封装：${need}`);
  }
});

test('五语 portal.myPage 词条齐全同构；英文包无汉字', () => {
  const required = [
    'title', 'back', 'checking', 'loadFailed', 'lead', 'privateNote',
    'actions.add', 'actions.edit', 'actions.delete',
    'tabs.batting', 'tabs.pitching', 'tabs.fielding',
    'fields.poa', 'fields.decision',
    'summary.games', 'summary.batting', 'summary.pitching', 'summary.fielding', 'summary.noData',
    'list.title', 'list.desc', 'list.gameday', 'list.opponent', 'list.score', 'list.remark', 'list.actions',
    'empty.title', 'empty.desc',
    'dialog.createTitle', 'dialog.editTitle', 'dialog.gameday', 'dialog.gamedayRequired',
    'dialog.opponent', 'dialog.score', 'dialog.remark', 'dialog.save', 'dialog.cancel',
    'dialog.saved', 'dialog.updated', 'dialog.saveFailed', 'dialog.deleteTitle', 'dialog.deleteConfirm', 'dialog.deleted'
  ];
  for (const lang of LOCALES) {
    const locale = readLocale(lang);
    for (const key of required) {
      const value = getPath(locale, `portal.myPage.${key}`);
      assert.ok(typeof value === 'string' && value.length > 0, `${lang} 缺少 portal.myPage.${key}`);
    }
    assert.equal(getPath(locale, 'portal.myPage.title'), 'MY PAGE', `${lang} title 不符`);
  }
  const en = readLocale('en');
  const offenders = Object.entries(getPath(en, 'portal.myPage') || {})
    .flatMap(([k, v]) => (v && typeof v === 'object' ? Object.entries(v).map(([k2, v2]) => [`${k}.${k2}`, v2]) : [[k, v]]))
    .filter(([, v]) => typeof v === 'string' && /[\u4e00-\u9fff]/.test(v));
  assert.deepEqual(offenders, [], `英文 myPage 词条出现汉字：${JSON.stringify(offenders)}`);
});

test('我的主场页头/快捷链接词条在 zh-CN / zh-TW / en 补齐', () => {
  for (const lang of ['zh-CN', 'zh-TW', 'en']) {
    const locale = readLocale(lang);
    assert.ok(getPath(locale, 'clubhouse.header.myPage'), `${lang} 缺少 clubhouse.header.myPage`);
    assert.ok(getPath(locale, 'clubhouse.quickLinks.myPage'), `${lang} 缺少 clubhouse.quickLinks.myPage`);
  }
});
