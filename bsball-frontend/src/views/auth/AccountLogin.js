// AccountLogin —— 行为保真移植自编译产物 AccountLogin-BqYJbWWE（recon-gen-b2.mjs 生成）
// 任务 #38（2026-12-11）：redirect 白名单由只认 /claim/ 放宽为 isSafeRedirect（仍排除 /admin）；
// goAfterLogin 语义不变：显式 redirect 优先（入口页登入会带 redirect 回本页），默认仍跳门户首页
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { withModifiers as de, createElementBlock as E, defineComponent as ze, createTextVNode as _, computed as W, toDisplayString as u, createElementVNode as C, unref as r, createBlock as S, ref as m, createVNode as l, openBlock as g, withCtx as i, onUnmounted as Be, Fragment as G, withKeys as pe, resolveComponent as Ue, watch as Ne, onMounted as Ye, reactive as he, createCommentVNode as Z } from 'vue';
import { HomeFilled as Ae, RefreshRight as X } from '@element-plus/icons-vue';
import { ElIcon as He, ElInput as $e, ElFormItem as We, ElMessage as O, ElTabs as Ge, ElButton as qe, ElTabPane as De, ElForm as Ke } from 'element-plus';
import { useI18n as Oe } from 'vue-i18n';
import { useRouter as Xe, useRoute as je } from 'vue-router';
import { resolveTenantCodeFromRoute as Je, isSafeRedirect } from '../../utils/tenantRoute';
import { useAuthStore as Qe } from '../../stores/auth';
import { setActiveTenant as ee } from '../../api/tokenStorage';
import { isAuthSessionError as Ze } from '../../api/request';
import { toBool as ea } from '../../utils/toBool';
import { normalizeCaptchaType as ae } from '../../utils/captchaType';
import { authApi as B } from '../../api/account';
import { exportSfc as aa } from '../../utils/exportSfc';
import { accountApi as me } from '../../api/account';
import WechatAuthEntry from '../../components/portal/WechatAuthEntry.vue';
import { useTenantRouter as ta } from '../../composables/useTenantRouter';
import ge from '../../components/portal/PortalDragCaptcha.js';
import '../../styles/legacy/auth-account-login.css';
var la={
  class:"portal-account-page"
}
,na={
  class:"account-box"
}
,ra={
  class:"title"
}
,ia={
  class:"captcha-img-row"
}
,oa=["src","alt","title"],ca={
  class:"captcha-click-area"
}
,sa=["src","alt"],ua={
  class:"captcha-click-hint"
}
,da={
  class:"captcha-img-row"
}
,pa=["src","alt","title"],ha={
  class:"captcha-click-area"
}
,ma=["src","alt"],ga={
  class:"captcha-click-hint"
}
,va={
  class:"sms-row"
}
,fa={
  key:0,class:"error-tip"
}
,Ca={
  class:"foot-link"
}
,ve=280,fe=96,ka=ze({
  __name:"AccountLogin",setup(ya){
    const{
      t
    }
    =Oe(),j=je(),te=Xe(),le=Qe(),{
      portalPath:Ce
    }
    =ta(),v=W(()=>Je(j)),ke=W(()=>`/${v.value}/account/register`),ye=W(()=>`/${v.value}/account/forgot-password`),ne=W(()=>{
      const r=typeof j.query.redirect=="string"?j.query.redirect:"";
      return isSafeRedirect(r)?r:""
    }
    ),J=m("password"),L=m(""),z=m(!1),U=m(!1),A=m(0);
    let T=null;
    const re=m(),ie=m(),d=he({
      username:"",password:"",captchaCode:"",captchaId:"",captchaVerifyToken:""
    }
    ),o=he({
      phone:"",smsCode:"",smsCaptchaCode:"",smsCaptchaId:"",smsCaptchaVerifyToken:""
    }
    ),h=m(!1),p=m("input"),k=m(""),q=m(""),s=m(!1),c=m(0);
    let P=null;
    const D=m(280),H=m(120),N=m(36),$=m(36),Y=m(0),M=m([]),_e=W(()=>{
      const a=M.value.length;
      return a<=0?t("adminLogin.captchaClickPromptFallback")||"请点击图中目标":`已点击 ${a} 处`
    }
    ),we=W(()=>{
      const a=F.value.length;
      return a<=0?t("adminLogin.captchaClickPromptFallback")||"请点击图中目标":`已点击 ${a} 处`
    }
    ),F=m([]),Le={
      username:[{
        required:!0,message:()=>t("adminLogin.ruleUsername"),trigger:"blur"
      }
      ],password:[{
        required:!0,message:()=>t("adminLogin.rulePassword"),trigger:"blur"
      }
      ],captchaCode:[{
        validator:(a,e,n)=>{
          if(!h.value||p.value!=="input")return n();
          if(!String(e||"").trim())return n(new Error(t("adminLogin.ruleCaptchaCode")||"请输入验证码"));
          n()
        }
        ,trigger:"blur"
      }
      ],captchaVerifyToken:[{
        validator:(a,e,n)=>{
          if(!h.value||p.value!=="click"&&p.value!=="drag")return n();
          if(!e)return n(new Error(t("adminLogin.ruleCaptchaGeneric")||"请完成验证码"));
          n()
        }
        ,trigger:"change"
      }
      ]
    }
    ,be={
      phone:[{
        required:!0,pattern:/^1[3-9]\d{9}$/,message:()=>t("accountRegister.phoneInvalid"),trigger:"blur"
      }
      ],smsCode:[{
        required:!0,message:()=>t("accountRegister.smsRequired"),trigger:"blur"
      }
      ],smsCaptchaCode:[{
        validator:(a,e,n)=>{
          if(!h.value||p.value!=="input")return n();
          if(!String(e||"").trim())return n(new Error(t("adminLogin.ruleCaptchaCode")||"请输入验证码"));
          n()
        }
        ,trigger:"blur"
      }
      ],smsCaptchaVerifyToken:[{
        validator:(a,e,n)=>{
          if(!h.value||p.value!=="click"&&p.value!=="drag")return n();
          if(!e)return n(new Error(t("adminLogin.ruleCaptchaGeneric")||"请完成验证码"));
          n()
        }
        ,trigger:"change"
      }
      ]
    };
    function R(){
      L.value=""
    }
    async function goAfterLogin(){
      if(ne.value){await te.push(ne.value);return}
      await te.push(`/${v.value}/`)
    }
    function Q(a){
      const e=a?.message?.trim()??"";
      return Ze(a)?t("adminLogin.errGeneric"):e.includes("用户名或密码错误")?t("adminLogin.errBadCredentials"):e.includes("验证码")||e.includes("短信")||e.toLowerCase().includes("captcha")?e||t("adminLogin.errCaptchaGeneric"):e.includes("403")||e.includes("没有权限")||e.includes("无权")?t("adminLogin.errForbidden"):e.includes("404")||e.includes("不存在")?t("adminLogin.errNotFound"):e.includes("fetch")||e.includes("NetworkError")||e.includes("Failed to fetch")||e.includes("网络")?t("adminLogin.errNetwork"):e||t("adminLogin.errGeneric")
    }
    Ne(J,a=>{
      R(),a==="sms"&&!o.smsCaptchaId&&h.value&&V()
    }
    );
    function Ie(a=60){
      A.value=a,T&&clearInterval(T),T=setInterval(()=>{
        A.value-=1,A.value<=0&&T&&(clearInterval(T),T=null)
      }
      ,1e3)
    }
    function oe(a=5){
      c.value=a,P&&clearInterval(P),P=setInterval(()=>{
        c.value-=1,c.value<=0&&P&&(clearInterval(P),P=null)
      }
      ,1e3)
    }
    async function Ve(){
      const a=v.value;
      ee(a);
      try{
        const e=await B.captchaOptions({
          tenantCode:a
        }
        );
        h.value=ea(e.data?.enabled);
        const n=typeof e.data?.type=="string"?e.data.type.trim().toLowerCase():"";
        n!=="random"&&(p.value=ae(n))
      }
      catch{
        h.value=!1
      }
      h.value&&await x()
    }
    async function x(){
      if(s.value||c.value>0)return;
      const a=v.value;
      ee(a),s.value=!0;
      try{
        const e=(await B.captchaImage({
          tenantCode:a
        }
        )).data;
        e?.type!=null&&String(e.type).trim()&&(p.value=ae(e.type)),k.value=e?.imageData||"",d.captchaId=e?.captchaId||"",d.captchaCode="",d.captchaVerifyToken="",M.value=[],q.value=e?.dragPieceImage||"",D.value=typeof e?.dragTrackWidth=="number"?e.dragTrackWidth:280,H.value=typeof e?.dragTrackHeight=="number"?e.dragTrackHeight:120,N.value=typeof e?.dragPieceWidth=="number"?e.dragPieceWidth:36,$.value=typeof e?.dragPieceHeight=="number"?e.dragPieceHeight:36;
        const n=H.value,b=$.value;
        Y.value=typeof e?.dragPieceY=="number"?e.dragPieceY:Math.max(0,Math.round((n-b)/2)),R(),oe()
      }
      catch(e){
        k.value="",d.captchaId="",h.value&&O.error(e?.message||t("adminLogin.captchaImageFailed"))
      }
      finally{
        s.value=!1
      }
      
    }
    function Te(a){
      d.captchaVerifyToken=a
    }
    function Pe(a){
      if(p.value!=="click"||!d.captchaId||s.value)return;
      const e=a.currentTarget;
      if(!e)return;
      R();
      const n=e.getBoundingClientRect(),b=ve/Math.max(1,n.width),I=fe/Math.max(1,n.height),y=Math.round((a.clientX-n.left)*b),f=Math.round((a.clientY-n.top)*I);
      M.value=[...M.value,{
        x:y,y:f
      }
      ],Re()
    }
    async function Re(){
      if(!(!d.captchaId||M.value.length===0))try{
        const a=await B.verifyClickCaptcha({
          captchaId:d.captchaId,clicks:[...M.value],tenantCode:v.value
        }
        );
        a.data?.ok?d.captchaVerifyToken=a.data.verifyToken||"ok":(M.value=[],L.value=t("adminLogin.errCaptchaGeneric")||"验证码校验未通过")
      }
      catch{
        L.value=t("adminLogin.errCaptchaGeneric")||"验证码校验失败"
      }
      
    }
    async function V(){
      if(s.value||c.value>0)return;
      const a=v.value;
      ee(a),s.value=!0;
      try{
        const e=(await B.captchaImage({
          tenantCode:a
        }
        )).data;
        e?.type!=null&&String(e.type).trim()&&(p.value=ae(e.type)),k.value=e?.imageData||"",o.smsCaptchaId=e?.captchaId||"",o.smsCaptchaCode="",o.smsCaptchaVerifyToken="",F.value=[],q.value=e?.dragPieceImage||"",D.value=typeof e?.dragTrackWidth=="number"?e.dragTrackWidth:280,H.value=typeof e?.dragTrackHeight=="number"?e.dragTrackHeight:120,N.value=typeof e?.dragPieceWidth=="number"?e.dragPieceWidth:36,$.value=typeof e?.dragPieceHeight=="number"?e.dragPieceHeight:36;
        const n=H.value,b=$.value;
        Y.value=typeof e?.dragPieceY=="number"?e.dragPieceY:Math.max(0,Math.round((n-b)/2)),R(),oe()
      }
      catch(e){
        k.value="",o.smsCaptchaId="",h.value&&O.error(e?.message||t("adminLogin.captchaImageFailed"))
      }
      finally{
        s.value=!1
      }
      
    }
    function xe(a){
      o.smsCaptchaVerifyToken=a
    }
    function Ee(a){
      if(p.value!=="click"||!o.smsCaptchaId||s.value)return;
      const e=a.currentTarget;
      if(!e)return;
      R();
      const n=e.getBoundingClientRect(),b=ve/Math.max(1,n.width),I=fe/Math.max(1,n.height),y=Math.round((a.clientX-n.left)*b),f=Math.round((a.clientY-n.top)*I);
      F.value=[...F.value,{
        x:y,y:f
      }
      ],Se()
    }
    async function Se(){
      if(!(!o.smsCaptchaId||F.value.length===0))try{
        const a=await B.verifyClickCaptcha({
          captchaId:o.smsCaptchaId,clicks:[...F.value],tenantCode:v.value
        }
        );
        a.data?.ok?o.smsCaptchaVerifyToken=a.data.verifyToken||"ok":(F.value=[],L.value=t("adminLogin.errCaptchaGeneric")||"验证码校验未通过")
      }
      catch{
        L.value=t("adminLogin.errCaptchaGeneric")||"验证码校验失败"
      }
      
    }
    async function Me(){
      if(!/^1[3-9]\d{9}$/.test(o.phone.trim())){
        O.warning(t("accountRegister.phoneInvalid"));
        return
      }
      if(h.value){
        if(!o.smsCaptchaId&&(await V(),!o.smsCaptchaId))return;
        if(p.value==="input"&&!o.smsCaptchaCode.trim()){
          L.value=t("adminLogin.ruleCaptchaCode")||"请输入验证码";
          return
        }
        if((p.value==="click"||p.value==="drag")&&!o.smsCaptchaVerifyToken){
          L.value=t("adminLogin.ruleCaptchaGeneric")||"请完成验证码";
          return
        }
        
      }
      U.value=!0,R();
      try{
        const a={
          phone:o.phone.trim(),scene:"login",tenantCode:v.value
        };
        h.value&&o.smsCaptchaId&&(a.captchaId=o.smsCaptchaId,p.value==="input"&&(a.captchaCode=o.smsCaptchaCode.trim()),o.smsCaptchaVerifyToken&&(a.captchaVerifyToken=o.smsCaptchaVerifyToken)),await me.sendSms(a),O.success(t("accountRegister.smsSent")),Ie()
      }
      catch(a){
        const e=Q(a);
        (e.includes("验证码")||e.toLowerCase().includes("captcha"))&&h.value&&V(),L.value=e
      }
      finally{
        U.value=!1
      }
      
    }
    async function K(){
      if(await re.value?.validate().catch(()=>!1)){
        z.value=!0,R();
        try{
          const a={
            username:d.username.trim(),password:d.password,tenantCode:v.value
          };
          h.value&&d.captchaId&&(a.captchaId=d.captchaId,p.value==="input"&&(a.captchaCode=d.captchaCode.trim()),d.captchaVerifyToken&&(a.captchaVerifyToken=d.captchaVerifyToken));
          const e=await B.login(a);
          le.completeLogin(v.value,e.data.token,e.data.user),await goAfterLogin()
        }
        catch(a){
          const e=Q(a);
          (e.includes("验证码")||e.toLowerCase().includes("captcha"))&&h.value&&x(),L.value=e
        }
        finally{
          z.value=!1
        }
        
      }
      
    }
    async function ce(){
      if(await ie.value?.validate().catch(()=>!1)){
        z.value=!0,R();
        try{
          const a=await me.loginByPhone({
            phone:o.phone.trim(),smsCode:o.smsCode.trim(),tenantCode:v.value
          }
          );
          le.completeLogin(v.value,a.data.token,a.data.user),await goAfterLogin()
        }
        catch(a){
          L.value=Q(a)
        }
        finally{
          z.value=!1
        }
        
      }
      
    }
    return Ye(()=>{
      Ve()
    }
    ),Be(()=>{
      T&&clearInterval(T),P&&clearInterval(P)
    }
    ),(a,e)=>{
      const n=He,b=Ue("router-link"),I=$e,y=We,f=qe,se=Ke,ue=De,Fe=Ge;
      return g(),E("div",la,[C("div",na,[l(b,{
        to:r(Ce)(""),class:"home-link",title:r(t)("adminLogin.backHome")
      }
      ,{
        default:i(()=>[l(n,null,{
          default:i(()=>[l(r(Ae))]),_:1
        }
        )]),_:1
      }
      ,8,["to","title"]),C("h1",ra,u(r(t)("accountLogin.title")),1),l(Fe,{
        modelValue:J.value,"onUpdate:modelValue":e[6]||(e[6]=w=>J.value=w)
      }
      ,{
        default:i(()=>[l(ue,{
          label:r(t)("accountLogin.tabPassword"),name:"password"
        }
        ,{
          default:i(()=>[l(se,{
            ref_key:"pwdFormRef",ref:re,model:d,rules:Le,"label-width":"0",onSubmit:de(K,["prevent"])
          }
          ,{
            default:i(()=>[l(y,{
              prop:"username"
            }
            ,{
              default:i(()=>[l(I,{
                modelValue:d.username,"onUpdate:modelValue":e[0]||(e[0]=w=>d.username=w),placeholder:r(t)("accountLogin.identifierPlaceholder"),size:"large"
              }
              ,null,8,["modelValue","placeholder"])]),_:1
            }
            ),l(y,{
              prop:"password"
            }
            ,{
              default:i(()=>[l(I,{
                modelValue:d.password,"onUpdate:modelValue":e[1]||(e[1]=w=>d.password=w),type:"password","show-password":"",placeholder:r(t)("adminLogin.passwordPlaceholder"),size:"large",onKeyup:pe(K,["enter"])
              }
              ,null,8,["modelValue","placeholder"])]),_:1
            }
            ),h.value&&p.value==="input"?(g(),E(G,{
              key:0
            }
            ,[l(y,{
              prop:"captchaCode"
            }
            ,{
              default:i(()=>[l(I,{
                modelValue:d.captchaCode,"onUpdate:modelValue":e[2]||(e[2]=w=>d.captchaCode=w),placeholder:r(t)("adminLogin.captchaPlaceholder"),size:"large",maxlength:"5",onKeyup:pe(K,["enter"])
              }
              ,null,8,["modelValue","placeholder"])]),_:1
            }
            ),C("div",ia,[k.value?(g(),E(G,{
              key:0
            }
            ,[C("img",{
              class:"captcha-img",src:k.value,alt:r(t)("adminLogin.captchaAlt"),title:r(t)("adminLogin.captchaTitleInput"),onClick:x
            }
            ,null,8,oa),l(f,{
              class:"captcha-refresh-btn",text:"",type:"primary",size:"small",loading:s.value,disabled:s.value||c.value>0,onClick:x
            }
            ,{
              default:i(()=>[l(n,null,{
                default:i(()=>[l(r(X))]),_:1
              }
              ),_(" "+u(r(t)("adminLogin.refreshCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
            }
            ,8,["loading","disabled"])],64)):(g(),S(f,{
              key:1,loading:s.value,disabled:s.value||c.value>0,onClick:x
            }
            ,{
              default:i(()=>[_(u(r(t)("adminLogin.getCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
            }
            ,8,["loading","disabled"]))])],64)):h.value&&p.value==="drag"?(g(),S(y,{
              key:1,prop:"captchaVerifyToken"
            }
            ,{
              default:i(()=>[l(ge,{
                "captcha-id":d.captchaId,"image-data":k.value,"drag-piece-image":q.value,"drag-track-width":D.value,"drag-track-height":H.value,"drag-piece-width":N.value,"drag-piece-height":$.value,"drag-piece-y":Y.value,loading:s.value,"refresh-countdown":c.value,"tenant-code":v.value,onRefresh:x,onVerified:Te
              }
              ,null,8,["captcha-id","image-data","drag-piece-image","drag-track-width","drag-track-height","drag-piece-width","drag-piece-height","drag-piece-y","loading","refresh-countdown","tenant-code"])]),_:1
            }
            )):h.value&&p.value==="click"?(g(),S(y,{
              key:2,prop:"captchaVerifyToken"
            }
            ,{
              default:i(()=>[C("div",ca,[k.value?(g(),E(G,{
                key:0
              }
              ,[C("img",{
                class:"captcha-img captcha-img--click",src:k.value,alt:r(t)("adminLogin.captchaAlt"),onClick:Pe
              }
              ,null,8,sa),C("p",ua,u(_e.value),1),l(f,{
                class:"captcha-refresh-btn",text:"",type:"primary",size:"small",loading:s.value,disabled:s.value||c.value>0,onClick:x
              }
              ,{
                default:i(()=>[l(n,null,{
                  default:i(()=>[l(r(X))]),_:1
                }
                ),_(" "+u(r(t)("adminLogin.refreshCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
              }
              ,8,["loading","disabled"])],64)):(g(),S(f,{
                key:1,loading:s.value,disabled:s.value||c.value>0,onClick:x
              }
              ,{
                default:i(()=>[_(u(r(t)("adminLogin.getCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
              }
              ,8,["loading","disabled"]))])]),_:1
            }
            )):Z("",!0),l(f,{
              type:"primary",size:"large",class:"submit-btn",loading:z.value,onClick:K
            }
            ,{
              default:i(()=>[_(u(r(t)("accountLogin.submit")),1)]),_:1
            }
            ,8,["loading"])]),_:1
          }
          ,8,["model"])]),_:1
        }
        ,8,["label"]),l(ue,{
          label:r(t)("accountLogin.tabSms"),name:"sms"
        }
        ,{
          default:i(()=>[l(se,{
            ref_key:"smsFormRef",ref:ie,model:o,rules:be,"label-width":"0",onSubmit:de(ce,["prevent"])
          }
          ,{
            default:i(()=>[l(y,{
              prop:"phone"
            }
            ,{
              default:i(()=>[l(I,{
                modelValue:o.phone,"onUpdate:modelValue":e[3]||(e[3]=w=>o.phone=w),placeholder:r(t)("accountRegister.phonePlaceholder"),size:"large",maxlength:"11"
              }
              ,null,8,["modelValue","placeholder"])]),_:1
            }
            ),h.value&&p.value==="input"?(g(),E(G,{
              key:0
            }
            ,[l(y,{
              prop:"smsCaptchaCode"
            }
            ,{
              default:i(()=>[l(I,{
                modelValue:o.smsCaptchaCode,"onUpdate:modelValue":e[4]||(e[4]=w=>o.smsCaptchaCode=w),placeholder:r(t)("adminLogin.captchaPlaceholder"),size:"large",maxlength:"5"
              }
              ,null,8,["modelValue","placeholder"])]),_:1
            }
            ),C("div",da,[k.value?(g(),E(G,{
              key:0
            }
            ,[C("img",{
              class:"captcha-img",src:k.value,alt:r(t)("adminLogin.captchaAlt"),title:r(t)("adminLogin.captchaTitleInput"),onClick:V
            }
            ,null,8,pa),l(f,{
              class:"captcha-refresh-btn",text:"",type:"primary",size:"small",loading:s.value,disabled:s.value||c.value>0,onClick:V
            }
            ,{
              default:i(()=>[l(n,null,{
                default:i(()=>[l(r(X))]),_:1
              }
              ),_(" "+u(r(t)("adminLogin.refreshCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
            }
            ,8,["loading","disabled"])],64)):(g(),S(f,{
              key:1,loading:s.value,disabled:s.value||c.value>0,onClick:V
            }
            ,{
              default:i(()=>[_(u(r(t)("adminLogin.getCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
            }
            ,8,["loading","disabled"]))])],64)):h.value&&p.value==="drag"?(g(),S(y,{
              key:1,prop:"smsCaptchaVerifyToken"
            }
            ,{
              default:i(()=>[l(ge,{
                "captcha-id":o.smsCaptchaId,"image-data":k.value,"drag-piece-image":q.value,"drag-track-width":D.value,"drag-track-height":H.value,"drag-piece-width":N.value,"drag-piece-height":$.value,"drag-piece-y":Y.value,loading:s.value,"refresh-countdown":c.value,"tenant-code":v.value,onRefresh:V,onVerified:xe
              }
              ,null,8,["captcha-id","image-data","drag-piece-image","drag-track-width","drag-track-height","drag-piece-width","drag-piece-height","drag-piece-y","loading","refresh-countdown","tenant-code"])]),_:1
            }
            )):h.value&&p.value==="click"?(g(),S(y,{
              key:2,prop:"smsCaptchaVerifyToken"
            }
            ,{
              default:i(()=>[C("div",ha,[k.value?(g(),E(G,{
                key:0
              }
              ,[C("img",{
                class:"captcha-img captcha-img--click",src:k.value,alt:r(t)("adminLogin.captchaAlt"),onClick:Ee
              }
              ,null,8,ma),C("p",ga,u(we.value),1),l(f,{
                class:"captcha-refresh-btn",text:"",type:"primary",size:"small",loading:s.value,disabled:s.value||c.value>0,onClick:V
              }
              ,{
                default:i(()=>[l(n,null,{
                  default:i(()=>[l(r(X))]),_:1
                }
                ),_(" "+u(r(t)("adminLogin.refreshCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
              }
              ,8,["loading","disabled"])],64)):(g(),S(f,{
                key:1,loading:s.value,disabled:s.value||c.value>0,onClick:V
              }
              ,{
                default:i(()=>[_(u(r(t)("adminLogin.getCaptcha"))+u(c.value>0?` (${c.value}s)`:""),1)]),_:1
              }
              ,8,["loading","disabled"]))])]),_:1
            }
            )):Z("",!0),l(y,{
              prop:"smsCode"
            }
            ,{
              default:i(()=>[C("div",va,[l(I,{
                modelValue:o.smsCode,"onUpdate:modelValue":e[5]||(e[5]=w=>o.smsCode=w),placeholder:r(t)("accountRegister.smsPlaceholder"),size:"large",maxlength:"8"
              }
              ,null,8,["modelValue","placeholder"]),l(f,{
                size:"large",disabled:A.value>0||U.value,loading:U.value,onClick:Me
              }
              ,{
                default:i(()=>[_(u(A.value>0?r(t)("accountRegister.resendIn",{
                  n:A.value
                }
                ):r(t)("accountRegister.sendSms")),1)]),_:1
              }
              ,8,["disabled","loading"])])]),_:1
            }
            ),l(f,{
              type:"primary",size:"large",class:"submit-btn",loading:z.value,onClick:ce
            }
            ,{
              default:i(()=>[_(u(r(t)("accountLogin.submit")),1)]),_:1
            }
            ,8,["loading"])]),_:1
          }
          ,8,["model"])]),_:1
        }
        ,8,["label"])]),_:1
      }
      ,8,["modelValue"]),L.value?(g(),E("p",fa,u(L.value),1)):Z("",!0),l(WechatAuthEntry,{mode:"login"}),C("p",Ca,[_(u(r(t)("accountLogin.noAccount"))+" ",1),l(b,{
        to:ke.value
      }
      ,{
        default:i(()=>[_(u(r(t)("accountRegister.title")),1)]),_:1
      }
      ,8,["to"]),e[7]||(e[7]=C("span",{
        class:"foot-sep"
      }
      ,"·",-1)),l(b,{
        to:ye.value
      }
      ,{
        default:i(()=>[_(u(r(t)("forgotPassword.title")),1)]),_:1
      }
      ,8,["to"])])])])
    }
    
  }
  
}
),Sa=aa(ka,[["__scopeId","data-v-b7712712"]]);

export default Sa;
