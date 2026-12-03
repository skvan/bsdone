// Teams —— 行为保真移植自编译产物 Teams-8xHO_KQ2（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { nextTick as se, withModifiers as $e, createElementBlock as N, defineComponent as Re, createTextVNode as i, computed as R, toDisplayString as h, createElementVNode as m, unref as n, normalizeClass as Ge, mergeProps as He, createBlock as v, ref as g, createVNode as a, withDirectives as Je, openBlock as r, withCtx as t, Fragment as la, withKeys as oa, onMounted as ra, renderList as da, reactive as W, createCommentVNode as E, watch as Bt } from 'vue';
import { ElDialog as Oe, ElCol as We, ElDivider as je, ElRow as Ke, ElTableColumn as Qe, ElInput as Ye, ElFormItem as Xe, ElMessage as c, ElUpload as Ze, ElTable as ea, ElAvatar as aa, ElOption as ta, ElButton as sa, ElCard as na, ElSelect as ia, ElMessageBox as ne, vLoading as ua, ElSwitch as ma, ElForm as ca, ElCascader as Cc } from 'element-plus';
import { useRouter as fa } from 'vue-router';
import { useMediaQuery as pa } from '../../composables/useMediaQuery';
import { resolveAssetUrl as S } from '../../api/request';
import { formatDateYmd as ie } from '../../utils/dateExtras';
import { useSettingsStore as ga } from '../../stores/settings';
import { exportSfc as va } from '../../utils/exportSfc';
import { uploadResource as G } from '../../api/system';
import { playerApi as _a } from '../../api/business';
import InvitePlayerDialog from '../../components/admin/InvitePlayerDialog.vue';
import { fetchPlayersByTeam as ba } from '../../api/business';
import { teamApi as T, regionApi as rgApi } from '../../api/business';
import { teamManagerApi as qn } from '../../api/business';
import { userApi as un } from '../../api/system';
import { onTeamLogoError as re } from '../../utils/placeholderAssets';
import { DEFAULT_TEAM_SVG_PATH as wa } from '../../utils/placeholderAssets';
import ka from '../../components/admin/AdminListScaffold.js';
import ha from '../../components/admin/AdminPagination.js';
import { useFixedOperationColumn as Va } from '../../composables/useListTable';
import { useListTableAttrs as Pa } from '../../composables/useListTable';
import { useModalClose as Ia } from '../../composables/useModalClose';
import { useSuperAdminTenantColumn as xa } from '../../composables/useSuperAdminTenantColumn';
import { useSubmitLock as de } from '../../composables/useSubmitLock';
import { usePermission as Ea } from '../../composables/usePermission';
import { POSITION_LABELS as Sa } from '../../utils/playerOptions';
import '../../styles/legacy/teams.css';
var Ta={
  class:"admin-page"
}
,Ca={
  class:"cell-with-avatar"
}
,La=["src"],Ua=["src"],za={
  key:1
}
,Aa={
  class:"pagination-wrap"
}
,Ba={
  class:"logo-edit"
}
,Da={
  class:"logo-edit"
}
,qa={
  class:"logo-edit"
}
,Na={
  class:"team-portal-switch-row"
}
,Ma={
  class:"team-portal-switch-row"
}
,Fa={
  class:"team-dialog-footer"
}
,$a={
  class:"delete-team-hint"
}
,Oa={
  class:"delete-team-table-scroll"
}
,Ra={
  class:"delete-team-dialog-footer"
}
,Wa=Re({
  __name:"Teams",setup(Ga){
    const{
      submitting:j,withSubmitLock:ue
    }
    =de(),{
      submitting:me,withSubmitLock:pe
    }
    =de(),{
      isSuperAdmin:ce,tenantLabel:fe
    }
    =xa(),{
      hasPerm:C
    }
    =Ea(),ge=Pa(),ve=Va(),H=Ia(),ye=ga(),b=pa("(max-width: 768px)"),_e=R(()=>ye.fillPageHeight&&!b.value),be=R(()=>b.value?"100%":720),we=R(()=>b.value?"100%":680),ke=fa(),L=g(),he={
      name:[{
        required:!0,message:"请输入球队名称",trigger:"blur"
      }
      ],description:[{
        max:2e3,message:"描述不能超过2000字",trigger:"blur"
      }
      ],wordmark:[{
        max:500,message:"文字 Logo 图片地址不能超过 500 字",trigger:"blur"
      }
      ]
    };
    function Ve(o){
      ke.push({
        name:"AdminPlayerList",query:{
          teamId:String(o.id)
        }
        
      }
      )
    }
    // ---- 电子秩序册入口（Issue #310，手工补丁） ----
    function openEventRegistrations(o){
      ke.push({
        name:"AdminTeamEventRegistrations",params:{
          id:String(o.id)
        }
      }
      )
    }
    const Pe=wa,K=g([]),M=g(!1),P=g(!1),I=g(!1),U=g(!1),z=g(null),x=g([]),w=g([]),J=g(null),A=g(null),returnMode=g(!1),l=W({
      name:"",shortName:"",wordmark:"",city:"",stadium:"",description:"",contactPerson:"",contactPhone:"",contactEmail:"",logo:"",bgImage:"",showInPortal:!0,verified:!1,provinceAdcode:null,cityAdcode:null,regionPath:[]
    }
    ),B=W({
      keyword:""
    }
    ),_=W({
      page:1,pageSize:10,total:0
    }
    ),Y=g("id"),X=g("asc");Bt(I,o=>{o||(returnMode.value=!1)});
    const regionCascaderProps={lazy:!0,lazyLoad:async(o,e)=>{try{const s=0===o.level?void 0:String(o.value),r=await rgApi.chinaChildren(s);e(r.map(c=>({value:c.adcode,label:c.name,leaf:c.level>=2})))}catch{e([])}}};
    function onRegionChange(o){const e=Array.isArray(o)?o:[];l.regionPath=e,l.provinceAdcode=e[0]??null,l.cityAdcode=e[1]??null;}
    function Ie({
      prop:o,order:e
    }
    ){
      Y.value=o||"id",X.value=e==="descending"?"desc":"asc",k()
    }
    async function xe(o){
      try{
        const{
          url:e
        }
        =await G(o.file);
        l.logo=e,c.success("队徽上传成功")
      }
      catch(e){
        c.error(e?.message||"上传失败")
      }
      
    }
    async function Ee(o){
      try{
        const{
          url:e
        }
        =await G(o.file);
        l.wordmark=e,c.success("文字Logo上传成功")
      }
      catch(e){
        c.error(e?.message||"上传失败")
      }
      
    }
    async function Se(o){
      try{
        const{
          url:e
        }
        =await G(o.file);
        l.bgImage=e,c.success("背景图上传成功")
      }
      catch(e){
        c.error(e?.message||"上传失败")
      }
      
    }
    function Z(o){
      A.value=o?.id??null,l.name=o?.name??"",l.shortName=o?.shortName??"",l.wordmark=o?.wordmark??"",l.city=o?.city??"",l.provinceAdcode=o?.provinceAdcode??null,l.cityAdcode=o?.cityAdcode??null,l.regionPath=o?.provinceAdcode&&o?.cityAdcode?[o.provinceAdcode,o.cityAdcode]:[],l.stadium=o?.stadium??"",l.description=o?.description??"",l.contactPerson=o?.contactPerson??"",l.contactPhone=o?.contactPhone??"",l.contactEmail=o?.contactEmail??"",l.logo=o?.logo??"",l.bgImage=o?.bgImage??"",l.showInPortal=o?.showInPortal!==0,l.verified=!!o?.verified,P.value=!0,se(()=>L.value?.clearValidate())
    }
    async function Te(){
      await ue(async()=>{
        if(L.value)try{
          await L.value.validate();
          const o={
            name:l.name?.trim(),shortName:l.shortName?.trim()||void 0,wordmark:l.wordmark?.trim()||void 0,city:l.city?.trim()||void 0,provinceAdcode:l.provinceAdcode||void 0,cityAdcode:l.cityAdcode||void 0,stadium:l.stadium?.trim()||void 0,description:l.description?.trim()||void 0,contactPerson:l.contactPerson?.trim()||void 0,contactPhone:l.contactPhone?.trim()||void 0,contactEmail:l.contactEmail?.trim()||void 0,logo:l.logo?.trim()||void 0,bgImage:l.bgImage?.trim()||void 0,showInPortal:l.showInPortal?1:0,verified:l.verified?1:0
          };
          A.value?(await T.update(A.value,o),c.success("修改成功")):(await T.create(o),c.success("新增成功")),P.value=!1,k()
        }
        catch(o){
          c.error(o?.message||"保存失败")
        }
        
      }
      )
    }
    function Ce(o){
      const e=o,d=e.positions?.length?e.positions:e.position?[e.position]:[];
      return d.length?d.map(y=>Sa[y]??y).join("、"):"-"
    }
    function Le(o){
      w.value=o.map(e=>e.id)
    }
    async function Ue(o){returnMode.value=!1;
      await pe(async()=>{
        try{
          const e=await ba(o.id);
          if(e.length===0){
            await ne.confirm(`确定要删除球队「${o.name}」吗？此操作不可恢复。`,"删除确认",{
              confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
            }
            ),await T.delete(o.id),c.success("删除成功"),k();
            return
          }
          z.value=o,x.value=e,w.value=[],I.value=!0,se(()=>J.value?.clearSelection?.())
        }
        catch(e){
          e!=="cancel"&&c.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    async function UeReturn(o){returnMode.value=!0;
      await pe(async()=>{
        try{
          const e=await ba(o.id);
          if(e.length===0){
            await ne.confirm(`确定要删除球队「${o.name}」吗？删除后将从本租户运营面移除。`,"删除确认",{
              confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
            }
            ),await T.delete(o.id),c.success("删除成功"),k();
            return
          }
          z.value=o,x.value=e,w.value=[],I.value=!0,se(()=>J.value?.clearSelection?.())
        }
        catch(e){
          e!=="cancel"&&c.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    async function UeDissolve(o){
      await pe(async()=>{
        try{
          await ne.confirm(`确定要解散球队「${o.name}」吗？队员将离队、球队解散（数据留存）。`,"解散确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await T.delete(o.id),c.success("已解散"),k()
        }
        catch(e){
          e!=="cancel"&&c.error(e?.message||"解散失败")
        }
        
      }
      )
    }
    // ---- 球队负责人管理（指派/解除；受限角色仅本队=自己负责的球队；无主球队由租管/超管指派，Issue #318） ----
    const mgDlg=g(!1),mgRows=g([]),mgTeam=g(null),mgPick=g(null),mgOpts=g([]),mgBusy=g(!1),mgNames=g({});
    // ---- 电子秩序册入口（Issue #310，手工补丁）：邀请球员对话框 ----
    const inviteDlg=g(!1),inviteTeam=g(null);
    function openInvitePlayer(o){
      inviteTeam.value=o,inviteDlg.value=!0
    }
    async function openMg(o){
      mgTeam.value=o,mgDlg.value=!0,mgPick.value=null,await Promise.all([loadMg(),searchMgUsers("")])
    }
    async function resolveMgNames(){
      const o={...mgNames.value};
      await Promise.all(mgRows.value.map(async e=>{
        if(o[e.userId])return;
        try{
          const t=await un.get(e.userId);o[e.userId]=t?.nickname||t?.username||""
        }
        catch{
          
        }
      }
      )),mgNames.value=o
    }
    async function loadMg(){
      try{
        mgRows.value=await qn.list(mgTeam.value.id)??[],await resolveMgNames()
      }
      catch(e){
        c.error(e?.message||"加载失败")
      }
    }
    async function searchMgUsers(o){
      try{
        const{
          list:e
        }
        =await un.list({
          keyword:o||void 0,page:1,pageSize:20
        }
        );
        mgOpts.value=e??[]
      }
      catch{
        mgOpts.value=[]
      }
    }
    async function doAssignMg(){
      if(mgBusy.value)return;
      const o=mgPick.value;
      if(!o){
        c.warning("请先选择用户");return
      }
      try{
        await ne.confirm(`确认指派用户 #${o} 为球队「${mgTeam.value.name}」负责人？`,"指派确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      mgBusy.value=!0;
      try{
        await qn.assign(mgTeam.value.id,o),c.success("已指派"),mgPick.value=null,await loadMg()
      }
      catch(e){
        c.error(e?.message||"指派失败")
      }
      finally{
        mgBusy.value=!1
      }
    }
    async function doRemoveMg(o){
      if(mgBusy.value)return;
      try{
        await ne.confirm(`确认解除${(mgNames.value[o.userId]?"「"+mgNames.value[o.userId]+"」 ":"")}用户 #${o.userId} 的球队负责人绑定？`,"解除确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      mgBusy.value=!0;
      try{
        await qn.remove(mgTeam.value.id,o.userId),c.success("已解除"),await loadMg()
      }
      catch(e){
        c.error(e?.message||"解除失败")
      }
      finally{
        mgBusy.value=!1
      }
    }
    async function ze(){
      if(U.value)return;
      const o=z.value;
      if(o){
        if(w.value.length===0){
          c.warning("请先勾选要删除的球员");
          return
        }
        if(w.value.length<x.value.length){
          c.warning("请先全选该队球员，再删除球队，避免残留脏数据");
          return
        }
        try{
          await ne.confirm(`将删除所选 ${w.value.length} 名球员，并删除球队「${o.name}」。此操作不可恢复。`,"确认删除",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          )
        }
        catch{
          return
        }
        U.value=!0;
        try{
          await _a.deleteBatch(w.value),await T.delete(o.id),c.success("已删除球员并删除球队"),I.value=!1,z.value=null,x.value=[],w.value=[],k()
        }
        catch(e){
          c.error(e?.message||"删除失败")
        }
        finally{
          U.value=!1
        }
        
      }
      
    }
    function F(){
      _.page=1,k()
    }
    function Ae(){
      B.keyword="",_.page=1,k()
    }
    async function k(){
      M.value=!0;
      const{
        list:o,total:e
      }
      =await T.list({
        page:_.page,pageSize:_.pageSize,keyword:B.keyword||void 0,sortProp:Y.value,sortOrder:X.value
      }
      );
      K.value=o,_.total=e,M.value=!1
    }
    ra(()=>{
      k()
    }
    );
    function De(o){
      const e=o.target;
      e&&(e.style.display="none")
    }
    return(o,e)=>{
      const d=sa,y=Ye,u=Xe,ee=ca,f=Qe,ae=ea,qe=na,$=je,V=aa,O=Ze,Ne=ta,Me=ia,D=We,te=Ke,le=ma,oe=Oe,Fe=ua;
      return r(),N("div",Ta,[a(qe,{
        class:"section-card"
      }
      ,{
        header:t(()=>[e[21]||(e[21]=m("span",null,"球队管理",-1)),n(C)("business:team:create")?(r(),v(d,{
          key:0,type:"primary",style:{
            float:"right"
          }
          ,onClick:e[0]||(e[0]=s=>Z())
        }
        ,{
          default:t(()=>[...e[20]||(e[20]=[i("新增球队",-1)])]),_:1
        }
        )):E("",!0)]),default:t(()=>[a(ka,{
          class:"team-list-scaffold","fill-mode":_e.value
        }
        ,{
          filters:t(()=>[a(ee,{
            inline:!0,class:"query-form",onSubmit:$e(F,["prevent"])
          }
          ,{
            default:t(()=>[a(u,{
              label:"关键词"
            }
            ,{
              default:t(()=>[a(y,{
                modelValue:B.keyword,"onUpdate:modelValue":e[1]||(e[1]=s=>B.keyword=s),placeholder:"球队名/城市/主场",clearable:"",style:{
                  width:"180px"
                }
                ,onKeyup:oa(F,["enter"])
              }
              ,null,8,["modelValue"])]),_:1
            }
            ),a(u,null,{
              default:t(()=>[a(d,{
                type:"primary",onClick:F
              }
              ,{
                default:t(()=>[...e[22]||(e[22]=[i("查询",-1)])]),_:1
              }
              ),a(d,{
                onClick:Ae
              }
              ,{
                default:t(()=>[...e[23]||(e[23]=[i("重置",-1)])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          )]),default:t(({
            tableMaxHeight:s
          }
          )=>[Je((r(),v(ae,He(n(ge),{
            "max-height":s,data:K.value,"default-sort":{
              prop:"id",order:"ascending"
            }
            ,onSortChange:Ie
          }
          ),{
            default:t(()=>[a(f,{
              prop:"id",label:"ID",width:"80",sortable:""
            }
            ),n(ce)?(r(),v(f,{
              key:0,label:"所属租户",width:"120","show-overflow-tooltip":""
            }
            ,{
              default:t(({
                row:p
              }
              )=>[i(h(n(fe)(p.tenantId)),1)]),_:1
            }
            )):E("",!0),a(f,{
              label:"球队名称","min-width":"180"
            }
            ,{
              default:t(({
                row:p
              }
              )=>[m("div",Ca,[m("img",{
                src:n(S)(p.logo)||n(Pe),alt:"",class:"cell-logo",onError:e[2]||(e[2]=(...q)=>n(re)&&n(re)(...q))
              }
              ,null,40,La),m("span",null,h(p.name),1)])]),_:1
            }
            ),a(f,{
              prop:"shortName",label:"简称",width:"100"
            }
            ),a(f,{
              label:"文字Logo",width:"120"
            }
            ,{
              default:t(({
                row:p
              }
              )=>[p.wordmark?(r(),N("img",{
                key:0,src:n(S)(p.wordmark),alt:"",class:"cell-logo",onError:De
              }
              ,null,40,Ua)):(r(),N("span",za,"-"))]),_:1
            }
            ),a(f,{
              prop:"city",label:"城市",width:"100"
            }
            ),a(f,{
              prop:"stadium",label:"主场",width:"120"
            }
            ),a(f,{
              prop:"createdAt",label:"创建时间",width:"160",sortable:"custom","sort-orders":["ascending","descending"]
            }
            ,{
              default:t(({
                row:p
              }
              )=>[i(h(n(ie)(p.createdAt)),1)]),_:1
            }
            ),a(f,{
              prop:"createdAt",label:"修改时间",width:"160",sortable:"custom","sort-orders":["ascending","descending"]
            }
            ,{
              default:t(({
                row:p
              }
              )=>[i(h(n(ie)(p.updatedAt)),1)]),_:1
            }
            ),a(f,{
              label:"操作","min-width":"100",fixed:n(ve),"class-name":"col-operation"
            }
            ,{
              default:t(({
                row:p
              }
              )=>[n(C)("business:team:managePlayers")?(r(),v(d,{
                key:0,link:"",type:"primary",onClick:q=>Ve(p)
              }
              ,{
                default:t(()=>[...e[24]||(e[24]=[i("管理球员",-1)])]),_:1
              }
              ,8,["onClick"])):E("",!0),n(C)("business:team:edit")?(r(),v(d,{
                key:1,link:"",type:"primary",onClick:q=>Z(p)
              }
              ,{
                default:t(()=>[...e[25]||(e[25]=[i("编辑",-1)])]),_:1
              }
              ,8,["onClick"])):E("",!0),n(C)("business:team:delete")?(r(),v(d,{
                key:2,link:"",type:"danger",disabled:n(me),onClick:q=>Ue(p)
              }
              ,{
                default:t(()=>[...e[26]||(e[26]=[i("删除",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):E("",!0),n(C)("business:team:return")&&!n(C)("business:team:delete")?(r(),v(d,{
                key:3,link:"",type:"warning",disabled:n(me),onClick:q=>UeReturn(p)
              }
              ,{
                default:t(()=>[...e[41]||(e[41]=[i("删除",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):E("",!0),n(C)("business:team:dissolve")?(r(),v(d,{
                key:4,link:"",type:"danger",disabled:n(me),onClick:q=>UeDissolve(p)
              }
              ,{
                default:t(()=>[...e[42]||(e[42]=[i("解散",-1)])]),_:1
              }
              ,8,["disabled","onClick"])):E("",!0),n(C)("business:team:managers")?(r(),v(d,{
                key:5,link:"",type:"primary",onClick:q=>openMg(p)
              }
              ,{
                default:t(()=>[...e[43]||(e[43]=[i("负责人",-1)])]),_:1
              }
              ,8,["onClick"])):E("",!0),n(C)("business:team:eventRegistration")?(r(),v(d,{
                key:6,link:"",type:"primary",onClick:q=>openEventRegistrations(p)
              }
              ,{
                default:t(()=>[i("赛事报名")]),_:1
              }
              ,8,["onClick"])):E("",!0),n(C)("business:team:invitePlayer")?(r(),v(d,{
                key:7,link:"",type:"primary",onClick:q=>openInvitePlayer(p)
              }
              ,{
                default:t(()=>[i("邀请球员")]),_:1
              }
              ,8,["onClick"])):E("",!0)]),_:1
            }
            ,8,["fixed"])]),_:1
          }
          ,16,["max-height","data"])),[[Fe,M.value]])]),pagination:t(()=>[m("div",Aa,[a(ha,{
            "current-page":_.page,"onUpdate:currentPage":e[3]||(e[3]=s=>_.page=s),"page-size":_.pageSize,"onUpdate:pageSize":e[4]||(e[4]=s=>_.pageSize=s),total:_.total,onChange:k
          }
          ,null,8,["current-page","page-size","total"])])]),_:1
        }
        ,8,["fill-mode"])]),_:1
      }
      ),a(oe,{
        modelValue:P.value,"onUpdate:modelValue":e[17]||(e[17]=s=>P.value=s),title:A.value?"编辑球队":"新增球队",width:be.value,"align-center":"","append-to-body":"","destroy-on-close":"","close-on-click-modal":n(H),class:"team-edit-dialog"
      }
      ,{
        footer:t(()=>[m("div",Fa,[a(d,{
          onClick:e[16]||(e[16]=s=>P.value=!1)
        }
        ,{
          default:t(()=>[...e[37]||(e[37]=[i("取消",-1)])]),_:1
        }
        ),a(d,{
          type:"primary",loading:n(j),disabled:n(j),onClick:Te
        }
        ,{
          default:t(()=>[...e[38]||(e[38]=[i("确定",-1)])]),_:1
        }
        ,8,["loading","disabled"])])]),default:t(()=>[a(ee,{
          ref_key:"formRef",ref:L,model:l,rules:he,"label-position":n(b)?"top":"right","label-width":n(b)?void 0:"96px",class:Ge(["team-edit-form",{
            "team-edit-form--mobile":n(b)
          }
          ])
        }
        ,{
          default:t(()=>[a($,{
            "content-position":"left"
          }
          ,{
            default:t(()=>[...e[27]||(e[27]=[i("品牌与图片",-1)])]),_:1
          }
          ),a(u,{
            label:"文字Logo",prop:"wordmark"
          }
          ,{
            default:t(()=>[m("div",Ba,[l.wordmark?(r(),v(V,{
              key:0,src:n(S)(l.wordmark),size:56,shape:"square"
            }
            ,null,8,["src"])):(r(),v(V,{
              key:1,size:56,shape:"square",class:"admin-default-avatar"
            }
            ,{
              default:t(()=>[...e[28]||(e[28]=[i("字",-1)])]),_:1
            }
            )),a(O,{
              "show-file-list":!1,"http-request":Ee,accept:"image/*"
            }
            ,{
              default:t(()=>[a(d,{
                type:"primary",plain:"",size:"small",style:{
                  "margin-left":"12px"
                }
                
              }
              ,{
                default:t(()=>[...e[29]||(e[29]=[i("上传文字Logo",-1)])]),_:1
              }
              )]),_:1
            }
            )])]),_:1
          }
          ),a(u,{
            label:"队徽"
          }
          ,{
            default:t(()=>[m("div",Da,[l.logo?(r(),v(V,{
              key:0,src:n(S)(l.logo),size:56,shape:"square"
            }
            ,null,8,["src"])):(r(),v(V,{
              key:1,size:56,shape:"square",class:"admin-default-avatar"
            }
            ,{
              default:t(()=>[i(h(l.name?.slice(0,1)||"队"),1)]),_:1
            }
            )),a(O,{
              "show-file-list":!1,"http-request":xe,accept:"image/*"
            }
            ,{
              default:t(()=>[a(d,{
                type:"primary",plain:"",size:"small",style:{
                  "margin-left":"12px"
                }
                
              }
              ,{
                default:t(()=>[...e[30]||(e[30]=[i("更换队徽",-1)])]),_:1
              }
              )]),_:1
            }
            )])]),_:1
          }
          ),a(u,{
            label:"背景图"
          }
          ,{
            default:t(()=>[m("div",qa,[l.bgImage?(r(),v(V,{
              key:0,src:n(S)(l.bgImage),size:56,shape:"square"
            }
            ,null,8,["src"])):(r(),v(V,{
              key:1,size:56,shape:"square",class:"admin-default-avatar"
            }
            ,{
              default:t(()=>[...e[31]||(e[31]=[i("BG",-1)])]),_:1
            }
            )),a(O,{
              "show-file-list":!1,"http-request":Se,accept:"image/*"
            }
            ,{
              default:t(()=>[a(d,{
                type:"primary",plain:"",size:"small",style:{
                  "margin-left":"12px"
                }
                
              }
              ,{
                default:t(()=>[...e[32]||(e[32]=[i("上传背景图",-1)])]),_:1
              }
              )]),_:1
            }
            )])]),_:1
          }
          ),a($,{
            "content-position":"left"
          }
          ,{
            default:t(()=>[...e[33]||(e[33]=[i("基本信息",-1)])]),_:1
          }
          ),a(u,{
            label:"名称",prop:"name",required:""
          }
          ,{
            default:t(()=>[a(y,{
              modelValue:l.name,"onUpdate:modelValue":e[6]||(e[6]=s=>l.name=s),placeholder:"必填"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),a(te,{
            gutter:16
          }
          ,{
            default:t(()=>[a(D,{
              xs:24,sm:12
            }
            ,{
              default:t(()=>[a(u,{
                label:"简称"
              }
              ,{
                default:t(()=>[a(y,{
                  modelValue:l.shortName,"onUpdate:modelValue":e[7]||(e[7]=s=>l.shortName=s)
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),a(D,{
              xs:24,sm:12
            }
            ,{
              default:t(()=>[a(u,{
                label:"城市"
              }
              ,{
                default:t(()=>[a(y,{
                  modelValue:l.city,"onUpdate:modelValue":e[8]||(e[8]=s=>l.city=s)
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),a(D,{
              xs:24,sm:12
            }
            ,{
              default:t(()=>[a(u,{
                label:"所在地区"
              }
              ,{
                default:t(()=>[a(Cc,{
                  modelValue:l.regionPath,"onUpdate:modelValue":onRegionChange,props:regionCascaderProps,clearable:"",placeholder:"请选择省、市"
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),a(u,{
            label:"主场"
          }
          ,{
            default:t(()=>[a(y,{
              modelValue:l.stadium,"onUpdate:modelValue":e[9]||(e[9]=s=>l.stadium=s)
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),a(u,{
            label:"描述"
          }
          ,{
            default:t(()=>[a(y,{
              modelValue:l.description,"onUpdate:modelValue":e[10]||(e[10]=s=>l.description=s),type:"textarea",rows:n(b)?2:3,placeholder:"最多2000字",maxlength:"2000","show-word-limit":""
            }
            ,null,8,["modelValue","rows"])]),_:1
          }
          ),a($,{
            "content-position":"left"
          }
          ,{
            default:t(()=>[...e[34]||(e[34]=[i("联系方式与展示",-1)])]),_:1
          }
          ),a(te,{
            gutter:16
          }
          ,{
            default:t(()=>[a(D,{
              xs:24,sm:12
            }
            ,{
              default:t(()=>[a(u,{
                label:"联系人"
              }
              ,{
                default:t(()=>[a(y,{
                  modelValue:l.contactPerson,"onUpdate:modelValue":e[11]||(e[11]=s=>l.contactPerson=s),placeholder:"联系人姓名"
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            ),a(D,{
              xs:24,sm:12
            }
            ,{
              default:t(()=>[a(u,{
                label:"联系电话"
              }
              ,{
                default:t(()=>[a(y,{
                  modelValue:l.contactPhone,"onUpdate:modelValue":e[12]||(e[12]=s=>l.contactPhone=s),placeholder:"联系电话"
                }
                ,null,8,["modelValue"])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          ),a(u,{
            label:"联系邮箱"
          }
          ,{
            default:t(()=>[a(y,{
              modelValue:l.contactEmail,"onUpdate:modelValue":e[13]||(e[13]=s=>l.contactEmail=s),placeholder:"联系邮箱"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),a(u,{
            label:"前台展示"
          }
          ,{
            default:t(()=>[m("div",Na,[a(le,{
              modelValue:l.showInPortal,"onUpdate:modelValue":e[14]||(e[14]=s=>l.showInPortal=s)
            }
            ,null,8,["modelValue"]),e[35]||(e[35]=m("span",{
              class:"form-hint"
            }
            ,"关闭后前台球队页不展示",-1))])]),_:1
          }
          ),a(u,{
            label:"平台认证"
          }
          ,{
            default:t(()=>[m("div",Ma,[a(le,{
              modelValue:l.verified,"onUpdate:modelValue":e[15]||(e[15]=s=>l.verified=s)
            }
            ,null,8,["modelValue"]),e[36]||(e[36]=m("span",{
              class:"form-hint"
            }
            ,"开启后门户该球队名称显示绿色认证对勾",-1))])]),_:1
          }
          )]),_:1
        }
        ,8,["model","label-position","label-width","class"])]),_:1
      }
      ,8,["modelValue","title","width","close-on-click-modal"]),a(oe,{
        modelValue:I.value,"onUpdate:modelValue":e[19]||(e[19]=s=>I.value=s),title:"删除球队前清理球员",width:we.value,"align-center":"","append-to-body":"","destroy-on-close":"","close-on-click-modal":n(H),class:"delete-team-dialog"
      }
      ,{
        footer:t(()=>[m("div",Ra,[a(d,{
          onClick:e[18]||(e[18]=s=>I.value=!1)
        }
        ,{
          default:t(()=>[...e[39]||(e[39]=[i("取消",-1)])]),_:1
        }
        ),a(d,{
          type:"primary",loading:U.value,disabled:w.value.length===0,onClick:ze
        }
        ,{
          default:t(()=>[i(h(" 删除选中球员并删除球队 "),1)]),_:1
        }
        ,8,["loading","disabled"])])]),default:t(()=>[m("p",$a," 球队「"+h(z.value?.name)+"」下还有 "+h(x.value.length)+" 名球员。请先勾选要"+"删除的球员，再删除球队"+"。 ",1),m("div",Oa,[a(ae,{
          ref_key:"deleteTeamPlayersTableRef",ref:J,data:x.value,"max-height":n(b)?280:360,onSelectionChange:Le
        }
        ,{
          default:t(()=>[a(f,{
            type:"selection",width:"48"
          }
          ),a(f,{
            prop:"number",label:"背号",width:"72"
          }
          ),a(f,{
            prop:"name",label:"姓名","min-width":"140"
          }
          ),a(f,{
            label:"位置","min-width":"110"
          }
          ,{
            default:t(({
              row:s
            }
            )=>[i(h(Ce(s)),1)]),_:1
          }
          )]),_:1
        }
        ,8,["data","max-height"])])]),_:1
      }
      ,8,["modelValue","width","close-on-click-modal"]),a(oe,{
        modelValue:mgDlg.value,"onUpdate:modelValue":q=>mgDlg.value=q,title:`球队负责人：${mgTeam.value?.name??""}`,width:"640"
      }
      ,{
        default:t(()=>[m("div",{
          class:"owner-toolbar",style:{display:"flex",gap:"8px",marginBottom:"8px"}
        }
        ,[a(Me,{modelValue:mgPick.value,"onUpdate:modelValue":q=>mgPick.value=q,filterable:"",remote:"",clearable:"",placeholder:"搜索用户名/昵称并选择","remote-method":searchMgUsers,style:{flex:"1"}
        }
        ,{
          default:t(()=>[(r(!0),v(la,null,da(mgOpts.value,q=>(r(),v(Ne,{
            key:q.id,label:(q.username||"")+(q.nickname?"（"+q.nickname+"）":""),value:q.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue","remote-method"]),a(d,{type:"primary",disabled:mgBusy.value,onClick:doAssignMg},{
          default:t(()=>[i("指派",-1)]),_:1
        }
        ,8,["disabled","onClick"])]),a(ae,{data:mgRows.value,"max-height":320},{
          default:t(()=>[a(f,{prop:"userId",label:"用户",width:"150"},{
            default:t(({
              row:s
            }
            )=>[i((mgNames.value[s.userId]?mgNames.value[s.userId]+" ":"")+"#"+s.userId,1)]),_:1}),a(f,{prop:"status",label:"状态",width:"90"},{
            default:t(({
              row:s
            }
            )=>[i(s.status==="active"?"生效":s.status,1)]),_:1}),a(f,{prop:"createdAt",label:"绑定时间",width:"160"},{
            default:t(({
              row:s
            }
            )=>[i(h(n(ie)(s.createdAt)),1)]),_:1}),a(f,{label:"操作",width:"90"},{
            default:t(({
              row:s
            }
            )=>[a(d,{link:"",type:"danger",disabled:mgBusy.value,onClick:q=>doRemoveMg(s)},{
              default:t(()=>[i("解除",-1)]),_:1
            }
            ,8,["disabled","onClick"])]),_:1})]),_:1
        }
        ,8,["data"])])
      }
      ,8,["modelValue"]),
      // children 占位 null 与 patchFlag 16 缺一不可，缺失时弹窗打不开且无报错（Issue #327）
      a(InvitePlayerDialog,{
        modelValue:inviteDlg.value,"onUpdate:modelValue":q=>inviteDlg.value=q,teamId:inviteTeam.value?.id??null,teamName:inviteTeam.value?.name??""
      }
      ,null,16)])
    }
    
  }
  
}
),mt=va(Wa,[["__scopeId","data-v-5cac0850"]]);

export default mt;
