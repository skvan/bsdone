// Leagues —— 行为保真移植自编译产物 Leagues-BIaLS4-C（recon-gen-b3.mjs 生成，勿手改）
// Issue #751 P3 登记性偏离：表单加省/市 adcode 级联（与 Teams.js 同模式）
//               ＋「回填参赛球队默认地区」按钮（leagueApi.syncTeamRegions）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { nextTick as oe, withModifiers as ne, createElementBlock as ie, defineComponent as de, createTextVNode as s, computed as ue, toDisplayString as B, createElementVNode as x, unref as d, mergeProps as me, createBlock as D, ref as f, createVNode as t, withDirectives as fe, openBlock as C, withCtx as a, withKeys as _e, onMounted as ye, reactive as E, createCommentVNode as Ee, Fragment as Zz, renderList as Yy } from 'vue';
import { ElInputNumber as se, ElDialog as re, ElTableColumn as pe, ElInput as ce, ElFormItem as ge, ElMessage as v, ElTable as ve, ElButton as be, ElCard as we, ElMessageBox as ke, vLoading as Ve, ElSwitch as Se, ElForm as Ce, ElSelect as ys, ElOption as yo, ElCascader as Cc } from 'element-plus';
import { useMediaQuery as xe } from '../../composables/useMediaQuery';
import { formatDateYmd as Le } from '../../utils/dateExtras';
import { useSettingsStore as Te } from '../../stores/settings';
import { exportSfc as Me } from '../../utils/exportSfc';
import { leagueApi as k, regionApi as rgApi } from '../../api/business';
import { userApi as sn } from '../../api/system';
import Ue from '../../components/admin/AdminListScaffold.js';
import he from '../../components/admin/AdminPagination.js';
import { useFixedOperationColumn as ze } from '../../composables/useListTable';
import { useListTableAttrs as Be } from '../../composables/useListTable';
import { useModalClose as De } from '../../composables/useModalClose';
import { useSuperAdminTenantColumn as Ie } from '../../composables/useSuperAdminTenantColumn';
import { useSubmitLock as I } from '../../composables/useSubmitLock';
import { usePermission as Aa } from '../../composables/usePermission';
import '../../styles/legacy/leagues.css';
var Ae={
  class:"admin-page"
}
,Pe={
  class:"pagination-wrap"
}
,Fe=de({
  __name:"Leagues",setup($e){
    const{
      submitting:L,withSubmitLock:A
    }
    =I(),{
      submitting:Ne,withSubmitLock:P
    }
    =I(),{
      isSuperAdmin:F,tenantLabel:$
    }
    =Ie(),{
      hasPerm:Ab
    }
    =Aa(),N=Be(),O=ze(),R=De(),q=Te(),H=xe("(max-width: 768px)"),K=ue(()=>q.fillPageHeight&&!H.value),T=f([]),V=f(!1),g=f(!1),_=f(null),b=f(),o=E({
      name:"",nameEn:"",description:"",verified:0,sort:0,provinceAdcode:null,cityAdcode:null,regionPath:[]
    }
    ),Q={
      name:[{
        required:!0,message:"请输入联盟名称",trigger:"blur"
      }
      ],description:[{
        max:2e3,message:"描述不能超过2000字",trigger:"blur"
      }
      ]
    }
    ,w=E({
      keyword:""
    }
    ),i=E({
      page:1,pageSize:10,total:0
    }
    ),M=f("id"),U=f("asc"),applyMode=f(!1);
    function G({
      prop:n,order:e
    }
    ){
      M.value=n||"id",U.value=e==="descending"?"desc":"asc",i.page=1,u()
    }
    function h(n){
      applyMode.value=!1,_.value=n?.id??null,o.name=n?.name??"",o.nameEn=n?.nameEn??"",o.description=n?.description??"",o.verified=n?.verified?1:0,o.sort=n?.sort??0,o.provinceAdcode=n?.provinceAdcode??null,o.cityAdcode=n?.cityAdcode??null,o.regionPath=n?.provinceAdcode&&n?.cityAdcode?[n.provinceAdcode,n.cityAdcode]:[],g.value=!0,oe(()=>b.value?.clearValidate()),loadSpecialRules(_.value)
    }
    async function j(){
      await A(async()=>{
        if(b.value)try{
          const id=_.value,enabled=specialRulesEnabled.value,canWrite=Ab("business:league:specialRule")&&specialRulesLoaded.value,payload={name:o.name,nameEn:o.nameEn,description:o.description,verified:o.verified,sort:o.sort,provinceAdcode:o.provinceAdcode||null,cityAdcode:o.cityAdcode||null};
          await b.value.validate();
          if(applyMode.value){
            const e=await k.portalCreate(payload),a=e&&e.data||e||{};
            a.pending?v.success("已提交申请，待上级审核"):v.success("创建成功"),applyMode.value=!1,g.value=!1
          }
          else if(id){
            await k.update(id,payload);
            let rulesSaved=!0;
            if(canWrite)try{
              await k.updateSpecialRules(id,{
                specialRulesEnabled:enabled
              })
            }
            catch(e){
              rulesSaved=!1,v.error("联盟信息已保存，但特殊规则能力保存失败："+(e?.message??"请重试"))
            }
            rulesSaved&&v.success("修改成功"),_.value===id&&(g.value=!1)
          }
          else{
            const e=await k.create(payload),a=e&&e.data||e||{};
            a.pending?v.success("已提交申请，待上级审核"):v.success("新增成功"),g.value=!1
          }
          u()
        }
        catch(n){
          v.error(n?.message||"保存失败")
        }
        
      }
      )
    }
    function hApply(){
      h(),applyMode.value=!0
    }
    async function JDissolve(n){
      try{
        await ke.confirm(`确定要解散联盟「${n.name}」吗？需先解散联盟内球队；解散后联盟不可用（数据留存）。`,"解散确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      try{
        await k.delete(n.id),v.success("已解散"),u()
      }
      catch(e){
        v.error(e?.message||"解散失败")
      }
    }
    async function J(n){
      await P(async()=>{
        try{
          await ke.confirm(`确定要删除联盟「${n.name}」吗？需先解散联盟内球队；删除后联盟不可用（数据留存）。`,"删除确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await k.delete(n.id),v.success("删除成功"),u()
        }
        catch(e){
          e!=="cancel"&&v.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    async function JReturn(n){
      await P(async()=>{
        try{
          await ke.confirm(`确定要删除联盟「${n.name}」吗？删除后将从本租户运营面移除。`,"删除确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          ),await k.delete(n.id),v.success("删除成功"),u()
        }
        catch(e){
          e!=="cancel"&&v.error(e?.message||"删除失败")
        }
        
      }
      )
    }
    // ---- 建盟申请审核（建盟链路批次①）----
    const reqDlg=f(!1),reqRows=f([]),reviewing=f(!1);
    async function openRequests(){
      reqDlg.value=!0,await loadRequests()
    }
    async function loadRequests(){
      try{
        const{
          list:n
        }
        =await k.pendingCreateRequests({
          page:1,pageSize:50
        }
        );
        reqRows.value=n??[]
      }
      catch(e){
        v.error(e?.message||"加载失败")
      }
    }
    async function approveReq(n){
      if(reviewing.value)return;
      try{
        await ke.confirm(`通过后将立即创建联盟「${n.name}」并授权申请人为主办方，确认？`,"审核通过",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      reviewing.value=!0;
      try{
        await k.approveCreateRequest(n.id),v.success("已通过并授权主办方"),await loadRequests(),u()
      }
      catch(e){
        v.error(e?.message||"操作失败")
      }
      finally{
        reviewing.value=!1
      }
    }
    async function rejectReq(n){
      if(reviewing.value)return;
      let e;
      try{
        ({
          value:e
        }
        =await ke.prompt("请输入驳回原因（≤500 字）","驳回申请",{
          confirmButtonText:"确定",cancelButtonText:"取消",inputValidator:t=>t&&t.length<=500||"原因必填且≤500字"
        }
        ))
      }
      catch{
        return
      }
      reviewing.value=!0;
      try{
        await k.rejectCreateRequest(n.id,e),v.success("已驳回"),await loadRequests()
      }
      catch(t){
        v.error(t?.message||"操作失败")
      }
      finally{
        reviewing.value=!1
      }
    }
    // ---- 联盟主办方管理（建盟链路批次②）----
    const ownDlg=f(!1),ownRows=f([]),ownLeague=f(null),pickUser=f(null),userOpts=f([]),ownBusy=f(!1),ownNames=f({});
    const GD={ADMIN_ASSIGN:"管理员指派",SELF_CREATE:"自助创建"},SD={active:"生效",inactive:"已解除"};
    async function openOwners(n){
      ownLeague.value=n,ownDlg.value=!0,pickUser.value=null,await Promise.all([loadOwners(),searchUsers("")])
    }
    async function resolveNames(){
      const n={...ownNames.value};
      await Promise.all(ownRows.value.map(async e=>{
        if(n[e.userId])return;
        try{
          const t=await sn.get(e.userId);n[e.userId]=t?.nickname||t?.username||""
        }
        catch{
          
        }
      }
      )),ownNames.value=n
    }
    async function loadOwners(){
      try{
        ownRows.value=await k.owners(ownLeague.value.id)??[],await resolveNames()
      }
      catch(e){
        v.error(e?.message||"加载失败")
      }
    }
    async function searchUsers(n){
      try{
        const{
          list:e
        }
        =await sn.list({
          keyword:n||void 0,page:1,pageSize:20
        }
        );
        userOpts.value=e??[]
      }
      catch{
        userOpts.value=[]
      }
    }
    async function doAssign(){
      if(ownBusy.value)return;
      const n=pickUser.value;
      if(!n){
        v.warning("请先选择用户");return
      }
      try{
        await ke.confirm(`确认指派用户 #${n} 为联盟「${ownLeague.value.name}」主办方？`,"指派确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      ownBusy.value=!0;
      try{
        await k.assignOwner(ownLeague.value.id,n),v.success("已指派"),pickUser.value=null,await loadOwners()
      }
      catch(e){
        v.error(e?.message||"指派失败")
      }
      finally{
        ownBusy.value=!1
      }
    }
    async function doRevoke(n){
      if(ownBusy.value)return;
      try{
        await ke.confirm(`确认解除${(ownNames.value[n.userId]?"「"+ownNames.value[n.userId]+"」 ":"")}用户 #${n.userId} 的主办方绑定？`,"解除确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      ownBusy.value=!0;
      try{
        await k.revokeOwner(ownLeague.value.id,n.userId),v.success("已解除"),await loadOwners()
      }
      catch(e){
        v.error(e?.message||"解除失败")
      }
      finally{
        ownBusy.value=!1
      }
    }
    // ---- 联赛特殊规则收费能力（Issue #275/#429）：编辑表单内联开关 ----
    const specialRulesEnabled=f(!1),specialRulesLoaded=f(!1),specialRulesLoading=f(!1);
    let specialRulesRequestSeq=0;
    async function loadSpecialRules(n){
      const e=++specialRulesRequestSeq;
      specialRulesEnabled.value=!1,specialRulesLoaded.value=!1,specialRulesLoading.value=!1;
      if(!n||!Ab("business:league:specialRule"))return;
      specialRulesLoading.value=!0;
      const t=await k.specialRules(n);
      // 快速连开不同联赛时，只接受最后一次请求的响应
      if(e!==specialRulesRequestSeq||_.value!==n)return;
      if(t?.rules){
        specialRulesEnabled.value=t.rules.specialRulesEnabled===!0,specialRulesLoaded.value=!0
      }
      specialRulesLoading.value=!1;
    }
    // ---- Issue #751 P3：省/市 adcode 级联（复制 Teams.js 模式：懒加载 regionApi.chinaChildren） ----
    const regionCascaderProps={lazy:!0,lazyLoad:async(n,e2)=>{try{const s2=0===n.level?void 0:String(n.value),r=await rgApi.chinaChildren(s2);e2(r.map(c=>({value:c.adcode,label:c.name,leaf:c.level>=2})))}catch{e2([])}}};
    function onRegionChange(n){
      const e2=Array.isArray(n)?n:[];
      o.regionPath=e2,o.provinceAdcode=e2[0]??null,o.cityAdcode=e2[1]??null;
    }
    // ---- Issue #751 P3：参赛球队地区回填（默认值语义，绝不覆盖；幂等可重复执行） ----
    // 评审 Minor 1/2：启用判定=编辑态取列表行库值（该联盟在列表行数据中的省/市 adcode，不读表单未保存态），
    //                 且省、市均非空才启用（对齐后端 syncTeamRegions 守卫：任一为空即 400 region.league.no-adcode）
    const syncBusy=f(!1);
    function canSyncRegions(){
      if(!_.value)return !1;
      const row=(T.value||[]).find(r2=>r2.id===_.value);
      return !!(row?.provinceAdcode&&row?.cityAdcode)
    }
    async function doSyncTeamRegions(){
      if(syncBusy.value||!_.value)return;
      try{
        await ke.confirm("将把联盟已保存的省/市地区回填给「未登记地区」的参赛球队；已有地区的球队会跳过，不会被覆盖。确认执行？","回填确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      syncBusy.value=!0;
      try{
        const r=await k.syncTeamRegions(_.value),uc=r?.updatedCount??(r?.updated?.length??0),sc=r?.skippedCount??(r?.skipped?.length??0);
        await ke.alert(`已回填 ${uc} 支球队的默认地区，跳过 ${sc} 支已有地区的球队；可重复执行，不会覆盖已有地区。`,"回填完成",{
          confirmButtonText:"知道了"
        }
        )
      }
      catch(e){
        v.error(e?.message||"回填失败")
      }
      finally{
        syncBusy.value=!1
      }
    }
    function S(){
      i.page=1,u()
    }
    function W(){
      w.keyword="",i.page=1,u()
    }
    async function u(){
      V.value=!0;
      const{
        list:n,total:e
      }
      =await k.list({
        page:i.page,pageSize:i.pageSize,keyword:w.keyword||void 0,sortProp:M.value,sortOrder:U.value
      }
      );
      T.value=n,i.total=e,V.value=!1
    }
    return ye(()=>u()),(n,e)=>{
      const m=be,y=ce,p=ge,z=Ce,r=pe,X=ve,Y=we,Z=Se,ee=se,te=re,ae=Ve;
      return C(),ie("div",Ae,[t(Y,null,{
        header:a(()=>[e[12]||(e[12]=x("span",null,"联盟管理",-1)),d(Ab)("business:league:create")?(C(),D(m,{
          key:0,type:"primary",style:{
            float:"right"
          }
          ,onClick:e[0]||(e[0]=l=>h())
        }
        ,{
          default:a(()=>[...e[11]||(e[11]=[s("新增联盟",-1)])]),_:1
        }
        )):Ee("",!0),d(Ab)("business:league:requestReview")?(C(),D(m,{
          key:9,type:"default",style:{float:"right",marginRight:"8px"},onClick:R3=>openRequests()
        }
        ,{
          default:a(()=>[s("建盟申请",-1)]),_:1
        }
        )):Ee("",!0),d(Ab)("business:league:apply")&&!d(Ab)("business:league:create")?(C(),D(m,{
          key:10,type:"default",style:{float:"right",marginRight:"8px"},onClick:R4=>hApply()
        }
        ,{
          default:a(()=>[s("申请成立联盟",-1)]),_:1
        }
        )):Ee("",!0)]),default:a(()=>[t(Ue,{
          class:"league-list-scaffold","fill-mode":K.value
        }
        ,{
          filters:a(()=>[t(z,{
            inline:!0,class:"query-form",onSubmit:ne(S,["prevent"])
          }
          ,{
            default:a(()=>[t(p,{
              label:"关键词"
            }
            ,{
              default:a(()=>[t(y,{
                modelValue:w.keyword,"onUpdate:modelValue":e[1]||(e[1]=l=>w.keyword=l),placeholder:"联盟名称",clearable:"",style:{
                  width:"180px"
                }
                ,onKeyup:_e(S,["enter"])
              }
              ,null,8,["modelValue"])]),_:1
            }
            ),t(p,null,{
              default:a(()=>[t(m,{
                type:"primary",onClick:S
              }
              ,{
                default:a(()=>[...e[13]||(e[13]=[s("查询",-1)])]),_:1
              }
              ),t(m,{
                onClick:W
              }
              ,{
                default:a(()=>[...e[14]||(e[14]=[s("重置",-1)])]),_:1
              }
              )]),_:1
            }
            )]),_:1
          }
          )]),default:a(({
            tableMaxHeight:l
          }
          )=>[fe((C(),D(X,me(d(N),{
            "max-height":l,data:T.value,"default-sort":{
              prop:"id",order:"ascending"
            }
            ,onSortChange:G
          }
          ),{
            default:a(()=>[t(r,{
              prop:"id",label:"ID",width:"80",sortable:""
            }
            ),d(F)?(C(),D(r,{
              key:0,label:"所属租户",width:"120","show-overflow-tooltip":""
            }
            ,{
              default:a(({
                row:c
              }
              )=>[s(B(d($)(c.tenantId)),1)]),_:1
            }
            )):Ee("",!0),t(r,{
              prop:"name",label:"联盟名称","min-width":"140"
            }
            ),t(r,{
              prop:"nameEn",label:"英文名",width:"180"
            }
            ),t(r,{
              prop:"description",label:"描述","min-width":"160","show-overflow-tooltip":""
            }
            ),t(r,{
              prop:"sort",label:"排序",width:"80"
            }
            ),t(r,{
              prop:"createdAt",label:"创建时间",width:"160"
            }
            ,{
              default:a(({
                row:c
              }
              )=>[s(B(d(Le)(c.createdAt)),1)]),_:1
            }
            ),t(r,{
              label:"操作","min-width":"60",fixed:d(O),"class-name":"col-operation"
            }
            ,{
              default:a(({
                row:c
              }
              )=>[t(m,{
                link:"",type:"primary",onClick:le=>h(c)
              }
              ,{
                default:a(()=>[...e[15]||(e[15]=[s("编辑",-1)])]),_:1
              }
              ,8,["onClick"]),d(Ab)("business:league:delete")?(C(),D(m,{
                key:0,link:"",type:"danger",onClick:le=>J(c)
              }
              ,{
                default:a(()=>[...e[16]||(e[16]=[s("删除",-1)])]),_:1
              }
              ,8,["onClick"])):Ee("",!0),d(Ab)("business:league:return")&&!d(Ab)("business:league:delete")?(C(),D(m,{
                key:1,link:"",type:"warning",onClick:le=>JReturn(c)
              }
              ,{
                default:a(()=>[...e[20]||(e[20]=[s("删除",-1)])]),_:1
              }
              ,8,["onClick"])):Ee("",!0),d(Ab)("business:league:owners")?(C(),D(m,{
                key:2,link:"",type:"primary",onClick:R4=>openOwners(c)
              }
              ,{
                default:a(()=>[s("主办方",-1)]),_:1
              }
              ,8,["onClick"])):Ee("",!0),d(Ab)("business:league:dissolve")?(C(),D(m,{
                key:3,link:"",type:"danger",onClick:R4=>JDissolve(c)
              }
              ,{
                default:a(()=>[s("解散",-1)]),_:1
              }
              ,8,["onClick"])):Ee("",!0)]),_:1
            }
            ,8,["fixed"])]),_:1
          }
          ,16,["max-height","data"])),[[ae,V.value]])]),pagination:a(()=>[x("div",Pe,[t(he,{
            "current-page":i.page,"onUpdate:currentPage":e[2]||(e[2]=l=>i.page=l),"page-size":i.pageSize,"onUpdate:pageSize":e[3]||(e[3]=l=>i.pageSize=l),total:i.total,onChange:u
          }
          ,null,8,["current-page","page-size","total"])])]),_:1
        }
        ,8,["fill-mode"])]),_:1
      }
      ),t(te,{
        modelValue:g.value,"onUpdate:modelValue":e[10]||(e[10]=l=>g.value=l),title:_.value?"编辑联盟":applyMode.value?"申请成立联盟":"新增联盟",width:"480","close-on-click-modal":d(R)
      }
      ,{
        footer:a(()=>[t(m,{
          onClick:e[9]||(e[9]=l=>g.value=!1)
        }
        ,{
          default:a(()=>[...e[18]||(e[18]=[s("取消",-1)])]),_:1
        }
        ),t(m,{
          type:"primary",loading:d(L),disabled:d(L)||d(specialRulesLoading),onClick:j
        }
        ,{
          default:a(()=>[...e[19]||(e[19]=[s("确定",-1)])]),_:1
        }
        ,8,["loading","disabled"])]),default:a(()=>[t(z,{
          ref_key:"formRef",ref:b,model:o,rules:Q,"label-width":"110px"
        }
        ,{
          default:a(()=>[t(p,{
            label:"联盟名称",prop:"name"
          }
          ,{
            default:a(()=>[t(y,{
              modelValue:o.name,"onUpdate:modelValue":e[4]||(e[4]=l=>o.name=l),placeholder:"如：示例联盟"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),t(p,{
            label:"英文名"
          }
          ,{
            default:a(()=>[t(y,{
              modelValue:o.nameEn,"onUpdate:modelValue":e[5]||(e[5]=l=>o.nameEn=l),placeholder:"如：Demo League"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),t(p,{
            label:"描述"
          }
          ,{
            default:a(()=>[t(y,{
              modelValue:o.description,"onUpdate:modelValue":e[6]||(e[6]=l=>o.description=l),type:"textarea",rows:3,placeholder:"联盟简介，最多2000字",maxlength:"2000","show-word-limit":""
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),t(p,{
            label:"平台认证"
          }
          ,{
            default:a(()=>[t(Z,{
              modelValue:o.verified,"onUpdate:modelValue":e[7]||(e[7]=l=>o.verified=l),"active-value":1,"inactive-value":0
            }
            ,null,8,["modelValue"]),e[17]||(e[17]=x("span",{
              class:"form-hint"
            }
            ,"开启后门户该联盟名称显示蓝色认证对勾",-1))]),_:1
          }
          ),t(p,{
            label:"排序"
          }
          ,{
            default:a(()=>[t(ee,{
              modelValue:o.sort,"onUpdate:modelValue":e[8]||(e[8]=l=>o.sort=l),min:0
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),t(p,{
            label:"所在地区"
          }
          ,{
            default:a(()=>[t(Cc,{
              modelValue:o.regionPath,"onUpdate:modelValue":onRegionChange,props:regionCascaderProps,clearable:"",placeholder:"请选择省、市"
            }
            ,null,8,["modelValue"])]),_:1
          }
          ),_.value?(C(),D(p,{
            key:1,label:"参赛球队地区"
          }
          ,{
            default:a(()=>[t(m,{
              disabled:!canSyncRegions()||syncBusy.value,onClick:doSyncTeamRegions
            }
            ,{
              default:a(()=>[s("回填参赛球队默认地区")]),_:1
            }
            ,8,["disabled","onClick"]),x("span",{
              class:"form-hint"
            }
            ,canSyncRegions()?"把联盟已保存的省/市地区回填给未登记地区的参赛球队；已有地区的球队不会改动":"请先选择联盟所在省与市并保存后再回填",-1)]),_:1
          }
          )):Ee("",!0),d(Ab)("business:league:specialRule")&&_.value?(C(),D(p,{
            key:0,label:"特殊规则能力"
          }
          ,{
            default:a(()=>[t(Z,{
              modelValue:specialRulesEnabled.value,"onUpdate:modelValue":R5=>specialRulesEnabled.value=R5,disabled:!specialRulesLoaded.value||d(L)
            }
            ,null,8,["modelValue","disabled"]),x("span",{
              class:"form-hint"
            }
            ,specialRulesLoading.value?"正在读取特殊规则能力...":specialRulesLoaded.value?"开启后该联盟可配置赛事级特殊规则；关闭后新建赛事不再提供开关，已配置赛事保留":"规则能力加载失败，请重新打开编辑",-1)]),_:1
          })):Ee("",!0)]),_:1
        }
        ,8,["model"])]),_:1
      }
      ,8,["modelValue","title","close-on-click-modal"]),t(te,{
        modelValue:reqDlg.value,"onUpdate:modelValue":R2=>reqDlg.value=R2,title:"建盟申请审核",width:"720"
      }
      ,{
        default:a(()=>[t(X,{data:reqRows.value,"max-height":380},{
          default:a(()=>[t(r,{prop:"id",label:"ID",width:"70"}),t(r,{prop:"name",label:"联盟名称","min-width":"160"}),t(r,{prop:"nameEn",label:"英文名",width:"140"}),t(r,{prop:"applicantUserId",label:"申请人ID",width:"90"}),t(r,{prop:"createdAt",label:"申请时间",width:"160"},{
            default:a(({
              row:cr
            }
            )=>[s(B(d(Le)(cr.createdAt)),1)]),_:1}),t(r,{label:"操作",width:"150"},{
            default:a(({
              row:cr
            }
            )=>[t(m,{link:"",type:"primary",disabled:reviewing.value,onClick:R2=>approveReq(cr)},{
              default:a(()=>[s("通过",-1)]),_:1
            }
            ,8,["disabled","onClick"]),t(m,{link:"",type:"danger",disabled:reviewing.value,onClick:R2=>rejectReq(cr)},{
              default:a(()=>[s("驳回",-1)]),_:1
            }
            ,8,["disabled","onClick"])]),_:1})]),_:1
        }
        ,8,["data"])])
      }
      ,8,["modelValue"]),t(te,{
        modelValue:ownDlg.value,"onUpdate:modelValue":R4=>ownDlg.value=R4,title:`联盟主办方：${ownLeague.value?.name??""}`,width:"640"
      }
      ,{
        default:a(()=>[x("div",{
          class:"owner-toolbar",style:{display:"flex",gap:"8px",marginBottom:"8px"}
        }
        ,[t(ys,{modelValue:pickUser.value,"onUpdate:modelValue":R4=>pickUser.value=R4,filterable:"",remote:"",clearable:"",placeholder:"搜索用户名/昵称并选择","remote-method":searchUsers,style:{flex:"1"}
        }
        ,{
          default:a(()=>[(C(!0),ie(Zz,null,Yy(userOpts.value,R4=>(C(),D(yo,{
            key:R4.id,label:(R4.username||"")+(R4.nickname?"（"+R4.nickname+"）":""),value:R4.id
          }
          ,null,8,["label","value"]))),128))]),_:1
        }
        ,8,["modelValue","remote-method"]),t(m,{type:"primary",disabled:ownBusy.value,onClick:doAssign},{
          default:a(()=>[s("指派",-1)]),_:1
        }
        ,8,["disabled","onClick"])]),t(X,{data:ownRows.value,"max-height":320},{
          default:a(()=>[t(r,{prop:"userId",label:"用户",width:"150"},{
            default:a(({
              row:cr
            }
            )=>[s((ownNames.value[cr.userId]?ownNames.value[cr.userId]+" ":"")+"#"+cr.userId,1)]),_:1}),t(r,{prop:"grantSource",label:"来源",width:"120"},{
            default:a(({
              row:cr
            }
            )=>[s(GD[cr.grantSource]??cr.grantSource,1)]),_:1}),t(r,{prop:"status",label:"状态",width:"90"},{
            default:a(({
              row:cr
            }
            )=>[s(SD[cr.status]??cr.status,1)]),_:1}),t(r,{prop:"createdAt",label:"绑定时间",width:"160"},{
            default:a(({
              row:cr
            }
            )=>[s(B(d(Le)(cr.createdAt)),1)]),_:1}),t(r,{label:"操作",width:"90"},{
            default:a(({
              row:cr
            }
            )=>[t(m,{link:"",type:"danger",disabled:ownBusy.value,onClick:R4=>doRevoke(cr)},{
              default:a(()=>[s("解除",-1)]),_:1
            }
            ,8,["disabled","onClick"])]),_:1})]),_:1
        }
        ,8,["data"])])
      }
      ,8,["modelValue"])
      ])
    }
    
  }
  
}
),et=Me(Fe,[["__scopeId","data-v-ef171b03"]]);

export default et;
