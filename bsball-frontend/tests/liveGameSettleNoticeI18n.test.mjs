// #733：半局定案/换局时的引擎诊断提示不再打扰记录员（仅 console 留痕）
// 运行：node --test tests/liveGameSettleNoticeI18n.test.mjs
//
// 背景：#712/#713 曾把「自责分判定未更新（含后端原始长文）」「逐棒记录不可信、定案跳过」
// 「投手 R/ER 覆写作废」三条诊断用 ElMessage 弹给记录员。换局时连续弹出会打断录入（#733），
// 现已全部改为 console 留痕，并删除对应 5 个 i18n 键。本测试守护「已删除、不再弹」。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const liveGame = read('src/views/admin/LiveGame.js');

test('三组引擎诊断词条已从词典删除（zh-CN / zh-TW / en；ja/ko 本就无该块）', () => {
  for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
    const messages = JSON.parse(read(`src/locales/${locale}.json`));
    assert.ok(messages.liveGame, `${locale} 缺 liveGame 词典块`);
    assert.equal(messages.liveGame.settle, undefined, `${locale} 仍残留 liveGame.settle`);
  }
});

test('LiveGame 不再引用这三组词条，也不再保留弹窗去重器', () => {
  assert.ok(!liveGame.includes('liveGame.settle.'), 'LiveGame 仍引用 liveGame.settle.*');
  for (const fn of ['noticeEarnedRunIssue', 'noticeOverrideInvalidation', 'makeNoticeOnce']) {
    assert.ok(!liveGame.includes(fn), `LiveGame 仍保留 ${fn}`);
  }
  assert.ok(!liveGame.includes('位投手的人工 R/ER 覆写已失效，需重新复核'), '作废覆写那句仍硬编码');
  assert.ok(!liveGame.includes('自责分判定未更新（第'), '判定未更新那句仍硬编码');
  assert.ok(!liveGame.includes('条逐棒记录都不会送去重建）：记分与投手自责分可能对不上'), '定案没执行那句仍硬编码');
});

test('诊断改为 console 留痕（判定异常 / 覆写作废 / 逐棒记录不可信）', () => {
  assert.match(liveGame, /console\.warn\('\[LiveGame\] earned-run reconstruction pending',error\)/, '判定异常需 console 留痕');
  assert.match(liveGame, /console\.warn\("\[LiveGame\] manual pitcher R\/ER overrides invalidated"/, '覆写作废需 console 留痕');
  assert.match(liveGame, /console\.warn\("\[LiveGame\] half-inning settlement skipped: local play-by-play marked untrusted"/, '不可信跳过需 console 留痕');
});
