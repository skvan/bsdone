// LiveGame —— 行为保真移植自编译产物 LiveGame-Bjdd5Cir（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as Sc, ElDropdown as kc, ElInputNumber as Cc, ElDialog as Bc, ElDropdownMenu as Ic, ElRadioButton as Fc, ElIcon as xs, ElPopover as Rc, ElMessage as Fe, ElOption as Ac, ElDropdownItem as Oc, ElEmpty as Lc, ElButton as mi, ElCard as Ec, ElSelect as Nc, ElMessageBox as al, vLoading as Hc, ElSwitch as Mc, ElTooltip as Uc } from 'element-plus';
import { nextTick as He, withModifiers as Ze, createElementBlock as C, shallowRef as ys, normalizeStyle as ba, defineComponent as Wn, createTextVNode as Q, computed as $, toDisplayString as H, createElementVNode as n, unref as c, Teleport as gi, normalizeClass as re, vShow as _a, createBlock as Oe, ref as x, createVNode as v, createStaticVNode as Tc, withDirectives as Vn, openBlock as h, withCtx as L, onUnmounted as yu, Fragment as me, triggerRef as Mn, toRef as bi, watch as Ce, h as da, onMounted as As, renderList as et, onBeforeUnmount as wu, resolveDynamicComponent as Dc, reactive as ha, isRef as Vo, createCommentVNode as W, toRefs as Kc } from 'vue';
import { ArrowDown as Go, Close as nl, Setting as xc, ArrowLeft as Su } from '@element-plus/icons-vue';
import { onBeforeRouteLeave as Vc, useRouter as Wc, isNavigationFailure as Xc, useRoute as zc } from 'vue-router';
import { defineStore as Yc } from 'pinia';
import { useLiveGameText } from '../../composables/useLiveGameText';
import { useWindowSize as Pc } from '../../composables/useWindowSize';
import { useMediaQuery as Gc } from '../../composables/useMediaQuery';
import { exportSfc as wa } from '../../utils/exportSfc';
import { useTabsStore as qc } from '../../stores/tabs';
import { gameStatsApi as Wo } from '../../api/business';
import { hitSprayApi as Xo } from '../../api/business';
import { eventApi as jc } from '../../api/business';
import { fetchAllStadiums as Jc } from '../../api/business';
import { fetchEntryPool as Qc } from '../../api/business';
import { gameApi as ma } from '../../api/business';
import { teamApi as Zc } from '../../api/business';
import { resolveAssetUrl as resolveUploadUrl } from '../../api/request';
import { toEarnedRunPlay } from '../../domain/earnedRun/livePlayEvent';
import { findMissingPlayKeys } from '../../domain/earnedRun/snapshotKeyCoverage';
import { applyAbsolutePitcherTotals } from '../../domain/earnedRun/pitcherTotals';
import { decideRbiForRun } from '../../domain/liveGameRbi';
import { createRunLedger, beginPlay, addRun, voidCurrentPlayRuns, takeAllRuns, clearRuns, advanceOrigin, runOrigin } from '../../utils/liveGameRunLedger';
import { nextPlaySequence, pendingRunsPlayEvent, toScoringRunner } from '../../utils/liveGameManualRun';
import { swapAssetIcon as ed } from '../../components/admin/menuIcons';
import { staticIconMap as td } from '../../components/admin/menuIcons';
import LiveGameScoreboard from '../../components/admin/LiveGameScoreboard.vue';
import LiveGamePlayByPlay from '../../components/admin/LiveGamePlayByPlay.vue';
import LiveGamePbpSplitter from '../../components/admin/LiveGamePbpSplitter.vue';
import { PBP_NARROW_MAX, effectivePbpDock, isHorizontalDock, normalizePbpDock, persistPbpDock, readPbpDock } from '../../utils/liveGamePbpDock.js';
import LiveGameEarnedRunDrawer from '../../components/admin/LiveGameEarnedRunDrawer.vue';
import LiveGamePitchMenu from '../../components/admin/LiveGamePitchMenu.vue';
import LiveGameTimer from '../../components/admin/LiveGameTimer.vue';
import * as issue762TimerUtil from '../../utils/liveGameTimer';
import { useModalClose as nd } from '../../composables/useModalClose';
import { usePermission as ad } from '../../composables/usePermission';
// #40：快速记录入口闸门（saveResult 权限 OR quick_record 功能＋球队绑定，拍板口径见 utils/quickRecordGate.js）
import { useAuthStore } from '../../stores/auth';
import { hasQuickRecordGate } from '../../utils/quickRecordGate';
// M2（#814 评审）：快录↔完整版 E 互操作——兜底 errorsBySide 还原播种/保存相加/快照透传与 j() 行合并共用
import { fallbackErrorsFromSnapshot, totalEWithFallback, mergePlayerStatsSections } from '../../utils/quickRecord/liveInterop';
import { POSITION_LABELS as It } from '../../utils/playerOptions';
import { parseStoredLiveRecord as Yo } from '../../utils/liveGameStorage';
// #445 打序重建：解析不到的球员保留槽位（不丢位）＋按该队已完成打席数回溯当前打者指针（纯函数模块）
import { resolveBattingSlots as boResolveSlots, teamPlateAppearances as boTeamPA, orderLengthOf as boOrderLength, deriveBatterIndex as boBatterIndex, starterIdsOfOrderedStarters as boStarterIds } from '../../utils/liveGameBattingOrder';
import { createStrikeoutCreditGuard, applyStrikeoutCredit } from '../../utils/liveGameStrikeoutCredit';
import { auditLiveBatterStats } from '../../utils/liveGameStatAudit';
import { watchLocalKey as ws } from '../../utils/liveGameStorage';
import { takeEntryBootstrap as ld } from '../../utils/liveGameStorage';
import { pickPreferredLiveRecord as id } from '../../utils/liveGameStorage';
import { liveStorageKey as Ko } from '../../utils/liveGameStorage';
import { countHalfInningHits } from '../../utils/liveGameHalfInning';
import { findForeignWatchRecord as zo } from '../../utils/liveGameStorage';
import { POSITION_CODE_MAP as Ss } from '../../utils/starterFieldingValidation';
import { validateRosterPositions as sd } from '../../utils/starterFieldingValidation';
// 盒子比分守备表：首个上场守位（#446），后续换位不覆盖
import { normalizeFieldingPosition as normalizeFieldPos } from '../../utils/gamePlayerStat';
import { appendTextSuffix as rd } from '../../utils/liveGameFieldLayout';
import { parseBatterLine as qo } from '../../utils/liveGameFieldLayout';
import { isBattingOrderLine as od } from '../../utils/liveGameFieldLayout';
import { parseHeaderLine as Ts } from '../../utils/liveGameFieldLayout';
import { BASE_COORDS as ud } from '../../utils/liveGameFieldLayout';
import { buildRunnerAdvanceText as bn } from '../../utils/liveGameFieldLayout';
import { sortByPositionOrder as jo } from '../../utils/liveGameFieldLayout';
import { getLineTail as ks } from '../../utils/liveGameFieldLayout';
import { POSITION_INDEX_MAP as Jo } from '../../utils/liveGameFieldLayout';
import { HOME_PLATE_POSITION as Qo } from '../../utils/liveGameFieldLayout';
import { getFieldingConfig as fd } from '../../utils/liveGameFieldLayout';
import { getLineHead as ll } from '../../utils/liveGameFieldLayout';
import { PITCHER_BALL_POSITION as cd } from '../../utils/liveGameFieldLayout';
import { getPositionOptions as dd } from '../../utils/liveGameFieldLayout';
import { addOutToInnings as LgAddOutToInnings, activeFielders as LgActiveFielders, creditOutsWithinLimit as LgCreditOutsWithinLimit, outsRemainingInHalfInning as LgOutsRemaining, reconcileTeamFieldingInnings as LgReconcileFieldingInnings } from '../../utils/liveGameFieldingIp';
import { FIELDER_COORDS as pi } from '../../utils/liveGameFieldLayout';
import { normalizePlayText as md } from '../../utils/liveGameFieldLayout';
import { normalizeLineList as vd } from '../../utils/liveGameFieldLayout';
import { formatCountText as _n } from '../../utils/liveGameFieldLayout';
import { buildLiveBenchItems, resolveLiveSubDropHits, liveSubDropAction, liveSubTargetKinds } from '../../utils/liveSubDrag.js';
import { buildFieldRotationMoves, formatFieldRotation, parseFieldRotation } from '../../utils/liveSubRotation.js';
import { diffTeamState, summarizeTeamDiff, buildSubstitutionEvents, applyNetTeamState, canCancelDh, validateReentrySlot, effectiveUnavailableIds, findReentryInTransaction } from '../../utils/liveSubstitutionMode.js';
import { strikeoutFieldingCredit } from '../../utils/liveGameStrikeoutFielding.js';
import { accrueActiveFieldingOuts, accrueFieldingPlay, buildFieldingPositionRows, hasFieldingByPosBaseline, hasHistoricalFieldingStats, isStartingPlayer, mergeFieldingByPos, resolveFieldingCreditTarget, resolveStarterPitcherId } from '../../utils/liveGameFieldingByPos.js';
import { assignPitcherOrder, seedPitcherOrders, orderPitcherRows } from '../../utils/liveGamePitcherOrder.js';
import { advanceText as LgAdvance, outText as LgOut, fcGroup as LgFc, pickoffGroup as LgPickoff, catchBackDoublePlayGroup as LgCatchBackDp, caughtStealingText as LgCs, toNumCodes as LgNum, replaceNoteText as LgReplaceNote, resolveSingleOutChain as LgResolveOut, runCauseLabel as LgRunCauseLabel, sacrificeBackfillNote as LgSacrificeNote, sacrificeRevokeNote as LgSacrificeRevokeNote, pitchText as LgPitch, coachTimeoutText as LgCoach, subText as LgSub, setRunnerText as LgSetRunner, pickoffNoneText as LgPickoffNone, fpMissText as LgFpMiss, foulErrorText as LgFoulErr, sysText as LgSys, errorAdvanceText as LgErr, stealSingleText as LgSteal, staysOnBaseText as LgStay, errorNoteText as LgErrNote, fieldingIpNoteText as LgIpNote, positionEn as LgPosEn, appendOuts as LgAppendOuts, dpRunnerOutText as LgDpRunnerOut, dpMainText as LgDpMain, hitResultText as LgHitText, noAdvanceRunText as LgNoAdvance, noAdvanceThirdText as LgNoAdvanceThird, runOutNoScoreText as LgRunOutNoScore, setLogTextLocale } from '../../utils/liveGameLogTexts';
import { computeErrorChainAssists, computeErrorChainPutout } from '../../utils/liveGameErrorChain';
import { resolveBalkAction as LgBalkAction } from '../../utils/liveGameBalk';
import { resolveSacrificeCredit as LgSacrificeCredit, resolveErrorSacrificeType as LgErrorSacType, isSafeSacrificeBunt as LgSafeSacBunt } from '../../utils/liveGameSacrifice';
import { computeChainFieldingStats as LgChainStats, computeCatchBackFieldingStats as LgCatchBackStats, normalizeChainForDisplay as LgChainDisplay, chainReadyForSettle as LgChainReady, computeSingleOutChainStats as LgSingleOutStats, computeDoublePlayParticipants as LgDpParticipants } from '../../utils/liveGameChainStats';
import { battedShapeColor, battedShapeOf as LgBattedShapeOf, isHomeRunBip as LgIsHomeRun } from '../../utils/battedBallFlight';
import { projectHomeRunLanding as LgProjectHrLanding, playHomeRunFireworks as LgPlayHrFireworks, spawnHomeRunSideSparks as LgSpawnHrSparks, clearHomeRunFx as LgClearHrFx, HR_FIREWORK_HOLD_MS as LgHrHoldMs, HR_SIDE_SPARK_INTERVAL_MS as LgHrSparkMs, HR_TRAIL_STOPS as LgHrTrailStops, homeRunFieldPos as LgHrFieldPos } from '../../utils/homeRunEffect';
import {
  buildHitSprayRecord as LgHitSprayRecord,
  newSprayRid as LgNewSprayRid,
  pruneSentSprayRecords as LgPruneSentSpray,
  restoreFailedSprayBatch as LgRestoreFailedSpray,
  toHitSprayPayload as LgSprayPayload
} from '../../utils/hitSprayRecord';
import { clampHitSpotToField as LgClampHitSpot } from '../../utils/hitSprayField';
import { shouldCreditError, filterErrorReasons, selectErrorFielder, normalizeErrorFlow } from '../../utils/liveGameErrorCredit';
import { resolveDoublePlay as LgResolveDoublePlay, canStartDoublePlay as LgCanStartDoublePlay, canStartTriplePlay as LgCanStartTriplePlay, BASE_NAME as LgDpBaseName } from '../../utils/liveGameDoublePlay';
import { resolveBatterForceAdvance, resolveGroundOutForceAdvance } from '../../utils/liveGameForceAdvance';
// #529 触屏拖动：MessageBox 原生 draggable 只认鼠标，全部弹窗入口统一经包装补绑触摸桥接
import { bindLastMessageBoxTouchDrag } from '../../utils/messageBoxTouchDrag';
import '../../styles/legacy/live-game.css';
function LgBox(options){
  const p=al(options);
  bindLastMessageBoxTouchDrag();
  return p
}
function LgConfirm(message,title,options){
  const p=al.confirm(message,title,options);
  bindLastMessageBoxTouchDrag();
  return p
}
function gd(u){
  const f=qc();
  let l=!1;
  function o(){
    l=!0
  }
  const _=u.title??"离开确认",S=u.message??"如有未保存的数据，离开本页面后将丢失，确定吗？",R=u.confirmButtonText??"确定离开",F=u.cancelButtonText??"留下存档";
  function N(){
    const M=u.stayButtonText??"留下",Le=u.directLeaveButtonText??"直接离开",he=u.saveLeaveButtonText??"保存离开";
    return new Promise(Be=>{
      let oe=!1;
      const q=X=>{
        if(!oe){
          oe=!0;
          try{
            al.close()
          }
          catch{
            
          }
          Be(X)
        }
        
      };
      LgBox({
        title:_,draggable:!0,message:da("div",{
          class:"leave-confirm-tri"
        }
        ,[da("p",{
          style:{
            margin:"0 0 8px",lineHeight:"1.5",color:"var(--el-text-color-regular)"
          }
          
        }
        ,S),da("div",{
          style:{
            display:"flex",flexWrap:"wrap",gap:"8px",justifyContent:"flex-end",marginTop:"16px"
          }
          
        }
        ,[da(mi,{
          onClick:()=>q("stay")
        }
        ,()=>M),da(mi,{
          type:"danger",plain:!0,onClick:async Xt=>{
            try{
              const Ve=Xt?.currentTarget,Ke=Ve?.querySelector?.("span");
              Ve&&(Ve.disabled=!0,Ve.classList.add("is-disabled")),Ke&&(Ke.textContent=u.directLeaveLoadingText??"正在保存现场…")
            }
            catch{
              
            }
            try{
              await u.onDirectLeave?.(),q("directLeave")
            }
            catch{
              
            }
            
          }
          
        }
        ,()=>Le),da(mi,{
          type:"primary",onClick:async()=>{
            if(!u.onSaveAndLeave){
              q("saveLeave");
              return
            }
            try{
              await u.onSaveAndLeave(),q("saveLeave")
            }
            catch{
              
            }
            
          }
          
        }
        ,()=>he)])]),showConfirmButton:!1,showCancelButton:!1,showClose:!0,closeOnClickModal:!1,closeOnPressEscape:!0,beforeClose:(X,ye,ae)=>{
          X==="close"&&q("stay"),ae()
        }
        
      }
      ).catch(()=>{
        oe||q("stay")
      }
      )
    }
    )
  }
  async function K(){
    if(!u.enabled())return!0;
    if(u.triButton)return await N()!=="stay";
    u.onBeforeConfirm&&await u.onBeforeConfirm();
    try{
      return await LgConfirm(S,_,{
        confirmButtonText:R,cancelButtonText:F,type:"warning",draggable:!0
      }
      ),!0
    }
    catch{
      return!1
    }
    
  }
  return Vc(async()=>l?(l=!1,!0):await K()),As(()=>{
    f.setLeaveConfirmHandler(async()=>{
      const M=await K();
      return M&&(l=!0,u.onAfterTabCloseConfirm?.()),M
    }
    )
  }
  ),wu(()=>{
    f.setLeaveConfirmHandler(null)
  }
  ),{
    skipNextRouteLeaveOnce:o
  }
  
}
var il={
  IF:{
    id:"IF",label:"内野",color:"#d98a4a",bounds:{
      minX:100,maxX:380,minY:380,maxY:580
    }
    
  }
  ,LF:{
    id:"LF",label:"左外野",color:"#2d7a32",bounds:{
      minX:-20,maxX:180,minY:100,maxY:400
    }
    
  }
  ,LCF:{
    id:"LCF",label:"左中外野",color:"#248528",bounds:{
      minX:140,maxX:220,minY:80,maxY:350
    }
    
  }
  ,CF:{
    id:"CF",label:"中外野",color:"#1b6b22",bounds:{
      minX:200,maxX:280,minY:50,maxY:300
    }
    
  }
  ,RCF:{
    id:"RCF",label:"右中外野",color:"#248528",bounds:{
      minX:260,maxX:340,minY:80,maxY:350
    }
    
  }
  ,RF:{
    id:"RF",label:"右外野",color:"#2d7a32",bounds:{
      minX:300,maxX:500,minY:100,maxY:400
    }
    
  }
  
}
,Zo={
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
    x:240,y:600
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
  
};
function eu(u,f){
  for(const l of Object.values(il)){
    const o=l.bounds;
    if(u>=o.minX&&u<=o.maxX&&f>=o.minY&&f<=o.maxY)return l.id
  }
  return"IF"
}
function tu(u,f){
  const l=il[f];
  if(!l)return"medium";
  const o=l.bounds.maxY-l.bounds.minY,_=(u-l.bounds.minY)/o;
  return _<.33?"shallow":_<.66?"medium":"deep"
}
function bd(u,f){
  const l=u?.trim().toUpperCase();
  if(l&&Zo[l])return Zo[l];
  const o=f?.trim().toUpperCase();
  if(o&&il[o]){
    const _=il[o].bounds;
    return{
      x:(_.minX+_.maxX)/2,y:(_.minY+_.maxY)/2
    }
    
  }
  return null
}
function _d(u,f,l,o,_){
  const S=_?.minDistance??16,R=_?.axisThreshold??12,F=u-l,N=f-o;
  if(Math.hypot(F,N)<S)return null;
  const K=Math.abs(F)<R?null:F<0?"左":"右",M=Math.abs(N)<R?null:N<0?"上":"下";
  return K&&M?`${K}${M}侧`:K?`${K}侧`:M?`${M}侧`:null
}
var hd=["P","C","1B","2B","3B","SS","LF","CF","RF"];
function yd(u,f,l){
  let o,_=1/0;
  for(const S of hd){
    const R=l[S];
    if(!R)continue;
    const F=u-R.x,N=f-R.y,K=F*F+N*N;
    K<_&&(_=K,o=S)
  }
  return o
}
function wd(u){
  const f=u.trim().toUpperCase();
  return["P","C","1B","2B","3B","SS"].includes(f)?"IF":f
}
var Sd=new Set(["H1","H2","H3","HR","IPHR"]),kd=new Set(["G","F","L","TAG","SF","SH","FC","DP","TP","K","OUT_G","OUT_F","OUT_L","OUT_TAG"]);
function Os(u){
  return String(u??"").trim().toUpperCase()
}
function ku(u){
  return Sd.has(Os(u))
}
function Pd(u){
  const f=Os(u);
  return f?f.startsWith("OUT_")?!0:kd.has(f):!1
}
function Cd(u){
  const f=Os(u);
  return f==="E"||f.startsWith("E_")||f.endsWith("_E")
}
function Bd(u){
  return ku(u)?"#4CAF50":Pd(u)?"#F44336":Cd(u)?"#FF9800":"#9E9E9E"
}
var vi={
  P:"1",C:"2","1B":"3","2B":"4","3B":"5",SS:"6",LF:"7",CF:"8",RF:"9"
}
,Id={
  LF:"左飞",CF:"中飞",RF:"右飞","1B":"一飞","2B":"二飞",SS:"游飞","3B":"三飞",C:"捕飞",P:"投飞"
}
,Fd={
  "1B":"一滚","2B":"二滚","3B":"三滚",SS:"游滚",C:"捕滚",P:"投滚"
}
,Td={
  P:"投失",C:"捕失","1B":"一失","2B":"二失","3B":"三失",SS:"游失",LF:"左失",CF:"中失",RF:"右失"
};
function nu(u){
  return u.map(f=>vi[f]??f).join("-")
}
function _i(u){
  const f=u.map(l=>l?.trim()).filter(Boolean);
  return f.length>=2&&f.every(l=>l===f[0])?[f[0]]:f
}
function chainDisp(u,f){
  return u==="DP"||u==="TP"?LgChainDisplay(u,f):_i(f)
}
// #696：漏接三振链式流程（steps 存在即链式）；WP/PB 直接记账，E 为“失误人→传球链”两阶段
function isDk3ChainFlow(u){
  return!!u&&u.type==="DK3_FIELDER_PICK"&&Array.isArray(u.steps)
}
function $d(u){
  return _i(u).length>1
}
function Un(u,f,g){
  const l=u==="DP"||u==="TP"?LgChainDisplay(u,f):_i(f),o=l.length?Array.isArray(g)&&g.length===l.length?g.join("→"):nu(l):"",_=$d(f);
  if(u==="F"||u==="L"){
    const S=l[l.length-1]??l[0],R=S?Id[S]??`${vi[S]??S}飞`:"飞球";
    return o?`${o} 接杀 ${R}出局`:`接杀 ${R}出局`
  }
  if(u==="G"){
    const S=l[0],R=S?Fd[S]??`${vi[S]??S}滚地`:"滚地";
    return _?o?`${o} 传杀 ${R}出局`:`传杀 ${R}出局`:o?`${o} 接杀 ${R}出局`:`接杀 ${R}出局`
  }
  if(u==="TAG"){
    const S=l[l.length-1]??l[0];
    return S?`${o||nu([S])} 接杀 触杀出局`:"接杀 触杀出局"
  }
  if(u==="DK3"){
    const S=l[l.length-1]??l[0];
    return S?`${o||nu(l)} ${l.length>1?"传杀 一垒出局":"触杀出局"}`:"触杀出局"
  }
  if(u==="SF")return _&&o?`${o} 传杀 牺飞`:o?`${o} 接杀 牺飞`:"接杀 牺飞";
  if(u==="SH")return _&&o?`${o} 传杀 牺牲触击`:o?`${o} 接杀 牺牲触击`:"接杀 牺牲触击";
  if(u==="DP")return o?`${o} 传杀 双杀`:"传杀 双杀";
  if(u==="E"){
    if(f.length===0)return"失误上垒";
    const S=f.map(F=>Td[F]??`${F}失`),R=f.map(F=>vi[F]??F).join("-");
    return f.length===1?`${S[0]??"失误"}上垒`:`${R} ${S.join("→")}上垒`
  }
  return""
}
var Rd={
  g:"滚地球",hg:"强袭滚地球",fly:"飞球",ld:"平飞球",b:"短打",pop:"内野高飞球"
}
,Pu={
  LF:"左外",LCF:"左中",CF:"中外",RCF:"右中",RF:"右外",IF:"内野"
}
,ya={
  P:"投手",C:"捕手","1B":"一垒","2B":"二垒","3B":"三垒",SS:"游击",LF:"左外",CF:"中外",RF:"右外"
}
,xd=new Set(["LF","LCF","CF","RCF","RF"]);
function Ls(u){
  return u.match(/^bip:([^:]+):/)?.[1]??null
}
function Ad(u){
  return Ls(u??"")==="b"
}
function Cu(u){
  const f=Ls(u);
  return f?Rd[f]??f:null
}
function hn(u,f){ return LgHitText(u,f) }
function Ld(u,f,l){
  const o=f?.trim().toUpperCase(),_=l?.trim().toUpperCase();
  return _==="IF"||o&&!["LF","CF","RF"].includes(o)&&!xd.has(_??"")||u.endsWith("野")?u:`${u}野`
}
function Ed(u){
  if(!u)return null;
  const f=u.sprayFieldPos?.trim().toUpperCase(),l=u.sprayZone?.trim().toUpperCase();
  let o=null;
  if(f&&ya[f])o=ya[f];
  else if(l){
    if(o=Pu[l]??ya[l]??null,!o)return null
  }
  else return null;
  o=Ld(o,f,l);
  const _=u.sprayX!=null&&u.sprayY!=null?(()=>{
    const S=bd(f,l);
    return S?_d(u.sprayX,u.sprayY,S.x,S.y):null
  }
  )():null;
  return _?`${o}${_}`:o
}
function au(u,f){
  const l=u.match(/^(.+?[:：])\s*(.*)$/s),o=l?`${l[1]} `:"",_=(l?l[2]:u).trim();
  if(!f)return u;
  const S=f.bipCode?Cu(f.bipCode):null,R=Ed(f);
  return S&&R?`${o}击出${S}到${R}。${_}`:S?`${o}击出${S}。${_}`:R?`${o}击出滚地球到${R}。${_}`:u
}
var sl=[{
  id:"safe_last_play",en:"On Last Play (No RBI)",cn:"上一棒内推进（不计打点）",emph:"不计打点"
}
,{
  id:"safe_last_play_rbi",en:"On Last Play (RBI)",cn:"上一棒内推进（有打点）",emph:"有打点"
}
,{
  id:"safe_last_play_sac",en:"On Last Play (Sacrifice)",cn:"上一棒内推进（牺牲打）"
}
];
function Nd(u){
  return u==="safe_last_play"||u==="safe_last_play_sac"||u==="safe_last_play_rbi"
}
function Ve(u){
  return u===1?"一垒":u===2?"二垒":u===3?"三垒":"本垒"
}
function va(u,f,l){
  if(f===u)return!0;
  if(f<u){
    for(let o=f;
    o<u;
    o++)if(l[o])return!1;
    return!0
  }
  for(let o=u+1;
  o<f&&o<=3;
  o++)if(l[o])return!1;
  return!(f<=3&&l[f])
}
function fi(u){
  return Ve(u)
}
function Ud(u,f){
  return f===u?[{
    id:"safe_ap",en:"Attempted Pickoff",cn:"投手牵制尝试"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:f<u?[{
    id:"safe_return",en:"Return to Base",cn:"回垒（安全返回）"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===1&&f===2?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功 (SB)"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误推进"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备接球/处理失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===1&&f===3?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒（连续进垒）"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误推进"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===2&&f===3?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功 (SB)"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,...sl,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===2&&f===4?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒/抢本成功"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误得分"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===3&&f===4?[{
    id:"safe_sb",en:"Stole Base",cn:"盗本垒成功"
  }
  ,{
    id:"safe_wp",en:"Wild Pitch",cn:"暴投 (WP)"
  }
  ,{
    id:"safe_pb",en:"Passed Ball",cn:"捕逸 (PB)"
  }
  ,{
    id:"safe_same_err",en:"On Same Play Error",cn:"同一play内失误推进"
  }
  ,{
    id:"safe_diff_err",en:"On Different Play Error",cn:"另一守备失误后再推进"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"接球/处理失误"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中得分"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:f===4&&u===1?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒/抢本成功"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中得分"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:f===4&&u===2?[{
    id:"safe_sb",en:"Stole Base / Advance",cn:"进垒得分"
  }
  ,{
    id:"safe_wp",en:"Wild Pitch",cn:"暴投 (WP)"
  }
  ,{
    id:"safe_pb",en:"Passed Ball",cn:"捕逸 (PB)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中得分"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意"
  }
  ,{
    id:"safe_last_play",en:"On Last Play",cn:"上一棒战术结果内推进"
  }
  ,{
    id:"safe_last_play_sac",en:"On Last Play (Sacrifice)",cn:"上一棒内推进（牺牲打）"
  }
  ,{
    id:"safe_diff_err",en:"On Different Play Error",cn:"其他失误后推进"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]
}
function Gd(u,f){
  return u===1&&f===2?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功 (SB)"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,{
    id:"safe_wp",en:"Wild Pitch",cn:"暴投 (WP)"
  }
  ,{
    id:"safe_pb",en:"Passed Ball",cn:"捕逸 (PB)"
  }
  ,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误推进"
  }
  ,{
    id:"safe_same_err",en:"On Same Play Error",cn:"同一play内失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===2&&f===3?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功 (SB)"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,{
    id:"safe_wp",en:"Wild Pitch",cn:"暴投 (WP)"
  }
  ,{
    id:"safe_pb",en:"Passed Ball",cn:"捕逸 (PB)"
  }
  ,...sl,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误推进"
  }
  ,{
    id:"safe_same_err",en:"On Same Play Error",cn:"同一play内失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===3&&f===4?[{
    id:"safe_sb",en:"Stole Base",cn:"盗本垒成功"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中得分"
  }
  ,{
    id:"safe_wp",en:"Wild Pitch",cn:"暴投 (WP)"
  }
  ,{
    id:"safe_pb",en:"Passed Ball",cn:"捕逸 (PB)"
  }
  ,...sl,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误得分"
  }
  ,{
    id:"safe_same_err",en:"On Same Play Error",cn:"同一play内失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:null
}
function Vd(u,f){
  return u===2&&f===3?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功 (SB)"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中进垒"
  }
  ,...sl,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:u===3&&f===4?[{
    id:"safe_sb",en:"Stole Base",cn:"盗本垒成功"
  }
  ,{
    id:"safe_on_throw",en:"On Throw",cn:"传杀过程中得分"
  }
  ,...sl,{
    id:"safe_fe",en:"Fielding Error",cn:"守备失误得分"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:null
}
function Wd(u,f,l){
  let o;
  if(f>u)o=(l.balls>0?Gd(u,f):Vd(u,f))||Ud(u,f);
  else o=Ud(u,f);
  if(f>u&&o){
    // 暴投/捕逸按真实投球顺序给：没投球不给；捕逸需先有投球；暴投还要求最近一球是坏球；
    // 同一球已记过 WP/PB 时隐藏（承接用「同一play内失误推进」），下一球 Ea() 重置后再出现
    o=o.filter(x=>x.id!=="safe_wp"&&x.id!=="safe_pb");
    // 上一棒内推进固定置顶：覆盖已移除的「安打推进」「野手选择局面下推进」（#694）；
    // 牺牲打由击球员结果 SF/SH 定义，跑者不再选「牺牲高飞/触击推进」（#654）
    const advanceReasons=[...sl],advanceIds=new Set(advanceReasons.map(x=>x.id));
    o=advanceReasons.concat(o.filter(x=>!advanceIds.has(x.id)));
    const canWpPb=!!l.hasPitchThisAB&&!l.playWpCredited&&!l.playPbCredited
      ,add=[];
    if(canWpPb){
      l.lastPitchWasBall&&add.push({
        id:"safe_wp",en:"Wild Pitch",cn:"暴投 (WP)"
      }
      ),add.push({
        id:"safe_pb",en:"Passed Ball",cn:"捕逸 (PB)"
      })
    }
    add.push({
      id:"safe_pk_err",en:"Pickoff Error",cn:"牵制失误推进"
    }
    ,{
      id:"safe_same_err",en:"On Same Play Error",cn:"同一play内失误推进"
    });
    const filtered=add.filter(x=>!o.some(y=>y.id===x.id));
    if(filtered.length){
      let i=o.findIndex(y=>y.id==="safe_other");
      if(i<0)i=o.length;
      o.splice(i,0,...filtered)
    }
    
  }
  return o
}
function Xd(u,f,allowForce=false){
  // #761：拖拽出局统一 5 项；同垒非接杀走牵制传球链（out_pk），接杀回传踩垒沿用封杀链（out_force），前进/后退走触杀链（out_tag）
  return [{
    id:u!==f?"out_tag":allowForce?"out_force":"out_pk",en:"Picked Off",cn:"牵制/触杀出局"
  }
  ,{
    id:"out_steal_fail",en:"Steal Failed",cn:"盗垒失败"
  }
  ,{
    id:"out_oi",en:"Offensive Interference",cn:"进攻方妨碍"
  }
  ,{
    id:"out_appeal",en:"Out on Appeal",cn:"申诉出局"
  }
  ,{
    id:"out_other",en:"Other",cn:"其他"
  }
  ]
}
function Yd(u,f){
  return u!==1||f<=u?null:f===2||f===3?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒成功 (SB)"
  }
  ,{
    id:"safe_di",en:"Defensive Indifference",cn:"守备大意 (DI)"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误推进"
  }
  ,{
    id:"safe_pk_err",en:"Pickoff Error",cn:"牵制失误推进"
  }
  ,{
    id:"safe_same_err",en:"On Same Error",cn:"同一失误推进"
  }
  ,{
    id:"safe_diff_err",en:"On Different Error",cn:"不同失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:f===4?[{
    id:"safe_sb",en:"Stole Base",cn:"盗垒/抢本成功"
  }
  ,{
    id:"safe_te",en:"Throwing Error",cn:"传球失误"
  }
  ,{
    id:"safe_pk_err",en:"Pickoff Error",cn:"牵制失误推进"
  }
  ,{
    id:"safe_same_err",en:"On Same Error",cn:"同一失误推进"
  }
  ,{
    id:"safe_diff_err",en:"On Different Error",cn:"不同失误推进"
  }
  ,{
    id:"safe_other",en:"Other",cn:"其他"
  }
  ]:null
}
var zd=new Set(["safe_te","safe_fe","safe_pk_err","safe_same_err","safe_diff_err"]);
function lu(u){
  return{
    safe_te:"传球失误推进：请点击失误责任守备员",safe_fe:"守备失误推进：请点击失误责任守备员",safe_pk_err:"牵制失误推进：请点击失误责任守备员",safe_same_err:"同一play内失误推进：请点击失误责任守备员",safe_diff_err:"失误后推进：请点击失误责任守备员"
  }
  [u]??"请点击失误责任守备员"
}
function iu(u,f){
  return u==="safe_te"?`传球失误：${f} 失误`:u==="safe_fe"?`守备失误：${f} 失误`:u==="safe_pk_err"?`牵制失误：${f} 失误`:u==="safe_same_err"?`同一play内失误：${f} 失误`:u==="safe_diff_err"?`失误后推进：${f} 失误`:`暴传失误：${f} 失误`
}
// 已成功写入 bs_hit_spray 的落点记录 rid（跨撤销/重做/重进现场去重）。
// 放模块作用域：store 的 applyHistoryEntry 与页面 setup 的 co()/撤销/重做/快照还原都要读它。
const sentHitSprayRids=new Set();
// 撤销/重做后的下一次快照保存允许逐棒证据清零（#713）；默认 false：旧设备/本地归零的存档仍拒收。
let allowEvidenceShrink=false;
var Bu=Yc("liveGame",()=>{
  const u=x(0),f=x(""),l=x(null),o=x(!1),_=x("BASEBALL"),S=$(()=>_.value==="SOFTBALL"?1:0),R=$(()=>_.value==="SOFTBALL"?1:0);
  function F(){
    O.balls=R.value,O.strikes=S.value
  }
  const N=x(!1),K=x(!1),M=x(!1),Le=x(!1),he=x([]),Be=x([]),oe=x([]),q=x([]),X=ha({
    homeTeamId:void 0,awayTeamId:void 0,venue:""
  }
  ),ye=$(()=>he.value.find(G=>G.id===X.homeTeamId)),ae=$(()=>he.value.find(G=>G.id===X.awayTeamId)),O=ha({
    inning:1,isTop:!0,outs:0,halfInningOuts:[],balls:0,strikes:0,runners:{
      1:null,2:null,3:null
    }
    ,batterIndex:{
      away:0,home:0
    }
    ,flow:null,isGameEnd:!1,hasPitchThisAB:!1,needNextBatter:!1,mvp:null,svp:null,runnerDragCiRunnerId:null,playErrorCredited:!1,playWpCredited:!1,playPbCredited:!1,lastPitchWasBall:!1,playOut:null,hitSprayQueue:[]
  }
  ),te=ha({
    away:{
      score:0,innings:[],roster:[],bench:[]
    }
    ,home:{
      score:0,innings:[],roster:[],bench:[]
    }
    
  }
  ),De=$(()=>{
    const G=te[O.isTop?"away":"home"].innings,pe=O.inning-1;
    return pe>=0&&pe<G.length?G[pe]:0
  }
  ),xe=$(()=>te.away.score),Xe=$(()=>te.home.score),Te=x([]),Ie=x([]),I=x([]),le=x([]),fe=x(null),Ae=x(null),ie=x(null),ke=x(null),Me=x(null),ve=x(null),i=x([]),dt=x([]),k=x(Array(12).fill(null)),zt=x(Array(12).fill(null)),$e=x(Array.from({
    length:12
  }
  ,()=>[])),Ne=x(Array.from({
    length:12
  }
  ,()=>[])),Ye=$(()=>O.isTop?Ie.value:Te.value),Sa=$(()=>O.batterIndex[O.isTop?"away":"home"]),ka=$(()=>Ye.value[Sa.value]),yi=$(()=>{
    const G=O.isTop?"home":"away",pe=G==="away"?fe.value:Ae.value;
    if(pe==null)return;
    const tt=G==="away"?ie.value:ke.value;
    return tt||(G==="away"?Ie.value:Te.value).find(yt=>Number(yt.id)===pe)
  }
  ),wn=x([]),ln=x([]),pn=x([]),Xn=x(null),Yn=x(null),sn=x(null),Kn=x(""),Pa=x("info"),KnMeta=x(""),KnDismiss=x(!1),Sn=$(()=>O.needNextBatter&&O.outs>=3),Ue=x([]),Ft=x([]),Es=1500,wi=x(null),ht=x([]),xt=x(0),At=x(!1),Ee=x(240),zn=x(400),kn=x(.8),Ns=x(240),rl=x(555),ol=x(!1),ot=x([]),Pn=x(null),ul=x([]),earnedRunReconstruction=x(null),erDrawerVisible=x(!1);
  function applyEarnedRunTotals(result){
    const absolute=result?.pitcherAbsoluteTotals;
    if(!absolute)return;
    const players=[...Te.value,...Ie.value,...I.value,...le.value];
    applyAbsolutePitcherTotals(players,absolute);
  }
  // #698：同一打席 K 只记一次的幂等守卫（K_CHOOSE/第三好球与 DK3 出局等路径共用）
  const strikeoutCreditGuard = createStrikeoutCreditGuard();
  function Cn(){
    strikeoutCreditGuard.clear(),sentHitSprayRids.clear(),O.inning=1,O.isTop=!0,O.outs=0,O.halfInningOuts=[],O.balls=0,O.strikes=0,O.runners={
      1:null,2:null,3:null
    }
    ,O.batterIndex={
      away:0,home:0
    }
    ,O.flow=null,O.isGameEnd=!1,O.hasPitchThisAB=!1,O.needNextBatter=!1,O.mvp=null,O.svp=null,O.runnerDragCiRunnerId=null,O.playErrorCredited=!1,O.playWpCredited=!1,O.playPbCredited=!1,O.lastPitchWasBall=!1,O.playOut=null,O.hitSprayQueue=[],Te.value=[],Ie.value=[],I.value=[],le.value=[],fe.value=null,Ae.value=null,ie.value=null,ke.value=null,Me.value=null,ve.value=null,i.value=[],dt.value=[],k.value=Array(12).fill(null),zt.value=Array(12).fill(null),$e.value=Array.from({
      length:12
    }
    ,()=>[]),Ne.value=Array.from({
      length:12
    }
    ,()=>[]),te.away.score=0,te.away.innings=[],te.away.roster=[],te.away.bench=[],te.home.score=0,te.home.innings=[],te.home.roster=[],te.home.bench=[],wn.value=[],ln.value=[],pn.value=[],Xn.value=null,Yn.value=null,sn.value=null,Kn.value="",Pa.value="info",Ue.value=[],Ft.value=[],wi.value=null,ht.value=[],xt.value=0,At.value=!1,ol.value=!1,ot.value=[],o.value=!1,l.value=null
  }
  function Ca(){
    return{
      homeLineup:structuredClone(Te.value),awayLineup:structuredClone(Ie.value),homeBench:structuredClone(I.value),awayBench:structuredClone(le.value),awayFieldingPitcherId:fe.value,homeFieldingPitcherId:Ae.value,awayFieldingPitcherRow:ie.value?structuredClone(ie.value):null,homeFieldingPitcherRow:ke.value?structuredClone(ke.value):null,awayLastDhAddedFromPoolId:Me.value,homeLastDhAddedFromPoolId:ve.value,awayUnavailablePlayerIds:[...i.value],homeUnavailablePlayerIds:[...dt.value]
    }
    
  }
  function Tt(G){
    const pe=Ca();
    return{
      game:structuredClone({
        inning:O.inning,isTop:O.isTop,outs:O.outs,balls:O.balls,strikes:O.strikes,runners:structuredClone(O.runners),batterIndex:{
          ...O.batterIndex
        }
        ,flow:O.flow?structuredClone(O.flow):null,isGameEnd:O.isGameEnd,hasPitchThisAB:O.hasPitchThisAB,needNextBatter:O.needNextBatter,mvp:O.mvp?structuredClone(O.mvp):null,svp:O.svp?structuredClone(O.svp):null,runnerDragCiRunnerId:O.runnerDragCiRunnerId,playErrorCredited:O.playErrorCredited,playWpCredited:O.playWpCredited,playPbCredited:O.playPbCredited,lastPitchWasBall:O.lastPitchWasBall
      }
      ),teams:structuredClone({
        away:{
          score:te.away.score,innings:[...te.away.innings]
        }
        ,home:{
          score:te.home.score,innings:[...te.home.innings]
        }
        
      }
      ),lineup:pe,hitSprayQueue:structuredClone(O.hitSprayQueue),log:wn.value.length>0?structuredClone(wn.value.slice(-12)):void 0,atBatSummaries:ln.value.length>0?structuredClone(ln.value.slice(-12)):void 0,playEvents:pn.value.length>0?structuredClone(pn.value):void 0,lastAction:G
    }
    
  }
  function Bn(G){
    const pe=Tt(G);
    Ft.value=[],Ue.value=[...Ue.value,pe],Ue.value.length>80&&(Ue.value=Ue.value.slice(-60))
  }
  function qn(G){
    const pe=G.game;    O.inning=pe.inning??O.inning,O.isTop=pe.isTop??O.isTop,O.outs=pe.outs??O.outs,O.balls=pe.balls??O.balls,O.strikes=pe.strikes??O.strikes,O.runners=pe.runners??O.runners,O.batterIndex=pe.batterIndex??O.batterIndex,O.flow=normalizeErrorFlow(pe.flow??null),O.isGameEnd=pe.isGameEnd??!1,O.hasPitchThisAB=pe.hasPitchThisAB??!1,O.needNextBatter=pe.needNextBatter??!1,O.mvp=pe.mvp??null,O.svp=pe.svp??null,O.runnerDragCiRunnerId=pe.runnerDragCiRunnerId??null,O.playErrorCredited=pe.playErrorCredited??!1,O.playWpCredited=pe.playWpCredited??!1,O.playPbCredited=pe.playPbCredited??!1,O.lastPitchWasBall=Object.prototype.hasOwnProperty.call(pe,"lastPitchWasBall")?!!pe.lastPitchWasBall:(pe.balls??0)>0;
    strikeoutCreditGuard.clear();
    const tt=G.teams;
    tt&&(te.away.score=tt.away?.score??te.away.score,te.away.innings=tt.away?.innings??te.away.innings,te.home.score=tt.home?.score??te.home.score,te.home.innings=tt.home?.innings??te.home.innings),G.lineup&&(Te.value=structuredClone(G.lineup.homeLineup),Ie.value=structuredClone(G.lineup.awayLineup),I.value=structuredClone(G.lineup.homeBench),le.value=structuredClone(G.lineup.awayBench),fe.value=G.lineup.awayFieldingPitcherId??null,Ae.value=G.lineup.homeFieldingPitcherId??null,ie.value=G.lineup.awayFieldingPitcherRow?structuredClone(G.lineup.awayFieldingPitcherRow):null,ke.value=G.lineup.homeFieldingPitcherRow?structuredClone(G.lineup.homeFieldingPitcherRow):null,Me.value=G.lineup.awayLastDhAddedFromPoolId??null,ve.value=G.lineup.homeLastDhAddedFromPoolId??null,i.value=G.lineup.awayUnavailablePlayerIds??[],dt.value=G.lineup.homeUnavailablePlayerIds??[]),(()=>{
      const t=a=>{
        if(!a)return a;
        const s=Number(a.id);
        if(!Number.isFinite(s)||s<=0)return a;
        for(const r of[Te.value,Ie.value,I.value,le.value]){
          const p=r.find(g=>Number(g.id)===s);
          if(p)return p.origin=a.origin,p.responsiblePitcherId=a.responsiblePitcherId,p
        }
        return a
      };
      O.runners&&(O.runners[1]=t(O.runners[1]),O.runners[2]=t(O.runners[2]),O.runners[3]=t(O.runners[3])),O.mvp=t(O.mvp),O.svp=t(O.svp),O.flow&&O.flow.runner&&(O.flow.runner=t(O.flow.runner))
    }
    )(),G.hitSprayQueue&&(O.hitSprayQueue=LgPruneSentSpray(structuredClone(G.hitSprayQueue),sentHitSprayRids)),G.log&&(wn.value=structuredClone(G.log)),G.atBatSummaries&&(ln.value=structuredClone(G.atBatSummaries)),G.playEvents&&(pn.value=structuredClone(G.playEvents)),finalReviewMode&&(O.isGameEnd=!0)
  }
  function pl(){
    if(finalReviewMode){
      J("比赛已结束，赛后复核模式不支持撤销","warning");
      return
    }
    if(Ue.value.length===0)return;
    const G=Tt("undo-snapshot");
    Ft.value=[...Ft.value,G],qn(Ue.value.pop())
  }
  function Ba(){
    if(finalReviewMode){
      J("比赛已结束，赛后复核模式不支持重做","warning");
      return
    }
    if(Ft.value.length===0)return;
    const G=Tt("redo-snapshot");
    Ue.value=[...Ue.value,G],qn(Ft.value.pop())
  }
  const we=$(()=>Ue.value.length>0),Z=$(()=>Ft.value.length>0);
  function fl(G){
    return G==="away"?k:zt
  }
  function cl(G){
    return G==="away"?$e:Ne
  }
  function Ot(G){
    const pe=G==="away"?Ie.value:Te.value;
    return Array.from({
      length:12
    }
    ,(tt,yt)=>{
      const In=pe[yt];
      if(!In)return null;
      const qt=Number(In.id);
      return Number.isFinite(qt)&&qt>0?qt:null
    }
    )
  }
  function jn(){
    k.value=Ot("away"),zt.value=Ot("home")
  }
  function Ia(){
    k.value.every(G=>G==null)&&(k.value=Ot("away")),zt.value.every(G=>G==null)&&(zt.value=Ot("home"))
  }
  function rn(G,pe,tt){
    if(pe<0||pe>=12||tt==null)return;
    const yt=Number(tt);
    if(!Number.isFinite(yt)||yt<=0)return;
    const In=fl(G).value;
    if(Number(In[pe])===yt)return;
    const qt=cl(G),Fa=qt.value[pe]??[];
    if(Fa.includes(yt))return;
    const dl=[...qt.value];
    dl[pe]=[...Fa,yt],qt.value=dl
  }
  function ut(){
    k.value=Array(12).fill(null),zt.value=Array(12).fill(null),$e.value=Array.from({
      length:12
    }
    ,()=>[]),Ne.value=Array.from({
      length:12
    }
    ,()=>[])
  }
  function Si(){
    Te.value=[],Ie.value=[],I.value=[],le.value=[],fe.value=null,Ae.value=null,ie.value=null,ke.value=null,Me.value=null,ve.value=null,i.value=[],dt.value=[],ut()
  }
  const on=$(()=>O.isGameEnd);
  let Jn=0;
  function un(){
    Jn=0
  }
  function $t(G){
    return Jn+=G,!0
  }
  function ki(){
    const G=Jn;
    return Jn=0,G
  }
  return{
    eventId:u,eventName:f,gameId:l,gameStarted:o,gameMode:_,initialBalls:R,initialStrikes:S,resetCountForNewBatter:F,loading:N,saveLoading:K,cloudSnapshotReloadLoading:M,isFullscreen:Le,teams:he,homeRoster:Be,awayRoster:oe,venueOptions:q,setupForm:X,homeTeam:ye,awayTeam:ae,gameState:O,teamsData:te,inningRuns:De,scoreAwayTotal:xe,scoreHomeTotal:Xe,homeLineup:Te,awayLineup:Ie,homeBench:I,awayBench:le,awayFieldingPitcherId:fe,homeFieldingPitcherId:Ae,awayFieldingPitcherRow:ie,homeFieldingPitcherRow:ke,awayLastDhAddedFromPoolId:Me,homeLastDhAddedFromPoolId:ve,awayUnavailablePlayerIds:i,homeUnavailablePlayerIds:dt,awayLineupStarterIds:k,homeLineupStarterIds:zt,awaySlotSubHistory:$e,homeSlotSubHistory:Ne,offenseRoster:Ye,batterIndex:Sa,currentBatter:ka,currentPitcher:yi,eventLog:wn,atBatSummaries:ln,playEvents:pn,earnedRunReconstruction,erDrawerVisible,applyEarnedRunTotals,strikeoutCreditGuard,pendingAtBatResultCode:Xn,pendingAtBatResultText:Yn,activeAbContext:sn,flowNotice:Kn,flowNoticeType:Pa,flowNoticeMeta:KnMeta,flowNoticeDismissible:KnDismiss,inningEndConfirmPending:Sn,liveGameHistory:Ue,liveGameRedoStack:Ft,canUndo:we,canRedo:Z,QUICK_PITCH_FADE_MS:Es,quickPitchFadeKey:wi,runnerPathAnimActive:ht,runnerPathAnimKey:xt,hitSprayFlyAnimActive:At,hitSprayFlyAnimTargetX:Ee,hitSprayFlyAnimTargetY:zn,hitSprayFlyAnimDuration:kn,hitSprayFlyAnimCurrentX:Ns,hitSprayFlyAnimCurrentY:rl,hitSprayHeatmapDialogVisible:ol,hitSprayHeatmapRecords:ot,game:Pn,gamePlayerStats:ul,resetAllState:Cn,saveState:Bn,undo:pl,redo:Ba,buildHistoryEntry:Tt,applyHistoryEntry:qn,snapshotLineupForHistory:Ca,lineupStarterIdsRef:fl,slotSubHistoryRef:cl,snapshotTeamLineupStarters:Ot,snapshotLineupStartersForBothTeams:jn,ensureLineupStartersCaptured:Ia,recordSlotSubstitution:rn,resetLineupStarterTracking:ut,resetRosterState:Si,resetPlayRunCredits:un,recordPlayRun:$t,consumePlayRunCredits:ki,isGameEnd:on
  }
  
}
);
function LgPick(options,title,message){
  return new Promise(resolve=>{
    let done=!1;
    const finish=v=>{
      if(done)return;
      done=!0;
      try{
        al.close()
      }
      catch{
        
      }
      resolve(v)
    };
    LgBox({
      title:title??"请选择",draggable:!0,
      message:da("div",null,[da("p",{
        style:{margin:"0 0 10px",lineHeight:"1.5",color:"var(--el-text-color-regular)"}
      },message??"请选择："),da("div",{
        style:{display:"flex",flexDirection:"column",gap:"8px"}
      },options.map(o=>da(mi,{
        style:{width:"100%",justifyContent:"flex-start"},onClick:()=>finish(o.key)
      },()=>o.label)))]),
      showConfirmButton:!1,showCancelButton:!1,showClose:!0,closeOnClickModal:!1,closeOnPressEscape:!0,
      beforeClose:(action,cb)=>{
        action==="close"&&finish(null);
        cb()
      }
    }).catch(()=>finish(null))
  }
  )
}
function qd(){
  const u=Bu();
  let substitutionLogMuted=!1;
  function f(S){
    const R=u.currentBatter;
    if(!R)return S;
    const F=`${R.name}:`,N=S.indexOf(F);
    if(N===-1)return S;
    const K=u.gameState.isTop?"away":"home",M=u.gameState.batterIndex[K]+1,V=R.number!=null&&R.number!==""?` (#${R.number})`:"";
    return`${S.slice(0,N)}第${M}棒 ${R.name}${V}:${S.slice(N+F.length)}`
  }
  function l(S,R,F){
    if(substitutionLogMuted)return;
    if(S.trim()==="比赛开始"){
      if(u.eventLog.some(M=>(Ts(ll(M))?.text??ll(M)).includes("比赛开始")))return;
      F={
        showInPbp:!1,...F
      }
      
    }
    const N=`[${new Date().toLocaleTimeString("zh-CN",{hour12:!1})}] [${u.gameState.inning}${u.gameState.isTop?"上":"下"}] ${f(S)}`,K=F?.showInPbp!==!1,VL=Array.isArray(F?.lines)?F.lines.filter(M=>typeof M=="string"&&M.trim()).map(M=>f(M)):[],CR=F?.customReason??null;
    R||!K||VL.length||CR?u.eventLog.unshift({
      head:N,...R?{
        tail:R
      }
      :{
        
      }
      ,...K?{
        
      }
      :{
        showInPbp:!1
      }
      ,...VL.length?{
        lines:VL
      }
      :{
        
      }
      ,...CR?{
        customReason:CR
      }
      :{
        
      }
      
    }
    ):u.eventLog.unshift(N)
  }
  function o(S,R="info",options){
    u.flowNotice=S,u.flowNoticeType=R,u.flowNoticeMeta=options?.meta??"",u.flowNoticeDismissible=!!options?.dismissOnOutside
  }
  function _(){
    u.flowNotice="",u.flowNoticeMeta="",u.flowNoticeDismissible=!1
  }
  return{
    addLog:l,showFlowNotice:o,clearFlowNotice:_,withCurrentBatterOrderInLog:f,setSubstitutionLogMuted:S=>{
      substitutionLogMuted=!!S
    }
  }
  
}
var Iu="bs-ball-live-pitch-menu-glyphs";
function jd(){
  try{
    const u=localStorage.getItem(Iu);
    if(u==="0")return!1;
    if(u==="1")return!0
  }
  catch{
    
  }
  return!0
}
function Jd(){
  const u=x(jd());
  return Ce(u,f=>{
    try{
      localStorage.setItem(Iu,f?"1":"0")
    }
    catch{
      
    }
    
  }
  ),{
    showPitchMenuOptionIcons:u
  }
  
}
function tl(u){
  if(!u)return"-";
  const f=u,l=u.number??f.jerseyNo??f.jerseyNumber??f.playerNo;
  if(l==null||l==="")return"-";
  const o=String(l).trim();
  return o.length?o:"-"
}
var su={
  lbl1B:"1B",lbl2B:"2B",lbl3B:"3B",lblFC:"FC",lblE:"E",lblFoul:"F",lblIPHR:"IPHR",lblO:"O",lblBI:"BI",lblHR:"HR",lblDP:"DP",lblTP:"TP",lblPFE:"PFE",lblG:"G",lblHG:"HG",lblFlyKind:"F",lblLD:"LD",lblBU:"BU",lblPF:"PF",lblBO:"BO",lblSAC:"SAC",lblLO:"LO",lblLOF:"LOF",lblPOPO:"PO",lblPOPOF:"POF"
};
function Zd(u){
  return u in su?su[u]:null
}
var em={
  "play:SH":"lblSAC","pitch:B":"ballB","pitch:S":"strikeLook","pitch:F":"foulF","pitch:FOUL_TIP_OUT":"tip","pitch:HBP":"hbp","pitch:INT_BALL":"ib","walk:IBB":"ibb","extra:CI":"ci","extra:BATTER_OUT_OTHER":"lblO","extra:PUT_ON":"puton","evt:COACH_TIMEOUT":"puton"
}
,tm={
  swing_miss:"swingK",dropped_3rd:"dk3",illegal:"ilp",dropped_3rd_swing:"swingK",dropped_3rd_look:"strikeLook",bip:"bat",bip_g:"lblG",bip_hg:"lblHG",bip_fly:"lblFlyKind",bip_ld:"lblLD",bip_bunt:"lblBU",bip_pop:"lblPF",bip_g_bo:"lblBO",bip_hg_bo:"lblBO",bip_fly_bo:"lblBO",bip_ld_bo:"lblBO",bip_bunt_bo:"lblBO",bip_bunt_sac:"lblSAC",bip_pop_bo:"lblBO"
};
function nm(u){
  const f=u.split(":");
  if(f[0]!=="bip"||f.length<2)return"empty";
  const l=f.indexOf("bo");
  if(l>=0){
    const o=f[l+1];
    if(o==="1"||o==="ns"||o==="pop"||o==="2"||o==="3"||o==="h")return"lblO";
    if(o==="dp")return"lblDP";
    if(o==="tp")return"lblTP";
    if(o==="lo")return"lblLO";
    if(o==="lof")return"lblLOF";
    if(o==="po")return"lblPOPO";
    if(o==="pof")return"lblPOPOF"
  }
  if(f.includes("sac")){
    const o=f[f.length-1];
    if(o==="e")return"lblE";
    if(o==="fc")return"lblFC"
  }
  return{
    "1b":"lbl1B","2b":"lbl2B","3b":"lbl3B",fc:"lblFC",e:"lblE",f:"lblFoul",iphr:"lblIPHR",bi:"lblBI",hr:"lblHR",o1:"lblO",o2:"lblO",o3:"lblO",oh:"lblO",fe:"lblFoul",pfe:"lblPFE",dp:"lblDP",tp:"lblTP"
  }
  [f[f.length-1]]??"empty"
}
function Fu(u){
  if(u.startsWith("open:"))return tm[u.slice(5)]??"empty";
  const f=em[u];
  return f||(u.startsWith("bip:")?nm(u):u.startsWith("dk3:")?"dk3":"empty")
}
var am={
  key:0,class:"pmg__disk pmg__disk--soft"
}
,lm={
  key:1,class:"pmg__disk pmg__disk--soft"
}
,im={
  key:2,class:"pmg__disk pmg__disk--strike"
}
,sm={
  key:3,class:"pmg__disk pmg__disk--soft"
}
,rm={
  key:4,class:"pmg__disk pmg__disk--soft"
}
,om={
  key:5,class:"pmg__pill"
}
,um={
  key:6,class:"pmg__pill"
}
,pm={
  key:7,class:"pmg__pill"
}
,fm={
  key:8,class:"pmg__disk pmg__disk--soft"
}
,cm={
  key:9,class:"pmg__pill"
}
,dm={
  key:10,class:"pmg__pill"
}
,mm={
  key:11,class:"pmg__pill"
}
,vm={
  key:12,class:"pmg__pill"
}
,gm={
  key:13,class:"pmg__disk pmg__disk--bat"
}
,bm={
  key:14,class:"pmg__empty"
}
,_m=Wn({
  __name:"PitchMenuGlyph",props:{
    variant:{
      
    }
    
  }
  ,setup(u){
    const f=td.BaseballBat,l=u,o=$(()=>Zd(l.variant));
    return(_,S)=>(h(),C("span",{
      class:re(["pmg",`pmg--${u.variant}`]),"aria-hidden":"true"
    }
    ,[o.value!=null?(h(),C("span",am,H(o.value),1)):u.variant==="ballB"?(h(),C("span",lm,"B")):u.variant==="strikeLook"?(h(),C("span",im,[...S[0]||(S[0]=[n("span",{
      class:"pmg__k-rev"
    }
    ,"K",-1)])])):u.variant==="swingK"?(h(),C("span",sm,"K")):u.variant==="foulF"?(h(),C("span",rm,"F")):u.variant==="hbp"?(h(),C("span",om,"HBP")):u.variant==="ib"?(h(),C("span",um,"IB")):u.variant==="ibb"?(h(),C("span",pm,"IBB")):u.variant==="ci"?(h(),C("span",fm,"C")):u.variant==="ilp"?(h(),C("span",cm,"?")):u.variant==="dk3"?(h(),C("span",dm,"D3")):u.variant==="tip"?(h(),C("span",mm,"FT")):u.variant==="puton"?(h(),C("span",vm,"PO")):u.variant==="bat"?(h(),C("span",gm,[(h(),Oe(Dc(c(f)),{
      class:"pmg__bat-icon"
    }
    ))])):(h(),C("span",bm))],2))
  }
  
}
),B=wa(_m,[["__scopeId","data-v-a7e01a2e"]]),Ps="bs-ball-panel-pos-";
function Tu(u,f,l){
  const o=x(null),_=x(null),S=x(!1);
  let R=0,F=0,N=0,K=0,M=null;
  function Le(){
    try{
      const le=localStorage.getItem(Ps+u);
      if(le){
        const{
          x:fe,y:Ae
        }
        =JSON.parse(le);
        typeof fe=="number"&&typeof Ae=="number"&&(o.value=fe,_.value=Ae)
      }
      
    }
    catch{
      
    }
    
  }
  function he(){
    if(o.value!==null&&_.value!==null)try{
      localStorage.setItem(Ps+u,JSON.stringify({
        x:o.value,y:_.value
      }
      ))
    }
    catch{
      
    }
    
  }
  function Be(){
    o.value=null,_.value=null;
    try{
      localStorage.removeItem(Ps+u)
    }
    catch{
      
    }
    
  }
  const oe=360,q=480;
  function X(le,fe){
    let Ae=M?.offsetWidth??0,ie=M?.offsetHeight??0;
    return Ae<=0&&(Ae=oe),ie<=0&&(ie=q),{
      x:Math.max(0,Math.min(le,window.innerWidth-Ae)),y:Math.max(0,Math.min(fe,window.innerHeight-ie))
    }
    
  }
  function ye(){
    if(o.value===null||_.value===null)return;
    const le=X(o.value,_.value);
    o.value=le.x,_.value=le.y
  }
  const ae=$(()=>{
    const le={
      position:"absolute"
    };
    return o.value!==null&&_.value!==null?(le.left=`${o.value}px`,le.top=`${_.value}px`):(le.left=`calc(50% + ${l?.value??0}px)`,le.top="50%",le.transform="translate(-50%, -50%)"),le
  }
  ),O=$(()=>S.value?"floating-panel--dragging":"");
  function te(le){
    M=le??null
  }
  function De(le){
    if(!f.value||!M||le.target.closest('button, [role="button"], .el-icon, input, select, textarea, a'))return;
    S.value=!0,R=le.clientX,F=le.clientY;
    const fe=M.getBoundingClientRect();
    N=fe.left,K=fe.top,(o.value===null||_.value===null)&&(o.value=fe.left,_.value=fe.top,N=fe.left,K=fe.top),le.preventDefault()
  }
  function xe(le){
    if(!S.value)return;
    const fe=le.clientX-R,Ae=le.clientY-F,ie=X(N+fe,K+Ae);
    o.value=ie.x,_.value=ie.y
  }
  function Xe(){
    S.value&&(S.value=!1,he())
  }
  function Te(){
    Be()
  }
  Ce(f,le=>{
    le&&He(()=>{
      requestAnimationFrame(()=>{
        if(o.value===null&&_.value===null)return;
        const fe=X(o.value,_.value);
        (fe.x!==o.value||fe.y!==_.value)&&(o.value=fe.x,_.value=fe.y,he())
      }
      )
    }
    )
  }
  );
  let Ie=null;
  function I(){
    Ie!=null&&clearTimeout(Ie),Ie=setTimeout(()=>{
      Ie=null,ye(),he()
    }
    ,200)
  }
  return Le(),As(()=>{
    document.addEventListener("mousemove",xe),document.addEventListener("mouseup",Xe),window.addEventListener("resize",I)
  }
  ),yu(()=>{
    document.removeEventListener("mousemove",xe),document.removeEventListener("mouseup",Xe),window.removeEventListener("resize",I),Ie!=null&&(clearTimeout(Ie),Ie=null)
  }
  ),{
    panelStyle:ae,dragCursorClass:O,isDragging:S,bindPanel:te,onHeaderMouseDown:De,onHeaderDblClick:Te,clearPosition:Be
  }
  
}
var hm=["aria-label"],ym={
  key:0,class:"lgpfm__head-pulse-runway lgpfm__head-pulse-runway--active","aria-hidden":"true"
}
,wm={
  class:"lgpfm__head-slot"
}
,Sm={
  class:"lgpfm__head-slot lgpfm__head-slot--end"
}
,km=["disabled"],Pm={
  key:1,class:"lgpfm__route"
}
,Cm={
  key:2,class:"lgpfm__scroll"
}
,Bm={
  key:0,class:"lgpfm__more"
}
,Im={
  key:3,class:"lgpfm__scroll"
}
,Fm={
  key:4,class:"lgpfm__scroll"
}
,Tm={
  key:5,class:"lgpfm__scroll"
}
,$m={
  key:6,class:"lgpfm__scroll"
}
,Rm={
  key:7,class:"lgpfm__scroll"
}
,xm={
  key:8,class:"lgpfm__scroll"
}
,Am={
  key:9,class:"lgpfm__scroll"
}
,Om={
  key:10,class:"lgpfm__scroll"
}
,Lm={
  key:11,class:"lgpfm__scroll"
}
,Em={
  key:12,class:"lgpfm__scroll"
}
,Nm={
  key:13,class:"lgpfm__scroll"
}
,Hm={
  key:14,class:"lgpfm__scroll"
}
,Dm={
  key:15,class:"lgpfm__scroll"
}
,Mm={
  key:16,class:"lgpfm__scroll"
}
,Um={
  key:17,class:"lgpfm__scroll"
}
,Gm={
  key:18,class:"lgpfm__scroll"
}
,Vm={
  key:19,class:"lgpfm__scroll"
}
,Wm={
  key:20,class:"lgpfm__scroll"
}
,Xm={
  key:21,class:"lgpfm__scroll"
}
,Ym={
  class:"lgpfm__foot"
}
,Km=Wn({
  __name:"LiveGamePitchFloatingMenu",props:{
    visible:{
      type:Boolean
    }
    ,pitchPlayDisabled:{
      type:Boolean
    }
    ,showFoulTipOut:{
      type:Boolean
    }
    ,showDroppedThirdStrike:{
      type:Boolean
    }
    ,showDk3OtherRunnerOut:{
      type:Boolean
    }
    ,initialPanelStack:{
      default:null
    }
    ,showMenuOptionIcons:{
      type:Boolean,default:!0
    }
    ,canUndo:{
      type:Boolean,default:!1
    }
    ,blockClickMsAfterOpen:{
      default:0
    }
    ,centerOffsetX:{
      default:0
    }
    ,runnerCountOnBase:{
      default:0
    }
    ,currentOuts:{
      default:0
    }
    ,firstBaseOccupied:{
      type:Boolean,default:!1
    }
    ,secondBaseOccupied:{
      type:Boolean,default:!1
    }
    ,runnerOnThird:{
      type:Boolean,default:!1
    }
    
  }
  ,emits:["close","command","undo"],setup(u,{
    emit:f
  }
  ){
    const l="/bs-ball/icons/baseball-color.svg",o=Fu,_=u,S=f,R=x(["root"]),F=x(!1);
    let N=null,K=0;
    const M=$(()=>R.value[R.value.length-1]??"root"),Le=$(()=>R.value.length>1),he=$(()=>Number(_.runnerCountOnBase??0)>=1),Be=$(()=>Number(_.currentOuts??0)<2&&!!_.firstBaseOccupied),oe=$(()=>Number(_.currentOuts??0)===0&&!!_.firstBaseOccupied&&!!_.secondBaseOccupied),q=bi(_,"centerOffsetX"),{
      panelStyle:X,dragCursorClass:ye,bindPanel:ae,onHeaderMouseDown:O,onHeaderDblClick:te
    }
    =Tu("pitch-menu",bi(_,"visible"),q),De={
      illegal:"不合法投球",put_on:"保送上垒",dropped_3rd:"漏接三振",dropped_3rd_swing:"挥空",dropped_3rd_look:"目送（判进好球）",bip:"界内击球",bip_g:"滚地球",bip_g_bo:"出局",bip_hg:"强袭滚地球",bip_hg_bo:"出局",bip_fly:"飞球",bip_fly_bo:"出局",bip_ld:"平飞球",bip_ld_bo:"出局",bip_bunt:"短打",bip_bunt_bo:"出局",bip_bunt_sac:"牺牲短打",bip_pop:"内野高飞球",bip_pop_bo:"出局"
    }
    ,xe=$(()=>{
      const ve=R.value;
      return ve.length<=1?"":ve.filter(i=>i!=="root").map(i=>De[i]??i).join(" > ")
    }
    ),Xe=$(()=>{
      const ve=xe.value;
      return ve?`投球与裁定，${ve}`:"投球与裁定"
    }
    );
    Ce(()=>_.visible,ve=>{
      if(!ve){
        F.value=!1,N!=null&&(clearTimeout(N),N=null);
        return
      }
      const i=_.initialPanelStack;
      R.value=i&&i.length>0?[...i]:["root"],K=performance.now()+Math.max(0,Number(_.blockClickMsAfterOpen??0))
    }
    );
    function Te(){
      S("close")
    }
    function Ie(ve){
      ve.stopPropagation()
    }
    function I(ve){
      performance.now()<K||(ve!=="evt:COACH_TIMEOUT"&&Ae(),S("command",ve),ve==="evt:COACH_TIMEOUT"&&S("close"))
    }
    function Ae(){
      F.value=!1,requestAnimationFrame(()=>{
        F.value=!0
      }
      ),N!=null&&clearTimeout(N),N=setTimeout(()=>{
        N=null,F.value=!1
      }
      ,760)
    }
    function ie(ve){
      R.value=[...R.value,ve]
    }
    function ke(){
      R.value.length<=1||(R.value=R.value.slice(0,-1))
    }
    function Me(){
      _.pitchPlayDisabled||ie("bip")
    }
    return(ve,i)=>{
      const dt=xs;
      return h(),Oe(gi,{
        to:"body"
      }
      ,[Vn(n("div",{
        class:re(["lgpfm",{
          "lgpfm--no-menu-icons":!u.showMenuOptionIcons
        }
        ])
      }
      ,[n("div",{
        class:"lgpfm__backdrop",onClick:Te
      }
      ),n("div",{
        class:re(["lgpfm__panel",c(ye)]),style:ba(c(X)),ref:c(ae),role:"dialog","aria-label":Xe.value,onClick:Ie
      }
      ,[F.value?(h(),C("div",ym,[n("img",{
        class:"lgpfm__head-pulse-ball",src:l,alt:""
      }
      )])):W("",!0),n("header",{
        class:"lgpfm__head",onMousedown:i[2]||(i[2]=(...k)=>c(O)&&c(O)(...k)),onDblclick:i[3]||(i[3]=(...k)=>c(te)&&c(te)(...k))
      }
      ,[n("div",wm,[Le.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__back",onClick:ke
      }
      ,[v(dt,null,{
        default:L(()=>[v(c(Su))]),_:1
      }
      ),i[139]||(i[139]=n("span",null,"返回",-1))])):W("",!0)]),i[141]||(i[141]=n("h2",{
        class:"lgpfm__title"
      }
      ,"投球与裁定",-1)),n("div",Sm,[n("button",{
        type:"button",class:"lgpfm__head-icon","aria-label":"撤销",disabled:!u.canUndo,onClick:i[0]||(i[0]=k=>S("undo"))
      }
      ,[...i[140]||(i[140]=[n("span",{
        class:"lgpfm__head-icon-glyph","aria-hidden":"true"
      }
      ,"↩",-1)])],8,km),n("button",{
        type:"button",class:"lgpfm__head-close","aria-label":"关闭",onClick:i[1]||(i[1]=k=>S("close"))
      }
      ,[v(dt,null,{
        default:L(()=>[v(c(nl))]),_:1
      }
      )])])],32),xe.value?(h(),C("p",Pm,H(xe.value),1)):W("",!0),M.value==="root"?(h(),C("div",Cm,[n("button",{
        type:"button",class:"lgpfm__item",onClick:i[4]||(i[4]=k=>I("pitch:B"))
      }
      ,[v(B,{
        variant:c(o)("pitch:B")
      }
      ,null,8,["variant"]),i[142]||(i[142]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"坏球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[5]||(i[5]=k=>I("pitch:S"))
      }
      ,[v(B,{
        variant:c(o)("pitch:S")
      }
      ,null,8,["variant"]),i[143]||(i[143]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"判进好球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Called Strike")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[6]||(i[6]=k=>I("pitch:SM"))
      }
      ,[v(B,{
        variant:c(o)("open:swing_miss")
      }
      ,null,8,["variant"]),i[144]||(i[144]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"挥空"),n("span",{
        class:"lgpfm__en"
      }
      ,"Swing & Miss")],-1))]),u.showDroppedThirdStrike?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[7]||(i[7]=k=>ie("dropped_3rd"))
      }
      ,[v(B,{
        variant:c(o)("open:dropped_3rd")
      }
      ,null,8,["variant"]),i[145]||(i[145]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"漏接三振"),n("span",{
        class:"lgpfm__en"
      }
      ,"Dropped 3rd Strike")],-1)),i[146]||(i[146]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))])):W("",!0),i[160]||(i[160]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[8]||(i[8]=k=>I("pitch:F"))
      }
      ,[v(B,{
        variant:c(o)("pitch:F")
      }
      ,null,8,["variant"]),i[147]||(i[147]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:re(["lgpfm__item","lgpfm__item--has-more",{
          "lgpfm__item--disabled":u.pitchPlayDisabled
        }
        ]),onClick:Me
      }
      ,[v(B,{
        variant:c(o)("open:bip")
      }
      ,null,8,["variant"]),i[148]||(i[148]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn lgpfm__cn--bip"
      }
      ,"击出"),n("span",{
        class:"lgpfm__en"
      }
      ,"Ball In Play")],-1)),i[149]||(i[149]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))],2),u.showFoulTipOut?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[9]||(i[9]=k=>I("pitch:FOUL_TIP_OUT"))
      }
      ,[v(B,{
        variant:c(o)("pitch:FOUL_TIP_OUT")
      }
      ,null,8,["variant"]),i[150]||(i[150]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外指尖被接杀（两好球）"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Tip Out")],-1))])):W("",!0),i[161]||(i[161]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[10]||(i[10]=k=>I("pitch:HBP"))
      }
      ,[v(B,{
        variant:c(o)("pitch:HBP")
      }
      ,null,8,["variant"]),i[151]||(i[151]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"触身球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Hit By Pitch")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[11]||(i[11]=k=>I("pitch:INT_BALL"))
      }
      ,[v(B,{
        variant:c(o)("pitch:INT_BALL")
      }
      ,null,8,["variant"]),i[152]||(i[152]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"故意坏球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Intentional Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--accent",onClick:i[12]||(i[12]=k=>I("walk:IBB"))
      }
      ,[v(B,{
        variant:c(o)("walk:IBB")
      }
      ,null,8,["variant"]),i[153]||(i[153]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"故意四坏保送"),n("span",{
        class:"lgpfm__en"
      }
      ,"Intentional Walk")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--warn",onClick:i[13]||(i[13]=k=>I("extra:CI"))
      }
      ,[v(B,{
        variant:c(o)("extra:CI")
      }
      ,null,8,["variant"]),i[154]||(i[154]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"捕手妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"C. Interference")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[305]||(i[305]=k=>I("evt:BK"))
      }
      ,[v(B,{
        variant:c(o)("open:illegal")
      }
      ,null,8,["variant"]),i[306]||(i[306]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"投手犯规 / 不合法投球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Balk / Illegal Pitch")],-1))]),i[162]||(i[162]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[15]||(i[15]=k=>I("evt:COACH_TIMEOUT"))
      }
      ,[v(B,{
        variant:c(o)("evt:COACH_TIMEOUT")
      }
      ,null,8,["variant"]),i[156]||(i[156]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"教练暂停"),n("span",{
        class:"lgpfm__en"
      }
      ,"Coach Timeout")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[16]||(i[16]=k=>I("extra:BATTER_OUT_OTHER"))
      }
      ,[v(B,{
        variant:c(o)("extra:BATTER_OUT_OTHER")
      }
      ,null,8,["variant"]),i[157]||(i[157]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局（其他）"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out: Other")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[17]||(i[17]=k=>ie("put_on"))
      }
      ,[v(B,{
        variant:c(o)("extra:PUT_ON")
      }
      ,null,8,["variant"]),i[158]||(i[158]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"保送上垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Put On Base")],-1)),i[159]||(i[159]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))])])):M.value==="put_on"?(h(),C("div",Im,[n("button",{
        type:"button",class:"lgpfm__item",onClick:i[18]||(i[18]=k=>I("puton:1"))
      }
      ,[v(B,{
        variant:c(o)("extra:PUT_ON")
      }
      ,null,8,["variant"]),i[163]||(i[163]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"进一垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Advance to 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[19]||(i[19]=k=>I("puton:2"))
      }
      ,[v(B,{
        variant:c(o)("extra:PUT_ON")
      }
      ,null,8,["variant"]),i[164]||(i[164]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"进二垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Advance to 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[20]||(i[20]=k=>I("puton:3"))
      }
      ,[v(B,{
        variant:c(o)("extra:PUT_ON")
      }
      ,null,8,["variant"]),i[165]||(i[165]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"进三垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Advance to 3rd")],-1))])])):M.value==="dropped_3rd"?(h(),C("div",Tm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[21]||(i[21]=k=>ie("dropped_3rd_swing"))
      }
      ,[v(B,{
        variant:c(o)("open:dropped_3rd_swing")
      }
      ,null,8,["variant"]),i[168]||(i[168]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"挥空三振"),n("span",{
        class:"lgpfm__en"
      }
      ,"Swinging")],-1)),i[169]||(i[169]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[22]||(i[22]=k=>ie("dropped_3rd_look"))
      }
      ,[v(B,{
        variant:c(o)("open:dropped_3rd_look")
      }
      ,null,8,["variant"]),i[170]||(i[170]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"目送三振"),n("span",{
        class:"lgpfm__en"
      }
      ,"Looking")],-1)),i[171]||(i[171]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))])])):M.value==="dropped_3rd_swing"?(h(),C("div",$m,[n("button",{
        type:"button",class:"lgpfm__item",onClick:i[23]||(i[23]=k=>I("dk3:sw:wp"))
      }
      ,[v(B,{
        variant:c(o)("dk3:sw:wp")
      }
      ,null,8,["variant"]),i[172]||(i[172]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"暴投上一垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on First (WP)")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[24]||(i[24]=k=>I("dk3:sw:pb"))
      }
      ,[v(B,{
        variant:c(o)("dk3:sw:pb")
      }
      ,null,8,["variant"]),i[173]||(i[173]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"捕逸上一垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on First (PB)")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:k=>I("dk3:sw:e")
      }
      ,[v(B,{
        variant:c(o)("dk3:sw:e")
      }
      ,null,8,["variant"]),n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"守备失误上一垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on First (E)")])]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[25]||(i[25]=k=>I("dk3:sw:o1"))
      }
      ,[v(B,{
        variant:c(o)("dk3:sw:o1")
      }
      ,null,8,["variant"]),i[174]||(i[174]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"在一垒出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out at 1st")],-1))])])):M.value==="dropped_3rd_look"?(h(),C("div",Rm,[n("button",{
        type:"button",class:"lgpfm__item",onClick:i[27]||(i[27]=k=>I("dk3:lk:pb"))
      }
      ,[v(B,{
        variant:c(o)("dk3:lk:pb")
      }
      ,null,8,["variant"]),i[176]||(i[176]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"捕逸上一垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on First (PB)")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:k=>I("dk3:lk:e")
      }
      ,[v(B,{
        variant:c(o)("dk3:lk:e")
      }
      ,null,8,["variant"]),n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"守备失误上一垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on First (E)")])]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[28]||(i[28]=k=>I("dk3:lk:o1"))
      }
      ,[v(B,{
        variant:c(o)("dk3:lk:o1")
      }
      ,null,8,["variant"]),i[177]||(i[177]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"在一垒出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out at 1st")],-1))])])):M.value==="bip"?(h(),C("div",xm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[29]||(i[29]=k=>ie("bip_g"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_g")
      }
      ,null,8,["variant"]),i[178]||(i[178]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"滚地球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Ground Ball")],-1)),i[179]||(i[179]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[30]||(i[30]=k=>ie("bip_hg"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_hg")
      }
      ,null,8,["variant"]),i[180]||(i[180]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"强袭滚地球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Hard Ground Ball")],-1)),i[181]||(i[181]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[31]||(i[31]=k=>ie("bip_fly"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_fly")
      }
      ,null,8,["variant"]),i[182]||(i[182]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"飞球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fly Ball")],-1)),i[183]||(i[183]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[32]||(i[32]=k=>ie("bip_ld"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_ld")
      }
      ,null,8,["variant"]),i[184]||(i[184]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"平飞球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Line Drive")],-1)),i[185]||(i[185]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[33]||(i[33]=k=>ie("bip_bunt"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_bunt")
      }
      ,null,8,["variant"]),i[186]||(i[186]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"短打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Bunt")],-1)),i[187]||(i[187]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[34]||(i[34]=k=>ie("bip_pop"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_pop")
      }
      ,null,8,["variant"]),i[188]||(i[188]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"内野高飞球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Pop Fly")],-1)),i[189]||(i[189]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))])])):M.value==="bip_g"?(h(),C("div",Am,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more lgpfm__item--red-title",onClick:i[35]||(i[35]=k=>ie("bip_g_bo"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_g_bo")
      }
      ,null,8,["variant"]),i[190]||(i[190]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out")],-1)),i[191]||(i[191]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),i[202]||(i[202]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[36]||(i[36]=k=>I("bip:g:1b"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:1b")
      }
      ,null,8,["variant"]),i[192]||(i[192]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Single")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[37]||(i[37]=k=>I("bip:g:2b"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:2b")
      }
      ,null,8,["variant"]),i[193]||(i[193]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[38]||(i[38]=k=>I("bip:g:3b"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:3b")
      }
      ,null,8,["variant"]),i[194]||(i[194]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[39]||(i[39]=k=>I("bip:g:iphr"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:iphr")
      }
      ,null,8,["variant"]),i[195]||(i[195]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"场内全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"In-the-park Home Run")],-1))]),he.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item",onClick:i[40]||(i[40]=k=>I("bip:g:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:fc")
      }
      ,null,8,["variant"]),i[196]||(i[196]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"野手选择"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fielder's Choice")],-1))])):W("",!0),Be.value?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[41]||(i[41]=k=>I("bip:g:dp"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:dp")
      }
      ,null,8,["variant"]),i[197]||(i[197]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"双杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double Play")],-1))])):W("",!0),oe.value?(h(),C("button",{
        key:2,type:"button",class:"lgpfm__item",onClick:i[42]||(i[42]=k=>I("bip:g:tp"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:tp")
      }
      ,null,8,["variant"]),i[198]||(i[198]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple Play")],-1))])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[43]||(i[43]=k=>I("bip:g:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:e")
      }
      ,null,8,["variant"]),i[199]||(i[199]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[44]||(i[44]=k=>I("bip:g:f"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:f")
      }
      ,null,8,["variant"]),i[200]||(i[200]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[45]||(i[45]=k=>I("bip:g:bi"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:bi")
      }
      ,null,8,["variant"]),i[201]||(i[201]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"击球员妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Interference")],-1))])])):M.value==="bip_g_bo"?(h(),C("div",Om,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[46]||(i[46]=k=>I("bip:g:bo:1"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:bo:1")
      }
      ,null,8,["variant"]),i[203]||(i[203]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[47]||(i[47]=k=>I("bip:g:bo:2"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:bo:2")
      }
      ,null,8,["variant"]),i[204]||(i[204]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[48]||(i[48]=k=>I("bip:g:bo:3"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:bo:3")
      }
      ,null,8,["variant"]),i[205]||(i[205]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 3rd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[49]||(i[49]=k=>I("bip:g:bo:h"))
      }
      ,[v(B,{
        variant:c(o)("bip:g:bo:h")
      }
      ,null,8,["variant"]),i[206]||(i[206]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"本垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at Home")],-1))])])):M.value==="bip_hg"?(h(),C("div",Lm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more lgpfm__item--red-title",onClick:i[50]||(i[50]=k=>ie("bip_hg_bo"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_hg_bo")
      }
      ,null,8,["variant"]),i[207]||(i[207]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out")],-1)),i[208]||(i[208]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),i[219]||(i[219]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[51]||(i[51]=k=>I("bip:hg:1b"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:1b")
      }
      ,null,8,["variant"]),i[209]||(i[209]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Single")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[52]||(i[52]=k=>I("bip:hg:2b"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:2b")
      }
      ,null,8,["variant"]),i[210]||(i[210]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[53]||(i[53]=k=>I("bip:hg:3b"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:3b")
      }
      ,null,8,["variant"]),i[211]||(i[211]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[54]||(i[54]=k=>I("bip:hg:iphr"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:iphr")
      }
      ,null,8,["variant"]),i[212]||(i[212]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"场内全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"In-the-park Home Run")],-1))]),he.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item",onClick:i[55]||(i[55]=k=>I("bip:hg:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:fc")
      }
      ,null,8,["variant"]),i[213]||(i[213]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"野手选择"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fielder's Choice")],-1))])):W("",!0),Be.value?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[56]||(i[56]=k=>I("bip:hg:dp"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:dp")
      }
      ,null,8,["variant"]),i[214]||(i[214]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"双杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double Play")],-1))])):W("",!0),oe.value?(h(),C("button",{
        key:2,type:"button",class:"lgpfm__item",onClick:i[57]||(i[57]=k=>I("bip:hg:tp"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:tp")
      }
      ,null,8,["variant"]),i[215]||(i[215]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple Play")],-1))])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[58]||(i[58]=k=>I("bip:hg:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:e")
      }
      ,null,8,["variant"]),i[216]||(i[216]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[59]||(i[59]=k=>I("bip:hg:f"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:f")
      }
      ,null,8,["variant"]),i[217]||(i[217]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[60]||(i[60]=k=>I("bip:hg:bi"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:bi")
      }
      ,null,8,["variant"]),i[218]||(i[218]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"击球员妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Interference")],-1))])])):M.value==="bip_hg_bo"?(h(),C("div",Em,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[61]||(i[61]=k=>I("bip:hg:o1"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:o1")
      }
      ,null,8,["variant"]),i[220]||(i[220]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[62]||(i[62]=k=>I("bip:hg:o2"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:o2")
      }
      ,null,8,["variant"]),i[221]||(i[221]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[63]||(i[63]=k=>I("bip:hg:o3"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:o3")
      }
      ,null,8,["variant"]),i[222]||(i[222]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 3rd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[64]||(i[64]=k=>I("bip:hg:oh"))
      }
      ,[v(B,{
        variant:c(o)("bip:hg:oh")
      }
      ,null,8,["variant"]),i[223]||(i[223]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"本垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at Home")],-1))])])):M.value==="bip_fly"?(h(),C("div",Nm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more lgpfm__item--red-title",onClick:i[65]||(i[65]=k=>ie("bip_fly_bo"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_fly_bo")
      }
      ,null,8,["variant"]),i[224]||(i[224]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out")],-1)),i[225]||(i[225]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),i[239]||(i[239]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),u.currentOuts<2&&u.runnerOnThird?(h(),C("button",{
        key:3,type:"button",class:"lgpfm__item",onClick:i[307]||(i[307]=k=>I("bip:fly:sf"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:sf")
      }
      ,null,8,["variant"]),n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"高飞牺牲（SF）"),n("span",{
        class:"lgpfm__en"
      }
      ,"Sacrifice Fly")])])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[66]||(i[66]=k=>I("bip:fly:1b"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:1b")
      }
      ,null,8,["variant"]),i[226]||(i[226]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Single")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[67]||(i[67]=k=>I("bip:fly:2b"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:2b")
      }
      ,null,8,["variant"]),i[227]||(i[227]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[68]||(i[68]=k=>I("bip:fly:3b"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:3b")
      }
      ,null,8,["variant"]),i[228]||(i[228]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[69]||(i[69]=k=>I("bip:fly:hr"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:hr")
      }
      ,null,8,["variant"]),i[229]||(i[229]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Home Run")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[70]||(i[70]=k=>I("bip:fly:iphr"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:iphr")
      }
      ,null,8,["variant"]),i[230]||(i[230]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"场内全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"In-the-park Home Run")],-1))]),he.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item",onClick:i[71]||(i[71]=k=>I("bip:fly:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:fc")
      }
      ,null,8,["variant"]),i[231]||(i[231]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"野手选择"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fielder's Choice")],-1))])):W("",!0),Be.value?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[72]||(i[72]=k=>I("bip:fly:dp"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:dp")
      }
      ,null,8,["variant"]),i[232]||(i[232]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"双杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double Play")],-1))])):W("",!0),oe.value?(h(),C("button",{
        key:2,type:"button",class:"lgpfm__item",onClick:i[73]||(i[73]=k=>I("bip:fly:tp"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:tp")
      }
      ,null,8,["variant"]),i[233]||(i[233]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple Play")],-1))])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[74]||(i[74]=k=>I("bip:fly:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:e")
      }
      ,null,8,["variant"]),i[234]||(i[234]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[75]||(i[75]=k=>I("bip:fly:sac:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:sac:e")
      }
      ,null,8,["variant"]),i[235]||(i[235]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误 + 牺牲打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error + Sac")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[76]||(i[76]=k=>I("bip:fly:f"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:f")
      }
      ,null,8,["variant"]),i[236]||(i[236]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[77]||(i[77]=k=>I("bip:fly:fe"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:fe")
      }
      ,null,8,["variant"]),i[237]||(i[237]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球 + 失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball + Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[78]||(i[78]=k=>I("bip:fly:bi"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:bi")
      }
      ,null,8,["variant"]),i[238]||(i[238]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"击球员妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Interference")],-1))])])):M.value==="bip_fly_bo"?(h(),C("div",Hm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[79]||(i[79]=k=>I("bip:fly:o1"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:o1")
      }
      ,null,8,["variant"]),i[240]||(i[240]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[80]||(i[80]=k=>I("bip:fly:o2"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:o2")
      }
      ,null,8,["variant"]),i[241]||(i[241]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[81]||(i[81]=k=>I("bip:fly:o3"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:o3")
      }
      ,null,8,["variant"]),i[242]||(i[242]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 3rd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[82]||(i[82]=k=>I("bip:fly:oh"))
      }
      ,[v(B,{
        variant:c(o)("bip:fly:oh")
      }
      ,null,8,["variant"]),i[243]||(i[243]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"本垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at Home")],-1))])])):M.value==="bip_ld"?(h(),C("div",Dm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more lgpfm__item--red-title",onClick:i[83]||(i[83]=k=>ie("bip_ld_bo"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_ld_bo")
      }
      ,null,8,["variant"]),i[244]||(i[244]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out")],-1)),i[245]||(i[245]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),i[259]||(i[259]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[84]||(i[84]=k=>I("bip:ld:1b"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:1b")
      }
      ,null,8,["variant"]),i[246]||(i[246]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Single")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[85]||(i[85]=k=>I("bip:ld:2b"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:2b")
      }
      ,null,8,["variant"]),i[247]||(i[247]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[86]||(i[86]=k=>I("bip:ld:3b"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:3b")
      }
      ,null,8,["variant"]),i[248]||(i[248]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[87]||(i[87]=k=>I("bip:ld:hr"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:hr")
      }
      ,null,8,["variant"]),i[249]||(i[249]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Home Run")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[88]||(i[88]=k=>I("bip:ld:iphr"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:iphr")
      }
      ,null,8,["variant"]),i[250]||(i[250]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"场内全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"In-the-park Home Run")],-1))]),he.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item",onClick:i[89]||(i[89]=k=>I("bip:ld:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:fc")
      }
      ,null,8,["variant"]),i[251]||(i[251]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"野手选择"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fielder's Choice")],-1))])):W("",!0),Be.value?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[90]||(i[90]=k=>I("bip:ld:dp"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:dp")
      }
      ,null,8,["variant"]),i[252]||(i[252]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"双杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double Play")],-1))])):W("",!0),oe.value?(h(),C("button",{
        key:2,type:"button",class:"lgpfm__item",onClick:i[91]||(i[91]=k=>I("bip:ld:tp"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:tp")
      }
      ,null,8,["variant"]),i[253]||(i[253]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple Play")],-1))])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[92]||(i[92]=k=>I("bip:ld:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:e")
      }
      ,null,8,["variant"]),i[254]||(i[254]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[93]||(i[93]=k=>I("bip:ld:sac:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:sac:e")
      }
      ,null,8,["variant"]),i[255]||(i[255]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误 + 牺牲打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error + Sac")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[94]||(i[94]=k=>I("bip:ld:f"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:f")
      }
      ,null,8,["variant"]),i[256]||(i[256]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[95]||(i[95]=k=>I("bip:ld:fe"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:fe")
      }
      ,null,8,["variant"]),i[257]||(i[257]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球 + 失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball + Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[96]||(i[96]=k=>I("bip:ld:bi"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:bi")
      }
      ,null,8,["variant"]),i[258]||(i[258]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"击球员妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Interference")],-1))])])):M.value==="bip_ld_bo"?(h(),C("div",Mm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[97]||(i[97]=k=>I("bip:ld:o1"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:o1")
      }
      ,null,8,["variant"]),i[260]||(i[260]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[98]||(i[98]=k=>I("bip:ld:o2"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:o2")
      }
      ,null,8,["variant"]),i[261]||(i[261]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[99]||(i[99]=k=>I("bip:ld:o3"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:o3")
      }
      ,null,8,["variant"]),i[262]||(i[262]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 3rd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[100]||(i[100]=k=>I("bip:ld:oh"))
      }
      ,[v(B,{
        variant:c(o)("bip:ld:oh")
      }
      ,null,8,["variant"]),i[263]||(i[263]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"本垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at Home")],-1))])])):M.value==="bip_bunt"?(h(),C("div",Um,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more lgpfm__item--red-title",onClick:i[101]||(i[101]=k=>ie("bip_bunt_bo"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_bunt_bo")
      }
      ,null,8,["variant"]),i[264]||(i[264]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out")],-1)),i[265]||(i[265]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),he.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item lgpfm__item--has-more",onClick:i[102]||(i[102]=k=>ie("bip_bunt_sac"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_bunt_sac")
      }
      ,null,8,["variant"]),i[266]||(i[266]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"牺牲短打（安全）"),n("span",{
        class:"lgpfm__en"
      }
      ,"Sac Bunt (Safe)")],-1)),i[267]||(i[267]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))])):W("",!0),u.currentOuts<2&&he.value?(h(),C("button",{
        key:4,type:"button",class:"lgpfm__item",onClick:i[308]||(i[308]=k=>I("bip:b:sh"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:sh")
      }
      ,null,8,["variant"]),n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"牺牲触击（SH）"),n("span",{
        class:"lgpfm__en"
      }
      ,"Sacrifice Bunt")])])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[103]||(i[103]=k=>I("bip:b:1b"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:1b")
      }
      ,null,8,["variant"]),i[268]||(i[268]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Single")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[104]||(i[104]=k=>I("bip:b:2b"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:2b")
      }
      ,null,8,["variant"]),i[269]||(i[269]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[105]||(i[105]=k=>I("bip:b:3b"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:3b")
      }
      ,null,8,["variant"]),i[270]||(i[270]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[106]||(i[106]=k=>I("bip:b:iphr"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:iphr")
      }
      ,null,8,["variant"]),i[271]||(i[271]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"场内全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"In-the-park Home Run")],-1))]),he.value?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[107]||(i[107]=k=>I("bip:b:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:fc")
      }
      ,null,8,["variant"]),i[272]||(i[272]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"野手选择"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fielder's Choice")],-1))])):W("",!0),Be.value?(h(),C("button",{
        key:2,type:"button",class:"lgpfm__item",onClick:i[108]||(i[108]=k=>I("bip:b:dp"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:dp")
      }
      ,null,8,["variant"]),i[273]||(i[273]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"双杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double Play")],-1))])):W("",!0),oe.value?(h(),C("button",{
        key:3,type:"button",class:"lgpfm__item",onClick:i[109]||(i[109]=k=>I("bip:b:tp"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:tp")
      }
      ,null,8,["variant"]),i[274]||(i[274]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple Play")],-1))])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[110]||(i[110]=k=>I("bip:b:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:e")
      }
      ,null,8,["variant"]),i[275]||(i[275]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[111]||(i[111]=k=>I("bip:b:f"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:f")
      }
      ,null,8,["variant"]),i[276]||(i[276]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[112]||(i[112]=k=>I("bip:b:fe"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:fe")
      }
      ,null,8,["variant"]),i[277]||(i[277]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球 + 失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball + Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[113]||(i[113]=k=>I("bip:b:bi"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:bi")
      }
      ,null,8,["variant"]),i[278]||(i[278]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"击球员妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Interference")],-1))])])):M.value==="bip_bunt_bo"?(h(),C("div",Gm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[114]||(i[114]=k=>I("bip:b:o1"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:o1")
      }
      ,null,8,["variant"]),i[279]||(i[279]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[115]||(i[115]=k=>I("bip:b:o2"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:o2")
      }
      ,null,8,["variant"]),i[280]||(i[280]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[116]||(i[116]=k=>I("bip:b:o3"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:o3")
      }
      ,null,8,["variant"]),i[281]||(i[281]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 3rd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[117]||(i[117]=k=>I("bip:b:oh"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:oh")
      }
      ,null,8,["variant"]),i[282]||(i[282]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"本垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at Home")],-1))])])):M.value==="bip_bunt_sac"?(h(),C("div",Vm,[n("button",{
        type:"button",class:"lgpfm__item",onClick:i[118]||(i[118]=k=>I("bip:b:sac:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:sac:e")
      }
      ,null,8,["variant"]),i[283]||(i[283]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"因失误安全上垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[119]||(i[119]=k=>I("bip:b:sac:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:b:sac:fc")
      }
      ,null,8,["variant"]),i[284]||(i[284]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"因野手选择安全上垒"),n("span",{
        class:"lgpfm__en"
      }
      ,"Safe on FC")],-1))])])):M.value==="bip_pop"?(h(),C("div",Wm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--has-more lgpfm__item--red-title",onClick:i[120]||(i[120]=k=>ie("bip_pop_bo"))
      }
      ,[v(B,{
        variant:c(o)("open:bip_pop_bo")
      }
      ,null,8,["variant"]),i[285]||(i[285]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Out")],-1)),i[286]||(i[286]=n("span",{
        class:"lgpfm__more"
      }
      ,"›",-1))]),i[300]||(i[300]=n("div",{
        class:"lgpfm__sep"
      }
      ,null,-1)),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[121]||(i[121]=k=>I("bip:pop:1b"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:1b")
      }
      ,null,8,["variant"]),i[287]||(i[287]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Single")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[122]||(i[122]=k=>I("bip:pop:2b"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:2b")
      }
      ,null,8,["variant"]),i[288]||(i[288]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[123]||(i[123]=k=>I("bip:pop:3b"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:3b")
      }
      ,null,8,["variant"]),i[289]||(i[289]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒安打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[124]||(i[124]=k=>I("bip:pop:hr"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:hr")
      }
      ,null,8,["variant"]),i[290]||(i[290]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Home Run")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[125]||(i[125]=k=>I("bip:pop:iphr"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:iphr")
      }
      ,null,8,["variant"]),i[291]||(i[291]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"场内全垒打"),n("span",{
        class:"lgpfm__en"
      }
      ,"In-the-park Home Run")],-1))]),he.value?(h(),C("button",{
        key:0,type:"button",class:"lgpfm__item",onClick:i[126]||(i[126]=k=>I("bip:pop:fc"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:fc")
      }
      ,null,8,["variant"]),i[292]||(i[292]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"野手选择"),n("span",{
        class:"lgpfm__en"
      }
      ,"Fielder's Choice")],-1))])):W("",!0),Be.value?(h(),C("button",{
        key:1,type:"button",class:"lgpfm__item",onClick:i[127]||(i[127]=k=>I("bip:pop:dp"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:dp")
      }
      ,null,8,["variant"]),i[293]||(i[293]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"双杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Double Play")],-1))])):W("",!0),oe.value?(h(),C("button",{
        key:2,type:"button",class:"lgpfm__item",onClick:i[128]||(i[128]=k=>I("bip:pop:tp"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:tp")
      }
      ,null,8,["variant"]),i[294]||(i[294]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三杀"),n("span",{
        class:"lgpfm__en"
      }
      ,"Triple Play")],-1))])):W("",!0),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[129]||(i[129]=k=>I("bip:pop:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:e")
      }
      ,null,8,["variant"]),i[295]||(i[295]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[130]||(i[130]=k=>I("bip:pop:sac:e"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:sac:e")
      }
      ,null,8,["variant"]),i[296]||(i[296]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"失误 + 牺牲打"),n("span",{
        class:"lgpfm__en"
      }
      ,"Error + Sac")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[131]||(i[131]=k=>I("bip:pop:f"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:f")
      }
      ,null,8,["variant"]),i[297]||(i[297]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball")],-1))]),n("button",{
        type:"button",class:"lgpfm__item",onClick:i[132]||(i[132]=k=>I("bip:pop:fe"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:fe")
      }
      ,null,8,["variant"]),i[298]||(i[298]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"界外球 + 失误"),n("span",{
        class:"lgpfm__en"
      }
      ,"Foul Ball + Error")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[133]||(i[133]=k=>I("bip:pop:bi"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:bi")
      }
      ,null,8,["variant"]),i[299]||(i[299]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"击球员妨碍"),n("span",{
        class:"lgpfm__en"
      }
      ,"Batter Interference")],-1))])])):M.value==="bip_pop_bo"?(h(),C("div",Xm,[n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[134]||(i[134]=k=>I("bip:pop:o1"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:o1")
      }
      ,null,8,["variant"]),i[301]||(i[301]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"一垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 1st")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[135]||(i[135]=k=>I("bip:pop:o2"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:o2")
      }
      ,null,8,["variant"]),i[302]||(i[302]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"二垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 2nd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[136]||(i[136]=k=>I("bip:pop:o3"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:o3")
      }
      ,null,8,["variant"]),i[303]||(i[303]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"三垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at 3rd")],-1))]),n("button",{
        type:"button",class:"lgpfm__item lgpfm__item--red-title",onClick:i[137]||(i[137]=k=>I("bip:pop:oh"))
      }
      ,[v(B,{
        variant:c(o)("bip:pop:oh")
      }
      ,null,8,["variant"]),i[304]||(i[304]=n("span",{
        class:"lgpfm__item-main"
      }
      ,[n("span",{
        class:"lgpfm__cn"
      }
      ,"本垒前出局"),n("span",{
        class:"lgpfm__en"
      }
      ,"Out at Home")],-1))])])):W("",!0),n("footer",Ym,[n("button",{
        type:"button",class:"lgpfm__cancel",onClick:i[138]||(i[138]=k=>S("close"))
      }
      ,"关闭")])],14,hm)],2),[[_a,u.visible]])])
    }
    
  }
  
}
),zm=wa(Km,[["__scopeId","data-v-685fecda"]]),qm={
  class:"lgsfm"
}
,jm=["aria-label"],Jm={
  class:"lgsfm__title"
}
,Qm={
  class:"lgsfm__prompt"
}
,Zm={
  class:"lgsfm__scroll"
}
,ev={
  class:"lgsfm__left"
}
,tv={
  class:"lgsfm__cn"
}
,nv={
  class:"lgsfm__en"
}
,av={
  class:"lgsfm__group-title"
}
,lv={
  key:0,class:"lgsfm__group-empty"
}
,iv=["onClick"],sv={
  class:"lgsfm__left"
}
,rv={
  key:0,class:"lgsfm__right"
}
,ov={
  key:0,class:"lgsfm__footer"
}
,uv=Wn({
  __name:"LiveGameSubFloatingMenu",props:{
    visible:{
      type:Boolean
    }
    ,title:{
      
    }
    ,prompt:{
      
    }
    ,groups:{
      
    }
    ,showLeaveEmpty:{
      type:Boolean
    }
    ,leaveEmptyLabel:{
      
    }
    ,leaveEmptyHint:{
      
    }
    ,centerOffsetX:{
      
    }
    ,blockClickMsAfterOpen:{
      default:400
    }
    ,showAppendButton:{
      type:Boolean
    }
    ,appendButtonLabel:{
      default:""
    }
    
  }
  ,emits:["close","select","leaveEmpty","append"],setup(u,{
    emit:f
  }
  ){
    const { text: lgText } = useLiveGameText();
    const l=u,o=f;
    let _=0;
    Ce(()=>l.visible,q=>{
      q&&(_=performance.now()+Math.max(0,Number(l.blockClickMsAfterOpen??0)))
    }
    );
    const S=bi(l,"centerOffsetX"),{
      panelStyle:R,dragCursorClass:F,bindPanel:N,onHeaderMouseDown:K,onHeaderDblClick:M
    }
    =Tu("sub-menu",bi(l,"visible"),S);
    function Le(q){
      if(performance.now()<_){
        q.preventDefault(),q.stopPropagation();
        return
      }
      o("close")
    }
    function he(q,X){
      performance.now()<_||o("select",{
        groupKey:q,id:X
      }
      )
    }
    function Be(){
      performance.now()<_||o("leaveEmpty")
    }
    function oe(){
      performance.now()<_||o("append")
    }
    return(q,X)=>{
      const ye=xs;
      return h(),Oe(gi,{
        to:"body"
      }
      ,[Vn(n("div",qm,[n("div",{
        class:"lgsfm__backdrop",onClick:Le
      }
      ),n("div",{
        class:re(["lgsfm__panel",c(F)]),style:ba(c(R)),ref:c(N),role:"dialog","aria-modal":"true","aria-label":u.title,onClick:X[3]||(X[3]=Ze(()=>{
          
        }
        ,["stop"]))
      }
      ,[n("header",{
        class:"lgsfm__head",onMousedown:X[1]||(X[1]=(...ae)=>c(K)&&c(K)(...ae)),onDblclick:X[2]||(X[2]=(...ae)=>c(M)&&c(M)(...ae))
      }
      ,[n("h2",Jm,H(u.title),1),n("button",{
        type:"button",class:"lgsfm__head-close","aria-label":lgText("liveGame.common.close"),onClick:X[0]||(X[0]=ae=>o("close"))
      }
      ,[v(ye,null,{
        default:L(()=>[v(c(nl))]),_:1
      }
      )])],32),n("p",Qm,H(u.prompt),1),n("div",Zm,[u.showLeaveEmpty?(h(),C("button",{
        key:0,type:"button",class:"lgsfm__item lgsfm__item--leave-empty",onClick:Be
      }
      ,[n("span",ev,[n("span",tv,H(u.leaveEmptyLabel||lgText("liveGame.sub.leaveEmpty")),1),n("span",nv,H(u.leaveEmptyHint||lgText("liveGame.sub.leaveEmptyHint")),1)])])):W("",!0),(h(!0),C(me,null,et(u.groups,ae=>(h(),C(me,{
        key:ae.key
      }
      ,[n("div",av,H(ae.title),1),ae.items.length===0&&ae.emptyText?(h(),C("p",lv,H(ae.emptyText),1)):W("",!0),(h(!0),C(me,null,et(ae.items,O=>(h(),C("button",{
        key:`${ae.key}-${O.id}`,type:"button",class:"lgsfm__item",onClick:te=>he(ae.key,O.id)
      }
      ,[n("span",sv,H(O.name)+" #"+H(O.number??"-"),1),O.rightText?(h(),C("span",rv,H(O.rightText),1)):W("",!0)],8,iv))),128))],64))),128))]),u.showAppendButton?(h(),C("div",ov,[n("button",{
        type:"button",class:"lgsfm__append-btn",onClick:oe
      }
      ,H(u.appendButtonLabel||lgText("liveGame.sub.appendNew")),1)])):W("",!0)],14,jm)],512),[[_a,u.visible]])])
    }
    
  }
  
}
),pv=wa(uv,[["__scopeId","data-v-c1b809be"]]),fv=["cx","cy"],cv={
  key:1,class:"runner-path-anim-token"
}
,dv=["cx","cy"],mv=["x","y"],vv=["x"],gv=["x"],bv=["x"],_v=Wn({
  __name:"RunnerPathAnimDot",props:{
    pathD:{
      default:""
    }
    ,dur:{
      
    }
    ,mode:{
      default:"path"
    }
    ,labelTop:{
      default:""
    }
    ,labelBottom:{
      default:""
    }
    ,exitX:{
      default:0
    }
    ,exitY:{
      default:0
    }
    
  }
  ,setup(u){
    const f=u,l=x(0),o=x(0);
    let _=0,S=null;
    function R(){
      _&&cancelAnimationFrame(_),_=0
    }
    function F(){
      if(R(),f.mode==="exit"){
        l.value=f.exitX,o.value=f.exitY;
        return
      }
      const N=document.createElementNS("http://www.w3.org/2000/svg","path");
      N.setAttribute("d",f.pathD),S=N;
      const K=S.getTotalLength();
      if(K<=0||!Number.isFinite(K)){
        const oe=f.pathD.match(/[-+]?\d*\.?\d+/g);
        oe&&oe.length>=2&&(l.value=Number(oe[0]),o.value=Number(oe[1]));
        return
      }
      const M=S.getPointAtLength(0);
      l.value=M.x,o.value=M.y;
      const Le=performance.now(),he=Math.max(80,f.dur*1e3);
      function Be(oe){
        const q=Math.min(1,(oe-Le)/he),X=S.getPointAtLength(K*q);
        l.value=X.x,o.value=X.y,q<1&&(_=requestAnimationFrame(Be))
      }
      _=requestAnimationFrame(Be)
    }
    return yu(R),Ce(()=>[f.pathD,f.dur,f.mode,f.exitX,f.exitY],()=>F(),{
      immediate:!0
    }
    ),(N,K)=>f.mode==="exit"?(h(),C("circle",{
      key:0,cx:l.value,cy:o.value,r:"8",class:"runner-path-anim-dot runner-path-anim-dot--exit-circle",style:ba({
        animationDuration:`${Math.max(.42,f.dur)}s`
      }
      )
    }
    ,null,12,fv)):(h(),C("g",cv,[n("circle",{
      cx:l.value,cy:o.value,r:"18",class:"runner-path-anim-dot runner-path-anim-dot--path-circle"
    }
    ,null,8,dv),n("text",{
      x:l.value,y:o.value+2,"text-anchor":"middle",class:"runner-path-anim-label"
    }
    ,[f.labelBottom?(h(),C(me,{
      key:0
    }
    ,[n("tspan",{
      x:l.value,dy:"-5",class:"runner-path-anim-label__line"
    }
    ,H(f.labelTop),9,vv),n("tspan",{
      x:l.value,dy:"14",class:"runner-path-anim-label__line runner-path-anim-label__line--sub"
    }
    ,H(f.labelBottom),9,gv)],64)):(h(),C("tspan",{
      key:1,x:l.value,dy:"4",class:"runner-path-anim-label__line"
    }
    ,H(f.labelTop),9,bv))],8,mv)]))
  }
  
}
),hv=wa(_v,[["__scopeId","data-v-64a5f5be"]]),yv={
  class:"live-ballpark-field-bg","aria-hidden":"true"
}
,wv=["id"],Sv=["id"],kv=["id"],Pv=["fill"],Cv=["fill"],Bv=["fill"],Iv=["fill"],Fv=["fill"],Tv=["fill"],$v=["fill"],Rv=Wn({
  __name:"LiveGameBallparkFieldBg",props:{
    idPrefix:{
      default:""
    }
    
  }
  ,setup(u){
    const f=u;
    function l(_){
      return f.idPrefix?`${f.idPrefix}-${_}`:_
    }
    function o(_){
      return`url(#${l(_)})`
    }
    return(_,S)=>(h(),C("g",yv,[n("defs",null,[n("linearGradient",{
      id:l("grassGrad"),x1:"0%",y1:"100%",x2:"0%",y2:"0%"
    }
    ,[...S[0]||(S[0]=[n("stop",{
      offset:"0%","stop-color":"#2d7a32"
    }
    ,null,-1),n("stop",{
      offset:"100%","stop-color":"#248528"
    }
    ,null,-1)])],8,wv),n("linearGradient",{
      id:l("dirtGrad"),x1:"0%",y1:"0%",x2:"100%",y2:"100%"
    }
    ,[...S[1]||(S[1]=[n("stop",{
      offset:"0%","stop-color":"#d98a4a"
    }
    ,null,-1),n("stop",{
      offset:"100%","stop-color":"#c06830"
    }
    ,null,-1)])],8,Sv),n("pattern",{
      id:l("stripes"),patternUnits:"userSpaceOnUse",width:"60",height:"60"
    }
    ,[...S[2]||(S[2]=[n("rect",{
      x:"0",y:"0",width:"30",height:"30",fill:"#144a1a",opacity:"0.3"
    }
    ,null,-1),n("rect",{
      x:"30",y:"0",width:"30",height:"30",fill:"#1d6a22",opacity:"0.3"
    }
    ,null,-1),n("rect",{
      x:"0",y:"30",width:"30",height:"30",fill:"#1d6a22",opacity:"0.3"
    }
    ,null,-1),n("rect",{
      x:"30",y:"30",width:"30",height:"30",fill:"#248528",opacity:"0.3"
    }
    ,null,-1)])],8,kv)]),n("path",{
      d:"M 240 590 L -179.5 165.8 A 572.2 572.2 0 0 1 659.5 165.8 Z",fill:o("grassGrad")
    }
    ,null,8,Pv),n("path",{
      d:"M 240 590 L -179.5 165.8 A 572.2 572.2 0 0 1 659.5 165.8 Z",fill:o("stripes")
    }
    ,null,8,Cv),n("path",{
      d:"M 240 575 L 415 410 C 445 410 355 270 240 270 C 120 270 40 410 65 410 Z",fill:o("dirtGrad")
    }
    ,null,8,Bv),n("polygon",{
      points:"240,555 352.5,445.5 240,333 127.5,445.5",fill:o("grassGrad")
    }
    ,null,8,Iv),n("polygon",{
      points:"240,555 352.5,445.5 240,333 127.5,445.5",fill:o("stripes")
    }
    ,null,8,Fv),n("circle",{
      cx:"240",cy:"559",r:"38.9",fill:o("dirtGrad")
    }
    ,null,8,Tv),n("circle",{
      cx:"240",cy:"448",r:"16",fill:o("dirtGrad")
    }
    ,null,8,$v),S[3]||(S[3]=n("rect",{
      x:"233",y:"445",width:"14",height:"4",fill:"#ffffff",rx:"0.5"
    }
    ,null,-1)),S[4]||(S[4]=n("line",{
      x1:"261",y1:"545",x2:"659.5",y2:"165.8",stroke:"#ffffff"
    }
    ,null,-1)),S[5]||(S[5]=n("line",{
      x1:"218",y1:"545",x2:"-179.5",y2:"165.8",stroke:"#ffffff"
    }
    ,null,-1)),n("path",{
      d:"M -179.5 165.8 A 572.2 572.2 0 0 1 659.5 165.8",stroke:"#ffffff",fill:"none"
    }
    ,null,-1),S[6]||(S[6]=n("polygon",{
      points:"233,548 247,548 247,555 240,562 233,555",fill:"#ffffff"
    }
    ,null,-1)),S[7]||(S[7]=n("rect",{
      x:"218",y:"545",width:"10",height:"22",fill:"none",stroke:"#ffffff"
    }
    ,null,-1)),S[8]||(S[8]=n("rect",{
      x:"252",y:"545",width:"10",height:"22",fill:"none",stroke:"#ffffff"
    }
    ,null,-1)),S[9]||(S[9]=n("g",{
      transform:"rotate(45, 352.5, 445.5)"
    }
    ,[n("rect",{
      x:"347.5",y:"440.5",width:"10",height:"10",fill:"#ffffff"
    }
    )],-1)),S[10]||(S[10]=n("g",{
      transform:"rotate(45, 240, 333)"
    }
    ,[n("rect",{
      x:"235",y:"328",width:"10",height:"10",fill:"#ffffff"
    }
    )],-1)),S[11]||(S[11]=n("g",{
      transform:"rotate(45, 127.5, 445.5)"
    }
    ,[n("rect",{
      x:"122.5",y:"440.5",width:"10",height:"10",fill:"#ffffff"
    }
    )],-1))]))
  }
  
}
),$u=Rv,xv={
  class:"hsh-container"
}
,Av={
  key:0,class:"hsh-summary"
}
,Ov={
  class:"hsh-stat-item"
}
,Lv={
  class:"hsh-stat-item"
}
,Ev={
  key:1,class:"hsh-empty"
}
,Nv={
  class:"hsh-field-wrap"
}
,Hv=["viewBox"],Dv={
  class:"hsh-markers"
}
,Mv=["cx","cy","r","fill"],Uv=["cx","cy","r","fill","opacity"],Gv=["cx","cy"],Vv=["x","y"],Wv=Wn({
  __name:"HitSprayHeatmap",props:{
    records:{
      
    }
    ,showCoords:{
      type:Boolean,default:!1
    }
    ,colorByResult:{
      type:Boolean,default:!1
    }
    ,viewBoxWidth:{
      default:480
    }
    ,viewBoxHeight:{
      default:640
    }
    
  }
  ,setup(u){
    const { text: lgText } = useLiveGameText();
    const f=u;
    function l(S){
      return Bd(S)
    }
    $(()=>{
      const S={
        
      };
      return Object.keys(il).forEach(R=>{
        S[R]={
          count:0,records:[]
        }
        
      }
      ),f.records.forEach(R=>{
        const F=wd(R.sprayZone);
        S[F]&&(S[F].count++,S[F].records.push(R))
      }
      ),S
    }
    ),$(()=>{
      const S=[];
      for(let N=0;
      N<f.viewBoxHeight;
      N+=40){
        const K=[];
        for(let M=0;
        M<f.viewBoxWidth;
        M+=40)K.push(0);
        S.push(K)
      }
      f.records.forEach(N=>{
        const K=Math.floor(N.sprayX/40),M=Math.floor(N.sprayY/40);
        S[M]&&S[M][K]!==void 0&&S[M][K]++
      }
      );
      let F=0;
      return S.forEach(N=>{
        N.forEach(K=>{
          K>F&&(F=K)
        }
        )
      }
      ),{
        grid:S,gridSize:40,maxDensity:F
      }
      
    }
    );
    // 热力图 viewBox 已改为完整球场（宽 1080），标记按 1080/480 放大，保持屏幕上的可读尺寸
    function o(S){
      return (8+(S.rbi||0)*2)*2.25
    }
    function _(S,R){
      return .6+S/R*.4
    }
    return(S,R)=>(h(),C("div",xv,[u.records.length>0?(h(),C("p",Av,[n("span",Ov,[Q(lgText("liveGame.heatmap.totalHits"),-1),n("strong",null,H(u.records.length),1)]),n("span",Lv,[Q(lgText("liveGame.heatmap.hitRate"),-1),n("strong",null,H((u.records.filter(F=>c(ku)(F.resultCode)).length/u.records.length*100).toFixed(1))+"%",1)])])):(h(),C("div",Ev,[n("svg",{
      viewBox:"0 0 100 100",width:"80",height:"80"
    }
    ,[n("circle",{
      cx:"50",cy:"50",r:"40",fill:"none",stroke:"#666","stroke-width":"2"
    }
    ),n("text",{
      x:"50",y:"55","text-anchor":"middle",fill:"#666","font-size":"12"
    }
    ,lgText("liveGame.heatmap.noData"))],-1),n("p",null,lgText("liveGame.heatmap.empty"),-1)])),Vn(n("div",Nv,[(h(),C("svg",{
      viewBox:"-300 -150 1080 780",class:"hsh-svg"
    }
    ,[v($u,{
      "id-prefix":"hsh"
    }
    ),W("",!0),W("",!0),n("g",Dv,[(h(!0),C(me,null,et(u.records,(F,N)=>(h(),C("g",{
      key:F.id??N,class:"hsh-marker-group",style:{
        cursor:"pointer"
      }
      
    }
    ,[n("circle",{
      cx:F.sprayX,cy:F.sprayY,r:o(F)+9,fill:l(F.resultCode),opacity:"0.2"
    }
    ,null,8,Mv),n("circle",{
      cx:F.sprayX,cy:F.sprayY,r:o(F),fill:l(F.resultCode),opacity:_(N,u.records.length),stroke:"#ffffff","stroke-width":"3.4"
    }
    ,null,8,Uv),F.rbi&&F.rbi>0?(h(),C("circle",{
      key:0,cx:F.sprayX+o(F)-4.5,cy:F.sprayY-o(F)+4.5,r:"10",fill:"#FFD700",stroke:"#000","stroke-width":"1.1"
    }
    ,null,8,Gv)):W("",!0),u.showCoords?(h(),C("text",{
      key:1,x:F.sprayX,y:F.sprayY+o(F)+27,"text-anchor":"middle","font-size":"18",fill:"#fff",opacity:"0.7"
    }
    ,H(Math.round(F.sprayX))+","+H(Math.round(F.sprayY)),9,Vv)):W("",!0)]))),128))])],8,Hv)),n("div",{class:"hsh-legend"},[n("div",{class:"hsh-legend-title"},lgText("liveGame.heatmap.legendTitle")),n("div",{class:"hsh-legend-items"},[n("div",{class:"hsh-legend-item"},[n("span",{class:"hsh-legend-color",style:{backgroundColor:"#4CAF50"}}),n("span",{class:"hsh-legend-label"},lgText("liveGame.heatmap.legendHit"))]),n("div",{class:"hsh-legend-item"},[n("span",{class:"hsh-legend-color",style:{backgroundColor:"#F44336"}}),n("span",{class:"hsh-legend-label"},lgText("liveGame.heatmap.legendOut"))]),n("div",{class:"hsh-legend-item"},[n("span",{class:"hsh-legend-color",style:{backgroundColor:"#FF9800"}}),n("span",{class:"hsh-legend-label"},lgText("liveGame.heatmap.legendError"))])])])],512),[[_a,u.records.length>0]])]))
  }
  
}
),Xv=wa(Wv,[["__scopeId","data-v-6a48df47"]]),Yv=new Set(["H1","H2","H3","HR","IPHR"]),ru=new Set(["F","L","TAG","SF"]),Cs=new Set(["G","SH"]),Kv={
  H1:"一安",H2:"二安",H3:"三安",HR:"全垒打",IPHR:"场内全垒打",G:"滚地出局",F:"飞球出局",L:"平飞出局",TAG:"触杀出局",SF:"高飞牺牲",SH:"牺牲触击",FC:"野选",DP:"双杀",TP:"三杀",E:"失误上垒"
};
function ou(u){
  return Kv[u]??u
}
function zv(u){
  const f=Ls(u);
  return f==="fly"||f==="pop"?"F":f==="ld"?"L":"G"
}
function $s(u,f){
  const l={
    1:f[1],2:f[2],3:f[3]
  }
  ,o=[];
  for(let _=0;
  _<u;
  _++)l[3]&&o.push({
    runner:l[3],hasBehindOccupied:!!(l[1]&&l[2])
  }
  ),l[2]?(l[3]=l[2],l[2]=null):l[3]=null,l[1]&&(l[2]=l[1],l[1]=null);
  return o
}
var jv={
  1:"一垒跑者",2:"二垒跑者",3:"三垒跑者"
};
function logPlayerName(e){
  return`${e?.name??"跑者"}${e?.number!=null&&e?.number!==""?` (#${e.number})`:""}`
}
function Ru(u,f){
  return`${jv[u]} ${logPlayerName(f)}`
}
function Bs(u,f,l){
  return`${Ru(u,f)} 进${l} — 安全`
}
function fu(u,f,l,o=[]){
  const _={
    1:f[1],2:f[2],3:f[3]
  };
  let H=null;
  for(let R=0;
  R<u;
  R++){
    if(H){
      _[3]=H,_[1]&&(_[2]=_[1],_[1]=null)
    }
    else{
      _[2]?(_[3]=_[2],_[2]=null):_[3]=null,_[1]&&(_[2]=_[1],_[1]=null)
    }
    
  }
  if(u<=3){
    let b=u;
    for(;
    b>=1&&_[b];
    )b--;
    _[b>=1?b:1]=l
  }
  return _
}
function Jv(u,f){
  const l={
    1:u[1],2:u[2],3:u[3]
  };
  return l[1]&&l[2]&&l[3]&&(l[3]=null),l[1]&&l[2]&&(l[3]=l[2]),l[1]&&(l[2]=l[1]),l[1]=f,l
}
function Qv(u){
  return u[1]&&u[2]&&u[3]?[u[3]]:[]
}
function cu(u,f){
  const l=f.batter;
  f.ensureBatting(l);
  const o=f.pitcher,_=f.runners;
  if(_[1]&&_[2]&&_[3]){
    const S=_[3],R=u[0]??"safe";
    if(f.ensureBatting(S),R==="safe"){
      f.recordRun?f.recordRun(1,{runner:S,batter:l,rbiDelta:1,pitcher:o,origin:"NORMAL",runCause:"WALK",rbiCredit:true,rbiReason:"FORCED_RUN"}):f.addScore(1);
      l.stats.batting.rbi=(l.stats.batting.rbi??0)+1,S.stats.batting.r=(S.stats.batting.r??0)+1
    }
    else{
      f.handleOut();
      const F=R==="out_int"?"妨碍守备出局 (Int.)":R==="out_force"?"封杀出局 (FO)":R==="out_tag"?"触杀出局 (TO)":R==="viol"?"跑垒违规 (Viol.)":"本垒出局 (Out)";
      f.addLog(`保送 · ${S.name} (#${S.number??"-"}) ${F} — 未得分`)
    }
    
  }
  _[1]&&_[2]&&(_[3]=_[2]),_[1]&&(_[2]=_[1]),_[1]=l,l.origin="NORMAL",l.responsiblePitcherId=Number(f.pitcher?.id)>0?Number(f.pitcher.id):null
}
var hi={
  0:{
    x:240,y:555
  }
  ,1:{
    x:352.5,y:445.5
  }
  ,2:{
    x:240,y:333
  }
  ,3:{
    x:127.5,y:445.5
  }
  ,4:{
    x:240,y:555
  }
  
};
function We(u){
  return u.id!=null?u.id:u.name??"?"
}
function Zv(u){
  return u===0?1:u===1?2:u===2?3:u===3?4:u
}
function eg(u){
  return u===4?3:u===3?2:u===2?1:u===1?0:u
}
function xu(u,f){
  if(u===f)return[u];
  const l=[u];
  let o=u;
  for(;
  o!==f;
  ){
    if(o<f){
      const _=Zv(o);
      if(_===o)break;
      o=_
    }
    else{
      const _=eg(o);
      if(_===o)break;
      o=_
    }
    if(l.push(o),l.length>16)break
  }
  return l
}
function tg(u,f){
  const l=xu(u,f);
  if(l.length<2)return"";
  const o=hi[l[0]];
  let _=`M ${o.x} ${o.y}`;
  for(let S=1;
  S<l.length;
  S++){
    const R=hi[l[S]];
    _+=` L ${R.x} ${R.y}`
  }
  return _
}
function ng(u,f){
  return Math.max(0,xu(u,f).length-1)
}
function ci(u,f){
  const l=ng(u,f);
  return Math.min(2.4,.42+.14*l)
}
function ag(u){
  const f=new Map;
  for(const l of u){
    const o=String(l.playerId),_=f.get(o);
    _?f.set(o,{
      playerId:l.playerId,from:_.from,to:l.to
    }
    ):f.set(o,{
      ...l
    }
    )
  }
  return[...f.values()]
}
function Gn(u,f,l,o){
  const _=[],S={
    1:f[1],2:f[2],3:f[3]
  };
  let H=null;
  for(let N=0;
  N<u;
  N++){
    if(S[3]&&S[3]!==H){
      _.push({
        playerId:We(S[3]),from:3,to:4
      }
      )
    }
    if(H){
      S[3]=H,S[1]&&(_.push({
        playerId:We(S[1]),from:1,to:2
      }
      ),S[2]=S[1],S[1]=null)
    }
    else{
      S[2]?(_.push({
        playerId:We(S[2]),from:2,to:3
      }
      ),S[3]=S[2],S[2]=null):S[3]=null,S[1]&&(_.push({
        playerId:We(S[1]),from:1,to:2
      }
      ),S[2]=S[1],S[1]=null)
    }
    
  }
  const F=We(l);
  if(u<=3){
    let b=u;
    for(;
    b>=1&&S[b];
    )b--;
    _.push({
      playerId:F,from:0,to:b>=1?b:1
    }
    )
  }
  return ag(_)
}
function di(u,f){
  const l=u,o=[];
  return l[1]&&l[2]&&l[3]&&o.push({
    playerId:We(l[3]),from:3,to:4
  }
  ),l[1]&&l[2]&&o.push({
    playerId:We(l[2]),from:2,to:3
  }
  ),l[1]&&o.push({
    playerId:We(l[1]),from:1,to:2
  }
  ),o.push({
    playerId:We(f),from:0,to:1
  }
  ),o
}
function Rs(u){
  const f=[];
  return u[3]&&f.push({
    playerId:We(u[3]),from:3,to:4
  }
  ),u[2]&&f.push({
    playerId:We(u[2]),from:2,to:3
  }
  ),u[1]&&f.push({
    playerId:We(u[1]),from:1,to:2
  }
  ),f
}
function du(u,f){
  const l=[];
  return u[1]&&l.push({
    playerId:We(u[1]),from:1,to:4
  }
  ),u[2]&&l.push({
    playerId:We(u[2]),from:2,to:4
  }
  ),u[3]&&l.push({
    playerId:We(u[3]),from:3,to:4
  }
  ),l.push({
    playerId:We(f),from:0,to:4
  }
  ),l
}
var sg={
  class:"admin-page live-game-page"
}
,rg={
  class:"header-left"
}
,og={
  class:"header-actions"
}
,ug={
  class:"live-watch-dropdown-trigger"
}
,pg={
  key:0,class:"entry-redirect-hint"
}
,fg={
  key:1,class:"live-content"
}
,cg={
  key:0,class:"fullscreen-top-bar"
}
,dg={
  class:"field-column"
}
,mg={
  key:0,class:"live-entry-flow-wrap"
}
,vg={
  class:"les-meta"
}
,gg={
  class:"les-inning"
}
,bg={
  class:"les-counts"
}
,_g={
  class:"les-count-pair"
}
,hg={
  class:"les-count-pair"
}
,yg={
  class:"les-count-pair les-count-pair--outs"
}
,wg={
  class:"les-outs-tooltip"
}
,Sg={
  key:1
}
,kg=["aria-label"],Rg={
  class:"les-flow-prompt"
}
,xg={
  class:"les-flow-actions"
}
,Ag={
  class:"field-panel"
}
,Og={
  class:"top-controls"
}
,Lg={
  class:"top-row"
}
,Eg={
  class:"top-row-left"
}
,Hg={
  class:"live-field-settings-extra"
}
,Dg={
  class:"live-field-settings-body live-field-bench-ops-body"
}
,Ug={
  class:"top-row-actions"
}
,Gg={
  class:"defense-group"
}
,Vg=["onClick","onPointerdown"],zg=["cx","cy","r"],qg=["x","y","width","height"],jg={
  class:"runners-group"
}
,Jg=["transform","onPointerdown"],Qg=["x","y","width","height"]
,ob={
  key:0,class:"runner-path-anim-layer","pointer-events":"none","aria-hidden":"true"
}
,ub={
  key:1,class:"hsc-queue-svg","pointer-events":"none","aria-hidden":"true"
}
,pb=["transform"],fb=["x","y","width","height"],cb={
  x:"0",dy:"-5",class:"field-svg-label__line"
}
,db={
  x:"0",dy:"14",class:"field-svg-label__line field-svg-label__line--sub"
}
,mb={
  key:1,x:"0",dy:"4",class:"field-svg-label__line"
}
,vb={
  key:2,class:"runner-drag-drop-hints","aria-hidden":"true"
}
,gb=["x","y","width","height"],bb=["x1","y1","x2","y2"],_b=["x","y","width","height"],hb=["x","y","width","height"],yb=["x","y"],wb=["x","y"],Sb=["x","y"],kb=["x","y"],Pb={
  key:3,class:"hit-spray-fly-anim"
}
,Cb=["x","y"],Bb=["transform"],xb={
  class:"hsc-inline__actions"
}
,Ab={
  key:0,class:"inning-change-body"
}
,Ob={
  class:"inning-change-sub"
}
,Lb={
  class:"inning-change-team-block"
}
,Eb={
  class:"inning-change-team-name"
}
,Nb={
  class:"inning-change-stat-line"
}
,Hb={
  class:"inning-change-pitch"
}
,Db={
  class:"inning-change-next"
}
,Mb={
  class:"inning-change-next-names"
}
,Ub={
  class:"rdm"
}
,Gb=["aria-label"],Vb={
  class:"rdm__pointer-guard","aria-hidden":"true"
}
,Wb={
  class:"rdm__head"
}
,Xb={
  class:"rdm__head-slot"
}
,Yb={
  class:"rdm__title"
}
,Kb={
  class:"rdm__head-slot rdm__head-slot--end"
}
,zb={
  key:0,class:"rdm__body"
}
,qb={
  key:0,class:"rdm__scroll"
}
,jb={
  class:"rdm__route"
}
,Jb={
  key:1,class:"rdm__scroll"
}
,Qb={
  class:"rdm__label"
}
,Zb=["onClick"],e_={
  class:"rdm__cn"
}
,t_={
  class:"rdm__en"
}
,n_={
  key:2,class:"rdm__scroll"
}
,a_={
  class:"rdm__label"
}
,l_=["onClick"],i_={
  class:"rdm__cn"
}
,s_={
  class:"rdm__en"
}
,r_={
  class:"hsc hsc--viol"
}
,o_={
  key:0,class:"hsc__viol-text"
}
,u_={
  class:"runner-manual-fix__row runner-manual-fix__row--scope"
}
,p_={
  class:"runner-manual-fix__rows"
}
,f_={
  class:"runner-manual-fix__label"
}
,c_={
  class:"runner-manual-fix__controls"
}
,d_={
  class:"score-adjust__rows"
}
,m_={
  class:"score-adjust__row"
}
,v_={
  class:"score-adjust__row"
}
,g_={
  class:"score-adjust__meta"
}
,b_={
  class:"score-adjust__row"
}
,__={
  class:"score-adjust__meta"
}
,h_={
  class:"score-adjust__row score-adjust__row--split"
}
,y_={
  class:"score-adjust__stat"
}
,w_={
  class:"score-adjust__row score-adjust__row--split"
}
,S_={
  class:"score-adjust__stat"
}
,k_={
  class:"live-watch-float-header"
}
,P_={
  class:"live-watch-float-header-actions"
}
,C_=["title"],B_={
  key:0,width:"12",height:"12",viewBox:"0 0 12 12"
}
,I_={
  key:1,width:"12",height:"12",viewBox:"0 0 12 12"
}
,F_=["src"],T_={
  class:"live-watch-float-footer"
}
,$_="bs-ball-live-watch-close",R_="bs-ball-live-watch-snapshot-push",x_="bs-ball-live-watch-snapshot-request",mu="bs-ball-live-watch-float-size",vu=500,A_=1680,Is=260,O_="3vh",gu="--live-watch-float-left",bu="--live-watch-float-top",L_=400,E_="bs-ball-live-",_u="bs-ball-live-fullscreen-",N_=1500,yn=7,H_=16,D_=12,M_=220,U_=280,G_=10,V_=120,X_=8e3,Fs=200,hu=8,LiveBenchPanel=Wn({
  name:"LiveBenchPanel",
  props:{
    side:{type:String,required:!0},items:{type:Array,default:()=>[]},teamName:{type:String,default:""},emptyText:{type:String,default:""},pendingId:{type:String,default:null},draggingId:{type:String,default:null},fxInId:{type:String,default:null},onCardPointerDown:{type:Function,default:null},onCardClick:{type:Function,default:null},onClearPending:{type:Function,default:null}
  }
  ,setup(u){
    const { text: lgText } = useLiveGameText();
    return(f)=>da("section",{
      class:["live-bench-panel",u.side==="offense"?"live-bench-panel--offense":"live-bench-panel--defense"],role:"group","aria-label":u.side==="offense"?lgText("liveGame.benchPanel.offense"):lgText("liveGame.benchPanel.defense"),onClick:()=>u.onClearPending&&u.onClearPending()
    }
    ,[da("div",{
      class:"live-bench-panel__head"
    }
    ,[da("span",{
      class:"live-bench-panel__title"
    }
    ,lgText("liveGame.benchPanel.sub")),da("span",{
      class:"live-bench-panel__team"
    }
    ,u.teamName||"")]),u.items.length?da("ul",{
      class:"live-bench-panel__list"
    }
    ,u.items.map((p)=>da("li",{
      key:u.side+"-"+p.id,class:"live-bench-panel__item"
    }
    ,[da("button",{
      type:"button",class:["live-bench-card",{
        "live-bench-card--pending":u.pendingId!=null&&u.pendingId===String(p.id),"live-bench-card--dragging":u.draggingId!=null&&u.draggingId===String(p.id),"live-bench-card--swap-in":u.fxInId!=null&&u.fxInId===String(p.id),"live-bench-card--disabled":!!p.disabled
      }
      ],"data-player-id":p.id,"data-team-side":u.side,disabled:!!p.disabled,"aria-disabled":p.disabled?"true":void 0,"aria-pressed":u.pendingId!=null&&u.pendingId===String(p.id)?"true":"false",title:p.disabled?lgText("liveGame.benchPanel.used"):void 0,onPointerdown:(ev)=>u.onCardPointerDown&&u.onCardPointerDown(p,ev),onClick:(ev)=>(ev&&ev.stopPropagation&&ev.stopPropagation(),u.onCardClick&&u.onCardClick(p))
    }
    ,[da("span",{
      class:"live-bench-card__num"
    }
    ,"#"+H(p.number??"-")),da("span",{
      class:"live-bench-card__name"
    }
    ,H(p.name??"-"))])]))):da("p",{
      class:"live-bench-panel__empty"
    }
    ,u.emptyText)])
  }
}
),LiveBenchGhost=Wn({
  name:"LiveBenchGhost",
  props:{
    ui:{type:Object,default:null}
  }
  ,setup(u){
    return()=>u.ui&&u.ui.moved&&(u.ui.mode==="card"||u.ui.sourceKind==="fielder")?da("div",{
      class:["live-bench-ghost",{"live-bench-ghost--fielder":u.ui.sourceKind==="fielder"}],style:{
        left:u.ui.x+"px",top:u.ui.y+"px"
      }
    }
    ,[da("span",{
      class:"live-bench-ghost__label"
    }
    ,u.ui.label||"")]):null
  }
}
),LiveBenchRings=Wn({
  name:"LiveBenchRings",
  props:{
    targets:{type:Array,default:()=>[]}
  }
  ,setup(u){
    return()=>u.targets.length?da("g",{
      class:"live-sub-rings"
    }
    ,u.targets.map((t)=>da("circle",{
      key:t.key,cx:t.cx,cy:t.cy,r:27,class:["live-sub-drop-ring",t.hot?"live-sub-drop-ring--hot":"live-sub-drop-ring--idle"]
    }
    ))):null
  }
}
),Y_=Wn({
  name:"AdminLiveGame",__name:"LiveGame",setup(u){
    const { isEnglish: isEnglishUi, locale: lgLocale, text: lgText } = useLiveGameText();
    Ce(lgLocale, (locale) => setLogTextLocale(locale), { immediate: true });
    const f=Bu(),l=f.gameState,o=f.teamsData,_=f.setupForm,{
      eventName:S,gameId:R,gameStarted:F,gameMode:N,initialBalls:K,initialStrikes:M,loading:Le,saveLoading:he,cloudSnapshotReloadLoading:Be,isFullscreen:oe,homeLineup:q,awayLineup:X,homeBench:ye,awayBench:ae,awayFieldingPitcherId:O,homeFieldingPitcherId:te,awayFieldingPitcherRow:De,homeFieldingPitcherRow:xe,awayLastDhAddedFromPoolId:Xe,homeLastDhAddedFromPoolId:Te,awayUnavailablePlayerIds:Ie,homeUnavailablePlayerIds:I,awayLineupStarterIds:le,homeLineupStarterIds:fe,awaySlotSubHistory:Ae,homeSlotSubHistory:ie,eventLog:ke,atBatSummaries:Me,pendingAtBatResultCode:ve,pendingAtBatResultText:i,activeAbContext:dt,flowNotice:k,flowNoticeType:zt,flowNoticeMeta:flowMeta,flowNoticeDismissible:flowDismiss,liveGameHistory:$e,liveGameRedoStack:Ne,runnerPathAnimActive:Ye,runnerPathAnimKey:Sa,hitSprayFlyAnimActive:ka,hitSprayFlyAnimTargetX:yi,hitSprayFlyAnimTargetY:wn,hitSprayFlyAnimDuration:ln,hitSprayFlyAnimCurrentX:Xn,hitSprayFlyAnimCurrentY:Yn,hitSprayHeatmapDialogVisible:sn,hitSprayHeatmapRecords:Kn,teams:Pa,homeRoster:Sn,awayRoster:Ue,venueOptions:Ft,game:Es,gamePlayerStats:wi,quickPitchFadeKey:ht
    }
    =Kc(f),xt=$(()=>f.homeTeam),At=$(()=>f.awayTeam);
    // #698：三振幂等守卫由 store 持有（重置/快照恢复/撤销在 store 内清空），组件侧取同一实例
    const strikeoutCreditGuard = f.strikeoutCreditGuard;
    const reviewDrawerVisible=x(!1),reviewDrawerSession=x(0);
    const issue762Timer=x(issue762TimerUtil.createLiveTimerState());
    function openReviewDrawer(){
      reviewDrawerSession.value+=1,reviewDrawerVisible.value=!0
    }
    function hasRecordedPlayerActivity(player){
      const st=player?.stats;
      if(!st)return!1;
      const b=st.batting??{},p=st.pitching??{},fd=st.fielding??{};
      return (b.ab??0)>0||(b.r??0)>0||(b.h??0)>0||(b.rbi??0)>0||(b.bb??0)>0||(b.hbp??0)>0||(b.so??0)>0||(b.sb??0)>0||(b.cs??0)>0||(p.np??0)>0||(p.ip??0)>0||(p.pitchPa??0)>0||(p.pitchBf??0)>0||(p.pitchSo??0)>0||(p.pitchH??0)>0||(p.pickoffAttempts??0)>0||(p.wp??0)>0||(p.bk??0)>0||(fd.po??0)>0||(fd.a??0)>0||(fd.e??0)>0||(fd.pb??0)>0
    }
    const firstPlayStarted=$(()=>((Array.isArray(ke.value)&&ke.value.some(row=>{
      const text=ll(row);
      return typeof text=="string"&&text.trim()!==""&&!text.includes("比赛开始")
    }
    ))||(Array.isArray(Me.value)&&Me.value.length>0)||[q.value,X.value,ye.value,ae.value].some(list=>Array.isArray(list)&&list.some(hasRecordedPlayerActivity))||(l.outs??0)>0||(l.inning??1)>1||!l.isTop||(l.batterIndex?.away??0)>0||(l.batterIndex?.home??0)>0||!!l.runners?.[1]||!!l.runners?.[2]||!!l.runners?.[3]||(o.away.score??0)>0||(o.home.score??0)>0||(l.balls??0)>(K.value??0)||(l.strikes??0)>(M.value??0)));
    function Ee(e){
      return e==="away"?{
        lineup:X,bench:ae,roster:Ue,fpRow:De,fpId:O,unavail:Ie,lineupStarterIds:le,slotSubHistory:Ae,lastDhAddedFromPoolId:Xe,team:o.away
      }
      :{
        lineup:q,bench:ye,roster:Sn,fpRow:xe,fpId:te,unavail:I,lineupStarterIds:fe,slotSubHistory:ie,lastDhAddedFromPoolId:Te,team:o.home
      }
      
    }
    const zn="/bs-ball/icons/baseball-color.svg",kn=Fu,{
      hasPerm:Ns
    }
    =ad();
    // #40：顶栏「快速记录」切换按钮闸门（与 Games.js 列表按钮同口径；不再仅看 gameStarted）
    const qrAuth=useAuthStore(),canQuickRecord=$(()=>hasQuickRecordGate(qrAuth.user,Ns));
    Gc("(max-width: 768px)");
    const{
      width:rl
    }
    =Pc(),ol=$(()=>Math.min(440,Math.max(272,rl.value-20))),ot=zc(),Pn=Wc(),ul=x(null),Cn=x(0),Ca=$(()=>({
      transform:`translateX(${Cn.value}px)`
    }
    ));
    let Tt=null;
    const Bn=x(!1),qn=x("local"),pl=x(null),Ba=new Set,we=ha({
      width:1280,bodyHeight:560
    }
    ),Z=ha({
      left:null,top:null
    }
    ),fl=$(()=>Z.left!=null&&Z.top!=null),cl=$(()=>Z.top!=null?`${Z.top}px`:O_),Ot=x(!1);
    let jn=null,Ia=null;
    const rn=x(!1),ut={
      width:0,bodyHeight:0,left:null,top:null
    };
    function Si(){
      const e=on();
      rn.value?(we.width=ut.width,we.bodyHeight=ut.bodyHeight,Z.left=ut.left,Z.top=ut.top,ut.left!=null?$t({
        left:ut.left,top:ut.top
      }
      ):$t(null),e&&(e.style.width="",e.style.height="",e.style.left="",e.style.top="",e.style.margin=""),rn.value=!1):(ut.width=we.width,ut.bodyHeight=we.bodyHeight,ut.left=Z.left,ut.top=Z.top,e&&(e.style.width="calc(100vw - 16px)",e.style.height="calc(100vh - 16px)",e.style.left="8px",e.style.top="8px",e.style.margin="0",e.style.position="fixed",we.bodyHeight=Math.max(260,window.innerHeight-16-46-34),we.width=window.innerWidth-16,Z.left=8,Z.top=8),rn.value=!0)
    }
    function on(){
      return document.querySelector(".live-watch-float-dialog.el-dialog")
    }
    function Jn(){
      const e=on()?.getBoundingClientRect().height;
      return e!=null&&Number.isFinite(e)&&e>0?Math.ceil(e):we.bodyHeight+56
    }
    function un(e,t){
      const a=Math.max(8,window.innerWidth-we.width-8),s=Math.max(8,window.innerHeight-Jn()-8);
      return{
        left:Math.min(a,Math.max(8,Math.round(e))),top:Math.min(s,Math.max(8,Math.round(t)))
      }
      
    }
    function $t(e){
      const t=document.documentElement;
      if(!e){
        t.style.removeProperty(gu),t.style.removeProperty(bu);
        return
      }
      t.style.setProperty(gu,`${e.left}px`),t.style.setProperty(bu,`${e.top}px`)
    }
    function ki(){
      if(Z.left==null||Z.top==null){
        $t(null);
        return
      }
      const e=un(Z.left,Z.top);
      Z.left=e.left,Z.top=e.top,$t(e)
    }
    function G(){
      const e=on();
      if(!e||Z.left==null||Z.top==null)return;
      const t=un(Z.left,Z.top);
      Z.left=t.left,Z.top=t.top,$t(t),e.style.position="fixed",e.style.margin="0",e.style.left=`${t.left}px`,e.style.top=`${t.top}px`,e.style.transform="none"
    }
    function pe(){
      if(Z.left!=null&&Z.top!=null)return;
      const e=on();
      if(!e)return;
      const t=e.getBoundingClientRect(),a=un(t.left,t.top);
      Z.left=a.left,Z.top=a.top,$t(a)
    }
    function tt(e,t){
      const a=un(e,t);
      Z.left=a.left,Z.top=a.top,G()
    }
    function yt(){
      const e=on();
      if(!e)return;
      const t=e.getBoundingClientRect();
      tt(t.left,t.top),Ms()
    }
    function In(){
      yt()
    }
    function qt(e){
      const t=a=>{
        if(a.button!==0)return;
        const s=a.target;
        if(s instanceof Element&&s.closest(".el-dialog__headerbtn, .live-watch-float-header-btn")||(a.preventDefault(),pe(),Z.left==null||Z.top==null))return;
        const r=a.clientX,p=a.clientY,g=Z.left,m=Z.top,y=w=>{
          w.pointerId===a.pointerId&&(w.preventDefault(),tt(g+(w.clientX-r),m+(w.clientY-p)))
        }
        ,b=w=>{
          if(w.pointerId===a.pointerId){
            e.removeEventListener("pointermove",y),e.removeEventListener("pointerup",b),e.removeEventListener("pointercancel",b);
            try{
              e.releasePointerCapture(a.pointerId)
            }
            catch{
              
            }
            yt()
          }
          
        };
        try{
          e.setPointerCapture(a.pointerId)
        }
        catch{
          
        }
        e.addEventListener("pointermove",y),e.addEventListener("pointerup",b),e.addEventListener("pointercancel",b)
      };
      return e.addEventListener("pointerdown",t),()=>e.removeEventListener("pointerdown",t)
    }
    function Fa(){
      Ia?.(),Ia=null
    }
    function dl(){
      G()
    }
    function Au(){
      G(),He(()=>{
        G();
        const e=on()?.querySelector(".el-dialog__header");
        e&&(Ia=qt(e))
      }
      )
    }
    function Ou(){
      In()
    }
    function Lu(){
      Fa(),$t(null)
    }
    function Eu(){
      return Math.min(Math.round(window.innerWidth*.98),A_)
    }
    function Nu(){
      return Math.max(Is,Math.round(window.innerHeight-100))
    }
    function ml(e){
      const t=Number.isFinite(e)?e:vu;
      return Math.min(Eu(),Math.max(vu,Math.round(t)))
    }
    function vl(e){
      const t=Number.isFinite(e)?e:Is;
      return Math.min(Nu(),Math.max(Is,Math.round(t)))
    }
    function Hs(){
      return ml(Math.round(window.innerWidth*.98))
    }
    function Ds(){
      return vl(Math.round(window.innerHeight*.78))
    }
    function Hu(){
      try{
        const e=localStorage.getItem(mu);
        if(!e){
          we.width=Hs(),we.bodyHeight=Ds(),Z.left=null,Z.top=null;
          return
        }
        const t=JSON.parse(e);
        we.width=ml(Number(t.width)),we.bodyHeight=vl(Number(t.bodyHeight));
        const a=Number(t.left),s=Number(t.top);
        if(Number.isFinite(a)&&Number.isFinite(s)){
          const r=un(a,s);
          Z.left=r.left,Z.top=r.top
        }
        else Z.left=null,Z.top=null
      }
      catch{
        we.width=Hs(),we.bodyHeight=Ds(),Z.left=null,Z.top=null
      }
      
    }
    function Ms(){
      try{
        localStorage.setItem(mu,JSON.stringify({
          width:we.width,bodyHeight:we.bodyHeight,left:Z.left,top:Z.top
        }
        ))
      }
      catch{
        
      }
      
    }
    function Pi(){
      if(we.width=ml(we.width),we.bodyHeight=vl(we.bodyHeight),Z.left!=null&&Z.top!=null){
        const e=un(Z.left,Z.top);
        Z.left=e.left,Z.top=e.top,$t(e),G()
      }
      Ms()
    }
    function Us(){
      jn?.(),jn=null,Ot.value=!1
    }
    function Du(e){
      if(e.button!==0)return;
      e.preventDefault(),Us();
      const t=e.clientX,a=e.clientY,s=we.width,r=we.bodyHeight;
      Ot.value=!0;
      const p=m=>{
        we.width=ml(s+(m.clientX-t)),we.bodyHeight=vl(r+(m.clientY-a))
      }
      ,g=()=>{
        window.removeEventListener("pointermove",p),window.removeEventListener("pointerup",g),window.removeEventListener("pointercancel",g),Ot.value=!1,jn=null,In()
      };
      window.addEventListener("pointermove",p),window.addEventListener("pointerup",g),window.addEventListener("pointercancel",g),jn=g
    }
    const Gs=$(()=>{
      const e=Lt.value??R.value;
      if(!e||!Re.value)return"";
      const t=String(ot.params.tenantCode??"").trim();
      return Pn.resolve({
        name:"AdminGameLiveWatch",params:{
          tenantCode:t||String(ot.params.tenantCode??""),eventId:String(Re.value),gameId:String(e)
        }
        ,query:{
          embed:"1",source:qn.value
        }
        
      }
      ).href
    }
    );
    function Vs(){
      return oe.value&&Li.value?Li.value:document.querySelector(".admin-main, .admin-main--mix")??ul.value
    }
    function Ci(){
      Tt?.disconnect(),Tt=null;
      const e=Vs();
      !e||typeof ResizeObserver>"u"||(Tt=new ResizeObserver(()=>wt()),Tt.observe(e))
    }
    function wt(){
      const e=Vs();
      if(!e){
        Cn.value=0;
        return
      }
      const t=e.getBoundingClientRect();
      Cn.value=t.width>0?t.left+t.width/2-window.innerWidth/2:0
    }
    function Mu(e){
      e==="float"?Uu("local"):e==="tab"&&Gu("local")
    }
    function Uu(e="local"){
      if(!(Lt.value??R.value)){
        J("请先开始比赛并保存场次后再打开观赛页","info");
        return
      }
      qn.value=e,Pi(),ki(),Bn.value=!0,e==="local"&&He(()=>{
        gl()
      }
      )
    }
    function Gu(e="local"){
      const t=Lt.value??R.value;
      if(!t){
        J("请先开始比赛并保存场次后再打开观赛页","info");
        return
      }
      const a=String(ot.params.tenantCode??"").trim(),s=Pn.resolve({
        name:"AdminGameLiveWatch",params:{
          tenantCode:a||String(ot.params.tenantCode??""),eventId:String(Re.value),gameId:String(t)
        }
        ,query:{
          source:e
        }
        
      }
      ).href,r=window.open(s,"_blank",e==="local"?"":"noopener,noreferrer");
      e==="local"&&r&&(Ba.add(r),setTimeout(()=>gl(),300))
    }
    function Ws(e){
      if(e.origin!==window.location.origin)return;
      const t=e.data;
      if(t?.type===$_){
        Bn.value=!1;
        return
      }
      if(t?.type===x_){
        const a=Lt.value??R.value;
        if(!a||Number(t.gameId??a)!==Number(a))return;
        watchRespondSnapshot(e.source)
      }
      
    }
    let Fn=null;
    function gl(e){
      const t=Lt.value??R.value;
      if(!t||!Re.value||!F.value)return;
      const a=e??pa({
        includeUndoStacks:!1
      }
      );
      if(!a)return;
      const s={
        type:R_,gameId:Number(t),payload:a,sentAt:Date.now()
      };
      console.log("[LiveDebug] postLiveWatchSnapshotToViewers: gameId:",Number(t),"sentAt:",s.sentAt);
      const r=window.location.origin;
      try{
        pl.value?.contentWindow?.postMessage(s,r)
      }
      catch{
        
      }
      for(const p of Array.from(Ba)){
        if(p.closed){
          Ba.delete(p);
          continue
        }
        try{
          p.postMessage(s,r)
        }
        catch{
          
        }
        
      }
      
    }
    // 观赛页主动请求快照：直接回复请求窗口并落本地缓存，不依赖打开观赛时记住的窗口集合
    function watchRespondSnapshot(e){
      const t=Lt.value??R.value;
      if(!t||!Re.value||!F.value)return;
      const a=pa({
        includeUndoStacks:!1
      }
      );
      if(!a)return;
      const s={
        type:R_,gameId:Number(t),payload:a,sentAt:Date.now()
      };
      console.log("[LiveDebug] watchRespondSnapshot: gameId:",Number(t),"homeLineup:",a.homeLineup?.length,"awayLineup:",a.awayLineup?.length);
      try{
        e?.postMessage(s,window.location.origin)
      }
      catch{
      }
      gl(a),Bi(a)
    }
    function Bi(e){
      if(!F.value||!Re.value)return;
      const t=Lt.value??R.value,a=Re.value;
      try{
        const s=JSON.stringify(e);
        if(t){
          const r=ws(a,t),p=ws(a,void 0);
          p!==r&&localStorage.removeItem(p),localStorage.setItem(r,s)
        }
        else localStorage.setItem(ws(a,void 0),s)
      }
      catch{
        
      }
      
    }
    function Ii(){
      if(substitutionMode.value)return;
      nt()||(Fn!=null&&clearTimeout(Fn),Fn=setTimeout(()=>{
        Fn=null;
        const e=pa({
          includeUndoStacks:!1
        }
        );
        e&&(e.undoHistoryCapped=An($e.value.slice(-20))),e&&Bi(e)
      }
      ,L_))
    }
    function Vu(){
      if(substitutionMode.value)return;
      if(nt())return;
      Fn!=null&&(clearTimeout(Fn),Fn=null);
      const e=pa({
        includeUndoStacks:!1
      }
      );
      e&&(e.undoHistoryCapped=An($e.value.slice(-20))),e&&Bi(e)
    }
    function jt(e){
      if(substitutionMode.value)return;
      if(nt()){
        console.log("[LiveDebug] syncLiveWatchSnapshot SKIPPED (suppressed)");
        return
      }
      if(!F.value||!Re.value)return;
      const t=pa({
        includeUndoStacks:!1
      }
      );
      if(!t)return;
      const a=Object.keys(t.playerStatsById??{
        
      }
      );
      console.log("[LiveDebug] syncLiveWatchSnapshot: payload playerStatsById keys:",a.length),gl(t),e?.persistCache==="immediate"?Bi(pa({
        includeUndoStacks:!1
      }
      )??t):e?.persistCache==="debounced"&&Ii()
    }
    const Fi=nd(),Re=$(()=>Number(ot.params.eventId));
    function bl(e,t){
      return t?`${_u}${e}-${t}`:`${_u}${e}`
    }
    function Xs(e){
      return`${E_}active-${e}`
    }
    function Tn(){
      try{
        F.value&&R.value&&sessionStorage.setItem(Xs(Re.value),String(R.value))
      }
      catch{
        
      }
      
    }
    function _l(){
      try{
        sessionStorage.removeItem(Xs(Re.value))
      }
      catch{
        
      }
      
    }
    const Lt=$(()=>{
      const e=ot.params.gameId;
      return e&&e!=="live"?Number(e):null
    }
    );
    let hl=null;
    function Wu(e){
      hl!=null&&clearTimeout(hl),ht.value=null,requestAnimationFrame(()=>{
        ht.value=e,hl=setTimeout(()=>{
          ht.value===e&&(ht.value=null),hl=null
        }
        ,N_)
      }
      )
    }
    let $n=0,Ta=!1,Ti=!1,$i=!1,Ri=!1;
    function nt(){
      return Ta||$n>0
    }
    function Ys(){
      Ta=!0,$n++
    }
    async function Ks(){
      await He(),await He(),to(),$n=Math.max(0,$n-1),Ta=!1,jt({
        persistCache:"immediate"
      }
      ),ft("away"),ft("home"),await He(),Zi()
    }
    function Xu(){
      nt()||Ri||(Ri=!0,queueMicrotask(()=>{
        Ri=!1,!nt()&&jt({
          persistCache:"immediate"
        }
        )
      }
      ))
    }
    function xi(e){
      Ta=!0,$n++;
      try{
        e()
      }
      finally{
        He(()=>{
          He(()=>{
            $n=Math.max(0,$n-1),Ta=!1
          }
          )
        }
        )
      }
      
    }
    let Ai=!1;
    function $a(e,t){
      if(l.flow&&isChainFlow(l.flow)&&!settleChainIfReady())return warnFlowBusy(l.flow),void 0;
      it.value||Ai||(Ai=!0,Wu(e),requestAnimationFrame(()=>{
        try{
          Yu(t,e)
        }
        finally{
          queueMicrotask(()=>{
            Ai=!1
          }
          )
        }
        
      }
      ))
    }
    function Yu(e,t){
      if(!it.value){
        if(e==="open:bip"){
          Yf();
          return
        }
        $o(e)
      }
      
    }
    const pn=[];
    function zs(e){
      return e==null?!1:Ye.value.some(t=>String(t.playerId)===String(e))
    }
    function qs(e){
      return xn(Ji(Ll.value.find(t=>String(t.id??t.name??"")===String(e))??null))
    }
    function Ge(e){
      if(!F.value)return;
      const t=e.filter(a=>a.from!==a.to);
      if(t.length!==0)for(const a of t){
        const s=tg(a.from,a.to);
        if(!s)continue;
        const r=ci(a.from,a.to),p={
          key:++Sa.value,playerId:a.playerId,dur:r,mode:"path",pathD:s,labelTop:qs(a.playerId).top,labelBottom:qs(a.playerId).bottom??void 0
        };
        Ye.value=[...Ye.value,p];
        const g=window.setTimeout(()=>{
          Ye.value=Ye.value.filter(m=>m.key!==p.key)
        }
        ,r*1e3+60);
        pn.push(g)
      }
      
    }
    function Oi(e){
      if(F.value)for(const t of e){
        if(!(t.base in hi))continue;
        const a=hi[t.base],s={
          key:++Sa.value,playerId:t.playerId,dur:.62,mode:"exit",exitX:a.x,exitY:a.y
        };
        Ye.value=[...Ye.value,s];
        const r=window.setTimeout(()=>{
          Ye.value=Ye.value.filter(p=>p.key!==s.key)
        }
        ,s.dur*1e3+70);
        pn.push(r)
      }
      
    }
    function Ku(e,t,a){
      return t===a?0:(Ge([{
        playerId:e,from:t,to:a
      }
      ]),ci(t,a))
    }
    function yl(e,t,a){
      const s=Ku(e,t,a),r=()=>Oi([{
        playerId:e,base:a
      }
      ]);
      if(s<=0){
        r();
        return
      }
      const p=window.setTimeout(()=>r(),s*1e3+35);
      pn.push(p)
    }
    function Qn(e,t){
      if(!(e.length===0&&t.length===0)&&(Ge(e),t.length!==0))for(const a of t){
        const s=e.find(g=>String(g.playerId)===String(a.playerId)&&g.to===a.base);
        if(!s){
          Oi([a]);
          continue
        }
        const r=ci(s.from,s.to),p=window.setTimeout(()=>{
          Oi([a])
        }
        ,r*1e3+35);
        pn.push(p)
      }
      
    }
    const Li=x(null),Ke=ud,js=[{
      to:1,cx:352.5,cy:445.5,r:40
    }
    ,{
      to:2,cx:240,cy:333,r:40
    }
    ,{
      to:3,cx:127.5,cy:445.5,r:40
    }
    ,{
      to:4,cx:240,cy:555,r:40
    }
    ],Rn=x(null),ne=ys(null),ze=ys(null);
    let Jt=0;
    const ce=ys(null),hh=ys(null);
    let Zn=0;
    function zu(){
      Zn===0&&(Zn=requestAnimationFrame(()=>{
        Zn=0,ce.value&&Mn(ce)
      }
      ))
    }
    let Ra=0,Js=0;
    const Qs={
      passive:!1,capture:!0
    }
    ,wl={
      capture:!0
    }
    ,ea=document,Zs={
      passive:!1,capture:!0
    }
    ,er=window;
    let Sl=null;
    function qu(){
      const e=Rn.value?.parentElement;
      !e||!(e instanceof HTMLElement)||Sl||(Sl={
        el:e,prevTouchAction:e.style.touchAction,prevOverscroll:e.style.overscrollBehavior
      }
      ,e.style.touchAction="none",e.style.overscrollBehavior="none")
    }
    function tr(){
      const e=Sl;
      e&&(e.el.style.touchAction=e.prevTouchAction,e.el.style.overscrollBehavior=e.prevOverscroll,Sl=null)
    }
    let kl=!1;
    function nr(e){
      ne.value&&e.preventDefault()
    }
    function ju(){
      kl||(kl=!0,er.addEventListener("touchmove",nr,Zs))
    }
    function ar(){
      kl&&(kl=!1,er.removeEventListener("touchmove",nr,Zs))
    }
    let ta=0,tSuppressClick=0;
    const Ju=$(()=>{
      const e=ne.value?.base;
      if(e==null)return[];
      const t=Ei.value;
      return js.filter(a=>va(e,a.to,t))
    }
    ),Ei=$(()=>({
      1:!!l.runners[1],2:!!l.runners[2],3:!!l.runners[3]
    }
    )),ge=x(null),Pl=x(!1);
    let xa=null;
    function Ni(){
      xa!=null&&(clearTimeout(xa),xa=null),Pl.value=!1
    }
    function Qu(){
      Ni(),Pl.value=!0,xa=setTimeout(()=>{
        xa=null,Pl.value=!1
      }
      ,420)
    }
    Ce(ge,e=>{
      e==null&&Ni()
    }
    );
    function Hi(){
      ge.value=null
    }
    const rdmBaseName=(base)=>Number(base)===4?lgText("liveGame.fixRunners.homeBase"):lgText(`liveGame.scoreboard.base${Number(base)}`);
    const lr=$(()=>ge.value?lgText("liveGame.rdm.title"):""),Zu=$(()=>{
      const e=ge.value;
      if(!e)return"";
      const from=rdmBaseName(e.fromBase),to=rdmBaseName(e.toBase);
      const route=e.toBase===e.fromBase?lgText("liveGame.rdm.routeStay",{base:from}):e.toBase===4?lgText("liveGame.rdm.routeToHome",{from}):lgText("liveGame.rdm.routeTo",{from,to});
      return `${e.runner.name} #${e.runner.number??"-"} · ${route}`
    }
    ),rdmSafePrompt=$(()=>{
      const e=ge.value;
      if(!e)return"";
      const from=rdmBaseName(e.fromBase),to=rdmBaseName(e.toBase);
      return e.toBase===e.fromBase?lgText("liveGame.rdm.safeStay",{base:from}):e.toBase===4?lgText("liveGame.rdm.safeToHome",{from}):e.toBase<e.fromBase?lgText("liveGame.rdm.safeBack",{from,to}):lgText("liveGame.rdm.safeAdvance",{from,to})
    }
    ),rdmOutPrompt=$(()=>{
      const e=ge.value;
      if(!e)return"";
      const from=rdmBaseName(e.fromBase),to=rdmBaseName(e.toBase);
      return e.toBase===e.fromBase?lgText("liveGame.rdm.outStay",{base:from}):e.toBase===4?lgText("liveGame.rdm.outToHome",{from}):e.toBase<e.fromBase?lgText("liveGame.rdm.outBack",{from,to}):lgText("liveGame.rdm.outAdvance",{from,to})
    }
    ),np=$(()=>{
      const e=ge.value;
      if(!e)return[];
      const t=l.runnerDragCiRunnerId,a=e.runner.id??e.runner.name??null;
      if(t!=null&&a===t&&e.fromBase===1&&e.toBase>1){
        const s=Yd(e.fromBase,e.toBase);
        if(s)return filterErrorReasons(s,l.playErrorCredited,l.playWpCredited,l.playPbCredited)
      }
      return filterErrorReasons(Wd(e.fromBase,e.toBase,{
        balls:l.balls,strikes:l.strikes,hasPitchThisAB:l.hasPitchThisAB,playWpCredited:l.playWpCredited,playPbCredited:l.playPbCredited,lastPitchWasBall:l.lastPitchWasBall
      }
      ),l.playErrorCredited,l.playWpCredited,l.playPbCredited)
    }
    ),ap=$(()=>{
      const e=ge.value;
      if(!e)return[];
      return Xd(e.fromBase,e.toBase,l.playOut?.firstKind==="batterCatch")
    }
    ),qe=x(!1),Cl=x(!1),at=x([]),St=x(0),Aa=x(null);
    let Oa=null;
    const fn=x(!1),cn=x(null),kt=x(null),Di=$(()=>{
      const e=Aa.value;
      return e==null?null:at.value[e]??null
    }
    ),homeForceOutVisible=$(()=>!!Di.value?.hasBehindOccupied),homeOutReasonItems=$(()=>[
      {key:"int",cn:"进攻方妨碍",en:"Offensive Interference"},
      ...(homeForceOutVisible.value?[{key:"force",cn:"封杀出局",en:"Force Out"}]:[]),
      {key:"tag",cn:"触杀出局",en:"Tagged Out"}
    ]
    ),Bl=$(()=>{
      if(!qe.value)return null;
      const e=St.value;
      return e<0?null:at.value[e]??null
    }
    ),lp=$(()=>{
      const e=St.value;
      return e<0?[]:at.value.slice(e)
    }
    ),ip=$(()=>lp.value.map((e,t)=>({
      key:`${e.runner.id??e.runner.name??t}`,runner:e.runner,idx:t,x:Qo.x-t*42,y:Qo.y,label:xn(Ji(e.runner))
    }
    )));
    function Il(){
      Oa!=null&&(clearTimeout(Oa),Oa=null)
    }
    function sp(e){
      let t=0;
      for(const a of e)a.from!==a.to&&(t=Math.max(t,ci(a.from,a.to)));
      return Math.round(t*1e3)
    }
    function ir(e){
      Il();
      const t=sp(e)+80;
      if(!F.value||t<=120){
        qe.value=!0;
        return
      }
      Oa=window.setTimeout(()=>{
        Oa=null,qe.value=!0
      }
      ,t)
    }
    function sr(){
      if(St.value<at.value.length-1){
        St.value+=1;
        return
      }
      up()
    }
    function na(){
      Il(),qe.value=!1,kt.value=null,at.value=[],St.value=0,fn.value=!1,cn.value=null,l.forceHomeRunnerId=null
    }
    function rp(e){
      const t=at.value[e];
      !t||(Aa.value=e,Cl.value=!0,Qu())
    }
    function Fl(){
      Cl.value=!1,Aa.value=null
    }
    function op(e){
      const t=Aa.value;
      t!=null&&at.value[t]&&(at.value[t].outcome="out",at.value[t].outReason=e,t===St.value&&sr()),Fl()
    }
    function Tl(e){
      const t=St.value,a=at.value[t];
      if(a){
        if(e==="out"){
          rp(t);
          return
        }
        a.outcome=e,sr()
      }
      
    }
    async function up(){
      const e=kt.value;
      if(!e)return;
      const t=at.value.map(a=>a.outcome==="out"&&a.outReason?"out_"+a.outReason:a.outcome);
      qe.value=!1,kt.value=null,at.value=[],St.value=0;
      if(e.kind==="force"){
        await e.onApply?.(t),fn.value=!1,cn.value=null,l.forceHomeRunnerId=null;
        return
      }
      await pp(e,t),fn.value=!1,cn.value=null
    }
    function $l(e,t,a,s,chain,chainOuts){
      if(e==="H3"||!be.value)return!1;
      const plan=resolveBatterForceAdvance({batterBase:t,runners:l.runners,batter:be.value});
      if(!plan?.homeRunners?.length)return!1;
      const resolvedOuts=e==="E"&&Array.isArray(chainOuts)?resolveErrorChainOuts(chainOuts,l.runners):[],skipHome=resolvedOuts.some(out=>out.runnerKey==="3"),adjPlan=skipHome?{
        ...plan,homeRunners:[]
      }:plan;
      gt();
      const context={
        kind:"hit",playType:e,bases:t,fielders:a,opts:s,plan:adjPlan,...(Array.isArray(chain)&&chain.length?{
          chain
        }:{})
        ,...(Array.isArray(chainOuts)&&chainOuts.length?{
          chainOuts
        }:{})
      };
      return adjPlan.homeRunners.length?startForceQueue(adjPlan,outcomes=>dp(context,outcomes)):(void dp(context,[]),!0)
    }
    function rr(e,t,a){
      const s=Qv(l.runners);
      if(s.length===0)return!1;
      l.forceHomeRunnerId=null;
      const r=be.value;
      if(!r)return!1;
      gt(),kt.value={
        kind:"walk",playType:e,fielders:t,opts:a
      }
      ,at.value=s.map(g=>({
        runner:g,outcome:"safe",allowViolation:!0,hasBehindOccupied:!0
      }
      )),St.value=0,cn.value=Jv(l.runners,r);
      const p=di(l.runners,r);
      return fn.value=p.length>0,p.length>0&&Ge(p),qe.value=!1,ir(p),!0
    }
    function Mi(e,t,a,s){
      const r=$s(1,l.runners);
      if(r.length===0)return!1;
      const forced=r.filter(g=>g.hasBehindOccupied);
      if(forced.length===0){
        fp(e,[]);
        return!0
      }
      const forceHome=forced[0];
      l.forceHomeRunnerId=forceHome?(forceHome.runner.id??forceHome.runner.name??null):null;
      const p=be.value;
      return p?(gt(),kt.value={
        kind:"fchoice",playType:e,outsToAdd:t,fielders:a,opts:s
      }
      ,at.value=forced.map(g=>({
        runner:g.runner,outcome:"safe",allowViolation:!1,hasBehindOccupied:!0
      }
      )),St.value=0,cn.value=fu(1,l.runners,p,["safe"]),fn.value=!1,qe.value=!0,!0):!1
    }
    async function pp(e,t){
      if(e.kind==="walk"){
        cp(e,t);
        return
      }
      if(e.kind==="fchoice"){
        fp(e,t);
        return
      }
      await dp(e,t)
    }
    function fp(e,t){
      l.flow=null,de("击球结果"),beginPlayLedger();
      const a=be.value,s=Se.value;
      ue(a),ue(s??void 0);
      pushHitSpray(e.playType,0,e.opts);
      const r={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      }
      ,p=l.runners[3],g=t[0]??"safe",hasHomeDecision=t.length>0;
      let m=0;
      hasHomeDecision&&p&&(ue(p),g==="safe"?(p.stats.batting.r=(p.stats.batting.r??0)+1,ls(1,{
        runner:p,batter:a,rbiDelta:1,pitcher:s??void 0,origin:"NORMAL"
      }
      ),a.stats.batting.rbi=(a.stats.batting.rbi??0)+1,D(LgAdvance({
          reasonCn:"野选推进得分",runner:p,from:3,to:4,rbiNote:`${a.name??"打者"}：1打点`
        }))):(Bt(Gt(p,"野选本垒出局")),m=1,D(LgFpMiss({runner:p,verdict:g==="out_int"?"妨碍守备出局 (Int.)":g==="out_force"?"封杀出局 (FO)":g==="out_tag"?"触杀出局 (TO)":"本垒出局 (Out)"})))),hasHomeDecision&&p&&(l.runners[3]=null),ni(a,e.outsToAdd);
      const y=Math.max(0,e.outsToAdd-m),b=e.playType==="FC"?"野选出局":e.playType==="DP"?"双杀出局":"三杀出局";
      os(y,Gt(a,b),b,{
        pbp:!1
      }
      ),a.stats.batting.ab=(a.stats.batting.ab??0)+1,e.playType==="DP"&&(a.stats.batting.gdp=(a.stats.batting.gdp??0)+1),applyChainFieldingStats(e.playType,e.fielders);
      const w=Gn(1,r,a,[g]).filter(move=>hasHomeDecision||!(move.from===3&&move.to===4)),P=[];
      P.push({
        playerId:a.id??a.name??"?",base:1
      }
      ),e.outsToAdd>=2&&r[1]&&P.push({
        playerId:r[1].id??r[1].name??"?",base:2
      }
      ),e.outsToAdd>=3&&r[2]&&P.push({
        playerId:r[2].id??r[2].name??"?",base:3
      }
      ),Qn(w,P);
      const A=e.playType==="FC"?"FC":"DP",T=isEnglishUi.value?`${a.name}: ${e.playType==="FC"?"Fielder's choice (FC)":e.playType==="DP"?`Double play (${LgNum(e.fielders).join("-")})`:`Triple play (${LgNum(e.fielders).join("-")})`}`:`${a.name}: ${e.playType==="FC"?"野选 (FC)":e.playType==="DP"?`${Un("DP",e.fielders)||"双杀 (DP)"}`:"三杀 (TP)"}`;
      Rt(T),l.balls=0,l.strikes=0,is(e.playType==="FC"?"FC":e.playType==="DP"?"DP":"TP"),Je(A,T),Qe()
    }
    function cp(e,t){
      const a=ei();
      l.flow=null,de("击球结果"),beginPlayLedger();
      const s=be.value,r=Se.value;
      ue(s),ue(r??void 0);
      const p={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      };
      cu(t,{
        runners:l.runners,batter:s,pitcher:r,addScore:Ct,recordRun:ls,handleOut:Bt,ensureBatting:y=>ue(y),addLog:D
      }
      ),fn.value||Ge(di(p,s));
      let g="OTHER",m="";
      e.playType==="BB"?(s.stats.batting.bb=(s.stats.batting.bb??0)+1,r?.stats?.pitching&&(r.stats.pitching.pitchBbHp=(r.stats.pitching.pitchBbHp??0)+1,r.stats.pitching.pitchBb=(r.stats.pitching.pitchBb??0)+1),g="BB",m=isEnglishUi.value?`${s.name}: Walk (BB)`:`${s.name}: 四坏 (BB)`,D(m,a??void 0),a&&(m=`${m} · ${a}`)):(s.stats.batting.hbp=(s.stats.batting.hbp??0)+1,r?.stats?.pitching&&(r.stats.pitching.pitchBbHp=(r.stats.pitching.pitchBbHp??0)+1,r.stats.pitching.pitchHbp=(r.stats.pitching.pitchHbp??0)+1),g="HBP",m=isEnglishUi.value?`${s.name}: Hit by pitch (HBP)`:`${s.name}: 死球 (HBP)`,D(m,a??void 0),a&&(m=`${m} · ${a}`)),l.balls=0,l.strikes=0,Je(g,m),Qe()
    }
    async function dp(e,t){
      l.flow=null,de("击球结果"),beginPlayLedger();
      const a=be.value,s=Se.value;
      ue(a),ue(s??void 0);
      // 本轮击球前的出局数：牺牲打必须 <2 出局，用于兜底拦掉旧「牺牲短打（安全）」子菜单在 2 出局时的误记（#735）
      const outsBeforePlay=l.outs;
      const r={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      }
      ,plan=e.plan??resolveBatterForceAdvance({batterBase:e.bases,runners:r,batter:a})
      ,hitReason=e.playType==="H2"?"二垒安打推进":e.playType==="H3"?"三垒安打推进":"一垒安打推进"
      ,reasonCn=e.playType==="E"?"失误推进":hitReason
      ,p=forcePlanText(plan,t);
      const chainOuts=e.playType==="E"?resolveErrorChainOuts(e.chainOuts,r):[];
      let wouldScoreWithoutError=null;
      if(chainOuts.length)wouldScoreWithoutError=!1;
      else if(e.playType==="E"&&plan.homeRunners.length&&t[0]==="safe"){
        const decision=await askErrorRunRbiDecision(plan.homeRunners[0].runner);
        if(decision==null)return;
        wouldScoreWithoutError=decision.wouldScoreWithoutError
      }
      pushHitSpray(e.playType,0,e.opts);
      const runCause=e.playType==="E"?"ERROR":"HIT";
      applyForcedHomeOutcomes(plan,t,{
        runCause,wouldScoreWithoutError,reasonCn,batter:a,pitcher:s
      }
      ),applyForcePlanMoves(plan,{
        runCause,reasonCn,batter:a,pitcher:s,logMoves:!1
      }
      ),fn.value||Ge(forcePlanAnimation(plan));
      if(chainOuts.length){
        for(const out of chainOuts){
          for(const base of [1,2,3])if(l.runners[base]===out.runner)l.runners[base]=null;
          const baseText=LgDpBaseName[out.base]??"",fielderName=It[out.pos]??out.pos;
          Bt(Gt(out.runner,`${baseText}封杀出局（${fielderName}）`),{
            pbp:!1
          }
          ),Dn([out.pos]);
          (out.runner?.id??out.runner?.name)!=null&&yl(out.runner.id??out.runner.name??"?",Number(out.runnerKey),out.base)
        }
        is("E",{
          runnerForceOut:!0
        })
      }
      const g=w=>au(w,{
        bipCode:e.opts?.bipCode,sprayZone:e.opts?.sprayZone,sprayFieldPos:e.opts?.sprayFieldPos,sprayX:e.opts?.sprayX,sprayY:e.opts?.sprayY,sprayDepth:e.opts?.sprayDepth
      }
      );
      let m="OTHER",y="";
      // 「失误 + 牺牲打」：按击球类型补记 SF/SH 与投手 pitchSf/pitchSh，且不计 AB（#735）
      // 官方规则 9.08(c)/(d)：被迫跑者本垒出局（或任一跑者因触击出局）时不记牺牲，改记打数；
      // 牺牲高飞要求跑者得分。这里按被迫回本垒的结果统一判定（本 play 有跑者出局 → 不记）。
      const homeRunnersSafe=!plan.homeRunners?.length||plan.homeRunners.every((home,index)=>(t[index]??"safe")==="safe");
      const sacType=e.playType==="E"&&!chainOuts.length&&outsBeforePlay<2&&homeRunnersSafe?LgErrorSacType(e.opts?.bipCode):null;
      if(e.playType==="H1")a.stats.batting.h=(a.stats.batting.h??0)+1,a.stats.batting.ab=(a.stats.batting.ab??0)+1,s?.stats?.pitching&&(s.stats.pitching.pitchH=(s.stats.pitching.pitchH??0)+1),m="H1",y=g(`${a.name}: ${hn("H1")}`),D(y,p??void 0),p&&(y=`${y}，${p}`);
      else if(e.playType==="H2")a.stats.batting.h=(a.stats.batting.h??0)+1,a.stats.batting.doubles=(a.stats.batting.doubles??0)+1,a.stats.batting.ab=(a.stats.batting.ab??0)+1,s?.stats?.pitching&&(s.stats.pitching.pitchH=(s.stats.pitching.pitchH??0)+1,s.stats.pitching.pitchDoubles=(s.stats.pitching.pitchDoubles??0)+1),m="H2",y=g(`${a.name}: ${hn("H2")}`),D(y,p??void 0),p&&(y=`${y}，${p}`);
      else if(e.playType==="H3")a.stats.batting.h=(a.stats.batting.h??0)+1,a.stats.batting.triples=(a.stats.batting.triples??0)+1,a.stats.batting.ab=(a.stats.batting.ab??0)+1,s?.stats?.pitching&&(s.stats.pitching.pitchH=(s.stats.pitching.pitchH??0)+1,s.stats.pitching.pitchTriples=(s.stats.pitching.pitchTriples??0)+1),m="H3",y=g(`${a.name}: ${hn("H3")}`),D(y,p??void 0),p&&(y=`${y}，${p}`);
      else if(e.playType==="E"){
        const chain=Array.isArray(e.chain)?e.chain:[],chainText=chain.length>1?`${nu(chain)} `:"";
        sacType?sacType==="SF"?(a.stats.batting.sf=(a.stats.batting.sf??0)+1,s?.stats?.pitching&&(s.stats.pitching.pitchSf=(s.stats.pitching.pitchSf??0)+1)):(a.stats.batting.sh=(a.stats.batting.sh??0)+1,s?.stats?.pitching&&(s.stats.pitching.pitchSh=(s.stats.pitching.pitchSh??0)+1)):a.stats.batting.ab=(a.stats.batting.ab??0)+1;
        for(const w of e.fielders)creditFieldingError(Vt(w));
        if(chainOuts.length){
          m="E",y=`${a.name}: ${chainText}${Un("E",e.fielders)||"失误 (E) 上垒"}`,y+=errorCreditNote(e.fielders),y+=`；${chainOuts.map(out=>`${LgDpBaseName[out.base]??""} ${logPlayerName(out.runner)} 封杀出局（${It[out.pos]??out.pos}）`).join("、")}`
        }else{
          creditErrorChain(e.fielders,chain,s);
          m="E",y=g(sacType?`${a.name}: 失误 + 牺牲打 (Error + Sac)`:`${a.name}: ${chainText}${Un("E",e.fielders)||"失误 (E) 上垒"}`),y+=errorCreditNote(e.fielders)
        }
        D(y)
      }
      l.balls=0,l.strikes=0,Je(m,y,sacType?{sacrificeCredit:sacType}:null),Qe()
    }
    function La(e,t,a,s){
      const r=s??e.getBoundingClientRect(),p={
        left:r.left,top:r.top,width:r.width>0?r.width:1,height:r.height>0?r.height:1
      }
      ,g=e.viewBox?.baseVal,m=g?.x??0,y=g?.y??0,b=g&&g.width>0?g.width:400,w=g&&g.height>0?g.height:400,P=p.width,A=p.height,T=(e.getAttribute("preserveAspectRatio")??"").trim().toLowerCase();
      if(T==="none")return{
        x:m+(t-p.left)/P*b,y:y+(a-p.top)/A*w
      };
      const Y=/\bslice\b/.test(T),j=P/b,ee=A/w,V=Y?Math.max(j,ee):Math.min(j,ee),E=P-b*V,U=A-w*V;
      let d=E/2,z=U/2;
      T.includes("xmin")?d=0:T.includes("xmax")&&(d=E),T.includes("ymin")?z=0:T.includes("ymax")&&(z=U);
      const se=p.left+d,_e=p.top+z;
      return{
        x:m+(t-se)/V,y:y+(a-_e)/V
      }
      
    }
    function Ui(e,t,a,s){
      const r=[];
      for(const m of js){
        if(!va(a,m.to,s)||Math.abs(e-m.cx)>m.r||Math.abs(t-m.cy)>m.r)continue;
        const y=Math.hypot(e-m.cx,t-m.cy);
        r.push({
          z:m,d:y
        }
        )
      }
      if(r.length===0)return null;
      r.sort((m,y)=>m.d-y.d);
      const p=r[0].z,g=t<p.cy?"safe":"out";
      return{
        to:p.to,half:g
      }
      
    }
    function or(){
      const e=ne.value;
      if(!e){
        ze.value=null;
        return
      }
      const t=La(e.svg,e.lastClientX,e.lastClientY);
      ze.value=Ui(t.x,t.y,e.base,Ei.value)
    }
    function mp(e){
      const t=ne.value;
      if(!t||t.base!==e)return{
        dx:0,dy:0
      };
      const a=La(t.svg,t.lastClientX,t.lastClientY),s=La(t.svg,t.startClientX,t.startClientY,t.dragStartLayout);
      return{
        dx:a.x-s.x,dy:a.y-s.y
      }
      
    }
    function ur(e){
      const t=ne.value;
      if(!t||t.base!==e||!t.moved)return"";
      const{
        dx:a,dy:s
      }
      =mp(e);
      return`translate(${a},${s})`
    }
    function vp(){
      Jt===0&&(Jt=requestAnimationFrame(()=>{
        Jt=0,or(),ne.value&&Mn(ne)
      }
      ))
    }
    function pr(e){
      const t=ne.value;
      if(!t||e.pointerId!==t.pointerId)return;
      t.lastClientX=e.clientX,t.lastClientY=e.clientY;
      const a=t.pointerType==="touch"?D_:H_,s=Math.hypot(e.clientX-t.startClientX,e.clientY-t.startClientY);
      if(t.holdArmed&&s>=a&&(t.moved=!0),t.pointerType==="touch"&&t.moved&&!t.touchDragReCaptured){
        t.touchDragReCaptured=!0;
        try{
          t.svg.releasePointerCapture(t.pointerId)
        }
        catch{
          
        }
        try{
          t.svg.setPointerCapture(t.pointerId)
        }
        catch{
          
        }
        Mn(ne)
      }
      (t.pointerType==="touch"&&t.moved||t.moved)&&e.preventDefault(),t.moved&&vp()
    }
    function gp(e,t){
      if(l.flow?.type==="ADVANCE_FE"&&l.flow.advanceFeStep==="pick_target"&&l.flow.runner&&l.flow.errorPos!=null){
        lc(e),t.preventDefault(),t.stopPropagation();
        return
      }
      if(l.flow&&isChainFlow(l.flow)&&!settleChainIfReady()){
        warnFlowBusy(l.flow),t.preventDefault(),t.stopPropagation();
        return
      }
      if(nn.value&&!l.flow){
        t.preventDefault(),t.stopPropagation();
        return
      }
      // 同垒牵制暴传/失误推进：选完责任守备员后，点击目标垒完成（目标垒可能本来空着）
      if(l.flow?.type==="ADVANCE_FE"&&l.flow.advanceFeStep==="pick_target"&&l.flow.runner&&l.flow.errorPos!=null){
        lc(e),t.preventDefault(),t.stopPropagation();
        return
      }
      if(!l.runners[e]&&!l.flow){
        vs(e),t.preventDefault(),t.stopPropagation();
        return
      }
      bp(e,t)
    }
    function bp(e,t){
      if(Le.value||nn.value&&!l.flow)return;
      const a=l.flow;
      if(a&&"selectRunner"in a&&a.selectRunner){
        vs(e),t.preventDefault(),t.stopPropagation();
        return
      }
      if(l.flow||l.needNextBatter&&Ut()===0||!l.runners[e]||t.button!==0)return;
      t.stopPropagation(),t.pointerType!=="touch"&&t.preventDefault();
      const s=Rn.value;
      if(!s)return;
      const r=s.getBoundingClientRect(),p={
        left:r.left,top:r.top,width:r.width>0?r.width:1,height:r.height>0?r.height:1
      };
      ze.value=null,ne.value={
        base:e,pointerId:t.pointerId,pointerType:t.pointerType,startClientX:t.clientX,startClientY:t.clientY,lastClientX:t.clientX,lastClientY:t.clientY,moved:!1,holdArmed:!1,holdTimerId:null,svg:s,dragStartLayout:p
      };
      const g=t.pointerType==="touch"?U_:M_,m=window.setTimeout(()=>{
        const y=ne.value;
        !y||y.pointerId!==t.pointerId||(y.holdArmed=!0,Mn(ne))
      }
      ,g);
      ne.value.holdTimerId=m,t.pointerType==="touch"&&ju();
      try{
        s.setPointerCapture(t.pointerId)
      }
      catch{
        
      }
      qu(),or(),Gi(),ea.addEventListener("pointermove",pr,Qs),ea.addEventListener("pointerup",Rl,wl),ea.addEventListener("pointercancel",Rl,wl)
    }
    function Gi(){
      ea.removeEventListener("pointermove",pr,Qs),ea.removeEventListener("pointerup",Rl,wl),ea.removeEventListener("pointercancel",Rl,wl)
    }
    function Rl(e){
      const t=ne.value;
      if(!t||e.pointerId!==t.pointerId)return;
      t.holdTimerId!=null&&(window.clearTimeout(t.holdTimerId),t.holdTimerId=null);
      try{
        t.svg.releasePointerCapture(e.pointerId)
      }
      catch{
        
      }
      ar(),Gi(),tr(),Jt!==0&&(cancelAnimationFrame(Jt),Jt=0),ta=performance.now()+450;
      const a=ze.value;
      Mn(ne),ne.value=null,ze.value=null;
      const s=Rn.value,r=t.base,p=l.runners[r];
      if(!p||!s)return;
      if(!t.moved){
        vs(r);
        return
      }
      const g=Ei.value,m=Number.isFinite(e.clientX)?e.clientX:t.lastClientX,y=Number.isFinite(e.clientY)?e.clientY:t.lastClientY,b=La(t.svg,m,y);
      let w=Ui(b.x,b.y,r,g);
      if(w!=null&&!va(r,w.to,g)&&(w=null),w==null){
        const P=La(t.svg,t.lastClientX,t.lastClientY);
        w=Ui(P.x,P.y,r,g),w!=null&&!va(r,w.to,g)&&(w=null)
      }
      w==null&&a!=null&&va(r,a.to,g)&&(w=a),!(w==null||!va(r,w.to,g))&&(wr(),wt(),ge.value={
        runner:p,fromBase:r,toBase:w.to,phase:w.half==="safe"?"safePick":"outPick"
      }
      ,Qu())
    }
    function _p(){
      ge.value&&(ge.value.phase="safePick")
    }
    function hp(){
      ge.value&&(ge.value.phase="outPick")
    }
    function yp(){
      ge.value&&(ge.value.phase="result")
    }
    function wp(e,t,a,s,r,rbiNote){
      const p=Se.value,m=y=>{
        D(y),Nd(r)&&yf(y,e.name??"")
      }
      ,g=advanceOrigin(r);
      if(a===t){
        t>=1&&t<=3?m(LgAdvance({reasonCn:s,runner:e,from:t,to:t})):m(LgStay(logPlayerName(e))),Qa(!1);
        return
      }
      t>0&&(l.runners[t]=null),a===4?(ls(1,{runner:e,pitcher:p,origin:g}),e.stats.batting.r=(e.stats.batting.r??0)+1,m(LgAdvance({reasonCn:s,runner:e,from:t,to:4,rbiNote}))):(l.runners[a]=e,m(LgAdvance({reasonCn:s,runner:e,from:t,to:a}))),Qa(!1)
    }
    function creditPickoffAttempt(){
      const pitching=Se.value?.stats?.pitching;
      pitching&&(pitching.pickoffAttempts=(pitching.pickoffAttempts??0)+1)
    }
    function Sp(e){
      const t=ge.value;
      if(!t)return;
      const{
        runner:a,fromBase:s,toBase:r
      }
      =t,p=a.id??a.name??"?";
      if(!va(s,r,Ei.value)){
        ge.value=null,J("前方垒位有人，请先处理前位跑者","warning");
        return
      }
      de(`拖拽进垒-安全[${s}>${r}]`),ge.value=null,e.id==="safe_sb"&&(a.stats.batting.sb=(a.stats.batting.sb??0)+1,paceCatcherStat("catcherSb"));
      if(e.id==="safe_pb"&&!l.playPbCredited)l.playPbCredited=!0,l.playWpCredited=!1,paceCatcherStat("pb"),D(LgPitch({who:Vt("C")?.name??"捕手",kind:"passed_ball"}));
      const g=Se.value;
      if(e.id==="safe_wp"&&!l.playWpCredited){
        l.playPbCredited=!1,l.playWpCredited=!0,g?.stats?.pitching&&(g.stats.pitching.wp=(g.stats.pitching.wp??0)+1),D(LgPitch({who:g?.name??"投手",kind:"wild_pitch"}))
      }
      // 同一 play 内先有暴投/捕逸时，承接推进走普通进垒并沿用 WP/PB 来源；
      // 只有前一次事件是失误时才需要选失误责任守备员（否则会产生幽灵失误日志与非自责分归因）。
      const samePlayWpPb=e.id==="safe_same_err"&&!l.playErrorCredited&&(l.playWpCredited||l.playPbCredited),advanceReasonId=samePlayWpPb?(l.playWpCredited?"safe_wp":"safe_pb"):e.id,advanceReasonCn=samePlayWpPb?(l.playWpCredited?"同一play内暴投推进":"同一play内捕逸推进"):e.cn;
      // #697：本 play 已记过失误时，「同一play内失误推进」只负责跑者进垒，不再二次点选失误守备员；
      // 菜单仅在拖拽到合法目标垒时出现，直接用目标垒 r 完成（失误明细已在前面录入过）。
      if(e.id==="safe_same_err"&&l.playErrorCredited){
        l.flow={
          type:"ADVANCE_FE",runner:a,runnerBase:s,outAtBase:r,selectRunner:!1,advanceFeStep:"pick_target",advanceFeReasonId:e.id,advanceFeReasonCn:e.cn
        }
        ,lc(r);
        return
      }
      if(zd.has(e.id)&&!samePlayWpPb){
        l.flow={
          type:"ADVANCE_FE",runner:a,runnerBase:s,outAtBase:r,selectRunner:!1,advanceFeStep:"pick_fielder",advanceFeReasonId:e.id,advanceFeReasonCn:e.cn
        }
        ,J(lu(e.id));
        return
      }
      if(e.id==="safe_ap"&&r===s){
        Qa(!1);
        LgPick([{
          key:"none",label:"牵制未果（安全回垒）"
        }
        ,{
          key:"out",label:"牵制出局"
        }
        ,{
          key:"err",label:"暴传失误推进"
        }
        ],"投手牵制","请选择牵制结果（未造成进垒·出局 / 牵制出局 / 暴传失误推进）：").then(pk=>{
          if(pk==="none"){
            creditPickoffAttempt(),D(LgPickoffNone({pitcher:Se.value,base:s}));
            return
          }
          if(pk==="out"){
            l.flow={
              type:"PICKOFF_OUT",runner:a,runnerBase:s,selectRunner:!1
            }
            ,J("请点击接球触杀的守备员（牵制出局）");
            return
          }
          pk==="err"&&(l.flow={
            type:"ADVANCE_FE",runner:a,runnerBase:s,outAtBase:r,selectRunner:!1,advanceFeStep:"pick_fielder",advanceFeReasonId:"safe_pk_err",advanceFeReasonCn:"牵制失误推进"
          }
          ,J(lu("safe_pk_err")))
        }
        );
        return
      }
      let rbiWho=null;
      e.id==="safe_last_play_sac"&&s!==r&&(rbiWho=wf(r)),e.id==="safe_last_play_rbi"&&r===4&&(rbiWho=creditLastBatterRbi());
      wp(a,s,r,advanceReasonCn,advanceReasonId,rbiWho?`${rbiWho.name??"打者"}：1打点`:void 0),Ge([{
        playerId:p,from:s,to:r
      }
      ])
    }
    function newRunnerOutOtherId(){
      return`ro-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`
    }
    async function promptRunnerOutOtherReason({initial="",editing=!1}={}){
      try{
        const e=await LgBox({
          title:lgText(editing?"liveGame.runnerOutOther.editTitle":"liveGame.runnerOutOther.title"),message:lgText("liveGame.runnerOutOther.message"),showInput:!0,inputValue:initial,inputPlaceholder:lgText("liveGame.runnerOutOther.placeholder"),inputValidator:t=>{
            const a=String(t??"").trim();
            return a?a.length>120?lgText("liveGame.runnerOutOther.tooLong"):!0:lgText("liveGame.runnerOutOther.required")
          }
          ,confirmButtonText:lgText("liveGame.runnerOutOther.save"),cancelButtonText:lgText("liveGame.common.cancel"),showCancelButton:!0,draggable:!0
        }
        );
        return String(e?.value??"").trim()
      }
      catch{
        return null
      }
    }
    async function editRunnerOutOtherReason(e){
      if(!F.value||finalReviewMode||substitutionMode.value||!e?.id)return;
      const t=String(e.text??""),a=await promptRunnerOutOtherReason({
        initial:t,editing:!0
      }
      );
      if(a==null)return;
      const s=ke.value.findIndex(r=>r&&typeof r=="object"&&r.customReason?.id===e.id);
      if(s<0)return;
      const r=ke.value[s],p=LgReplaceNote(r.head,t,a);
      if(p==null){
        Fe.warning({
          message:lgText("liveGame.runnerOutOther.editFailed"),duration:8000
        }
        );
        return
      }
      ke.value.splice(s,1,{
        ...r,head:p,customReason:{
          ...r.customReason,text:a
        }
      }
      ),jt({
        persistCache:"immediate"
      }
      );
      const saved=await Zr();
      saved&&Fe.success({
        message:lgText("liveGame.runnerOutOther.saved"),duration:3000
      }
      )
    }
    async function kp(e){
      const t=ge.value;
      if(!t)return;
      const{
        runner:a,fromBase:s,toBase:r
      }
      =t,p=a.id??a.name??"?";
      // #699：半局已三出局、等待下一打者或比赛结束时不允许再拖拽出局，避免局数/统计继续累加
      if(l.outs>=3||l.needNextBatter||l.isGameEnd){
        ge.value=null;
        J("本半局已达三出局或当前打席未完成，无法记录跑者出局；请先确认半局结束/攻守交换","warning");
        return
      }
      if(e.id==="out_other"){
        // 先收起原因面板：它盖在 MessageBox 之上会挡住「保存理由」；取消则本次出局不记录。
        ge.value=null;
        const customText=await promptRunnerOutOtherReason();
        if(customText==null)return;
        e={
          ...e,customText,customReasonId:newRunnerOutOtherId()
        }
      }
      if(ge.value=null,e.id==="out_steal_fail"){
        de(`拖拽-触杀出局(盗垒失败)[${s}>${r}]`),clearChainVisual(),l.flow={
          type:"RUNNER_OUT_TAG",runner:a,runnerBase:s,outAtBase:r,outType:"tag",stealFail:!0,steps:[]
        }
        ,J("盗垒失败：请从捕手（C）开始点选传球链（夹杀可继续点选记录多传）");
        return
      }
      if(e.id==="out_tag"||e.id==="out_force"){
        const isForce=e.id==="out_force";
        de(`拖拽-${isForce?"封杀":"触杀"}出局[${s}>${r}]`),clearChainVisual(),l.flow={
          type:isForce?"RUNNER_OUT_FORCE":"RUNNER_OUT_TAG",runner:a,runnerBase:s,outAtBase:r,outType:isForce?"force":"tag",steps:[]
        }
        ,J("请点击完成该出局的守备员（夹杀可继续点选记录多传）");
        return
      }
      if(e.id==="out_pk"){
        // #761：牵制出局不一定由投手发起，登记实际传球链（发起人→触杀者），PO/A 按链记账
        de(`拖拽-牵制出局[${s}>${r}]`),clearChainVisual(),l.flow={
          type:"RUNNER_OUT_TAG",runner:a,runnerBase:s,outAtBase:r,outType:"pickoff",steps:[]
        }
        ,J("牵制出局：请按传球顺序点选守备员（发起人→触杀者，可继续点选记录多传）");
        return
      }
      if(e.id==="out_oi"){
        de(`拖拽-妨碍[${s}>${r}]`),l.runners[s]=null,yl(p,s,r),l.halfInningOuts.push(Gt(a,"妨碍出局").trim()),l.outs++,Ipy(),recordPlayOut([]);
        const m=LgOut({reasonCn:e.cn,runner:a,from:s,to:r,outsCum:1,total:l.outs});
        D(m),l.outs>=3&&(Je("THIRD_OUT",m),Qe());
        return
      }
      de(`拖拽-出局[${s}>${r}]`),l.runners[s]=null,yl(p,s,r),l.halfInningOuts.push(Gt(a,"出局").trim()),l.outs++,Ipy(),recordPlayOut([]);
      const g=LgOut({
        reasonCn:e.cn,runner:a,from:s,to:r,note:e.customText,noteIsCustom:!!e.customText,outsCum:1,total:l.outs
      }
      );
      D(g,void 0,e.customText?{
        customReason:{
          id:e.customReasonId,text:e.customText
        }
      }
      :void 0),l.outs>=3&&(Je("THIRD_OUT",g),Qe())
    }
    function Pt(){
      return{
        batting:{
          ab:0,r:0,h:0,rbi:0,bb:0,hbp:0,so:0,so_swing:0,so_looking:0,sf:0,sh:0,sb:0,cs:0,doubles:0,triples:0,hr:0,gdp:0,io:0
        }
        ,pitching:{
          ip:0,np:0,pitchH:0,er:0,pitchR:0,unearnedR:0,pendingR:0,pitchBbHp:0,pitchSo:0,pitchHr:0,pitchInsideParkHr:0,pitchPa:0,pitchBf:0,pitchBb:0,pitchIbb:0,pitchHbp:0,pitchDoubles:0,pitchTriples:0,pitchSh:0,pitchSf:0,pitchIo:0,pickoffAttempts:0,go:0,fo:0,gs:0,wp:0,bk:0,pk:0
        }
        ,fielding:{
          po:0,a:0,e:0,ip:0,dp:0,pb:0,catcherSb:0,catcherCs:0
        }
        
      }
      
    }
    function ue(e){
      if(!e)return;
      if(!e.stats){
        e.stats=Pt();
        return
      }
      const t=Pt();
      e.stats.batting?e.stats.batting={
        ...t.batting,...e.stats.batting
      }
      :e.stats.batting={
        ...t.batting
      }
      ,e.stats.pitching?e.stats.pitching={
        ...t.pitching,...e.stats.pitching
      }
      :e.stats.pitching={
        ...t.pitching
      }
      ,e.stats.fielding?e.stats.fielding={
        ...t.fielding,...e.stats.fielding
      }
      :e.stats.fielding={
        ...t.fielding
      }
      ;
      // 旧数据兼容：仅有 bbHp/pitchBbHp 合计时回填 bb/pitchBb
      const b=e.stats.batting,p=e.stats.pitching;
      if(!(Number(b.bb)>0)&&!(Number(b.hbp)>0)&&Number(b.bbHp)>0)b.bb=Number(b.bbHp);
      if(!(Number(p.pitchBb)>0)&&!(Number(p.pitchHbp)>0)&&Number(p.pitchBbHp)>0)p.pitchBb=Math.max(0,Number(p.pitchBbHp)-Number(p.pitchHbp||0))
    }
    function cr(){
      return l.isTop?"home":"away"
    }
    function dn(){
      const{
        lineup:e,fpRow:t,fpId:a,bench:s
      }
      =Ee(cr());
      if(t.value)return t.value;
      const p=a.value;
      if(p!=null){
        const q=s.value.find(g=>Number(g.id)===Number(p));
        if(q)return q;
        // 大谷规则：DH 兼投时 fpId 在打线中，直接取打线行
        const lf=e.value.find(g=>Number(g.id)===Number(p));
        if(lf)return lf
      }
      const r=e.value.find(g=>Nn(g.position)==="P");
      return r??null
    }
    function Ea(e=1){
      const t=dn();
      l.playErrorCredited=!1,l.playWpCredited=!1,l.playPbCredited=!1,l.lastPitchWasBall=!1;
      t&&(ue(t),t.stats?.pitching&&(t.stats.pitching.np=(t.stats.pitching.np??0)+e))
    }
    function $q(){
      const e=dn();
      e&&(ue(e),e.stats?.pitching&&(e.stats.pitching.pitchPa=(e.stats.pitching.pitchPa??0)+1,e.stats.pitching.pitchBf=(e.stats.pitching.pitchBf??0)+1))
    }
    function $z(e){
      const t=e?.stats?.pitching??{
        
      };
      return (t.np??0)+(t.ip??0)+(t.pitchSo??0)+(t.pitchH??0)+(t.er??0)+(t.pickoffAttempts??0)+(t.wp??0)+(t.bk??0)+(t.pitchBbHp??0)+(t.pitchPa??0)+(t.pitchBf??0)>0
    }
    function Et(e){
      return e!=null&&e.id<0
    }
    function xl(e){
      return e.filter(t=>!Et(t))
    }
    const Pe=x("abbr_back"),{
      showPitchMenuOptionIcons:Al
    }
    =Jd();
    function Vi(e){
      return e==="no_back"||e==="abbr_back"||e==="name_back"
    }
    const Na=$(()=>Vi(Pe.value));
    function dr(e){
      const t=e.trim(),a=G_;
      if(t.length<=a)return t;
      const s=Math.max(1,a-1);
      return`${t.slice(0,s)}…`
    }
    function xn(e){
      if(!Vi(Pe.value))return e;
      let t=null;
      if(e.bottom!=null){
        const a=dr(e.bottom).trim();
        t=a.length?a:null
      }
      return{
        top:dr(e.top),bottom:t
      }
      
    }
    const Ol=$(()=>l.needNextBatter&&l.outs>=3&&!lt.value),Pp=$(()=>!!(k.value||l.flow||Ol.value||F.value&&!Ur.value));
    function mr(e){
      return Ee(e).lineupStarterIds
    }
    function vr(e){
      return Ee(e).slotSubHistory
    }
    function gr(e){
      const t=Ee(e).lineup.value;
      return Array.from({
        length:12
      }
      ,(a,s)=>{
        const r=t[s];
        if(!r||Et(r))return null;
        const p=Number(r.id);
        return Number.isFinite(p)&&p>0?p:null
      }
      )
    }
    function br(){
      le.value.every(e=>e==null)&&(le.value=gr("away")),fe.value.every(e=>e==null)&&(fe.value=gr("home"))
    }
    function _r(e,t,a){
      // #444：换人前先把「当时的名单」冻进 lineupStarterIds。不冻的话它一直全 null，
      // 保存时 No() 第一行的 br() 会拿换人后的名单反推先发 → 替补顶掉先发的棒次与行序
      // （BOX SCORE 上下颠倒）。这里只在全 null 时填，不会覆盖快照路径带回的值；
      // 三条换人路径（换守备/代跑/代打）都是在名单数组被改动之前调用本函数，取到的正是换人前状态。
      const cap=mr(e).value;
      Array.isArray(cap)&&cap.every(x=>x==null)&&(mr(e).value=gr(e));
      if(t<0||t>=12||a==null)return;
      const s=Number(a);
      if(!Number.isFinite(s)||s<=0)return;
      const r=mr(e).value;
      if(Number(r[t])===s)return;
      const p=vr(e),g=p.value[t]??[];
      if(g.includes(s))return;
      const m=[...p.value];
      m[t]=[...g,s],p.value=m
    }
    function hr(e){
      return Array.isArray(e)?Array.from({
        length:12
      }
      ,(t,a)=>{
        const s=e[a],r=Number(s);
        return Number.isFinite(r)&&r>0?r:null
      }
      ):Array(12).fill(null)
    }
    function yr(e){
      return Array.isArray(e)?Array.from({
        length:12
      }
      ,(t,a)=>{
        const s=e[a];
        return Array.isArray(s)?s.map(r=>Number(r)).filter(r=>Number.isFinite(r)&&r>0):[]
      }
      ):Array.from({
        length:12
      }
      ,()=>[])
    }
    function wr(){
      const e=l.runnerDragCiRunnerId;
      if(e==null)return;
      const t=l.runners[1];
      (t!=null?t.id??t.name??null:null)!==e&&(l.runnerDragCiRunnerId=null)
    }
    Ce(()=>[l.runners[1],l.runners[2],l.runners[3]],()=>{
      wr()
    }
    ,{
      deep:!0
    }
    );
    function Sr(e){
      if(!(!e.bipSpray&&!e.bipCode))return{
        ...e.bipCode?{
          bipCode:e.bipCode
        }
        :{
          
        }
        ,...e.bipSpray??{
          
        }
        
      }
      
    }
    function kr(e){
      return JSON.parse(JSON.stringify(e))
    }
    function An(e){
      return e.map(kr)
    }
    function Pr(e){
      if(!Array.isArray(e))return[];
      const t=[];
      for(const a of e)if(!(!a||typeof a!="object"))try{
        t.push(kr(a))
      }
      catch{
        
      }
      return t
    }
    function Cp(e){
      const t=e.undoHistory??e.undoHistoryCapped,a=e.redoHistory??e.redoHistoryCapped;
      // 重进现场/从云端恢复时把「已送出的落点 rid」一并恢复，再据此剔除撤销栈里的重复项：
      // 否则快照里带着已入库的记录，下一次撤销就把它放回队列、再被 co() 送一遍。
      Array.isArray(e.spraySentRids)&&e.spraySentRids.forEach(rid=>typeof rid=="string"&&sentHitSprayRids.add(rid));
      $e.value=Array.isArray(t)&&t.length>0?Pr(t):[],Ne.value=Array.isArray(a)&&a.length>0?Pr(a):[],pruneSentSpraySnapshots()
    }
    const aa=x(!1),Cr=$(()=>$e.value.length>0);
    let Nt=null;
    const Ha=x(null),Bp=x(!1),Ip=x(!1),Br=x(!1),Ir=x(!1),Fr=x(!1),Fp=x(!1),Tr=x(!1),$r=$(()=>Tr.value?"click":"hover");
    let Da=null;
    function Wi(){
      Tr.value=!!Da?.matches||"ontouchstart"in window
    }
    const lt=x(!1),Ma=x(!1),Xi=x("away"),Ua=x(""),la=x(!1),On=x(!1),mt=x("fielder"),ia=x("away"),Ga=x(null),Qt=x(null),Va=x(null),sa=x(null),Tp=$(()=>mt.value==="pinchHit"?lgText("liveGame.sub.pinchHit"):lgText("liveGame.sub.substitute"));
    const substitutionMode=x(!1),substitutionModeBefore=x(null),substitutionModeHistoryBase=x(null),substitutionModeBusy=x(!1),substitutionModeTransactionId=x(null),substitutionModeCommitFailed=x(!1),substitutionModeLogBase=x(null),substitutionModeUndoEntry=x(null),subBenchSheetOpen=x(!1),subBenchSheetSide=x("defense"),awayStarterFpId=x(null),homeStarterFpId=x(null),rotationDraft=x("");
    // 球场/日志分栏：吸附边持久化；尺寸由 LiveGamePbpSplitter 持有，拖动不触发整页重渲染。
    const pbpViewportWidth=()=>typeof window!=="undefined"?window.innerWidth:1440;
    const pbpDock=x(readPbpDock()),pbpNarrow=x(pbpViewportWidth()<=PBP_NARROW_MAX);
    const pbpEffectiveDock=$(()=>effectivePbpDock(pbpDock.value,pbpNarrow.value?PBP_NARROW_MAX:pbpViewportWidth()));
    function setPbpDock(dock){
      const next=normalizePbpDock(dock);
      if(pbpNarrow.value&&isHorizontalDock(next))return;
      pbpDock.value=next,persistPbpDock(next)
    }
    const pbpNarrowQuery=typeof window!=="undefined"&&window.matchMedia?window.matchMedia(`(max-width:${PBP_NARROW_MAX}px)`):null;
    function syncPbpNarrow(){
      pbpNarrow.value=!!pbpNarrowQuery?.matches
    }
    As(()=>{
      syncPbpNarrow(),pbpNarrowQuery?.addEventListener?.("change",syncPbpNarrow)
    }
    );
    yu(()=>{
      pbpNarrowQuery?.removeEventListener?.("change",syncPbpNarrow)
    }
    );
    let fieldingPositionsTrusted=!1;
    function $p(e){
      return Ee(e).unavail.value
    }
    function Yi(e,t){
      if(N.value==="SOFTBALL"&&softballReentryOn.value)return t;
      const a=new Set(effectiveUnavailable(e).map(s=>Number(s)));
      return t.filter(s=>!a.has(Number(s.id)))
    }
    function Rp(){
      return lgText("liveGame.benchPanel.empty")
    }
    function xp(e,t){
      const a=Yi(e,t).map(s=>({
        id:s.id,name:s.name,number:s.number
      }
      ));
      return{
        key:"bench",title:"板凳席",items:a,...a.length===0?{
          emptyText:Rp()
        }
        :{
          
        }
        
      }
      
    }
    function Ki(e,t){
      if(substitutionMode.value)return;
      if(!t?.id)return;
      if(N.value==="SOFTBALL"&&softballReentryOn.value)return;
      const a=Number(t.id),s=Ee(e).unavail;
      s.value.includes(a)||(s.value=[...s.value,a])
    }
    const Ap=$(()=>{
      const e=Ga.value,t=e?`${e.name} #${e.number??"-"}`:"该球员";
      if(mt.value==="fielder"){
        const a=(Va.value??e?.position??"").toString().toUpperCase();
        return e?`谁将替换 ${t} 到 ${a} ？`:`谁将补位到 ${a} ？`
      }
      return mt.value==="setRunner"?`谁在${Qt.value?fi(Qt.value):"该垒"}上？`:mt.value==="pinchRunner"?`谁将替换 ${t} 进行代跑？（${Qt.value?fi(Qt.value):"该垒"}）`:mt.value==="pinchHit"?`谁将替换 ${t} 进行代打？`:`谁将替换 ${t}？`
    }
    ),Op=$(()=>{
      const e=ia.value,t=xp(e,Ee(e).bench.value);
      return mt.value==="fielder"?[{
        key:"fielders",title:"守备",items:Yi(e,Hn.value).map(a=>({
          id:a.id,name:a.name,number:a.number,rightText:(a.position??"").toString().toUpperCase()
        }
        ))
      }
      ,t]:mt.value==="setRunner"?[{
        key:"lineup",title:"打序",items:Yi(e,Ll.value).map(a=>({
          id:a.id,name:a.name,number:a.number,rightText:(a.position??"").toString().toUpperCase()
        }
        ))
      }
      ,t]:[t]
    }
    ),Lp=$(()=>l.isGameEnd);
    $(()=>Ue.value),$(()=>Sn.value);
    const Rr=$(()=>{
      const e=Xi.value,{
        roster:t,lineup:a,bench:s
      }
      =Ee(e),r=t.value,p=a.value,g=s.value,m=r.length>0?r:[...p,...g],y=new Map;
      for(const b of m){
        const w=String(b.id);
        y.has(w)||y.set(w,b)
      }
      return[...y.values()]
    }
    ),Ll=$(()=>l.isTop?X.value:q.value),Ep=$(()=>[{
      base:1,label:lgText("liveGame.scoreboard.base1")
    }
    ,{
      base:2,label:lgText("liveGame.scoreboard.base2")
    }
    ,{
      base:3,label:lgText("liveGame.scoreboard.base3")
    }
    ,{
      base:"home",label:lgText("liveGame.fixRunners.homeBase")
    }
    ]),Wa=x(!1),Xa=x("current"),je=ha({
      1:null,2:null,3:null,home:null
    }
    ),Np=$(()=>l.isTop?"away":"home"),zi=$(()=>l.batterIndex[Np.value]+1),El=$(()=>{
      const e=l.inning,t=l.isTop?"top":"bottom",a=zi.value,s=Me.value.filter(m=>m.inning===e&&m.half===t&&m.batterOrder<a);
      if(s.length)return s[s.length-1];
      let r=e,p=t;
      if(t==="top"?(r=e-1,p="bottom"):p="top",r<1)return null;
      const g=Me.value.filter(m=>m.inning===r&&m.half===p);
      return g.length?g[g.length-1]:null
    }
    ),qi=$(()=>El.value!=null),xr=$(()=>El.value?.batterOrder??0),Ar=$(()=>l.isTop?[...X.value,...ae.value]:[...q.value,...ye.value]),Or=$(()=>{
      const e=[...Ar.value],t=new Set(e.map(a=>a.id));
      for(const a of[1,2,3]){
        const s=l.runners[a];
        s&&!t.has(s.id)&&(e.push(s),t.add(s.id))
      }
      return e.sort((a,s)=>String(a.name??"").localeCompare(String(s.name??""),"zh-CN"))
    }
    ),Ln=$(()=>substitutionMode.value?lgText("liveGame.sub.disabledMode"):F.value?l.isGameEnd?lgText("liveGame.sub.gameEnded"):l.flow?lgText("liveGame.sub.disabledFlow"):qe.value||kt.value!=null?lgText("liveGame.sub.disabledScoreConfirm"):"":lgText("liveGame.sub.gameNotStarted")),Ya=x(!1),mn=x("away"),En=x(1),Ht=x(1),Dt=x(null),Mt=x(null),Zt=x(0),en=x(0),ra=$(()=>mn.value==="away"?[...X.value,...ae.value]:[...q.value,...ye.value]),Hp=$(()=>{
      const e=En.value-1;
      return e<0||e>=yn?0:o[mn.value].innings[e]??0
    }
    ),tn=$(()=>{
      const e=mn.value,t=En.value-1;
      if(t<0||t>=yn)return 0;
      const a=o[e].innings[t]??0,s=o[e].score??0;
      return Math.min(a,s)
    }
    ),Nl=$(()=>{
      const e=Ht.value,t=Dt.value;
      if(t==null)return 0;
      const a=ra.value.find(r=>r.id===t);
      if(!a)return 0;
      const s=a.stats?.batting?.rbi??0;
      return Math.min(e,s)
    }
    ),Hl=$(()=>{
      const e=Ht.value,t=Mt.value;
      if(t==null)return 0;
      const a=ra.value.find(r=>r.id===t);
      if(!a)return 0;
      const s=a.stats?.batting?.r??0;
      return Math.min(e,s)
    }
    );
    Ce(Dt,()=>{
      if(Dt.value==null){
        Zt.value=0;
        return
      }
      const e=Nl.value;
      Zt.value=Math.min(Math.max(0,Zt.value),e)
    }
    ),Ce(Mt,()=>{
      if(Mt.value==null){
        en.value=0;
        return
      }
      const e=Hl.value;
      en.value=Math.min(Math.max(0,en.value),e)
    }
    ),Ce([Ht,mn,En],()=>{
      const e=Nl.value;
      Zt.value=Math.min(Zt.value,e);
      const t=Hl.value;
      en.value=Math.min(en.value,t)
    }
    ),Ce(tn,()=>{
      Ht.value>tn.value&&tn.value>=1&&(Ht.value=tn.value)
    }
    );
    const ji=x(!1);
    function Lr(){
      ji.value=!1
    }
    function Dp(){
      l.flow&&!settleChainIfReady()?warnFlowBusy(l.flow):(Lr(),Vp())
    }
    function Mp(){
      l.flow&&!settleChainIfReady()?warnFlowBusy(l.flow):(Lr(),Up())
    }
    function Up(){
      na();
      const e=Ln.value;
      if(e){
        J(e,"warning");
        return
      }
      mn.value=l.isTop?"away":"home",En.value=Math.min(Math.max(1,l.inning),yn),Ht.value=1,Dt.value=null,Mt.value=null,Zt.value=0,en.value=0,He(()=>{
        const t=tn.value;
        t>=1&&(Ht.value=Math.min(1,t))
      }
      ),Ya.value=!0
    }
    function Gp(){
      na();
      const e=Ln.value;
      if(e){
        J(e,"warning");
        return
      }
      const t=mn.value,a=En.value,s=a-1,r=Ht.value;
      if(s<0||s>=yn){
        Fe.warning("局数不合法");
        return
      }
      const p=o[t].innings[s]??0,g=o[t].score??0;
      if(r<1||r>Math.min(p,g)){
        Fe.warning("扣回分数超出该局或总局可减范围");
        return
      }
      let m=0,y=0;
      Dt.value!=null&&(m=Math.min(Math.max(0,Zt.value),Nl.value)),Mt.value!=null&&(y=Math.min(Math.max(0,en.value),Hl.value)),de("得分纠偏"),o[t].score=g-r,o[t].innings[s]=p-r;
      const b=Dt.value!=null?ra.value.find(A=>A.id===Dt.value):null;
      b&&m>0&&(ue(b),b.stats.batting.rbi=Math.max(0,(b.stats.batting.rbi??0)-m));
      const w=Mt.value!=null?ra.value.find(A=>A.id===Mt.value):null;
      w&&y>0&&(ue(w),w.stats.batting.r=Math.max(0,(w.stats.batting.r??0)-y));
      const P=[isEnglishUi.value
        ? `${t==="away"?At.value?.name??"Away":xt.value?.name??"Home"} inning ${a} -${r} runs`
        : `${t==="away"?At.value?.name??"客队":xt.value?.name??"主队"} 第${a}局 -${r}分`];
      m&&P.push(b?(isEnglishUi.value?`RBI ${m} (${b.name})`:`RBI ${m}（${b.name}）`):`RBI ${m}`),y&&P.push(w?(isEnglishUi.value?`runs ${y} (${w.name})`:`跑回 ${y}（${w.name}）`):`R ${y}`),D(LgSys({kind:"adjust_score",detail:P.join(isEnglishUi.value?"; ":"；")})),Ya.value=!1,J("得分已扣回，可按「撤销」恢复上一步")
    }
    function Vp(){
      na();
      const e=Ln.value;
      if(e){
        J(e,"warning");
        return
      }
      Xa.value="current",je[1]=l.runners[1]?.id??null,je[2]=l.runners[2]?.id??null,je[3]=l.runners[3]?.id??null,je.home=null,qi.value||(Xa.value="current"),Wa.value=!0
    }
    function Wp(e){
      const t=je[e];
      t!=null&&(je[e]=null,e===1?je[2]=t:e===2?je[3]=t:je.home=t)
    }
    function Xp(){
      na();
      const e=je[1],t=je[2],a=je[3],s=je.home,r=[e,t,a,s].filter(A=>A!=null);
      if(new Set(r).size!==r.length){
        Fe.warning("同一球员不能同时占多个垒包或本垒得分");
        return
      }
      const p=A=>A==null?null:Or.value.find(T=>T.id===A)??null,g=Xa.value==="previous"&&qi.value,m=g?xr.value:zi.value,y=g?"上一打席":"当前打席";
      if(de(`垒况纠偏[${y}·第${m}棒]`),l.runners[1]=p(e),l.runners[2]=p(t),l.runners[3]=p(a),s!=null){
        const A=p(s);
        if(A){
          ue(A),A.origin="NORMAL",A.responsiblePitcherId=Number(Se.value?.id)>0?Number(Se.value.id):null,A.stats.batting.r=(A.stats.batting.r??0)+1;
          ls(1,{runner:A,pitcher:Se.value,origin:"NORMAL"})
        }
        
      }
      const b=A=>{
        const T=l.runners[A];
        return T?`${T.name}#${T.number??"-"}`:"无"
      }
      ,w=s!=null?p(s):null,P=w?`${w.name}#${w.number??"-"} 得分`:"无";
      const bEn=A=>{const T=l.runners[A];return T?`${T.name}#${T.number??"-"}`:"empty"};
      D(LgSys({kind:"adjust_bases",detail:isEnglishUi.value
        ? `1B ${bEn(1)}; 2B ${bEn(2)}; 3B ${bEn(3)}; Home ${w?`${w.name}#${w.number??"-"} scores`:"empty"}`
        : `一垒 ${b(1)}；二垒 ${b(2)}；三垒 ${b(3)}；本垒 ${P}`})),Wa.value=!1,J("垒况已更新，可按「撤销」恢复上一步")
    }
    function Nn(e){
      const t=String(e??"").trim().toUpperCase();
      return Ss[t]??t
    }
    function oa(e){
      return e.some(t=>Nn(t.position)==="P")
    }
    const forceHalfOn=x(!0),extraBatterOn=x(!1),ohtaniRuleOn=x(!1),softballReentryOn=x(!1);
    function softballReentryAllowed(){
      return N.value==="SOFTBALL"&&softballReentryOn.value
    }
    function effectiveUnavailable(side){
      const ctx=Ee(side),before=substitutionMode.value?substitutionModeBefore.value?.[side]:null;
      return effectiveUnavailableIds({
        unavailable:before?before.unavailable:ctx.unavail.value,
        bench:before?before.bench:ctx.bench.value,
        starterIds:before?before.starterIds:ctx.lineupStarterIds.value,
        slotHistory:before?before.slotHistory:ctx.slotSubHistory.value,
        reentryAllowed:softballReentryAllowed()
      })
    }
    function Er(e,mode=N.value){
      const t=sd(e,mode,{extraBatter:extraBatterOn.value});
      return e.length===9&&e.every(a=>!(a.position??"").toString().trim())&&!t.ok&&(t.msg??"").includes("未指定守备位置")?{
        ok:!1,msg:void 0,errorRowIndices:[]
      }
      :t
    }
    const Nr=$(()=>Er(X.value)),Hr=$(()=>Er(q.value)),Yp=$(()=>Nr.value.ok&&!oa(X.value)&&O.value==null),Kp=$(()=>Hr.value.ok&&!oa(q.value)&&te.value==null);
    $(()=>Ue.value),$(()=>Sn.value);
    function Dr(e){
      const{
        lineup:t,fpId:a,bench:s,roster:r,fpRow:p,team:g
      }
      =Ee(e),m=t.value,y=a.value,b=jo(m,N.value);
      if(b.some(U=>Nn(U.position)==="P")||y==null)return b;
      const w=s.value,P=r.value,A=p.value,T=m.find(U=>Number(U.id)===Number(y)),Y=A!=null&&Number(A.id)===Number(y)?A:void 0,j=w.find(U=>Number(U.id)===Number(y)),ee=P.find(U=>Number(U.id)===Number(y));
      let V=T??Y??j;
      if(!V&&ee){
        const U=e==="home"?_.homeTeamId:_.awayTeamId;
        V={
          ...ee,teamId:U??ee.teamId,position:ee.position??"",stats:ee.stats??Pt()
        }
        
      }
      if(!V||b.some(U=>Number(U.id)===Number(y)))return b;
      V.stats||(V.stats=Pt());
      const E={
        ...JSON.parse(JSON.stringify(V)),position:"P",
        // DH 仅守备投手是场上展示副本；stats 必须指向真实球员对象，
        // 否则 PO/A/E 记在副本上，保存与快照都会丢失（滚地 1-3 投手丢助杀）
        stats:V.stats
      };
      return jo([...b,E],N.value)
    }
    const Hn=$(()=>Dr(l.isTop?"home":"away"));
    function zp(e){
      const t=Dr(e),a=dd(N.value),s=new Set(t.map(r=>Nn(r.position)).filter(r=>a.includes(r)));
      return N.value==="SOFTBALL"&&(s.has("XF")||s.has("XF1")||s.has("XF2"))&&(s.add("XF"),s.add("XF1"),s.add("XF2")),a.filter(r=>!s.has(r))
    }
    const Mr=$(()=>!F.value||l.isGameEnd?[]:zp(l.isTop?"home":"away")),Ur=$(()=>Mr.value.length===0);
    function qp(){
      const e=Mr.value.map(t=>It[t]??t).join("、");
      return e?`请先补全守备位置（缺：${e}），点击场上守备员换人后再继续记球`:""
    }
    const Dl=$(()=>l.batterIndex[l.isTop?"away":"home"]),it=$(()=>substitutionMode.value||l.isGameEnd||l.needNextBatter||l.flow?.type==="BIP_HIT_PENDING"||kt.value!=null||qe.value||F.value&&!Ur.value),nn=$(()=>l.isGameEnd||l.needNextBatter||kt.value!=null||qe.value),jp=$(()=>l.strikes===2&&!l.needNextBatter&&!l.isGameEnd&&l.flow?.type!=="K_CHOOSE"),Jp=$(()=>(l.strikes===2||l.flow?.type==="K_CHOOSE")&&!l.needNextBatter&&!l.isGameEnd),Qp=$(()=>Ut()>0),Zp=$(()=>Ut()),ef=$(()=>!F.value||l.isGameEnd||On.value||lt.value||!!l.flow||kt.value!=null||qe.value),tf=$(()=>F.value?l.isGameEnd?lgText("liveGame.sub.gameEnded"):On.value?lgText("liveGame.sub.disabledSubOverlay"):lt.value?lgText("liveGame.sub.disabledInningConfirm"):l.flow?lgText("liveGame.sub.disabledCurrentFlow"):kt.value!=null||qe.value?lgText("liveGame.sub.disabledRunConfirm"):"":lgText("liveGame.sub.gameNotStarted")),be=$(()=>Ll.value[Dl.value]),Se=$(()=>dn()),Gr=x(null);
    function Ka(){
      const{
        lineup:e,fpRow:t,fpId:a,bench:s
      }
      =Ee(cr()),r=e.value,p=t.value,g=a.value,m=s.value;
      let y=r.find(b=>Nn(b.position)==="P")??null;
      y||(y=p),!y&&g!=null&&(y=m.find(b=>Number(b.id)===Number(g))??null,y||(y=r.find(b=>Number(b.id)===Number(g))??null)),Gr.value={
        pitcherPlayerId:y?Number(y.id):0,np:y?.stats?.pitching?.np??0,inning:l.inning,half:l.isTop?"top":"bottom"
      }
      
    }
    const Vr=$(()=>{
      if(!lt.value)return null;
      const e=dn();
      if(!e)return{
        name:"—",np:0
      };
      const t=e.stats?.pitching?.np??0,a=Number(e.id),s=Gr.value;
      let r=t;
      return s&&s.pitcherPlayerId===a&&s.inning===l.inning&&s.half===(l.isTop?"top":"bottom")&&(r=Math.max(0,t-s.np)),{
        name:e.name??"投手",np:r
      }
      
    }
    ),nf=$(()=>{
      const e=Hn.value,t={
        
      };
      return e.forEach(a=>{
        const s=String(a.position??"").trim().toUpperCase();
        if(!s)return;
        const r=Ss[s]??s;
        t[r]=a
      }
      ),N.value==="SOFTBALL"&&(t.XF||(t.XF=t.XF1??t.XF2)),t
    }
    ),Wr=$(()=>{
      const e=Hn.value.length;
      return fd(N.value,e)
    }
    );
    function za(e){
      const t=pi[e]??{
        x:200,y:200
      };
      return e==="P"?{
        x:t.x,y:t.y+-18
      }
      :e==="C"?{
        x:t.x,y:t.y+18
      }
      :t
    }
    function Ml(){
      return cd
    }
    function af(e,t){
      const a=t,s=String(Jo[a]??"?"),r=`#${tl(e)}`,p=(e?.name??"").trim();
      switch(Pe.value){
        case"no":return{
          top:s,bottom:null
        };
        case"abbr":return{
          top:a,bottom:null
        };
        case"back":return{
          top:e?`#${tl(e)}`:s,bottom:null
        };
        case"no_back":return{
          top:s,bottom:r
        };
        case"abbr_back":return{
          top:a,bottom:r
        };
        case"name_back":return{
          top:p||"—",bottom:r
        };
        default:return{
          top:"?",bottom:null
        }
        
      }
      
    }
    const qa=$(()=>{
      const e=nf.value,t={
        
      };
      for(const a of Wr.value)t[a]=xn(af(e[a],a));
      return t
    }
    ),Ul=$(()=>{
      const e=be.value;
      if(!e)return{
        top:"击球员",bottom:null
      };
      const t=`第${Dl.value+1}棒`,a=`#${tl(e)}`,s=(e.name??"").trim();
      let r;
      switch(Pe.value){
        case"no":r={
          top:t,bottom:null
        };
        break;
        case"abbr":r={
          top:t,bottom:null
        };
        break;
        case"back":r={
          top:`${t} ${a}`,bottom:null
        };
        break;
        case"no_back":r={
          top:t,bottom:a
        };
        break;
        case"abbr_back":r={
          top:t,bottom:a
        };
        break;
        case"name_back":r={
          top:s||"—",bottom:a
        };
        break;
        default:r={
          top:t,bottom:null
        }
        
      }
      return xn(r)
    }
    ),lf=$(()=>{
      const e=be.value;
      if(!e)return"";
      const t=Dl.value+1;
      return Vi(Pe.value)||Pe.value==="no"||Pe.value==="abbr"?String(t):Pe.value==="back"?`#${tl(e)}`:String(t)
    }
    );
    function Ji(e){
      if(!e)return{
        top:"",bottom:null
      };
      const t=Ll.value.findIndex(g=>g.id===e.id),a=t>=0?t+1:0,s=String(a||""),r=`#${tl(e)}`,p=(e.name??"").trim();
      switch(Pe.value){
        case"no":return{
          top:s,bottom:null
        };
        case"abbr":return{
          top:s,bottom:null
        };
        case"back":return{
          top:r,bottom:null
        };
        case"no_back":return{
          top:s,bottom:r
        };
        case"abbr_back":return{
          top:s,bottom:r
        };
        case"name_back":return{
          top:p||"—",bottom:r
        };
        default:return{
          top:s,bottom:null
        }
        
      }
      
    }
    function Qi(e){
      const t=cn.value;
      return Ji(t?t[e]??null:l.runners[e])
    }
    function ja(e){
      const t=cn.value;
      return t?t[e]??null:l.runners[e]
    }
    // M2（#814 评审）：快录兜底 E 镜像（quickRecordErrorsBySide）——还原播种（Vl()）、保存相加（hsRun）、
    // 快照透传（pa()）；纯完整版场次恒 0（旧快照缺键兼容）。球员级 E 已随 fielding.e 聚合，两路互斥不双计
    const qrFallbackE=x({
      away:0,home:0
    });
    const vn=$(()=>({
      1:xn(Qi(1)),2:xn(Qi(2)),3:xn(Qi(3))
    }
    )),Xr=$(()=>[...new Map([...X.value,...ae.value].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.batting.h??0),0)),Yr=$(()=>[...new Map([...q.value,...ye.value].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.batting.h??0),0)),Kr=$(()=>[...new Map([...X.value,...ae.value,...(De.value?[De.value]:[])].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.fielding.e??0),0)),zr=$(()=>[...new Map([...q.value,...ye.value,...(xe.value?[xe.value]:[])].map(p=>[p.id,p])).values()].reduce((e,t)=>e+(t.stats.fielding.e??0),0)),Ja=$(()=>{
      if(!lt.value)return null;
      const e=l.inning-1,half=l.isTop?"top":"bottom",hitsInHalf=countHalfInningHits(Me.value,l.inning,half);
      return l.isTop?{
        teamName:At.value?.name??lgText("liveGame.team.away"),runsInHalf:o.away.innings[e]??0,h:hitsInHalf,oppE:zr.value
      }
      :{
        teamName:xt.value?.name??lgText("liveGame.team.home"),runsInHalf:o.home.innings[e]??0,h:hitsInHalf,oppE:Kr.value
      }
      
    }
    ),sf=$(()=>{
      if(!lt.value)return"";
      if(l.isTop){
        const a=q.value.filter(r=>!Et(r)),s=l.batterIndex.home;
        return a.length===0?"—":[0,1,2].map(r=>a[(s+r)%a.length]?.name).filter(Boolean).join(isEnglishUi.value?", ":"，")
      }
      const e=X.value.filter(a=>!Et(a)),t=l.batterIndex.away;
      return e.length===0?"—":[0,1,2].map(a=>e[(t+a)%e.length]?.name).filter(Boolean).join(isEnglishUi.value?", ":"，")
    }
    ),rf=$(()=>lt.value?(l.isTop?lgText("liveGame.inning.endTop",{inning:l.inning}):lgText("liveGame.inning.endBottom",{inning:l.inning})):""),of=$(()=>lt.value?(l.isTop?lgText("liveGame.inning.nextHalfHome",{team:xt.value?.name??lgText("liveGame.team.home")}):lgText("liveGame.inning.nextInningAway",{inning:l.inning+1,team:At.value?.name??lgText("liveGame.team.away")})):"");
    function uf(e){
      return Pe.value==="no"||Pe.value==="no_back"?String(Jo[e]??e):Pe.value==="abbr"||Pe.value==="abbr_back"||Pe.value==="back"?e:It[e]??e
    }
    function pf(e){
      return e.map(uf).join("、")
    }
    function ff(e){
      return e.bipCode||e.bipSpray?"击出：失误上垒；":"失误上垒："
    }
    function buildDoublePlayPreview(flow, runner3Decision = null) {
      if (!flow || (flow.type !== "DP" && flow.type !== "TP")) return null;
      return LgResolveDoublePlay({
        type: flow.type,
        steps: flow.steps ?? [],
        stepActions: flow.stepActions,
        dpOuts: flow.dpOuts,
        runners: l.runners,
        batter: be.value,
        overrides: flow.dpOverrides,
        runner3Decision
      });
    }
    const dpPreview=$(()=>{
      const flow=l.flow;
      if(!flow||(flow.type!=="DP"&&flow.type!=="TP"))return null;
      if(flow.type==="DP"&&!LgCanStartDoublePlay(l.runners))return null;
      if(flow.type==="TP"&&!LgCanStartTriplePlay(l.runners))return null;
      return buildDoublePlayPreview(flow)
    }
    );
    function describeDoublePlayIssue(preview){
      if(!preview)return"双杀/三杀记录尚未完成";
      const label=preview.outCount===3?"三杀":"双杀";
      if(preview.reason==="missing_batter")return"缺少打者，无法记录"+label;
      const recorded=(preview.outs??[]).filter(out=>out.base).map(out=>`${LgDpBaseName[out.base]}${out.runner?` ${logPlayerName(out.runner)}`:" 跑者待定"}${out.action?` ${out.action==="tag"?"触杀":"封杀"}`:""}${out.fielder?`（${vi[out.fielder]??out.fielder}）`:""}`).join("、");
      if(preview.reason==="outs_incomplete"){
        const chain=(preview.actions??[]).filter(action=>action.pos).map(action=>vi[action.pos]??action.pos).join("→");
        const prefix=chain?`${chain}；`:"",done=recorded?`已记录出局点 ${recorded}（完成记录后生效）；`:"";
        return`${prefix}${done}${label}还需拖拽记录 ${preview.needsOuts} 个出局：继续点选下一传，或把当前持球守备员拖到垒包（封杀/触杀）`
      }
      if(preview.reason==="too_many_outs")return`出局点超过${label}上限：请撤销多余的拖拽，或取消重记`;
      const item=preview.unresolved?.[0];
      if(item){
        const fielder=It[item.fielder]??item.fielder;
        if(!item.base)return`${fielder} 的接球垒包不明确：请点「修改出局」指定`;
        return`${fielder} 在${LgDpBaseName[item.base]}没有找到被迫出局跑者：请点「修改出局」指定跑者/垒包`
      }
      if(preview.reason==="advance_conflict")return"剩余跑者进垒冲突：请点「修改出局」或撤销后重记";
      return`${label}出局归属不完整：请检查传球链`
    }
    const cf=$(()=>{
      const e=l.flow;
      if(!e){
        if(Ol.value)return"本半局三出局，请确认攻守交换";
        const s=qp();
        return s||""
      }
      const t=Pe.value==="no"||Pe.value==="abbr"||Pe.value==="no_back"||Pe.value==="abbr_back"?"点击跑垒员(1/2/3)":Pe.value==="back"?"点击跑垒员(背号)":"点击跑垒员",a=Pe.value==="no"||Pe.value==="no_back"?"点击守备员(1-9)":Pe.value==="abbr"||Pe.value==="abbr_back"?"点击守备员(P/C/1B等)":"点击守备员";
      if(e.type==="K_CHOOSE")return"第三好球：请选择三振类型（挥空 / 目送 / 擦棒被捕 / 漏接三振）";
      if(e.type==="ADVANCE"&&e.runnerBase!=null)return"选择目标垒";
      if(e.type==="ADVANCE")return`进垒：${t}或击球员`;
      if(e.type==="ADVANCE_FE"&&e.advanceFeStep==="pick_target"&&e.errorPos)return e.advanceFeReasonId?`${iu(e.advanceFeReasonId,It[e.errorPos]??e.errorPos)}：选择目标垒`:`暴传失误：选择目标垒（已选失误 ${e.errorPos}）`;
      if(e.type==="ADVANCE_FE"&&e.advanceFeStep==="pick_fielder")return e.advanceFeReasonId?lu(e.advanceFeReasonId):"暴传失误：点击失误责任守备员（如三垒手传二垒暴传）";
      if(e.type==="ADVANCE_FE")return e.advanceFeReasonId?"失误推进：选择跑者":`暴传失误推进：${t}`;
      if(e.type==="OBST"&&e.runnerBase!=null)return"妨碍跑垒：裁定进到哪一垒？";
      if(e.type==="OBST")return`妨碍跑垒：${t}`;
      if(e.type==="INT")return e.selectRunner?`妨碍守备：${t}`:"妨碍守备：击球员还是跑垒员？";
      if(e.type==="SB")return`盗垒：${t}`;
      if(e.type==="CS"){
        if(e.selectRunner)return`盗垒死 (CS)：${t}`;
        const s=pf(e.runnerBase!=null?{
          1:["2B","SS"],2:["3B","SS"],3:["C"]
        }
        [e.runnerBase]??[]:[]);
        return s?`盗垒死 (CS)：点击刺杀者 (${s})`:`盗垒死 (CS)：${a}`
      }
      if(e.type==="PK")return e.selectRunner?`投手牵制：${t}`:e.pkFailOptionsShown?"牵制失败后局面：":"牵制成功还是失败？";
      if(e.type==="PK_PE")return"牵制暴传：选择失误者，再选择目标垒";
      if(e.type==="DK3_FIELDER_PICK"){
        // #696：失误阶段先选失误责任守备员（可多选），选好再进传球链
        if(e.dk3Phase==="error"){
          const names=errorCreditNames(e.errorFielders??[]);
          return names?`漏接三振：失误责任守备员 ${names}（各记 1E）— 可继续点选，或点「进入传球链」`:"漏接三振：请点选失误责任守备员（可多选），选好后点「进入传球链」"
        }
        if(isDk3ChainFlow(e)){
          const dk3Steps=e.steps??[],dk3Len=dk3Steps.length,dk3Chain=chainDisp("DK3",dk3Steps).map(dk3Pos=>vi[dk3Pos]??dk3Pos).join("-");
          if(dk3Len>=hu)return`漏接三振：${dk3Chain}（已达上限 ${hu} 步）— 请点「完成记录」收尾`;
          if(!dk3Len)return e.dk3Code?.endsWith(":e")?"漏接三振：请按传球顺序点选守备员（链尾为接球者；失误者不计助杀）":"漏接三振：请按传球顺序点选守备员（单点捕手/投手=触杀，连成链=传杀一垒出局）";
          if(dk3Len===1)return`漏接三振：${dk3Chain}（已可完成，单人=触杀）— 可继续点选形成传杀链，或点「完成记录」`;
          return`漏接三振：${dk3Chain}（已可完成）— 可继续点选后续传球，或点「完成记录」；开始下一动作也会自动收尾`
        }
        return"漏接三振：请选择完成处理的守备员"
      }
      if(e.type==="RUNNER_OUT_TAG"||e.type==="RUNNER_OUT_FORCE"){
        const C2=_i(e.steps??[]),Y2=e.outType==="tag"?"触杀":e.outType==="pickoff"?"牵制":"封杀";
        if(e.stealFail){
          if(C2.length===0)return"盗垒失败：点击捕手（C）发起传球链";
          if(C2.length===1)return`盗垒失败：${nu(C2)} — 再点接球触杀者（记跑者 CS + 捕手 CCS）；或直接「完成记录」按捕手触杀记（跑者 CS、捕手 PO、不记 CCS）`;
          return`盗垒失败：${nu(C2)}（将记跑者 CS）— 点「完成记录」收尾，或继续点选记录夹杀`
        }
        if(C2.length>=hu)return`${Y2}出局：${nu(C2)}（已达上限 ${hu} 步）— 请点「完成记录」收尾`;
        return C2.length===0?`点击${Y2}者`:`${Y2}出局：${nu(C2)}（已可完成）— 可继续点选记录夹杀多传（如 5-6-2），或点「完成记录」；开始下一动作也会自动收尾`
      }
      if(e.type==="PICKOFF_OUT")return"牵制出局：点击接球触杀的守备员";
      if(e.type==="CATCH_BACK_DP")return"接杀回传：点击回踩垒守备员";
      if(e.type==="E"){
        const s=e.steps??[],r=s.length,p=errorCreditNames(s),g=e.errorMode==="foul_error"?"界外球+失误：":ff(e);
        if(e.phase==="chain"){
          const chain=e.chain??[],chainText=chain.length?`已选传球链 ${nu(chain)}；`:"",errText=p?`失误责任守备员 ${p} 已选定；`:"",chainOuts=Array.isArray(e.chainOuts)?e.chainOuts:[],outText=chainOuts.length?`已记录出局点 ${chainOuts.map(out=>{
            const key=errorChainOutRunnerKey(Number(out.base)),runner=key?l.runners[key]:null,label=LgDpBaseName[out.base]??"";
            return`${label}${runner?` ${logPlayerName(runner)}`:""} 封杀（${vi[out.pos]??It[out.pos]??out.pos}）`
          }
          ).join("、")}；`:"";
          return`${g}${errText}${chainText}${outText}请按实际传球顺序点选守备员；拖守备员到垒包记跑者封杀出局点（无出局点按 0 出局，可直接「完成记录」）`
        }
        if(r===0)return`${g}点击失误责任守备员（默认 1 人）`;
        const credit=r>1?"各记 1E":"记 1E",hint=e.multiError?"；多失误模式：可继续点选，再点已选守备员可取消":r>1?"；点其他守备员将替换全部，若要逐个取消请点「再记一名失误」":"；点其他守备员可替换，确有多名失误请点「再记一名失误」",nextHint=e.phase==="pick_error"?"；完成后点「下一步」":"";
        return`${g}已选 ${p}（${credit}）${hint}${nextHint}`
      }
      if(e.type==="BIP_HIT_PENDING"){
        const s=e.bipCode?Cu(e.bipCode):"",r=e.resolveType?ou(e.resolveType):"击球结果",p=e.resolveType==="HR"?"请点击外野 LF/CF/RF 落点，或点「跳过方位」":e.resolveType&&ru.has(e.resolveType)?"请点击接杀守备位置，确认后可点「完成记录」":e.resolveType&&Cs.has(e.resolveType)?"请点击接球守备位置，再点选封杀传杀目标（独力接杀可再点同一守位）":"请点击场上守备位置标示落点，或点「跳过方位」";
        return s?`击出：${s} → ${r}；${p}`:`击出 → ${r}；${p}`
      }
      if(e.type==="DP"&&!LgCanStartDoublePlay(l.runners))return"双杀：一垒无人，无法形成双杀（仅二垒/三垒有人按单独出局记录）";
      if(e.type==="TP"&&!LgCanStartTriplePlay(l.runners))return"三杀：一、二垒都需有人";
      if((e.type==="DP"||e.type==="TP")&&dpPreview.value){
        const p=dpPreview.value;
        if(p.valid&&p.outs.length){
          const chainText=p.actions.map(a=>{
            const pos=vi[a.pos]??a.pos;
            if(!a.out||!a.base)return pos;
            return`${pos}（${LgDpBaseName[a.base]}${a.action==="tag"?"触杀":""}）`
          }
          ).join("→");
          const runnerEvents=[
            ...p.outs.filter(o=>o.runner).map(o=>({
              base:o.fromBase??0,
              text:`${LgDpBaseName[o.base]} ${logPlayerName(o.runner)} ${o.action==="tag"?"触杀":"封杀"}出局（${vi[o.fielder]??o.fielder}）${o.runnerKey==="batter"&&e.type==="DP"?"（GDP +1）":""}`
            })),
            ...(p.advances??[]).filter(advance=>!advance.batter&&!advance.run).map(advance=>({
              base:advance.from,
              text:`${logPlayerName(advance.runner)} 进${LgDpBaseName[advance.to]}`
            })),
            ...(p.advances??[]).filter(advance=>advance.run).map(advance=>({
              base:advance.from,
              text:`${logPlayerName(advance.runner)} 回本垒得分`
            }))
          ].sort((a,b)=>b.base-a.base),runnerText=runnerEvents.map(item=>item.text).join("；"),batterText=!p.batterOut&&p.batterSafe?`打者 ${logPlayerName(be.value)} 上一垒${e.type==="DP"?"（记 GDP）":""}`:"",parts=[`${e.type==="TP"?"三杀":"双杀"}：${chainText}`];
          runnerText&&parts.push(runnerText),batterText&&parts.push(batterText),p.needsRunner3Decision&&parts.push("三垒跑者得分待确认");
          return parts.join("；")
        }
        if(!p.valid)return`${e.type==="TP"?"三杀":"双杀"}：${describeDoublePlayIssue(p)}`
      }
      const S0=["G","F","L","TAG","SF","SH","DP","FC"].includes(e.type)?{
        G:e.steps?.length===0?`滚地球：${a}（接球；独力接杀可再点同一守位）`:`滚地球：${a}（封杀传杀；再点同一守位记接杀）`,F:`飞球：${a}（接杀；左飞/中飞由守位决定）`,L:`平飞球：${a}（接杀）`,TAG:`${a}（接杀触杀）`,SF:`高飞牺牲：${a}（接杀）`,SH:e.steps?.length===0?`牺牲触击：${a}（接球；独力接杀可再点同一守位）`:`牺牲触击：${a}（封杀传杀；再点同一守位记接杀）`,FC:e.steps?.length===0?`野手选择：1.${a}`:`野手选择：2.${a}`,DP:e.steps?.length===0?`双杀：1.${a}(第一传)`:e.steps?.length===1?`双杀：2.${a}(第二传)`:`双杀：3.${a}(封杀)`
      }
      [e.type]??"":"";
      if(CHAIN_TYPES.has(e.type)){
        const R0=e.steps?.length??0,T0=e.required??us(e.type),D0=chainDisp(e.type,e.steps??[]).map(N0=>vi[N0]??N0).join("-"),M0={
G:"滚地球",SH:"牺牲触击",FC:"野手选择",DP:"双杀",TP:"三杀"
}[e.type]??ou(e.type);
        if(R0>=hu)return `${M0}：${D0}（已达上限 ${hu} 步）— 请点「完成记录」收尾`;
        if(LgChainReady(e.type,e.steps??[],T0))return e.type==="DP"&&R0<3?`${M0}：${D0}（已可完成）— 若为三守位双杀可继续点选第三传（如 6-4-3），或点「完成记录」；开始下一动作也会自动收尾`:ru.has(e.type)?`${M0}：${D0}（已可完成）— 可继续点选记录接杀回传（如 8-3），或点「完成记录」；开始下一动作也会自动收尾`:`${M0}：${D0}（已可完成）— 可继续点选延长传球链，或点「完成记录」；开始下一动作也会自动收尾`
      }
      return S0
    }
    ),df=$(()=>{
      const e=l.flow;
      return e?["SB","CS","PK","ADVANCE","ADVANCE_FE","OBST","INT"].includes(e.type)&&e.selectRunner===!0:!1
    }
    ),mf=$(()=>{
      const e=l.flow;
      return e?!!(e.type==="CS"&&e.selectRunner===!1||e.type==="ADVANCE_FE"&&e.advanceFeStep==="pick_fielder"||["G","F","L","TAG","SF","SH","DP","FC","E","BIP_HIT_PENDING","DK3_FIELDER_PICK"].includes(e.type)||["RUNNER_OUT_TAG","RUNNER_OUT_FORCE","PICKOFF_OUT","CATCH_BACK_DP"].includes(e.type)):!1
    }
    ),vf=$(()=>{
      const e=l.flow;
      return e&&e.type==="BIP_HIT_PENDING"&&e.resolveType==="HR"?new Set(["LF","CF","RF"]):null
    }
    );
    function gf(e){
      if(!mf.value)return!1;
      const t=l.flow;
      if(t?.type==="E"&&t.phase!=="chain"&&Array.isArray(t.steps)&&t.steps.includes(e)&&!t.multiError)return!1;
      const a=vf.value;
      return a?a.has(e):!0
    }
    const qr=$(()=>{
      const e=l.flow;
      return e?(e.type==="ADVANCE"||e.type==="OBST")&&e.selectRunner===!0:!1
    }
    ),bf=$(()=>{
      const e=l.flow;
      return!(!e||!["SB","CS","PK","PK_PE","ADVANCE","ADVANCE_FE","OBST","RUNNER_OUT_TAG","RUNNER_OUT_FORCE","PICKOFF_OUT","CATCH_BACK_DP","G","F","L","TAG","SF","SH","DP","FC","E","DK3_FIELDER_PICK"].includes(e.type)||e.type==="PK"&&!e.selectRunner&&!e.pkFailOptionsShown||e.type==="INT"&&!e.selectRunner||["ADVANCE","OBST"].includes(e.type)&&e.runnerBase!=null&&e.runner||e.type==="ADVANCE_FE"&&e.advanceFeStep==="pick_target"&&e.runner&&e.errorPos)
    }
    ),{
      addLog:D,showFlowNotice:J,clearFlowNotice:pt,withCurrentBatterOrderInLog:K_,setSubstitutionLogMuted:subLogMuted
    }
    =qd();
    function jr(e,outsCum,total){
      if(/本棒次\d+人出局/.test(e))return e.replace(/本棒次(\d+)人出局[，,]\s*共(\d+)人出局/,"本棒次$1人出局，已累计$2人出局");
      const t=dt.value,a=total??l.outs;
      let s=outsCum??a-(t?t.outsBefore:0);
      if(outsCum==null&&s<=0&&a>0&&/出局/.test(e))s=1;
      return s<=0?e:LgAppendOuts(e.replace(/[。，,\s]+$/,"").trim(),s,a)
    }
    function Rt(e,t){
      const a=jr(e);
      return D(a,t),a
    }
    function Jr(){
      F.value&&D(LgSys({kind:"game_start"}),void 0,{
        showInPbp:!1
      }
      )
    }
    function _f(e){
      const t=e.half==="top"?"上":"下",a=`[${e.inning}${t}]`;
      for(let s=0;
      s<ke.value.length;
      s++){
        const r=ke.value[s];
        if(r==null)continue;
        const p=ll(r);
        if(!p.includes(a))continue;
        const g=Ts(p);
        if(!g||!od(g.text))continue;
        const m=qo(g.text);
        const _=m.batterName?.replace(/\s*\(#\d+\)$/,"");if(m.order===e.batterOrder&&!(e.batterName&&_&&_!==e.batterName))return s
      }
      return null
    }
    function hf(e,t){
      const a=ll(t),s=ks(t),r=Ts(a),p=(r?qo(r.text):{
        body:a
      }
      ).body.trim(),g=s?md(s):"";
      e.resultText=g?`${p}，${g}`:p
    }
    function yf(e,t){
      const a=El.value;
      if(!a)return!1;
      const s=_f(a);
      if(s==null)return!1;
      const r=ke.value[s];
      if(r==null)return!1;
      const p=typeof r=="string"?r:r.head,g=rd(ks(r),e,t);
      return ke.value[s]={
        head:p,tail:g
      }
      ,hf(a,ke.value[s]),!0
    }
    function wf(e){
      const t=El.value;
      if(!t)return null;
      // 只允许补记本半局已落定的上一棒；El 在本半局无打席时会回退到上一半局。
      const halfNow=l.isTop?"top":"bottom";
      if(t.inning!==l.inning||t.half!==halfNow)return null;
      const a=Ar.value.find(s=>Number(s.id)===Number(t.batterPlayerId))??null;
      if(!a)return null;
      // 牺牲打补记：只认上一棒已记的击球出局；补记 SF/SH 并回减 AB（PA 不变）。
      // 「失误 + 牺牲打」（#735）已在击球结果记过 SF/SH（playEvent.options.sacrificeCredit），这里只补 RBI。
      const resultCode=String(t.resultCode??"").trim().toUpperCase(),event=Array.isArray(f.playEvents)?f.playEvents.find(x=>x.id===t.id):null,precredited=String(event?.options?.sacrificeCredit??"").trim().toUpperCase(),sacrificeAlreadyCredited=resultCode==="SF"||resultCode==="SH"||precredited==="SF"||precredited==="SH",credit=LgSacrificeCredit({resultCode,toBase:e});
      if(!credit){
        if(sacrificeAlreadyCredited){
          // 击球员已在击球结果声明牺牲打：跑者得分时补打点，不重复改 SF/SH、AB 与投手统计
          return Number(e)===4?creditLastBatterRbi()||null:null
        }
        J("上一棒结果不是可用于牺牲打的出局，已仅记录跑者推进","warning");
        return null
      }
      ue(a),a.stats.batting.ab=Math.max(0,(a.stats.batting.ab??0)-1);
      credit.resultCode==="SF"?(a.stats.batting.sf=(a.stats.batting.sf??0)+1):(a.stats.batting.sh=(a.stats.batting.sh??0)+1),t.resultCode=credit.resultCode;
      // PBP：给上一打席日志追加「补记 SF/SH」；日志定位失败时至少更新打席摘要文本。
      const note=LgSacrificeNote(credit.resultCode);
      yf(note,"")||(t.resultText=t.resultText?`${t.resultText}，${note}`:note);
      // playEvents：同步上一打席的结果码与文本，避免统计是 SF/SH、事件仍是普通出局。
      event&&(event.resultCode=credit.resultCode,event.resultText=t.resultText);
      // 投手统计：按上一打席的投手（可能已被换下）记 pitchSf/pitchSh，不能记给当前投手。
      const pitcher=runnerPitcher({responsiblePitcherId:t.pitcherPlayerId},null),key=credit.resultCode==="SF"?"pitchSf":"pitchSh";
      pitcher?.stats?.pitching?(pitcher.stats.pitching[key]=(pitcher.stats.pitching[key]??0)+1):Number(t.pitcherPlayerId)>0&&J("未找到上一打席投手，pitchSf/pitchSh 未记","warning");
      if(!credit.creditRbi)return null;
      a.stats.batting.rbi=(a.stats.batting.rbi??0)+1,t.rbi=(t.rbi??0)+1,event&&(event.rbi=t.rbi);
      return a
    }
    // 「上一棒内推进（有打点）」：给上一棒打者记 1 分打点（#206；与 wf 的牺牲打记账同机制）
    function creditLastBatterRbi(){
      const e=El.value,t=l.isTop?"top":"bottom";
      if(!e||e.inning!==l.inning||e.half!==t)return!1;
      const a=Ar.value.find(s=>Number(s.id)===Number(e.batterPlayerId))??null;
      if(!a)return!1;
      ue(a),a.stats.batting.rbi=(a.stats.batting.rbi??0)+1,e.rbi=(e.rbi??0)+1;
      const event=Array.isArray(f.playEvents)?f.playEvents.find(x=>x.id===e.id):null;
      return event&&(event.rbi=e.rbi),a
    }
    // 跑者在本垒出局时回撤上一打席牺牲打（官方规则 9.08(c)/(d)：任一跑者出局不记 SH；牺牲高飞须跑者得分）。
    // 仅处理「上一打席留在三垒的同名跑者」且本打席尚未投球的同一 play，避免把盗本垒等新 play 误判。
    function revokeSacrificeOnRunnerOutAtHome(runner){
      if(!runner||l.hasPitchThisAB)return!1;
      const t=El.value;
      if(!t)return!1;
      const halfNow=l.isTop?"top":"bottom";
      if(t.inning!==l.inning||t.half!==halfNow)return!1;
      const event=Array.isArray(f.playEvents)?f.playEvents.find(x=>x.id===t.id):null,runnerId=runner.id!=null?String(runner.id):null,thirdId=event?.basesAfter?.[3]!=null?String(event.basesAfter[3]):null;
      if(!runnerId||!thirdId||runnerId!==thirdId)return!1;
      const resultCode=String(t.resultCode??"").trim().toUpperCase(),precredited=String(event?.options?.sacrificeCredit??"").trim().toUpperCase(),sacType=resultCode==="SF"||resultCode==="SH"?resultCode:precredited==="SF"||precredited==="SH"?precredited:null;
      if(!sacType)return!1;
      const a=Ar.value.find(s=>Number(s.id)===Number(t.batterPlayerId))??null;
      if(!a)return!1;
      ue(a);
      const batting=a.stats.batting;
      sacType==="SF"?batting.sf=Math.max(0,(batting.sf??0)-1):batting.sh=Math.max(0,(batting.sh??0)-1),batting.ab=(batting.ab??0)+1;
      const pitcher=runnerPitcher({responsiblePitcherId:t.pitcherPlayerId},null);
      if(pitcher?.stats?.pitching){
        const key=sacType==="SF"?"pitchSf":"pitchSh";
        pitcher.stats.pitching[key]=Math.max(0,(pitcher.stats.pitching[key]??0)-1)
      }
      // 普通 SF/SH 选项：结果码回退为普通出局；若打者当时安全上垒（牺牲短打安全上垒）则回退为野手选择
      if(resultCode==="SF"||resultCode==="SH"){
        const batterOn=!!event&&[1,2,3].some(base=>event.basesAfter?.[base]!=null&&String(event.basesAfter[base])===String(t.batterPlayerId)),plain=resultCode==="SF"?"F":batterOn?"FC":"G";
        t.resultCode=plain,event&&(event.resultCode=plain)
      }
      event?.options&&(event.options.sacrificeCredit=null);
      const note=LgSacrificeRevokeNote();
      yf(note,"")||(t.resultText=t.resultText?`${t.resultText}，${note}`:note),event&&(event.resultText=t.resultText);
      return!0
    }
    function Sf(){
      const e=ke.value[0];
      if(e==null)return"";
      const t=ll(e),a=t.match(/\[[^\]]+\]\s*\[[^\]]+\]\s*(.*)$/),s=(a?a[1]:t).trim(),r=ks(e);
      return r?`${s}，${r}`:s
    }
    let pendingPlayOptions=null;
    function Je(e,t,options=null){
      ve.value=e,i.value=t,pendingPlayOptions=options
    }
    function Zi(){
      const e=be.value;
      if(!e||!F.value){
        dt.value=null;
        return
      }
      dt.value={
        batterId:Number(e.id),rbiAtStart:e.stats.batting.rbi??0,batterPosition:Nn(e.position??"")||void 0,outsBefore:l.outs,ballsBefore:l.balls,strikesBefore:l.strikes,scoreAwayBefore:o.away.score,scoreHomeBefore:o.home.score,basesBefore:{1:!!l.runners[1],2:!!l.runners[2],3:!!l.runners[3]},runnerIdsBefore:{
          1:l.runners[1]?.id??null,2:l.runners[2]?.id??null,3:l.runners[3]?.id??null
        }
        
      }
      
    }
    function snapshotAtBatContext(){
      return{
        activeAbContext:dt.value?JSON.parse(JSON.stringify(dt.value)):null,
        pendingAtBatResultCode:ve.value,
        pendingAtBatResultText:i.value
      }
    }
    function restoreAtBatContext(entry){
      if(Object.prototype.hasOwnProperty.call(entry,"activeAbContext")){
        dt.value=entry.activeAbContext?JSON.parse(JSON.stringify(entry.activeAbContext)):null
      }
      else Zi();
      ve.value=entry.pendingAtBatResultCode??null,i.value=entry.pendingAtBatResultText??null
    }
    // 打席落定：先取走本次台账得分用于组装 playEvent，避免同一分被挂入后续打席导致决策重复（#204 根因修复）
    function Qr(){
      if(!F.value)return;
      const e=be.value;
      if(!e)return;
      const scoringEntries=takeAllRuns(runLedger);
      const t=Se.value,a=l.isTop?"top":"bottom",s=l.isTop?"away":"home",r=l.batterIndex[s]+1,p=ve.value??"OTHER";
      let g=(i.value??"").trim();
      g||(g=Sf()||"—");
      const m=dt.value,y=e.stats.batting.rbi??0;
      let b=0;
      m&&m.batterId===Number(e.id)&&(b=y-(m.rbiAtStart??0));
      const w={
        id:`ab-${l.inning}-${a}-${r}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`,inning:l.inning,half:a,batterPlayerId:Number(e.id),batterName:e.name,batterOrder:r,pitcherPlayerId:t?Number(t.id):null,pitcherName:t?.name??null,outsAfter:l.outs,resultCode:p,resultText:g,rbi:Math.max(0,b),recordedAt:Date.now(),...m?{
          batterPosition:m.batterPosition,outsBefore:m.outsBefore,ballsBefore:m.ballsBefore,strikesBefore:m.strikesBefore,basesBefore:{
            ...m.basesBefore
          }
          
        }
        :{
          
        }
        
      };
      const scoringRunners=scoringEntries.map((entry)=>toScoringRunner(entry,w.pitcherPlayerId)).filter(Boolean);
      const E={
        id:w.id,inning:w.inning,half:w.half,sequence:nextPlaySequence(f.playEvents),batterPlayerId:w.batterPlayerId,pitcherPlayerId:w.pitcherPlayerId,resultCode:w.resultCode,resultText:w.resultText,outsBefore:w.outsBefore??l.outs,outsAfter:l.outs,basesBefore:m?.runnerIdsBefore??{1:null,2:null,3:null},basesAfter:{1:l.runners[1]?.id??null,2:l.runners[2]?.id??null,3:l.runners[3]?.id??null},scoringRunnerIds:scoringRunners.map((runner)=>runner.runnerId),scoringRunners,scoreDelta:{away:o.away.score-(m?.scoreAwayBefore??o.away.score),home:o.home.score-(m?.scoreHomeBefore??o.home.score)},rbi:w.rbi,recordedAt:w.recordedAt,options:pendingPlayOptions??w.options??null
      };
      issue762StartIfIdle(),Me.value.push(w),f.playEvents.push(E),syncEarnedRunHalfInning(E,{halfComplete:l.outs>=3}),ve.value=null,i.value=null,pendingPlayOptions=null
    }
    function syncEarnedRunHalfInning(event,options={}){
      // 该半局还没打完（未凑到第三出局）时只做现场预览：后端不删旧判定、不作废投手 R/ER 覆写、
      // 不改统计。引擎对第 k 棒的裁决只依赖前 k-1 棒（后端 EarnedRunProvisionalPushTest 钉住该
      // 不变性），所以延后入库不会改变任何判定结果，只是不再每个打席撕一次人工介入。
      // 不送该选项的调用点（保存、换局、补台账）一律视为半局定案。
      const halfComplete=options.halfComplete!==false;
      let succeeded=!0;
      earnedRunSyncPending=earnedRunSyncPending.catch(()=>{}).then(async()=>{
        const gameId=Number(R.value);
        if(!gameId||!event)return;
        const plays=f.playEvents.filter((play)=>play.inning===event.inning&&play.half===event.half).map(toEarnedRunPlay);
        if(!plays.length&&!options.allowEmpty)return;
        try{
          const localOfficialRuns=(Number(f.teamsData?.home?.score)||0)+(Number(f.teamsData?.away?.score)||0);
          const result=await ma.reconstructEarnedRuns(gameId,{inning:event.inning,half:event.half,plays,halfComplete,officialRuns:localOfficialRuns,...options.confirmPartialRebuild?{
            confirmPartialRebuild:!0
          }
          :{
            
          }});
          f.earnedRunReconstruction=result?.data??result??null;
          f.applyEarnedRunTotals(f.earnedRunReconstruction);
          // #733：半局定案可能作废该半局责任投手的人工 R/ER 覆写（后端 invalidateActiveOverrides）。
          // 这是引擎结算的副作用诊断，记录员现场无法处理，不再弹窗打扰；仅 console 留痕供排查，
          // 赛后「自责分复核」能看到覆写状态。
          const invalidated=f.earnedRunReconstruction?.overrideInvalidationPitcherIds;
          if(halfComplete&&Array.isArray(invalidated)&&invalidated.length){
            console.warn("[LiveGame] manual pitcher R/ER overrides invalidated",{inning:event.inning,half:event.half,pitcherIds:[...invalidated]});
          }
        }catch(error){
          console.warn('[LiveGame] earned-run reconstruction pending',error);
          succeeded=!1;
          // #733：判定层异常（后端原始长文/场次编号/重建说明）不再弹给记录员，仅 console 留痕；
          // 记分与判定的缺口由后端守门、赛后自责分复核与稽核兜底。
        }
        return succeeded
      });
      return earnedRunSyncPending;
    }
    let earnedRunSyncPending=Promise.resolve();
    // #449：手动进垒/垒况纠偏只写台账，通常等下一打席 Qr 才进 playEvents。
    // 若比赛在下一打席前保存（含结束比赛、换人提交、保存离开），台账会被丢弃导致
    // ER 引擎绝对重算漏掉这一分（比分与投手 R 不等）。保存/强制换局前补一条独立
    // playEvent，只补自责分输入，不改打席统计与日志。
    function flushPendingRunsToPlayEvent(){
      if(runLedger.entries.length===0)return null;
      const event=pendingRunsPlayEvent(runLedger.entries,{
        playEvents:f.playEvents,
        inning:l.inning,
        half:l.isTop?"top":"bottom",
        batter:be.value,
        pitcher:Se.value,
        outs:l.outs,
        runners:l.runners
      });
      if(!event)return null;
      takeAllRuns(runLedger),f.playEvents.push(event),syncEarnedRunHalfInning(event);
      return event
    }
    // 保存前对账当前半局：撤销/重做会恢复 playEvents，但后端 ER 判定不会自动回退。
    // 只有 playEvents 完整可信时才按当前半局绝对重建；allowEmpty 允许撤销掉半局
    // 全部事件时清空该半局判定，避免旧 R 残留。不可信（Do 仅按统计重建）时跳过。
    function resyncEarnedRunHalfInningForSave(){
      if(!F.value||!R.value)return null;
      if(!earnedRunPlayEventsTrusted){
        // #733：逐棒记录不可信导致定案跳过，属于数据完整性诊断，不再弹窗打扰记录员；
        // 仅在本地确有逐棒记录时 console 留痕一次，缺口由赛后自责分复核/稽核兜底。
        f.playEvents.length&&!settleSkipNoticed&&(settleSkipNoticed=!0,console.warn("[LiveGame] half-inning settlement skipped: local play-by-play marked untrusted",{count:f.playEvents.length}));
        return null
      }
      const event={
        inning:l.inning,half:l.isTop?"top":"bottom"
      };
      syncEarnedRunHalfInning(event,{allowEmpty:!0});
      return event
    }
    // 整个入场只 console 留痕一次上面那条（保存/换局/强制换局都会走 resync）
    let settleSkipNoticed=!1;
    // #712：重进加载后用云端已落库的定案打席键校验本地快照是否覆盖完整。
    // 证书（playEventsComplete）缺失时后端不认这份 playEvents 可信，半局定案会整个 no-op；
    // key 覆盖关系可以替代证书：云端每个已定案打席都能在本地找到 → 恢复信任，
    // 下一次保存把 playEventsComplete=true 写回去（证书自愈）。服务器没有 key 视为无可校验。
    let earnedRunKeyGap=null,earnedRunKeyVerifyNoticed=!1,earnedRunKeyGapNoticed=!1;
    function halfLabel(half){
      return half==="bottom"?lgText("liveGame.snapshotKeys.bottom"):lgText("liveGame.snapshotKeys.top")
    }
    function describeEarnedRunKeyGap(gap){
      return (gap?.byHalf??[]).map(item=>lgText("liveGame.snapshotKeys.halfGap",{
        inning:item.inning,half:halfLabel(item.half),count:item.count
      })).join(lgText("liveGame.snapshotKeys.gapSeparator"))
    }
    async function verifyEarnedRunPlayKeysCoverage(options={}){
      if(!R.value||earnedRunPlayEventsTrusted)return earnedRunKeyGap;
      const localEvents=Array.isArray(f.playEvents)?f.playEvents:[];
      // 本地没有逐棒记录：没有可校验的输入，保持现有行为（设计 3.2 第 4 条）
      if(localEvents.length===0){
        earnedRunKeyGap=null;
        return null
      }
      let serverKeys;
      try{
        serverKeys=await ma.listEarnedRunPlayKeys(R.value)||[]
      }
      catch(error){
        // 端点失败不静默：保持不可信，并把原因留给人看（设计 3.2 第 3 条）
        earnedRunKeyGap={
          verifyError:error?.message||String(error),missing:[],byHalf:[]
        };
        earnedRunKeyVerifyNoticed||(earnedRunKeyVerifyNoticed=!0,Fe.warning({
          message:lgText("liveGame.snapshotKeys.verifyFailed",{
            reason:earnedRunKeyGap.verifyError
          }
          ),duration:8000
        }
        ));
        return earnedRunKeyGap
      }
      const {missing,byHalf}=findMissingPlayKeys(serverKeys,localEvents);
      if(missing.length===0){
        earnedRunKeyGap=null;
        // 空集合表示该场还没有落库定案，不额外信任（设计 3.2 第 4 条）
        if(serverKeys.length>0){
          earnedRunPlayEventsTrusted=!0,settleSkipNoticed=!1,options.notify&&Fe.info({
            message:lgText("liveGame.snapshotKeys.verified",{
              count:serverKeys.length
            }
            ),duration:6000
          }
          )
        }
        return null
      }
      earnedRunKeyGap={
        verifyError:null,missing,byHalf
      };
      options.notify&&await promptEarnedRunKeyGap();
      return earnedRunKeyGap
    }
    // 缺口提示：云端有、本地缺的定案打席。两个出路按设计 3.3：
    // ① 从云端恢复录入现场（放弃本地短档）；② 按本地记录局部定案（仅当前半局本地有事件时）。
    async function promptEarnedRunKeyGap(){
      if(!earnedRunKeyGap?.missing?.length||earnedRunKeyGapNoticed)return;
      earnedRunKeyGapNoticed=!0;
      const half={inning:l.inning,half:l.isTop?"top":"bottom"};
      const canPartial=f.playEvents.some(play=>play.inning===half.inning&&play.half===half.half);
      const detail=describeEarnedRunKeyGap(earnedRunKeyGap);
      try{
        await LgConfirm(lgText("liveGame.snapshotKeys.gapMessage",{
          detail
        }
        ),lgText("liveGame.snapshotKeys.gapTitle"),{
          confirmButtonText:lgText("liveGame.snapshotKeys.restoreFromCloud"),cancelButtonText:canPartial?lgText("liveGame.snapshotKeys.partialRebuild"):lgText("liveGame.snapshotKeys.gapLater"),type:"warning",distinguishCancelAndClose:!0,draggable:!0
        }
        );
        await bc({
          skipConfirm:!0
        })
      }
      catch(action){
        if(action!=="cancel"||!canPartial)return;
        try{
          await LgConfirm(lgText("liveGame.snapshotKeys.partialConfirmMessage",{
            inning:half.inning,half:halfLabel(half.half)
          }
          ),lgText("liveGame.snapshotKeys.partialConfirmTitle"),{
            confirmButtonText:lgText("liveGame.snapshotKeys.partialConfirmOk"),cancelButtonText:lgText("liveGame.common.cancel"),type:"warning",draggable:!0
          }
          )
        }
        catch{
          return
        }
        // 用户显式选择「保留本地短档」：这本身就是覆盖云端的意图，等同撤销/重做后的授权。
        // 只有在重建成功后才置位——重建失败时本地记录并没有被定案，不能让后续保存
        // 拿着「可以截短」的意图去覆盖云端。
        const settled=await syncEarnedRunHalfInning(half,{
          allowEmpty:!0,confirmPartialRebuild:!0
        }
        );
        if(!settled)return;
        allowEvidenceShrink=!0;
        earnedRunKeyGap=null;
        // 局部定案已经替当前半局做了决定：本条「半局定案没有执行」的通用 console 留痕本轮不再打印。
        settleSkipNoticed=!0;
        Fe.info({
          message:lgText("liveGame.snapshotKeys.partialDone"),duration:8000
        }
        )
      }
    }
    const es=new WeakMap;
    function ua(e){
      nt()||requestAnimationFrame(()=>{
        if(nt())return;
        const t=es.get(e);
        t!=null&&clearTimeout(t),e.value=!0;
        const a=setTimeout(()=>{
          e.value=!1,es.delete(e)
        }
        ,550);
        es.set(e,a)
      }
      )
    }
    Ce(()=>o.away.score,()=>ua(Bp),{
      flush:"post"
    }
    ),Ce(()=>o.home.score,()=>ua(Ip),{
      flush:"post"
    }
    ),Ce(()=>l.balls,()=>ua(Br),{
      flush:"post"
    }
    ),Ce(()=>l.strikes,()=>ua(Ir),{
      flush:"post"
    }
    ),Ce(()=>l.outs,()=>ua(Fr),{
      flush:"post"
    }
    ),Ce(()=>[l.inning,l.isTop],()=>ua(Fp),{
      flush:"post"
    }
    ),Ce([rl,oe],()=>{
      He(()=>{
        wt(),Ci()
      }
      )
    }
    ),Ce(Yp,e=>{
      if(nt()||e)return;
      const t=X.value;
      !Nr.value.ok||oa(t)&&O.value!=null&&(O.value=null)
    }
    ),Ce(Kp,e=>{
      if(nt()||e)return;
      const t=q.value;
      !Hr.value.ok||oa(t)&&te.value!=null&&(te.value=null)
    }
    ),Ce(()=>[O.value,te.value,Xe.value,Te.value],()=>{
      nt()||(eo(),ft("away"),ft("home"))
    }
    );
    let ts=!1;
    function ft(e){
      if(!(nt()||ts)){
        ts=!0;
        try{
          const{
            fpId:t,lineup:a,bench:s,roster:r,fpRow:p,team:g
          }
          =Ee(e),m=t.value,y=a.value,b=s.value,w=r.value,P=e==="away"?_.awayTeamId:_.homeTeamId;
          if(m==null||oa(y)){
            const benchFp=m!=null&&b.some(E=>Number(E.id)===Number(m)),sameRow=p.value!=null&&Number(p.value.id)===Number(m);
            if(!benchFp){
              retireFieldingPitcherRow(s,g,p.value,y),
              p.value=null;
              const cp=y.find(E=>Nn(E.position)==="P");
              cp&&(t.value==null||Number(t.value)!==Number(cp.id))&&(t.value=Number(cp.id));
              return
            }
            sameRow?ue(p.value):(retireFieldingPitcherRow(s,g,p.value,y),p.value=null);
            return
          }
          const A=b.find(E=>Number(E.id)===Number(m)),T=y.find(E=>Number(E.id)===Number(m)),Y=w.find(E=>Number(E.id)===Number(m)),j=p.value!=null&&Number(p.value.id)===Number(m)?p.value:null,ee=Y??A??T??j;
          if(!ee){
            retireFieldingPitcherRow(s,g,p.value,y),
            p.value=null;
            return
          }
          if(p.value!=null&&Number(p.value.id)===Number(m)){
            // #678：历史快照可能把仅守备投手同时写进替补席；先并入其 stats 再从替补席剔除，避免重复行/重复卡
            if(A){
              p.value.stats=mergeRowStats(p.value,A.stats);
              const benchNext=b.filter(E=>Number(E.id)!==Number(m));
              s.value=benchNext;g.bench=benchNext;
            }
            // 大谷规则：fpRow 与打线行共用同一份 stats，避免快照恢复后打击/投球统计分叉
            if(T)p.value.stats=mergeRowStats(T,p.value.stats);
            ue(p.value);
            return
          }
          const V=b.filter(E=>Number(E.id)!==Number(m));
          if(V.length!==b.length){s.value=V;g.bench=V}
          retireFieldingPitcherRow(s,g,p.value,y);
          mergeRowStats(T,A?.stats);
          const inheritedSources=[A,T,Y,ee].filter(E=>E&&E.startingPosition!=null);
          const inheritedStartingPosition=inheritedSources.length?normalizeFieldPos(inheritedSources[0].startingPosition)||"":void 0;
          p.value={
            ...ee,teamId:P??ee.teamId,position:"",startingPosition:inheritedStartingPosition,stats:T?.stats??A?.stats??Pt()
          };
          ue(p.value)
        }
        finally{
          ts=!1
        }
        
      }
      
    }
    // 守备投手行下线（换投/被清空）时，把旧投手（含累计统计对象）回落到板凳，避免成为孤儿导致显示 0 / 落库缺行（#203/#204）
    function retireFieldingPitcherRow(s,g,row,lineup){
      if(!row?.id)return;
      const V=Number(row.id);
      if(!Number.isFinite(V)||V<=0||!Oo(row))return;
      // 旧投手仍在打线（DH 兼投换投后留 DH，或投手已进打序）时不能复制进替补；把投球统计并回该行
      const lineupRow=Array.isArray(lineup)?lineup.find(E=>Number(E.id)===V):null;
      if(lineupRow){
        mergeRowStats(lineupRow,row.stats);
        return
      }
      const arr=s.value;
      arr.some(E=>Number(E.id)===V)||(s.value=[...arr,{...row,position:"",lastPosition:row.position??"P"}],g.bench=s.value)
    }
    // 并行行（DH 兼投 / 投手已进打序）：打线行与 fpRow 共用同一份 stats，逐项合并避免打击/投球统计分叉
    function mergeRowStats(row,...sources){
      if(!row)return null;
      row.stats||(row.stats=Pt());
      for(const source of sources)mergeStatsObjects(row.stats,source);
      return row.stats
    }
    function mergeStatsObjects(target,source){
      for(const section of["batting","pitching","fielding"]){
        const current=target?.[section]??{},incoming=source?.[section]??{},merged={...current};
        for(const field of new Set([...Object.keys(current),...Object.keys(incoming)])){
          if(field==="byPos"){
            const byPos=mergeFieldingByPos(current[field],incoming[field]);
            if(byPos)merged[field]=byPos;
            continue
          }
          const a=current[field],b=incoming[field];
          if((a&&typeof a==="object")||(b&&typeof b==="object")){
            merged[field]=a&&typeof a==="object"?a:b;
            continue
          }
          merged[field]=Math.max(Number(a??0),Number(b??0))
        }
        target[section]=merged
      }
      return target
    }
    Ce(te,()=>{
      nt()||ft("home")
    }
    ),Ce(O,()=>{
      nt()||ft("away")
    }
    );
    function kf(){
      const e={
        
      }
      ,t=s=>{
        for(const r of s){
          if(!r||Et(r))continue;
          const p=Number(r.id);
          if(!Number.isFinite(p)||p<=0||!r.stats)continue;
          const stats=JSON.parse(JSON.stringify(r.stats));
          // 大谷规则：同一球员可能同时有打线行与 fpRow，按 id 合并而不是覆盖
          e[String(p)]=e[String(p)]?mergeStatsObjects(e[String(p)],stats):stats
        }
        
      };
      t(q.value),t(X.value),t(ye.value),t(ae.value),xe.value&&t([xe.value]),De.value&&t([De.value]);
      try{
        const _pb=Me.value||[];
        const _up=new Set(_pb.map(x=>Number(x.pitcherPlayerId)).filter(x=>Number.isFinite(x)&&x>0));
        for(const _sd of["away","home"]){
          const _rs=Ee(_sd).roster.value;
          Array.isArray(_rs)&&t(_rs.filter(x=>_up.has(Number(x.id))))
        }
        
      }
      catch(_e){
        
      }
      const a=dn();
      a&&t([a]);
      return a?.stats?.pitching?console.log("[buildPlayerStatsByIdPayload] pitcher",a.id,"name:",a.name,"np:",a.stats.pitching.np,"total players:",Object.keys(e).length):console.warn("[buildPlayerStatsByIdPayload] NO PITCHER found in lineup!"),e
    }
    function pa(e){
      const t=e?.includeUndoStacks??!1;
      try{
        reconcileFieldingInningsForLiveState("snapshot");
        ensureFirstFieldPositions();
        ensureStartingPositions();
        const a={
          v:1,savedAt:Date.now(),gameMode:N.value,...snapshotAtBatContext(),timer:issue762TimerUtil.serializeLiveTimer(issue762Timer.value),setupForm:{
            ..._
          }
          ,gameId:R.value,gameStarted:F.value,homeLineup:JSON.parse(JSON.stringify(q.value)),awayLineup:JSON.parse(JSON.stringify(X.value)),homeBench:JSON.parse(JSON.stringify(ye.value)),awayBench:JSON.parse(JSON.stringify(ae.value)),awayFieldingPitcherId:O.value,homeFieldingPitcherId:te.value,awayStarterFpId:awayStarterFpId.value,homeStarterFpId:homeStarterFpId.value,fieldingPositionsBaseline:fieldingPositionsTrusted,awayFieldingPitcherRow:De.value?JSON.parse(JSON.stringify(De.value)):null,homeFieldingPitcherRow:xe.value?JSON.parse(JSON.stringify(xe.value)):null,awayLastDhAddedFromPoolId:Xe.value,homeLastDhAddedFromPoolId:Te.value,awayUnavailablePlayerIds:[...Ie.value],homeUnavailablePlayerIds:[...I.value],awayLineupStarterIds:[...le.value],homeLineupStarterIds:[...fe.value],awaySlotSubHistory:Ae.value.map(s=>[...s]),homeSlotSubHistory:ie.value.map(s=>[...s]),teamsData:{
            away:{
              score:o.away.score,innings:[...o.away.innings]
            }
            ,home:{
              score:o.home.score,innings:[...o.home.innings]
            }
            
          }
          ,eventLog:[...ke.value],atBatSummaries:JSON.parse(JSON.stringify(Me.value)),playEvents:JSON.parse(JSON.stringify(f.playEvents)),playEventsComplete:earnedRunPlayEventsTrusted,playerStatsIncludeFieldingAdjustments,runLedger:snapshotRunLedger(),playerStatsById:kf(),quickRecordErrorsBySide:{away:qrFallbackE.value.away,home:qrFallbackE.value.home},spraySentRids:[...sentHitSprayRids].slice(-500),...t?{
            undoHistory:An($e.value),redoHistory:An(Ne.value)
          }
          :{
            undoHistoryCapped:An($e.value.slice(-20))
          }
          
        };
        if(t&&(a.undoHistory=An($e.value),a.redoHistory=An(Ne.value)),F.value){
          const s={
            1:l.runners[1]?.id??null,2:l.runners[2]?.id??null,3:l.runners[3]?.id??null
          }
          ,r=l.flow?{
            ...l.flow,runner:l.flow.runner?.id??null
          }
          :null;
          a.gameState={
            inning:l.inning,isTop:l.isTop,outs:l.outs,halfInningOuts:[...l.halfInningOuts],balls:l.balls,strikes:l.strikes,batterIndex:{
              ...l.batterIndex
            }
            ,runners:s,flow:r,isGameEnd:l.isGameEnd,hasPitchThisAB:l.hasPitchThisAB,needNextBatter:l.needNextBatter,mvp:l.mvp?.id??null,svp:l.svp?.id??null,runnerDragCiRunnerId:l.runnerDragCiRunnerId,playErrorCredited:l.playErrorCredited,playWpCredited:l.playWpCredited,playPbCredited:l.playPbCredited,lastPitchWasBall:l.lastPitchWasBall,playOut:l.playOut??null
          }
          
        }
        return a
      }
      catch{
        return null
      }
      
    }
    // #444-A：现场快照（含换人史 lineupStarterIds/slotSubHistory）同步服务器。
    // 存了统计却没同步快照时，_c()/bc() 在跨设备/清缓存重进会取不到快照、回退 Do()
    // （只按 battingOrder 重建名单），丢「当前在场占用者」。所以失败不再静默吞掉：可能被
    // 重试救回来的失败（网络、5xx、429 限流）先重试一次，仍失败提示一次（不阻断录入本身）；
    // 服务器点名拒收（快照覆盖守门 409、400/403 权限/校验；429/401 除外）不重试，
    // 直接把服务器给的原因抬到人前（#713）。
    // 提示按「这一次要播的话」去重，而不是按「本场是否已经失败过一次」：同一句不刷屏，
    // 内容换了（先抖动、后拒收）就必须看得见；成功后清脏标与已播记录，下次真故障能重新提示。
    let snapshotSyncFailed=!1,snapshotSyncReason=null,snapshotNoticeShown=null,lastBatterAuditSig="";
    // #698：保存快照前审计「统计 PA/AB/SO 是否多于打席事件」，防幽灵值落库。
    // 按 #733 口径不弹技术提示，仅 console 留痕（同一签名只打一次）。
    function noticeBatterStatMismatch(snapshot){
      try{
        const issues=auditLiveBatterStats(snapshot);
        if(!issues.length){
          lastBatterAuditSig="";
          return
        }
        const sig=JSON.stringify(issues);
        if(sig===lastBatterAuditSig)return;
        lastBatterAuditSig=sig;
        console.warn("[LiveGame] batter stats vs atBatSummaries mismatch",issues)
      }catch(error){
        console.warn("[LiveGame] batter stat audit failed",error)
      }
    }
    async function pushLiveSnapshot(e){
      noticeBatterStatMismatch(e);
      const body=JSON.stringify(e);
      // 原因说的是「这一发为什么没进去」：每次进来先清掉，免得拿上一拍的拒收话解释这一拍的故障
      snapshotSyncReason=null;
      for(let attempt=0;
      attempt<2;
      attempt++){
        try{
          await ma.saveLiveSnapshot(R.value,body,allowEvidenceShrink);
          allowEvidenceShrink=false;
          return !0
        }
        catch(error){
          // #770 W1②：离线时快照已被队列收编（数据不丢，稍后重放）——视同同步成功：
          // 不重试（避免同一条再入队一次）、不置失败旗标（离页守卫放行、不弹「未能同步」）。
          if(error?.isOfflineQueued)return !0;
          // 4xx 里只有 429（限流）和 401（会话重登）值得重试；其余（409 守门、400/403 权限/
          // 校验）重试只会再撞一次、多白花 800ms，还把原因拖成下面那句「未能同步」的误导文案。
          // 直接把服务器原因抬到人前；msg 已由后端按请求语言本地化（#736），不再由前端映射。
          const code=error?.apiCode;
          if(typeof code==="number"&&code>=400&&code<500&&code!==429&&code!==401){
            snapshotSyncReason=error?.message||String(error);
            return !1
          }
          if(attempt===0)await new Promise(rr=>{
            setTimeout(rr,800)
          }
          )
        }
      }
      return !1
    }
    function reportSnapshotSyncFailure(){
      snapshotSyncFailed=!0;
      // 服务器给出原因时按原因说（它带着具体的下一步动作），并换用 error 级提示：「这份存档根本没
      // 进去」不是「可能丢点换人在场状态」那种可以忽略的提醒；拿不到原因（网络/5xx/429）时维持原文案。
      const notice=snapshotSyncReason?{
        kind:"error",
        text:snapshotSyncReason
      }:{
        kind:"warning",
        text:lgText("liveGame.sub.snapshotWarning")
      };
      if(snapshotNoticeShown===notice.text)return;
      snapshotNoticeShown=notice.text;
      // 服务器那两句很长（带该按哪个按钮），预设 3 秒读不完，给到 8 秒
      Fe[notice.kind]({
        message:notice.text,
        duration:8000
      })
    }
    async function Zr(){
      if(!R.value||!F.value)return !1;
      Tn(),to();
      const e=pa({
        includeUndoStacks:!0
      }
      );
      if(!e)return !1;
      const t=await pushLiveSnapshot(e);
      return t?(snapshotSyncFailed=!1,snapshotNoticeShown=null,!0):(reportSnapshotSyncFailure(),!1)
    }
    async function ZrLite(){
      // 离开时保存轻量现场快照（仅含最近20步撤销栈），最多等待10秒后放行
      if(!R.value||!F.value||finalReviewMode)return;
      issue762PauseForExit();
      Tn(),to();
      const e=pa({
        includeUndoStacks:!1
      }
      );
      if(e)try{
        await Promise.race([ma.saveLiveSnapshot(R.value,JSON.stringify(e),allowEvidenceShrink).then(()=>{
          allowEvidenceShrink=false
        }
        ),new Promise(rr=>{
          setTimeout(rr,1e4)
        }
        )])
      }
      catch{
        // 离开路径不弹提示（正在卸载），但不再完全静默：留一条可诊断告警，
        // 同设备重进仍有 localStorage 现场快照兜底
        console.warn("[LiveGame] 离开时现场快照同步失败，已依赖本地缓存兜底")
      }
      
    }
    async function Pf(){
      fa!=null&&(clearTimeout(fa),fa=null),await Zr()
    }
    let fa=null;
    function Gl(e){
      try{
        localStorage.removeItem(Ko(Re.value,null));
        const t=e??R.value;
        t&&localStorage.removeItem(Ko(Re.value,t))
      }
      catch{
        
      }
      
    }
    function st(e){
      if(e==null)return null;
      if(typeof e=="number"&&Number.isFinite(e)&&e>0)return e;
      if(typeof e=="string"){
        const t=Number(e.trim());
        return Number.isFinite(t)&&t>0?t:null
      }
      return null
    }
    function gn(e){
      if(!e)return;
      const t=e.id;
      if(typeof t=="number"&&t<0)return;
      const a=Number(t);
      Number.isFinite(a)&&a>0&&e.id!==a&&(e.id=a)
    }
    function eo(){
      const e=st(O.value);
      e!==O.value&&(O.value=e);
      const t=st(te.value);
      t!==te.value&&(te.value=t);
      const a=st(Xe.value);
      a!==Xe.value&&(Xe.value=a);
      const s=st(Te.value);
      s!==Te.value&&(Te.value=s)
    }
    function to(){
      if(!$i){
        $i=!0;
        try{
          eo(),ft("away"),ft("home");
          for(const t of[q.value,X.value,ye.value,ae.value,o.home.roster,o.away.roster,o.home.bench,o.away.bench])for(const a of t)gn(a);
          gn(l.runners[1]),gn(l.runners[2]),gn(l.runners[3]),gn(l.mvp),gn(l.svp);
          const e=l.flow?.runner;
          e&&gn(e)
        }
        finally{
          $i=!1
        }
        
      }
      
    }
    async function Vl(e,t,stats){
      Ys();
      strikeoutCreditGuard.clear();
      try{
        const a=e.setupForm;
        a&&(_.homeTeamId=a.homeTeamId,_.awayTeamId=a.awayTeamId,_.venue=a.venue??""),R.value=e.gameId??null,N.value=e.gameMode??"BASEBALL",F.value=!!e.gameStarted;
        const s=e.homeLineup??[],r=e.awayLineup??[],p=E=>{
          const U=(E.position??"").toString().trim().toUpperCase(),d=Ss[U]??(U||"P");
          d!==E.position&&(E.position=d)
        };
        s.forEach(p),r.forEach(p);
        const g=xl(e.homeBench??[]),m=xl(e.awayBench??[]),y=(E,U,d,z=N.value==="SOFTBALL"?10:9)=>{
          if(!d||E.length>=z)return{
            lineup:E,bench:U
          };
          const se=new Set(E.map(_t=>Number(_t.id))),_e=new Set(U.map(_t=>Number(_t.id))),ct=[];
          for(const _t of d){
            if(E.length+ct.length>=z)break;
            const ui=Number(_t.id);
            se.has(ui)||_e.has(ui)||ct.push({
              ..._t,teamId:_t.teamId??0,position:_t.position??"P",stats:Pt()
            }
            )
          }
          if(ct.length===0)return{
            lineup:E,bench:U
          };
          const an=U.filter(_t=>!ct.some(ui=>Number(ui.id)===Number(_t.id)));
          return{
            lineup:[...E,...ct],bench:an
          }
          
        }
        ,b=y(s,g,t?.homeList),w=y(r,m,t?.awayList);
        q.value=b.lineup,X.value=w.lineup,ye.value=b.bench,ae.value=w.bench,o.home.roster=b.lineup,o.away.roster=w.lineup,o.home.bench=b.bench,o.away.bench=w.bench,fieldingPositionsTrusted=e.fieldingPositionsBaseline===true?true:e.fieldingPositionsBaseline===false?false:(hasFieldingByPosBaseline([...b.lineup,...b.bench,...w.lineup,...w.bench])||!(e.atBatSummaries?.length>0)),O.value=st(e.awayFieldingPitcherId),te.value=st(e.homeFieldingPitcherId),awayStarterFpId.value=e.awayStarterFpId!=null?st(e.awayStarterFpId):(!oa(X.value)&&e.fieldingPositionsBaseline!==false&&!(e.atBatSummaries?.length>0)?O.value:null),homeStarterFpId.value=e.homeStarterFpId!=null?st(e.homeStarterFpId):(!oa(q.value)&&e.fieldingPositionsBaseline!==false&&!(e.atBatSummaries?.length>0)?te.value:null),De.value=e.awayFieldingPitcherRow?JSON.parse(JSON.stringify(e.awayFieldingPitcherRow)):null,xe.value=e.homeFieldingPitcherRow?JSON.parse(JSON.stringify(e.homeFieldingPitcherRow)):null,Xe.value=st(e.awayLastDhAddedFromPoolId),Te.value=st(e.homeLastDhAddedFromPoolId),Ie.value=Array.isArray(e.awayUnavailablePlayerIds)?e.awayUnavailablePlayerIds.map(E=>Number(E)).filter(E=>Number.isFinite(E)&&E>0):[],I.value=Array.isArray(e.homeUnavailablePlayerIds)?e.homeUnavailablePlayerIds.map(E=>Number(E)).filter(E=>Number.isFinite(E)&&E>0):[],le.value=hr(e.awayLineupStarterIds),fe.value=hr(e.homeLineupStarterIds),Ae.value=yr(e.awaySlotSubHistory),ie.value=yr(e.homeSlotSubHistory),br(),Cp(e);
        const P=e.gameState;
        if(P){
          l.inning=P.inning??1,l.isTop=P.isTop??!0,l.outs=P.outs??0,l.halfInningOuts=Array.isArray(P.halfInningOuts)?P.halfInningOuts.map(ct=>String(ct)):[],l.balls=P.balls??0,l.strikes=P.strikes??0,l.batterIndex=P.batterIndex??{
            away:0,home:0
          }
          ,l.isGameEnd=!!P.isGameEnd,l.hasPitchThisAB=!!P.hasPitchThisAB,l.needNextBatter=!!P.needNextBatter;
          const E=[...w.lineup,...w.bench,...b.lineup,...b.bench],U=ct=>E.find(an=>Number(an.id)===Number(ct)),d=P.flow;
          if(d&&typeof d=="object"){
            const ct=normalizeErrorFlow({
              ...d
            })
            ,an=ct?.runner;
            if(ct){
              if(an!=null&&typeof an=="object"&&!Array.isArray(an))gn(an);
              else{
                const _t=st(an);
                _t!=null&&(ct.runner=U(_t))
              }
              yo(ct),l.flow=ct
            }
            else l.flow=null
          }
          else l.flow=null;
          const z=st(P.mvp),se=st(P.svp);
          l.mvp=z!=null?U(z)??null:null,l.svp=se!=null?U(se)??null:null,"runnerDragCiRunnerId"in P?l.runnerDragCiRunnerId=P.runnerDragCiRunnerId??null:l.runnerDragCiRunnerId=null,"playErrorCredited"in P?l.playErrorCredited=!!P.playErrorCredited:l.playErrorCredited=!1,"playWpCredited"in P?l.playWpCredited=!!P.playWpCredited:l.playWpCredited=!1,"playPbCredited"in P?l.playPbCredited=!!P.playPbCredited:l.playPbCredited=!1,"lastPitchWasBall"in P?l.lastPitchWasBall=!!P.lastPitchWasBall:l.lastPitchWasBall=(P.balls??0)>0;
          const _e=P.runners;
          _e&&(l.runners={
            1:_e[1]?U(_e[1])??null:null,2:_e[2]?U(_e[2])??null:null,3:_e[3]?U(_e[3])??null:null
          }
          )
        }
        else l.runnerDragCiRunnerId=null;
        l.playOut=P?.playOut??null;
        const A=e.teamsData;
        if(A){
          const E=A.away,U=A.home;
          E&&(o.away.score=E.score??0,o.away.innings=E.innings??[]),U&&(o.home.score=U.score??0,o.home.innings=U.innings??[])
        }
        ke.value=vd(e.eventLog);
        const T=e.atBatSummaries;
        Me.value=Array.isArray(T)?T:[],ve.value=null,i.value=null,typeof e.playEventsComplete==="boolean"&&(earnedRunPlayEventsTrusted=e.playEventsComplete),playerStatsIncludeFieldingAdjustments=e.playerStatsIncludeFieldingAdjustments===true,f.playEvents=Array.isArray(e.playEvents)?JSON.parse(JSON.stringify(e.playEvents)):[],issue762RestoreTimer(e),restoreRunLedger(e.runLedger),await ao([...s,...g],[...r,...m],t?.homeList,t?.awayList);
        const Y=e.playerStatsById,j=E=>{
          let U=0;
          const d=[q.value,X.value,ye.value,ae.value,...xe.value?[xe.value]:[],...De.value?[De.value]:[]];
          for(const z of d)for(const se of Array.isArray(z)?z:[z]){
            if(!se||Et(se))continue;
            const _e=E[String(se.id)];
            // M2：行合并抽入 liveInterop.mergePlayerStatsSections（仅 incoming 带键段参与，
            // 语义逐字对齐原实现）；与测试共用真实实现（Minor 4：不再内联复刻）
            _e&&(se.stats||(se.stats=Pt()),mergePlayerStatsSections(se.stats,_e),U++)
          }
          return U
        };
        let ee=0;
        if(Y?(ee=j(Y),console.log("[applyRestoredData] playerStatsById restored",ee,"players")):console.log("[applyRestoredData] playerStatsById MISSING in snapshot data"),ee===0){
          const E=$e.value;
          if(E.length>0){
            const U=E[E.length-1].lineup,d={
              
            };
            for(const z of[...U?.homeLineup??[],...U?.awayLineup??[],...U?.homeBench??[],...U?.awayBench??[],...U?.homeFieldingPitcherRow?[U.homeFieldingPitcherRow]:[],...U?.awayFieldingPitcherRow?[U.awayFieldingPitcherRow]:[]]){
              if(!z||Et(z))continue;
              const se=String(z.id);
              se&&z.stats&&(d[se]=z.stats)
            }
            if(Object.keys(d).length>0){
              const z=j(d);
              console.log("[applyRestoredData] fallback from undo stack restored",z,"players"),ee=z
            }
            
          }
          
        }
        // M2（#814 评审）：还原播种快录兜底 E——此前完整版忽略该私有键，快照经完整版保存后
        // homeE/awayE 归 0（互操作单向断裂）；旧快照缺键播种 {away:0,home:0}；undo/redo 条目
        // 为 pa() 产物随键回滚（播种幂等）
        qrFallbackE.value=fallbackErrorsFromSnapshot(e);
        const V=[...q.value,...X.value,...ye.value,...ae.value];
        for(const E of V)ue(E);
        xe.value&&ue(xe.value),De.value&&ue(De.value);
        // 必须等 gameState 还原 isTop 后再补首个守位：否则下半局重进会把主队代打误当守备中
        ensureFirstFieldPositions();
        ensureStartingPositions()
      }
      finally{
        await Ks()
      }
      fieldingIpReconcileEnabled=!!e.gameState;
      if(e.gameState)reconcileFieldingInningsForLiveState("restore");
      seedPitcherOrdersFromStats(stats),ensureInitialPitcherOrders(),restoreAtBatContext(e)
      
    }
    const no=new Map;
    async function vt(e){
      const t=no.get(e);
      if(t&&Date.now()-t.ts<X_)return t.data;
      const a=await Qc(ot?.params?.eventId!=null?String(ot.params.eventId):null,e);
      return no.set(e,{
        data:a,ts:Date.now()
      }
      ),a
    }
    async function ao(e,t,a,s){
      if(!(!_.homeTeamId||!_.awayTeamId))try{
        const[r,p]=a&&s?[a,s]:await Promise.all([vt(_.homeTeamId),vt(_.awayTeamId)]);
        if(Sn.value=r,Ue.value=p,![...e,...t].some(m=>!m.name||!m.number))return;
        const g=(m,y)=>{
          const b=new Map(y.map(w=>[Number(w.id),w]));
          m.forEach(w=>{
            const P=b.get(Number(w.id));
            P&&(!w.name||!w.number)&&(w.name||(w.name=P.name??P.shortName??"队员"),w.number||(w.number=P.number??"-"))
          }
          )
        };
        g(e,r),g(t,p)
      }
      catch{
        
      }
      
    }
    function Wl(){
      return JSON.parse(JSON.stringify(l))
    }
    function Xl(){
      return{
        away:{
          score:o.away.score,innings:[...o.away.innings]
        }
        ,home:{
          score:o.home.score,innings:[...o.home.innings]
        }
        
      }
      
    }
    function Yl(){
      const e={
        homeLineup:q.value,awayLineup:X.value,homeBench:ye.value,awayBench:ae.value,awayFieldingPitcherId:O.value,homeFieldingPitcherId:te.value,awayStarterFpId:awayStarterFpId.value,homeStarterFpId:homeStarterFpId.value,fieldingPositionsBaseline:fieldingPositionsTrusted,awayFieldingPitcherRow:De.value,homeFieldingPitcherRow:xe.value,awayLastDhAddedFromPoolId:Xe.value,homeLastDhAddedFromPoolId:Te.value,awayUnavailablePlayerIds:Ie.value,homeUnavailablePlayerIds:I.value,awayLineupStarterIds:le.value,homeLineupStarterIds:fe.value,awaySlotSubHistory:Ae.value,homeSlotSubHistory:ie.value
      };
      return JSON.parse(JSON.stringify(e))
    }
    function Kl(){
      return JSON.parse(JSON.stringify(Me.value))
    }
    function Cf(e){
      if(!e)return;
      q.value=e.homeLineup,X.value=e.awayLineup;
      const t=xl(e.homeBench??[]),a=xl(e.awayBench??[]);
      ye.value=t,ae.value=a,o.home.roster=e.homeLineup,o.away.roster=e.awayLineup,o.home.bench=t,o.away.bench=a,O.value=st(e.awayFieldingPitcherId),te.value=st(e.homeFieldingPitcherId),e.awayStarterFpId!=null&&(awayStarterFpId.value=st(e.awayStarterFpId)),e.homeStarterFpId!=null&&(homeStarterFpId.value=st(e.homeStarterFpId)),De.value=e.awayFieldingPitcherRow?JSON.parse(JSON.stringify(e.awayFieldingPitcherRow)):null,xe.value=e.homeFieldingPitcherRow?JSON.parse(JSON.stringify(e.homeFieldingPitcherRow)):null,Xe.value=st(e.awayLastDhAddedFromPoolId),Te.value=st(e.homeLastDhAddedFromPoolId),Ie.value=Array.isArray(e.awayUnavailablePlayerIds)?e.awayUnavailablePlayerIds.map(s=>Number(s)).filter(s=>Number.isFinite(s)&&s>0):[],I.value=Array.isArray(e.homeUnavailablePlayerIds)?e.homeUnavailablePlayerIds.map(s=>Number(s)).filter(s=>Number.isFinite(s)&&s>0):[],le.value=Array.isArray(e.awayLineupStarterIds)?e.awayLineupStarterIds.map(s=>Number(s)||null):le.value,fe.value=Array.isArray(e.homeLineupStarterIds)?e.homeLineupStarterIds.map(s=>Number(s)||null):fe.value,Ae.value=Array.isArray(e.awaySlotSubHistory)?e.awaySlotSubHistory.map(s=>Array.isArray(s)?s.map(Number).filter(n=>Number.isFinite(n)&&n>0):[]):Ae.value,ie.value=Array.isArray(e.homeSlotSubHistory)?e.homeSlotSubHistory.map(s=>Array.isArray(s)?s.map(Number).filter(n=>Number.isFinite(n)&&n>0):[]):ie.value
      ensureFirstFieldPositions()
      ensureStartingPositions()
    }
    function lo(e,t){
      e.push(t),e.length>Fs&&e.shift()
    }
    function Bf(e){
      const t=e.teams;
      if(!t)return;
      const a=t.away;
      a&&typeof a.score=="number"&&Number.isFinite(a.score)&&(o.away.score=a.score),a&&Array.isArray(a.innings)&&(o.away.innings=a.innings.map(r=>Number(r)||0));
      const s=t.home;
      s&&typeof s.score=="number"&&Number.isFinite(s.score)&&(o.home.score=s.score),s&&Array.isArray(s.innings)&&(o.home.innings=s.innings.map(r=>Number(r)||0))
    }
    function ns(e){
      // 撤销/重做/历史恢复的实际入口（页面级 as/Ff 调用）：允许本次快照把逐棒记录带回更短（含 0）的那一份。
      strikeoutCreditGuard.clear();
      allowEvidenceShrink=true;
      Object.assign(l,e.game),l.flow=normalizeErrorFlow(l.flow),Array.isArray(l.halfInningOuts)||(l.halfInningOuts=[]),Object.prototype.hasOwnProperty.call(e.game,"runnerDragCiRunnerId")||(l.runnerDragCiRunnerId=null),Object.prototype.hasOwnProperty.call(e.game,"playErrorCredited")||(l.playErrorCredited=!1),Object.prototype.hasOwnProperty.call(e.game,"playWpCredited")||(l.playWpCredited=!1),Object.prototype.hasOwnProperty.call(e.game,"playPbCredited")||(l.playPbCredited=!1),Object.prototype.hasOwnProperty.call(e.game,"lastPitchWasBall")||(l.lastPitchWasBall=(e.game?.balls??0)>0),Object.prototype.hasOwnProperty.call(e.game,"playOut")||(l.playOut=null),Cf(e.lineup),Bf(e),o.home.roster=q.value,o.away.roster=X.value,o.home.bench=ye.value,o.away.bench=ae.value,(()=>{
        const t=a=>{
          if(!a)return a;
          const s=Number(a.id);
          if(!Number.isFinite(s)||s<=0)return a;
          for(const r of[q.value,X.value,ye.value,ae.value]){
            const p=r.find(g=>Number(g.id)===s);
            if(p)return p.origin=a.origin,p.responsiblePitcherId=a.responsiblePitcherId,p
          }
          return a
        };
        l.runners&&(l.runners[1]=t(l.runners[1]),l.runners[2]=t(l.runners[2]),l.runners[3]=t(l.runners[3])),l.mvp=t(l.mvp),l.svp=t(l.svp),l.flow&&l.flow.runner&&(l.flow.runner=t(l.flow.runner))
      }
      )(),ke.value=e.log??[],e.atBatSummaries&&(Me.value=JSON.parse(JSON.stringify(e.atBatSummaries))),e.playEvents&&(f.playEvents=JSON.parse(JSON.stringify(e.playEvents))),earnedRunPlayEventsTrusted=e.playEventsComplete===true;
      restoreAtBatContext(e);
      for(const t of pn)clearTimeout(t);
      pn.length=0,Ye.value=[],qe.value=!1,kt.value=null,at.value=[],St.value=0,fn.value=!1,cn.value=null,Il(),Cl.value=!1,Aa.value=null,restoreRunLedger(e.runLedger),reconcileFieldingInningsForLiveState("undo"),pt(),syncChainVisualFromFlow()
    }
    function io(e){
      const t=e;
      return t?t.id!=null?t.id:t.name?t.name:null:null
    }
    function If(e,t){
      const a=e;
      if(!a||!t)return null;
      const s=!!a.isTop,r=s?t.awayLineup:t.homeLineup,p=s?a.batterIndex?.away??0:a.batterIndex?.home??0;
      return!Array.isArray(r)||r.length===0?null:r[(p%r.length+r.length)%r.length]??null
    }
    function so(e,t){
      const a=new Map,s=e?.runners??{
        
      };
      for(const p of[1,2,3]){
        const g=s[p],m=io(g);
        m!=null&&a.set(String(m),{
          playerId:m,base:p
        }
        )
      }
      const r=io(If(e,t));
      return r!=null&&!a.has(String(r))&&a.set(String(r),{
        playerId:r,base:0
      }
      ),a
    }
    function ro(e,t,a,s,r,p="redo"){
      const g=so(e,t),m=so(a,s),y=[],b=[],w=r??"",P=w.match(/\[(\d)>(\d)\]/),A=P!=null?{
        from:Number(P[1]),to:Number(P[2])
      }
      :null,T=w.includes("拖拽-")&&(w.includes("出局")||w.includes("盗垒死")||w.includes("触杀或封杀")||w.includes("妨碍")),Y=w.includes("拖拽进垒-安全"),j=w.includes("击球结果-HR")||w.includes("击球结果-IPHR");
      for(const[ee,V]of g.entries()){
        const E=m.get(ee);
        if(!E){
          if(j&&p==="redo"){
            V.base>=0&&(y.push({
              playerId:V.playerId,from:V.base,to:4
            }
            ),b.push({
              playerId:V.playerId,base:4
            }
            ));
            continue
          }
          V.base>0&&(T&&A&&A.from===V.base?(y.push({
            playerId:V.playerId,from:A.from,to:A.to
          }
          ),b.push({
            playerId:V.playerId,base:A.to
          }
          )):Y&&A&&A.from===V.base&&A.to===4?y.push({
            playerId:V.playerId,from:A.from,to:4
          }
          ):b.push({
            playerId:V.playerId,base:V.base
          }
          ));
          continue
        }
        V.base!==E.base&&y.push({
          playerId:V.playerId,from:V.base,to:E.base
        }
        )
      }
      for(const[ee,V]of m.entries())if(!g.has(ee)){
        if(j&&p==="undo"){
          V.base>=0&&y.push({
            playerId:V.playerId,from:4,to:V.base
          }
          );
          continue
        }
        V.base<=0||(T&&A&&A.from===V.base?y.push({
          playerId:V.playerId,from:A.to,to:A.from
        }
        ):Y&&A&&A.from===V.base&&A.to===4&&y.push({
          playerId:V.playerId,from:4,to:A.from
        }
        ))
      }
      return{
        moves:y,exits:b
      }
      
    }
    // 只有拿到可信的当前出局数（现场快照/撤销快照）才做守备 IP 对账；Do 回退恢复没有 outs，禁止对账。
    let fieldingIpReconcileEnabled=false;
    let zl=null,ql=null,oo="",uo="";
    function de(e){
      try{
        reconcileFieldingInningsForLiveState("history");
        Ne.value.splice(0);
        const t=Wl(),a=JSON.stringify(q.value)+"|"+JSON.stringify(X.value)+"|"+JSON.stringify(ye.value)+"|"+JSON.stringify(ae.value),s=dn()?.stats?.pitching?.np??-1,r=a+"|np="+s;
        let p;
        r===oo&&zl!==null?p=zl:(zl=Yl(),p=zl,oo=r);
        const g=[...ke.value],m=JSON.stringify(Me.value),y=m;
        let b;
        y===uo&&ql!==null?b=ql:(ql=Kl(),b=ql,uo=y);
        const w={
          game:t,teams:Xl(),lineup:p,...snapshotAtBatContext(),hitSprayQueue:[...l.hitSprayQueue],nextAction:e,log:g,atBatSummaries:b,playEvents:JSON.parse(JSON.stringify(f.playEvents)),playEventsComplete:earnedRunPlayEventsTrusted,runLedger:snapshotRunLedger()
        };
        lo($e.value,w),nt()||requestAnimationFrame(()=>Ii())
      }
      catch(t){
        console.error("saveState failed:",t)
      }
      
    }
    function as(){
      if(substitutionMode.value){
        J(lgText("liveGame.sub.modeBusy"),"warning");
        return
      }
      if(console.time("undoAction"),$e.value.length===0){
        J("无法撤销","warning"),console.timeEnd("undoAction");
        return
      }
      const e=$e.value.pop(),t=Wl(),a=Yl();
      Ne.value.push({
        game:t,teams:Xl(),lineup:a,...snapshotAtBatContext(),hitSprayQueue:[...l.hitSprayQueue],nextAction:e.nextAction,lastAction:e.nextAction,log:[...ke.value],atBatSummaries:Kl(),playEvents:JSON.parse(JSON.stringify(f.playEvents)),playEventsComplete:earnedRunPlayEventsTrusted,runLedger:snapshotRunLedger()
      }
      ),Ne.value.length>Fs&&Ne.value.shift();
      const s=ro(t,a,e.game,e.lineup,e.nextAction,"undo");
      xi(()=>{
        ns(e),e.hitSprayQueue&&(l.hitSprayQueue=LgPruneSentSpray([...e.hitSprayQueue],sentHitSprayRids)),Qn(s.moves,s.exits)
      }
      ),He(()=>{
        He(()=>{
          ft("away"),ft("home"),jt({
            persistCache:"immediate"
          }
          )
        }
        )
      }
      ),console.timeEnd("undoAction")
    }
    function Ff(){
      if(substitutionMode.value){
        J(lgText("liveGame.sub.modeBusy"),"warning");
        return
      }
      if(console.time("redoAction"),Ne.value.length===0){
        J("无法重做","warning"),console.timeEnd("redoAction");
        return
      }
      const e=Ne.value.pop(),t=Wl(),a=Yl();
      lo($e.value,{
        game:t,teams:Xl(),lineup:a,...snapshotAtBatContext(),hitSprayQueue:[...l.hitSprayQueue],nextAction:e.lastAction??e.nextAction,log:[...ke.value],atBatSummaries:Kl(),playEvents:JSON.parse(JSON.stringify(f.playEvents)),playEventsComplete:earnedRunPlayEventsTrusted,runLedger:snapshotRunLedger()
      }
      );
      const s=e.lastAction??e.nextAction,r=ro(t,a,e.game,e.lineup,s,"redo");
      xi(()=>{
        ns(e),e.hitSprayQueue&&(l.hitSprayQueue=LgPruneSentSpray([...e.hitSprayQueue],sentHitSprayRids)),Qn(r.moves,r.exits)
      }
      ),He(()=>{
        He(()=>{
          ft("away"),ft("home"),jt({
            persistCache:"immediate"
          }
          )
        }
        )
      }
      ),console.timeEnd("redoAction")
    }
    function Ct(e){
      const t=l.isTop?"away":"home";
      o[t].score+=e;
      const a=l.inning-1;
      o[t].innings[a]||(o[t].innings[a]=0),o[t].innings[a]+=e
    }
    function Tf(e){
      if(e<=0)return;
      const t=l.isTop?"away":"home";
      o[t].score=Math.max(0,o[t].score-e);
      const a=l.inning-1;
      o[t].innings[a]&&(o[t].innings[a]=Math.max(0,o[t].innings[a]-e))
    }
    const runLedger=createRunLedger();
    // playEvents 是否完整可信：现场快照/撤销快照恢复，或本场没有引擎数据时成立。
    // 只有可信时才允许保存前按本地半局清空后端判定；Do() 仅按统计重建时不得误删引擎判定。
    let earnedRunPlayEventsTrusted=!1;
    // final 比赛进入录入页只做赛后复核：禁止撤销/重做把结束态还原成活球态。
    let finalReviewMode=!1;
    // Do() 无快照重建时 playerStatsById 来自 /stats，已经包含赛后守备补记；保存时跳过服务端回放。
    let playerStatsIncludeFieldingAdjustments=!1;
    function beginPlayLedger(){beginPlay(runLedger)}
    function clearRunLedger(){clearRuns(runLedger)}
    // 撤销/重做快照只存 id 与判定字段，恢复时按当前名单重新绑定球员引用，
    // 避免结构化克隆整份球员对象，也保证恢复后的跑者/投手与阵容一致。
    function snapshotRunLedger(){
      return{
        boundary:runLedger.boundary,
        entries:runLedger.entries.map(t=>({
          runs:t.runs,runnerId:Number(t.runner?.id??t.runnerId)>0?Number(t.runner?.id??t.runnerId):null,batterId:Number(t.batter?.id??t.batterId)>0?Number(t.batter?.id??t.batterId):null,pitcherId:Number(t.pitcher?.id??t.pitcherId)>0?Number(t.pitcher?.id??t.pitcherId):null,responsiblePitcherId:t.responsiblePitcherId??null,origin:t.origin??null,runCause:t.runCause??null,wouldScoreWithoutError:t.wouldScoreWithoutError??null,wouldScoreWithoutMisplay:t.wouldScoreWithoutMisplay??null,overrideStatus:t.overrideStatus??null,overrideReason:t.overrideReason??null,rbiDelta:t.rbiDelta??0,rbiCredit:t.rbiCredit??null,rbiReason:t.rbiReason??null
        }))
      }
    }
    function restoreRunLedger(snapshot){
      clearRuns(runLedger);
      if(!snapshot||!Array.isArray(snapshot.entries))return;
      const players=new Map();
      for(const list of[q.value,X.value,ye.value,ae.value])for(const p of list){
        const id=Number(p?.id);
        id>0&&players.set(id,p)
      }
      for(const t of snapshot.entries){
        const pitcher=players.get(Number(t.pitcherId))??players.get(Number(t.responsiblePitcherId))??null;
        addRun(runLedger,{
          ...t,runner:players.get(Number(t.runnerId))??null,batter:players.get(Number(t.batterId))??null,pitcher
        }
        )
      }
      runLedger.boundary=Math.min(Math.max(0,Number(snapshot.boundary)||0),runLedger.entries.length)
    }
    function ls(e,t={
      
    }
    ){
      if(e<=0)return;
      const scoringCause=t.origin??"NORMAL",isBatterRun=!!t.batter&&t.runner===t.batter,reachOrigin=t.runner?.origin;
      let origin=isBatterRun?scoringCause:runOrigin(t.runner,scoringCause);
      // 失误推进但已确认「正常防守也能得分」时，来源回落 NORMAL（自责分判定口径不变）。
      if(origin==="ERROR"&&scoringCause==="ERROR"&&reachOrigin!=="ERROR"&&t.wouldScoreWithoutError===!0)origin="NORMAL";
      const pitcher=isBatterRun?t.pitcher??null:runnerPitcher(t.runner,t.pitcher);
      const metaId=isBatterRun?NaN:Number(t.runner?.responsiblePitcherId),responsiblePitcherId=Number.isInteger(metaId)&&metaId>0?metaId:Number(pitcher?.id)>0?Number(pitcher.id):null;
      const run={
      runs:e,...t,pitcher,origin,responsiblePitcherId,runCause:t.runCause??(origin==="ERROR"?"ERROR":origin==="PASSED_BALL"?"PASSED_BALL":origin==="WILD_PITCH"?"WILD_PITCH":"BATTER_ACTION"),wouldScoreWithoutError:t.wouldScoreWithoutError??null,rbiCredit:typeof t.rbiCredit==="boolean"?t.rbiCredit:Number(t.rbiDelta??0)>0,rbiReason:t.rbiReason??null
      };
      pitcher?.stats?.pitching&&(pitcher.stats.pitching.pitchR=(pitcher.stats.pitching.pitchR??0)+e),Ct(e),addRun(runLedger,run)
    }
    function runnerPitcher(runner,fallback){
      const id=Number(runner?.responsiblePitcherId);
      if(!Number.isInteger(id)||id<=0)return fallback;
      if(Number(fallback?.id)===id)return fallback;
      // 责任投手可能已被换下（现存于替补/名单）：在真实球员数组里按 id 找，
      // 不能用 unavail/lineupStarterIds 这类 id 数组（DH 池 id 为 null 时会直接抛错）
      const lists=[q.value,X.value,ye.value,ae.value];
      xe.value&&lists.push([xe.value]);
      De.value&&lists.push([De.value]);
      Array.isArray(Sn.value)&&lists.push(Sn.value);
      Array.isArray(Ue.value)&&lists.push(Ue.value);
      for(const list of lists){
        const pitcher=Array.isArray(list)?list.find(player=>Number(player?.id)===id):null;
        if(pitcher)return pitcher
      }
      return fallback
    }
    function recordHomeRunRuns(batter,pitcher){
      for(const base of [1,2,3]){
        const runner=l.runners[base];
        runner&&ls(1,{runner,batter,rbiDelta:1,pitcher,runCause:"HOME_RUN",rbiCredit:true,rbiReason:"BATTER_ACTION"})
      }
      ls(1,{runner:batter,batter,rbiDelta:1,pitcher,origin:"NORMAL",runCause:"HOME_RUN",rbiCredit:true,rbiReason:"BATTER_ACTION"})
    }
    const $f=new Set(["G","SH","FC","DP","TP"]);
    function Rf(e){
      return $f.has(e)
    }
    function xf(){
      if(l.outs<3)return;
      // 三出局只回滚「当前动作」倒入的分数，同一打席先前动作已得的分数保留。
      const voided=voidCurrentPlayRuns(runLedger);
      if(voided.length===0)return;
      let e=0;
      for(const t of voided)Tf(t.runs),e+=t.runs,t.runner?.stats?.batting&&(t.runner.stats.batting.r=Math.max(0,(t.runner.stats.batting.r??0)-t.runs)),t.batter?.stats?.batting&&t.rbiDelta&&(t.batter.stats.batting.rbi=Math.max(0,(t.batter.stats.batting.rbi??0)-t.rbiDelta)),t.pitcher?.stats?.pitching&&(t.pitcher.stats.pitching.pitchR=Math.max(0,(t.pitcher.stats.pitching.pitchR??0)-t.runs));
      e>0&&D(LgSys({kind:"third_out_note",runs:e}),void 0,{
        showInPbp:!1
      }
      )
    }
    function is(e,t){
      l.outs<3||(t?.runnerForceOut??(e?Rf(e):!1))&&xf()
    }
    function po(){
      l.runners={
        1:null,2:null,3:null
      }
      
    }
    function Ut(){
      return[1,2,3].filter(e=>l.runners[e]).length
    }
    function fo(){
      const e=l.isTop?"away":"home";
      l.batterIndex[e]=(l.batterIndex[e]+1)%(l.isTop?X.value:q.value).length,l.hasPitchThisAB=!1,l.needNextBatter=!1,l.balls=K.value,l.strikes=M.value,Zi(),pt()
    }
    function Af(){
      l.outs=0,l.halfInningOuts=[],l.balls=K.value,l.strikes=M.value,l.runners={
        1:null,2:null,3:null
      }
      ,l.hasPitchThisAB=!1,l.needNextBatter=!1,l.flow=null,l.playErrorCredited=!1,l.playWpCredited=!1,l.playPbCredited=!1,l.lastPitchWasBall=!1,l.playOut=null,l.isTop?l.isTop=!1:(l.isTop=!0,l.inning++);
      const e=be.value,t=(l.isTop?At:xt).value?.name;
      D(LgSys({kind:"inning_header",inning:l.inning,isTop:l.isTop})),D(LgSys({kind:"switch_sides",team:t,nextBatter:e?.name??"-"})),Zi(),Ka(),pt()
    }
    function Of(){
      if(l.needNextBatter){
        if(l.outs>=3){
          lt.value=!0,pt();
          return
        }
        Qr(),l.needNextBatter=!1,fo()
      }
      
    }
    function Qe(){
      $q(),l.needNextBatter=!0,Of(),cs()
    }
    // 落点队列去重：每条记录入队时带 rid，送出成功后把 rid 记进模块级
    // sentHitSprayRids，并把撤销/重做快照与还原出来的 queue 里的同一笔剔除。否则「送出后
    // 撤销（或重进现场还原快照）」会把已入库的记录整批放回队列，下一次 co() 再送一遍——
    // 库里就多出一模一样的落点行。无 rid 的历史记录（部署前写入的快照）一律保留，
    // 交由数据清理处理。
    function pruneSentSpraySnapshots(){
      if(sentHitSprayRids.size===0)return;
      for(const stack of[$e.value,Ne.value])for(const entry of stack){
        if(!Array.isArray(entry?.hitSprayQueue))continue;
        const kept=LgPruneSentSpray(entry.hitSprayQueue,sentHitSprayRids);
        kept.length!==entry.hitSprayQueue.length&&(entry.hitSprayQueue=kept)
      }
    }
    async function co(){
      l.hitSprayQueue=LgPruneSentSpray(l.hitSprayQueue,sentHitSprayRids);
      if(l.hitSprayQueue.length===0)return;
      const batch=[...l.hitSprayQueue];
      l.hitSprayQueue=[];
      try{
        await Xo.saveBatch(batch.map(LgSprayPayload));
        for(const record of batch)record?.rid&&sentHitSprayRids.add(record.rid);
        // 发送期间可能发生撤销：已送出记录被放回 live queue，成功后同样要剔除
        l.hitSprayQueue=LgPruneSentSpray(l.hitSprayQueue,sentHitSprayRids);
        pruneSentSpraySnapshots(),console.log(`[HitSpray] 成功发送 ${batch.length} 条落点记录`)
      }
      catch(e){
        console.error("[HitSpray] 发送落点记录失败:",e),Fe.error("落点数据保存失败，请检查网络连接"),l.hitSprayQueue=LgRestoreFailedSpray(batch,l.hitSprayQueue)
      }
      
    }
    async function Lf(){
      if(!l.needNextBatter){
        lt.value=!1;
        return
      }
      const e=ve.value!=="THIRD_OUT";
      Qr(),e&&fo(),l.needNextBatter=!1,await co(),Qa(!0),lt.value=!1,await autoSaveHalfInning()
    }
    function mo(){
      lt.value=!1,l.needNextBatter&&l.outs>=3&&J("已取消攻守交换；可补记事件后点「确认半局结束 / 攻守交换」","info")
    }
    function Ef(){
      Ol.value&&(lt.value=!0,pt())
    }
    async function forceHalf(){
      if(substitutionMode.value){
        J(lgText("liveGame.sub.modeBusy"),"warning");
        return
      }
      if(l.isGameEnd){
        J(lgText("liveGame.sub.gameEnded"),"warning");
        return
      }
      if(l.flow&&!settleChainIfReady()){
        warnFlowBusy(l.flow);
        return
      }
      if(kt.value!=null||qe.value){
        J(lgText("liveGame.forceHalf.blockedScore"),"warning");
        return
      }
      if(l.needNextBatter&&l.outs>=3){
        J(lgText("liveGame.forceHalf.blockedThreeOuts"),"warning");
        return
      }
      try{
        await LgConfirm(lgText("liveGame.forceHalf.confirmMessage"),lgText("liveGame.forceHalf.confirmTitle"),{
          confirmButtonText:lgText("liveGame.forceHalf.confirmOk"),cancelButtonText:lgText("liveGame.common.cancel"),type:"warning",draggable:!0
        }
        )
      }
      catch{
        return
      }
      de("强制换局"),lt.value=!1,pt(),l.needNextBatter=!1,ve.value=null,i.value=null,D(LgSys({kind:"force_half"})),
      // 强制换局＝这个半局到此定案（没有第三出局，但之后再也不会往里记）。局中的逐打席推送
      // 都是预览、不落库，所以收尾必须在这里补一次定案推送，写法照抄保存链（flush 补不到台账
      // 就绝对重建当前半局）。少了它，这半局在库里零判定而记分栏已有分，之后每个半局的定案
      // 推送都会因为「重建数 < 官方总分」被永久顶回 409。必须在 Qa(!0) 翻局之前呼叫。
      // 重进场次（本地逐棒记录不完整，engineManaged）时 resync 依旧 return null，这半局仍不定案：#712。
      flushPendingRunsToPlayEvent()||resyncEarnedRunHalfInningForSave(),clearRunLedger(),Qa(!0),J(lgText("liveGame.forceHalf.done"),"info"),await autoSaveHalfInning()
    }
    function Qa(e){
      l.isGameEnd||e&&(l.inning>=yn&&!l.isTop&&o.home.score===o.away.score&&D(LgSys({kind:"extend_inning"})),Af())
    }
    function forcePlanAnimation(plan){
      const moves=plan.moves.map(item=>({
        playerId:We(item.runner),from:item.from,to:item.to
      }
      ));
      for(const home of plan.homeRunners)moves.push({
        playerId:We(home.runner),from:home.from,to:4
      }
      );
      if(be.value&&plan.batterTo>=1)moves.push({
        playerId:We(be.value),from:0,to:plan.batterTo
      }
      );
      return moves
    }
    function forcedHomeOutLabel(outcome){
      return outcome==="out_force"?"封杀出局 (FO)":outcome==="out_tag"?"触杀出局 (TO)":outcome==="out_int"?"妨碍守备出局 (Int.)":"本垒出局 (Out)"
    }
    function forcePlanText(plan,outcomes=[]){
      const parts=[];
      plan.homeRunners.forEach((home,index)=>{
        const outcome=outcomes[index]??"safe",name=Ru(home.from,home.runner);
        parts.push(outcome==="safe"?`${name} 回本垒得分`:`${name} ${forcedHomeOutLabel(outcome)}`)
      }
      );
      for(const move of plan.moves)parts.push(Bs(move.from,move.runner,Ve(move.to)));
      return parts.length?parts.join("，"):null
    }
    function applyForcePlanMoves(plan,ctx={}){
      l.runners[1]=plan.finalBases[1]??null,l.runners[2]=plan.finalBases[2]??null,l.runners[3]=plan.finalBases[3]??null;
      const batter=ctx.batter??be.value;
      if(plan.batterTo>=1&&plan.batterTo<=3&&batter){
        const pitcher=ctx.pitcher??Se.value;
        batter.origin=ctx.origin??(ctx.runCause==="ERROR"?"ERROR":"NORMAL"),batter.responsiblePitcherId=Number(pitcher?.id)>0?Number(pitcher.id):null;
      }
      if(ctx.logMoves!==!1)for(const move of plan.moves)D(LgAdvance({
        reasonCn:ctx.reasonCn??"强迫进垒推进",runner:move.runner,from:move.from,to:move.to
      }
      ))
    }
    function recordForcedHomeRun(runner,ctx={}){
      const batter=ctx.batter??be.value,pitcher=ctx.pitcher??Se.value,runCause=ctx.runCause??"BATTER_ACTION",wouldScoreWithoutError=ctx.wouldScoreWithoutError??null;
      ue(runner),batter&&ue(batter);
      const rbi=decideRbiForRun({runCause,wouldScoreWithoutError,manualRbi:ctx.manualRbi}),origin=ctx.origin??(runCause==="ERROR"?"ERROR":"NORMAL"),rbiReason=ctx.rbiReason??(rbi?(runCause==="ERROR"?"NORMAL_DEFENSE_RUN":"BATTER_ACTION"):runCause==="ERROR"?"ERROR_CAUSED_RUN":"NO_RBI_RULE");
      ls(1,{runner,batter,rbiDelta:rbi?1:0,pitcher,origin,wouldScoreWithoutError,rbiCredit:rbi,rbiReason}),rbi&&batter?.stats?.batting&&(batter.stats.batting.rbi=(batter.stats.batting.rbi??0)+1),runner.stats.batting.r=(runner.stats.batting.r??0)+1,D(LgAdvance({
        reasonCn:ctx.reasonCn??LgRunCauseLabel(runCause,"score"),runner,from:ctx.fromBase??3,to:4,rbiNote:rbi&&batter?`${batter.name??"打者"}：1打点`:void 0
      }
      ))
    }
    function applyForcedHomeOutcomes(plan,outcomes=[],ctx={}){
      plan.homeRunners.forEach((home,index)=>{
        const outcome=outcomes[index]??"safe",runner=home.runner;
        if(outcome==="safe"){
          recordForcedHomeRun(runner,{
            ...ctx,fromBase:home.from
          }
          );
          return
        }
        const label=forcedHomeOutLabel(outcome);
        Bt(Gt(runner,label)),D(LgOut({
          reasonCn:`${ctx.reasonCn??"本垒"} · ${label}`,runner,from:home.from,to:4,chain:[],outsCum:0,total:l.outs
        }
        ))
      }
      ),l.outs>3&&(l.outs=3)
    }
    function startForceQueue(plan,onApply){
      if(!plan?.homeRunners?.length)return!1;
      l.forceHomeRunnerId=plan.homeRunners[0].runner.id??plan.homeRunners[0].runner.name??null,at.value=plan.homeRunners.map(home=>({
        runner:home.runner,fromBase:home.from,outcome:"safe",allowViolation:!1,hasBehindOccupied:!0
      }
      )),St.value=0,kt.value={
        kind:"force",plan,onApply
      }
      ,cn.value=plan.finalBases,qe.value=!1,Cl.value=!1,Aa.value=null;
      const moves=forcePlanAnimation(plan);
      return fn.value=moves.length>0,moves.length>0&&Ge(moves),ir(moves),!0
    }
    async function askErrorRunRbiDecision(runner){
      const answer=await LgPick([
        {key:"yes",label:"是：正常防守下仍會得分（記 1 RBI）"},
        {key:"no",label:"否：得分是失誤造成（不記 RBI）"}
      ],"失誤得分 RBI 判定",`${logPlayerName(runner)} 因失誤相關事件得分。依一般記分原則，正常防守下仍會得分嗎？`);
      if(answer==null)return null;
      const wouldScoreWithoutError=answer==="yes";
      return {creditRbi:wouldScoreWithoutError,runCause:"ERROR",wouldScoreWithoutError,rbiReason:wouldScoreWithoutError?"NORMAL_DEFENSE_RUN":"ERROR_CAUSED_RUN"};
    }
    async function decideForcedErrorRbi(plan,outcomes){
      const safeHome=plan.homeRunners.find((home,index)=>outcomes[index]==="safe");
      if(!safeHome)return{wouldScoreWithoutError:null};
      const decision=await askErrorRunRbiDecision(safeHome.runner);
      return decision==null?null:{wouldScoreWithoutError:decision.wouldScoreWithoutError}
    }
    function ss(){
      const e=be.value;
      ue(e);
      const t={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      };
      cu([],{
        runners:l.runners,batter:e,pitcher:Se.value,addScore:Ct,recordRun:ls,handleOut:Bt,ensureBatting:a=>ue(a),addLog:D
      }
      ),Ge(di(t,e))
    }
    function Zl(e,t){
      const a=be.value;
      if(!a)return;
      ue(a);
      const s={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      };
      // 捕手妨碍上垒（extra:CI）按 INTERFERENCE 记来源，迫使进垒的得分同样非自责。
      const reachedOrigin=t?.tagFirstBaseRunnerFromCatcherInterference?"INTERFERENCE":"NORMAL";
      de(`保送上垒-进${e}垒`),beginPlayLedger(),a.origin=reachedOrigin,a.responsiblePitcherId=Number(Se.value?.id)>0?Number(Se.value.id):null;
      const r=e===1?"一垒":e===2?"二垒":"三垒",p=`${a.name}: 保送上垒，进到${r} (Put On Base)`;
      D(p),Je("OTHER",p);
      if(e===1){
        const plan=resolveBatterForceAdvance({batterBase:1,runners:l.runners,batter:a}),runCause=reachedOrigin==="INTERFERENCE"?"INTERFERENCE":"BATTER_ACTION",reasonCn=reachedOrigin==="INTERFERENCE"?"捕手妨碍推进":"保送上垒推进";
        applyForcePlanMoves(plan,{
          runCause,reasonCn,batter:a,pitcher:Se.value,origin:reachedOrigin
        }
        );
        const finish=()=>{
          l.balls=0,l.strikes=0,t?.tagFirstBaseRunnerFromCatcherInterference&&(a.stats.batting.io=(a.stats.batting.io??0)+1,Se.value?.stats?.pitching&&(Se.value.stats.pitching.pitchIo=(Se.value.stats.pitching.pitchIo??0)+1),l.runnerDragCiRunnerId=a.id??a.name??null),Qe()
        };
        if(startForceQueue(plan,outcomes=>{
          applyForcedHomeOutcomes(plan,outcomes,{
            runCause,reasonCn,batter:a,pitcher:Se.value,origin:reachedOrigin,manualRbi:!1
          }
          ),finish()
        }
        ))return;
        fn.value||Ge(forcePlanAnimation(plan)),finish();
        return
      }
      for(let g=0;
      g<e;
      g++)ti({
        origin:reachedOrigin
      }
      ),g===0&&(l.runners[1]=a);
      l.balls=0,l.strikes=0,Ge(di(s,a)),Qe()
    }
    function ei(){
      const e=l.runners[1],t=l.runners[2],a=l.runners[3];
      if(!e&&!t&&!a)return null;
      if(e&&t&&a)return`三垒跑者 ${logPlayerName(a)} 满垒挤回本垒得一分`;
      const s=[];
      return e&&s.push(bn(1,logPlayerName(e),2)),e&&t&&s.push(bn(2,logPlayerName(t),3)),a&&!e&&!t?`三垒跑者 ${logPlayerName(a)} 留在三垒（保送不构成强制进垒）`:s.length?s.join("，"):null
    }
    function ca(){
      const e=[],t=l.runners[1],a=l.runners[2],s=l.runners[3];
      return t&&e.push(bn(1,logPlayerName(t),2)),a&&e.push(bn(2,logPlayerName(a),3)),s&&e.push(bn(3,logPlayerName(s),4)),e.length?e.join("，"):null
    }
    function Gt(e,t){
      if(!e)return t;
      const a=e.number!=null&&String(e.number).trim()!==""&&String(e.number)!=="-"?` #${e.number}`:"";
      return`${e.name??"球员"}${a} | ${t}`
    }
    // P3 · #226：每出局累进——投手 pitching.ip（原口径）+ 守备全员 fielding.ip；DH 制下 Hn 内投手为展示副本，故对活体显式补记并按 stats 引用去重
    function Ipy(){
      const addIp=(o,key)=>{if(!o?.stats?.[key])return;o.stats[key].ip=LgAddOutToInnings(o.stats[key].ip)};
      const fieldingPositions=new Set(dd(N.value)),activeFielders=LgActiveFielders(Hn.value,fieldingPositions,Nn);
      addIp(Se.value,"pitching");
      addIp(Se.value,"fielding");
      accrueActiveFieldingOuts(Se.value,activeFielders);
      for(const m of LgActiveFielders(Hn.value,fieldingPositions,Nn))if(m.stats!==Se.value?.stats)addIp(m,"fielding")
    }
    // 守备局数对账（#388）：野手 IP 不可能超过该队已完成守备出局数。
    // 撤销/重开流程中断时曾出现「比赛状态已回退、野手 IP/PO 未回退」的混合快照；
    // 在每次写撤销快照、保存、快照落库和恢复现场前统一把整队溢出扣回，避免脏值继续扩散。
    function reconcileFieldingInningsForLiveState(reason){
      if(!fieldingIpReconcileEnabled)return[];
      try{
        const fieldingPositions=new Set(dd(N.value));
        const results=[];
        for(const side of["away","home"]){
          const ctx=Ee(side),lineup=ctx.lineup.value,pitcherId=ctx.fpId.value;
          // 保存 payload 含替补与 DH 制投手行，对账同样覆盖，避免场外球员的 byPos 把多记局数带回
          const extraPlayers=[...(ctx.bench.value??[]),...(ctx.fpRow.value?[ctx.fpRow.value]:[])];
          const result=LgReconcileFieldingInnings({
            side,gameState:l,lineup,pitcherId,extraPlayers,validPositions:fieldingPositions
          });
          if(result.changed.length){
            results.push({side,...result});
            console.warn("[LiveGame] 守备局数对账",reason,side,`overflow=${result.overflow}`,result.changed)
          }
        }
        return results;
      }
      catch(error){
        console.warn("[LiveGame] 守备局数对账失败",reason,error);
        return[]
      }
    }
    function paceGoFo(e,t){
      const a=t?.stats?.pitching;
      if(!a)return;
      if(e==="G")a.go=(a.go??0)+1;
      else if(e==="F"||e==="L")a.fo=(a.fo??0)+1
    }
    function paceCatcherStat(e){
      const t=Vt("C");
      if(!t?.stats?.fielding)return;
      t.stats.fielding[e]=(t.stats.fielding[e]??0)+1,accrueFieldingPlay(t.stats.fielding,"C",{[e]:1})
    }
    function creditFieldingError(player){
      if(!player?.stats?.fielding)return!1;
      const target=resolveFieldingCreditTarget(player.position,player,Se.value);
      if(!target?.stats?.fielding)return!1;
      return target.stats.fielding.e=(target.stats.fielding.e??0)+1,accrueFieldingPlay(target.stats.fielding,player.position,{e:1}),l.playErrorCredited=!0,!0
    }
    function errorCreditNames(fielders){
      const list=Array.isArray(fielders)?fielders:[];
      return list.map(pos=>{
        const player=Vt(pos);
        const label=isEnglishUi.value?LgPosEn(pos):(ya[pos]??It[pos]??pos);
        return player?`${label} ${logPlayerName(player)}`:label
      }
      ).join(isEnglishUi.value?", ":"、")
    }
    function errorCreditNote(fielders){
      const names=errorCreditNames(fielders);
      if(!names)return"";
      const multiple=Array.isArray(fielders)&&fielders.length>1;
      return LgErrNote(names,multiple)
    }
    // #699：出局账本（halfInningOuts/日志）照常记录，但守备局数只按本半局剩余出局累计，避免 2 出局双杀多记 1 局
    function Bt(e,t){
      const allowed=LgOutsRemaining(l.outs);
      l.halfInningOuts.push((e??"出局").trim()),l.outs=Math.min(3,l.outs+1),allowed>0?Ipy():t?.suppressOutLimitWarning||J("本半局已达三出局，本次出局未计入守备局数（请先确认半局结束/攻守交换）","warning"),D(jr(e??"出局"),void 0,{
        showInPbp:t?.pbp!==!1
      }
      )
    }
    function os(e,t,a,s){
      const allowed=LgCreditOutsWithinLimit(e,l.outs),options={...s,suppressOutLimitWarning:!0};
      for(let r=0;
      r<e;
      r++)Bt(r===0?t:a??t,options);
      l.outs=Math.min(3,l.outs),allowed<e&&J(`本半局已达三出局，${e-allowed} 个多余出局未计入守备局数（请先确认半局结束/攻守交换）`,"warning")
    }
    function Dn(e){
      for(const r of LgSingleOutStats(e)){
        const p=resolveFieldingCreditTarget(r.pos,Hn.value.find(a=>a.position===r.pos),Se.value);
        if(!p?.stats?.fielding)continue;
        p.stats.fielding.po=(p.stats.fielding.po??0)+r.po;
        p.stats.fielding.a=(p.stats.fielding.a??0)+r.a,accrueFieldingPlay(p.stats.fielding,r.pos,{po:r.po,a:r.a})
      }
    }
    // 失误传球链（#695）：链上除链尾外记 A，失误责任者不计 A；链尾非失误者时记 PO
    function creditErrorChain(errorFielders,chain,pitcher=Se.value){
      for(const pos of computeErrorChainAssists(errorFielders,chain)){
        const fielder=resolveFieldingCreditTarget(pos,Vt(pos),pitcher);
        fielder?.stats?.fielding&&(fielder.stats.fielding.a=(fielder.stats.fielding.a??0)+1,accrueFieldingPlay(fielder.stats.fielding,pos,{a:1}))
      }
      const putout=computeErrorChainPutout(errorFielders,chain);
      if(putout){
        const fielder=resolveFieldingCreditTarget(putout,Vt(putout),pitcher);
        fielder?.stats?.fielding&&(fielder.stats.fielding.po=(fielder.stats.fielding.po??0)+1,accrueFieldingPlay(fielder.stats.fielding,putout,{po:1}))
      }
    }
    function canSecondPlayOut(firstKind,kind){
      if(firstKind==="strikeout")return kind==="steal";
      if(firstKind==="batterCatch")return kind==="tag"||kind==="force";
      if(firstKind==="batterContact")return kind==="tag";
      if(firstKind==="pickoff"||firstKind==="steal")return kind==="tag";
      return!1
    }
    function recordPlayOut(positions,kind="other"){
      let ctx=l.playOut;
      ctx&&ctx.outs===1&&!canSecondPlayOut(ctx.firstKind,kind)&&(ctx=null,l.playOut=null);
      ctx=ctx??(l.playOut={
        outs:0,fielders:[],credited:!1,firstKind:kind
      }
      );
      ctx.outs+=1;
      for(const pos of LgDpParticipants(positions))ctx.fielders.includes(pos)||ctx.fielders.push(pos);
      ctx.outs>=2&&!ctx.credited&&(creditDoublePlayFielders(ctx.fielders),ctx.credited=!0)
    }
    function creditDoublePlayFielders(positions){
      for(const r of LgDpParticipants(positions)){
        const p=resolveFieldingCreditTarget(r,Hn.value.find(a=>a.position===r),Se.value);
        if(!p?.stats?.fielding)continue;
        p.stats.fielding.dp=(p.stats.fielding.dp??0)+1,accrueFieldingPlay(p.stats.fielding,r,{dp:1})
      }
    }
    function applyChainFieldingStats(type,fielders){
      const s=LgChainStats(type,fielders);
      if(!s){
        Dn(fielders);
        return
      }
      for(const r of s){
        const p=resolveFieldingCreditTarget(r.pos,Hn.value.find(a=>a.position===r.pos),Se.value);
        if(!p?.stats?.fielding)continue;
        p.stats.fielding.po=(p.stats.fielding.po??0)+r.po;
        p.stats.fielding.a=(p.stats.fielding.a??0)+r.a;accrueFieldingPlay(p.stats.fielding,r.pos,{po:r.po,a:r.a})
      }
      type==="DP"&&creditDoublePlayFielders(s.map(r=>r.pos))
    }
    // #483：三振守备记账（caught=普通/擦棒被捕三振捕手 PO）；dropped 分支保留给旧快照兼容，
    // #696 后漏接三振「在一垒出局」改走实际传球链 Dn（末位 PO、前位 A），不再按捕手固定口径特判。
    function creditStrikeoutFielding(kind,fielderCode){
      const credit=strikeoutFieldingCredit(kind,fielderCode),catcher=resolveFieldingCreditTarget("C",Vt("C"),Se.value);
      if(credit.catcherPo&&catcher?.stats?.fielding)catcher.stats.fielding.po=(catcher.stats.fielding.po??0)+credit.catcherPo,accrueFieldingPlay(catcher.stats.fielding,"C",{po:credit.catcherPo});
      if(credit.catcherA&&catcher?.stats?.fielding)catcher.stats.fielding.a=(catcher.stats.fielding.a??0)+credit.catcherA,accrueFieldingPlay(catcher.stats.fielding,"C",{a:credit.catcherA});
      if(credit.fielderPo&&fielderCode){
        const f=resolveFieldingCreditTarget(fielderCode,Vt(String(fielderCode).trim().toUpperCase()),Se.value);
        f?.stats?.fielding&&(f.stats.fielding.po=(f.stats.fielding.po??0)+credit.fielderPo,accrueFieldingPlay(f.stats.fielding,fielderCode,{po:credit.fielderPo}))
      }
    }
    function Vt(e){
      return Hn.value.find(t=>t.position===e)
    }
    function Un2(e,t){
      const g=t.map(V=>{
        const Q=Vt(V);
        return Q?`${ya[V]??V} ${logPlayerName(Q)}`:`${ya[V]??V}`
      }
      );
      return Un(e,t,g)
    }
    function Nf(e){
      return Hn.value.find(t=>!String(t.position??"").trim())??null
    }
    function Wt(e,{logKind,deferWalk,tail}={}){
      l.playOut=null;
      if(l.flow?.type==="K_CHOOSE"||l.needNextBatter){
        J("请先完成当前打席（选择三振类型；若为三出局，请先确认半局结束/攻守交换）","warning");
        return
      }
      if((e==="S"||e==="SM")&&l.strikes>=3){
        J("好球数已达上限(3)","warning");
        return
      }
      issue762StartIfIdle();
      de(e==="B"?"坏球":e==="S"?"好球":e==="SM"?"挥空":e==="F"?"界外":"触身"),l.hasPitchThisAB=!0;
      const t=dn();
      Ea(),l.lastPitchWasBall=e==="B";
      const a=t?.name??"投手";
      if(e==="B"){
        if(l.balls++,l.balls>=4){
          logKind&&D(LgPitch({who:a,kind:logKind,count:_n(l.balls,l.strikes)}),tail);
          if(deferWalk)return;
          return D(LgPitch({who:a,kind:"walk"})),bt("BB",[]);
        }
        D(LgPitch({who:a,kind:logKind??"ball",count:_n(l.balls,l.strikes)}),tail)
      }
      else if(e==="S"){
        if(l.strikes++,l.strikes>=3){
          D(LgPitch({who:a,kind:"strikeout_called",count:_n(l.balls,l.strikes)})),l.flow={
            type:"K_CHOOSE"
          }
          ,J("第三好球：请选择三振类型","info");
          return
        }
        D(LgPitch({who:a,kind:"strike_called",count:_n(l.balls,l.strikes)}))
      }
      else if(e==="SM"){
        l.strikes++;
        const s=be.value?.name??"击球员";
        if(l.strikes>=3){
          D(LgPitch({who:s,kind:"strikeout_swing",count:_n(l.balls,l.strikes)})),l.flow={
            type:"K_CHOOSE"
          }
          ,J("第三好球：请选择三振类型","info");
          return
        }
        D(LgPitch({who:s,kind:"strike_swing",count:_n(l.balls,l.strikes)}))
      }
      else if(e==="F"){
        if(N.value==="SOFTBALL"&&l.strikes>=2){
          l.strikes++,D(LgPitch({who:be.value?.name??"击球员",kind:"foul_k",count:_n(l.balls,l.strikes)})),l.flow={
            type:"K_CHOOSE"
          }
          ,J("第三好球（界外球）：请选择三振类型","info");
          return
        }
        l.strikes<2&&l.strikes++,D(LgPitch({who:be.value?.name??"击球员",kind:"foul",count:_n(l.balls,l.strikes)}))
      }
      else if(e==="HBP")return D(LgPitch({who:a,kind:"hit_by_pitch"})),bt("HBP",[])
    }
    function Hf(){
      l.playOut=null;
      if(l.flow?.type==="K_CHOOSE"||l.needNextBatter){
        J("请先完成当前打席（选择三振类型；若为三出局，请先确认半局结束/攻守交换）","warning");
        return
      }
      issue762StartIfIdle(),de("故意四坏保送"),l.hasPitchThisAB=!0,l.playErrorCredited=!1,l.playWpCredited=!1,l.playPbCredited=!1,l.lastPitchWasBall=!1;
      const e=be.value;
      if(!e)return;
      const t=Se.value,a=ei();
      ss(),e.stats.batting.bb=(e.stats.batting.bb??0)+1,e.stats.batting.ibb=(e.stats.batting.ibb??0)+1,t?.stats?.pitching&&(t.stats.pitching.pitchBbHp=(t.stats.pitching.pitchBbHp??0)+1,t.stats.pitching.pitchBb=(t.stats.pitching.pitchBb??0)+1,t.stats.pitching.pitchIbb=(t.stats.pitching.pitchIbb??0)+1),l.balls=0,l.strikes=0;
      let s=`${e.name}: 故意四坏保送 (IBB)`;
      D(s,a??void 0),a&&(s=`${s} · ${a}`),Je("IBB",s),Qe()
    }
    // #698：同一打席 K 只记一次；K_CHOOSE/第三好球与漏接三振（DK3）出局等路径共用此入口。
    // abSeq 取「已完成打席数」：全文件仅 Qr() 会 push atBatSummaries，同一打席内恒定，下一打席自然换 key。
    function creditBatterStrikeout(player, looking, pitcher){
      return applyStrikeoutCredit({
        guard:strikeoutCreditGuard,
        inning:l.inning,
        isTop:l.isTop,
        batterId:player?.id,
        abSeq:Me.value.length,
        player,
        looking,
        pitcher
      })
    }
    function vo(e){
      if(l.flow?.type!=="K_CHOOSE")return;
      de("三振"),l.flow=null,gt();
      const t=be.value,a=Se.value,s=e==="swing",r=s?"挥空三振 (K)":"目送三振 (ꓘ)";
      l.outs++,Ipy(),creditBatterStrikeout(t,e!=="swing",a),creditStrikeoutFielding("caught"),recordPlayOut([],"strikeout");
      const p=Rt(`${t.name}: ${r}`);
      Je(s?"K_SWING":"K_LOOKING",p),l.balls=0,l.strikes=0,Qe()
    }
    function Df(){
      if(l.flow?.type!=="K_CHOOSE")return;
      de("界外三振"),l.flow=null,gt();
      const e=be.value,t=Se.value;
      l.outs++,Ipy(),creditBatterStrikeout(e,false,t),creditStrikeoutFielding("caught"),recordPlayOut([],"strikeout"),Je("K_SWING",Rt(`${e.name}: 界外三振 (K)`)),l.balls=0,l.strikes=0,Qe()
    }
    function go(){
      const e=l.flow?.type==="K_CHOOSE";
      if(!e&&(l.needNextBatter||l.isGameEnd)){
        J("请先完成当前打席（选择三振类型；若为三出局，请先确认半局结束/攻守交换）","warning");
        return
      }
      if(!e&&l.strikes!==2){
        J("擦棒被捕仅在两好球或第三好球裁定时记录","warning");
        return
      }
      de(e?"擦棒被捕三振":"界外指尖接杀三振"),l.flow=null,gt();
      const t=be.value;
      if(!t)return;
      const a=Se.value;
      e||(l.hasPitchThisAB=!0,Ea()),l.outs++,Ipy(),creditBatterStrikeout(t,false,a),creditStrikeoutFielding("caught"),recordPlayOut([],"strikeout"),Je("K_SWING",Rt(`${t.name}: 擦棒被捕 (K)`)),l.balls=0,l.strikes=0,Qe()
    }
    function Mf(){
      l.flow?.type==="K_CHOOSE"&&(wt(),Ha.value=["root","dropped_3rd"],aa.value=!0)
    }
    function Uf(){
      substitutionMode.value?J(lgText("liveGame.sub.modeBusy"),"warning"):l.isGameEnd||(de("教练暂停"),D(LgCoach((l.isTop?At:xt).value?.name)),gt())
    }
    function Xt(e){
      if(e==="WP"&&(l.playWpCredited||l.playPbCredited)){
        J("本 play 已记暴投/捕逸，同一 play 内请用跑者进垒的「同一play内失误推进」","warning");
        return
      }
      if(["OBST","SB","CS","PK","ADVANCE_FE"].includes(e)&&Ut()===0){
        J("垒上无跑垒员","warning");
        return
      }
      if(["WP","INT","OBST"].includes(e)&&!l.hasPitchThisAB){
        J("请先记录至少一次投球","warning");
        return
      }
      if(e==="WP"&&!l.lastPitchWasBall){
        J("暴投只能在坏球后记录","warning");
        return
      }
      (e==="BK"||e==="WP")&&l.flow?.type!=="K_CHOOSE"&&(l.flow=null);
      if(de(e==="SB"?"盗垒":e==="CS"?"盗垒死":e==="PK"?"投手牵制":e==="ADVANCE"?"进垒":e==="ADVANCE_FE"?"暴传失误推进":e==="BK"?(N.value==="SOFTBALL"||Ut()===0?"不合法投球":"投手犯规"):e==="WP"?"暴投":e==="INT"?"妨碍守备":"妨碍跑垒"),e==="OBST"){
        l.flow={
          type:"OBST",selectRunner:!0
        };
        return
      }
      if(e==="INT"){
        l.flow={
          type:"INT",selectRunner:!1
        };
        return
      }
      if(e==="SB"||e==="CS"){
        l.flow={
          type:e,steps:[],selectRunner:!0
        };
        return
      }
      if(e==="PK"){
        l.flow={
          type:"PK",selectRunner:!0
        };
        return
      }
      if(e==="ADVANCE"){
        l.flow={
          type:"ADVANCE",selectRunner:!0
        };
        return
      }
      if(e==="ADVANCE_FE"){
        l.flow={
          type:"ADVANCE_FE",selectRunner:!0,advanceFeStep:"pick_runner"
        };
        return
      }
      const t=Se.value,a=t?.name??"投手";
      if(e==="BK"){
        // 棒球 OBR：有跑者 Balk（推进、不记坏球、记 BK）；无跑者 Illegal Pitch（记坏球、不记 BK）。
        // 垒球 WBSC：始终 Illegal Pitch（记坏球；有跑者时同时各进一垒；不记 BK）。
        const action=LgBalkAction({sport:N.value,runnersOnBase:Ut()>0});
        if(action.countPitcherBalk){
          // 投手犯规不记打者 RBI；ai 不传 resultCode，避免污染当前打席结果。
          t?.stats?.pitching&&(t.stats.pitching.bk=(t.stats.pitching.bk??0)+1);
          D(LgPitch({who:a,kind:action.logKind}),ca()??void 0);
          ai({runCause:"BALK"})
        }
        else if(action.advanceRunners){
          // 垒球有跑者：先记坏球（Wt 负责球数/NP/第四坏球延迟保送），再推进全部跑者；
          // 第四坏球先推进再保送，此时一垒已空，bt("BB") 不会重复推进。
          const ballsBefore=l.balls;
          Wt("B",{logKind:action.logKind,deferWalk:!0,tail:ca()});
          if(l.balls===ballsBefore)return; // Wt 被守卫拦截时不推进
          ai({runCause:"ILLEGAL_PITCH"});
          if(l.balls>=4)return bt("BB",[]);
        }
        else {
          Wt("B",{logKind:action.logKind});
          if(l.flow?.type==="K_CHOOSE")return; // Wt 被 K_CHOOSE 守卫拦截时保留流程图
        }
        l.flow=null
      }
      else if(e==="WP"){
        const s=ca();
        D(LgPitch({who:a,kind:"wild_pitch"}),s??void 0),Je("WP",`${a}: 暴投 (WP)`),t?.stats?.pitching&&(t.stats.pitching.wp=(t.stats.pitching.wp??0)+1),l.playPbCredited=!1,l.playWpCredited=!0,l.flow=null
      }
    }
    function ti(e){
      const t=Se.value;
      if(l.runners[3]){
        const a=l.runners[3];
        ue(a),a.stats.batting.r=(a.stats.batting.r??0)+1;
        const s=!!(e?.creditRbiToBatter&&e.batter);
        ls(1,{
          runner:a,batter:s?e.batter:void 0,rbiDelta:s?1:0,pitcher:t??void 0,origin:e?.origin,runCause:e?.runCause??(e?.origin==="ERROR"?"ERROR":e?.origin==="PASSED_BALL"?"PASSED_BALL":e?.origin==="WILD_PITCH"?"WILD_PITCH":"BATTER_ACTION"),wouldScoreWithoutError:e?.wouldScoreWithoutError??null,rbiCredit:s,rbiReason:e?.rbiReason??(s?"BATTER_ACTION":e?.runCause==="ERROR"?"ERROR_CAUSED_RUN":"NO_RBI_RULE")
        }
        ),s&&e.batter?.stats?.batting&&(e.batter.stats.batting.rbi=(e.batter.stats.batting.rbi??0)+1),l.runners[3]=null
      }
      l.runners[2]&&(l.runners[3]=l.runners[2],l.runners[2]=null),l.runners[1]&&(l.runners[2]=l.runners[1],l.runners[1]=null)
    }
    function ni(e,t=0){
      if(l.runners[2]&&(l.runners[3]=l.runners[2],l.runners[2]=null),l.runners[1]&&(l.runners[2]=l.runners[1],l.runners[1]=null),l.runners[1]=e,e&&(e.origin="NORMAL",e.responsiblePitcherId=Number(Se.value?.id)>0?Number(Se.value.id):null),t>0)for(let a=0;
      a<t;
      a++){
        const s=1+a;
        l.runners[s]&&(l.runners[s]=null)
      }
      
    }
    function ai(event){
      const moves=Rs(l.runners);
      ti(event??{}),Ge(moves),event?.resultCode&&Je(event.resultCode,event.resultText)
    }
    function _o(){
      return l.isGameEnd?!1:l.needNextBatter?(J("请先确认半局结束（三出局后的攻守交换）后再记隐含投球","warning"),!1):(l.hasPitchThisAB||(de("隐含投球（击出或守备）"),l.hasPitchThisAB=!0,Ea(),D(LgSys({kind:"np_backfill",who:dn()?.name??"投手"}),void 0,{
        showInPbp:!1
      }
      )),!0)
    }
    function Gf(){
      if(l.flow){
        if(!settleChainIfReady())warnFlowBusy(l.flow);
        return !1
      }
      return l.isGameEnd?!1:l.needNextBatter?(J("请先确认半局结束（三出局后的攻守交换）后再记录击出","warning"),!1):(de("界内击出投球"),Ea(),l.hasPitchThisAB=!0,!0)
    }
    function rt(e){
      Yt("",e)
    }
    function Yt(e,t){
      if(t==="DP"&&!LgCanStartDoublePlay(l.runners)){
        J("一垒无人，无法形成双杀（仅二垒/三垒有人按单独出局记录）","warning");
        return
      }
      if(t==="TP"&&!LgCanStartTriplePlay(l.runners)){
        J("一、二垒都需有人，无法形成三杀","warning");
        return
      }
      ko(e,t)
    }
    function li(e){
      Yt(e,zv(e))
    }
    function us(e){
      return e==="G"||e==="SH"||e==="FC"?2:e==="DP"?2:e==="TP"?4:1
    }
    const ho=new Set(["G","F","L","TAG","SF","SH","DP","TP","FC"]);
    function yo(e){
      e=normalizeErrorFlow(e);
      if(!e)return;
      if(e.type==="E"){
        Array.isArray(e.steps)||(e.steps=[]),e.required==null&&(e.required=0);
        return
      }
      ho.has(e.type)&&(Array.isArray(e.steps)||(e.steps=[]),e.required==null&&(e.required=us(e.type)))
    }
    function Vf(e){
      if(l.flow&&isChainFlow(l.flow)&&!settleChainIfReady())return warnFlowBusy(l.flow),void 0;
      it.value||(nextPitchCleanup(),wt(),Ha.value=null,aa.value=!0)
    }
    function wo(){
      Nt!=null&&clearTimeout(Nt),Nt=setTimeout(()=>{
        Nt=null,!it.value&&Vf()
      }
      ,V_)
    }
    function Wf(e){
      const a=l.flow;
      if(a&&isChainFlow(a)&&LgChainReady(a.type,a.steps??[],a.required??us(a.type))){
        if(!settleChainIfReady()){
          warnFlowBusy(a);
          return
        }
        nextPitchCleanup()
      }
      if(l.flow){
        Ro("P",e);
        return
      }
      it.value||aa.value||wo()
    }
    function Xf(){
      l.flow||it.value||wo()
    }
    function Yf(){
      it.value||(wt(),Ha.value=["root","bip"],aa.value=!0)
    }
    function gt(){
      Nt!=null&&(clearTimeout(Nt),Nt=null),aa.value=!1,Ha.value=null
    }
    function Kf(){
      Cr.value&&as()
    }
    function zf(e){
      if(performance.now()<ta){
        e.preventDefault(),e.stopPropagation();
        return
      }
      l.flow?.type!=="BIP_HIT_PENDING"&&(gt(),Kt())
    }
    function qf(){
      if(l.strikes===2){
        l.hasPitchThisAB=!0,Ea();
        const e=dn();
        l.strikes=3,D(LgPitch({who:e?.name??"投手",kind:"strikeout_dropped"}))
      }
      
    }
    function ii(e,t){
      const s=be.value,r=Se.value;
      if(!s)return;
      if(ue(s),ue(r??void 0),creditBatterStrikeout(s,!!t,r),e){
        l.playPbCredited=!1,l.playWpCredited=!0,r?.stats?.pitching&&(r.stats.pitching.wp=(r.stats.pitching.wp??0)+1);
        const w=ca();
        D(LgPitch({who:r?.name??"投手",kind:"wild_pitch"}),w??void 0)
      }
      else{
        l.playWpCredited=!1,l.playPbCredited=!0;
        const w=Vt("C"),P=ca();
        D(LgPitch({who:w?.name??"捕手",kind:"passed_ball"}),P??void 0),paceCatcherStat("pb")
      }
      beginPlayLedger();
      const origin=e?"WILD_PITCH":"PASSED_BALL",reasonCn=e?"暴投推进":"捕逸推进",plan=resolveBatterForceAdvance({
        batterBase:1,runners:l.runners,batter:s
      }
      );
      applyForcePlanMoves(plan,{runCause:origin,origin,reasonCn,batter:s,pitcher:r});
      const g=t?"判进":"挥空",m=e?"暴投":"捕逸",b=`${s.name}: 漏接三振（${g}）：因${m}安全上一垒 (K+${e?"WP":"PB"})`,finish=()=>{
        l.balls=0,l.strikes=0,D(b),Je(e?"DK3_REACH_WP":"DK3_REACH_PB",b),Qe()
      };
      if(startForceQueue(plan,outcomes=>{
        applyForcedHomeOutcomes(plan,outcomes,{
          runCause:origin,origin,reasonCn,batter:s,pitcher:r,manualRbi:!1
        }
        ),finish()
      }
      ))return;
      fn.value||Ge(forcePlanAnimation(plan)),finish()
    }
    // #696：漏接三振出局按实际传球链记账——单点=该守备员触杀（PO），多人链末位 PO、前位 A
    function So(e,t){
      const a=be.value,s=Se.value;
      if(!a)return;
      const chain=_i(Array.isArray(t)?t:[]);
      ue(a),ue(s??void 0),Bt(Gt(a,"漏接三振出局")),creditBatterStrikeout(a,!!e,s);
      Dn(chain),recordPlayOut([],"strikeout");
      const p=e?"判进":"挥空",g=Un2("DK3",chain),m=`${a.name}: 漏接三振（${p}）：${g||"触杀出局"} (K)`;
      D(m),Je("DK3_OUT_1ST",m),l.balls=0,l.strikes=0,Qe()
    }
    // #696：漏接三振失误上一垒——先选失误责任守备员（可多选），再按传球链记录；沿用 #695 失误链 A/PO 口径
    function dk3ReachOnError(e,errorFielders,chain=[]){
      const a=be.value,s=Se.value;
      if(!a)return;
      const errors=(Array.isArray(errorFielders)?errorFielders:[errorFielders]).map(pos=>String(pos??"").trim().toUpperCase()).filter(Boolean);
      if(!errors.length){
        J("请先点选失误责任守备员","warning");
        return
      }
      const seq=_i(Array.isArray(chain)?chain:[]);
      ue(a),ue(s??void 0);
      beginPlayLedger();
      const plan=resolveBatterForceAdvance({batterBase:1,runners:l.runners,batter:a}),g=e?"判进":"挥空",chainNote=seq.length>1?`；传球链 ${nu(seq)}`:"",y=`${a.name}: 漏接三振（${g}）：因守备失误安全上一垒 (K+E)${chainNote}${errorCreditNote(errors)}`;
      const applyPlay=(outcomes,wouldScoreWithoutError=null)=>{
        applyForcedHomeOutcomes(plan,outcomes,{
          runCause:"ERROR",origin:"ERROR",reasonCn:"失误推进",batter:a,pitcher:s,wouldScoreWithoutError
        }
        ),applyForcePlanMoves(plan,{runCause:"ERROR",origin:"ERROR",reasonCn:"失误推进",batter:a,pitcher:s}),creditBatterStrikeout(a,!!e,s);
        for(const pos of errors)creditFieldingError(Vt(pos));
        creditErrorChain(errors,seq,s);
        l.balls=0,l.strikes=0,D(y),Je("DK3_REACH_E",y),Qe()
      };
      if(startForceQueue(plan,async outcomes=>{
        const decision=await decideForcedErrorRbi(plan,outcomes);
        if(decision==null)return;
        applyPlay(outcomes,decision.wouldScoreWithoutError)
      }
      ))return;
      fn.value||Ge(forcePlanAnimation(plan)),applyPlay([])
    }
    // #696：失误责任守备员选好后进入传球链
    function dk3ErrorToChain(){
      const f=l.flow;
      if(!f||!f.dk3Code?.endsWith(":e")||f.dk3Phase!=="error")return;
      if(!(f.errorFielders?.length??0)){
        J("请先点选失误责任守备员","warning");
        return
      }
      f.dk3Phase="chain",syncChainVisualFromFlow(),pt(),J("漏接三振：请按传球顺序点选守备员（链尾为接球者），完成后点「完成记录」","info")
    }
    function jf(e){
      if(!_o())return;
      if(l.strikes<2&&l.flow?.type!=="K_CHOOSE"){
        J("漏接三振应在至少两好球后记录","warning");
        return
      }
      // #696：目送三振不再提供暴投上一垒（判进好球与暴投冲突）
      if(!["dk3:sw:wp","dk3:sw:pb","dk3:sw:e","dk3:sw:o1","dk3:lk:pb","dk3:lk:e","dk3:lk:o1"].includes(e)){
        D(LgSys({kind:"dk3_guard",code:e}));
        return
      }
      const looking=e.includes(":lk:");
      // 暴投/捕逸上一垒：直接给投手/捕手记账，不再要求选择处理人
      if(e.endsWith(":wp")||e.endsWith(":pb")){
        de(`漏接三振:${e}`),qf(),l.flow=null,ii(e.endsWith(":wp"),looking);
        return
      }
      // 失误上一垒：先选失误责任守备员（可多选）再进传球链；在一垒出局：直接进空传球链
      const err=e.endsWith(":e"),flow={
        type:"DK3_FIELDER_PICK",dk3Code:e,selectRunner:!1,steps:[],required:1
      };
      err&&(flow.dk3Phase="error",flow.errorFielders=[]),l.flow=flow;
      J(err?"漏接三振：请点选失误责任守备员（可多选），选好后点「进入传球链」":"漏接三振：请按传球顺序点选守备员（单点捕手/投手=触杀，连成链=传杀一垒出局）","info");
      err||syncChainVisualFromFlow()
    }
    function Jf(e){
      const t=l.flow,a=t?.type==="DK3_FIELDER_PICK"?t.dk3Code:void 0;
      if(isDk3ChainFlow(t))return;
      if(a)switch(de(`漏接三振:${a}`),qf(),l.flow=null,a){
        case"dk3:sw:wp":ii(!0,!1);
        break;
        case"dk3:sw:pb":ii(!1,!1);
        break;
        case"dk3:sw:e":dk3ReachOnError(!1,e);
        break;
        case"dk3:lk:pb":ii(!1,!0);
        break;
        case"dk3:lk:e":dk3ReachOnError(!0,e);
        break;
        default:D(LgSys({kind:"dk3_guard",code:a}));
        break
      }
      
    }
    function ko(e,t){
      if(l.flow&&!settleChainIfReady())return warnFlowBusy(l.flow),!1;
      if(!Gf())return!1;
      // 击出失误上垒（#695）：先选失误责任守备员（可多选），下一步再选落点与传球链
      // 击出代码随流程保存：`*:sac:e` 用于「失误 + 牺牲打」补记 SF/SH（#735）
      if(t==="E"){
        l.flow={
          type:"E",steps:[],selectRunner:!1,multiError:!1,errorMode:"batted_error",phase:"pick_error",...(e?{
            bipCode:e
          }:{})
        }
        ,J("失误上垒：请点击失误责任守备员（默认 1 人，确有多名失误请点「再记一名失误」），完成后点「下一步」","info");
        return!0
      }
      return l.flow={
        type:"BIP_HIT_PENDING",bipCode:e||void 0,resolveType:t
      }
      ,J(t==="HR"?"全垒打：点击 LF/CF/RF 选择方向，拖拽选择墙外落点（拖到扇形内会自动外推）":"点击守备位置确认落点，或拖拽调整落点位置","info"),!0
    }
    function Po(e,t,a,s){
      let r=us(e);
      e==="E"&&(r=0);
      const p=s?.trim().toUpperCase();
      l.flow={
        type:e,steps:p?[p]:[],selectRunner:!1,required:r,multiError:!1,bipCode:t||void 0,bipSpray:a,...(e==="DP"||e==="TP"?{
          dpOuts:[]
        }:{})
      };
      const g=ou(e);
      if(p&&Cs.has(e)){
        J(`击出：${g}；${It[p]??p} 已接球，请点选封杀传杀守备员（独力接杀可再点同一守位）`,"info");
        return
      }
      if(p&&ru.has(e)){
        J(`击出：${g}；${It[p]??p} 已接球 — 可点「完成记录」，或继续点选记录接杀后回传`,"info");
        return
      }
      if(e==="E"){
        pt();
        return
      }
      J(`击出：${g}；请继续点选守备员完成记录`,"info")
    }
    function Qf(e,t){
      if(liveBenchStartFieldSwapDrag(e,t))return;
      const a=l.flow;
      if(console.log("[FielderDrag] pointerdown",{
        pos:e,flowType:a?.type,button:t.button,pointerType:t.pointerType
      }
      ),a?.type!=="BIP_HIT_PENDING"){
        const _st=a?.steps??[],_isDpNew=!!a&&(a.type==="DP"||a.type==="TP")&&Array.isArray(a.dpOuts),_isErrChain=!!a&&a.type==="E"&&a.phase==="chain",_errFielder=_isErrChain&&((a.chain??[]).includes(e)||_st.includes(e)||chainLandingFielder(a)===e);
        if(!(_errFielder||a&&ho.has(a.type)&&(_isDpNew?_st.includes(e):_st[_st.length-1]===e))){
          console.log("[FielderDrag] Aborted: not BIP, DP chain fielder or ball-carrier in chain");
          return
        }
      }
      if(t.button!==0){
        console.log("[FielderDrag] Aborted: not primary button");
        return
      }
      const s=pi[e];
      if(!s){
        console.log("[FielderDrag] Aborted: no default position for",e);
        return
      }
      if(a?.type==="BIP_HIT_PENDING"&&a.resolveType==="HR"&&!["LF","CF","RF","XF1","XF2"].includes(e)){
        console.log("[FielderDrag] Aborted: HR restriction");
        return
      }
      t.stopPropagation(),a?.type==="BIP_HIT_PENDING"&&t.pointerType!=="touch"&&t.preventDefault();
      const r=Rn.value;
      if(!r){
        console.log("[FielderDrag] Aborted: no svg ref");
        return
      }
      console.log("[FielderDrag] Starting drag",{
        pos:e,startX:s.x,startY:s.y
      }
      ),ce.value={
        pos:e,pointerId:t.pointerId,startX:s.x,startY:s.y,currentX:s.x,currentY:s.y,hasMoved:!1,isDragging:!0,mode:a?.type==="BIP_HIT_PENDING"?"bip":"chain"
      }
      ,Mn(ce);
      try{
        a?.type==="BIP_HIT_PENDING"&&r.setPointerCapture(t.pointerId),console.log("[FielderDrag] Pointer capture set")
      }
      catch(p){
        console.warn("[FielderDrag] Pointer capture failed:",p)
      }
      ps(),a?.type!=="BIP_HIT_PENDING"&&window.addEventListener("blur",Yh,{
        once:!0
      }
      ),document.addEventListener("pointermove",Co,{
        passive:!1,capture:!0
      }
      ),document.addEventListener("pointerup",si,{
        capture:!0
      }
      ),document.addEventListener("pointercancel",si,{
        capture:!0
      }
      ),console.log("[FielderDrag] Event listeners attached")
    }
    function ps(){
      document.removeEventListener("pointermove",Co,{
        capture:!0
      }
      ),document.removeEventListener("pointerup",si,{
        capture:!0
      }
      ),document.removeEventListener("pointercancel",si,{
        capture:!0
      }
      ),window.removeEventListener("blur",Yh)
    }
    function Yh(){
      console.log("[FielderDrag] blur cleanup"),ce.value=null,hh.value=null,hrDragPreview.value=null,Mn(ce),Mn(hh),ps()
    }
    function Co(e){
      const t=ce.value;
      if(!t||!t.isDragging||e.pointerId!==t.pointerId)return;
      e.preventDefault();
      const a=Rn.value;
      if(!a)return;
      const s=a.createSVGPoint();
      s.x=e.clientX,s.y=e.clientY;
      const r=s.matrixTransform(a.getScreenCTM()?.inverse()),c0=LgClampHitSpot(r.x,r.y),p=c0.x,g=c0.y,m=p-t.startX,y=g-t.startY,b=Math.sqrt(m*m+y*y),isHrDrag=t.mode==="bip"&&isHrPendingFlow(l.flow);
      hrDragPreview.value=isHrDrag?LgProjectHrLanding(p,g,t.pos):null;
      !t.hasMoved&&b>(t.mode==="chain"?10:5)&&(t.hasMoved=!0,console.log("[FielderDrag] Move threshold exceeded, hasMoved = true")),t.currentX=p,t.currentY=g,t.hasMoved&&(t.mode==="chain"&&(hh.value=hlBaseNear(p,g),Mn(hh)),zu(),console.log("[FielderDrag] Moving",{
        x:p,y:g
      }
      ))
    }
    function si(e){
      const t=ce.value;
      if(console.log("[FielderDrag] pointerup",{
        hasDragState:!!t,isDragging:t?.isDragging,pointerIdMatch:e.pointerId===t?.pointerId
      }
      ),!t||!t.isDragging||e.pointerId!==t.pointerId)return;
      const _f=l.flow,_okBip=_f?.type==="BIP_HIT_PENDING"&&t.mode==="bip",_okChain=!!_f&&t.mode==="chain"&&(ho.has(_f.type)||_f.type==="E"&&_f.phase==="chain");
      if(!_okBip&&!_okChain){
        console.log("[FielderDrag] Aborted in pointerup: flow state mismatch"),ce.value=null,hh.value=null,hrDragPreview.value=null,ps();
        return
      }
      const a=Rn.value;
      if(a)try{
        a.releasePointerCapture(e.pointerId),console.log("[FielderDrag] Pointer capture released")
      }
      catch{
        
      }
      ps(),Zn!==0&&(cancelAnimationFrame(Zn),Zn=0);
      const{
        startX:s,startY:r,currentX:p,currentY:g,hasMoved:m
      }
      =t;
      ce.value=null,Mn(ce),console.log("[FielderDrag] pointerup result",{
        hasMoved:m,currentX:p,currentY:g
      }
      );
      const y=m?p:s,b=m?g:r;
      e.stopPropagation(),t.mode==="bip"&&e.preventDefault(),m&&t.mode==="chain"&&(tSuppressClick=performance.now()+300),ta=performance.now()+150;
      if(t.mode==="chain"){
        chainSelfStep(t.pos);
        return
      }
      hh.value=null,Mn(hh);
      const isHr=_okBip&&_f.resolveType==="HR",hrSpot=isHr?LgProjectHrLanding(y,b,t.pos):null,landX=hrSpot?hrSpot.x:y,landY=hrSpot?hrSpot.y:b;
      hrDragPreview.value=null;
      const w=eu(landX,landY);
      fs(w,landX,landY,isHr?"deep":tu(landY,w),isHr?LgHrFieldPos(t.pos):Bo(landX,landY,w))
    }
    function hlBaseNear(e,t){
      const a=[[1,Ke[1]?.x,Ke[1]?.y],[2,Ke[2]?.x,Ke[2]?.y],[3,Ke[3]?.x,Ke[3]?.y],[4,Qo?.x,Qo?.y]];
      let s=null,r=30;
      for(const p of a){
        const g=Number(p[1]),m=Number(p[2]);
        if(!Number.isFinite(g)||!Number.isFinite(m))continue;
        const y=Math.hypot(e-g,t-m);
        y<r&&(r=y,s=p[0])
      }
      return s
    }
    function chainSelfStep(e){
      const s=hh.value;
      if(s==null)return;
      const r=l.flow;
      if(r?.type==="E"&&r.phase==="chain"){
        hh.value=null,Mn(hh);
        recordErrorChainOut(r,e,s);
        return
      }
      if(!r||!ho.has(r.type))return;
      const isDp=r.type==="DP"||r.type==="TP",isDpNew=isDp&&Array.isArray(r.dpOuts);
      if(!isDp&&(r.steps?.length??0)>=hu){
        hh.value=null,Mn(hh),J(`单次最多记录 ${hu} 步传球，请「完成记录」收尾`,"warning");
        return
      }
      hh.value=null,Mn(hh);
      if(isDpNew){
        // 双杀/三杀：链与出局点分开；拖链上任一守备员到垒包直接记一个封杀出局
        recordDoublePlayOut(r,e,s);
        return
      }
      if(isDp){
        // 旧快照的 DP 流程没有 dpOuts，继续按自踩动作追加，保证可完成
        appendChainSelfStep(r,e,s,"force");
        return
      }
      LgPick([{
        key:"force",label:"封杀出局"
      }
      ,{
        key:"tag",label:"触杀出局"
      }
      ],"自踩动作","该动作记录为：").then(p=>{
        if(p!=="force"&&p!=="tag")return;
        appendChainSelfStep(r,e,s,p)
      }
      )
    }
    function recordDoublePlayOut(flow,pos,base){
      if(l.flow!==flow||!ho.has(flow.type))return;
      const isTp=flow.type==="TP",outCount=isTp?3:2,stepIndex=Array.isArray(flow.steps)?flow.steps.lastIndexOf(pos):-1;
      if(stepIndex<0)return;
      const outs=Array.isArray(flow.dpOuts)?[...flow.dpOuts]:[],existing=outs.findIndex(out=>Number(out?.base)===Number(base));
      if(existing>=0){
        outs[existing]={
          pos,base,stepIndex
        }
      }else{
        if(outs.length>=outCount){
          J(`${isTp?"三杀":"双杀"}已有 ${outCount} 个出局点：请点「完成记录」，或撤销多余拖拽后再记`,"warning");
          return
        }
        outs.push({
          pos,base,stepIndex
        })
      }
      flow.dpOuts=outs,Array.isArray(flow.dpOverrides)&&existing>=0&&(flow.dpOverrides[existing]=null);
      const target=base===4?{
        x:Qo?.x??240,y:Qo?.y??555
      }:{x:Ke[base]?.x??240,y:Ke[base]?.y??555
      };
      markChainHl(target.x,target.y,!1),pt()
    }
    function errorChainOutRunnerKey(base){
      return base===2?"1":base===3?"2":base===4?"3":null
    }
    function resolveErrorChainOuts(chainOuts,runners){
      const list=Array.isArray(chainOuts)?chainOuts:[],out=[],used=new Set();
      for(const raw of list){
        const base=Number(raw?.base),key=errorChainOutRunnerKey(base),pos=String(raw?.pos??"").trim().toUpperCase();
        if(!key||!pos||used.has(key))continue;
        const runner=runners?.[key];
        if(!runner)continue;
        used.add(key),out.push({
          pos,base,runnerKey:key,runner
        })
      }
      return out
    }
    function recordErrorChainOut(flow,pos,base){
      if(l.flow!==flow||flow.type!=="E"||flow.phase!=="chain")return;
      const b=Number(base),fielder=String(pos??"").trim().toUpperCase();
      const outKey=errorChainOutRunnerKey(b);
      if(!outKey){
        J("失误上垒：打者不在一垒出局，拖拽到二/三/本垒才记跑者封杀出局","warning");
        return
      }
      if(!l.runners[outKey]){
        J("该垒没有对应的被迫进垒跑者，无法记录封杀出局点","warning");
        return
      }
      const routing=Array.isArray(flow.steps)?flow.steps:[],chain=Array.isArray(flow.chain)?[...flow.chain]:[],landing=chainLandingFielder(flow);
      if(!(chain.includes(fielder)||routing.includes(fielder)||landing===fielder)){
        J("只能拖拽本次失误责任守备员或传球链上的守备员到垒包","warning");
        return
      }
      const outs=Array.isArray(flow.chainOuts)?[...flow.chainOuts]:[],existing=outs.findIndex(out=>Number(out?.base)===b);
      if(existing<0&&outs.length>=3){
        J("失误上垒最多记录 3 个跑者出局点","warning");
        return
      }
      const entry={
        pos:fielder,base:b
      };
      if(existing>=0)outs[existing]=entry;else outs.push(entry);
      flow.chainOuts=outs,chain.includes(fielder)||(flow.chain=[fielder,...chain]);
      const target=b===4?{
        x:Qo?.x??240,y:Qo?.y??555
      }:{x:Ke[b]?.x??240,y:Ke[b]?.y??555
      };
      markChainHl(target.x,target.y,!1),pt()
    }
    function appendChainSelfStep(flow,pos,base,action){
      if(l.flow!==flow||!ho.has(flow.type))return;
      const target=ballTargetOf(pos),baseTarget=base===4?{
        x:Qo?.x??240,y:Qo?.y??555
      }:{x:Ke[base]?.x??target.x,y:Ke[base]?.y??target.y
      }
      ,current={
        x:Xn.value,y:Yn.value
      };
      (baseTarget.x!==current.x||baseTarget.y!==current.y)&&pushChainTrail(current,baseTarget),ballFlyTo(baseTarget.x,baseTarget.y,450),markChainHl(baseTarget.x,baseTarget.y,!1),Xn.value=baseTarget.x,Yn.value=baseTarget.y;
      flow.steps.push(pos),Array.isArray(flow.stepActions)||(flow.stepActions=new Array(flow.steps.length-1).fill(null)),flow.stepActions.push({action,base}),pt()
    }
    const battedTrail=x(null),hrDragPreview=x(null);
    const isHrPendingFlow=e=>e?.type==="BIP_HIT_PENDING"&&e.resolveType==="HR";
    function hrFxLayer(){
      return Rn.value?.querySelector(".hr-fireworks-layer")
    }
    function battedGeo(e,t,a){
      return {
        cx:(240+e)/2,cy:(555+t)/2-Math.max(0,a)*Math.hypot(e-240,t-555)
      }
    }
    function battedFlyTo(e,t,a,s){
      const hr=LgIsHomeRun(a),r=LgBattedShapeOf(a),p=battedGeo(e,t,r.k),clr=hr?"url(#lg-hr-trail)":battedShapeColor(a),g=++chainAnimSeq,m=performance.now(),y=q=>r.k===0?{
        x:240+(e-240)*q,y:555+(t-555)*q
      }
      :{
        x:(1-q)*(1-q)*240+2*(1-q)*q*p.cx+q*q*e,y:(1-q)*(1-q)*555+2*(1-q)*q*p.cy+q*q*t
      }
      ,b=q=>{
        const w=y(q);
        return r.k===0?`M 240 555 L ${w.x} ${w.y}`:`M 240 555 Q ${240+(p.cx-240)*q} ${555+(p.cy-555)*q} ${w.x} ${w.y}`
      },setTrail=q=>{
        battedTrail.value={
          d:b(q),color:clr,hr
        }
      };
      Xn.value=240,Yn.value=555,ka.value=!0;
      let lastSpark=0;
      (function w(q){
        if(g!==chainAnimSeq){
          battedTrail.value&&setTrail(1);
          return
        }
        const x=Math.min((q-m)/r.ms,1),k=1-Math.pow(1-x,3),C0=y(k);
        Xn.value=C0.x,Yn.value=C0.y,setTrail(k);
        if(hr&&x<.98&&q-lastSpark>LgHrSparkMs){
          lastSpark=q;
          const N=y(Math.min(1,k+.01));
          LgSpawnHrSparks(hrFxLayer(),C0.x,C0.y,N.x-C0.x,N.y-C0.y)
        }
        x<1?requestAnimationFrame(w):(setTrail(1),hr?(LgPlayHrFireworks(hrFxLayer(),e,t),setTimeout(()=>{
          g===chainAnimSeq&&(ka.value=!1)
        }
        ,LgHrHoldMs)):s||setTimeout(()=>{
          g===chainAnimSeq&&(ka.value=!1)
        }
        ,200))
      }
      )(performance.now())
    }
    const CHAIN_TYPES=new Set(["G","SH","FC","DP","TP","F","L","TAG","SF"]);
    const isChainFlow=e=>!!e&&(CHAIN_TYPES.has(e.type)||isDk3ChainFlow(e)||e.type==="RUNNER_OUT_TAG"||e.type==="RUNNER_OUT_FORCE");
    let chainAnimSeq=0;
    const chainTrail=x([]),chainHl=x(null);
    function ballTargetOf(e){
      return e==="P"?{
        x:240,y:448
      }
      :pi[e]
    }
    function chainLandingFielder(flow){
      const code=String(flow?.bipSpray?.sprayFieldPos??"").trim().toUpperCase();
      return code&&ballTargetOf(code)?code:""
    }
    function ballAppearAt(e,t){
      chainAnimSeq+=1,Xn.value=e,Yn.value=t,ka.value=!0,He(()=>{
        const a=Rn.value?.querySelector(".hit-spray-fly-anim");
        a&&(a.style.transition="none",a.style.opacity="0",requestAnimationFrame(()=>{
          a.style.transition="opacity .22s ease",a.style.opacity="1"
        }
        ))
      }
      )
    }
    function ballFlyTo(e,t,a){
      const s=++chainAnimSeq,r=Xn.value,p=Yn.value,g=performance.now();
      (function m(y){
        if(s!==chainAnimSeq)return;
        const b=Math.min((y-g)/a,1),w=1-Math.pow(1-b,3);
        Xn.value=r+(e-r)*w,Yn.value=p+(t-p)*w,b<1?requestAnimationFrame(m):0
      }
      )(performance.now())
    }
    function pushChainTrail(e,t){
      chainTrail.value=[...chainTrail.value,{
        key:`ct-${chainTrail.value.length}-${e.x}-${e.y}`,x1:e.x,y1:e.y,x2:t.x,y2:t.y
      }
      ]
    }
    function markChainHl(e,t,a){
      const s=chainHl.value?.seq??0;
      chainHl.value={
        x:e,y:t,seq:a?s+1:s
      }
    }
    const chainDone=x(null);
    function clearChainVisual(){
      chainAnimSeq+=1,chainTrail.value=[],chainHl.value=null,chainDone.value=null,battedTrail.value=null,ka.value=!1,hrDragPreview.value=null,LgClearHrFx(hrFxLayer())
    }
    function syncChainVisualFromFlow(){
      clearChainVisual();
      const e=l.flow,errChain=e?.type==="E"&&e.phase==="chain";
      if(!e||(!isChainFlow(e)&&!errChain))return;
      const T2=e.bipSpray;
      if(T2?.sprayX!=null&&T2?.sprayY!=null){
        const S2=LgBattedShapeOf(e.bipCode),G2=battedGeo(T2.sprayX,T2.sprayY,S2.k);
        battedTrail.value={
          d:S2.k===0?`M 240 555 L ${T2.sprayX} ${T2.sprayY}`:`M 240 555 Q ${G2.cx} ${G2.cy} ${T2.sprayX} ${T2.sprayY}`,color:battedShapeColor(e.bipCode)
        }
      }
      const a=errChain?e.chain??[]:e.steps??[];
      if(!a.length)return;
      const s=e.bipSpray,t=s?.sprayX!=null&&s?.sprayY!=null?{
        x:s.sprayX,y:s.sprayY
      }
      :ballTargetOf(a[0]);
      let r=t;
      for(const p of a){
        const g=ballTargetOf(p);
        (g.x!==r.x||g.y!==r.y)&&(pushChainTrail(r,g),r=g)
      }
      const p=ballTargetOf(a[a.length-1]);
      Xn.value=p.x,Yn.value=p.y,ka.value=!0,markChainHl(p.x,p.y,!1)
    }
    // 链结算后的球场视觉收尾：清掉旧链、把球停在末位守备员身上并高亮
    function finishChainVisual(lastPos){
      pt(),chainTrail.value=[],battedTrail.value=null,chainAnimSeq+=1;
      const p=ballTargetOf(lastPos);
      chainDone.value=p,Xn.value=p.x,Yn.value=p.y,markChainHl(p.x,p.y,!0)
    }
    function settleChainIfReady(force=!1){
      const e=l.flow;
      if(!e)return!1;
      if(e.type==="RUNNER_OUT_TAG"||e.type==="RUNNER_OUT_FORCE"){
        if(!(e.steps?.length??0))return!1;
        return settleRunnerOut(e),!0
      }
      if(isDk3ChainFlow(e)){
        if(e.dk3Phase==="error")return!1;
        if(!LgChainReady(e.type,e.steps??[],e.required??us(e.type)))return!1;
        if(!be.value){
          J("缺少击球员，无法完成漏接三振记录","warning");
          return!1
        }
        if(e.dk3Code?.endsWith(":e")&&!(e.errorFielders?.length??0)){
          J("请先点选失误责任守备员","warning");
          return!1
        }
        const a=_i(e.steps??[]),looking=e.dk3Code?.includes(":lk:");
        de(`漏接三振:${e.dk3Code}`),qf(),l.flow=null;
        e.dk3Code?.endsWith(":e")?dk3ReachOnError(looking,e.errorFielders??[],a):So(looking,a);
        finishChainVisual(a[a.length-1]??"C");
        return!0
      }
      if(!CHAIN_TYPES.has(e.type))return!1;
      if(!LgChainReady(e.type,e.steps??[],e.required??us(e.type)))return!1;
      if(e.type==="DP"||e.type==="TP"){
        // 双杀/三杀不自动收尾：预览可见后再点「完成记录」，避免两传先结算、第三传补不进去
        if(!force)return!1;
        return settleDoublePlayFlow(e)
      }
      const a=_i(e.steps),s=a[a.length-1],lastStepAction=e.steps?.length?e.stepActions?.[e.steps.length-1]??null:null;
      l.flow=null;
      return bt(e.type,a,Sr(e),{lastStepAction}),finishChainVisual(s),!0
    }
    function completeChainFlow(){
      return settleChainIfReady(!0)
    }
    let dpSettlementPending=!1;
    function settleDoublePlayFlow(flow){
      if(dpSettlementPending)return!0;
      if(flow.type==="DP"&&!LgCanStartDoublePlay(l.runners)){
        J("一垒无人，无法形成双杀","warning");
        return!1
      }
      if(flow.type==="TP"&&!LgCanStartTriplePlay(l.runners)){
        J("一、二垒都需有人，无法形成三杀","warning");
        return!1
      }
      const preview=buildDoublePlayPreview(flow);
      if(!preview?.valid){
        J(describeDoublePlayIssue(preview),"warning");
        return!1
      }
      if(preview.needsRunner3Decision){
        dpSettlementPending=!0;
        const runner=l.runners[3];
        LgPick([{
          key:"safe",label:`回本垒得分：${logPlayerName(runner)}`
        }
        ,{
          key:"out",label:"本垒出局（未得分）"
        }
        ],"三垒跑者是否得分","双杀完成前确认三垒跑者的结果；若他在本垒出局，请把本垒出局点记进传球链。").then(choice=>{
          dpSettlementPending=!1;
          if(choice==null)return;
          if(l.flow!==flow)return;
          const finalPreview=buildDoublePlayPreview(flow,choice);
          if(!finalPreview?.valid){
            J(describeDoublePlayIssue(finalPreview),"warning");
            return
          }
          applyDoublePlay(flow,finalPreview),finishDoublePlayChain(flow)
        }
        ).catch(()=>{}
        ).finally(()=>{
          dpSettlementPending=!1
        }
        );
        return!0
      }
      applyDoublePlay(flow,preview),finishDoublePlayChain(flow);
      return!0
    }
    function applyDoublePlay(flow,preview){
      const type=flow.type,chain=Array.isArray(flow.steps)?[...flow.steps]:[],statsChain=Array.isArray(preview.statsChain)&&preview.statsChain.length?preview.statsChain:chain,displayChain=Array.isArray(preview.displayChain)&&preview.displayChain.length?preview.displayChain:statsChain,chainText=chainDisp(type,displayChain).map(pos=>vi[pos]??pos).join("-"),batter=be.value,pitcher=Se.value,pre={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      };
      l.flow=null,de("击球结果"),beginPlayLedger(),ue(batter),ue(pitcher??void 0),pushHitSpray(type,0,Sr(flow));
      const runnerLogs=[];
      for(const out of preview.outs){
        const runner=out.runner;
        if(!runner)continue;
        if(l.outs>=3)break;
        const baseText=LgDpBaseName[out.base]??"",actionText=out.action==="tag"?"触杀":"封杀";
        Bt(Gt(runner,`${baseText}${actionText}出局`),{
          pbp:!1
        }
        );
        const fielder=Vt(out.fielder),fielderName=fielder?`${logPlayerName(fielder)} `:`${It[out.fielder]??out.fielder} `;
        out.runnerKey!=="batter"&&runnerLogs.push({
          base:out.fromBase??0,line:LgDpRunnerOut({runner,base:out.base,baseText,fielderName,action:out.action,chainText})
        }),out.runnerKey!=="batter"&&out.fromBase&&(l.runners[out.fromBase]=null),yl(runner.id??runner.name??"?",out.fromBase,out.base??out.fromBase)
      }
      (preview.advances??[]).filter(advance=>!advance.batter&&!advance.run&&advance.to!==advance.from).forEach(advance=>runnerLogs.push({
        base:advance.from,line:LgAdvance({
          reasonCn:type==="TP"?"三杀推进":"双杀推进",runner:advance.runner,from:advance.from,to:advance.to
        })
      }));
      l.outs>3&&(l.outs=3),l.runners[1]=preview.finalBases[1]??null,l.runners[2]=preview.finalBases[2]??null,l.runners[3]=preview.finalBases[3]??null,preview.batterSafe&&l.runners[1]===batter&&(batter.origin="NORMAL",batter.responsiblePitcherId=Number(pitcher?.id)>0?Number(pitcher.id):null);
      const moves=[];
      for(const base of[1,2,3]){
        const runner=pre[base];
        if(!runner)continue;
        if(preview.outs.some(out=>out.runnerKey===String(base)))continue;
        const target=[1,2,3].find(b=>l.runners[b]===runner);
        target&&target!==base&&moves.push({
          playerId:runner.id??runner.name??"?",from:base,to:target
        }
        )
      }
      preview.batterSafe&&moves.push({
        playerId:batter.id??batter.name??"?",from:0,to:1
      }
      ),moves.length&&Ge(moves);
      if(preview.runner3Run){
        const runner=pre[3];
        if(runner){
          ue(runner),runner.stats.batting.r=(runner.stats.batting.r??0)+1;
          const rbi=!preview.batterOut;
          ls(1,{
            runner,batter:rbi?batter:void 0,rbiDelta:rbi?1:0,pitcher:pitcher??void 0,origin:"NORMAL",runCause:"BATTER_ACTION",rbiCredit:rbi,rbiReason:rbi?"BATTER_ACTION":"NO_RBI_RULE"
          }
          ),rbi&&(batter.stats.batting.rbi=(batter.stats.batting.rbi??0)+1),runnerLogs.push({
            base:3,line:LgAdvance({
              reasonCn:type==="TP"?"三杀推进得分":"双杀推进得分",runner,from:3,to:4,rbiNote:rbi?`${batter.name??"打者"}：1打点`:void 0
            })
          })
        }
      }
      batter.stats.batting.ab=(batter.stats.batting.ab??0)+1,preview.gdp&&(batter.stats.batting.gdp=(batter.stats.batting.gdp??0)+1),applyChainFieldingStats(type,statsChain);
      const batterOut=preview.outs.find(out=>out.runnerKey==="batter"&&out.runner),batterOutFielder=batterOut?Vt(batterOut.fielder):null,batterOutName=batterOut?(batterOutFielder?logPlayerName(batterOutFielder):It[batterOut.fielder]??batterOut.fielder):"",batterNote=type==="DP"?(batterOut?`（于${LgDpBaseName[batterOut.base]}被${batterOutName} 封杀出局，GDP +1）`:"（打者上一垒，记 GDP）"):(batterOut?`（于${LgDpBaseName[batterOut.base]}被${batterOutName} 封杀出局）`:"（打者上一垒）"),mainText=LgDpMain({batterName:batter.name??(isEnglishUi.value?"Batter":"打者"),type,chainText,batterOut:!!batterOut,batterBase:batterOut?.base,batterBaseText:batterOut?LgDpBaseName[batterOut.base]:"",fielderLabel:batterOutName,gdp:preview.gdp});
      // 底层按时间顺序写：高垒位跑者 → 低垒位跑者 → 打者；日志最新在上，所以打者主行会显示在最上面
      [...runnerLogs].sort((a,b)=>b.base-a.base).forEach(item=>D(item.line));
      const main=Rt(mainText);
      l.balls=0,l.strikes=0,is(type),Je(type,main),Qe()
    }
    function finishDoublePlayChain(flow){
      pt(),chainTrail.value=[],battedTrail.value=null,chainAnimSeq+=1;
      const steps=Array.isArray(flow.steps)?flow.steps:[],last=steps[steps.length-1];
      if(last){
        const target=ballTargetOf(last);
        chainDone.value=target,Xn.value=target.x,Yn.value=target.y,markChainHl(target.x,target.y,!0)
      }
    }
    async function editDoublePlayOuts(){
      const flow=l.flow;
      if(!flow||(flow.type!=="DP"&&flow.type!=="TP"))return;
      const preview=buildDoublePlayPreview(flow),rows=(preview?.outs??[]).map((out,index)=>({
        key:String(index),
        label:`出局${index+1}：${out.base?LgDpBaseName[out.base]:"垒包待定"} ${out.runner?logPlayerName(out.runner):"跑者待定"}${out.action?`（${out.action==="tag"?"触杀":"封杀"} ${It[out.fielder]??out.fielder}）`:""}`
      }
      ));
      if(!rows.length){
        J("还没有可修改的出局点","warning");
        return
      }
      const which=await LgPick(rows,"修改出局","选择要修改的出局点：");
      if(which==null||l.flow!==flow)return;
      const index=Number(which),current=preview.outs[index],baseChoice=await LgPick([{
        key:"1",label:"一垒"
      }
      ,{
        key:"2",label:"二垒"
      }
      ,{
        key:"3",label:"三垒"
      }
      ,{
        key:"4",label:"本垒"
      }
      ],"修改出局",`第${index+1}个出局点：选择接球垒包（当前 ${current?.base?LgDpBaseName[current.base]:"待定"}）`);
      if(baseChoice==null||l.flow!==flow)return;
      const base=Number(baseChoice),otherUsed=new Set((preview.outs??[]).filter((_,i)=>i!==index).map(out=>out.runnerKey).filter(Boolean)),runnerOptions=[{
        key:"batter",label:`打者 ${logPlayerName(be.value)}`
      }
      ,{
        key:"1",label:`一垒跑者 ${l.runners[1]?logPlayerName(l.runners[1]):"无"}`
      }
      ,{
        key:"2",label:`二垒跑者 ${l.runners[2]?logPlayerName(l.runners[2]):"无"}`
      }
      ,{
        key:"3",label:`三垒跑者 ${l.runners[3]?logPlayerName(l.runners[3]):"无"}`
      }
      ].filter(option=>!otherUsed.has(option.key)&&(option.key==="batter"?!!be.value:!!l.runners[Number(option.key)]));
      if(!runnerOptions.length){
        J("没有可选跑者","warning");
        return
      }
      const runnerChoice=await LgPick(runnerOptions,"修改出局",`第${index+1}个出局点：选择出局跑者`);
      if(runnerChoice==null||l.flow!==flow)return;
      Array.isArray(flow.dpOverrides)||(flow.dpOverrides=[]),flow.dpOverrides[index]={
        base,runnerKey:runnerChoice,action:"force"
      }
      ,pt()
    }
    let chainClearTimer=null;
    function nextPitchCleanup(){
      if(!chainDone.value&&!chainTrail.value.length&&!battedTrail.value&&!ka.value)return;
      chainClearTimer!=null&&(clearTimeout(chainClearTimer),chainClearTimer=null);
      const e=Rn.value?.querySelector(".hit-spray-fly-anim"),t=chainAnimSeq;
      e&&ka.value?(e.style.transition="opacity .5s ease",e.style.opacity="0",chainClearTimer=setTimeout(()=>{
        chainClearTimer=null,t===chainAnimSeq&&(clearChainVisual(),e.style.transition="",e.style.opacity="")
      }
      ,520)):clearChainVisual()
    }
    function warnFlowBusy(e){
      if(e&&(e.type==="DP"||e.type==="TP")){
        J(`${e.type==="TP"?"三杀":"双杀"}记录待完成：拖拽持球守备员到垒包记录出局，或点「完成记录」/「取消」`,"warning");
        return
      }
      e&&e.type==="E"?(e.phase==="chain"?J("请完成传球链或点「完成记录」/取消","warning"):e.phase==="pick_error"?J("请选择失误责任守备员并点「下一步」，或取消","warning"):J("请先完成或取消当前流程","warning")):e&&CHAIN_TYPES.has(e.type)?ru.has(e.type)&&!(e.steps?.length??0)?J("请先点选接杀守备员，或取消","warning"):J(`传球链还不完整（${chainDisp(e.type,e.steps??[]).map(t=>vi[t]??t).join("-")||"?"}），请继续点选或取消`,"warning"):e&&(e.type==="RUNNER_OUT_TAG"||e.type==="RUNNER_OUT_FORCE")?J("请先点选完成该出局的守备员，或取消","warning"):J("请先完成或取消当前流程","warning")
    }
    function Bo(e,t,a,s){
      const r=s?.trim().toUpperCase();
      return r&&ya[r]?r:yd(e,t,pi)
    }
    function Io(e,t){
      const a=t?.trim().toUpperCase();
      if(a&&ya[a])return a;
      const s=e?.trim().toUpperCase();
      return s&&(Pu[s]||ya[s])?s:void 0
    }
    function fs(e,t,a,s,r){
      const p=l.flow;
      if(!p||p.type!=="BIP_HIT_PENDING"||!p.resolveType)return;
      const{
        resolveType:g
      }
      =p,m=p.bipCode??"";
      clearChainVisual(),t!=null&&a!=null&&(battedFlyTo(t,a,m,CHAIN_TYPES.has(g)),CHAIN_TYPES.has(g)&&markChainHl(t,a,!1)),pt();
      const y=Io(e,r),b=t!=null&&a!=null&&y?Bo(t,a,y,r):r?.trim().toUpperCase(),w={
        sprayZone:y,sprayFieldPos:b,...t!=null&&a!=null?{
          sprayX:t,sprayY:a
        }
        :{
          
        }
        ,...s?{
          sprayDepth:s
        }
        :{
          
        }
        
      };
      // 新失误上垒流程（#695）：落点确认后进入传球链，不再在此收尾
      if(g==="E"&&Array.isArray(p.errorSteps)){
        l.flow={
          type:"E",steps:[...p.errorSteps],selectRunner:!1,multiError:!!p.errorMulti,errorMode:"batted_error",phase:"chain",chain:[],...(m?{
            bipCode:m
          }:{})
          ,bipSpray:w
        }
        ,J("落点已记录：可按实际传球顺序点选守备员（落点守备员自动作为首传；失误责任守备员已在前一步选定）；无传球链可直接「完成记录」","info");
        return
      }
      if(Yv.has(g)){
        l.flow=null,t!=null&&a!=null?bt(g,[],{
          bipCode:m,...w
        }
        ):bt(g,[],{
          bipCode:m,sprayZone:y,sprayFieldPos:b,sprayDepth:s
        }
        );
        return
      }
      if(ru.has(g)&&b){
        Po(g,m,w,b);
        return
      }
      if(Cs.has(g)&&b){
        Po(g,m,w,b);
        return
      }
      Po(g,m,w,b)
    }
    function Fo(){
      if(l.flow?.type!=="BIP_HIT_PENDING")return;
      l.flow=null,pt(),clearChainVisual();
      const e=$e.value[0];
      if(e?.nextAction==="界内击出投球"||e?.nextAction==="隐含投球（击出或守备）"){
        as(),J("已取消击出记录","info");
        return
      }
      J("已取消击出记录","info")
    }
    async function ec(){
      if(wt(),l.hitSprayQueue.length>0){
        Kn.value=l.hitSprayQueue.map(t=>({
          ...t,id:void 0
        }
        )),sn.value=!0;
        return
      }
      const e=Lt.value??R.value;
      if(!e){
        Fe.warning("无法获取比赛ID");
        return
      }
      try{
        Kn.value=(await Xo.getByGame(e)).data||[],sn.value=!0
      }
      catch(t){
        console.error("加载落点数据失败:",t),Fe.error("加载落点数据失败")
      }
      
    }
    function tc(e){
      const t=r=>{
        ko(e,r)
      }
      ,a=()=>{
        if(l.flow&&!settleChainIfReady()){
          warnFlowBusy(l.flow);
          return
        }
        l.flow={
          type:"E",steps:[],selectRunner:!1,multiError:!1,errorMode:"foul_error"
        }
        ,J("界外球+失误：请点击失误责任守备员（默认 1 人，确有多名失误请点「再记一名失误」），完成后点「完成记录」","info")
      }
      ,s=()=>Fe.info("击球员妨碍（B. Interference）请用文字说明或后续专用流程登记。");
      switch(e){
        case"bip:g:1b":case"bip:hg:1b":case"bip:fly:1b":case"bip:ld:1b":case"bip:b:1b":case"bip:pop:1b":t("H1");
        return;
        case"bip:g:2b":case"bip:hg:2b":case"bip:fly:2b":case"bip:ld:2b":case"bip:b:2b":case"bip:pop:2b":t("H2");
        return;
        case"bip:g:3b":case"bip:hg:3b":case"bip:fly:3b":case"bip:ld:3b":case"bip:b:3b":case"bip:pop:3b":t("H3");
        return;
        case"bip:fly:hr":case"bip:ld:hr":case"bip:pop:hr":t("HR");
        return;
        case"bip:g:iphr":case"bip:hg:iphr":case"bip:fly:iphr":case"bip:ld:iphr":case"bip:b:iphr":case"bip:pop:iphr":t("IPHR");
        return;
        case"bip:fly:sf":Yt(e,"SF");
        return;
        case"bip:b:sh":case"bip:g:sh":Yt(e,"SH");
        return;
        case"bip:g:fc":case"bip:hg:fc":case"bip:fly:fc":case"bip:ld:fc":case"bip:b:fc":case"bip:pop:fc":rt("FC");
        return;
        case"bip:g:e":case"bip:hg:e":case"bip:fly:e":case"bip:ld:e":case"bip:b:e":case"bip:pop:e":case"bip:g:sac:e":case"bip:fly:sac:e":case"bip:ld:sac:e":case"bip:b:sac:e":case"bip:pop:sac:e":Yt(e,"E");
        return;
        case"bip:g:f":case"bip:hg:f":case"bip:fly:f":case"bip:ld:f":case"bip:b:f":case"bip:pop:f":Wt("F");
        return;
        case"bip:ld:fe":case"bip:pop:fe":case"bip:b:fe":case"bip:b:pfe":a();
        return;
        case"bip:g:bi":case"bip:hg:bi":case"bip:fly:bi":case"bip:ld:bi":case"bip:b:bi":case"bip:pop:bi":s();
        return;
        case"bip:g:bo:1":case"bip:hg:o1":case"bip:fly:o1":case"bip:ld:o1":case"bip:b:o1":case"bip:pop:o1":li(e);
        return;
        case"bip:g:bo:2":case"bip:hg:o2":case"bip:fly:o2":case"bip:ld:o2":case"bip:b:o2":case"bip:pop:o2":li(e);
        return;
        case"bip:g:bo:3":case"bip:hg:o3":case"bip:fly:o3":case"bip:ld:o3":case"bip:b:o3":case"bip:pop:o3":li(e);
        return;
        case"bip:g:bo:h":case"bip:hg:oh":case"bip:fly:oh":case"bip:ld:oh":case"bip:b:oh":case"bip:pop:oh":li(e);
        return;
        case"bip:g:bo:dp":rt("DP");
        return;
        case"bip:g:bo:tp":D(LgSys({kind:"tp_placeholder"})),Fe.info("三杀请分步记各出局点；当前为占位日志。");
        return;
        case"bip:fly:bo:lo":Yt(e,"F");
        return;
        case"bip:ld:bo:lo":Yt(e,"L");
        return;
        case"bip:fly:bo:lof":Yt(e,"F");
        return;
        case"bip:ld:bo:lof":Yt(e,"L");
        return;
        case"bip:b:bo:ns":Yt(e,"G");
        return;
        case"bip:b:bo:pop":Yt(e,"F");
        return;
        case"bip:b:sac:fc":Yt(e,"FC");
        return;
        case"bip:g:dp":case"bip:hg:dp":case"bip:b:dp":rt("DP");
        return;
        case"bip:fly:dp":case"bip:ld:dp":case"bip:pop:dp":J("飞球/平飞/小飞的双杀请分别记录接杀与跑者出局；当前双杀流程只支持被迫进垒","warning");
        return;
        case"bip:g:tp":case"bip:hg:tp":case"bip:fly:tp":case"bip:ld:tp":case"bip:b:tp":case"bip:pop:tp":rt("TP");
        return;
        case"bip:pop:bo:po":Yt(e,"F");
        return;
        case"bip:pop:bo:pof":Yt(e,"F");
        return;
        default:Fe.info(`未识别的 Ball In Play 代码：${e}`)
      }
      
    }
    function nc(e){
      return e.startsWith("dk3:")?(jf(e),!0):e.startsWith("bip:")?(tc(e),!0):!1
    }
    function To(){
      return!!(l.needNextBatter||l.flow)
    }
    function $o(e){
      if(l.flow&&isChainFlow(l.flow)&&!settleChainIfReady())return warnFlowBusy(l.flow),void 0;
      if(!it.value){
        nextPitchCleanup();
        if(nc(e)){
          To()&&cs();
          return
        }
        switch(e){
          case"pitch:B":Wt("B");
          break;
          case"pitch:S":Wt("S");
          break;
          case"pitch:SM":Wt("SM");
          break;
          case"pitch:F":Wt("F");
          break;
          case"pitch:FOUL_TIP_OUT":go();
          break;
          case"pitch:HBP":Wt("HBP");
          break;
          case"pitch:INT_BALL":Wt("B");
          break;
          case"walk:IBB":Hf();
          break;
          case"play:G":rt("G");
          break;
          case"atk:F":rt("F");
          break;
          case"def:TAG":rt("TAG");
          break;
          case"def:DP":rt("DP");
          break;
          case"def:FC":rt("FC");
          break;
          case"evt:PK":Xt("PK");
          break;
          case"evt:CS":Xt("CS");
          break;
          case"evt:BK":Xt("BK");
          break;
          case"evt:WP":Xt("WP");
          break;
          case"evt:INT":Xt("INT");
          break;
          case"evt:OBST":Xt("OBST");
          break;
          case"evt:SB":Xt("SB");
          break;
          case"evt:ADVANCE":Xt("ADVANCE");
          break;
          case"evt:ADVANCE_FE":Xt("ADVANCE_FE");
          break;
          case"evt:COACH_TIMEOUT":Uf();
          break;
          case"off:H1":bt("H1",[]);
          break;
          case"off:H2":bt("H2",[]);
          break;
          case"off:H3":bt("H3",[]);
          break;
          case"off:HR":bt("HR",[]);
          break;
          case"off:IPHR":bt("IPHR",[]);
          break;
          case"play:SF":rt("SF");
          break;
          case"play:SH":rt("SH");
          break;
          case"play:E":rt("E");
          break;
          case"extra:CI":Zl(1,{
            tagFirstBaseRunnerFromCatcherInterference:!0
          }
          );
          break;
          case"extra:BATTER_OUT_OTHER":rt("F"),J("请选择完成接杀/封杀的守备员","info");
          break;
          case"puton:1":Zl(1);
          break;
          case"puton:2":Zl(2);
          break;
          case"puton:3":Zl(3);
          break;
          case"extra:PUT_ON":Fe.info("请在「保送上垒」子菜单选择进垒目标。");
          break;
          default:break
        }
        To()&&cs()
      }
      
    }
    function cs(){
      setTimeout(()=>gt(),0)
    }
    function settleRunnerOut(e){
      const a=e.runner,s=e.runnerBase,r=e.outAtBase??s,p=e.outType,g=a.id??a.name??"?",y=p==="tag"?"触杀":p==="pickoff"?"牵制":"封杀",C1=_i(e.steps??[]),m=Vt(C1[C1.length-1]),isCs=!!e.stealFail&&C1[0]==="C"&&C1.length>=1,catcherCsCredit=isCs&&C1.length>=2&&C1[C1.length-1]!=="C",reasonCn=isCs?"盗垒死 (CS)":`${y}出局`;
      l.flow=null,de(isCs?"盗垒死 (CS)":y+"出局"),beginPlayLedger(),pt(),l.runners[s]=null,yl(g,s,r),l.halfInningOuts.push(Gt(a,isCs?"盗垒死":y+"出局").trim()),l.outs++,Ipy(),Dn(C1),isCs&&(a.stats.batting.cs=(a.stats.batting.cs??0)+1),catcherCsCredit&&paceCatcherStat("catcherCs"),p==="pickoff"&&C1[0]==="P"&&creditPickoffAttempt(),recordPlayOut(C1,e.stealFail?"steal":(p??"tag"));
      // 本垒出局（同一 play、尚未投球、非盗垒/牵制）时按 9.08(c)/(d) 回撤上一打席的牺牲打
      r===4&&!isCs&&!e.stealFail&&revokeSacrificeOnRunnerOutAtHome(a);
      const b=C1.length>1?LgOut({reasonCn,runner:a,from:s,to:r,chain:LgNum(C1),outsCum:1,total:l.outs}):LgOut({reasonCn,runner:a,from:s,to:r,fielderCode:C1[0],fielder:m,outsCum:1,total:l.outs});
      D(b),chainTrail.value=[],battedTrail.value=null,chainAnimSeq+=1,chainDone.value=ballTargetOf(C1[C1.length-1]),Xn.value=chainDone.value.x,Yn.value=chainDone.value.y,markChainHl(chainDone.value.x,chainDone.value.y,!0),l.outs>=3&&(is(void 0,{
        runnerForceOut:p==="force"
      }
      ),Je("THIRD_OUT",b),Qe())
    }
    function ac(e){
      const t=l.flow;
      if(!t||!["RUNNER_OUT_TAG","RUNNER_OUT_FORCE"].includes(t.type)||!t.runner)return;
      Array.isArray(t.steps)||(t.steps=[]);
      if(t.stealFail&&t.steps.length===0&&e!=="C"){
        J("盗垒失败请先点捕手（C）发起传球链","warning");
        return
      }
      if(t.stealFail&&t.steps.length>0&&t.steps[t.steps.length-1]===e)return;
      if(t.steps.length>=hu){
        J(`单次最多记录 ${hu} 步传球，请「完成记录」收尾`,"warning");
        return
      }
      const a={
        x:Xn.value,y:Yn.value
      }
      ,s=ballTargetOf(e);
      t.steps.push(e),Array.isArray(t.stepActions)&&t.stepActions.push(null),t.steps.length===1?(ballAppearAt(s.x,s.y),markChainHl(s.x,s.y,!1)):s.x===a.x&&s.y===a.y?markChainHl(s.x,s.y,!0):(pushChainTrail(a,s),ballFlyTo(s.x,s.y,450),markChainHl(s.x,s.y,!1))
    }
    function lc(e){
      const t=l.flow;
      // #697：同一play内失误推进复用本 play 的失误事实，不再携带失误位置；其他失误原因仍必须有 errorPos。
      if(!t||t.type!=="ADVANCE_FE"||t.advanceFeStep!=="pick_target"||!t.runner||(t.errorPos==null&&t.advanceFeReasonId!=="safe_same_err"))return;
      const a=t.runnerBase??0;
      if(e<=a)return;
      if(!va(a,e,Ei.value)){
        J("前方垒位有人，请先处理前位跑者","warning");
        return
      }
      const s=t.runner,r=t.errorPos!=null?Vt(t.errorPos):null,p={
        1:"一垒",2:"二垒",3:"三垒",4:"本垒"
      }
      ,g=s.id??s.name??"?";
      const credit=shouldCreditError(t.advanceFeReasonId);
      l.flow=null,de(t.advanceFeReasonId?"跑者失误推进":"暴传失误推进"),pt();
      const credited=credit&&creditFieldingError(r);
      const y=t.errorPos!=null?It[t.errorPos]??t.errorPos:null,b=t.errorPos==null?(t.advanceFeReasonCn??"失误推进"):iu(t.advanceFeReasonId,y)+(credited?errorCreditNote([t.errorPos]):""),w=Se.value;
      // 牵制暴传推进同样是一次牵制企图；拖拽直接选「牵制失误推进」也走这里
      t.advanceFeReasonId==="safe_pk_err"&&creditPickoffAttempt(),a>0&&(l.runners[a]=null),e===4?(s.stats.batting.r=(s.stats.batting.r??0)+1,ls(1,{runner:s,pitcher:w??void 0,origin:"ERROR",runCause:"ERROR"}),D(LgErr({reasonCn:b,runnerName:s.name,to:"本垒得分"}),t.advanceFeReasonCn)):(l.runners[e]=s,D(LgErr({reasonCn:b,runnerName:s.name,to:p[e]}),t.advanceFeReasonCn)),Je("ADVANCE_FE",`${b}，${s.name} ${e===4?"进本垒得分":`进${p[e]}`}`),Ge([{
        playerId:g,from:a,to:e
      }
      ]),Qa(!1)
    }
    function ic(){
      const e=l.flow;
      if(!e||e.type!=="E"||!e.steps?.length){
        J("请先点选至少一名失误责任守备员","warning");
        return
      }
      if(e.errorMode==="foul_error"){
        l.flow=null,Wt("F");
        for(const t of e.steps)creditFieldingError(Vt(t));
        D(LgFoulErr({chainText:`${e.steps.map(t=>It[t]??t).join("→")}${errorCreditNote(e.steps)}`})),l.flow=null,pt();
        return
      }
      if(e.phase==="pick_error"){
        J("请先点「下一步」选择落点","warning");
        return
      }
      const chain=Array.isArray(e.chain)?[...e.chain]:[],chainOuts=Array.isArray(e.chainOuts)?[...e.chainOuts]:[];
      bt("E",[...e.steps],Sr(e),chain.length||chainOuts.length?{
        ...chain.length?{
          chain
        }
        :{},...chainOuts.length?{
          chainOuts
        }
        :{}
      }:void 0),l.flow=null,pt()
    }
    function nextErrorStep(){
      const e=l.flow;
      if(!e||e.type!=="E"||e.phase!=="pick_error")return;
      if(!e.steps?.length){
        J("请先点选至少一名失误责任守备员","warning");
        return
      }
      l.flow={
        type:"BIP_HIT_PENDING",resolveType:"E",errorSteps:[...e.steps],errorMulti:!!e.multiError,...(e.bipCode?{
          bipCode:e.bipCode
        }:{})
      }
      ,pt(),J("请拖动或点击守备位置标示球的落点","info")
    }
    function toggleErrorMulti(){
      const e=l.flow;
      if(!e||e.type!=="E")return;
      e.multiError=!e.multiError;
      pt(),J(e.multiError?"已切换多失误模式：继续点选其他失误责任者，各记 1E；再点已选守备员可取消":"已切回单选：当前选择保留，点其他守备员将替换全部","info")
    }
    function ms(){
      na(),clearChainVisual();
      const e=l.flow;
      if(e?.type==="DK3_FIELDER_PICK"){
        l.flow=null,pt();
        return
      }
      if(e?.type==="BIP_HIT_PENDING"){
        Fo();
        return
      }
      if($e.value.length===0){
        J("无法取消","warning");
        return
      }
      const t=$e.value.pop();
      Ne.value.push({
        game:Wl(),teams:Xl(),lineup:Yl(),nextAction:t.nextAction,lastAction:t.nextAction,log:[...ke.value],atBatSummaries:Kl(),playEvents:JSON.parse(JSON.stringify(f.playEvents)),playEventsComplete:earnedRunPlayEventsTrusted,runLedger:snapshotRunLedger()
      }
      ),Ne.value.length>Fs&&Ne.value.shift(),xi(()=>{
        ns(t)
      }
      ),Ii()
    }
    function Ro(e,t){
      if(performance.now()<tSuppressClick){
        tSuppressClick=0,t&&t.stopPropagation&&t.stopPropagation();
        return
      }
      if(liveBenchConsumePendingClicks({
        kind:"fielder",code:e
      }
      ))return;
      const a=l.flow;
      if(a?.type==="BIP_HIT_PENDING"){
        if(a.resolveType==="HR"&&!["LF","CF","RF","XF1","XF2"].includes(e)){
          J("全垒打仅可选择外野落点（LF/CF/RF）","warning");
          return
        }
        const s=pi[e];
        if(!s){
          J("无效的守备位置","warning");
          return
        }
        const hr=isHrPendingFlow(a),hp=hr?LgProjectHrLanding(s.x,s.y,e):s,r=eu(hp.x,hp.y),p=hr?"deep":tu(hp.y,r);
        fs(r,hp.x,hp.y,p,hr?LgHrFieldPos(e):e);
        return
      }
      if(a?.type==="ADVANCE_FE"&&a.advanceFeStep==="pick_fielder"){
        if(a.errorPos=e,pt(),a.outAtBase!=null){
          a.advanceFeStep="pick_target",lc(a.outAtBase);
          return
        }
        a.advanceFeStep="pick_target";
        return
      }
      if(a?.type==="RUNNER_OUT_TAG"||a?.type==="RUNNER_OUT_FORCE"){
        ac(e);
        return
      }
      if(a?.type==="PICKOFF_OUT"){
        const P0=resolveFieldingCreditTarget(e,Vt(e),Se.value);
        if(!P0){
          J("无效的守备位置","warning");
          return
        }
        const P1=a.runner,P2=a.runnerBase;
        l.flow=null,beginPlayLedger(),pt(),l.runners[P2]=null,yl(P1.id??P1.name??"?",P2,P2+1),l.halfInningOuts.push(Gt(P1,"牵制出局").trim()),l.outs++,Ipy(),recordPlayOut(["P",e],"pickoff");
        P0.stats?.fielding&&(P0.stats.fielding.po=(P0.stats.fielding.po??0)+1,accrueFieldingPlay(P0.stats.fielding,e,{po:1}));
        // 牵制出局：接球触杀者若不是投手本人，投手补记助杀 A（同一人不能既 PO 又 A）
        creditPickoffAttempt(),Number(P0?.id)!==Number(Se.value?.id)&&Se.value?.stats?.fielding&&(Se.value.stats.fielding.a=(Se.value.stats.fielding.a??0)+1,accrueFieldingPlay(Se.value.stats.fielding,"P",{a:1}));
        const P3=LgPickoff({
          pitcher:Se.value,runner:P1,from:P2,fielderCode:e,fielder:P0,chain:["P",e],outsCum:1,total:l.outs
        }).lines;
        D(P3[0],void 0,{
          lines:P3.slice(1)
        }
        ),l.outs>=3&&(is(void 0,{
          
        }
        ),Je("THIRD_OUT",P3[0]),Qe());
        return
      }
      if(a?.type==="CATCH_BACK_DP"){
        const Q0=Vt(e);
        if(!Q0){
          J("无效的守备位置","warning");
          return
        }
        const Q1=a.runner,Q2=a.runnerBase;
        l.flow=null,de("接杀回传"),beginPlayLedger(),pt(),l.runners[Q2]=null,yl(Q1.id??Q1.name??"?",Q2,a.outAtBase??Q2),l.halfInningOuts.push(Gt(Q1,"出局").trim()),l.outs++,Ipy();
        // 接杀回传本垒出局：牺牲高飞未得分，按 9.08(d) 回撤
        (a.outAtBase??Q2)===4&&revokeSacrificeOnRunnerOutAtHome(Q1);
        const cbChain=[a.catchPos??"P",e];
        creditDoublePlayFielders(cbChain),l.playOut=null;
        for(const fielding of LgCatchBackStats(cbChain[0],e)){
          const player=resolveFieldingCreditTarget(fielding.pos,Vt(fielding.pos),Se.value);
          if(player?.stats?.fielding){
            player.stats.fielding.po=(player.stats.fielding.po??0)+fielding.po;
            player.stats.fielding.a=(player.stats.fielding.a??0)+fielding.a;
            accrueFieldingPlay(player.stats.fielding,fielding.pos,{po:fielding.po,a:fielding.a})
          }
        }
        const cbLines=LgCatchBackDp({catchCode:cbChain[0],catcher:Vt(cbChain[0]),tagCode:e,tagger:Q0,runner:Q1,from:Q2,to:a.outAtBase??Q2,outsCum:1,total:l.outs}).lines;
        D(cbLines[0],void 0,{lines:cbLines.slice(1)}),l.outs>=3&&(Je("THIRD_OUT",cbLines[2]),Qe());
        return
      }
      if(a?.type==="DK3_FIELDER_PICK"){
        if(isDk3ChainFlow(a)){
          // #696：失误阶段先维护失误责任守备员列表（可多选，再点取消），进入传球链后再记录传球
          if(a.dk3Phase==="error"){
            const list=Array.isArray(a.errorFielders)?a.errorFielders:[];
            if(!list.includes(e)&&list.length>=hu){
              J(`单次最多记录 ${hu} 名失误责任者`,"warning");
              return
            }
            a.errorFielders=selectErrorFielder(a.errorFielders,e,!0),pt();
            return
          }
          if(a.steps.length>=hu){
            J(`单次最多记录 ${hu} 步传球，请「完成记录」收尾`,"warning");
            return
          }
          const s={
            x:Xn.value,y:Yn.value
          }
          ,r=ballTargetOf(e);
          a.steps.push(e),r.x===s.x&&r.y===s.y?markChainHl(r.x,r.y,!0):(pushChainTrail(s,r),ballFlyTo(r.x,r.y,450),markChainHl(r.x,r.y,!1)),pt();
          return
        }
        Jf(e);
        return
      }
      if(a?.type==="CS"&&a.selectRunner===!1&&a.runner&&a.runnerBase!=null){
        const s=a.outAtBase??Math.min(4,(a.runnerBase??0)+1),r={
          2:["2B","SS"],3:["3B","SS"],4:["C"]
        }
        [s]??[];
        if(!r.includes(e)){
          J(`盗垒死 (CS) 时，刺杀者应为 ${r.map(m=>It[m]??m).join("、")}（跑垒员从${a.runnerBase===1?"一":a.runnerBase===2?"二":"三"}垒盗${s===2?"二":s===3?"三":"本"}垒）`,"warning");
          return
        }
        l.runners[a.runnerBase]=null,yl(a.runner.id??a.runner.name??"?",a.runnerBase,s),l.halfInningOuts.push(Gt(a.runner,"盗垒死").trim()),l.outs++,Ipy(),a.runner.stats.batting.cs=(a.runner.stats.batting.cs??0)+1,e!=="C"&&paceCatcherStat("catcherCs");
        const p=resolveFieldingCreditTarget(e,Vt(e),Se.value);
        p?.stats?.fielding&&(p.stats.fielding.po=(p.stats.fielding.po??0)+1,accrueFieldingPlay(p.stats.fielding,e,{po:1}));
        const g=LgCs({fielderPos:It[e]??e,runner:a.runner,from:a.runnerBase??1,to:s,outsCum:1,total:l.outs});
        recordPlayOut(["C",e],"steal"),D(g),l.flow=null,pt(),l.outs>=3&&(Je("THIRD_OUT",g),Qe());
        return
      }
      if(a&&!a.selectRunner&&a.type==="E"){
        if(a.phase==="chain"){
          Array.isArray(a.chain)||(a.chain=[]);
          if(a.chain.length>=hu){
            J(`单次最多记录 ${hu} 步传球，请「完成记录」收尾`,"warning");
            return
          }
          // #695 后续：球已落在守备员处，第一次点接球失误者时自动把落点守备员补为首传（4→3）
          const landing=chainLandingFielder(a)
          ,autoOrigin=!a.chain.length&&landing&&landing!==e&&(a.steps??[]).includes(e)?ballTargetOf(landing):null;
          autoOrigin&&a.chain.push(landing);
          const s=autoOrigin??{
            x:Xn.value,y:Yn.value
          }
          ,r=ballTargetOf(e)
          ,C0=a.chain.length;
          autoOrigin&&ballAppearAt(autoOrigin.x,autoOrigin.y);
          a.chain.push(e),C0===0?(ballAppearAt(r.x,r.y),markChainHl(r.x,r.y,!1)):r.x===s.x&&r.y===s.y?markChainHl(r.x,r.y,!0):(pushChainTrail(s,r),ballFlyTo(r.x,r.y,450),markChainHl(r.x,r.y,!1)),pt();
          return
        }
        Array.isArray(a.steps)||(a.steps=[]);
        if(a.multiError&&a.steps.length>=hu&&!a.steps.includes(e)){
          J(`单次最多记录 ${hu} 名失误责任者，请点「下一步」或取消`,"warning");
          return
        }
        a.steps=selectErrorFielder(a.steps,e,!!a.multiError);
        if(!a.steps.length)a.multiError=!1;
        Array.isArray(a.stepActions)&&(a.stepActions=a.steps.map(()=>null));
        pt();
        return
      }
      if(a&&!a.selectRunner&&ho.has(a.type)){
        yo(a);
        if(a.steps.length>=hu){
          J(`单次最多记录 ${hu} 步传球，请「完成记录」收尾`,"warning");
          return
        }
        const s={
          x:Xn.value,y:Yn.value
        }
        ,r=ballTargetOf(e)
        ,C0=a.steps.length;
        a.steps.push(e),Array.isArray(a.stepActions)&&a.stepActions.push(null),ru.has(a.type)&&C0===0?(ballAppearAt(r.x,r.y),markChainHl(r.x,r.y,!1)):r.x===s.x&&r.y===s.y?markChainHl(r.x,r.y,!0):(pushChainTrail(s,r),ballFlyTo(r.x,r.y,450),markChainHl(r.x,r.y,!1)),(a.type==="DP"||a.type==="TP")&&pt()
      }
      else if(!a){
        if(nn.value)return;
        Za("fielder",Vt(e)??Nf(e)??null,l.isTop?"home":"away",{
          pos:e
        }
        );
        return
      }
      
    }
    function vs(e){
      if(liveBenchConsumePendingClicks({
        kind:"base",base:e
      }
      ))return;
      const t=l.runners[e],a=l.flow;
      if(a?.type==="ADVANCE"&&a.selectRunner){
        a.runner=t,a.runnerBase=e,a.selectRunner=!1;
        return
      }
      if(a?.type==="ADVANCE_FE"&&a.selectRunner&&t){
        a.runner=t,a.runnerBase=e,a.selectRunner=!1,a.advanceFeStep="pick_fielder";
        return
      }
      if(a?.type==="OBST"&&a.selectRunner){
        a.runner=t,a.runnerBase=e,a.selectRunner=!1;
        return
      }
      if(a?.type==="INT"&&a.selectRunner){
        l.runners[e]=null,Bt(Gt(t,"妨碍守备出局"));
        const s=isEnglishUi.value?`${t.name}: runner interference out`:`${t.name}: 跑垒员妨碍守备出局`;
        D(s),l.flow=null,l.outs>=3&&(Je("THIRD_OUT",s),Qe());
        return
      }
      if(a?.type==="PK"&&a.selectRunner){
        a.runner=t,a.runnerBase=e,a.selectRunner=!1;
        return
      }
      if(!t){
        if(!a){
          if(nn.value)return;
          if(substitutionMode.value){J(lgText("liveGame.sub.modeBusy"),"warning");return}
          Za("setRunner",null,l.isTop?"away":"home",{
            base:e
          }
          )
        }
        return
      }
      if(a?.selectRunner&&a.type==="SB")e<3&&!l.runners[e+1]?(l.runners[e+1]=t,l.runners[e]=null,t.stats.batting.sb=(t.stats.batting.sb??0)+1,paceCatcherStat("catcherSb"),D(LgSteal({name:t.name}))):e===3&&(l.runners[3]=null,ls(1,{runner:t,pitcher:Se.value,origin:"NORMAL",runCause:"STOLEN_BASE"}),t.stats.batting.r=(t.stats.batting.r??0)+1,t.stats.batting.sb=(t.stats.batting.sb??0)+1,paceCatcherStat("catcherSb"),D(LgSteal({name:t.name,home:!0}))),l.flow=null;
      else if(a?.selectRunner&&a.type==="CS"){
        a.runner=t,a.runnerBase=e,a.selectRunner=!1;
        return
      }
      if(!a&&t){
        if(nn.value)return;
        const s=l.isTop?"away":"home";
        (s==="away"?ae.value:ye.value).length===0&&J(lgText("liveGame.sub.benchEmpty"),"info"),sc(e,s,t)
      }
      
    }
    function sc(e,t,a){
      gt(),He(()=>{
        ta=performance.now()+520,Za("pinchRunner",a,t,{
          base:e
        }
        )
      }
      )
    }
    function Kt(){
      On.value=!1,Ga.value=null,Qt.value=null,Va.value=null
    }
    function rc(){
      const e=sa.value;
      sa.value=null,e&&Za(e.mode,e.oldPlayer,e.teamKey,{
        base:e.base??void 0,pos:e.pos??void 0
      }
      )
    }
    function gs(){
      Ma.value=!1,rc()
    }
    // #693：未进换人模式就点球员时，红字前补该球员的球队/姓名/背号/守备位置/棒次
    function buildSubstitutionPlayerHint(player,teamKey,options){
      if(!player)return"";
      const isHome=teamKey==="home";
      const side=isHome?lgText("liveGame.team.home"):lgText("liveGame.team.away");
      const teamName=isHome?xt.value?.name:At.value?.name;
      const pos=options?.pos||player.position||"";
      let posText="";
      if(pos){
        const posKey=`liveGame.lineup.position.${pos}`,localizedPos=lgText(posKey);
        posText=localizedPos&&localizedPos!==posKey?`${localizedPos}(${pos})`:(It[pos]??pos)
      }
      const lineup=isHome?q.value:X.value;
      const orderIndex=Array.isArray(lineup)?lineup.findIndex(row=>String(row?.id)===String(player.id)):-1;
      const orderText=orderIndex>=0?lgText("liveGame.sub.playerInfoOrder",{n:orderIndex+1}):"";
      const playerText=`${player.name??"--"} #${player.number??"-"}`;
      return[teamName?`${side} ${teamName}`:side,playerText,posText,orderText].filter(Boolean).join(" · ")
    }
    // #693：点击提示条以外的地方，清除可外部关闭的红字提示（不干扰流程自带操作按钮）。
    // 用 click 而不是 pointerdown：pointerdown 里移除提示条会让比分条塌陷，同一击的 click 落空。
    function handleFlowNoticeOutsideClick(event){
      if(!flowDismiss.value)return;
      if(event.target instanceof Element&&event.target.closest(".les-flow-card, .live-bench-card"))return;
      pt()
    }
    As(()=>{
      document.addEventListener("click",handleFlowNoticeOutsideClick,!0)
    }
    ),yu(()=>{
      document.removeEventListener("click",handleFlowNoticeOutsideClick,!0)
    }
    );
    function Za(e,t,a,s){
      if(substitutionModeBusy.value)return;   // 提交换人过程中不再打开任何换人浮层
      // 换人入口一律收口到换人模式（setRunner 属补跑者纠偏，不算换人）
      if(!substitutionMode.value&&e!=="setRunner"){
        const meta=buildSubstitutionPlayerHint(t,a,s);
        J(meta?lgText("liveGame.sub.needModeShort"):lgText("liveGame.sub.needMode"),"warning",{meta,dismissOnOutside:!0});
        return
      }
      mt.value=e,Ga.value=t,ia.value=a,Qt.value=s?.base??null,Va.value=s?.pos??null,wt(),On.value=!0,He(()=>{
        ta=performance.now()+520
      }
      )
    }
    async function oc(e){
      if(substitutionMode.value){Fe.warning(lgText("liveGame.sub.appendBlocked"));return}
      const t=e??ia.value;
      sa.value=On.value?{
        mode:mt.value,oldPlayer:Ga.value,teamKey:ia.value,base:Qt.value,pos:Va.value
      }
      :null,Xi.value=t;
      const a=t==="away"?_.awayTeamId:_.homeTeamId;
      if(!a){
        J(lgText("liveGame.sub.rosterIncomplete"),"warning"),sa.value=null;
        return
      }
      la.value=!0;
      try{
        const r=await vt(a);
        t==="away"?Ue.value=r:Sn.value=r
      }
      catch(r){
        Fe.error(r?.message??lgText("liveGame.sub.loadRosterFailed")),la.value=!1,sa.value=null;
        return
      }
      la.value=!1;
      const s=Rr.value;
      if(s.length===0){
        J(lgText("liveGame.sub.noPlayers"),"warning"),sa.value=null;
        return
      }
      On.value&&Kt(),Ua.value=s[0]?.id??"",Ma.value=!0
    }
    function uc(){
      if(substitutionMode.value){Fe.warning(lgText("liveGame.sub.appendBlocked"));return}
      const e=Xi.value,t=e==="away"?_.awayTeamId:_.homeTeamId;
      if(!t)return;
      const a=Ua.value,s=String(a),{
        roster:r,lineup:p,bench:g,team:m,unavail:unRef
      }
      =Ee(e),y=r.value,b=p.value,w=g.value;
      if(b.some(T=>String(T.id)===s)||Number(Ee(e).fpRow.value?.id)===Number(s)){
        Fe.warning(lgText("liveGame.sub.alreadyOnField"));
        return
      }
      const P=y.find(T=>String(T.id)===s);
      if(!P){
        Fe.warning(lgText("liveGame.sub.playerNotFound"));
        return
      }
      const un=unRef.value,inBench=w.find(T=>String(T.id)===s);
      if(inBench){
        if(!un.some(id=>Number(id)===Number(P.id))){
          Fe.warning(lgText("liveGame.sub.alreadyOnBench"));
          return
        }
        unRef.value=un.filter(id=>Number(id)!==Number(P.id)),gs(),Fe.success(lgText("liveGame.sub.playerRestored",{name:P.name}));
        return
      }
      const A=[...w,{
        ...P,teamId:t,position:"",stats:P.stats??Pt()
      }
      ];
      g.value=A,m.bench=A,un.some(id=>Number(id)===Number(P.id))&&(unRef.value=un.filter(id=>Number(id)!==Number(P.id))),gs(),Fe.success(lgText("liveGame.sub.playerAddedBench",{name:P.name}))
    }
    function ri(e){
      const{
        lineup:t,bench:a,team:s
      }
      =Ee(e);
      s.roster=t.value,s.bench=a.value
    }
    // 首个守位（#446）：上场时记录一次，之后场上换位不覆盖；DH/PH/EP 视为未上场防守
    function firstFieldPositionOf(e,t){
      return normalizeFieldPos(e?.firstPosition)||normalizeFieldPos(t)||""
    }
    function ensureFirstFieldPositions(){
      // 开赛前阵容还能改：首个守位跟着当前守位走；开赛后冻结。
      // 开赛后只有「该队正在守备」的场上球员才补首个守位：代打/代跑虽占着
      // 被换下者的守位、但还没真正上场防守，不能提前记入守备表。
      const started=!!F.value,homeDefending=l.isTop===!0,awayDefending=l.isTop===!1;
      for(const[e,t]of[[q.value,homeDefending],[X.value,awayDefending]])for(const a of e??[]){
        if(!a)continue;
        const s=normalizeFieldPos(a.position);
        if(!started){
          a.firstPosition=s||"";
          continue
        }
        const o=normalizeFieldPos(a.firstPosition);
        a.firstPosition=o||(t?s||"":"")
      }
      for(const e of[ye.value,ae.value])for(const t of e??[]){
        if(!t)continue;
        t.firstPosition=started?normalizeFieldPos(t.firstPosition)||"":""
      }
    }
    function ensureStartingPositions(){
      // 先发守备位：开赛前按当前阵容守位写入；开赛后冻结，换位/替补不再改写
      const started=!!F.value;
      for(const e of[q.value,X.value])for(const t of e??[]){
        if(!t)continue;
        if(!started){
          t.startingPosition=normalizeFieldPos(t.position)||"";
          continue
        }
        // 开赛后冻结；undefined/null 表示旧快照未知，保留未知，避免空串回写清空历史值
        if(t.startingPosition!=null)t.startingPosition=normalizeFieldPos(t.startingPosition)||""
      }
      for(const e of[ye.value,ae.value])for(const t of e??[]){
        if(!t)continue;
        if(!started){t.startingPosition="";continue}
        if(t.startingPosition!=null)t.startingPosition=normalizeFieldPos(t.startingPosition)||""
      }
      if(!started){
        // DH 制纯先发投手不在打线：守备投手行与名单对象补 P
        for(const[e,t]of[[O.value,De.value],[te.value,xe.value]]){
          if(e==null)continue;
          if(t)t.startingPosition="P";
          const a=[...q.value,...X.value,...ye.value,...ae.value].find(s=>Number(s.id)===Number(e));
          if(a)a.startingPosition="P"
        }
      }
    }
    function pc(e,t){
      return`投手 ${e} 更换为 ${t}`
    }
    function fc(e,t,a,s,r,p){
      return`${e} ${t} 换为 ${a}，${s} ${r} 换为 ${p}`
    }
    function xo(e,t,a){
      return`${e} ${t} 换为 ${a}`
    }
    // P3 · #226：被换下球员守备局数结清注记（fielding.ip>0 时；名 (#N) 口径）
    function fieldingIpNote(p){
      const ip=p?.stats?.fielding?.ip??0;
      return ip>0?LgIpNote(logPlayerName(p),ip):""
    }
    // P 位持有人变更时的统一投手同步（#205）：fpId 落位 → ft 同步守备投手行 → Ka 刷新 → 换投日志
    // 三路径共用（板凳替换/DH 制换投、守备组互换涉 P、非 DH 制 P 位替换），保证任何实际投球者单独记账
    function syncFieldingPitcher(e,t,P,ipNote){
      const{
        bench:r,lineup:p,fpId:g
      }
      =Ee(e),T=g.value,Yp=[...p.value,...r.value].find(j=>Number(j.id)===Number(T)),Y=Yp?logPlayerName(Yp):t?logPlayerName(t):"上一任投手";
      assignPitcherOrder(substitutionModePlayers(Ee(e)),P.id),g.value=Number(P.id),ft(e),Ka(),D((T!=null&&Number(P.id)!==Number(T)?pc(Y,logPlayerName(P)):`投手 ${logPlayerName(P)} 登板`)+(ipNote??""))
    }
    function cc(e){
      if(substitutionModeBusy.value)return;   // 提交进行中拒绝执行，避免净变化之外的本地改动
      // 兜底：任何换人执行路径在模式外都必须拒绝（含换守备位置）
      if(!substitutionMode.value&&mt.value!=="setRunner"){
        J(lgText("liveGame.sub.needModeShort"),"warning",{dismissOnOutside:!0});
        return
      }
      if(substitutionMode.value&&substitutionModeCommitFailed.value){J(lgText("liveGame.sub.lastFailed"),"warning");return}
      const t=Ga.value,a=ia.value,s=typeof e.id=="string"?Number(e.id):e.id,{
        bench:r,lineup:p,fpId:g
      }
      =Ee(a),m=[...r.value],y=p.value;
      if(N.value==="SOFTBALL"){
        const ctx=Ee(a);
        if(!softballReentryOn.value&&effectiveUnavailable(a).map(Number).includes(s)){
          J(lgText("liveGame.sub.playerUnavailable"),"warning");
          return
        }
        if(softballReentryOn.value&&((mt.value==="fielder"&&!e.groupKey)||mt.value==="pinchHit"||mt.value==="pinchRunner")){
          const reentry=validateReentrySlot({
            team:{starterIds:ctx.lineupStarterIds.value,slotHistory:ctx.slotSubHistory.value},playerId:s,
            targetSlot:y.findIndex(P=>Number(P.id)===Number(t?.id)),text:lgText
          }
          );
          if(!reentry.ok){
            J(reentry.error,"warning");
            return
          }
        }
      }
      if(mt.value==="fielder"){
        const b=(Va.value??t?.position??"").toString().toUpperCase();
        if(!b)return;
        if(e.groupKey==="fielders"){
          const T=y.find(j=>Number(j.id)===Number(s))??substitutionModePlayers(Ee(a)).find(j=>Number(j.id)===Number(s))??null;
          if(!T||t&&T.id===t.id)return;
          const Y=(T.position??"").toString().toUpperCase();
          // 大谷规则：投手兼DH仍在投手位时，禁止 P ↔ 野手互换（保留 DH）
          if(ohtaniRuleOn.value&&(b==="P"||Y==="P")){
            const dh=y.find(player=>Nn(player.position)==="DH");
            if(dh&&Number(dh.id)===Number(g.value)){
              J(lgText("liveGame.sub.ohtaniSwapBlocked"),"warning");
              return
            }
          }
          // 投手已在打序（垒球 11 人 / P+DH）时，P↔野手只是普通守位互换，不走棒球取消 DH 流程
          if(t&&!oa(y)&&y.some(player=>Nn(player.position)==="DH")&&(b==="P"||Y==="P")){
            if(!substitutionMode.value){
              J(lgText("liveGame.sub.pitcherFielderSwap"),"warning");
              return
            }
            const pitcher=b==="P"?t:T,fielder=b==="P"?T:t;
            if(pitcher&&fielder&&Number(pitcher.id)!==Number(fielder.id)){
              confirmSwapWithDh(a,pitcher.id,fielder.id);
              return
            }
          }
          de("换守备");
          const P=b==="P"?T:Y==="P"&&t?t:null;
          T.position=b,t&&(t.position=Y),D(t&&Y&&Y!==b?fc(b,logPlayerName(t),Y,Y,logPlayerName(T),b):t?xo(b,logPlayerName(t),logPlayerName(T)):`${b} ${logPlayerName(T)} 补位`),ri(a),P?syncFieldingPitcher(a,b==="P"?t:T,P):Y==="P"&&!t&&(g.value=null,ft(a),Ka()),Kt();
          return
        }
        const w=m.findIndex(T=>Number(T.id)===Number(s));
        if(w<0)return;
        const P=m[w];
        if(b==="P"&&!oa(y)){
          de("换投"),Ki(a,t),syncFieldingPitcher(a,t,P,fieldingIpNote(t)),!substitutionMode.value&&t&&t.id&&!r.value.some(T=>Number(T.id)===Number(t.id))&&!y.some(T=>Number(T.id)===Number(t.id))&&(r.value=[...r.value,{...t,position:"",lastPosition:t.position||"P"}],ri(a)),Kt();
          return
        }
        de("换守备");
        const A=t?y.findIndex(T=>Number(T.id)===Number(t.id)):-1;
        if(r.value=m.filter((T,Y)=>Y!==w),A>=0)_r(a,A,t.id),r.value.push({
          ...t,position:"",lastPosition:t.position??"",stats:t.stats??Pt()
        }
        ),Ki(a,t),y[A]={
          ...P,position:b,firstPosition:firstFieldPositionOf(P,b),stats:P.stats
        };
        else{
          const T=y.findIndex(j=>String(j.position??"").toUpperCase()===b),Y=y.findIndex(j=>!String(j.position??"").trim());
          T>=0?y[T]={
            ...P,position:b,firstPosition:firstFieldPositionOf(P,b),stats:P.stats
          }
          :Y>=0?y[Y]={
            ...P,position:b,firstPosition:firstFieldPositionOf(P,b),stats:P.stats
          }
          :y.push({
            ...P,position:b,firstPosition:firstFieldPositionOf(P,b),stats:P.stats
          }
          )
        }
        D(t?xo(b,logPlayerName(t),logPlayerName(P))+(b==="P"?"":fieldingIpNote(t)):`${b} ${logPlayerName(P)} 补位`),ri(a),b==="P"&&syncFieldingPitcher(a,t,P,fieldingIpNote(t)),Kt();
        return
      }
      if(mt.value==="pinchRunner"){
        if(!t)return;
        const b=Qt.value;
        if(!b)return;
        const w=m.findIndex(A=>Number(A.id)===Number(s));
        if(w<0)return;
        const P=m[w];
        de("代跑"),r.value=m.filter((A,T)=>T!==w),r.value.push({
          ...t,position:"",lastPosition:t.position??"",stats:t.stats??Pt()
        }
        ),Ki(a,t);
        const slot=y.findIndex(A=>Number(A.id)===Number(t.id));
        if(slot>=0){
          _r(a,slot,t.id);
          const aPos=y[slot].position??t.position??"";
          y[slot]={
            ...P,position:aPos,stats:P.stats??Pt()
          }
          
        }
        const prevRunner=l.runners[b];
        l.runners[b]={
          ...P,position:"",origin:prevRunner?.origin,responsiblePitcherId:prevRunner?.responsiblePitcherId
        }
        ,ri(a),D(LgSub({kind:"run",inName:P.name,outName:t.name})+fieldingIpNote(t)),Kt();
        return
      }
      if(mt.value==="pinchHit"){
        if(!t)return;
        const b=m.findIndex(A=>Number(A.id)===Number(s));
        if(b<0)return;
        const w=m[b],keepAsPitcher=ohtaniRuleOn.value&&g.value!=null&&Number(g.value)===Number(t.id)&&Nn(t.position)==="DH";
        de("代打"),r.value=m.filter((A,T)=>T!==b),keepAsPitcher||r.value.push({
          ...t,position:"",lastPosition:t.position??"",stats:t.stats??Pt()
        }
        ),Ki(a,t);
        const P=y.findIndex(A=>Number(A.id)===Number(t.id));
        P>=0&&_r(a,P,t.id),P>=0&&(y[P]={
          ...w,position:t.position,stats:w.stats
        }
        ),keepAsPitcher&&(()=>{
          const ctx=Ee(a),un=ctx.unavail;
          un.value=(un.value??[]).filter(id=>Number(id)!==Number(t.id)),ft(a),mergeRowStats(ctx.fpRow.value,t.stats)
        }
        )(),ri(a),D(LgSub({kind:"hit",inName:w.name,outName:t.name})+fieldingIpNote(t)),Kt();
        return
      }
      if(mt.value==="setRunner"){
        // 设置跑者属于纠偏：模式内禁止（与点击空垒口径一致），避免被净变化 diff 忽略
        if(substitutionMode.value){
          J(lgText("liveGame.sub.setRunnerBlocked"),"warning");
          return
        }
        const b=Qt.value;
        if(!b)return;
        let w=null;
        if(e.groupKey==="lineup")w=y.find(P=>Number(P.id)===Number(s))??null;
        else{
          const P=m.findIndex(A=>Number(A.id)===Number(s));
          P>=0&&(w=m[P])
        }
        if(!w)return;
        de(`设置跑者-${fi(b)}`);
        for(const P of[1,2,3])P!==b&&l.runners[P]?.id===w.id&&(l.runners[P]=null);
        l.runners[b]={
          ...w,position:"",origin:"NORMAL",responsiblePitcherId:Number(Se.value?.id)>0?Number(Se.value.id):null
        }
        ,D(LgSetRunner({name:w.name,baseCn:fi(b)})),Kt();
        return
      }
      
    }
    /* ---------------- 换人事务模式（#444 后续）：两次点击之间只按 before/after 净变化提交 ----------------
       进入时冻结两队 lineup/bench/先发槽/换人史/不可再上；期间沿用既有 cc() 做调整，
       结束时按打序槽位 diff，忽略中间犹豫/纠错，只把净变化写入统计与换人事件。 */
    const substitutionModeDhCards=$(()=>["away","home"].flatMap(side=>{
      const ctx=Ee(side),dh=ctx.lineup.value.find(p=>Nn(p.position)==="DH");
      return dh?[{
        side,player:dh,teamName:substitutionModeTeamName(side)
      }]:[]
    }
    ));
    function substitutionModeTeamName(side){
      return side==="away"?(At.value?.name??lgText("liveGame.team.away")):(xt.value?.name??lgText("liveGame.team.home"))
    }
    function substitutionModeClone(value){return value==null?null:JSON.parse(JSON.stringify(value))}
    function captureSubstitutionTeam(side){
      const ctx=Ee(side),teamId=Number(side==="away"?_.awayTeamId:_.homeTeamId)||0;
      return{
        teamId,
        lineup:substitutionModeClone(ctx.lineup.value),
        bench:substitutionModeClone(ctx.bench.value),
        fpId:ctx.fpId.value==null?null:Number(ctx.fpId.value),
        fpRow:ctx.fpRow.value?substitutionModeClone(ctx.fpRow.value):null,
        unavailable:Array.from(new Set((ctx.unavail.value??[]).map(Number).filter(id=>Number.isFinite(id)&&id>0))),
        starterIds:Array.isArray(ctx.lineupStarterIds.value)?[...ctx.lineupStarterIds.value]:Array(12).fill(null),
        slotHistory:Array.isArray(ctx.slotSubHistory.value)?ctx.slotSubHistory.value.map(row=>Array.isArray(row)?[...row]:[]):Array.from({
          length:12
        }
        ,()=>[])
      }
      
    }
    function ensureSubstitutionStarters(side){
      const ctx=Ee(side),ids=ctx.lineupStarterIds.value;
      if(Array.isArray(ids)&&ids.some(v=>v!=null))return;
      ctx.lineupStarterIds.value=Array.from({
        length:12
      }
      ,(_,i)=>{
        const id=Number(ctx.lineup.value[i]?.id);
        return Number.isFinite(id)&&id>0?id:null
      }
      )
    }
    function enterSubstitutionMode(){
      if(!F.value){
        J(lgText("liveGame.sub.gameNotStarted"),"warning");
        return
      }
      if(l.isGameEnd){
        J(lgText("liveGame.sub.gameEnded"),"warning");
        return
      }
      if(tf.value){
        J(tf.value,"warning");
        return
      }
      // 换人模式需看清野手背号：清掉上一球残留的球图标/传球高亮/轨迹，避免遮挡
      clearChainVisual();
      ensureSubstitutionStarters("away"),ensureSubstitutionStarters("home");
      substitutionModeBefore.value={
        away:captureSubstitutionTeam("away"),home:captureSubstitutionTeam("home"),runners:substitutionModeClone(l.runners)
      }
      ,substitutionModeHistoryBase.value=$e.value.slice(),substitutionModeLogBase.value=ke.value.slice(),substitutionModeCommitFailed.value=!1,de("换人模式"),substitutionModeUndoEntry.value=$e.value[$e.value.length-1]??null,substitutionMode.value=!0,subLogMuted(!0),rotationDraft.value="",subBenchSheetSide.value="defense",subBenchSheetOpen.value=!0,liveBenchClearPending(),Fe.info(lgText("liveGame.sub.modeEnabled"))
    }
    function toggleSubstitutionMode(){
      if(substitutionModeBusy.value)return;
      substitutionMode.value?finishSubstitutionMode():enterSubstitutionMode()
    }
    function restoreSubstitutionTeam(side,before){
      const ctx=Ee(side);
      ctx.lineup.value=substitutionModeClone(before.lineup),ctx.bench.value=substitutionModeClone(before.bench),ctx.fpId.value=before.fpId,ctx.fpRow.value=before.fpRow?substitutionModeClone(before.fpRow):null,ctx.unavail.value=[...before.unavailable],ctx.lineupStarterIds.value=[...before.starterIds],ctx.slotSubHistory.value=before.slotHistory.map(row=>[...row]),ri(side),ft(side),Ka()
    }
    function exitSubstitutionMode(){
      substitutionMode.value=!1,subLogMuted(!1),subBenchSheetOpen.value=!1,liveBenchClearPending(),substitutionModeBefore.value=null,substitutionModeHistoryBase.value=null,substitutionModeLogBase.value=null,substitutionModeUndoEntry.value=null,substitutionModeBusy.value=!1,substitutionModeTransactionId.value=null,substitutionModeCommitFailed.value=!1
    }
    function cancelSubstitutionMode(){
      if(!substitutionMode.value||substitutionModeBusy.value)return;
      const before=substitutionModeBefore.value;
      before&&(restoreSubstitutionTeam("away",before.away),restoreSubstitutionTeam("home",before.home),before.runners&&applySubstitutionRunners(before.runners)),Array.isArray(substitutionModeLogBase.value)&&(ke.value=[...substitutionModeLogBase.value]),Array.isArray(substitutionModeHistoryBase.value)&&($e.value=[...substitutionModeHistoryBase.value]),Ne?.value&&(Ne.value=[]),exitSubstitutionMode(),Fe.info(lgText("liveGame.sub.modeDisabled"))
    }
    function substitutionModeAfter(){
      return{
        away:captureSubstitutionTeam("away"),home:captureSubstitutionTeam("home")
      }
      
    }
    function substitutionModeRebindRunner(snapshot){
      if(!snapshot)return null;
      const id=Number(snapshot.id);
      if(!Number.isFinite(id)||id<=0)return snapshot;
      for(const side of["away","home"]){
        const ctx=Ee(side),hit=ctx.lineup.value.find(p=>Number(p.id)===id)??ctx.bench.value.find(p=>Number(p.id)===id)??(ctx.fpRow.value&&Number(ctx.fpRow.value.id)===id?ctx.fpRow.value:null);
        if(hit)return{
          ...hit,origin:snapshot.origin,responsiblePitcherId:snapshot.responsiblePitcherId
        }
      }
      return snapshot
    }
    function applySubstitutionRunners(snapshot){
      l.runners={
        1:substitutionModeRebindRunner(snapshot?.[1]),2:substitutionModeRebindRunner(snapshot?.[2]),3:substitutionModeRebindRunner(snapshot?.[3])
      }
    }
    // 换下球员（含 DH 队仅换投的旧投手）回落到板凳并灰显；不含重复、不覆盖已有在席
    function ensureSubstitutedOutBench(side,before,diff){
      const ctx=Ee(side),activeIds=new Set([...ctx.lineup.value,...ctx.bench.value,ctx.fpRow.value].filter(Boolean).map(p=>Number(p.id))),candidates=[...(before?.lineup??[]),...(before?.bench??[]),before?.fpRow].filter(Boolean),outs=[];
      for(const s of diff?.substitutions??[])s.outPlayerId&&!activeIds.has(Number(s.outPlayerId))&&outs.push({id:Number(s.outPlayerId),pos:s.outPosition});
      const pc=diff?.pitchingChange;
      pc?.outPlayerId&&!activeIds.has(Number(pc.outPlayerId))&&outs.push({id:Number(pc.outPlayerId),pos:"P"});
      let added=!1;
      for(const item of outs){
        if(activeIds.has(item.id))continue;
        const src=candidates.find(p=>Number(p.id)===item.id);
        if(!src)continue;
        ctx.bench.value=[...ctx.bench.value,{...substitutionModeClone(src),position:"",lastPosition:item.pos||src.position||""}],activeIds.add(item.id),added=!0
      }
      added&&ri(side)
    }
    function applySubstitutionNet(side,net){
      const ctx=Ee(side);
      ctx.lineupStarterIds.value=[...net.starterIds],ctx.slotSubHistory.value=net.slotHistory.map(row=>[...row]),ctx.unavail.value=[...net.unavailable];
      for(const[id,pos]of net.outPositions){
        const p=ctx.bench.value.find(x=>Number(x.id)===Number(id));
        p&&(p.lastPosition=pos)
      }
      ri(side)
    }
    function substitutionModeHtml(lines){
      return lines.map(line=>String(line).replace(/[&<>"']/g,ch=>({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
      }
      )[ch])).join("<br>")
    }
    function newSubstitutionTransactionId(){
      try{
        if(typeof crypto!=="undefined"&&crypto.randomUUID)return crypto.randomUUID()
      }
      catch{
        
      }
      return"sub-"+Date.now()+"-"+Math.random().toString(36).slice(2,10)
    }
    async function finishSubstitutionMode(){
      if(!substitutionMode.value||substitutionModeBusy.value)return;
      const before=substitutionModeBefore.value;
      if(!before){
        cancelSubstitutionMode();
        return
      }
      const after=substitutionModeAfter(),sides=["away","home"],diffs=sides.map(side=>diffTeamState(before[side],after[side],{
        gameMode:N.value
      }
      ));
      if(!diffs.some(diff=>diff.hasChanges)){
        before.away&&restoreSubstitutionTeam("away",before.away),before.home&&restoreSubstitutionTeam("home",before.home),before.runners&&applySubstitutionRunners(before.runners),Array.isArray(substitutionModeLogBase.value)&&(ke.value=[...substitutionModeLogBase.value]),Array.isArray(substitutionModeHistoryBase.value)&&($e.value=[...substitutionModeHistoryBase.value]),exitSubstitutionMode(),Fe.info(lgText("liveGame.sub.noChanges"));
        return
      }
      // 关闭再上场时，同一事务内被换下者不得以其他槽位/投手身份再上（净 diff 会同时含 out/in，绕过 unavailable）
      if(findReentryInTransaction(diffs,{reentryAllowed:softballReentryAllowed()})){
        J(lgText("liveGame.sub.reentryBlockedInTransaction"),"warning");
        return
      }
      for(const side of sides){
        const check=Er(after[side].lineup,N.value);
        if(!check.ok){
          J(lgLocale.value==="zh-CN"?(check.msg??lgText("liveGame.sub.lineupIncomplete")):lgText("liveGame.sub.lineupIncomplete"),"warning");
          return
        }
      }
      const lines=[];
      diffs.forEach((diff,index)=>lines.push(...summarizeTeamDiff(diff,substitutionModeTeamName(sides[index]),lgText)));
      // 中间操作日志已静音：提交成功后只保留换人前的日志 + 净变化结果
      const logBase=Array.isArray(substitutionModeLogBase.value)?[...substitutionModeLogBase.value]:null;
      try{
        await LgConfirm(substitutionModeHtml(lines),lgText("liveGame.sub.confirmSubstitution"),{
          dangerouslyUseHTMLString:!0,confirmButtonText:lgText("liveGame.sub.submitSubstitution"),cancelButtonText:lgText("liveGame.sub.keepAdjusting"),type:"warning",draggable:!0
        }
        )
      }
      catch{
        return
      }
      substitutionModeBusy.value=!0;
      try{
        const transactionId=substitutionModeTransactionId.value??newSubstitutionTransactionId();substitutionModeTransactionId.value=transactionId;
        const events=buildSubstitutionEvents(diffs,{
          transactionId,inning:l.inning,topBottom:l.isTop?"top":"bottom"
        }
        );
        for(let index=0;
        index<sides.length;
        index++){
          const side=sides[index],net=applyNetTeamState(before[side],after[side],diffs[index],{
            sport:N.value,reentryAllowed:softballReentryAllowed()
          }
          );
          applySubstitutionNet(side,net),ensureSubstitutedOutBench(side,before[side],diffs[index])
        }
        Array.isArray(substitutionModeHistoryBase.value)&&($e.value=substitutionModeUndoEntry.value?[...substitutionModeHistoryBase.value,substitutionModeUndoEntry.value]:[...substitutionModeHistoryBase.value]),Ne?.value&&(Ne.value=[]),logBase&&(ke.value=logBase),subLogMuted(!1),lines.slice().reverse().forEach(_line=>D(_line)),subLogMuted(!0),await hs({
          throwOnError:!0,fromSubstitutionMode:!0,substitutions:events
        }
        ),exitSubstitutionMode(),Fe.success(lgText("liveGame.sub.submitted"))
      }
      catch(e){
        logBase&&(ke.value=logBase),subLogMuted(!0),Fe.error(e?.message??lgText("liveGame.sub.submitFailed")),substitutionModeCommitFailed.value=!0,substitutionModeBusy.value=!1
      }
      
    }
    function substitutionModePlayers(ctx){
      return[...ctx.lineup.value,...ctx.bench.value,...(ctx.roster.value??[]),ctx.fpRow.value].filter(Boolean)
    }
    function seedPitcherOrdersFromStats(stats){
      for(const side of["away","home"])seedPitcherOrders(substitutionModePlayers(Ee(side)),stats?.list)
    }
    function ensureInitialPitcherOrders(){
      for(const side of["away","home"]){
        const ctx=Ee(side),id=Number(ctx.fpId.value);
        id>0&&assignPitcherOrder(substitutionModePlayers(ctx),id)
      }
    }
    function substitutionTeamForDhRule(side){
      const ctx=Ee(side);
      return{
        lineup:ctx.lineup.value,bench:ctx.bench.value,roster:ctx.roster.value,fpRow:ctx.fpRow.value,starterIds:ctx.lineupStarterIds.value
      }
    }
    function opponentPlayersForDhRule(side){
      return substitutionModePlayers(Ee(side==="away"?"home":"away"))
    }
    function dhRuleForSide(side){
      return canCancelDh({
        team:substitutionTeamForDhRule(side),opponentPlayers:opponentPlayersForDhRule(side),sport:N.value,text:lgText
      })
    }
    function appendDhRuleWarning(lines,rule){
      rule.ok||lines.push("",lgText("liveGame.sub.ruleWarning",{warning:rule.warning}))
    }
    function substitutionModeDhBlocked(){
      if(!substitutionMode.value||substitutionModeBusy.value)return!0;
      if(!substitutionModeCommitFailed.value)return!1;
      J(lgText("liveGame.sub.lastFailed"),"warning");
      return!0
    }
    // 大谷规则：识别“DH 就是先发投手/当前投手”的球队；仍任投手时 stillPitching=true
    function ohtaniDhInfo(side){
      if(!ohtaniRuleOn.value)return null;
      const ctx=Ee(side),dh=ctx.lineup.value.find(p=>Nn(p.position)==="DH");
      if(!dh)return null;
      const dhId=Number(dh.id),stillPitching=dhId===Number(ctx.fpId.value);
      const starter=side==="away"?awayStarterFpId.value:homeStarterFpId.value;
      return stillPitching||dhId===Number(starter)?{stillPitching}:null
    }
    function applyCancelDh(side){
      if(substitutionModeDhBlocked())return!1;
      const ctx=Ee(side),dhIndex=ctx.lineup.value.findIndex(p=>Nn(p.position)==="DH");
      if(dhIndex<0){
        J(lgText("liveGame.sub.noDh"),"warning");
        return!1
      }
      const dh=ctx.lineup.value[dhIndex],fpId=Number(ctx.fpId.value);
      const pitcher=ctx.fpRow.value&&Number(ctx.fpRow.value.id)===fpId?ctx.fpRow.value:ctx.bench.value.find(p=>Number(p.id)===fpId)??ctx.roster.value.find(p=>Number(p.id)===fpId);
      if(!pitcher){
        J(lgText("liveGame.sub.noPitcher"),"warning");
        return!1
      }
      if(ctx.lineup.value.some(p=>Number(p.id)===Number(pitcher.id))){
        J(lgText("liveGame.sub.pitcherInOrder"),"warning");
        return!1
      }
      _r(side,dhIndex,dh.id),ctx.bench.value=ctx.bench.value.filter(p=>Number(p.id)!==Number(pitcher.id)).concat([{
        ...dh,position:"",lastPosition:dh.position??"DH",stats:dh.stats??Pt()
      }
      ]),ctx.unavail.value=(ctx.unavail.value??[]).filter(id=>Number(id)!==Number(pitcher.id)),ctx.lineup.value[dhIndex]={
        ...pitcher,position:"P",firstPosition:firstFieldPositionOf(pitcher,"P"),stats:pitcher.stats??Pt()
      }
      ,ctx.fpId.value=Number(pitcher.id),ctx.fpRow.value=null,ri(side),ft(side),Ka(),D(LgSys({kind:"dh_cancel",detail:isEnglishUi.value?`${logPlayerName(dh)} leaves; pitcher ${logPlayerName(pitcher)} enters the batting order`:`${logPlayerName(dh)} 换下，投手 ${logPlayerName(pitcher)} 进入打序`}));
      return!0
    }
    async function requestCancelDh(side){
      if(substitutionModeDhBlocked())return;
      const ohtani=ohtaniDhInfo(side);
      if(ohtani){
        J(ohtani.stillPitching
          ?lgText("liveGame.sub.dhBlockedOhtani")
          :lgText("liveGame.sub.dhBlockedFormerDh"),"warning");
        return
      }
      const ctx=Ee(side);
      if(oa(ctx.lineup.value)){
        J(lgText("liveGame.sub.dhCancelPitcherInOrder"),"warning");
        return
      }
      const rule=dhRuleForSide(side);
      if(!rule.ok)try{
        await LgConfirm(substitutionModeHtml([rule.warning]),lgText("liveGame.sub.confirmCancelDhRule"),{
          dangerouslyUseHTMLString:!0,confirmButtonText:lgText("liveGame.sub.stillCancel"),cancelButtonText:lgText("liveGame.sub.back"),type:"warning",draggable:!0
        }
        )
      }
      catch{
        return
      }
      applyCancelDh(side)
    }
    async function confirmSwapWithDh(side,pitcherId,fielderId){
      if(substitutionModeDhBlocked())return;
      const ctx=Ee(side),dhIndex=ctx.lineup.value.findIndex(p=>Nn(p.position)==="DH"),dh=dhIndex>=0?ctx.lineup.value[dhIndex]:null;
      const fielderInLineup=ctx.lineup.value.find(p=>Number(p.id)===Number(fielderId));
      const pitcher=substitutionModePlayers(ctx).find(p=>Number(p.id)===Number(pitcherId));
      if(!dh||!fielderInLineup||!pitcher){
        J(lgText("liveGame.sub.cannotConfirmSwap"),"warning");
        return
      }
      const rule=dhRuleForSide(side),fielderPos=Nn(fielderInLineup.position),lines=[
        lgText("liveGame.sub.cancelDhHeader"),
        lgText("liveGame.sub.dhSwapOut",{dh:logPlayerName(dh)}),
        lgText("liveGame.sub.pitcherEntersLineup",{pitcher:logPlayerName(pitcher),n:dhIndex+1}),
        lgText("liveGame.sub.swapFieldPositions",{pitcher:logPlayerName(pitcher),fielder:logPlayerName(fielderInLineup),pos:fielderPos||"-"})
      ];
      appendDhRuleWarning(lines,rule);
      try{
        await LgConfirm(substitutionModeHtml(lines),lgText("liveGame.sub.confirmCancelDhSwap"),{
          dangerouslyUseHTMLString:!0,confirmButtonText:lgText("liveGame.sub.confirmCancelDhSwapOk"),cancelButtonText:lgText("liveGame.sub.back"),type:"warning",draggable:!0
        }
        )
      }
      catch{
        return
      }
      if(!applyCancelDh(side))return;
      const pitcherInLineup=ctx.lineup.value.find(p=>Number(p.id)===Number(pitcherId));
      if(!pitcherInLineup){
        J(lgText("liveGame.sub.swapFailed"),"warning");
        return
      }
      const targetPos=Nn(fielderInLineup.position);
      pitcherInLineup.position=targetPos,fielderInLineup.position="P",D(fc("P",logPlayerName(pitcherInLineup),targetPos,targetPos,logPlayerName(fielderInLineup),"P")),ri(side),syncFieldingPitcher(side,pitcherInLineup,fielderInLineup),Kt()
    }
    // 普通 DH：DH 拖到守备位 → DH 上场守备并取消 DH；DH 留原打序，被替换野手退场，投手进其打序位
    async function confirmDhEnterDefense(side,dhPlayer,targetCode){
      if(substitutionModeDhBlocked())return;
      if(side!==cr()){
        J(lgText("liveGame.sub.onlyFieldingSide"),"warning");
        return
      }
      if(ohtaniDhInfo(side)){
        J(lgText("liveGame.sub.ohtaniNoMove"),"warning");
        return
      }
      const code=String(targetCode??"").toUpperCase();
      if(!code){
        J(lgText("liveGame.sub.selectPosition"),"warning");
        return
      }
      const ctx=Ee(side),dhIndex=ctx.lineup.value.findIndex(p=>Nn(p.position)==="DH"),dh=dhIndex>=0?ctx.lineup.value[dhIndex]:null;
      if(!dh||String(dh.id)!==String(dhPlayer?.id)){
        J(lgText("liveGame.sub.dhChanged"),"warning");
        return
      }
      // 投手已在打序（垒球 11 人 / P+DH）：DH 拖到守备位是互换守位，不取消 DH
      if(oa(ctx.lineup.value)){
        const targetIndex=ctx.lineup.value.findIndex(p=>Nn(p.position)===code);
        const target=targetIndex>=0?ctx.lineup.value[targetIndex]:null;
        if(!target||targetIndex===dhIndex){
          J(lgText("liveGame.sub.targetEmpty"),"warning");
          return
        }
        const oldPitcher=code==="P"?target:null;
        de("换守备"),dh.position=code,dh.firstPosition=firstFieldPositionOf(dh,code),target.position="DH",D(fc("DH",logPlayerName(dh),code,code,logPlayerName(target),"DH"));
        if(code==="P"){
          ctx.fpRow.value=null;
          syncFieldingPitcher(side,oldPitcher,dh)
        }
        ri(side),Kt();
        return
      }
      if(code==="P"){
        const fpId=Number(ctx.fpId.value),pitcher=ctx.fpRow.value&&Number(ctx.fpRow.value.id)===fpId?ctx.fpRow.value:ctx.bench.value.find(p=>Number(p.id)===fpId)??ctx.roster.value.find(p=>Number(p.id)===fpId);
        if(!pitcher){
          J(lgText("liveGame.sub.noPitcher"),"warning");
          return
        }
        const rule=dhRuleForSide(side),lines=[
          lgText("liveGame.sub.cancelDhHeader"),
          lgText("liveGame.sub.dhToPitcher",{dh:logPlayerName(dh),n:dhIndex+1}),
          lgText("liveGame.sub.originalPitcherOut",{pitcher:logPlayerName(pitcher)}),
          lgText("liveGame.sub.loseDh")
        ];
        appendDhRuleWarning(lines,rule);
        try{
          await LgConfirm(substitutionModeHtml(lines),lgText("liveGame.sub.confirmCancelDhPitch"),{
            dangerouslyUseHTMLString:!0,confirmButtonText:lgText("liveGame.sub.confirmCancelDhPitchOk"),cancelButtonText:lgText("liveGame.sub.back"),type:"warning",draggable:!0
          }
          )
        }
        catch{
          return
        }
        ctx.lineup.value[dhIndex]={...dh,position:"P",firstPosition:firstFieldPositionOf(dh,"P"),stats:dh.stats??Pt()};
        ctx.fpId.value=Number(dh.id);
        // 原投手立即标为已换下，替补席灰显不可选（与提交后的 unavailable 一致）
        const oldPitcherId=Number(pitcher.id);
        oldPitcherId>0&&!(ctx.unavail.value??[]).map(Number).includes(oldPitcherId)&&(ctx.unavail.value=[...(ctx.unavail.value??[]),oldPitcherId]);
        // 保留旧 fpRow，让 ft() 回收旧投手并重新指向新的 P 行
        ri(side),ft(side),Ka(),D(LgSys({kind:"dh_cancel",detail:isEnglishUi.value?`${logPlayerName(dh)} moves to P; original pitcher ${logPlayerName(pitcher)} leaves`:`${logPlayerName(dh)} 转为 P，原投手 ${logPlayerName(pitcher)} 退场`})),Kt();
        return
      }
      const fielderIndex=ctx.lineup.value.findIndex(p=>Nn(p.position)===code),fielder=fielderIndex>=0?ctx.lineup.value[fielderIndex]:null;
      if(!fielder||fielderIndex===dhIndex){
        J(lgText("liveGame.sub.targetEmpty"),"warning");
        return
      }
      const fpId=Number(ctx.fpId.value),pitcher=ctx.fpRow.value&&Number(ctx.fpRow.value.id)===fpId?ctx.fpRow.value:ctx.bench.value.find(p=>Number(p.id)===fpId)??ctx.roster.value.find(p=>Number(p.id)===fpId);
      if(!pitcher){
        J(lgText("liveGame.sub.noPitcher"),"warning");
        return
      }
      const rule=dhRuleForSide(side),lines=[
        lgText("liveGame.sub.cancelDhHeader"),
        lgText("liveGame.sub.dhToField",{dh:logPlayerName(dh),pos:code,n:dhIndex+1}),
        lgText("liveGame.sub.fielderOut",{fielder:logPlayerName(fielder)}),
        lgText("liveGame.sub.pitcherEntersOrder",{pitcher:logPlayerName(pitcher),n:fielderIndex+1})
      ];
      appendDhRuleWarning(lines,rule);
      try{
        await LgConfirm(substitutionModeHtml(lines),lgText("liveGame.sub.confirmCancelDhDefense"),{
          dangerouslyUseHTMLString:!0,confirmButtonText:lgText("liveGame.sub.confirmCancelDhDefenseOk"),cancelButtonText:lgText("liveGame.sub.back"),type:"warning",draggable:!0
        }
        )
      }
      catch{
        return
      }
      _r(side,fielderIndex,pitcher.id);
      ctx.lineup.value[dhIndex]={...dh,position:code,firstPosition:firstFieldPositionOf(dh,code),stats:dh.stats??Pt()};
      ctx.lineup.value[fielderIndex]={...pitcher,position:"P",firstPosition:firstFieldPositionOf(pitcher,"P"),stats:pitcher.stats??Pt()};
      ctx.bench.value=ctx.bench.value.filter(p=>Number(p.id)!==Number(pitcher.id));
      ctx.bench.value.some(p=>Number(p.id)===Number(fielder.id))||(ctx.bench.value=[...ctx.bench.value,{...fielder,position:"",lastPosition:code,stats:fielder.stats??Pt()}]);
      ctx.fpId.value=Number(pitcher.id),ctx.fpRow.value=null;
      ri(side),ft(side),Ka(),D(LgSys({kind:"dh_cancel",detail:isEnglishUi.value?`${logPlayerName(dh)} moves to ${code}; pitcher ${logPlayerName(pitcher)} enters the No.${fielderIndex+1} slot`:`${logPlayerName(dh)} 转为 ${code}，投手 ${logPlayerName(pitcher)} 进入第${fielderIndex+1}棒打序`})),Kt()
    }
    /* ---------------- 守备轮转速记（#478 扩展）：输入闭环数字串一次完成多位置轮转 ----------------
       纯规则（闭环解析/占用校验/置换表）在 utils/liveSubRotation.js（含单测）；此处只做页内接线。
       仅调整守备位置（P 参与时同步守备投手行）；有 DH 且含 1 号位时沿用既有取消 DH 确认。 */
    function rotationPitcher(side){
      const ctx=Ee(side),fpId=Number(ctx.fpId.value);
      if(ctx.fpRow.value)return ctx.fpRow.value;
      if(fpId>0){
        const fromBench=ctx.bench.value.find(p=>Number(p.id)===fpId),fromLineup=ctx.lineup.value.find(p=>Number(p.id)===fpId);
        if(fromBench)return fromBench;
        if(fromLineup)return fromLineup
      }
      return ctx.lineup.value.find(p=>Nn(p.position)==="P")??null
    }
    function rotationTeamEntries(side){
      const ctx=Ee(side),entries=ctx.lineup.value.map(p=>({
        id:Number(p.id),position:Nn(p.position)
      }
      )).filter(entry=>entry.position);
      if(!entries.some(entry=>entry.position==="P")){
        const pitcher=rotationPitcher(side),id=Number(pitcher?.id);
        id>0&&entries.push({
          id,position:"P"
        })
      }
      return entries
    }
    function applyFieldRotationMoves(side,moves){
      const ctx=Ee(side),byId=new Map(ctx.lineup.value.map(p=>[Number(p.id),p])),oldPitcher=rotationPitcher(side);
      if(moves.some(move=>!byId.has(Number(move.id))))return!1;
      de("守备轮转");
      for(const move of moves)byId.get(Number(move.id)).position=move.to;
      ri(side);
      const intoPitcher=moves.find(move=>move.to==="P");
      intoPitcher&&syncFieldingPitcher(side,oldPitcher,byId.get(Number(intoPitcher.id)));
      return!0
    }
    async function applyFieldRotation(){
      if(!substitutionMode.value){
        J(lgText("liveGame.sub.needModeShort"),"warning",{dismissOnOutside:!0});
        return
      }
      if(substitutionModeBusy.value){
        J(lgText("liveGame.sub.busyWait"),"warning");
        return
      }
      if(substitutionModeCommitFailed.value){
        J(lgText("liveGame.sub.lastFailed"),"warning");
        return
      }
      const parsed=parseFieldRotation(rotationDraft.value,lgText);
      if(!parsed.ok){
        Fe.warning(parsed.error);
        return
      }
      const side=cr(),ctx=Ee(side),lineup=ctx.lineup.value,hasDh=lineup.some(p=>Nn(p.position)==="DH"),includesPitcher=parsed.codes.includes("P"),hasPitcherInOrder=lineup.some(p=>Nn(p.position)==="P");
      let check=buildFieldRotationMoves(parsed.digits,rotationTeamEntries(side),lgText);
      if(!check.ok){
        Fe.warning(check.error);
        return
      }
      // 垒球 11 人：投手已在打序，含 1 号位也是普通守位轮转；棒球打线已有投手时无法取消 DH，直接拒绝
      if(hasDh&&includesPitcher&&hasPitcherInOrder&&N.value!=="SOFTBALL"){
        Fe.warning(lgText("liveGame.sub.rotationHasPitcher"));
        return
      }
      if(hasDh&&includesPitcher&&!hasPitcherInOrder){
        const rule=dhRuleForSide(side),dh=lineup.find(p=>Nn(p.position)==="DH"),pitcher=rotationPitcher(side),lines=[
          lgText("liveGame.sub.rotationCancelDh"),
          lgText("liveGame.sub.rotationDhOut",{dh:logPlayerName(dh)}),
          lgText("liveGame.sub.rotationPitcherLineup",{pitcher:pitcher?logPlayerName(pitcher):lgText("liveGame.sub.currentPitcher")}),
          lgText("liveGame.sub.rotationLine",{rotation:formatFieldRotation(parsed.codes,lgText)})
        ];
        appendDhRuleWarning(lines,rule);
        try{
          await LgConfirm(substitutionModeHtml(lines),lgText("liveGame.sub.confirmRotation"),{
            dangerouslyUseHTMLString:!0,confirmButtonText:lgText("liveGame.sub.confirmRotationOk"),cancelButtonText:lgText("liveGame.sub.back"),type:"warning",draggable:!0
          }
          )
        }
        catch{
          return
        }
        if(!applyCancelDh(side))return;
        check=buildFieldRotationMoves(parsed.digits,rotationTeamEntries(side),lgText);
        if(!check.ok){
          Fe.warning(check.error);
          return
        }
      }
      if(!applyFieldRotationMoves(side,check.moves)){
        Fe.warning(lgText("liveGame.sub.rotationFailed"));
        return
      }
      liveBenchClearPending(),rotationDraft.value="",Fe.success(lgText("liveGame.sub.rotationApplied",{rotation:formatFieldRotation(check.codes,lgText)}))
    }
    /* ---------------- 替补席拖拽换人（#293）：进攻/防守替补席 + 点选点放 + 守备互拖互换 ----------------
       纯规则（替补过滤/落点解析/合法性矩阵）在 utils/liveSubDrag.js（含单测）；此处只做页内接线。
       手势沿用页内既有指针拖拽口径（长按 220ms / 触摸 280ms）；执行统一走 cc()（与换人浮层同一记账路径）。 */
    const liveBenchPendingCard=x(null);   // 待放置：{ player, side, teamKey } | null
    const liveBenchDragUi=x(null);        // 拖拽界面态：{ mode, sourceKind, side, playerId, sourcePos, moved, x, y, label }
    const liveBenchHoverHit=x(null);      // 拖拽中当前悬停的合法落点
    const liveLineupHoverId=$(()=>liveBenchHoverHit.value?.kind==="lineup"?Number(liveBenchHoverHit.value.playerId):null);
    let liveBenchDragSession=null;        // 拖拽会话（卡 / 守备员）
    let liveBenchDragEndAt=0;             // 拖拽结束时间戳：抑制浏览器补发的 click
    function liveBenchTeamKey(side){
      return side==="offense"?(l.isTop?"away":"home"):(l.isTop?"home":"away")
    }
    function liveBenchTeamName(side){
      return liveBenchTeamKey(side)==="away"?(At.value?.name??lgText("liveGame.team.away")):(xt.value?.name??lgText("liveGame.team.home"))
    }
    function liveBenchItems(side){
      const teamKey=liveBenchTeamKey(side),{bench:benchRef,fpRow:fpRowRef}=Ee(teamKey),pitcherId=Number(fpRowRef.value?.id)||0;
      const bench=(Array.isArray(benchRef.value)?benchRef.value:[]).filter(p=>pitcherId<=0||Number(p.id)!==pitcherId);
      return buildLiveBenchItems(bench,effectiveUnavailable(teamKey),N.value,softballReentryAllowed())
    }
    const liveBenchOffenseItems=$(()=>liveBenchItems("offense")),liveBenchDefenseItems=$(()=>liveBenchItems("defense")),liveBenchEmptyTextValue=$(()=>softballReentryAllowed()?lgText("liveGame.benchPanel.emptySoftball"):lgText("liveGame.benchPanel.empty"));
    // 换人被禁的原因：文案复用既有 tf（口径不漂移），追加「跑垒待确认（ge）」与「三出局后需先确认半局结束」
    function liveBenchSubBlockedReason(){
      if(substitutionModeBusy.value)return lgText("liveGame.sub.busyWait");
      if(substitutionModeCommitFailed.value)return lgText("liveGame.sub.lastFailed");
      if(tf.value)return tf.value;
      if(ge.value!=null)return lgText("liveGame.sub.disabledRunnerConfirm");
      if(l.needNextBatter)return lgText("liveGame.sub.disabledNeedHalf");
      return""
    }
    const liveBenchSubBlocked=()=>!!liveBenchSubBlockedReason();
    function liveBenchClearPending(){
      liveBenchPendingCard.value=null
    }
    function liveBenchTogglePending(player,side){
      if(player?.disabled)return;
      const e=liveBenchPendingCard.value;
      e&&String(e.player.id)===String(player.id)&&e.side===side?liveBenchClearPending():liveBenchPendingCard.value={player,side,teamKey:liveBenchTeamKey(side)}
    }
    // 执行换人：source={kind,player,code?}，hit=落点命中项；成功返回 true（统一走 cc 记账）
    function liveBenchApplyDrop(source,hit){
      if(!substitutionMode.value){J(lgText("liveGame.sub.needModeShort"),"warning",{dismissOnOutside:!0});return!1}
      if(source?.player?.disabled){J(lgText("liveGame.sub.playerUnavailable"),"warning");return!1}
      const blockReason=liveBenchSubBlockedReason();
      if(blockReason){
        J(blockReason,"warning");
        return!1
      }
      const oK=l.isTop?"away":"home",dK=l.isTop?"home":"away";
      if(source.kind==="offenseBench"){
        const action=liveSubDropAction("offenseBench",hit,{
          baseOccupied:hit.kind==="base"&&!!l.runners[hit.base]
        }
        );
        if(action==="pinchHit"){
          const target=hit.kind==="lineup"?Ll.value.find(p=>Number(p.id)===Number(hit.playerId)):be.value;
          if(!target)return!1;
          mt.value="pinchHit",Ga.value=target,ia.value=oK,Qt.value=null,Va.value=null
        }else if(action==="pinchRun")mt.value="pinchRunner",Ga.value=l.runners[hit.base],ia.value=oK,Qt.value=hit.base,Va.value=null;
        else if(action==="setRunner")mt.value="setRunner",Ga.value=null,ia.value=oK,Qt.value=hit.base,Va.value=null;
        else return!1;
        return cc({
          id:source.player.id
        }
        ),liveBenchClearPending(),!0
      }
      if(source.kind==="defenseBench"){
        if(liveSubDropAction("defenseBench",hit)!=="fieldReplace")return!1;
        mt.value="fielder",Ga.value=Vt(hit.code)??null,ia.value=dK,Qt.value=null,Va.value=hit.code,cc({
          id:source.player.id
        }
        ),liveBenchClearPending();
        return!0
      }
      if(source.kind==="fielder"){
        const targetPlayer=hit.kind==="fielder"?Vt(hit.code):null;
        const action=liveSubDropAction("fielder",hit,{
          samePlayer:!targetPlayer||String(targetPlayer.id)===String(source.player?.id)
        }
        );
        if(action==="benchSwap"){
          if(!substitutionMode.value||hit.side!=="defense")return!1;
          const targetBench=Ee(dK).bench.value.find(p=>Number(p.id)===Number(hit.playerId));
          if(!targetBench)return!1;
          mt.value="fielder",Ga.value=source.player,ia.value=dK,Qt.value=null,Va.value=source.code,cc({
            id:targetBench.id
          }
          ),liveBenchClearPending();
          return!0
        }
        if(action!=="fieldSwap")return!1;
        mt.value="fielder",Ga.value=source.player,ia.value=dK,Qt.value=null,Va.value=source.code,cc({
          id:targetPlayer.id,groupKey:"fielders"
        }
        ),liveBenchClearPending();
        return!0
      }
      return!1
    }
    // 待放置态消费场上点击：选中卡后点目标=直接换人（不弹原浮层）；非法目标=吞掉不动作
    function liveBenchConsumePendingClicks(hit){
      if(!substitutionMode.value)return!1;
      const card=liveBenchPendingCard.value;
      if(!card)return!1;
      if(l.flow||ge.value!=null||kt.value!=null||qe.value||lt.value)return!1;
      const src=card.side==="offense"?"offenseBench":"defenseBench";
      // 空垒不是换人目标（setRunner 属纠偏，模式内不可用）：交回场上点击处理，保留已选卡
      if(hit.kind==="base"&&!l.runners[hit.base])return!1;
      if(!liveSubTargetKinds(src).includes(hit.kind))return!0;
      if(card.teamKey!==liveBenchTeamKey(card.side)){
        liveBenchClearPending();
        return!0
      }
      return liveBenchApplyDrop({
        kind:src,player:card.player
      }
      ,hit),!0
    }
    // 场上可落目标矩形（拖起时快照；滚动/缩放作废）
    function liveBenchCollectFieldLayout(){
      const svg=Rn.value;
      if(!svg)return null;
      const toRect=(el)=>{
        const r=el.getBoundingClientRect();
        return{
          left:r.left,top:r.top,width:r.width,height:r.height
        }
      }
      ;
      const defEls=Array.from(svg.querySelectorAll(".defense-group > .defender-hit")),codes=Wr.value;
      const fielderRects=defEls.length===codes.length?defEls.map((el,i)=>({
        code:codes[i],rect:toRect(el)
      }
      )):[];
      const runEls=Array.from(svg.querySelectorAll(".runners-group > .runner-draggable-group")),bases=[1,2,3];
      const runnerRects=runEls.length===bases.length?runEls.map((el,i)=>({
        base:bases[i],rect:toRect(el)
      }
      )).filter(item=>!!l.runners[item.base]):[];
      const batterEl=svg.querySelector(".batter-at-plate-group");
      const benchRects=Array.from(document.querySelectorAll(".live-bench-card[data-player-id]:not([disabled])")).map(el=>{
        const rect=toRect(el);
        return{
          side:el.dataset.teamSide==="offense"?"offense":"defense",playerId:Number(el.dataset.playerId),rect
        }
      }
      ).filter(item=>Number.isFinite(item.playerId)&&item.playerId>0&&item.rect.width>0&&item.rect.height>0);
      // 打线栏有两份（左列 + iPad 固定栏）：逐实例按 Ll 棒次映射，隐藏栏因零尺寸自然被过滤
      const lineup=Ll.value,lineupRects=[];
      for(const rail of document.querySelectorAll(".live-lineup-rail")){
        const items=rail.querySelectorAll(".live-lineup-rail__item");
        for(let i=0;i<items.length;i++){
          const playerId=Number(lineup[i]?.id),rect=toRect(items[i]);
          if(Number.isFinite(playerId)&&playerId>0&&rect.width>0&&rect.height>0)lineupRects.push({
            playerId,rect
          })
        }
      }
      return{
        fielderRects,runnerRects,batterRect:batterEl?toRect(batterEl):null,benchRects,lineupRects
      }
    }
    function liveBenchInvalidateDragLayout(){
      liveBenchDragSession&&(liveBenchDragSession.layout=null)
    }
    function liveBenchBindDragListeners(session){
      const wait=session.pointerType==="touch"?U_:M_;
      session.timerId=window.setTimeout(()=>{
        liveBenchDragSession===session&&(session.armed=!0)
      }
      ,wait),window.addEventListener("scroll",liveBenchInvalidateDragLayout,!0),window.addEventListener("resize",liveBenchInvalidateDragLayout),window.addEventListener("blur",liveBenchBlurCancel),document.addEventListener("pointermove",liveBenchDragMove,!0),document.addEventListener("pointerup",liveBenchDragEnd,!0),document.addEventListener("pointercancel",liveBenchDragCancel,!0)
    }
    // 窗口失焦兜底：拿不到 pointerup/cancel 时也收尾（与既有链条拖拽 Yh 同法）
    function liveBenchBlurCancel(){
      liveBenchCleanupDrag()
    }
    function liveBenchCardPointerDown(player,side,event){
      if(player?.disabled||event.button!==0||liveBenchDragSession)return;
      if(!substitutionMode.value){
        const meta=buildSubstitutionPlayerHint(player,liveBenchTeamKey(side));
        J(lgText("liveGame.sub.needModeShort"),"warning",{meta,dismissOnOutside:!0});
        return
      }
      if(substitutionModeBusy.value)return;
      const session={
        mode:"card",sourceKind:side==="offense"?"offenseBench":"defenseBench",side,player,pointerId:event.pointerId,pointerType:event.pointerType,startX:event.clientX,startY:event.clientY,armed:!1,moved:!1,layout:null,timerId:0
      }
      ;
      liveBenchDragSession=session,liveBenchBindDragListeners(session)
    }
    // DH 卡片拖离：替代原「取消DH」按钮，拖出卡片槽位即取消 DH
    function liveBenchStartDhDrag(side,player,event){
      if(!substitutionMode.value||substitutionModeBusy.value||substitutionModeCommitFailed.value||event.button!==0||liveBenchDragSession)return;
      event.preventDefault();
      liveBenchClearPending();
      const session={
        mode:"card",sourceKind:"dhCard",side,player,pointerId:event.pointerId,pointerType:event.pointerType,startX:event.clientX,startY:event.clientY,armed:!0,moved:!1,layout:null,timerId:0,dhEl:event.currentTarget??null
      }
      ;
      liveBenchDragSession=session,liveBenchBindDragListeners(session)
    }
    function liveBenchStartFieldSwapDrag(pos,event){
      if(!substitutionMode.value||l.flow||liveBenchDragSession||event.button!==0||liveBenchSubBlocked())return!1;
      // 待放置态（已点选替补卡）：点击守备员应由 click 消费完成换人，不再启动守备员拖拽
      if(liveBenchPendingCard.value)return!1;
      const src=Vt(pos);
      if(!src)return!1;
      liveBenchClearPending();
      const z=za(pos);
      ce.value={
        pos,pointerId:event.pointerId,isDragging:!0,hasMoved:!1,currentX:z.x,currentY:z.y,startX:z.x,startY:z.y,mode:"subswap"
      }
      ,Mn(ce);
      const session={
        mode:"fielder",sourceKind:"fielder",side:"defense",player:src,code:pos,pointerId:event.pointerId,pointerType:event.pointerType,startX:event.clientX,startY:event.clientY,armed:!1,moved:!1,layout:null,timerId:0
      }
      ;
      return liveBenchDragSession=session,liveBenchBindDragListeners(session),!0
    }
    function liveBenchDragMove(event){
      const s=liveBenchDragSession;
      if(!s||event.pointerId!==s.pointerId||!s.armed)return;
      const dx=event.clientX-s.startX,dy=event.clientY-s.startY;
      if(!s.moved&&Math.abs(dx)+Math.abs(dy)<=5)return;
      s.moved=!0,event.preventDefault();
      if(s.sourceKind==="dhCard"){
        liveBenchDragUi.value={
          mode:"card",sourceKind:"dhCard",side:s.side,playerId:s.player?.id??null,sourcePos:"DH",moved:!0,x:event.clientX,y:event.clientY,label:`${s.player?.name??""} #${s.player?.number??"-"}`
        }
        ;
        if(s.side!==cr()||ohtaniDhInfo(s.side)){
          liveBenchHoverHit.value=null;
          return
        }
        s.layout||(s.layout=liveBenchCollectFieldLayout());
        liveBenchHoverHit.value=resolveLiveSubDropHits(event.clientX,event.clientY,s.layout).find(h=>h.kind==="fielder")??null;
        return
      }
      s.layout||(s.layout=liveBenchCollectFieldLayout());
      const hits=resolveLiveSubDropHits(event.clientX,event.clientY,s.layout),kinds=liveSubTargetKinds(s.sourceKind);
      liveBenchHoverHit.value=hits.find((h)=>kinds.includes(h.kind))??null;
      const ui={
        mode:s.mode,sourceKind:s.sourceKind,side:s.side??null,playerId:s.player?.id??null,sourcePos:s.code??null,moved:!0,x:event.clientX,y:event.clientY,label:`${s.mode==="fielder"&&s.code?`${s.code} · `:""}${s.player?.name??""} #${s.player?.number??"-"}`
      }
      ;
      if(s.mode==="fielder"){
        const svg=Rn.value;
        if(svg){
          const pt=La(svg,event.clientX,event.clientY);
          ce.value&&(ce.value.currentX=pt.x,ce.value.currentY=pt.y,ce.value.hasMoved=!0,Mn(ce))
        }
      }
      liveBenchDragUi.value=ui
    }
    function liveBenchDragEnd(event){
      const s=liveBenchDragSession;
      if(!s||event.pointerId!==s.pointerId)return;
      if(s.sourceKind==="dhCard"){
        const moved=s.moved,hit=moved?liveBenchHoverHit.value:null,el=s.dhEl;
        liveBenchCleanupDrag();
        if(!moved)return;
        if(hit?.kind==="fielder"&&s.side===cr()){
          confirmDhEnterDefense(s.side,s.player,hit.code);
          return
        }
        const rect=el?.isConnected&&el.getBoundingClientRect?el.getBoundingClientRect():null;
        if(!rect||rect.width<=0||rect.height<=0)return;
        const outside=event.clientX<rect.left-8||event.clientX>rect.right+8||event.clientY<rect.top-8||event.clientY>rect.bottom+8;
        outside&&requestCancelDh(s.side);
        return
      }
      const moved=s.moved,hit=moved?liveBenchHoverHit.value:null;
      liveBenchCleanupDrag();
      if(!moved)return;   // 轻点：交回 click（点选点放 / 原浮层）
      liveBenchDragEndAt=performance.now()+300,tSuppressClick=performance.now()+300;
      if(!hit)return;
      liveBenchApplyDrop(s.mode==="card"?{kind:s.sourceKind,player:s.player}:{kind:"fielder",player:s.player,code:s.code},hit)
    }
    function liveBenchDragCancel(event){
      const s=liveBenchDragSession;
      if(!s||(event&&event.pointerId!==s.pointerId))return;
      liveBenchCleanupDrag()
    }
    function liveBenchCleanupDrag(){
      const s=liveBenchDragSession;
      if(!s)return;
      s.timerId&&window.clearTimeout(s.timerId),window.removeEventListener("scroll",liveBenchInvalidateDragLayout,!0),window.removeEventListener("resize",liveBenchInvalidateDragLayout),window.removeEventListener("blur",liveBenchBlurCancel),document.removeEventListener("pointermove",liveBenchDragMove,!0),document.removeEventListener("pointerup",liveBenchDragEnd,!0),document.removeEventListener("pointercancel",liveBenchDragCancel,!0),s.mode==="fielder"&&ce.value&&(ce.value=null,Mn(ce)),liveBenchDragSession=null,liveBenchDragUi.value=null,liveBenchHoverHit.value=null
    }
    function liveBenchCardClick(player,side){
      if(!substitutionMode.value||player?.disabled||performance.now()<liveBenchDragEndAt)return;
      liveBenchTogglePending(player,side),liveBenchPendingCard.value&&(subBenchSheetOpen.value=!1)
    }
    function liveBenchOnKeydown(e){
      e.key==="Escape"&&liveBenchPendingCard.value&&liveBenchClearPending()
    }
    const liveBenchRingTargets=$(()=>{
      const ui=liveBenchDragUi.value,pd=liveBenchPendingCard.value;
      const src=ui?.sourceKind??(pd?(pd.side==="offense"?"offenseBench":"defenseBench"):null);
      if(!src)return[];
      const kinds=ui?.sourceKind==="dhCard"&&ohtaniDhInfo(ui.side)?[]:liveSubTargetKinds(src),hv=liveBenchHoverHit.value,out=[];
      if(kinds.includes("fielder"))for(const code of Wr.value)ui?.sourcePos===code||out.push({
        key:"f-"+code,cx:za(code).x,cy:za(code).y,hot:!!hv&&hv.kind==="fielder"&&hv.code===code
      }
      );
      if(kinds.includes("base"))for(const b of[1,2,3])l.runners[b]&&out.push({
        key:"b-"+b,cx:Ke[b].x,cy:Ke[b].y,hot:!!hv&&hv.kind==="base"&&hv.base===b
      }
      );
      return kinds.includes("batter")&&out.push({
        key:"batter",cx:Qo.x,cy:Qo.y,hot:!!hv&&hv.kind==="batter"
      }
      ),out
    }
    );
    const liveBenchSwapFx=$(()=>{
      const ui=liveBenchDragUi.value,hit=liveBenchHoverHit.value;
      if(!ui||!hit)return null;
      if(ui.sourceKind==="fielder"&&hit.kind==="bench"&&hit.side==="defense"){
        return{
          inId:Number(hit.playerId),inSide:"defense",outPos:ui.sourcePos
        }
      }
      if(ui.sourceKind==="defenseBench"&&hit.kind==="fielder"){
        const out=Vt(hit.code);
        return{
          outPos:hit.code,inId:Number(ui.playerId),inSide:"defense",outId:out?Number(out.id):0
        }
      }
      if(ui.sourceKind==="offenseBench"){
        if(hit.kind==="batter"){
          const out=be.value;
          return{
            inId:Number(ui.playerId),inSide:"offense",outKind:"batter",outId:out?Number(out.id):0,outPos:"打者"
          }
        }
        if(hit.kind==="base"){
          const out=l.runners[hit.base];
          return{
            inId:Number(ui.playerId),inSide:"offense",outKind:out?"runner":"empty",outBase:hit.base,outId:out?Number(out.id):0,outPos:out?"跑者":"空垒"
          }
        }
      }
      return null
    }
    );
    function liveBenchPanelProps(side){
      const pd=liveBenchPendingCard.value,ui=liveBenchDragUi.value,fx=liveBenchSwapFx.value;
      return{
        side,items:side==="offense"?liveBenchOffenseItems.value:liveBenchDefenseItems.value,teamName:liveBenchTeamName(side),emptyText:liveBenchEmptyTextValue.value,pendingId:pd&&pd.side===side?String(pd.player.id):null,draggingId:ui&&ui.side===side&&ui.playerId!=null?String(ui.playerId):null,fxInId:fx&&fx.inSide===side?String(fx.inId):null,onCardPointerDown:(p,ev)=>liveBenchCardPointerDown(p,side,ev),onCardClick:(p)=>liveBenchCardClick(p,side),onClearPending:()=>liveBenchClearPending()
      }
    }
    Ce(()=>l.inning+"-"+l.isTop,()=>{
      liveBenchClearPending(),liveBenchCleanupDrag()
    }
    ),Ce(()=>l.flow,()=>{
      l.flow&&liveBenchClearPending()
    }
    ),Ce(()=>l.needNextBatter,()=>{
      l.needNextBatter&&liveBenchClearPending()
    }
    ),As(()=>{
      document.addEventListener("keydown",liveBenchOnKeydown)
    }
    ),wu(()=>{
      document.removeEventListener("keydown",liveBenchOnKeydown),liveBenchCleanupDrag()
    }
    );
    function Ao(){
      if(performance.now()<tSuppressClick){
        tSuppressClick=0;
        return
      }
      if(liveBenchConsumePendingClicks({
        kind:"batter"
      }
      ))return;
      if(l.flow?.type==="ADVANCE"&&l.flow.selectRunner){
        const a=be.value;
        l.flow.runner=a,l.flow.runnerBase=0,l.flow.selectRunner=!1;
        return
      }
      if(l.flow&&isChainFlow(l.flow)&&!settleChainIfReady()){
        warnFlowBusy(l.flow);
        return
      }
      if(ef.value){
        const a=tf.value;
        a&&J(a,"warning");
        return
      }
      const e=be.value;
      if(!e){
        J("无击球员","warning");
        return
      }
      const t=l.isTop?"away":"home";
      gt(),He(()=>{
        ta=performance.now()+520,Za("pinchHit",e,t)
      }
      )
    }
    function pushHitSpray(resultCode,rbi,spray){
      const record=LgHitSprayRecord({
        gameId:Lt.value??R.value??0,
        batter:be.value,
        teamId:Pa.value[l.isTop?"away":"home"]?.id??0,
        inning:l.inning,
        isTop:l.isTop,
        batterOrder:l.batterIndex[l.isTop?"away":"home"]+1,
        outs:l.outs,
        runners:l.runners
      }
      ,resultCode,rbi,spray);
      record&&(record.rid=LgNewSprayRid(),l.hitSprayQueue.push(record))
    }
    function bt(e,t,a,meta){
      l.playOut=null;
      if(!["BB","HBP"].includes(e)&&!_o())return;
      if(l.needNextBatter&&!["BB","HBP"].includes(e)){
        J("请先确认半局结束（三出局后的攻守交换）后再记新的击球结果","warning");
        return
      }
      ["G","F","L","TAG","SF","SH","DP","TP","FC"].includes(e)&&e!=="DP"&&e!=="TP"&&(t=_i(t));
      const s=(b,w=0)=>pushHitSpray(b,w,a);
      if(e==="H1"&&$l("H1",1,t,a)||e==="H2"&&$l("H2",2,t,a)||e==="H3"&&$l("H3",3,t,a)||e==="E"&&$l("E",1,t,a,meta?.chain,meta?.chainOuts)||e==="FC"&&!1||e==="DP"&&Mi("DP",2,t,a)||e==="TP"&&Mi("TP",3,t,a)||e==="BB"&&rr("BB",t,a)||e==="HBP"&&rr("HBP",t,a))return;
      ["BB","HBP"].includes(e)||(l.flow=null,de(e==="HR"?"击球结果-HR":e==="IPHR"?"击球结果-IPHR":"击球结果")),beginPlayLedger(),l.flow=null;
      const r=be.value,p=Se.value;
      ue(r),ue(p??void 0);
      let g="OTHER",m="",sacType=null;
      const y=b=>au(b,{
        bipCode:a?.bipCode,sprayZone:a?.sprayZone,sprayFieldPos:a?.sprayFieldPos,sprayX:a?.sprayX,sprayY:a?.sprayY,sprayDepth:a?.sprayDepth
      }
      );
      if(e==="H1"){
        const plan=resolveBatterForceAdvance({batterBase:1,runners:l.runners,batter:r}),b=forcePlanText(plan);
        applyForcePlanMoves(plan,{runCause:"HIT",reasonCn:"一垒安打推进",batter:r,pitcher:p,logMoves:!1}),fn.value||Ge(forcePlanAnimation(plan));
        r.stats.batting.h=(r.stats.batting.h??0)+1,r.stats.batting.ab=(r.stats.batting.ab??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchH=(p.stats.pitching.pitchH??0)+1),g="H1",m=y(`${r.name}: ${hn("H1")}`),D(m,b??void 0),b&&(m=`${m}，${b}`),s("H1",0)
      }
      else if(e==="H2"){
        const plan=resolveBatterForceAdvance({batterBase:2,runners:l.runners,batter:r}),b=forcePlanText(plan);
        applyForcePlanMoves(plan,{runCause:"HIT",reasonCn:"二垒安打推进",batter:r,pitcher:p,logMoves:!1}),fn.value||Ge(forcePlanAnimation(plan));
        r.stats.batting.h=(r.stats.batting.h??0)+1,r.stats.batting.doubles=(r.stats.batting.doubles??0)+1,r.stats.batting.ab=(r.stats.batting.ab??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchH=(p.stats.pitching.pitchH??0)+1,p.stats.pitching.pitchDoubles=(p.stats.pitching.pitchDoubles??0)+1),g="H2",m=y(`${r.name}: ${hn("H2")}`),D(m,b??void 0),b&&(m=`${m}，${b}`),s("H2",0)
      }
      else if(e==="H3"){
        const plan=resolveBatterForceAdvance({batterBase:3,runners:l.runners,batter:r}),decisions=plan.homeRunners.map(()=>"safe"),b=forcePlanText(plan,decisions);
        applyForcedHomeOutcomes(plan,decisions,{runCause:"HIT",reasonCn:"三垒安打推进",batter:r,pitcher:p}),applyForcePlanMoves(plan,{runCause:"HIT",reasonCn:"三垒安打推进",batter:r,pitcher:p,logMoves:!1}),fn.value||Ge(forcePlanAnimation(plan));
        r.stats.batting.h=(r.stats.batting.h??0)+1,r.stats.batting.triples=(r.stats.batting.triples??0)+1,r.stats.batting.ab=(r.stats.batting.ab??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchH=(p.stats.pitching.pitchH??0)+1,p.stats.pitching.pitchTriples=(p.stats.pitching.pitchTriples??0)+1),g="H3",m=y(`${r.name}: ${hn("H3")}`),D(m,b??void 0),b&&(m=`${m}，${b}`),s("H3",0)
      }
      else if(e==="HR"){
        const b=Ut()+1;
        Ge(du({
          1:l.runners[1],2:l.runners[2],3:l.runners[3]
        }
        ,r)),(function(){
          for(const _bb of[1,2,3]){
            const _rr=l.runners[_bb];
            if(_rr){
              ue(_rr),_rr.stats.batting.r=(_rr.stats.batting.r??0)+1
            }
            
          }
          r.stats.batting.r=(r.stats.batting.r??0)+1
        }
        )(),recordHomeRunRuns(r,p),po(),r.stats.batting.h=(r.stats.batting.h??0)+1,r.stats.batting.hr=(r.stats.batting.hr??0)+1,r.stats.batting.ab=(r.stats.batting.ab??0)+1,r.stats.batting.rbi=(r.stats.batting.rbi??0)+b,p?.stats?.pitching&&(p.stats.pitching.pitchH=(p.stats.pitching.pitchH??0)+1,p.stats.pitching.pitchHr=(p.stats.pitching.pitchHr??0)+1),g="HR",m=y(`${r.name}: ${hn("HR",b)}（${r.name}：${b}打点）`),D(m),s("HR",b)
      }
      else if(e==="IPHR"){
        const b=Ut()+1;
        Ge(du({
          1:l.runners[1],2:l.runners[2],3:l.runners[3]
        }
        ,r)),(function(){
          for(const _bb of[1,2,3]){
            const _rr=l.runners[_bb];
            if(_rr){
              ue(_rr),_rr.stats.batting.r=(_rr.stats.batting.r??0)+1
            }
            
          }
          r.stats.batting.r=(r.stats.batting.r??0)+1
        }
        )(),recordHomeRunRuns(r,p),po(),r.stats.batting.h=(r.stats.batting.h??0)+1,r.stats.batting.insideParkHr=(r.stats.batting.insideParkHr??0)+1,r.stats.batting.ab=(r.stats.batting.ab??0)+1,r.stats.batting.rbi=(r.stats.batting.rbi??0)+b,p?.stats?.pitching&&(p.stats.pitching.pitchH=(p.stats.pitching.pitchH??0)+1,p.stats.pitching.pitchInsideParkHr=(p.stats.pitching.pitchInsideParkHr??0)+1),g="IPHR",m=y(`${r.name}: ${hn("IPHR",b)}（${r.name}：${b}打点）`),D(m),s("IPHR",b)
      }
      else if(e==="BB"){
        const b=ei();
        ss(),r.stats.batting.bb=(r.stats.batting.bb??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchBbHp=(p.stats.pitching.pitchBbHp??0)+1,p.stats.pitching.pitchBb=(p.stats.pitching.pitchBb??0)+1),g="BB",m=isEnglishUi.value?`${r.name}: Walk (BB)`:`${r.name}: 四坏 (BB)`,D(m,b??void 0),b&&(m=`${m} · ${b}`)
      }
      else if(e==="HBP"){
        const b=ei();
        ss(),r.stats.batting.hbp=(r.stats.batting.hbp??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchBbHp=(p.stats.pitching.pitchBbHp??0)+1,p.stats.pitching.pitchHbp=(p.stats.pitching.pitchHbp??0)+1),g="HBP",m=isEnglishUi.value?`${r.name}: Hit by pitch (HBP)`:`${r.name}: 死球 (HBP)`,D(m,b??void 0),b&&(m=`${m} · ${b}`)
      }
      else if(e==="K")l.outs++,Ipy(),creditBatterStrikeout(r,null,p),recordPlayOut([],"strikeout"),g="K",m=`${r.name}: 三振`,m=Rt(m);
      // 地滚球出局：只推进被迫进垒链；飞球/平飞/接杀不推进
      else if(e==="G"||e==="F"||e==="L"||e==="TAG"){
        l.outs++,Ipy(),r.stats.batting.ab=(r.stats.batting.ab??0)+1,paceGoFo(e,p),Dn(t);
        let groundPlan=null;
        if(e==="G"&&l.outs<3){
          groundPlan=resolveGroundOutForceAdvance({runners:l.runners}),applyForcePlanMoves(groundPlan,{
            runCause:"BATTER_ACTION",reasonCn:"地滚球出局推进",batter:r,pitcher:p
          }
          ),groundPlan.homeRunners.length?startForceQueue(groundPlan,outcomes=>{
            applyForcedHomeOutcomes(groundPlan,outcomes,{
              runCause:"BATTER_ACTION",reasonCn:"地滚球出局推进",batter:r,pitcher:p
            }
            ),l.balls=0,l.strikes=0,Je(g,m),is(e),Qe()
          }
          ):fn.value||Ge(forcePlanAnimation(groundPlan))
        }
        recordPlayOut(t,e==="F"||e==="L"?"batterCatch":"batterContact"),g=e==="G"?"OUT_G":e==="F"?"OUT_F":e==="L"?"OUT_L":"OUT_TAG",m=y(`${r.name}: ${Un2(e,t)||(e==="G"?"滚地出局":e==="F"||e==="L"?"飞球出局":"触杀出局")}`),m=Rt(m),s(g,0);
        if(groundPlan?.homeRunners.length)return
      }
      else if(e==="SF"){
        l.outs++,Ipy(),r.stats.batting.sf=(r.stats.batting.sf??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchSf=(p.stats.pitching.pitchSf??0)+1),Dn(t),recordPlayOut(t,"batterCatch"),g="SF",m=`${r.name}: ${Un("SF",t)||"高飞牺牲 (SF)"}`,m=Rt(m),s("SF",0)
      }
      else if(e==="SH")l.outs++,Ipy(),r.stats.batting.sh=(r.stats.batting.sh??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchSh=(p.stats.pitching.pitchSh??0)+1),Dn(t),recordPlayOut(t,"batterContact"),g="SH",m=`${r.name}: ${Un("SH",t)||"牺牲触击 (SH)"}`,m=Rt(m),s("SH",0);
      else if(e==="E"){
        const chain=Array.isArray(meta?.chain)?meta.chain:[],runnersBefore={
          1:l.runners[1],2:l.runners[2],3:l.runners[3]
        }
        ,plan=resolveBatterForceAdvance({batterBase:1,runners:runnersBefore,batter:r}),chainOuts=resolveErrorChainOuts(meta?.chainOuts,runnersBefore);
        // 「失误 + 牺牲打」：按击球类型补记 SF/SH 与投手 pitchSf/pitchSh，且不计 AB（#735）
        // 牺牲打必须 <2 出局：兜底拦掉旧菜单在 2 出局时仍可点到的路径
        sacType=l.outs<2&&!chainOuts.length?LgErrorSacType(a?.bipCode):null;
        applyForcePlanMoves(plan,{runCause:"ERROR",reasonCn:"失误推进",batter:r,pitcher:p}),fn.value||Ge(forcePlanAnimation(plan));
        if(chainOuts.length){
          for(const out of chainOuts){
            for(const base of [1,2,3])if(l.runners[base]===out.runner)l.runners[base]=null;
            const baseText=LgDpBaseName[out.base]??"",fielderName=It[out.pos]??out.pos;
            Bt(Gt(out.runner,`${baseText}封杀出局（${fielderName}）`),{
              pbp:!1
            }
            ),Dn([out.pos]);
            (out.runner?.id??out.runner?.name)!=null&&yl(out.runner.id??out.runner.name??"?",Number(out.runnerKey),out.base)
          }
          is("E",{
            runnerForceOut:!0
          })
        }
        sacType?sacType==="SF"?(r.stats.batting.sf=(r.stats.batting.sf??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchSf=(p.stats.pitching.pitchSf??0)+1)):(r.stats.batting.sh=(r.stats.batting.sh??0)+1,p?.stats?.pitching&&(p.stats.pitching.pitchSh=(p.stats.pitching.pitchSh??0)+1)):r.stats.batting.ab=(r.stats.batting.ab??0)+1;
        for(const b of t)creditFieldingError(Vt(b));
        const chainText=chain.length>1?`${nu(chain)} `:"";
        if(chainOuts.length){
          g="E",m=`${r.name}: ${chainText}${Un("E",t)||"失误 (E) 上垒"}`,m+=errorCreditNote(t),m+=`；${chainOuts.map(out=>`${LgDpBaseName[out.base]??""} ${logPlayerName(out.runner)} 封杀出局（${It[out.pos]??out.pos}）`).join("、")}`,D(m)
        }else{
          creditErrorChain(t,chain),g="E",m=sacType?y(`${r.name}: 失误 + 牺牲打 (Error + Sac)`):`${r.name}: ${chainText}${Un("E",t)||"失误 (E) 上垒"}`,m+=errorCreditNote(t),D(m)
        }
        s("E",0)
      }
      else if(e==="FC"){
        const fc_options=[];
        l.runners[1]&&fc_options.push({
          key:"1",label:`一垒跑者 ${logPlayerName(l.runners[1])}`
        }
        ),l.runners[2]&&fc_options.push({
          key:"2",label:`二垒跑者 ${logPlayerName(l.runners[2])}`
        }
        ),l.runners[3]&&fc_options.push({
          key:"3",label:`三垒跑者 ${logPlayerName(l.runners[3])}`
        }
        ),fc_options.push({
          key:"safe",label:"无跑者出局"
        }
        ),fc_options.push({
          key:"0",label:"无跑者出局（失误）"
        }
        );
        LgPick(fc_options,"野手选择（FC）","请选择该野手选择局面中出局的跑者；若无跑者出局，请选择对应结果：").then(fc_choice=>fcApply(fc_choice,r,t,a,meta));
        return
      }
      else if(e==="DP"){
        const w=Gn(1,l.runners,r,["safe"]),P=[];
        P.push({
          playerId:r.id??r.name??"?",base:1
        }
        ),l.runners[1]&&P.push({
          playerId:l.runners[1].id??l.runners[1].name??"?",base:2
        }
        ),ni(r,2),Qn(w,P),os(2,Gt(r,"双杀"),"双杀出局",{
          pbp:!1
        }
        ),r.stats.batting.ab=(r.stats.batting.ab??0)+1,r.stats.batting.gdp=(r.stats.batting.gdp??0)+1,applyChainFieldingStats("DP",t),g="DP",m=`${r.name}: ${Un("DP",t)||"双杀 (DP)"}`,m=Rt(m),s("DP",0)
      }
      else if(e==="TP"){
        const w=Gn(1,l.runners,r,["safe"]),P=[];
        P.push({
          playerId:r.id??r.name??"?",base:1
        }
        ),l.runners[1]&&P.push({
          playerId:l.runners[1].id??l.runners[1].name??"?",base:2
        }
        ),l.runners[2]&&P.push({
          playerId:l.runners[2].id??l.runners[2].name??"?",base:3
        }
        ),ni(r,3),Qn(w,P),os(3,Gt(r,"三杀"),"三杀出局",{
          pbp:!1
        }
        ),r.stats.batting.ab=(r.stats.batting.ab??0)+1,applyChainFieldingStats("TP",t),g="DP",m=`${r.name}: 三杀 (TP)`,m=Rt(m),s("TP",0)
      }
      l.balls=0,l.strikes=0,Je(g,m,sacType?{sacrificeCredit:sacType}:null),is(e),Qe()
    }
    async function fcApply(fc_choice,r,t,a,meta){
      if(fc_choice==null)return;
      if(fc_choice==="0"){
        const fc_plan=resolveBatterForceAdvance({batterBase:1,runners:l.runners,batter:r}),m=Rt(`${r.name}: 失误上垒 (E)${errorCreditNote(t)}`);
        const applyPlay=(outcomes,wouldScoreWithoutError=null)=>{
          pushHitSpray("E",0,a);
          applyForcedHomeOutcomes(fc_plan,outcomes,{runCause:"ERROR",reasonCn:"失误推进",batter:r,pitcher:Se.value,wouldScoreWithoutError}),applyForcePlanMoves(fc_plan,{runCause:"ERROR",reasonCn:"失误推进",batter:r,pitcher:Se.value}),ue(r),r.stats.batting.ab=(r.stats.batting.ab??0)+1;
          for(const fc_b of t)creditFieldingError(Vt(fc_b));
          l.balls=0,l.strikes=0,Je("E",m),is("FC"),Qe()
        };
        if(startForceQueue(fc_plan,async outcomes=>{
          const decision=await decideForcedErrorRbi(fc_plan,outcomes);
          if(decision==null)return;
          applyPlay(outcomes,decision.wouldScoreWithoutError)
        }
        ))return;
        fn.value||Ge(forcePlanAnimation(fc_plan)),applyPlay([]);
        return
      }
      if(fc_choice==="safe"){
        // 9.08(b)：牺牲短打中守备方无失误地选择杀前位跑者但未成功（无跑者出局）→ 打者因野手选择上垒仍记 SH、不计 AB；
        // 若被迫跑者在本垒出局（9.08(c)）则不记 SH，按普通打数记录。
        const safeSac=!!LgSafeSacBunt(a?.bipCode);
        pushHitSpray("FC",0,a);
        const fc_plan=resolveBatterForceAdvance({batterBase:1,runners:l.runners,batter:r});
        applyForcePlanMoves(fc_plan,{runCause:"FC",reasonCn:"野手选择推进",batter:r,pitcher:Se.value}),ue(r);
        const finish=(allHomeSafe=!0)=>{
          // 牺牲打必须在两出局前（9.08(b)）：2 出局时即使旧流程/快照带入也不记 SH
          const credit=safeSac&&allHomeSafe&&l.outs<2;
          credit?(r.stats.batting.sh=(r.stats.batting.sh??0)+1,Se.value?.stats?.pitching&&(Se.value.stats.pitching.pitchSh=(Se.value.stats.pitching.pitchSh??0)+1)):r.stats.batting.ab=(r.stats.batting.ab??0)+1;
          const fc_safe_m=Rt(isEnglishUi.value?`${r.name}: ${credit?"Sacrifice bunt, safe on FC (SH)":"Fielder's choice (FC)"}`:`${r.name}: ${credit?"牺牲短打安全上垒 (SH)":"野手选择上垒 (FC)"}`);
          l.balls=0,l.strikes=0,Je(credit?"SH":"FC",fc_safe_m),is(credit?"SH":"FC"),Qe()
        };
        if(startForceQueue(fc_plan,outcomes=>{
          applyForcedHomeOutcomes(fc_plan,outcomes,{runCause:"FC",reasonCn:"野手选择推进",batter:r,pitcher:Se.value}),finish(outcomes.every(o=>(o??"safe")==="safe"))
        }
        ))return;
        fn.value||Ge(forcePlanAnimation(fc_plan)),finish(!0);
        return
      }
      const fc_base=Number(fc_choice);
      if(fc_base<1||fc_base>3||!l.runners[fc_base]){
        J("无效选择","warning");
        return
      }
      pushHitSpray("FC",0,a);
      const fc_out=l.runners[fc_base],fc_old={
        1:l.runners[1],2:l.runners[2],3:l.runners[3]
      }
      ,fc_forced={
        1:!0,2:!!fc_old[1],3:!!(fc_old[1]&&fc_old[2])
      };
      l.runners[fc_base]=null,l.outs++,Ipy(),l.outs>3&&(l.outs=3);
      const fc_new={
        1:r,2:null,3:null
      }
      ,fc_moves=[];
      fc_base!==3&&fc_old[3]&&(fc_forced[3]?(D(LgAdvance({
        reasonCn:"野选推进得分",runner:fc_old[3],from:3,to:4,rbiNote:`${r.name??"打者"}：1打点`
      }
      )),ls(1,{runner:fc_old[3],batter:r,rbiDelta:1,pitcher:Se.value,origin:"NORMAL",runCause:"FC",rbiCredit:true,rbiReason:"BATTER_ACTION"}),r.stats.batting.rbi=(r.stats.batting.rbi??0)+1,fc_old[3].stats.batting.r=(fc_old[3].stats.batting.r??0)+1,fc_moves.push({
        playerId:fc_old[3].id??fc_old[3].name??"?",from:3,to:4
      }
      )):fc_new[3]=fc_old[3]);
      fc_base!==2&&fc_old[2]&&(fc_forced[2]?(fc_new[3]=fc_old[2],fc_moves.push({
        playerId:fc_old[2].id??fc_old[2].name??"?",from:2,to:3
      }
      )):fc_new[2]=fc_old[2]);
      fc_base!==1&&fc_old[1]&&(fc_forced[1]?(fc_new[2]=fc_old[1],fc_moves.push({
        playerId:fc_old[1].id??fc_old[1].name??"?",from:1,to:2
      }
      )):fc_new[1]=fc_old[1]);
      l.runners[1]=fc_new[1],l.runners[2]=fc_new[2],l.runners[3]=fc_new[3],r.origin="NORMAL",r.responsiblePitcherId=Number(Se.value?.id)>0?Number(Se.value.id):null,fc_moves.push({
        playerId:r.id??r.name??"?",from:0,to:1
      }
      ),Ge(fc_moves),r.stats.batting.ab=(r.stats.batting.ab??0)+1;
      const fc_resolved=LgResolveOut({chain:t,outFrom:fc_base,stepAction:meta?.lastStepAction});
      Dn(fc_resolved.chain),recordPlayOut(fc_resolved.chain,"batterContact");
      const fc_ball=(a?.bipCode?Cu(a.bipCode):null)??"滚地球",fc_loc=Ed(a),fc_tN=LgNum(fc_resolved.chain),fc_lines=LgFc({
        batter:r,
        ballDesc:`击出${fc_ball}${fc_loc?`到${fc_loc}`:""}${fc_tN[0]?`（${fc_tN[0]}）`:""}`,
        chain:fc_tN,chainPlayers:fc_resolved.chain.map(Vt),
        outRunner:fc_out,outFrom:fc_base,outBase:fc_resolved.outBase,outType:fc_resolved.outType,
        outsCum:1,total:l.outs
      }).lines;
      D(fc_lines[0],void 0,{
        lines:fc_lines.slice(1)
      }
      );
      const m=jr(isEnglishUi.value?`${r.name}: Fielder's choice (FC)`:`${r.name}: 野选 (FC)`);
      l.balls=0,l.strikes=0,Je("FC",m),is("FC"),Qe()
    }
    function Oo(e){
      if(!e?.stats)return!1;
      const t=e.stats.batting??{
        
      }
      ,a=e.stats.pitching??{
        
      }
      ,s=e.stats.fielding??{
        
      }
      ,r=(t.ab??0)+(t.r??0)+(t.h??0)+(t.bb??0)+(t.hbp??0)+(t.so??0)+(t.rbi??0)+(t.sb??0)+(t.sf??0)+(t.sh??0)+(t.hr??0)+(t.doubles??0)+(t.triples??0),p=(a.np??0)+(a.ip??0)+(a.er??0)+(a.pitchSo??0)+(a.pitchH??0)+(a.pickoffAttempts??0)+(a.wp??0),g=(s.po??0)+(s.a??0)+(s.e??0);
      return r+p+g>0
    }
    function Lo(e){
      if(!e?.stats?.batting)return!1;
      const t=e.stats.batting;
      return(t.ab??0)+(t.r??0)+(t.h??0)+(t.bb??0)+(t.hbp??0)+(t.so??0)+(t.rbi??0)+(t.sb??0)+(t.sf??0)+(t.sh??0)+(t.hr??0)>0
    }
    function bs(e,t){
      const a=Number(t);
      if(!Number.isFinite(a)||a<=0)return null;
      const{
        lineup:s,bench:r,roster:p,fpRow:g
      }
      =Ee(e),m=s.value,y=r.value,b=p.value,w=g.value,P=e==="away"?_.awayTeamId:_.homeTeamId,A=[...m,...y,...w?[w]:[]].find(Y=>Number(Y.id)===a);
      if(A)return A;
      const T=b.find(Y=>Number(Y.id)===a);
      return!T||!P?null:{
        ...T,teamId:P,stats:Pt()
      }
      
    }
    function dc(e,t){
      ue(e),ue(t);
      const a=e.stats,s=t.stats,r=(g,m)=>Math.max(Number(g??0),Number(m??0)),p=(g,m)=>{
        const y={
          ...g
        };
        for(const b of new Set([...Object.keys(g),...Object.keys(m)]))y[b]=r(g[b],m[b]);
        return y
      };
      return{
        ...e,name:e.name||t.name,number:e.number??t.number,position:e.position&&String(e.position).trim()||t.position,lastPosition:e.lastPosition??t.lastPosition,teamId:e.teamId??t.teamId,stats:{
          batting:p(a.batting,s.batting),pitching:p(a.pitching,s.pitching),fielding:p(a.fielding,s.fielding)
        }
        
      }
      
    }
    function mc(e){
      const t=new Map,a=P=>{
        if(!P||Et(P))return;
        const A=Number(P.id);
        if(!Number.isFinite(A)||A<=0)return;
        const T=t.get(A);
        t.set(A,T?dc(T,P):{
          ...P
        }
        )
      }
      ,{
        lineup:s,bench:r,fpRow:p,unavail:g
      }
      =Ee(e),m=s.value,y=r.value;
      m.forEach(a),y.forEach(a);
      const b=p.value;
      b&&a(b);
      const w=g.value;
      for(const P of w)a(bs(e,P));
      return t
    }
    function _s(e,t){
      const{
        lineup:a,fpId:s
      }
      =Ee(t),r=a.value,p=s.value,g=Number(e.id);
      return p!=null&&g===Number(p)&&!r.some(m=>Number(m.id)===g)?!0:Nn(e.position)==="P"
    }
    function Eo(e,t,a){
      const s=e.stats?.batting??{
        
      }
      ,r=e.stats?.pitching??{
        
      }
      ,p=e.stats?.fielding??{
        
      };
      const side=a.side;
      const starterIds=side?Ee(side).lineupStarterIds.value:null;
      const starterFpId=a.starterFpId!==void 0?a.starterFpId:(side==="away"?awayStarterFpId.value:side==="home"?homeStarterFpId.value:null);
      // #566：守备 GS 按先发名单落库，避免结果页/个人统计恒为 0
      const fieldingGs=isStartingPlayer(e.id,starterIds,starterFpId)?1:0;
      return{
        teamId:t,playerId:e.id,battingOrder:a.isPitcherRow?void 0:a.battingOrder,listOrder:a.listOrder,position:a.isPitcherRow?"P":(e.position||e.lastPosition||""),firstPosition:normalizeFieldPos(e.firstPosition)||(a.isPitcherRow?"P":""),startingPosition:e.startingPosition==null?void 0:normalizeFieldPos(e.startingPosition)||"",fieldingGs,pa:(s.ab??0)+(s.bb??0)+(s.hbp??0)+(s.sf??0)+(s.sh??0)+(s.io??0),ab:s.ab??0,r:s.r??0,h:s.h??0,bbHp:(s.bb??0)+(s.hbp??0),sb:s.sb??0,so:s.so??0,soSwing:s.so_swing??0,soLooking:s.so_looking??0,e:p.e??0,rbi:s.rbi??0,doubles:s.doubles??0,triples:s.triples??0,hr:s.hr??0,insideParkHr:s.insideParkHr??0,gdp:s.gdp??0,sh:s.sh??0,sf:s.sf??0,bb:s.bb??0,ibb:s.ibb??0,hbp:s.hbp??0,io:s.io??0,cs:s.cs??0,isPitcher:a.isPitcherRow?1:0,pitcherOrder:a.isPitcherRow?a.pitcherOrder??1:void 0,ip:r.ip??0,pitchH:r.pitchH??0,pitchDoubles:r.pitchDoubles??0,pitchTriples:r.pitchTriples??0,pitchBbHp:(r.pitchBb??0)+(r.pitchHbp??0),pitchSo:r.pitchSo??0,pitchHr:r.pitchHr??0,pitchInsideParkHr:r.pitchInsideParkHr??0,pitchSh:r.pitchSh??0,pitchSf:r.pitchSf??0,pitchPa:r.pitchPa??0,pitchBf:r.pitchBf??0,np:r.np??0,pitchBb:r.pitchBb??0,pitchIbb:r.pitchIbb??0,pitchHbp:r.pitchHbp??0,pitchIo:r.pitchIo??0,pickoffAttempts:r.pickoffAttempts??0,go:r.go??0,fo:r.fo??0,gs:r.gs??0,wp:r.wp??0,bk:r.bk??0,po:p.po??0,a:p.a??0,tc:(p.po??0)+(p.a??0)+(p.e??0)||void 0,defInn:p.ip??0,dp:p.dp??0,pb:p.pb??0,catcherSb:p.catcherSb??0,catcherCs:p.catcherCs??0
      }
      
    }
    function No(e,t){
      ft(e),br();
      const{
        lineup:a,bench:s,fpId:r,fpRow:p
      }
      =Ee(e),g=a.value,m=mr(e).value,y=vr(e).value,b=mc(e),w=new Set,P=[];
      let A=0;
      // #444 后续：当前打序/换人历史里的人，即使有投球数据且无棒次，也仍是打击行；
      // 只有“不在打序里的纯守备投手”（DH 制板凳/守备投手行）才从打击表分流出去。
      const battingIds=new Set();
      for(const p of g){const id=Number(p?.id);id>0&&battingIds.add(id)}
      for(const row of y??[])for(const id of row??[]){const n=Number(id);n>0&&battingIds.add(n)}
      const T=(d,z,keep)=>{
        if(!d||Et(d))return;
        const se=Number(d.id);
        if(!Number.isFinite(se)||se<=0||w.has(se))return;
        const _e=b.get(se)??d;
        ue(_e),!(z==null&&!keep&&!Oo(_e))&&(P.push({
          player:_e,battingOrder:z,listOrder:A++
        }
        ),w.add(se))
      };
      for(let d=0;
      d<12;
      d++){
        const z=d+1,se=m[d],occNow=g[d];
        // #444：棒次属于「这一格原来的那个人」——他被换下仍保留自己的棒次，换上来的人不带棒次、
        // 紧跟在他下面（BOX SCORE 首格按 listOrder 成序，即 skvan 指定的「2 Kim m / - Kim jo」）。
        // 判据只看「记录的先发不是当前占用者」：没换人时 subIn 恒为假，行为与改动前逐字一致；
        // 第 10~12 格没有记录先发（se==null）也不会被补上棒次，不会凭空长出第 10 棒。
        // ②是该格的历史替换者（曾任占用者、后来又被换下），同样只留列不带棒次；keep 让
        // 「整场没打、只守了半局」的人也仍在 payload 里（原先 z==null 且零统计会被 T() 直接丢弃）。
        const subIn=se!=null&&occNow!=null&&!Et(occNow)&&Number(occNow.id)!==Number(se);
        se!=null&&T(bs(e,se),z);
        for(const _e of y[d]??[])T(bs(e,_e),null,!0);
        T(occNow,null,subIn)
      }
      for(let d=12;
      d<g.length;
      d++)T(g[d]);
      const Y=s.value;
      for(const d of Y)T(d);
      const ee=r.value,V=p.value,E=[];
      V&&ee!=null&&Number(V.id)===Number(ee)&&E.push(b.get(Number(ee))??V);
      for(const d of g)if(!Et(d)&&_s(d,e)){
        const z=Number(d.id);
        E.some(se=>Number(se.id)===z)||E.push(b.get(z)??d)
      }
      for(const d of P){
        const z=Number(d.player.id);
        if(!Number.isFinite(z)||z<=0||E.some(se=>Number(se.id)===z))continue;
        $z(d.player)&&E.push(d.player)
      }
      const{rows:pitcherOrdered,orderById:pitcherOrderById}=orderPitcherRows(E);
      // #566：DH 制纯先发投手不在打线；显式记录缺失时按登板序回补，避免 GS 恒为 0
      const explicitStarterFpId=e==="away"?awayStarterFpId.value:homeStarterFpId.value;
      const starterFpId=resolveStarterPitcherId([...g,...Y,...(V?[V]:[]),...E,...P.map(row=>row.player),...(Ee(e).roster?.value??[])],explicitStarterFpId);
      const j=[];
      for(const d of P)(!battingIds.has(Number(d.player.id))&&(_s(d.player,e)||$z(d.player))&&!Lo(d.player)&&d.battingOrder==null)||(j.push(Eo(d.player,t,{
        battingOrder:d.battingOrder,listOrder:d.listOrder,isPitcherRow:!1,side:e,starterFpId
      }
      )),w.add(Number(d.player.id)));
      for(const d of pitcherOrdered){
        const z=Number(d.id);
        const se=b.get(z)??d;
        ue(se);
        const _e=_s(se,e)||$z(se);
        if(!Number.isFinite(z)||z<=0||(!_e&&w.has(z)))continue;
        !Oo(se)&&ee!=null&&z!==Number(ee)||!_e&&!Lo(se)||(j.push(Eo(se,t,{
          listOrder:A++,isPitcherRow:_e,pitcherOrder:_e?pitcherOrderById.get(z):void 0,side:e,starterFpId
        }
        )),w.add(z))
      }
      return j
    }
    function vc(){
      ensureFirstFieldPositions();
      ensureStartingPositions();
      const e=[];
      return _.awayTeamId&&e.push(...No("away",_.awayTeamId)),_.homeTeamId&&e.push(...No("home",_.homeTeamId)),e
    }
    function buildFieldingPositions(){
      if(!fieldingPositionsTrusted)return null;
      const rows=[];
      for(const side of["away","home"]){
        const ctx=Ee(side),teamId=Number(side==="away"?_.awayTeamId:_.homeTeamId);
        if(!teamId)continue;
        const players=[...ctx.lineup.value,...ctx.bench.value,...(ctx.fpRow.value?[ctx.fpRow.value]:[])];
        const explicitStarterFpId=side==="away"?awayStarterFpId.value:homeStarterFpId.value;
        const starterFpId=resolveStarterPitcherId([...players,...(ctx.roster.value??[])],explicitStarterFpId);
        rows.push(...buildFieldingPositionRows(teamId,players,[...(ctx.lineupStarterIds.value||[]),starterFpId]))
      }
      return rows
    }
    // #478-5：半局结束自动保存统计，避免「直接离开」只留快照丢失统计
    async function autoSaveHalfInning(){
      if(!R.value||substitutionMode.value||l.isGameEnd)return;
      await hs({
        silent:!0
      }
      )
    }
    let liveSaveChain=Promise.resolve();
    // 保存串行化：自动保存/手动保存/结束比赛/保存离开共用同一条链，避免旧 payload 后写覆盖新状态
    function hs(e){
      const run=()=>hsRun(e),p=liveSaveChain.then(run,run);
      return liveSaveChain=p.then(()=>{},()=>{}),p
    }
    async function hsRun(e){
      if(!R.value)return;
      if(finalReviewMode){
        e?.throwOnError||e?.silent||J(lgText("liveGame.save.reviewOnly"),"warning");
        return
      }
      if(substitutionMode.value&&!e?.fromSubstitutionMode){
        if(e?.silent)return;
        const message=lgText("liveGame.save.subModeBlocked");
        J(message,"warning");
        if(e?.throwOnError)throw new Error(message);
        return
      }
      const t=!!e?.throwOnError;
      he.value=!0;
      try{
        // #449：先补记未落定得分；没有补记时也对账当前半局（撤销/重做后后端判定回退）
        await co(),flushPendingRunsToPlayEvent()||resyncEarnedRunHalfInningForSave(),await earnedRunSyncPending;
        reconcileFieldingInningsForLiveState("save");
        const a=g=>{
          let m=g.length-1;
          for(;
          m>=0&&!g[m];
          )m--;
          return g.slice(0,m+1)
        }
        ,s=a(o.home.innings),r=a(o.away.innings),p=vc(),fieldingPositions=buildFieldingPositions(),payload={
          game:{
            homeScore:o.home.score,awayScore:o.away.score,homeScoreByInning:s.length?s:void 0,awayScoreByInning:r.length?r:void 0,homeH:Yr.value,awayH:Xr.value,homeE:totalEWithFallback(zr.value,qrFallbackE.value.home),awayE:totalEWithFallback(Kr.value,qrFallbackE.value.away),status:(finalReviewMode||l.isGameEnd)?"final":"live",gameEndTime:(finalReviewMode||l.isGameEnd)?new Date().toISOString().slice(0,19).replace("T"," "):void 0,inning:l.inning,topBottom:l.isTop?"top":"bottom"
          }
          ,stats:p,statsIncludeFieldingAdjustments:playerStatsIncludeFieldingAdjustments
        };
        fieldingPositions&&(payload.fieldingPositions=fieldingPositions),Array.isArray(e?.substitutions)&&e.substitutions.length&&(payload.substitutions=e.substitutions),await ma.saveLive(R.value,payload),e?.fromSubstitutionMode||e?.silent||Fe.success(lgText("liveGame.save.success")),Gl(),await Pf()
      }
      catch(a){
        // #770 W1②：离线收编（isOfflineQueued）时数据已入队不丢——中性提示而非错误文案（语义不泄漏）；其余错误路径不变
        if(a?.isOfflineQueued)Fe.warning(lgText("liveGame.save.offlineQueued"));else Fe.error(a?.message??lgText("liveGame.save.failed"));if(t)throw a
      }
      finally{
        he.value=!1
      }
      
    }
    async function gc(){
      if(substitutionMode.value){
        J(lgText("liveGame.endGame.blockedSubMode"),"warning");
        return
      }
      await LgConfirm(lgText("liveGame.endGame.confirmMessage"),lgText("liveGame.endGame.confirmTitle"),{
        confirmButtonText:lgText("liveGame.endGame.confirmOk"),cancelButtonText:lgText("liveGame.common.cancel"),type:"warning",draggable:!0
      }
      ),l.isGameEnd=!0,issue762PauseForExit(),D(LgSys({kind:"game_end"}));
      try{
        await hs({
          throwOnError:!0
        }
        ),issue762TimerUtil.clearLiveTimerBackup(localStorage,issue762TimerKey.value),_l()
      }
      catch{
        l.isGameEnd=!1
      }
      
    }
    function Ho(){
      ji.value=!1,oe.value=!oe.value,oe.value?(document.body.classList.add("live-game-fullscreen-active"),document.body.style.overflow="hidden"):(document.body.classList.remove("live-game-fullscreen-active"),document.body.style.overflow="");
      try{
        const e=Lt.value??R.value,t=[bl(Re.value,void 0)];
        e&&t.push(bl(Re.value,e));
        const a=oe.value?"1":"0";
        for(const s of t)localStorage.setItem(s,a)
      }
      catch{
        
      }
      He(()=>{
        wt(),Ci()
      }
      )
    }
    async function Do(e,t,a,s,r,p){
      strikeoutCreditGuard.clear();
      fieldingPositionsTrusted=!hasHistoricalFieldingStats(r?.list);
      // /stats 行带 fieldingAdjustmentA 时才说明统计已含补记；否则 Do 重建的仍是基础统计。
      playerStatsIncludeFieldingAdjustments=(r?.list??[]).some(row=>Number(row.fieldingAdjustmentA)>0);
      f.playEvents=[],clearRunLedger(),issue762RestoreTimer(null);
      const g=r.list??[],m=new Map(g.map(P=>[`${P.teamId}_${P.playerId}`,P])),b=(P,A,T,Y)=>{
        const j=P.positions?.[0],V=(T?.position!=null&&String(T.position).trim()!==""?String(T.position).trim():void 0)??j??"",E=(P.name??P.shortName??"")||"队员",U=(P.number??T?.number??"")||"-";
        return T?{
          ...P,name:E,number:U,teamId:A,position:V,firstPosition:normalizeFieldPos(T?.firstPosition)||(T?.battingOrder!=null?normalizeFieldPos(V):""),startingPosition:T?.startingPosition==null?void 0:normalizeFieldPos(T.startingPosition)||"",pitcherOrder:Number(T?.pitcherOrder)>0?Number(T.pitcherOrder):(Number(P?.pitcherOrder)>0?Number(P.pitcherOrder):void 0),stats:{
            batting:{
              ab:T?.ab??0,r:T?.r??0,h:T?.h??0,rbi:T?.rbi??0,bb:T?.bb??0,hbp:T?.hbp??0,bbHp:T?.bbHp??0,so:T?.so??0,so_swing:T?.soSwing??T?.so_swing??0,so_looking:T?.soLooking??T?.so_looking??0,sf:T?.sf??0,sh:T?.sh??0,sb:T?.sb??0,cs:T?.cs??0,doubles:T?.doubles??0,triples:T?.triples??0,hr:T?.hr??0,insideParkHr:T?.insideParkHr??0,gdp:T?.gdp??0,ibb:T?.ibb??0,io:T?.io??0
            }
            ,pitching:{
              // 必须与 Eo() 存档 payload 读取的投手字段一一对应：漏一项就会在「重新进入录入现场→再保存」时被 ??0 静默清零回写（#387）
              ip:T?.ip??0,np:T?.np??0,pitchH:T?.pitchH??0,er:T?.er??0,pitchBbHp:T?.pitchBbHp??0,pitchBb:T?.pitchBb??0,pitchIbb:T?.pitchIbb??0,pitchHbp:T?.pitchHbp??0,pitchSo:T?.pitchSo??0,pitchHr:T?.pitchHr??0,pitchInsideParkHr:T.pitchInsideParkHr??0,wp:T?.wp??0,bk:T?.bk??0,pitchPa:T?.pitchPa??0,pitchBf:T?.pitchBf??0,pitchDoubles:T?.pitchDoubles??0,pitchTriples:T?.pitchTriples??0,pitchSh:T?.pitchSh??0,pitchSf:T?.pitchSf??0,pitchIo:T?.pitchIo??0,pickoffAttempts:T?.pickoffAttempts??0,go:T?.go??0,fo:T?.fo??0,gs:T?.gs??0
            }
            ,fielding:{
              po:T?.po??0,a:T?.a??0,e:T?.e??0,ip:T?.defInn??0,dp:T?.dp??0,pb:T?.pb??0,catcherSb:T?.catcherSb??0,catcherCs:T?.catcherCs??0
            }
            
          }
          
        }
        :{
          ...P,name:E,number:U,teamId:A,position:V,firstPosition:normalizeFieldPos(T?.firstPosition)||(T?.battingOrder!=null?normalizeFieldPos(V):""),startingPosition:T?.startingPosition==null?void 0:normalizeFieldPos(T.startingPosition)||"",stats:Pt()
        }
        
      }
      ,w=(P,A)=>{
        const T=new Map;
        P.forEach(E=>{
          T.set(Number(E.id),E)
        }
        );
        // #445：打序在系统里是靠「数组下标」承载的（batterIndex 取下标、br()/gr() 由下标反推棒次），
        // 所以这里解析不到 roster 的球员不能丢位——丢一个，其后所有人的下标整体前移一格，
        // 当前打者指针就指向另一个人，之后的打席全记到错的人头上。保留槽位、用统计行造占位球员。
        return boResolveSlots({
          statRows:g,roster:P,teamId:A,sport:N.value
        }
        ).map((E,U)=>{
          const d=Number(E.playerId),z=T.get(d),Y=m.get(`${A}_${d}`)??m.get(`${A}_${E.playerId}`);
          return b(z??{
            id:d
          }
          ,A,Y,U)
        }
        );
      };
      Ys();
      try{
        q.value=w(a,t.homeTeamId),X.value=w(s,t.awayTeamId);
        // #445：本路径是「没有快照、只按云端已保存统计重建」，快照里的 batterIndex／先发打序不会回来，
        // 不复原就停在第 1 棒（batterIndex 默认 0），之后的每个打席都记到第一棒头上——这就是有人 PA/AB 凭空多一次。
        // 先发打序：只在「尚未设置」时填充——快照路径回来的真实先发比较准，不能被推导值覆盖。
        // 且只承认「本场带棒次的人」：w() 补齐进来的板凳在库里没有棒次，照 gr() 原样回送会被 No()
        // 按槽位+1 写成第 10 棒以后的棒次（ab=0 也照送），一次保存就把真实打线人数从 9 顶成 12。
        const boFillStarters=(Y,j,A)=>{
          const cur=j.value;
          if(Array.isArray(cur)&&cur.some(E=>E!=null))return;
          j.value=boStarterIds(Y,g,A)
        };
        boFillStarters(q.value,fe,t.homeTeamId),boFillStarters(X.value,le,t.awayTeamId);
        // 当前打者按「该队已完成打席数 mod 真实打线人数」回溯，与 fo() 的推进方式同构。
        // 模数用真实打线人数，不用 q.value/X.value 的长度：fo() 现场推进按数组长度取模，而未被打断的
        // 会话里数组长度就等于排棒人数；但 w() 重建会把数组补到上限格数（多出来的是没有棒次的替补），
        // 按补齐长度反推时 PA=9 会把下一次打席交给那种板凳补位格（合并前评审的 Blocker）。
        const boHomePa=boTeamPA(g,t.homeTeamId),boAwayPa=boTeamPA(g,t.awayTeamId);
        const boHomeOrd=boOrderLength(g,t.homeTeamId),boAwayOrd=boOrderLength(g,t.awayTeamId);
        if(boHomeOrd>0)l.batterIndex.home=Math.min(boBatterIndex(boHomeOrd,boHomePa),q.value.length-1);
        if(boAwayOrd>0)l.batterIndex.away=Math.min(boBatterIndex(boAwayOrd,boAwayPa),X.value.length-1);
        const P=Y=>new Set(Y.map(j=>Number(j.id))),A=(Y,j,ee)=>{
          const V=[];
          for(const E of Y){
            const U=Number(E.id);
            if(ee.has(U))continue;
            const d=m.get(`${j}_${U}`)??m.get(`${j}_${E.id}`);
            V.push(b(E,j,d,null))
          }
          return V
        };
        ye.value=A(a,t.homeTeamId,P(q.value)),ae.value=A(s,t.awayTeamId,P(X.value))
        o.home.roster=q.value,o.away.roster=X.value,o.home.bench=ye.value,o.away.bench=ae.value,o.home.score=t.homeScore??0,o.away.score=t.awayScore??0;
        const T=Y=>Y==null||Y===""||Y==="/"?0:Number(Y)||0;
        o.home.innings=Array.from({
          length:yn
        }
        ,(Y,j)=>T(t.homeScoreByInning?.[j])),o.away.innings=Array.from({
          length:yn
        }
        ,(Y,j)=>T(t.awayScoreByInning?.[j])),l.inning=t.inning??1,l.isTop=t.topBottom!=="bottom",l.isGameEnd=t.status==="final",F.value=!p?.lineupPrepOnly&&q.value.length>0&&X.value.length>0&&g.some(E=>(E.battingOrder??0)>0),Me.value=[],ve.value=null,i.value=null,$e.value=[],Ne.value=[],ke.value=[],await ao([...q.value,...ye.value],[...X.value,...ae.value],a,s)
        f.resetCountForNewBatter(),ensureInitialPitcherOrders()
      }
      finally{
        await Ks()
      }
      // Do 回退只按比赛行的 inning/topBottom 重建，缺当前 outs；已有守备局数时不能对账，避免误扣。
      fieldingIpReconcileEnabled=!(r?.list??[]).some(s=>Number(s.defInn)>0);
      Gl(e)
    }
    async function bc(options={}){
      if(!R.value||Be.value)return;
      if(!options.skipConfirm){
        try{
          await LgConfirm(lgText("liveGame.restore.confirmMessage"),lgText("liveGame.restore.confirmTitle"),{
            confirmButtonText:lgText("liveGame.restore.confirmContinue"),cancelButtonText:lgText("liveGame.common.cancel"),type:"warning",draggable:!0
          }
          )
        }
        catch{
          return
        }
      }
      const e=R.value;
      Be.value=!0;
      let restoredSnapshot=!1;
      try{
        const t=Yo(await ma.getLiveSnapshot(e));
        earnedRunPlayEventsTrusted=t?.playEventsComplete===true;
        // 从云端恢复的是服务器现状，不是在本地撤销出来的短档：撤销意图到此为止。
        allowEvidenceShrink=!1;
        if(gt(),Kt(),Ma.value=!1,$e.value=[],Ne.value=[],t){
          const g=t.setupForm??{
            
          }
          ,m=g.homeTeamId,y=g.awayTeamId;
          let b;
          if(m&&y){
            const[w,P]=await Promise.all([vt(m),vt(y)]);
            b={
              homeList:w,awayList:P
            }
            
          }
          await Vl(t,b),F.value=!0,Gl(e),jt({
            persistCache:"immediate"
          }
          ),Fe.success(lgText("liveGame.restore.snapshotRestored")),Tn(),restoredSnapshot=!0
        }
        else{
          const a=await ma.get(e);
          if(!a||a.status!=="live"){
            J(lgText("liveGame.restore.cannotContinue"),"warning");
            return
          }
          N.value=a.gameMode??"BASEBALL",_.homeTeamId=a.homeTeamId,_.awayTeamId=a.awayTeamId,_.venue=a.venue??"";
          const[s,r,p]=await Promise.all([vt(a.homeTeamId),vt(a.awayTeamId),Wo.listByGame(e)]);
          await Do(e,a,s,r,p),earnedRunPlayEventsTrusted=a.engineManaged!==true,jt({
            persistCache:"immediate"
          }
          );
          if(!F.value){
            Fe.warning(lgText("liveGame.restore.noRecoverableData")),await Pn.replace({
              name:"AdminGameLiveLineupGame",params:{
                eventId:String(Re.value),gameId:String(e)
              }
              
            }
            );
            return
          }
          Fe.success("已按云端已保存比分与统计重建录入现场"),Tn()
        }
      }
      catch(t){
        if(t?.message==="cancel")return;
        Fe.error(t?.message??"从云端恢复失败")
      }
      finally{
        Be.value=!1
      }
      // #712：等恢复流程退出、Be 复位后再校验；缺口提示里的「从云端恢复」才能再次进入 bc
      restoredSnapshot&&await verifyEarnedRunPlayKeysCoverage({
        notify:!0
      }
      )
    }
    async function _c(e,t){
      earnedRunPlayEventsTrusted=!1,finalReviewMode=!1;
      const a=await ma.get(e);
      if(!a||(a.status!=="live"&&a.status!=="final")){
        const b=zo(Re.value,e);
        if(b&&b.gameStarted){
          const w=b.setupForm??{
            
          }
          ,P=w.homeTeamId,A=w.awayTeamId;
          let T;
          if(P&&A){
            const[Y,j]=await Promise.all([vt(P),vt(A)]);
            T={
              homeList:Y,awayList:j
            }
            
          }
          await Vl(b,T),F.value=!0,jt({
            persistCache:"immediate"
          }
          ),t?.quiet||Fe.success(lgText("liveGame.restore.cacheRestored")),Tn(),await verifyEarnedRunPlayKeysCoverage({
            notify:!t?.quiet
          }
          );
          return "ok"
        }
        return J(lgText("liveGame.restore.cannotContinue"),"warning"),_l(),await Pn.replace({
          name:"AdminGames",params:{
            eventId:Re.value
          }
          
        }
        ),"unavailable"
      }
      _.homeTeamId=a.homeTeamId,_.awayTeamId=a.awayTeamId,_.venue=a.venue??"",R.value=a.id,N.value=a.gameMode??"BASEBALL",earnedRunPlayEventsTrusted=a.engineManaged!==true,finalReviewMode=a.status==="final",finalReviewMode&&(l.isGameEnd=!0);
      const[s,r,p,g]=await Promise.all([vt(a.homeTeamId),vt(a.awayTeamId),Wo.listByGame(e),ma.getLiveSnapshot(e)]),m=Yo(g),y=a.status==="final"?(m?{source:"server",payload:m}:null):id(zo(Re.value,e),m);
      let loaded;
      if(y){
        await Vl(y.payload,{
          homeList:s,awayList:r
        }
        ,p),F.value=!0,Gl(e),jt({
          persistCache:"immediate"
        }
        ),t?.quiet||Fe.success(y.source==="local"?lgText("liveGame.restore.cacheRestored"):lgText("liveGame.restore.serverRestored")),Tn(),loaded="ok";
        // #712：仅现场录入重进需要校验；赛后复核是只读快照，不做定案恢复
        finalReviewMode||await verifyEarnedRunPlayKeysCoverage({
          notify:!t?.quiet
        }
        )
      }
      else await Do(e,a,s,r,p),jt({
        persistCache:"immediate"
      }
      ),t?.quiet||(F.value?Fe.success(a.status==="final"?lgText("liveGame.restore.gameFinal"):lgText("liveGame.restore.resumed")):Fe.warning(lgText("liveGame.restore.noRecoverableData"))),Tn(),loaded="ok";
      if(a.status==="final"){
        finalReviewMode=!0,l.isGameEnd=!0;
        if(!F.value){
          return J("该场已结束，但缺少可复核的阵容/统计数据","warning"),_l(),await Pn.replace({
            name:"AdminGameDetail",params:{
              eventId:Re.value,gameId:e
            }
            
          }
          ),"unavailable"
        }
      }
      return loaded
    }
    const{
      skipNextRouteLeaveOnce:hc
    }
    =gd({
      enabled:()=>F.value&&!finalReviewMode,title:lgText("liveGame.leave.title"),message:lgText("liveGame.leave.message"),triButton:!0,stayButtonText:lgText("liveGame.leave.stay"),directLeaveButtonText:lgText("liveGame.leave.direct"),directLeaveLoadingText:lgText("liveGame.leave.directLoading"),saveLeaveButtonText:lgText("liveGame.leave.save"),onDirectLeave:async()=>{
        substitutionMode.value&&cancelSubstitutionMode(),await ZrLite(),_l()
      }
      ,onSaveAndLeave:async()=>{
        substitutionMode.value&&cancelSubstitutionMode(),issue762PauseForExit(),await hs({
          throwOnError:!0
        }
        ),_l()
      }
      
    }
    );
    async function openLineupEditor(){
      if(!F.value||!R.value||firstPlayStarted.value||he.value)return;
      if(Ne.value.length>0)try{
        await hs({
          throwOnError:!0
        }
        )
      }
      catch{
        return
      }
      hc(),Pn.push({
        name:"AdminGameLiveLineupGame",params:{
          eventId:String(Re.value),gameId:String(R.value)
        }
      })
    }
    // #770：顶栏入口 —— 切換到行動版快速記錄頁（离页保护由既有 leave guard 承接）
    function goQuickRecord(){
      Pn.push({
        name:"AdminLiveGameQuickRecord",params:{
          eventId:String(Re.value),gameId:String(R.value)
        }
      })
    }
    async function Mo(e){
      const t=(e??"").trim();
      try{
        const a=(await Jc()).filter(r=>(r.name??"").trim()!=="").map(r=>{
          const p=(r.name??"").trim(),g=(r.addrCity??"").trim();
          return{
            value:p,label:g?`${p}（${g}）`:p
          }
          
        }
        ),s=[...a];
        t&&!a.some(r=>r.value===t)&&s.unshift({
          value:t,label:`${t}（历史）`
        }
        ),Ft.value=s
      }
      catch{
        Ft.value=t?[{
          value:t,label:`${t}（历史）`
        }
        ]:[]
      }
      
    }
    async function yc(){
      const e=Lt.value;
      if(!e){
        el=!1,await Pn.replace({
          name:"AdminGameLiveLineup",params:{
            eventId:String(Re.value)
          }
          ,query:{
            new:"1"
          }
          
        }
        );
        return
      }
      try{
        const t=bl(Re.value,void 0),a=bl(Re.value,e);
        oe.value=localStorage.getItem(t)==="1"||localStorage.getItem(a)==="1",oe.value&&(document.body.classList.add("live-game-fullscreen-active"),document.body.style.overflow="hidden")
      }
      catch{
        
      }
      Le.value=!0,Ti=!0;
      try{
        const ev=await jc.get(Re.value);
        S.value=ev?.name??"当前赛事",forceHalfOn.value=ev?.specialRules?.forceHalf!==!1,extraBatterOn.value=ev?.specialRules?.extraBatter===!0,ohtaniRuleOn.value=ev?.specialRules?.ohtaniRule===!0,softballReentryOn.value=ev?.specialRules?.softballReentry===!0,Pa.value=await Zc.selectOptions()??[];
        const t=ld(Re.value,e);
        if(t){
          const a=t.setupForm??{
            
          }
          ,s=a.homeTeamId,r=a.awayTeamId;
          let p;
          if(s&&r){
            const[g,m]=await Promise.all([vt(s),vt(r)]);
            p={
              homeList:g,awayList:m
            }
            
          }
          await Vl(t,p),F.value=!0,Jr(),Tn(),Ka(),await Mo(_.venue||void 0);
          return
        }
        if(await _c(e,{
          quiet:!1
        }
        )!=="ok")return;
        if(Jr(),Ka(),!F.value){
          el=!1,hc(),await Pn.replace({
            name:"AdminGameLiveLineupGame",params:{
              eventId:String(Re.value),gameId:String(e)
            }
            
          }
          );
          return
        }
        await Mo(_.venue||void 0)
      }
      catch(t){
        if(Xc(t))return;
        Fe.error(t?.message??"加载失败")
      }
      finally{
        Le.value=!1,Ti=!1
      }
      
    }
    let el=!1,Uo=0;
    async function wc(){
      if(el)return;
      const e=Date.now();
      if(!(e-Uo<3e3)){
        Uo=e,el=!0;
        try{
          await yc()
        }
        finally{
          el=!1
        }
        
      }
      
    }
    function oi(e){
      return e.map(t=>`${t.id??"x"}:${t.position??"-"}`).join("|")
    }
    const issue762TimerKey=$(()=>`${Ko(Re.value,R.value)}-timer`);
    const issue762TimerButtonKey=$(()=>issue762Timer.value.status===issue762TimerUtil.LIVE_TIMER_IDLE?"liveGame.timer.start":issue762Timer.value.status===issue762TimerUtil.LIVE_TIMER_RUNNING?"liveGame.timer.pause":"liveGame.timer.resume");
    const issue762TimerButtonText=$(()=>lgText(issue762TimerButtonKey.value));
    const issue762TimerLabel=$(()=>lgText("liveGame.timer.label"));
    function issue762CanPersist(){
      return !!(R.value&&F.value&&!finalReviewMode);
    }
    function issue762SetTimer(next){
      issue762Timer.value=next;
      issue762TimerUtil.writeLiveTimerBackup(localStorage,issue762TimerKey.value,next);
    }
    function issue762Toggle(){
      issue762SetTimer(issue762TimerUtil.toggleLiveTimer(issue762Timer.value,Date.now()));
      if(issue762CanPersist())void Pf();
    }
    function issue762StartIfIdle(){
      if(issue762Timer.value.status!==issue762TimerUtil.LIVE_TIMER_IDLE)return;
      issue762SetTimer(issue762TimerUtil.startLiveTimer(issue762Timer.value,Date.now()));
    }
    function issue762PauseForExit(){
      const next=issue762Timer.value.status===issue762TimerUtil.LIVE_TIMER_RUNNING?issue762TimerUtil.pauseLiveTimer(issue762Timer.value,Date.now()):issue762Timer.value;
      issue762SetTimer(next);
    }
    function issue762OnPageHide(){
      issue762PauseForExit();
      if(!issue762ExitPersisted&&issue762CanPersist()){
        issue762ExitPersisted=!0;
        void ZrLite();
      }
    }
    function issue762RestoreTimer(snapshot){
      issue762Timer.value=issue762TimerUtil.restoreLiveTimer(snapshot?.timer);
      const savedAt=Number(snapshot?.savedAt)||0;
      const backup=issue762TimerUtil.readLiveTimerBackup(localStorage,issue762TimerKey.value);
      if(backup&&backup.savedAt>savedAt)issue762Timer.value=backup.timer;
      // 赛后复核只读：若快照仍是 running，内存中冻结展示，不写快照
      if(finalReviewMode&&issue762Timer.value.status===issue762TimerUtil.LIVE_TIMER_RUNNING){
        issue762Timer.value=issue762TimerUtil.pauseLiveTimer(issue762Timer.value,Date.now());
      }
      issue762ExitPersisted=!1;
    }
    let issue762ExitPersisted=!1;
    As(()=>{
      window.addEventListener("pagehide",issue762OnPageHide);
      window.addEventListener("beforeunload",issue762OnPageHide);
    }
    );
    wu(()=>{
      window.removeEventListener("pagehide",issue762OnPageHide);
      window.removeEventListener("beforeunload",issue762OnPageHide);
    }
    );
    return Ce(()=>[F.value?1:0,R.value??0,l.inning,l.isTop?1:0,l.outs,l.balls,l.strikes,l.runners[1]?.id??0,l.runners[2]?.id??0,l.runners[3]?.id??0,l.batterIndex.away,l.batterIndex.home,o.away.score,o.home.score,o.away.innings.join(","),o.home.innings.join(","),O.value??0,te.value??0,ke.value.length,oi(X.value),oi(q.value),oi(ae.value),oi(ye.value),Me.value.length].join("|"),()=>{
      nt()||Ti||Xu()
    }
    ),Ce(()=>`${String(ot.name)}|${String(ot.params.eventId??"")}|${String(ot.params.gameId??"")}|${String(ot.query.new??"")}`,()=>{
      ot.name&&wc()
    }
    ,{
      immediate:!0
    }
    ),As(()=>{
      Hu(),Da=window.matchMedia("(pointer: coarse)"),Wi(),Da.addEventListener("change",Wi),window.addEventListener("message",Ws),window.addEventListener("resize",wt),window.addEventListener("resize",Pi),He(()=>{
        wt(),Ci()
      }
      )
    }
    ),wu(()=>{
      Da?.removeEventListener("change",Wi),Da=null,fa!=null&&(clearTimeout(fa),fa=null),Vu(),Us(),Fa(),$t(null),window.removeEventListener("message",Ws),window.removeEventListener("resize",wt),window.removeEventListener("resize",Pi),Tt?.disconnect(),Tt=null,Nt!=null&&(clearTimeout(Nt),Nt=null),Il(),Ni(),tr(),ar(),Gi();
      for(const e of pn)clearTimeout(e);
      pn.length=0,Ye.value=[],Jt!==0&&(cancelAnimationFrame(Jt),Jt=0),ze.value=null,ne.value=null,na(),Fl(),oe.value&&(document.body.classList.remove("live-game-fullscreen-active"),document.body.style.overflow="")
    }
    ),(e,t)=>{
      const a=xs,s=mi,r=Oc,p=Ic,g=kc,m=Lc,y=Uc,w=Sc,P=Mc,A=Rc,T=Ec,Y=Bc,j=Ac,ee=Nc,V=Fc,E=Cc,U=Hc;
      return h(),C("div",sg,[Vn((h(),Oe(T,null,{
        header:L(()=>[n("div",rg,[n("span",null,lgText("liveGame.top.title")+" · "+H(c(S)),1)]),n("div",og,[c(F)?(h(),Oe(s,{
          key:"undo",size:"small",disabled:substitutionMode.value||!c(f).canUndo||finalReviewMode,onClick:as
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.top.undo"),-1)]),_:1
        }
        ,8,["disabled"])):W("",!0),c(F)?(h(),Oe(s,{
          key:"redo",size:"small",disabled:substitutionMode.value||!c(f).canRedo||finalReviewMode,onClick:Ff
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.top.redo"),-1)]),_:1
        }
        ,8,["disabled"])):W("",!0),c(F)?(h(),Oe(s,{
          key:"lineup-edit",size:"small",disabled:c(firstPlayStarted)||finalReviewMode,title:finalReviewMode?lgText("liveGame.top.editLineupFinal"):c(firstPlayStarted)?lgText("liveGame.top.editLineupStarted"):lgText("liveGame.top.editLineupHint"),onClick:openLineupEditor
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.top.editLineup"),-1)]),_:1
        }
        ,8,["disabled","title"])):W("",!0),c(canQuickRecord)&&!finalReviewMode?(h(),Oe(s,{
          key:"quick-record",size:"small",title:lgText("admin.quickRecord.switchTitle"),onClick:goQuickRecord
        }
        ,{
          default:L(()=>[Q(lgText("admin.quickRecord.switch"),-1)]),_:1
        }
        ,8,["title"])):W("",!0),c(F)&&!c(oe)?(h(),C(me,{key:"entry-tools"},[v(A,{
          placement:"bottom-start",width:360,trigger:"click","popper-class":"live-field-settings-popover"
        }
        ,{
          reference:L(()=>[v(s,{
            size:"small",icon:c(xc),circle:"",title:lgText("liveGame.top.fieldSettings")
          }
          ,null,8,["icon"])]),default:L(()=>[n("div",Hg,[n("div",{
            class:"live-field-settings-extra-text"
          }
          ,[n("div",{
            class:"live-field-settings-extra-title"
          }
          ,lgText("liveGame.top.pitchIconsTitle")),n("div",{
            class:"live-field-settings-extra-desc"
          }
          ,lgText("liveGame.top.pitchIconsDesc"))],-1),v(P,{
            modelValue:c(Al),"onUpdate:modelValue":t[172]||(t[172]=d=>Vo(Al)?Al.value=d:null)
          }
          ,null,8,["modelValue"])])]),_:1
        }
        ),v(A,{
          visible:ji.value,"onUpdate:visible":t[173]||(t[173]=d=>ji.value=d),placement:"bottom-start",width:ol.value,trigger:"click","popper-class":"live-field-settings-popover live-field-bench-ops-popover"+(isEnglishUi.value?" live-field-bench-ops-popover--en":"")
        }
        ,{
          reference:L(()=>[v(s,{
            size:"small",circle:"",title:lgText("liveGame.top.fixMenu")
          }
          ,{
            default:L(()=>[v(a,{
              size:14
            }
            ,{
              default:L(()=>[v(c(ed))]),_:1
            }
            )]),_:1
          }
          )]),default:L(()=>[n("div",Dg,[n("div",{
            class:"live-field-settings-title"
          }
          ,lgText("liveGame.top.stateFix"),-1),n("p",{
            class:"live-field-settings-hint"
          }
          ,lgText("liveGame.top.stateFixHint"),-1),n("div",{class:"live-field-bench-ops-grid live-field-bench-ops-grid--corr",role:"group","aria-label":lgText("liveGame.top.stateFix")},[v(s,{
            size:"small",type:"primary",plain:"",disabled:!!Ln.value,title:Ln.value||lgText("liveGame.top.fixRunnersTitle"),class:"live-field-bench-ops-tile",onClick:Dp
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.fixRunners"),-1)]),_:1
          }
          ,8,["disabled","title"]),v(s,{
            size:"small",type:"warning",plain:"",disabled:!!Ln.value,title:Ln.value||lgText("liveGame.top.fixScoreTitle"),class:"live-field-bench-ops-tile",onClick:Mp
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.fixScore"),-1)]),_:1
          }
          ,8,["disabled","title"]),c(forceHalfOn)?(h(),Oe(s,{
            key:0,size:"small",type:"danger",plain:"",disabled:c(l).isGameEnd,title:lgText("liveGame.top.forceHalfTitle"),class:"live-field-bench-ops-tile",onClick:forceHalf
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.forceHalf"),-1)]),_:1
          }
          ,8,["disabled"])):W("",!0)])])]),_:1
        }
        ,8,["visible","width"]),v(s,{
          size:"small",onClick:ec
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.top.spray"),-1)]),_:1
        }
        ),v(s,{size:"small",onClick:openReviewDrawer},{default:L(()=>[Q(lgText("liveGame.top.erReview"),-1)]),_:1})],64)):W("",!0),c(F)&&c(R)?(h(),Oe(g,{
          key:0,trigger:"click",teleported:!1,onCommand:Mu
        }
        ,{
          dropdown:L(()=>[v(p,null,{
            default:L(()=>[v(r,{
              command:"float"
            }
            ,{
              default:L(()=>[Q(lgText("liveGame.top.watchFloat"),-1)]),_:1
            }
            ),v(r,{
              command:"tab"
            }
            ,{
              default:L(()=>[Q(lgText("liveGame.top.watchTab"),-1)]),_:1
            }
            )]),_:1
          }
          )]),default:L(()=>[n("span",ug,[v(s,{
            link:"",type:"primary"
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.watch"),-1),v(a,{
              class:"el-icon--right"
            }
            ,{
              default:L(()=>[v(c(Go))]),_:1
            }
            )]),_:1
          }
          )])]),_:1
        }
        )):W("",!0),c(F)?(h(),Oe(LiveGameTimer,{
          key:"live-timer",state:issue762Timer.value,label:issue762TimerLabel.value,buttonText:c(issue762TimerButtonText),buttonAria:c(issue762TimerButtonText),disabled:finalReviewMode,onToggle:issue762Toggle
        },null,16)):W("",!0),c(F)?(h(),Oe(s,{
          key:1,link:"",type:"primary",onClick:Ho
        }
        ,{
          default:L(()=>[Q(H(c(oe)?lgText("liveGame.top.exitFullscreen"):lgText("liveGame.top.fullscreen")),1)]),_:1
        }
        )):W("",!0),c(F)?(h(),Oe(s,{
          key:"substitution-mode",type:substitutionMode.value?"warning":"primary",plain:!substitutionMode.value,disabled:substitutionModeBusy.value||finalReviewMode,title:finalReviewMode?lgText("liveGame.top.subModeFinal"):"",onClick:toggleSubstitutionMode
        }
        ,{
          default:L(()=>[Q(H(substitutionMode.value?lgText("liveGame.top.endSubMode"):lgText("liveGame.top.subMode")),1)]),_:1
        }
        ,8,["type","plain","disabled","title"])):W("",!0),c(F)?(h(),Oe(s,{
          key:2,type:"primary",loading:c(he),disabled:finalReviewMode,title:finalReviewMode?lgText("liveGame.top.saveFinal"):lgText("liveGame.top.save"),onClick:hs
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.top.save"),-1)]),_:1
        }
        ,8,["loading","disabled","title"])):W("",!0),c(F)&&!Lp.value?(h(),Oe(g,{
          key:3,trigger:"click",teleported:!1
        }
        ,{
          dropdown:L(()=>[v(p,null,{
            default:L(()=>[v(r,{
              disabled:c(Be),onClick:bc
            }
            ,{
              default:L(()=>[Q(H(c(Be)?lgText("liveGame.top.restoring"):lgText("liveGame.top.restoreCloud")),1)]),_:1
            }
            ,8,["disabled"]),v(r,{
              onClick:gc
            }
            ,{
              default:L(()=>[Q(lgText("liveGame.top.endGame"),-1)]),_:1
            }
            )]),_:1
          }
          )]),default:L(()=>[v(s,{
            type:"default"
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.more"),-1),v(a,{
              class:"el-icon--right"
            }
            ,{
              default:L(()=>[v(c(Go))]),_:1
            }
            )]),_:1
          }
          )]),_:1
        }
        )):W("",!0)])]),default:L(()=>[n("div",{
          ref_key:"cardBodyRef",ref:Li,class:re(["card-body-wrap",{
            "card-body-fullscreen":c(oe)
          }
          ])
        }
        ,[c(F)?(h(),C("div",{key:1,class:re(["live-content",{"live-content--sub-mode":substitutionMode.value,"live-content--sub-bench-open":substitutionMode.value&&subBenchSheetOpen.value,"live-content--sub-bench-offense":substitutionMode.value&&subBenchSheetSide.value==="offense"}])},[c(F)&&substitutionMode.value?(h(),C("div",{
          key:"sub-mode-banner",class:"live-sub-mode-banner"
        }
        ,[n("span",null,lgText("liveGame.sub.banner")),n("div",{class:"live-sub-rotation"},[n("input",{
          class:"live-sub-rotation__input",type:"text",inputmode:"numeric",autocomplete:"off",maxlength:"12","aria-label":lgText("liveGame.sub.rotationAria"),placeholder:lgText("liveGame.sub.rotationPlaceholder"),value:rotationDraft.value,onInput:event=>{
            rotationDraft.value=event.target.value
          }
          ,onKeydown:event=>{
            event.key==="Enter"&&(event.preventDefault(),event.stopPropagation(),applyFieldRotation())
          }
        }
        ,null,8,["value"]),v(s,{
          size:"small",type:"primary",plain:"",onClick:applyFieldRotation
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.sub.rotate"),-1)]),_:1
        }
        )]),(h(!0),C(me,null,et(substitutionModeDhCards.value,(item)=>(h(),C("div",{
          key:"dh-card-"+item.side,class:"live-sub-dh-card",role:"button",tabindex:"0",title:lgText("liveGame.sub.dhDragTitle",{team:item.teamName,player:item.player.name??""}),onPointerdown:event=>liveBenchStartDhDrag(item.side,item.player,event),onKeydown:event=>{
            (event.key==="Enter"||event.key===" ")&&(event.preventDefault(),requestCancelDh(item.side))
          }
        }
        ,[n("span",{
          class:"live-sub-dh-card__team"
        }
        ,H(item.teamName),1),n("span",{
          class:"live-sub-dh-card__tag"
        }
        ,"DH"),n("span",{
          class:"live-sub-dh-card__name"
        }
        ,H(item.player.name??""),1),n("span",{
          class:"live-sub-dh-card__num"
        }
        ,"#"+H(item.player.number??"-"),1),n("span",{
          class:"live-sub-dh-card__hint"
        }
        ,lgText("liveGame.sub.dragOut"))]))),128)),v(s,{size:"small",class:"live-sub-bench-toggle","aria-pressed":subBenchSheetOpen.value&&subBenchSheetSide.value==="defense"?"true":"false",type:subBenchSheetOpen.value&&subBenchSheetSide.value==="defense"?"primary":"default",plain:!(subBenchSheetOpen.value&&subBenchSheetSide.value==="defense"),onClick:()=>{const active=subBenchSheetOpen.value&&subBenchSheetSide.value==="defense";subBenchSheetSide.value="defense",subBenchSheetOpen.value=!active}},{default:L(()=>[Q(lgText("liveGame.sub.defenseBench"),-1)]),_:1}),v(s,{size:"small",class:"live-sub-bench-toggle","aria-pressed":subBenchSheetOpen.value&&subBenchSheetSide.value==="offense"?"true":"false",type:subBenchSheetOpen.value&&subBenchSheetSide.value==="offense"?"primary":"default",plain:!(subBenchSheetOpen.value&&subBenchSheetSide.value==="offense"),onClick:()=>{const active=subBenchSheetOpen.value&&subBenchSheetSide.value==="offense";subBenchSheetSide.value="offense",subBenchSheetOpen.value=!active}},{default:L(()=>[Q(lgText("liveGame.sub.offenseBench"),-1)]),_:1}),v(s,{
          size:"small",type:"warning",plain:"",disabled:substitutionModeBusy.value,onClick:cancelSubstitutionMode
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.sub.cancelMode"),-1)]),_:1
        }
        ,8,["disabled"])])):W("",!0),substitutionMode.value&&!subBenchSheetOpen.value?(h(),C("button",{key:"sub-bench-pill",type:"button",class:"live-sub-bench-pill",onClick:()=>{subBenchSheetOpen.value=!0}},[Q(lgText("liveGame.sub.bench"),-1)])):W("",!0),c(F)&&c(oe)?(h(),C("div",cg,[v(s,{
          type:"primary",link:"",onClick:Ho
        }
        ,{
          default:L(()=>[v(a,null,{
            default:L(()=>[v(c(nl))]),_:1
          }
          ),Q(lgText("liveGame.sub.exitFullscreen"),-1)]),_:1
        }
        )])):W("",!0),n("div",{class:"live-pbp-shell","data-dock":"bottom"},[n("div",{
          ref_key:"entryMainContentRef",ref:ul,class:"main-content main-content--entry-only"
        }
        ,[n("div",dg,[c(F)&&Pp.value?(h(),C("div",mg,[Pp.value?(h(),C("div",{
          key:1,class:re(["les-flow-card",`les-flow-card--${c(zt)}`])
        }
        ,[n("div",Rg,[c(flowMeta)?n("span",{class:"les-flow-notice-meta"},H(c(flowMeta)),1):W("",!0),n("span",null,H(c(k)||cf.value),1)],64),n("div",xg,[c(l).flow?.type==="K_CHOOSE"?(h(),C(me,{
          key:0
        }
        ,[v(s,{
          size:"small",type:"danger",onClick:t[0]||(t[0]=d=>vo("swing"))
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.swingK"),-1)]),_:1
        }
        ),v(s,{
          size:"small",type:"warning",onClick:t[1]||(t[1]=d=>vo("looking"))
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.lookingK"),-1)]),_:1
        }
        ),v(s,{
          size:"small",type:"warning",plain:"",onClick:Df
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.foulK"),-1)]),_:1
        }
        ),v(s,{
          size:"small",type:"danger",plain:"",onClick:go
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.foulTipCaught"),-1)]),_:1
        }
        ),v(s,{
          size:"small",type:"primary",plain:"",onClick:Mf
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.droppedK"),-1)]),_:1
        }
        ),v(s,{
          size:"small",onClick:ms
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        )],64)):c(l).flow?.type==="E"?(h(),C(me,{
          key:1
        }
        ,[c(l).flow.phase==="chain"?(h(),Oe(s,{
          key:"err-chain-complete",size:"small",type:"primary",onClick:ic
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.complete"),-1)]),_:1
        }
        )):(c(l).flow.steps?.length??0)>0?(h(),Oe(s,{
          key:0,size:"small",type:"primary",onClick:c(l).flow.phase==="pick_error"?nextErrorStep:ic
        }
        ,{
          default:L(()=>[Q(lgText(c(l).flow.phase==="pick_error"?"liveGame.flow.nextStep":"liveGame.flow.complete"),-1)]),_:1
        }
        )):W("",!0),c(l).flow.phase==="chain"?W("",!0):(c(l).flow.steps?.length??0)>0?(h(),Oe(s,{
          key:1,size:"small",plain:"",onClick:toggleErrorMulti
        }
        ,{
          default:L(()=>[Q(c(l).flow.multiError?lgText("liveGame.flow.multiErrorOn"):lgText("liveGame.flow.multiErrorOff"))]),_:1
        }
        )):W("",!0),v(s,{
          size:"small",onClick:ms
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        )],64)):c(l).flow?.type&&isChainFlow(c(l).flow)?(h(),C(me,{
          key:"chain"
        }
        ,[(c(l).flow.type==="DP"||c(l).flow.type==="TP")&&(c(dpPreview)?.outs?.length??0)>0?(h(),Oe(s,{
          key:"dp-edit",size:"small",plain:"",onClick:editDoublePlayOuts
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.editOuts"))]),_:1
        }
        )):W("",!0),c(l).flow?.type==="DK3_FIELDER_PICK"&&c(l).flow.dk3Phase==="error"&&(c(l).flow.errorFielders?.length??0)>0?(h(),Oe(s,{
          key:"dk3-error-next",size:"small",type:"primary",onClick:dk3ErrorToChain
        }
        ,{
          default:L(()=>[Q("进入传球链")]),_:1
        }
        )):W("",!0),LgChainReady(c(l).flow.type,c(l).flow.steps??[],c(l).flow.required??us(c(l).flow.type))?(h(),Oe(s,{
          key:0,size:"small",type:"primary",onClick:completeChainFlow
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.complete"))]),_:1
        }
        )):W("",!0),v(s,{
          size:"small",onClick:ms
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"))]),_:1
        }
        )],64)):c(l).flow?.type==="BIP_HIT_PENDING"?(h(),C(me,{
          key:2
        }
        ,[v(s,{
          size:"small",type:"primary",plain:"",onClick:t[2]||(t[2]=d=>fs(void 0))
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.skip"),-1)]),_:1
        }
        ),v(s,{
          size:"small",onClick:Fo
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        )],64)):Ol.value?(h(),Oe(s,{
          key:3,size:"small",type:"primary",onClick:Ef
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.flow.confirmHalf"),-1)]),_:1
        }
        )):(h(),C(me,{
          key:4
        }
        ,[bf.value?(h(),Oe(s,{
          key:0,size:"small",onClick:ms
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        )):W("",!0)],64))])],2)):(h(),C(me,{
          key:0
        }
        ,[W("",!0)],64))])):W("",!0),n("div",Ag,[c(oe)?(h(),C("div",Og,[n("div",Lg,[n("div",Eg,[v(A,{
          placement:"bottom-start",width:360,trigger:"click","popper-class":"live-field-settings-popover"
        }
        ,{
          reference:L(()=>[v(s,{
            size:"small",icon:c(xc),circle:"",title:lgText("liveGame.top.fieldSettings")
          }
          ,null,8,["icon"])]),default:L(()=>[n("div",Hg,[n("div",{
            class:"live-field-settings-extra-text"
          }
          ,[n("div",{
            class:"live-field-settings-extra-title"
          }
          ,lgText("liveGame.top.pitchIconsTitle")),n("div",{
            class:"live-field-settings-extra-desc"
          }
          ,lgText("liveGame.top.pitchIconsDesc"))],-1),v(P,{
            modelValue:c(Al),"onUpdate:modelValue":t[4]||(t[4]=d=>Vo(Al)?Al.value=d:null)
          }
          ,null,8,["modelValue"])])]),_:1
        }
        ),v(A,{
          visible:ji.value,"onUpdate:visible":t[5]||(t[5]=d=>ji.value=d),placement:"bottom-start",width:ol.value,trigger:"click","popper-class":"live-field-settings-popover live-field-bench-ops-popover"+(isEnglishUi.value?" live-field-bench-ops-popover--en":"")
        }
        ,{
          reference:L(()=>[v(s,{
            size:"small",circle:"",title:lgText("liveGame.top.fixMenu")
          }
          ,{
            default:L(()=>[v(a,{
              size:14
            }
            ,{
              default:L(()=>[v(c(ed))]),_:1
            }
            )]),_:1
          }
          )]),default:L(()=>[n("div",Dg,[n("div",{
            class:"live-field-settings-title"
          }
          ,lgText("liveGame.top.stateFix"),-1),n("p",{
            class:"live-field-settings-hint"
          }
          ,lgText("liveGame.top.stateFixHint"),-1),n("div",{class:"live-field-bench-ops-grid live-field-bench-ops-grid--corr",role:"group","aria-label":lgText("liveGame.top.stateFix")},[v(s,{
            size:"small",type:"primary",plain:"",disabled:!!Ln.value,title:Ln.value||lgText("liveGame.top.fixRunnersTitle"),class:"live-field-bench-ops-tile",onClick:Dp
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.fixRunners"),-1)]),_:1
          }
          ,8,["disabled","title"]),v(s,{
            size:"small",type:"warning",plain:"",disabled:!!Ln.value,title:Ln.value||lgText("liveGame.top.fixScoreTitle"),class:"live-field-bench-ops-tile",onClick:Mp
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.fixScore"),-1)]),_:1
          }
          ,8,["disabled","title"]),c(forceHalfOn)?(h(),Oe(s,{
            key:0,size:"small",type:"danger",plain:"",disabled:c(l).isGameEnd,title:lgText("liveGame.top.forceHalfTitle"),class:"live-field-bench-ops-tile",onClick:forceHalf
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.top.forceHalf"),-1)]),_:1
          }
          ,8,["disabled"])):W("",!0)])])]),_:1
        }
        ,8,["visible","width"])]),n("div",Ug,[v(s,{size:"small",disabled:substitutionMode.value||!c(f).canUndo||finalReviewMode,onClick:as},{default:L(()=>[Q(lgText("liveGame.top.undo"),-1)]),_:1},8,["disabled"]),v(s,{size:"small",disabled:substitutionMode.value||!c(f).canRedo||finalReviewMode,onClick:Ff},{default:L(()=>[Q(lgText("liveGame.top.redo"),-1)]),_:1},8,["disabled"]),v(s,{size:"small",disabled:substitutionMode.value||c(firstPlayStarted)||finalReviewMode,title:finalReviewMode?lgText("liveGame.top.editLineupFinal"):c(firstPlayStarted)?lgText("liveGame.top.editLineupStarted"):lgText("liveGame.top.editLineupHint"),onClick:openLineupEditor},{default:L(()=>[Q(lgText("liveGame.top.editLineup"),-1)]),_:1},8,["disabled","title"]),v(s,{
          size:"small",onClick:ec
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.top.spray"),-1)]),_:1
        }
        ),v(s,{size:"small",onClick:openReviewDrawer},{default:L(()=>[Q(lgText("liveGame.top.erReview"),-1)]),_:1})])])])):W("",!0),n("div",{
          class:re(["field-svg-wrap",{
            "field-svg-wrap--drag-mode":!0,"field-svg-wrap--runner-drag":!!ne.value
          }
          ])
        }
        ,[v(LiveGameScoreboard,{awayName:At.value?.name??lgText("liveGame.team.away"),homeName:xt.value?.name??lgText("liveGame.team.home"),awayLogo:resolveUploadUrl(At.value?.logo??""),homeLogo:resolveUploadUrl(xt.value?.logo??""),awayScore:c(o).away.score,homeScore:c(o).home.score,inning:c(l).inning,isTop:c(l).isTop,bases:{1:!!c(l).runners[1],2:!!c(l).runners[2],3:!!c(l).runners[3]},balls:c(l).balls,strikes:c(l).strikes,outs:c(l).outs,batter:{name:be.value?.name??"",number:be.value?.number??"",order:Dl.value+1},pitcher:{name:Se.value?.name??"",number:Se.value?.number??"",np:Se.value?.stats?.pitching?.np??0}},null,16),(h(),C("svg",{
          ref_key:"fieldSvgRef",ref:Rn,viewBox:"-300 -150 1080 780",class:"ballpark-svg",onClick:zf
        }
        ,[n("defs",null,[n("linearGradient",{id:"lg-hr-trail",gradientUnits:"userSpaceOnUse",x1:"240",y1:"555",x2:"240",y2:"-80"},[(h(!0),C(me,null,et(LgHrTrailStops,(s,i)=>n("stop",{
          key:i,offset:s.offset,"stop-color":s.color
        }
        )),128))])]),v($u),n("g",{
          class:"bases-group",onClick:t[6]||(t[6]=Ze(()=>{
            
          }
          ,["stop"]))
        }
        ,[...t[98]||(t[98]=[n("rect",{
          class:"field-base",x:"232",y:"540",width:"16",height:"16",opacity:"0"
        }
        ,null,-1),n("rect",{
          class:"field-base",x:"344.5",y:"437.5",width:"16",height:"16",opacity:"0"
        }
        ,null,-1),n("rect",{
          class:"field-base",x:"232",y:"325",width:"16",height:"16",opacity:"0"
        }
        ,null,-1),n("rect",{
          class:"field-base",x:"119.5",y:"437.5",width:"16",height:"16",opacity:"0"
        }
        ,null,-1),n("circle",{
          class:"field-home",cx:"240",cy:"555",r:"12",opacity:"0"
        }
        ,null,-1)])]),c(battedTrail)?(h(),C("path",{key:"batted",class:re(["batted-trail",{"batted-trail--hr":!!c(battedTrail).hr}]),d:c(battedTrail).d,style:c(battedTrail).color?{
          stroke:c(battedTrail).color
        }:null},null,8,["d","style"])):W("",!0),n("g",{class:"chain-trail-layer"},[(h(!0),C(me,null,et(c(chainTrail),(td,ti)=>(h(),C("line",{
          key:td.key,x1:td.x1,y1:td.y1,x2:td.x2,y2:td.y2,class:re(["chain-trail",ti===c(chainTrail).length-1?"chain-trail--solid":`chain-trail--l${Math.min(4,c(chainTrail).length-1-ti)}`])
        }
        ,null,8,["x1","y1","x2","y2","class"]))),128))]),n("g",Gg,[(h(!0),C(me,null,et(Wr.value,d=>(h(),C("g",{
          key:d,"data-pos":d,class:re(["defender-hit",{
            "field-player-hit--disabled":nn.value,"field-player-hit--ghost":ce.value&&ce.value.isDragging&&ce.value.mode==="subswap"&&ce.value.hasMoved&&ce.value.pos===d,"live-sub-swap-out":liveBenchSwapFx.value&&liveBenchSwapFx.value.outPos===d
          }
          ]),onClick:Ze(z=>Ro(d,z),["stop"]),onPointerdown:z=>Qf(d,z)
        }
        ,[(h(),C("g",{
          key:"dcard",transform:ce.value&&ce.value.isDragging&&ce.value.pos===d?`translate(${ce.value.currentX}, ${ce.value.currentY})`:`translate(${za(d).x}, ${za(d).y})`,class:re(["defender-card",{
            "defender-card--dragging":ce.value&&ce.value.isDragging&&ce.value.pos===d
          }
          ])
        }
        ,[n("rect",{
          x:"-22",y:"-22",width:"44",height:"44",rx:"9",class:re(["defender-card__box",{
            "flow-highlight-box":gf(d)
          }
          ])
        }
        ,null,2),n("text",{
          x:"0",y:"-2","text-anchor":"middle",class:re(["defender-card__pos",{
            "flow-highlight-box":gf(d)
          }
          ])
        }
        ,H(d),2),n("text",{
          x:"0",y:"15","text-anchor":"middle",class:re(["defender-card__num",{
            "flow-highlight-box":gf(d)
          }
          ])
        }
        ,"#"+H(tl(nf.value[d])),3)],10,["transform"]))],42,Vg))),128)),v(LiveBenchRings,{targets:liveBenchRingTargets.value},null,16),c(chainHl)?(h(),C("circle",{
          key:`chl-${c(chainHl).seq}`,class:"chain-hl-ring",cx:c(chainHl).x,cy:c(chainHl).y,r:19
        }
        ,null,8,["cx","cy"])):W("",!0),c(hh)?(h(),C("circle",{
          key:`ssb-${c(hh)}`,class:"selfstep-base-hl",cx:c(hh)===4?c(Qo)?.x??240:c(Ke)[c(hh)]?.x??240,cy:c(hh)===4?c(Qo)?.y??555:c(Ke)[c(hh)]?.y??555,r:30
        }
        ,null,8,["cx","cy"])):W("",!0),c(chainDone)?(h(),C("g",{
          class:"lgb-done-badge",transform:`translate(${c(chainDone).x},${c(chainDone).y-27})`
        }
        ,[n("circle",{r:"14",fill:"rgba(20,60,36,.92)",stroke:"#7ee2a0","stroke-width":"2"}),n("text",{y:"5","text-anchor":"middle","font-size":"15","font-weight":"700",fill:"#7ee2a0"},"✓")],8,["transform"])):W("",!0),n("g",{
          class:re(["pitcher-ball-trigger",{
            "pitcher-ball-trigger--disabled":it.value
          }
          ]),transform:"translate(0, 0)",onPointerdown:Ze(Xf,["stop","prevent"]),onClick:Ze(Wf,["stop","prevent"])
        }
        ,[n("circle",{
          cx:Ml().x,cy:Ml().y,r:c(36)/2+3,class:"pitcher-ball-trigger__halo"
        }
        ,null,8,zg),n("image",{
          x:Ml().x-c(36)/2,y:Ml().y-c(36)/2,href:zn,"xlink:href":zn,width:c(36),height:c(36),preserveAspectRatio:"xMidYMid meet"
        }
        ,null,8,qg)],34)]),n("g",jg,[(h(),C(me,null,et([1,2,3],d=>n("g",{
          key:d,class:re(["runner-draggable-group",{
            "runner-draggable-group--drag":ne.value&&ne.value.base===d&&ne.value.moved,"field-player-hit--disabled":nn.value,"live-sub-swap-out":liveBenchSwapFx.value&&liveBenchSwapFx.value.outKind==="runner"&&liveBenchSwapFx.value.outBase===d
          }
          ]),transform:ur(d),onPointerdown:z=>gp(d,z)
        }
        ,[ja(d)?W("",!0):(h(),C("rect",{
          key:0,x:(c(Ke)[d]?.x??240)-c(20),y:(c(Ke)[d]?.y??445)-c(20),width:c(40),height:c(40),class:"runner-empty-hitbox"
        }
        ,null,8,Qg)),ne.value&&ne.value.base===d&&ne.value.moved?W("",!0):(h(),C(me,{
          key:1
        }
        ,[ja(d)&&!zs(ja(d)?.id)?(h(),C("g",{
          key:0,class:"runner-token-g"
        }
        ,[n("circle",{
          cx:c(Ke)[d]?.x??240,cy:(c(Ke)[d]?.y??445)+6,r:"17",class:re(["runner-token-circle",{
            "flow-highlight-token":df.value
          }
          ])
        }
        ,null,2),n("text",{
          x:c(Ke)[d]?.x??240,y:(c(Ke)[d]?.y??445)+12,"text-anchor":"middle",class:"runner-token-num"
        }
        ,"#"+H(tl(ja(d))),1)],2)):W("",!0)],64))],42,Jg)),64))]),n("g",{
          class:re(["batter-at-plate-group",{
            "field-player-hit--disabled":nn.value,"live-sub-swap-out":liveBenchSwapFx.value&&liveBenchSwapFx.value.outKind==="batter"
          }
          ]),onClick:Ze(Ao,["stop"])
        }
        ,[n("circle",{
          cx:"240",cy:"555",r:"17",class:re(["runner-token-circle","batter-token-circle",{
            "flow-highlight-token":qr.value
          }
          ])
        }
        ,null,2),n("text",{
          x:"240",y:"561","text-anchor":"middle",class:"runner-token-num"
        }
        ,"#"+H(tl(be.value)),1)],2),c(Ye).length?(h(),C("g",ob,[(h(!0),C(me,null,et(c(Ye),d=>(h(),Oe(hv,{
          key:"rpath-"+d.key,"path-d":d.pathD,dur:d.dur,mode:d.mode,"label-top":d.labelTop,"label-bottom":d.labelBottom,"exit-x":d.exitX,"exit-y":d.exitY
        }
        ,null,8,["path-d","dur","mode","label-top","label-bottom","exit-x","exit-y"]))),128))])):W("",!0),qe.value&&Bl.value?(h(),C("g",ub,[(h(!0),C(me,null,et(ip.value,d=>(h(),C("g",{
          key:`hsc-svg-q-${d.runner.id??d.runner.name??d.key}`,class:"hsc-queue-svg__item",transform:`translate(${d.x}, ${d.y})`
        }
        ,[n("rect",{
          x:-c(20),y:-c(20),width:c(40),height:c(40),class:re(["runner-base-marker",{
            "hsc-queue-svg__box--active":d.idx===0
          }
          ])
        }
        ,null,10,fb),n("text",{
          x:"0",y:"2","text-anchor":"middle",class:re(["runner-text",{
            "field-svg-label--dual":Na.value
          }
          ])
        }
        ,[d.label.bottom!=null?(h(),C(me,{
          key:0
        }
        ,[n("tspan",cb,H(d.label.top),1),n("tspan",db,H(d.label.bottom),1)],64)):(h(),C("tspan",mb,H(d.label.top),1))],2)],8,pb))),128))])):W("",!0),ne.value&&ne.value.moved?(h(),C("g",vb,[(h(!0),C(me,null,et(Ju.value,d=>(h(),C(me,{
          key:"rdz-"+d.to
        }
        ,[n("rect",{
          x:d.cx-d.r,y:d.cy-d.r,width:d.r*2,height:d.r*2,"data-base":d.to,class:re(["runner-drop-zone-rect",{
            "runner-drop-zone-rect--hot":ze.value?.to===d.to
          }
          ])
        }
        ,null,10,gb),ne.value&&ne.value.moved&&ze.value?.to===d.to?(h(),C(me,{
          key:0
        }
        ,[n("line",{
          x1:d.cx-d.r,y1:d.cy,x2:d.cx+d.r,y2:d.cy,class:"runner-drop-zone-split"
        }
        ,null,8,bb),n("rect",{
          x:d.cx-d.r,y:d.cy-d.r,width:d.r*2,height:d.r,class:re(["runner-drop-zone-half runner-drop-zone-half--safe",{
            "runner-drop-zone-half--active":ze.value?.half==="safe","runner-drop-zone-half--muted":ze.value?.half==="out"
          }
          ])
        }
        ,null,10,_b),n("rect",{
          x:d.cx-d.r,y:d.cy,width:d.r*2,height:d.r,class:re(["runner-drop-zone-half runner-drop-zone-half--out",{
            "runner-drop-zone-half--active":ze.value?.half==="out","runner-drop-zone-half--muted":ze.value?.half==="safe"
          }
          ])
        }
        ,null,10,hb),n("rect",{
          x:d.cx-30,y:d.cy-d.r/2-11,width:"60",height:"22",rx:"6",class:re(["runner-drop-zone-pill runner-drop-zone-pill--safe",{
            "runner-drop-zone-pill--hl":ze.value?.half==="safe"
          }
          ])
        }
        ,null,10,yb),n("text",{
          x:d.cx,y:d.cy-d.r/2,class:re(["runner-drop-zone-txt runner-drop-zone-txt--safe",{
            "runner-drop-zone-txt--hl":ze.value?.half==="safe"
          }
          ]),"dominant-baseline":"middle","pointer-events":"none"
        }
        ,lgText("liveGame.field.safe"),10,wb),n("rect",{
          x:d.cx-30,y:d.cy+d.r/2-11,width:"60",height:"22",rx:"6",class:re(["runner-drop-zone-pill runner-drop-zone-pill--out",{
            "runner-drop-zone-pill--hl":ze.value?.half==="out"
          }
          ])
        }
        ,null,10,Sb),n("text",{
          x:d.cx,y:d.cy+d.r/2,class:re(["runner-drop-zone-txt runner-drop-zone-txt--out",{
            "runner-drop-zone-txt--hl":ze.value?.half==="out"
          }
          ]),"dominant-baseline":"middle","pointer-events":"none"
        }
        ,lgText("liveGame.field.out"),10,kb)],64)):W("",!0)],64))),128))])):W("",!0),c(ka)?(h(),C("g",Pb,[n("image",{
          x:c(Xn)-12,y:c(Yn)-12,href:zn,"xlink:href":zn,width:"24",height:"24",preserveAspectRatio:"xMidYMid meet"
        }
        ,null,8,Cb)])):W("",!0),n("g",{class:"hr-fireworks-layer","pointer-events":"none"}),c(hrDragPreview)?(h(),C("g",{key:"hr-preview",class:"hr-drag-preview",transform:`translate(${c(hrDragPreview).x}, ${c(hrDragPreview).y})`},[n("circle",{
          r:"16",fill:"none",stroke:"url(#lg-hr-trail)","stroke-width":"3","stroke-dasharray":"5 4"
        }
        ),n("text",{
          y:"-26","text-anchor":"middle",class:"hr-drag-preview__label"
        }
        ,lgText("liveGame.field.hrLanding"))])):W("",!0),ne.value&&ne.value.moved&&c(l).runners[ne.value.base]?(h(),C("g",{
          key:4,class:"runner-drag-floater","pointer-events":"none",transform:ur(ne.value.base)
        }
        ,[n("circle",{
          cx:(c(Ke)[ne.value.base]?.x??200),cy:(c(Ke)[ne.value.base]?.y??200)+6,r:"17",class:"runner-token-circle runner-token-circle--floater"
        }
        ,null),n("text",{
          x:(c(Ke)[ne.value.base]?.x??200),y:(c(Ke)[ne.value.base]?.y??200)+12,"text-anchor":"middle",class:"runner-token-num"
        }
        ,"#"+H(tl(ja(ne.value.base))),1)],8,Bb)):W("",!0)],512)),qe.value&&Bl.value?(h(),C("div",{
          key:0,class:"hsc-inline",onClick:t[11]||(t[11]=Ze(()=>{
            
          }
          ,["stop"]))
        }
        ,[n("div",xb,[n("button",{
          type:"button",class:"hsc-inline__btn hsc-inline__btn--out",onClick:t[7]||(t[7]=d=>Tl("out"))
        }
        ,lgText("liveGame.field.out")),n("button",{
          type:"button",class:"hsc-inline__btn hsc-inline__btn--safe",onClick:t[8]||(t[8]=d=>Tl("safe"))
        }
        ,lgText("liveGame.field.safe"))])])):W("",!0)],2),W("",!0),c(F)?n("div",{class:"live-bench-left-col"},[v(LiveBenchPanel,liveBenchPanelProps("offense"),null,16),c(Ll).length?(h(),C("div",{
          key:0,class:"live-lineup-rail",role:"group","aria-label":lgText("liveGame.field.currentLineup")
        }
        ,[n("div",{class:"live-lineup-rail__head"},[n("span",{class:"live-lineup-rail__title"},lgText("liveGame.field.lineup")),n("span",{class:"live-lineup-rail__team"},H(c(l).isTop?(At.value?.name??lgText("liveGame.team.away")):(xt.value?.name??lgText("liveGame.team.home"))),1)]),n("ol",{class:"live-lineup-rail__list"},[(h(!0),C(me,null,et(c(Ll),(d,z)=>(h(),C("li",{
          key:d.id??z,class:re(["live-lineup-rail__item",{
            "live-lineup-rail__item--current":z===c(Dl),"live-lineup-rail__item--drop":c(liveLineupHoverId)===Number(d.id)
          }]),"aria-current":z===c(Dl)?"true":void 0,onClick:(ev)=>{ev&&ev.stopPropagation&&ev.stopPropagation();liveBenchConsumePendingClicks({kind:"lineup",playerId:Number(d.id)})}
        }
        ,[n("span",{class:"live-lineup-rail__order"},H(z+1),1),n("span",{class:"live-lineup-rail__num"},"#"+H(d.number??"-"),1),n("span",{class:"live-lineup-rail__name"},H(d.name??"-"),1)],10,["aria-current","onClick"]))),128))])])):W("",!0)]):W("",!0),c(F)&&c(Ll).length?(h(),C("div",{
          key:"lineup-fixed",class:"live-lineup-rail live-lineup-rail--fixed",role:"group","aria-label":"当前进攻方打线"
        }
        ,[n("div",{class:"live-lineup-rail__head"},[n("span",{class:"live-lineup-rail__title"},"打线"),n("span",{class:"live-lineup-rail__team"},H(c(l).isTop?(At.value?.name??"客队"):(xt.value?.name??"主队")),1)]),n("ol",{class:"live-lineup-rail__list"},[(h(!0),C(me,null,et(c(Ll),(d,z)=>(h(),C("li",{
          key:"fx-"+(d.id??z),class:re(["live-lineup-rail__item",{
            "live-lineup-rail__item--current":z===c(Dl),"live-lineup-rail__item--drop":c(liveLineupHoverId)===Number(d.id)
          }]),"aria-current":z===c(Dl)?"true":void 0,onClick:(ev)=>{ev&&ev.stopPropagation&&ev.stopPropagation();liveBenchConsumePendingClicks({kind:"lineup",playerId:Number(d.id)})}
        }
        ,[n("span",{class:"live-lineup-rail__order"},H(z+1),1),n("span",{class:"live-lineup-rail__num"},"#"+H(d.number??"-"),1),n("span",{class:"live-lineup-rail__name"},H(d.name??"-"),1)],10,["aria-current","onClick"]))),128))])])):W("",!0),c(F)?v(LiveBenchPanel,liveBenchPanelProps("defense"),null,16):W("",!0),v(LiveBenchGhost,{ui:liveBenchDragUi.value},null,16),n("div",{
          class:"field-quick-pitch",onClick:t[35]||(t[35]=Ze(()=>{
            
          }
          ,["stop"]))
        }
        ,[v(s,{
          size:"small",class:re(["field-quick-pitch__btn field-quick-pitch__btn--ball",{
            "field-quick-pitch__btn--fade":c(ht)==="B"
          }
          ]),disabled:it.value,title:lgText("liveGame.field.ballTitle"),onPointerdown:t[30]||(t[30]=Ze(d=>$a("B","pitch:B"),["prevent"]))
        }
        ,{
          default:L(()=>[v(B,{
            class:"field-quick-pitch__glyph",variant:c(kn)("pitch:B")
          }
          ,null,8,["variant"]),n("span",{
            class:"field-quick-pitch__cn"
          }
          ,lgText("liveGame.field.ball"),-1)]),_:1
        }
        ,8,["class","disabled"]),v(s,{
          size:"small",class:re(["field-quick-pitch__btn field-quick-pitch__btn--strike",{
            "field-quick-pitch__btn--fade":c(ht)==="S"
          }
          ]),disabled:it.value,title:lgText("liveGame.field.strikeTitle"),onPointerdown:t[31]||(t[31]=Ze(d=>$a("S","pitch:S"),["prevent"]))
        }
        ,{
          default:L(()=>[v(B,{
            class:"field-quick-pitch__glyph",variant:c(kn)("pitch:S")
          }
          ,null,8,["variant"]),n("span",{
            class:"field-quick-pitch__cn"
          }
          ,lgText("liveGame.field.strike"),-1)]),_:1
        }
        ,8,["class","disabled"]),v(s,{
          size:"small",class:re(["field-quick-pitch__btn field-quick-pitch__btn--swing",{
            "field-quick-pitch__btn--fade":c(ht)==="SM"
          }
          ]),disabled:it.value,title:lgText("liveGame.field.swingTitle"),onPointerdown:t[32]||(t[32]=Ze(d=>$a("SM","pitch:SM"),["prevent"]))
        }
        ,{
          default:L(()=>[v(B,{
            class:"field-quick-pitch__glyph",variant:c(kn)("open:swing_miss")
          }
          ,null,8,["variant"]),n("span",{
            class:"field-quick-pitch__cn"
          }
          ,lgText("liveGame.field.swing"),-1)]),_:1
        }
        ,8,["class","disabled"]),v(s,{
          size:"small",class:re(["field-quick-pitch__btn field-quick-pitch__btn--foul",{
            "field-quick-pitch__btn--fade":c(ht)==="F"
          }
          ]),disabled:it.value,title:lgText("liveGame.field.foulTitle"),onPointerdown:t[33]||(t[33]=Ze(d=>$a("F","pitch:F"),["prevent"]))
        }
        ,{
          default:L(()=>[v(B,{
            class:"field-quick-pitch__glyph",variant:c(kn)("pitch:F")
          }
          ,null,8,["variant"]),n("span",{
            class:"field-quick-pitch__cn"
          }
          ,lgText("liveGame.field.foul"),-1)]),_:1
        }
        ,8,["class","disabled"]),v(s,{
          size:"small",class:re(["field-quick-pitch__btn field-quick-pitch__btn--bip",{
            "field-quick-pitch__btn--fade":c(ht)==="BIP"
          }
          ]),disabled:it.value,title:lgText("liveGame.field.bipTitle"),onPointerdown:t[34]||(t[34]=Ze(d=>$a("BIP","open:bip"),["prevent"]))
        }
        ,{
          default:L(()=>[v(B,{
            class:"field-quick-pitch__glyph",variant:c(kn)("open:bip")
          }
          ,null,8,["variant"]),n("span",{
            class:"field-quick-pitch__cn"
          }
          ,lgText("liveGame.field.bip"),-1)]),_:1
        }
        ,8,["class","disabled"])])])])]),c(oe)?v(LiveGamePbpSplitter,{dock:pbpEffectiveDock.value},null,8,["dock"]):W("",!0),c(oe)?v(LiveGamePlayByPlay,{logs:ke.value,dock:pbpEffectiveDock.value,allowHorizontal:!pbpNarrow.value,editable:!finalReviewMode&&!substitutionMode.value,onDockChange:setPbpDock,onEditReason:editRunnerOutOtherReason},null,8,["logs","dock","allowHorizontal","editable"]):W("",!0)],512)],2)):(h(),C("div",pg,[v(m,{
          description:lgText("liveGame.verify.busy")
        }
        )]))],2)]),_:1
      }
      )),[[U,c(Le)]]),v(Y,{
        modelValue:lt.value,"onUpdate:modelValue":t[36]||(t[36]=d=>lt.value=d),title:rf.value,width:"440px","append-to-body":"","close-on-click-modal":!1,"close-on-press-escape":!0,class:"inning-change-dialog",onClose:mo
      }
      ,{
        footer:L(()=>[v(s,{
          onClick:mo
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        ),v(s,{
          type:"primary",onClick:Lf
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.inning.accept"),-1)]),_:1
        }
        )]),default:L(()=>[Ja.value?(h(),C("div",Ab,[n("p",Ob,H(of.value),1),n("div",Lb,[n("div",Eb,H(Ja.value.teamName),1),n("div",Nb,lgText("liveGame.inning.summary",{runs:Ja.value.runsInHalf,hits:Ja.value.h,oppE:Ja.value.oppE}),1)]),n("p",Hb,lgText("liveGame.inning.pitcherNp",{name:Vr.value?.name??"—",np:Vr.value?.np??0}),1),n("div",Db,[n("span",{
          class:"inning-change-next-label"
        }
        ,lgText("liveGame.inning.upNext"),-1),n("p",Mb,H(sf.value),1)])])):W("",!0)]),_:1
      }
      ,8,["modelValue","title"]),v(Y,{
        modelValue:Ma.value,"onUpdate:modelValue":t[38]||(t[38]=d=>Ma.value=d),title:lgText("liveGame.bench.addTitle"),width:"360px","close-on-click-modal":c(Fi),onClose:gs
      }
      ,{
        footer:L(()=>[v(s,{
          onClick:gs
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        ),v(s,{
          type:"primary",disabled:Ua.value===""||la.value,onClick:uc
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.bench.add"),-1)]),_:1
        }
        ,8,["disabled"])]),default:L(()=>[v(ee,{
          modelValue:Ua.value,"onUpdate:modelValue":t[37]||(t[37]=d=>Ua.value=d),placeholder:lgText("liveGame.bench.search"),style:{
            width:"100%"
          }
          ,filterable:"",clearable:"",teleported:!1,loading:la.value,disabled:la.value
        }
        ,{
          default:L(()=>[(h(!0),C(me,null,et(Rr.value,d=>(h(),Oe(j,{
            key:d.id,label:`${d.name} (#${d.number??"-"})`,value:d.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue","loading","disabled"])]),_:1
      }
      ,8,["modelValue","close-on-click-modal"]),(h(),Oe(gi,{
        to:"body"
      }
      ,[Vn(n("div",{class:isEnglishUi.value?"rdm rdm--en":"rdm"},[n("div",{
        class:"rdm__backdrop",onClick:Hi
      }
      ),n("div",{
        class:"rdm__panel",style:ba(Ca.value),role:"dialog","aria-modal":"true","aria-label":lr.value,onClick:t[39]||(t[39]=Ze(()=>{
          
        }
        ,["stop"]))
      }
      ,[Vn(n("div",Vb,null,512),[[_a,Pl.value]]),n("header",Wb,[n("div",Xb,[ge.value&&ge.value.phase!=="result"?(h(),C("button",{
        key:0,type:"button",class:"rdm__back",onClick:yp
      }
      ,[v(a,null,{
        default:L(()=>[v(c(Su))]),_:1
      }
      ),n("span",null,lgText("liveGame.common.back"),-1)])):W("",!0)]),n("h2",Yb,H(lr.value),1),n("div",Kb,[n("button",{
        type:"button",class:"rdm__head-close","aria-label":lgText("liveGame.common.close"),onClick:Hi
      }
      ,[v(a,null,{
        default:L(()=>[v(c(nl))]),_:1
      }
      )])])]),ge.value?(h(),C("div",zb,[ge.value.phase==="result"?(h(),C("div",qb,[n("p",jb,H(Zu.value),1),n("p",{
        class:"rdm__hint"
      }
      ,lgText("liveGame.rdm.selectResult"),-1),n("div",{
        class:"rdm__sep"
      }
      ,null,-1),n("button",{
        type:"button",class:"rdm__item rdm__item--ok",onClick:_p
      }
      ,[...t[147]||(t[147]=[n("span",{
        class:"rdm__cn"
      }
      ,"安全",-1),n("span",{
        class:"rdm__en"
      }
      ,"Safe",-1)])]),n("button",{
        type:"button",class:"rdm__item rdm__item--out",onClick:hp
      }
      ,[...t[148]||(t[148]=[n("span",{
        class:"rdm__cn"
      }
      ,"出局",-1),n("span",{
        class:"rdm__en"
      }
      ,"Out",-1)])])])):ge.value.phase==="safePick"?(h(),C("div",Jb,[n("p",Qb,H(rdmSafePrompt.value),1),(h(!0),C(me,null,et(np.value,d=>(h(),C("button",{
        key:d.id,type:"button",class:"rdm__item",onClick:z=>Sp(d)
      }
      ,[n("span",e_,[n("span",null,H(d.emph?d.cn.replace(`（${d.emph}）`,"（"):d.cn),1),d.emph?(h(),C("strong",{key:0,class:"rdm__cn-emph"},H(d.emph),1)):W("",!0),d.emph?n("span",null,"）",-1):W("",!0)]),n("span",t_,H(d.en),1)],8,Zb))),128))])):ge.value.phase==="outPick"?(h(),C("div",n_,[n("p",a_,H(rdmOutPrompt.value),1),(h(!0),C(me,null,et(ap.value,d=>(h(),C("button",{
        key:d.id,type:"button",class:"rdm__item",onClick:z=>kp(d)
      }
      ,[n("span",i_,H(d.cn),1),n("span",s_,H(d.en),1)],8,l_))),128))])):W("",!0)])):W("",!0),n("footer",{
        class:"rdm__foot"
      }
      ,[n("button",{
        type:"button",class:"rdm__cancel",onClick:Hi
      }
      ,lgText("liveGame.common.cancel"))])],12,Gb)],512),[[_a,ge.value!=null]])])),(h(),Oe(gi,{
        to:"body"
      }
      ,[Vn(n("div",{
        class:isEnglishUi.value?"rdm rdm--en":"rdm"
      }
      ,[n("div",{
        class:"rdm__backdrop",onClick:Fl
      }
      ),n("div",{
        class:"rdm__panel",style:ba(Ca.value),role:"dialog","aria-modal":"true","aria-label":lgText("liveGame.rdm.outReasonTitle"),onClick:t[40]||(t[40]=Ze(()=>{
          
        }
        ,["stop"]))
      }
      ,[Vn(n("div",{
        class:"rdm__pointer-guard","aria-hidden":"true"
      }
      ,null,512),[[_a,Pl.value]]),n("header",{
        class:"rdm__head"
      }
      ,[n("div",{
        class:"rdm__head-slot"
      }
      ,null,512),n("h2",{
        class:"rdm__title"
      }
      ,lgText("liveGame.rdm.outReason"),-1),n("div",{
        class:"rdm__head-slot rdm__head-slot--end"
      }
      ,[n("button",{
        type:"button",class:"rdm__head-close","aria-label":lgText("liveGame.common.close"),onClick:Fl
      }
      ,[v(a,null,{
        default:L(()=>[v(c(nl))]),_:1
      }
      )])])]),n("div",{
        class:"rdm__body"
      }
      ,[n("div",{
        class:"rdm__scroll"
      }
      ,[Di.value?(h(),C("p",{
        key:0,class:"rdm__label"
      }
      ,lgText("liveGame.rdm.runnerOutHome",{number:Di.value.runner.number??"-",name:Di.value.runner.name}),1)):W("",!0),(h(!0),C(me,{key:1},et(homeOutReasonItems.value,d=>n("button",{
        key:d.key,type:"button",class:"rdm__item",onClick:()=>op(d.key)
      }
      ,[n("span",{
        class:"rdm__cn"
      }
      ,H(d.cn),1),n("span",{
        class:"rdm__en"
      }
      ,H(d.en),1)])),128))])]),n("footer",{
        class:"rdm__foot"
      }
      ,[n("button",{
        type:"button",class:"rdm__cancel",onClick:Fl
      }
      ,lgText("liveGame.common.cancel"))])])],512),[[_a,Cl.value]])])),v(Y,{
        modelValue:Wa.value,"onUpdate:modelValue":t[43]||(t[43]=d=>Wa.value=d),title:lgText("liveGame.fixRunners.title"),width:"440px","destroy-on-close":"","append-to-body":!0,"close-on-click-modal":c(Fi),class:re(["runner-manual-fix-dialog",{"runner-manual-fix-dialog--en":isEnglishUi.value}])
      }
      ,{
        footer:L(()=>[v(s,{
          onClick:t[42]||(t[42]=d=>Wa.value=!1)
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        ),v(s,{
          type:"primary",onClick:Xp
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.apply"),-1)]),_:1
        }
        )]),default:L(()=>[n("p",{
          class:"runner-manual-fix__hint"
        }
        ,lgText("liveGame.fixRunners.hint"),-1),n("div",u_,[n("span",{
          class:"runner-manual-fix__label"
        }
        ,lgText("liveGame.fixRunners.assignPa"),-1),v(w,{
          modelValue:Xa.value,"onUpdate:modelValue":t[41]||(t[41]=d=>Xa.value=d),size:"small"
        }
        ,{
          default:L(()=>[v(V,{
            value:"current"
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.fixRunners.currentPa",{order:zi.value}),1)]),_:1
          }
          ),v(V,{
            value:"previous",disabled:!qi.value
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.fixRunners.previousPa",{order:xr.value}),1)]),_:1
          }
          ,8,["disabled"])]),_:1
        }
        ,8,["modelValue"])]),n("div",p_,[(h(),C(me,null,et(Ep.value,d=>n("div",{
          key:d.base,class:"runner-manual-fix__row"
        }
        ,[n("span",f_,H(d.label),1),n("div",c_,[v(ee,{
          modelValue:je[d.base],"onUpdate:modelValue":z=>je[d.base]=z,clearable:"",filterable:"",placeholder:d.base==="home"?lgText("liveGame.fixRunners.noScoringRunner"):lgText("liveGame.fixRunners.noRunner"),class:"runner-manual-fix__select"
        }
        ,{
          default:L(()=>[(h(!0),C(me,null,et(Or.value,z=>(h(),Oe(j,{
            key:z.id,label:`${z.name} (#${z.number??"-"})`,value:z.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue","onUpdate:modelValue","placeholder"]),d.base!=="home"?(h(),Oe(s,{
          key:0,size:"small",disabled:je[d.base]==null,onClick:z=>Wp(d.base)
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.fixRunners.advance"),-1)]),_:1
        }
        ,8,["disabled","onClick"])):W("",!0)])])),64))])]),_:1
      }
      ,8,["modelValue","close-on-click-modal"]),v(Y,{
        modelValue:Ya.value,"onUpdate:modelValue":t[52]||(t[52]=d=>Ya.value=d),title:lgText("liveGame.fixScore.title"),width:"480px","destroy-on-close":"","append-to-body":!0,"close-on-click-modal":c(Fi),class:"score-adjust-dialog"
      }
      ,{
        footer:L(()=>[v(s,{
          onClick:t[51]||(t[51]=d=>Ya.value=!1)
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.cancel"),-1)]),_:1
        }
        ),v(s,{
          type:"primary",disabled:tn.value<1,onClick:Gp
        }
        ,{
          default:L(()=>[Q(lgText("liveGame.common.apply"),-1)]),_:1
        }
        ,8,["disabled"])]),default:L(()=>[n("p",{
          class:"score-adjust__hint"
        }
        ,lgText("liveGame.fixScore.hint"),-1),n("div",d_,[n("div",m_,[n("span",{
          class:"score-adjust__label"
        }
        ,lgText("liveGame.fixScore.team"),-1),v(w,{
          modelValue:mn.value,"onUpdate:modelValue":t[44]||(t[44]=d=>mn.value=d),size:"small"
        }
        ,{
          default:L(()=>[v(V,{
            value:"away"
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.fixScore.awayPrefix",{name:At.value?.name??""}),1)]),_:1
          }
          ),v(V,{
            value:"home"
          }
          ,{
            default:L(()=>[Q(lgText("liveGame.fixScore.homePrefix",{name:xt.value?.name??""}),1)]),_:1
          }
          )]),_:1
        }
        ,8,["modelValue"])]),n("div",v_,[n("span",{
          class:"score-adjust__label"
        }
        ,lgText("liveGame.fixScore.inning"),-1),v(E,{
          modelValue:En.value,"onUpdate:modelValue":t[45]||(t[45]=d=>En.value=d),min:1,max:yn,size:"small"
        }
        ,null,8,["modelValue"]),n("span",g_,lgText("liveGame.fixScore.inningRuns",{runs:Hp.value}),1)]),n("div",b_,[n("span",{
          class:"score-adjust__label"
        }
        ,lgText("liveGame.fixScore.deduct"),-1),v(E,{
          modelValue:Ht.value,"onUpdate:modelValue":t[46]||(t[46]=d=>Ht.value=d),min:1,max:tn.value,disabled:tn.value<1,size:"small"
        }
        ,null,8,["modelValue","max","disabled"]),n("span",__,lgText("liveGame.fixScore.maxRuns",{max:tn.value}),1)]),n("div",h_,[n("span",{
          class:"score-adjust__label"
        }
        ,lgText("liveGame.fixScore.rbi"),-1),n("div",y_,[v(ee,{
          modelValue:Dt.value,"onUpdate:modelValue":t[47]||(t[47]=d=>Dt.value=d),clearable:"",filterable:"",placeholder:lgText("liveGame.fixScore.noRbi"),class:"score-adjust__select"
        }
        ,{
          default:L(()=>[(h(!0),C(me,null,et(ra.value,d=>(h(),Oe(j,{
            key:d.id,label:`${d.name} (#${d.number??"-"}) · RBI ${d.stats?.batting?.rbi??0}`,value:d.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue"]),Dt.value!=null?(h(),Oe(E,{
          key:0,modelValue:Zt.value,"onUpdate:modelValue":t[48]||(t[48]=d=>Zt.value=d),min:0,max:Nl.value,size:"small",class:"score-adjust__num"
        }
        ,null,8,["modelValue","max"])):W("",!0)])]),n("div",w_,[n("span",{
          class:"score-adjust__label"
        }
        ,lgText("liveGame.fixScore.runs"),-1),n("div",S_,[v(ee,{
          modelValue:Mt.value,"onUpdate:modelValue":t[49]||(t[49]=d=>Mt.value=d),clearable:"",filterable:"",placeholder:lgText("liveGame.fixScore.noRuns"),class:"score-adjust__select"
        }
        ,{
          default:L(()=>[(h(!0),C(me,null,et(ra.value,d=>(h(),Oe(j,{
            key:"r-"+d.id,label:`${d.name} (#${d.number??"-"}) · R ${d.stats?.batting?.r??0}`,value:d.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue"]),Mt.value!=null?(h(),Oe(E,{
          key:0,modelValue:en.value,"onUpdate:modelValue":t[50]||(t[50]=d=>en.value=d),min:0,max:Hl.value,size:"small",class:"score-adjust__num"
        }
        ,null,8,["modelValue","max"])):W("",!0)])])])]),_:1
      }
      ,8,["modelValue","close-on-click-modal"]),v(Y,{
        modelValue:Bn.value,"onUpdate:modelValue":t[54]||(t[54]=d=>Bn.value=d),width:`${we.width}px`,top:cl.value,modal:!1,"modal-penetrable":"","lock-scroll":!1,"align-center":!1,transition:"","destroy-on-close":"","append-to-body":"","show-close":!1,"modal-class":"live-watch-float-overlay",class:re(["live-watch-float-dialog",{
          "live-watch-float-dialog--resizing":Ot.value,"live-watch-float-dialog--restored":fl.value,"live-watch-float-dialog--maximized":rn.value
        }
        ]),"close-on-click-modal":!1,onOpen:dl,onOpened:Au,onClose:Ou,onClosed:Lu
      }
      ,{
        header:L(()=>[n("div",k_,[n("span",{
          class:"live-watch-float-header-title"
        }
        ,lgText("liveGame.watchFloat.title"),-1),n("div",P_,[n("button",{
          type:"button",class:"live-watch-float-header-btn",title:rn.value?lgText("liveGame.watchFloat.restore"):lgText("liveGame.watchFloat.maximize"),onClick:Si
        }
        ,[rn.value?(h(),C("svg",I_,[...t[166]||(t[166]=[n("rect",{
          x:"1.5",y:"-0.5",width:"8",height:"8",rx:"1",fill:"var(--el-bg-color)",stroke:"currentColor","stroke-width":"1.5"
        }
        ,null,-1),n("rect",{
          x:"0",y:"1.5",width:"8",height:"8",rx:"1",fill:"none",stroke:"currentColor","stroke-width":"1.5"
        }
        ,null,-1)])])):(h(),C("svg",B_,[...t[165]||(t[165]=[n("rect",{
          x:"1.5",y:"1.5",width:"9",height:"9",rx:"1",fill:"none",stroke:"currentColor","stroke-width":"1.5"
        }
        ,null,-1)])]))],8,C_),n("button",{
          type:"button",class:"live-watch-float-header-btn live-watch-float-header-btn--close",title:lgText("liveGame.watchFloat.close"),onClick:t[53]||(t[53]=d=>Bn.value=!1)
        }
        ,[v(a,null,{
          default:L(()=>[v(c(nl))]),_:1
        }
        )])])])]),footer:L(()=>[n("div",T_,[n("button",{
          type:"button",class:"live-watch-float-resize-handle","aria-label":lgText("liveGame.watchFloat.resizeAria"),onPointerdown:Du
        }
        ,null,32)])]),default:L(()=>[n("div",{
          class:"live-watch-float-body",style:ba({
            height:`${we.bodyHeight}px`
          }
          )
        }
        ,[Gs.value?(h(),C("iframe",{
          key:0,ref_key:"liveWatchIframeRef",ref:pl,class:"live-watch-float-iframe",title:lgText("liveGame.watchFloat.title"),src:Gs.value
        }
        ,null,8,F_)):W("",!0)],4)]),_:1
      }
      ,8,["modelValue","width","top","class"]),v(Y,{
        modelValue:c(sn),"onUpdate:modelValue":t[55]||(t[55]=d=>Vo(sn)?sn.value=d:null),title:lgText("liveGame.top.spray"),width:"480","append-to-body":"",class:"hit-spray-heatmap-dialog",style:ba(Ca.value),"close-on-click-modal":!0
      }
      ,{
        default:L(()=>[v(Xv,{
          records:c(Kn)
        }
        ,null,8,["records"])]),_:1
      }
      ,8,["modelValue","style"]),v(LiveGamePitchMenu,{
        visible:aa.value,"pitch-play-disabled":it.value,"show-foul-tip-out":jp.value,"show-dropped-third-strike":Jp.value,"show-dk3-other-runner-out":Qp.value,"runner-count-on-base":Zp.value,"current-outs":l.outs,"first-base-occupied":!!l.runners[1],"second-base-occupied":!!l.runners[2],"runner-on-third":!!l.runners[3],"initial-panel-stack":Ha.value,"show-menu-option-icons":c(Al),"can-undo":Cr.value,"block-click-ms-after-open":240,"center-offset-x":Cn.value,"inning":l.inning,"is-top":l.isTop,"balls":l.balls,"strikes":l.strikes,"game-mode":N.value,onClose:gt,onUndo:Kf,onCommand:$o
      }
      ,null,8,["visible","pitch-play-disabled","show-foul-tip-out","show-dropped-third-strike","show-dk3-other-runner-out","runner-count-on-base","current-outs","first-base-occupied","second-base-occupied","runner-on-third","initial-panel-stack","show-menu-option-icons","can-undo","center-offset-x","inning","is-top","balls","strikes","game-mode"]),v(pv,{
        visible:On.value,title:Tp.value,prompt:Ap.value,groups:Op.value,"block-click-ms-after-open":420,"center-offset-x":Cn.value,onClose:Kt,onSelect:cc
      }
      ,null,8,["visible","title","prompt","groups","center-offset-x"]),v(LiveGameEarnedRunDrawer,{key:reviewDrawerSession.value,visible:reviewDrawerVisible.value,"onUpdate:visible":(v2)=>{reviewDrawerVisible.value=v2},gameId:c(R),playEvents:c(f.playEvents),homeLineup:c(f.homeLineup),awayLineup:c(f.awayLineup),homeBench:c(f.homeBench),awayBench:c(f.awayBench),homeFieldingPitcherRow:c(f.homeFieldingPitcherRow),awayFieldingPitcherRow:c(f.awayFieldingPitcherRow),homeRoster:c(f.homeRoster),awayRoster:c(f.awayRoster)})])
    }
    
  }
  
}
),uh=wa(Y_,[["__scopeId","data-v-78b7b6a8"]]);

export default uh;
