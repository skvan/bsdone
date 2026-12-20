// statsEventCascade —— 行为保真移植自编译产物 statsEventCascade-8E_5J1uN（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
// #763 上榜条件开关：PortalLeadersTable 球员名后「未达上榜条件」徽标为登记性移植偏差（详见 leader-qual-badge）
import { nextTick as H, withModifiers as q, createElementBlock as C, defineComponent as Y, createTextVNode as W, computed as K, toDisplayString as v, createElementVNode as w, unref as j, normalizeClass as $, createBlock as A, ref as D, createVNode as g, openBlock as h, withCtx as f, onUnmounted as X, Fragment as F, resolveComponent as ne, watch as I, onMounted as J, renderList as oe, createCommentVNode as V } from 'vue';
import { DArrowRight as ee, DArrowLeft as te } from '@element-plus/icons-vue';
import { ElIcon as le, ElTableColumn as ae, ElTable as re, ElButton as se, ElTooltip as Q } from 'element-plus';
import { useI18n as Z } from 'vue-i18n';
import { truncateString as ie } from '../../utils/textFormat';
import { exportSfc as G } from '../../utils/exportSfc';
import { deriveYearsFromDateRange as ce } from '../../utils/portalYearQuery';
import { normalizeGlossaryKey as ue } from '../../utils/baseballGlossary';
import { getGlossaryEntry as me } from '../../utils/baseballGlossary';
import { statsHeaderKey as shk } from '../../stores/statsHeaderKeys';
import { statsColumnWidth as shw } from '../../stores/statsHeaderKeys';
import { getEventYear as fe } from '../../composables/useEventGames';
import '../../styles/legacy/stats-event-cascade.css';
var de={
  class:"stats-col-tip-title"
}
,he={
  class:"stats-col-tip-body"
}
,ve={
  key:0,class:"stats-col-tip-formula"
}
,ye={
  class:"stats-col-primary"
}
,be={
  class:"stats-col-en"
}
,pe={
  class:"stats-col-primary"
}
,ge={
  class:"stats-col-en"
}
,_e=Y({
  __name:"StatsColHeader",props:{
    colKey:{
      
    }
    ,headerKey:{

    }
    ,left:{
      type:Boolean
    }
    ,termDomain:{
      
    }
    ,termSubject:{
      
    }
    
  }
  ,setup(e){
    const m=e,{
      locale:y,t:r,te:n
    }
    =Z(),i=K(()=>!String(y.value).startsWith("zh")),L=K(()=>String(y.value||"en")),d=K(()=>L.value.toLowerCase()),M=K(()=>{
      const o=d.value;
      return o.startsWith("ja")?"ja":o.startsWith("ko")?"ko":o.startsWith("zh-tw")||o.startsWith("zh-hk")||o.startsWith("zh-hant")?"zh-TW":o.startsWith("zh")?"zh-CN":(o.startsWith("en"),"en")
    }
    ),S=K(()=>i.value?"zh-CN":M.value),E=K(()=>m.headerKey||ue(m.colKey,{
      domain:m.termDomain,subject:m.termSubject
    }
    )),T=K(()=>me(E.value,{
      domain:m.termDomain,subject:m.termSubject
    }
    )),k=K(()=>{
      if(!T.value)return null;
      const o=E.value;
      if(!o)return null;
      const b=`glossary.term.${o}.fullName`,_=`glossary.term.${o}.definition`,P=[M.value,"en"],R=P.find((l,c)=>n(b,l)&&(n(_,l)||c===P.length-1));
      if(!R||!n(b,R))return null;
      const t=T.value.formula,s=(()=>{
        if(!t)return"";
        if(!t.startsWith("@"))return t;
        const l=t.slice(1);
        return n(l,R)?r(l,{
          
        }
        ,{
          locale:R
        }
        ):n(l,"en")?r(l,{
          
        }
        ,{
          locale:"en"
        }
        ):""
      }
      )();
      return{
        fullName:r(b,{
          
        }
        ,{
          locale:R
        }
        ),definition:n(_,R)?r(_,{
          
        }
        ,{
          locale:R
        }
        ):"",formula:s
      }
      
    }
    ),N=K(()=>{
      const headerStatsKey="stats.col."+(m.headerKey||m.colKey);
      if(n(headerStatsKey,S.value))return r(headerStatsKey,{

      }
      ,{
        locale:S.value
      }
      );
      const o=E.value;
      if(o){
        const b=`glossary.term.${o}.fullName`;
        if(n(b,S.value))return r(b,{
          
        }
        ,{
          locale:S.value
        }
        )
      }
      const y="stats.col."+m.colKey;
      return n(y,S.value)?r(y,{

      }
      ,{
        locale:S.value
      }
      ):r("stats.colEn."+m.colKey)
    }
    ),x=K(()=>{
      const o=E.value;
      if(o){
        const b=`glossary.term.${o}.shortLabel`;
        if(n(b,"en"))return r(b,{
          
        }
        ,{
          locale:"en"
        }
        )
      }
      return r("stats.colEn."+m.colKey)
    }
    );
    return(o,b)=>{
      const _=Q;
      return T.value&&k.value?(h(),A(_,{
        key:0,placement:"top",effect:"dark"
      }
      ,{
        content:f(()=>[w("div",de,v(k.value?.fullName),1),w("div",he,v(k.value?.definition),1),k.value?.formula?(h(),C("div",ve,v(k.value.formula),1)):V("",!0)]),default:f(()=>[w("div",{
          class:$(["stats-col-header stats-col-header--with-tip",{
            "stats-col-header-left":e.left
          }
          ])
        }
        ,[i.value?(h(),C(F,{
          key:0
        }
        ,[W(v(x.value),1)],64)):(h(),C(F,{
          key:1
        }
        ,[w("span",ye,v(N.value),1),w("span",be,v(x.value),1)],64))],2)]),_:1
      }
      )):(h(),C("div",{
        key:1,class:$(["stats-col-header",{
          "stats-col-header-left":e.left
        }
        ])
      }
      ,[i.value?(h(),C(F,{
        key:0
      }
      ,[W(v(x.value),1)],64)):(h(),C(F,{
        key:1
      }
      ,[w("span",pe,v(N.value),1),w("span",ge,v(x.value),1)],64))],2))
    }
    
  }
  
}
),O=G(_e,[["__scopeId","data-v-4a777bd8"]]),Se={
  class:"stats-table-hscroll-hint"
}
,ke={
  class:"stats-table-hscroll-inner"
}
,we=200,U=240,Ce=Y({
  __name:"StatsTableHScroll",props:{
    tableRef:{
      
    }
    ,compactHint:{
      type:Boolean,default:!1
    }
    
  }
  ,emits:["hScroll"],setup(e,{
    emit:m
  }
  ){
    const y=e,{
      t:r,locale:n
    }
    =Z();
    function i(){
      const l=y.tableRef;
      return l==null?null:typeof l=="object"&&"value"in l?l.value:l
    }
    const u=D(null);
    let L=null;
    function d(){
      const l=u.value;
      if(!l)return;
      const c=l.closest(".stats-table-shell");
      if(!c)return;
      const p=Math.ceil(l.offsetHeight);
      c.style.setProperty("--stats-table-hscroll-offset",`${p}px`)
    }
    const M=m;
    let S=null;
    function E(l){
      S&&clearTimeout(S),S=setTimeout(()=>{
        S=null,M("hScroll",Math.max(0,Math.round(l.scrollLeft)))
      }
      ,we)
    }
    const T=D(!1),k=D(!1);
    function N(l){
      if(!l)return null;
      const c=l.$el;
      if(!c)return null;
      const p=c.querySelector(".el-scrollbar__wrap");
      return p||c.querySelector(".el-table__body-wrapper")
    }
    function x(){
      const l=N(i());
      if(!l){
        T.value=!1,k.value=!1;
        return
      }
      const c=Math.max(0,l.scrollWidth-l.clientWidth);
      if(c<=0){
        T.value=!1,k.value=!1;
        return
      }
      const p=l.scrollLeft;
      T.value=p>2,k.value=p<c-2
    }
    function o(l){
      const c=i(),p=N(c??null);
      if(!p||!c?.setScrollLeft)return;
      const z=Math.max(0,p.scrollWidth-p.clientWidth),a=Math.max(0,Math.min(z,p.scrollLeft+l));
      c.setScrollLeft(a),H(x)
    }
    let b=null,_=null;
    function P(){
      S&&(clearTimeout(S),S=null),b&&(b.removeEventListener("scroll",R),b=null),_&&(_.disconnect(),_=null)
    }
    function R(){
      const l=N(i());
      x(),l&&E(l)
    }
    function t(){
      P(),H(()=>{
        const l=N(i());
        b=l,l&&(l.addEventListener("scroll",R,{
          passive:!0
        }
        ),_=new ResizeObserver(()=>x()),_.observe(l)),x()
      }
      )
    }
    I(()=>i(),()=>{
      t(),H(d)
    }
    ,{
      immediate:!0
    }
    ),I(n,()=>H(d)),I(()=>y.compactHint,()=>H(d));
    function s(){
      x(),d()
    }
    return J(()=>{
      window.addEventListener("resize",s,{
        passive:!0
      }
      ),H(()=>{
        d(),u.value&&(L=new ResizeObserver(()=>d()),L.observe(u.value))
      }
      )
    }
    ),X(()=>{
      window.removeEventListener("resize",s),L?.disconnect(),L=null,P()
    }
    ),(l,c)=>{
      const p=le,z=se;
      return h(),C("div",{
        ref_key:"anchorRef",ref:u,class:$(["stats-table-hscroll-anchor",{
          "stats-table-hscroll-anchor--compact":e.compactHint
        }
        ])
      }
      ,[w("p",Se,v(e.compactHint?j(r)("stats.tableViewHintShort"):j(r)("stats.tableViewHint")),1),w("div",ke,[g(z,{
        circle:"",size:"small",class:$(["stats-table-hscroll-btn",{
          "stats-table-hscroll-btn--active":T.value
        }
        ]),disabled:!T.value,title:j(r)("stats.scrollTableLeft"),"aria-label":j(r)("stats.scrollTableLeft"),onClick:c[0]||(c[0]=a=>o(-U))
      }
      ,{
        default:f(()=>[g(p,null,{
          default:f(()=>[g(j(te))]),_:1
        }
        )]),_:1
      }
      ,8,["class","disabled","title","aria-label"]),g(z,{
        circle:"",size:"small",class:$(["stats-table-hscroll-btn",{
          "stats-table-hscroll-btn--active":k.value
        }
        ]),disabled:!k.value,title:j(r)("stats.scrollTableRight"),"aria-label":j(r)("stats.scrollTableRight"),onClick:c[1]||(c[1]=a=>o(U))
      }
      ,{
        default:f(()=>[g(p,null,{
          default:f(()=>[g(j(ee))]),_:1
        }
        )]),_:1
      }
      ,8,["class","disabled","title","aria-label"])])],2)
    }
    
  }
  
}
),Le=G(Ce,[["__scopeId","data-v-5abedfc6"]]),Re={
  class:"stats-table-shell"
}
,Ke={
  class:"cell-with-avatar"
}
,Te={
  class:"cell-player-line"
}
,xe=["title"],Me={
  key:1,class:"player-name-anchor"
}
,Ne=["onClick"],je={
  key:1,class:"player-number"
}
,He={
  key:1
}
,Ee=["onClick"],Pe=176,ze=5,We=Y({
  __name:"PortalLeadersTable",props:{
    rows:{
      
    }
    ,rowKey:{
      
    }
    ,isMobile:{
      type:Boolean
    }
    ,emptyText:{
      
    }
    ,defaultSort:{
      
    }
    ,indexOffset:{
      
    }
    ,showTeamColumn:{
      type:Boolean,default:!0
    }
    ,teamColumnWidth:{
      default:140
    }
    ,positionColumnWidth:{
      default:100
    }
    ,metricCols:{
      
    }
    ,metricKeyPrefix:{
      
    }
    ,isStatsRateCol:{
      
    }
    ,formatStatsRate:{
      
    }
    ,formatPositionDisplay:{
      
    }
    ,playerAvatar:{
      
    }
    ,playerLink:{
      
    }
    ,teamLink:{
      
    }
    ,showMobileNamePopoverOnNumberClick:{
      type:Boolean,default:!1
    }
    ,termDomain:{
      default:"general"
    }
    ,termSubject:{
      default:"neutral"
    }
    ,highlightMetricKey:{
      
    }
    ,highlightRowKey:{
      
    }
    
  }
  ,emits:["sort-change","row-click","update:highlightMetricKey","hScroll"],setup(e,{
    expose:m,emit:y
  }
  ){
    const{ t:gt }=Z(),r=e,n=y,i=D(null),u=D(null),L=D(null),d=K(()=>r.highlightMetricKey!==void 0?r.highlightMetricKey:L.value);
    function M(t){
      if(t)return r.metricCols.find(s=>s.prop===t)
    }
    function S(t){
      return t?.sortable?d.value===t.key:!1
    }
    function E(t){
      if(!t.sortable)return;
      const s=d.value===t.key?null:t.key;
      r.highlightMetricKey!==void 0?n("update:highlightMetricKey",s):L.value=s
    }
    function T(t){
      return S(M(t.column.property))?"col-metric-highlight":""
    }
    function k(t){
      return S(M(t.column.property))?"col-metric-highlight":""
    }
    function N(t){
      if(t!==void 0){
        if(t!=null&&t!==""){
          H(()=>{
            const s=r.rows.find(l=>String(r.rowKey(l))===t);
            s&&i.value?.setCurrentRow?.(s)
          }
          );
          return
        }
        H(()=>i.value?.setCurrentRow?.(void 0))
      }
      
    }
    I(()=>r.highlightRowKey,t=>{
      N(t)
    }
    ),I(()=>r.rows.length,()=>{
      const t=r.highlightRowKey;
      t===void 0||t==null||t===""||N(t)
    }
    ),I(()=>[r.metricKeyPrefix,r.metricCols.map(t=>t.key).join("|")].join("::"),()=>{
      if(r.highlightMetricKey!==void 0){
        const t=r.highlightMetricKey;
        t!=null&&!r.metricCols.some(s=>s.key===t)&&n("update:highlightMetricKey",null)
      }
      else L.value=null
    }
    );
    function x(t){
      return String(r.rowKey(t))
    }
    function o(t){
      const s=t.playerName,l=s==null?"":String(s).trim();
      return l===""?"-":ie(l,ze)
    }
    function b(t){
      const s=x(t);
      u.value=u.value===s?null:s
    }
    function _(t){
      u.value&&(t.target?.closest(".player-number--clickable")||(u.value=null))
    }
    function P(t){
      u.value=null,n("sort-change",t)
    }
    function R(t,s,l){
      u.value=null,n("row-click",t,s,l)
    }
    return J(()=>{
      window.addEventListener("pointerdown",_,!0)
    }
    ),X(()=>{
      window.removeEventListener("pointerdown",_,!0)
    }
    ),m({
      setCurrentRow:t=>i.value?.setCurrentRow?.(t),setScrollLeft:t=>i.value?.setScrollLeft?.(t)
    }
    ),(t,s)=>{
      const l=ae,c=ne("router-link"),p=Q,z=re;
      return h(),C("div",Re,[g(Le,{
        "table-ref":i.value,"compact-hint":e.isMobile,onHScroll:s[0]||(s[0]=a=>n("hScroll",a))
      }
      ,null,8,["table-ref","compact-hint"]),g(z,{
        ref_key:"tableRef",ref:i,"scrollbar-always-on":"",data:e.rows,stripe:"","highlight-current-row":"","row-key":e.rowKey,"current-row-key":e.highlightRowKey??void 0,size:e.isMobile?"small":"default",class:$(["leaders-table","stats-data-table",{
          "leaders-table--mobile":e.isMobile
        }
        ]),"default-sort":e.defaultSort,"empty-text":e.emptyText,"header-cell-class-name":T,"cell-class-name":k,onSortChange:P,onRowClick:R
      }
      ,{
        default:f(()=>[g(l,{
          type:"index",width:"50",align:"center",fixed:"left","class-name":"col-index",index:a=>e.indexOffset+a+1
        }
        ,{
          header:f(()=>[g(O,{
            "col-key":"rank","term-domain":e.termDomain,"term-subject":e.termSubject
          }
          ,null,8,["term-domain","term-subject"])]),_:1
        }
        ,8,["index"]),g(l,{
          width:Pe,"class-name":"col-player",fixed:"left",align:"left"
        }
        ,{
          header:f(()=>[g(O,{
            "col-key":"player",left:!0,"term-domain":e.termDomain,"term-subject":e.termSubject
          }
          ,null,8,["term-domain","term-subject"])]),default:f(({
            row:a
          }
          )=>[w("div",Ke,[w("span",Te,[g(p,{
            content:String(a.playerName||"-"),trigger:"manual",visible:u.value===x(a),placement:"top","popper-class":"stats-leader-name-popover"
          }
          ,{
            default:f(()=>[w("span",{
              class:"cell-player-name-truncate",title:a.playerName||""
            }
            ,[a.playerId?(h(),A(c,{
              key:0,to:e.playerLink(a.playerId),class:"portal-entity-link player-name-anchor"
            }
            ,{
              default:f(()=>[W(v(o(a)),1)]),_:2
            }
            ,1032,["to"])):(h(),C("span",Me,v(o(a)),1))],8,xe)]),_:2
          }
          ,1032,["content","visible"]),a.qualified===!1?(h(),C("span",{
            key:"qual",class:"leader-qual-badge"
          }
          ,v(gt("stats.qualificationNotMet")),1)):V("",!0),e.showMobileNamePopoverOnNumberClick&&a.number!=null&&a.number!==""?(h(),C("span",{
            key:0,class:"player-number player-number--clickable",onClick:q(B=>b(a),["stop"])
          }
          ," #"+v(a.number),9,Ne)):a.number!=null&&a.number!==""?(h(),C("span",je," #"+v(a.number),1)):V("",!0)])])]),_:1
        }
        ),g(l,{
          width:e.positionColumnWidth,align:"left","class-name":"col-pos"
        }
        ,{
          header:f(()=>[g(O,{
            "col-key":"pos",left:!0,"term-domain":e.termDomain,"term-subject":e.termSubject
          }
          ,null,8,["term-domain","term-subject"])]),default:f(({
            row:a
          }
          )=>[W(v(e.formatPositionDisplay(a)),1)]),_:1
        }
        ,8,["width"]),e.showTeamColumn?(h(),A(l,{
          key:0,width:e.teamColumnWidth,align:"left","class-name":"col-team"
        }
        ,{
          header:f(()=>[g(O,{
            "col-key":"team",left:!0,"term-domain":e.termDomain,"term-subject":e.termSubject
          }
          ,null,8,["term-domain","term-subject"])]),default:f(({
            row:a
          }
          )=>[a.teamId?(h(),A(c,{
            key:0,to:e.teamLink(a.teamId),class:"portal-entity-link portal-entity-link--team"
          }
          ,{
            default:f(()=>[W(v(a.teamName),1)]),_:2
          }
          ,1032,["to"])):(h(),C("span",He,v(a.teamName),1))]),_:1
        }
        ,8,["width"])):V("",!0),(h(!0),C(F,null,oe(e.metricCols,a=>(h(),A(l,{
          key:e.metricKeyPrefix+a.key,prop:a.prop,width:shw(a.key,a.width),align:"center","class-name":a.sortable?"col-sort-metric":"",sortable:a.sortable?"custom":!1
        }
        ,{
          header:f(()=>[w("div",{
            class:"stats-metric-header-hit",onClick:q(B=>E(a),["stop"])
          }
          ,[g(O,{
            "col-key":a.colKey,"header-key":shk(a.key,a.colKey,e.termDomain),"term-domain":e.termDomain,"term-subject":e.termSubject
          }
          ,null,8,["col-key","header-key","term-domain","term-subject"])],8,Ee)]),default:f(({
            row:B
          }
          )=>[W(v(a.formatter?a.formatter(B):e.isStatsRateCol(a.colKey)?e.formatStatsRate(B[a.prop]):B[a.prop]??"-"),1)]),_:2
        }
        ,1032,["prop","width","class-name","sortable"]))),128))]),_:1
      }
      ,8,["data","row-key","current-row-key","size","class","default-sort","empty-text"])])
    }
    
  }
  
}
),qe=G(We,[["__scopeId","data-v-8f23e6cd"]]);
function Ue(e){
  return`${e.playerId}:${e.teamId??""}:${e.position??""}`
}
function Xe(e){
  return String(e.teamId)
}
function Je(e,m,y,r,n){
  if(!e)return;
  if(n){
    const u=n.target;
    if(u instanceof Element&&u.closest("a, button, input, textarea, select, label[for], .player-number, .el-popover__reference"))return
  }
  const i=m(r);
  y.value===i?(e.setCurrentRow(void 0),y.value=null):(y.value=i,e.setCurrentRow(r))
}
function $e(e){
  if(e==null||!String(e).trim())return[];
  const m=String(e).match(/(19\d{2}|20\d{2})/);
  if(!m)return[];
  const y=parseInt(m[1],10);
  return Number.isNaN(y)?[]:[y]
}
function Qe(e,m,y){
  if(y.length===0)return e;
  const r=new Set(y);
  return e.filter(n=>{
    let i=!1;
    (n.startDate||n.endDate)&&(i=ce(n).some(d=>r.has(d)));
    const u=$e(n.season).some(d=>r.has(d)),L=m.some(d=>{
      if(d.eventId!==n.id)return!1;
      const M=fe(d);
      return M!=null&&r.has(M)
    }
    );
    return i||u||L
  }
  )
}
export { qe as PortalLeadersTable };
export { O as StatsColHeader };
export { Je as buildCascadeToggleHandler };
export { Ue as makeStatsPlayerKey };
export { Le as collectCascadeKeys };
export { Xe as resolveCascadeRows };
export { O as createCascadeState };
export { Qe as filterCascadeRows };
