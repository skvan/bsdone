// 牺牲打补记：SH/SF 不计 AB，重复补记不重复扣减（Issue #651）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveSacrificeCredit, resolveErrorSacrificeType } from '../src/utils/liveGameSacrifice.js';

const src = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');
const pick = (startMark, endMark) => {
  const i = src.indexOf(startMark);
  assert.ok(i >= 0, startMark + ' 存在');
  const j = src.indexOf(endMark, i);
  assert.ok(j > i, endMark + ' 在 ' + startMark + ' 之后');
  return src.slice(i, j);
};

test('飞球/平飞出局且跑者得分：补记 SF，AB -1，记 RBI', () => {
  for (const resultCode of ['F', 'OUT_F', 'L', 'OUT_L']) {
    const credit = resolveSacrificeCredit({ resultCode, toBase: 4 });
    assert.deepEqual(credit, { resultCode: 'SF', creditRbi: true }, resultCode);
  }
});

test('飞球/平飞出局但跑者未得分：不是牺牲飞球，不补记', () => {
  for (const resultCode of ['F', 'OUT_F', 'L', 'OUT_L']) {
    assert.equal(resolveSacrificeCredit({ resultCode, toBase: 3 }), null, resultCode);
  }
});

test('滚地/触杀出局：补记 SH，AB -1；跑者得分时同时记 RBI', () => {
  for (const resultCode of ['G', 'OUT_G', 'TAG', 'OUT_TAG']) {
    assert.deepEqual(resolveSacrificeCredit({ resultCode, toBase: 3 }), { resultCode: 'SH', creditRbi: false }, resultCode);
    assert.deepEqual(resolveSacrificeCredit({ resultCode, toBase: 4 }), { resultCode: 'SH', creditRbi: true }, resultCode);
  }
});

test('已记 SF/SH、安打、保送、触身、失误、野选等结果不补记', () => {
  for (const resultCode of ['SF', 'SH', 'H1', 'H2', 'H3', 'HR', 'BB', 'HBP', 'E', 'FC', 'K', 'DP', 'TP', null, undefined, '']) {
    assert.equal(resolveSacrificeCredit({ resultCode, toBase: 3 }), null, String(resultCode));
    assert.equal(resolveSacrificeCredit({ resultCode, toBase: 4 }), null, String(resultCode));
  }
});

test('wf() 使用纯函数判定，并回减 AB（PA 不变）', () => {
  const body = pick('function wf(e){', '// 「上一棒内推进（有打点）」');
  assert.match(body, /const resultCode=String\(t\.resultCode\?\?""\)\.trim\(\)\.toUpperCase\(\)/, '结果码先归一化');
  assert.match(body, /LgSacrificeCredit\(\{resultCode,toBase:e\}\)/, '走纯函数判定');
  assert.match(body, /a\.stats\.batting\.ab=Math\.max\(0,\(a\.stats\.batting\.ab\?\?0\)-1\)/,
    '补记牺牲打必须回减 AB，且不出现负数');
  assert.match(body, /credit\.resultCode==="SF"/, '按判定结果记 SF/SH');
  assert.match(body, /credit\.creditRbi/, 'RBI 只在跑者得分时记');
  assert.match(body, /t\.inning!==l\.inning\|\|t\.half!==halfNow/, '只允许补记本半局的上一棒');
  assert.match(body, /return null/, '不可补记时仅保留跑者推进');
  assert.match(body, /runnerPitcher\(\{responsiblePitcherId:t\.pitcherPlayerId\},null\)/, '按上一打席投手定位');
  assert.match(body, /credit\.resultCode==="SF"\?"pitchSf":"pitchSh"/, '同步投手被记牺牲飞球/牺牲触击');
  assert.match(body, /未找到上一打席投手/, '投手定位失败时提示');
  assert.match(body, /f\.playEvents\.find\(x=>x\.id===t\.id\)/, '定位上一打席对应 playEvent');
  assert.match(body, /event\.resultCode=credit\.resultCode/, '同步 playEvent 结果码');
  assert.match(body, /event&&\(event\.rbi=t\.rbi\)/, 'RBI 补记后同步 playEvent');
  assert.match(body, /LgSacrificeNote\(credit\.resultCode\)/, '生成 PBP 补记尾注');
  assert.match(body, /yf\(note,""\)/, '写入上一打席日志');
});

test('「失误 + 牺牲打」按击球类型判定：飞球/平飞/高飞记 SF，滚地/短打记 SH', () => {
  for (const code of ['bip:fly:sac:e', 'bip:ld:sac:e', 'bip:pop:sac:e']) {
    assert.equal(resolveErrorSacrificeType(code), 'SF', code);
  }
  for (const code of ['bip:g:sac:e', 'bip:hg:sac:e', 'bip:b:sac:e']) {
    assert.equal(resolveErrorSacrificeType(code), 'SH', code);
  }
  for (const code of ['bip:fly:e', 'bip:g:1b', 'bip:g:sh', 'bip:xyz:sac:e', '', null, undefined, 'sac:e']) {
    assert.equal(resolveErrorSacrificeType(code), null, String(code));
  }
});

test('「失误 + 牺牲打」击球结果记 SF/SH 与投手 pitchSf/pitchSh，且不计 AB（#735）', () => {
  const btE = pick('else if(e==="E"){', 'else if(e==="FC"){');
  assert.match(btE, /sacType=l\.outs<2\?LgErrorSacType\(a\?\.bipCode\):null/, 'bt 按击出代码判定牺牲类型，且 2 出局时不记');
  assert.match(btE, /sacType\?sacType==="SF"\?\(r\.stats\.batting\.sf=\(r\.stats\.batting\.sf\?\?0\)\+1/, 'SF 记打者');
  assert.match(btE, /p\.stats\.pitching\.pitchSf=\(p\.stats\.pitching\.pitchSf\?\?0\)\+1/, 'SF 记投手 pitchSf');
  assert.match(btE, /r\.stats\.batting\.sh=\(r\.stats\.batting\.sh\?\?0\)\+1/, 'SH 记打者');
  assert.match(btE, /p\.stats\.pitching\.pitchSh=\(p\.stats\.pitching\.pitchSh\?\?0\)\+1/, 'SH 记投手 pitchSh');
  assert.match(btE, /:r\.stats\.batting\.ab=\(r\.stats\.batting\.ab\?\?0\)\+1;/, '仅非牺牲打分支累加 AB');
  assert.match(src, /Je\(g,m,sacType\?\{sacrificeCredit:sacType\}:null\)/, '击球结果把已记牺牲类型带进 playEvent');
  const koBody = pick('function ko(e,t){', 'function Po(e,t,a,s){');
  assert.match(koBody, /phase:"pick_error",\.\.\.\(e\?\{\s*bipCode:e\s*\}/, 'ko 为失误上垒流程保留击出代码');
  const nextBody = pick('function nextErrorStep(){', 'function toggleErrorMulti(){');
  assert.match(nextBody, /\.\.\.\(e\.bipCode\?\{\s*bipCode:e\.bipCode/, '落点步骤继续携带击出代码，避免 :sac:e 丢失');

  const dpHead = pick('let m="OTHER",y="";', 'if(e.playType==="H1")');
  assert.match(dpHead, /const homeRunnersSafe=!plan\.homeRunners\?\.length\|\|plan\.homeRunners\.every\(\(home,index\)=>\(t\[index\]\?\?"safe"\)==="safe"\)/,
    '被迫跑者本垒出局（或任一跑者因触击出局）时不得记牺牲（规则 9.08(c)/(d)）');
  assert.match(dpHead, /const sacType=e\.playType==="E"&&!dpException&&outsBeforePlay<2&&homeRunnersSafe\?LgErrorSacType\(e\.opts\?\.bipCode\):null/,
    'dp（被迫回本垒链路）按击出代码判定牺牲类型，且 2 出局/跑者出局时不记');
  const dpE = pick('else if(e.playType==="E"){', 'l.balls=0,l.strikes=0,Je(m,y,');
  assert.match(dpE, /sacType\?sacType==="SF"\?\(a\.stats\.batting\.sf=\(a\.stats\.batting\.sf\?\?0\)\+1/, 'dp SF 记打者');
  assert.match(dpE, /a\.stats\.batting\.sh=\(a\.stats\.batting\.sh\?\?0\)\+1/, 'dp SH 记打者');
  assert.match(dpE, /:a\.stats\.batting\.ab=\(a\.stats\.batting\.ab\?\?0\)\+1;/, '仅非牺牲打分支累加 AB');
  assert.match(pick('l.balls=0,l.strikes=0,Je(m,y,', 'Qe()'), /sacrificeCredit:sacType/, 'dp 同样带出已记牺牲类型');
});

test('失误+牺牲打已在击球结果记牺牲：wf 只补 RBI，不重复改 SF/SH/AB/投手', () => {
  const body = pick('function wf(e){', '// 「上一棒内推进（有打点）」');
  assert.match(body, /precredited=String\(event\?\.options\?\.sacrificeCredit\?\?""\)\.trim\(\)\.toUpperCase\(\)/,
    '从上一打席 playEvent 读取已记牺牲类型');
  assert.match(body, /sacrificeAlreadyCredited=resultCode==="SF"\|\|resultCode==="SH"\|\|precredited==="SF"\|\|precredited==="SH"/,
    '结果码或已记牺牲类型任一成立即视为已记牺牲');
  const branch = body.indexOf('if(sacrificeAlreadyCredited){');
  const ab = body.indexOf('a.stats.batting.ab=Math.max');
  assert.ok(branch >= 0, '缺少已记牺牲的补打点分支');
  assert.ok(ab > branch, '已记牺牲分支必须在 AB 回减之前');
  assert.match(body, /return Number\(e\)===4\?creditLastBatterRbi\(\)\|\|null:null/, '跑者得分时仅补 RBI');
});

test('未实际推进时不补记牺牲打', () => {
  assert.ok(src.includes('e.id==="safe_last_play_sac"&&s!==r&&(rbiWho=wf(r))'),
    'wf 必须在确认 from/to 不同后才执行');
});

test('正常菜单的 SF/SH 分支本身不累加 AB', () => {
  const sf = pick('else if(e==="SF"){', 'else if(e==="SH")');
  const sh = pick('else if(e==="SH")', 'else if(e==="E"){');
  assert.doesNotMatch(sf, /stats\.batting\.ab/, '正常 SF 不得累加 AB');
  assert.doesNotMatch(sh, /stats\.batting\.ab/, '正常 SH 不得累加 AB');
});

test('击球员已选 SF/SH：跑者选“上一棒内推进（牺牲打）”只补 RBI，不重复改 SF/SH/AB/投手', () => {
  const body = pick('function wf(e){', '// 「上一棒内推进（有打点）」');
  const branch = body.indexOf('if(sacrificeAlreadyCredited){');
  const ab = body.indexOf('a.stats.batting.ab=Math.max');
  assert.ok(branch >= 0, '缺少已记 SF/SH 的补打点分支');
  assert.ok(ab > branch, '已记 SF/SH 分支必须在 AB 回减之前');
  assert.match(body, /return Number\(e\)===4\?creditLastBatterRbi\(\)\|\|null:null/, '跑者得分时仅补 RBI');
  const rbi = pick('function creditLastBatterRbi(){', 'function Sf(){');
  assert.match(rbi, /Array\.isArray\(f\.playEvents\)\?f\.playEvents\.find\(x=>x\.id===e\.id\)/, 'RBI 补记需定位 playEvent');
  assert.match(rbi, /event&&\(event\.rbi=e\.rbi\)/, 'RBI 补记同步 playEvent');
});
