import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  decideRbiForRun,
  isDoublePlayThrowingErrorException
} from '../src/domain/liveGameRbi.js';

const liveGame = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');

test('正常防守仍可得分時，失誤來源的跑者可記 RBI', () => {
  assert.equal(decideRbiForRun({
    runCause: 'ERROR',
    wouldScoreWithoutError: true
  }), true);
});

test('失誤造成得分但正常防守不會得分時不記 RBI', () => {
  assert.equal(decideRbiForRun({
    runCause: 'ERROR',
    wouldScoreWithoutError: false
  }), false);
});

test('失誤得分尚未覆核時預設不記 RBI', () => {
  assert.equal(decideRbiForRun({ runCause: 'ERROR' }), false);
});

test('記分員明確裁量可覆蓋預設判定', () => {
  assert.equal(decideRbiForRun({ runCause: 'ERROR', manualRbi: true }), true);
  assert.equal(decideRbiForRun({ runCause: 'HIT', manualRbi: false }), false);
});

test('非失誤造成的正常打席得分依一般原則給 RBI', () => {
  assert.equal(decideRbiForRun({ runCause: 'HIT' }), true);
  assert.equal(decideRbiForRun({ runCause: 'SACRIFICE' }), true);
});

test('双杀机会的一出局传球失误属于双杀特例情形（#797：仍记 E 且不记 RBI）', () => {
  assert.equal(isDoublePlayThrowingErrorException({
    firstBaseOccupied: true,
    outsBefore: 1,
    outsAdded: 1,
    throwingError: true,
    doublePlayCompleted: false
  }), true);
});

test('雙殺特例不適用無一壘跑者、兩出局、無出局或已完成雙殺', () => {
  const valid = {
    firstBaseOccupied: true,
    outsBefore: 0,
    outsAdded: 1,
    throwingError: true,
    doublePlayCompleted: false
  };
  assert.equal(isDoublePlayThrowingErrorException({ ...valid, firstBaseOccupied: false }), false);
  assert.equal(isDoublePlayThrowingErrorException({ ...valid, outsBefore: 2 }), false);
  assert.equal(isDoublePlayThrowingErrorException({ ...valid, outsAdded: 0 }), false);
  assert.equal(isDoublePlayThrowingErrorException({ ...valid, doublePlayCompleted: true }), false);
});

test('LiveGame 要求記分員判定錯誤得分，並將 RBI 判定隨得分跑者保存', () => {
  assert.match(liveGame, /失誤得分 RBI 判定/);
  assert.ok(!liveGame.includes('askErrorRunRbiDecision(l.runners[3]).then('), 'E 预弹窗答案会被 dp 重问或跳过，已移除');
  assert.match(liveGame, /await askErrorRunRbiDecision\(plan\.homeRunners\[0\]\.runner\)/);
  assert.match(liveGame, /pushHitSpray\(e\.playType,0,e\.opts\);\r?\n\s+const runCause=e\.playType==="E"\?"ERROR":"HIT";/);
  assert.match(liveGame, /async function fcApply/);
  assert.match(liveGame, /askErrorRunRbiDecision\(safeHome\.runner\)/);
  assert.match(liveGame, /function startForceQueue\(plan,onApply\)/);
  assert.match(liveGame, /wouldScoreWithoutError,rbiCredit:rbi,rbiReason/);
  assert.match(liveGame, /decideRbiForRun\(\{runCause,wouldScoreWithoutError,manualRbi:ctx\.manualRbi\}\)/);
});

test('双杀机会传球失误（#797）：记一出局、失误照记 E、结果按 E 保存且跑者得分不记 RBI', () => {
  assert.match(liveGame, /isDoublePlayThrowingErrorException\(/);
  assert.match(liveGame, /Bt\(Gt\(r\[1\],"双杀机会先取得一出局/);
  assert.match(liveGame, /for\(const w of e\.fielders\)creditFieldingError\(Vt\(w\)\);/);
  assert.match(liveGame, /applyChainFieldingStats\("FC",e\.fielders\),recordPlayOut\(e\.fielders,"batterContact"\),m="E"/);
  assert.match(liveGame, /const runCause=e\.playType==="E"\?"ERROR":"HIT";/);
  assert.match(liveGame, /if\(dpException\)wouldScoreWithoutError=!1;/);
  assert.ok(!liveGame.includes('dpException?"FC"'), '双杀机会失误不应再按 FC/不计 E 记录');
  assert.ok(!liveGame.includes('dpException?[]:e.fielders'), '失误责任守备员仍须记 E');
  assert.match(liveGame, /doublePlayThrowingErrorException:!0/);
  assert.equal(decideRbiForRun({ runCause: 'ERROR', wouldScoreWithoutError: false }), false);
});

test('双杀机会失误不再弹窗打断（#797）：选完失误人与传球链自动处理并保留澄清提示', () => {
  assert.ok(!liveGame.includes('双杀机会失误判定'), '双杀机会失误判定弹窗应移除');
  assert.ok(!liveGame.includes('失误照记 E、跑者得分不记打点'), '不再弹出是/否判定选项');
  assert.match(liveGame, /errorFielders\.some\(pos=>pos!==chainReceiver&&chainSeq\.includes\(pos\)\)/, '应依据传球链中的传球者失误自动识别双杀机会特例');
  assert.ok(!liveGame.includes('最后一位为接球失误者'), '旧提示会误导失误责任守备员选择');
  assert.ok(liveGame.includes('失误责任守备员 ${p} 已选定'), '传球链阶段应提示失误责任守备员已选定');
  assert.ok(liveGame.includes('失误责任守备员已在前一步选定'), '落点确认提示应说明失误责任守备员已选定');
});

test('SF/SH 不再自动结算得分；牺牲打由击球员结果记录，跑者用上一棒内推进记 RBI', () => {
  assert.ok(!liveGame.includes('牺牲打得分 RBI 判定'), 'SF/SH 不再预弹 RBI 判定');
  assert.ok(!liveGame.includes('bo(r,sacrificeRunDecision)'), 'SH 不再自动推进跑者');
  assert.ok(!liveGame.includes('safe_sac_fly'), '牺牲高飞推进（有打点）已移除');
  assert.ok(!liveGame.includes('safe_sac_bunt'), '牺牲触击推进已移除');
  assert.match(liveGame, /id:"safe_last_play_rbi"/, '上一棒内推进（有打点）承接 RBI');
  assert.match(liveGame, /e\.id==="safe_last_play_rbi"&&r===4&&\(rbiWho=creditLastBatterRbi\(\)\)/, '上一棒内推进（有打点）得分时记 RBI');
  assert.match(liveGame, /e==="SF"\)\{[\s\S]*?s\("SF",0\)/, 'SF 只记录打者出局与落点');
});
