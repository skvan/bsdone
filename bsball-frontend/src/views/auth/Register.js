// Register —— 行为保真移植自编译产物 Register-D7rphFxi（recon-gen-b2.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { withModifiers as D, createElementBlock as L, defineComponent as ye, createTextVNode as k, computed as T, toDisplayString as i, createElementVNode as h, unref as o, createBlock as z, ref as s, createVNode as r, openBlock as m, withCtx as c, onUnmounted as Ve, Fragment as Q, resolveComponent as Re, onMounted as Pe, reactive as xe, createCommentVNode as Ee } from 'vue';
import { HomeFilled as ke, RefreshRight as J, Iphone as Te } from '@element-plus/icons-vue';
import { ElIcon as Ce, ElInput as we, ElFormItem as be, ElMessage as P, ElCheckbox as Ie, ElButton as Le, ElForm as Se } from 'element-plus';
import { useI18n as ze } from 'vue-i18n';
import { useRouter as He, useRoute as Me } from 'vue-router';
import { resolveTenantCodeFromRoute as $e } from '../../utils/tenantRoute';
import { useAuthStore as Ae } from '../../stores/auth';
import { setActiveTenant as Z } from '../../api/tokenStorage';
import { toBool as De } from '../../utils/toBool';
import { normalizeCaptchaType as ee } from '../../utils/captchaType';
import { authApi as W } from '../../api/account';
import { exportSfc as We } from '../../utils/exportSfc';
import { accountApi as F } from '../../api/account';
import WechatAuthEntry from '../../components/portal/WechatAuthEntry.vue';
import { useTenantRouter as Fe } from '../../composables/useTenantRouter';
import Ue from '../../components/portal/PortalDragCaptcha.js';
import '../../styles/legacy/auth-register.css';
var qe={
  class:"portal-account-page"
}
,Be={
  class:"account-box"
}
,Ne={
  class:"title"
}
,Ge={
  class:"captcha-input-row"
}
,Oe=["src","alt","title"],Ye={
  class:"captcha-click-area"
}
,Ke=["src","alt"],je={
  class:"captcha-click-hint"
}
,Xe={
  class:"sms-row"
}
,Je={
  class:"legal-accept-row"
}
,Qe={
  class:"legal-accept-text"
}
,Ze=["href"],ea={
  key:1,class:"legal-plain"
}
,aa=["href"],ta={
  key:3,class:"legal-plain"
}
,la={
  class:"foot-link"
}
,ra=280,na=96,oa=ye({
  __name:"Register",setup(ca){
    const{
      t:l
    }
    =ze(),ae=Me(),te=He(),le=Ae(),{
      portalPath:re
    }
    =Fe(),_=T(()=>$e(ae)),ne=T(()=>`/${_.value}/account/login`),U=s(),M=s(!1),H=s(!1),x=s(0);
    let C=null;
    const S=s(null),q=T(()=>S.value?.termsOfService?.title||l("accountRegister.termsFallback")),B=T(()=>S.value?.privacyPolicy?.title||l("accountRegister.privacyFallback")),N=T(()=>X(S.value?.termsOfService?.id)),G=T(()=>X(S.value?.privacyPolicy?.id)),t=xe({
      phone:"",smsCode:"",username:"",password:"",acceptLegal:!1,captchaCode:"",captchaId:"",captchaVerifyToken:""
    }
    ),g=s(!1),d=s("input"),I=s(""),O=s(""),p=s(!1),u=s(0);
    let w=null;
    const Y=s(280),$=s(120),K=s(36),A=s(36),j=s(0),V=s([]),oe=T(()=>{
      const a=V.value.length;
      return a<=0?l("adminLogin.captchaClickPromptFallback")||"请点击图中目标":`已点击 ${a} 处`
    }
    ),ce={
      phone:[{
        required:!0,pattern:/^1[3-9]\d{9}$/,message:()=>l("accountRegister.phoneInvalid"),trigger:"blur"
      }
      ],smsCode:[{
        required:!0,message:()=>l("accountRegister.smsRequired"),trigger:"blur"
      }
      ],username:[{
        required:!0,pattern:/^(?=.*[a-z])[a-z0-9]{4,16}$/,message:()=>l("accountRegister.usernameInvalid"),trigger:"blur"
      }
      ],password:[{
        required:!0,min:6,message:()=>l("accountRegister.passwordInvalid"),trigger:"blur"
      }
      ],acceptLegal:[{
        validator:(a,e,n)=>e?n():n(new Error(l("accountRegister.mustAcceptLegal"))),trigger:"change"
      }
      ],captchaCode:[{
        validator:(a,e,n)=>{
          if(!g.value||d.value!=="input")return n();
          if(!String(e||"").trim())return n(new Error(l("adminLogin.ruleCaptchaCode")||"请输入验证码"));
          n()
        }
        ,trigger:"blur"
      }
      ],captchaVerifyToken:[{
        validator:(a,e,n)=>{
          if(!g.value||d.value!=="click"&&d.value!=="drag")return n();
          if(!e)return n(new Error(l("adminLogin.ruleCaptchaGeneric")||"请完成验证码"));
          n()
        }
        ,trigger:"change"
      }
      ]
    };
    function X(a){
      if(!(a==null||!Number.isFinite(Number(a))))return`${"/bs-ball/".replace(/\/+$/,"")}/docs/${a}`
    }
    async function ie(){
      try{
        S.value=(await F.legalDocs()).data??null
      }
      catch{
        S.value=null
      }
      
    }
    function se(a=60){
      x.value=a,C&&clearInterval(C),C=setInterval(()=>{
        x.value-=1,x.value<=0&&C&&(clearInterval(C),C=null)
      }
      ,1e3)
    }
    function ue(a=5){
      u.value=a,w&&clearInterval(w),w=setInterval(()=>{
        u.value-=1,u.value<=0&&w&&(clearInterval(w),w=null)
      }
      ,1e3)
    }
    async function de(){
      const a=_.value;
      Z(a);
      try{
        const e=await W.captchaOptions({
          tenantCode:a
        }
        );
        g.value=De(e.data?.enabled);
        const n=typeof e.data?.type=="string"?e.data.type.trim().toLowerCase():"";
        n!=="random"&&(d.value=ee(n))
      }
      catch{
        g.value=!1
      }
      g.value&&await y()
    }
    async function y(){
      if(p.value||u.value>0)return;
      const a=_.value;
      Z(a),p.value=!0;
      try{
        const e=(await W.captchaImage({
          tenantCode:a
        }
        )).data;
        e?.type!=null&&String(e.type).trim()&&(d.value=ee(e.type)),I.value=e?.imageData||"",t.captchaId=e?.captchaId||"",t.captchaCode="",t.captchaVerifyToken="",V.value=[],O.value=e?.dragPieceImage||"",Y.value=typeof e?.dragTrackWidth=="number"?e.dragTrackWidth:280,$.value=typeof e?.dragTrackHeight=="number"?e.dragTrackHeight:120,K.value=typeof e?.dragPieceWidth=="number"?e.dragPieceWidth:36,A.value=typeof e?.dragPieceHeight=="number"?e.dragPieceHeight:36;
        const n=$.value,E=A.value;
        j.value=typeof e?.dragPieceY=="number"?e.dragPieceY:Math.max(0,Math.round((n-E)/2)),ue()
      }
      catch(e){
        I.value="",t.captchaId="",g.value&&P.error(e?.message||l("adminLogin.captchaImageFailed"))
      }
      finally{
        p.value=!1
      }
      
    }
    function pe(a){
      t.captchaVerifyToken=a
    }
    function ge(a){
      if(d.value!=="click"||!t.captchaId||p.value)return;
      const e=a.currentTarget;
      if(!e)return;
      const n=e.getBoundingClientRect(),E=ra/Math.max(1,n.width),R=na/Math.max(1,n.height),f=Math.round((a.clientX-n.left)*E),b=Math.round((a.clientY-n.top)*R);
      V.value=[...V.value,{
        x:f,y:b
      }
      ],me()
    }
    async function me(){
      if(!(!t.captchaId||V.value.length===0))try{
        const a=await W.verifyClickCaptcha({
          captchaId:t.captchaId,clicks:[...V.value],tenantCode:_.value
        }
        );
        a.data?.ok?t.captchaVerifyToken=a.data.verifyToken||"ok":V.value=[]
      }
      catch{
        
      }
      
    }
    async function ve(){
      if(!/^1[3-9]\d{9}$/.test(t.phone.trim())){
        P.warning(l("accountRegister.phoneInvalid"));
        return
      }
      if(g.value){
        if(!t.captchaId&&(await y(),!t.captchaId))return;
        if(d.value==="input"&&!t.captchaCode.trim()){
          P.warning(l("adminLogin.ruleCaptchaCode")||"请输入验证码");
          return
        }
        if((d.value==="click"||d.value==="drag")&&!t.captchaVerifyToken){
          P.warning(l("adminLogin.ruleCaptchaGeneric")||"请完成验证码");
          return
        }
        
      }
      H.value=!0;
      try{
        const a={
          phone:t.phone.trim(),scene:"register",tenantCode:_.value
        };
        g.value&&t.captchaId&&(a.captchaId=t.captchaId,d.value==="input"&&(a.captchaCode=t.captchaCode.trim()),t.captchaVerifyToken&&(a.captchaVerifyToken=t.captchaVerifyToken)),await F.sendSms(a),P.success(l("accountRegister.smsSent")),se()
      }
      catch(a){
        const e=a?.message||"";
        (e.includes("验证码")||e.toLowerCase().includes("captcha"))&&g.value&&y(),P.error(e||l("adminLogin.errGeneric"))
      }
      finally{
        H.value=!1
      }
      
    }
    async function he(){
      if(await U.value?.validate().catch(()=>!1)){
        M.value=!0;
        try{
          const a=await F.register({
            phone:t.phone.trim(),smsCode:t.smsCode.trim(),username:t.username.trim(),password:t.password,acceptTerms:!0,acceptPrivacy:!0,tenantCode:_.value
          }
          );
          le.completeLogin(_.value,a.data.token,a.data.user),P.success(l("accountRegister.success")),await te.push(`/${_.value}/`)
        }
        finally{
          M.value=!1
        }
        
      }
      
    }
    return Pe(()=>{
      ie(),de()
    }
    ),Ve(()=>{
      C&&clearInterval(C),w&&clearInterval(w)
    }
    ),(a,e)=>{
      const n=Ce,E=Re("router-link"),R=we,f=be,b=Le,fe=Ie,_e=Se;
      return m(),L("div",qe,[h("div",Be,[r(E,{
        to:o(re)(""),class:"home-link",title:o(l)("adminLogin.backHome")
      }
      ,{
        default:c(()=>[r(n,null,{
          default:c(()=>[r(o(ke))]),_:1
        }
        )]),_:1
      }
      ,8,["to","title"]),h("h1",Ne,i(o(l)("accountRegister.title")),1),r(_e,{
        ref_key:"formRef",ref:U,model:t,rules:ce,"label-width":"0",onSubmit:D(he,["prevent"])
      }
      ,{
        default:c(()=>[r(f,{
          prop:"phone"
        }
        ,{
          default:c(()=>[r(R,{
            modelValue:t.phone,"onUpdate:modelValue":e[0]||(e[0]=v=>t.phone=v),placeholder:o(l)("accountRegister.phonePlaceholder"),size:"large",maxlength:"11"
          }
          ,{
            prefix:c(()=>[r(n,null,{
              default:c(()=>[r(o(Te))]),_:1
            }
            )]),_:1
          }
          ,8,["modelValue","placeholder"])]),_:1
        }
        ),g.value&&d.value==="input"?(m(),z(f,{
          key:0,prop:"captchaCode"
        }
        ,{
          default:c(()=>[h("div",Ge,[r(R,{
            modelValue:t.captchaCode,"onUpdate:modelValue":e[1]||(e[1]=v=>t.captchaCode=v),placeholder:o(l)("adminLogin.captchaPlaceholder"),size:"large",maxlength:"5"
          }
          ,null,8,["modelValue","placeholder"]),I.value?(m(),L(Q,{
            key:0
          }
          ,[h("img",{
            class:"captcha-img-inline",src:I.value,alt:o(l)("adminLogin.captchaAlt"),title:o(l)("adminLogin.captchaTitleInput"),onClick:y
          }
          ,null,8,Oe),r(b,{
            class:"captcha-refresh-btn",text:"",type:"primary",size:"small",loading:p.value,disabled:p.value||u.value>0,onClick:y
          }
          ,{
            default:c(()=>[r(n,null,{
              default:c(()=>[r(o(J))]),_:1
            }
            )]),_:1
          }
          ,8,["loading","disabled"])],64)):(m(),z(b,{
            key:1,size:"small",loading:p.value,disabled:p.value||u.value>0,onClick:y
          }
          ,{
            default:c(()=>[k(i(o(l)("adminLogin.getCaptcha"))+i(u.value>0?` (${u.value}s)`:""),1)]),_:1
          }
          ,8,["loading","disabled"]))])]),_:1
        }
        )):g.value&&d.value==="drag"?(m(),z(f,{
          key:1,prop:"captchaVerifyToken"
        }
        ,{
          default:c(()=>[r(Ue,{
            "captcha-id":t.captchaId,"image-data":I.value,"drag-piece-image":O.value,"drag-track-width":Y.value,"drag-track-height":$.value,"drag-piece-width":K.value,"drag-piece-height":A.value,"drag-piece-y":j.value,loading:p.value,"refresh-countdown":u.value,"tenant-code":_.value,onRefresh:y,onVerified:pe
          }
          ,null,8,["captcha-id","image-data","drag-piece-image","drag-track-width","drag-track-height","drag-piece-width","drag-piece-height","drag-piece-y","loading","refresh-countdown","tenant-code"])]),_:1
        }
        )):g.value&&d.value==="click"?(m(),z(f,{
          key:2,prop:"captchaVerifyToken"
        }
        ,{
          default:c(()=>[h("div",Ye,[I.value?(m(),L(Q,{
            key:0
          }
          ,[h("img",{
            class:"captcha-img--click",src:I.value,alt:o(l)("adminLogin.captchaAlt"),onClick:ge
          }
          ,null,8,Ke),h("p",je,i(oe.value),1),r(b,{
            class:"captcha-refresh-btn",text:"",type:"primary",size:"small",loading:p.value,disabled:p.value||u.value>0,onClick:y
          }
          ,{
            default:c(()=>[r(n,null,{
              default:c(()=>[r(o(J))]),_:1
            }
            ),k(" "+i(o(l)("adminLogin.refreshCaptcha"))+i(u.value>0?` (${u.value}s)`:""),1)]),_:1
          }
          ,8,["loading","disabled"])],64)):(m(),z(b,{
            key:1,loading:p.value,disabled:p.value||u.value>0,onClick:y
          }
          ,{
            default:c(()=>[k(i(o(l)("adminLogin.getCaptcha"))+i(u.value>0?` (${u.value}s)`:""),1)]),_:1
          }
          ,8,["loading","disabled"]))])]),_:1
        }
        )):Ee("",!0),r(f,{
          prop:"smsCode"
        }
        ,{
          default:c(()=>[h("div",Xe,[r(R,{
            modelValue:t.smsCode,"onUpdate:modelValue":e[2]||(e[2]=v=>t.smsCode=v),placeholder:o(l)("accountRegister.smsPlaceholder"),size:"large",maxlength:"8"
          }
          ,null,8,["modelValue","placeholder"]),r(b,{
            size:"large",disabled:x.value>0||H.value,loading:H.value,onClick:ve
          }
          ,{
            default:c(()=>[k(i(x.value>0?o(l)("accountRegister.resendIn",{
              n:x.value
            }
            ):o(l)("accountRegister.sendSms")),1)]),_:1
          }
          ,8,["disabled","loading"])])]),_:1
        }
        ),r(f,{
          prop:"username"
        }
        ,{
          default:c(()=>[r(R,{
            modelValue:t.username,"onUpdate:modelValue":e[3]||(e[3]=v=>t.username=v),placeholder:o(l)("accountRegister.usernamePlaceholder"),size:"large",maxlength:"16"
          }
          ,null,8,["modelValue","placeholder"])]),_:1
        }
        ),r(f,{
          prop:"password"
        }
        ,{
          default:c(()=>[r(R,{
            modelValue:t.password,"onUpdate:modelValue":e[4]||(e[4]=v=>t.password=v),type:"password","show-password":"",placeholder:o(l)("accountRegister.passwordPlaceholder"),size:"large",maxlength:"32"
          }
          ,null,8,["modelValue","placeholder"])]),_:1
        }
        ),r(f,{
          prop:"acceptLegal"
        }
        ,{
          default:c(()=>[h("div",Je,[r(fe,{
            modelValue:t.acceptLegal,"onUpdate:modelValue":e[5]||(e[5]=v=>t.acceptLegal=v)
          }
          ,null,8,["modelValue"]),h("span",Qe,[k(i(o(l)("accountRegister.acceptPrefix"))+" ",1),N.value?(m(),L("a",{
            key:0,href:N.value,target:"_blank",rel:"noopener noreferrer",class:"legal-link",onClick:e[6]||(e[6]=D(()=>{
              
            }
            ,["stop"]))
          }
          ,"《"+i(q.value)+"》",9,Ze)):(m(),L("span",ea,"《"+i(q.value)+"》",1)),k(" "+i(o(l)("accountRegister.and"))+" ",1),G.value?(m(),L("a",{
            key:2,href:G.value,target:"_blank",rel:"noopener noreferrer",class:"legal-link",onClick:e[7]||(e[7]=D(()=>{
              
            }
            ,["stop"]))
          }
          ,"《"+i(B.value)+"》",9,aa)):(m(),L("span",ta,"《"+i(B.value)+"》",1))])])]),_:1
        }
        ),r(b,{
          type:"primary",size:"large",class:"submit-btn","native-type":"submit",loading:M.value
        }
        ,{
          default:c(()=>[k(i(o(l)("accountRegister.submit")),1)]),_:1
        }
        ,8,["loading"]),r(WechatAuthEntry,{mode:"register"}),h("p",la,[k(i(o(l)("accountRegister.hasAccount"))+" ",1),r(E,{
          to:ne.value
        }
        ,{
          default:c(()=>[k(i(o(l)("accountRegister.goLogin")),1)]),_:1
        }
        ,8,["to"])])]),_:1
      }
      ,8,["model"])])])
    }
    
  }
  
}
),ya=We(oa,[["__scopeId","data-v-e5e63b9b"]]);

export default ya;
