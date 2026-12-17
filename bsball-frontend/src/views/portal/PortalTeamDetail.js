// PortalTeamDetail —— 行为保真移植自编译产物 TeamDetail-Dy7BRoja（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as il, ElRadioButton as cl, ElPagination as vl, ElIcon as ml, ElInput as pl, ElPopover as fl, ElSkeleton as gl, ElMessage as ia, ElAvatar as yl, ElTabs as _l, ElOption as bl, ElEmpty as wl, ElButton as kl, ElTabPane as Pl, ElBadge as El, ElSelect as Cl, vLoading as Fl, ElAlert as Nl } from 'element-plus';
import { nextTick as j, withModifiers as oa, createElementBlock as d, normalizeStyle as ul, defineComponent as dl, createTextVNode as Q, computed as w, toDisplayString as v, createElementVNode as m, unref as l, normalizeClass as V, vShow as Ae, createBlock as A, ref as o, createVNode as i, withDirectives as M, openBlock as r, withCtx as p, onUnmounted as Sl, Fragment as z, resolveComponent as Tl, watch as S, onMounted as Dl, renderList as Z, isRef as Il, createCommentVNode as _ } from 'vue';
import { Download as ra, Setting as hl } from '@element-plus/icons-vue';
import { useI18n as Ll } from 'vue-i18n';
import { useRouter as Al, useRoute as Rl } from 'vue-router';
import { fetchResult as Dt } from '../../api/request';
import { fetchList as xl } from '../../api/request';
import { fetchAllPages as zl } from '../../api/request';
import { resolveAssetUrl as X } from '../../api/request';
import { isPortalGuideDismissed as Bl } from '../../utils/portalGuide';
import { STATS_PAGE_SIZE_OPTIONS as Ft } from '../../utils/statsPageSize';
import { parseStatsPageSize as Ol } from '../../utils/statsPageSize';
import { FIELD_SETTINGS_GUIDE_SYNC_KEY as ua } from '../../utils/portalSyncKeys';
import { STATS_PAGE_SIZE_KEY as da } from '../../utils/statsPageSize';
import { STATS_PAGE_SIZE_SYNC_KEY as ca } from '../../utils/portalSyncKeys';
import { formatSmartDateTime as Ke } from '../../utils/dateExtras';
import { useStatsTableMeta as Gl } from '../../composables/useStatsTableMeta';
import { formatPositionDisplay as Vl } from '../../utils/positionFormat';
import { markPortalGuideSeen as Ml } from '../../utils/portalGuide';
import { exportSfc as Hl } from '../../utils/exportSfc';
import { statsApi as It } from '../../api/business';
import { fetchPlayersByTeam as ql } from '../../api/business';
import { useTenantRouter as Ul } from '../../composables/useTenantRouter';
import { onTeamLogoError as va } from '../../utils/placeholderAssets';
import { DEFAULT_TEAM_SVG_PATH as $l } from '../../utils/placeholderAssets';
import { DEFAULT_AVATAR_SVG_PATH as We } from '../../utils/placeholderAssets';
import { parseYearList as ma } from '../../utils/portalYearQuery';
import { deriveYearsFromDateRange as Yl } from '../../utils/portalYearQuery';
import { EventScheduleSubTable as Kl } from '../../components/admin/EventScheduleListTable.js';
import { excludeScheduleRows as Wl } from '../../components/admin/EventScheduleListTable.js';
import { default as jl } from '../../components/admin/EventScheduleListTable.js';
import { useHtmlScrollLock as Ql } from '../../composables/useHtmlScrollLock';
import { formatPosition as Zl } from '../../utils/playerOptions';
import { POSITION_LABELS as Xl } from '../../utils/playerOptions';
import { useDetailLoad as Jl } from '../../composables/useDetailLoad';
import { EventHeaderCell as es } from '../../components/portal/PortalScheduleFilterBar.js';
import { ScheduleViewToggle as pa } from '../../components/portal/PortalScheduleFilterBar.js';
import { buildScheduleSheet as ts } from '../../components/portal/PortalScheduleFilterBar.js';
import { useScheduleViewMode as as } from '../../components/portal/PortalScheduleFilterBar.js';
import { default as ls } from '../../components/portal/PortalScheduleFilterBar.js';
import { computeEventGroups as ss } from '../../composables/useEventGames';
import { getEventYear as ns } from '../../composables/useEventGames';
import os from '../../components/portal/PortalStatsColumnSettingsDrawer.js';
import { PortalLeadersTable as Nt } from '../../components/portal/statsEventCascade.js';
import { buildCascadeToggleHandler as Lt } from '../../components/portal/statsEventCascade.js';
import { makeStatsPlayerKey as de } from '../../components/portal/statsEventCascade.js';
import { filterCascadeRows as rs } from '../../components/portal/statsEventCascade.js';
import '../../styles/legacy/portal-team-detail.css';
var is={
  class:"portal-team-detail"
}
,us={
  class:"logo-wrap"
}
,ds=["src","alt"],cs=["src","alt"],vs={
  key:1,class:"meta"
}
,ms={
  key:2,class:"meta-row"
}
,ps={
  key:0
}
,fs={
  key:1,class:"sep"
}
,gs={
  key:2
}
,hs={
  key:3,class:"contact"
}
,ys={
  key:0
}
,_s={
  key:1,class:"sep"
}
,Ss={
  key:2
}
,bs={
  key:3,class:"sep"
}
,ws={
  key:4
}
,Ts={
  key:4,class:"desc"
}
,ks={
  key:1,class:"tabs-section"
}
,Ps={
  class:"tab-content"
}
,Es={
  key:0,class:"person-section"
}
,Cs={
  class:"person-grid person-grid--roster"
}
,Ds={
  class:"person-card-roster-photo"
}
,Fs={
  class:"person-card-roster-body"
}
,Is={
  class:"person-card-roster-pos"
}
,Ns=["title"],Ls={
  class:"person-section mt-16"
}
,As={
  class:"person-grid person-grid--roster"
}
,Rs={
  class:"person-card-roster-photo"
}
,xs={
  class:"person-card-roster-body"
}
,zs={
  class:"person-card-roster-pos"
}
,Bs=["title"],Os={
  class:"person-card-roster-num"
}
,Gs={
  class:"tab-content team-schedule-tab"
}
,Vs={
  class:"schedule-filter-row scores-filter-row"
}
,Ms={
  key:0,class:"team-schedule-empty"
}
,Hs={
  key:1,class:"team-schedule-wrap"
}
,qs={
  key:0
}
,Us={
  class:"event-group-body"
}
,$s={
  key:0,class:"no-games-block"
}
,Ys={
  class:"no-games-hint"
}
,Ks={
  key:0
}
,Ws={
  class:"event-group-body"
}
,js={
  key:0,class:"no-games-block"
}
,Qs={
  class:"no-games-hint"
}
,Zs={
  key:1,class:"events-games-grid"
}
,Xs=["data-game-id"],Js={
  class:"tab-content portal-team-stats"
}
,en={
  class:"stats-filter team-stats-filter"
}
,tn=["element-loading-text"],an=["element-loading-text"],ln=["element-loading-text"],sn={
  class:"guide-content"
}
,nn={
  class:"guide-title"
}
,on={
  class:"guide-desc"
}
,rn={
  class:"guide-actions"
}
,un=5e3,dn=140,cn=5e3,vn=525,mn=100,pn=dl({
  __name:"TeamDetail",setup(fn){
    const{
      t:n
    }
    =Ll(),f=Rl(),Re=Al(),{
      portalPath:J,tenantCode:je
    }
    =Ul(),{
      formatStatsRate:Qe,isStatsRateCol:Ze,visibleBattingCols:fa,visibleFieldingCols:ga,visiblePitchingCols:ha
    }
    =Gl(),xe=o(!1);
    Ql(xe);
    const At=o("batting"),B=o(!1),H=o(!1),O=o(!0);
    let ce=null;
    const ve=o(!1),me=o(!1);
    function ee(){
      ce&&(clearTimeout(ce),ce=null)
    }
    function Rt(){
      H.value||(H.value=!0,Ml(je.value))
    }
    function ya(){
      B.value=!1,Rt(),C()
    }
    function _a(){
      B.value=!1,Rt(),At.value=R.value,xe.value=!0,C()
    }
    function ze(){
      try{
        H.value=Bl(je.value),B.value=!H.value
      }
      catch{
        H.value=!0,B.value=!1
      }
      
    }
    function Xe(e){
      return Vl(e)
    }
    const ne=w(()=>Number(f.params.id)),Sa="/bs-ball/carousel/default_banner_1.jpg",xt=$l,u=o(null),Je=o([]),et=o([]),q=o([]),pe=o([]),fe=o([]),ge=o([]),he=o([]),ye=o(0),_e=o(0),Se=o(0);
    function zt(){
      return typeof window>"u"?20:Ol(window.localStorage.getItem(da))
    }
    const T=o(zt()),U=o(1),$=o(1),Y=o(1),be=o(!1);
    S(T,e=>{
      try{
        typeof window<"u"&&window.localStorage.setItem(da,String(e))
      }
      catch{
        
      }
      
    }
    );
    function ba(){
      const e=f.query.tab;
      return e==="roster"||e==="schedule"||e==="stats"?e:"roster"
    }
    function wa(){
      const e=f.query.statsTab;
      return e==="batting"||e==="pitching"||e==="fielding"?e:"batting"
    }
    const h=o("roster"),R=o("batting"),P=o(""),Bt=o({
      
    }
    ),D=o(""),F=o([]),tt=o(void 0),I=o([]),oe=o(""),we=o(""),re=o(""),Be=o(!1),Ta=["P","C","1B","2B","3B","SS","LF","CF","RF","OF","IF","DH"],at=w(()=>rs(q.value,pe.value,I.value)),Te=o(null),Oe=o(null),Ge=o(null),Ve=o(null),lt=o(null),st=o(null),nt=o(null);
    function ka(e,t,s){
      Lt(Oe.value,de,lt,e,s)
    }
    function Pa(e,t,s){
      Lt(Ge.value,de,st,e,s)
    }
    function Ea(e,t,s){
      Lt(Ve.value,de,nt,e,s)
    }
    function Ot(){
      lt.value=null,st.value=null,nt.value=null,j(()=>{
        Oe.value?.setCurrentRow?.(void 0),Ge.value?.setCurrentRow?.(void 0),Ve.value?.setCurrentRow?.(void 0)
      }
      )
    }
    S(R,()=>{
      Ot()
    }
    ),S(ge,()=>{
      lt.value=null,j(()=>Oe.value?.setCurrentRow?.(void 0))
    }
    ),S(fe,()=>{
      st.value=null,j(()=>Ge.value?.setCurrentRow?.(void 0))
    }
    ),S(he,()=>{
      nt.value=null,j(()=>Ve.value?.setCurrentRow?.(void 0))
    }
    );
    const E=o(!1),Ca=w(()=>E.value?mn:vn);
    function ot(){
      typeof window>"u"||(E.value=window.innerWidth<768,E.value||(O.value=B.value,ee()))
    }
    function C(){
      h.value==="stats"&&(O.value=!0,ee(),!(!H.value||B.value)&&(ce=setTimeout(()=>{
        ve.value||me.value||(O.value=!1)
      }
      ,un)))
    }
    function Gt(e){
      E.value||h.value==="stats"&&e.clientX>=window.innerWidth-dn&&(O.value=!0,ee(),ce=setTimeout(()=>{
        !H.value||B.value||ve.value||me.value||(O.value=!1)
      }
      ,cn))
    }
    function Da(){
      ve.value=!0,ee(),O.value=!0
    }
    function Fa(){
      ve.value=!1,me.value||C()
    }
    function Ia(){
      me.value=!0,ee(),O.value=!0
    }
    function Na(e){
      const t=e.currentTarget,s=e.relatedTarget;
      s&&t.contains(s)||(me.value=!1,ve.value||C())
    }
    S(h,e=>{
      e!=="stats"?(Ot(),ee(),O.value=!0):(ze(),C())
    }
    ),S(je,()=>{
      ze(),h.value==="stats"&&C()
    }
    );
    const rt=w(()=>E.value?"small":"default"),it=w(()=>E.value?5:7),ut=w(()=>E.value?"sizes, prev, pager, next":"total, sizes, prev, pager, next"),Vt=w(()=>{
      const e=new Set;
      return q.value.forEach(t=>{
        const s=t;
        s.startDate&&e.add(parseInt(s.startDate.slice(0,4),10)),s.endDate&&e.add(parseInt(s.endDate.slice(0,4),10))
      }
      ),pe.value.forEach(t=>{
        const s=t.gameday||t.gameTime||"";
        s&&e.add(parseInt(String(s).slice(0,4),10))
      }
      ),[...e].filter(t=>!isNaN(t)).sort((t,s)=>s-t)
    }
    ),ke=o(!1),dt=w(()=>{
      if(F.value.length===0)return q.value;
      const e=new Set(F.value);
      return q.value.filter(t=>{
        const s=t;
        return s.startDate||s.endDate?Yl(s).some(c=>e.has(c)):pe.value.some(c=>{
          if(c.eventId!==t.id)return!1;
          const y=ns(c);
          return y!=null&&e.has(y)
        }
        )
      }
      )
    }
    ),Pe=o([]),{
      viewMode:N,isMobile:Ee,loadViewMode:La
    }
    =as(),Me=o(null),Ce=o({
      
    }
    );
    let te=null,ae=null;
    function Aa(){
      const e=document.querySelector(".portal-layout"),t=(e?getComputedStyle(e).getPropertyValue("--portal-sticky-top"):getComputedStyle(document.documentElement).getPropertyValue("--header-height")).trim(),s=Number.parseFloat(t);
      return Number.isFinite(s)&&s>=0?s:60
    }
    function Ra(){
      if(h.value!=="schedule"||N.value!=="list"&&N.value!=="default"){
        Ce.value={
          
        };
        return
      }
      const e=Aa(),t=3,s=12,c=Ce.value,y={
        
      };
      document.querySelectorAll("[data-schedule-sticky]").forEach(b=>{
        const L=Number(b.dataset.scheduleSticky);
        if(!Number.isFinite(L))return;
        const K=b.closest(".event-group--schedule");
        if(!K)return;
        const g=K.getBoundingClientRect(),W=b.getBoundingClientRect(),ue=g.bottom>e+16;
        y[L]=c[L]?ue&&W.top<=e+s:ue&&W.top<=e+t
      }
      ),Ce.value=y
    }
    function De(){
      te&&cancelAnimationFrame(te),te=requestAnimationFrame(()=>{
        te=null,Ra()
      }
      )
    }
    const xa=ss(q,pe,P,F,void 0,tt),Fe=w(()=>{
      const e=xa.value.filter(t=>t.games.length>0);
      return P.value?e.filter(t=>String(t.id)===String(P.value)):e
    }
    ),Ie=w(()=>Fe.value.flatMap(e=>e.games)),Mt=w(()=>Wl(Ie.value).length),ct=w(()=>u.value?.name||u.value?.shortName||`#${ne.value}`);
    function vt(e){
      return Pe.value.find(t=>t.id===e)?.name??"#"+e
    }
    function za(){
      const e=(u.value?.logo||"").trim();
      return e?e.startsWith("http")||e.startsWith("data:")?e:X(e)||e:""
    }
    async function Ht(e){
      if(e.games.length){
        Me.value=e.id;
        try{
          await ts({
            eventName:e.name,teamFilterName:ct.value||void 0,games:e.games,teamName:vt,logoSrc:za()||void 0,labels:{
              date:n("events.pdfColDate"),gameNo:n("events.pdfColGameNo"),venue:n("events.pdfColVenue"),time:n("events.pdfColTime"),teams:n("events.pdfColTeams"),score:n("events.pdfColScore"),undated:n("events.pdfUndated"),sheetTagline:n("events.pdfSheetTagline")
            }
            
          }
          ),ia.success(n("events.downloadSchedulePdfSuccess"))
        }
        catch{
          ia.error(n("events.downloadSchedulePdfFail"))
        }
        finally{
          Me.value=null
        }
        
      }
      
    }
    function mt(e){
      return{
        name:"PortalGameDetail",params:{
          eventId:String(e.eventId),gameId:String(e.id)
        }
        
      }
      
    }
    function Ba(e){
      if(!P.value)return q.value.find(t=>t.id===e.eventId)?.name
    }
    function Oa(e){
      if(e.homeScore!=null||e.awayScore!=null)return!0;
      const t=s=>s&&s.length>0;
      return t(e.homeScoreByInning)||t(e.awayScoreByInning)
    }
    S(N,()=>{
      Te.value=null,j(De)
    }
    ),S(()=>[h.value,N.value,Fe.value],()=>{
      j(De)
    }
    ,{
      deep:!0
    }
    );
    function qt(){
      T.value=zt()
    }
    function Ut(){
      ze()
    }
    Dl(()=>{
      La(),ot(),ze(),window.addEventListener(ca,qt),window.addEventListener(ua,Ut),window.addEventListener("resize",ot,{
        passive:!0
      }
      ),window.addEventListener("scroll",C,{
        passive:!0
      }
      ),document.addEventListener("scroll",C,{
        passive:!0,capture:!0
      }
      ),window.addEventListener("mousemove",Gt),window.addEventListener("touchmove",C,{
        passive:!0
      }
      ),C(),ae=()=>De(),window.addEventListener("scroll",ae,{
        passive:!0
      }
      ),window.addEventListener("resize",ae,{
        passive:!0
      }
      ),j(De)
    }
    ),Sl(()=>{
      window.removeEventListener(ca,qt),window.removeEventListener(ua,Ut),window.removeEventListener("resize",ot),window.removeEventListener("scroll",C),document.removeEventListener("scroll",C,!0),window.removeEventListener("mousemove",Gt),window.removeEventListener("touchmove",C),ee(),ae&&(window.removeEventListener("scroll",ae),window.removeEventListener("resize",ae),ae=null),te&&(cancelAnimationFrame(te),te=null)
    }
    );
    function Ga(){
      h.value=ba(),R.value=wa()
    }
    function Va(e){
      const t={
        ...f.query,tab:e
      };
      e!=="stats"&&delete t.statsTab,Re.replace({
        path:f.path,query:t
      }
      )
    }
    function Ma(e){
      Re.replace({
        path:f.path,query:{
          ...f.query,tab:"stats",statsTab:e
        }
        
      }
      )
    }
    const Ne=o({
      
    }
    );
    S(()=>et.value,e=>{
      Ne.value=Object.fromEntries(e.map(t=>[t.id,t]))
    }
    ,{
      immediate:!0
    }
    );
    const $t=Sa,Ha=w(()=>!!(X(u.value?.bgImage||"")||$t)),qa=w(()=>({
      backgroundImage:`radial-gradient(circle at 20% 86%, rgba(0,0,0,0.56) 0%, rgba(0,0,0,0.34) 30%, rgba(0,0,0,0.10) 56%, rgba(0,0,0,0.00) 76%), linear-gradient(to top, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.16) 44%, rgba(0,0,0,0.00) 74%), url("${X(u.value?.bgImage||"")||$t}")`,backgroundSize:"cover",backgroundPosition:"center"
    }
    ));
    function Ua(e){
      const t=e.photo;
      return X(t||"")||We
    }
    const Yt=["pitcher","catcher","infield","outfield","other"],$a=["P","C","1B","2B","3B","SS","IF","LF","CF","RF","OF","DH","PH","PR"];
    function Kt(e){
      const t=e.positions?.[0];
      if(!t)return 9999;
      const s=$a.indexOf(t);
      return s===-1?8e3:s
    }
    function Wt(e){
      const t=e.positions?.[0];
      return t?t==="P"?"pitcher":t==="C"?"catcher":t==="1B"||t==="2B"||t==="3B"||t==="SS"||t==="IF"?"infield":t==="LF"||t==="CF"||t==="RF"||t==="OF"?"outfield":"other":"other"
    }
    function jt(e){
      if(e.number==null||e.number==="")return NaN;
      const t=parseInt(String(e.number).trim(),10);
      return Number.isNaN(t)?NaN:t
    }
    function Ya(e,t){
      const s=jt(e),c=jt(t);
      return!Number.isNaN(s)&&!Number.isNaN(c)&&s!==c?s-c:!Number.isNaN(s)&&Number.isNaN(c)?-1:Number.isNaN(s)&&!Number.isNaN(c)?1:(e.name||e.shortName||"").localeCompare(t.name||t.shortName||"","zh-Hans")
    }
    function Qt(e){
      return!e.positions?.length
    }
    function Ka(e,t){
      const s=Yt.indexOf(Wt(e)),c=Yt.indexOf(Wt(t));
      if(s!==c)return s-c;
      const y=Qt(e);
      if(y!==Qt(t))return y?1:-1;
      const b=Kt(e),L=Kt(t);
      return b!==L?b-L:Ya(e,t)
    }
    const Wa=w(()=>[...et.value].sort(Ka));
    function Zt(e){
      const t=e.positions?.[0];
      return t&&t in Xl?n(`player.position.${t}`):""
    }
    const pt=o("avg"),ft=o("descending"),gt=o("era"),ht=o("ascending"),yt=o("tc"),_t=o("descending");
    function ja({
      prop:e,order:t
    }
    ){
      e&&(t==="ascending"||t==="descending")&&(pt.value=e,ft.value=t,U.value=1,le("batting"))
    }
    function Qa({
      prop:e,order:t
    }
    ){
      e&&(t==="ascending"||t==="descending")&&(gt.value=e,ht.value=t,$.value=1,le("pitching"))
    }
    function Za({
      prop:e,order:t
    }
    ){
      e&&(t==="ascending"||t==="descending")&&(yt.value=e,_t.value=t,Y.value=1,le("fielding"))
    }
    function He(e){
      return e.name||e.shortName||"-"
    }
    function qe(e){
      if(!e)return We;
      const t=Ne.value[e]?.avatar;
      return X(t||"")||We
    }
    function Xt(e){
      const t=(e.avatar||"").trim();
      if(!t)return!0;
      const s=X(t);
      return!s||s===We
    }
    function Ue(e){
      return(e??"").trim()||void 0
    }
    function Xa(){
      return{
        teamIds:[ne.value],years:I.value.length?[...I.value]:void 0,eventId:D.value?Number(D.value):void 0,playerName:Ue(oe.value),position:Ue(we.value),homeAway:re.value||void 0
      }
      
    }
    async function St(e){
      const t=[...new Set(e.map(y=>y.playerId).filter(y=>y!=null&&y>0))].filter(y=>!Ne.value[y]);
      if(t.length===0)return;
      const{
        list:s
      }
      =await playerApi.listByIds(t),c={
        ...Ne.value
      };
      for(const y of s??[])c[y.id]=y;
      Ne.value=c
    }
    function bt(e,t){
      return Math.max(1,Math.ceil(e/t)||1)
    }
    async function le(e){
      const t=Xa(),s=T.value;
      be.value=!0;
      try{
        if(e==="batting"){
          const c=await It.getBatting({
            ...t,page:U.value,pageSize:s,sortProp:pt.value,sortOrder:ft.value
          }
          );
          fe.value=c?.list??[],ye.value=c?.total??0,await St(fe.value)
        }
        else if(e==="pitching"){
          const c=await It.getPitching({
            ...t,page:$.value,pageSize:s,sortProp:gt.value,sortOrder:ht.value
          }
          );
          ge.value=c?.list??[],_e.value=c?.total??0,await St(ge.value)
        }
        else{
          const c=await It.getFielding({
            ...t,page:Y.value,pageSize:s,sortProp:yt.value,sortOrder:_t.value
          }
          );
          he.value=c?.list??[],Se.value=c?.total??0,await St(he.value)
        }
        
      }
      catch{
        e==="batting"?(fe.value=[],ye.value=0):e==="pitching"?(ge.value=[],_e.value=0):(he.value=[],Se.value=0)
      }
      finally{
        be.value=!1
      }
      
    }
    function Jt(){
      U.value=1,$.value=1,Y.value=1
    }
    function ie(){
      h.value==="stats"&&(Jt(),ea(),le(R.value))
    }
    function ea(){
      const e={
        ...f.query
      };
      e.tab=h.value,e.statsTab=R.value,I.value.length===0?delete e.statsYears:e.statsYears=I.value.join(","),D.value===""||D.value==null?delete e.statsEventId:e.statsEventId=String(D.value);
      const t=Ue(we.value);
      t?e.statsPosition=t:delete e.statsPosition;
      const s=Ue(oe.value);
      s?e.statsPlayer=s:delete e.statsPlayer,re.value?e.statsHomeAway=re.value:delete e.statsHomeAway,Re.replace({
        path:f.path,query:e
      }
      )
    }
    function Ja(){
      if(h.value!=="stats"||x.value)return;
      const e=ma(f.query.statsYears);
      e!=null?(I.value=e,Be.value=!1):Be.value?I.value=[]:(I.value=[new Date().getFullYear()],ea());
      const t=f.query.statsEventId,s=typeof t=="string"&&t.trim()?Number(t):NaN;
      D.value=Number.isFinite(s)&&s>0?s:"",we.value=typeof f.query.statsPosition=="string"?f.query.statsPosition.trim():"",oe.value=typeof f.query.statsPlayer=="string"?f.query.statsPlayer.trim():"";
      const c=typeof f.query.statsHomeAway=="string"?f.query.statsHomeAway.trim().toLowerCase():"";
      re.value=c==="home"||c==="away"?c:""
    }
    function wt(){
      le(R.value)
    }
    function Tt(){
      Jt(),le(R.value)
    }
    S([ye,_e,Se,T],()=>{
      const e=T.value;
      U.value=Math.min(U.value,bt(ye.value,e)),$.value=Math.min($.value,bt(_e.value,e)),Y.value=Math.min(Y.value,bt(Se.value,e))
    }
    ),S(()=>[h.value,R.value],([e,t])=>{
      e==="stats"&&(t!=="batting"&&t!=="pitching"&&t!=="fielding"||le(t))
    }
    );
    function ta(e){
      return e?n(`events.eventStatus.${e}`):"-"
    }
    function aa(e){
      return e&&{
        draft:"info",ongoing:"success",ended:""
      }
      [e]||"info"
    }
    function el(e){
      Te.value=Te.value===e?null:e
    }
    const{
      loading:x,error:la,retry:sa
    }
    =Jl(async()=>{
      const e=ne.value,t=await Dt(`/api/team/${e}`);
      if(t.error)throw new Error(t.error);
      u.value=t.data??null;
      const[s,c,y]=await Promise.all([xl("/api/coach/list",{
        teamId:e
      }
      ),zl("/api/game/list",{
        teamId:e
      }
      ),ql(e)]);
      if(c.error)throw new Error(c.error);
      Je.value=s.list,et.value=y;
      const b=[...new Set(c.list.map(g=>g.eventId).filter(g=>g!=null&&g>0))];
      q.value=(await Promise.all(b.map(g=>Dt(`/api/event/${g}`)))).map(g=>g.data).filter(g=>g!=null).sort((g,W)=>{
        const ue=g.startDate||"";
        return(W.startDate||"").localeCompare(ue)
      }
      );
      const L=c.list;
      Pe.value=(await Dt("/api/team/select-options")).data??[];
      const K=Object.fromEntries(Pe.value.map(g=>[g.id,g.name]));
      return pe.value=L.filter(g=>g.homeTeamId===e||g.awayTeamId===e).map(g=>({
        ...g,homeName:K[g.homeTeamId],awayName:K[g.awayTeamId]
      }
      )),u.value??null
    }
    );
    function kt(){
      const e={
        ...f.query
      };
      e.tab=h.value,F.value.length===0?delete e.years:e.years=F.value.join(","),P.value===""||P.value==null?delete e.eventId:e.eventId=String(P.value),Re.replace({
        path:f.path,query:e
      }
      )
    }
    function tl(){
      if(h.value!=="schedule"||x.value)return;
      const e=ma(f.query.years);
      if(e!=null){
        F.value=e,ke.value=!1;
        return
      }
      if(ke.value){
        F.value=[];
        return
      }
      F.value=[new Date().getFullYear()],kt()
    }
    function al(){
      Te.value=null,kt()
    }
    function se(e){
      return Bt.value[e]!==!1
    }
    function Pt(e){
      Bt.value[e]=!se(e),j(De)
    }
    function na(e,t){
      t.preventDefault(),Pt(e)
    }
    S(F,(e,t)=>{
      t&&t.length>0&&e.length===0&&(ke.value=!0),e.length>0&&(ke.value=!1)
    }
    ),S(()=>[h.value,x.value,f.query.years],()=>{
      tl()
    }
    ),S(()=>[h.value,x.value,f.query.statsYears,f.query.statsEventId,f.query.statsPosition,f.query.statsPlayer,f.query.statsHomeAway],()=>{
      Ja()
    }
    ),S(I,(e,t)=>{
      t&&t.length>0&&e.length===0&&(Be.value=!0),e.length>0&&(Be.value=!1)
    }
    ),S(()=>[F.value,dt.value,x.value,h.value],()=>{
      if(x.value||h.value!=="schedule"||!P.value)return;
      const e=Number(P.value);
      dt.value.some(t=>t.id===e)||(P.value="",kt())
    }
    ,{
      deep:!0
    }
    ),S(()=>f.params.id,()=>{
      ke.value=!1,sa()
    }
    ,{
      immediate:!1
    }
    ),S([()=>f.path,()=>f.query],()=>Ga(),{
      immediate:!0
    }
    );
    let $e=null;
    S(oe,()=>{
      h.value==="stats"&&($e&&clearTimeout($e),$e=setTimeout(()=>{
        $e=null,ie()
      }
      ,400))
    }
    ),S(()=>[I.value,at.value],()=>{
      if(h.value!=="stats"||q.value.length===0)return;
      const e=new Set(at.value.map(s=>s.id));
      if(D.value===""||D.value==null)return;
      const t=Number(D.value);
      e.has(t)||(D.value="",ie())
    }
    ,{
      deep:!0
    }
    );
    function ll(e){
      const t=e.target;
      t&&(t.style.display="none")
    }
    return(e,t)=>{
      const s=gl,c=kl,y=wl,b=Pl,L=_l,K=yl,g=Tl("router-link"),W=cl,ue=il,sl=Nl,Et=ml,G=bl,Le=Cl,nl=pl,Ct=vl,ol=El,rl=fl,Ye=Fl;
      return r(),d("div",is,[l(x)&&!u.value?(r(),A(s,{
        key:0,class:"team-skeleton",rows:6,animated:""
      }
      )):l(la)?(r(),A(y,{
        key:1,description:l(la)
      }
      ,{
        default:p(()=>[i(c,{
          type:"primary",onClick:l(sa)
        }
        ,{
          default:p(()=>[Q(v(l(n)("common.retry")),1)]),_:1
        }
        ,8,["onClick"])]),_:1
      }
      ,8,["description"])):(r(),d(z,{
        key:2
      }
      ,[u.value?(r(),d("div",{
        key:0,class:V(["team-info",{
          "team-info-has-bg":Ha.value
        }
        ]),style:ul(qa.value)
      }
      ,[m("div",us,[m("img",{
        src:l(X)(u.value.logo)||l(xt),alt:u.value.name,onError:t[0]||(t[0]=(...a)=>l(va)&&l(va)(...a))
      }
      ,null,40,ds)]),m("h1",null,v(u.value.name),1),u.value.wordmark?(r(),d("img",{
        key:0,src:l(X)(u.value.wordmark),alt:l(n)("team.textLogoAlt",{name:u.value.name}),class:"team-wordmark",onError:ll
      }
      ,null,40,cs)):_("",!0),u.value.shortName&&u.value.shortName!==u.value.name?(r(),d("p",vs,v(u.value.shortName),1)):_("",!0),u.value.city||u.value.stadium?(r(),d("p",ms,[u.value.city?(r(),d("span",ps,v(l(n)("teamDetail.city"))+"："+v(u.value.city),1)):_("",!0),u.value.city&&u.value.stadium?(r(),d("span",fs," · ")):_("",!0),u.value.stadium?(r(),d("span",gs,v(l(n)("teamDetail.stadium"))+"："+v(u.value.stadium),1)):_("",!0)])):_("",!0),u.value.contactPerson||u.value.contactPhone||u.value.contactEmail?(r(),d("p",hs,[u.value.contactPerson?(r(),d("span",ys,v(l(n)("teamDetail.contactPerson"))+"："+v(u.value.contactPerson),1)):_("",!0),u.value.contactPerson&&(u.value.contactPhone||u.value.contactEmail)?(r(),d("span",_s," · ")):_("",!0),u.value.contactPhone?(r(),d("span",Ss,v(l(n)("teamDetail.contactPhone"))+"："+v(u.value.contactPhone),1)):_("",!0),u.value.contactPhone&&u.value.contactEmail?(r(),d("span",bs," · ")):_("",!0),u.value.contactEmail?(r(),d("span",ws,v(l(n)("teamDetail.contactEmail"))+"："+v(u.value.contactEmail),1)):_("",!0)])):_("",!0),u.value.description?(r(),d("p",Ts,v(u.value.description),1)):_("",!0)],6)):_("",!0),u.value?(r(),d("div",ks,[i(L,{
        modelValue:h.value,"onUpdate:modelValue":t[1]||(t[1]=a=>h.value=a),class:"team-tabs",onTabChange:Va
      }
      ,{
        default:p(()=>[i(b,{
          label:l(n)("teamDetail.roster"),name:"roster"
        }
        ,null,8,["label"]),i(b,{
          label:l(n)("teamDetail.schedule"),name:"schedule"
        }
        ,null,8,["label"]),i(b,{
          label:l(n)("teamDetail.data"),name:"stats"
        }
        ,null,8,["label"])]),_:1
      }
      ,8,["modelValue"]),M(m("div",Ps,[Je.value.length>0?(r(),d("div",Es,[m("h2",null,v(l(n)("teamDetail.coachGroup")),1),m("div",Cs,[(r(!0),d(z,null,Z(Je.value,a=>(r(),d("div",{
        key:a.id,class:"person-card-roster portal-card-link"
      }
      ,[m("div",Ds,[i(K,{
        src:Ua(a),size:136,shape:"square",class:V(["person-card-roster-avatar",{
          "person-card-roster-avatar--default":Xt(a)
        }
        ])
      }
      ,{
        default:p(()=>[Q(v(a.name?.slice(0,1)||l(n)("team.logoInitialFallback")),1)]),_:2
      }
      ,1032,["src","class"])]),m("div",Fs,[m("span",Is,v(Zt(a)||" "),1),m("span",{
        class:"person-card-roster-name",title:He(a)
      }
      ,v(He(a)),9,Ns)])]))),128))])])):_("",!0),m("div",Ls,[m("h2",null,v(l(n)("teamDetail.playerList")),1),m("div",As,[(r(!0),d(z,null,Z(Wa.value,a=>(r(),A(g,{
        key:a.id,to:l(J)(`players/${a.id}/clubhouse`),class:"person-card-roster portal-card-link"
      }
      ,{
        default:p(()=>[m("div",Rs,[i(K,{
          src:qe(a.id),size:136,shape:"square",class:V(["person-card-roster-avatar",{
            "person-card-roster-avatar--default":Xt(a)
          }
          ])
        }
        ,{
          default:p(()=>[Q(v(a.name?.slice(0,1)||l(n)("team.logoInitialFallback")),1)]),_:2
        }
        ,1032,["src","class"])]),m("div",xs,[m("span",zs,v(Zt(a)||" "),1),m("span",{
          class:"person-card-roster-name",title:He(a)
        }
        ,v(He(a)),9,Bs),m("span",Os,v(a.number!=null&&a.number!==""?a.number:"—"),1)])]),_:2
      }
      ,1032,["to"]))),128))])])],512),[[Ae,h.value==="roster"]]),M(m("div",Gs,[m("div",Vs,[i(ls,{
        years:F.value,"onUpdate:years":t[2]||(t[2]=a=>F.value=a),"event-id":P.value,"onUpdate:eventId":t[3]||(t[3]=a=>P.value=a),"game-status":tt.value,"onUpdate:gameStatus":t[4]||(t[4]=a=>tt.value=a),"year-options":Vt.value,"events-for-select":dt.value,"teams-full":Pe.value,"locked-team-id":ne.value,"locked-team-label":ct.value,onChange:al
      }
      ,null,8,["years","event-id","game-status","year-options","events-for-select","teams-full","locked-team-id","locked-team-label"]),i(ue,{
        modelValue:l(N),"onUpdate:modelValue":t[5]||(t[5]=a=>Il(N)?N.value=a:null),class:"events-view-toggle"
      }
      ,{
        default:p(()=>[i(W,{
          value:"default"
        }
        ,{
          default:p(()=>[Q(v(l(n)("events.viewDefault")),1)]),_:1
        }
        ),i(W,{
          value:"list"
        }
        ,{
          default:p(()=>[Q(v(l(n)("events.viewList")),1)]),_:1
        }
        ),l(Ee)?_("",!0):(r(),A(W,{
          key:0,value:"calendar"
        }
        ,{
          default:p(()=>[Q(v(l(n)("events.viewCalendar")),1)]),_:1
        }
        ))]),_:1
      }
      ,8,["modelValue"])]),!l(x)&&Fe.value.length===0?(r(),d("div",Ms,[i(y,{
        description:l(n)("teamDetail.noSchedule")
      }
      ,null,8,["description"])])):M((r(),d("div",Hs,[Mt.value>0&&(l(N)==="list"||l(N)==="calendar")?(r(),A(sl,{
        key:0,type:"info",closable:!1,"show-icon":"",class:"undated-schedule-alert"
      }
      ,{
        default:p(()=>[Q(" "+v(n("events.missingDateHint",{n:Mt.value,group:n("events.pdfUndated")}))+" ",1)]),_:1
      }
      )):_("",!0),l(N)==="calendar"?(r(),d(z,{
        key:1
      }
      ,[!l(x)&&Ie.value.length===0?(r(),A(y,{
        key:0,description:l(n)("events.noGames")
      }
      ,null,8,["description"])):Ie.value.length>0?(r(),A(Kl,{
        key:`td-cal-${String(P.value)}-${Ie.value.length}`,games:Ie.value,"team-name":vt,"game-link":mt,"event-label":Ba
      }
      ,null,8,["games"])):_("",!0)],64)):l(N)==="list"?(r(!0),d(z,{
        key:2
      }
      ,Z(Fe.value,a=>(r(),d("div",{
        key:"list-"+a.id,class:"event-group event-group--schedule"
      }
      ,[i(pa,{
        title:a.name,"status-label":a.status?ta(a.status):"","status-type":a.status?aa(a.status):"","date-text":a.startDate||a.endDate?`${a.startDate?l(Ke)(a.startDate):""}${a.startDate&&a.endDate?" - ":""}${a.endDate?l(Ke)(a.endDate):""}`:"",open:se(a.id),stuck:!!Ce.value[a.id],"sticky-data-id":a.id,"aria-label":n(se(a.id)?"events.collapseScheduleAria":"events.expandScheduleAria",{name:a.name}),onToggle:k=>Pt(a.id),onSpace:k=>na(a.id,k)
      }
      ,{
        actions:p(()=>[a.games.length>0?(r(),d("div",{
          key:0,class:"event-header-pdf-wrap",onClick:t[6]||(t[6]=oa(()=>{
            
          }
          ,["stop"]))
        }
        ,[i(c,{
          type:"primary",link:"",class:V(["event-header-pdf-btn",{
            "event-header-pdf-btn--icon-only":l(Ee)
          }
          ]),loading:Me.value===a.id,"aria-label":l(n)("events.downloadSchedulePdf"),onClick:k=>Ht(a)
        }
        ,{
          default:p(()=>[i(Et,null,{
            default:p(()=>[i(l(ra))]),_:1
          }
          ),l(Ee)?_("",!0):(r(),d("span",qs,v(l(n)("events.downloadSchedulePdf")),1))]),_:1
        }
        ,8,["class","loading","aria-label","onClick"])])):_("",!0)]),_:2
      }
      ,1032,["title","status-label","status-type","date-text","open","stuck","sticky-data-id","aria-label","onToggle","onSpace"]),M(m("div",Us,[a.games.length===0?(r(),d("div",$s,[m("div",Ys,v(l(n)("events.noGames")),1)])):(r(),A(jl,{
        key:1,games:a.games,"team-name":vt,"game-link":mt,"table-title":l(n)("events.scheduleTable")
      }
      ,null,8,["games","table-title"]))],512),[[Ae,se(a.id)]])]))),128)):(r(!0),d(z,{
        key:3
      }
      ,Z(Fe.value,a=>(r(),d("div",{
        key:a.id,class:"event-group event-group--schedule"
      }
      ,[i(pa,{
        title:a.name,"status-label":a.status?ta(a.status):"","status-type":a.status?aa(a.status):"","date-text":a.startDate||a.endDate?`${a.startDate?l(Ke)(a.startDate):""}${a.startDate&&a.endDate?" - ":""}${a.endDate?l(Ke)(a.endDate):""}`:"",open:se(a.id),stuck:!!Ce.value[a.id],"sticky-data-id":a.id,"aria-label":n(se(a.id)?"events.collapseScheduleAria":"events.expandScheduleAria",{name:a.name}),onToggle:k=>Pt(a.id),onSpace:k=>na(a.id,k)
      }
      ,{
        actions:p(()=>[a.games.length>0?(r(),d("div",{
          key:0,class:"event-header-pdf-wrap",onClick:t[7]||(t[7]=oa(()=>{
            
          }
          ,["stop"]))
        }
        ,[i(c,{
          type:"primary",link:"",class:V(["event-header-pdf-btn",{
            "event-header-pdf-btn--icon-only":l(Ee)
          }
          ]),loading:Me.value===a.id,"aria-label":l(n)("events.downloadSchedulePdf"),onClick:k=>Ht(a)
        }
        ,{
          default:p(()=>[i(Et,null,{
            default:p(()=>[i(l(ra))]),_:1
          }
          ),l(Ee)?_("",!0):(r(),d("span",Ks,v(l(n)("events.downloadSchedulePdf")),1))]),_:1
        }
        ,8,["class","loading","aria-label","onClick"])])):_("",!0)]),_:2
      }
      ,1032,["title","status-label","status-type","date-text","open","stuck","sticky-data-id","aria-label","onToggle","onSpace"]),M(m("div",Ws,[a.games.length===0?(r(),d("div",js,[m("div",Qs,v(l(n)("events.noGames")),1)])):(r(),d("div",Zs,[(r(!0),d(z,null,Z(a.games,k=>(r(),d("div",{
        key:k.id,"data-game-id":k.id,class:"game-card-wrap"
      }
      ,[i(es,{
        game:k,teams:Pe.value,"default-team-img":l(xt),expanded:Te.value===k.id,"show-expand":Oa(k),"detail-to":mt(k),onToggleExpand:el
      }
      ,null,8,["game","teams","default-team-img","expanded","show-expand","detail-to"])],8,Xs))),128))]))],512),[[Ae,se(a.id)]])]))),128))])),[[Ye,l(x)]])],512),[[Ae,h.value==="schedule"]]),M(m("div",Js,[m("div",en,[i(Le,{
        modelValue:I.value,"onUpdate:modelValue":t[8]||(t[8]=a=>I.value=a),placeholder:l(n)("stats.allYears"),multiple:"",clearable:"","collapse-tags":"","collapse-tags-tooltip":"",class:"team-stats-filter-ctl","popper-class":"stats-filter-popper",onChange:ie
      }
      ,{
        default:p(()=>[(r(!0),d(z,null,Z(Vt.value,a=>(r(),A(G,{
          key:a,label:String(a),value:a
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","placeholder"]),i(Le,{
        modelValue:D.value,"onUpdate:modelValue":t[9]||(t[9]=a=>D.value=a),placeholder:l(n)("events.allEvents"),clearable:"",class:"team-stats-filter-ctl team-stats-filter-ctl--event","popper-class":"stats-filter-popper",onChange:ie
      }
      ,{
        default:p(()=>[i(G,{
          label:l(n)("events.allEvents"),value:""
        }
        ,null,8,["label"]),(r(!0),d(z,null,Z(at.value,a=>(r(),A(G,{
          key:a.id,label:`${a.name}${a.season?` (${
            a.season
          }
          )`:""}`,value:a.id
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","placeholder"]),i(Le,{
        modelValue:we.value,"onUpdate:modelValue":t[10]||(t[10]=a=>we.value=a),clearable:"",class:"team-stats-filter-ctl","popper-class":"stats-filter-popper",placeholder:l(n)("stats.filterPosition"),onChange:ie
      }
      ,{
        default:p(()=>[i(G,{
          label:l(n)("stats.allPositions"),value:""
        }
        ,null,8,["label"]),(r(),d(z,null,Z(Ta,a=>i(G,{
          key:a,label:l(Zl)(a),value:a
        }
        ,null,8,["label","value"])),64))]),_:1
      }
      ,8,["modelValue","placeholder"]),i(Le,{
        "model-value":ne.value,disabled:"",class:"team-stats-filter-ctl team-stats-filter-ctl--team","popper-class":"stats-filter-popper"
      }
      ,{
        default:p(()=>[i(G,{
          label:ct.value,value:ne.value
        }
        ,null,8,["label","value"])]),_:1
      }
      ,8,["model-value"]),i(Le,{
        modelValue:re.value,"onUpdate:modelValue":t[11]||(t[11]=a=>re.value=a),clearable:"",class:"team-stats-filter-ctl","popper-class":"stats-filter-popper",placeholder:l(n)("stats.filterHomeAway"),onChange:ie
      }
      ,{
        default:p(()=>[i(G,{
          label:l(n)("stats.allHomeAway"),value:""
        }
        ,null,8,["label"]),i(G,{
          label:l(n)("stats.home"),value:"home"
        }
        ,null,8,["label"]),i(G,{
          label:l(n)("stats.away"),value:"away"
        }
        ,null,8,["label"])]),_:1
      }
      ,8,["modelValue","placeholder"]),i(nl,{
        modelValue:oe.value,"onUpdate:modelValue":t[12]||(t[12]=a=>oe.value=a),clearable:"",class:"team-stats-filter-ctl team-stats-filter-ctl--player stats-filter-input stats-filter-input--player",placeholder:l(n)("stats.filterPlayerName")
      }
      ,null,8,["modelValue","placeholder"])]),i(L,{
        modelValue:R.value,"onUpdate:modelValue":t[19]||(t[19]=a=>R.value=a),class:"stats-sub-tabs",onTabChange:Ma
      }
      ,{
        default:p(()=>[i(b,{
          label:l(n)("teamDetail.tabPitching"),name:"pitching"
        }
        ,{
          default:p(()=>[M((r(),d("div",{
            class:"stats-section team-leader-section","element-loading-text":l(n)("common.loading")
          }
          ,[i(Nt,{
            ref_key:"teamPitchingTableRef",ref:Oe,rows:ge.value,"row-key":l(de),"is-mobile":E.value,"empty-text":l(n)("stats.noData"),"default-sort":{
              prop:gt.value,order:ht.value
            }
            ,"index-offset":($.value-1)*T.value,"show-team-column":!1,"metric-cols":l(ha),"metric-key-prefix":"tp-","is-stats-rate-col":l(Ze),"format-stats-rate":l(Qe),"format-position-display":Xe,"player-avatar":qe,"player-link":a=>l(J)(`players/${a}/clubhouse`),"team-link":a=>l(J)(`teams/${a}`),"show-mobile-name-popover-on-number-click":!0,onSortChange:Qa,onRowClick:ka
          }
          ,null,8,["rows","row-key","is-mobile","empty-text","default-sort","index-offset","metric-cols","is-stats-rate-col","format-stats-rate","player-link","team-link"]),m("div",{
            class:V(["stats-pagination-wrap",{
              "stats-pagination-wrap--compact":E.value
            }
            ])
          }
          ,[i(Ct,{
            "current-page":$.value,"onUpdate:currentPage":t[13]||(t[13]=a=>$.value=a),"page-size":T.value,"onUpdate:pageSize":t[14]||(t[14]=a=>T.value=a),"page-sizes":l(Ft),total:_e.value,layout:ut.value,"pager-count":it.value,size:rt.value,background:"",onCurrentChange:wt,onSizeChange:Tt
          }
          ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,tn)),[[Ye,be.value]])]),_:1
        }
        ,8,["label"]),i(b,{
          label:l(n)("teamDetail.tabBatting"),name:"batting"
        }
        ,{
          default:p(()=>[M((r(),d("div",{
            class:"stats-section team-leader-section","element-loading-text":l(n)("common.loading")
          }
          ,[i(Nt,{
            ref_key:"teamBattingTableRef",ref:Ge,rows:fe.value,"row-key":l(de),"is-mobile":E.value,"empty-text":l(n)("stats.noData"),"default-sort":{
              prop:pt.value,order:ft.value
            }
            ,"index-offset":(U.value-1)*T.value,"show-team-column":!1,"metric-cols":l(fa),"metric-key-prefix":"tb-","is-stats-rate-col":l(Ze),"format-stats-rate":l(Qe),"format-position-display":Xe,"player-avatar":qe,"player-link":a=>l(J)(`players/${a}/clubhouse`),"team-link":a=>l(J)(`teams/${a}`),"show-mobile-name-popover-on-number-click":!0,onSortChange:ja,onRowClick:Pa
          }
          ,null,8,["rows","row-key","is-mobile","empty-text","default-sort","index-offset","metric-cols","is-stats-rate-col","format-stats-rate","player-link","team-link"]),m("div",{
            class:V(["stats-pagination-wrap",{
              "stats-pagination-wrap--compact":E.value
            }
            ])
          }
          ,[i(Ct,{
            "current-page":U.value,"onUpdate:currentPage":t[15]||(t[15]=a=>U.value=a),"page-size":T.value,"onUpdate:pageSize":t[16]||(t[16]=a=>T.value=a),"page-sizes":l(Ft),total:ye.value,layout:ut.value,"pager-count":it.value,size:rt.value,background:"",onCurrentChange:wt,onSizeChange:Tt
          }
          ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,an)),[[Ye,be.value]])]),_:1
        }
        ,8,["label"]),i(b,{
          label:l(n)("teamDetail.tabFielding"),name:"fielding"
        }
        ,{
          default:p(()=>[M((r(),d("div",{
            class:"stats-section team-leader-section","element-loading-text":l(n)("common.loading")
          }
          ,[i(Nt,{
            ref_key:"teamFieldingTableRef",ref:Ve,rows:he.value,"row-key":l(de),"is-mobile":E.value,"empty-text":l(n)("stats.noData"),"default-sort":{
              prop:yt.value,order:_t.value
            }
            ,"index-offset":(Y.value-1)*T.value,"show-team-column":!1,"position-column-width":Ca.value,"metric-cols":l(ga),"metric-key-prefix":"tf-","is-stats-rate-col":l(Ze),"format-stats-rate":l(Qe),"format-position-display":Xe,"player-avatar":qe,"player-link":a=>l(J)(`players/${a}/clubhouse`),"team-link":a=>l(J)(`teams/${a}`),"show-mobile-name-popover-on-number-click":!0,onSortChange:Za,onRowClick:Ea
          }
          ,null,8,["rows","row-key","is-mobile","empty-text","default-sort","index-offset","position-column-width","metric-cols","is-stats-rate-col","format-stats-rate","player-link","team-link"]),m("div",{
            class:V(["stats-pagination-wrap",{
              "stats-pagination-wrap--compact":E.value
            }
            ])
          }
          ,[i(Ct,{
            "current-page":Y.value,"onUpdate:currentPage":t[17]||(t[17]=a=>Y.value=a),"page-size":T.value,"onUpdate:pageSize":t[18]||(t[18]=a=>T.value=a),"page-sizes":l(Ft),total:Se.value,layout:ut.value,"pager-count":it.value,size:rt.value,background:"",onCurrentChange:wt,onSizeChange:Tt
          }
          ,null,8,["current-page","page-size","page-sizes","total","layout","pager-count","size"])],2)],8,ln)),[[Ye,be.value]])]),_:1
        }
        ,8,["label"])]),_:1
      }
      ,8,["modelValue"])],512),[[Ae,h.value==="stats"]]),h.value==="stats"?(r(),A(rl,{
        key:0,visible:B.value,placement:"left",width:220,trigger:"manual","popper-class":"field-settings-guide"
      }
      ,{
        reference:p(()=>[m("div",{
          class:V(["floating-settings-wrap",{
            "mobile-overlay-hidden":!O.value&&!B.value
          }
          ]),onMouseenter:Da,onMouseleave:Fa,onFocusin:Ia,onFocusout:Na
        }
        ,[i(ol,{
          "is-dot":!H.value,type:"danger"
        }
        ,{
          default:p(()=>[i(c,{
            circle:"",class:"floating-settings-btn",title:l(n)("stats.columnAdjust"),onClick:_a
          }
          ,{
            default:p(()=>[i(Et,null,{
              default:p(()=>[i(l(hl))]),_:1
            }
            )]),_:1
          }
          ,8,["title"])]),_:1
        }
        ,8,["is-dot"])],34)]),default:p(()=>[m("div",sn,[m("div",nn,v(l(n)("fieldSettings.guideTitle")),1),m("div",on,v(l(n)("fieldSettings.guideDesc")),1),m("div",rn,[i(c,{
          link:"",type:"primary",size:"small",onClick:ya
        }
        ,{
          default:p(()=>[Q(v(l(n)("fieldSettings.guideConfirm")),1)]),_:1
        }
        )])])]),_:1
      }
      ,8,["visible"])):_("",!0),i(os,{
        modelValue:xe.value,"onUpdate:modelValue":t[20]||(t[20]=a=>xe.value=a),"active-tab":At.value
      }
      ,null,8,["modelValue","active-tab"])])):_("",!0)],64))])
    }
    
  }
  
}
),zn=Hl(pn,[["__scopeId","data-v-2e2df698"]]);

export default zn;
