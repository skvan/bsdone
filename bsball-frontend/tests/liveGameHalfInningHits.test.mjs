// #389 换局弹窗「本半局安打」计数
// 运行：node --test tests/liveGameHalfInningHits.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { countHalfInningHits } from '../src/utils/liveGameHalfInning.js';

test('按当前局与上下半局统计安打（H1/H2/H3/HR/IPHR）', () => {
  const rows = [
    { inning: 1, half: 'top', resultCode: 'H1' },
    { inning: 1, half: 'top', resultCode: 'HR' },
    { inning: 1, half: 'top', resultCode: 'K' },
    { inning: 1, half: 'bottom', resultCode: 'H2' },
    { inning: 2, half: 'top', resultCode: 'H3' },
    { inning: 2, half: 'top', resultCode: 'IPHR' },
    { inning: 2, half: 'top', resultCode: 'E' },
  ];
  assert.equal(countHalfInningHits(rows, 1, 'top'), 2);
  assert.equal(countHalfInningHits(rows, 1, 'bottom'), 1);
  assert.equal(countHalfInningHits(rows, 2, 'top'), 2);
  assert.equal(countHalfInningHits(rows, 2, 'bottom'), 0);
  assert.equal(countHalfInningHits(rows, 3, 'top'), 0);
});

test('排除非安打结果码，兼容字符串局数与大小写', () => {
  const rows = [
    { inning: '1', half: 'top', resultCode: 'h1' },
    { inning: 1, half: 'top', resultCode: 'DK3_REACH_WP' },
    { inning: 1, half: 'top', resultCode: 'FC' },
    { inning: 1, half: 'top', resultCode: 'SF' },
    { inning: 1, half: 'top', resultCode: 'BB' },
    { inning: 1, half: 'top', resultCode: null },
  ];
  assert.equal(countHalfInningHits(rows, 1, 'top'), 1);
});

test('空值与非法半局兜底为 0', () => {
  assert.equal(countHalfInningHits(null, 1, 'top'), 0);
  assert.equal(countHalfInningHits(undefined, 1, 'bottom'), 0);
  assert.equal(countHalfInningHits([], 1, 'top'), 0);
  assert.equal(countHalfInningHits([{ inning: 1, half: 'top', resultCode: 'H1' }], 1, 'other'), 0);
  assert.equal(countHalfInningHits([{ inning: 1, half: 'top', resultCode: 'H1' }], null, 'top'), 0);
});

test('换局摘要接线：使用本半局安打，三份 locale 文案同步', () => {
  const src = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');
  assert.ok(src.includes("import { countHalfInningHits } from '../../utils/liveGameHalfInning';"), '缺少纯函数导入');
  assert.match(src, /half=l\.isTop\?"top":"bottom",hitsInHalf=countHalfInningHits\(Me\.value,l\.inning,half\)/, '换局摘要未按本半局统计安打');
  assert.match(src, /runsInHalf:o\.away\.innings\[e\]\?\?0,h:hitsInHalf/, '客队摘要未用本半局安打');
  assert.match(src, /runsInHalf:o\.home\.innings\[e\]\?\?0,h:hitsInHalf/, '主队摘要未用本半局安打');
  const expected = {
    'zh-CN': '本半局 {runs} 分，{hits} 安打，对方失误 {oppE}',
    'zh-TW': '本半局 {runs} 分，{hits} 安打，對方失誤 {oppE}',
    en: 'This half: {runs} R, {hits} H, opponent errors: {oppE}',
  };
  for (const [locale, text] of Object.entries(expected)) {
    const json = JSON.parse(fs.readFileSync(new URL(`../src/locales/${locale}.json`, import.meta.url), 'utf8'));
    assert.equal(json.liveGame.inning.summary, text, `${locale} 换局摘要文案未更新`);
  }
});
