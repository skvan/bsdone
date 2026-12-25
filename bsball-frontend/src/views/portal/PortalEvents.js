// PortalEvents —— 行为保真移植自编译产物 Events-DzDKb0hb（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as ze, ElRadioButton as et, ElIcon as tt, ElSkeleton as nt, ElMessage as ke, ElEmpty as lt, ElButton as st, ElSkeletonItem as it, ElAlert as dt } from 'element-plus';
import { nextTick as U, withModifiers as Ke, createElementBlock as c, defineComponent as Xe, createTextVNode as q, computed as $, toDisplayString as C, createElementVNode as E, unref as l, normalizeClass as Ee, vShow as Ze, createBlock as H, ref as f, createVNode as i, withDirectives as at, openBlock as o, withCtx as g, Fragment as O, watch as N, onMounted as rt, renderList as X, onBeforeUnmount as ot, isRef as ut, createCommentVNode as M } from 'vue';
import { Download as Je } from '@element-plus/icons-vue';
import { useI18n as ct } from 'vue-i18n';
import { onBeforeRouteLeave as vt, useRouter as mt, useRoute as ft } from 'vue-router';
import { resolveAssetUrl as pt } from '../../api/request';
import { formatSmartDateTime as Ie } from '../../utils/dateExtras';
import { useAppConfigStore as gt } from '../../stores/appConfig';
import { exportSfc as yt } from '../../utils/exportSfc';
import { DEFAULT_TEAM_SVG_PATH as ht } from '../../utils/placeholderAssets';
import { parseYearList as St } from '../../utils/portalYearQuery';
import { deriveYearsFromDateRange as _t } from '../../utils/portalYearQuery';
import { EventScheduleSubTable as wt } from '../../components/admin/EventScheduleListTable.js';
import { excludeScheduleRows as Et } from '../../components/admin/EventScheduleListTable.js';
import { default as kt } from '../../components/admin/EventScheduleListTable.js';
import { EventHeaderCell as It } from '../../components/portal/PortalScheduleFilterBar.js';
import { ScheduleViewToggle as bt } from '../../components/portal/PortalScheduleFilterBar.js';
import { buildScheduleSheet as Gt } from '../../components/portal/PortalScheduleFilterBar.js';
import { useScheduleViewMode as Tt } from '../../components/portal/PortalScheduleFilterBar.js';
import { default as xt } from '../../components/portal/PortalScheduleFilterBar.js';
import EventRosterDownloadButton from '../../components/portal/EventRosterDownloadButton.vue';
import EventTournamentLinkButton from '../../components/portal/EventTournamentLinkButton.vue';
// #832 补充：门户赛事一览公开荣誉入口（勿手改文件的登记性偏离；仅 honorsPublic 为 true 时在奖杯图标旁展示）
import EventHonorsLinkButton from '../../components/portal/EventHonorsLinkButton.vue';
import { useEventGames as Ct } from '../../composables/useEventGames';
import { computeEventGroups as Nt } from '../../composables/useEventGames';
import { getEventYear as Ft } from '../../composables/useEventGames';
import '../../styles/legacy/portal-events.css';
// #751 P2 评审 M1：大区作用域指示（勿手改文件的登记性偏离；数据收窄仍由 useEventGames 负责）
import PortalRegionBar from '../../components/portal/PortalRegionBar.vue';
var Vt={
  class:"portal-events"
}
,Dt={
  class:"scores-filter-row"
}
,Bt={
  key:0,class:"events-wrap"
}
,Mt={
  key:1,class:"events-wrap events-wrap--skeleton","aria-busy":"true"
}
,At={
  class:"events-sk-header"
}
,Pt={
  class:"events-sk-header-inner"
}
,Rt={
  class:"events-sk-grid"
}
,Lt={
  key:2,class:"events-wrap"
}
,Ut={
  key:3,class:"events-wrap"
}
,qt={
  key:0
}
,$t={
  class:"event-group-body"
}
,Ht={
  key:0,class:"no-games-block"
}
,Ot={
  class:"no-games-hint"
}
,Yt={
  key:2,class:"events-games-grid"
}
,Qt=["data-game-id"],de="bs-ball-portal-events-cache-v2",ce="bs-ball-portal-events-return-flag-v1",Wt=Xe({
  __name:"Events",setup(jt){
    const{
      t:r
    }
    =ct(),ve=gt(),be=ht,F=ft(),Ge=mt(),{
      viewMode:d,isMobile:Z,loadViewMode:Te
    }
    =Tt(),S=f([]),u=f(null),k=f([]),xe=["scheduled","live","final","postponed","cancelled"],V=f(void 0),I=f(""),b=f(null),A=f({
      
    }
    ),Y=f(null),_=f(null),P=f(null),ee=f(null);
    let Q=!1,te=!1,w=null;
    const W=f({
      
    }
    ),ae=f(null);
    let G=0,T=null;
    const{
      loading:h,error:me,events:x,gamesWithMeta:ne,teamsFull:le,retry:Ce,isFiltered:Rf
    }
    =Ct(),Ne=Nt(x,ne,u,S,k,V,I),j=$(()=>{
      const e=Ne.value.filter(t=>t.games.length>0);
      return u.value?e.filter(t=>String(t.id)===String(u.value)):e
    }
    ),Fe=$(()=>{
      const e=new Set;
      return x.value.forEach(t=>{
        const a=t;
        a.startDate&&e.add(parseInt(a.startDate.slice(0,4),10)),a.endDate&&e.add(parseInt(a.endDate.slice(0,4),10))
      }
      ),ne.value.forEach(t=>{
        const a=t.gameday||t.gameTime||"";
        a&&e.add(parseInt(String(a).slice(0,4),10))
      }
      ),[...e].filter(t=>!isNaN(t)).sort((t,a)=>a-t)
    }
    ),se=$(()=>{
      if(S.value.length===0)return x.value;
      const e=new Set(S.value);
      return x.value.filter(t=>{
        const a=t;
        return a.startDate||a.endDate?_t(a).some(s=>e.has(s)):ne.value.some(s=>{
          if(s.eventId!==t.id)return!1;
          const p=Ft(s);
          return p!=null&&e.has(p)
        }
        )
      }
      )
    }
    ),R=$(()=>j.value.flatMap(e=>e.games)),fe=$(()=>Et(R.value).length);
    function z(e){
      return A.value[e]!==!1
    }
    function pe(e){
      A.value={
        ...A.value,[e]:!z(e)
      }
      ,B(),U(D)
    }
    function Ve(e,t){
      t.preventDefault(),pe(e)
    }
    function De(){
      const e=document.querySelector(".portal-layout"),t=(e?getComputedStyle(e).getPropertyValue("--portal-sticky-top"):getComputedStyle(document.documentElement).getPropertyValue("--header-height")).trim(),a=Number.parseFloat(t);
      return Number.isFinite(a)&&a>=0?a:60
    }
    function Be(){
      if(d.value!=="list"&&d.value!=="default"){
        W.value={
          
        };
        return
      }
      const e=De(),t=3,a=12,s=W.value,p={
        
      };
      document.querySelectorAll("[data-schedule-sticky]").forEach(y=>{
        const v=Number(y.dataset.scheduleSticky);
        if(!Number.isFinite(v))return;
        const L=y.closest(".event-group--schedule");
        if(!L)return;
        const ue=L.getBoundingClientRect(),J=y.getBoundingClientRect(),n=ue.bottom>e+16;
        p[v]=s[v]?n&&J.top<=e+a:n&&J.top<=e+t
      }
      ),W.value=p
    }
    function D(){
      G&&cancelAnimationFrame(G),G=requestAnimationFrame(()=>{
        G=0,Be()
      }
      )
    }
    function K(e){
      return le.value.find(t=>t.id===e)?.name??"#"+e
    }
    function Me(){
      const e=k.value;
      return e.length&&e.length===1?K(e[0]):""
    }
    function Ae(){
      const e=(ve.logoUrl||"").trim();
      return e?e.startsWith("http")||e.startsWith("data:")?e:e.startsWith("/files/")?pt(e)||e:ve.resolveAssetUrl(e):""
    }
    async function Pe(e){
      if(e.games.length){
        ae.value=e.id;
        try{
          const t=Ae();
          await Gt({
            eventName:e.name,teamFilterName:Me()||void 0,games:e.games,teamName:K,logoSrc:t||void 0,labels:{
              date:r("events.pdfColDate"),gameNo:r("events.pdfColGameNo"),venue:r("events.pdfColVenue"),time:r("events.pdfColTime"),teams:r("events.pdfColTeams"),score:r("events.pdfColScore"),undated:r("events.pdfUndated"),sheetTagline:r("events.pdfSheetTagline")
            }
            
          }
          ),ke.success(r("events.downloadSchedulePdfSuccess"))
        }
        catch{
          ke.error(r("events.downloadSchedulePdfFail"))
        }
        finally{
          ae.value=null
        }
        
      }
      
    }
    function ge(e){
      return{
        name:"PortalGameDetail",params:{
          eventId:String(e.eventId),gameId:String(e.id)
        }
        
      }
      
    }
    function Re(e){
      if(!u.value)return x.value.find(t=>t.id===e.eventId)?.name
    }
    function Le(e){
      return r(`events.eventStatus.${e}`)||e
    }
    function Ue(e){
      return{
        draft:"info",ongoing:"success",ended:""
      }
      [e]||"info"
    }
    function qe(e){
      b.value=b.value===e?null:e,B()
    }
    function re(e){
      if(e==null||e==="")return null;
      const t=Array.isArray(e)?e[0]:e,a=Number(t);
      return Number.isFinite(a)&&a>0?a:null
    }
    function $e(){
      const e={
        ...F.query
      };
      u.value===""||u.value==null?delete e.eventId:e.eventId=String(u.value),S.value.length===0?delete e.years:e.years=S.value.join(","),I.value?e.gameMode=I.value:delete e.gameMode,Ge.replace({
        query:e
      }
      )
    }
    function ye(){
      const e=re(F.query.eventId);
      e!=null&&x.value.some(t=>t.id===e)&&(u.value=e)
    }
    function he(){
      const e=St(F.query.years);
      e!=null&&(S.value=e)
    }
    function Se(){
      b.value=null,$e(),B()
    }
    N(d,()=>{
      b.value=null,D()
    }
    ),N(()=>[d.value,j.value,h.value],()=>{
      U(D)
    }
    ,{
      deep:!0
    }
    ),N(()=>F.query.eventId,(e,t)=>{
      if(h.value)return;
      const a=re(e);
      if(a==null){
        t!==void 0&&(u.value=null);
        return
      }
      x.value.some(s=>s.id===a)&&(u.value=a)
    }
    ),N(()=>h.value,e=>{
      e||(ye(),he())
    }
    ),N(()=>F.query.years,()=>{
      h.value||he()
    }
    ),N(()=>[S.value,se.value,h.value],()=>{
      if(h.value||!u.value)return;
      const e=Number(u.value);
      se.value.some(t=>t.id===e)||(u.value=null,Se())
    }
    ,{
      deep:!0
    }
    );
    function He(e){
      if(e.homeScore!=null||e.awayScore!=null)return!0;
      const t=a=>a&&a.length>0;
      return t(e.homeScoreByInning)||t(e.awayScoreByInning)
    }
    function Oe(e){
      return{
        name:"PortalGameDetail",params:{
          eventId:String(e.eventId),gameId:String(e.id)
        }
        
      }
      
    }
    function Ye(e){
      _.value=e.id;
      const t=document.querySelector(`.game-card-wrap[data-game-id="${e.id}"]`);
      P.value=t?t.getBoundingClientRect().top:null,te=!0;
      try{
        sessionStorage.setItem(ce,"1")
      }
      catch{
        
      }
      Q=!0,B()
    }
    function oe(){
      try{
        sessionStorage.removeItem(de)
      }
      catch{
        
      }
      
    }
    function B(){
      try{
        const e={
          selectedEventId:u.value,selectedTeamIds:k.value,selectedGameStatus:V.value,selectedGameMode:I.value,expandedGameId:b.value,eventSectionExpanded:A.value,scrollTop:window.scrollY||0,lastViewedGameId:_.value,lastViewedGameViewportTop:P.value
        };
        sessionStorage.setItem(de,JSON.stringify(e))
      }
      catch{
        
      }
      
    }
    function Qe(){
      try{
        const e=sessionStorage.getItem(de);
        if(!e)return;
        const t=JSON.parse(e);
        t.selectedEventId!==void 0&&(u.value=t.selectedEventId);
        const a=new Set(xe);
        if(t.selectedGameStatus!=null&&a.has(t.selectedGameStatus)?V.value=t.selectedGameStatus:Array.isArray(t.selectedGameStatuses)&&t.selectedGameStatuses.length>0&&(V.value=t.selectedGameStatuses.find(s=>a.has(s))),(t.selectedGameMode==="BASEBALL"||t.selectedGameMode==="SOFTBALL")&&(I.value=t.selectedGameMode),Array.isArray(t.selectedTeamIds))k.value=t.selectedTeamIds.map(Number).filter(s=>Number.isFinite(s)&&s>0);
        else if(t.selectedTeamId!==void 0&&t.selectedTeamId!==""&&t.selectedTeamId!=null){
          const s=Number(t.selectedTeamId);
          k.value=Number.isFinite(s)&&s>0?[s]:[]
        }
        if((typeof t.expandedGameId=="number"||t.expandedGameId===null)&&(b.value=t.expandedGameId),t.eventSectionExpanded&&typeof t.eventSectionExpanded=="object"){
          const s={
            
          };
          for(const[p,y]of Object.entries(t.eventSectionExpanded)){
            const v=Number(p);
            Number.isFinite(v)&&(s[v]=!!y)
          }
          A.value=s
        }
        typeof t.scrollTop=="number"&&t.scrollTop>0&&(Y.value=t.scrollTop),(typeof t.lastViewedGameId=="number"||t.lastViewedGameId===null)&&(_.value=t.lastViewedGameId),(typeof t.lastViewedGameViewportTop=="number"||t.lastViewedGameViewportTop===null)&&(P.value=t.lastViewedGameViewportTop)
      }
      catch{
        
      }
      
    }
    function We(){
      try{
        const e=sessionStorage.getItem(ce)==="1";
        return sessionStorage.removeItem(ce),e
      }
      catch{
        return!1
      }
      
    }
    function je(){
      try{
        return performance.getEntriesByType("navigation")[0]?.type==="reload"
      }
      catch{
        return!1
      }
      
    }
    function _e(e,t=8){
      const a=Math.max(0,document.documentElement.scrollHeight-window.innerHeight),s=Math.min(e,a);
      window.scrollTo({
        top:s,behavior:"auto"
      }
      ),!(t<=0)&&window.setTimeout(()=>{
        Math.abs((window.scrollY||0)-s)>4&&_e(e,t-1)
      }
      ,120)
    }
    function ie(e,t,a=8){
      const s=document.querySelector(`.game-card-wrap[data-game-id="${e}"]`);
      if(!s){
        a>0&&window.setTimeout(()=>ie(e,t,a-1),120);
        return
      }
      const p=window.scrollY+s.getBoundingClientRect().top,y=Math.max(0,p-t);
      window.scrollTo({
        top:y,behavior:"auto"
      }
      ),!(a<=0)&&window.setTimeout(()=>{
        const v=document.querySelector(`.game-card-wrap[data-game-id="${e}"]`);
        v&&Math.abs(v.getBoundingClientRect().top-t)>4&&ie(e,t,a-1)
      }
      ,120)
    }
    function we(e){
      e&&(w!=null&&(window.clearTimeout(w),w=null),ee.value=e,w=window.setTimeout(()=>{
        ee.value=null,w=null
      }
      ,2e3))
    }
    return rt(()=>{
      Q=!1,Te(),We()||je()?Qe():oe(),T=()=>D(),window.addEventListener("scroll",T,{
        passive:!0
      }
      ),window.addEventListener("resize",T,{
        passive:!0
      }
      ),U(()=>{
        re(F.query.eventId)!=null&&ye(),D()
      }
      )
    }
    ),ot(()=>{
      if(T&&(window.removeEventListener("scroll",T),window.removeEventListener("resize",T),T=null),G&&(cancelAnimationFrame(G),G=0),w!=null&&(window.clearTimeout(w),w=null),!te){
        oe();
        return
      }
      Q||B()
    }
    ),vt(()=>{
      if(!te){
        oe();
        return
      }
      Q||B()
    }
    ),N(()=>h.value,async e=>{
      if(e)return;
      if(await U(),_.value&&P.value!=null){
        ie(_.value,P.value),we(_.value),Y.value=null;
        return
      }
      const t=Y.value;
      if(t!=null){
        _e(t),Y.value=null;
        return
      }
      if(_.value){
        const a=document.querySelector(`.game-card-wrap[data-game-id="${_.value}"]`);
        a&&(a.scrollIntoView({
          block:"center",behavior:"auto"
        }
        ),we(_.value))
      }
      U(D)
    }
    ),(e,t)=>{
      const a=et,s=ze,p=st,y=lt,v=it,L=nt,ue=dt,J=tt;
      return o(),c("div",Vt,[i(PortalRegionBar,{
        key:"region-scope",mode:"indicator",hintKey:"region.eventsScopeHint"
      }
      ),E("div",Dt,[i(xt,{
        years:S.value,"onUpdate:years":t[0]||(t[0]=n=>S.value=n),"event-id":u.value,"onUpdate:eventId":t[1]||(t[1]=n=>u.value=n),"team-ids":k.value,"onUpdate:teamIds":t[2]||(t[2]=n=>k.value=n),"game-status":V.value,"onUpdate:gameStatus":t[3]||(t[3]=n=>V.value=n),"game-mode":I.value,"onUpdate:gameMode":t[4]||(t[4]=n=>I.value=n),"year-options":Fe.value,"events-for-select":se.value,"teams-full":l(le),onChange:Se
      }
      ,null,8,["years","event-id","team-ids","game-status","game-mode","year-options","events-for-select","teams-full"]),i(s,{
        modelValue:l(d),"onUpdate:modelValue":t[5]||(t[5]=n=>ut(d)?d.value=n:null),class:"events-view-toggle"
      }
      ,{
        default:g(()=>[i(a,{
          value:"default"
        }
        ,{
          default:g(()=>[q(C(l(r)("events.viewDefault")),1)]),_:1
        }
        ),i(a,{
          value:"list"
        }
        ,{
          default:g(()=>[q(C(l(r)("events.viewList")),1)]),_:1
        }
        ),l(Z)?M("",!0):(o(),H(a,{
          key:0,value:"calendar"
        }
        ,{
          default:g(()=>[q(C(l(r)("events.viewCalendar")),1)]),_:1
        }
        ))]),_:1
      }
      ,8,["modelValue"])]),l(me)?(o(),c("div",Bt,[i(y,{
        description:l(me)
      }
      ,{
        default:g(()=>[i(p,{
          type:"primary",onClick:l(Ce)
        }
        ,{
          default:g(()=>[q(C(l(r)("common.retry")),1)]),_:1
        }
        ,8,["onClick"])]),_:1
      }
      ,8,["description"])])):l(h)?(o(),c("div",Mt,[(o(),c(O,null,X(2,n=>E("div",{
        key:"ev-sk-"+n,class:"events-sk-group"
      }
      ,[E("div",At,[i(L,{
        animated:"",throttle:0
      }
      ,{
        template:g(()=>[E("div",Pt,[i(v,{
          variant:"text",style:{
            width:"min(42%, 280px)",height:"20px"
          }
          
        }
        ),i(v,{
          variant:"text",style:{
            width:"56px",height:"22px","border-radius":"4px"
          }
          
        }
        )])]),_:1
      }
      )]),E("div",Rt,[(o(),c(O,null,X(3,m=>E("div",{
        key:"ev-sk-card-"+n+"-"+m,class:"events-sk-card"
      }
      ,[i(L,{
        animated:"",throttle:0
      }
      ,{
        template:g(()=>[i(v,{
          variant:"rect",class:"events-sk-card-rect"
        }
        ),i(v,{
          variant:"text",style:{
            width:"72%","margin-top":"12px"
          }
          
        }
        ),i(v,{
          variant:"text",style:{
            width:"38%","margin-top":"8px"
          }
          
        }
        )]),_:1
      }
      )])),64))])])),64))])):!l(h)&&j.value.length===0?(o(),c("div",Lt,[i(y,{
        description:l(r)(Rf.value?"region.empty":"events.noEventsOrGames")
      }
      ,null,8,["description"])])):(o(),c("div",Ut,[fe.value>0&&(l(d)==="list"||l(d)==="calendar")?(o(),H(ue,{
        key:0,type:"info",closable:!1,"show-icon":"",class:"undated-schedule-alert"
      }
      ,{
        default:g(()=>[q(" "+C(r("events.missingDateHint",{n:fe.value,group:r("events.pdfUndated")}))+" ",1)]),_:1
      }
      )):M("",!0),l(d)==="calendar"?(o(),c(O,{
        key:1
      }
      ,[!l(h)&&R.value.length===0?(o(),H(y,{
        key:0,description:l(r)("events.noGames")
      }
      ,null,8,["description"])):R.value.length>0?(o(),H(wt,{
        key:`cal-${String(u.value)}-${R.value.length}`,games:R.value,"team-name":K,"game-link":ge,"event-label":Re
      }
      ,null,8,["games"])):M("",!0)],64)):l(d)==="list"||l(d)==="default"?(o(!0),c(O,{
        key:2
      }
      ,X(j.value,n=>(o(),c("div",{
        key:"sched-"+l(d)+"-"+n.id,class:"event-group event-group--schedule"
      }
      ,[i(bt,{
        title:n.name,"status-label":n.status?Le(n.status):"","status-type":n.status?Ue(n.status):"","date-text":n.startDate||n.endDate?`${n.startDate?l(Ie)(n.startDate):""}${n.startDate&&n.endDate?" - ":""}${n.endDate?l(Ie)(n.endDate):""}`:"",open:z(n.id),stuck:!!W.value[n.id],"sticky-data-id":n.id,"aria-label":r(z(n.id)?"events.collapseScheduleAria":"events.expandScheduleAria",{name:n.name}),onToggle:m=>pe(n.id),onSpace:m=>Ve(n.id,m)
      }
      ,{
        actions:g(()=>[(l(d)==="list"||l(d)==="default")&&n.games.length>0?(o(),c("div",{
          key:0,class:"event-header-pdf-wrap",onKeydown:Ke(()=>{},["stop"]),onClick:t[6]||(t[6]=Ke(()=>{},["stop"]))
        }
        ,[i(p,{
          type:"primary",link:"",class:Ee(["event-header-pdf-btn",{
            "event-header-pdf-btn--icon-only":l(Z)
          }
          ]),loading:ae.value===n.id,"aria-label":l(r)("events.downloadSchedulePdf"),onClick:m=>Pe(n)
        }
        ,{
          default:g(()=>[i(J,null,{
            default:g(()=>[i(l(Je))]),_:1
          }
          ),l(Z)?M("",!0):(o(),c("span",qt,C(l(r)("events.downloadSchedulePdf")),1))]),_:1
        }
        ,8,["class","loading","aria-label","onClick"]),i(EventRosterDownloadButton,{
          eventId:n.id,eventName:n.name,eventSeason:n.season,iconOnly:l(Z)
        }
        ),i(EventTournamentLinkButton,{
          eventId:n.id,iconOnly:l(Z)
        }
        ),n.honorsPublic?(o(),H(EventHonorsLinkButton,{
          key:0,eventId:n.id,iconOnly:l(Z)
        }
        )):M("",!0)])):M("",!0)]),_:2
      }
      ,1032,["title","status-label","status-type","date-text","open","stuck","sticky-data-id","aria-label","onToggle","onSpace"]),at(E("div",$t,[n.games.length===0?(o(),c("div",Ht,[E("div",Ot,C(l(r)("events.noGames")),1)])):l(d)==="list"?(o(),H(kt,{
        key:1,games:n.games,"team-name":K,"game-link":ge,"table-title":l(r)("events.scheduleTable")
      }
      ,null,8,["games","table-title"])):(o(),c("div",Yt,[(o(!0),c(O,null,X(n.games,m=>(o(),c("div",{
        key:m.id,"data-game-id":m.id,class:Ee(["game-card-wrap",{
          "game-card-wrap--last-viewed":ee.value===m.id
        }
        ])
      }
      ,[i(It,{
        game:m,teams:l(le),"default-team-img":l(be),expanded:b.value===m.id,"show-expand":He(m),"show-weekday-tag":!0,"detail-to":Oe(m),onBeforeOpenDetail:Ye,onToggleExpand:qe
      }
      ,null,8,["game","teams","default-team-img","expanded","show-expand","detail-to"])],10,Qt))),128))]))],512),[[Ze,z(n.id)]])]))),128)):M("",!0)]))])
    }
    
  }
  
}
),ia=yt(Wt,[["__scopeId","data-v-ea6f7ff4"]]);

export default ia;
