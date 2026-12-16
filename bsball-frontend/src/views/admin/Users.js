// Users —— 行为保真移植自编译产物 Users-BcZMYgNh（recon-gen-b3.mjs 生成）
// 任务 #38（2026-12-11）：操作列新增「功能授权」（仅超管/租管可见），接入 UserFeatureGrantDialog
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as Fe, ElDialog as $e, ElDatePicker as Ge, ElRadio as He, ElTableColumn as Je, ElInput as Qe, ElFormItem as Ze, ElMessage as _, ElUpload as We, ElTable as Xe, ElAvatar as ea, ElOption as aa, ElButton as la, ElCard as sa, ElSelect as ra, ElMessageBox as ee, ElTag as ia, vLoading as da, ElForm as ma } from 'element-plus';
import { withModifiers as Oe, createElementBlock as A, defineComponent as Ye, createTextVNode as m, computed as I, toDisplayString as w, createElementVNode as U, unref as i, normalizeClass as X, mergeProps as je, createBlock as g, ref as v, createVNode as l, withDirectives as Ke, openBlock as u, withCtx as s, Fragment as N, withKeys as ta, watch as na, onMounted as oa, renderList as D, reactive as O, createCommentVNode as x } from 'vue';
import { useMediaQuery as ua } from '../../composables/useMediaQuery';
import { useAuthStore as pa } from '../../stores/auth';
import { resolveAssetUrl as ae } from '../../api/request';
import { formatDateYmd as te } from '../../utils/dateExtras';
import { useSettingsStore as fa } from '../../stores/settings';
import { exportSfc as ca } from '../../utils/exportSfc';
import { tenantApi as ga } from '../../api/system';
import { roleApi as va } from '../../api/system';
import { uploadResource as _a } from '../../api/system';
import { userApi as R } from '../../api/system';
import { onAvatarError as le } from '../../utils/placeholderAssets';
import { DEFAULT_AVATAR_SVG_PATH as ne } from '../../utils/placeholderAssets';
import ba from '../../components/admin/AdminListScaffold.js';
import ya from '../../components/admin/AdminPagination.js';
import UserFeatureGrantDialog from '../../components/admin/UserFeatureGrantDialog.vue';
import { useFixedOperationColumn as wa } from '../../composables/useListTable';
import { useListTableAttrs as ka } from '../../composables/useListTable';
import { useModalClose as ha } from '../../composables/useModalClose';
import { useSuperAdminTenantColumn as Va } from '../../composables/useSuperAdminTenantColumn';
import { useSubmitLock as se } from '../../composables/useSubmitLock';
import { usePermission as Sa } from '../../composables/usePermission';
import '../../styles/legacy/users.css';
var re={
  0:"未知",1:"男",2:"女"
}
,oe={
  0:"禁用",1:"启用"
}
,Ia={
  class:"admin-page"
}
,xa={
  class:"cell-with-avatar"
}
,Ea={
  class:"pagination-wrap"
}
,Aa={
  class:"avatar-edit"
}
,Ua=Ye({
  __name:"Users",setup(Ca){
    const{
      submitting:$,withSubmitLock:ie
    }
    =se(),{
      submitting:de,withSubmitLock:ue
    }
    =se(),me=ka(),{
      hasPerm:z
    }
    =Sa(),{
      isSuperAdmin:pe
    }
    =Va(),fe=wa(),ce=ha(),ge=fa(),L=pa(),ve=ua("(max-width: 768px)"),_e=I(()=>ge.fillPageHeight&&!ve.value),Y=v([]),b=v([]),C=v([]),j=v([]),M=v(!1),E=v(!1),B=v(),y=v(null),t=O({
      username:"",nickname:"",description:"",avatar:"",email:"",phone:"",gender:void 0,birthDate:"",status:1,password:"",roleIds:[],tenantIds:[]
    }
    ),be=I(()=>({
      username:[{
        required:!0,message:"请输入用户名",trigger:"blur"
      }
      ,{
        min:4,max:16,message:"用户名长度 4～16 位",trigger:"blur"
      }
      ,{
        pattern:/^[a-z0-9]+$/,message:"用户名只能包含小写字母和数字",trigger:"blur"
      }
      ],nickname:[{
        required:!0,message:"请输入昵称",trigger:"blur"
      }
      ,{
        max:32,message:"昵称不能超过32字",trigger:"blur"
      }
      ],status:[{
        required:!0,message:"请选择状态",trigger:"change"
      }
      ],...y.value?{
        
      }
      :{
        password:[{
          required:!0,message:"请输入密码",trigger:"blur"
        }
        ,{
          min:6,message:"密码至少 6 位",trigger:"blur"
        }
        ]
      }
      
    }
    )),T=O({
      keyword:""
    }
    ),c=O({
      page:1,pageSize:10,total:0
    }
    ),G=v("id"),H=v("asc");
    const fgVisible=v(!1),fgUser=v(null);
    function fgOpen(a){fgUser.value=a,fgVisible.value=!0}
    function ye({
      prop:a,order:e
    }
    ){
      G.value=a||"id",H.value=e==="descending"?"desc":"asc",c.page=1,h()
    }
    const V=I(()=>{
      const a=b.value.find(e=>e.code==="admin");
      return a?k(L.user?.roleIds).includes(a.id):!1
    }
    ),we=I(()=>{
      const a=b.value.find(e=>e.code==="tenant_admin");
      return a?k(L.user?.roleIds).includes(a.id):!1
    }
    ),ke=I(()=>we.value?b.value.filter(a=>a.code!=="admin"):b.value),S=I(()=>{
      const a=b.value.find(e=>e.code==="admin");
      return a?t.roleIds.includes(a.id):!1
    }
    );
    function k(a){
      if(a==null)return[];
      if(Array.isArray(a))return a.map(r=>Number(r)).filter(r=>!Number.isNaN(r));
      if(typeof a=="string")return a.split(/[,，]/).map(r=>parseInt(r.trim(),10)).filter(r=>!Number.isNaN(r));
      const e=Number(a);
      return Number.isNaN(e)?[]:[e]
    }
    function he(a){
      const e=k(a);
      return e.length?e.map(r=>b.value.find(d=>d.id===r)?.name??r).join("、"):"-"
    }
    function Ve(a){
      return a===1?"success":a===0?"danger":"info"
    }
    function Se(a){
      if(a.tenants?.length)return a.tenants.map(r=>r.name).join("、");
      const e=k(a.tenantIds);
      return e.length?e.map(r=>C.value.find(d=>d.id===r)?.name??r).join("、"):"—"
    }
    function Ie(){
      const a=[...t.tenantIds].sort((r,d)=>r-d),e=[...j.value].sort((r,d)=>r-d);
      return JSON.stringify(a)!==JSON.stringify(e)
    }
    function J(a){
      const e=b.value.find(r=>r.code==="admin");
      return e?k(a.roleIds).includes(e.id):a.username==="admin"
    }
    async function xe(){
      const{
        list:a
      }
      =await va.assignOptions({
        pageSize:500
      }
      );
      b.value=a
    }
    async function K(){
      const{
        list:a
      }
      =await ga.list({
        pageSize:500
      }
      );
      C.value=a
    }
    async function Q(a){
      y.value=a?.id??null,t.username=a?.username??"",t.nickname=a?.nickname??"",t.description=a?.description??"",t.avatar=a?.avatar??"",t.email=a?.email??"",t.phone=a?.phone??"",t.gender=a?.gender,t.birthDate=a?.birthDate??"",t.status=a?.status??1,t.password="",t.roleIds=k(a?.roleIds);
      let e=[];
      a?.tenantIds?.length?e=k(a.tenantIds):a?.tenants?.length&&(e=a.tenants.map(r=>r.id)),t.tenantIds=e,S.value&&(t.tenantIds=[]),j.value=[...t.tenantIds],V.value&&C.value.length===0&&await K(),E.value=!0
    }
    async function Ee(a){
      try{
        const{
          url:e
        }
        =await _a(a.file);
        t.avatar=e,_.success("头像上传成功")
      }
      catch(e){
        _.error(e?.message||"头像上传失败")
      }
      
    }
    async function Ae(){
      await ie(async()=>{
        if(!B.value)return;
        const a=!y.value;
        try{
          if(await B.value.validate(),V.value&&!S.value&&y.value&&t.tenantIds.length===0){
            _.warning("请至少选择一个租户");
            return
          }
          V.value&&!S.value&&(a&&t.tenantIds.length>0||!a&&Ie())&&await ee.confirm(a?"保存后将把新用户加入所选租户，确定继续？":"将更新该用户的可访问租户，确定继续？","租户分配确认",{
            type:"warning",confirmButtonText:"确定",cancelButtonText:"取消"
          }
          );
          const e={
            username:t.username.trim(),nickname:t.nickname.trim(),description:t.description.trim()||void 0,avatar:t.avatar||void 0,email:t.email?.trim()||void 0,phone:t.phone?.trim()||void 0,gender:t.gender,birthDate:t.birthDate||void 0,status:t.status,roleIds:t.roleIds,...V.value&&!S.value?{
              tenantIds:t.tenantIds
            }
            :{
              
            }
            ,...t.password?{
              password:t.password
            }
            :{
              
            }
            
          };
          y.value?(await R.update(y.value,e),_.success("修改成功")):(await R.create({
            ...e,password:t.password||""
          }
          ),_.success("新增成功")),E.value=!1,h()
        }
        catch(e){
          if(e==="cancel")return;
          e?.message?_.error(e.message):String(e).includes("validation")||_.error(e?.message||(a?"新增失败":"修改失败"))
        }
        
      }
      )
    }
    async function Ue(a){
      await ue(async()=>{
        if(J(a)){
          _.warning("超级管理员账号禁止删除");
          return
        }
        try{
          await ee.confirm(`确定要删除用户「${a.nickname||a.username}」吗？此操作不可恢复。`,"删除确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await R.delete(a.id),_.success("删除成功"),h()
        }
        catch(e){
          e!=="cancel"&&_.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    function q(){
      c.page=1,h()
    }
    function Ce(){
      T.keyword="",c.page=1,h()
    }
    async function h(){
      M.value=!0;
      const{
        list:a,total:e
      }
      =await R.list({
        page:c.page,pageSize:c.pageSize,keyword:T.keyword||void 0,sortProp:G.value,sortOrder:H.value,allTenants:L.noTenantLimit?1:void 0
      }
      );
      Y.value=a,c.total=e,M.value=!1
    }
    return oa(async()=>{
      await xe(),V.value&&await K(),h()
    }
    ),na(()=>t.roleIds,()=>{
      S.value&&(t.tenantIds=[])
    }
    ,{
      deep:!0
    }
    ),(a,e)=>{
      const r=la,d=Qe,p=Ze,Z=ma,f=Je,W=ea,Te=ia,Ne=Xe,De=sa,Re=We,P=aa,F=ra,ze=Ge,Le=He,Me=Fe,Be=$e,qe=da;
      return u(),A("div",Ia,[l(De,null,{
        header:s(()=>[e[19]||(e[19]=U("span",null,"用户管理",-1)),i(z)("sys:user:create")?(u(),g(r,{
          key:0,type:"primary",style:{
            float:"right"
          }
          ,onClick:e[0]||(e[0]=n=>Q())
        }
        ,{
          default:s(()=>[...e[18]||(e[18]=[m("新增",-1)])]),_:1
        }
        )):x("",!0)]),default:s(()=>[l(ba,{
          class:"user-list-scaffold","fill-mode":_e.value
        }
        ,{
          filters:s(()=>[l(Z,{
            inline:!0,class:"query-form",onSubmit:Oe(q,["prevent"])
          }
          ,{
            default:s(()=>[l(p,{
              label:"关键词"
            }
            ,{
              default:s(()=>[l(d,{
                modelValue:T.keyword,"onUpdate:modelValue":e[1]||(e[1]=n=>T.keyword=n),placeholder:"用户名/昵称/邮箱/手机/说明",clearable:"",style:{
                  width:"200px"
                }
                ,onKeyup:ta(q,["enter"])
              }
              ,null,8,["modelValue"])]),_:1
            }
            ),l(p,null,{
              default:s(()=>[l(r,{
                type:"primary",onClick:q
              }
              ,{
                default:s(()=>[...e[20]||(e[20]=[m("查询",-1)])]),_:1
              }
              ),l(r,{
                onClick:Ce
              }
              ,{
                default:s(()=>[...e[21]||(e[21]=[m("重置",-1)])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          )]),default:s(({
            tableMaxHeight:n
          }
          )=>[Ke((u(),g(Ne,je(i(me),{
            "max-height":n,data:Y.value,"default-sort":{
              prop:"id",order:"ascending"
            }
            ,onSortChange:ye
          }
          ),{
            default:s(()=>[l(f,{
              prop:"id",label:"ID",width:"80",sortable:""
            }
            ),i(pe)?(u(),g(f,{
              key:0,label:"所属租户","min-width":"120","show-overflow-tooltip":""
            }
            ,{
              default:s(({
                row:o
              }
              )=>[m(w(Se(o)),1)]),_:1
            }
            )):x("",!0),l(f,{
              label:"用户名","min-width":"160"
            }
            ,{
              default:s(({
                row:o
              }
              )=>[U("div",xa,[l(W,{
                src:o.avatar?i(ae)(o.avatar):i(ne),size:32,class:X(["cell-avatar",{
                  "admin-default-avatar":!o.avatar
                }
                ]),onError:i(le)
              }
              ,null,8,["src","class","onError"]),U("span",null,w(o.username),1)])]),_:1
            }
            ),l(f,{
              prop:"nickname",label:"昵称"
            }
            ),l(f,{
              label:"角色",width:"140"
            }
            ,{
              default:s(({
                row:o
              }
              )=>[m(w(he(o.roleIds)),1)]),_:1
            }
            ),l(f,{
              prop:"gender",label:"性别",width:"80"
            }
            ,{
              default:s(({
                row:o
              }
              )=>[m(w(i(re)[o?.gender??0]??"-"),1)]),_:1
            }
            ),l(f,{
              prop:"phone",label:"手机号码",width:"120"
            }
            ),l(f,{
              prop:"email",label:"电子邮箱","min-width":"150"
            }
            ),l(f,{
              prop:"description",label:"说明","min-width":"170","show-overflow-tooltip":""
            }
            ),l(f,{
              prop:"status",label:"状态",width:"80"
            }
            ,{
              default:s(({
                row:o
              }
              )=>[l(Te,{
                type:Ve(o?.status),size:"small",effect:"plain"
              }
              ,{
                default:s(()=>[m(w(i(oe)[o?.status??1]??"-"),1)]),_:2
              }
              ,1032,["type"])]),_:1
            }
            ),l(f,{
              prop:"createdAt",label:"创建时间",width:"160",sortable:"custom","sort-orders":["ascending","descending"]
            }
            ,{
              default:s(({
                row:o
              }
              )=>[m(w(i(te)(o.createdAt)),1)]),_:1
            }
            ),l(f,{
              prop:"createdAt",label:"修改时间",width:"160",sortable:"custom","sort-orders":["ascending","descending"]
            }
            ,{
              default:s(({
                row:o
              }
              )=>[m(w(i(te)(o.updatedAt)),1)]),_:1
            }
            ),l(f,{
              label:"操作","min-width":"60",fixed:i(fe),"class-name":"col-operation"
            }
            ,{
              default:s(({
                row:o
              }
              )=>[i(z)("sys:user:edit")?(u(),g(r,{
                key:0,link:"",type:"primary",onClick:Pe=>Q(o)
              }
              ,{
                default:s(()=>[...e[22]||(e[22]=[m("编辑",-1)])]),_:1
              }
              ,8,["onClick"])):x("",!0),i(z)("sys:user:delete")?(u(),g(r,{
                key:1,link:"",type:"danger",disabled:J(o)||i(de),onClick:Pe=>Ue(o)
              }
              ,{
                default:s(()=>[...e[23]||(e[23]=[m("删除",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):x("",!0),(L.user?.superAdmin===!0||L.user?.tenantAdmin===!0)?(u(),g(r,{
                key:2,link:"",type:"primary",onClick:Pe=>fgOpen(o)
              }
              ,{
                default:s(()=>[m("功能授权",-1)]),_:1
              }
              ,8,["onClick"])):x("",!0)]),_:1
            }
            ,8,["fixed"])]),_:1
          }
          ,16,["max-height","data"])),[[qe,M.value]])]),pagination:s(()=>[U("div",Ea,[l(ya,{
            "current-page":c.page,"onUpdate:currentPage":e[2]||(e[2]=n=>c.page=n),"page-size":c.pageSize,"onUpdate:pageSize":e[3]||(e[3]=n=>c.pageSize=n),total:c.total,onChange:h
          }
          ,null,8,["current-page","page-size","total"])])]),_:1
        }
        ,8,["fill-mode"])]),_:1
      }
      ),l(Be,{
        modelValue:E.value,"onUpdate:modelValue":e[17]||(e[17]=n=>E.value=n),title:y.value?"编辑用户":"新增用户",width:"500","close-on-click-modal":i(ce)
      }
      ,{
        footer:s(()=>[l(r,{
          onClick:e[16]||(e[16]=n=>E.value=!1)
        }
        ,{
          default:s(()=>[...e[25]||(e[25]=[m("取消",-1)])]),_:1
        }
        ),l(r,{
          type:"primary",loading:i($),disabled:i($),onClick:Ae
        }
        ,{
          default:s(()=>[...e[26]||(e[26]=[m("确定",-1)])]),_:1
        }
        ,8,["loading","disabled"])]),default:s(()=>[l(Z,{
          ref_key:"formRef",ref:B,model:t,rules:be.value,"label-width":"80px"
        }
        ,{
          default:s(()=>[l(p,{
            label:"头像"
          }
          ,{
            default:s(()=>[U("div",Aa,[l(W,{
              src:t.avatar?i(ae)(t.avatar):i(ne),size:56,class:X({
                "admin-default-avatar":!t.avatar
              }
              ),onError:i(le)
            }
            ,null,8,["src","class","onError"]),l(Re,{
              "show-file-list":!1,"http-request":Ee,accept:"image/*"
            }
            ,{
              default:s(()=>[l(r,{
                type:"primary",plain:"",size:"small",style:{
                  "margin-left":"12px"
                }
                
              }
              ,{
                default:s(()=>[...e[24]||(e[24]=[m("更换头像",-1)])]),_:1
              }
              )]),_:1
            }
            )]),l(d,{
              modelValue:t.avatar,"onUpdate:modelValue":e[4]||(e[4]=n=>t.avatar=n),placeholder:"或直接填写图片链接地址",class:"avatar-url-input"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"用户名",required:"",prop:"username"
          }
          ,{
            default:s(()=>[l(d,{
              modelValue:t.username,"onUpdate:modelValue":e[5]||(e[5]=n=>t.username=n),placeholder:"小写字母+数字，4～16 位",maxlength:"16","show-word-limit":""
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"昵称",required:"",prop:"nickname"
          }
          ,{
            default:s(()=>[l(d,{
              modelValue:t.nickname,"onUpdate:modelValue":e[6]||(e[6]=n=>t.nickname=n),placeholder:"必填，最多32字",maxlength:"32","show-word-limit":""
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"说明"
          }
          ,{
            default:s(()=>[l(d,{
              modelValue:t.description,"onUpdate:modelValue":e[7]||(e[7]=n=>t.description=n),type:"textarea",rows:2,placeholder:"选填",maxlength:"500","show-word-limit":""
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"角色"
          }
          ,{
            default:s(()=>[l(F,{
              modelValue:t.roleIds,"onUpdate:modelValue":e[8]||(e[8]=n=>t.roleIds=n),multiple:"",placeholder:"请选择角色",clearable:"",style:{
                width:"100%"
              }
              
            }
            ,{
              default:s(()=>[(u(!0),A(N,null,D(ke.value,n=>(u(),g(P,{
                key:n.id,label:n.name,value:n.id
              }
              ,null,8,["label","value"]))),128))]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),V.value&&!S.value?(u(),g(p,{
            key:0,label:"租户"
          }
          ,{
            default:s(()=>[l(F,{
              modelValue:t.tenantIds,"onUpdate:modelValue":e[9]||(e[9]=n=>t.tenantIds=n),multiple:"",placeholder:"请选择可访问租户（至少一项）",clearable:"",style:{
                width:"100%"
              }
              
            }
            ,{
              default:s(()=>[(u(!0),A(N,null,D(C.value,n=>(u(),g(P,{
                key:n.id,label:`${n.name} (${n.code})`,value:n.id
              }
              ,null,8,["label","value"]))),128))]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          )):x("",!0),l(p,{
            label:"电子邮箱"
          }
          ,{
            default:s(()=>[l(d,{
              modelValue:t.email,"onUpdate:modelValue":e[10]||(e[10]=n=>t.email=n),placeholder:"选填，最多100字",maxlength:"100","show-word-limit":""
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"手机号码"
          }
          ,{
            default:s(()=>[l(d,{
              modelValue:t.phone,"onUpdate:modelValue":e[11]||(e[11]=n=>t.phone=n),placeholder:"选填，最多20字",maxlength:"20"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"性别"
          }
          ,{
            default:s(()=>[l(F,{
              modelValue:t.gender,"onUpdate:modelValue":e[12]||(e[12]=n=>t.gender=n),placeholder:"选填",clearable:"",style:{
                width:"100%"
              }
              
            }
            ,{
              default:s(()=>[(u(!0),A(N,null,D(i(re),(n,o)=>(u(),g(P,{
                key:o,label:n,value:Number(o)
              }
              ,null,8,["label","value"]))),128))]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"生日"
          }
          ,{
            default:s(()=>[l(ze,{
              modelValue:t.birthDate,"onUpdate:modelValue":e[13]||(e[13]=n=>t.birthDate=n),type:"date","value-format":"YYYY-MM-DD",placeholder:"选填",style:{
                width:"100%"
              }
              
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),l(p,{
            label:"状态",required:"",prop:"status"
          }
          ,{
            default:s(()=>[l(Me,{
              modelValue:t.status,"onUpdate:modelValue":e[14]||(e[14]=n=>t.status=n)
            }
            ,{
              default:s(()=>[(u(!0),A(N,null,D(i(oe),(n,o)=>(u(),g(Le,{
                key:o,value:Number(o)
              }
              ,{
                default:s(()=>[m(w(n),1)]),_:2
              }
              ,1032,["value"]))),128))]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),y.value?x("",!0):(u(),g(p,{
            key:1,label:"密码",required:"",prop:"password"
          }
          ,{
            default:s(()=>[l(d,{
              modelValue:t.password,"onUpdate:modelValue":e[15]||(e[15]=n=>t.password=n),type:"password",placeholder:"必填","show-password":""
            }
            ,null,8,["modelValue"])]),_:1
          }
          ))]),_:1
        }
        ,8,["model","rules"])]),_:1
      }
      ,8,["modelValue","title","close-on-click-modal"]),l(UserFeatureGrantDialog,{
        modelValue:fgVisible.value,"onUpdate:modelValue":e[27]||(e[27]=n=>fgVisible.value=n),user:fgUser.value
      }
      ,null,8,["modelValue","user"])])
    }
    
  }
  
}
),Ha=ca(Ua,[["__scopeId","data-v-dab0fb71"]]);

export default Ha;
