// PortalAccountProfile —— 行为保真移植自编译产物 AccountProfile-Da1bIfxy（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as ke, ElDialog as Ve, ElDatePicker as Re, ElRadio as Ee, ElInput as Se, ElFormItem as De, ElMessage as i, ElEmpty as Fe, ElButton as Ue, ElCard as $e, ElMessageBox as Ae, ElTag as Me, vLoading as Le, ElForm as je } from 'element-plus';
import { createElementBlock as w, defineComponent as Ce, createTextVNode as u, computed as X, toDisplayString as s, createElementVNode as c, unref as a, createBlock as A, ref as p, createVNode as o, withDirectives as ee, openBlock as v, withCtx as n, onUnmounted as Ie, Fragment as xe, resolveComponent as Ne, onMounted as Te, renderList as Be, reactive as B, createCommentVNode as k } from 'vue';
import { useI18n as qe } from 'vue-i18n';
import { useRouter as ze, useRoute as Ye } from 'vue-router';
import { resolveTenantCodeFromRoute as Ge } from '../../utils/tenantRoute';
import { useAuthStore as He } from '../../stores/auth';
import { formatDateTimeDotWithWeek as We } from '../../utils/dateExtras';
import { exportSfc as Ze } from '../../utils/exportSfc';
import { accountApi as b } from '../../api/account';
import WechatBindCard from '../../components/portal/WechatBindCard.vue';
import '../../styles/legacy/portal-account-profile.css';
var Je={
  class:"portal-account-profile"
}
,Ke={
  class:"page-title"
}
,Oe={
  class:"readonly-text"
}
,Qe={
  class:"security-row"
}
,Xe={
  class:"security-info"
}
,ea={
  class:"security-label"
}
,aa={
  class:"security-value"
}
,la={
  class:"security-row"
}
,oa={
  class:"security-info"
}
,ta={
  class:"security-label"
}
,na={
  class:"security-value"
}
,ra={
  class:"security-row"
}
,sa={
  class:"security-info"
}
,ia={
  class:"security-label"
}
,ca={
  key:1,class:"claim-list"
}
,ua={
  class:"claim-main"
}
,da={
  class:"claim-title"
}
,ma={
  key:0
}
,fa={
  key:1,class:"claim-team"
}
,pa={
  key:0,class:"claim-reason"
}
,va={
  key:1,class:"claim-remark"
}
,Pa={
  key:2,class:"claim-time"
}
,_a={
  key:0,class:"claim-actions"
}
,ha={
  class:"sms-row"
}
,ga={
  class:"sms-row"
}
,wa={
  class:"forgot-row"
}
,ya=Ce({
  __name:"AccountProfile",setup(ba){
    const{
      t:e
    }
    =qe(),J=Ye(),ae=ze(),le=He(),x=X(()=>Ge(J)),oe=X(()=>`/${x.value}/account/forgot-password`),M=p(!1),L=p(!1),g=p(null),d=B({
      nickname:"",realName:"",gender:0,birthDate:""
    }
    ),te=t=>({
      name:"PortalClubhouseShare",params:{
        tenantCode:x.value,id:t
      }
      
    }
    );
    function F(t){
      g.value=t,d.nickname=t.nickname||"",d.realName=t.realName||"",d.gender=t.gender??0,d.birthDate=t.birthDate||""
    }
    async function ne(){
      M.value=!0;
      try{
        const t=await b.getProfile();
        t.data&&F(t.data)
      }
      catch(t){
        i.error(t?.message||e("accountProfile.loadFailed"))
      }
      finally{
        M.value=!1
      }
      
    }
    async function re(){
      L.value=!0;
      try{
        const t=await b.updateProfile({
          nickname:d.nickname.trim(),realName:d.realName.trim(),gender:d.gender,birthDate:d.birthDate||""
        }
        );
        t.data&&F(t.data),i.success(e("accountProfile.saved"))
      }
      catch(t){
        i.error(t?.message||e("accountProfile.saveFailed"))
      }
      finally{
        L.value=!1
      }
      
    }
    const N=p(!1),j=p([]),q=p(null);
    function se(t){
      switch(t){
        case"approved":return"success";
        case"rejected":return"danger";
        case"cancelled":return"info";
        case"revoked":return"info";
        default:return"warning"
      }
      
    }
    async function K(){
      N.value=!0;
      try{
        j.value=(await b.myPlayerClaims()).data??[]
      }
      catch(t){
        i.error(t?.message||e("accountProfile.loadFailed"))
      }
      finally{
        N.value=!1
      }
      
    }
    async function ie(t){
      try{
        await Ae.confirm(e("accountProfile.claimCancelConfirm"),e("accountProfile.claimCancel"),{
          confirmButtonText:e("accountProfile.confirm"),cancelButtonText:e("accountProfile.cancel"),type:"warning"
        }
        )
      }
      catch{
        return
      }
      q.value=t.id;
      try{
        await b.cancelPlayerClaim(t.id),i.success(e("accountProfile.claimCancelled")),await K()
      }
      catch(r){
        i.error(r?.message||e("accountProfile.claimCancelFailed"))
      }
      finally{
        q.value=null
      }
      
    }
    async function releaseClaimSelf(t){
      try{
        await Ae.confirm(e("accountProfile.claimReleaseConfirm"),e("accountProfile.claimRelease"),{
          confirmButtonText:e("accountProfile.confirm"),cancelButtonText:e("accountProfile.cancel"),type:"warning"
        }
        )
      }
      catch{
        return
      }
      q.value=t.id;
      try{
        await b.releasePlayerClaim(t.playerId),i.success(e("accountProfile.claimReleased")),await K()
      }
      catch(r){
        i.error(r?.message||e("accountProfile.claimReleaseFailed"))
      }
      finally{
        q.value=null
      }
      
    }
    const S=p(!1),z=p(!1),m=B({
      oldPassword:"",newPassword:"",confirmPassword:""
    }
    );
    function ce(){
      m.oldPassword="",m.newPassword="",m.confirmPassword="",S.value=!0
    }
    async function ue(){
      if(!m.oldPassword){
        i.warning(e("accountProfile.oldPasswordRequired"));
        return
      }
      if(m.newPassword.length<6){
        i.warning(e("accountProfile.passwordTooShort"));
        return
      }
      if(m.newPassword!==m.confirmPassword){
        i.warning(e("accountProfile.passwordMismatch"));
        return
      }
      z.value=!0;
      try{
        await b.changePassword({
          oldPassword:m.oldPassword,newPassword:m.newPassword
        }
        ),i.success(e("accountProfile.passwordChanged")),S.value=!1
      }
      catch(t){
        i.error(t?.message||e("accountProfile.passwordChangeFailed"))
      }
      finally{
        z.value=!1
      }
      
    }
    const D=p(!1),_=B({
      phone:"",code:""
    }
    ),U=p(!1),Y=p(!1),V=p(0);
    let C=null;
    function de(){
      _.phone="",_.code="",D.value=!0
    }
    async function me(){
      if(!/^1[3-9]\d{9}$/.test(_.phone.trim())){
        i.warning(e("accountRegister.phoneInvalid"));
        return
      }
      U.value=!0;
      try{
        await b.sendSms({
          phone:_.phone.trim(),scene:"bind_phone",tenantCode:x.value
        }
        ),i.success(e("accountRegister.smsSent")),V.value=60,C=setInterval(()=>{
          V.value-=1,V.value<=0&&C&&(clearInterval(C),C=null)
        }
        ,1e3)
      }
      catch(t){
        i.error(t?.message||e("accountProfile.sendFailed"))
      }
      finally{
        U.value=!1
      }
      
    }
    async function fe(){
      if(!_.code.trim()){
        i.warning(e("accountRegister.smsRequired"));
        return
      }
      Y.value=!0;
      try{
        const t=await b.changePhone({
          phone:_.phone.trim(),smsCode:_.code.trim()
        }
        );
        t.data&&F(t.data),i.success(e("accountProfile.bindSuccess")),D.value=!1
      }
      catch(t){
        i.error(t?.message||e("accountProfile.bindFailed"))
      }
      finally{
        Y.value=!1
      }
      
    }
    const I=p(!1),h=B({
      email:"",code:""
    }
    ),$=p(!1),G=p(!1),R=p(0);
    let E=null;
    function pe(){
      h.email="",h.code="",I.value=!0
    }
    async function ve(){
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(h.email.trim())){
        i.warning(e("accountProfile.emailInvalid"));
        return
      }
      $.value=!0;
      try{
        await b.sendEmailCode({
          email:h.email.trim()
        }
        ),i.success(e("accountRegister.smsSent")),R.value=60,E=setInterval(()=>{
          R.value-=1,R.value<=0&&E&&(clearInterval(E),E=null)
        }
        ,1e3)
      }
      catch(t){
        i.error(t?.message||e("accountProfile.sendFailed"))
      }
      finally{
        $.value=!1
      }
      
    }
    async function Pe(){
      if(!h.code.trim()){
        i.warning(e("accountRegister.smsRequired"));
        return
      }
      G.value=!0;
      try{
        const t=await b.bindEmail({
          email:h.email.trim(),code:h.code.trim()
        }
        );
        t.data&&F(t.data),i.success(e("accountProfile.bindSuccess")),I.value=!1
      }
      catch(t){
        i.error(t?.message||e("accountProfile.bindFailed"))
      }
      finally{
        G.value=!1
      }
      
    }
    function _e(t){
      return t.length===11?`${t.slice(0,3)}****${t.slice(7)}`:t
    }
    function he(t){
      const[r,f]=t.split("@");
      return f?`${r.length<=2?r.slice(0,1):r.slice(0,2)}***@${f}`:t
    }
    return Te(()=>{
      if(!le.user){
        ae.replace({
          name:"PortalAccountLogin",params:{
            tenantCode:x.value
          }
          ,query:{
            redirect:J.fullPath
          }
          
        }
        );
        return
      }
      ne(),K()
    }
    ),Ie(()=>{
      C&&clearInterval(C),E&&clearInterval(E)
    }
    ),(t,r)=>{
      const f=De,y=Se,H=Ee,ge=ke,we=Re,P=Ue,T=je,W=$e,ye=Fe,O=Ne("router-link"),be=Me,Z=Ve,Q=Le;
      return v(),w("div",Je,[c("h2",Ke,s(a(e)("accountProfile.title")),1),ee((v(),A(W,{
        class:"profile-card",shadow:"never"
      }
      ,{
        header:n(()=>[c("span",null,s(a(e)("accountProfile.basicSection")),1)]),default:n(()=>[o(T,{
          model:d,"label-width":"96px",class:"profile-form"
        }
        ,{
          default:n(()=>[o(f,{
            label:a(e)("accountProfile.username")
          }
          ,{
            default:n(()=>[c("span",Oe,s(g.value?.username),1)]),_:1
          }
          ,8,["label"]),o(f,{
            label:a(e)("accountProfile.nickname")
          }
          ,{
            default:n(()=>[o(y,{
              modelValue:d.nickname,"onUpdate:modelValue":r[0]||(r[0]=l=>d.nickname=l),maxlength:"30",placeholder:a(e)("accountProfile.nicknamePlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ,8,["label"]),o(f,{
            label:a(e)("accountProfile.realName")
          }
          ,{
            default:n(()=>[o(y,{
              modelValue:d.realName,"onUpdate:modelValue":r[1]||(r[1]=l=>d.realName=l),maxlength:"20",placeholder:a(e)("accountProfile.realNamePlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ,8,["label"]),o(f,{
            label:a(e)("accountProfile.gender")
          }
          ,{
            default:n(()=>[o(ge,{
              modelValue:d.gender,"onUpdate:modelValue":r[2]||(r[2]=l=>d.gender=l)
            }
            ,{
              default:n(()=>[o(H,{
                value:1
              }
              ,{
                default:n(()=>[u(s(a(e)("accountProfile.genderMale")),1)]),_:1
              }
              ),o(H,{
                value:2
              }
              ,{
                default:n(()=>[u(s(a(e)("accountProfile.genderFemale")),1)]),_:1
              }
              ),o(H,{
                value:0
              }
              ,{
                default:n(()=>[u(s(a(e)("accountProfile.genderSecret")),1)]),_:1
              }
              )]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ,8,["label"]),o(f,{
            label:a(e)("accountProfile.birthDate")
          }
          ,{
            default:n(()=>[o(we,{
              modelValue:d.birthDate,"onUpdate:modelValue":r[3]||(r[3]=l=>d.birthDate=l),type:"date","value-format":"YYYY-MM-DD",placeholder:a(e)("accountProfile.birthDatePlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ,8,["label"]),o(f,null,{
            default:n(()=>[o(P,{
              type:"primary",loading:L.value,onClick:re
            }
            ,{
              default:n(()=>[u(s(a(e)("accountProfile.save")),1)]),_:1
            }
            ,8,["loading"])]),_:1
          }
          )]),_:1
        }
        ,8,["model"])]),_:1
      }
      )),[[Q,M.value]]),o(W,{
        class:"profile-card",shadow:"never"
      }
      ,{
        header:n(()=>[c("span",null,s(a(e)("accountProfile.securitySection")),1)]),default:n(()=>[c("div",Qe,[c("div",Xe,[c("span",ea,s(a(e)("accountProfile.phone")),1),c("span",aa,s(g.value?.phone?_e(g.value.phone):a(e)("accountProfile.notSet")),1)]),o(P,{
          link:"",type:"primary",onClick:de
        }
        ,{
          default:n(()=>[u(s(g.value?.phone?a(e)("accountProfile.rebind"):a(e)("accountProfile.bind")),1)]),_:1
        }
        )]),c("div",la,[c("div",oa,[c("span",ta,s(a(e)("accountProfile.email")),1),c("span",na,s(g.value?.email?he(g.value.email):a(e)("accountProfile.notSet")),1)]),o(P,{
          link:"",type:"primary",onClick:pe
        }
        ,{
          default:n(()=>[u(s(g.value?.email?a(e)("accountProfile.rebind"):a(e)("accountProfile.bind")),1)]),_:1
        }
        )]),c("div",ra,[c("div",sa,[c("span",ia,s(a(e)("accountProfile.password")),1),r[17]||(r[17]=c("span",{
          class:"security-value"
        }
        ,"********",-1))]),o(P,{
          link:"",type:"primary",onClick:ce
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.changePassword")),1)]),_:1
        }
        )])]),_:1
      }
      ),o(WechatBindCard),ee((v(),A(W,{
        class:"profile-card",shadow:"never"
      }
      ,{
        header:n(()=>[c("span",null,s(a(e)("accountProfile.claimsSection")),1)]),default:n(()=>[!N.value&&j.value.length===0?(v(),A(ye,{
          key:0,description:a(e)("accountProfile.claimsEmpty"),"image-size":80
        }
        ,null,8,["description"])):(v(),w("ul",ca,[(v(!0),w(xe,null,Be(j.value,l=>(v(),w("li",{
          key:l.id,class:"claim-item"
        }
        ,[c("div",ua,[c("div",da,[l.playerId?(v(),A(O,{
          key:0,to:te(l.playerId),class:"claim-player"
        }
        ,{
          default:n(()=>[u(s(l.playerName||a(e)("accountProfile.claimPlayerFallback",{
            id:l.playerId
          }
          ))+" ",1),l.playerNumber?(v(),w("span",ma,"#"+s(l.playerNumber),1)):k("",!0)]),_:2
        }
        ,1032,["to"])):k("",!0),l.teamName?(v(),w("span",fa,s(l.teamName),1)):k("",!0),o(be,{
          type:se(l.status),size:"small",effect:"light"
        }
        ,{
          default:n(()=>[u(s(a(e)(`accountProfile.claimStatus.${l.status}`)),1)]),_:2
        }
        ,1032,["type"])]),l.status==="rejected"&&l.rejectReason?(v(),w("p",pa,s(a(e)("accountProfile.claimRejectReason"))+"："+s(l.rejectReason),1)):k("",!0),l.remark?(v(),w("p",va,s(a(e)("accountProfile.claimRemark"))+"："+s(l.remark),1)):k("",!0),l.createdAt?(v(),w("p",Pa,s(a(e)("accountProfile.claimAppliedAt"))+"："+s(a(We)(l.createdAt)),1)):k("",!0)]),l.status==="pending"?(v(),w("div",_a,[o(P,{
          size:"small",loading:q.value===l.id,onClick:ka=>ie(l)
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.claimCancel")),1)]),_:1
        }
        ,8,["loading","onClick"])])):k("",!0),l.status==="approved"?(v(),w("div",_a,[o(P,{
          size:"small",type:"danger",loading:q.value===l.id,onClick:ka=>releaseClaimSelf(l)
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.claimRelease")),1)]),_:1
        }
        ,8,["loading","onClick"])])):k("",!0)]))),128))]))]),_:1
      }
      )),[[Q,N.value]]),o(Z,{
        modelValue:D.value,"onUpdate:modelValue":r[7]||(r[7]=l=>D.value=l),title:g.value?.phone?a(e)("accountProfile.rebindPhone"):a(e)("accountProfile.bindPhone"),width:"420px"
      }
      ,{
        footer:n(()=>[o(P,{
          onClick:r[6]||(r[6]=l=>D.value=!1)
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.cancel")),1)]),_:1
        }
        ),o(P,{
          type:"primary",loading:Y.value,onClick:fe
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.confirm")),1)]),_:1
        }
        ,8,["loading"])]),default:n(()=>[o(T,{
          model:_,"label-width":"0"
        }
        ,{
          default:n(()=>[o(f,null,{
            default:n(()=>[o(y,{
              modelValue:_.phone,"onUpdate:modelValue":r[4]||(r[4]=l=>_.phone=l),maxlength:"11",placeholder:a(e)("accountRegister.phonePlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ),o(f,null,{
            default:n(()=>[c("div",ha,[o(y,{
              modelValue:_.code,"onUpdate:modelValue":r[5]||(r[5]=l=>_.code=l),maxlength:"8",placeholder:a(e)("accountRegister.smsPlaceholder")
            }
            ,null,8,["modelValue","placeholder"]),o(P,{
              disabled:V.value>0||U.value,loading:U.value,onClick:me
            }
            ,{
              default:n(()=>[u(s(V.value>0?a(e)("accountRegister.resendIn",{
                n:V.value
              }
              ):a(e)("accountRegister.sendSms")),1)]),_:1
            }
            ,8,["disabled","loading"])])]),_:1
          }
          )]),_:1
        }
        ,8,["model"])]),_:1
      }
      ,8,["modelValue","title"]),o(Z,{
        modelValue:I.value,"onUpdate:modelValue":r[11]||(r[11]=l=>I.value=l),title:g.value?.email?a(e)("accountProfile.rebindEmail"):a(e)("accountProfile.bindEmail"),width:"420px"
      }
      ,{
        footer:n(()=>[o(P,{
          onClick:r[10]||(r[10]=l=>I.value=!1)
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.cancel")),1)]),_:1
        }
        ),o(P,{
          type:"primary",loading:G.value,onClick:Pe
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.confirm")),1)]),_:1
        }
        ,8,["loading"])]),default:n(()=>[o(T,{
          model:h,"label-width":"0"
        }
        ,{
          default:n(()=>[o(f,null,{
            default:n(()=>[o(y,{
              modelValue:h.email,"onUpdate:modelValue":r[8]||(r[8]=l=>h.email=l),placeholder:a(e)("accountProfile.emailPlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ),o(f,null,{
            default:n(()=>[c("div",ga,[o(y,{
              modelValue:h.code,"onUpdate:modelValue":r[9]||(r[9]=l=>h.code=l),maxlength:"8",placeholder:a(e)("accountRegister.smsPlaceholder")
            }
            ,null,8,["modelValue","placeholder"]),o(P,{
              disabled:R.value>0||$.value,loading:$.value,onClick:ve
            }
            ,{
              default:n(()=>[u(s(R.value>0?a(e)("accountRegister.resendIn",{
                n:R.value
              }
              ):a(e)("accountRegister.sendSms")),1)]),_:1
            }
            ,8,["disabled","loading"])])]),_:1
          }
          )]),_:1
        }
        ,8,["model"])]),_:1
      }
      ,8,["modelValue","title"]),o(Z,{
        modelValue:S.value,"onUpdate:modelValue":r[16]||(r[16]=l=>S.value=l),title:a(e)("accountProfile.changePassword"),width:"420px"
      }
      ,{
        footer:n(()=>[o(P,{
          onClick:r[15]||(r[15]=l=>S.value=!1)
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.cancel")),1)]),_:1
        }
        ),o(P,{
          type:"primary",loading:z.value,onClick:ue
        }
        ,{
          default:n(()=>[u(s(a(e)("accountProfile.confirm")),1)]),_:1
        }
        ,8,["loading"])]),default:n(()=>[o(T,{
          model:m,"label-width":"0"
        }
        ,{
          default:n(()=>[o(f,null,{
            default:n(()=>[o(y,{
              modelValue:m.oldPassword,"onUpdate:modelValue":r[12]||(r[12]=l=>m.oldPassword=l),type:"password","show-password":"",placeholder:a(e)("accountProfile.oldPasswordPlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ),o(f,null,{
            default:n(()=>[o(y,{
              modelValue:m.newPassword,"onUpdate:modelValue":r[13]||(r[13]=l=>m.newPassword=l),type:"password","show-password":"",placeholder:a(e)("accountProfile.newPasswordPlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ),o(f,null,{
            default:n(()=>[o(y,{
              modelValue:m.confirmPassword,"onUpdate:modelValue":r[14]||(r[14]=l=>m.confirmPassword=l),type:"password","show-password":"",placeholder:a(e)("accountProfile.confirmPasswordPlaceholder")
            }
            ,null,8,["modelValue","placeholder"])]),_:1
          }
          ),c("div",wa,[o(O,{
            to:oe.value,class:"forgot-link"
          }
          ,{
            default:n(()=>[u(s(a(e)("accountProfile.forgotPasswordLink")),1)]),_:1
          }
          ,8,["to"])])]),_:1
        }
        ,8,["model"])]),_:1
      }
      ,8,["modelValue","title"])])
    }
    
  }
  
}
),Na=Ze(ya,[["__scopeId","data-v-3397c43e"]]);

export default Na;
