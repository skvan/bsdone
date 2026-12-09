// 漏接三振「守备失误上一垒」：失误责任守备员（可多选）+ 传球链口径
// 运行：在 bsball-frontend 目录执行 node --test tests/liveGameDk3Error.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(src, startMarker, endMarker) {
  const start = src.indexOf(startMarker);
  assert.ok(start >= 0, `缺少 ${startMarker}`);
  const end = src.indexOf(endMarker, start);
  assert.ok(end > start, `缺少 ${endMarker}`);
  return src.slice(start, end);
}

test('漏接三振挥空/目送子菜单均提供守备失误上一垒', () => {
  const src = read('../src/views/admin/LiveGame.js');
  assert.match(src, /I\("dk3:sw:e"\)/, '挥空子菜单缺少失误上一垒');
  assert.match(src, /I\("dk3:lk:e"\)/, '目送子菜单缺少失误上一垒');
  assert.equal((src.match(/"守备失误上一垒"/g) ?? []).length, 2, '失误上一垒文案应各出现一次');
  assert.equal((src.match(/"Safe on First \(E\)"/g) ?? []).length, 2, '英文文案应各出现一次');
});

test('失误上一垒进入「失误责任守备员（可多选）→ 传球链」两阶段流程', () => {
  const src = read('../src/views/admin/LiveGame.js');
  const body = slice(src, 'function jf(e){', 'function Jf(e){');
  assert.match(body, /"dk3:sw:e"/, '挥空失误代码未纳入白名单');
  assert.match(body, /"dk3:lk:e"/, '目送失误代码未纳入白名单');
  assert.match(body, /err&&\(flow\.dk3Phase="error",flow\.errorFielders=\[\]\)/, '失误阶段未初始化');
  assert.match(body, /选好后点「进入传球链」/, '未提示进入传球链');
});

test('点选失误守备员：可多选切换，再进入传球链', () => {
  const src = read('../src/views/admin/LiveGame.js');
  const body = slice(src, 'if(a?.type==="DK3_FIELDER_PICK"){', 'if(a?.type==="CS"');
  assert.match(body, /if\(a\.dk3Phase==="error"\)\{/, '缺少失误阶段分支');
  assert.match(body, /a\.errorFielders=selectErrorFielder\(a\.errorFielders,e,!0\)/, '失误守备员未按 E 流程多选口径切换');
  assert.match(body, /list\.length>=hu/, '失误责任者缺少数量上限');
  const gate = slice(src, 'function dk3ErrorToChain(){', 'function Jf(e){');
  assert.match(gate, /f\.dk3Phase="chain"/, '未提供进入传球链的转换');
  assert.match(gate, /请按传球顺序点选守备员/, '缺少进链提示');
  assert.match(src, /onClick:dk3ErrorToChain/, '模板缺少「进入传球链」按钮');
});

test('失误结算：多失误各记 E，传球链按 #695 记 A/PO，打者上一垒且不出局', () => {
  const src = read('../src/views/admin/LiveGame.js');
  const body = slice(src, 'function dk3ReachOnError(e,errorFielders,chain=[]){', 'function dk3ErrorToChain(){');
  assert.match(body, /for\(const pos of errors\)creditFieldingError\(Vt\(pos\)\)/, '未给所选失误者各记 E');
  assert.match(body, /creditErrorChain\(errors,seq,s\)/, '失误链未接入 #695 助杀/接杀口径');
  const helper = slice(src, 'function creditErrorChain(errorFielders,chain,pitcher=Se.value){', 'function canSecondPlayOut(');
  assert.match(helper, /computeErrorChainAssists\(errorFielders,chain\)/, '失误链未记助杀');
  assert.match(helper, /computeErrorChainPutout\(errorFielders,chain\)/, '失误链尾未按口径记 PO');
  assert.match(body, /resolveBatterForceAdvance\(\{batterBase:1,runners:l\.runners,batter:a\}\)/, '打者上一垒走强迫推进计划');
  assert.match(body, /applyForcePlanMoves\(plan,\{runCause:"ERROR",origin:"ERROR"/, '打者上垒来源与推进原因标为 ERROR');
  assert.match(body, /startForceQueue\(plan,/, '满垒被迫回本垒进入安全/出局确认');
  assert.match(body, /Je\("DK3_REACH_E",y\)/, '打席结果代码缺失');
  assert.match(body, /\(K\+E\)/, '日志未标注 K+E');
  assert.match(body, /stats\.batting\.so=/, '未给打者记三振');
  assert.match(body, /stats\.batting\.ab=/, '未给打者记打数');
  assert.match(body, /pitchSo=/, '未给投手记夺三振');
  assert.ok(!/l\.outs\+\+/.test(body), '失误上一垒不应增加出局数');
});

test('状态机：失误阶段不可完成；结算按失误/出局分流；旧快照单点流程保留兼容', () => {
  const src = read('../src/views/admin/LiveGame.js');
  const settle = slice(src, 'function settleChainIfReady(force=!1){', 'function completeChainFlow(){');
  assert.match(settle, /if\(e\.dk3Phase==="error"\)return!1/, '失误阶段不应允许完成');
  assert.match(settle, /e\.dk3Code\?\.endsWith\(":e"\)&&!\(e\.errorFielders\?\.length\?\?0\)/, '无失误责任者时应拒绝完成');
  assert.match(settle, /e\.dk3Code\?\.endsWith\(":e"\)\?dk3ReachOnError\(looking,e\.errorFielders\?\?\[\],a\):So\(looking,a\)/, 'DK3 结算未按失误/出局分流');
  const legacy = slice(src, 'function Jf(e){', 'function ko(e,t){');
  assert.match(legacy, /case"dk3:sw:e":dk3ReachOnError\(!1,e\)/, '旧快照挥空失误分支未保留');
  assert.match(legacy, /case"dk3:lk:e":dk3ReachOnError\(!0,e\)/, '旧快照目送失误分支未保留');
});

test('提示：失误阶段显示已选失误责任者并引导进入传球链', () => {
  const src = read('../src/views/admin/LiveGame.js');
  const body = slice(src, 'if(e.type==="DK3_FIELDER_PICK"){', 'if(e.type==="RUNNER_OUT_TAG"');
  assert.match(body, /if\(e\.dk3Phase==="error"\)\{/, '失误阶段提示缺失');
  assert.match(body, /进入传球链/, '未引导进入传球链');
  assert.match(body, /errorCreditNames\(e\.errorFielders\?\?\[\]\)/, '未显示已选失误责任者');
});
