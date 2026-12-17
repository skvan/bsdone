// GameDetailContent —— 行为保真移植自编译产物 GameDetailContent-DwEyn9gG（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { nextTick as Q, withModifiers as Fe, createElementBlock as i, normalizeStyle as Y, defineComponent as ul, createTextVNode as p, computed as m, toDisplayString as n, createElementVNode as s, unref as g, normalizeClass as L, vShow as Na, createBlock as B, ref as I, createVNode as k, withDirectives as Sa, openBlock as r, withCtx as h, onUnmounted as Ba, Fragment as b, resolveComponent as hl, watch as se, onMounted as Ia, renderList as P, createCommentVNode as _, getCurrentInstance as Zt } from 'vue';
import { ArrowDown as Ta, Trophy as Pa } from '@element-plus/icons-vue';
import { ElIcon as dl, ElTableColumn as cl, ElTable as ml, ElTooltip as vl } from 'element-plus';
import { useI18n as bl } from 'vue-i18n';
import { useRoute as gl } from 'vue-router';
import { resolveAssetUrl as J } from '../../api/request';
import { outsToInnings as Ra } from '../../utils/inningsFormat';
import { inningsToOuts as yl } from '../../utils/inningsFormat';
import { formatDateTimeYmd as fl } from '../../utils/dateExtras';
import { toSafeString as xa } from '../../utils/textFormat';
import { formatDateDotWithWeek as Ea } from '../../utils/dateExtras';
import { exportSfc as pl } from '../../utils/exportSfc';
import { useTenantRouter as _l } from '../../composables/useTenantRouter';
import { onTeamLogoError as R } from '../../utils/placeholderAssets';
import { DEFAULT_TEAM_SVG_PATH as kl } from '../../utils/placeholderAssets';
// #702：历史 pitch_ab 若等于旧公式（无 SH/SF）则按新公式动态修正，人工覆写值保留
import { inferPitchAbState as abState } from '../../utils/pitchAbState';
import { resolveSingles, sumHitTypes } from '../../utils/battingHits';
import { resolveBoxViewLabel } from '../../utils/i18nText';
import { statsHeaderKey as gdHeaderKey, statsHeaderAbbr as gdHeaderAbbr, playerColumnWidth as gdWidth } from '../../stores/statsHeaderKeys';
import { isLegacyPositionLabel as wl } from '../../utils/gamePlayerStat';
import { isPitcherFlag as ke } from '../../utils/gamePlayerStat';
import { DEFAULT_PITCHER_FIELDS as Tl } from '../../utils/gameDetailFieldSettingsStorage';
import GameDetailFieldingTable from './GameDetailFieldingTable.vue';
import '../../styles/legacy/game-detail-content.css';
function Nl(u){
  const ie=I("away"),O=m(()=>!0),Ge=m(()=>!0);
  function qe(we){
    if(ie.value===we)return;
    let H=0,he=0;
    typeof window<"u"&&(H=window.scrollX,he=window.scrollY),ie.value=we,Q(()=>{
      requestAnimationFrame(()=>{
        typeof window<"u"&&window.scrollTo(H,he),requestAnimationFrame(()=>{
          typeof window<"u"&&window.scrollTo(H,he)
        }
        )
      }
      )
    }
    )
  }
  return{
    mobileDetailTeamTab:ie,showAwayDetailBlock:O,showHomeDetailBlock:Ge,setMobileDetailTeamTab:qe
  }
  
}
var Sl={
  key:0,class:"gd-desktop-wrap"
}
,Bl={
  class:"gd-desktop-top"
}
,Pl={
  class:"header-game-info"
}
,Il={
  key:0,class:"header-game-title-line"
}
,Rl={
  key:0
}
,xl=["title"],El={
  class:"game-tag-text"
}
,Ll={
  key:1,class:"game-number-line"
}
,Hl={
  key:2
}
,Dl={
  class:"gd-flank-row"
}
,Al={
  class:"gd-flank-side gd-flank-away"
}
,Cl={
  key:0,class:"header-team-block"
}
,Ol={
  class:"header-team-logo-name"
}
,Ml={
  class:"header-team-logo-wrap"
}
,Wl=["src","alt"],$l={
  class:"header-team-name"
}
,Fl={
  class:"header-team-score"
}
,Gl={
  key:1,class:"header-team-block"
}
,ql={
  class:"header-team-logo-name"
}
,Xl={
  class:"header-team-logo-wrap"
}
,Vl=["src","alt"],zl={
  class:"header-team-name"
}
,Ul={
  class:"header-team-score"
}
,Kl={
  class:"box-section line-score-wrap box-score-section gd-desktop-box-section"
}
,jl={
  class:"line-score-table"
}
,Zl={
  class:"ls-team"
}
,Yl={
  class:"ls-total"
}
,Jl={
  class:"ls-total"
}
,Ql={
  class:"ls-total"
}
,er={
  class:"ls-team"
}
,tr={
  class:"ls-total"
}
,ar={
  class:"ls-total"
}
,lr={
  class:"ls-total"
}
,rr={
  class:"gd-flank-side gd-flank-home"
}
,sr={
  key:0,class:"header-team-block"
}
,ir={
  class:"header-team-score"
}
,nr={
  class:"header-team-logo-name"
}
,or={
  class:"header-team-logo-wrap"
}
,ur=["src","alt"],dr={
  class:"header-team-name"
}
,cr={
  key:1,class:"header-team-block"
}
,mr={
  class:"header-team-score"
}
,hr={
  class:"header-team-logo-name"
}
,vr={
  class:"header-team-logo-wrap"
}
,br=["src","alt"],gr={
  class:"header-team-name"
}
,yr={
  key:0,class:"game-special-meta game-special-meta--desktop"
}
,fr={
  key:0,class:"game-special-badge"
}
,pr={
  key:1,class:"game-remark-text"
}
,_r={
  class:"game-detail-header"
}
,kr={
  class:"header-three-col"
}
,wr={
  class:"header-col header-col-left"
}
,Tr={
  key:0,class:"header-team-block"
}
,Nr={
  class:"header-team-logo-name"
}
,Sr={
  class:"header-team-logo-wrap"
}
,Br=["src","alt"],Pr={
  class:"header-team-name"
}
,Ir={
  class:"header-team-score"
}
,Rr={
  key:1,class:"header-team-block"
}
,xr={
  class:"header-team-logo-name"
}
,Er={
  class:"header-team-logo-wrap"
}
,Lr=["src","alt"],Hr={
  class:"header-team-name"
}
,Dr={
  class:"header-team-score"
}
,Ar={
  class:"header-col header-col-center"
}
,Cr={
  class:"header-game-info"
}
,Or={
  key:0
}
,Mr={
  key:1,class:"game-number-line"
}
,Wr=["title"],$r={
  class:"game-tag-text"
}
,Fr={
  key:3
}
,Gr={
  key:0,class:"header-meta-line"
}
,qr={
  key:1,class:"header-meta-line"
}
,Xr={
  key:2,class:"header-meta-line"
}
,Vr={
  key:1
}
,zr={
  class:"header-col header-col-right"
}
,Ur={
  key:0,class:"header-team-block"
}
,Kr={
  class:"header-team-score"
}
,jr={
  class:"header-team-logo-name"
}
,Zr={
  class:"header-team-logo-wrap"
}
,Yr=["src","alt"],Jr={
  class:"header-team-name"
}
,Qr={
  key:1,class:"header-team-block"
}
,es={
  class:"header-team-score"
}
,ts={
  class:"header-team-logo-name"
}
,as={
  class:"header-team-logo-wrap"
}
,ls=["src","alt"],rs={
  class:"header-team-name"
}
,ss={
  class:"box-section line-score-wrap box-score-section"
}
,is={
  class:"line-score-table"
}
,ns={
  class:"ls-team"
}
,os={
  class:"ls-total"
}
,us={
  class:"ls-total"
}
,ds={
  class:"ls-total"
}
,cs={
  class:"ls-team"
}
,ms={
  class:"ls-total"
}
,hs={
  class:"ls-total"
}
,vs={
  class:"ls-total"
}
,bs={
  key:0,class:"game-special-meta game-special-meta--mobile"
}
,gs={
  key:0,class:"game-special-badge"
}
,ys={
  key:1,class:"game-remark-text"
}
,fs={
  key:1,class:"box-section gd-mobile-team-switch",role:"tablist","aria-label":"切换球队统计"
}
,ps=["aria-selected"],_s={
  class:"gd-mobile-team-tab-label"
}
,ks=["aria-selected"],ws={
  class:"gd-mobile-team-tab-label"
}
,Ts={
  key:2,class:"box-section"
}
,Ns={
  class:"detail-tables-row"
}
,Ss={
  key:0,class:"player-info-cell player-info-cell--totals"
}
,Bs={
  key:1,class:"player-info-cell"
}
,Ps={
  class:"td2"
}
,Is={
  key:0,class:"gd-player-name-mark"
}
,Rs={
  class:"td3"
}
,xs=["onClick"],Es={
  key:1
}
,As={
  key:0,class:"batting-highlights"
}
,Cs=["aria-expanded"],Os={
  key:1,class:"batting-title"
}
,Ms={
  id:"batting-highlights-away",class:"batting-highlights-lines"
}
,Ws={
  class:"batting-line-type"
}
,$s={
  class:"batting-line-names"
}
,Fs={
  key:0,class:"player-info-cell player-info-cell--totals"
}
,Gs={
  key:1,class:"player-info-cell"
}
,qs={
  class:"td2"
}
,Xs={
  key:0,class:"gd-player-name-mark"
}
,Vs={
  class:"td3"
}
,zs=["onClick"],Us={
  key:1
}
,Ys={
  key:0,class:"batting-highlights"
}
,Js=["aria-expanded"],Qs={
  key:1,class:"batting-title"
}
,ei={
  id:"batting-highlights-home",class:"batting-highlights-lines"
}
,ti={
  class:"batting-line-type"
}
,ai={
  class:"batting-line-names"
}
,ri={
  class:"detail-tables-row"
}
,si={
  key:0,class:"player-info-cell player-info-cell--totals"
}
,ii={
  key:1,class:"player-info-cell"
}
,ni={
  class:"td2"
}
,oi={
  key:0,class:"gd-player-name-mark"
}
,ui={
  class:"td3"
}
,di=["onClick"],ci={
  key:1
}
,mi={
  class:"td4"
}
,bi={
  key:0,class:"player-info-cell player-info-cell--totals"
}
,gi={
  key:1,class:"player-info-cell"
}
,yi={
  class:"td2"
}
,fi={
  key:0,class:"gd-player-name-mark"
}
,pi={
  class:"td3"
}
,_i=["onClick"],ki={
  key:1
}
,wi={
  class:"td4"
}
,Si={
  class:"gd-meta-footer-inner"
}
,Bi={
  key:0,class:"gd-meta-footer-sep","aria-hidden":"true"
}
,Pi={
  key:1
}
,Ii={
  key:3
}
,Ri={
  key:4
}
,xi={
  key:5
}
,Ei={
  key:5,class:"gd-mobile-extra-meta"
}
,Ha=768,Li=1200,Hi=44,Di=31,Ai=4,Ci=18,Oi=132,Da=44,Mi=155,Wi=24,$i=16,Fi=100,Gi=32,qi=36,Xi=32,Vi=1440,Aa=56,zi=.28,Ui=860,Ki=12,ji=ul({
  __name:"GameDetailContent",props:{
    game:{
      
    }
    ,stats:{
      
    }
    ,teams:{
      
    }
    ,playersMap:{
      
    }
    ,eventName:{
      default:""
    }
    ,batterFields:{
      
    }
    ,pitcherFields:{
      
    }
    ,fieldingFields:{
      
    }
    ,decimalPlaces:{
      
    }
    ,rateDisplayStyle:{
      
    }
    ,showTrailingZeros:{
      type:Boolean,default:!1
    }
    ,highlightPlayerId:{
      default:null
    }
    ,liveWatchBatterPlayerId:{
      default:null
    }
    ,liveWatchPitcherPlayerId:{
      default:null
    }
    ,showGameMetaStaff:{
      type:Boolean,default:!0
    }
    
  }
  ,setup(u){
    function ie(e,t,l){
      if(!t&&!l)return"";
      const d=(e||"").trim().slice(0,10),v=o=>d&&o&&o.slice(0,10)===d,y=o=>{
        if(!o)return"";
        const x=new Date(o);
        if(Number.isNaN(x.getTime()))return o;
        const X=String(x.getHours()).padStart(2,"0"),re=String(x.getMinutes()).padStart(2,"0");
        return v(o)?`${X}:${re}`:fl(o)
      }
      ,f=y(t||""),a=l?y(l):"";
      return!f&&!a?"":a?`${f} - ${a}`:f
    }
    const O=kl,Ge=gl(),{
      t:qe,te:we,locale:gdLocale
    }
    =bl();
    const boxView=I("batting"),i18nGlobal=Zt()?.appContext?.config?.globalProperties;
    function tabLabel(e){
      const key=String(e);
      return resolveBoxViewLabel(key,qe(key),i18nGlobal?.$t?.(key))
    }
    function H(e,t){
      const l=`gameDetail.fieldTips.${e}.${t}`;
      return we(l)?String(qe(l)):""
    }
    function gdHeaderFull(col){
      const termKey=gdHeaderKey(col.key,col.key);
      const statsLabel="stats.col."+termKey;
      if(we(statsLabel))return qe(statsLabel);
      const glossaryLabel="glossary.term."+termKey+".fullName";
      if(we(glossaryLabel))return qe(glossaryLabel);
      return col.label;
    }
    function gdHeaderNode(col){
      const abbr=gdHeaderAbbr(col.key,col.label);
      if(!String(gdLocale.value||"").startsWith("zh"))return s("span",{class:"gd-col-header"},[s("span",{class:"gd-col-header__en"},n(abbr))]);
      return s("span",{class:"gd-col-header"},[
        s("span",{class:"gd-col-header__cn"},n(gdHeaderFull(col))),
        s("span",{class:"gd-col-header__en"},n(abbr))
      ]);
    }
    const{
      portalPath:he
    }
    =_l(),wt=m(()=>Ge.path.includes("/admin")),Xe=I(typeof window<"u"&&window.innerWidth<Ha),S=I(!1);
    function Ca(){
      Xe.value=window.innerWidth<Ha
    }
    function Oa(){
      S.value=typeof window<"u"&&window.innerWidth>=Li
    }
    const{
      mobileDetailTeamTab:z,showAwayDetailBlock:Tt,showHomeDetailBlock:Nt,setMobileDetailTeamTab:Ma
    }
    =Nl(S),St=m(()=>!S.value&&z.value!=="away"),Bt=m(()=>!S.value&&z.value!=="home"),ne=I(!0),oe=I(!0),ee=I(null),te=I(null),Ve=I(null),ze=I(null),Ue=I(null),Ke=I(null),je=I(null),Ze=I(null),ve=I(0),be=I(0);
    let Ye=null;
    function Je(){
      Ye?.disconnect(),Ye=null
    }
    function ue(){
      const e=ee.value,t=te.value;
      e&&(ve.value=Math.max(0,Math.round(e.clientWidth))),t&&(be.value=Math.max(0,Math.round(t.clientWidth)))
    }
    function Wa(){
      if(Je(),typeof ResizeObserver>"u"){
        ue();
        return
      }
      if(!S.value)return;
      const e=new ResizeObserver(()=>{
        ue()
      }
      );
      ee.value&&e.observe(ee.value),te.value&&e.observe(te.value),Ye=e,ue()
    }
    function Pt(e){
      return e?e.querySelector(".el-table__body-wrapper .el-scrollbar__wrap"):null
    }
    function Te(e){
      if(!e)return null;
      const t=Pt(e),l=e.querySelector(".el-table__body-wrapper"),d=e.querySelector(".el-table__header-wrapper");
      for(const v of[t,l,d,e])if(v&&v.scrollWidth>v.clientWidth)return v;
      return t??l??null
    }
    function It(e,t){
      if(!e)return;
      const l=Math.max(0,t),d=new Set,v=y=>{
        y&&d.add(y)
      };
      v(Pt(e)),v(e.querySelector(".el-table__body-wrapper")),v(e.querySelector(".el-table__header-wrapper")),v(e.querySelector(".el-table__footer-wrapper")),v(e.querySelector(".box-table .el-scrollbar__wrap")),d.add(e);
      for(const y of d){
        const f=Math.max(0,y.scrollWidth-y.clientWidth);
        y.scrollLeft=Math.min(l,f)
      }
      
    }
    let Qe=[],et;
    function tt(){
      et?.(),et=void 0;
      for(const e of Qe)clearTimeout(e);
      Qe=[]
    }
    function Rt(){
      tt();
      const e=ee.value,t=te.value,l=Ve.value,d=ze.value;
      if(!e&&!t&&!l&&!d)return;
      const v=()=>{
        const f=e?Te(e):null,a=t?Te(t):null,o=l?Te(l):null,x=d?Te(d):null,X=[];
        function re(Z,We,me,$e){
          let V=!1;
          const pe=()=>{
            V||(V=!0,It($e,Z.scrollLeft),requestAnimationFrame(()=>{
              V=!1
            }
            ))
          }
          ,_e=()=>{
            V||(V=!0,It(We,me.scrollLeft),requestAnimationFrame(()=>{
              V=!1
            }
            ))
          };
          Z.addEventListener("scroll",pe,{
            passive:!0
          }
          ),me.addEventListener("scroll",_e,{
            passive:!0
          }
          ),X.push(()=>{
            Z.removeEventListener("scroll",pe),me.removeEventListener("scroll",_e)
          }
          )
        }
        let hooked=!1;
        return f&&a&&(re(f,e,a,t),hooked=!0),o&&x&&(re(o,l,x,d),hooked=!0),hooked&&(et=()=>{
          for(const Z of X)Z()
        }
        ),hooked
      }
      ,y=f=>{
        const a=setTimeout(()=>{
          v()||f<14&&y(f+1)
        }
        ,f===0?0:48);
        Qe.push(a)
      };
      y(0)
    }
    se(()=>[S.value,ee.value,Ve.value,te.value,ze.value],()=>{
      Q(()=>Rt())
    }
    ,{
      flush:"post"
    }
    ),se(()=>[S.value,ee.value,te.value],()=>{
      Q(()=>{
        if(!S.value){
          Je();
          return
        }
        Wa()
      }
      )
    }
    ,{
      flush:"post"
    }
    ),se(()=>[ve.value,be.value],()=>{
      S.value&&Q(()=>Rt())
    }
    ,{
      flush:"post"
    }
    );
    function xt(e){
      z.value!==e&&Ma(e)
    }
    function at(){
      Ca(),Oa(),ue()
    }
    Ia(()=>{
      window.addEventListener("resize",at),at()
    }
    ),Ba(()=>{
      window.removeEventListener("resize",at),tt(),Je()
    }
    );
    function Et(e){
      return Xe.value?"calc(100vh - 80px)":Hi+Math.max(1,e)*Di+Ai+Ci
    }
    const $a=m(()=>Et(ct.value.length)),Fa=m(()=>Et(mt.value.length));
    function U(e){
      return e==null?{
        
      }
      :wt.value?{
        name:"AdminPlayerList",query:{
          teamId:String(e)
        }
        
      }
      :{
        name:"PortalTeamDetail",params:{
          id:e
        }
        
      }
      
    }
    function Ne(e){
      return{
        name:"PortalClubhouseShare",params:{
          id:e
        }
        
      }
      
    }
    function D(e,t=12){
      return(e??"").trim().length>t
    }
    const de=I({
      awayBatters:null,homeBatters:null,awayPitchers:null,homePitchers:null
    }
    ),F=I(null);
    function ge(e,t){
      return`${e}:${t.playerId}`
    }
    function Se(e,t){
      const l=ge(e,t);
      F.value=F.value===l?null:l
    }
    function Lt(e){
      F.value&&(e.target?.closest(".td3-number--clickable")||(F.value=null))
    }
    const c=u;
    se(()=>c.game?.id,()=>{
      tt(),z.value="away",ne.value=!0,oe.value=!0
    }
    );
    const Be=I(!1);
    let K=null;
    se(()=>[c.highlightPlayerId,c.stats?.length],()=>{
      K&&(clearTimeout(K),K=null);
      const e=c.highlightPlayerId;
      if(e==null||!Number.isFinite(e)||e<=0){
        Be.value=!1;
        return
      }
      Be.value=!0,Q(()=>{
        document.querySelector(`[data-gd-highlight-pid="${e}"]`)?.scrollIntoView({
          block:"nearest",behavior:"smooth"
        }
        )
      }
      ),K=setTimeout(()=>{
        Be.value=!1,K=null
      }
      ,4500)
    }
    ,{
      immediate:!0
    }
    ),Ba(()=>{
      K&&(clearTimeout(K),K=null),window.removeEventListener("pointerdown",Lt,!0)
    }
    ),Ia(()=>{
      window.addEventListener("pointerdown",Lt,!0)
    }
    );
    const Pe=m(()=>{
      if(wt.value)return null;
      const e=c.game?.stadiumId;
      return e==null?null:he(`stadiums/${e}`)
    }
    ),lt=m(()=>{
      const e=c.game?.gameday;
      return e?Ea(e):""
    }
    ),rt=m(()=>{
      const e=c.game;
      return e?ie(e.gameday,e.gameTime,e.gameEndTime):""
    }
    ),M=m(()=>(c.game?.gameTag||"").trim()),Ht=m(()=>wl(M.value)),G=m(()=>c.decimalPlaces??2),Dt=m(()=>c.rateDisplayStyle??"leadingZero"),At=m(()=>c.showTrailingZeros??!1),Ie=m(()=>{
      if(c.showGameMetaStaff===!1)return[];
      const e=c.game,t=[],l=[];
      return e.umpireHp&&l.push(`主审 ${e.umpireHp}`),e.umpire1b&&l.push(`一审 ${e.umpire1b}`),e.umpire2b&&l.push(`二审 ${e.umpire2b}`),e.umpire3b&&l.push(`三审 ${e.umpire3b}`),l.length&&t.push(l.join(" · ")),e.recorders?.trim()&&t.push(`记录员 ${e.recorders.trim()}`),e.spectatorCount!=null&&e.spectatorCount>=0&&t.push(`观众 ${e.spectatorCount} 人`),t
    }
    ),Ct=m(()=>Ie.value.join(" · ")),Ga=m(()=>{
      const e=c.game,t=[];
      return Ct.value&&t.push("extra"),e?.venue?.trim()&&t.push("venue"),rt.value&&t.push("time"),lt.value&&t.push("date"),t
    }
    ),qa=m(()=>{
      const e=c.game;
      return e?!!(lt.value||rt.value||e.venue?.trim()||Ie.value.length>0):!1
    }
    );
    function ae(e,t){
      if(e===0||!Number.isFinite(e))return"0";
      let l=e.toFixed(t);
      return At.value||(l=l.replace(/\.?0+$/,"")),Dt.value==="dot"&&l.startsWith("0.")?"."+l.slice(2):l
    }
    const Xa=[{
      key:"pa",label:"PA",visible:!0
    }
    ,{
      key:"ab",label:"AB",visible:!0
    }
    ,{
      key:"r",label:"R",visible:!0
    }
    ,{
      key:"h",label:"H",visible:!0
    }
    ,{
      key:"singles",label:"1B",visible:!0
    }
    ,{
      key:"doubles",label:"2B",visible:!0
    }
    ,{
      key:"triples",label:"3B",visible:!0
    }
    ,{
      key:"hr",label:"HR",visible:!0
    }
    ,{
      key:"insideParkHr",label:"IPHR",visible:!0
    }
    ,{
      key:"gdp",label:"GDP",visible:!0
    }
    ,{
      key:"sh",label:"SH",visible:!0
    }
    ,{
      key:"sf",label:"SF",visible:!0
    }
    ,{
      key:"rbi",label:"RBI",visible:!0
    }
    ,{
      key:"bb",label:"BB",visible:!0
    }
    ,{
      key:"ibb",label:"IBB",visible:!0
    }
    ,{
      key:"hbp",label:"HBP",visible:!0
    }
    ,{
      key:"io",label:"IO",visible:!0
    }
    ,{
      key:"so",label:"SO",visible:!0
    }
    ,{
      key:"sb",label:"SB",visible:!0
    }
    ,{
      key:"cs",label:"CS",visible:!0
    }
    ,{
      key:"e",label:"E",visible:!0
    }
    ,{
      key:"avg",label:"AVG",visible:!0
    }
    ,{
      key:"obp",label:"OBP",visible:!0
    }
    ,{
      key:"slg",label:"SLG",visible:!0
    }
    ,{
      key:"ops",label:"OPS",visible:!0
    }
    ],Va=Tl,Re=m(()=>(c.batterFields?.length?c.batterFields:Xa).filter(e=>e.visible)),xe=m(()=>(c.pitcherFields?.length?c.pitcherFields:Va).filter(e=>e.visible)),st=m(()=>Re.value.map(e=>e.key).join("|")),Ot=m(()=>xe.value.map(e=>e.key).join("|")),ye=m(()=>`${G.value}-${Dt.value}-${At.value?"1":"0"}`);
    se(()=>[st.value,ye.value,S.value],()=>{
      S.value&&Q(()=>{
        ue(),requestAnimationFrame(()=>{
          requestAnimationFrame(()=>ue())
        }
        )
      }
      )
    }
    ,{
      flush:"post"
    }
    );
    const za={
      singles:44,doubles:48,triples:48,hr:44,insideParkHr:56,shSf:72,bbHp:76,avg:54,obp:54,slg:54,ops:54,ip:50,era:72,whip:84,pitchBbHp:72,pitchHr:44,pitchInsideParkHr:56,pickoffAttempts:64,np:52,pitchPa:52,pitchBf:52,pitchBb:52,pitchIbb:52,pitchHbp:48,svo:52
    };
    function Ua(e){
      const t=String(e??"").trim();
      if(!t)return Da;
      let l=0;
      for(let d=0;
      d<t.length;
      d++){
        const v=t.charCodeAt(d);
        l+=v<=127?9:13
      }
      return Math.min(Oi,Math.max(Da,Math.ceil(l+22)))
    }
    function fe(e){
      const t=Ua(e.label);
      let l=za[e.key];
      return l!=null&&G.value===3&&(["avg","obp","slg","ops"].includes(e.key)&&(l=Math.max(l,84)),e.key==="era"&&(l=Math.max(l,92))),l!=null?Math.max(t,l):t
    }
    function Ka(e){
      let t=0;
      for(const l of e)t+=fe(l);
      return t
    }
    function Mt(e){
      const t=Ka(e)+Mi;
      return Math.ceil(t+Wi)
    }
    const it=m(()=>Mt(Re.value)),nt=m(()=>Mt(xe.value)),ja=m(()=>{
      const e=it.value;
      if(!S.value)return{
        width:`${e}px`,marginLeft:"0",marginRight:"auto"
      };
      const t=ve.value;
      return{
        width:`${t>0?t:e}px`,marginLeft:"0",marginRight:"auto"
      }
      
    }
    ),Za=m(()=>{
      const e=it.value;
      if(!S.value)return{
        width:`${e}px`,marginLeft:"0",marginRight:"auto"
      };
      const t=be.value;
      return{
        width:`${t>0?t:e}px`,marginLeft:"0",marginRight:"auto"
      }
      
    }
    ),Ya=m(()=>{
      const e=nt.value;
      if(!S.value)return{
        width:`${e}px`,marginLeft:"0",marginRight:"auto"
      };
      const t=ve.value;
      return{
        width:`${t>0?t:e}px`,marginLeft:"0",marginRight:"auto"
      }
      
    }
    ),Ja=m(()=>{
      const e=nt.value;
      if(!S.value)return{
        width:`${e}px`,marginLeft:"0",marginRight:"auto"
      };
      const t=be.value;
      return{
        width:`${t>0?t:e}px`,marginLeft:"0",marginRight:"auto"
      }
      
    }
    ),Wt=m(()=>{
      const e=$i;
      if(S.value){
        const t=ve.value,l=be.value;
        if(t>0&&l>0)return 2*Math.max(t,l)+e;
        if(t>0)return 2*t+e;
        if(l>0)return 2*l+e
      }
      return Math.max(2*it.value+e,2*nt.value+e)
    }
    ),Qa=m(()=>({
      maxWidth:`${Wt.value}px`,width:"100%",marginLeft:"auto",marginRight:"auto"
    }
    )),T=m(()=>c.teams.find(e=>e.id===c.game.homeTeamId)?.name??`#${c.game.homeTeamId}`),N=m(()=>c.teams.find(e=>e.id===c.game.awayTeamId)?.name??`#${c.game.awayTeamId}`),Ee=m(()=>c.teams.find(e=>e.id===c.game.homeTeamId)),Le=m(()=>c.teams.find(e=>e.id===c.game.awayTeamId));
    function $t(e){
      if(e!=null){
        if(Array.isArray(e))return e;
        if(typeof e=="string")try{
          const t=JSON.parse(e);
          return Array.isArray(t)?t:void 0
        }
        catch{
          return
        }
        
      }
      
    }
    const Ft=m(()=>$t(c.game?.homeScoreByInning)),Gt=m(()=>$t(c.game?.awayScoreByInning));
    function qt(e,t){
      if(!t||e>t.length)return"/";
      const l=t[e-1];
      return l==null||l===""?"/":String(l)
    }
    function Xt(e){
      return qt(e,Gt.value)
    }
    function Vt(e){
      return qt(e,Ft.value)
    }
    const le=m(()=>Math.max(7,c.game?.totalInnings??7,Ft.value?.length??0,Gt.value?.length??0)),ot=m(()=>{
      const e=le.value;
      return Math.ceil(Fi+e*Gi+3*qi+Xi)
    }
    ),zt=m(()=>{
      const e=ot.value,t=Wt.value,l=e+Math.max(0,t-e)*zi,d=Math.max(0,Math.min(l,Ui,t)-Ki);
      return Math.ceil(Math.max(e,d))
    }
    ),Ut=m(()=>({
      maxWidth:`${S.value?zt.value:ot.value}px`,width:"100%"
    }
    )),el=m(()=>({
      maxWidth:`${S.value?Math.min(Vi,zt.value+Aa):Math.min(920,ot.value+Aa)}px`,width:"100%"
    }
    ));
    function Kt(e,t){
      const l=e.listOrder,d=t.listOrder,v=l!=null,y=d!=null;
      if(v&&y&&l!==d)return l-d;
      if(v!==y)return v?-1:1;
      const f=e.battingOrder,a=t.battingOrder,o=f!=null,x=a!=null;
      return o&&x&&f!==a?f-a:o!==x?o?-1:1:e.playerId-t.playerId
    }
    const ut=m(()=>[...c.stats.filter(e=>e.teamId===c.game.awayTeamId&&(!ke(e)||e.battingOrder!=null))].sort(Kt)),dt=m(()=>[...c.stats.filter(e=>e.teamId===c.game.homeTeamId&&(!ke(e)||e.battingOrder!=null))].sort(Kt));
    function jt(e){
      const hitTypes=sumHitTypes(e);
      return{
        _totals:!0,battingOrder:null,playerId:0,position:"",pa:e.reduce((t,l)=>t+(Number(l.pa)??Number(l.ab)??0),0),ab:e.reduce((t,l)=>t+(Number(l.ab)||0),0),r:e.reduce((t,l)=>t+(Number(l.r)||0),0),h:e.reduce((t,l)=>t+(Number(l.h)||0),0),singles:hitTypes.singles,doubles:hitTypes.doubles,triples:hitTypes.triples,hr:hitTypes.hr,insideParkHr:hitTypes.insideParkHr,rbi:e.reduce((t,l)=>t+(Number(l.rbi)||0),0),bbHp:e.reduce((t,l)=>t+(Number(l.bbHp)||0),0),sb:e.reduce((t,l)=>t+(Number(l.sb)||0),0),cs:e.reduce((t,l)=>t+(Number(l.cs)||0),0),shSf:e.reduce((t,l)=>t+(Number(l.sh)||0)+(Number(l.sf)||0),0),gdp:e.reduce((t,l)=>t+(Number(l.gdp)||0),0),sh:e.reduce((t,l)=>t+(Number(l.sh)||0),0),sf:e.reduce((t,l)=>t+(Number(l.sf)||0),0),bb:e.reduce((t,l)=>t+(Number(l.bb)||0),0),ibb:e.reduce((t,l)=>t+(Number(l.ibb)||0),0),hbp:e.reduce((t,l)=>t+(Number(l.hbp)||0),0),io:e.reduce((t,l)=>t+(Number(l.io)||0),0),so:e.reduce((t,l)=>t+(Number(l.so)||0),0),e:e.reduce((t,l)=>t+(Number(l.e)||0),0)
      }
      
    }
    const ct=m(()=>{
      const e=ut.value;
      return[...e,jt(e)]
    }
    ),mt=m(()=>{
      const e=dt.value;
      return[...e,jt(e)]
    }
    );
    // 勿命名为 Zt：顶部 getCurrentInstance 别名为 Zt；函数声明提升会遮蔽导入，
    // 压缩后若仍同名，Zt() 会变成无参汇总函数 → e 为 undefined → for...of 抛 TypeError，setup 崩溃。
    function buildExtraBaseSummary(e){
      const t=[],l={
        "2B":[],"3B":[],HR:[],IPHR:[]
      }
      ,d=["2B","3B","HR","IPHR"],v=(y,f)=>f>1?`${y}(${f})`:y;
      for(const y of e){
        if(y._totals)continue;
        const f=pm(y)?.name??`#${y.playerId}`,a=Number(y.doubles)||0,o=Number(y.triples)||0,x=Number(y.hr)||0,X=Number(y.insideParkHr)||0;
        a>0&&l["2B"].push(v(f,a)),o>0&&l["3B"].push(v(f,o)),x>0&&l.HR.push(v(f,x)),X>0&&l.IPHR.push(v(f,X))
      }
      for(const y of d){
        const f=l[y];
        f.length&&t.push({
          type:y,names:f.join(", ")
        }
        )
      }
      return t
    }
    const Yt=m(()=>buildExtraBaseSummary(ut.value)),Jt=m(()=>buildExtraBaseSummary(dt.value));
    function Qt(e){
      return c.stats.find(t=>t.teamId===e.teamId&&t.playerId===e.playerId&&!ke(t))
    }
    function ea(e){
      const t=Ra(e.reduce((w,kt)=>w+De(Number(kt.ip)||0),0));
      let l=0,d=0,v=0,y=0,f=0,a=0,pd=0,pdt=0,psh=0,psf=0,pio=0,pkoa=0,o=0,x=0,X=0,re=0,Z=0,We=0,me=0,$e=0,V=0,pe=0,_e=0,ha=0,va=0,ba=0,ga=0,ya=0,fa=0,pa=0,_a=0,ka=0,wa=0;
      for(const w of e){
        const kt=Qt(w);
        l+=abState(w).pitAb,d+=Number(kt?.e)||0,v+=Number(w.pitchR)||Number(w.earnedR)||0,y+=Number(w.er)||0,f+=Number(w.pitchH)||0,a+=Number(w.pitchBbHp)||0,pd+=Number(w.pitchDoubles)||0,pdt+=Number(w.pitchTriples)||0,psh+=Number(w.pitchSh)||0,psf+=Number(w.pitchSf)||0,pio+=Number(w.pitchIo)||0,pkoa+=Number(w.pickoffAttempts)||0,o+=Number(w.pitchSo)||0,x+=Number(w.pitchHr)||0,X+=Number(w.pitchInsideParkHr)||0,re+=Number(w.np)||0,Z+=Number(w.pitchPa)||0,We+=Number(w.pitchBf)||0,me+=Number(w.pitchBb)||0,$e+=Number(w.pitchIbb)||0,V+=Number(w.pitchHbp)||0,pe+=Number(w.wp)||0,_e+=Number(w.bk)||0,ha+=Number(w.go)||0,va+=Number(w.fo)||0,ba+=Number(w.gs)||0,ga+=Number(w.svo)||0,ya+=Number(w.cg)||0,fa+=Number(w.pg)||0,pa+=Number(w.w)||0,_a+=Number(w.l)||0,ka+=Number(w.sv)||0,wa+=Number(w.hld)||0
      }
      return{
        _totals:!0,playerId:0,position:"",ip:t,pitchR:v,er:y,pitchH:f,pitchDoubles:pd,pitchTriples:pdt,pitchSh:psh,pitchSf:psf,pitchIo:pio,pickoffAttempts:pkoa,pitchBbHp:a,pitchSo:o,pitchHr:x,pitchInsideParkHr:X,pitAb:l,pitE:d,np:re,pitchPa:Z,pitchBf:We,pitchBb:me,pitchIbb:$e,pitchHbp:V,wp:pe,bk:_e,go:ha,fo:va,gs:ba,w:pa,l:_a,sv:ka,svo:ga,hld:wa,cg:ya,pg:fa
      }
      
    }
    function ta(e){
      return[...e].sort((t,l)=>(t.listOrder??999999)-(l.listOrder??999999)||(t.pitcherOrder??99)-(l.pitcherOrder??99)||t.playerId-l.playerId)
    }
    const aa=m(()=>ta(c.stats.filter(e=>e.teamId===c.game.awayTeamId&&ke(e)))),la=m(()=>ta(c.stats.filter(e=>e.teamId===c.game.homeTeamId&&ke(e)))),ra=m(()=>{
      const e=aa.value;
      return[...e,ea(e)]
    }
    ),sa=m(()=>{
      const e=la.value;
      return[...e,ea(e)]
    }
    ),ht=m(()=>Number(c.liveWatchBatterPlayerId??0)>0||Number(c.liveWatchPitcherPlayerId??0)>0);
    function q(e,t){
      if(A(t))return`${e}__totals`;
      const l=t;
      return`${e}__${typeof l.id=="number"&&Number.isFinite(l.id)?String(l.id):`pid${
        Number(l.playerId)
      }
      `}`
    }
    function W(e){
      if(!ht.value)return!1;
      const t=c.game?.topBottom==="top";
      return e==="awayBatters"?Number(c.liveWatchBatterPlayerId??0)>0&&t===!0:e==="homeBatters"?Number(c.liveWatchBatterPlayerId??0)>0&&t===!1:e==="awayPitchers"?Number(c.liveWatchPitcherPlayerId??0)>0&&t===!1:e==="homePitchers"?Number(c.liveWatchPitcherPlayerId??0)>0&&t===!0:!1
    }
    function tl(e){
      if(!W(e))return null;
      if(e==="awayBatters"||e==="homeBatters"){
        const l=Number(c.liveWatchBatterPlayerId??0);
        return Number.isFinite(l)&&l>0?l:null
      }
      const t=Number(c.liveWatchPitcherPlayerId??0);
      return Number.isFinite(t)&&t>0?t:null
    }
    function He(e,t){
      const l=Number(t);
      return e.find(d=>!d._totals&&Number(d.playerId)===l)
    }
    const vt=m(()=>{
      if(!W("awayBatters"))return;
      const e=He(ut.value,Number(c.liveWatchBatterPlayerId));
      return e?q("awayBatters",e):void 0
    }
    ),bt=m(()=>{
      if(!W("homeBatters"))return;
      const e=He(dt.value,Number(c.liveWatchBatterPlayerId));
      return e?q("homeBatters",e):void 0
    }
    ),gt=m(()=>{
      if(!W("awayPitchers"))return;
      const e=He(aa.value,Number(c.liveWatchPitcherPlayerId));
      return e?q("awayPitchers",e):void 0
    }
    ),yt=m(()=>{
      if(!W("homePitchers"))return;
      const e=He(la.value,Number(c.liveWatchPitcherPlayerId));
      return e?q("homePitchers",e):void 0
    }
    );
    function al(e,t){
      if(!t)return;
      const l=(e==="awayBatters"?ct.value:e==="homeBatters"?mt.value:e==="awayPitchers"?ra.value:sa.value).find(d=>q(e,d)===t);
      if(!(!l||A(l)))return l
    }
    function ia(){
      if(!ht.value){
        Ue.value?.setCurrentRow?.(void 0),Ke.value?.setCurrentRow?.(void 0),je.value?.setCurrentRow?.(void 0),Ze.value?.setCurrentRow?.(void 0);
        return
      }
      const e=(t,l,d)=>{
        if(!W(t)){
          l.value?.setCurrentRow?.(void 0);
          return
        }
        l.value?.setCurrentRow?.(al(t,d))
      };
      e("awayBatters",Ue,vt.value),e("homeBatters",Ke,bt.value),e("awayPitchers",je,gt.value),e("homePitchers",Ze,yt.value)
    }
    se(()=>[ht.value,c.game?.topBottom,c.liveWatchBatterPlayerId,c.liveWatchPitcherPlayerId,c.stats,vt.value,bt.value,gt.value,yt.value],()=>{
      Q(()=>ia())
    }
    ,{
      flush:"post",immediate:!0
    }
    );
    // H33：playersMap 复合键（teamId:playerId）优先、单键兜底——背号/信息严格按队（键约定见 utils/teamPlayersMap.js）
    function pm(e){
      const t=e&&e.teamId!=null?c.playersMap[e.teamId+":"+e.playerId]:void 0;
      return t??(e?c.playersMap[e.playerId]:void 0)
    }
    function ll(e){
      const t=c.playersMap[e];
      return t?.name||t?.shortName||`#${e}`
    }
    // 号码严格走复合键（单键非「按队映射」，不参与号码回退；口径：按队映射优先→行内快照）
    function j(e){
      const t=e&&e.teamId!=null?c.playersMap[e.teamId+":"+e.playerId]:void 0;
      const l=t?.number,n=l!=null&&l!==""?l:e.number;
      return n!=null&&n!==""?xa(n)||n:""
    }
    function na(e){
      const t=e.throwHand;
      if(t==="L"||t==="R"||t==="B")return t;
      const l=pm(e),d=l?.throwHand??l?.hand;
      return d==="L"||d==="R"||d==="B"?d:""
    }
    function oa(e){
      const t=Number(e?.ab)||0,l=Number(e?.h)||0;
      return t<=0?"0":ae(l/t,G.value)
    }
    function ft(e){
      return(Number(e?.hr)||0)+(Number(e?.insideParkHr)||0)
    }
    function ua(e){
      const t=e;
      if(t._totals)return ce(Number(t.shSf)||0);
      const l=e;
      return ce((Number(l.sh)||0)+(Number(l.sf)||0))
    }
    function sl(e){
      const t=Number(e?.h)||0,l=Number(e?.doubles)||0,d=Number(e?.triples)||0,v=ft(e);
      return Math.max(0,t-l-d-v)+l*2+d*3+v*4
    }
    function pt(e){
      const t=Number(e?.pa)||0,l=Number(e?.h)||0,d=Number(e?.bbHp)||0;
      return t<=0?"0":ae((l+d)/t,G.value)
    }
    function _t(e){
      const t=Number(e?.ab)||0;
      return t<=0?"0":ae(sl(e)/t,G.value)
    }
    function da(e){
      const t=Number(pt(e)),l=Number(_t(e));
      return!Number.isFinite(t)||!Number.isFinite(l)?"0":ae(t+l,G.value)
    }
    function il(e){
      const t=Number(e?.er)||0,l=Number(e?.ip)||0;
      if(l<=0)return"0";
      const d=De(l);
      return d<=0?"0":ae(t*9/(d/3),G.value)
    }
    function nl(e){
      const t=Number(e?.pitchH)||0,l=(e?.pitchBb??null)!=null?Number(e?.pitchBb)||0:Number(e?.pitchBbHp)||0,d=Number(e?.ip)||0;
      if(d<=0)return"0";
      const v=De(d);
      return v<=0?"0":ae((t+l)/(v/3),G.value)
    }
    function De(e){
      if(!Number.isFinite(e)||e<=0)return 0;
      const t=Math.round((e-Math.floor(e))*10);
      return t===0||t===1||t===2?yl(e):Math.max(0,Math.round(e*3))
    }
    function ol(e){
      const t=De(e);
      return t<=0?"0":Ra(t).toFixed(1).replace(/\.0$/,"")
    }
    function A(e){
      return!!e?._totals
    }
    function $(e,t){
      const l=e?.[t];
      return typeof l=="number"?l:Number(l)||0
    }
    function Ae(e){
      const t=$(e,"playerId");
      return{
        pid:t,name:ll(t)
      }
      
    }
    function Ce(e){
      return Be.value&&c.highlightPlayerId===e
    }
    function C(e,t,l="int"){
      const d=$(e,t);
      return t==="ip"?ol(d):ce(d,l)
    }
    function ce(e,t="int"){
      return Number.isFinite(e)?t==="decimal"?ae(e,G.value):String(Math.round(e)):"0"
    }
    function ca(e,t){
      if(t==="ip")return C(e,"ip","decimal");
      if(t==="pitchR")return ce($(e,"pitchR")||$(e,"earnedR"));
      if(t==="era")return il(e);
      if(t==="whip")return nl(e);
      if(t==="pitAb")return A(e)?C(e,"pitAb"):ce(abState(e).pitAb);
      if(t==="pitE"){
        if(A(e))return C(e,"pitE");
        const l=Qt(e);
        return ce(Number(l?.e)||0)
      }
      return C(e,t)
    }
    function E(e,t){
      return e?.[t]
    }
    function ma(e){
      return e._totals?"totals":`p-${$(e,"playerId")}`
    }
    function Oe(e,t){
      if(F.value=null,t._totals)return;
      const l=ma(t),d=tl(e);
      if(d!=null&&$(t,"playerId")===d){
        de.value={
          ...de.value,[e]:l
        }
        ,Q(()=>ia());
        return
      }
      const v=de.value[e];
      de.value={
        ...de.value,[e]:v===l?null:l
      }
      
    }
    function Me(e,{
      row:t
    }
    ){
      const l=[];
      return t._totals&&l.push("row-totals"),(e==="awayBatters"||e==="homeBatters")&&!t._totals&&t.battingOrder==null&&l.push("row-sub"),de.value[e]===ma(t)&&l.push("row-selected"),l.filter(Boolean).join(" ")
    }
    return(e,t)=>{
      const l=dl,d=vl,v=hl("router-link"),y=cl,f=ml;
      return u.game?(r(),i(b,{
        key:0
      }
      ,[S.value?(r(),i("div",Sl,[s("div",Bl,[s("div",Pl,[u.eventName||M.value?(r(),i("div",Il,[u.eventName?(r(),i("span",Rl,n(u.eventName),1)):_("",!0),M.value?(r(),i("span",{
        key:1,class:"game-tag-badge",title:M.value
      }
      ,[Ht.value?(r(),B(l,{
        key:0,class:"game-tag-icon"
      }
      ,{
        default:h(()=>[k(g(Pa))]),_:1
      }
      )):_("",!0),s("span",El,n(M.value),1)],8,xl)):_("",!0)])):_("",!0),u.game.gameNumber!=null?(r(),i("div",Ll,"Game "+n(u.game.gameNumber),1)):_("",!0),!u.eventName&&u.game.gameNumber==null&&!M.value?(r(),i("div",Hl,"比赛")):_("",!0)])]),s("div",Dl,[s("div",Al,[u.game.awayTeamId?(r(),i("div",Cl,[k(v,{
        to:U(u.game.awayTeamId),class:"header-team-link"
      }
      ,{
        default:h(()=>[s("div",Ol,[s("div",Ml,[s("img",{
          src:g(J)(Le.value?.logo)||g(O),alt:N.value,class:"header-team-logo",onError:t[0]||(t[0]=(...a)=>g(R)&&g(R)(...a))
        }
        ,null,40,Wl)]),k(d,{
          content:N.value,placement:"top","show-after":250,disabled:!D(N.value)
        }
        ,{
          default:h(()=>[s("span",$l,n(N.value),1)]),_:1
        }
        ,8,["content","disabled"])])]),_:1
      }
      ,8,["to"]),s("span",Fl,n(u.game.awayScore??0),1)])):(r(),i("div",Gl,[s("div",ql,[s("div",Xl,[s("img",{
        src:g(J)(Le.value?.logo)||g(O),alt:N.value,class:"header-team-logo",onError:t[1]||(t[1]=(...a)=>g(R)&&g(R)(...a))
      }
      ,null,40,Vl)]),k(d,{
        content:N.value,placement:"top","show-after":250,disabled:!D(N.value)
      }
      ,{
        default:h(()=>[s("span",zl,n(N.value),1)]),_:1
      }
      ,8,["content","disabled"])]),s("span",Ul,n(u.game.awayScore??0),1)]))]),s("div",{
        class:"gd-flank-center",style:Y(el.value)
      }
      ,[s("div",Kl,[t[20]||(t[20]=s("h3",{
        class:"box-section-title"
      }
      ,"BOX SCORE",-1)),s("div",{
        class:"line-score-scroll",style:Y(Ut.value)
      }
      ,[s("table",jl,[s("thead",null,[s("tr",null,[t[16]||(t[16]=s("th",{
        class:"ls-team"
      }
      ,null,-1)),(r(!0),i(b,null,P(le.value,a=>(r(),i("th",{
        key:a,class:"ls-inning"
      }
      ,n(a),1))),128)),t[17]||(t[17]=s("th",{
        class:"ls-total"
      }
      ,"R",-1)),t[18]||(t[18]=s("th",{
        class:"ls-total"
      }
      ,"H",-1)),t[19]||(t[19]=s("th",{
        class:"ls-total"
      }
      ,"E",-1))])]),s("tbody",null,[s("tr",null,[s("td",Zl,[u.game.awayTeamId?(r(),B(d,{
        key:0,content:N.value,placement:"top","show-after":250,disabled:!D(N.value)
      }
      ,{
        default:h(()=>[k(v,{
          to:U(u.game.awayTeamId),class:"ls-team-link portal-entity-link portal-entity-link--team"
        }
        ,{
          default:h(()=>[p(n(N.value),1)]),_:1
        }
        ,8,["to"])]),_:1
      }
      ,8,["content","disabled"])):(r(),i(b,{
        key:1
      }
      ,[p(n(N.value),1)],64))]),(r(!0),i(b,null,P(le.value,a=>(r(),i("td",{
        key:"a"+a,class:"ls-cell"
      }
      ,n(Xt(a)),1))),128)),s("td",Yl,n(u.game.awayScore??0),1),s("td",Jl,n(u.game.awayH??0),1),s("td",Ql,n(u.game.awayE??0),1)]),s("tr",null,[s("td",er,[u.game.homeTeamId?(r(),B(d,{
        key:0,content:T.value,placement:"top","show-after":250,disabled:!D(T.value)
      }
      ,{
        default:h(()=>[k(v,{
          to:U(u.game.homeTeamId),class:"ls-team-link portal-entity-link portal-entity-link--team"
        }
        ,{
          default:h(()=>[p(n(T.value),1)]),_:1
        }
        ,8,["to"])]),_:1
      }
      ,8,["content","disabled"])):(r(),i(b,{
        key:1
      }
      ,[p(n(T.value),1)],64))]),(r(!0),i(b,null,P(le.value,a=>(r(),i("td",{
        key:"h"+a,class:"ls-cell"
      }
      ,n(Vt(a)),1))),128)),s("td",tr,n(u.game.homeScore??0),1),s("td",ar,n(u.game.homeH??0),1),s("td",lr,n(u.game.homeE??0),1)])])])],4)])],4),s("div",rr,[u.game.homeTeamId?(r(),i("div",sr,[s("span",ir,n(u.game.homeScore??0),1),k(v,{
        to:U(u.game.homeTeamId),class:"header-team-link"
      }
      ,{
        default:h(()=>[s("div",nr,[s("div",or,[s("img",{
          src:g(J)(Ee.value?.logo)||g(O),alt:T.value,class:"header-team-logo",onError:t[2]||(t[2]=(...a)=>g(R)&&g(R)(...a))
        }
        ,null,40,ur)]),k(d,{
          content:T.value,placement:"top","show-after":250,disabled:!D(T.value)
        }
        ,{
          default:h(()=>[s("span",dr,n(T.value),1)]),_:1
        }
        ,8,["content","disabled"])])]),_:1
      }
      ,8,["to"])])):(r(),i("div",cr,[s("span",mr,n(u.game.homeScore??0),1),s("div",hr,[s("div",vr,[s("img",{
        src:g(J)(Ee.value?.logo)||g(O),alt:T.value,class:"header-team-logo",onError:t[3]||(t[3]=(...a)=>g(R)&&g(R)(...a))
      }
      ,null,40,br)]),k(d,{
        content:T.value,placement:"top","show-after":250,disabled:!D(T.value)
      }
      ,{
        default:h(()=>[s("span",gr,n(T.value),1)]),_:1
      }
      ,8,["content","disabled"])])]))])]),u.game.isSpecialResult||u.game.showRemarkInCard?(r(),i("div",yr,[u.game.isSpecialResult?(r(),i("span",fr,"特殊情况")):_("",!0),u.game.showRemarkInCard&&u.game.remark?(r(),i("span",pr,n(u.game.remark),1)):_("",!0)])):_("",!0)])):(r(),i(b,{
        key:1
      }
      ,[s("div",_r,[s("div",kr,[s("div",wr,[u.game.awayTeamId?(r(),i("div",Tr,[k(v,{
        to:U(u.game.awayTeamId),class:"header-team-link"
      }
      ,{
        default:h(()=>[s("div",Nr,[s("div",Sr,[s("img",{
          src:g(J)(Le.value?.logo)||g(O),alt:N.value,class:"header-team-logo",onError:t[4]||(t[4]=(...a)=>g(R)&&g(R)(...a))
        }
        ,null,40,Br)]),k(d,{
          content:N.value,placement:"top","show-after":250,disabled:!D(N.value)
        }
        ,{
          default:h(()=>[s("span",Pr,n(N.value),1)]),_:1
        }
        ,8,["content","disabled"])])]),_:1
      }
      ,8,["to"]),s("span",Ir,n(u.game.awayScore??0),1)])):(r(),i("div",Rr,[s("div",xr,[s("div",Er,[s("img",{
        src:g(J)(Le.value?.logo)||g(O),alt:N.value,class:"header-team-logo",onError:t[5]||(t[5]=(...a)=>g(R)&&g(R)(...a))
      }
      ,null,40,Lr)]),k(d,{
        content:N.value,placement:"top","show-after":250,disabled:!D(N.value)
      }
      ,{
        default:h(()=>[s("span",Hr,n(N.value),1)]),_:1
      }
      ,8,["content","disabled"])]),s("span",Dr,n(u.game.awayScore??0),1)]))]),s("div",Ar,[s("div",Cr,[u.eventName?(r(),i("div",Or,n(u.eventName),1)):_("",!0),u.game.gameNumber!=null?(r(),i("div",Mr,"Game "+n(u.game.gameNumber),1)):_("",!0),M.value?(r(),i("div",{
        key:2,class:"game-tag-badge game-tag-badge--mobile",title:M.value
      }
      ,[Ht.value?(r(),B(l,{
        key:0,class:"game-tag-icon"
      }
      ,{
        default:h(()=>[k(g(Pa))]),_:1
      }
      )):_("",!0),s("span",$r,n(M.value),1)],8,Wr)):_("",!0),!u.eventName&&u.game.gameNumber==null&&!M.value?(r(),i("div",Fr,"比赛")):_("",!0)]),u.game.gameday?(r(),i("div",Gr,n(g(Ea)(u.game.gameday)),1)):_("",!0),u.game.gameTime||u.game.gameEndTime?(r(),i("div",qr,n(ie(u.game.gameday,u.game.gameTime,u.game.gameEndTime)),1)):_("",!0),u.game.venue?(r(),i("div",Xr,[Pe.value?(r(),B(v,{
        key:0,to:Pe.value,class:"gd-stadium-link portal-entity-link"
      }
      ,{
        default:h(()=>[p(n(u.game.venue),1)]),_:1
      }
      ,8,["to"])):(r(),i("span",Vr,n(u.game.venue),1))])):_("",!0)]),s("div",zr,[u.game.homeTeamId?(r(),i("div",Ur,[s("span",Kr,n(u.game.homeScore??0),1),k(v,{
        to:U(u.game.homeTeamId),class:"header-team-link"
      }
      ,{
        default:h(()=>[s("div",jr,[s("div",Zr,[s("img",{
          src:g(J)(Ee.value?.logo)||g(O),alt:T.value,class:"header-team-logo",onError:t[6]||(t[6]=(...a)=>g(R)&&g(R)(...a))
        }
        ,null,40,Yr)]),k(d,{
          content:T.value,placement:"top","show-after":250,disabled:!D(T.value)
        }
        ,{
          default:h(()=>[s("span",Jr,n(T.value),1)]),_:1
        }
        ,8,["content","disabled"])])]),_:1
      }
      ,8,["to"])])):(r(),i("div",Qr,[s("span",es,n(u.game.homeScore??0),1),s("div",ts,[s("div",as,[s("img",{
        src:g(J)(Ee.value?.logo)||g(O),alt:T.value,class:"header-team-logo",onError:t[7]||(t[7]=(...a)=>g(R)&&g(R)(...a))
      }
      ,null,40,ls)]),k(d,{
        content:T.value,placement:"top","show-after":250,disabled:!D(T.value)
      }
      ,{
        default:h(()=>[s("span",rs,n(T.value),1)]),_:1
      }
      ,8,["content","disabled"])])]))])])]),s("div",ss,[t[25]||(t[25]=s("h3",{
        class:"box-section-title"
      }
      ,"BOX SCORE",-1)),s("div",{
        class:"line-score-scroll",style:Y(Ut.value)
      }
      ,[s("table",is,[s("thead",null,[s("tr",null,[t[21]||(t[21]=s("th",{
        class:"ls-team"
      }
      ,null,-1)),(r(!0),i(b,null,P(le.value,a=>(r(),i("th",{
        key:a,class:"ls-inning"
      }
      ,n(a),1))),128)),t[22]||(t[22]=s("th",{
        class:"ls-total"
      }
      ,"R",-1)),t[23]||(t[23]=s("th",{
        class:"ls-total"
      }
      ,"H",-1)),t[24]||(t[24]=s("th",{
        class:"ls-total"
      }
      ,"E",-1))])]),s("tbody",null,[s("tr",null,[s("td",ns,[u.game.awayTeamId?(r(),B(d,{
        key:0,content:N.value,placement:"top","show-after":250,disabled:!D(N.value)
      }
      ,{
        default:h(()=>[k(v,{
          to:U(u.game.awayTeamId),class:"ls-team-link portal-entity-link portal-entity-link--team"
        }
        ,{
          default:h(()=>[p(n(N.value),1)]),_:1
        }
        ,8,["to"])]),_:1
      }
      ,8,["content","disabled"])):(r(),i(b,{
        key:1
      }
      ,[p(n(N.value),1)],64))]),(r(!0),i(b,null,P(le.value,a=>(r(),i("td",{
        key:"a"+a,class:"ls-cell"
      }
      ,n(Xt(a)),1))),128)),s("td",os,n(u.game.awayScore??0),1),s("td",us,n(u.game.awayH??0),1),s("td",ds,n(u.game.awayE??0),1)]),s("tr",null,[s("td",cs,[u.game.homeTeamId?(r(),B(d,{
        key:0,content:T.value,placement:"top","show-after":250,disabled:!D(T.value)
      }
      ,{
        default:h(()=>[k(v,{
          to:U(u.game.homeTeamId),class:"ls-team-link portal-entity-link portal-entity-link--team"
        }
        ,{
          default:h(()=>[p(n(T.value),1)]),_:1
        }
        ,8,["to"])]),_:1
      }
      ,8,["content","disabled"])):(r(),i(b,{
        key:1
      }
      ,[p(n(T.value),1)],64))]),(r(!0),i(b,null,P(le.value,a=>(r(),i("td",{
        key:"h"+a,class:"ls-cell"
      }
      ,n(Vt(a)),1))),128)),s("td",ms,n(u.game.homeScore??0),1),s("td",hs,n(u.game.homeH??0),1),s("td",vs,n(u.game.homeE??0),1)])])])],4)]),u.game.isSpecialResult||u.game.showRemarkInCard?(r(),i("div",bs,[u.game.isSpecialResult?(r(),i("span",gs,"特殊情况")):_("",!0),u.game.showRemarkInCard&&u.game.remark?(r(),i("span",ys,n(u.game.remark),1)):_("",!0)])):_("",!0),u.game.isSpecialResult?_("",!0):(r(),i("div",fs,[s("button",{
        type:"button",class:L(["gd-mobile-team-tab",{
          "is-active":g(z)==="away"
        }
        ]),role:"tab","aria-selected":g(z)==="away",onClick:t[8]||(t[8]=a=>xt("away"))
      }
      ,[s("span",_s,n(N.value||"客队"),1)],10,ps),s("button",{
        type:"button",class:L(["gd-mobile-team-tab gd-mobile-team-tab--home",{
          "is-active":g(z)==="home"
        }
        ]),role:"tab","aria-selected":g(z)==="home",onClick:t[9]||(t[9]=a=>xt("home"))
      }
      ,[s("span",ws,n(T.value||"主队"),1)],10,ks)]))],64)),c.game?.isSpecialResult?_("",!0):(r(),i("div",{class:"gd-box-view-tabs"},[s("button",{type:"button",class:L(["gd-box-view-tab",{"is-active":boxView.value==="batting"}]),onClick:()=>boxView.value="batting"},n(tabLabel("gameDetail.batting")),3),s("button",{type:"button",class:L(["gd-box-view-tab",{"is-active":boxView.value==="fielding"}]),onClick:()=>boxView.value="fielding"},n(tabLabel("gameDetail.fielding")),3)])),c.game?.isSpecialResult||boxView.value!=="batting"?_("",!0):(r(),i("div",Ts,[s("div",Ns,[g(Tt)?(r(),i("div",{
        key:0,ref_key:"awayBattersScrollRoot",ref:ee,class:L(["detail-table-block detail-table-block--batters",{
          "gd-mobile-team-panel--hidden":St.value
        }
        ])
      }
      ,[s("div",{
        class:"gd-detail-table-stack",style:Y(ja.value)
      }
      ,[(r(),B(f,{
        ref_key:"awayBattersTableRef",ref:Ue,key:`away-batters-${st.value}-${ye.value}`,data:ct.value,fit:!0,size:"small","highlight-current-row":W("awayBatters"),"row-key":a=>q("awayBatters",a),"current-row-key":vt.value,class:"box-table box-table-batters box-table-away","row-class-name":a=>Me("awayBatters",a),"max-height":$a.value,onRowClick:t[10]||(t[10]=a=>Oe("awayBatters",a))
      }
      ,{
        default:h(()=>[k(y,{
          "class-name":"gd-box-queue-header",label:`${N.value} ${qe("gameDetail.batters")}`,width:"155",fixed:"left"
        }
        ,{
          default:h(({
            row:a
          }
          )=>[A(a)?(r(),i("div",Ss,qe("gameDetail.totals"))):(r(),i("div",Bs,[s("span",{
            class:L(E(a,"battingOrder")!=null?"td1":"td1-empty")
          }
          ,n(E(a,"battingOrder")!=null?String(E(a,"battingOrder")):"-"),3),s("span",Ps,[(r(!0),i(b,null,P([Ae(a)],o=>(r(),B(d,{
            key:o.pid,content:o.name,placement:"top",trigger:"manual",visible:F.value===ge("awayBatters",a)
          }
          ,{
            default:h(()=>[k(v,{
              to:Ne(o.pid),class:"detail-link portal-entity-link","data-gd-highlight-pid":o.pid
            }
            ,{
              default:h(()=>[Ce(o.pid)?(r(),i("mark",Is,n(o.name),1)):(r(),i(b,{
                key:1
              }
              ,[p(n(o.name),1)],64))]),_:2
            }
            ,1032,["to","data-gd-highlight-pid"])]),_:2
          }
          ,1032,["content","visible"]))),128))]),s("span",Rs,[j(a)?(r(),i("span",{
            key:0,class:"td3-number td3-number--clickable",onClick:Fe(o=>Se("awayBatters",a),["stop"])
          }
          ,"#"+n(j(a)),9,xs)):(r(),i("span",Es,"-"))])]))]),_:1
        }
        ,8,["label"]),(r(!0),i(b,null,P(Re.value,a=>(r(),B(y,{
          key:a.key,label:a.label,"min-width":gdWidth(a.key,fe(a)),align:"center"
        }
        ,{
          header:h(()=>[H("batter",a.key)?(r(),B(d,{
            key:0,content:H("batter",a.key),placement:"top"
          }
          ,{
            default:h(()=>[gdHeaderNode(a)]),_:2
          }
          ,1032,["content"])):gdHeaderNode(a)]),default:h(({
            row:o
          }
          )=>[a.key==="pa"?(r(),i(b,{
            key:0
          }
          ,[p(n(A(o)?C(o,"pa"):$(o,"pa")||$(o,"ab")),1)],64)):a.key==="singles"?(r(),i(b,{
            key:9
          }
          ,[p(n(A(o)?C(o,"singles"):ce(resolveSingles(o))),1)],64)):a.key==="shSf"?(r(),i(b,{
            key:2
          }
          ,[p(n(ua(o)),1)],64)):a.key==="cs"?(r(),i(b,{
            key:3
          }
          ,[p(n(C(o,"cs")),1)],64)):a.key==="avg"?(r(),i(b,{
            key:4
          }
          ,[p(n(oa(o)),1)],64)):a.key==="obp"?(r(),i(b,{
            key:5
          }
          ,[p(n(pt(o)),1)],64)):a.key==="slg"?(r(),i(b,{
            key:6
          }
          ,[p(n(_t(o)),1)],64)):a.key==="ops"?(r(),i(b,{
            key:7
          }
          ,[p(n(da(o)),1)],64)):(r(),i(b,{
            key:8
          }
          ,[p(n(C(o,a.key)),1)],64))]),_:2
        }
        ,1032,["label","min-width"]))),128))]),_:1
      }
      ,8,["data","highlight-current-row","row-key","current-row-key","row-class-name","max-height"])),Yt.value.length?(r(),i("div",As,[S.value?(r(),i("div",Os,"BATTING")):(r(),i("button",{
        key:0,type:"button",class:"batting-highlights-head","aria-expanded":ne.value,"aria-controls":"batting-highlights-away",onClick:t[11]||(t[11]=a=>ne.value=!ne.value)
      }
      ,[t[26]||(t[26]=s("span",{
        class:"batting-title"
      }
      ,"BATTING",-1)),k(l,{
        class:L(["batting-highlights-chevron",{
          "is-open":ne.value
        }
        ])
      }
      ,{
        default:h(()=>[k(g(Ta))]),_:1
      }
      ,8,["class"])],8,Cs)),Sa(s("div",Ms,[(r(!0),i(b,null,P(Yt.value,a=>(r(),i("div",{
        key:a.type,class:"batting-line"
      }
      ,[s("span",Ws,n(a.type),1),t[27]||(t[27]=s("span",{
        class:"batting-line-sep"
      }
      ,"：",-1)),s("span",$s,n(a.names),1)]))),128))],512),[[Na,S.value||ne.value]])])):_("",!0)],4)],2)):_("",!0),g(Nt)?(r(),i("div",{
        key:1,ref_key:"homeBattersScrollRoot",ref:te,class:L(["detail-table-block detail-table-block--batters",{
          "gd-mobile-team-panel--hidden":Bt.value
        }
        ])
      }
      ,[s("div",{
        class:"gd-detail-table-stack",style:Y(Za.value)
      }
      ,[(r(),B(f,{
        ref_key:"homeBattersTableRef",ref:Ke,key:`home-batters-${st.value}-${ye.value}`,data:mt.value,fit:!0,size:"small","highlight-current-row":W("homeBatters"),"row-key":a=>q("homeBatters",a),"current-row-key":bt.value,class:"box-table box-table-batters box-table-home","row-class-name":a=>Me("homeBatters",a),"max-height":Fa.value,onRowClick:t[12]||(t[12]=a=>Oe("homeBatters",a))
      }
      ,{
        default:h(()=>[k(y,{
          "class-name":"gd-box-queue-header",label:`${T.value} ${qe("gameDetail.batters")}`,width:"155",fixed:"left"
        }
        ,{
          default:h(({
            row:a
          }
          )=>[A(a)?(r(),i("div",Fs,qe("gameDetail.totals"))):(r(),i("div",Gs,[s("span",{
            class:L(E(a,"battingOrder")!=null?"td1":"td1-empty")
          }
          ,n(E(a,"battingOrder")!=null?String(E(a,"battingOrder")):"-"),3),s("span",qs,[(r(!0),i(b,null,P([Ae(a)],o=>(r(),B(d,{
            key:o.pid,content:o.name,placement:"top",trigger:"manual",visible:F.value===ge("homeBatters",a)
          }
          ,{
            default:h(()=>[k(v,{
              to:Ne(o.pid),class:"detail-link portal-entity-link","data-gd-highlight-pid":o.pid
            }
            ,{
              default:h(()=>[Ce(o.pid)?(r(),i("mark",Xs,n(o.name),1)):(r(),i(b,{
                key:1
              }
              ,[p(n(o.name),1)],64))]),_:2
            }
            ,1032,["to","data-gd-highlight-pid"])]),_:2
          }
          ,1032,["content","visible"]))),128))]),s("span",Vs,[j(a)?(r(),i("span",{
            key:0,class:"td3-number td3-number--clickable",onClick:Fe(o=>Se("homeBatters",a),["stop"])
          }
          ,"#"+n(j(a)),9,zs)):(r(),i("span",Us,"-"))])]))]),_:1
        }
        ,8,["label"]),(r(!0),i(b,null,P(Re.value,a=>(r(),B(y,{
          key:a.key,label:a.label,"min-width":gdWidth(a.key,fe(a)),align:"center"
        }
        ,{
          header:h(()=>[H("batter",a.key)?(r(),B(d,{
            key:0,content:H("batter",a.key),placement:"top"
          }
          ,{
            default:h(()=>[gdHeaderNode(a)]),_:2
          }
          ,1032,["content"])):gdHeaderNode(a)]),default:h(({
            row:o
          }
          )=>[a.key==="pa"?(r(),i(b,{
            key:0
          }
          ,[p(n(A(o)?C(o,"pa"):$(o,"pa")||$(o,"ab")),1)],64)):a.key==="singles"?(r(),i(b,{
            key:9
          }
          ,[p(n(A(o)?C(o,"singles"):ce(resolveSingles(o))),1)],64)):a.key==="shSf"?(r(),i(b,{
            key:2
          }
          ,[p(n(ua(o)),1)],64)):a.key==="cs"?(r(),i(b,{
            key:3
          }
          ,[p(n(C(o,"cs")),1)],64)):a.key==="avg"?(r(),i(b,{
            key:4
          }
          ,[p(n(oa(o)),1)],64)):a.key==="obp"?(r(),i(b,{
            key:5
          }
          ,[p(n(pt(o)),1)],64)):a.key==="slg"?(r(),i(b,{
            key:6
          }
          ,[p(n(_t(o)),1)],64)):a.key==="ops"?(r(),i(b,{
            key:7
          }
          ,[p(n(da(o)),1)],64)):(r(),i(b,{
            key:8
          }
          ,[p(n(C(o,a.key)),1)],64))]),_:2
        }
        ,1032,["label","min-width"]))),128))]),_:1
      }
      ,8,["data","highlight-current-row","row-key","current-row-key","row-class-name","max-height"])),Jt.value.length?(r(),i("div",Ys,[S.value?(r(),i("div",Qs,"BATTING")):(r(),i("button",{
        key:0,type:"button",class:"batting-highlights-head","aria-expanded":oe.value,"aria-controls":"batting-highlights-home",onClick:t[13]||(t[13]=a=>oe.value=!oe.value)
      }
      ,[t[28]||(t[28]=s("span",{
        class:"batting-title"
      }
      ,"BATTING",-1)),k(l,{
        class:L(["batting-highlights-chevron",{
          "is-open":oe.value
        }
        ])
      }
      ,{
        default:h(()=>[k(g(Ta))]),_:1
      }
      ,8,["class"])],8,Js)),Sa(s("div",ei,[(r(!0),i(b,null,P(Jt.value,a=>(r(),i("div",{
        key:a.type,class:"batting-line"
      }
      ,[s("span",ti,n(a.type),1),t[29]||(t[29]=s("span",{
        class:"batting-line-sep"
      }
      ,"：",-1)),s("span",ai,n(a.names),1)]))),128))],512),[[Na,S.value||oe.value]])])):_("",!0)],4)],2)):_("",!0)])])),c.game?.isSpecialResult||boxView.value!=="fielding"?_("",!0):(r(),i("div",{class:"gd-fielding-block"},[k(GameDetailFieldingTable,{stats:c.stats,"team-id":c.game.awayTeamId,"team-name":N.value,"players-map":c.playersMap,fields:c.fieldingFields,side:"away"},null,8,["stats","team-id","team-name","players-map","fields"]),k(GameDetailFieldingTable,{stats:c.stats,"team-id":c.game.homeTeamId,"team-name":T.value,"players-map":c.playersMap,fields:c.fieldingFields,side:"home"},null,8,["stats","team-id","team-name","players-map","fields"])])),c.game?.isSpecialResult?_("",!0):(r(),i("div",{key:3,class:"box-section gd-pitchers-section"},[s("div",ri,[g(Tt)?(r(),i("div",{
        key:0,ref_key:"awayPitchersScrollRoot",ref:Ve,class:L(["detail-table-block","detail-table-block--pitchers",{
          "gd-mobile-team-panel--hidden":St.value
        }
        ])
      }
      ,[s("div",{
        class:"gd-detail-table-stack",style:Y(Ya.value)
      }
      ,[(r(),B(f,{
        ref_key:"awayPitchersTableRef",ref:je,key:`away-pitchers-${Ot.value}-${ye.value}`,data:ra.value,fit:!0,size:"small","highlight-current-row":W("awayPitchers"),"row-key":a=>q("awayPitchers",a),"current-row-key":gt.value,class:"box-table box-table-pitchers box-table-away","row-class-name":a=>Me("awayPitchers",a),"max-height":"400",onRowClick:t[14]||(t[14]=a=>Oe("awayPitchers",a))
      }
      ,{
        default:h(()=>[k(y,{
          "class-name":"gd-box-queue-header",label:`${N.value} ${qe("gameDetail.pitchers")}`,width:"155",fixed:"left"
        }
        ,{
          default:h(({
            row:a,$index:Yi
          }
          )=>[A(a)?(r(),i("div",si,qe("gameDetail.totals"))):(r(),i("div",ii,[s("span",{
            class:"td1"
          }
          ,n(String(Yi+1)),3),s("span",ni,[(r(!0),i(b,null,P([Ae(a)],o=>(r(),B(d,{
            key:o.pid,content:o.name,placement:"top",trigger:"manual",visible:F.value===ge("awayPitchers",a)
          }
          ,{
            default:h(()=>[k(v,{
              to:Ne(o.pid),class:"detail-link portal-entity-link","data-gd-highlight-pid":o.pid
            }
            ,{
              default:h(()=>[Ce(o.pid)?(r(),i("mark",oi,n(o.name),1)):(r(),i(b,{
                key:1
              }
              ,[p(n(o.name),1)],64))]),_:2
            }
            ,1032,["to","data-gd-highlight-pid"])]),_:2
          }
          ,1032,["content","visible"]))),128))]),s("span",ui,[j(a)?(r(),i("span",{
            key:0,class:"td3-number td3-number--clickable",onClick:Fe(o=>Se("awayPitchers",a),["stop"])
          }
          ,"#"+n(j(a)),9,di)):(r(),i("span",ci,"-"))]),s("span",mi,n(na(a)||"-"),1)]))]),_:1
        }
        ,8,["label"]),(r(!0),i(b,null,P(xe.value,a=>(r(),B(y,{
          key:a.key,label:a.label,"min-width":gdWidth(a.key,fe(a)),align:"center"
        }
        ,{
          header:h(()=>[H("pitcher",a.key)?(r(),B(d,{
            key:0,content:H("pitcher",a.key),placement:"top"
          }
          ,{
            default:h(()=>[gdHeaderNode(a)]),_:2
          }
          ,1032,["content"])):gdHeaderNode(a)]),default:h(({
            row:o
          }
          )=>[p(n(ca(o,a.key)),1)]),_:2
        }
        ,1032,["label","min-width"]))),128))]),_:1
      }
      ,8,["data","highlight-current-row","row-key","current-row-key","row-class-name"]))],4)],2)):_("",!0),g(Nt)?(r(),i("div",{
        key:1,ref_key:"homePitchersScrollRoot",ref:ze,class:L(["detail-table-block","detail-table-block--pitchers",{
          "gd-mobile-team-panel--hidden":Bt.value
        }
        ])
      }
      ,[s("div",{
        class:"gd-detail-table-stack",style:Y(Ja.value)
      }
      ,[(r(),B(f,{
        ref_key:"homePitchersTableRef",ref:Ze,key:`home-pitchers-${Ot.value}-${ye.value}`,data:sa.value,fit:!0,size:"small","highlight-current-row":W("homePitchers"),"row-key":a=>q("homePitchers",a),"current-row-key":yt.value,class:"box-table box-table-pitchers box-table-home","row-class-name":a=>Me("homePitchers",a),"max-height":"400",onRowClick:t[15]||(t[15]=a=>Oe("homePitchers",a))
      }
      ,{
        default:h(()=>[k(y,{
          "class-name":"gd-box-queue-header",label:`${T.value} ${qe("gameDetail.pitchers")}`,width:"155",fixed:"left"
        }
        ,{
          default:h(({
            row:a,$index:Yi
          }
          )=>[A(a)?(r(),i("div",bi,qe("gameDetail.totals"))):(r(),i("div",gi,[s("span",{
            class:"td1"
          }
          ,n(String(Yi+1)),3),s("span",yi,[(r(!0),i(b,null,P([Ae(a)],o=>(r(),B(d,{
            key:o.pid,content:o.name,placement:"top",trigger:"manual",visible:F.value===ge("homePitchers",a)
          }
          ,{
            default:h(()=>[k(v,{
              to:Ne(o.pid),class:"detail-link portal-entity-link","data-gd-highlight-pid":o.pid
            }
            ,{
              default:h(()=>[Ce(o.pid)?(r(),i("mark",fi,n(o.name),1)):(r(),i(b,{
                key:1
              }
              ,[p(n(o.name),1)],64))]),_:2
            }
            ,1032,["to","data-gd-highlight-pid"])]),_:2
          }
          ,1032,["content","visible"]))),128))]),s("span",pi,[j(a)?(r(),i("span",{
            key:0,class:"td3-number td3-number--clickable",onClick:Fe(o=>Se("homePitchers",a),["stop"])
          }
          ,"#"+n(j(a)),9,_i)):(r(),i("span",ki,"-"))]),s("span",wi,n(na(a)||"-"),1)]))]),_:1
        }
        ,8,["label"]),(r(!0),i(b,null,P(xe.value,a=>(r(),B(y,{
          key:a.key,label:a.label,"min-width":gdWidth(a.key,fe(a)),align:"center"
        }
        ,{
          header:h(()=>[H("pitcher",a.key)?(r(),B(d,{
            key:0,content:H("pitcher",a.key),placement:"top"
          }
          ,{
            default:h(()=>[gdHeaderNode(a)]),_:2
          }
          ,1032,["content"])):gdHeaderNode(a)]),default:h(({
            row:o
          }
          )=>[p(n(ca(o,a.key)),1)]),_:2
        }
        ,1032,["label","min-width"]))),128))]),_:1
      }
      ,8,["data","highlight-current-row","row-key","current-row-key","row-class-name"]))],4)],2)):_("",!0)])])), S.value&&qa.value?(r(),i("div",{
        key:4,class:"gd-desktop-meta-footer",style:Y(Qa.value)
      }
      ,[s("div",Si,[(r(!0),i(b,null,P(Ga.value,(a,o)=>(r(),i(b,{
        key:a
      }
      ,[o>0?(r(),i("span",Bi,"·")):_("",!0),a==="extra"?(r(),i("span",Pi,n(Ct.value),1)):a==="venue"&&Pe.value&&u.game.venue?.trim()?(r(),B(v,{
        key:2,to:Pe.value,class:"gd-stadium-link portal-entity-link"
      }
      ,{
        default:h(()=>[p(n(u.game.venue),1)]),_:1
      }
      ,8,["to"])):a==="venue"&&u.game.venue?.trim()?(r(),i("span",Ii,n(u.game.venue),1)):a==="time"?(r(),i("span",Ri,n(rt.value),1)):a==="date"?(r(),i("span",xi,n(lt.value),1)):_("",!0)],64))),128))])],4)):_("",!0),Xe.value&&Ie.value.length?(r(),i("div",Ei,[(r(!0),i(b,null,P(Ie.value,(a,o)=>(r(),i("div",{
        key:"mobile-extra-meta-"+o,class:L(["gd-mobile-extra-meta-line",{
          "gd-mobile-extra-meta-line--umpires":a.startsWith("主审 ")
        }
        ])
      }
      ,n(a),3))),128))])):_("",!0)],64)):_("",!0)
    }
    
  }
  
}
),un=pl(ji,[["__scopeId","data-v-764190f8"]]);

export default un;
