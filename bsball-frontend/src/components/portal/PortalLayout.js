// PortalLayout —— 行为保真移植自编译产物 PortalLayout-CBb61pt6（recon-gen-portal2.mjs 生成）
// 任务 #38（2026-12-11）：入口恢复——主导航与已登入下拉加「我的主场」与「MY TEAM」（后者仅有资格时显示）
// 别名与编译产物局部名一致（经 recon-probe2.mjs 运行时探针核实；安全美化器保证正则/字符串不被断行）
import { nextTick as le, withModifiers as vt, createElementBlock as x, defineComponent as Le, createTextVNode as h, computed as F, toDisplayString as d, createElementVNode as u, unref as t, normalizeClass as C, createBlock as N, ref as p, createVNode as o, withDirectives as yt, openBlock as m, withCtx as n, Fragment as Be, resolveComponent as Ye, watch as oe, renderList as Ke, onUnmounted as ot, onMounted as rt, onBeforeUnmount as Rt, reactive as Bt, createCommentVNode as H, resolveDynamicComponent as Dt, KeepAlive as Ht, normalizeStyle as gt } from 'vue';
import { ElDropdown as tt, ElDropdownMenu as at, ElDrawer as ht, ElIcon as lt, ElInput as Tt, ElPopover as wt, ElFormItem as Ft, ElAvatar as Pt, ElTabs as Ct, ElBacktop as At, ElOption as Et, ElDropdownItem as nt, ElEmpty as Lt, ElButton as Vt, ElTabPane as xt, ElBadge as It, ElSelect as Nt, ElTag as $t, ElTooltip as it, ElForm as zt, ElMessage as ke } from 'element-plus';
import { Monitor as mt, ChatLineRound as ft, ArrowUp as _t, Menu as bt, User as kt, Moon as St, Sunny as Mt } from '@element-plus/icons-vue';
import { isReservedTenantCode as ze } from '../../utils/tenantRoute';
import { canUserAccessTenantCode as Ot } from '../../utils/tenantRoute';
import { resolveToken as Ut } from '../../api/tokenStorage';
import { normalizeTenantCode as je } from '../../api/tokenStorage';
import { useAuthStore as qt } from '../../stores/auth';
import { currentTenantCode as Gt } from '../../api/tokenStorage';
import { isApiBizError as Oe } from '../../api/request';
import { get as Xe } from '../../api/request';
import { post as Wt } from '../../api/request';
import { resolveAssetUrl as Yt } from '../../api/request';
import { useI18n as We } from 'vue-i18n';
import { useRoute as st } from 'vue-router';
import { exportSfc as Ve } from '../../utils/exportSfc';
import { useAnnouncementNotifications as ta } from '../../composables/useAnnouncementNotifications';
import { useTenantRouter as aa } from '../../composables/useTenantRouter';
import { useMyTeamAccess } from '../../composables/useMyTeamAccess';
import la from './PortalDragCaptcha.js';
import { DEFAULT_AVATAR_SVG_PATH as Ze } from '../../utils/placeholderAssets';
import { getDefaultYearQuery as et } from '../../utils/portalYearQuery';
import { markPortalFeedbackGuideSeen as Kt } from '../../utils/portalGuide';
import { isPortalFeedbackGuideSeen as Qe } from '../../utils/portalGuide';
import { usePortalThemeStore as jt } from '../../stores/portalTheme';
import { setLocale as Xt } from '../../i18n';
import { normalizePortalHeaderMode as Qt } from '../../utils/portalHeaderMode';
import { formatDateTime as he } from '../../utils/formatDate';
import { useAppConfigStore as Jt } from '../../stores/appConfig';
import { hasMeaningfulText as Zt } from '../../utils/richText';
import { usePortalStorageBridge as ea } from '../../composables/usePortalStorageBridge';
import { PORTAL_FEEDBACK_GUIDE_SYNC_EVENT as Je } from '../../composables/usePortalStorageBridge';
import '../../styles/legacy/portal-layout.css';

var oa={
  xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 24 24",fill:"currentColor","aria-hidden":"true",class:"language-icon"
}
,na=Le({
  __name:"LanguageIcon",setup(M){
    return(c,v)=>(m(),x("svg",oa,[...v[0]||(v[0]=[u("path",{
      d:"m18.5 10 4.4 11h-2.155l-1.201-3h-4.09l-1.199 3h-2.154L16.5 10zM10 2v2h6v2h-1.968a18.2 18.2 0 0 1-3.62 6.301 15 15 0 0 0 2.335 1.707l-.75 1.878A17 17 0 0 1 9 13.725a16.7 16.7 0 0 1-6.201 3.548l-.536-1.929a14.7 14.7 0 0 0 5.327-3.042A18 18 0 0 1 4.767 8h2.24A16 16 0 0 0 9 10.877a16.2 16.2 0 0 0 2.91-4.876L2 6V4h6V2zm7.5 10.885L16.253 16h2.492z"
    }
    ,null,-1)])]))
  }
  
}
),ra=Ve(na,[["__scopeId","data-v-5dc7ec14"]]),ia={
  class:"portal-header-btn lang-trigger",role:"button",tabindex:"0"
}
,sa={
  class:"lang-trigger-inner"
}
,ca=Le({
  __name:"PortalLanguageSwitch",setup(M){
    const{
      locale:c,t:v
    }
    =We();
    function D(l){
      c.value=l,Xt(l)
    }
    return(l,S)=>{
      const P=it,A=nt,$=at,B=tt;
      return m(),N(B,{
        trigger:"click",class:"portal-language-switch",onCommand:D
      }
      ,{
        dropdown:n(()=>[o($,null,{
          default:n(()=>[o(A,{
            command:"zh-CN",class:C({
              active:t(c)==="zh-CN"
            }
            )
          }
          ,{
            default:n(()=>[...S[0]||(S[0]=[h("简体",-1)])]),_:1
          }
          ,8,["class"]),o(A,{
            command:"zh-TW",class:C({
              active:t(c)==="zh-TW"
            }
            )
          }
          ,{
            default:n(()=>[...S[1]||(S[1]=[h("繁體",-1)])]),_:1
          }
          ,8,["class"]),o(A,{
            command:"en",class:C({
              active:t(c)==="en"
            }
            )
          }
          ,{
            default:n(()=>[...S[2]||(S[2]=[h("English",-1)])]),_:1
          }
          ,8,["class"]),o(A,{
            command:"ko",class:C({
              active:t(c)==="ko"
            }
            )
          }
          ,{
            default:n(()=>[...S[3]||(S[3]=[h("한국어",-1)])]),_:1
          }
          ,8,["class"]),o(A,{
            command:"ja",class:C({
              active:t(c)==="ja"
            }
            )
          }
          ,{
            default:n(()=>[...S[4]||(S[4]=[h("日本語",-1)])]),_:1
          }
          ,8,["class"])]),_:1
        }
        )]),default:n(()=>[u("span",ia,[o(P,{
          content:t(v)("nav.language"),placement:"bottom"
        }
        ,{
          default:n(()=>[u("span",sa,[o(ra)])]),_:1
        }
        ,8,["content"])])]),_:1
      }
      )
    }
    
  }
  
}
),ua=Ve(ca,[["__scopeId","data-v-c1d4b49d"]]),Ue={
  async captchaImage(){
    return(await Xe("/api/portal/feedback/captcha-image")).data??{
      
    }
    
  }
  ,async submit(M){
    return(await Wt("/api/portal/feedback/submit",M)).data
  }
  ,async myList(M){
    const c=new URLSearchParams;
    M?.page&&c.set("page",String(M.page)),M?.pageSize&&c.set("pageSize",String(M.pageSize));
    const v=c.toString();
    return(await Xe(`/api/portal/feedback/my-list${v?`?${
      v
    }
    `:""}`)).data??{
      list:[],total:0
    }
    
  }
  
}
,da=["title","aria-label"],pa={
  class:"guide-content"
}
,ma={
  class:"guide-title"
}
,va={
  class:"guide-desc"
}
,fa={
  class:"guide-actions"
}
,_a={
  key:0,class:"portal-feedback-mode-tip"
}
,ga={
  class:"portal-feedback-submit"
}
,ha={
  class:"portal-feedback-history"
}
,ba={
  key:0,class:"portal-feedback-guest-hint"
}
,ka={
  class:"portal-feedback-item__head"
}
,ya={
  class:"portal-feedback-item__type"
}
,Ta={
  key:0,class:"portal-feedback-item__title"
}
,wa={
  class:"portal-feedback-item__timeline"
}
,Fa={
  class:"portal-feedback-item__meta"
}
,Sa={
  class:"portal-feedback-item__content"
}
,Pa={
  class:"portal-feedback-item__actions"
}
,Ca={
  key:1,class:"portal-feedback-item__limit-hint"
}
,Aa=3,Ea=30,La="portal_feedback_history_v1::",Va=Le({
  __name:"PortalFeedbackPanel",props:{
    hasPortalAdminSession:{
      type:Boolean
    }
    ,mobileFloatingVisible:{
      type:Boolean
    }
    
  }
  ,setup(M){
    const c=M,v=F(()=>c.hasPortalAdminSession),D=F(()=>c.mobileFloatingVisible),{
      t:l
    }
    =We(),S=st(),P=p(),A=p(!1),$=p(!1),B=p(Qe(String(S.params.tenantCode||"").trim().toLowerCase())),w=F(()=>D.value||A.value||!B.value||$.value),b=p("submit"),ne=p(!1),ee=p(!1),X=p(!1),I=p(""),z=p(""),K=p(280),ue=p(120),j=p(36),G=p(36),re=p(0),E=p(0);
    let ie=null;
    const k=p(!1),L=p([]),O=p(void 0),U=F(()=>O.value!=null),W=F(()=>String(S.params.tenantCode||"").trim().toLowerCase()),i=Bt({
      feedbackType:"",title:"",content:"",contactType:"phone",contactValue:"",captchaId:"",captchaVerifyToken:""
    }
    ),de=F(()=>({
      feedbackType:[{
        required:!0,message:l("portalFeedback.ruleType"),trigger:"change"
      }
      ],content:[{
        required:!0,message:l("portalFeedback.ruleContent"),trigger:"blur"
      }
      ,{
        validator:(e,a,r)=>{
          const f=String(a||"");
          if(f.includes("--- 用户补充（")||f.includes("--- 运营回复（"))return r(new Error(l("portalFeedback.ruleReservedMarker")));
          r()
        }
        ,trigger:"blur"
      }
      ],captchaVerifyToken:[{
        validator:(e,a,r)=>!X.value||String(a||"").trim()?r():r(new Error(l("portalFeedback.ruleCaptcha"))),trigger:"change"
      }
      ],contactType:[{
        validator:(e,a,r)=>U.value||v.value||String(a||"").trim()?r():r(new Error(l("portalFeedback.ruleContactType"))),trigger:"change"
      }
      ],contactValue:[{
        validator:(e,a,r)=>{
          if(U.value&&!String(a||"").trim()||v.value&&!String(i.contactValue||"").trim())return r();
          const f=String(a||"").trim();
          if(!f)return r(new Error(l("portalFeedback.ruleContactValue")));
          const y=String(i.contactType||"").trim();
          if(y==="phone"){
            if(!/^1[3-9]\d{9}$/.test(f))return r(new Error(l("portalFeedback.ruleContactPhone")))
          }
          else if(y==="email"&&!Me(f))return r(new Error(l("portalFeedback.ruleContactEmail")));
          return r()
        }
        ,trigger:"blur"
      }
      ]
    }
    ));
    function pe(){
      O.value=void 0,i.feedbackType="",i.title="",i.content="",i.contactType="phone",i.contactValue="",i.captchaId="",i.captchaVerifyToken="",I.value="",z.value="",te(),E.value=0
    }
    function te(){
      ie&&(clearInterval(ie),ie=null)
    }
    function ye(){
      te(),E.value=Aa,ie=setInterval(()=>{
        E.value=Math.max(0,E.value-1),E.value<=0&&te()
      }
      ,1e3)
    }
    function xe(e){
      i.captchaVerifyToken=e,P.value?.validateField("captchaVerifyToken").catch(()=>{
        
      }
      )
    }
    async function me(){
      if(!(E.value>0||ee.value)){
        ee.value=!0;
        try{
          const e=await Ue.captchaImage();
          if(X.value=!!e?.enabled,e?.enabled&&e.captchaId&&e.imageData&&e.dragPieceImage){
            i.captchaId=e.captchaId,I.value=e.imageData,z.value=e.dragPieceImage,K.value=typeof e.dragTrackWidth=="number"?e.dragTrackWidth:280,ue.value=typeof e.dragTrackHeight=="number"?e.dragTrackHeight:120,j.value=typeof e.dragPieceWidth=="number"?e.dragPieceWidth:36,G.value=typeof e.dragPieceHeight=="number"?e.dragPieceHeight:36;
            const a=ue.value,r=G.value;
            re.value=typeof e.dragPieceY=="number"?e.dragPieceY:Math.max(0,Math.round((a-r)/2)),i.captchaVerifyToken="",ye()
          }
          else i.captchaId="",i.captchaVerifyToken="",I.value="",z.value=""
        }
        catch(e){
          ke.error(Oe(e)?e.message:String(e))
        }
        finally{
          ee.value=!1
        }
        
      }
      
    }
    async function Y(){
      k.value=!0;
      try{
        L.value=(await Ue.myList({
          page:1,pageSize:50
        }
        )).list||[]
      }
      catch(e){
        v.value?ke.error(Oe(e)?e.message:String(e)):L.value=Q()
      }
      finally{
        k.value=!1
      }
      
    }
    function ve(){
      B.value=Qe(W.value),le(()=>{
        !B.value&&!A.value?$.value=!0:$.value=!1
      }
      )
    }
    function ae(){
      ve()
    }
    function fe(){
      B.value||(B.value=!0,Kt(W.value))
    }
    function Te(){
      $.value=!1,fe()
    }
    function we(){
      $.value=!1,A.value=!0
    }
    oe(W,()=>{
      ve()
    }
    ),oe(A,e=>{
      if(ge(e),!e){
        le(()=>{
          B.value||($.value=!0)
        }
        );
        return
      }
      $.value=!1,b.value="submit",pe(),me(),Y(),P.value?.clearValidate()
    }
    );
    async function Ie(){
      if(await P.value?.validate().catch(()=>!1)){
        ne.value=!0;
        try{
          const e=U.value,a=import.meta.env.VITE_APP_VERSION,r=i.contactValue.trim();
          await Ue.submit({
            feedbackId:O.value,feedbackType:i.feedbackType,title:i.title.trim()||void 0,content:i.content.trim(),contactType:r?i.contactType:void 0,contactValue:r||void 0,captchaId:X.value?i.captchaId:void 0,captchaVerifyToken:X.value?i.captchaVerifyToken.trim():void 0,clientVersion:a,pagePath:S.fullPath||void 0
          }
          ),ke.success(l("portalFeedback.submitOk")),!v.value&&!e&&Re({
            id:Date.now(),tenantId:0,feedbackType:i.feedbackType,title:i.title.trim()||null,content:i.content.trim(),status:"pending",createdAt:new Date().toLocaleString()
          }
          ),O.value=void 0,b.value="mine",await Y()
        }
        catch(e){
          ke.error(Oe(e)?e.message:String(e)),X.value&&me()
        }
        finally{
          ne.value=!1
        }
        
      }
      
    }
    function Ne(e){
      switch(e){
        case"suggestion":return l("portalFeedback.typeSuggestion");
        case"bug":return l("portalFeedback.typeBug");
        case"content":return l("portalFeedback.typeContent");
        case"account":return l("portalFeedback.typeAccount");
        default:return l("portalFeedback.typeOther")
      }
      
    }
    function Fe(e){
      return l(e==="replied"?"portalFeedback.statusReplied":e==="closed"?"portalFeedback.statusClosed":"portalFeedback.statusPending")
    }
    function $e(e){
      return e==="replied"?"success":e==="closed"?"info":"warning"
    }
    function Se(){
      return`${La}${String(S.params.tenantCode||"").trim().toLowerCase()||"default"}`
    }
    function Q(){
      if(typeof localStorage>"u")return[];
      try{
        const e=localStorage.getItem(Se());
        if(!e)return[];
        const a=JSON.parse(e);
        return Array.isArray(a)?a:[]
      }
      catch{
        return[]
      }
      
    }
    function Re(e){
      if(typeof localStorage>"u")return;
      const a=Q();
      a.unshift(e);
      const r=a.slice(0,Ea);
      try{
        localStorage.setItem(Se(),JSON.stringify(r))
      }
      catch{
        
      }
      
    }
    function se(e){
      O.value=Number(e.id)||void 0,i.feedbackType=e.feedbackType||"other",i.title=e.title||"",i.content="",i.contactType="phone",i.contactValue="",b.value="submit",P.value?.clearValidate()
    }
    function He(e){
      return!(e.status==="closed"||e.status==="pending"&&Number(e.pendingAppendCount||0)>=3)
    }
    function Pe(e){
      return e.status==="pending"&&Number(e.pendingAppendCount||0)>=3
    }
    function Me(e){
      const a=String(e||"").trim().toLowerCase();
      if(!/^[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(a))return!1;
      const r=a.lastIndexOf("@"),f=r>-1?a.slice(r+1):"";
      return["qq.com","foxmail.com","163.com","126.com","yeah.net","gmail.com","outlook.com","hotmail.com","live.com","msn.com","icloud.com","me.com","sina.com","sina.cn","sohu.com","aliyun.com"].includes(f)
    }
    function ce(){
      pe(),P.value?.clearValidate()
    }
    function J(e){
      const a=String(e||"").trim();
      if(!a)return 0;
      const r=new Date(a.replace(/-/g,"/")).getTime();
      return Number.isNaN(r)?0:r
    }
    function _e(e){
      const a=v.value?l("portalFeedback.userSubmitActor"):l("portalFeedback.guestSubmitActor"),r=v.value?l("portalFeedback.userAppendActor"):l("portalFeedback.guestAppendActor"),f=String(e.content||"").split(/\n\n--- 用户补充（([^）]+)）---\n/g),y=[];
      if(f.length>0&&f[0]?.trim()){
        const s=he(e.createdAt);
        y.push({
          actor:a,time:s,content:f[0].trim(),sortKey:J(s)
        }
        )
      }
      for(let s=1;
      s+1<f.length;
      s+=2){
        const g=f[s],T=f[s+1];
        if(!String(T||"").trim())continue;
        const q=he(g);
        y.push({
          actor:r,time:q,content:String(T).trim(),sortKey:J(q)
        }
        )
      }
      const V=String(e.replyContent||"").trim();
      if(V){
        const s=V.split(/\n\n--- 运营回复（([^）]+)）---\n/g);
        if(s.length<=1){
          const g=he(e.repliedAt);
          y.push({
            actor:e.repliedByName||g("portalFeedback.handlerFallback"),time:g,content:V,sortKey:J(g)
          }
          )
        }
        else{
          if(s[0]?.trim()){
            const g=he(e.repliedAt);
            y.push({
              actor:e.repliedByName||g("portalFeedback.handlerFallback"),time:g,content:s[0].trim(),sortKey:J(g)
            }
            )
          }
          for(let g=1;
          g+1<s.length;
          g+=2){
            const T=String(s[g]||"").trim(),q=String(s[g+1]||"").trim();
            if(!q)continue;
            const Z=T.indexOf(" · "),R=Z>-1?T.slice(0,Z).trim():T,De=Z>-1?T.slice(Z+3).trim():"",Ce=he(R);
            y.push({
              actor:De||e.repliedByName||l("portalFeedback.handlerFallback"),time:Ce,content:q,sortKey:J(Ce)
            }
            )
          }
          
        }
        
      }
      return y.sort((s,g)=>s.sortKey-g.sortKey),y.map(({
        actor:s,time:g,content:T
      }
      )=>({
        actor:s,time:g,content:T
      }
      ))
    }
    function ge(e){
      if(typeof document>"u")return;
      const a=document.documentElement,r=document.body;
      !a||!r||(e?(a.style.overflow="hidden",r.style.overflow="hidden"):(a.style.overflow="",r.style.overflow=""))
    }
    return rt(()=>{
      window.addEventListener(Je,ae),ve()
    }
    ),Rt(()=>{
      ge(!1),te()
    }
    ),ot(()=>{
      window.removeEventListener(Je,ae)
    }
    ),(e,a)=>{
      const r=lt,f=It,y=Vt,V=wt,s=Et,g=Nt,T=Ft,q=Tt,Z=zt,R=xt,De=Lt,Ce=$t,ct=Ct,ut=ht,dt=Ht;
      return m(),x(Be,null,[o(V,{
        visible:$.value,placement:"left",width:220,trigger:"manual","popper-class":"field-settings-guide"
      }
      ,{
        reference:n(()=>[u("div",{
          class:C(["portal-floating-feedback-wrap",{
            "mobile-overlay-hidden":!w.value
          }
          ])
        }
        ,[o(f,{
          "is-dot":!B.value,type:"danger"
        }
        ,{
          default:n(()=>[u("button",{
            type:"button",class:"floating-backtop-btn portal-floating-feedback-btn",title:t(l)("nav.feedback"),"aria-label":t(l)("nav.feedback"),onClick:we
          }
          ,[o(r,null,{
            default:n(()=>[o(t(ft))]),_:1
          }
          )],8,da)]),_:1
        }
        ,8,["is-dot"])],2)]),default:n(()=>[u("div",pa,[u("div",ma,d(t(l)("portalFeedback.guideTitle")),1),u("div",va,d(t(l)("portalFeedback.guideDesc")),1),u("div",fa,[o(y,{
          link:"",type:"primary",size:"small",onClick:Te
        }
        ,{
          default:n(()=>[h(d(t(l)("portalFeedback.guideConfirm")),1)]),_:1
        }
        )])])]),_:1
      }
      ,8,["visible"]),o(ut,{
        modelValue:A.value,"onUpdate:modelValue":a[7]||(a[7]=_=>A.value=_),title:t(l)("portalFeedback.drawerTitle"),direction:"rtl",size:"min(460px, 94vw)","z-index":3200,"append-to-body":""
      }
      ,{
        default:n(()=>[o(ct,{
          modelValue:b.value,"onUpdate:modelValue":a[6]||(a[6]=_=>b.value=_),class:"portal-feedback-tabs"
        }
        ,{
          default:n(()=>[o(R,{
            name:"submit",label:t(l)("portalFeedback.submitTab")
          }
          ,{
            default:n(()=>[o(Z,{
              ref_key:"formRef",ref:P,model:i,rules:de.value,"label-position":"top",class:"portal-feedback-form",onSubmit:a[5]||(a[5]=vt(()=>{
                
              }
              ,["prevent"]))
            }
            ,{
              default:n(()=>[U.value?(m(),x("div",_a,[u("span",null,d(t(l)("portalFeedback.continueModeTip")),1),o(y,{
                link:"",type:"primary",onClick:ce
              }
              ,{
                default:n(()=>[h(d(t(l)("portalFeedback.switchToNew")),1)]),_:1
              }
              )])):H("",!0),o(T,{
                label:t(l)("portalFeedback.typeLabel"),prop:"feedbackType"
              }
              ,{
                default:n(()=>[o(g,{
                  modelValue:i.feedbackType,"onUpdate:modelValue":a[0]||(a[0]=_=>i.feedbackType=_),placeholder:t(l)("portalFeedback.ruleType"),style:{
                    width:"100%"
                  }
                  ,teleported:!1
                }
                ,{
                  default:n(()=>[o(s,{
                    value:"suggestion",label:t(l)("portalFeedback.typeSuggestion")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"bug",label:t(l)("portalFeedback.typeBug")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"content",label:t(l)("portalFeedback.typeContent")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"account",label:t(l)("portalFeedback.typeAccount")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"other",label:t(l)("portalFeedback.typeOther")
                  }
                  ,null,8,["label"])]),_:1
                }
                ,8,["modelValue","placeholder"])]),_:1
              }
              ,8,["label"]),o(T,{
                label:t(l)("portalFeedback.titleLabel"),prop:"title"
              }
              ,{
                default:n(()=>[o(q,{
                  modelValue:i.title,"onUpdate:modelValue":a[1]||(a[1]=_=>i.title=_),maxlength:"20","show-word-limit":"",placeholder:t(l)("portalFeedback.titlePlaceholder")
                }
                ,null,8,["modelValue","placeholder"])]),_:1
              }
              ,8,["label"]),o(T,{
                label:t(l)("portalFeedback.contentLabel"),prop:"content"
              }
              ,{
                default:n(()=>[o(q,{
                  modelValue:i.content,"onUpdate:modelValue":a[2]||(a[2]=_=>i.content=_),type:"textarea",rows:6,maxlength:"500","show-word-limit":"",placeholder:t(l)("portalFeedback.contentPlaceholder")
                }
                ,null,8,["modelValue","placeholder"])]),_:1
              }
              ,8,["label"]),U.value?H("",!0):(m(),N(T,{
                key:1,label:t(l)("portalFeedback.contactTypeLabel"),prop:"contactType",required:!v.value&&!U.value
              }
              ,{
                default:n(()=>[o(g,{
                  modelValue:i.contactType,"onUpdate:modelValue":a[3]||(a[3]=_=>i.contactType=_),style:{
                    width:"100%"
                  }
                  ,placeholder:t(l)("portalFeedback.ruleContactType"),teleported:!1
                }
                ,{
                  default:n(()=>[o(s,{
                    value:"phone",label:t(l)("portalFeedback.contactPhone")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"email",label:t(l)("portalFeedback.contactEmail")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"qq",label:t(l)("portalFeedback.contactQq")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"wechat",label:t(l)("portalFeedback.contactWechat")
                  }
                  ,null,8,["label"]),o(s,{
                    value:"other",label:t(l)("portalFeedback.contactOther")
                  }
                  ,null,8,["label"])]),_:1
                }
                ,8,["modelValue","placeholder"])]),_:1
              }
              ,8,["label","required"])),U.value?H("",!0):(m(),N(T,{
                key:2,label:t(l)("portalFeedback.contactValueLabel"),prop:"contactValue",required:!v.value&&!U.value
              }
              ,{
                default:n(()=>[o(q,{
                  modelValue:i.contactValue,"onUpdate:modelValue":a[4]||(a[4]=_=>i.contactValue=_),maxlength:"200",placeholder:t(l)("portalFeedback.contactValuePlaceholder")
                }
                ,null,8,["modelValue","placeholder"])]),_:1
              }
              ,8,["label","required"])),X.value?(m(),N(T,{
                key:3,label:t(l)("portalFeedback.captchaLabel"),prop:"captchaVerifyToken"
              }
              ,{
                default:n(()=>[o(la,{
                  "captcha-id":i.captchaId,"image-data":I.value,"drag-piece-image":z.value,"drag-track-width":K.value,"drag-track-height":ue.value,"drag-piece-width":j.value,"drag-piece-height":G.value,"drag-piece-y":re.value,loading:ee.value,"refresh-countdown":E.value,"tenant-code":W.value,onRefresh:me,onVerified:xe
                }
                ,null,8,["captcha-id","image-data","drag-piece-image","drag-track-width","drag-track-height","drag-piece-width","drag-piece-height","drag-piece-y","loading","refresh-countdown","tenant-code"])]),_:1
              }
              ,8,["label"])):H("",!0),u("div",ga,[o(y,{
                type:"primary",loading:ne.value,style:{
                  width:"100%"
                }
                ,onClick:Ie
              }
              ,{
                default:n(()=>[h(d(t(l)("portalFeedback.submit")),1)]),_:1
              }
              ,8,["loading"])])]),_:1
            }
            ,8,["model","rules"])]),_:1
          }
          ,8,["label"]),o(R,{
            name:"mine",label:t(l)("portalFeedback.myTab")
          }
          ,{
            default:n(()=>[yt((m(),x("div",ha,[v.value?H("",!0):(m(),x("div",ba,d(t(l)("portalFeedback.guestHistoryHint")),1)),L.value.length?H("",!0):(m(),N(De,{
              key:1,description:t(l)("portalFeedback.historyEmpty")
            }
            ,null,8,["description"])),(m(!0),x(Be,null,Ke(L.value,_=>(m(),x("div",{
              key:_.id,class:"portal-feedback-item"
            }
            ,[u("div",ka,[u("span",ya,d(Ne(_.feedbackType)),1),o(Ce,{
              size:"small",type:$e(_.status)
            }
            ,{
              default:n(()=>[h(d(Fe(_.status)),1)]),_:2
            }
            ,1032,["type"])]),_.title?(m(),x("div",Ta,d(_.title),1)):H("",!0),u("div",wa,[(m(!0),x(Be,null,Ke(_e(_),(Ae,pt)=>(m(),x("div",{
              key:`${_.id}-${pt}`,class:"portal-feedback-item__event"
            }
            ,[u("div",Fa,d(Ae.actor)+" · "+d(Ae.time),1),u("div",Sa,d(Ae.content),1)]))),128))]),u("div",Pa,[He(_)?(m(),N(y,{
              key:0,link:"",type:"primary",onClick:Ae=>se(_)
            }
            ,{
              default:n(()=>[h(d(t(l)("portalFeedback.continueAppend")),1)]),_:1
            }
            ,8,["onClick"])):H("",!0)]),Pe(_)?(m(),x("div",Ca,d(t(l)("portalFeedback.appendLimitHint")),1)):H("",!0)]))),128))])),[[dt,k.value]])]),_:1
          }
          ,8,["label"])]),_:1
        }
        ,8,["modelValue"])]),_:1
      }
      ,8,["modelValue","title"])],64)
    }
    
  }
  
}
),xa=Ve(Va,[["__scopeId","data-v-b2246d63"]]),Ia={
  class:"header-inner"
}
,Na=["src","alt"],$a={
  class:"logo-text"
}
,Ra={
  class:"header-actions"
}
,Ha={
  class:"portal-header-btn theme-trigger",role:"button",tabindex:"0"
}
,Ma={
  class:"theme-trigger-inner"
}
,Da=["aria-label"],Ba=["aria-label"],za={
  key:0,class:"portal-footer"
}
,Oa=["innerHTML"],Ua=["aria-label","title"],qa=160,qe=28,be=100,Ee=40,Ge=12,Ga=5e3,Wa=Le({
  __name:"PortalLayout",setup(M){
    const{
      t:c
    }
    =We(),v=st(),D=qt(),{
      portalPath:l,adminPath:S,tenantCode:P
    }
    =aa(),A=F(()=>(v.path.replace(/\/+$/,"")||"/")===(l("").replace(/\/+$/,"")||"/")),$=F(()=>v.name==="PortalArticleList"||v.name==="PortalArticleDetail"),B=F(()=>["PortalTeamDetail","PortalClubhouseShare","PortalStadiumDetail"].includes(String(v.name))),w=Jt(),b=p(!1),ne=p(null),ee=p(null);
    const{eligible:mtEligible,refresh:mtRefresh}=useMyTeamAccess();
    function X(){
      const e=getComputedStyle(document.documentElement).getPropertyValue("--header-height").trim(),a=Number.parseFloat(e);
      return Number.isFinite(a)&&a>0?a:60
    }
    let I=NaN,z=0,K=0;
    function ue(){
      const e=ee.value;
      if(!e)return X();
      const a=e.getBoundingClientRect().bottom;
      return Math.max(0,Math.ceil(a))
    }
    function j(){
      const e=ne.value;
      if(!e)return;
      const a=ue();
      a!==I&&(I=a,e.style.setProperty("--portal-sticky-top",`${a}px`))
    }
    function G(){
      z||(z=requestAnimationFrame(()=>{
        z=0,j()
      }
      ))
    }
    function re(){
      K&&(cancelAnimationFrame(K),K=0)
    }
    function E(){
      if(k.value!=="reveal")return;
      re();
      let e=28;
      const a=()=>{
        j(),e--,e>0?K=requestAnimationFrame(a):K=0
      };
      K=requestAnimationFrame(a)
    }
    function ie(e){
      k.value==="reveal"&&e.propertyName==="transform"&&(I=NaN,j())
    }
    const k=F(()=>Qt(w.portalHeaderMode)),L=p(!1);
    let O=0;
    const U=F(()=>k.value==="reveal"&&!b.value&&L.value),W=p(!1);
    let i=null;
    function de(){
      i&&(clearTimeout(i),i=null)
    }
    function pe(){
      k.value==="reveal"&&(W.value=!0,de(),i=setTimeout(()=>{
        i=null,W.value=!1,I=NaN,j(),E()
      }
      ,qa))
    }
    function te(e){
      k.value==="reveal"&&!b.value&&e.deltaY<0&&(L.value=!1),pe()
    }
    function ye(){
      k.value==="reveal"&&pe(),ce()
    }
    function xe(){
      if(k.value!=="reveal"){
        L.value=!1;
        return
      }
      if(b.value){
        L.value=!1,O=window.scrollY;
        return
      }
      const e=window.scrollY,a=e-O;
      if(O=e,e<18){
        L.value=!1;
        return
      }
      a>8?L.value=!0:a<-8&&(L.value=!1)
    }
    const me=F(()=>Zt(w.footerTextPortal)),Y=jt(),ve=F(()=>{
      const e={
        
      }
      ,a=w.portalHeaderBg?.trim(),r=w.portalHeaderText?.trim(),f=w.portalFooterBg?.trim(),y=w.portalFooterText?.trim();
      a&&(e["--portal-header-bg"]=a),r&&(e["--portal-header-text"]=r),f&&(e["--portal-footer-bg"]=f),y&&(e["--portal-footer-text"]=y);
      const V=w.portalLayoutWidthMode==="boxed",s=Math.max(320,Number(w.portalContentMaxWidth)||1440);
      return e["--content-max-width"]=V?`${s}px`:"none",e["--portal-backtop-right"]=`${qe}px`,e["--portal-backtop-bottom"]=`${be}px`,e["--portal-backtop-btn-size"]=`${Ee}px`,e["--floating-backtop-right"]=`${qe}px`,e["--floating-backtop-bottom"]=`${be}px`,e["--floating-backtop-btn-size"]=`${Ee}px`,e["--portal-float-stack-gap"]=`${Ge}px`,e["--portal-floating-feedback-bottom"]=`calc(${be}px + ${Ee}px + ${Ge}px + env(safe-area-inset-bottom, 0px))`,e["--portal-floating-above-feedback-bottom"]=`calc(${be}px + ${2*Ee}px + ${2*Ge}px + env(safe-area-inset-bottom, 0px))`,e
    }
    );
    ta("portal"),ea();
    const ae=p(!0),fe=p(!1);
    function Te(){
      if(typeof localStorage>"u")return!1;
      const e=String(P.value||"").trim().toLowerCase();
      return!e||ze(e)?!1:!!Ut(je(e))
    }
    const we=p(Te()),Ie=F(()=>fe.value?"click":"hover"),Ne=F(()=>Ot(String(P.value||""),D.user)),Fe=F(()=>we.value&&Ne.value),$e=F(()=>{
      const e=D.user?.avatar,a=typeof e=="string"?e.trim():"";
      return a?Yt(a)||Ze:Ze
    }
    ),Se=F(()=>(D.displayName||D.user?.username||"?").trim().slice(0,1)||"?");
    function Q(){
      we.value=Te()
    }
    function Re(){
      const e=String(P.value||"").trim(),a=e&&!ze(e)?je(e):Gt();
      D.clear(a),Q(),ke.success(c("nav.logoutSuccess"))
    }
    let se=null;
    function He(e){
      Y.setTheme(e),Y.apply()
    }
    function Pe(){
      se&&(clearTimeout(se),se=null)
    }
    function Me(){
      Pe(),se=setTimeout(()=>{
        ae.value=!1
      }
      ,Ga)
    }
    function ce(){
      ae.value=!0,Me()
    }
    function J(e){
      e.clientX>=window.innerWidth-120&&ce()
    }
    function _e(){
      fe.value=window.innerWidth<=768,ce(),G()
    }
    oe(()=>v.fullPath,()=>{
      Q(),I=NaN,le(()=>{
        G(),k.value==="reveal"&&E()
      }
      )
    }
    ),oe(k,e=>{
      re(),de(),W.value=!1,e!=="reveal"&&(L.value=!1),typeof window<"u"&&(O=window.scrollY),I=NaN,le(()=>{
        G(),e==="reveal"&&E()
      }
      )
    }
    ),oe(b,e=>{
      e&&(L.value=!1),le(()=>{
        G(),k.value==="reveal"&&E()
      }
      )
    }
    ),oe(U,()=>{
      le(()=>{
        G(),k.value==="reveal"&&E()
      }
      )
    }
    ),oe(()=>P.value,e=>{
      e&&!ze(e)&&w.fetchPortalSettings()
    }
    ,{
      immediate:!0
    }
    );
    oe(Fe,e=>{
      e&&mtRefresh()
    }
    ,{
      immediate:!0
    }
    );
    function ge(){
      b.value&&fe.value&&(b.value=!1),xe(),k.value==="reveal"&&W.value?(I=NaN,j()):G(),ce()
    }
    return rt(()=>{
      Q(),_e(),O=window.scrollY,window.addEventListener("resize",_e),window.addEventListener("scroll",ge,{
        passive:!0
      }
      ),window.addEventListener("wheel",te,{
        passive:!0
      }
      ),window.addEventListener("touchmove",ye,{
        passive:!0
      }
      ),window.addEventListener("mousemove",J,{
        passive:!0
      }
      ),window.addEventListener("storage",Q),le(()=>{
        I=NaN,j(),k.value==="reveal"&&E()
      }
      )
    }
    ),ot(()=>{
      Pe(),de(),re(),z&&(cancelAnimationFrame(z),z=0),window.removeEventListener("resize",_e),window.removeEventListener("scroll",ge),window.removeEventListener("wheel",te),window.removeEventListener("touchmove",ye),window.removeEventListener("mousemove",J),window.removeEventListener("storage",Q)
    }
    ),(e,a)=>{
      const r=Ye("router-link"),f=lt,y=it,V=nt,s=at,g=tt,T=Pt,q=Ye("router-view"),Z=At;
      return m(),x("div",{
        ref_key:"portalLayoutRef",ref:ne,class:"portal-layout",style:gt(ve.value)
      }
      ,[u("header",{
        ref_key:"portalHeaderRef",ref:ee,class:C(["portal-header",{
          "portal-header--natural":k.value==="natural","portal-header--reveal":k.value==="reveal","portal-header--reveal-hidden":U.value,"portal-header--reveal-instant":W.value
        }
        ]),onTransitionend:ie
      }
      ,[u("div",Ia,[o(r,{
        to:t(l)(""),class:"logo"
      }
      ,{
        default:n(()=>[t(w).logoUrl?(m(),x("img",{
          key:0,src:t(w).resolveAssetUrl(t(w).logoUrl),class:"logo-img",width:"140",height:"36",alt:t(w).siteName
        }
        ,null,8,Na)):H("",!0),u("span",$a,d(t(w).siteName),1)]),_:1
      }
      ,8,["to"]),u("nav",{
        class:C(["nav",{
          open:b.value
        }
        ])
      }
      ,[o(r,{
        to:t(l)("region"),"data-testid":"nav-region-entry",class:"nav-region-entry",onClick:R=>b.value=!1
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.regionSelect")),1)]),_:1
      }
      ,8,["to"]),o(r,{
        to:t(l)(""),"exact-active-class":"nav-active",class:C(["nav-link-home",{
          "nav-active":A.value
        }
        ]),onClick:a[0]||(a[0]=R=>b.value=!1)
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.home")),1)]),_:1
      }
      ,8,["to","class"]),o(r,{
        to:{
          path:t(l)("events"),query:t(et)()
        }
        ,"active-class":"nav-active",onClick:a[1]||(a[1]=R=>b.value=!1)
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.events")),1)]),_:1
      }
      ,8,["to"]),o(r,{
        to:t(l)("leagues"),"active-class":"nav-active",onClick:R=>b.value=!1
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.leagues")),1)]),_:1
      }
      ,8,["to"]),o(r,{
        to:t(l)("teams"),"active-class":"nav-active",onClick:a[2]||(a[2]=R=>b.value=!1)
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.teams")),1)]),_:1
      }
      ,8,["to"]),o(r,{
        to:{
          path:t(l)("stats"),query:t(et)()
        }
        ,"active-class":"nav-active",onClick:a[3]||(a[3]=R=>b.value=!1)
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.stats")),1)]),_:1
      }
      ,8,["to"]),o(r,{
        to:t(l)("article"),class:C({
          "nav-active":$.value
        }
        ),onClick:a[4]||(a[4]=R=>b.value=!1)
      }
      ,{
        default:n(()=>[h(d(t(c)("nav.news")),1)]),_:1
      }
      ,8,["to","class"]),Fe.value?(m(),N(r,{
        key:0,to:t(l)("me"),"active-class":"nav-active",onClick:R=>b.value=!1
      }
      ,{
        default:n(()=>[h(d(t(c)("portal.myTeam.nav.myClubhouse")),1)]),_:1
      }
      ,8,["to"])):H("",!0),Fe.value&&mtEligible.value?(m(),N(r,{
        key:1,to:t(l)("my-team"),"active-class":"nav-active",onClick:R=>b.value=!1
      }
      ,{
        default:n(()=>[h(d(t(c)("portal.myTeam.nav.myTeam")),1)]),_:1
      }
      ,8,["to"])):H("",!0)],2),u("div",Ra,[o(ua),o(g,{
        trigger:"click",class:"portal-theme-switch","popper-class":"portal-theme-dropdown-popper",onCommand:He
      }
      ,{
        dropdown:n(()=>[o(s,null,{
          default:n(()=>[o(V,{
            command:"light",class:C({
              active:t(Y).theme==="light"
            }
            )
          }
          ,{
            default:n(()=>[h(d(t(c)("nav.themeLight")),1)]),_:1
          }
          ,8,["class"]),o(V,{
            command:"dark",class:C({
              active:t(Y).theme==="dark"
            }
            )
          }
          ,{
            default:n(()=>[h(d(t(c)("nav.themeDark")),1)]),_:1
          }
          ,8,["class"]),o(V,{
            command:"auto",class:C({
              active:t(Y).theme==="auto"
            }
            )
          }
          ,{
            default:n(()=>[h(d(t(c)("nav.themeAuto")),1)]),_:1
          }
          ,8,["class"])]),_:1
        }
        )]),default:n(()=>[u("span",Ha,[o(y,{
          content:t(c)("nav.theme"),placement:"bottom"
        }
        ,{
          default:n(()=>[u("span",Ma,[o(f,null,{
            default:n(()=>[t(Y).theme==="auto"?(m(),N(t(mt),{
              key:0
            }
            )):t(Y).theme==="dark"?(m(),N(t(St),{
              key:1
            }
            )):(m(),N(t(Mt),{
              key:2
            }
            ))]),_:1
          }
          )])]),_:1
        }
        ,8,["content"])])]),_:1
      }
      ),Fe.value?(m(),N(g,{
        key:0,class:"portal-user-dropdown-wrap",trigger:Ie.value,"popper-class":"portal-user-dropdown-popper",teleported:""
      }
      ,{
        dropdown:n(()=>[o(s,null,{
          default:n(()=>[t(D).canEnterAdmin?(m(),N(V,{
            key:0
          }
          ,{
            default:n(()=>[o(r,{
              to:t(S)("/admin/dashboard"),class:"portal-dropdown-nav-link"
            }
            ,{
              default:n(()=>[h(d(t(c)("nav.adminDashboard")),1)]),_:1
            }
            ,8,["to"])]),_:1
          }
          )):H("",!0),o(V,{
            divided:t(D).canEnterAdmin
          }
          ,{
            default:n(()=>[o(r,{
              to:t(l)("me"),class:"portal-dropdown-nav-link"
            }
            ,{
              default:n(()=>[h(d(t(c)("portal.myTeam.nav.myClubhouse")),1)]),_:1
            }
            ,8,["to"])]),_:1
          }
          ,8,["divided"]),mtEligible.value?(m(),N(V,{
            key:0
          }
          ,{
            default:n(()=>[o(r,{
              to:t(l)("my-team"),class:"portal-dropdown-nav-link"
            }
            ,{
              default:n(()=>[h(d(t(c)("portal.myTeam.nav.myTeam")),1)]),_:1
            }
            ,8,["to"])]),_:1
          }
          )):H("",!0),o(V,null,{
            default:n(()=>[o(r,{
              to:{
                name:"PortalAccountProfile",params:{
                  tenantCode:t(P)
                }
                
              }
              ,class:"portal-dropdown-nav-link"
            }
            ,{
              default:n(()=>[h(d(t(c)("nav.accountProfile")),1)]),_:1
            }
            ,8,["to"])]),_:1
          }
          ),o(V,{
            divided:"",onClick:Re
          }
          ,{
            default:n(()=>[h(d(t(c)("nav.logout")),1)]),_:1
          }
          )]),_:1
        }
        )]),default:n(()=>[u("span",{
          class:"admin-entry user-menu-trigger",role:"button",tabindex:"0","aria-label":t(c)("nav.userMenu")
        }
        ,[o(T,{
          size:32,class:"header-avatar",src:$e.value
        }
        ,{
          default:n(()=>[h(d(Se.value),1)]),_:1
        }
        ,8,["src"])],8,Da)]),_:1
      }
      ,8,["trigger"])):(m(),N(r,{
        key:1,to:{
          name:"PortalAccountLogin",params:{
            tenantCode:t(P)
          }
          ,query:{
            redirect:t(v).fullPath
          }
          
        }
        ,class:"admin-entry",title:t(c)("nav.portalLoginEntry")
      }
      ,{
        default:n(()=>[o(T,{
          size:32,class:"header-avatar"
        }
        ,{
          default:n(()=>[o(f,null,{
            default:n(()=>[o(t(kt))]),_:1
          }
          )]),_:1
        }
        )]),_:1
      }
      ,8,["to","title"])),u("button",{
        type:"button",class:"menu-toggle","aria-label":t(c)("nav.expandMenu"),onClick:a[5]||(a[5]=R=>b.value=!b.value)
      }
      ,[o(f,null,{
        default:n(()=>[o(t(bt))]),_:1
      }
      )],8,Ba)])])],34),u("main",{
        class:C(["portal-main",{
          "portal-main--home":t(v).name==="PortalHome","portal-main--stats":t(v).name==="PortalStats","portal-main--flush-mobile":B.value,"portal-main--header-reveal-pad":k.value==="reveal"
        }
        ])
      }
      ,[o(q,null,{
        default:n(({
          Component:R
        }
        )=>[(m(),N(Dt(R),{
          key:e.$route.path
        }
        ))]),_:1
      }
      )],2),t(w).showFooterPortal&&me.value?(m(),x("footer",za,[u("div",{
        class:"footer-inner portal-footer__html",innerHTML:t(w).footerTextPortal
      }
      ,null,8,Oa)])):H("",!0),o(xa,{
        "has-portal-admin-session":Fe.value,"mobile-floating-visible":ae.value
      }
      ,null,8,["has-portal-admin-session","mobile-floating-visible"]),o(Z,{
        right:qe,bottom:be,class:C(["portal-backtop",{
          "mobile-overlay-hidden":!ae.value
        }
        ])
      }
      ,{
        default:n(()=>[u("div",{
          class:"floating-backtop-btn","aria-label":t(c)("common.backTop"),title:t(c)("common.backTop")
        }
        ,[o(f,null,{
          default:n(()=>[o(t(_t))]),_:1
        }
        )],8,Ua)]),_:1
      }
      ,8,["class"])],4)
    }
    
  }
  
}
),rl=Ve(Wa,[["__scopeId","data-v-a3817e2b"]])

export default rl;
