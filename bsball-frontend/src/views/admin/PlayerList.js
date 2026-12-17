// PlayerList —— 行为保真移植自编译产物 PlayerList-qW20Eiqf（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
// 2026-09-27 issue #29 改造：基本信息/球队经历分块 + 简历式多段经历编辑器与多队展示。
// 2026-09-30 H36：位置列按当前球队经历（勾选「当前球队」）的位置有序并集（去重、逗号分隔）聚合 + 溢出省略（show-overflow-tooltip）。
// 2026-09-30 H37：位置列显示口径调整——列内仅英文简称（如 "LF, P"），鼠标悬浮显示全称（ElTooltip）；超列宽保持省略号。
// 2026-10-15 #310 延伸：筛选区「自由球员」选项仅特权身份（superAdmin/tenantAdmin）渲染——复用既有 hPrivileged（受限角色无自由球员视图，与后端 PlayerService.list 守卫同口径）。
// 本页已脱离编译产物逐字对照（设计变更页），后续以本文件为准维护；重跑生成器须保留本改造。
import { ElAlert as HAlert, ElRadioGroup as Pl, ElDropdown as Ul, ElImage as Tl, ElDialog as Hl, ElCol as $l, ElDropdownMenu as zl, ElDivider as jl, ElRadioButton as ql, ElDatePicker as Kl, ElIcon as Wl, ElRow as Xl, ElTableColumn as Gl, ElInput as Ql, ElSkeleton as Jl, ElSwitch as Ew, ElFormItem as Zl, ElMessage as p, ElUpload as en, ElTable as an, ElAvatar as tn, ElOption as nn, ElDropdownItem as on, ElEmpty as un, ElButton as rn, ElCard as sn, ElSelect as dn, ElCollapseTransition as mn, ElMessageBox as vn, ElTag as fn, vLoading as gn, ElTooltip as pn, ElForm as yn } from 'element-plus';
import { nextTick as Oe, withModifiers as Pe, createElementBlock as b, normalizeStyle as vt, defineComponent as Nl, createTextVNode as s, computed as N, toDisplayString as V, createElementVNode as f, unref as g, normalizeClass as na, vShow as Ol, mergeProps as Yl, createBlock as R, ref as v, createVNode as t, withDirectives as ft, openBlock as m, withCtx as n, onUnmounted as ln, Fragment as q, withKeys as Ra, watch as Ue, onMounted as kt, renderList as ie, reactive as oa, createCommentVNode as H } from 'vue';
import { ArrowDown as Ll, ArrowUp as Al, MoreFilled as cn } from '@element-plus/icons-vue';
import { useRouter as _n, useRoute as hn } from 'vue-router';
import { useMediaQuery as bn } from '../../composables/useMediaQuery';
import { resolveAssetUrl as ve } from '../../api/request';
import { formatDateYmd as ct } from '../../utils/dateExtras';
import { useSettingsStore as wn } from '../../stores/settings';
import { exportSfc as kn } from '../../utils/exportSfc';
import { resourceApi as In } from '../../api/system';
import { dictTypeApi as En } from '../../api/system';
import { dictDataApi as Vn } from '../../api/system';
import { uploadResource as gt } from '../../api/system';
import { userApi as uq } from '../../api/system';
import InvitePlayerDialog from '../../components/admin/InvitePlayerDialog.vue';
import { fetchAllPlayers as pt } from '../../api/business';
import { playerApi as Ve } from '../../api/business';
import { accountApi as hSelfApi } from '../../api/account';
import { useAuthStore as hA } from '../../stores/auth';
import { teamApi as Bn } from '../../api/business';
import { DEFAULT_AVATAR_SVG_PATH as xn } from '../../utils/placeholderAssets';
import Cn from '../../components/admin/AdminListScaffold.js';
import Dn from '../../components/admin/AdminPagination.js';
import { useFixedOperationColumn as Sn } from '../../composables/useListTable';
import { useListTableAttrs as Fn } from '../../composables/useListTable';
import { useModalClose as Rn } from '../../composables/useModalClose';
import { useSuperAdminTenantColumn as Mn } from '../../composables/useSuperAdminTenantColumn';
import { useSubmitLock as bt } from '../../composables/useSubmitLock';
import { usePermission as Ii } from '../../composables/usePermission';
import { formatPosition as Ma } from '../../utils/playerOptions';
import { POSITION_LABELS as Pn } from '../../utils/playerOptions';
import { formatBatsThrows as Un } from '../../utils/playerOptions';
import { PLAYER_STATUS_OPTIONS as yt } from '../../utils/playerOptions';
import { sanitizeDeviceSettings as Pa } from '../../utils/playerBackground';
import { parseBackgroundSettings as Ln } from '../../utils/playerBackground';
import { resolveBackgroundStyle as Tn } from '../../utils/playerBackground';
import { resolveBgImageList as An } from '../../utils/playerBackground';
import { cloneDeviceSettings as je } from '../../utils/playerBackground';
import { normalizeObjectFit as _t } from '../../utils/playerBackground';
import { BACKGROUND_DEVICES as ht } from '../../utils/playerBackground';
import { compactBackgroundSettings as Hn } from '../../utils/playerBackground';
import '../../styles/legacy/player-list.css';
import Pte from '../../components/admin/PlayerTeamEntriesEditor.vue';
import PlayerClaimedBadge from '../../components/admin/PlayerClaimedBadge.vue';
function Nn(){
  const Be=v([]);
  function xe(le){
    return le?Be.value.find(Ce=>Ce.value===le)?.label??yt[le]??le:"-"
  }
  return kt(async()=>{
    const{
      list:le
    }
    =await En.list({
      pageSize:100
    }
    ),Ce=le.find(fe=>fe.type==="player_status");
    if(Ce){
      const{
        list:fe
      }
      =await Vn.list({
        dictTypeId:Ce.id,pageSize:100
      }
      );
      Be.value=fe.filter(re=>re.status!==0).map(re=>({
        label:re.label,value:re.value
      }
      ))
    }
    Be.value.length===0&&(Be.value=Object.entries(yt).map(([fe,re])=>({
      label:re,value:fe
    }
    )))
  }
  ),{
    playerStatusOptions:Be,statusLabel:xe
  }
  
}
var $n={
  class:"admin-page player-list-page"
}
,zn={
  class:"header-actions"
}
,On={
  class:"query-form-fields"
}
,jn={
  class:"query-form-more-wrap"
}
,qn={
  class:"query-form-more-inner"
}
,Yn={
  class:"query-form-more"
}
,Kn={
  class:"query-form-actions"
}
,Wn={
  class:"cell-with-avatar"
}
,Xn={
  class:"pagination-wrap"
}
,Gn={
  key:0,class:"player-form-name-hint player-form-name-hint--muted"
}
,Qn={
  key:1,class:"player-form-name-hint player-form-name-hint--warn"
}
,Jn={
  class:"avatar-edit"
}
,Zn={
  class:"avatar-edit avatar-edit--bg"
}
,eo={
  class:"bg-upload-controls"
}
,ao={
  class:"player-dialog-footer"
}
,to={
  class:"bg-editor"
}
,lo={
  key:0,class:"bg-editor-card-preview"
}
,no={
  class:"bg-editor-card-preview__label"
}
,oo={
  key:0,class:"bg-editor-card-preview__veil","aria-hidden":"true"
}
,uo={
  class:"bg-editor-card-preview__mock"
}
,io={
  key:0
}
,ro={
  key:0,class:"bg-editor-card-preview__loading"
}
,so={
  class:"bg-editor-actions bg-editor-actions--replace"
}
,mo={
  class:"bg-editor-img-tabs"
}
,vo={
  key:0,class:"bg-editor-tabs",role:"tablist"
}
,fo=["aria-selected","onClick"],co={
  class:"bg-editor-tab__num"
}
,go=["onClick"],po=["src"],bo={
  key:1,class:"bg-editor-empty-note"
}
,yo={
  class:"bg-editor-controls"
}
,_o={
  class:"bg-focus-hint"
}
,ho={
  class:"recent-bg-picker"
}
,wo={
  class:"recent-bg-picker__toolbar"
}
,ko={
  key:0,class:"recent-bg-picker__loading"
}
,Io={
  key:1,class:"recent-bg-picker__empty"
}
,Eo={
  key:2,class:"recent-bg-grid"
}
,Vo=["onClick"],Bo={
  class:"recent-bg-item__name"
}
,xo={
  key:0,class:"import-preview"
}
,Co={
  class:"import-team-batch"
}
,Do={
  class:"import-team-batch-row"
}
,So={
  key:0,class:"import-batch-actions"
}
,Fo={
  class:"import-preview-table-wrap"
}
,Ro={
  class:"import-team-col-header"
}
,Mo={
  key:1
}
,Po={
  key:1
}
,Uo={
  class:"player-import-dialog-footer"
}
,ee=5,ua="more",wt=940/380,Lo=Nl({
  __name:"PlayerList",setup(Be){
    const{
      submitting:xe,withSubmitLock:le
    }
    =bt(),{
      submitting:Ce,withSubmitLock:fe
    }
    =bt(),{
      isSuperAdmin:re,tenantLabel:It
    }
    =Mn(),{
      hasPerm:Zi
    }
    =Ii(),Ua=_n(),se=hn(),Et=Fn(),Vt=Sn(),Bt=Rn(),xt=wn(),K=bn("(max-width: 768px)"),Ct=N(()=>xt.fillPageHeight&&!K.value),Dt=N(()=>K.value?"100%":920),St=N(()=>K.value?"100%":720),qe=Object.keys(Pn);
    function Ft(a){
      Ua.push({
        name:"AdminPlayerDetail",params:{
          id:a.id
        }
        
      }
      )
    }
    const{
      playerStatusOptions:La,statusLabel:Rt
    }
    =Nn(),ia=v([]),Le=v([]),de=N(()=>Object.fromEntries(Le.value.map(a=>[a.id,a]))),ra=v(!1);
    function sa(a){
      const e=a[ua];
      return e==="1"||e==="true"?!0:Array.isArray(e)?e.some(u=>u==="1"||u==="true"):!1
    }
    const ne=v(sa(se.query));
    Ue(()=>se.query[ua],()=>{
      const a=sa(se.query);
      ne.value!==a&&(ne.value=a)
    }
    ),Ue(ne,a=>{
      if(sa(se.query)===a)return;
      const e={
        ...se.query
      };
      a?e[ua]="1":delete e[ua],Ua.replace({
        path:se.path,query:e
      }
      )
    }
    );
    const r=oa({
      keyword:"",number:"",teamId:void 0,status:void 0,joinDateRange:void 0,position:void 0,throwHand:void 0,batHand:void 0
    }
    ),oe=oa({
      page:1,pageSize:10,total:0
    }
    ),da=v("id"),ma=v("asc");
    function Mt({
      prop:a,order:e
    }
    ){
      da.value=a,ma.value=e==="ascending"?"asc":e==="descending"?"desc":void 0,L()
    }
    function Pt(){
      r.keyword="",r.number="",r.teamId=void 0,r.status=void 0,r.joinDateRange=void 0,r.position=void 0,r.throwHand=void 0,r.batHand=void 0,oe.page=1,ne.value=!1,delMode.value=!1,L()
    }
    function Ut(a){
      if(a==="export"){
        rt();
        return
      }
      a==="import"&&st()
    }
    const De=v(!1),Lt=xn,ce=v(null),ge=v(),Ta=v(),Te=v(!1),O=v([]),va=v(0),pe=v([]),be=oa({
      
    }
    ),fa=v(new Map),ca=v(!1),Ae=v(void 0);
    const delMode=v(!1),delNames=v({});
    // ---- 电子秩序册入口（Issue #310，手工补丁）：邀请球员（球队上下文 teams/:id/players） ----
    const inviteDlg=v(!1),inviteTeam=v(null);
    function openInvitePlayer(){
      if(!hCtxTeam.value)return;
      inviteTeam.value={
        id:hCtxTeam.value,name:""
      }
      ,inviteDlg.value=!0
    }
    function ae(a){
      return`${a.name??""}|${a.number??""}`
    }
    function Aa(a){
      return pe.value.some(e=>ae(e)===ae(a))
    }
    function Ha(a){
      for(const e of pe.value)be[ae(e)]=a
    }
    function ga(a){
      if(a==null||a==="")return null;
      const e=typeof a=="number"?a:Number(a);
      return!Number.isFinite(e)||e<=0?null:e
    }
    function Tt(a){
      const e=ga(a);
      return e==null?!0:!de.value[e]
    }
    function At(a){
      const e=ga(a.teamId);
      return e==null?"自由球员":de.value[e]?.name??`ID:${e}（无效）`
    }
    function Zc(){
      return{
        teamId:null,number:"",positions:[],current:!0
      }
      
    }
    function Jc(a){
      const e=(Array.isArray(a?.teamEntries)?a.teamEntries:[]).filter(u=>u&&u.current),u=e.map(i=>i.teamName||de.value[i.teamId]?.name||i.teamId).filter(Boolean);
      if(u.length)return u.length>2?`${u[0]} 等 ${u.length} 队`:u.join(" / ");
      return a?.teamId?(de.value[a.teamId]?.name??a.teamId):"自由球员"
    }
    function Na(){
      const a=Ae.value;
      if(a==null||!(a>0)){
        p.warning("请先在上方选择目标球队");
        return
      }
      if(!de.value[a]){
        p.warning("所选球队无效，请刷新页面后重试");
        return
      }
      const e=de.value[a].name;
      for(const u of O.value)u.teamId=a;
      p.success(`已将预览中全部 ${O.value.length} 名球员设为「${e}」`)
    }
    function Ht(){
      const a=Ae.value;
      if(a==null||!(a>0)){
        p.warning("请先在上方选择目标球队");
        return
      }
      if(!de.value[a]){
        p.warning("所选球队无效，请刷新页面后重试");
        return
      }
      const e=de.value[a].name;
      let u=0;
      for(const i of O.value)Tt(i.teamId)&&(i.teamId=a,u++);
      u===0?p.info("没有需要校正的球队 ID（均已有效或为自由球员）"):p.success(`已校正 ${u} 名球员为「${e}」`)
    }
    function Nt(){
      for(const a of O.value)a.teamId=void 0;
      p.success(`已将预览中全部 ${O.value.length} 名球员设为自由球员`)
    }
    const $t={
      name:[{
        required:!0,message:"请输入姓名",trigger:"blur"
      }
      ]
    };
    function Ye(a,e=50){
      const u=Number(a);
      return Number.isFinite(u)?Math.min(100,Math.max(0,u)):e
    }
    function zt(a){
      const e=_t(a.fit),u={
        mode:"focus",x:Ye(a.x,50),y:Ye(a.y,50)
      };
      return a.scale!=null&&Number.isFinite(Number(a.scale))&&(u.scale=Number(a.scale)),e&&(u.fit=e),u
    }
    function Ot(a){
      const e=String(a||"").trim();
      if(!e)return;
      const u=l.bgImages.indexOf(e);
      if(u<0){
        if(l.bgImages.length>=ee)return;
        l.bgImages.unshift(e);
        return
      }
      if(u===0)return;
      const i=[...l.bgImages];
      i.splice(u,1),i.unshift(e),l.bgImages=i
    }
    function jt(a){
      const e=[...l.bgImages],u=e[a];
      u&&(e.splice(a,1),l.bgImages=e,delete l.bgFocusBundle.perImage[u])
    }
    async function qt(a){
      const e=typeof a=="string"?Number(a):a;
      if(!Number.isFinite(e)||e<0)return;
      const u=l.bgImages.length;
      if(e>u+(Xe.value?1:0)-1||e===u&&Xe.value||e>=u)return;
      const i=l.bgImages[e].trim();
      i&&(e===A.value&&G.value&&$.value.trim()===i||await Ee(i,e))
    }
    function Yt(){
      ue(),te.value=null,k.value="",he.value=null,x.value=0,S.value=0,I.value={
        
      }
      ,J.value=!1,Y.value=!1,z.value=null,A.value=Math.max(0,l.bgImages.length-1)
    }
    async function Kt(a){
      const e=l.bgImages.length;
      if(a===e&&Xe.value){
        Yt();
        return
      }
      if($e()&&a!==e&&!await ta()||a<0||a>=l.bgImages.length)return;
      if(M.value&&k.value&&x.value>0&&S.value>0&&(ke(),Ie()),jt(a),!l.bgImages.length){
        sl();
        return
      }
      const u=Math.min(a,l.bgImages.length-1);
      await Ee(l.bgImages[u].trim(),u)
    }
    function Wt(){
      const a=l.bgImages[A.value]?.trim();
      a&&(M.value&&k.value&&x.value>0&&S.value>0&&(ke(),Ie()),Ot(a),A.value=0,Q.value=a,$.value=a,I.value=je(we()),Va(B.value))
    }
    function ue(){
      const a=k.value;
      a&&a.startsWith("blob:")&&URL.revokeObjectURL(a)
    }
    function pa(a,e){
      const u=Pa(a,e);
      return{
        mode:u.mode==="crop"?"crop":"focus",x:Ye(u.x,50),y:Ye(u.y,50)
      }
      
    }
    const l=oa({
      name:"",shortName:"",nickname:"",teamId:void 0,number:void 0,positions:[],profilePositions:[],teamEntries:[],throwHand:"",batHand:"",gender:0,birthDate:"",birthPlace:"",height:"",weight:"",avatar:"",bgImages:[],bgFocusBundle:{
        devices:{
          
        }
        ,perImage:{
          
        }
        
      }
      ,contactPhone:"",contactEmail:"",contactPhonePublic:1,contactEmailPublic:1,draft:"",debut:"",education:"",status:"active",intro:""
    }
    ),ye=N(()=>(l.bgImages[0]??"").trim());
    function positionCodesOf(a){
      const e=(Array.isArray(a?.teamEntries)?a.teamEntries:[]).filter(u=>u&&u.current),u=[];
      for(const i of e)if(Array.isArray(i.positions))for(const c of i.positions)c&&!u.includes(c)&&u.push(c);
      return u.length?u:a?.positions?.length?a.positions:a?.position?[a.position]:[]
    }
    function Xt(a){
      const e=positionCodesOf(a);
      return e.length?e.join(", "):"-"
    }
    function positionFullOf(a){
      const e=positionCodesOf(a);
      return e.length?e.map(c=>Ma(c)).join(", "):"-"
    }
    const He=v(!1),Se=v("");
    const hAuth=hA(),hCtxTeam=N(()=>{const a=Number(se.query?.teamId);return Number.isFinite(a)&&a>0?a:null}),hPrivileged=N(()=>!!hAuth.user?.superAdmin||hAuth.user?.tenantAdmin===!0);
    // 本人已认领档案：管理台编辑切换为个人资料模式（SELF 通道），名册字段只读
    const hSelfMode=v(!1);
    function hIsSelfClaim(a){
      const uid=hAuth.user?.id;
      return !!(a&&a.userId!=null&&uid!=null&&String(a.userId)===String(uid)&&!hPrivileged.value)
    }
    // 背景聚焦配置：空对象视为未配置（管理台 it() 与个人资料通道共用同一口径）
    function hBgFocusConfig(){
      const a=Hn(l.bgFocusBundle);
      return a&&typeof a=="object"&&!Array.isArray(a)&&Object.keys(a).length>0?a:void 0
    }
    function hSelfFormPayload(){
      return{
        name:l.name,nickname:l.nickname||void 0,height:l.height,weight:l.weight,
        throwHand:l.throwHand||void 0,batHand:l.batHand||void 0,gender:l.gender??0,birthDate:l.birthDate,birthPlace:l.birthPlace||void 0,
        draft:l.draft||void 0,debut:l.debut||void 0,education:l.education||void 0,
        contactPhone:l.contactPhone||void 0,contactEmail:l.contactEmail||void 0,contactPhonePublic:l.contactPhonePublic??1,contactEmailPublic:l.contactEmailPublic??1,intro:l.intro,
        avatar:l.avatar||void 0,bgImages:l.bgImages.length?[...l.bgImages]:void 0,bgFocusConfig:hBgFocusConfig(),
        profilePositions:l.profilePositions
      }
    }
    async function hSaveEdit(a){
      hSelfMode.value?await hSelfApi.updateSelfProfile(ce.value,a):await Ve.update(ce.value,a)
    }
    function hHasCurrent(a){
      return(Array.isArray(a)?a:[]).some(e=>e&&e.teamId!=null&&e.teamId!==""&&e.current!==!1)
    }
    function hApplyCtx(a){
      const zz=Number(r.teamId??hCtxTeam.value),e=Number.isFinite(zz)&&zz>0?zz:null;
      if(!e||!Array.isArray(a)||a.length===0)return;
      a.every(u=>u.teamId==null||u.teamId==="")&&(a[0].teamId=e,a[0].current=!0)
    }
    let _e=null,Ke=0;
    function ba(){
      _e&&(clearTimeout(_e),_e=null),Ke+=1,He.value=!1,Se.value=""
    }
    function Gt(){
      _e&&clearTimeout(_e);
      const a=(l.name??"").trim();
      if(!a){
        He.value=!1,Se.value="";
        return
      }
      He.value=!0,Se.value="";
      const e=Ke+1;
      Ke=e,_e=setTimeout(async()=>{
        _e=null;
        const{
          duplicate:u
        }
        =await Ve.checkFullNameDuplicate(a,ce.value??void 0);
        e===Ke&&(He.value=!1,Se.value=u?"已有相同全名的球员在库中，仍可保存；请确认是否为同一人，或修改姓名以免混淆。":"")
      }
      ,400)
    }
    Ue(()=>[l.name,ce.value],()=>{
      Gt()
    }
    ),Ue(De,a=>{
      a||ba()
    }
    );
    function We(a){
      ba(),l.name=a?.name??"",l.shortName=a?.shortName??"",l.nickname=a?.nickname??"",l.teamId=a?.teamId??(r.teamId?r.teamId:null),l.number=a?.number!=null?String(a.number):void 0;
      const e=a;
      l.positions=e?.positions?.length?[...e.positions]:e?.position?[e.position]:[],l.profilePositions=a?.profilePositions?.length?[...a.profilePositions]:[],l.throwHand=a?.throwHand??a?.hand??"",l.batHand=a?.batHand??a?.hand??"",l.gender=a?.gender??0,l.birthDate=a?.birthDate??"",l.birthPlace=a?.birthPlace??"",l.height=a?.height??"",l.weight=a?.weight??"",l.avatar=a?.avatar??"",l.bgImages=An(a).slice(0,ee);
      const u=Ln(a?.bgFocusConfig);
      l.bgFocusBundle.devices=u.devices,l.bgFocusBundle.perImage=u.perImage,l.contactPhone=a?.contactPhone??"",l.contactEmail=a?.contactEmail??"",l.contactPhonePublic=a?.contactPhonePublic??1,l.contactEmailPublic=a?.contactEmailPublic??1,l.draft=a?.draft??"",l.debut=a?.debut??"",l.education=a?.education??a?.college??"",l.status=a?.status??"active",l.intro=a?.intro??"";
      const eu=Array.isArray(a?.teamEntries)?a.teamEntries:[];
      l.teamEntries=eu.length?eu.map(te=>({
        id:te.id??null,teamId:te.teamId??null,number:te.number!=null?String(te.number):"",positions:Array.isArray(te.positions)?[...te.positions]:[],current:!!te.current
      }
      )):a?[]:(()=>{const zt=[Zc()];return hApplyCtx(zt),zt})(),ce.value=a?.id??null,hSelfMode.value=hIsSelfClaim(a),De.value=!0,Oe(()=>ge.value?.clearValidate())
    }
    const M=v(!1),Ne=v(!1),te=v(null),k=v(""),he=v(null),$a=v(null),B=v("desktop"),x=v(0),S=v(0),ya=v(470),_a=v(Math.round(470/wt)),j=v(1),F=v(1),W=v(0),X=v(0),I=v({
      
    }
    ),G=v(!1),$=v(""),Q=v(""),A=v(0),J=v(!1),Y=v(!1),z=v(null);
    function $e(){
      if(!M.value||!k.value)return!1;
      if(J.value||Y.value)return!0;
      if(G.value&&z.value==null){
        const a=$.value.trim();
        return a?!l.bgImages.some(e=>e.trim()===a):!1
      }
      return!1
    }
    function Qt(){
      if(!M.value||!k.value)return!1;
      if(J.value)return!0;
      if(Y.value)return!1;
      if(G.value&&z.value==null){
        const a=$.value.trim();
        return a?!l.bgImages.some(e=>e.trim()===a):!1
      }
      return!1
    }
    const Xe=N(()=>Qt()),ha=N(()=>l.bgImages.length+(Xe.value?1:0));
    Ue(ha,a=>{
      a<=0||A.value>a-1&&(A.value=a-1)
    }
    );
    function we(){
      const a=(Q.value||ye.value).trim();
      if(!a||l.bgImages.length<=1)return l.bgFocusBundle.devices;
      const e=l.bgFocusBundle.perImage[a];
      return e&&Object.keys(e).length?e:l.bgFocusBundle.devices
    }
    let za=0,Oa=0,ja=0,qa=0,Ge=!1,Fe=!1,wa=0,Ya=1;
    const Re=v(!1),ka=v(!1),Qe=v([]),Je=v(""),Me=v(null),Ka=N(()=>{
      const a=Je.value.trim().toLowerCase();
      return a?Qe.value.filter(e=>String(e.name||"").toLowerCase().includes(a)):Qe.value
    }
    ),Jt=N(()=>{
      const a=Me.value;
      return a==="editor_replace"?"从最近相册中替换（当前图片）":a==="editor_append"?"从最近相册中添加":"从最近相册中选择"
    }
    ),Wa=N(()=>B.value==="mobile"?"手机端":B.value==="tablet"?"平板端":"电脑端"),Zt=N(()=>pa(I.value,B.value).x),el=N(()=>pa(I.value,B.value).y),Ia=N({
      get(){
        const a=B.value,e=I.value[a];
        return _t(e?.fit)??"cover"
      }
      ,set(a){
        ea(B.value);
        const e=B.value,u=I.value[e]??{
          
        };
        I.value={
          ...I.value,[e]:{
            ...u,fit:a
          }
          
        }
        
      }
      
    }
    ),al=N(()=>{
      const a=x.value*F.value,e=S.value*F.value,u=(ya.value-a)/2+W.value,i=(_a.value-e)/2+X.value;
      return{
        width:`${a}px`,height:`${e}px`,left:`${u}px`,top:`${i}px`
      }
      
    }
    );
    function Ea(){
      const a=x.value*F.value/2,e=S.value*F.value/2;
      W.value=Math.min(a,Math.max(-a,W.value)),X.value=Math.min(e,Math.max(-e,X.value))
    }
    function Ze(){
      const a=$a.value;
      if(!a)return;
      const e=Math.max(220,Math.floor(a.clientWidth||a.getBoundingClientRect().width||470)),u=Math.floor(e/wt);
      ya.value=e,_a.value=u
    }
    function tl(){
      const a=pa(I.value,B.value),e=a.x,u=a.y;
      W.value=(x.value/2-e/100*x.value)*F.value,X.value=(S.value/2-u/100*S.value)*F.value
    }
    function ea(a){
      if(I.value[a])return;
      const e=Pa(we(),a);
      I.value={
        ...I.value,[a]:{
          ...e
        }
        
      }
      
    }
    function aa(){
      const a=we(),e={
        ...I.value
      };
      for(const u of ht)e[u]||(e[u]={
        ...Pa(a,u)
      }
      );
      I.value=e
    }
    function ke(a){
      if(!M.value||!k.value||!(x.value>0)||!(S.value>0))return;
      const e=a??B.value;
      ea(e);
      const u=I.value[e]??{
        
      }
      ,i=Ba();
      I.value={
        ...I.value,[e]:{
          ...u,mode:"focus",x:Math.round(i.x*100)/100,y:Math.round(i.y*100)/100,scale:F.value
        }
        
      }
      
    }
    function Ie(){
      if(ke(),J.value||Y.value)return;
      aa();
      const a=je(we());
      for(const i of ht){
        const y=I.value[i];
        y&&(a[i]=zt(y))
      }
      const e=(Q.value||ye.value).trim();
      if(!e)return;
      const u=l.bgImages.length===1?l.bgImages[0].trim():"";
      l.bgImages.length===0||u&&u===e?l.bgFocusBundle.devices=a:l.bgFocusBundle.perImage={
        ...l.bgFocusBundle.perImage,[e]:a
      }
      
    }
    function Va(a){
      ea(a);
      const e=I.value[a]??{
        
      };
      B.value=a,e.scale!=null&&Number.isFinite(Number(e.scale))?F.value=Math.max(j.value,Number(e.scale)):F.value=j.value,tl(),Ea()
    }
    async function Xa(a){
      if(!($e()&&!await ta())){
        if(Y.value=!1,l.bgImages.length>=ee){
          p.warning(`最多添加 ${ee} 张背景图`);
          return
        }
        ue(),z.value=null,G.value=!1,$.value="",Q.value="",A.value=l.bgImages.length,te.value=a,k.value=URL.createObjectURL(a),B.value="desktop",I.value=je(we()),aa(),x.value=0,S.value=0,F.value=1,j.value=1,W.value=0,X.value=0,J.value=!0,M.value=!0,Oe(()=>Ze())
      }
      
    }
    async function ll(a){
      if(!($e()&&!await ta())){
        if(!l.bgImages.length){
          await Xa(a);
          return
        }
        ue(),Y.value=!0,J.value=!1,z.value=Math.min(Math.max(0,A.value),Math.max(0,l.bgImages.length-1)),G.value=!1,$.value="",Q.value="",te.value=a,k.value=URL.createObjectURL(a),B.value="desktop",I.value=je(we()),aa(),x.value=0,S.value=0,F.value=1,j.value=1,W.value=0,X.value=0,M.value=!0,Oe(()=>Ze())
      }
      
    }
    async function Ee(a,e,u){
      const i=String(a||"").trim();
      if(!i||$e()&&!await ta())return;
      const y=M.value;
      y&&k.value&&x.value>0&&S.value>0&&(ke(),Ie()),J.value=!1,Y.value=!1;
      const w=l.bgImages.map(d=>d.trim()).indexOf(i);
      let E=e!=null&&e>=0&&e<l.bgImages.length&&l.bgImages[e].trim()===i?e:w>=0?w:0;
      if(w<0){
        const d=u?.slotWhenKeyNotInList;
        d!=null&&d>=0&&d<l.bgImages.length?(E=d,z.value=d):(z.value=null,E=l.bgImages.length)
      }
      else z.value=null;
      A.value=E,ue(),G.value=!0,$.value=i,Q.value=i,te.value=null,k.value=ve(i)||i,y||(B.value="desktop"),I.value=je(we()),aa(),x.value=0,S.value=0,F.value=1,j.value=1,W.value=0,X.value=0,M.value=!0,Oe(()=>Ze())
    }
    function nl(a){
      if(a===B.value)return;
      const e=B.value;
      M.value&&k.value&&x.value>0&&S.value>0&&(ke(e),Ie()),B.value=a,Va(a)
    }
    async function ol(){
      const a=ye.value;
      if(a){
        if(!ve(a)){
          p.warning("当前背景图地址无效");
          return
        }
        await Ee(a,0)
      }
      
    }
    async function ul(){
      ye.value?await ol():M.value=!0
    }
    async function ze(){
      ka.value=!0;
      try{
        const a=Je.value.trim();
        Qe.value=((await In.list({
          page:1,pageSize:24,keyword:a||void 0
        }
        )).list??[]).filter(e=>!!e&&String(e.mime||"").startsWith("image/"))
      }
      finally{
        ka.value=!1
      }
      
    }
    async function Ga(a){
      Me.value=a,Re.value=!0,Qe.value.length===0&&await ze()
    }
    function il(){
      Me.value=null
    }
    async function rl(a){
      const e=a.url||a.path||"";
      if(e)try{
        const u=Me.value;
        if(u==="editor_replace"||u==="editor_append"){
          const y=e.trim(),w=l.bgImages.findIndex(d=>d.trim()===y),E=w>=0;
          if(!E&&l.bgImages.length>=ee){
            p.warning(`最多添加 ${ee} 张背景图`);
            return
          }
          u==="editor_append"?await Ee(y):E?await Ee(y,w):l.bgImages.length>0?await Ee(y,void 0,{
            slotWhenKeyNotInList:Math.min(Math.max(0,A.value),l.bgImages.length-1)
          }
          ):await Ee(y),Re.value=!1,Me.value=null;
          return
        }
        const i=e.trim();
        l.bgImages=Array.from(new Set([i,...l.bgImages.map(y=>y.trim()).filter(Boolean)])).slice(0,ee),l.bgFocusBundle.devices={
          desktop:{
            mode:"focus",x:50,y:50
          }
          ,mobile:{
            mode:"focus",x:50,y:50
          }
          ,tablet:{
            mode:"focus",x:50,y:50
          }
          
        }
        ,Re.value=!1,p.success("已设置为球员背景图")
      }
      catch(u){
        p.error(u?.message||"选择图片失败")
      }
      
    }
    function sl(){
      Me.value=null,Fe=!1,I.value={
        
      }
      ,G.value=!1,$.value="",Q.value="",J.value=!1,Y.value=!1,z.value=null,A.value=0,ue(),k.value="",te.value=null,he.value=null,x.value=0,S.value=0,F.value=1,j.value=1,W.value=0,X.value=0,M.value=!0
    }
    function Qa(){
      M.value=!1,Fe=!1,I.value={
        
      }
      ,G.value=!1,$.value="",Q.value="",J.value=!1,Y.value=!1,z.value=null,A.value=0,ue(),k.value="",te.value=null,he.value=null
    }
    Ue(M,a=>{
      !a&&k.value&&(G.value=!1,$.value="",Q.value="",J.value=!1,Y.value=!1,z.value=null,A.value=0,ue(),k.value="",te.value=null,he.value=null),a||(I.value={
        
      }
      )
    }
    );
    function dl(){
      const a=he.value;
      a&&(Ze(),x.value=a.naturalWidth||1,S.value=a.naturalHeight||1,j.value=Math.max(ya.value/x.value,_a.value/S.value),Va(B.value))
    }
    function Ja(){
      Ea(),M.value&&k.value&&ke()
    }
    function Za(a,e){
      Ge=!0,za=a,Oa=e,ja=W.value,qa=X.value
    }
    function et(a,e){
      Ge&&(W.value=ja+(a-za),X.value=qa+(e-Oa),Ea(),ke())
    }
    function at(){
      Ge=!1
    }
    function ml(a){
      k.value&&a.button===0&&Za(a.clientX,a.clientY)
    }
    function tt(a){
      et(a.clientX,a.clientY)
    }
    function lt(){
      at()
    }
    function vl(a){
      if(!k.value)return;
      const e=Math.max(j.value,j.value*3),u=a.deltaY>0?.94:1.06;
      F.value=Math.min(e,Math.max(j.value,F.value*u)),Ja()
    }
    function nt(a,e){
      const u=a.clientX-e.clientX,i=a.clientY-e.clientY;
      return Math.sqrt(u*u+i*i)
    }
    function fl(a){
      if(!k.value)return;
      if(a.touches.length>=2){
        const[u,i]=[a.touches[0],a.touches[1]];
        if(!u||!i)return;
        Fe=!0,Ge=!1,wa=nt(u,i),Ya=F.value;
        return
      }
      const e=a.touches[0];
      e&&Za(e.clientX,e.clientY)
    }
    function cl(a){
      if(Fe&&a.touches.length>=2){
        const[u,i]=[a.touches[0],a.touches[1]];
        if(!u||!i)return;
        const y=nt(u,i);
        if(!(wa>0))return;
        const w=y/wa,E=Math.max(j.value,j.value*3);
        F.value=Math.min(E,Math.max(j.value,Ya*w)),Ja();
        return
      }
      const e=a.touches[0];
      e&&et(e.clientX,e.clientY)
    }
    function gl(){
      Fe&&(Fe=!1),at()
    }
    function Ba(){
      const a=(x.value/2-W.value/F.value)/x.value*100,e=(S.value/2-X.value/F.value)/S.value*100;
      return{
        x:Math.min(100,Math.max(0,a)),y:Math.min(100,Math.max(0,e))
      }
      
    }
    async function ot(){
      if(!k.value)throw new Error("无法保存：缺少图片");
      let a;
      const e=$.value.trim();
      if(G.value&&e)a=e;
      else if(te.value)a=(await gt(te.value)).url;
      else throw new Error("无法保存：缺少可上传的本地文件");
      const u=Ba(),i=B.value;
      ea(i);
      const y=I.value[i]??{
        
      };
      I.value={
        ...I.value,[i]:{
          ...y,mode:"focus",x:Math.round(u.x*100)/100,y:Math.round(u.y*100)/100,scale:F.value
        }
        
      };
      const w=a.trim(),E=$.value.trim(),d=l.bgImages.map(T=>T.trim()).filter(Boolean),C=d.includes(w),c=!!(E&&d.includes(E)&&!C);
      !C&&!c&&(Q.value=a,$.value=a),J.value=!1,Ie();
      let _;
      const Z=z.value;
      if(Z!=null&&Z>=0&&Z<d.length&&!d.includes(w)){
        const T=d[Z].trim();
        _=[...l.bgImages],_[Z]=w,T&&T!==w&&delete l.bgFocusBundle.perImage[T]
      }
      else if(d.includes(w))_=l.bgImages.map(T=>T.trim()===w?a:T);
      else if(c){
        const T=l.bgImages.findIndex(D=>D.trim()===E);
        if(_=[...l.bgImages],T>=0){
          if(_[T]=a,E!==w&&l.bgFocusBundle.perImage[E]){
            const D=l.bgFocusBundle.perImage[E];
            delete l.bgFocusBundle.perImage[E],l.bgFocusBundle.perImage[w]={
              ...D
            }
            
          }
          
        }
        else _=[...l.bgImages,a]
      }
      else _=[...l.bgImages,a];
      return l.bgImages=_.slice(0,ee),Y.value=!1,z.value=null,w
    }
    async function ta(){
      if(!$e())return!0;
      if(!k.value||!(x.value>0)||!(S.value>0))return p.warning("请等待新图加载完成后再切换当前图片"),!1;
      try{
        return Ne.value=!0,await ot(),ue(),te.value=null,k.value="",he.value=null,x.value=0,S.value=0,I.value={
          
        }
        ,z.value=null,$.value="",Q.value="",G.value=!1,Y.value=!1,!0
      }
      catch(a){
        return p.error(a?.message||"保存失败"),!1
      }
      finally{
        Ne.value=!1
      }
      
    }
    const pl=N(()=>{
      const a=k.value;
      if(!a||!(x.value>0)||!(S.value>0))return{
        
      };
      const e=Ba();
      return Tn({
        customBgResolved:a,fallbackBgResolved:a,mode:"focus",fit:Ia.value,focusX:e.x,focusY:e.y
      }
      )
    }
    );
    async function bl(){
      if(k.value)try{
        Ne.value=!0;
        const a=await ot(),e=Math.max(0,l.bgImages.findIndex(u=>u.trim()===a));
        p.success("背景配置已保存"),Qa(),Oe(()=>{
          A.value=e
        }
        )
      }
      catch(a){
        p.error(a?.message||"上传失败")
      }
      finally{
        Ne.value=!1
      }
      
    }
    async function yl(a){
      try{
        const{
          url:e
        }
        =await gt(a.file);
        l.avatar=e,p.success("头像上传成功")
      }
      catch(e){
        p.error(e?.message||"上传失败")
      }
      
    }
    async function ut(a){
      if(l.bgImages.length>=ee){
        p.warning(`最多添加 ${ee} 张背景图`);
        return
      }
      const e=a.file;
      e&&(await Xa(e),a.onSuccess?.({
        
      }
      ))
    }
    async function _l(a){
      const e=a.file;
      if(e){
        if(!l.bgImages.length){
          await ut(a);
          return
        }
        await ll(e),a.onSuccess?.({
          
        }
        )
      }
      
    }
    function hl(){
      ba(),l.name="",l.shortName="",l.nickname="",l.number=void 0,l.throwHand="",l.batHand="",l.gender=0,l.birthDate="",l.birthPlace="",l.height="",l.weight="",l.avatar="",l.bgImages=[],l.bgFocusBundle.devices={
        
      }
      ,l.bgFocusBundle.perImage={
        
      }
      ,l.contactPhone="",l.contactEmail="",l.contactPhonePublic=1,l.contactEmailPublic=1,l.draft="",l.debut="",l.education="",l.status="active",l.intro="",l.profilePositions=[];
      const eu=l.teamEntries?.[0]?.teamId??null;
      l.teamEntries=[{
        teamId:eu,number:"",positions:[],current:!0
      }
      ],ge.value?.clearValidate()
    }
    function it(){
      const e=hBgFocusConfig(),u={
        ...l
      };
      const eg=new Set(),tg=(Array.isArray(l.teamEntries)?l.teamEntries:[]).filter(ce2=>ce2&&ce2.teamId!=null&&ce2.teamId!=="").map(ce2=>{
        const te2=Number(ce2.teamId);
        if(!Number.isFinite(te2)||te2<=0)throw new Error("球队经历存在无效球队，请重新选择");
        if(eg.has(te2))throw new Error("球队经历存在重复球队，请先删除重复段");
        eg.add(te2);
        const ne2=ce2.number!=null?String(ce2.number).trim():"";
        return{
          teamId:te2,number:ne2||null,positions:Array.isArray(ce2.positions)?[...ce2.positions]:[],current:!!ce2.current
        }
        
      }
      );
      const hCur=tg.find(z=>z.current)?.teamId??tg[0]?.teamId??null;
      return delete u.bgFocusBundle,delete u.profilePositions,delete u.contactPhonePublic,delete u.contactEmailPublic,{
        ...u,teamId:l.teamId==null?(ce.value?null:hCur):l.teamId,positions:l.positions,shortName:l.shortName||void 0,nickname:l.nickname||void 0,throwHand:l.throwHand||void 0,batHand:l.batHand||void 0,gender:l.gender??0,birthPlace:l.birthPlace||void 0,avatar:l.avatar||void 0,bgImages:l.bgImages.length?[...l.bgImages]:void 0,bgFocusConfig:e,contactPhone:l.contactPhone||void 0,contactEmail:l.contactEmail||void 0,draft:l.draft||void 0,debut:l.debut||void 0,education:l.education||void 0,teamEntries:tg
      }
      
    }
    async function wl(){
      await le(async()=>{
        if(ge.value)try{
          M.value&&Ie(),await ge.value.validate();
          if(!ce.value&&!g(hPrivileged)&&!hHasCurrent(l.teamEntries)){
            p.warning("请先在「球队经历」中添加当前球队后再保存");
            return
          }
          const a=hSelfMode.value?hSelfFormPayload():it();
          ce.value?(await hSaveEdit(a),p.success("修改成功")):(await Ve.create(a),p.success("新增成功")),De.value=!1,L()
        }
        catch(a){
          a?.message&&p.error(a.message||"保存失败")
        }
        
      }
      )
    }
    async function kl(){
      await le(async()=>{
        if(ge.value)try{
          M.value&&Ie(),await ge.value.validate();
          if(!ce.value&&!g(hPrivileged)&&!hHasCurrent(l.teamEntries)){
            p.warning("请先在「球队经历」中添加当前球队后再保存");
            return
          }
          const a=it();
          await Ve.create(a),p.success("保存成功，可继续添加"),hl(),L()
        }
        catch(a){
          a?.message&&p.error(a.message||"保存失败")
        }
        
      }
      )
    }
    async function rt(){
      try{
        const a={
          
        };
        r.teamId!=null&&(a.teamId=r.teamId),r.keyword&&(a.keyword=r.keyword),r.number&&(a.number=r.number),r.status&&(a.status=r.status),r.position&&(a.position=r.position),r.throwHand&&(a.throwHand=r.throwHand),r.batHand&&(a.batHand=r.batHand),r.joinDateRange?.length===2&&(a.joinDateFrom=r.joinDateRange[0],a.joinDateTo=r.joinDateRange[1]);
        const e=await pt(a),u=JSON.stringify(e??[],null,2),i=new Blob([u],{
          type:"application/json"
        }
        ),y=URL.createObjectURL(i),w=document.createElement("a");
        w.href=y;
        let E=`players_${new Date().toISOString().slice(0,10)}`;
        if(r.teamId&&r.teamId!==0){
          const d=de.value[r.teamId];
          d?.name&&(E+=`_${d.name}`)
        }
        w.download=`${E}.json`,w.click(),URL.revokeObjectURL(y),p.success(`已导出 ${(e??[]).length} 名球员`)
      }
      catch(a){
        p.error(a?.message||"导出失败")
      }
      
    }
    function st(){
      Ta.value?.click()
    }
    async function Il(a){
      const e=a.target,u=e.files?.[0];
      if(e.value="",!u)return;
      const i=await u.text();
      try{
        const y=JSON.parse(i),w=(Array.isArray(y)?y:[y]).filter(D=>D&&typeof D=="object"&&"name"in D);
        if(w.length===0){
          p.warning("JSON 中未找到有效球员数据");
          return
        }
        const E=new Set,d=[];
        let C=0;
        for(const D of w){
          const P=ae(D);
          E.has(P)?C++:(E.add(P),d.push(D))
        }
        va.value=C;
        const c=await pt({
          
        }
        ),_=new Map;
        for(const D of c??[])_.set(ae(D),D);
        fa.value=_;
        const Z=d.filter(D=>_.has(ae(D)));
        pe.value=Z,O.value=d;
        for(const D of Object.keys(be))delete be[D];
        for(const D of Z)be[ae(D)]="skip";
        const T=r.teamId;
        Ae.value=T!=null&&T>0?T:void 0,Te.value=!0
      }
      catch{
        p.error("JSON 格式错误")
      }
      
    }
    function El(a){
      return{
        name:a.name,shortName:a.shortName,nameEn:a.nameEn,nickname:a.nickname,number:a.number,teamId:(()=>{
          const e=ga(a.teamId);
          return e??null
        }
        )(),positions:Array.isArray(a.positions)?a.positions.filter(e=>qe.includes(e)):a.position&&qe.includes(a.position)?[a.position]:void 0,avatar:a.avatar,birthDate:a.birthDate,birthPlace:a.birthPlace,height:a.height,weight:a.weight,throwHand:a.throwHand,batHand:a.batHand,gender:a.gender,draft:a.draft,debut:a.debut,education:a.education??a.college,status:a.status??"active",contactPhone:a.contactPhone,contactEmail:a.contactEmail,intro:a.intro
      }
      
    }
    async function Vl(){
      if(O.value.length!==0){
        ca.value=!0;
        try{
          const a=O.value.filter(d=>{
            const C=ae(d),c=fa.value.get(C),_=be[C]??"skip";
            return!c||_==="overwrite"
          }
          ),e=a.map(d=>El(d)),{
            created:u=0,updated:i=0,skipped:y=0
          }
          =await Ve.import({
            items:e,duplicateStrategy:"overwrite"
          }
          )??{
            
          }
          ,w=O.value.length-a.length+y;
          let E=`导入完成：新增 ${u} 名，覆盖 ${i} 名`;
          w>0&&(E+=`，跳过 ${w} 名`),p.success(E)
        }
        catch(a){
          p.error(a?.message||"导入失败")
        }
        finally{
          ca.value=!1,Te.value=!1,O.value=[],pe.value=[],fa.value=new Map,L()
        }
        
      }
      
    }
    async function Bl(a){
      await fe(async()=>{
        try{
          await vn.confirm(`确定要删除球员「${a.name}」吗？此操作不可恢复。`,"删除确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await Ve.delete(a.id),p.success("删除成功"),L()
        }
        catch(e){
          e!=="cancel"&&p.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    async function BlReturn(a){
      await fe(async()=>{
        try{
          await vn.confirm(`确定要删除球员「${a.name}」吗？删除后将从本租户运营面移除。`,"删除确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await Ve.delete(a.id),p.success("删除成功"),L()
        }
        catch(e){
          e!=="cancel"&&p.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    async function BlReleaseClaim(a){
      await fe(async()=>{
        try{
          await vn.confirm(`确定要解除球员「${a.name}」的认领吗？解除后档案回到未认领状态，可重新被邀请/认领。`,"解除认领确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await Ve.releaseClaim(a.id),p.success("已解除认领"),L()
        }
        catch(e){
          e!=="cancel"&&p.error(e?.message||"解除认领失败")
        }
        
      }
      )
    }
    async function hResolveDelNames(){
      const m={...delNames.value};
      await Promise.all(ia.value.map(async a=>{
        const e=a.deletedBy;
        if(!e||m[e])return;
        try{
          const u=await uq.get(e);m[e]=u?.nickname||u?.username||""
        }
        catch{
          
        }
      }
      )),delNames.value=m
    }
    const hCurEntry=a=>{
      const es=(a.teamEntries??[]).filter(e=>e&&e.current),t=Number(r.teamId);
      return (Number.isFinite(t)&&t>0?es.find(e=>Number(e.teamId)===t):void 0)??es[0]??null
    };
    async function hRemoveFromTeam(a){
      const e=hCurEntry(a);
      if(!e){
        p.warning("该球员当前不在球队");return
      }
      const u=e.teamName?`球队「${e.teamName}」`:`球队 #${e.teamId}`;
      await fe(async()=>{
        try{
          await vn.confirm(`确定将球员「${a.name}」移出${u}吗？无比赛记录将删除该球队经历；已有比赛记录将保留历史并记为离队。`,"移出确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await Ve.removeFromTeam(a.id,e.teamId),p.success("已移出球队"),L()
        }
        catch(o){
          o!=="cancel"&&p.error(o?.message||"移出失败")
        }
        
      }
      )
    }
    async function hRestorePlayer(a){
      await fe(async()=>{
        try{
          await vn.confirm(`确定要恢复球员「${a.name}」吗？恢复后该球员将回到球员列表。`,"恢复确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await Ve.restore(a.id),p.success("已恢复"),L()
        }
        catch(e){
          e!=="cancel"&&p.error(e?.message||"恢复失败")
        }
        
      }
      )
    }
    async function L(){
      ra.value=!0;
      const a={
        teamId:r.teamId??void 0,page:oe.page,pageSize:oe.pageSize
      };
      r.keyword&&(a.keyword=r.keyword),r.number&&(a.number=r.number),r.status&&(a.status=r.status),r.position&&(a.position=r.position),r.throwHand&&(a.throwHand=r.throwHand),r.batHand&&(a.batHand=r.batHand),r.joinDateRange?.length===2&&(a.joinDateFrom=r.joinDateRange[0],a.joinDateTo=r.joinDateRange[1]),da.value&&ma.value&&(a.sortProp=da.value,a.sortOrder=ma.value);
      delMode.value&&(a.deleted=!0,a.teamId=void 0);
      const e=await Ve.list(a);
      ia.value=e.list??[],oe.total=e.total??0,ra.value=!1;
      delMode.value&&await hResolveDelNames();
    }
    return kt(async()=>{
      window.addEventListener("mousemove",tt,{
        passive:!0
      }
      ),window.addEventListener("mouseup",lt,{
        passive:!0
      }
      ),Le.value=await Bn.selectOptions()??[];
      const a=se.query.teamId;
      if(a){
        const u=Number(a);
        u>0&&(r.teamId=u)
      }
      await L();
      const e=se.query.editId;
      if(e){
        const u=Number(e),i=ia.value.find(y=>y.id===u);
        i&&We(i)
      }
      
    }
    ),ln(()=>{
      window.removeEventListener("mousemove",tt),window.removeEventListener("mouseup",lt),ue()
    }
    ),(a,e)=>{
      const u=Wl,i=rn,y=on,w=zl,E=Ul,d=nn,C=dn,c=Zl,_=Ql,Z=Kl,T=mn,D=yn,P=Gl,xa=tn,dt=an,xl=sn,Ca=jl,U=$l,me=Xl,Da=Tl,Sa=en,la=Hl,Fa=ql,Cl=Pl,Dl=Jl,Sl=un,Fl=pn,Rl=fn,Ml=gn;
      return m(),b("div",$n,[t(xl,null,{
        header:n(()=>[e[53]||(e[53]=f("span",{
          class:"header-title"
        }
        ,"球员管理",-1)),f("div",zn,[g(K)?(m(),b(q,{
          key:0
        }
        ,[t(E,{
          trigger:"click",onCommand:Ut
        }
        ,{
          dropdown:n(()=>[t(w,null,{
            default:n(()=>[t(y,{
              command:"export"
            }
            ,{
              default:n(()=>[...e[47]||(e[47]=[s("导出数据",-1)])]),_:1
            }
            ),g(Zi)("business:player:import")?(m(),R(y,{
              key:0,command:"import"
            }
            ,{
              default:n(()=>[...e[48]||(e[48]=[s("导入数据",-1)])]),_:1
            }
            )):H("",!0)]),_:1
          }
          )]),default:n(()=>[t(i,null,{
            default:n(()=>[e[46]||(e[46]=s(" 更多 ",-1)),t(u,{
              class:"el-icon--right"
            }
            ,{
              default:n(()=>[t(g(cn))]),_:1
            }
            )]),_:1
          }
          )]),_:1
        }
        ),g(Zi)("business:team:invitePlayer")&&hCtxTeam.value?(m(),R(i,{key:9,onClick:openInvitePlayer},{
          default:n(()=>[s("邀请球员")]),_:1
        }
        ,8,["onClick"])):H("",!0),g(Zi)("business:player:create")?(m(),R(i,{
          key:0,type:"primary",onClick:e[0]||(e[0]=o=>We())
        }
        ,{
          default:n(()=>[...e[49]||(e[49]=[s("新增球员",-1)])]),_:1
        }
        )):H("",!0)],64)):(m(),b(q,{
          key:1
        }
        ,[t(i,{
          onClick:rt
        }
        ,{
          default:n(()=>[...e[50]||(e[50]=[s("导出数据",-1)])]),_:1
        }
        ),g(Zi)("business:player:import")?(m(),R(i,{
          key:0,onClick:st
        }
        ,{
          default:n(()=>[...e[51]||(e[51]=[s("导入数据",-1)])]),_:1
        }
        )):H("",!0),g(Zi)("business:team:invitePlayer")&&hCtxTeam.value?(m(),R(i,{key:9,onClick:openInvitePlayer},{
          default:n(()=>[s("邀请球员")]),_:1
        }
        ,8,["onClick"])):H("",!0),g(Zi)("business:player:create")?(m(),R(i,{
          key:1,type:"primary",onClick:e[1]||(e[1]=o=>We())
        }
        ,{
          default:n(()=>[...e[52]||(e[52]=[s("新增球员",-1)])]),_:1
        }
        )):H("",!0)],64))])]),default:n(()=>[t(Cn,{
          class:"player-list-scaffold","fill-mode":Ct.value
        }
        ,{
          filters:n(()=>[t(D,{
            class:"query-form query-form-fixed-actions",onSubmit:Pe(L,["prevent"])
          }
          ,{
            default:n(()=>[f("div",On,[t(c,{
              label:"所属球队"
            }
            ,{
              default:n(()=>[t(C,{
                modelValue:r.teamId,"onUpdate:modelValue":e[2]||(e[2]=o=>r.teamId=o),placeholder:"全部",clearable:"",onChange:L
              }
              ,{
                default:n(()=>[(m(!0),b(q,null,ie(Le.value,o=>(m(),R(d,{
                  key:o.id,label:o.name,value:o.id
                }
                ,null,8,["label","value"]))),128)),g(hPrivileged)?(m(),R(d,{
                  key:"freeAgent",label:"自由球员",value:0
                }
                )):H("",!0)]),_:1
              }
              ,8,["modelValue"])]),_:1
            }
            ),t(c,{
              label:"姓名"
            }
            ,{
              default:n(()=>[t(_,{
                modelValue:r.keyword,"onUpdate:modelValue":e[3]||(e[3]=o=>r.keyword=o),placeholder:"姓名/昵称",clearable:"",onKeyup:Ra(L,["enter"])
              }
              ,null,8,["modelValue"])]),_:1
            }
            ),t(c,{
              label:"背号"
            }
            ,{
              default:n(()=>[t(_,{
                modelValue:r.number,"onUpdate:modelValue":e[4]||(e[4]=o=>r.number=o),placeholder:"背号",clearable:"",onKeyup:Ra(L,["enter"])
              }
              ,null,8,["modelValue"])]),_:1
            }
            ),t(c,{
              label:"位置"
            }
            ,{
              default:n(()=>[t(C,{
                modelValue:r.position,"onUpdate:modelValue":e[5]||(e[5]=o=>r.position=o),placeholder:"全部",clearable:"",onChange:L
              }
              ,{
                default:n(()=>[(m(!0),b(q,null,ie(g(qe),o=>(m(),R(d,{
                  key:o,label:g(Ma)(o),value:o
                }
                ,null,8,["label","value"]))),128))]),_:1
              }
              ,8,["modelValue"])]),_:1
            }
            ),g(Zi)("business:player:restore")?(m(),R(c,{
              key:"del-mode",label:"数据范围"
            }
            ,{
              default:n(()=>[t(Pl,{
                modelValue:delMode.value?"deleted":"normal","onUpdate:modelValue":o=>{
                  delMode.value=o==="deleted",oe.page=1,o==="deleted"&&(r.teamId=void 0,r.number=void 0,r.status=void 0,r.position=void 0,r.throwHand=void 0,r.batHand=void 0,r.joinDateRange=void 0),L()
                }
              }
              ,{
                default:n(()=>[t(ql,{
                  label:"normal"
                }
                ,{
                  default:n(()=>[s("在册",-1)]),_:1
                }
                ),t(ql,{
                  label:"deleted"
                }
                ,{
                  default:n(()=>[s("已删除",-1)]),_:1
                }
                )]),_:1
              }
              ,8,["modelValue"])]),_:1
            }
            )):H("",!0)]),f("div",jn,[t(T,null,{
              default:n(()=>[ft(f("div",qn,[f("div",Yn,[t(c,{
                label:"加入日期",class:"query-form-more-join-date"
              }
              ,{
                default:n(()=>[t(Z,{
                  modelValue:r.joinDateRange,"onUpdate:modelValue":e[6]||(e[6]=o=>r.joinDateRange=o),type:"daterange","range-separator":"至","start-placeholder":"开始","end-placeholder":"结束","value-format":"YYYY-MM-DD",onChange:L
                }
                ,null,8,["modelValue"])]),_:1
              }
              ),t(c,{
                label:"投手",class:"query-form-more-throw"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:r.throwHand,"onUpdate:modelValue":e[7]||(e[7]=o=>r.throwHand=o),placeholder:"全部",clearable:"",onChange:L
                }
                ,{
                  default:n(()=>[t(d,{
                    label:"左",value:"L"
                  }
                  ),t(d,{
                    label:"右",value:"R"
                  }
                  ),t(d,{
                    label:"左右",value:"B"
                  }
                  )]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              ),t(c,{
                label:"打者",class:"query-form-more-bat"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:r.batHand,"onUpdate:modelValue":e[8]||(e[8]=o=>r.batHand=o),placeholder:"全部",clearable:"",onChange:L
                }
                ,{
                  default:n(()=>[t(d,{
                    label:"左",value:"L"
                  }
                  ),t(d,{
                    label:"右",value:"R"
                  }
                  ),t(d,{
                    label:"左右",value:"B"
                  }
                  )]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              ),t(c,{
                label:"状态",class:"query-form-more-status"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:r.status,"onUpdate:modelValue":e[9]||(e[9]=o=>r.status=o),placeholder:"全部",clearable:"",onChange:L
                }
                ,{
                  default:n(()=>[(m(!0),b(q,null,ie(g(La),o=>(m(),R(d,{
                    key:o.value,label:o.label,value:o.value
                  }
                  ,null,8,["label","value"]))),128))]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              )])],512),[[Ol,ne.value]])]),_:1
            }
            )]),f("div",Kn,[t(i,{
              class:"expand-toggle-btn",onClick:e[10]||(e[10]=o=>ne.value=!ne.value)
            }
            ,{
              default:n(()=>[s(V(ne.value?"收起":"展开")+" ",1),t(u,null,{
                default:n(()=>[ne.value?(m(),R(g(Al),{
                  key:1
                }
                )):(m(),R(g(Ll),{
                  key:0
                }
                ))]),_:1
              }
              )]),_:1
            }
            ),t(i,{
              type:"primary",onClick:L
            }
            ,{
              default:n(()=>[...e[54]||(e[54]=[s("查询",-1)])]),_:1
            }
            ),t(i,{
              onClick:Pt
            }
            ,{
              default:n(()=>[...e[55]||(e[55]=[s("重置",-1)])]),_:1
            }
            )])]),_:1
          }
          )]),default:n(({
            tableMaxHeight:o
          }
          )=>[ft((m(),R(dt,Yl(g(Et),{
            "max-height":o,data:ia.value,"default-sort":{
              prop:"id",order:"ascending"
            }
            ,onSortChange:Mt
          }
          ),{
            default:n(()=>[t(P,{
              prop:"id",label:"ID",width:"70",sortable:""
            }
            ),g(re)?(m(),R(P,{
              key:0,label:"所属租户",width:"120","show-overflow-tooltip":""
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(g(It)(h.tenantId)),1)]),_:1
            }
            )):H("",!0),t(P,{
              label:"姓名","min-width":"140"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[f("div",Wn,[f("div",{class:"cell-avatar-wrap"},[t(xa,{
                src:g(ve)(h.avatar)||g(Lt),size:36,shape:"square",class:na(["cell-avatar",{
                  "admin-default-avatar":!h.avatar
                }
                ])
              }
              ,{
                default:n(()=>[s(V(h.name?.slice(0,1)||"球"),1)]),_:2
              }
              ,1032,["src","class"]),h.userId!=null?(m(),R(PlayerClaimedBadge,{key:0})):H("",!0)]),f("span",null,V(h.name)+V(h.number?" #"+h.number:""),1)])]),_:1
            }
            ),t(P,{
              label:"所属球队",width:"120"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[f("span",{
                class:"team-cell",title:Jc(h)
              }
              ,V(Jc(h)),1)]),_:1
            }
            ),t(P,{
              label:"位置","min-width":"100"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[t(pn,{
                content:positionFullOf(h),placement:"top","show-after":250,disabled:positionCodesOf(h).length===0
              }
              ,{
                default:n(()=>[f("span",{
                  class:"position-cell"
                }
                ,V(Xt(h)),1)]),_:1
              }
              ,8,["content","disabled"])]),_:1
            }
            ),t(P,{
              label:"投/打",width:"72"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(g(Un)(h)),1)]),_:1
            }
            ),t(P,{
              prop:"status",label:"状态",width:"80"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(g(Rt)(h?.status)),1)]),_:1
            }
            ),t(P,{
              prop:"joinDate",label:"加入日期",width:"120"
            }
            ),t(P,{
              prop:"createdAt",label:"创建时间",width:"160",sortable:"custom","sort-orders":["ascending","descending"]
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(g(ct)(h.createdAt)),1)]),_:1
            }
            ),t(P,{
              prop:"updatedAt",label:"修改时间",width:"160",sortable:"custom","sort-orders":["ascending","descending"]
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(g(ct)(h.updatedAt)),1)]),_:1
            }
            ),delMode.value?(m(),R(P,{
              key:"del-time",prop:"deletedAt",label:"删除时间",width:"160"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(g(ct)(h.deletedAt)),1)]),_:1
            }
            )):H("",!0),delMode.value?(m(),R(P,{
              key:"del-by",label:"删除人",width:"140"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[s(V(delNames.value[h.deletedBy]||(h.deletedBy?"#"+h.deletedBy:"-")),1)]),_:1
            }
            )):H("",!0),t(P,{
              label:"操作","min-width":"100",fixed:g(Vt),"class-name":"col-operation"
            }
            ,{
              default:n(({
                row:h
              }
              )=>[delMode.value?H("",!0):(m(),R(i,{
                key:"view",link:"",type:"primary",onClick:mt=>Ft(h)
              }
              ,{
                default:n(()=>[...e[56]||(e[56]=[s("查看详情",-1)])]),_:1
              }
              ,8,["onClick"])),delMode.value?H("",!0):(m(),R(i,{
                key:"edit",link:"",type:"primary",onClick:mt=>We(h)
              }
              ,{
                default:n(()=>[...e[57]||(e[57]=[s("编辑",-1)])]),_:1
              }
              ,8,["onClick"])),!delMode.value&&g(Zi)("business:player:removeFromTeam")&&hCurEntry(h)?(m(),R(i,{
                key:"remove-team",link:"",type:"warning",disabled:g(Ce),onClick:mt=>hRemoveFromTeam(h)
              }
              ,{
                default:n(()=>[s("移除出球队",-1)]),_:1
              }
              ,8,["disabled","onClick"])):H("",!0),!delMode.value&&g(Zi)("business:player:delete")?(m(),R(i,{
                key:0,link:"",type:"danger",disabled:g(Ce),onClick:mt=>Bl(h)
              }
              ,{
                default:n(()=>[...e[58]||(e[58]=[s("删除",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):H("",!0),!delMode.value&&g(Zi)("business:player:return")&&!g(Zi)("business:player:delete")?(m(),R(i,{
                key:1,link:"",type:"warning",disabled:g(Ce),onClick:mt=>BlReturn(h)
              }
              ,{
                default:n(()=>[...e[98]||(e[98]=[s("删除",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):H("",!0),!delMode.value&&h.userId&&g(Zi)("business:player:release-claim")?(m(),R(i,{
                key:2,link:"",type:"danger",disabled:g(Ce),onClick:mt=>BlReleaseClaim(h)
              }
              ,{
                default:n(()=>[...e[99]||(e[99]=[s("解除认领",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):H("",!0),delMode.value&&g(Zi)("business:player:restore")?(m(),R(i,{
                key:"restore",link:"",type:"primary",disabled:g(Ce),onClick:mt=>hRestorePlayer(h)
              }
              ,{
                default:n(()=>[s("恢复",-1)]),_:1
              }
              ,8,["disabled","onClick"])):H("",!0)]),_:1
            }
            ,8,["fixed"])]),_:1
          }
          ,16,["max-height","data"])),[[Ml,ra.value]])]),pagination:n(()=>[f("div",Xn,[t(Dn,{
            "current-page":oe.page,"onUpdate:currentPage":e[11]||(e[11]=o=>oe.page=o),"page-size":oe.pageSize,"onUpdate:pageSize":e[12]||(e[12]=o=>oe.pageSize=o),total:oe.total,onChange:L
          }
          ,null,8,["current-page","page-size","total"])])]),_:1
        }
        ,8,["fill-mode"])]),_:1
      }
      ),t(la,{
        modelValue:De.value,"onUpdate:modelValue":e[33]||(e[33]=o=>De.value=o),title:ce.value?(hSelfMode.value?"编辑本人档案":"编辑球员"):"新增球员",width:Dt.value,"align-center":"","append-to-body":"","destroy-on-close":"","close-on-click-modal":g(Bt),class:"player-edit-dialog"
      }
      ,{
        footer:n(()=>[f("div",ao,[t(i,{
          onClick:e[32]||(e[32]=o=>De.value=!1)
        }
        ,{
          default:n(()=>[...e[67]||(e[67]=[s("取消",-1)])]),_:1
        }
        ),ce.value?H("",!0):(m(),R(i,{
          key:0,type:"primary",plain:"",loading:g(xe),disabled:g(xe),onClick:kl
        }
        ,{
          default:n(()=>[...e[68]||(e[68]=[s("继续保存",-1)])]),_:1
        }
        ,8,["loading","disabled"])),t(i,{
          type:"primary",loading:g(xe),disabled:g(xe),onClick:wl
        }
        ,{
          default:n(()=>[...e[69]||(e[69]=[s("确定",-1)])]),_:1
        }
        ,8,["loading","disabled"])])]),default:n(()=>[t(D,{
          ref_key:"formRef",ref:ge,model:l,rules:$t,"label-position":g(K)?"top":"right","label-width":g(K)?void 0:"92px",class:na(["player-edit-form",{
            "player-edit-form--mobile":g(K)
          }
          ])
        }
        ,{
          default:n(()=>[hSelfMode.value?(m(),R(HAlert,{key:"self-edit",type:"info","show-icon":!0,closable:!1,style:{marginBottom:"12px"}},{default:n(()=>[s("球队经历、背号、简称、在役状态不可在此修改；「守备位置」仅用于个人资料展示，不影响球队名册、比赛数据与排行。")]),_:1})):H("",!0),t(Ca,{
            "content-position":"left"
          }
          ,{
            default:n(()=>[...e[59]||(e[59]=[s("基本资料",-1)])]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"全名",prop:"name"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.name,"onUpdate:modelValue":e[14]||(e[14]=o=>l.name=o),placeholder:"",clearable:""
                }
                ,null,8,["modelValue"]),He.value?(m(),b("div",Gn,"正在检查是否与已有球员重名…")):Se.value?(m(),b("div",Qn,V(Se.value),1)):H("",!0)]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"在役状态"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:l.status,"onUpdate:modelValue":e[17]||(e[17]=o=>l.status=o),placeholder:"请选择",disabled:hSelfMode.value,style:{
                    width:"100%"
                  }
                  
                }
                ,{
                  default:n(()=>[(m(!0),b(q,null,ie(g(La),o=>(m(),R(d,{
                    key:o.value,label:o.label,value:o.value
                  }
                  ,null,8,["label","value"]))),128))]),_:1
                }
                ,8,["modelValue","disabled"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(Ca,{
            "content-position":"left"
          }
          ,{
            default:n(()=>[...e[60]||(e[60]=[s("形象",-1)])]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"头像"
              }
              ,{
                default:n(()=>[f("div",Jn,[l.avatar?(m(),R(Da,{
                  key:0,src:g(ve)(l.avatar),"preview-src-list":[g(ve)(l.avatar)],"preview-teleported":"",fit:"cover",class:"player-preview-image player-preview-image--avatar"
                }
                ,null,8,["src","preview-src-list"])):(m(),R(xa,{
                  key:1,size:56,shape:"square",class:"admin-default-avatar"
                }
                ,{
                  default:n(()=>[s(V(l.name?.slice(0,1)||"球"),1)]),_:1
                }
                )),t(Sa,{
                  "show-file-list":!1,"http-request":yl,accept:"image/*"
                }
                ,{
                  default:n(()=>[t(i,{
                    type:"primary",plain:"",size:"small",style:{
                      "margin-left":"12px"
                    }
                    
                  }
                  ,{
                    default:n(()=>[...e[61]||(e[61]=[s("更换头像",-1)])]),_:1
                  }
                  )]),_:1
                }
                )])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"背景图"
              }
              ,{
                default:n(()=>[f("div",Zn,[ye.value?(m(),R(Da,{
                  key:0,src:g(ve)(ye.value),"preview-src-list":[g(ve)(ye.value)],"preview-teleported":"",fit:"cover",class:"player-preview-image player-preview-image--bg"
                }
                ,null,8,["src","preview-src-list"])):(m(),R(xa,{
                  key:1,size:56,shape:"square",class:"admin-default-avatar"
                }
                ,{
                  default:n(()=>[...e[62]||(e[62]=[s("BG",-1)])]),_:1
                }
                )),f("div",eo,[t(i,{
                  type:"primary",plain:"",size:"small",onClick:ul
                }
                ,{
                  default:n(()=>[...e[63]||(e[63]=[s("更换图片",-1)])]),_:1
                }
                )])])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(Ca,{
            "content-position":"left"
          }
          ,{
            default:n(()=>[...e[64]||(e[64]=[s("详细资料",-1)])]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"简称"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.shortName,"onUpdate:modelValue":e[18]||(e[18]=o=>l.shortName=o),placeholder:"",disabled:hSelfMode.value
                }
                ,null,8,["modelValue","disabled"])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"昵称"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.nickname,"onUpdate:modelValue":e[19]||(e[19]=o=>l.nickname=o),placeholder:""
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),hSelfMode.value?(m(),R(me,{key:"self-positions",gutter:16},{default:n(()=>[t(U,{xs:24,md:8},{default:n(()=>[t(c,{label:"守备位置",class:"player-self-positions"},{default:n(()=>[t(C,{modelValue:l.profilePositions,"onUpdate:modelValue":o=>l.profilePositions=o,multiple:!0,filterable:!0,clearable:!0,placeholder:"仅用于个人展示，可多选",style:{width:"100%"}},{default:n(()=>[(m(!0),b(q,null,ie(Object.keys(Pn),o=>(m(),R(d,{key:o,label:Ma(o),value:o},null,8,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1})]),_:1})]),_:1})):H("",!0),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"投球手"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:l.throwHand,"onUpdate:modelValue":e[20]||(e[20]=o=>l.throwHand=o),placeholder:"左/右/左右",clearable:"",style:{
                    width:"100%"
                  }
                  
                }
                ,{
                  default:n(()=>[t(d,{
                    label:"左",value:"L"
                  }
                  ),t(d,{
                    label:"右",value:"R"
                  }
                  ),t(d,{
                    label:"左右",value:"B"
                  }
                  )]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"打击手"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:l.batHand,"onUpdate:modelValue":e[21]||(e[21]=o=>l.batHand=o),placeholder:"左/右/左右",clearable:"",style:{
                    width:"100%"
                  }
                  
                }
                ,{
                  default:n(()=>[t(d,{
                    label:"左",value:"L"
                  }
                  ),t(d,{
                    label:"右",value:"R"
                  }
                  ),t(d,{
                    label:"左右",value:"B"
                  }
                  )]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"身高"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.height,"onUpdate:modelValue":e[22]||(e[22]=o=>l.height=o),placeholder:"如 180"
                }
                ,{
                  suffix:n(()=>[...e[65]||(e[65]=[f("span",{
                    class:"form-unit"
                  }
                  ,"cm",-1)])]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"体重"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.weight,"onUpdate:modelValue":e[23]||(e[23]=o=>l.weight=o),placeholder:"如 75"
                }
                ,{
                  suffix:n(()=>[...e[66]||(e[66]=[f("span",{
                    class:"form-unit"
                  }
                  ,"kg",-1)])]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"出生日期"
              }
              ,{
                default:n(()=>[t(Z,{
                  modelValue:l.birthDate,"onUpdate:modelValue":e[24]||(e[24]=o=>l.birthDate=o),type:"date","value-format":"YYYY-MM-DD",placeholder:"选择日期",style:{
                    width:"100%"
                  }
                  
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:48,md:16
            }
            ,{
              default:n(()=>[t(c,{
                label:"出生地"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.birthPlace,"onUpdate:modelValue":e[25]||(e[25]=o=>l.birthPlace=o),placeholder:""
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"性别"
              }
              ,{
                default:n(()=>[t(C,{
                  modelValue:l.gender,"onUpdate:modelValue":o=>l.gender=o,style:{
                    width:"100%"
                  }
                  
                }
                ,{
                  default:n(()=>[t(d,{
                    label:"未知",value:0
                  }
                  ),t(d,{
                    label:"男",value:1
                  }
                  ),t(d,{
                    label:"女",value:2
                  }
                  )]),_:1
                }
                ,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"选秀"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.draft,"onUpdate:modelValue":e[26]||(e[26]=o=>l.draft=o),placeholder:"如 2015, Tampa Bay Rays, Round: 3"
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"首秀"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.debut,"onUpdate:modelValue":e[27]||(e[27]=o=>l.debut=o),placeholder:"职业首秀日期"
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"学历"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.education,"onUpdate:modelValue":e[28]||(e[28]=o=>l.education=o)
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(me,{
            gutter:16
          }
          ,{
            default:n(()=>[t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"联系电话"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.contactPhone,"onUpdate:modelValue":e[29]||(e[29]=o=>l.contactPhone=o),placeholder:"联系电话"
                }
                ,null,8,["modelValue"]),g(hSelfMode)?t(Ew,{
                  modelValue:l.contactPhonePublic,"onUpdate:modelValue":e[100]||(e[100]=o=>l.contactPhonePublic=o),"active-value":1,"inactive-value":0,"aria-label":"对外展示联系电话",class:"player-contact-switch"
                }
                ,null,8,["modelValue"]):H("",!0),g(hSelfMode)?f("div",{
                  class:"player-contact-switch-hint"
                }
                ,"关闭后，联系电话将不对外展示"):H("",!0)]),_:1
              }
              )]),_:1
            }
            ),t(U,{
              xs:24,md:8
            }
            ,{
              default:n(()=>[t(c,{
                label:"联系邮箱"
              }
              ,{
                default:n(()=>[t(_,{
                  modelValue:l.contactEmail,"onUpdate:modelValue":e[30]||(e[30]=o=>l.contactEmail=o),placeholder:"联系邮箱"
                }
                ,null,8,["modelValue"]),g(hSelfMode)?t(Ew,{
                  modelValue:l.contactEmailPublic,"onUpdate:modelValue":e[101]||(e[101]=o=>l.contactEmailPublic=o),"active-value":1,"inactive-value":0,"aria-label":"对外展示联系邮箱",class:"player-contact-switch"
                }
                ,null,8,["modelValue"]):H("",!0),g(hSelfMode)?f("div",{
                  class:"player-contact-switch-hint"
                }
                ,"关闭后，联系邮箱将不对外展示"):H("",!0)]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),t(c,{
            label:"简介"
          }
          ,{
            default:n(()=>[t(_,{
              modelValue:l.intro,"onUpdate:modelValue":e[31]||(e[31]=o=>l.intro=o),type:"textarea",rows:g(K)?2:3,placeholder:"最多2000字",maxlength:"2000","show-word-limit":""
            }
            ,null,8,["modelValue","rows"])]),_:1
          }
          ),t(Ca,{
            "content-position":"left"
          }
          ,{
            default:n(()=>[s("球队经历",-1)]),_:1
          }
          ),t(Pte,{
            entries:l.teamEntries,teams:Le.value,readonly:hSelfMode.value
          }
          ,null,8,["entries","teams","readonly"])]),_:1
        }
        ,8,["model","label-position","label-width","class"])]),_:1
      }
      ,8,["modelValue","title","width","close-on-click-modal"]),t(la,{
        modelValue:M.value,"onUpdate:modelValue":e[37]||(e[37]=o=>M.value=o),title:"编辑背景图",width:g(K)?"96%":760,"append-to-body":"","destroy-on-close":"","align-center":"",class:"bg-editor-dialog"
      }
      ,{
        footer:n(()=>[t(i,{
          onClick:Qa
        }
        ,{
          default:n(()=>[...e[80]||(e[80]=[s("取消",-1)])]),_:1
        }
        ),t(i,{
          type:"primary",loading:Ne.value,onClick:bl
        }
        ,{
          default:n(()=>[...e[81]||(e[81]=[s("保存背景图",-1)])]),_:1
        }
        ,8,["loading"])]),default:n(()=>[f("div",to,[k.value?(m(),b("div",lo,[f("div",no,"资料卡顶栏预览（模拟"+V(Wa.value)+"，仅作为参考，请以实际页面为准）",1),f("div",{
          class:na(["bg-editor-card-preview__frame","bg-editor-card-preview__frame--"+B.value])
        }
        ,[f("div",{
          class:"bg-editor-card-preview__bg",style:vt(pl.value),"aria-hidden":"true"
        }
        ,null,4),B.value==="mobile"?(m(),b("div",oo)):H("",!0),f("div",uo,[f("span",null,V(l.name||"球员姓名"),1),l.number!=null&&String(l.number).trim()!==""?(m(),b("span",io," #"+V(l.number),1)):H("",!0)])],2),x.value>0?H("",!0):(m(),b("div",ro,"图片加载完成后显示预览"))])):H("",!0),f("div",so,[t(Sa,{
          "show-file-list":!1,"http-request":_l,accept:"image/*",class:"bg-editor-replace-upload"
        }
        ,{
          default:n(()=>[t(i,{
            plain:"",size:"small"
          }
          ,{
            default:n(()=>[...e[70]||(e[70]=[s("上传图片替换",-1)])]),_:1
          }
          )]),_:1
        }
        ),t(i,{
          plain:"",size:"small",onClick:e[34]||(e[34]=o=>Ga("editor_replace"))
        }
        ,{
          default:n(()=>[...e[71]||(e[71]=[s("从最近相册中替换",-1)])]),_:1
        }
        ),l.bgImages.length<ee?(m(),R(Sa,{
          key:0,"show-file-list":!1,"http-request":ut,accept:"image/*",class:"bg-editor-append-upload"
        }
        ,{
          default:n(()=>[t(i,{
            plain:"",size:"small"
          }
          ,{
            default:n(()=>[...e[72]||(e[72]=[s("上传图片添加",-1)])]),_:1
          }
          )]),_:1
        }
        )):H("",!0),t(i,{
          plain:"",size:"small",onClick:e[35]||(e[35]=o=>Ga("editor_append"))
        }
        ,{
          default:n(()=>[...e[73]||(e[73]=[s("从最近相册中添加",-1)])]),_:1
        }
        )]),f("div",mo,[e[75]||(e[75]=f("span",{
          class:"bg-editor-img-tabs__label"
        }
        ,"当前图片",-1)),ha.value>0?(m(),b("div",vo,[(m(!0),b(q,null,ie(ha.value,o=>(m(),b("div",{
          key:o,class:na(["bg-editor-tab",{
            "is-active":A.value===o-1
          }
          ]),role:"tab","aria-selected":A.value===o-1,onClick:h=>qt(o-1)
        }
        ,[f("span",co,V(o),1),f("button",{
          type:"button",class:"bg-editor-tab__close",title:"关闭","aria-label":"关闭",onClick:Pe(h=>Kt(o-1),["stop"])
        }
        ," × ",8,go)],10,fo))),128))])):H("",!0),l.bgImages.length>1?(m(),R(i,{
          key:1,link:"",type:"primary",size:"small",onClick:Wt
        }
        ,{
          default:n(()=>[...e[74]||(e[74]=[s("设为主图",-1)])]),_:1
        }
        )):H("",!0)]),f("div",{
          ref_key:"bgEditorViewportRef",ref:$a,class:"bg-editor-viewport",onMousedown:ml,onWheel:Pe(vl,["prevent"]),onTouchstart:Pe(fl,["prevent"]),onTouchmove:Pe(cl,["prevent"]),onTouchend:Pe(gl,["prevent"])
        }
        ,[k.value?(m(),b("img",{
          key:0,ref_key:"bgEditorImgRef",ref:he,class:"bg-editor-image",src:k.value,style:vt(al.value),onLoad:dl,draggable:"false"
        }
        ,null,44,po)):H("",!0),k.value?H("",!0):(m(),b("div",bo,"请先上传图片，或使用上方「从最近相册」或「上传图片添加」"))],544),f("div",yo,[t(c,{
          label:"端类型"
        }
        ,{
          default:n(()=>[t(Cl,{
            "model-value":B.value,size:"small","onUpdate:modelValue":nl
          }
          ,{
            default:n(()=>[t(Fa,{
              value:"desktop"
            }
            ,{
              default:n(()=>[...e[76]||(e[76]=[s("电脑端",-1)])]),_:1
            }
            ),t(Fa,{
              value:"tablet"
            }
            ,{
              default:n(()=>[...e[77]||(e[77]=[s("平板端",-1)])]),_:1
            }
            ),t(Fa,{
              value:"mobile"
            }
            ,{
              default:n(()=>[...e[78]||(e[78]=[s("手机端",-1)])]),_:1
            }
            )]),_:1
          }
          ,8,["model-value"])]),_:1
        }
        ),t(c,{
          label:"显示方式",class:"bg-editor-fit-item"
        }
        ,{
          default:n(()=>[t(C,{
            modelValue:Ia.value,"onUpdate:modelValue":e[36]||(e[36]=o=>Ia.value=o),size:"small",style:{
              width:"220px"
            }
            ,teleported:""
          }
          ,{
            default:n(()=>[t(d,{
              value:"cover",label:"覆盖 cover（裁切铺满）"
            }
            ),t(d,{
              value:"contain",label:"包含 contain（看全图，可留白）"
            }
            ),t(d,{
              value:"fill",label:"拉伸 fill（铺满，可能变形）"
            }
            ),t(d,{
              value:"none",label:"原图 none（不缩放）"
            }
            ),t(d,{
              value:"scale-down",label:"缩小 scale-down（大则缩小）"
            }
            )]),_:1
          }
          ,8,["modelValue"])]),_:1
        }
        ),f("div",_o," 端类型："+V(Wa.value)+"，焦点：X "+V(Math.round(Zt.value))+"% / Y "+V(Math.round(el.value))+"% ",1),e[79]||(e[79]=f("div",{
          class:"bg-editor-zoom-hint"
        }
        ,"使用鼠标拖拽图片位置、滚轮缩放图片大小",-1))])])]),_:1
      }
      ,8,["modelValue","width"]),t(la,{
        modelValue:Re.value,"onUpdate:modelValue":e[40]||(e[40]=o=>Re.value=o),title:Jt.value,width:g(K)?"96%":860,"append-to-body":"","destroy-on-close":"",class:"recent-bg-picker-dialog",onClosed:il
      }
      ,{
        footer:n(()=>[t(i,{
          onClick:e[39]||(e[39]=o=>Re.value=!1)
        }
        ,{
          default:n(()=>[...e[84]||(e[84]=[s("关闭",-1)])]),_:1
        }
        )]),default:n(()=>[f("div",ho,[f("div",wo,[t(_,{
          modelValue:Je.value,"onUpdate:modelValue":e[38]||(e[38]=o=>Je.value=o),size:"small",clearable:"",placeholder:"按图片名称检索",class:"recent-bg-picker__search",onKeyup:Ra(ze,["enter"]),onClear:ze
        }
        ,null,8,["modelValue"]),t(i,{
          size:"small",onClick:ze
        }
        ,{
          default:n(()=>[...e[82]||(e[82]=[s("搜索",-1)])]),_:1
        }
        ),t(i,{
          size:"small",onClick:ze
        }
        ,{
          default:n(()=>[...e[83]||(e[83]=[s("刷新",-1)])]),_:1
        }
        )]),ka.value?(m(),b("div",ko,[t(Dl,{
          rows:4,animated:""
        }
        )])):Ka.value.length===0?(m(),b("div",Io,[t(Sl,{
          description:"暂无可用图片"
        }
        )])):(m(),b("div",Eo,[(m(!0),b(q,null,ie(Ka.value,o=>(m(),b("button",{
          key:o.id,type:"button",class:"recent-bg-item",onClick:h=>rl(o)
        }
        ,[t(Da,{
          src:g(ve)(o.url||o.path||""),fit:"cover",class:"recent-bg-item__img"
        }
        ,null,8,["src"]),t(Fl,{
          content:o.name||`#${o.id}`,placement:"top","show-after":250
        }
        ,{
          default:n(()=>[f("span",Bo,V(o.name||`#${o.id}`),1)]),_:2
        }
        ,1032,["content"])],8,Vo))),128))]))])]),_:1
      }
      ,8,["modelValue","title","width"]),f("input",{
        ref_key:"importInputRef",ref:Ta,type:"file",accept:".json",style:{
          display:"none"
        }
        ,onChange:Il
      }
      ,null,544),t(la,{
        modelValue:Te.value,"onUpdate:modelValue":e[45]||(e[45]=o=>Te.value=o),title:"导入球员",width:St.value,"align-center":"","append-to-body":"","destroy-on-close":"",class:"player-import-dialog","close-on-click-modal":!1
      }
      ,{
        footer:n(()=>[f("div",Uo,[t(i,{
          onClick:e[44]||(e[44]=o=>Te.value=!1)
        }
        ,{
          default:n(()=>[...e[96]||(e[96]=[s("取消",-1)])]),_:1
        }
        ),t(i,{
          type:"primary",loading:ca.value,onClick:Vl
        }
        ,{
          default:n(()=>[...e[97]||(e[97]=[s("确定导入",-1)])]),_:1
        }
        ,8,["loading"])])]),default:n(()=>[O.value.length>0?(m(),b("div",xo,[f("p",null,[s("将导入 "+V(O.value.length)+" 名球员",1),va.value>0?(m(),b(q,{
          key:0
        }
        ,[s("（文件中 "+V(va.value)+" 条重复已忽略）",1)],64)):H("",!0),pe.value.length>0?(m(),b(q,{
          key:1
        }
        ,[e[85]||(e[85]=s("，其中 ",-1)),f("strong",null,V(pe.value.length)+" 名",1),e[86]||(e[86]=s(" 与现有数据重复，可逐条选择跳过或覆盖",-1))],64)):H("",!0)]),f("div",Co,[e[90]||(e[90]=f("span",{
          class:"import-team-batch-hint"
        }
        ,[s("从旧系统导出时 "),f("code",null,"teamId"),s(" 可能在新系统中无效，可先选球队再批量写入预览。")],-1)),f("span",{
          class:"import-team-batch-hint"
        }
        ,[s("性别仅新增球员生效，覆盖模式保留原值。")]),f("div",Do,[t(C,{
          modelValue:Ae.value,"onUpdate:modelValue":e[41]||(e[41]=o=>Ae.value=o),placeholder:"选择目标球队",clearable:"",filterable:"",class:"import-team-batch-select"
        }
        ,{
          default:n(()=>[(m(!0),b(q,null,ie(Le.value,o=>(m(),R(d,{
            key:o.id,label:o.name,value:o.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue"]),t(i,{
          size:"small",type:"primary",plain:"",onClick:Na
        }
        ,{
          default:n(()=>[...e[87]||(e[87]=[s("应用到全部",-1)])]),_:1
        }
        ),t(i,{
          size:"small",onClick:Ht
        }
        ,{
          default:n(()=>[...e[88]||(e[88]=[s("仅校正无效球队",-1)])]),_:1
        }
        ),t(i,{
          size:"small",onClick:Nt
        }
        ,{
          default:n(()=>[...e[89]||(e[89]=[s("全部自由球员",-1)])]),_:1
        }
        )])]),pe.value.length>0?(m(),b("div",So,[t(i,{
          size:"small",onClick:e[42]||(e[42]=o=>Ha("skip"))
        }
        ,{
          default:n(()=>[...e[91]||(e[91]=[s("全部跳过",-1)])]),_:1
        }
        ),t(i,{
          size:"small",onClick:e[43]||(e[43]=o=>Ha("overwrite"))
        }
        ,{
          default:n(()=>[...e[92]||(e[92]=[s("全部覆盖",-1)])]),_:1
        }
        )])):H("",!0),f("div",Fo,[t(dt,{
          data:O.value,"max-height":g(K)?240:360,size:"small",class:"import-preview-table"
        }
        ,{
          default:n(()=>[t(P,{
            prop:"name",label:"姓名",width:"110"
          }
          ),t(P,{
            prop:"number",label:"背号",width:"65"
          }
          ),t(P,{
            width:"118"
          }
          ,{
            header:n(()=>[f("div",Ro,[e[94]||(e[94]=f("span",null,"球队",-1)),t(i,{
              link:"",type:"primary",size:"small",onClick:Na
            }
            ,{
              default:n(()=>[...e[93]||(e[93]=[s("一键",-1)])]),_:1
            }
            )])]),default:n(({
              row:o
            }
            )=>[s(V(At(o)),1)]),_:1
          }
          ),t(P,{
            label:"重复",width:"60",align:"center"
          }
          ,{
            default:n(({
              row:o
            }
            )=>[Aa(o)?(m(),R(Rl,{
              key:0,type:"warning",size:"small"
            }
            ,{
              default:n(()=>[...e[95]||(e[95]=[s("是",-1)])]),_:1
            }
            )):(m(),b("span",Mo,"-"))]),_:1
          }
          ),t(P,{
            label:"处理方式",width:"120",align:"center"
          }
          ,{
            default:n(({
              row:o
            }
            )=>[Aa(o)?(m(),R(C,{
              key:0,modelValue:be[ae(o)],"onUpdate:modelValue":h=>be[ae(o)]=h,size:"small",style:{
                width:"90px"
              }
              
            }
            ,{
              default:n(()=>[t(d,{
                label:"跳过",value:"skip"
              }
              ),t(d,{
                label:"覆盖",value:"overwrite"
              }
              )]),_:1
            }
            ,8,["modelValue","onUpdate:modelValue"])):(m(),b("span",Po,"新增"))]),_:1
          }
          )]),_:1
        }
        ,8,["data","max-height"])])])):H("",!0)]),_:1
      }
      ,8,["modelValue","width"]),
      // children 占位 null 与 patchFlag 16 缺一不可，缺失时弹窗打不开且无报错（Issue #327）
      t(InvitePlayerDialog,{
        modelValue:inviteDlg.value,"onUpdate:modelValue":o=>inviteDlg.value=o,teamId:inviteTeam.value?.id??null,teamName:inviteTeam.value?.name??""
      }
      ,null,16)])
    }
    
  }
  
}
),tu=kn(Lo,[["__scopeId","data-v-8cbc228d"]]);

export default tu;
