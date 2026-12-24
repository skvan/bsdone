// LiveGameWatch —— 行为保真移植自编译产物 LiveGameWatch-BpPdtrjK（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as sa, ElCollapse as na, ElCollapseItem as la, ElRadioButton as oa, ElButton as ra, ElCard as ua, vLoading as ha, ElIcon as watchIcon, ElMessage as watchMessage } from 'element-plus';
import { Setting as watchSettingIcon } from '@element-plus/icons-vue';
import { createElementBlock as h, defineComponent as ia, createTextVNode as ee, computed as I, toDisplayString as u, createElementVNode as i, normalizeClass as P, vShow as wt, createBlock as q, ref as f, createVNode as M, withDirectives as Re, openBlock as c, withCtx as S, Fragment as L, triggerRef as Ne, watch as Be, onMounted as ca, renderList as O, onBeforeUnmount as pa, reactive as Ge, createCommentVNode as F } from 'vue';
import { useRouter as da, useRoute as ba } from 'vue-router';
import { exportSfc as ma } from '../../utils/exportSfc';
import { eventApi as va } from '../../api/business';
import { fetchPlayersByTeam as Le } from '../../api/business';
import { gameApi as yt } from '../../api/business';
import { teamApi as St } from '../../api/business';
import { buildTeamPlayersMap } from '../../utils/teamPlayersMap';
import { useLiveGameText } from '../../composables/useLiveGameText';
import fa from '../../components/admin/GameDetailContent.js';
import FieldSettingsDrawer from '../../components/admin/GameDetailFieldSettingsDrawer.js';
import { readWatchFieldSettings as kt } from '../../utils/gameDetailFieldSettingsStorage';
import { writeWatchFieldSettings as watchWriteSettings } from '../../utils/gameDetailFieldSettingsStorage';
import { LIVE_WATCH_FIELD_SETTINGS_STORAGE_KEY as watchSettingsKey } from '../../utils/gameDetailFieldSettingsStorage';
import { FIELD_SETTINGS_STORAGE_KEY as adminFieldSettingsKey } from '../../utils/gameDetailFieldSettingsStorage';
import { DEFAULT_PITCHER_FIELDS as _a, DEFAULT_BATTER_FIELDS as DBF, DEFAULT_FIELDING_FIELDS as FG } from '../../utils/gameDetailFieldSettingsStorage';
import { POSITION_CODE_MAP as Ue } from '../../utils/starterFieldingValidation';
import { buildPitchBlocks as ga } from '../../utils/liveGameFieldLayout';
import { parseHeaderLine as wa } from '../../utils/liveGameFieldLayout';
import { composeLineText as ya } from '../../utils/liveGameFieldLayout';
import { sortByPositionOrder as Sa } from '../../utils/liveGameFieldLayout';
import { buildFieldLayout as ka } from '../../utils/liveGameFieldLayout';
import { countPitchLines as Ia } from '../../utils/liveGameFieldLayout';
import { getLineTail as Pa } from '../../utils/liveGameFieldLayout';
import { extractPitchLines as Na } from '../../utils/liveGameFieldLayout';
import { isMetaLine as Ba } from '../../utils/liveGameFieldLayout';
import { getLineHead as It } from '../../utils/liveGameFieldLayout';
import { groupLinesIntoBlocks as La } from '../../utils/liveGameFieldLayout';
import { normalizeLineList as Fa } from '../../utils/liveGameFieldLayout';
import { getFinalCount as Aa } from '../../utils/liveGameFieldLayout';
import { resolveAtBatGroupBases } from '../../utils/liveGameGroupBases';
import { buildLiveWatchBattingOrder } from '../../utils/liveGameWatchBattingOrder';
import { derivePitcherStatsFromSummary as LgDerivePitcherStats, mergePitcherStatsWithSummary as LgMergePitcherStats } from '../../utils/liveGameWatchPitcherStats';
import '../../styles/legacy/live-game-watch.css';
var Ta={
  class:"header-left"
}
,Ea={
  key:0
}
,Da={
  class:"header-actions"
}
,Ha={
  class:"watch-sync-hint"
}
,Ca={
  key:0,class:"watch-sync-hint"
}
,Oa={
  key:0,class:"watch-error"
}
,Va={
  key:1,class:"watch-empty"
}
,$a={
  key:2,class:"watch-body"
}
,xa={
  class:"watch-live-strip"
}
,Wa={
  class:"watch-live-strip__row"
}
,Ma={
  class:"watch-live-strip__text"
}
,Ra={
  class:"watch-bases watch-bases--blue",role:"img"
}
,Ga={
  class:"watch-bases__svg",xmlns:"http://www.w3.org/2000/svg",width:"22",viewBox:"0 0 24 17.25"
}
,Ua={
  key:0,class:"watch-game-detail"
}
,ja={
  class:"main-content watch-main watch-main--pbp"
}
,za={
  class:"watch-pbp-layout"
}
,Za={
  class:"watch-column watch-column--pbp"
}
,qa={
  class:"panel pbp-panel"
}
,Ja={
  class:"panel-header pbp-panel-header"
}
,Ya={
  class:"log-area"
}
,Qa={
  class:"pbp-idx"
}
,Xa={
  key:0,class:"pbp-logonly-badge"
}
,Ka={
  key:1,class:"pbp-line-time"
}
,es={
  class:"pbp-text"
}
,ts={
  class:"log-area log-area--by-inning"
}
,as={
  key:0,class:"pbp-empty"
}
,ss={
  class:"pbp-half-head"
}
,ns={
  class:"pbp-half-head__main"
}
,is={
  class:"pbp-half-head__inning"
}
,ls={
  class:"pbp-half-head__label"
}
,os={
  class:"pbp-half-event-count"
}
,rs={
  class:"pbp-atbat-head"
}
,us={
  class:"pbp-atbat-head__layout"
}
,cs={
  class:"pbp-atbat-head__identity"
}
,ps={
  class:"pbp-atbat-title-row"
}
,hs={
  class:"pbp-atbat-order"
}
,ds={
  key:0,class:"pbp-atbat-pos"
}
,bs={
  class:"pbp-atbat-name"
}
,ms={
  key:0,class:"pbp-atbat-summary"
}
,vs={
  class:"pbp-atbat-head__status"
}
,fs={
  class:"pbp-sbo","aria-hidden":"true"
}
,_s={
  class:"pbp-sbo__strikes"
}
,gs={
  class:"pbp-sbo__balls"
}
,ws={
  class:"watch-bases watch-bases--blue",role:"img",title:"三垒、二垒、一垒：空心为无人，实心为有人","aria-label":"垒包占领示意：左为三垒、上为二垒、右为一垒"
}
,ys={
  class:"watch-bases__svg",xmlns:"http://www.w3.org/2000/svg",width:"22",viewBox:"0 0 24 17.25"
}
,Ss={
  class:"pbp-atbat-event-count"
}
,ks={
  key:0,class:"pbp-atbat-pitcher"
}
,Is={
  class:"pbp-pitch-list"
}
,Ps={
  key:1,class:"pbp-pitch-no pbp-pitch-no--meta"
}
,Ns={
  class:"pbp-pitch-text"
}
,Bs={
  key:2,class:"pbp-pitch-count"
}
,Ls={
  class:"pbp-count__ball"
}
,Fs={
  class:"pbp-count__strike"
}
,As={
  class:"pbp-half-count"
}
,Ts={
  class:"pbp-half-list"
}
,Es={
  class:"pbp-line-text"
}
,Ds={
  class:"watch-column watch-column--scoring"
}
,Hs={
  class:"panel scoring-panel"
}
,Cs={
  class:"log-area log-area--by-inning scoring-log-area"
}
,Os={
  key:0,class:"pbp-empty"
}
,Vs={
  class:"pbp-half-head"
}
,$s={
  class:"pbp-half-head__main"
}
,xs={
  class:"pbp-half-head__inning"
}
,Ws={
  class:"pbp-half-head__label"
}
,Ms={
  class:"pbp-half-head__score"
}
,Rs={
  class:"scoring-record-list"
}
,Gs={
  class:"pbp-atbat-head"
}
,Us={
  class:"pbp-atbat-head__layout"
}
,js={
  class:"pbp-atbat-head__identity"
}
,zs={
  class:"pbp-atbat-title-row"
}
,Zs={
  class:"pbp-atbat-order"
}
,qs={
  key:0,class:"pbp-atbat-pos"
}
,Js={
  class:"pbp-atbat-name"
}
,Ys={
  key:0,class:"pbp-atbat-summary"
}
,Qs={
  class:"pbp-atbat-head__status"
}
,Xs={
  class:"pbp-sbo","aria-hidden":"true"
}
,Ks={
  class:"pbp-sbo__strikes"
}
,en={
  class:"pbp-sbo__balls"
}
,tn={
  class:"watch-bases watch-bases--blue",role:"img",title:"三垒、二垒、一垒：空心为无人，实心为有人","aria-label":"垒包占领示意：左为三垒、上为二垒、右为一垒"
}
,an={
  class:"watch-bases__svg",xmlns:"http://www.w3.org/2000/svg",width:"22",viewBox:"0 0 24 17.25"
}
,sn={
  class:"pbp-atbat-event-count"
}
,nn={
  key:0,class:"pbp-atbat-pitcher"
}
,ln={
  class:"pbp-pitch-list"
}
,on={
  key:1,class:"pbp-pitch-no pbp-pitch-no--meta"
}
,rn={
  class:"pbp-pitch-text"
}
,un={
  key:2,class:"pbp-pitch-count"
}
,cn={
  class:"pbp-count__ball"
}
,pn={
  class:"pbp-count__strike"
}
,hn=5e3,dn="bs-ball-live-watch-snapshot-push",bn="bs-ball-live-watch-snapshot-request",Pt="bs-ball-live-watch-local-",mn="bs-ball-live-watch-close",Nt=2,Bt="leadingZero",Lt=!1,fn=ia({
  name:"AdminLiveGameWatch",__name:"LiveGameWatch",setup(_n){
    function W(){
      return{
        batting:{
          ab:0,r:0,h:0,rbi:0,bb:0,hbp:0,so:0,so_swing:0,so_looking:0,sf:0,sh:0,sb:0,cs:0,doubles:0,triples:0,hr:0
        }
        ,pitching:{
          ip:0,np:0,pitchH:0,er:0,pitchR:0,unearnedR:0,pendingR:0,pitchBbHp:0,pitchSo:0,pitchHr:0,pitchInsideParkHr:0,pitchPa:0,pitchBf:0,pickoffAttempts:0,wp:0,bk:0,pk:0
        }
        ,fielding:{
          po:0,a:0,e:0,ip:0,fieldingGs:0,dp:0,pb:0,catcherSb:0,catcherCs:0
        }
        
      }
      
    }
    function A(e){
      return e!=null&&e.id<0
    }
    function je(e){
      return e.filter(t=>!A(t))
    }
    function R(e){
      const t=String(e??"").trim().toUpperCase();
      return Ue[t]??t
    }
    const { text: wText } = useLiveGameText();
    const J=ba(),ze=da(),ue=I(()=>Number(J.params.eventId)),Y=I(()=>Number(J.params.gameId)),ce=I(()=>String(J.query.embed??"")==="1"),$=f(String(J.query.source??"local")==="local"),Ft=I(()=>$.value?wText("liveGame.watch.dataSourceLocal"):wText("liveGame.watch.dataSourceServer")),G=f("");
    I(()=>G.value==="push"?wText("liveGame.watch.syncPush"):G.value==="cache"?wText("liveGame.watch.syncCache"):G.value==="server"?wText("liveGame.watch.syncServer"):"");
    const pe=f(!0),T=f(""),x=f(!1),U=f(""),Fe=f(0),Ae=f(""),Te=f(wText("liveGame.team.away")),Ee=f(wText("liveGame.team.home")),j=f(0),z=f(0),Q=f(null),De=f([]),He=f({
      
    }
    ),Ze=DBF,qe=_a,watchFieldOptions={
      defaultBatterFields:Ze,defaultPitcherFields:qe,defaultFieldingFields:FG,defaultDecimalPlaces:Nt,defaultRateDisplayStyle:Bt,defaultShowTrailingZeros:Lt
    }
    ,te=kt(watchFieldOptions),Je=f(te.batterFields),Ye=f(te.pitcherFields),ff=f(te.fieldingFields),Qe=f(te.decimalPlaces),Xe=f(te.rateDisplayStyle),Ke=f(te.showTrailingZeros);
    function et(){
      const e=kt(watchFieldOptions);
      Je.value=e.batterFields,Ye.value=e.pitcherFields,ff.value=e.fieldingFields,Qe.value=e.decimalPlaces,Xe.value=e.rateDisplayStyle,Ke.value=e.showTrailingZeros
    }
    function tt(e){
      if(e.key===adminFieldSettingsKey||e.key===watchSettingsKey){
        et();
        return
      }
      // 本地实时兜底：录入页写观赛快照时跨标签页立即应用，不依赖 postMessage 与 5s 轮询
      if(!$.value)return;
      const t=mt(ue.value,Y.value);
      if(e.key!==t&&e.key!==mt(ue.value,void 0))return;
      if(!e.newValue?.trim())return;
      let a;
      try{
        a=JSON.parse(e.newValue)
      }
      catch{
        return
      }
      const l=Number(a?.v??1);
      if(!Number.isFinite(l)||l<1)return;
      xe(a).then(()=>{
        x.value=!0,T.value="",G.value="cache",U.value=new Date().toLocaleTimeString("zh-CN",{
          hour12:!1
        }
        ),Fe.value=Date.now()
      }
      ).catch(()=>{})
    }
    // #211 观赛页「数据项调整」：右侧齿轮 + 独立列设置抽屉（不落其他页面的存储键）
    const watchSettingsOpen=f(!1),watchSmallScreen=f(typeof window<"u"&&window.innerWidth<768);
    function watchOnResize(){
      watchSmallScreen.value=window.innerWidth<768
    }
    function watchSaveSettings(e){
      Je.value=e.batterItems,Ye.value=e.pitcherItems,ff.value=e.fieldingItems,Qe.value=e.decimalPlaces,Xe.value=e.rateDisplayStyle,Ke.value=e.showTrailingZeros,watchWriteSettings({
        batterFields:Je.value,pitcherFields:Ye.value,fieldingFields:ff.value,decimalPlaces:Qe.value,rateDisplayStyle:Xe.value,showTrailingZeros:Ke.value
      }
      ),watchMessage.success(wText("liveGame.watch.saveSuccess"))
    }
    const E=f([]),D=f([]),he=f([]),de=f([]),ae=f(null),se=f(null),be=f([]),me=f([]),awayLineupStarterIds=f([]),homeLineupStarterIds=f([]),awaySlotSubHistory=f([]),homeSlotSubHistory=f([]),_=Ge({
      inning:1,isTop:!0,outs:0,balls:0,strikes:0,batterIndex:{
        away:0,home:0
      }
      
    }
    ),H=Ge({
      1:!1,2:!1,3:!1
    }
    ),N=Ge({
      away:{
        score:0,innings:[],roster:[],bench:[]
      }
      ,home:{
        score:0,innings:[],roster:[],bench:[]
      }
      
    }
    ),ve=f([]),activeContext=f(null),ne=f([]),at=f({
      
    }
    ),At=I(()=>{
      const e=ne.value.length;
      return ne.value.map((t,a)=>({
        seq:e-a,meta:wa(It(t)),text:ya(It(t),Pa(t)),logOnly:Ba(t),lines:typeof t=="object"&&t&&Array.isArray(t.lines)?t.lines:null
      }
      ))
    }
    ),fe=f("byInning"),ie=f([]),X=f([]),le=f([]),Ce=f([]),Z=I(()=>La(ne.value)),Oe=I(()=>ka(ne.value)),st=I(()=>{
      const e=new Map;
      for(const t of Oe.value){
        const a=`${t.inning}-${t.half}`;
        e.has(a)||e.set(a,[]),e.get(a).push(t)
      }
      return[...e.entries()].map(([t,a])=>({
        key:t,inning:a[0].inning,half:a[0].half,entries:a,awayScore:a[a.length-1].awayScore,homeScore:a[a.length-1].homeScore
      }
      ))
    }
    ),nt=I(()=>{
      const e=[...Z.value.inningNumbers],t=Number(_.inning)||0;
      return e.sort((a,l)=>a===t&&l!==t?-1:l===t&&a!==t?1:l-a)
    }
    );
    function Tt(e){
      return e!==_.inning?["top","bottom"]:_.isTop?["top","bottom"]:["bottom","top"]
    }
    function it(e){
      return Tt(e).filter(t=>lt(e,t).length>0)
    }
    function Et(e,t){
      return _e(e,t).reduce((a,l)=>a+Ve(l),0)
    }
    const Dt=I(()=>{
      const e=[];
      for(const t of nt.value)for(const a of it(t))e.push({
        key:`${t}-${a}`,inning:t,half:a,eventCount:Et(t,a)
      }
      );
      return e
    }
    );
    function lt(e,t){
      return Z.value.blocks[e]?.[t]??[]
    }
    function _e(e,t){
      return ga(lt(e,t))
    }
    function ot(e){
      return Na(e)
    }
    function Ve(e){
      return Ia(e)
    }
    function rt(e,t,a){
      return`${e}-${t}-${a}`
    }
    function ge(e,t,a){
      return a.pitcherName?a.pitcherName:$e(e,t,a)?.pitcherName??void 0
    }
    function $e(e,t,a){
      const l=a.order;
      if(l==null)return;
      const r=ve.value.filter(d=>d.inning===e&&d.half===t&&d.batterOrder===l);
      if(r.length){
        if(a.batterName){
          const d=r.filter(m=>m.batterName===(a.batterName??"").replace(/\s*\(#\d+\)$/,""));
          if(d.length)return d[d.length-1]
        }
        return r[r.length-1]
      }
      
    }
    function oe(e,t,a){
      return e!==_.inning||t==="top"!==_.isTop||a.summary?!1:_e(e,t)[0]?.key===a.key
    }
    function Ht(){
      return _.isTop?D.value:E.value
    }
    function ut(){
      const e=Ht();
      if(!e.length)return null;
      const t=_.isTop?"away":"home";
      return e[((_.batterIndex[t]??0)%e.length+e.length)%e.length]??null
    }
    function ct(e,t,a){
      if(e.order!=null)return e.order;
      if(oe(t,a,e)){
        const l=_.isTop?"away":"home";
        return _.batterIndex[l]+1
      }
      return e.title
    }
    function pt(e,t,a){
      return e.batterName?e.batterName:oe(t,a,e)?ut()?.name??e.title:e.title
    }
    function we(e,t,a){
      const l=$e(t,a,e)?.batterPosition;
      if(l)return l;
      if(e.position)return e.position;
      if(oe(t,a,e)){
        const r=ut();
        return(r?.position?Ue[String(r.position).trim().toUpperCase()]??r.position:"")||void 0
      }
      
    }
    function ye(e,t,a){
      const l=Aa(e.pitchLines);
      return oe(t,a,e)?{
        balls:Math.max(l.balls,_.balls),strikes:Math.max(l.strikes,_.strikes)
      }
      :l
    }
    function K(e,t,a){
      const current=oe(t,a,e);
      const active=current?activeContext.value:null;
      const currentBatter=ut();
      const activeBases=active&&(active.batterId==null||currentBatter?.id==null||Number(active.batterId)===Number(currentBatter.id))?active.basesBefore:null;
      return resolveAtBatGroupBases({
        isCurrent:current,
        liveBases:{1:H[1],2:H[2],3:H[3]},
        summary:$e(t,a,e),
        activeBases,
        retroScoredBases:e?.retroScoredBases
      })
    }
    function Ct(){
      return`${_.inning}-${_.isTop?"top":"bottom"}`
    }
    function Ot(){
      return nt.value.flatMap(e=>it(e).flatMap(t=>_e(e,t).map(a=>rt(e,t,a.key))))
    }
    Be(()=>Oe.value.map(e=>e.id),(e,t)=>{
      if(!t?.length){
        le.value=[...e];
        return
      }
      const a=new Set(t),l=new Set(le.value);
      for(const r of e)a.has(r)||l.add(r);
      le.value=[...l].filter(r=>e.includes(r))
    }
    ,{
      immediate:!0
    }
    ),Be(()=>st.value.map(e=>e.key),e=>{
      Ce.value=[...e]
    }
    ,{
      immediate:!0
    }
    ),Be(()=>`${_.inning}-${_.isTop?"top":"bottom"}`,(e,t)=>{
      const a=new Set(ie.value);
      if(t==null){
        ie.value=[e];
        return
      }
      a.add(e),ie.value=[...a]
    }
    ,{
      immediate:!0
    }
    ),Be(()=>({
      halfKey:Ct(),names:Ot()
    }
    ),(e,t)=>{
      const a=e.names.filter(b=>b.startsWith(`${e.halfKey}-`));
      if(!t||e.halfKey!==t.halfKey){
        const b=new Set(X.value);
        for(const w of a)b.add(w);
        X.value=[...b];
        return
      }
      const l=e.names,r=new Set(t.names),d=new Set(X.value);
      for(const b of l)r.has(b)||d.add(b);
      const m=new Set(l);
      X.value=[...d].filter(b=>m.has(b))
    }
    ,{
      immediate:!0
    }
    );
    const Vt=I(()=>[...new Map([...D.value,...de.value].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.batting.h??0),0)),$t=I(()=>[...new Map([...E.value,...he.value].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.batting.h??0),0)),xt=I(()=>[...new Map([...D.value,...de.value].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.fielding?.e??0),0)),Wt=I(()=>[...new Map([...E.value,...he.value].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.fielding?.e??0),0));
    function ht(e,t){
      const a=[...e];
      for(;
      a.length<t;
      )a.push(0);
      return a.slice(0,Math.max(t,a.length)).map(l=>l==null?"/":String(l))
    }
    function Mt(){
      const e=_.isTop?"home":"away",t=e==="home"?E.value:D.value,a=e==="home"?ae.value:se.value,l=Sa(t);
      if(l.some(r=>R(r.position)==="P")){
        const r=l.find(d=>R(d.position)==="P");
        return!r||A(r)?null:Number(r.id)
      }
      return a==null||!Number.isFinite(Number(a))?null:Number(a)
    }
    function Rt(){
      const e=_.isTop?"away":"home",t=e==="home"?E.value:D.value;
      if(!t.length)return null;
      const a=t[((_.batterIndex[e]??0)%t.length+t.length)%t.length];
      return!a||A(a)?null:Number(a.id)
    }
    const Gt=I(()=>x.value?Rt():null),Ut=I(()=>x.value?Mt():null),dt=I(()=>{
      const e=Q.value;
      if(!e)return null;
      const t=Math.max(7,N.home.innings.length,N.away.innings.length);
      return{
        ...e,homeScore:N.home.score,awayScore:N.away.score,homeH:$t.value,awayH:Vt.value,homeE:Wt.value,awayE:xt.value,homeScoreByInning:ht(N.home.innings,t),awayScoreByInning:ht(N.away.innings,t),inning:_.inning,topBottom:_.isTop?"top":"bottom",status:"live"
      }
      
    }
    );
    function zt(e,t){
      const a=[],l=new Set;
      for(const r of e){
        if(r.half!==t)continue;
        const d=r.pitcherPlayerId;
        if(d==null)continue;
        const m=Number(d);
        !Number.isFinite(m)||m<=0||l.has(m)||(l.add(m),a.push(m))
      }
      return a
    }
    function bt(e,t,a){
      const l=Number(t);
      let d=(()=>{
        const n=e==="home"?E.value:D.value,s=e==="home"?he.value:de.value;
        return[...n,...s]
      }
      )().find(n=>!A(n)&&Number(n.id)===l);
      if(d||(d=[...N[e].roster,...N[e].bench].find(n=>!A(n)&&Number(n.id)===l)),d)return d;
      const m=(e==="home"?be.value:me.value).find(n=>Number(n.id)===l);
      if(!m)return null;
      const b=at.value[String(l)],w=b?{
        batting:b.batting?{
          ...W().batting,...b.batting
        }
        :W().batting,pitching:b.pitching?{
          ...W().pitching,...b.pitching
        }
        :W().pitching,fielding:b.fielding?{
          ...W().fielding,...b.fielding
        }
        :W().fielding
      }
      :W();
      return{
        ...m,teamId:a,stats:w
      }
      
    }
    // 旧快照修复（#204 同族）：投手统计对象缺失时，由逐打席记录回算计数（仅可由 PBP 推导的字段，R/ER 不臆造）
    function derivePitcherFromSummary(e,t){
      return LgDerivePitcherStats(e,t)
    }
    function Zt(e,t,a,l){
      for(const s of["home","away"]){
        const o=(s==="home"?E.value:D.value).find(p=>!A(p)&&R(p.position)==="P");
        o?console.log("[WatchDebug] buildLiveWatchPlayerStats:",s,"pitcher in lineup:",o.name,"pid:",o.id,"np:",o.stats?.pitching?.np,"has stats:",!!o.stats):console.log("[WatchDebug] buildLiveWatchPlayerStats:",s,"NO pitcher in lineup (position=P)")
      }
      let r=-1;
      const d=[],m=(s,o,p,v,B)=>{
        if(A(s))return;
        const g=s.stats?.batting??{
          
        }
        ,k=s.stats?.pitching??{
          
        }
        ,y=s.stats?.fielding??{
          
        }
        ,V=(g.ab??0)+(g.bb??0)+(g.hbp??0)+(g.sf??0)+(g.sh??0),C=B?.isPitcher??0;
        d.push({
          id:r--,gameId:e,teamId:o,playerId:Number(s.id),battingOrder:p,listOrder:v,pitcherOrder:B?.pitcherOrder,position:String(s.position??""),firstPosition:String(s.firstPosition??""),startingPosition:String(s.startingPosition??""),number:String(s.number??""),pa:V,ab:g.ab,r:g.r,h:g.h,bbHp:(g.bb??0)+(g.hbp??0),sb:g.sb,so:g.so,soSwing:g.so_swing,soLooking:g.so_looking,e:y.e,rbi:g.rbi,doubles:g.doubles,triples:g.triples,hr:g.hr,insideParkHr:g.insideParkHr,sh:g.sh,sf:g.sf,bb:g.bb,hbp:g.hbp,ibb:g.ibb,cs:g.cs,isPitcher:C,ip:k.ip,er:k.er,pitchR:k.pitchR,unearnedR:k.unearnedR,pendingR:k.pendingR,pitchH:k.pitchH,pitchDoubles:k.pitchDoubles,pitchTriples:k.pitchTriples,pitchBb:k.pitchBb,pitchIbb:k.pitchIbb,pitchHbp:k.pitchHbp,pitchBbHp:k.pitchBbHp??((k.pitchBb??0)+(k.pitchHbp??0)),pitchSh:k.pitchSh,pitchSf:k.pitchSf,pitchIo:k.pitchIo,pickoffAttempts:k.pickoffAttempts,pitchSo:k.pitchSo,pitchHr:k.pitchHr,pitchInsideParkHr:k.pitchInsideParkHr,pitchPa:k.pitchPa,pitchBf:k.pitchBf,np:k.np,wp:k.wp,bk:k.bk,go:k.go,fo:k.fo,gs:k.gs,svo:k.svo,cg:k.cg,pg:k.pg,w:k.w,l:k.l,sv:k.sv,hld:k.hld,po:y.po,a:y.a,tc:(y.po??0)+(y.a??0)+(y.e??0),fieldingGs:y.fieldingGs,defInn:y.ip??y.defInn,dp:y.dp,pb:y.pb,catcherSb:y.catcherSb,catcherCs:y.catcherCs,fieldingByPos:y.byPos??null
        }
        )
      }
      ,b=(s,o)=>{
        if(!o)return;
        const p=s==="away"?"top":"bottom",v=s==="away"?D.value:E.value
        ,starters=s==="away"?awayLineupStarterIds.value:homeLineupStarterIds.value
        ,history=s==="away"?awaySlotSubHistory.value:homeSlotSubHistory.value
        ,slots=buildLiveWatchBattingOrder({
          lineup:v,starterIds:starters,slotSubHistory:history,atBatSummaries:l,half:p
        });
        for(const slot of slots){
          const re=slot.order*1e4;
          let rowIndex=0;
          for(const id of slot.ids){
            const player=bt(s,id,o);
            if(!player||A(player))continue;
            m(player,o,rowIndex===0?slot.order:void 0,re+rowIndex),rowIndex+=1
          }
          
        }
        
      }
      ,w=(s,o)=>{
        const p=s==="home"?ae.value:se.value;
        if(p==null||!Number.isFinite(Number(p)))return o;
        const v=Number(p);
        return o.includes(v)?o:[...o,v]
      }
      ,n=(s,o)=>{
        if(!o)return;
        const p=s==="away"?"bottom":"top";
        let v=l.length>0?zt(l,p):[];
        if(v=w(s,v),v.length===0){
          const k=s==="away"?D.value:E.value,y=s==="away"?se.value:ae.value,V=k.filter(C=>!A(C)&&R(C.position)==="P").map(C=>Number(C.id));
          if(v=[...new Set(V)],y!=null&&Number.isFinite(Number(y))){
            const C=Number(y);
            !k.some(re=>!A(re)&&Number(re.id)===C)&&!v.includes(C)&&(v=[...v,C])
          }
          
        }
        let B=1;
        const g=6e5;
        for(const k of v){
          const y=bt(s,k,o);
          if(!y||A(y))continue;
          console.log("[WatchDebug] buildPitchingSide:",s,"pitcher pid:",k,"found:",y?.name,"np:",y?.stats?.pitching?.np,"has stats:",!!y?.stats);
          let z=y.stats??W();
          const P=z.pitching??{
            
          }
          ,D=derivePitcherFromSummary(k,l);
          D&&(z={
            ...z,pitching:LgMergePitcherStats({
              ...W().pitching,...P
            }
            ,D)
          }
          )
          const V={
            ...y,position:"P",firstPosition:String(y.firstPosition??""),startingPosition:String(y.startingPosition??"")||(B===1?"P":""),stats:z
          };
          m(V,o,void 0,g+B*100,{
            pitcherOrder:B,isPitcher:1
          }
          ),console.log("[WatchDebug] pushed pitcher row: np:",V.stats?.pitching?.np,"ip:",V.stats?.pitching?.ip,"isP:",R(V.position)==="P"),B+=1
        }
        
      };
      return b("away",a),b("home",t),n("away",a),n("home",t),d
    }
    const qt=I(()=>{
      const e=Q.value;
      if(!e||!j.value||!z.value)return console.log("[WatchDebug] liveStatsForDetail: early return, g:",!!e,"homeTid:",j.value,"awayTid:",z.value),[];
      ae.value,se.value;
      const t=Zt(e.id,j.value,z.value,ve.value),a=t.filter(l=>l.pitcherOrder!=null);
      return console.log("[WatchDebug] liveStatsForDetail: total rows:",t.length,"pitcher rows:",a.length,"atBatSummaries count:",ve.value.length),a.length>0&&console.log("[WatchDebug] first pitcher row: np:",a[0].np,"ip:",a[0].ip,"playerId:",a[0].playerId),t
    }
    );
    let Se=null;
    function mt(e,t){
      return t?`${Pt}${e}-${t}`:`${Pt}${e}`
    }
    const Jt=I(()=>ce.value?wText("liveGame.watch.close"):Q.value?.status==="final"?wText("liveGame.watch.backSchedule"):wText("liveGame.watch.backEntry"));
    function Yt(){
      if(ce.value)try{
        if(window.parent!==window){
          window.parent.postMessage({
            type:mn
          }
          ,window.location.origin);
          return
        }
        
      }
      catch{
        
      }
      if(Q.value?.status==="final"){
        ze.push({
          name:"AdminGames",params:{
            tenantCode:String(J.params.tenantCode??""),eventId:String(ue.value)
          }
          
        }
        );
        return
      }
      ze.push({
        name:"AdminGameLiveResume",params:{
          tenantCode:String(J.params.tenantCode??""),eventId:String(ue.value),gameId:String(Y.value)
        }
        
      }
      )
    }
    async function Qt(e,t){
      if(!(!j.value||!z.value))try{
        const[a,l]=await Promise.all([Le(j.value),Le(z.value)]);
        if(be.value=a,me.value=l,[...e,...t].some(r=>!r.name||!r.number)){
          const r=(d,m)=>{
            const b=new Map(m.map(w=>[Number(w.id),w]));
            d.forEach(w=>{
              const n=b.get(Number(w.id));
              n&&(!w.name||!w.number)&&(w.name||(w.name=n.name??n.shortName??wText("liveGame.watch.playerFallback")),w.number||(w.number=n.number??"-"))
            }
            )
          };
          r(e,a),r(t,l)
        }
        He.value=buildTeamPlayersMap(a,j.value,l,z.value)
      }
      catch{
        
      }
      
    }
    function Xt(e,t,a,l,r){
      if(!e||typeof e!="object"){
        console.warn("[WatchDebug] mergePlayerStatsFromSnapshotPatch: mapRaw is null/not-object",typeof e);
        return
      }
      const d=e,m=Object.keys(d);
      console.log("[WatchDebug] mergePlayerStatsFromSnapshotPatch: playerStatsById keys count:",m.length,"first 3 keys:",m.slice(0,3));
      const b=(w,n)=>{
        let s=0,o=0;
        for(const p of w){
          if(A(p))continue;
          const v=d[String(p.id)];
          if(!v){
            o++;
            continue
          }
          s++,p.stats||(p.stats=W()),v.batting&&Object.assign(p.stats.batting,v.batting),v.pitching&&(console.log("[WatchDebug] merge: player",p.id,p.name,"patch.pitching.np:",v.pitching.np),Object.assign(p.stats.pitching,v.pitching)),v.fielding&&Object.assign(p.stats.fielding,v.fielding)
        }
        console.log("[WatchDebug] merge:",n,"merged:",s,"noPatch:",o)
      };
      b(t,"home"),b(a,"away"),b(l,"homeB"),b(r,"awayB")
    }
    function vt(){
      H[1]=!1,H[2]=!1,H[3]=!1,activeContext.value=null
    }
    function Kt(e){
      if(vt(),!e)return;
      const t=e.runners;
      if(!t||typeof t!="object")return;
      const a=l=>{
        const r=t[l];
        return r!=null&&r!==""
      };
      H[1]=a("1"),H[2]=a("2"),H[3]=a("3")
    }
    function ft(e){
      if(e==null)return null;
      if(typeof e=="number"&&Number.isFinite(e)&&e>0)return e;
      if(typeof e=="string"){
        const t=Number(e.trim());
        return Number.isFinite(t)&&t>0?t:null
      }
      return null
    }
    async function xe(e){
      const t=(p,v=0)=>{
        if(typeof p=="number"&&Number.isFinite(p))return p;
        if(typeof p=="string"){
          const B=Number(p);
          return Number.isFinite(B)?B:v
        }
        return v
      }
      ,a=e.setupForm;
      a&&(j.value=t(a.homeTeamId),z.value=t(a.awayTeamId));
      const l=e.homeLineup??[],r=e.awayLineup??[];
      l.length>0&&console.log("[WatchDebug] applySnapshot: home lineup count:",l.length,"first player:",l[0]?.name,"pid:",l[0]?.id,"has stats:",!!l[0]?.stats,"np:",l[0]?.stats?.pitching?.np);
      const d=e.playerStatsById;
      if(d){
        const p=Object.keys(d);
        console.log("[WatchDebug] applySnapshot: playerStatsById keys count:",p.length,"first key:",p[0],"sample:",p[0]?JSON.stringify(d[p[0]]?.pitching):"none")
      }
      const m=p=>{
        const v=(p.position??"").toString().trim().toUpperCase(),B=Ue[v]??(v||"P");
        B!==p.position&&(p.position=B)
      };
      l.forEach(m),r.forEach(m),E.value=l,D.value=r;
      // 只做数组兜底；棒次 id 的归一化（正数校验/去空）由 buildLiveWatchBattingOrder 统一负责
      const asArray=a=>Array.isArray(a)?a:[];
      homeLineupStarterIds.value=asArray(e.homeLineupStarterIds),awayLineupStarterIds.value=asArray(e.awayLineupStarterIds),homeSlotSubHistory.value=asArray(e.homeSlotSubHistory),awaySlotSubHistory.value=asArray(e.awaySlotSubHistory);
      const b=je(e.homeBench??[]),w=je(e.awayBench??[]);
      he.value=b,de.value=w,N.home.roster=l,N.away.roster=r,N.home.bench=b,N.away.bench=w,se.value=ft(e.awayFieldingPitcherId),ae.value=ft(e.homeFieldingPitcherId);
      const n=e.gameState;
      if(n){
        _.inning=t(n.inning,1),_.isTop=n.isTop??!0,_.outs=t(n.outs),_.balls=t(n.balls),_.strikes=t(n.strikes);
        const p=n.batterIndex;
        _.batterIndex={
          away:t(p?.away),home:t(p?.home)
        }
        ,Kt(n)
      }
      else vt();
      const s=e.teamsData;
      if(s){
        const p=s.away,v=s.home;
        p&&(N.away.score=t(p.score),N.away.innings=Array.isArray(p.innings)?p.innings.map(B=>t(B)):[]),v&&(N.home.score=t(v.score),N.home.innings=Array.isArray(v.innings)?v.innings.map(B=>t(B)):[])
      }
      ne.value=Fa(e.eventLog);
      const o=e.atBatSummaries;
      ve.value=Array.isArray(o)?o:[],activeContext.value=e.activeAbContext??null,Xt(e.playerStatsById,E.value,D.value,he.value,de.value),e.playerStatsById&&typeof e.playerStatsById=="object"&&(at.value=e.playerStatsById),await Qt([...l,...b],[...r,...w]),Ne(E),Ne(D),Ne(he),Ne(de),et()
    }
    async function ke(force){
      if($.value||(!force&&Date.now()-Fe.value<4e3))return;
      const e=Y.value;
      if(!Number.isFinite(e)||e<=0){
        T.value=wText("liveGame.watch.invalidGameId");
        return
      }
      try{
        const t=await yt.getLiveSnapshot(e);
        if(!t?.trim()){
          x.value=!1,T.value="",U.value=new Date().toLocaleTimeString("zh-CN",{
            hour12:!1
          }
          );
          return
        }
        const a=JSON.parse(t),l=Number(a.v??1);
        if(!Number.isFinite(l)||l<1){
          x.value=!1,T.value="";
          return
        }
        await xe(a),x.value=!0,T.value="",G.value="server",U.value=new Date().toLocaleTimeString("zh-CN",{
          hour12:!1
        }
        )
      }
      catch{
        T.value=wText("liveGame.watch.fetchFailed")
      }
      
    }
    async function We(force){
      if(!force&&Date.now()-Fe.value<4e3)return!1;
      const e=Y.value,t=ue.value;
      if(!Number.isFinite(e)||e<=0||!Number.isFinite(t)||t<=0)return!1;
      try{
        const a=localStorage.getItem(mt(t,e))??localStorage.getItem(mt(t,void 0));
        if(!a?.trim())return!1;
        const l=JSON.parse(a),r=Number(l.v??1);
        return!Number.isFinite(r)||r<1?!1:(await xe(l),x.value=!0,T.value="",G.value="cache",U.value=new Date().toLocaleTimeString("zh-CN",{
          hour12:!1
        }
        ),!0)
      }
      catch{
        return!1
      }
      
    }
    async function ea(e){
      if(!e||typeof e!="object")return;
      const t=e,a=Number(t.v??1);
      !Number.isFinite(a)||a<1||(await xe(t),x.value=!0,T.value="",G.value="push",U.value=new Date().toLocaleTimeString("zh-CN",{
        hour12:!1
      }
      ),Fe.value=Date.now())
    }
    function Ie(){
      const e=window.parent&&window.parent!==window?window.parent:window.opener;
      if(e)try{
        e.postMessage({
          type:bn,gameId:Number(Y.value)
        }
        ,window.location.origin)
      }
      catch{
        
      }
      
    }
    function _t(e){
      if(e.origin!==window.location.origin)return;
      const t=e.data;
      t?.type===dn&&Number(t.gameId??0)===Number(Y.value)&&ea(t.payload)
    }
    function watchOnVisibility(){
      if(document.visibilityState!=="visible"||Q.value?.status==="final")return;
      // 后台标签被节流/冻结后切回前台：立即补读一次，不再等下一轮 5s 轮询
      $.value?We(!0).then(e=>{
        e||Ie()
      }):ke(!0)
    }
    async function ta(){
      $.value=!$.value,G.value="",x.value=!1,T.value="",U.value="",$.value?await We(!0)||Ie():ke()
    }
    async function aa(){
      pe.value=!0,T.value="";
      try{
        const[e,t]=await Promise.all([va.get(ue.value),yt.get(Y.value)]);
        if(Ae.value=e?.name??wText("liveGame.watch.currentEvent"),!t){
          T.value=wText("liveGame.watch.gameNotFound");
          return
        }
        Q.value=t,j.value=t.homeTeamId,z.value=t.awayTeamId;
        const[a,l]=await Promise.all([St.get(t.homeTeamId),St.get(t.awayTeamId)]);
        De.value=[a,l].filter(Boolean),Ee.value=a?.name??wText("liveGame.team.home"),Te.value=l?.name??wText("liveGame.team.away");
        try{
          const[r,d]=await Promise.all([Le(t.homeTeamId),Le(t.awayTeamId)]);
          be.value=r,me.value=d,He.value=buildTeamPlayersMap(r,t.homeTeamId,d,t.awayTeamId)
        }
        catch{
          
        }
        $.value?await We()||(x.value=!1,Ie()):await ke()
      }
      catch{
        T.value=wText("liveGame.watch.loadFailed")
      }
      finally{
        pe.value=!1
      }
      
    }
    return ca(()=>{
      window.addEventListener("message",_t),window.addEventListener("storage",tt),document.addEventListener("visibilitychange",watchOnVisibility),window.addEventListener("resize",watchOnResize),watchOnResize(),aa(),Se=window.setInterval(()=>{
        Q.value?.status!=="final"&&($.value?We().then(e=>{
          e||Ie()
        }
        ):ke())
      }
      ,hn),$.value?setTimeout(()=>{
        Ie()
      }
      ,300):ke()
    }
    ),pa(()=>{
      window.removeEventListener("message",_t),window.removeEventListener("storage",tt),document.removeEventListener("visibilitychange",watchOnVisibility),window.removeEventListener("resize",watchOnResize),Se!=null&&(clearInterval(Se),Se=null)
    }
    ),(e,t)=>{
      const a=ra,l=oa,r=sa,d=la,m=na,b=ua,w=ha;
      return c(),h("div",{
        class:P(["admin-page","live-game-page","live-game-watch-page",{
          "live-game-watch-page--embed":ce.value
        }
        ])
      }
      ,[Re((c(),q(b,null,{
        header:S(()=>[i("div",Ta,[ce.value?F("",!0):(c(),h("span",Ea,u(Ae.value),1))]),i("div",Da,[i("span",Ha,u(Ft.value),1),M(a,{
          type:"primary",link:"",size:"small",class:"watch-source-toggle-btn",onClick:ta
        }
        ,{
          default:S(()=>[ee(wText("liveGame.watch.switchTo",{target:$.value?wText("liveGame.watch.serverLive"):wText("liveGame.watch.localLive")}),1)]),_:1
        }
        ),U.value?(c(),h("span",Ca,wText("liveGame.watch.synced",{label:U.value}),1)):F("",!0),M(a,{
          type:"primary",link:"",onClick:Yt
        }
        ,{
          default:S(()=>[ee(u(Jt.value),1)]),_:1
        }
        )])]),default:S(()=>[T.value?(c(),h("div",Oa,u(T.value),1)):!pe.value&&!x.value?(c(),h("p",Va,u($.value?wText("liveGame.watch.waitLocal"):wText("liveGame.watch.noServerSnapshot")),1)):(c(),h("div",$a,[i("div",xa,[i("div",Wa,[i("div",Ma,wText("liveGame.watch.liveInning",{inning:_.inning,half:_.isTop?wText("liveGame.watch.halfTopShort"):wText("liveGame.watch.halfBottomShort"),balls:_.balls,strikes:_.strikes,outs:_.outs}),1),i("div",{...Ra,title:wText("liveGame.watch.basesTitle"),"aria-label":wText("liveGame.watch.basesAria")},[(c(),h("svg",Ga,[t[5]||(t[5]=i("title",null,"Bases",-1)),i("rect",{
          width:"6",height:"6",transform:"translate(5.25, 7.25) rotate(-315)",rx:"0",ry:"0",class:P(["watch-bases__base",{
            "watch-bases__base--on":H[3]
          }
          ])
        }
        ,null,2),i("rect",{
          width:"6",height:"6",transform:"translate(12, 0.75) rotate(-315)",rx:"0",ry:"0",class:P(["watch-bases__base",{
            "watch-bases__base--on":H[2]
          }
          ])
        }
        ,null,2),i("rect",{
          width:"6",height:"6",transform:"translate(18.75, 7.25) rotate(-315)",rx:"0",ry:"0",class:P(["watch-bases__base",{
            "watch-bases__base--on":H[1]
          }
          ])
        }
        ,null,2)]))])])]),dt.value&&De.value.length>=2?(c(),h("div",Ua,[M(fa,{
          game:dt.value,stats:qt.value,teams:De.value,"players-map":He.value,"event-name":Ae.value,"batter-fields":Je.value,"pitcher-fields":Ye.value,"fielding-fields":ff.value,"decimal-places":Qe.value,"rate-display-style":Xe.value,"show-trailing-zeros":Ke.value,"live-watch-batter-player-id":Gt.value,"live-watch-pitcher-player-id":Ut.value
        }
        ,null,8,["game","stats","teams","players-map","event-name","batter-fields","pitcher-fields","fielding-fields","decimal-places","rate-display-style","show-trailing-zeros","live-watch-batter-player-id","live-watch-pitcher-player-id"])])):F("",!0),i("div",ja,[i("div",za,[i("div",Za,[i("div",qa,[i("div",Ja,[t[8]||(t[8]=i("div",{
          class:"pbp-panel-header__title"
        }
        ,[i("span",null,"Play-by-Play")],-1)),M(r,{
          modelValue:fe.value,"onUpdate:modelValue":t[0]||(t[0]=n=>fe.value=n),size:"small",class:"pbp-view-toggle"
        }
        ,{
          default:S(()=>[M(l,{
            value:"timeline"
          }
          ,{
            default:S(()=>[ee(wText("liveGame.watch.tabLogs"),-1)]),_:1
          }
          ),M(l,{
            value:"byInning"
          }
          ,{
            default:S(()=>[ee(wText("liveGame.watch.tabPbp"),-1)]),_:1
          }
          )]),_:1
        }
        ,8,["modelValue"])]),Re(i("div",Ya,[(c(!0),h(L,null,O(At.value,n=>(c(),h("div",{
          key:n.seq,class:P(["log-row",{
            "log-row--logonly":n.logOnly
          }
          ])
        }
        ,[i("span",Qa,u(n.seq),1),n.logOnly?(c(),h("span",{...Xa,title:wText("liveGame.watch.logOnlyTitle")},wText("liveGame.watch.logOnly"))):F("",!0),n.meta?(c(),h("span",Ka," ["+u(n.meta.time)+"] ["+u(n.meta.inning)+u(n.meta.half==="top"?wText("liveGame.watch.halfTopShort"):wText("liveGame.watch.halfBottomShort"))+"] ",1)):F("",!0),i("span",es,u(n.text),1),n.lines&&n.lines.length?(c(!0),h(L,{key:"lg-members"},O(n.lines,(ml,mi)=>(c(),h("div",{key:mi,class:"log-row__member",style:{paddingLeft:"22px",color:"#64748b",marginTop:"2px"}},[i("span",es,u(ml),1)]))),128)):F("",!0)],2))),128))],512),[[wt,fe.value==="timeline"]]),Re(i("div",ts,[Z.value.inningNumbers.length===0&&Z.value.unc.length===0?(c(),h("p",as,wText("liveGame.watch.noEvents"))):(c(),q(m,{
          key:1,modelValue:ie.value,"onUpdate:modelValue":t[2]||(t[2]=n=>ie.value=n),class:"pbp-half-inning-collapse"
        }
        ,{
          default:S(()=>[(c(!0),h(L,null,O(Dt.value,n=>(c(),q(d,{
            key:n.key,name:n.key
          }
          ,{
            title:S(()=>[i("div",ss,[i("div",ns,[i("span",is,wText("liveGame.watch.inningTitle",{inning:n.inning}),1),i("span",ls,u(n.half==="top"?wText("liveGame.watch.halfTop"):wText("liveGame.watch.halfBottom")),1),i("span",{
              class:"pbp-half-head__score",title:wText("liveGame.watch.scoreTip")
            }
            ,u(Te.value)+" "+u(N.away.score)+" - "+u(N.home.score)+" "+u(Ee.value),1)]),i("span",os,wText("liveGame.watch.eventCount",{count:n.eventCount}),1)])]),default:S(()=>[M(m,{
              modelValue:X.value,"onUpdate:modelValue":t[1]||(t[1]=s=>X.value=s),class:"pbp-atbat-collapse"
            }
            ,{
              default:S(()=>[(c(!0),h(L,null,O(_e(n.inning,n.half),s=>(c(),q(d,{
                key:`${n.inning}-${n.half}-${s.key}`,name:rt(n.inning,n.half,s.key)
              }
              ,{
                title:S(()=>[i("div",rs,[i("div",us,[i("div",cs,[i("div",ps,[i("span",hs,wText("liveGame.watch.orderNo",{n:ct(s,n.inning,n.half)}),1),we(s,n.inning,n.half)?(c(),h("span",ds,u(we(s,n.inning,n.half)),1)):F("",!0),i("span",bs,u(pt(s,n.inning,n.half)),1)]),s.summary?(c(),h("span",ms,u(s.summary),1)):F("",!0)]),i("div",vs,[i("div",fs,[i("div",_s,[(c(),h(L,null,O(2,o=>i("span",{
                  key:`s-${s.key}-${o}`,class:P(["pbp-sbo__dot",{
                    "pbp-sbo__dot--active":o<=ye(s,n.inning,n.half).strikes
                  }
                  ])
                }
                ,null,2)),64))]),i("div",gs,[(c(),h(L,null,O(3,o=>i("span",{
                  key:`b-${s.key}-${o}`,class:P(["pbp-sbo__dot",{
                    "pbp-sbo__dot--active":o<=ye(s,n.inning,n.half).balls
                  }
                  ])
                }
                ,null,2)),64))])]),i("div",{...ws,title:wText("liveGame.watch.basesTitle"),"aria-label":wText("liveGame.watch.basesAria")},[(c(),h("svg",ys,[t[9]||(t[9]=i("title",null,"Bases",-1)),i("rect",{
                  width:"6",height:"6",transform:"translate(5.25, 7.25) rotate(-315)",class:P(["watch-bases__base",{
                    "watch-bases__base--on":K(s,n.inning,n.half)[3]
                  }
                  ])
                }
                ,null,2),i("rect",{
                  width:"6",height:"6",transform:"translate(12, 0.75) rotate(-315)",class:P(["watch-bases__base",{
                    "watch-bases__base--on":K(s,n.inning,n.half)[2]
                  }
                  ])
                }
                ,null,2),i("rect",{
                  width:"6",height:"6",transform:"translate(18.75, 7.25) rotate(-315)",class:P(["watch-bases__base",{
                    "watch-bases__base--on":K(s,n.inning,n.half)[1]
                  }
                  ])
                }
                ,null,2)]))])])]),i("span",Ss,wText("liveGame.watch.eventCount",{count:Ve(s)}),1)])]),default:S(()=>[ge(n.inning,n.half,s)?(c(),h("p",ks,wText("liveGame.watch.pitcherLine",{name:ge(n.inning,n.half,s)}),1)):F("",!0),i("ol",Is,[(c(!0),h(L,null,O(ot(s),(o,p)=>(c(),h("li",{
                  key:`${n.half}-${n.inning}-${s.key}-${o.key}`,class:P(["pbp-pitch-item",{
                    "pbp-pitch-item--meta":o.isMeta
                  }
                  ])
                }
                ,[o.isMeta?(c(),h("span",Ps,"✦")):(c(),h("span",{
                  key:0,class:P(["pbp-pitch-no",{
                    "pbp-pitch-no--ball":o.pitchType==="ball","pbp-pitch-no--strike":o.pitchType==="strike"
                  }
                  ])
                }
                ,u(p+1),3)),i("span",Ns,u(o.label),1),o.countText?(c(),h("span",Bs,[o.balls!=null||o.strikes!=null?(c(),h(L,{
                  key:0
                }
                ,[i("span",Ls,"B"+u(o.balls??0),1),t[10]||(t[10]=i("span",null,"-",-1)),i("span",Fs,"S"+u(o.strikes??0),1)],64)):(c(),h(L,{
                  key:1
                }
                ,[ee(u(o.countText),1)],64))])):F("",!0)],2))),128))])]),_:2
              }
              ,1032,["name"]))),128))]),_:2
            }
            ,1032,["modelValue"])]),_:2
          }
          ,1032,["name"]))),128)),Z.value.unc.length?(c(),q(d,{
            key:0,name:"unclassified"
          }
          ,{
            title:S(()=>[i("span",null,wText("liveGame.watch.unlabeledEvents"),-1),i("span",As,wText("liveGame.watch.countUnit",{count:Z.value.unc.length}),1)]),default:S(()=>[i("ul",Ts,[(c(!0),h(L,null,O(Z.value.unc,(n,s)=>(c(),h("li",{
              key:"u-"+s,class:"pbp-unc-line"
            }
            ,[i("span",Es,u(n),1)]))),128))])]),_:1
          }
          )):F("",!0)]),_:1
        }
        ,8,["modelValue"]))],512),[[wt,fe.value==="byInning"]])])]),i("div",Ds,[i("div",Hs,[i("div",{
          class:"panel-header scoring-panel-header"
        }
        ,[i("span",null,wText("liveGame.watch.scoreRecord"))],-1),i("div",Cs,[Oe.value.length===0?(c(),h("p",Os,wText("liveGame.watch.noScores"))):(c(),q(m,{
          key:1,modelValue:Ce.value,"onUpdate:modelValue":t[4]||(t[4]=n=>Ce.value=n),class:"pbp-half-inning-collapse"
        }
        ,{
          default:S(()=>[(c(!0),h(L,null,O(st.value,n=>(c(),q(d,{
            key:n.key,name:n.key
          }
          ,{
            title:S(()=>[i("div",Vs,[i("div",$s,[i("span",xs,wText("liveGame.watch.inningTitle",{inning:n.inning}),1),i("span",Ws,u(n.half==="top"?wText("liveGame.watch.halfTop"):wText("liveGame.watch.halfBottom")),1),i("span",Ms,u(Te.value)+" "+u(n.awayScore)+" - "+u(n.homeScore)+" "+u(Ee.value),1)])])]),default:S(()=>[i("ul",Rs,[(c(!0),h(L,null,O(n.entries,s=>(c(),h("li",{
              key:s.id,class:"scoring-record-item"
            }
            ,[M(m,{
              modelValue:le.value,"onUpdate:modelValue":t[3]||(t[3]=o=>le.value=o),class:"pbp-atbat-collapse scoring-record-atbat-collapse"
            }
            ,{
              default:S(()=>[M(d,{
                name:s.id
              }
              ,{
                title:S(()=>[i("div",Gs,[i("div",Us,[i("div",js,[i("div",zs,[i("span",Zs,wText("liveGame.watch.orderNo",{n:ct(s.group,s.inning,s.half)}),1),we(s.group,s.inning,s.half)?(c(),h("span",qs,u(we(s.group,s.inning,s.half)),1)):F("",!0),i("span",Js,u(pt(s.group,s.inning,s.half)),1)]),s.group.summary?(c(),h("span",Ys,u(s.group.summary),1)):F("",!0)]),i("div",Qs,[i("div",Xs,[i("div",Ks,[(c(),h(L,null,O(2,o=>i("span",{
                  key:`s-${s.id}-${o}`,class:P(["pbp-sbo__dot",{
                    "pbp-sbo__dot--active":o<=ye(s.group,s.inning,s.half).strikes
                  }
                  ])
                }
                ,null,2)),64))]),i("div",en,[(c(),h(L,null,O(3,o=>i("span",{
                  key:`b-${s.id}-${o}`,class:P(["pbp-sbo__dot",{
                    "pbp-sbo__dot--active":o<=ye(s.group,s.inning,s.half).balls
                  }
                  ])
                }
                ,null,2)),64))])]),i("div",{...tn,title:wText("liveGame.watch.basesTitle"),"aria-label":wText("liveGame.watch.basesAria")},[(c(),h("svg",an,[t[12]||(t[12]=i("title",null,"Bases",-1)),i("rect",{
                  width:"6",height:"6",transform:"translate(5.25, 7.25) rotate(-315)",class:P(["watch-bases__base",{
                    "watch-bases__base--on":K(s.group,s.inning,s.half)[3]
                  }
                  ])
                }
                ,null,2),i("rect",{
                  width:"6",height:"6",transform:"translate(12, 0.75) rotate(-315)",class:P(["watch-bases__base",{
                    "watch-bases__base--on":K(s.group,s.inning,s.half)[2]
                  }
                  ])
                }
                ,null,2),i("rect",{
                  width:"6",height:"6",transform:"translate(18.75, 7.25) rotate(-315)",class:P(["watch-bases__base",{
                    "watch-bases__base--on":K(s.group,s.inning,s.half)[1]
                  }
                  ])
                }
                ,null,2)]))])])]),i("span",sn,wText("liveGame.watch.eventCount",{count:Ve(s.group)}),1)])]),default:S(()=>[ge(s.inning,s.half,s.group)?(c(),h("p",nn,wText("liveGame.watch.pitcherLine",{name:ge(s.inning,s.half,s.group)}),1)):F("",!0),i("ol",ln,[(c(!0),h(L,null,O(ot(s.group),(o,p)=>(c(),h("li",{
                  key:`${s.half}-${s.inning}-${s.group.key}-${o.key}`,class:P(["pbp-pitch-item",{
                    "pbp-pitch-item--meta":o.isMeta
                  }
                  ])
                }
                ,[o.isMeta?(c(),h("span",on,"✦")):(c(),h("span",{
                  key:0,class:P(["pbp-pitch-no",{
                    "pbp-pitch-no--ball":o.pitchType==="ball","pbp-pitch-no--strike":o.pitchType==="strike"
                  }
                  ])
                }
                ,u(p+1),3)),i("span",rn,u(o.label),1),o.countText?(c(),h("span",un,[o.balls!=null||o.strikes!=null?(c(),h(L,{
                  key:0
                }
                ,[i("span",cn,"B"+u(o.balls??0),1),t[13]||(t[13]=i("span",null,"-",-1)),i("span",pn,"S"+u(o.strikes??0),1)],64)):(c(),h(L,{
                  key:1
                }
                ,[ee(u(o.countText),1)],64))])):F("",!0)],2))),128))])]),_:2
              }
              ,1032,["name"])]),_:2
            }
            ,1032,["modelValue"])]))),128))])]),_:2
          }
          ,1032,["name"]))),128))]),_:1
        }
        ,8,["modelValue"]))])])])])])]))]),_:1
      }
      )),[[w,pe.value]]),i("div",{class:"floating-settings-wrap"},[M(ra,{circle:"",class:"floating-settings-btn",title:wText("liveGame.watch.settings"),onClick:t[15]||(t[15]=n=>watchSettingsOpen.value=!0)},{default:S(()=>[M(watchIcon,null,{default:S(()=>[M(watchSettingIcon)]),_:1})]),_:1})]),M(FieldSettingsDrawer,{modelValue:watchSettingsOpen.value,"onUpdate:modelValue":t[16]||(t[16]=n=>watchSettingsOpen.value=n),"batter-items":Je.value,"pitcher-items":Ye.value,"fielding-items":ff.value,"default-batter-items":Ze,"default-pitcher-items":qe,"default-fielding-items":FG,"decimal-places":Qe.value,"default-decimal-places":Nt,"rate-display-style":Xe.value,"default-rate-display-style":Bt,"show-trailing-zeros":Ke.value,"default-show-trailing-zeros":Lt,"is-small-screen":watchSmallScreen.value,onSave:watchSaveSettings},null,8,["modelValue","batter-items","pitcher-items","fielding-items","decimal-places","rate-display-style","show-trailing-zeros","is-small-screen"])],2)
    }
    
  }
  
}
),Tn=ma(fn,[["__scopeId","data-v-80ab5033"]]);

export default Tn;
