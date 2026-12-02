// 牺牲打菜单与命令分发展守护（#654/#742、#734/#735）
// 菜单实际渲染来自 components/admin/LiveGamePitchMenu.vue（BIP_RESULTS），命令由 LiveGame.js 的 tc() 分发。
// 运行：node --test tests/liveGameSacrificeChoices.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const menuSource = readFileSync(new URL('../src/components/admin/LiveGamePitchMenu.vue', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');

function bipTypeBlock(name) {
  const from = menuSource.indexOf(`  ${name}: {`);
  assert.notEqual(from, -1, `BIP_RESULTS 缺少 ${name}`);
  const to = menuSource.indexOf('\n  },', from);
  assert.ok(to > from, `${name} 配置块存在`);
  return menuSource.slice(from, to);
}

test('fly-ball result menu offers SF only with a runner on third and routes to the SF play flow', () => {
  const fly = bipTypeBlock('bip_fly');
  assert.match(fly, /cmd: 'bip:fly:sf'[^\n]*cond: 'sf'/, 'SF 门控：出局数<2 且三垒有人');
  assert.match(menuSource, /const sfAllowed = computed\(\(\) => Number\(props\.currentOuts \?\? 0\) < 2 && !!props\.runnerOnThird\)/,
    'sf 条件必须同时判定出局数与三垒占垒');
  assert.match(fly, /高飞牺牲（SF）/);
  assert.match(source, /case"bip:fly:sf":Yt\(e,"SF"\)/);
});

test('bunt result menu offers SH when runners are aboard and routes to the SH play flow', () => {
  const bunt = bipTypeBlock('bip_bunt');
  assert.match(bunt, /cmd: 'bip:b:sh'[^\n]*cond: 'sh'/, 'SH 门控：出局数<2 且有人上垒');
  assert.match(bunt, /sub: 'bip_bunt_sac'[^\n]*cond: 'sh'/, '牺牲短打（安全）子菜单同样要求两出局前（规则 9.08(a)/(b)）');
  assert.match(menuSource, /const shAllowed = computed\(\(\) => Number\(props\.currentOuts \?\? 0\) < 2 && runnerOnBase\.value\)/,
    'sh 条件必须同时判定出局数与垒上人数');
  assert.match(bunt, /牺牲触击（SH）/);
  assert.match(source, /case"bip:b:sh":case"bip:g:sh":Yt\(e,"SH"\)/);
});

test('ground-ball result menu offers SH and error+sacrifice and routes to existing flows (#734/#735)', () => {
  const ground = bipTypeBlock('bip_g');
  assert.match(ground, /cmd: 'bip:g:sh'[^\n]*cond: 'sh'/, '滚地球 SH 门控：出局数<2 且有人上垒');
  assert.match(ground, /牺牲触击（SH）/);
  assert.match(ground, /cmd: 'bip:g:sac:e'[^\n]*cond: 'sh'/, '滚地球失误+牺牲打门控：出局数<2 且有人上垒');
  assert.match(ground, /失误 \+ 牺牲打/);
  assert.match(source, /case"bip:g:sac:e"[^\n]*Yt\(e,"E"\)/, '失误命令把完整击出代码交给 E 流程（不得再经 rt("E") 丢掉 :sac:e）');
});

test('fly-ball menu no longer offers foul ball + error while other menus keep it (#735)', () => {
  const fly = bipTypeBlock('bip_fly');
  assert.ok(!fly.includes('bip:fly:fe'), '飞球菜单不得再出现界外球+失误');
  assert.ok(!fly.includes('界外球 + 失误'), '飞球菜单不得再出现界外球+失误文案');
  assert.ok(!source.includes('case"bip:fly:fe"'), '分发不再接受飞球界外球+失误');
  assert.match(bipTypeBlock('bip_ld'), /cmd: 'bip:ld:fe'/, '平飞菜单的界外球+失误保持');
  assert.match(bipTypeBlock('bip_pop'), /cmd: 'bip:pop:fe'/, '内野高飞菜单的界外球+失误保持');
  assert.match(bipTypeBlock('bip_bunt'), /cmd: 'bip:b:fe'/, '短打菜单的界外球+失误保持');
});

test('失误 + 牺牲打的门控与击球类型一致：飞球系 SF 条件，滚地/短打 SH 条件 (#735)', () => {
  assert.match(bipTypeBlock('bip_fly'), /cmd: 'bip:fly:sac:e'[^\n]*cond: 'sf'/, '飞球失误+牺牲打：出局<2 且三垒有人');
  assert.match(bipTypeBlock('bip_ld'), /cmd: 'bip:ld:sac:e'[^\n]*cond: 'sf'/, '平飞失误+牺牲打：出局<2 且三垒有人');
  assert.match(bipTypeBlock('bip_pop'), /cmd: 'bip:pop:sac:e'[^\n]*cond: 'sf'/, '内野高飞失误+牺牲打：出局<2 且三垒有人');
});

test('the fly-ball menu receives actual third-base occupancy and sacrifice outcomes update batter stats', () => {
  assert.match(source, /"runner-on-third":!!l\.runners\[3\]/);
  assert.match(source, /r\.stats\.batting\.sf=\(r\.stats\.batting\.sf\?\?0\)\+1/);
  assert.match(source, /r\.stats\.batting\.sh=\(r\.stats\.batting\.sh\?\?0\)\+1/);
});
