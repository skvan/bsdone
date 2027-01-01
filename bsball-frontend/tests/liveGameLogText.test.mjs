// LiveGame 日志文案标准（位置+名字(背号)+场面）——静态回归断言
// 标准（负责人确认）：每行要交代清楚位置和名字以及场面——安全/出局/推进到几垒/得分
// 运行：node --test tests/liveGameLogText.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../src/views/admin/LiveGame.js', import.meta.url), 'utf8');
const layout = fs.readFileSync(new URL('../src/utils/liveGameFieldLayout.js', import.meta.url), 'utf8');

test('统一助手 logPlayerName()：名字 + 背号（(#N)，缺号安全降级）', () => {
  const i = src.indexOf('function logPlayerName(e){');
  assert.ok(i >= 0, 'nb 存在');
  const body = src.slice(i, src.indexOf('\n}', i) + 1);
  assert.match(body, /e\?\.name\?\?"跑者"/, '名字缺省跑者');
  assert.match(body, /\(#\$\{e\.number\}\)/, '背号渲染');
});

test('跑者行 Ru/Bs：位置前缀 + 名(背号)；安全进垒显式「— 安全」', () => {
  assert.match(src, /function Ru\(u,f\)\{\r?\n\s*return`\$\{jv\[u\]\} \$\{logPlayerName\(f\)\}`/, 'Ru 用 logPlayerName');
  assert.match(src, /function Bs\(u,f,l\)\{\r?\n\s*return`\$\{Ru\(u,f\)\} 进\$\{l\} — 安全`/, 'Bs 含 — 安全');
});

test('工具 buildRunnerAdvanceText：安全进垒统一「— 安全」（留在/得分分支不变）', () => {
  assert.match(layout, /进\$\{C\[n\]\} — 安全`/, '进垒分支含 — 安全');
  assert.doesNotMatch(layout, /回本垒得分\} — 安全/, '得分分支不加（得分已明确）');
});

test('打席行自动注入：第N棒 名 (#背号):', () => {
  assert.match(src, /第\$\{M\}棒 \$\{R\.name\}\$\{V\}:/, '棒次注入含背号');
  assert.match(src, /R\.number!=null&&R\.number!==""\?` \(#\$\{R\.number\}\)`:""/, '背号拼装');
});

test('拖拽出局行（P1/D1 归一）：原因前置 + 名(背号) + 于垒出局 + 行尾累计', () => {
  assert.match(src, /const m=LgOut\(\{reasonCn:e\.cn,runner:a,from:s,to:r,outsCum:1,total:l\.outs\}\)/, '出局行经生成器 LgOut（原因前置）');
  assert.doesNotMatch(src, /拖拽进垒 · 出局 ·/, '开发语汇“拖拽进垒 · 出局 ·”不得残留');
});
test('P1：FC 去原生 prompt/调试日志；页内对话框 + 组行生成', () => {
  assert.doesNotMatch(src, /prompt\(/, '不得残留原生 prompt');
  assert.doesNotMatch(src, /\[FC\] branch entered/, 'H47 调试 console.log 已清理');
  assert.match(src, /LgPick\(fc_options,"野手选择（FC）","请选择该野手选择局面中出局的跑者/, 'FC 选择走页内对话框');
  assert.match(src, /fc_lines=LgFc\(\{/, 'FC 提交经 fcGroup 生成组行');
  assert.match(src, /D\(fc_lines\[0\],void 0,\{\s*\n\s*lines:fc_lines\.slice\(1\)/, '组行经 D(lines) 写入');
});

test('FC 无跑者出局分支：安全上垒、不计失误、只记打者 FC', () => {
  assert.match(src, /key:"safe",label:"无跑者出局"/, '对话框新增无跑者出局选项');
  assert.match(src, /key:"0",label:"无跑者出局（失误）"/, '失误选项与安全选项统一命名');
  const i = src.indexOf('if(fc_choice==="safe"){');
  assert.ok(i >= 0, 'safe 分支存在');
  const body = src.slice(i, src.indexOf('const fc_base=Number(fc_choice)', i));
  assert.match(body, /pushHitSpray\("FC",0,a\)/, '仍记 FC 落点');
  assert.match(body, /resolveBatterForceAdvance\(\{batterBase:1,runners:l\.runners,batter:r\}\)/, '打者上一垒并按强迫进垒链推进');
  assert.match(body, /applyForcePlanMoves\(fc_plan,/, '只落位强迫链跑者');
  assert.match(body, /startForceQueue\(fc_plan,/, '被迫回本垒跑者进入安全/出局确认');
  assert.match(body, /r\.stats\.batting\.ab=\(r\.stats\.batting\.ab\?\?0\)\+1/, '打者记 AB');
  assert.match(body, /野手选择上垒 \(FC\)/, '日志只记打者野选上垒');
  assert.doesNotMatch(body, /fielding\.(?:e|po|a)\s*=/, '不记失误或 PO/A');
  assert.doesNotMatch(body, /Dn\(/, '不走守备记账');
});

test('共用得分/出局行按原因记账：失误不再写成安打得分', () => {
  assert.match(src, /runCauseLabel as LgRunCauseLabel/, '导入原因文案映射');
  const i = src.indexOf('function recordForcedHomeRun(');
  assert.ok(i >= 0, '强迫回本垒得分助手存在');
  const body = src.slice(i, src.indexOf('function startForceQueue(', i));
  assert.match(body, /LgRunCauseLabel\(runCause,"score"\)/, '得分行按 runCause 取原因');
  assert.match(body, /Bt\(Gt\(runner,label\)\)/, '本垒出局按判定结果记账');
  assert.match(body, /reasonCn:`\$\{ctx\.reasonCn\?\?"本垒"\} · \$\{label\}`/, '本垒出局行带原因前缀与判定');
  assert.doesNotMatch(body, /reasonCn:"安打得分"/, '不得再固定写安打得分');
  assert.doesNotMatch(body, /`安打 · /, '不得再固定写安打前缀');
});

test('观赛日志分类：失误/野选/牺牲打得分行同样识别为得分行', () => {
  assert.ok(layout.includes('失误造成得分') && layout.includes('野选推进得分') && layout.includes('牺牲打得分'), '得分行前缀齐全');
  assert.ok(layout.includes('(?:安打|失误|野选|牺牲打) ·'), '本垒出局行前缀齐全');
});

test('P1/§222：安全进垒原因入文（LgAdvance）', () => {
  assert.match(src, /m\(LgAdvance\(\{reasonCn:s,runner:e,from:t,to:/, '安全进垒带原因前缀');
});
test('P1/§228：牵制链（PICKOFF_OUT 三态）+ CS/触杀封杀归一', () => {
  assert.match(src, /if\(a\?\.type==="PICKOFF_OUT"\)\{/, '牵制出局流（#869 起不再由安全菜单创建，保留旧快照/流程兼容处理）');
  assert.match(src, /if\(e\.id==="out_pk"\)\{[\s\S]{0,300}?type:"RUNNER_OUT_TAG"[\s\S]{0,80}?outType:"pickoff"/, '拖拽「牵制出局」走触杀传球链（pickoff 记账）');
  assert.match(src, /LgPickoff\(\{\s*\n\s*pitcher:Se\.value,runner:P1,from:P2,fielderCode:e,fielder:P0,chain:\["P",e\]/, '三行组生成（投手→守备→跑者）');
  assert.match(src, /LgCs\(\{fielderPos:/, '盗垒死归一（自X盗Y+累计）');
  assert.match(src, /LgOut\(\{reasonCn,runner:a,from:s,to:r,fielderCode:C1\[0\],fielder:m,outsCum:1,total:l\.outs\}\)/, '触杀/封杀归一（H51 链化：单点带名经生成器）');
});

test('换投/互换/补位行：名字带背号（logPlayerName 统一）', () => {
  assert.match(src, /pc\(Y,logPlayerName\(P\)\)/, '换投日志含背号');
  assert.match(src, /fc\(b,logPlayerName\(t\),Y,Y,logPlayerName\(T\),b\)/, '互换日志含背号');
  assert.match(src, /`\$\{b\} \$\{logPlayerName\(T\)\} 补位`/, '补位日志含背号');
});

test('击球出局行：守备位名 + 守备员名(背号)（Un2 注入名字串）', () => {
  assert.match(src, /function Un2\(e,t\)\{/);
  const i2 = src.indexOf('function Un2(e,t){');
  const body2 = src.slice(i2, src.indexOf('\n    }', i2));
  assert.match(body2, /Vt\(V\)/, '按位置解析守备员');
  assert.match(body2, /`\$\{ya\[V\]\?\?V\} \$\{logPlayerName\(Q\)\}`/, '守位名+名(背号)');
  assert.match(src, /Un2\(e,t\)\|\|/, '出局行调用 Un2');
  assert.match(src, /function Un\(u,f,g\)\{[\s\S]*?Array\.isArray\(g\)&&g\.length===l\.length\?g\.join\("→"\)/, 'Un 支持名字串（长度对齐保护）');
});

test('触身/触杀挂接（P1 归一 / H51 链化）：settleRunnerOut 经 LgOut 生成（单点带名+多传数字链），单行无 Bt 双写', () => {
  const i = src.indexOf('function settleRunnerOut(e){');
  assert.ok(i >= 0, 'settleRunnerOut 存在');
  const body = src.slice(i, src.indexOf('function ac(e){', i));
  assert.match(body, /LgOut\(\{reasonCn,runner:a,from:s,to:r,fielderCode:C1\[0\],fielder:m/, '出局行经生成器（单点带名）');
  assert.match(body, /LgOut\(\{reasonCn,runner:a,from:s,to:r,chain:LgNum\(C1\)/, '多传链数字制（如 5-6-2）');
  assert.doesNotMatch(body, /Bt\(Gt\(/, '不得再经 Bt 双写日志');
  const j = src.indexOf('function ac(e){');
  const acBody = src.slice(j, src.indexOf('\n    function ', j + 25));
  assert.ok(!/LgOut\(/.test(acBody), 'ac 为纯推链（完成记账归 settleRunnerOut）');
});

test('触身/四坏推进尾串：强制进垒规则（一垒无人时二垒跑者不生成 2B→3B）', () => {
  const i = src.indexOf('function ei(){');
  const body = src.slice(i, src.indexOf('function ca(){', i));
  assert.match(body, /e&&t&&s\.push\(bn\(2,/, '2B→3B 仅在 1B 有人时生成');
  assert.doesNotMatch(body, /,t&&s\.push\(bn\(2,/, '旧的无条件 2B→3B 形态不得残留');
});

test('评审回归：棒次注入带背号后，_f 匹配与 Watch 解析先归一 (#N)（防「上一棒」合并路径失效）', () => {
  assert.ok(src.includes('const _=m.batterName?.replace(/\\s*\\(#\\d+\\)$/,"")'), '_f 先剥离背号再比较');
  assert.ok(src.includes('_&&_!==e.batterName'), '_f 使用归一后名字比较');
  assert.ok(!src.includes('!(e.batterName&&m.batterName&&m.batterName!==e.batterName)'), '旧严格相等守卫不得残留');
  const watch = fs.readFileSync(new URL('../src/views/admin/LiveGameWatch.js', import.meta.url), 'utf8');
  assert.ok(watch.includes('(a.batterName??"").replace(/\\s*\\(#\\d+\\)$/,"")'), 'Watch $e 比较前同样剥离背号');
});

test('评审采纳（P1 更新 / H51 链化）：出局完成归 settleRunnerOut 走生成器；TAG 出局可用名字串', () => {
  assert.match(src, /LgOut\(\{reasonCn,runner:a,from:s,to:r,fielderCode:C1\[0\],fielder:m,outsCum:1,total:l\.outs\}\)/, '出局完成经生成器归一（名(背号)内联）');
  assert.ok(src.includes('o||nu([S])'), 'TAG 分支优先名字串（缺省回退数字形态）');
});
