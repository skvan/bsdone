// 实时录入「应用阵容模板」支持上一场比赛模板（Issue #215）：页面接线 + i18n + util 导出静态校验
// 运行：node --test tests/liveGameLineupBoardLastGameTemplate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const readJson = (rel) => JSON.parse(read(rel));

const board = read('../src/views/admin/LiveGameLineupBoard.vue');
const util = read('../src/utils/lastGameLineupTemplate.js');
const locales = Object.fromEntries(
  ['zh-CN', 'zh-TW', 'en'].map((l) => [l, readJson(`../src/locales/${l}.json`)])
);
const NEW_KEYS = [
  'templateSource',
  'templateSourceTeam',
  'templateSourceLastGame',
  'templateLastGameInfo',
  'templateLastGameNone',
  'templateLastGameLoadFailed',
];

test('弹窗含模板来源单选（队伍模板 / 上一场比赛）文案 key', () => {
  assert.match(board, /el-radio-group[^>]*v-model="templateDialog\.source"/);
  for (const key of ['templateSource', 'templateSourceTeam', 'templateSourceLastGame']) {
    assert.ok(board.includes(`lt('liveGame.lineup.${key}')`), `弹窗缺少 ${key}`);
  }
});

test('接入上一场数据：调用 myTeamOfficialGames / getLiveSnapshot 并复用纯函数', () => {
  assert.match(board, /gameApi\.myTeamOfficialGames\(/);
  assert.match(board, /gameApi\.getLiveSnapshot\(/);
  assert.match(
    board,
    /import\s*\{[^}]*pickFinalGamesForTeam[^}]*\}\s*from\s*'\.\.\/\.\.\/utils\/lastGameLineupTemplate'/
  );
  assert.match(
    board,
    /import\s*\{[^}]*templateFromLastGameSnapshot[^}]*\}\s*from\s*'\.\.\/\.\.\/utils\/lastGameLineupTemplate'/
  );
  assert.match(board, /pickFinalGamesForTeam\(/);
  assert.match(board, /templateFromLastGameSnapshot\(/);
  assert.ok(board.includes('loadLastGameTemplate'), '缺少上一场加载函数');
  assert.ok(board.includes("source: 'team'"), '弹窗状态应带 source');
});

test('applyTemplate 区分 source，共用确认/名单池过滤/落板流程', () => {
  const start = board.indexOf('async function applyTemplate()');
  assert.ok(start >= 0, '找不到 applyTemplate');
  const end = board.indexOf('\n}\n', start);
  assert.ok(end > start, 'applyTemplate 函数边界异常');
  const body = board.slice(start, end);
  assert.ok(body.includes("source === 'lastGame'"), 'applyTemplate 未区分上一场来源');
  assert.ok(body.includes('dlg.lastGame.template'), '上一场来源应取已加载的 template');
  assert.ok(body.includes('lineupTemplateApi.get('), '队伍模板来源仍应拉取模板详情');
  assert.ok(body.includes('ElMessageBox.confirm('), '应保留二次确认');
  assert.ok(body.includes('filterTemplateByPool('), '应继续走名单池过滤');
  assert.ok(body.includes('boardOf(team).applyTemplate('), '应复用阵容板 applyTemplate');
  assert.ok(board.includes('templateApplyDisabled'), '应用按钮应按来源禁用');
});

test('三份 locale 均补齐 6 个新 key，且占位符一致', () => {
  for (const [locale, messages] of Object.entries(locales)) {
    const lineup = messages?.liveGame?.lineup ?? {};
    for (const key of NEW_KEYS) {
      assert.equal(typeof lineup[key], 'string', `${locale} 缺少 liveGame.lineup.${key}`);
      assert.ok(lineup[key].trim().length > 0, `${locale} 的 liveGame.lineup.${key} 为空`);
    }
    const info = lineup.templateLastGameInfo;
    assert.ok(info.includes('{date}'), `${locale} 的 templateLastGameInfo 缺少 {date}`);
    assert.ok(info.includes('{opponent}'), `${locale} 的 templateLastGameInfo 缺少 {opponent}`);
  }
  assert.ok(
    board.includes("lt('liveGame.lineup.templateLastGameInfo'"),
    '弹窗未使用 templateLastGameInfo'
  );
  assert.ok(board.includes("lt('liveGame.lineup.templateLastGameNone')"));
  assert.ok(board.includes("lt('liveGame.lineup.templateLastGameLoadFailed')"));
});

test('utils/lastGameLineupTemplate.js 导出两个纯函数', () => {
  assert.match(util, /export\s+function\s+pickFinalGamesForTeam\s*\(/);
  assert.match(util, /export\s+function\s+templateFromLastGameSnapshot\s*\(/);
});
