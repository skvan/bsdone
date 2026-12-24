// 实时观赛场地布局工具（liveGameFieldLayout-DJuYzcav）——行为保真移植，正文逐字保留短名
// 逐字对应：wt/E/Dt/Kt/M/it/Xt/zt/qt/Yt/Ut/ct/Ct=文案与坐标常量、
//   K=buildPitchBlocks、A=parseHeaderLine、g=composeLineText、Zt=sortByPositionOrder、Vt=buildFieldLayout、
//   Ht=countPitchLines、I=getLineTail、Ft=extractPitchLines、Ot=isMetaLine、F=getLineHead、W=groupLinesIntoBlocks、
//   Mt=normalizeLineList、Gt=getFinalCount、jt=PITCHER_BALL_POSITION

import{ normalizePositionCode as N } from './starterFieldingValidation.js';
var Z=/\s*·\s*坐标\(\d+,\s*\d+\)/g;
function x(e){
  return e.replace(Z,"").replace(/\s+$/,"")
}
function F(e){
  return x(typeof e=="string"?e:e.head)
}
function I(e){
  return typeof e=="string"?void 0:e.tail
}
function Y(e){
  return typeof e=="string"?!0:e.showInPbp!==!1
}
function Ot(e){
  return typeof e=="object"&&e.showInPbp===!1
}
function q(e){
  const t=I(e);
  return g(F(e),t)
}
var _={
  1:"投手",2:"捕手",3:"一垒手",4:"二垒手",5:"三垒手",6:"游击手",7:"左外野",8:"中外野",9:"右外野"
}
,J={
  左飞:"左外野飞球",右飞:"右外野飞球",中飞:"中外野飞球",游飞:"游击后方飞球",一飞:"一垒后方飞球",二飞:"二垒后方飞球",三飞:"三垒后方飞球",投飞:"投手前方飞球",捕飞:"捕手后方飞球"
};
function $(e){
  const t=e.split("-").map(n=>n.trim()).filter(Boolean).map(n=>_[n]??n);
  return t.length?t.reduce((n,r,s)=>s===0?r:`${n}传${r}`,""):e
}
function R(e){
  let t=e.trim();
  return t=t.replace(/(\d+(?:-\d+)+)\s*传杀\s*\d+(?:\d+)?滚地出局/g,(n,r)=>`${$(r)}刺杀出局`),t=t.replace(/(\d+(?:-\d+)+)\s*接杀\s*\d+(?:\d+)?滚地出局/g,(n,r)=>`${$(r)}接杀滚地球出局`),t=t.replace(/(\d+(?:-\d+)+)\s*传杀\s*双杀/g,(n,r)=>`${$(r)}传杀双杀`),t=t.replace(/(\d+(?:-\d+)+)\s*传杀\s*牺飞/g,(n,r)=>`${$(r)}传杀犠飞`),t=t.replace(/(\d+(?:-\d+)+)\s*传杀\s*牺牲触击/g,(n,r)=>`${$(r)}传杀牺牲触击`),t=t.replace(/(\d+(?:-\d+)+)\s*接杀\s*牺飞/g,(n,r)=>`${$(r)}接杀犠飞`),t=t.replace(/(\d+(?:-\d+)+)\s*接杀\s*牺牲触击/g,(n,r)=>`${$(r)}接杀牺牲触击`),t=t.replace(/^(\d+)\s*接杀\s*(左飞|右飞|中飞|游飞|一飞|二飞|三飞|投飞|捕飞)出局/,(n,r,s)=>`${_[r]??r}接杀${J[s]??s}出局`),t=t.replace(/^(\d+)\s*接杀\s*触杀出局/,(n,r)=>`${_[r]??r}触杀出局`),t=t.replace(/\b(\d+(?:-\d+)+)\b/g,n=>$(n)),t=t.replace(/^(\d+)\s*接杀/g,(n,r)=>`${_[r]??r}接杀`),t
}
function Q(e){
  const t=e.trim();
  return t.startsWith("击出")?t.replace(/到到/g,"到"):t.startsWith("落到")?`击出滚地球到${t.slice(2)}`:/^(?:滚地球|强袭滚地球|飞球|平飞球|短打|内野高飞球)到/.test(t)?`击出${t}`:/^(?:滚地球|强袭滚地球|飞球|平飞球|短打|内野高飞球)$/.test(t)?`击出${t}`:`击出${t}`
}
var tt=/^(一垒安打|二垒安打|三垒安打|全垒打(?:\s+\d+分)?|场内全垒打(?:\s+\d+分)?|一安 \(1B\)|二安 \(2B\)|三安 \(3B\)|全垒打 \(HR\)|场内全垒打 \(IPHR\))$/;
function et(e){
  return e.replace(/一安 \(1B\)/g,"一垒安打").replace(/二安 \(2B\)/g,"二垒安打").replace(/三安 \(3B\)/g,"三垒安打").replace(/全垒打 \(HR\)/g,"全垒打").replace(/场内全垒打 \(IPHR\)/g,"场内全垒打")
}
function nt(e){
  const t=e.split("，").map(o=>o.trim()).filter(Boolean);
  if(t.length<2)return null;
  const n=/^(?:滚地球|强袭滚地球|飞球|平飞球|短打|内野高飞球)(?:到|$)|^落到|^击出/,r=t.findIndex(o=>tt.test(o)),s=t.findIndex((o,a)=>a!==r&&n.test(o));
  if(r===-1||s===-1)return null;
  const i=et(t[r]);
  return`${Q(t[s])}。${i}`
}
function rt(e){
  const t=nt(e);
  if(t)return t;
  const n=e.split("，").map(c=>c.trim()).filter(Boolean);
  if(n.length<2)return R(e);
  const r=/^(?:滚地球|强袭滚地球|飞球|平飞球|短打|内野高飞球)(?:到|$)|^落到/,s=/(传杀|接杀|出局|上垒|失误|失策|牺牲|双杀|三杀)/,i=n.findIndex(c=>r.test(c)),o=n.findIndex(c=>s.test(c)&&!r.test(c));
  if(i===-1||o===-1)return n.map(R).join("，");
  const a=n[i];
  return`${a.startsWith("落到")?`击出滚地球到${
    a.slice(2)
  }
  `:a.startsWith("击出")?a:`击出${
    a
  }
  `}。${n.filter((c,l)=>l!==i).map(R).join("，")}`
}
var st=/[，,]?\s*本棒次(\d+)人出局[，,]\s*(?:共|已累计)(\d+)人出局\s*$/;
function it(e,t){
  return`本棒次${e}人出局，已累计${t}人出局`
}
function ot(e){
  const t=e.trim(),n=t.match(new RegExp(`^(.*?)(${st.source})$`,"su"));
  if(!n)return{
    body:t,outsSuffix:null
  };
  const r=n[1].replace(/[。，,\s]+$/,"").trim(),s=Number(n[3])||0,i=Number(n[4])||0;
  return s<=0||i<=0?{
    body:t,outsSuffix:null
  }
  :{
    body:r,outsSuffix:it(s,i)
  }
  
}
function at(e,t){
  return t?`${e.replace(/[，,]\s*$/,"").trim()}，${t}`:e
}
function ct(e){
  let t=e.replace(/[；;]/g,"，").trim();
  return t.startsWith("垒上推进：")&&(t=t.slice(5).trim()),t.split("，").map(n=>lt(n.trim())).filter(Boolean).join("，")
}
function lt(e){
  if(!e)return"";
  if(/^(?:一垒|二垒|三垒)跑者\s+/.test(e))return e;
  const t=e.match(/^(.+?)\s+进二垒$/);
  if(t)return M(1,t[1].trim(),2);
  const n=e.match(/^(.+?)\s+进三垒$/);
  return n?M(2,n[1].trim(),3):e
}
var ut={
  1:"一垒跑者",2:"二垒跑者",3:"三垒跑者"
}
,C={
  1:"一垒",2:"二垒",3:"三垒",4:"本垒"
};
function M(e,t,n){
  const r=ut[e],s=t.trim()||"跑者";
  return n===4?`${r} ${s} 回本垒得分`:n===e?`${r} ${s} 留在${C[n]}`:`${r} ${s} 进${C[n]} — 安全`
}
function ft(e){
  const t=e.match(/^拖拽进垒 · (?:安全|出局) · (.+?)(?: — .*)?$/);
  if(!t)return e;
  const n=t[1].trim(),r=n.match(/^(.+?) 回本垒得分$/);
  if(r)return`${r[1]} 回本垒得分`;
  const s=n.match(/^(.+?) 保持在(一垒|二垒|三垒)$/);
  if(s)return`${s[1]} 留在${s[2]}`;
  const i=n.match(/^(.+?) 进到(一垒|二垒|三垒)$/);
  if(i)return`${i[1]} 进${i[2]}`;
  const o=n.match(/^(.+?) — /);
  return o?o[1].trim():n
}
function B(e){
  let t=x(e);
  const n=A(t.trim());
  n&&(t=n.text),t=ft(t),t=t.replace(/一安 \(1B\)/g,"一垒安打").replace(/二安 \(2B\)/g,"二垒安打").replace(/三安 \(3B\)/g,"三垒安打").replace(/全垒打 \(HR\)/g,"全垒打").replace(/场内全垒打 \(IPHR\)/g,"场内全垒打"),t=t.replace(/\s*·\s*/g,"，"),t=t.replace(/飞向/g,"到").replace(/落点/g,"到"),t=t.replace(/到到/g,"到");
  const r=E(t),{
    body:s,outsSuffix:i
  }
  =ot(r.batterName?r.body||"":t),o=at(rt(s),i);
  if(!r.batterName)return o;
  const a=r.position?`${r.position} `:"",c=r.order!=null?`第${r.order}棒 ${a}`:"",l=t.includes("：")?"：":":";
  return c?`${c}${r.batterName}${l} ${o}`:`${r.batterName}${l} ${o}`
}
function g(e,t){
  const n=B(e);
  return t?`${n}，${ct(t)}`:n
}
function mt(e,t){
  let n=e.trim();
  for(let r=0;
  r<2;
  r++)if(n=n.replace(/^第\d+棒\s*(?:[A-Z0-9]{1,3}\s+)?[^:]+:\s*/,""),t){
    const s=t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    n=n.replace(new RegExp(`^${s}\\s*[:：]\\s*`),"")
  }
  return n.trim()
}
function E(e){
  let t=e.trim(),n;
  const r=t.match(/^第(\d+)棒\s*(.*)$/);
  r&&(n=Number(r[1]),t=r[2].trim());
  let s;
  const i=t.match(/^([A-Z]{1,3})\s+/);
  i&&(s=i[1],t=t.slice(i[0].length).trim());
  const o=t.match(/^(.+?)[:：]\s*(.*)$/s);
  return o?{
    order:n,position:s,batterName:o[1].trim(),body:o[2].trim()
  }
  :{
    order:n,position:s,body:t
  }
  
}
function pt(e,t){
  const n=g(e,t),r=E(n),s=mt(B(r.body||n),r.batterName);
  if(r.order!=null&&r.batterName){
    const i=r.position?`${r.position} `:"";
    return{
      title:`第${r.order}棒 ${i}${r.batterName}`,summary:s
    }
    
  }
  return{
    title:n.length>72?`${n.slice(0,72)}…`:n,summary:""
  }
  
}
function H(e){
  const t=B(e),n=t.match(/全垒打\s*(\d+)\s*分/);
  if(n)return Math.max(1,Number(n[1])||1);
  const r=(t.match(/回本垒得分/g)??[]).length;
  if(r>0)return r;
  const s=t.match(/(?:得|拿下|带回)\s*(\d+)\s*分/);
  return s?Math.max(1,Number(s[1])||1):0
}
function Ct(e,t){
  return`(B${e}-S${t})`
}
function k(e){
  const t=e.match(/\(B(\d+)-S(\d+)\)/);
  return t?{
    balls:Number(t[1])||0,strikes:Number(t[2])||0
  }
  :null
}
function V(e){
  const t=e.trim();
  if(/四坏保送|故意四坏保送/.test(t)){
    const i=k(t);
    return i?`4-${i.strikes}`:`4-${t.match(/\(S(\d+)\)/)?.[1]??"0"}`
  }
  const n=k(t);
  if(n)return`${n.balls}-${n.strikes}`;
  const r=t.match(/\(B(\d+)\)/),s=t.match(/\(S(\d+)\)/);
  return!r&&!s?null:`${r?.[1]??"0"}-${s?.[1]??"0"}`
}
function dt(e,t,n){
  const r=k(e);
  if(r)return r;
  if(/四坏保送|故意四坏保送/.test(t))return{
    balls:4,strikes:n.strikes
  };
  const s=e.match(/\(B(\d+)\)/),i=e.match(/\(S(\d+)\)/);
  let o=n.balls,a=n.strikes;
  return s&&(o=Number(s[1])||0),i&&(a=Number(i[1])||0),!s&&!i&&(/坏球/.test(t)&&!/四坏保送|故意四坏保送/.test(t)?o=Math.min(4,n.balls+1):/^好球|挥空/.test(t)||/第三好球/.test(t)?a=Math.min(3,n.strikes+1):/击出界外球|界外球/.test(t)&&a<2&&(a=n.strikes+1)),/第三好球/.test(t)&&(a=Math.max(a,3)),{
    balls:o,strikes:a
  }
  
}
function X(e){
  let t={
    balls:0,strikes:0
  };
  const n=[];
  for(const r of e){
    const s=L(r.text,r.tail),i=r.text.trim();
    if(!/(坏球|好球|挥空|界外|触身|四坏保送|故意四坏保送|第三好球)/.test(s)){
      n.push(V(i));
      continue
    }
    t=dt(i,s,t),n.push(`${t.balls}-${t.strikes}`)
  }
  return{
    perLine:n,final:t
  }
  
}
function bt(e){
  const t=F(e);
  return(A(t)?.text??t).includes("比赛开始")
}
function Mt(e){
  if(!Array.isArray(e))return[];
  const t=[];
  let n=!1;
  for(const r of e){
    let s;
    if(typeof r=="string")s=x(r);
    else if(r&&typeof r=="object"&&"head"in r&&typeof r.head=="string"){
      const i=r,o=x(i.head);
      i.tail||i.showInPbp===!1||Array.isArray(i.lines)||i.customReason?s={
        head:o,...i.tail?{
          tail:i.tail
        }
        :{
          
        }
        ,...i.showInPbp===!1?{
          showInPbp:!1
        }
        :{
          
        }
        ,...Array.isArray(i.lines)?{
          lines:i.lines
        }
        :{
          
        }
        ,...i.customReason?{
          customReason:i.customReason
        }
        :{
          
        }
        
      }
      :s=o
    }
    else s=String(r);
    if(bt(s)){
      if(n)continue;
      n=!0,typeof s=="string"?s={
        head:s,showInPbp:!1
      }
      :s={
        ...s,showInPbp:!1
      }
      
    }
    t.push(s)
  }
  return t
}
function A(e){
  const t=e.match(/^\[([^\]]*)\]\s*\[(\d+)(上|下)\]\s*([\s\S]*)$/);
  return t?{
    time:t[1],inning:Number(t[2]),half:t[3]==="上"?"top":"bottom",text:t[4].trim()
  }
  :null
}
function U(e){
  return[...e].reverse().filter(t=>Y(t))
}
function W(e){
  const t={
    
  }
  ,n=[];
  for(const r of U(e)){
    const s=F(r),i=I(r),o=A(s);
    if(!o){
      n.push(q(r));
      continue
    }
    const a=i?{
      ...o,tail:i
    }
    :o;
    t[o.inning]||(t[o.inning]={
      top:[],bottom:[]
    }
    );
    const c=t[o.inning];
    o.half==="top"?c.top.push(a):c.bottom.push(a)
  }
  return{
    blocks:t,unc:n,inningNumbers:Object.keys(t).map(Number).sort((r,s)=>s-r)
  }
  
}
function j(e){
  return e.replace(/\s*\(B\d+-S\d+\)\s*$/g,"").replace(/\s*\([BS]\d+\)\s*$/g,"").trim()
}
function ht(e){
  const t=L(e);
  return t==="比赛开始"||/^---\s*\d+局/.test(t)||/^攻守交换/.test(t)
}
function $t(e){
  const t=E(B(e));
  if(t.order==null)return!1;
  const n=j(t.body.trim());
  return n?!!(/^挥空$/.test(n)||/^击出界外球$/.test(n)||/^第三好球（挥空）/.test(n)):!1
}
function y(e){
  return/第\d+棒/.test(e)&&!$t(e)
}
function Pt(e,t){
  const n=t.trim();
  if(!e.trim()||!n)return e.trim();
  const r=n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return e.split("，").map(s=>s.trim()).filter(Boolean).filter(s=>!(new RegExp(`^(?:一垒|二垒|三垒)跑者(?:\\s+(?:一垒|二垒|三垒)跑者)*\\s+${r}(?:\\s|$)`).test(s)||new RegExp(`^${r}\\s+(?:回本垒得分|进(?:一垒|二垒|三垒)|留在(?:一垒|二垒|三垒))$`).test(s))).join("，")
}
function wt(e,t,n){
  const r=Pt(e??"",n).trim(),s=t.trim();
  return!s||r.includes(s)?r:r?`${r}，${s}`:s
}
function Dt(e){
  return y(e)
}
function v(e){
  return/^投手[:：]/.test(e.trim())
}
function Lt(e){
  const t=e.trim();
  return/^投手.*(?:更换|登板)/.test(t)||/^换人[:：]/.test(t)||/^教练暂停[:：]/.test(t)||/^[A-Z1-9]+\s+[\u4e00-\u9fa5]+(?:\s+[\u4e00-\u9fa5]+)?\s*(?:换为|补位)/.test(t)||/^投手.*牵制死/.test(t)
}
function Bt(e){
  const t=e.trim();
  return/^(?:守备失误|传球失误|同一play内失误|失误后推进|暴传失误|牵制失误)[：:]/.test(t)
}
function w(e){
  return Lt(e)||Bt(e)
}
function gt(e){
  const t=e.trim();
  // 与 liveGameLogTexts.runCauseLabel 的得分行/出局行前缀保持同步
  return/^(?:安打得分|失误造成得分|野选推进得分|牺牲打得分)/.test(t)||/^(?:安打|失误|野选|牺牲打) ·/.test(t)||/^保送挤回/.test(t)
}
// #399/#457：独立得分行识别——「{原因}：{垒}跑者 {名} (#N) 回本垒得分[（打者：N打点）]」
//（英文「{Reason}: {base} runner {name} (#N) scores[(Batter: N RBI)]」）。
// 只匹配独立写入的得分行；tail 合并形态（满垒保送挤回得分文本在打席行 tail 内）不进入块行，天然不命中。
function isPlateScoreRow(e){
  const t=String(e||"").trim();
  return/(?:一垒|二垒|三垒)跑者\s+.+\s+回本垒得分/.test(t)||/(?:1B|2B|3B)\s+runner\s+.+\s+scores\b/i.test(t)
}
// 行尾打点引用的归责打者名：「…（T2P3：1打点）」/「… (T2P3: 1 RBI)」；无引用返回 null。
// 只按行尾注记轨（中文全角/英文半角）右端锚定，再回扫到与末位右括号配对的首个左括号取括号内文本：
// 打者名含同轨括号（如 陈（Oscar）/ Chen (Oscar)）也能取全名；注记前的前缀含括号（如「（有打点）」）不受影响。
function parseScoreCreditRef(e){
  const t=String(e||"").trim();
  const zh=t.match(/[：:]\s*\d+\s*打点\s*[）]\s*$/),n=zh||t.match(/:\s*\d+\s*RBI\s*[)]\s*$/i);
  if(!n)return null;
  const L=zh?"（":"(",R=zh?"）":")";
  let b=0,o=-1;
  for(let k=t.length-1;k>=0;k--){
    const c=t[k];
    if(c===R)b++;
    else if(c===L&&--b===0){o=k;break}
  }
  if(o<0||o>n.index)return null;
  const name=t.slice(o+1,n.index).trim();
  return name||null
}
// 行尾注记原文是否指向当前块打者（引用解析失败时的兜底防误搬）：[（(]打者名[：:] N (打点|RBI)[）)]$
function isSelfCreditNote(e,c0){
  const t=String(e||"").trim();
  if(!c0||!/[）)]$/.test(t))return!1;
  const esc=c0.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return new RegExp(`[（(]${esc}[：:]\\s*\\d+\\s*(?:打点|RBI)[）)]$`,"i").test(t)
}
// 得分跑者的原垒位（供源块快照扣除）；解析不到返回 null
function parseScoredBase(e){
  const t=String(e||"").trim();
  return/三垒跑者|3B\s+runner/i.test(t)?3:/二垒跑者|2B\s+runner/i.test(t)?2:/一垒跑者|1B\s+runner/i.test(t)?1:null
}
// 无打点引用时可回退「最近已关打席块」的前缀家族：
// ① 上一棒内推进家族（菜单语义＝得分发生在上一棒，必然归属上一打席；含「上一棒战术结果内推进」）；
// ② gt() 得分行家族（确认队列在打席行之后写入的安打得分/失误造成得分/野选推进得分/牺牲打得分/保送挤回）；
// ③ 英文对应前缀（须与 liveGameLogTexts.js 的 advanceText/runCauseLabel en 分支人工同步，同 gt() 的 runCauseLabel 同步声明）。暴投 (WP)/捕逸 (PB)/盗垒等当前打席窗口内的拖拽得分不在门控内，保持原位不动。
function isRetroScoreFamily(e){
  const t=String(e||"").trim();
  return/^上一棒(?:战术结果)?内推进/.test(t)||gt(t)||/^advanced on previous play/i.test(t)||/^scored on (?:hit|error|fielder's choice|sacrifice)/i.test(t)
}
// #399/#457：独立得分行按打席键归责（跨块回移）。
// 扫描块 lines（全量快照）：上一棒内推进家族行同时存在于 pitchLines，而 gt 家族行（确认队列
// 在打席行之后写入的安打得分/失误造成得分/野选推进得分/牺牲打得分）已被 s() 的 gt 过滤器
// 滤出 pitchLines、只留在 lines，故归责必须以 lines 为源，否则 gt 家族行永远扫不到。
// 规则：行尾打点引用的打者名 → 向前找最近同名打席块（batterName 去背号后精确匹配；
// 引用指向源块自身时行已归属正确，不动）；引用缺失或匹配失败且前缀属回退家族 → 回退最近已关打席块；
// 其余（暴投/捕逸/盗垒等当前窗口拖拽得分）保持原位。
// 移动＝从源块 lines（及 pitchLines 若含）摘除，目标块 lines 按时序追加；非 gt 家族行同时进
// 目标块 pitchLines（pitch item 可见），gt 家族行保持「只入 lines」的既有隐藏语义（显示走右侧得分记录面板）。
// 源块登记 retroScoredBases，供头部垒包快照扣除（resolveAtBatGroupBases）。
// 在 t.reverse() 之前按时间序执行：目标必为更早的已关打席块，天然避免对已移行重复处理。
function attributePlateScoreRows(t){
  for(let j=0;j<t.length;j++){
    const e=t[j],n=e.lines;
    if(!Array.isArray(n)||!n.length)continue;
    const c0=e.batterName?String(e.batterName).replace(/\s*\(#\d+\)$/,""):null,r=[];
    for(let s=0;s<n.length;s++){
      const i=n[s];
      if(!i||!isPlateScoreRow(i.text))continue;
      const o=parseScoreCreditRef(i.text);
      if(c0&&(o===c0||(!o&&isSelfCreditNote(i.text,c0))))continue;
      let a=-1;
      if(o)for(let l=1;j-l>=0&&a<0;l++){
        const c=t[j-l];
        c.batterName&&String(c.batterName).replace(/\s*\(#\d+\)$/,"")===o&&(a=j-l)
      }
      if(a<0&&(o||isRetroScoreFamily(i.text)))for(let l=1;j-l>=0&&a<0;l++)t[j-l].batterName&&(a=j-l);
      a>=0&&a<j&&r.push({
        row:i,target:a
      })
    }
    for(const{row:i,target:o}of r){
      const a=e.lines.indexOf(i);
      a>=0&&e.lines.splice(a,1);
      const c=Array.isArray(e.pitchLines)?e.pitchLines.indexOf(i):-1;
      c>=0&&e.pitchLines.splice(c,1);
      const l=t[o];
      l.lines.push(i),gt(i.text)||l.pitchLines.push(i);
      const u=parseScoredBase(i.text);
      u&&(e.retroScoredBases||(e.retroScoredBases={}),e.retroScoredBases[u]=!0)
    }
  }
}
// #399/#457 评审 Minor-1：归责摘走孤儿块唯一得分行后，「本棒进行中」兜底孤儿块（无真实
// 打席键，order 为空）可能 lines/pitchLines 全空，会被块视图（pbp-atbat-collapse）渲染成
// 空折叠项——在此剔除。解析出打席键的孤儿块（title=第N棒）与全部正常打席块一律保留；
// metaLines/pitcherLine/pitcherName 均为缓冲行子集，lines 全空时必为空，无需另判。
// 右侧得分记录面板/timeline 走 groupLinesIntoBlocks 不经此处，不受影响；块视图各消费方
// （Et/oe/ct/pt/we/K/ye）均对存活块迭代，空块剔除无空引用风险。
function Cn(t){
  for(let e=t.length-1;e>=0;e--){
    const n=t[e];
    n.order==null&&!n.lines.length&&!n.pitchLines.length&&t.splice(e,1)
  }
}
function St(e){
  const t=e.trim();
  if(v(t))return t.replace(/^投手[:：]\s*/,"").trim()||void 0;
  if(!/^第\d+棒/.test(t))return t.match(/^(.+?)[:：]\s*(?:坏球|好球|挥空|界外|触身|第三好球|暴投|投手|先前)/)?.[1]?.trim()
}
function L(e,t,n){
  const r=g(e,t);
  if(n?.isMeta)return r.trim();
  const s=r.split("，")[0];
  let i=(s.match(/^[^:：]+[:：]\s*(.+)$/)?.[1]??s).trim();
  return i=j(i),i
}
function Gt(e){
  return X(e).final
}
function K(e){
  const t=[];
  let n=[],r=0;
  const s=()=>{
    if(!n.length)return;
    let i=-1;
    for(let u=n.length-1;
    u>=0;
    u--)if(y(n[u].text)){
      i=u;
      break
    }
    const o=i>=0?n.slice(0,i):n,a=o.filter(u=>!v(u.text)&&!gt(u.text)&&!ht(u.text)&&!w(u.text)),c=o.filter(u=>w(u.text));
    let l;
    for(const u of o){
      const b=St(u.text);
      if(b){
        l=b;
        break
      }
      
    }
    const f=o.find(u=>v(u.text))?.text;
    let m="",p="",d,h,P;
    if(i>=0){
      const u=n[i],b=pt(u.text,u.tail);
      m=b.title,p=b.summary;
      const S=E(g(u.text,u.tail));
      d=S.order,h=S.position,P=S.batterName
    }
    else{
      for(let u=n.length-1;
      u>=0;
      u--){
        const b=E(B(n[u].text));
        if(b.order!=null&&b.batterName){
          d=b.order,h=b.position,P=b.batterName;
          const S=b.position?`${b.position} `:"";
          m=`第${b.order}棒 ${S}${b.batterName}`;
          break
        }
        
      }
      m||(m="本棒进行中")
    }
    t.push({
      key:`ab-${r++}`,title:m,summary:p,order:d,position:h,batterName:P,pitcherName:l,pitcherLine:f?B(f):void 0,metaLines:c,pitchLines:a,lines:[...n]
    }
    ),n=[]
  };
  for(const i of e)n.push(i),y(i.text)&&s();
  return s(),attributePlateScoreRows(t),Cn(t),t.reverse()
}
function D(e){
  const t=L(e);
  return/四坏保送|故意四坏保送/.test(t)
}
function Et(e){
  return/^四坏\s*\(BB\)/.test(e.trim())
}
function _t(e){
  const t=e.trim().replace(/^四坏\s*\(BB\)\s*[,，]?\s*/,"").trim();
  return t?`坏球(BB)，四坏保送上垒${t.startsWith("垒上推进")?"。":"，"}${t}`:"坏球(BB)，四坏保送上垒"
}
function xt(e){
  return/坏球|触身|四坏保送|故意四坏保送/.test(e)?"ball":/好球|挥空|第三好球|界外/.test(e)?"strike":null
}
function yt(e){
  if(!e)return{
    balls:null,strikes:null
  };
  const t=e.match(/(?:B(\d+)-S(\d+))|(?:(\d+)-(\d+))/);
  if(t)return t[1]!=null?{
    balls:Number(t[1]),strikes:Number(t[2])
  }
  :{
    balls:Number(t[3]),strikes:Number(t[4])
  };
  const n=e.match(/B(\d+)/),r=e.match(/S(\d+)/);
  return{
    balls:n?Number(n[1]):null,strikes:r?Number(r[1]):null
  }
  
}
function Ft(e){
  const t=e.summary.trim(),n=!!t&&Et(t)&&e.pitchLines.some(l=>D(l.text)),r=n?e.pitchLines.filter(l=>!D(l.text)):e.pitchLines,{
    perLine:s,final:i
  }
  =X(r);
  let o=0,a=0;
  const c=r.map((l,f)=>{
    const m=s[f]??V(l.text),p=L(l.text,l.tail),d=yt(m),h=d.balls??o,P=d.strikes??a;
    let u=null;
    return h>o?u="ball":P>a?u="strike":u=xt(p),o=h,a=P,{
      key:`p-${f}`,label:p,countText:m,...d,pitchType:u
    }
    
  }
  );
  if(n){
    const f=a,m=`B4-S${f}`,p=_t(t);
    return c.push({
      key:"walk-close",label:p,countText:m,balls:4,strikes:f,pitchType:"ball"
    }
    ),c
  }
  if(t){
    const l=i.strikes<3,f=l?i.strikes+1:i.strikes,m=`${i.balls}-${f}`;
    c.push({
      key:"outcome",label:t,countText:m,balls:i.balls,strikes:f,pitchType:l?"strike":null
    }
    )
  }
  if(e.lines.length>0)for(let l=0;
  l<e.metaLines.length;
  l++){
    const f=e.metaLines[l],m=e.lines.indexOf(f);
    if(m<0){
      c.push({
        key:`meta-${l}`,label:L(f.text,f.tail,{
          isMeta:!0
        }
        ),countText:null,balls:null,strikes:null,pitchType:null,isMeta:!0
      }
      );
      continue
    }
    let p=c.length;
    for(let d=0;
    d<r.length;
    d++){
      const h=e.lines.indexOf(r[d]);
      if(h>=0&&h>=m){
        p=d;
        break
      }
      
    }
    c.splice(p,0,{
      key:`meta-${l}`,label:L(f.text,f.tail,{
        isMeta:!0
      }
      ),countText:null,balls:null,strikes:null,pitchType:null,isMeta:!0
    }
    )
  }
  return c
}
function Ht(e){
  return Ft(e).filter(t=>!t.isMeta).length
}
function G(e){
  return`${e.inning}-${e.half}-${e.time}-${e.text}-${e.tail??""}`
}
function z(e){
  for(let t=e.lines.length-1;
  t>=0;
  t--){
    const n=e.lines[t];
    if(y(n.text))return n
  }
  
}
function At(e){
  const t=W(e),n=Object.keys(t.blocks).map(Number).sort((o,a)=>o-a);
  let r=0,s=0;
  const i=new Map;
  for(const o of n)for(const a of["top","bottom"]){
    const c=K(t.blocks[o]?.[a]??[]).slice().reverse();
    for(const l of c){
      const f=z(l);
      if(!f)continue;
      const m=H(g(f.text,f.tail));
      a==="top"?r+=m:s+=m,i.set(`${o}-${a}-${l.key}`,{
        awayScore:r,homeScore:s
      }
      )
    }
    
  }
  return i
}
function Vt(e){
  const t=W(e),n=At(e),r=U(e),s=new Map;
  r.forEach((a,c)=>{
    const l=F(a),f=I(a),m=A(l);
    if(!m)return;
    const p=f?{
      ...m,tail:f
    }
    :m;
    s.set(G(p),c)
  }
  );
  const i=[];
  let o=0;
  for(const a of t.inningNumbers)for(const c of["top","bottom"]){
    const l=t.blocks[a]?.[c]??[];
    for(const f of K(l)){
      const m=z(f);
      if(!m||H(g(m.text,m.tail))<=0)continue;
      const p=`${a}-${c}-${f.key}`,d=n.get(p)??{
        awayScore:0,homeScore:0
      }
      ,h=s.get(G(m))??o++;
      i.push({
        id:`score-${p}`,inning:a,half:c,group:f,awayScore:d.awayScore,homeScore:d.homeScore,recordedAt:h
      }
      )
    }
    
  }
  return i.sort((a,c)=>c.recordedAt-a.recordedAt)
}
var T=["P","C","1B","2B","3B","SS","LF","CF","RF"],O=["P","C","1B","2B","3B","SS","LF","CF","RF","XF","XF1","XF2"],Rt=["1B","2B","SS","3B","P","C","LF","CF","RF"],Nt=["1B","2B","SS","3B","P","C","LF","CF","RF","XF"],kt=["1B","2B","SS","3B","P","C","LF","XF1","CF","XF2","RF","XF"],Xt={
  P:1,C:2,"1B":3,"2B":4,"3B":5,SS:6,LF:7,CF:8,RF:9,XF:10,XF1:10,XF2:11
}
,Ut={
  "1B":{
    x:375,y:405
  }
  ,"2B":{
    x:320,y:330
  }
  ,SS:{
    x:160,y:330
  }
  ,"3B":{
    x:115,y:405
  }
  ,P:{
    x:240,y:425
  }
  ,C:{
    x:240,y:580
  }
  ,LF:{
    x:75,y:230
  }
  ,CF:{
    x:240,y:150
  }
  ,RF:{
    x:405,y:230
  }
  ,XF:{
    x:240,y:270
  }
  ,XF1:{
    x:158,y:190
  }
  ,XF2:{
    x:322,y:190
  }
  
};
var Wt=40/2,jt={
  x:240,y:448
}
,Kt={
  1:{
    x:352.5,y:445.5
  }
  ,2:{
    x:240,y:333
  }
  ,3:{
    x:127.5,y:445.5
  }
  
}
,zt={
  x:240,y:555
};
function vt(e,t,n){
  const r=n==="SOFTBALL"?O:T,s=N(e),i=N(t),o=r.indexOf(s),a=r.indexOf(i);
  return o<0&&a<0?0:o<0?1:a<0?-1:o-a
}
function It(e,t){
  const n=t==="SOFTBALL"?O:T;
  return e.filter(r=>n.includes(N(r.position)))
}
function Zt(e,t){
  return[...It(e,t)].sort((n,r)=>vt(n.position,r.position,t))
}
function Yt(e){
  return e==="SOFTBALL"?O:T
}
function qt(e,t){
  return e!=="SOFTBALL"?Rt:(t??0)>=11?kt:Nt
}

export {
  wt as appendTextSuffix,
  E as parseBatterLine,
  Dt as isBattingOrderLine,
  Kt as BASE_COORDS,
  M as buildRunnerAdvanceText,
  it as buildOutsSummary,
  Xt as POSITION_INDEX_MAP,
  zt as HOME_PLATE_POSITION,
  qt as getFieldingConfig,
  Yt as getPositionOptions,
  Ut as FIELDER_COORDS,
  ct as normalizePlayText,
  Ct as formatCountText,
  K as buildPitchBlocks,
  A as parseHeaderLine,
  g as composeLineText,
  Zt as sortByPositionOrder,
  Vt as buildFieldLayout,
  Ht as countPitchLines,
  I as getLineTail,
  Ft as extractPitchLines,
  Ot as isMetaLine,
  F as getLineHead,
  W as groupLinesIntoBlocks,
  Mt as normalizeLineList,
  Gt as getFinalCount,
  jt as PITCHER_BALL_POSITION,
};
