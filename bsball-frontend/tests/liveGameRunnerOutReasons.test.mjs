import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { computeDoublePlayParticipants } from '../src/utils/liveGameChainStats.js';

const source = readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');

function sliceBetween(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(from, -1, `起始标记存在：${start}`);
  assert.notEqual(to, -1, `结束标记存在：${end}`);
  return source.slice(from, to);
}

const runnerOutReasonList = (() => {
  const code = sliceBetween('function Xd(', 'function Yd(u,f){');
  return new Function(`${code}; return Xd;`)();
})();

const canSecondPlayOut = (() => {
  const code = sliceBetween('function canSecondPlayOut(firstKind,kind){', 'function recordPlayOut(positions,kind="other"){');
  return new Function(`${code}; return canSecondPlayOut;`)();
})();

test('Issue 761：拖拽出局菜单统一 5 项，牵制/触杀合并为一个入口', () => {
  const assertUnified = (from, to, mergeId, allowForce = false) => {
    const reasons = runnerOutReasonList(from, to, allowForce);
    assert.deepEqual(reasons.map((item) => item.id), [mergeId, 'out_steal_fail', 'out_oi', 'out_appeal', 'out_other'], `${from}→${to}`);
    assert.equal(reasons[0].cn, '牵制/触杀出局');
    assert.equal(reasons[0].en, 'Picked Off', '牵制出局英文文案保持不变');
    assert.equal(reasons[1].cn, '盗垒失败');
    assert.equal(reasons[1].en, 'Steal Failed');
    assert.equal(reasons[2].cn, '进攻方妨碍');
    assert.equal(reasons[3].cn, '申诉出局');
    assert.equal(reasons[4].cn, '其他');
  };
  // 同垒：非接杀走牵制传球链（支持非投手发起）；接杀回传踩垒沿用封杀链
  for (const base of [1, 2, 3]) assertUnified(base, base, 'out_pk');
  for (const base of [1, 2, 3]) assertUnified(base, base, 'out_force', true);
  // 前进/后退：触杀传球链（outType tag）
  for (const [from, to] of [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4], [2, 1], [3, 1], [4, 1], [3, 2]]) {
    assertUnified(from, to, 'out_tag');
  }
  assert.ok(!source.includes('id:"out_last"'), '源码不再提供离垒过远选项');
  assert.ok(!source.includes('id:"out_cs"'), '拖拽菜单不再提供独立 CS 选项');
  assert.ok(!source.includes('abCatchRecorded'), '接杀标记与接杀回传菜单入口已移除');
});

test('双杀参与守备员：1-3-4 逆双杀、接杀回传去重', () => {
  assert.deepEqual(computeDoublePlayParticipants(['P', '1B', '2B']), ['P', '1B', '2B']);
  assert.deepEqual(computeDoublePlayParticipants(['CF', '2B']), ['CF', '2B']);
  assert.deepEqual(computeDoublePlayParticipants(['CF', 'CF', '2B']), ['CF', '2B']);
});

test('双杀守备统计：同一 play 第二个出局给参与守备员记 dp', () => {
  assert.match(source, /function recordPlayOut\(positions,kind="other"\)\{/);
  assert.match(source, /ctx\.outs>=2&&!ctx\.credited&&\(creditDoublePlayFielders\(ctx\.fielders\),ctx\.credited=!0\)/, '第二个出局合并两次出局的参与员记 dp');
  assert.ok(source.includes('type==="DP"&&creditDoublePlayFielders(s.map(r=>r.pos))'), 'DP 链参与守备员记 dp');
  assert.ok(source.includes('recordPlayOut(t,e==="F"||e==="L"?"batterCatch":"batterContact")'), '接杀/一般打者出局区分记录');
  assert.ok(source.includes('Dn(t),recordPlayOut(t,"batterCatch"),g="SF"'), '高飞牺牲按接杀记录');
  assert.ok(source.includes('Dn(t),recordPlayOut(t,"batterContact"),g="SH"'), '牺牲触击按一般打者出局记录');
  assert.ok(source.includes('recordPlayOut(C1,e.stealFail?"steal":(p??"tag"))'), '跑者第二出局按实际触杀/封杀记录守备链');
  assert.ok(source.includes('creditStrikeoutFielding("caught"),recordPlayOut([],"strikeout")'), '三振出局记录 play 出局');
  assert.ok(source.includes('recordPlayOut(["P",e],"pickoff")'), '牵制出局记录参与员');
  assert.ok(source.includes('recordPlayOut(["C",e],"steal")'), '盗垒死记录参与员');
  assert.ok(source.includes('creditDoublePlayFielders(cbChain)'), '遗留接杀回传 flow 记 dp');
  assert.ok(source.includes('playOut:null'), '初始 state 带 playOut');
  assert.ok(source.includes('playOut:l.playOut??null'), '快照保存 playOut');
  assert.ok(source.includes('l.playOut=P?.playOut??null'), '载入现场恢复 playOut');
  assert.ok(source.includes('l.playOut=null'), '新投球/新打者/撤销/半局/重置清空 play 上下文');
  assert.ok(source.includes('O.playOut=null'), '整场重置清空 playOut');
  assert.match(source, /groundPlan=resolveGroundOutForceAdvance\(\{runners:l\.runners\}\)/, '地滚出局按强迫链生成推进计划');
  assert.match(source, /applyForcePlanMoves\(groundPlan,/, '地滚出局只落位强迫链跑者');
  assert.match(source, /startForceQueue\(groundPlan,/, '满垒三垒跑者进入安全/出局确认');
});

test('同一 play 第二出局类型门禁：三振后只允许盗垒死补 DP', () => {
  for (const kind of ['tag', 'pickoff', 'force']) {
    assert.equal(canSecondPlayOut('strikeout', kind), false, `三振 + ${kind} 不记 DP`);
  }
  assert.equal(canSecondPlayOut('strikeout', 'steal'), true, '三振 + 盗垒死（CS）记 DP');
  assert.equal(canSecondPlayOut('batterContact', 'tag'), true, '一般打者出局 + 触杀记 DP');
  assert.equal(canSecondPlayOut('batterContact', 'force'), false, '一般打者出局 + 同垒封杀不记 DP');
  assert.equal(canSecondPlayOut('batterContact', 'pickoff'), false, '一般打者出局 + 牵制仍不记 DP');
  assert.equal(canSecondPlayOut('batterCatch', 'tag'), true, '接杀 + 触杀记 DP');
  assert.equal(canSecondPlayOut('batterCatch', 'force'), true, '接杀 + 回传封杀记 DP');
  assert.equal(canSecondPlayOut('pickoff', 'tag'), true, '牵制 + 触杀记 DP');
  assert.equal(canSecondPlayOut('pickoff', 'force'), false, '牵制后无强迫进垒，封杀不记 DP');
  assert.equal(canSecondPlayOut('steal', 'tag'), true, '盗垒死 + 触杀记 DP');
  assert.equal(canSecondPlayOut('steal', 'force'), false, '盗垒死后无强迫进垒，封杀不记 DP');
  for (const firstKind of ['tag', 'force', 'other']) {
    assert.equal(canSecondPlayOut(firstKind, 'tag'), false, `${firstKind} 首出局暂不补记 DP`);
  }
});

test('本垒出局原因封杀仅在被迫进垒时出现', () => {
  assert.ok(source.includes('hasBehindOccupied:!0'), '强迫推进队列全部标记为被迫进垒');
  assert.ok(source.includes('const forced=r.filter(g=>g.hasBehindOccupied)'), '野选队列只保留被迫进垒跑者');
  assert.match(source, /l\.forceHomeRunnerId=plan\.homeRunners\[0\]\.runner\.id\?\?plan\.homeRunners\[0\]\.runner\.name\?\?null/, '强迫推进队列记录首位被迫进垒跑者');
  assert.match(source, /homeForceOutVisible=\$\(\(\)=>!!Di\.value\?\.hasBehindOccupied\)/, '封杀门禁按当前跑者的被迫进垒标记计算');
  assert.ok(source.includes('l.forceHomeRunnerId=null'), '走路/取消队列清空被迫进垒标记');
  assert.match(source, /homeOutReasonItems=\$\(\(\)=>\[[\s\S]*?homeForceOutVisible\.value\?\[\{key:"force",cn:"封杀出局",en:"Force Out"\}\]:\[\][\s\S]*?\{key:"tag"/, '本垒出局原因项按被迫进垒动态生成');
  assert.match(source, /et\(homeOutReasonItems\.value,d=>n\("button"/, '原因面板按动态项渲染');
});

test('牵制/触杀出局均进入传球链：同垒按 pickoff 记账，投手发起才记牵制企图', () => {
  const kpBlock = sliceBetween('function kp(e){', 'function Pt(){');
  assert.match(kpBlock, /if\(e\.id==="out_pk"\)\{[\s\S]{0,300}?type:"RUNNER_OUT_TAG"[\s\S]{0,80}?outType:"pickoff"/, '同垒牵制登记实际传球链（发起人不限于投手）');
  assert.match(kpBlock, /e\.id==="out_steal_fail"\)\{[\s\S]{0,160}?s>=r[\s\S]{0,120}?盗垒失败仅适用于向前进垒/, '同垒/后退拖拽拦截盗垒失败，避免误记 CS');
  const settleBlock = sliceBetween('function settleRunnerOut(e){', 'function ac(e){');
  assert.match(settleBlock, /p==="pickoff"\?"牵制"/, '出局文案区分牵制/触杀/封杀');
  assert.match(settleBlock, /p==="pickoff"&&C1\[0\]==="P"&&creditPickoffAttempt\(\)/, '仅投手发起时补记牵制企图');
  assert.ok(settleBlock.includes('recordPlayOut(C1,e.stealFail?"steal":(p??"tag"))'), 'pickoff 参与第二出局门禁');
  assert.match(source, /Y2=e\.outType==="tag"\?"触杀":e\.outType==="pickoff"\?"牵制":"封杀"/, '传球链提示条区分牵制/触杀/封杀');
});

test('接杀上下文同垒入口沿用封杀传球链（菜单文案统一）', () => {
  assert.match(source, /return Xd\(e\.fromBase,e\.toBase,l\.playOut\?\.firstKind==="batterCatch"\)/);
  const forced = runnerOutReasonList(2, 2, true).find((item) => item.id === 'out_force');
  assert.equal(forced.cn, '牵制/触杀出局');
  assert.equal(forced.en, 'Picked Off');
  assert.ok(!runnerOutReasonList(2, 2, false).some((item) => item.id === 'out_force'), '非接杀上下文不提供封杀链');
});

test('出局菜单不再受投球门禁，捕手妨碍上垒跑者与其他跑者共用同一菜单', () => {
  assert.ok(!source.includes('if(tp.value)return'));
  assert.match(source, /return Xd\(e\.fromBase,e\.toBase,l\.playOut\?\.firstKind==="batterCatch"\)/);
  assert.ok(!source.includes('function Kd('), '捕手妨碍上垒跑者的独立出局菜单已合并');
  assert.match(source, /t!=null&&a===t&&e\.fromBase===1&&e\.toBase>1/, '安全推进菜单仍保留 CI 跑者特殊处理');
});

test('盗垒失败进入传球链：捕手首发校验 + 跑者CS≥1、捕手CCS需有A', () => {
  const kpBlock = sliceBetween('function kp(e){', 'function Pt(){');
  assert.match(kpBlock, /if\(ge\.value=null,e\.id==="out_steal_fail"\)\{/);
  assert.ok(kpBlock.includes('de(`拖拽-触杀出局(盗垒失败)[${s}>${r}]`)'), '盗垒失败历史动作名含触杀出局，撤销动画可识别');
  assert.match(kpBlock, /type:"RUNNER_OUT_TAG",runner:a,runnerBase:s,outAtBase:r,outType:"tag",stealFail:!0,steps:\[\]/);
  const acBlock = sliceBetween('function ac(e){', 'function lc(e){');
  assert.match(acBlock, /t\.stealFail&&t\.steps\.length===0&&e!=="C"/);
  assert.match(acBlock, /t\.stealFail&&t\.steps\.length>0&&t\.steps\[t\.steps\.length-1\]===e/, '连续重复点击同一守位不重复入链');
  const settleBlock = sliceBetween('function settleRunnerOut(e){', 'function ac(e){');
  assert.match(settleBlock, /isCs=!!e\.stealFail&&C1\[0\]==="C"&&C1\.length>=1/);
  assert.match(settleBlock, /catcherCsCredit=isCs&&C1\.length>=2&&C1\[C1\.length-1\]!=="C"/);
  assert.match(settleBlock, /catcherCsCredit&&paceCatcherStat\("catcherCs"\)/);
  assert.match(settleBlock, /reasonCn=isCs\?"盗垒死 \(CS\)"/);
});

test('Issue 656：球数>0 的向前进垒菜单也提供「传杀过程中进垒」', () => {
  const gdBlock = sliceBetween('function Gd(', 'function Vd(');
  assert.equal((gdBlock.match(/id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"/g) ?? []).length, 2, '1→2 与 2→3 均提供 on throw');
  assert.ok(gdBlock.includes('id:"safe_on_throw",en:"On Throw",cn:"传杀过程中得分"'), '3→4 提供 on throw');
});

test('Issue 656：legacy CS 路由同样只在捕手有助杀时记 CCS', () => {
  assert.ok(source.includes('e!=="C"&&paceCatcherStat("catcherCs")'), '仅 C 触杀不记 catcherCs');
});

test('Issue 656 追加：跑者出局理由选其他时可输入文字，并显示/编辑在日志', () => {
  const kpBlock = sliceBetween('function kp(e){', 'function Pt(){');
  assert.match(kpBlock, /e\.id==="out_other"/, 'kp 要单独识别「其他」');
  assert.match(kpBlock, /await promptRunnerOutOtherReason/, '选其他时先弹出输入框');
  assert.match(kpBlock, /note:e\.customText/, '输入文字要进入出局日志正文');
  assert.match(kpBlock, /customReason:/, '日志条目要带可事后编辑的元数据');
  assert.match(source, /function promptRunnerOutOtherReason/, '输入框封装存在');
  assert.match(source, /function editRunnerOutOtherReason/, '事后编辑入口存在');
  assert.match(source, /onEditReason:editRunnerOutOtherReason/, 'PBP 组件接线到事后编辑');
  assert.match(
    sliceBetween('function qd(){', 'var Iu="bs-ball-live-pitch-menu-glyphs";'),
    /customReason/,
    'addLog 要把 customReason 写进 eventLog 对象条目'
  );
});

test('kp 传球链路由：触杀/封杀分支保留（拖拽入口已不提供）', () => {
  const kpBlock = sliceBetween('function kp(e){', 'function Pt(){');
  assert.match(kpBlock, /if\(e\.id==="out_tag"\|\|e\.id==="out_force"\)\{/);
  assert.ok(kpBlock.includes('const isForce=e.id==="out_force"'));
  assert.match(kpBlock, /type:isForce\?"RUNNER_OUT_FORCE":"RUNNER_OUT_TAG"/);
  assert.match(kpBlock, /outType:isForce\?"force":"tag"/);
});
