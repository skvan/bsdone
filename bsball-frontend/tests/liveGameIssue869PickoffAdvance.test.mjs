// Issue #869：同垒「投手牵制尝试」默认牵制未果；投手投出下一球后移除 3 个「上一棒内推进」
// 运行：node --test tests/liveGameIssue869PickoffAdvance.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function sliceBetween(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(from, -1, `起始标记存在：${start}`);
  assert.notEqual(to, -1, `结束标记存在：${end}`);
  return source.slice(from, to);
}

const code = sliceBetween('var sl=[{', 'function Xd(');
const { Wd, sl } = new Function(`${code}; return { Wd, sl };`)();

const LAST_PLAY_IDS = ['safe_last_play', 'safe_last_play_rbi', 'safe_last_play_sac'];
const ADVANCES = [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]];

const state = (overrides = {}) => ({
  balls: 0, strikes: 0, hasPitchThisAB: false,
  playWpCredited: false, playPbCredited: false, lastPitchWasBall: false,
  ...overrides,
});

test('#869 未投球时：前向进垒菜单仍置顶 3 个「上一棒内推进」', () => {
  assert.deepEqual(sl.map((x) => x.id), LAST_PLAY_IDS);
  for (const [from, to] of ADVANCES) {
    const ids = Wd(from, to, state()).map((x) => x.id);
    assert.deepEqual(ids.slice(0, 3), LAST_PLAY_IDS, `${from}→${to} 前 3 项应为上一棒内推进`);
  }
});

test('#869 投手投出下一球后：所有前向进垒菜单不再出现 3 个「上一棒内推进」', () => {
  const afterPitchStates = [
    state({ hasPitchThisAB: true, balls: 1 }),
    state({ hasPitchThisAB: true, strikes: 1 }),
    state({ hasPitchThisAB: true, balls: 2, strikes: 2 }),
  ];
  for (const s of afterPitchStates) {
    for (const [from, to] of ADVANCES) {
      const ids = Wd(from, to, s).map((x) => x.id);
      for (const id of LAST_PLAY_IDS) {
        assert.ok(!ids.includes(id), `${from}→${to} 已投球后不应包含 ${id}`);
      }
    }
  }
});

test('#869 已投球后：保留「传杀过程中进垒」，守备失误与投手牵制失误仍是两个独立选项', () => {
  const s = state({ hasPitchThisAB: true, balls: 1 });
  const reasons23 = Wd(2, 3, s);
  const ids23 = reasons23.map((x) => x.id);
  assert.ok(ids23.includes('safe_on_throw'), '2→3 应保留传杀过程中进垒');
  const fe = reasons23.find((x) => x.id === 'safe_fe');
  const pkErr = reasons23.find((x) => x.id === 'safe_pk_err');
  assert.ok(fe && pkErr, '守备失误推进与牵制失误推进都应存在');
  assert.match(fe.cn, /守备失误/);
  assert.match(pkErr.cn, /牵制失误/);
  assert.notEqual(fe.id, pkErr.id, '守备失误与投手牵制失误不得合并');
  const ids34 = Wd(3, 4, s).map((x) => x.id);
  assert.ok(ids34.includes('safe_on_throw'), '3→4 应保留传杀过程中得分');
  assert.ok(ids34.includes('safe_fe') && ids34.includes('safe_pk_err'), '3→4 也应保留两个独立失误选项');
});

test('#869 同垒「投手牵制尝试」直接按牵制未果记账，不再弹结果选择框', () => {
  const body = sliceBetween('if(e.id==="safe_ap"&&r===s){', 'let rbiWho=null;');
  assert.match(body, /creditPickoffAttempt\(\)/, '缺少投手牵制企图累加');
  assert.match(body, /D\(LgPickoffNone\(\{pitcher:Se\.value,base:s\}\)\)/, '缺少牵制未果日志');
  assert.ok(!body.includes('LgPick('), '不再弹出牵制结果选择框');
  assert.ok(!body.includes('PICKOFF_OUT'), '牵制出局走拖拽出局入口，不由该分支设置');
  assert.ok(!body.includes('safe_pk_err'), '牵制暴传推进走拖拽进垒菜单，不由该分支设置');
});
