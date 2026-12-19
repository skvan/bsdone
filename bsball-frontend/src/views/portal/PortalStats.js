// PortalStats —— 行为保真移植自编译产物 Stats-C7x8tpLY（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as Ol, ElRadioButton as Bl, ElPagination as Dl, ElIcon as Ml, ElTableColumn as Hl, ElInput as Nl, ElPopover as Ul, ElTable as Gl, ElTabs as Kl, ElOption as Yl, ElButton as Wl, ElTabPane as jl, ElBadge as Xl, ElSelect as Zl, ElCheckbox as Cb, vLoading as ql, ElTooltip as en } from 'element-plus';
import { nextTick as N, createElementBlock as A, defineComponent as zl, createTextVNode as G, computed as Z, toDisplayString as k, createElementVNode as F, unref as i, normalizeClass as ot, createBlock as x, ref as n, createVNode as s, withDirectives as bt, openBlock as d, withCtx as r, onUnmounted as Ql, Fragment as we, resolveComponent as $l, watch as z, onMounted as Jl, renderList as ze, createCommentVNode as ge } from 'vue';
import { Setting as Vl } from '@element-plus/icons-vue';
import { useI18n as tn } from 'vue-i18n';
import { useRouter as an, useRoute as ln } from 'vue-router';
import { isPortalGuideDismissed as va } from '../../utils/portalGuide';
import { STATS_PAGE_SIZE_OPTIONS as wt } from '../../utils/statsPageSize';
import { parseStatsPageSize as Na } from '../../utils/statsPageSize';
import { FIELD_SETTINGS_GUIDE_SYNC_KEY as Ua } from '../../utils/portalSyncKeys';
import { STATS_PAGE_SIZE_KEY as Va } from '../../utils/statsPageSize';
import { STATS_PAGE_SIZE_SYNC_KEY as Ga } from '../../utils/portalSyncKeys';
import { useStatsTableMeta as nn } from '../../composables/useStatsTableMeta';
import { ae as sn } from '../../composables/useStatsTableMeta';
import { ie as on } from '../../composables/useStatsTableMeta';
import { formatPositionDisplay as rn } from '../../utils/positionFormat';
import { te as un } from '../../composables/useStatsTableMeta';
import { markPortalGuideSeen as cn } from '../../utils/portalGuide';
import { exportSfc as dn } from '../../utils/exportSfc';
import { statsApi as ke } from '../../api/business';
import { teamApi as ga } from '../../api/business';
import { fetchAllPages } from '../../api/request';
import { toStatsEventOptions } from '../../utils/statsEventOptions';
import { useTenantRouter as pn } from '../../composables/useTenantRouter';
import { DEFAULT_AVATAR_SVG_PATH as fn } from '../../utils/placeholderAssets';
import { parseYearList as mn } from '../../utils/portalYearQuery';
import { useHtmlScrollLock as hn } from '../../composables/useHtmlScrollLock';
import { formatPosition as yn } from '../../utils/playerOptions';
import Sn from '../../components/portal/PortalStatsColumnSettingsDrawer.js';
import { PortalLeadersTable as pa } from '../../components/portal/statsEventCascade.js';
import { buildCascadeToggleHandler as kt } from '../../components/portal/statsEventCascade.js';
import { makeStatsPlayerKey as J } from '../../components/portal/statsEventCascade.js';
import { collectCascadeKeys as Tt } from '../../components/portal/statsEventCascade.js';
import { resolveCascadeRows as Ka } from '../../components/portal/statsEventCascade.js';
import { statsHeaderKey as shk } from '../../stores/statsHeaderKeys';
import { statsColumnWidth as shw } from '../../stores/statsHeaderKeys';
import { createCascadeState as I } from '../../components/portal/statsEventCascade.js';
import { filterCascadeRows as Qa } from '../../components/portal/statsEventCascade.js';
import PortalFieldingPositions from './PortalFieldingPositions.vue';
import '../../styles/legacy/portal-stats.css';
// #751 P2 region：门户外壳大区筛选（勿手改文件的登记性偏离）
import PortalRegionBar from '../../components/portal/PortalRegionBar.vue';
import { usePortalRegion as Ur } from '../../composables/usePortalRegion';
import { parseRegionQuery as parseRegionScope } from '../../utils/portalRegionQuery';
// #763 上榜条件开关（qual）：本文件为行为保真移植产物，zq/applyQualification/qual 相关改动为登记性移植偏差
// #751 P2 评审 m4：regionOnlyQuery 抽到 utils/portalRegionQuery.js（纯函数，可 node --test 直测）
import { sameQueryExceptRegion as regionOnlyQuery } from '../../utils/portalRegionQuery';
var ha=["tab","years","eventIds","teamIds","position","homeAway","gameMode","player","scope","sort","order","row","rank","col","page","pageSize","hscroll","region","provinceAdcode","qual"],_n=new Set(["batRow","pitRow","fldRow","stdRow","batCol","pitCol","fldCol","batRank","pitRank","fldRank","stdPage","batPage","pitPage","fldPage","batSort","batOrder","pitSort","pitOrder","fldSort","fldOrder"]),bn=new Set(["gp","pa","ab","r","h","doubles","triples","hr","gdp","sh","sf","insideParkHr","rbi","bb","ibb","hbp","io","so","sb","cs","avg","obp","slg","ops","tb"]),wn=new Set(["w","l","era","gp","gs","cg","sv","svo","ip","pitchH","pitchDoubles","pitchTriples","pitchR","er","unearnedR","pendingR","pitchHr","pitchInsideParkHr","pitchSh","pitchSf","pitchHbp","pitchBb","pitchIbb","pitchIo","pitchSo","whip","pitchPa","pitchBf","np"]),kn=new Set(["gp","gs","inn","tc","po","a","e","dp","pb","catcherCs","catcherSb","tcPct"]),Qe={
  prop:"avg",order:"descending"
}
,Ye={
  prop:"era",order:"ascending"
}
,$e={
  prop:"tc",order:"descending"
};
function fa(u){
  return u==="ascending"?"asc":"desc"
}
function Pt(u){
  const v=String(Array.isArray(u)?u[0]:u??"").trim().toLowerCase();
  return v?v==="asc"||v.startsWith("asc")?"ascending":v==="desc"||v.startsWith("desc")?"descending":null:null
}
function At(u){
  const v=Array.isArray(u)?u[0]:u;
  if(v==null||v==="")return null;
  const p=parseInt(String(v).trim(),10);
  return Number.isFinite(p)&&p>=1?p:null
}
function B(u){
  const v=Array.isArray(u)?u[0]:u;
  if(v==null||v==="")return 1;
  const p=parseInt(String(v).trim(),10);
  return Number.isFinite(p)&&p>=1?p:1
}
var ma=1e6;
function Tn(u){
  const v=Array.isArray(u)?u[0]:u;
  if(v==null||v==="")return 0;
  const p=parseInt(String(v).trim(),10);
  return!Number.isFinite(p)||p<0?0:Math.min(Math.floor(p),ma)
}
function Ya(u){
  return u==null||u===""?[]:(Array.isArray(u)?u[0]:String(u)).split(/[,，]/).map(v=>parseInt(String(v).trim(),10)).filter(v=>Number.isFinite(v)&&v>0)
}
function $a(u){
  if(u.length)return[...new Set(u)].sort((v,p)=>v-p).join(",")
}
function Pn(u){
  return mn(u)??[]
}
function Lt(u){
  return Object.keys(u).sort().map(v=>{
    const p=u[v];
    if(p==null||p==="")return[v,""];
    const R=Array.isArray(p)?p.join(","):String(p);
    if(R.includes(",")&&/^\d/.test(R.trim())){
      const o=R.split(/[,，]/).map(D=>D.trim()).filter(Boolean);
      if(o.every(D=>/^\d+$/.test(D)))return[v,o.map(Number).sort((D,Te)=>D-Te).join(",")]
    }
    return[v,R]
  }
  )
}
function Wa(u){
  const v={
    
  };
  for(const p of ha){
    const R=u[p];
    R==null||R===""||(v[p]=Array.isArray(R)?R.join(","):String(R))
  }
  return v
}
function ja(u){
  const v={
    
  };
  for(const p of ha){
    if(p==="hscroll")continue;
    const R=u[p];
    R==null||R===""||(v[p]=Array.isArray(R)?R.join(","):String(R))
  }
  return v
}
function An(u,v){
  const p=Lt(ja(u)),R=Lt(ja(v));
  if(p.length!==R.length)return!1;
  for(let o=0;
  o<p.length;
  o++)if(p[o][0]!==R[o][0]||p[o][1]!==R[o][1])return!1;
  return!0
}
function Rt(u,v){
  const p=Lt(Wa(u)),R=Lt(Wa(v));
  if(p.length!==R.length)return!1;
  for(let o=0;
  o<p.length;
  o++)if(p[o][0]!==R[o][0]||p[o][1]!==R[o][1])return!1;
  return!0
}
// #751 P2 评审 M4：regionOnlyQuery 已抽到 utils/portalRegionQuery.js（sameQueryExceptRegion），
// 口径不变：除大区/省份外其余 query 完全一致 = 「仅大区切换」（Scope bar 写入）。
function Rn(u){
  if(!Number.isFinite(u)||u===0)return"—";
  const v=Math.round(u*2)/2;
  return Number.isInteger(v)?String(v):v.toFixed(1)
}
function Ln(u){
  return!Number.isFinite(u)||u<=0?u===0?".000":"—":u.toFixed(3).replace(/^0/,"")
}
function Cn(u){
  return u?u>0?`+${u}`:String(u):"0"
}
var En={
  class:"portal-stats"
}
,Fn={
  class:"stats-scope-switch-wrap"
}
,xn={
  class:"stats-filter"
}
,In=["element-loading-text"],On={
  class:"stats-table-shell"
}
,zn={
  class:"cell-with-logo"
}
,Bn={
  key:1
}
,Dn={
  class:"standings-header-tip-anchor"
}
,Mn={
  key:0
}
,Hn={
  key:1
}
,Nn={
  key:2
}
,Un={
  key:3
}
,Vn={
  class:"standings-header-tip-anchor"
}
,Gn={
  key:1
}
,Kn=["element-loading-text"],Qn={
  key:0,class:"leader-qualification-notice",role:"note"
}
,Yn={
  class:"leader-qualification-notice__label"
}
,$n={
  class:"leader-section"
}
,Wn={
  key:1,class:"stats-table-shell"
}
,jn={
  class:"cell-with-logo"
}
,Xn={
  key:1
}
,Zn=["element-loading-text"],Jn={
  key:0,class:"leader-qualification-notice",role:"note"
}
,qn={
  class:"leader-qualification-notice__label"
}
,ei={
  class:"leader-section"
}
,ti={
  key:1,class:"stats-table-shell"
}
,ai={
  class:"cell-with-logo"
}
,li={
  key:1
}
,ni=["element-loading-text"],ii={
  class:"leader-section"
}
,si={
  key:1,class:"stats-table-shell"
}
,oi={
  class:"cell-with-logo"
}
,ri={
  key:1
}
,ui={
  class:"guide-content"
}
,ci={
  class:"guide-title"
}
,di={
  class:"guide-desc"
}
,vi={
  class:"guide-actions"
}
,gi=5e3,pi=140,fi=5e3,mi=zl({
  __name:"Stats",setup(u){
    const v=new Set(sn.map(e=>e.key)),p=new Set(un.map(e=>e.key)),R=new Set(on.map(e=>e.key)),{
      t:o
    }
    =tn(),{
      portalPath:D,tenantCode:Te
    }
    =pn(),{
      formatStatsRate:Ct,isStatsRateCol:Et,visibleBattingCols:ya,visibleFieldingCols:Sa,visiblePitchingCols:_a,visibleTeamBattingCols:Xa,visibleTeamFieldingCols:Za,visibleTeamPitchingCols:Ja
    }
    =nn(),rt=n(!1);
    hn(rt);
    // #751 P2 region：URL 优先同步（大区/省份由 portalRegion store 统一持有）
    const{
      regionQuery:Rq,syncFromRoute:Rs,store:Rst
    }
    =Ur();
    Rs();
    const j=n(!1),K=n(!1),ba=n("batting");
    function wa(){
      K.value||(K.value=!0,cn(Te.value))
    }
    function qa(){
      j.value=!1,wa(),Y()
    }
    function el(){
      j.value=!1,wa(),ba.value=m.value==="standings"?"batting":m.value,rt.value=!0,Y()
    }
    const Be=ln(),tl=an(),m=n("pitching"),T=n("player"),We=n(!1),Q=n(!1),Ft=n(!1),Pe=n(0),xt=n(!1),ae=n(null),le=n(null),ne=n(null),ie=n(null),se=n(null),oe=n(null),re=n(null),je=n(null),Xe=n(null),Ze=n(null);
    function ut(){
      const e={
        
      }
      ,t=m.value;
      e.tab=t,e.scope=T.value;
      // #763 上榜条件开关：仅取消勾选时写 qual=0（默认链接/旧深链不变）
      zq.value||(e.qual="0");
      // #751 P2 region：URL 保留大区参数（region/provinceAdcode 由本页接管，避免被 h() 抹掉）
      const Ra=Rq();
      Ra.region&&(e.region=Ra.region),Ra.provinceAdcode&&(e.provinceAdcode=Ra.provinceAdcode),X.value.length&&(e.years=[...X.value].sort((S,g)=>S-g).join(",")),V.value.length&&(e.eventIds=$a(V.value)??""),$.value.length&&(e.teamIds=$a($.value)??"");
      const l=ht(ee.value??void 0);
      l&&(e.position=l),ue.value&&(e.homeAway=ue.value),te.value&&(e.gameMode=te.value);
      const b=ht(Ae.value);
      b&&(e.player=b);
      const f=Qe,w=Ye,c=$e;
      if(t==="batting"?(fe.value!==f.prop||me.value!==f.order)&&(e.sort=fe.value,e.order=fa(me.value)):t==="pitching"?(ye.value!==w.prop||Se.value!==w.order)&&(e.sort=ye.value,e.order=fa(Se.value)):t==="fielding"&&(_e.value!==c.prop||be.value!==c.order)&&(e.sort=_e.value,e.order=fa(be.value)),t==="standings")e.page=String(O.value),ae.value&&(e.row=ae.value);
      else if(t==="batting"){
        if(e.page=String(L.value),le.value){
          const S=Re.value.findIndex(g=>J(g)===le.value);
          if(S>=0){
            const g=(L.value-1)*_.value+S+1;
            g>=1&&(e.rank=String(g))
          }
          
        }
        else je.value!=null&&(e.rank=String(je.value));
        se.value&&(e.col=se.value)
      }
      else if(t==="pitching"){
        if(e.page=String(C.value),ne.value){
          const S=Le.value.findIndex(g=>J(g)===ne.value);
          if(S>=0){
            const g=(C.value-1)*_.value+S+1;
            g>=1&&(e.rank=String(g))
          }
          
        }
        else Xe.value!=null&&(e.rank=String(Xe.value));
        oe.value&&(e.col=oe.value)
      }
      else if(t==="fielding"){
        if(e.page=String(E.value),ie.value){
          const S=Ce.value.findIndex(g=>J(g)===ie.value);
          if(S>=0){
            const g=(E.value-1)*_.value+S+1;
            g>=1&&(e.rank=String(g))
          }
          
        }
        else Ze.value!=null&&(e.rank=String(Ze.value));
        re.value&&(e.col=re.value)
      }
      return e.pageSize=String(_.value),Pe.value>0&&(e.hscroll=String(Math.min(Pe.value,ma))),e
    }
    function U(){
      Pe.value=0
    }
    function h(){
      if(!Q.value){
        We.value||(Ft.value=!0);
        return
      }
      Ft.value=!1;
      const e=ut(),t=Be.query,l={
        
      };
      for(const[f,w]of Object.entries(t))_n.has(f)||ha.includes(f)||(l[f]=w);
      const b={
        ...l,...e
      };
      Rt(t,b)||tl.replace({
        path:Be.path,query:b
      }
      )
    }
    z(Q,e=>{
      !e||!Ft.value||h()
    }
    );
    function ka(e){
      We.value=!0;
      try{
        T.value=(Array.isArray(e.scope)?e.scope[0]:e.scope)==="team"?"team":"player";
        // #763 上榜条件开关：URL qual=0 回填为未勾选；缺省/其它值保持默认勾选
        const qp=Array.isArray(e.qual)?e.qual[0]:e.qual;
        zq.value=qp!=="0";
        const t=Array.isArray(e.tab)?e.tab[0]:e.tab;
        t==="standings"||t==="pitching"||t==="batting"||t==="fielding"||t==="fieldingPositions"?T.value==="player"&&t==="standings"?m.value="pitching":m.value=t:m.value=T.value==="team"?"standings":"pitching",X.value=Pn(e.years);
        const l=Ya(e.eventIds),b=Ya(e.teamIds);
        V.value=l,$.value=b;
        const f=Array.isArray(e.position)?e.position[0]:e.position;
        f&&La.includes(f)?ee.value=f:ee.value="";
        const w=Array.isArray(e.homeAway)?e.homeAway[0]:e.homeAway;
        w==="home"||w==="away"?ue.value=w:ue.value="";
        const c=Array.isArray(e.gameMode)?e.gameMode[0]:e.gameMode;
        c==="BASEBALL"||c==="SOFTBALL"?te.value=c:te.value="BASEBALL";
        const S=Array.isArray(e.player)?e.player[0]:e.player;
        Ae.value=S&&String(S).trim()?String(S).trim():"";
        const g=m.value,P=Array.isArray(e.sort)?e.sort[0]:e.sort,W=Pt(e.order),Oe=Array.isArray(e.batSort)?e.batSort[0]:e.batSort,Ue=Pt(e.batOrder),Ve=Array.isArray(e.pitSort)?e.pitSort[0]:e.pitSort,ta=Pt(e.pitOrder),St=Array.isArray(e.fldSort)?e.fldSort[0]:e.fldSort,aa=Pt(e.fldOrder),Ge=(g==="batting"?P:void 0)??Oe,Ke=(g==="batting"?W:null)??Ue;
        Ge&&bn.has(Ge)?(fe.value=Ge,me.value=Ke??Qe.order):(fe.value=Qe.prop,me.value=Qe.order);
        const a=(g==="pitching"?P:void 0)??Ve,xl=(g==="pitching"?W:null)??ta;
        a&&wn.has(a)?(ye.value=a,Se.value=xl??Ye.order):(ye.value=Ye.prop,Se.value=Ye.order);
        const _t=(g==="fielding"?P:void 0)??St,Il=(g==="fielding"?W:null)??aa;
        _t&&kn.has(_t)?(_e.value=_t,be.value=Il??$e.order):(_e.value=$e.prop,be.value=$e.order);
        const la=Array.isArray(e.pageSize)?e.pageSize[0]:e.pageSize;
        la!=null&&String(la).trim()!==""&&(_.value=Na(String(la).trim())),Pe.value=Tn(e.hscroll);
        const na=_.value,ia=Array.isArray(e.page)?e.page[0]:e.page;
        if(ia!=null&&String(ia).trim()!==""){
          const H=B(ia);
          g==="standings"?(O.value=H,L.value=B(e.batPage),C.value=B(e.pitPage),E.value=B(e.fldPage)):g==="batting"?(O.value=B(e.stdPage),L.value=H,C.value=B(e.pitPage),E.value=B(e.fldPage)):g==="pitching"?(O.value=B(e.stdPage),L.value=B(e.batPage),C.value=H,E.value=B(e.fldPage)):g==="fielding"&&(O.value=B(e.stdPage),L.value=B(e.batPage),C.value=B(e.pitPage),E.value=H)
        }
        else O.value=B(e.stdPage),L.value=B(e.batPage),C.value=B(e.pitPage),E.value=B(e.fldPage);
        const sa=At(e.rank),oa=g==="batting"?sa??At(e.batRank):null,ra=g==="pitching"?sa??At(e.pitRank):null,ua=g==="fielding"?sa??At(e.fldRank):null;
        je.value=oa,Xe.value=ra,Ze.value=ua,se.value=null,oe.value=null,re.value=null;
        const ca=Array.isArray(e.col)?e.col[0]:e.col;
        if(g==="batting"){
          const H=ca??(Array.isArray(e.batCol)?e.batCol[0]:e.batCol);
          H&&v.has(String(H))&&(se.value=String(H))
        }
        else if(g==="pitching"){
          const H=ca??(Array.isArray(e.pitCol)?e.pitCol[0]:e.pitCol);
          H&&p.has(String(H))&&(oe.value=String(H))
        }
        else if(g==="fielding"){
          const H=ca??(Array.isArray(e.fldCol)?e.fldCol[0]:e.fldCol);
          H&&R.has(String(H))&&(re.value=String(H))
        }
        const da=(Array.isArray(e.row)?e.row[0]:e.row)??(Array.isArray(e.stdRow)?e.stdRow[0]:e.stdRow);
        da&&/^\d+$/.test(String(da).trim())?ae.value=String(da).trim():ae.value=null,oa!=null?(le.value=null,L.value=Math.max(1,Math.floor((oa-1)/na)+1)):le.value=null,ra!=null?(ne.value=null,C.value=Math.max(1,Math.floor((ra-1)/na)+1)):ne.value=null,ua!=null?(ie.value=null,E.value=Math.max(1,Math.floor((ua-1)/na)+1)):ie.value=null
      }
      finally{
        N(()=>{
          We.value=!1
        }
        )
      }
      
    }
    function al(){
      Da(),U(),h();
      const e=m.value;
      e==="batting"||e==="pitching"||e==="fielding"?M():e==="standings"&&qt()
    }
    // #751 P2 region：大区变更 → 重取比赛样本（年份候选）并刷新当前榜
    async function Rg(){
      try{
        const e=await fetchAllPages('/api/game/list',{
          ...Rq()
        }
        );
        It.value=e.list??[];
        const t=new Set;
        (It.value||[]).forEach(S=>{
          const g=S.gameday||S.gameTime||"";
          g&&t.add(parseInt(String(g).slice(0,4),10))
        }
        );
        const c=new Set(Qa(ct.value,It.value,X.value).map(g=>g.id));
        // 评审 M4：V 的写回是「随大区联动」的程序化同步，复用既有 We 抑制旗标，
        // 避免「筛选 ref 变化 → h()+ea()」自触发第二轮请求（本轮刷新由下方 al() 负责）
        We.value=!0;
        try{
          V.value=V.value.filter(g=>c.has(g)),Ta.value=[...t].filter(g=>!isNaN(g)).sort((g,S)=>S-g)
        }
        finally{
          N(()=>{
            We.value=!1
          }
          )
        }
      }
      catch(e){
        // 评审 n11：不再静默吞错（正常路径不变，仍继续刷新当前榜）
        console.warn("[PortalStats] 大区切换后重取比赛样本失败，已保留原年份候选",e)
      }
      al()
    }
    function ll(){
      T.value==="player"&&m.value==="standings"&&(m.value="pitching"),T.value==="team"&&(m.value="standings",ee.value="",ue.value="",Ae.value=""),L.value=1,C.value=1,E.value=1,U(),h(),M()
    }
    function nl(){
      te.value==="BASEBALL"&&ee.value==="XF"&&(ee.value=""),L.value=1,C.value=1,E.value=1,O.value=1,U(),h(),m.value==="standings"?yt():M()
    }
    const q=n(!1),ct=n([]),Ta=n([]),V=n([]),X=n([]),It=n([]),ee=n(""),Ae=n(""),ue=n(""),Pa=n(""),Aa=n(""),te=n("BASEBALL"),Ra=["P","C","1B","2B","3B","SS","LF","CF","RF","OF","IF","DH"],il=[...Ra,"XF"],La=Z(()=>te.value==="SOFTBALL"?il:Ra),dt=Z(()=>Qa(ct.value,It.value,X.value)),y=n(!1),pe=n(!0);
    let Je=null;
    const qe=n(!1),et=n(!1);
    function Ot(){
      typeof window<"u"&&(y.value=window.innerWidth<768,y.value||(pe.value=j.value,De()))
    }
    function De(){
      Je&&(clearTimeout(Je),Je=null)
    }
    function Y(){
      pe.value=!0,De(),!(!K.value||j.value)&&(Je=setTimeout(()=>{
        qe.value||et.value||(pe.value=!1)
      }
      ,gi))
    }
    function Ca(e){
      y.value||e.clientX>=window.innerWidth-pi&&(pe.value=!0,De(),Je=setTimeout(()=>{
        !K.value||j.value||qe.value||et.value||(pe.value=!1)
      }
      ,fi))
    }
    function sl(){
      qe.value=!0,De(),pe.value=!0
    }
    function ol(){
      qe.value=!1,et.value||Y()
    }
    function rl(){
      et.value=!0,De(),pe.value=!0
    }
    function ul(e){
      const t=e.currentTarget,l=e.relatedTarget;
      l&&t.contains(l)||(et.value=!1,qe.value||Y())
    }
    const vt=Z(()=>y.value?"small":"default"),gt=Z(()=>y.value?5:7),pt=Z(()=>y.value?"sizes, prev, pager, next":"total, sizes, prev, pager, next"),Me={
      pitching:{
        sm:80,lg:150
      }
      ,batting:{
        sm:80,lg:150
      }
      ,fielding:{
        sm:80,lg:430
      }
      
    }
    ,cl=Z(()=>y.value?Me.pitching.sm:Me.pitching.lg),dl=Z(()=>y.value?Me.batting.sm:Me.batting.lg),vl=Z(()=>y.value?Me.fielding.sm:Me.fielding.lg),Ea={
      sm:85,lg:168
    }
    ,ft=Z(()=>y.value?Ea.sm:Ea.lg),tt=n([]),He=n(0),Re=n([]),Le=n([]),zt=n(null),Bt=n(null),Ce=n([]),Dt=n([]),Mt=n([]),Ht=n([]),ce=n(0),de=n(0),ve=n(0);
    function gl(e){
      const t=e?.paCoeff??1.3,l=e?.maxTeamScheduledGames??0,b=e?.exampleMinPa??(l>0?Math.ceil(l*t):0);
      return l>0?o("stats.battingQualificationWithExample",{
        coeff:t,games:l,minPa:b
      }
      ):o("stats.battingQualification",{
        coeff:t
      }
      )
    }
    function pl(e){
      const t=e?.maxTeamScheduledGames??0,l=e?.exampleMinIp??t;
      return t>0?o("stats.pitchingQualificationWithExample",{
        games:t,minIp:l
      }
      ):o("stats.pitchingQualification")
    }
    const fl=Z(()=>gl(zt.value)),ml=Z(()=>pl(Bt.value)),Ee=n([]),mt=n([]),$=n([]);
    function Fa(){
      return typeof window>"u"?20:Na(window.localStorage.getItem(Va))
    }
    const _=n(Fa()),O=n(1),L=n(1),C=n(1),E=n(1);
    z(_,e=>{
      try{
        typeof window<"u"&&window.localStorage.setItem(Va,String(e))
      }
      catch{
        
      }
      
    }
    );
    const fe=n("avg"),me=n("descending"),he=n(null),at=n(null),lt=n(null),nt=n(null),Nt=n(null),Ut=n(null),Vt=n(null);
    // #763 上榜条件开关（登记性移植偏差）：默认勾选；qual=0 深链=取消；仅取消时写 URL；位置筛选时禁用
    const zq=n(!0);
    function Jq(a){
      zq.value=a,L.value=1,C.value=1,E.value=1,U(),h(),M()
    }
    function it(){
      const e=Pe.value;
      if(e<=0)return;
      const t=m.value,l=(t==="standings"?he.value:t==="batting"?T.value==="team"?Nt.value:at.value:t==="pitching"?T.value==="team"?Ut.value:lt.value:t==="fielding"?T.value==="team"?Vt.value:nt.value:null).setScrollLeft;
      l&&N(()=>{
        xt.value=!0,l(e),requestAnimationFrame(()=>{
          l(e),requestAnimationFrame(()=>{
            xt.value=!1
          }
          )
        }
        )
      }
      )
    }
    function Fe(e){
      if(!Q.value||xt.value)return;
      const t=Math.max(0,Math.min(ma,Math.round(e)));
      t!==Pe.value&&(Pe.value=t,h())
    }
    z(()=>ae.value,e=>{
      e!=null&&e!==""||N(()=>he.value?.setCurrentRow?.(void 0))
    }
    );
    function xa(){
      const e=ae.value;
      if(!e){
        he.value?.setCurrentRow?.(void 0);
        return
      }
      const t=tt.value.find(l=>String(l.teamId)===e);
      t?he.value?.setCurrentRow?.(t):(ae.value=null,h())
    }
    function xe(e){
      if(e==="batting"&&je.value!=null||e==="pitching"&&Xe.value!=null||e==="fielding"&&Ze.value!=null)return;
      const t=e==="batting"?le.value:e==="pitching"?ne.value:ie.value,l=e==="batting"?Re.value:e==="pitching"?Le.value:Ce.value,b=e==="batting"?at:e==="pitching"?lt:nt;
      if(!t){
        b.value?.setCurrentRow?.(void 0);
        return
      }
      const f=l.find(w=>J(w)===t);
      f?b.value?.setCurrentRow?.(f):(e==="batting"?le.value=null:e==="pitching"?ne.value=null:ie.value=null,h())
    }
    function Ia(){
      const e=m.value;
      e==="standings"?xa():e==="batting"?xe("batting"):e==="pitching"?xe("pitching"):e==="fielding"&&xe("fielding")
    }
    function hl(e,t,l){
      kt(he.value,Ka,ae,e,l),h()
    }
    function yl(e,t,l){
      kt(at.value,J,le,e,l),h()
    }
    function Sl(e,t,l){
      kt(lt.value,J,ne,e,l),h()
    }
    function _l(e,t,l){
      kt(nt.value,J,ie,e,l),h()
    }
    z(m,()=>{
      N(()=>{
        he.value?.setCurrentRow?.(void 0),at.value?.setCurrentRow?.(void 0),lt.value?.setCurrentRow?.(void 0),nt.value?.setCurrentRow?.(void 0),Ia()
      }
      )
    }
    );
    const ye=n("era"),Se=n("ascending"),_e=n("tc"),be=n("descending"),Gt=n("era"),Kt=n("ascending"),Qt=n("ops"),Yt=n("descending"),$t=n("tcPct"),Wt=n("descending");
    function bl({
      prop:e,order:t
    }
    ){
      e&&(t==="ascending"||t==="descending")&&(fe.value=e,me.value=t,L.value=1,U(),h(),M())
    }
    function wl({
      prop:e,order:t
    }
    ){
      e&&(t==="ascending"||t==="descending")&&(ye.value=e,Se.value=t,C.value=1,U(),h(),M())
    }
    function kl({
      prop:e,order:t
    }
    ){
      e&&(t==="ascending"||t==="descending")&&(_e.value=e,be.value=t,E.value=1,U(),h(),M())
    }
    function Tl({
      prop:e,order:t
    }
    ){
      !e||t!=="ascending"&&t!=="descending"||(Qt.value=e,Yt.value=t,L.value=1,U(),h(),M())
    }
    function Pl({
      prop:e,order:t
    }
    ){
      !e||t!=="ascending"&&t!=="descending"||(Gt.value=e,Kt.value=t,C.value=1,U(),h(),M())
    }
    function Al({
      prop:e,order:t
    }
    ){
      !e||t!=="ascending"&&t!=="descending"||($t.value=e,Wt.value=t,E.value=1,U(),h(),M())
    }
    function Rl(e){
      se.value=e,h()
    }
    function Ll(e){
      oe.value=e,h()
    }
    function Cl(e){
      re.value=e,h()
    }
    function st(e,t){
      return Math.max(1,Math.ceil(e/t)||1)
    }
    function Oa(){
      const e=_.value,t=He.value;
      if(t<=0)return;
      const l=st(t,e);
      O.value>l&&(O.value=l),O.value<1&&(O.value=1)
    }
    z(tt,()=>{
      N(()=>xa())
    }
    ),z([He,_],()=>{
      Oa()
    }
    );
    function jt(e){
      return rn(e)
    }
    function Xt(e){
      return fn
    }
    function za(){
      const e={
        // #751 P2 region：6 个统计榜 + 积分榜共用（statsQuery/standingsQuery 已透传）
        ...Rq()
      };
      return V.value.length&&(e.eventIds=[...V.value]),X.value.length&&(e.years=[...X.value]),Object.keys(e).length?e:void 0
    }
    function ht(e){
      return(e??"").trim()||void 0
    }
    function Zt(){
      U(),h(),M()
    }
    function Jt(){
      L.value=1,C.value=1,E.value=1,O.value=1,U(),h(),M(),yt()
    }
    function El(){
      Q.value&&(U(),h(),qt())
    }
    async function Fl(){
      Q.value&&(O.value=1,U(),h(),await qt())
    }
    async function qt(){
      q.value=!0;
      try{
        await yt()
      }
      finally{
        q.value=!1
      }
      N(()=>{
        it()
      }
      )
    }
    async function M(){
      const e=m.value;
      if(!(e!=="batting"&&e!=="pitching"&&e!=="fielding")){
        q.value=!0;
        try{
          await Ba(e)
        }
        finally{
          q.value=!1
        }
        N(()=>{
          it()
        }
        )
      }
      
    }
    async function Ba(e){
      const t={
        ...za()??{
          
        }
        ,pageSize:_.value,teamIds:$.value.length?[...$.value]:void 0,position:ht(ee.value??void 0),playerName:ht(Ae.value),homeAway:T.value==="team"?void 0:ue.value||void 0,batterHand:Pa.value||void 0,pitcherHand:Aa.value||void 0,gameMode:te.value||void 0
      };
      try{
        if(T.value==="team")if(e==="batting"){
          const l=await ke.getTeamBatting({
            ...t,position:void 0,playerName:void 0,page:L.value,sortProp:Qt.value,sortOrder:Yt.value
          }
          );
          Dt.value=l?.list??[],ce.value=l?.total??0
        }
        else if(e==="pitching"){
          const l=await ke.getTeamPitching({
            ...t,position:void 0,playerName:void 0,page:C.value,sortProp:Gt.value,sortOrder:Kt.value
          }
          );
          Mt.value=l?.list??[],de.value=l?.total??0
        }
        else{
          const l=await ke.getTeamFielding({
            ...t,position:void 0,playerName:void 0,page:E.value,sortProp:$t.value,sortOrder:Wt.value
          }
          );
          Ht.value=l?.list??[],ve.value=l?.total??0
        }
        else if(e==="batting"){
          const l=await ke.getBatting({
            ...t,page:L.value,sortProp:fe.value,sortOrder:me.value,applyQualification:zq.value?void 0:!1
          }
          );
          Re.value=l?.list??[],ce.value=l?.total??0,zt.value=l?.meta?.qualification??null
        }
        else if(e==="pitching"){
          const l=await ke.getPitching({
            ...t,page:C.value,sortProp:ye.value,sortOrder:Se.value,applyQualification:zq.value?void 0:!1
          }
          );
          Le.value=l?.list??[],de.value=l?.total??0,Bt.value=l?.meta?.qualification??null
        }
        else{
          const l=await ke.getFielding({
            ...t,page:E.value,sortProp:_e.value,sortOrder:be.value
          }
          );
          Ce.value=l?.list??[],ve.value=l?.total??0
        }
        
      }
      catch{
        e==="batting"?(Re.value=[],Dt.value=[],ce.value=0,zt.value=null):e==="pitching"?(Le.value=[],Mt.value=[],de.value=0,Bt.value=null):(Ce.value=[],Ht.value=[],ve.value=0)
      }
      
    }
    z([ce,de,ve,_],()=>{
      const e=_.value,t=L.value,l=C.value,b=E.value;
      ce.value>0&&(L.value=Math.min(L.value,st(ce.value,e))),de.value>0&&(C.value=Math.min(C.value,st(de.value,e))),ve.value>0&&(E.value=Math.min(E.value,st(ve.value,e)));
      const f=m.value;
      (f==="batting"&&ce.value>0&&L.value!==t||f==="pitching"&&de.value>0&&C.value!==l||f==="fielding"&&ve.value>0&&E.value!==b)&&M()
    }
    );
    function Ne(e){
      const t=e==="batting"?je:e==="pitching"?Xe:Ze,l=t.value;
      if(l==null||m.value!==e)return"none";
      const b=_.value,f=e==="batting"?ce.value:e==="pitching"?de.value:ve.value,w=e==="batting"?Re.value:e==="pitching"?Le.value:Ce.value,c=e==="batting"?L:e==="pitching"?C:E,S=e==="batting"?le:e==="pitching"?ne:ie;
      if(f<=0||l<1||l>f)return t.value=null,S.value=null,h(),"handled";
      const g=st(f,b),P=Math.min(Math.floor((l-1)/b)+1,g);
      if(c.value!==P)return c.value=P,M(),"handled";
      const W=l-(c.value-1)*b-1,Oe=w[W];
      return Oe&&W>=0&&W<w.length?(S.value=J(Oe),t.value=null,N(()=>xe(e)),"handled"):(t.value=null,S.value=null,h(),"handled")
    }
    z(Re,()=>{
      N(()=>{
        Ne("batting")==="none"&&xe("batting")
      }
      )
    }
    ),z(Le,()=>{
      N(()=>{
        Ne("pitching")==="none"&&xe("pitching")
      }
      )
    }
    ),z(Ce,()=>{
      N(()=>{
        Ne("fielding")==="none"&&xe("fielding")
      }
      )
    }
    );
    async function yt(){
      try{
        const e={
          ...za()??{
            
          }
          ,page:O.value,pageSize:_.value,gameMode:te.value||void 0
        }
        ,[t,l]=await Promise.all([ke.getStandings(e),ga.selectOptions()]),b=l??[];
        Ee.value=b.map(w=>({
          id:w.id,name:w.name
        }
        )),mt.value=b,He.value=t?.total??0,Oa();
        let f=t;
        He.value>0&&(t?.list?.length??0)===0&&(f=await ke.getStandings({
          ...e,page:O.value,pageSize:_.value
        }
        )),tt.value=f?.list??[]
      }
      catch{
        tt.value=[],He.value=0;
        try{
          const e=await ga.selectOptions()??[];
          Ee.value=e.map(t=>({
            id:t.id,name:t.name
          }
          )),mt.value=e
        }
        catch{
          Ee.value=[],mt.value=[]
        }
        
      }
      
    }
    function Da(){
      O.value=1,L.value=1,C.value=1,E.value=1
    }
    async function ea(){
      q.value=!0;
      try{
        await yt();
        const e=m.value;
        (e==="batting"||e==="pitching"||e==="fielding")&&await Ba(e)
      }
      finally{
        q.value=!1
      }
      N(()=>{
        it()
      }
      )
    }
    z(()=>[X.value,dt.value],()=>{
      if(ct.value.length===0)return;
      const e=new Set(dt.value.map(l=>l.id)),t=V.value.filter(l=>e.has(l));
      t.length!==V.value.length&&(V.value=t)
    }
    ,{
      deep:!0
    }
    ),z(ya,e=>{
      if(!Q.value)return;
      const t=new Set(e.map(l=>l.key));
      se.value&&!t.has(se.value)&&(se.value=null,h())
    }
    ,{
      deep:!0
    }
    ),z(_a,e=>{
      if(!Q.value)return;
      const t=new Set(e.map(l=>l.key));
      oe.value&&!t.has(oe.value)&&(oe.value=null,h())
    }
    ,{
      deep:!0
    }
    ),z(Sa,e=>{
      if(!Q.value)return;
      const t=new Set(e.map(l=>l.key));
      re.value&&!t.has(re.value)&&(re.value=null,h())
    }
    ,{
      deep:!0
    }
    ),z([X,V,$,ee,ue,Pa,Aa],()=>{
      Q.value&&(We.value||(h(),N(()=>{
        Da(),U(),ea()
      }
      )))
    }
    ,{
      deep:!0
    }
    );
    let Ie=null;
    z(Ae,()=>{
      Q.value&&(Ie&&clearTimeout(Ie),Ie=setTimeout(()=>{
        Ie=null,We.value||h(),L.value=1,C.value=1,E.value=1,U();
        const e=m.value;
        (e==="batting"||e==="pitching"||e==="fielding")&&M()
      }
      ,400))
    }
    ),z(()=>Be.query,(e,oy)=>{
      if(Be.name!=="PortalStats"||!Q.value||Rt(e,ut()))return;
      // #751 P2 评审 M4：Scope bar 触发的「仅大区/省份变化」由 Rg() 负责刷新（writeRoute 已同步 store），
      // 本 watcher 只接管外部 URL 变更（前进/后退/外链），否则一次切换会发两轮请求。
      const py=parseRegionScope(e);
      const fromScopeBar=!!oy&&regionOnlyQuery(oy,e)&&py.region===Rst.region&&py.provinceAdcode===Rst.provinceAdcode;
      if(fromScopeBar)return;
      // #751 P2 region：URL 为准（浏览器前进/后退时同步大区）
      Rst.applyFromRoute(e);
      const t=e,l=ut(),b=An(t,l)&&!Rt(t,l);
      ka(e);
      const f=new Set(dt.value.map(c=>c.id));
      V.value=V.value.filter(c=>f.has(c));
      const w=new Set(Ee.value.map(c=>c.id));
      if($.value=$.value.filter(c=>w.has(c)),b){
        N(()=>{
          it()
        }
        );
        return
      }
      N(()=>{
        ea()
      }
      )
    }
    ,{
      deep:!0
    }
    );
    function Ma(){
      _.value=Fa()
    }
    function Ha(){
      K.value=va(Te.value),j.value=!K.value
    }
    return Jl(async()=>{
      Ot(),window.addEventListener("resize",Ot),window.addEventListener("scroll",Y,{
        passive:!0
      }
      ),document.addEventListener("scroll",Y,{
        passive:!0,capture:!0
      }
      ),window.addEventListener("mousemove",Ca),window.addEventListener("touchmove",Y,{
        passive:!0
      }
      ),window.addEventListener(Ga,Ma),window.addEventListener(Ua,Ha),Y();
      try{
        K.value=va(Te.value),j.value=!K.value
      }
      catch{
        K.value=!0,j.value=!1
      }
      const[e,t,l]=await Promise.all([fetchAllPages('/api/event/list'),
      // #751 P2 region：仅比赛列表带大区（赛事目录保持全区）
      fetchAllPages('/api/game/list',{
        ...Rq()
      }
      ),ga.selectOptions().catch(()=>null)]),b=e.list??[],f=t.list??[];
      ct.value=toStatsEventOptions(b),It.value=f;
      const w=new Set;
      b.forEach(c=>{
        c.startDate&&w.add(parseInt(c.startDate.slice(0,4),10)),c.endDate&&w.add(parseInt(c.endDate.slice(0,4),10))
      }
      ),f.forEach(c=>{
        const S=c.gameday||c.gameTime||"";
        S&&w.add(parseInt(String(S).slice(0,4),10))
      }
      ),Ta.value=[...w].filter(c=>!isNaN(c)).sort((c,S)=>S-c);
      {
        const c=l??[];
        Ee.value=c.map(S=>({
          id:S.id,name:S.name
        }
        )),mt.value=c
      }
      ka(Be.query);
      {
        const c=new Set(Qa(ct.value,It.value,X.value).map(g=>g.id));
        V.value=V.value.filter(g=>c.has(g));
        const S=new Set(Ee.value.map(g=>g.id));
        $.value=$.value.filter(g=>S.has(g))
      }
      await ea(),Q.value=!0,N(()=>{
        const c=m.value;
        c==="batting"?Ne("batting"):c==="pitching"?Ne("pitching"):c==="fielding"&&Ne("fielding"),Ia(),Rt(Be.query,ut())||h(),it()
      }
      )
    }
    ),z(Te,()=>{
      K.value=va(Te.value),j.value=!K.value,Y()
    }
    ),Ql(()=>{
      Ie&&(clearTimeout(Ie),Ie=null),window.removeEventListener("resize",Ot),window.removeEventListener("scroll",Y),document.removeEventListener("scroll",Y,!0),window.removeEventListener("mousemove",Ca),window.removeEventListener("touchmove",Y),window.removeEventListener(Ga,Ma),window.removeEventListener(Ua,Ha),De()
    }
    ),(e,t)=>{
      const l=Bl,b=Ol,f=Yl,w=Zl,c=Nl,S=jl,g=Kl,P=Hl,W=$l("router-link"),Oe=en,Ue=Gl,Ve=Dl,ta=Ml,St=Wl,aa=Xl,Ge=Ul,Ke=ql;
      return d(),A("div",En,[s(PortalRegionBar,{key:"region-bar",onChange:Rg}),F("div",Fn,[s(b,{
        modelValue:te.value,"onUpdate:modelValue":t[0]||(t[0]=a=>te.value=a),class:"events-view-toggle",onChange:nl
      }
      ,{
        default:r(()=>[s(l,{
          value:"BASEBALL"
        }
        ,{
          default:r(()=>[G(k(i(o)("stats.gameModeBaseball")),1)]),_:1
        }
        ),s(l,{
          value:"SOFTBALL"
        }
        ,{
          default:r(()=>[G(k(i(o)("stats.gameModeSoftball")),1)]),_:1
        }
        )]),_:1
      }
      ,8,["modelValue"]),s(b,{
        modelValue:T.value,"onUpdate:modelValue":t[1]||(t[1]=a=>T.value=a),class:"events-view-toggle",onChange:ll
      }
      ,{
        default:r(()=>[s(l,{
          value:"player"
        }
        ,{
          default:r(()=>[G(k(i(o)("stats.scopePlayer")),1)]),_:1
        }
        ),s(l,{
          value:"team"
        }
        ,{
          default:r(()=>[G(k(i(o)("stats.scopeTeam")),1)]),_:1
        }
        )]),_:1
      }
      ,8,["modelValue"])]),F("div",xn,[s(w,{
        modelValue:X.value,"onUpdate:modelValue":t[2]||(t[2]=a=>X.value=a),placeholder:i(o)("stats.allYears"),multiple:"",clearable:"","collapse-tags":"","collapse-tags-tooltip":"",class:"stats-filter-select stats-filter-select--year","popper-class":"stats-filter-popper"
      }
      ,{
        default:r(()=>[(d(!0),A(we,null,ze(Ta.value,a=>(d(),x(f,{
          key:a,label:String(a),value:a
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","placeholder"]),s(w,{
        modelValue:V.value,"onUpdate:modelValue":t[3]||(t[3]=a=>V.value=a),placeholder:i(o)("stats.allSeasons"),multiple:"",clearable:"","collapse-tags":"","collapse-tags-tooltip":"",class:"stats-filter-select stats-filter-select--event","popper-class":"stats-filter-popper"
      }
      ,{
        default:r(()=>[(d(!0),A(we,null,ze(dt.value,a=>(d(),x(f,{
          key:a.id,label:`${a.name}${a.season?` (${
            a.season
          }
          )`:""}`,value:a.id
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","placeholder"]),T.value==="player"?(d(),x(w,{
        key:0,modelValue:ee.value,"onUpdate:modelValue":t[4]||(t[4]=a=>ee.value=a),disabled:m.value==="standings"||T.value==="team",clearable:"",class:"stats-filter-select stats-filter-select--position","popper-class":"stats-filter-popper",placeholder:i(o)("stats.filterPosition")
      }
      ,{
        default:r(()=>[s(f,{
          label:i(o)("stats.allPositions"),value:""
        }
        ,null,8,["label"]),(d(!0),A(we,null,ze(La.value,a=>(d(),x(f,{
          key:a,label:i(yn)(a),value:a
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","disabled","placeholder"])):ge("",!0),T.value==="player"?(d(),x(w,{
        key:1,modelValue:$.value,"onUpdate:modelValue":t[5]||(t[5]=a=>$.value=a),disabled:m.value==="standings",placeholder:i(o)("stats.allTeams"),multiple:"",clearable:"","collapse-tags":"","collapse-tags-tooltip":"",class:"stats-filter-select stats-filter-select--team","popper-class":"stats-filter-popper"
      }
      ,{
        default:r(()=>[(d(!0),A(we,null,ze(Ee.value,a=>(d(),x(f,{
          key:a.id,label:a.name,value:a.id
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","disabled","placeholder"])):ge("",!0),T.value==="player"?(d(),x(w,{
        key:2,modelValue:ue.value,"onUpdate:modelValue":t[6]||(t[6]=a=>ue.value=a),disabled:m.value==="standings"||T.value==="team",clearable:"",class:"stats-filter-select","popper-class":"stats-filter-popper",placeholder:i(o)("stats.filterHomeAway")
      }
      ,{
        default:r(()=>[s(f,{
          label:i(o)("stats.allHomeAway"),value:""
        }
        ,null,8,["label"]),s(f,{
          label:i(o)("stats.home"),value:"home"
        }
        ,null,8,["label"]),s(f,{
          label:i(o)("stats.away"),value:"away"
        }
        ,null,8,["label"])]),_:1
      }
      ,8,["modelValue","disabled","placeholder"])):ge("",!0),T.value==="player"?(d(),x(c,{
        key:3,modelValue:Ae.value,"onUpdate:modelValue":t[7]||(t[7]=a=>Ae.value=a),disabled:m.value==="standings"||T.value==="team",clearable:"",class:"stats-filter-input stats-filter-input--player",placeholder:i(o)("stats.filterPlayerName"),onBlur:h
      }
      ,null,8,["modelValue","disabled","placeholder"])):ge("",!0)]),s(g,{
        modelValue:m.value,"onUpdate:modelValue":t[8]||(t[8]=a=>m.value=a),onTabChange:al
      }
      ,{
        default:r(()=>[T.value==="team"?(d(),x(S,{
          key:0,label:i(o)("stats.tabStandings"),name:"standings"
        }
        ,null,8,["label"])):ge("",!0),s(S,{
          label:i(o)("stats.tabPitching"),name:"pitching"
        }
        ,null,8,["label"]),s(S,{
          label:i(o)("stats.tabBatting"),name:"batting"
        }
        ,null,8,["label"]),s(S,{
          label:i(o)("stats.tabFielding"),name:"fielding"
        }
        ,null,8,["label"]),s(S,{
          label:i(o)("stats.tabFieldingPositions"),name:"fieldingPositions"
        }
        ,null,8,["label"])]),_:1
      }
      ,8,["modelValue"]),m.value==="standings"?bt((d(),A("div",{
        key:0,class:"standings-wrap","element-loading-text":i(o)("common.loading")
      }
      ,[F("div",On,[s(Tt,{
        "table-ref":he.value,"compact-hint":y.value,onHScroll:Fe
      }
      ,null,8,["table-ref","compact-hint"]),s(Ue,{
        ref_key:"standingsTableRef",ref:he,"scrollbar-always-on":"",data:tt.value,stripe:"","highlight-current-row":"","row-key":i(Ka),"current-row-key":ae.value??void 0,size:y.value?"small":"default",class:"leaders-table stats-data-table",style:{
          width:"100%"
        }
        ,"empty-text":i(o)("stats.noData"),onRowClick:hl
      }
      ,{
        default:r(()=>[s(P,{
          type:"index",width:"50",align:"center",fixed:"left",index:a=>(O.value-1)*_.value+a+1
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"rank",left:!0
          }
          )]),_:1
        }
        ,8,["index"]),s(P,{
          label:i(o)("stats.col.team"),"min-width":ft.value,fixed:"left",align:"left","class-name":"col-team"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"team",left:!0
          }
          )]),default:r(({
            row:a
          }
          )=>[F("div",zn,[a.teamId?(d(),x(W,{
            key:0,to:i(D)(`teams/${a.teamId}`),class:"portal-entity-link portal-entity-link--team"
          }
          ,{
            default:r(()=>[G(k(a.teamName),1)]),_:2
          }
          ,1032,["to"])):(d(),A("span",Bn,k(a.teamName),1))])]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"win","min-width":y.value?58:66,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"win"
          }
          )]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"draw","min-width":y.value?58:66,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"draw"
          }
          )]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"loss","min-width":y.value?58:66,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"loss"
          }
          )]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"points","min-width":y.value?64:74,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"points"
          }
          )]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"winPct","min-width":y.value?58:68,align:"center"
        }
        ,{
          header:r(()=>[s(Oe,{
            placement:"top","show-after":300,effect:"dark",content:i(o)("stats.winRateStandingsTip")
          }
          ,{
            default:r(()=>[F("span",Dn,[s(I,{
              "col-key":"winRate"
            }
            )])]),_:1
          }
          ,8,["content"])]),default:r(({
            row:a
          }
          )=>[G(k(i(Ln)(a.winPct)),1)]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"gb","min-width":y.value?52:58,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"gb"
          }
          )]),default:r(({
            row:a
          }
          )=>[G(k(i(Rn)(a.gb)),1)]),_:1
        }
        ,8,["min-width"]),s(P,{
          prop:"runDiff","min-width":y.value?52:58,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"runDiff"
          }
          )]),default:r(({
            row:a
          }
          )=>[G(k(i(Cn)(a.runDiff)),1)]),_:1
        }
        ,8,["min-width"]),s(P,{
          "min-width":y.value?72:84,align:"center"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"streak"
          }
          )]),default:r(({
            row:a
          }
          )=>[a.streakType==="none"?(d(),A("span",Mn,"—")):a.streakType==="W"?(d(),A("span",Hn,k(i(o)("stats.streakWins",{
            n:a.streakCount
          }
          )),1)):a.streakType==="L"?(d(),A("span",Nn,k(i(o)("stats.streakLosses",{
            n:a.streakCount
          }
          )),1)):(d(),A("span",Un,k(i(o)("stats.streakDraws",{
            n:a.streakCount
          }
          )),1))]),_:1
        }
        ,8,["min-width"]),s(P,{
          "min-width":y.value?78:88,align:"center"
        }
        ,{
          header:r(()=>[s(Oe,{
            placement:"top","show-after":300,effect:"dark",content:i(o)("stats.standingsRecentHeaderTip")
          }
          ,{
            default:r(()=>[F("span",Vn,[s(I,{
              "col-key":"recentRecord"
            }
            )])]),_:1
          }
          ,8,["content"])]),default:r(({
            row:a
          }
          )=>[a.recentN>0?(d(),A(we,{
            key:0
          }
          ,[G(k(a.recentW)+"-"+k(a.recentD)+"-"+k(a.recentL),1)],64)):(d(),A("span",Gn,"—"))]),_:1
        }
        ,8,["min-width"])]),_:1
      }
      ,8,["data","row-key","current-row-key","size","empty-text"])]),F("div",{
        class:ot(["stats-pagination-wrap",{
          "stats-pagination-wrap--compact":y.value
        }
        ])
      }
      ,[s(Ve,{
        "current-page":O.value,"onUpdate:currentPage":t[9]||(t[9]=a=>O.value=a),"page-size":_.value,"onUpdate:pageSize":t[10]||(t[10]=a=>_.value=a),"page-sizes":i(wt),total:He.value,layout:pt.value,"pager-count":gt.value,size:vt.value,background:"",onCurrentChange:El,onSizeChange:Fl
      }
      ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,In)),[[Ke,q.value]]):m.value==="pitching"?bt((d(),A("div",{
        key:1,class:"leaders-wrap","element-loading-text":i(o)("common.loading")
      }
      ,[T.value==="player"?(d(),A("div",Qn,[F("span",Yn,k(i(o)("stats.qualificationTitle")),1),F("span",{
        class:"leader-qualification-notice__body"
      }
      ,zq.value?k(ml.value):k(i(o)("stats.qualificationDisabled")),1),s(en,{
        disabled:!ee.value,content:i(o)("stats.qualificationDisabledByPosition"),placement:"top"
      }
      ,{
        default:r(()=>[s(Cb,{
          modelValue:zq.value,"onUpdate:modelValue":t[18]||(t[18]=a=>Jq(a)),disabled:!!ee.value,class:"leader-qualification-check",label:i(o)("stats.qualificationToggleLabel"),id:"leader-qualification-toggle",name:"leader-qualification-toggle"
        }
        ,null,8,["modelValue","disabled","label"])]),_:1
      }
      ,8,["disabled","content"])])):ge("",!0),F("div",$n,[T.value==="player"?(d(),x(pa,{
        key:0,ref_key:"pitchingTableRef",ref:lt,onHScroll:Fe,rows:Le.value,"row-key":i(J),"highlight-row-key":ne.value,"is-mobile":y.value,"team-column-width":cl.value,"empty-text":i(o)("stats.noData"),"default-sort":{
          prop:ye.value,order:Se.value
        }
        ,"index-offset":(C.value-1)*_.value,"metric-cols":i(_a),"metric-key-prefix":"p-","is-stats-rate-col":i(Et),"format-stats-rate":i(Ct),"format-position-display":jt,"player-avatar":Xt,"player-link":a=>i(D)(`players/${a}/clubhouse`),"team-link":a=>i(D)(`teams/${a}`),"show-mobile-name-popover-on-number-click":!0,"term-domain":"pitching","term-subject":"pitcher","highlight-metric-key":oe.value,"onUpdate:highlightMetricKey":Ll,onSortChange:wl,onRowClick:Sl
      }
      ,null,8,["rows","row-key","highlight-row-key","is-mobile","team-column-width","empty-text","default-sort","index-offset","metric-cols","is-stats-rate-col","format-stats-rate","player-link","team-link","highlight-metric-key"])):(d(),A("div",Wn,[s(Tt,{
        "table-ref":Ut.value,"compact-hint":y.value,onHScroll:Fe
      }
      ,null,8,["table-ref","compact-hint"]),s(Ue,{
        ref_key:"teamPitchingTableRef",ref:Ut,"scrollbar-always-on":"",data:Mt.value,"default-sort":{
          prop:Gt.value,order:Kt.value
        }
        ,stripe:"","highlight-current-row":"","row-key":"teamId",size:y.value?"small":"default",class:"leaders-table stats-data-table",style:{
          width:"100%"
        }
        ,"empty-text":i(o)("stats.noData"),onSortChange:Pl
      }
      ,{
        default:r(()=>[s(P,{
          type:"index",width:"50",align:"center",fixed:"left","class-name":"col-index",index:a=>(C.value-1)*_.value+a+1
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"rank"
          }
          )]),_:1
        }
        ,8,["index"]),s(P,{
          prop:"teamName","min-width":ft.value,fixed:"left",align:"left","class-name":"col-team"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"team",left:!0
          }
          )]),default:r(({
            row:a
          }
          )=>[F("div",jn,[a.teamId?(d(),x(W,{
            key:0,to:i(D)(`teams/${a.teamId}`),class:"portal-entity-link portal-entity-link--team"
          }
          ,{
            default:r(()=>[G(k(a.teamName),1)]),_:2
          }
          ,1032,["to"])):(d(),A("span",Xn,k(a.teamName),1))])]),_:1
        }
        ,8,["min-width"]),(d(!0),A(we,null,ze(i(Ja),a=>(d(),x(P,{
          key:"tp-"+a.key,prop:a.prop,"min-width":shw(a.key,a.width),align:"center","class-name":"col-sort-metric",sortable:"custom"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":a.colKey,"header-key":shk(a.key,a.colKey)
          }
          ,null,8,["col-key","header-key"])]),_:2
        }
        ,1032,["prop","min-width"]))),128))]),_:1
      }
      ,8,["data","default-sort","size","empty-text"])]))]),F("div",{
        class:ot(["stats-pagination-wrap",{
          "stats-pagination-wrap--compact":y.value
        }
        ])
      }
      ,[s(Ve,{
        "current-page":C.value,"onUpdate:currentPage":t[11]||(t[11]=a=>C.value=a),"page-size":_.value,"onUpdate:pageSize":t[12]||(t[12]=a=>_.value=a),"page-sizes":i(wt),total:de.value,layout:pt.value,"pager-count":gt.value,size:vt.value,background:"",onCurrentChange:Zt,onSizeChange:Jt
      }
      ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,Kn)),[[Ke,q.value]]):m.value==="batting"?bt((d(),A("div",{
        key:2,class:"leaders-wrap","element-loading-text":i(o)("common.loading")
      }
      ,[T.value==="player"?(d(),A("div",Jn,[F("span",qn,k(i(o)("stats.qualificationTitle")),1),F("span",{
        class:"leader-qualification-notice__body"
      }
      ,zq.value?k(fl.value):k(i(o)("stats.qualificationDisabled")),1),s(en,{
        disabled:!ee.value,content:i(o)("stats.qualificationDisabledByPosition"),placement:"top"
      }
      ,{
        default:r(()=>[s(Cb,{
          modelValue:zq.value,"onUpdate:modelValue":t[19]||(t[19]=a=>Jq(a)),disabled:!!ee.value,class:"leader-qualification-check",label:i(o)("stats.qualificationToggleLabel"),id:"leader-qualification-toggle",name:"leader-qualification-toggle"
        }
        ,null,8,["modelValue","disabled","label"])]),_:1
      }
      ,8,["disabled","content"])])):ge("",!0),F("div",ei,[T.value==="player"?(d(),x(pa,{
        key:0,ref_key:"battingTableRef",ref:at,onHScroll:Fe,rows:Re.value,"row-key":i(J),"highlight-row-key":le.value,"is-mobile":y.value,"team-column-width":dl.value,"empty-text":i(o)("stats.noData"),"default-sort":{
          prop:fe.value,order:me.value
        }
        ,"index-offset":(L.value-1)*_.value,"metric-cols":i(ya),"metric-key-prefix":"b-","is-stats-rate-col":i(Et),"format-stats-rate":i(Ct),"format-position-display":jt,"player-avatar":Xt,"player-link":a=>i(D)(`players/${a}/clubhouse`),"team-link":a=>i(D)(`teams/${a}`),"show-mobile-name-popover-on-number-click":!0,"term-domain":"batting","term-subject":"batter","highlight-metric-key":se.value,"onUpdate:highlightMetricKey":Rl,onSortChange:bl,onRowClick:yl
      }
      ,null,8,["rows","row-key","highlight-row-key","is-mobile","team-column-width","empty-text","default-sort","index-offset","metric-cols","is-stats-rate-col","format-stats-rate","player-link","team-link","highlight-metric-key"])):(d(),A("div",ti,[s(Tt,{
        "table-ref":Nt.value,"compact-hint":y.value,onHScroll:Fe
      }
      ,null,8,["table-ref","compact-hint"]),s(Ue,{
        ref_key:"teamBattingTableRef",ref:Nt,"scrollbar-always-on":"",data:Dt.value,"default-sort":{
          prop:Qt.value,order:Yt.value
        }
        ,stripe:"","highlight-current-row":"","row-key":"teamId",size:y.value?"small":"default",class:"leaders-table stats-data-table",style:{
          width:"100%"
        }
        ,"empty-text":i(o)("stats.noData"),onSortChange:Tl
      }
      ,{
        default:r(()=>[s(P,{
          type:"index",width:"50",align:"center",fixed:"left","class-name":"col-index",index:a=>(L.value-1)*_.value+a+1
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"rank"
          }
          )]),_:1
        }
        ,8,["index"]),s(P,{
          prop:"teamName","min-width":ft.value,fixed:"left",align:"left","class-name":"col-team"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"team",left:!0
          }
          )]),default:r(({
            row:a
          }
          )=>[F("div",ai,[a.teamId?(d(),x(W,{
            key:0,to:i(D)(`teams/${a.teamId}`),class:"portal-entity-link portal-entity-link--team"
          }
          ,{
            default:r(()=>[G(k(a.teamName),1)]),_:2
          }
          ,1032,["to"])):(d(),A("span",li,k(a.teamName),1))])]),_:1
        }
        ,8,["min-width"]),(d(!0),A(we,null,ze(i(Xa),a=>(d(),x(P,{
          key:"tb-"+a.key,prop:a.prop,"min-width":shw(a.key,a.width),align:"center","class-name":"col-sort-metric",sortable:"custom"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":a.colKey,"header-key":shk(a.key,a.colKey)
          }
          ,null,8,["col-key","header-key"])]),_:2
        }
        ,1032,["prop","min-width"]))),128))]),_:1
      }
      ,8,["data","default-sort","size","empty-text"])]))]),F("div",{
        class:ot(["stats-pagination-wrap",{
          "stats-pagination-wrap--compact":y.value
        }
        ])
      }
      ,[s(Ve,{
        "current-page":L.value,"onUpdate:currentPage":t[13]||(t[13]=a=>L.value=a),"page-size":_.value,"onUpdate:pageSize":t[14]||(t[14]=a=>_.value=a),"page-sizes":i(wt),total:ce.value,layout:pt.value,"pager-count":gt.value,size:vt.value,background:"",onCurrentChange:Zt,onSizeChange:Jt
      }
      ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,Zn)),[[Ke,q.value]]):m.value==="fielding"?bt((d(),A("div",{
        key:3,class:"leaders-wrap","element-loading-text":i(o)("common.loading")
      }
      ,[F("div",ii,[T.value==="player"?(d(),x(pa,{
        key:0,ref_key:"fieldingTableRef",ref:nt,onHScroll:Fe,rows:Ce.value,"row-key":i(J),"highlight-row-key":ie.value,"is-mobile":y.value,"team-column-width":vl.value,"empty-text":i(o)("stats.noData"),"default-sort":{
          prop:_e.value,order:be.value
        }
        ,"index-offset":(E.value-1)*_.value,"metric-cols":i(Sa),"metric-key-prefix":"f-","is-stats-rate-col":i(Et),"format-stats-rate":i(Ct),"format-position-display":jt,"player-avatar":Xt,"player-link":a=>i(D)(`players/${a}/clubhouse`),"team-link":a=>i(D)(`teams/${a}`),"show-mobile-name-popover-on-number-click":!0,"term-domain":"fielding","term-subject":"fielder","highlight-metric-key":re.value,"onUpdate:highlightMetricKey":Cl,onSortChange:kl,onRowClick:_l
      }
      ,null,8,["rows","row-key","highlight-row-key","is-mobile","team-column-width","empty-text","default-sort","index-offset","metric-cols","is-stats-rate-col","format-stats-rate","player-link","team-link","highlight-metric-key"])):(d(),A("div",si,[s(Tt,{
        "table-ref":Vt.value,"compact-hint":y.value,onHScroll:Fe
      }
      ,null,8,["table-ref","compact-hint"]),s(Ue,{
        ref_key:"teamFieldingTableRef",ref:Vt,"scrollbar-always-on":"",data:Ht.value,"default-sort":{
          prop:$t.value,order:Wt.value
        }
        ,stripe:"","highlight-current-row":"","row-key":"teamId",size:y.value?"small":"default",class:"leaders-table stats-data-table",style:{
          width:"100%"
        }
        ,"empty-text":i(o)("stats.noData"),onSortChange:Al
      }
      ,{
        default:r(()=>[s(P,{
          type:"index",width:"50",align:"center",fixed:"left","class-name":"col-index",index:a=>(E.value-1)*_.value+a+1
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"rank"
          }
          )]),_:1
        }
        ,8,["index"]),s(P,{
          prop:"teamName","min-width":ft.value,fixed:"left",align:"left","class-name":"col-team"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":"team",left:!0
          }
          )]),default:r(({
            row:a
          }
          )=>[F("div",oi,[a.teamId?(d(),x(W,{
            key:0,to:i(D)(`teams/${a.teamId}`),class:"portal-entity-link portal-entity-link--team"
          }
          ,{
            default:r(()=>[G(k(a.teamName),1)]),_:2
          }
          ,1032,["to"])):(d(),A("span",ri,k(a.teamName),1))])]),_:1
        }
        ,8,["min-width"]),(d(!0),A(we,null,ze(i(Za),a=>(d(),x(P,{
          key:"tf-"+a.key,prop:a.prop,"min-width":shw(a.key,a.width),align:"center","class-name":"col-sort-metric",sortable:"custom"
        }
        ,{
          header:r(()=>[s(I,{
            "col-key":a.colKey,"header-key":shk(a.key,a.colKey)
          }
          ,null,8,["col-key","header-key"])]),_:2
        }
        ,1032,["prop","min-width"]))),128))]),_:1
      }
      ,8,["data","default-sort","size","empty-text"])]))]),F("div",{
        class:ot(["stats-pagination-wrap",{
          "stats-pagination-wrap--compact":y.value
        }
        ])
      }
      ,[s(Ve,{
        "current-page":E.value,"onUpdate:currentPage":t[15]||(t[15]=a=>E.value=a),"page-size":_.value,"onUpdate:pageSize":t[16]||(t[16]=a=>_.value=a),"page-sizes":i(wt),total:ve.value,layout:pt.value,"pager-count":gt.value,size:vt.value,background:"",onCurrentChange:Zt,onSizeChange:Jt
      }
      ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,ni)),[[Ke,q.value]]):m.value==="fieldingPositions"?(d(),x(PortalFieldingPositions,{key:5,years:X.value,eventIds:V.value,teamIds:$.value,position:T.value==="team"?"":ee.value,homeAway:T.value==="team"?"":ue.value,gameMode:te.value,scope:T.value,playerName:T.value==="team"?"":Ae.value,qualificationOn:zq.value,"onUpdate:qualificationOn":Jq},null,8,["years","eventIds","teamIds","position","homeAway","gameMode","scope","playerName","qualificationOn"])):ge("",!0),m.value==="batting"||m.value==="pitching"||m.value==="fielding"?(d(),x(Ge,{
        key:4,visible:j.value,placement:"left",width:220,trigger:"manual","popper-class":"field-settings-guide"
      }
      ,{
        reference:r(()=>[F("div",{
          class:ot(["floating-settings-wrap",{
            "mobile-overlay-hidden":!pe.value&&!j.value
          }
          ]),onMouseenter:sl,onMouseleave:ol,onFocusin:rl,onFocusout:ul
        }
        ,[s(aa,{
          "is-dot":!K.value,type:"danger"
        }
        ,{
          default:r(()=>[s(St,{
            circle:"",class:"floating-settings-btn",title:i(o)("stats.columnAdjust"),onClick:el
          }
          ,{
            default:r(()=>[s(ta,null,{
              default:r(()=>[s(i(Vl))]),_:1
            }
            )]),_:1
          }
          ,8,["title"])]),_:1
        }
        ,8,["is-dot"])],34)]),default:r(()=>[F("div",ui,[F("div",ci,k(i(o)("fieldSettings.guideTitle")),1),F("div",di,k(i(o)("fieldSettings.guideDesc")),1),F("div",vi,[s(St,{
          link:"",type:"primary",size:"small",onClick:qa
        }
        ,{
          default:r(()=>[G(k(i(o)("fieldSettings.guideConfirm")),1)]),_:1
        }
        )])])]),_:1
      }
      ,8,["visible"])):ge("",!0),s(Sn,{
        modelValue:rt.value,"onUpdate:modelValue":t[17]||(t[17]=a=>rt.value=a),"active-tab":ba.value,scope:T.value,"include-game-detail-option":!0
      }
      ,null,8,["modelValue","active-tab","scope"])])
    }
    
  }
  
}
),xi=dn(mi,[["__scopeId","data-v-8b51a23d"]]);

export default xi;
