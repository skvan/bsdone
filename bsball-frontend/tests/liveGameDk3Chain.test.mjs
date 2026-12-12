// #696 漏接三振「在一垒出局」传球链（#761 后的最新口径）
// 运行：在 bsball-frontend 目录执行 node --test tests/liveGameDk3Chain.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = () => fs
  .readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8')
  .replace(/\r\n/g, '\n');

function slice(src, startMarker, endMarker) {
  const start = src.indexOf(startMarker);
  assert.ok(start >= 0, `缺少 ${startMarker}`);
  const end = src.indexOf(endMarker, start);
  assert.ok(end > start, `缺少 ${endMarker}`);
  return src.slice(start, end);
}

test('isDk3ChainFlow：仅 DK3_FIELDER_PICK 且带 steps 视为链式，并纳入 isChainFlow', () => {
  const src = read();
  assert.match(src, /function isDk3ChainFlow\(u\)\{\n  return!!u&&u\.type==="DK3_FIELDER_PICK"&&Array\.isArray\(u\.steps\)\n\}/);
  assert.match(src, /const isChainFlow=e=>!!e&&\(CHAIN_TYPES\.has\(e\.type\)\|\|isDk3ChainFlow\(e\)\|\|e\.type==="RUNNER_OUT_TAG"\|\|e\.type==="RUNNER_OUT_FORCE"\)/);
});

test('jf：暴投/捕逸上一垒直接记账，不再选择处理人；目送不再提供暴投', () => {
  const body = slice(read(), 'function jf(e){', 'function Jf(e){');
  assert.match(body, /if\(e\.endsWith\(":wp"\)\|\|e\.endsWith\(":pb"\)\)\{[\s\S]{0,90}?ii\(e\.endsWith\(":wp"\),looking\)/, 'WP/PB 未直接记账');
  assert.ok(!body.includes('守备处理'), 'WP/PB 不应再要求选择处理人');
  assert.ok(!body.includes('dk3:lk:wp'), '目送三振不应再提供暴投上一垒');
  assert.match(body, /"dk3:sw:wp","dk3:sw:pb","dk3:sw:e","dk3:sw:o1","dk3:lk:pb","dk3:lk:e","dk3:lk:o1"/, 'DK3 白名单未同步');
});

test('jf：在一垒出局直接进入空传球链（不预置捕手、不提示捕手已接球）', () => {
  const body = slice(read(), 'function jf(e){', 'function Jf(e){');
  assert.match(body, /type:"DK3_FIELDER_PICK",dk3Code:e,selectRunner:!1,steps:\[\],required:1/, '未以空传球链起步');
  assert.ok(!body.includes('flow.steps=["C"]'), '不应再预置捕手');
  assert.ok(!body.includes('捕手已接球'), '不应再提示捕手已接球');
  assert.match(body, /单点捕手\/投手=触杀，连成链=传杀一垒出局/, '缺少新的链式提示');
});

test('Ro：进链后按顺序追加传球并播放动画', () => {
  const body = slice(read(), 'if(a?.type==="DK3_FIELDER_PICK"){', 'if(a?.type==="CS"');
  assert.match(body, /a\.steps\.push\(e\)/, '链式步骤未追加点选守备员');
  assert.match(body, /pushChainTrail\(s,r\),ballFlyTo\(r\.x,r\.y,450\)/, '缺少传球链动画');
});

test('settleChainIfReady：DK3 链结算前补记投球，并按出局/失误分流', () => {
  const body = slice(read(), 'function settleChainIfReady(force=!1){', 'function completeChainFlow(){');
  assert.match(body, /e\.dk3Code\?\.endsWith\(":e"\)\?dk3ReachOnError\(looking,e\.errorFielders\?\?\[\],a\):So\(looking,a\)/, 'DK3 结算未按失误/出局分流');
  assert.match(body, /qf\(\)/, '结算前未补记漏接三振投球');
});

test('So：按实际传球链记账（Dn），单点=触杀、多人链=末位 PO 前位 A', () => {
  const body = slice(read(), 'function So(e,t){', 'function dk3ReachOnError(');
  assert.match(body, /const chain=_i\(Array\.isArray\(t\)\?t:\[\]\)/, '未归一化传球链');
  assert.match(body, /Dn\(chain\),recordPlayOut\(\[\],"strikeout"\)/, '未按单出局链记账');
  assert.ok(!body.includes('creditStrikeoutFielding("dropped"'), '不应再按捕手固定口径特判');
});

test('Un：DK3 链日志单人=触杀，多人=传杀一垒出局', () => {
  const body = slice(read(), 'if(u==="DK3"){', 'if(u==="SF")');
  assert.match(body, /触杀出局/, '缺少触杀文案');
  assert.match(body, /传杀 一垒出局/, '缺少传杀一垒文案');
});

test('提示：不再出现“捕手已接球”；单人可完成提示触杀', () => {
  const body = slice(read(), 'if(e.type==="DK3_FIELDER_PICK"){', 'if(e.type==="RUNNER_OUT_TAG"');
  assert.ok(!body.includes('捕手已接球'), '不应再提示捕手已接球');
  assert.match(body, /请按传球顺序点选守备员（单点捕手\/投手=触杀，连成链=传杀一垒出局）/, '缺少空链提示');
  assert.match(body, /已可完成，单人=触杀/, '缺少单人触杀可完成提示');
});

test('菜单：目送三振不再提供暴投上一垒，挥空仍保留', () => {
  const src = read();
  assert.ok(!src.includes('I("dk3:lk:wp")'), '目送暴投入口已删除（全屏菜单）');
  assert.equal((src.match(/"暴投上一垒"/g) ?? []).length, 1, '暴投选项应仅挥空保留（全屏菜单）');
  assert.match(src, /I\("dk3:sw:wp"\)/, '挥空暴投入口应保留（全屏菜单）');
  const menu = fs.readFileSync(new URL('../src/components/admin/LiveGamePitchMenu.vue', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(!menu.includes('dk3:lk:wp'), '目送暴投入口已删除（主菜单）');
  assert.equal((menu.match(/cn: '暴投上一垒'/g) ?? []).length, 1, '暴投选项应仅挥空保留（主菜单）');
  assert.match(menu, /cmd: 'dk3:sw:wp'/, '挥空暴投入口应保留（主菜单）');
});
