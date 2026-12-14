// Games —— 行为保真移植自编译产物 Games-hf0KcVGj（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as As, ElImage as Ms, ElInputNumber as Ds, ElDialog as Ma, ElCol as Gs, ElDrawer as Ws, ElDivider as Fs, ElRadioButton as Ks, ElDatePicker as xs, ElIcon as po, ElRow as js, ElRadio as qs, ElTableColumn as Da, ElInput as Xs, ElFormItem as co, ElMessage as J, ElCheckbox as vo, ElTable as Ga, ElTabs as Zs, ElOption as Wa, ElLoading as $s, ElButton as sa, ElTabPane as ei, ElCard as ho, ElSelect as Fa, ElMessageBox as dt, ElTag as fo, vLoading as ni, ElButtonGroup as oi, ElSwitch as si, ElTooltip as bo, ElAlert as ri, ElSlider as ui, ElForm as yo } from 'element-plus';
import { nextTick as _e, createElementBlock as d, defineComponent as oa, createTextVNode as R, computed as M, toDisplayString as y, createElementVNode as I, unref as Y, normalizeClass as sl, mergeProps as Pt, createBlock as V, ref as P, createVNode as s, withDirectives as Js, openBlock as a, useModel as Qs, withCtx as o, Fragment as C, watch as Oe, onMounted as li, renderList as me, onBeforeUnmount as ai, reactive as aa, createCommentVNode as j } from 'vue';
import { Trophy as ti, Rank as ut } from '@element-plus/icons-vue';
import { useI18n as di } from 'vue-i18n';
import { onBeforeRouteLeave as mi, useRouter as pi, useRoute as ci } from 'vue-router';
import { mergePropValues as Ys } from '../../utils/vnodeProps';
import { useLiveGameText } from '../../composables/useLiveGameText';
import { useMediaQuery as ii } from '../../composables/useMediaQuery';
import { fetchAllPages as vi } from '../../api/request';
import { totalInningsPitched as Zn } from '../../utils/inningsFormat';
import { inningsToDecimal as hi } from '../../utils/inningsFormat';
import { formatInningsPitched as $n } from '../../utils/inningsFormat';
import { formatDateTimeYmd as za } from '../../utils/dateExtras';
import { useAppConfigStore as fi } from '../../stores/appConfig';
import { toSafeString as Re } from '../../utils/textFormat';
import { exportSfc as ia } from '../../utils/exportSfc';
import mt from 'sortablejs';
import { useTabsStore as bi } from '../../stores/tabs';
import { gameStatsApi as eo } from '../../api/business';
import { playerApi as La } from '../../api/business';
import { eventApi as to } from '../../api/business';
import { fetchAllStadiums as yi } from '../../api/business';
import { fetchPlayersByTeam as Je } from '../../api/business';
import { gameApi as il } from '../../api/business';
import { teamApi as gi } from '../../api/business';
// 排赛候选球队（Issue #318 决策 8/11）：建/编比赛主客队候选改走赛事口径端点
import { eventRegistrationApi } from '../../api/business';
import GameStageFields from '../../components/admin/GameStageFields.vue';
// 无提示取名（兜底展示用）：fetchResult 失败不弹全局错误提示
import { fetchResult } from '../../api/request';
import { lineupTemplateApi as lo } from '../../api/business';
import { useTenantRouter as ki } from '../../composables/useTenantRouter';
import { useListTableAttrs as go } from '../../composables/useListTable';
import { useFixedOperationColumn as Vi } from '../../composables/useListTable';
import { DEFAULT_SORT_GAME_TIME as _i } from '../../composables/useListTable';
import { DEFAULT_SORT as wi } from '../../composables/useListTable';
import { useModalClose as Ii } from '../../composables/useModalClose';
import { useSubmitLock as Si } from '../../composables/useSubmitLock';
import { formatGameStatusLabel as Ti } from '../../utils/dateExtras';
import { usePermission as ko } from '../../composables/usePermission';
// #40：快速记录入口闸门（saveResult 权限 OR quick_record 功能＋球队绑定，拍板口径见 utils/quickRecordGate.js）
import { useAuthStore } from '../../stores/auth';
import { hasQuickRecordGate } from '../../utils/quickRecordGate';
import { makeStatKey as Ci } from '../../utils/gamePlayerStat';
import { inferPitchAbState as inferPitchAb, syncAutoPitchAb as syncPitchAb, toSavePitchAb as savePitchAb } from '../../utils/pitchAbState';
import { createBatterStatDefaults as Xe } from '../../utils/gamePlayerStat';
import { makeStatRowKey as X } from '../../utils/gamePlayerStat';
import { createPitcherStatDefaults as Tl } from '../../utils/gamePlayerStat';
import { isLegacyPositionLabel as Hi } from '../../utils/gamePlayerStat';
import { isPitcherFlag as Qe } from '../../utils/gamePlayerStat';
import { mergeResultFieldingRows } from '../../utils/gameResultFieldingMerge';
import {
  groupFieldingPositionRows,
  applyFieldingPositionTotals,
  buildFieldingPlayerParts,
  positionOptions,
  validateFieldingPositionRows
} from '../../utils/gameResultFieldingPositions';
import { inningsToOuts as resultInningsToOuts } from '../../utils/inningsFormat';
import { formatPosition as Ui } from '../../utils/playerOptions';
import { formatHand as ao } from '../../utils/playerOptions';
import { POSITION_LABELS as Pi } from '../../utils/playerOptions';
import { clearLiveRecords as Ri } from '../../utils/liveGameStorage';
import { nonZeroPitcherFields } from '../../utils/pitcherStatRemaining';
import PitcherTransferDialog from '../../components/admin/PitcherTransferDialog.vue';
import GameEarnedRunReviewPanel from '../../components/admin/GameEarnedRunReviewPanel.vue';
import LiveGameFieldingAdjustmentPanel from '../../components/admin/LiveGameFieldingAdjustmentPanel.vue';
import GameRevisionAuditPanel from '../../components/admin/GameRevisionAuditPanel.vue';
import GameStatBaseDiffPanel from '../../components/admin/GameStatBaseDiffPanel.vue';
import GameAdjustmentLedgerPanel from '../../components/admin/GameAdjustmentLedgerPanel.vue';
import GameIdentityTransferPanel from '../../components/admin/GameIdentityTransferPanel.vue';
import { downloadBlob as Oi } from '../../utils/gameDetailCollage';
import { captureGamesCollage as Ei } from '../../utils/gameDetailCollage';
import { canvasToBlob as Aa } from '../../utils/gameDetailCollage';
import { getRosterSizeRange as no } from '../../utils/starterFieldingValidation';
import { validateStarterRows as Ni } from '../../utils/starterFieldingValidation';
import { normalizePositionInput as na } from '../../utils/starterFieldingValidation';
import { POSITION_ORDER as zi } from '../../utils/starterFieldingValidation';
import GameFieldingTable from '../../components/admin/GameFieldingTable.vue';
import '../../styles/legacy/games.css';
var Li={
  class:"dialog-tip"
}
,Ai={
  key:0,class:"jpeg-row"
}
,Mi={
  key:0,class:"dirty-hint"
}
,Di={
  class:"dialog-actions"
}
,Gi={
  key:1,class:"preview-box"
}
,Wi={
  class:"preview-scroll"
}
,Fi=oa({
  __name:"GameCollageDialog",props:Ys({
    urls:{
      
    }
    ,filenameBase:{
      
    }
    
  }
  ,{
    modelValue:{
      type:Boolean,default:!1
    }
    ,modelModifiers:{
      
    }
    
  }
  ),emits:["update:modelValue"],setup(fe){
    const Be=fe,ie=Qs(fe,"modelValue"),we=fi();
    function Ee(){
      const pe=Math.max(320,Number(we.portalContentMaxWidth)||1440);
      return we.portalLayoutWidthMode==="boxed"?Math.min(4096,Math.max(960,Math.round(pe+120))):Math.min(4096,Math.max(1440,pe,1680))
    }
    const Ie=P(!0),ve=P("follow"),ze=P(0),Se=P(2),Q=P("png"),$=P(92),q=P(!1),he=P(!1);
    let ce=null;
    const re=P(""),Ue=P(!1),tt=M(()=>re.value?[re.value]:[]);
    function ae(){
      re.value&&(URL.revokeObjectURL(re.value),re.value="")
    }
    function ge(){
      Ue.value=!!ce
    }
    Oe([()=>Be.urls,ze,Se,Ie,ve],()=>{
      ge()
    }
    ),Oe(Q,()=>{
      Ue.value=!!ce
    }
    ),Oe($,()=>{
      Q.value==="jpeg"&&(Ue.value=!!ce)
    }
    );
    function pt(){
      ae(),ce=null,Ue.value=!1,q.value=!1,he.value=!1,Ie.value=!0,ve.value="follow"
    }
    function K(){
      return Be.urls.map(pe=>{
        try{
          const z=new URL(pe);
          return Ie.value?z.searchParams.delete("hideGameMetaStaff"):z.searchParams.set("hideGameMetaStaff","1"),ve.value==="light"||ve.value==="dark"?z.searchParams.set("captureTheme",ve.value):z.searchParams.delete("captureTheme"),z.href
        }
        catch{
          return pe
        }
        
      }
      )
    }
    async function ne(){
      if(!Be.urls.length){
        J.warning("没有可拼图的比赛地址");
        return
      }
      q.value=!0,ae(),ce=null,Ue.value=!1;
      const pe=$s.service({
        lock:!0,text:`正在截图 0/${Be.urls.length}…`,background:"rgba(0, 0, 0, 0.35)"
      }
      );
      try{
        const z=await Ei(K(),{
          gap:ze.value,scale:Se.value,iframeWidthPx:Ee(),onProgress:(Le,Ge)=>{
            pe.setText?.(`正在截图 ${Le}/${Ge}…`)
          }
          
        }
        );
        ce=z;
        const Ke=await Aa(z,{
          mimeType:"image/png"
        }
        );
        re.value=URL.createObjectURL(Ke),J.success("预览已生成")
      }
      catch(z){
        console.error(z),J.error(z?.message||"生成预览失败")
      }
      finally{
        pe.close(),q.value=!1
      }
      
    }
    const rl=M(()=>Be.filenameBase.replace(/[/\\?%*:|"<>]/g,"_").slice(0,80)||"比赛拼图");
    async function lt(){
      if(!ce){
        J.warning("请先生成预览");
        return
      }
      he.value=!0;
      try{
        let pe,z;
        if(Q.value==="png")pe=await Aa(ce,{
          mimeType:"image/png"
        }
        ),z="png";
        else{
          const Ke=$.value/100;
          pe=await Aa(ce,{
            mimeType:"image/jpeg",quality:Ke
          }
          ),z="jpg"
        }
        Oi(pe,`${rl.value}_${Date.now()}.${z}`),J.success("已开始下载")
      }
      catch(pe){
        console.error(pe),J.error(pe?.message||"下载失败")
      }
      finally{
        he.value=!1
      }
      
    }
    return(pe,z)=>{
      const Ke=vo,Le=co,Ge=qs,Rt=As,Ae=Ks,Ze=Wa,We=Fa,ct=ui,vt=yo,ht=sa,ul=Ms,Ot=Ma;
      return a(),V(Ot,{
        modelValue:ie.value,"onUpdate:modelValue":z[7]||(z[7]=be=>ie.value=be),title:"一键拼图",width:"min(92vw, 880px)",class:"game-collage-dialog","append-to-body":"","align-center":"",overflow:"","destroy-on-close":"",onClosed:pt
      }
      ,{
        footer:o(()=>[s(ht,{
          onClick:z[6]||(z[6]=be=>ie.value=!1)
        }
        ,{
          default:o(()=>[...z[27]||(z[27]=[R("关闭",-1)])]),_:1
        }
        )]),default:o(()=>[I("p",Li,"【截图所见即所得】将按列表勾选顺序截取前台比赛详情，共 "+y(fe.urls.length)+" 场。",1),s(vt,{
          "label-position":"top",class:"collage-form"
        }
        ,{
          default:o(()=>[s(Le,{
            label:"截图内容"
          }
          ,{
            default:o(()=>[s(Ke,{
              modelValue:Ie.value,"onUpdate:modelValue":z[0]||(z[0]=be=>Ie.value=be)
            }
            ,{
              default:o(()=>[...z[8]||(z[8]=[R("显示附加信息（记录员、裁判、观众人数）",-1)])]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),s(Le,{
            label:"截图主题",class:"collage-form-item--fluid"
          }
          ,{
            default:o(()=>[s(Rt,{
              modelValue:ve.value,"onUpdate:modelValue":z[1]||(z[1]=be=>ve.value=be),class:"capture-theme-radio"
            }
            ,{
              default:o(()=>[s(Ge,{
                value:"follow"
              }
              ,{
                default:o(()=>[...z[9]||(z[9]=[R("跟随门户当前设置",-1)])]),_:1
              }
              ),s(Ge,{
                value:"light"
              }
              ,{
                default:o(()=>[...z[10]||(z[10]=[R("浅色",-1)])]),_:1
              }
              ),s(Ge,{
                value:"dark"
              }
              ,{
                default:o(()=>[...z[11]||(z[11]=[R("深色",-1)])]),_:1
              }
              )]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),s(Le,null,{
            label:o(()=>[...z[12]||(z[12]=[I("span",null,"拼图间隙（两场截图之间）",-1)])]),default:o(()=>[s(Rt,{
              modelValue:ze.value,"onUpdate:modelValue":z[2]||(z[2]=be=>ze.value=be),class:"gap-radio-group"
            }
            ,{
              default:o(()=>[s(Ae,{
                value:-8
              }
              ,{
                default:o(()=>[...z[13]||(z[13]=[R("重叠 8px",-1)])]),_:1
              }
              ),s(Ae,{
                value:-5
              }
              ,{
                default:o(()=>[...z[14]||(z[14]=[R("重叠 5px",-1)])]),_:1
              }
              ),s(Ae,{
                value:0
              }
              ,{
                default:o(()=>[...z[15]||(z[15]=[R("无留白",-1)])]),_:1
              }
              ),s(Ae,{
                value:8
              }
              ,{
                default:o(()=>[...z[16]||(z[16]=[R("小 8px",-1)])]),_:1
              }
              ),s(Ae,{
                value:16
              }
              ,{
                default:o(()=>[...z[17]||(z[17]=[R("中 16px",-1)])]),_:1
              }
              ),s(Ae,{
                value:24
              }
              ,{
                default:o(()=>[...z[18]||(z[18]=[R("大 24px",-1)])]),_:1
              }
              ),s(Ae,{
                value:40
              }
              ,{
                default:o(()=>[...z[19]||(z[19]=[R("特大 40px",-1)])]),_:1
              }
              )]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),s(Le,null,{
            label:o(()=>[...z[20]||(z[20]=[I("span",null,"每页截图清晰度",-1),I("span",{
              class:"field-hint"
            }
            ,"（html2canvas 缩放，越大越清晰、越慢、预览与文件越大）",-1)])]),default:o(()=>[s(We,{
              modelValue:Se.value,"onUpdate:modelValue":z[3]||(z[3]=be=>Se.value=be),style:{
                width:"100%","max-width":"360px"
              }
              ,onChange:ge
            }
            ,{
              default:o(()=>[s(Ze,{
                value:1,label:"标准 (1×) — 较快"
              }
              ),s(Ze,{
                value:1.5,label:"较好 (1.5×)"
              }
              ),s(Ze,{
                value:2,label:"高清 (2×) — 推荐"
              }
              ),s(Ze,{
                value:2.5,label:"很高 (2.5×)"
              }
              ),s(Ze,{
                value:3,label:"超清 (3×) — 较慢"
              }
              )]),_:1
            }
            ,8,["modelValue"])]),_:1
          }
          ),s(Le,{
            label:"下载文件格式与压缩",class:"collage-form-item--fluid"
          }
          ,{
            default:o(()=>[s(Rt,{
              modelValue:Q.value,"onUpdate:modelValue":z[4]||(z[4]=be=>Q.value=be),class:"export-format-row"
            }
            ,{
              default:o(()=>[s(Ge,{
                value:"png"
              }
              ,{
                default:o(()=>[...z[21]||(z[21]=[R("PNG（无损，体积较大）",-1)])]),_:1
              }
              ),s(Ge,{
                value:"jpeg"
              }
              ,{
                default:o(()=>[...z[22]||(z[22]=[R("JPEG（可调压缩，体积较小）",-1)])]),_:1
              }
              )]),_:1
            }
            ,8,["modelValue"]),Q.value==="jpeg"?(a(),d("div",Ai,[z[23]||(z[23]=I("span",{
              class:"jpeg-label"
            }
            ,"JPEG 质量（仅影响下载编码，不重新截图）",-1)),s(ct,{
              modelValue:$.value,"onUpdate:modelValue":z[5]||(z[5]=be=>$.value=be),min:60,max:100,step:1,"show-input":""
            }
            ,null,8,["modelValue"])])):j("",!0)]),_:1
          }
          )]),_:1
        }
        ),Ue.value?(a(),d("div",Mi,"设置已变更，请重新点击「生成预览」。")):j("",!0),I("div",Di,[s(ht,{
          type:"primary",loading:q.value,disabled:!fe.urls.length,onClick:ne
        }
        ,{
          default:o(()=>[R(y(re.value?"重新生成预览":"生成预览"),1)]),_:1
        }
        ,8,["loading","disabled"]),s(ht,{
          type:"success",disabled:!Y(ce),loading:he.value,onClick:lt
        }
        ,{
          default:o(()=>[...z[24]||(z[24]=[R(" 下载图片 ",-1)])]),_:1
        }
        ,8,["disabled","loading"])]),re.value?(a(),d("div",Gi,[z[26]||(z[26]=I("div",{
          class:"preview-title"
        }
        ," 预览（区域内缩放显示；点击图片可全屏放大） ",-1)),I("div",Wi,[s(ul,{
          src:re.value,"preview-src-list":tt.value,"initial-index":0,fit:"contain","preview-teleported":"","hide-on-click-modal":"",class:"preview-img-el"
        }
        ,{
          error:o(()=>[...z[25]||(z[25]=[I("span",{
            class:"preview-img-error"
          }
          ,"预览加载失败",-1)])]),_:1
        }
        ,8,["src","preview-src-list"])])])):j("",!0)]),_:1
      }
      ,8,["modelValue"])
    }
    
  }
  
}
),Ki=ia(Fi,[["__scopeId","data-v-e244cd51"]]),xi={
  class:"resolve-cell"
}
,ji={
  class:"dialog-footer"
}
,qi=oa({
  __name:"ImportUnmatchedDialog",props:{
    modelValue:{
      type:Boolean
    }
    ,unmatchedItems:{
      
    }
    ,resolutionMap:{
      
    }
    ,homeRoster:{
      
    }
    ,awayRoster:{
      
    }
    ,homeTeamName:{
      default:""
    }
    ,awayTeamName:{
      default:""
    }
    ,creatingKey:{
      default:null
    }
    ,importData:{
      default:null
    }
    
  }
  ,emits:["update:modelValue","resolve","createPlayer","confirm","cancel"],setup(fe,{
    emit:Be
  }
  ){
    const ie=fe,we=Be,Ee=M({
      get:()=>ie.modelValue,set:Se=>we("update:modelValue",Se)
    }
    ),Ie=M(()=>ie.unmatchedItems),ve=M(()=>ie.creatingKey??null),ze=M(()=>ie.unmatchedItems.length>0&&ie.unmatchedItems.every(Se=>(ie.resolutionMap[Se.key]??0)>0));
    return(Se,Q)=>{
      const $=Da,q=Wa,he=Fa,ce=sa,re=fo,Ue=Ga,tt=Ma;
      return a(),V(tt,{
        modelValue:Ee.value,"onUpdate:modelValue":Q[2]||(Q[2]=ae=>Ee.value=ae),title:"导入数据异常 - 未匹配球员",width:"720px","close-on-click-modal":!1,"destroy-on-close":"",onClose:Q[3]||(Q[3]=ae=>we("cancel"))
      }
      ,{
        footer:o(()=>[I("span",ji,[s(ce,{
          onClick:Q[0]||(Q[0]=ae=>we("cancel"))
        }
        ,{
          default:o(()=>[...Q[7]||(Q[7]=[R("取消",-1)])]),_:1
        }
        ),s(ce,{
          type:"primary",disabled:!ze.value,onClick:Q[1]||(Q[1]=ae=>we("confirm"))
        }
        ,{
          default:o(()=>[...Q[8]||(Q[8]=[R(" 确认导入 ",-1)])]),_:1
        }
        ,8,["disabled"])])]),default:o(()=>[Q[9]||(Q[9]=I("p",{
          class:"dialog-desc"
        }
        ,"以下球员在对应球队阵容中未找到，请选择现有球员替换或创建新球员：",-1)),s(Ue,{
          data:Ie.value,size:"small","max-height":"400",stripe:""
        }
        ,{
          default:o(()=>[s($,{
            label:"球队",width:"80"
          }
          ,{
            default:o(({
              row:ae
            }
            )=>[R(y(ae.teamSide==="home"?fe.homeTeamName:fe.awayTeamName),1)]),_:1
          }
          ),s($,{
            label:"角色",width:"90"
          }
          ,{
            default:o(({
              row:ae
            }
            )=>[R(y(ae.rows.some(ge=>ge.type==="batter")&&ae.rows.some(ge=>ge.type==="pitcher")?"打者、投手":ae.role==="batter"?"打者":"投手"),1)]),_:1
          }
          ),s($,{
            label:"导入数据","min-width":"120"
          }
          ,{
            default:o(({
              row:ae
            }
            )=>[R(y(ae.name)+" #"+y(ae.number??"-"),1)]),_:1
          }
          ),s($,{
            label:"处理方式","min-width":"280"
          }
          ,{
            default:o(({
              row:ae
            }
            )=>[I("div",xi,[s(he,{
              "model-value":fe.resolutionMap[ae.key],placeholder:"选择现有球员",clearable:"",filterable:"",size:"small",style:{
                width:"180px"
              }
              ,"onUpdate:modelValue":ge=>we("resolve",{
                key:ae.key,playerId:ge??0
              }
              )
            }
            ,{
              default:o(()=>[(a(!0),d(C,null,me(ae.teamSide==="home"?fe.homeRoster:fe.awayRoster,ge=>(a(),V(q,{
                key:ge.id,label:`${ge.name} #${ge.number??"-"}`,value:ge.id
              }
              ,null,8,["label","value"]))),128))]),_:2
            }
            ,1032,["model-value","onUpdate:modelValue"]),Q[4]||(Q[4]=I("span",{
              class:"or-text"
            }
            ,"或",-1)),s(ce,{
              size:"small",type:"primary",loading:ve.value===ae.key,disabled:(fe.resolutionMap[ae.key]??0)>0||ve.value!=null&&ve.value!==ae.key,onClick:ge=>we("createPlayer",ae)
            }
            ,{
              default:o(()=>[R(y((fe.resolutionMap[ae.key]??0)>0?"已处理":"创建新球员"),1)]),_:2
            }
            ,1032,["loading","disabled","onClick"])])]),_:1
          }
          ),s($,{
            label:"状态",width:"80"
          }
          ,{
            default:o(({
              row:ae
            }
            )=>[(fe.resolutionMap[ae.key]??0)>0?(a(),V(re,{
              key:0,type:"success",size:"small"
            }
            ,{
              default:o(()=>[...Q[5]||(Q[5]=[R("已处理",-1)])]),_:1
            }
            )):(a(),V(re,{
              key:1,type:"warning",size:"small"
            }
            ,{
              default:o(()=>[...Q[6]||(Q[6]=[R("待处理",-1)])]),_:1
            }
            ))]),_:1
          }
          )]),_:1
        }
        ,8,["data"])]),_:1
      }
      ,8,["modelValue"])
    }
    
  }
  
}
),Yi=ia(qi,[["__scopeId","data-v-d5b5c0fa"]]),Ji={
  class:"header-left"
}
,Xi={
  class:"list-header-actions"
}
,Qi={
  class:"team"
}
,Zi={
  class:"score"
}
,$i={
  class:"team"
}
,er=["title"],tr={
  class:"game-tag-inline-text"
}
,lr={
  class:"op-btns"
}
,ar=oa({
  name:"GameList",__name:"GameList",props:{
    list:{
      
    }
    ,loading:{
      type:Boolean
    }
    ,eventName:{
      
    }
    ,teamMap:{
      
    }
    ,eventId:{
      
    }
    
  }
  ,emits:["importFileChange","goToLive","goToNew","collage","view","edit","export","delete","return","resumeLive","viewLiveRecord","resumeLineup","quickRecord"],setup(fe){
    const{
      t:Be
    }
    =di(),{
      hasPerm:ie
    }
    =ko(),qrAuth=useAuthStore(),qrGate=M(()=>hasQuickRecordGate(qrAuth.user,ie)),we=P(null),Ee=P([]),Ie=go({
      defaultSort:_i
    }
    ),ve=Vi();
    const _rr=pi();
    function ze($,q){
      const he=$==null||$==="",ce=q==null||q==="";
      return he&&ce?0:he?1:ce?-1:new Date($).getTime()-new Date(q).getTime()
    }
    function Se($){
      return Ti(Be,$)
    }
    function Q($){
      return $?{
        scheduled:"info",live:"success",final:"info",postponed:"warning",cancelled:"info"
      }
      [$]??"info":"info"
    }
    return($,q)=>{
      const he=sa,ce=bo,re=Da,Ue=po,tt=fo,ae=Ga,ge=ho,pt=ni;
      return a(),V(ge,null,{
        header:o(()=>[I("div",Ji,[I("span",null,"赛程/结果 · "+y(fe.eventName),1)]),I("div",Xi,[s(ce,{
          content:"在列表勾选比赛后即可使用",placement:"bottom"
        }
        ,{
          default:o(()=>[Y(ie)("business:game:collage")?(a(),V(he,{
            key:0,size:"default",type:"warning",disabled:!Ee.value.length,onClick:q[0]||(q[0]=K=>$.$emit("collage",Ee.value))
          }
          ,{
            default:o(()=>[...q[6]||(q[6]=[R(" 一键拼图 ",-1)])]),_:1
          }
          ,8,["disabled"])):j("",!0)]),_:1
        }
        ),Y(ie)("business:game:import")?(a(),V(he,{
          key:0,size:"default",onClick:q[1]||(q[1]=K=>we.value?.click())
        }
        ,{
          default:o(()=>[...q[7]||(q[7]=[R("导入数据",-1)])]),_:1
        }
        )):j("",!0),I("input",{
          ref_key:"importFileRef",ref:we,type:"file",accept:".json",style:{
            display:"none"
          }
          ,onChange:q[2]||(q[2]=K=>$.$emit("importFileChange",K))
        }
        ,null,544),Y(ie)("business:game:saveResult")?(a(),V(he,{
          key:1,size:"default",type:"success",onClick:q[3]||(q[3]=K=>_rr.push({
            name:"AdminGameLiveLineup",params:{
              eventId:fe.eventId
            }
            
          }
          ))
        }
        ,{
          default:o(()=>[...q[8]||(q[8]=[R("实时录入",-1)])]),_:1
        }
        )):j("",!0),Y(ie)("business:game:create")?(a(),V(he,{
          key:2,size:"default",type:"primary",onClick:q[4]||(q[4]=K=>$.$emit("goToNew"))
        }
        ,{
          default:o(()=>[...q[9]||(q[9]=[R("新增比赛",-1)])]),_:1
        }
        )):j("",!0)])]),default:o(()=>[Js((a(),V(ae,Pt(Y(Ie),{
          data:fe.list,"row-key":"id",onSelectionChange:q[5]||(q[5]=K=>Ee.value=K)
        }
        ),{
          default:o(()=>[s(re,{
            type:"selection",width:"48"
          }
          ),s(re,{
            prop:"id",label:"ID",width:"70",sortable:""
          }
          ),s(re,{
            prop:"gameTime",label:"比赛时间",width:"160",sortable:"","sort-method":(K,ne)=>ze(K.gameTime,ne.gameTime)
          }
          ,{
            default:o(({
              row:K
            }
            )=>[R(y(Y(za)(K.gameTime)),1)]),_:1
          }
          ,8,["sort-method"]),s(re,{
            prop:"gameNumber",label:"比赛场次",width:"120",sortable:""
          }
          ,{
            default:o(({
              row:K
            }
            )=>[R(y(K.gameNumber!=null?K.gameNumber:"—"),1)]),_:1
          }
          ),s(re,{
            label:"对阵","min-width":"220"
          }
          ,{
            default:o(({
              row:K
            }
            )=>[I("span",Qi,y(fe.teamMap[K.awayTeamId]??"#"+K.awayTeamId),1),I("span",Zi,y(K.awayScore??"-")+" : "+y(K.homeScore??"-"),1),I("span",$i,y(fe.teamMap[K.homeTeamId]??"#"+K.homeTeamId),1),(K.gameTag||"").trim()?(a(),d("span",{
              key:0,class:"game-tag-inline",title:(K.gameTag||"").trim()
            }
            ,[Y(Hi)(K.gameTag)?(a(),V(Ue,{
              key:0
            }
            ,{
              default:o(()=>[s(Y(ti))]),_:1
            }
            )):j("",!0),I("span",tr,y((K.gameTag||"").trim()),1)],8,er)):j("",!0)]),_:1
          }
          ),s(re,{
            prop:"venue",label:"比赛场地","min-width":"140","show-overflow-tooltip":""
          }
          ,{
            default:o(({
              row:K
            }
            )=>[R(y(K.venue?.trim()||"—"),1)]),_:1
          }
          ),s(re,{
            prop:"createdAt",label:"创建时间",width:"160",sortable:"","sort-method":(K,ne)=>ze(K.createdAt,ne.createdAt)
          }
          ,{
            default:o(({
              row:K
            }
            )=>[R(y(Y(za)(K.createdAt)),1)]),_:1
          }
          ,8,["sort-method"]),s(re,{
            prop:"updatedAt",label:"修改时间",width:"160",sortable:"","sort-method":(K,ne)=>ze(K.updatedAt,ne.updatedAt)
          }
          ,{
            default:o(({
              row:K
            }
            )=>[R(y(Y(za)(K.updatedAt)),1)]),_:1
          }
          ,8,["sort-method"]),s(re,{
            prop:"status",label:"状态",width:"90"
          }
          ,{
            default:o(({
              row:K
            }
            )=>[s(tt,{
              type:Q(K.status),size:"small"
            }
            ,{
              default:o(()=>[R(y(Se(K.status)),1)]),_:2
            }
            ,1032,["type"])]),_:1
          }
          ),s(re,{
            label:"操作","min-width":"240",fixed:Y(ve),"class-name":"col-operation"
          }
          ,{
            default:o(({
              row:K
            }
            )=>[I("span",lr,[Y(ie)("business:event:games")?(a(),V(he,{
              key:0,link:"",type:"primary",onClick:ne=>$.$emit("view",K)
            }
            ,{
              default:o(()=>[...q[10]||(q[10]=[R("查看",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),K.status==="live"&&Y(ie)("business:game:saveResult")?(a(),V(he,{
              key:1,link:"",type:"success",onClick:ne=>$.$emit("resumeLive",K)
            }
            ,{
              default:o(()=>[...q[11]||(q[11]=[R("继续录入",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),(K.status==="live"||K.status==="scheduled")&&Y(qrGate)?(a(),V(he,{
              key:8,link:"",type:"warning",onClick:ne=>$.$emit("quickRecord",K)
            }
            ,{
              default:o(()=>[...q[18]||(q[18]=[R("快速记录",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),K.status==="scheduled"&&Y(ie)("business:game:saveResult")?(a(),V(he,{
              key:7,link:"",type:"success",onClick:ne=>$.$emit("resumeLineup",K)
            }
            ,{
              default:o(()=>[...q[17]||(q[17]=[R("继续录入",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),K.status==="final"&&K.hasLiveSnapshot&&Y(ie)("business:event:games")?(a(),V(he,{
              key:2,link:"",type:"primary",onClick:ne=>$.$emit("viewLiveRecord",K)
            }
            ,{
              default:o(()=>[...q[12]||(q[12]=[R("查看比赛实况记录",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),((K.status==="final"&&Y(ie)("business:game:saveResult"))||Y(ie)("business:game:edit"))&&(K.status!=="scheduled"||!Y(ie)("business:game:saveResult"))?(a(),V(he,{
              key:3,link:"",type:"primary",onClick:ne=>$.$emit("edit",K)
            }
            ,{
              default:o(()=>[R(y(K.status==="final"?"数据补录/复核":"编辑"),1)]),_:1
            }
            ,8,["onClick"])):j("",!0),Y(ie)("business:game:export")?(a(),V(he,{
              key:4,link:"",type:"primary",onClick:ne=>$.$emit("export",K)
            }
            ,{
              default:o(()=>[...q[14]||(q[14]=[R("导出数据",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),Y(ie)("business:game:delete")?(a(),V(he,{
              key:5,link:"",type:"danger",onClick:ne=>$.$emit("delete",K)
            }
            ,{
              default:o(()=>[...q[15]||(q[15]=[R("删除",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0),Y(ie)("business:game:return")&&!Y(ie)("business:game:delete")?(a(),V(he,{
              key:6,link:"",type:"warning",onClick:ne=>$.$emit("return",K)
            }
            ,{
              default:o(()=>[...q[16]||(q[16]=[R("删除",-1)])]),_:1
            }
            ,8,["onClick"])):j("",!0)])]),_:1
          }
          ,8,["fixed"])]),_:1
        }
        ,16,["data"])),[[pt,fe.loading]])]),_:1
      }
      )
    }
    
  }
  
}
),nr=ia(ar,[["__scopeId","data-v-eae7406f"]]),or={
  class:"admin-page"
}
,sr={
  class:"header-left"
}
,ir={
  class:"list-header-actions"
}
,rr={
  class:"game-entry-body"
}
,ur={
  class:"scoreboard-wrap"
}
,dr={
  class:"scoreboard"
}
,mr={
  class:"scoreboard-side"
}
,pr={
  class:"scoreboard-total"
}
,cr={
  class:"scoreboard-cell scoreboard-sum"
}
,vr={
  class:"scoreboard-cell scoreboard-sum"
}
,hr={
  class:"scoreboard-side"
}
,fr={
  class:"scoreboard-total"
}
,br={
  class:"scoreboard-cell scoreboard-sum"
}
,yr={
  class:"scoreboard-cell scoreboard-sum"
}
,gr={
  class:"tables-block"
}
,kr={
  class:"table-block"
}
,Vr={
  class:"table-title"
}
,_r={
  class:"table-title-text"
}
,wr={
  class:"table-title-left"
}
,Ir={
  class:"table-title-right"
}
,Sr={
  class:"pin-col-header"
}
,Tr={
  class:"order-col-header-hint"
}
,Cr={
  key:0
}
,Br=["onClick"],Hr={
  key:0
}
,Ur={
  key:1
}
,Pr={
  key:1
}
,Rr={
  key:1
}
,Or={
  key:1
}
,Er={
  key:1
}
,Nr={
  key:1
}
,zr={
  key:1
}
,Lr={
  key:1
}
,Ar={
  key:1
}
,Mr={
  key:1
}
,Dr={
  key:1
}
,Gr={
  key:1
}
,Wr={
  key:1
}
,Fr={
  key:1
}
,Kr={
  key:1
}
,xr={
  key:1
}
,jr={
  key:1
}
,qr={
  key:1
}
,Yr={
  key:1
}
,Jr={
  key:1
}
,Xr={
  key:0
}
,Qr={
  key:1
}
,Zr={
  key:0
}
,$r={
  key:1
}
,eu={
  key:0
}
,tu={
  key:1
}
,lu={
  key:0
}
,au={
  key:1
}
,nu={
  class:"table-block"
}
,ou={
  class:"table-title"
}
,su={
  class:"table-title-text"
}
,iu={
  class:"table-title-left"
}
,ru={
  class:"table-title-right"
}
,uu={
  class:"pin-col-header"
}
,du={
  class:"order-col-header-hint"
}
,mu={
  key:0
}
,pu=["onClick"],cu={
  key:0
}
,vu={
  key:1
}
,hu={
  key:1
}
,fu={
  key:1
}
,bu={
  key:1
}
,yu={
  key:1
}
,gu={
  key:1
}
,ku={
  key:1
}
,Vu={
  key:1
}
,_u={
  key:1
}
,wu={
  key:1
}
,Iu={
  key:1
}
,Su={
  key:1
}
,Tu={
  key:1
}
,Cu={
  key:1
}
,Bu={
  key:1
}
,Hu={
  key:1
}
,Uu={
  key:1
}
,Pu={
  key:1
}
,Ru={
  key:1
}
,Ou={
  key:1
}
,Eu={
  key:0
}
,Nu={
  key:1
}
,zu={
  key:0
}
,Lu={
  key:1
}
,Au={
  key:0
}
,Mu={
  key:1
}
,Du={
  key:0
}
,Gu={
  key:1
}
,Wu={
  class:"tables-block"
}
,Fu={
  class:"table-block"
}
,Ku={
  class:"table-title"
}
,xu={
  class:"table-title-text"
}
,ju={
  class:"table-title-left"
}
,qu={
  class:"table-title-right"
}
,Yu={
  class:"pin-col-header"
}
,Ju={
  class:"order-col-header-hint"
}
,Xu={
  key:0
}
,Qu=["onClick"],Zu={
  key:0
}
,$u={
  key:1
}
,ed={
  key:1
}
,td={
  key:1
}
,ld={
  key:1
}
,ad={
  key:1
}
,nd={
  key:1
}
,od={
  key:1
}
,sd={
  key:1
}
,id={
  key:1
}
,rd={
  key:1
}
,ud={
  key:1
}
,dd={
  key:1
}
,md={
  key:1
}
,pd={
  key:1
}
,cd={
  key:1
}
,vd={
  key:1
}
,hd={
  key:1
}
,fd={
  key:1
}
,bd={
  key:1
}
,yd={
  key:1
}
,gd={
  key:1
}
,kd={
  key:1
}
,Vd={
  key:1
}
,_d={
  key:1
}
,wd={
  key:1
}
,Id={
  key:1
}
,Sd={
  key:1
}
,Td={
  key:1
}
,Cd={
  key:0
}
,Bd={
  key:1
}
,Hd={
  class:"table-block"
}
,Ud={
  class:"table-title"
}
,Pd={
  class:"table-title-text"
}
,Rd={
  class:"table-title-left"
}
,Od={
  class:"table-title-right"
}
,Ed={
  class:"pin-col-header"
}
,Nd={
  class:"order-col-header-hint"
}
,zd={
  key:0
}
,Ld=["onClick"],Ad={
  key:0
}
,Md={
  key:1
}
,Dd={
  key:1
}
,Gd={
  key:1
}
,Wd={
  key:1
}
,Fd={
  key:1
}
,Kd={
  key:1
}
,xd={
  key:1
}
,jd={
  key:1
}
,qd={
  key:1
}
,Yd={
  key:1
}
,Jd={
  key:1
}
,Xd={
  key:1
}
,Qd={
  key:1
}
,Zd={
  key:1
}
,$d={
  key:1
}
,em={
  key:1
}
,tm={
  key:1
}
,lm={
  key:1
}
,am={
  key:1
}
,nm={
  key:1
}
,om={
  key:1
}
,sm={
  key:1
}
,im={
  key:1
}
,rm={
  key:1
}
,um={
  key:1
}
,dm={
  key:1
}
,mm={
  key:1
}
,pm={
  key:1
}
,cm={
  key:0
}
,vm={
  key:1
}
,hm={
  class:"tables-block"
}
,fm={
  class:"table-block"
}
,bm={
  class:"table-title"
}
,ym={
  class:"table-title-text"
}
,gm={
  class:"table-title-left"
}
,km={
  class:"table-title-right"
}
,Vm={
  class:"table-block"
}
,_m={
  class:"table-title"
}
,wm={
  class:"table-title-text"
}
,Im={
  class:"table-title-left"
}
,Sm={
  class:"table-title-right"
}
,Tm={
  class:"column-visibility-drawer"
}
,Cm={
  class:"visibility-tab-pane-inner"
}
,Bm={
  class:"visibility-toolbar"
}
,Hm=["data-key"],Um={
  class:"visibility-tab-pane-inner"
}
,Pm={
  class:"visibility-toolbar"
}
,Rm=["data-key"],Om={
  class:"column-visibility-drawer-footer"
}
,Em={
  class:"drawer-footer-right"
}
,Nm={
  class:"apply-lineup-hint"
}
,zm={
  class:"pick-roster-hint"
}
,Lm={
  class:"pick-roster-toolbar"
}
,Am={
  key:0,class:"pick-roster-filter-tip"
}
,Mm={
  class:"pick-roster-player-meta"
}
,oo="bsball.admin.gameResult.enableStepControls",so="bsball.admin.gameResult.batterColumnOrder",io="bsball.admin.gameResult.pitcherColumnOrder",ro="bsball.admin.gameResult.batterColumnVisibility",uo="bsball.admin.gameResult.pitcherColumnVisibility",mo="点击单元格内的数字：若当前为「-」（未编入登板顺序），将自动使用当前尚未占用的最小顺位；若当前已显示顺序号，则取消该投手的登板序并变为「-」，其余已设登板序的投手会按规则重新编号。",Dm=oa({
  name:"AdminGames",__name:"Games",setup(fe){
    const { text: gText } = useLiveGameText();
    // 结果页保存只删除本页显式移除过的统计行；payload 漏带的行不再自动删除。
    // statId → teamId_playerId_isPitcher：删除后又补录同一球员时，保存不再提交该 id。
    const removedStatRows=new Map();
    const{
      hasPerm:Be
    }
    =ko(),ie=go({
      defaultSort:wi
    }
    ),we=Ii(),Ee=P([]),Ie=ci(),ve=pi(),{
      tenantCode:ze
    }
    =ki(),Se=bi(),Q=M(()=>Number(Ie.params.eventId)),$=P("BASEBALL"),eventFormat=P(""),eventGroupCount=P(2),epRule=P(!1),q=M(()=>no(m.gameMode||$.value||"BASEBALL",epRule.value).max),he=M(()=>(m.gameMode||$.value)==="SOFTBALL"?7:9),ce=P(!1),re=P("当前赛事"),Ue=P(!1),tt=P([]),ae=P("比赛拼图"),ge=M(()=>{const t=Object.keys(Pi);return(m.gameMode||$.value)==="SOFTBALL"?t.filter(n=>n!=="EP"):t.includes("EP")?t:[...t,"EP"]}),pt=P([]),K=P([]),cand=P([]),dlgTeams=P([]),ne=M(()=>Object.fromEntries(K.value.map(t=>[t.id,t.name]))),rl=P(!1),lt=M(()=>{
      const t=Ie.name;
      return t==="AdminGameNew"||t==="AdminGameEdit"
    }
    ),pe=P(null),z=P(!1),Ke=P(null),Le=P(null),Ge=P(),Rt=P(null),Ae=P(!1),Ze=P([]),We=P({
      
    }
    ),ct=P([]),vt=P([]),ht=P(null),ul=P(null),Ot=P(null),be=P(!1),{
      submitting:Ka,withSubmitLock:Vo
    }
    =Si(),ra=P("batter"),Et=P([]),Nt=P([]),zt=P([]),Lt=P([]),At=P([]),Mt=P([]),Cl=P(!1),Bl=P(!1),Hl=P(!1),Ul=P(!1),Pl=P(!1),Rl=P(!1),Dt=P(!1),Gt=P(!1),Wt=P(!1),Ft=P(!1),Kt=P(!1),xt=P(!1),ft=P(null),bt=P(null),yt=P(null),gt=P(null),kt=P(null),Vt=P(null),Ol=P(""),El=P(""),Nl=P(""),zl=P(""),Ll=P(""),Al=P(""),ua=P(null),da=P(!0);
    function _o(t,e){
      try{
        if(typeof window>"u")return e;
        const n=window.localStorage.getItem(t);
        return n==="1"||n==="true"?!0:n==="0"||n==="false"?!1:e
      }
      catch{
        return e
      }
      
    }
    const B=P(_o(oo,!1)),xe=P(""),$e=P(""),_t=P("");
    let ma=null,pa=null,ca=null,va=null,ha=null,fa=null;
    const wt=P(!1),Ml=P(!0),ba=P("away-batter");
    let ya=0;
    const Ne=P([]),jt=P(""),It=P([]),dl=P(!1),ga=P(!0),ml=P(null),ka=P([]),wo=M(()=>{
      const t=Ml.value?m.awayTeamId:m.homeTeamId;
      return t?ne.value[t]??`球队 #${t}`:""
    }
    ),Va=M(()=>{
      switch(ba.value){
        case"away-batter":return"客队 · 打者";
        case"home-batter":return"主队 · 打者";
        case"away-pitcher":return"客队 · 投手";
        case"home-pitcher":return"主队 · 投手";
        case"away-catcher":return"客队 · 捕手";
        case"home-catcher":return"主队 · 捕手";
        default:return""
      }
      
    }
    ),pl=M(()=>jt.value.trim().split(/\s+/).filter(Boolean).map(t=>t.toLowerCase())),Io=M(()=>pl.value.length>0),So=M(()=>It.value.length>0);
    function xa(t,e){
      const n=(t.name??"").toLowerCase(),c=(Re(t.number)??"").toLowerCase();
      if(/^\d+$/.test(e)){
        const u=p=>p.replace(/^0+/,"")||"0";
        return c===e||u(c)===u(e)
      }
      return n.includes(e)||c.includes(e)
    }
    function _a(t){
      const e=pl.value;
      return e.length===0?!1:e.some(n=>xa(t.player,n))
    }
    function wa(t){
      const e=It.value;
      if(e.length===0)return!0;
      const n=t.player,c=n.positions??(n.position?[n.position]:[]);
      return e.some(u=>c.includes(u))
    }
    const Ia=M(()=>{
      const t=pl.value,e=It.value;
      let n=Ne.value;
      if(e.length>0&&(n=n.filter(_=>wa(_))),t.length===0)return n;
      const c=new Set,u=[];
      for(const _ of t)for(const S of n)c.has(S._key)||xa(S.player,_)&&(u.push(S),c.add(S._key));
      const p=n.filter(_=>!c.has(_._key));
      return[...u,...p]
    }
    );
    function To({
      row:t
    }
    ){
      return _a(t)?"pick-roster-row-match":""
    }
    function Co(){
      const t=new Set(Ia.value.map(e=>e._key));
      Ne.value=Ne.value.map(e=>t.has(e._key)?{
        ...e,selected:!e.selected
      }
      :e)
    }
    function Bo(t,e){
      Ne.value=Ne.value.map(n=>n._key!==t._key?n:{
        ...n,selected:e
      }
      )
    }
    function Dl(t,e){
      try{
        if(typeof window>"u")return e;
        const n=window.localStorage.getItem(t);
        return n?JSON.parse(n):e
      }
      catch{
        return e
      }
      
    }
    function Gl(t,e){
      try{
        if(typeof window>"u")return;
        window.localStorage.setItem(t,JSON.stringify(e))
      }
      catch{
        
      }
      
    }
    function migrateColumnFields347(){
      try{
        if(typeof window>"u")return;
        const t="bsball.admin.games.columnFields347",e=window.localStorage;
        if(e.getItem(t)!=="1"){
        const n=(t,c)=>{const u=Dl(t,null);Array.isArray(u)&&Gl(t,[...new Set([...u,...c])])},c=["gdp","sh","sf","bb","ibb","hbp","io"],u=["pitchDoubles","pitchTriples","pitchSh","pitchSf","pitchBb","pitchIbb","pitchHbp","pitchIo","decision"];
        n(ro,c),n(so,c),n(uo,u),n(io,u),e.setItem(t,"1")}const i="bsball.admin.games.columnFields583",a=(t,c)=>{const u=Dl(t,null);Array.isArray(u)&&Gl(t,[...new Set([...u,...c])])};if(e.getItem(i)!=="1"){a(uo,["pitchPa"]),a(io,["pitchPa"]),e.setItem(i,"1")}const s="bsball.admin.games.columnFields668";if(e.getItem(s)!=="1"){a(uo,["pickoffAttempts"]),a(io,["pickoffAttempts"]),e.setItem(s,"1")}
      }
      catch{
        
      }
      
    }
    function Wl(t,e){
      const n=new Map(t.map(p=>[p.key,p])),c=new Set,u=[];
      for(const p of e){
        const _=n.get(p);
        _&&!c.has(p)&&(u.push(_),c.add(p))
      }
      for(const p of t)c.has(p.key)||u.push(p);
      return u
    }
    const ja=[{
      key:"battingOrder",label:"打序",minWidth:57,title:"击球顺序"
    }
    ,{
      key:"player",label:"球员",minWidth:100,title:"球员姓名"
    }
    ,{
      key:"number",label:"背号",minWidth:77,title:"球衣背号"
    }
    ],qt={
      key:"position",label:"POS",minWidth:95,title:"位置（Position）"
    }
    ,qa=M(()=>`点击单元格内的数字：若当前为「-」（未指定打序），将自动使用本场尚未占用的最小棒次（1～${q.value}）；若当前已显示棒次，则取消该球员的指定并变为「-」，其余已设打序的球员会按当前名单顺序重新编号。`),St=[{
      key:"pa",label:"PA",minWidth:77,title:"打席"
    }
    ,{
      key:"ab",label:"AB",minWidth:77,title:"打数"
    }
    ,{
      key:"r",label:"R",minWidth:77,title:"得分"
    }
    ,{
      key:"h",label:"H",minWidth:77,title:"安打"
    }
    ,{
      key:"doubles",label:"2B",minWidth:77,title:"二垒打"
    }
    ,{
      key:"triples",label:"3B",minWidth:77,title:"三垒打"
    }
    ,{
      key:"hr",label:"HR",minWidth:77,title:"全垒打"
    }
    ,{
      key:"gdp",label:"GDP",minWidth:77,title:"双杀打（Grounded into double play）"
    }
    ,{
      key:"sh",label:"SH",minWidth:70,title:"牺牲触击"
    }
    ,{
      key:"sf",label:"SF",minWidth:70,title:"牺牲高飞"
    }
    ,{
      key:"bb",label:"BB",minWidth:70,title:"四坏（含故意四坏）"
    }
    ,{
      key:"ibb",label:"IBB",minWidth:70,title:"故意四坏"
    }
    ,{
      key:"hbp",label:"HBP",minWidth:70,title:"触身球"
    }
    ,{
      key:"io",label:"IO",minWidth:70,title:"妨阻上垒"
    }
    ,{
      key:"sb",label:"SB",minWidth:77,title:"盗垒"
    }
    ,{
      key:"cs",label:"CS",minWidth:77,title:"盗垒被杀"
    }
    ,{
      key:"so",label:"SO",minWidth:77,title:"三振"
    }
    ,{
      key:"rbi",label:"RBI",minWidth:77,title:"打点"
    }
    ,{
      key:"insideParkHr",label:"IPHR",minWidth:77,title:"场内全垒打（Inside-the-park HR）"
    }
    ],Ho=St.map(t=>t.key),cl=P((()=>{migrateColumnFields347();return Dl(ro,null)})()),Fl=P((()=>{migrateColumnFields347();return Dl(so,[...Ho])})()),Uo=M(()=>{
      const t=cl.value;
      return t==null?[...St]:t.length===0?[]:St.filter(e=>t.includes(e.key))
    }
    ),Ya=M(()=>Wl(Uo.value,Fl.value)),Ja=[{
      key:"pitcherOrder",label:"登板序",minWidth:70,title:"投手上场先后顺序"
    }
    ,{
      key:"player",label:"球员",minWidth:100,title:"球员姓名"
    }
    ,{
      key:"number",label:"背号",minWidth:77,title:"球衣背号"
    }
    ],Yt={
      key:"position",label:"POS",minWidth:95,title:"位置（Position）"
    }
    ,Tt=[{
      key:"ip",label:"IP",minWidth:80,title:"投球局数"
    }
    ,{
      key:"pitchR",label:"R",minWidth:77,title:"失分"
    }
    ,{
      key:"er",label:"ER",minWidth:77,title:"自责分"
    }
    ,{
      key:"pitchH",label:"H",minWidth:77,title:"被安打"
    }
    ,{
      key:"pitchDoubles",label:"2B",minWidth:70,title:"被二垒打"
    }
    ,{
      key:"pitchTriples",label:"3B",minWidth:70,title:"被三垒打"
    }
    ,{
      key:"pitchHr",label:"HR",minWidth:77,title:"被墙外全垒打（不含场内）"
    }
    ,{
      key:"pitchInsideParkHr",label:"IPHR",minWidth:77,title:"被场内全垒打"
    }
    ,{
      key:"pitchSh",label:"SH",minWidth:70,title:"被牺牲触击"
    }
    ,{
      key:"pitchSf",label:"SF",minWidth:70,title:"被牺牲高飞"
    }
    ,{
      key:"pitchBb",label:"BB",minWidth:65,title:"四坏（含故意四坏）"
    }
    ,{
      key:"pitchIbb",label:"IBB",minWidth:65,title:"故意四坏"
    }
    ,{
      key:"pitchHbp",label:"HBP",minWidth:65,title:"触身"
    }
    ,{
      key:"pitchIo",label:"IO",minWidth:65,title:"被妨阻上垒"
    }
    ,{
      key:"pickoffAttempts",label:"POA",minWidth:70,title:"牵制企图（投手向垒上牵制投球，含未果/出局/暴传；非官方统计）"
    }
    ,{
      key:"pitchSo",label:"SO",minWidth:77,title:"三振"
    }
    ,{
      key:"wp",label:"WP",minWidth:65,title:"暴投"
    }
    ,{
      key:"bk",label:"BK",minWidth:65,title:"犯规"
    }
    ,{
      key:"go",label:"GO",minWidth:65,title:"滚地出局"
    }
    ,{
      key:"fo",label:"FO",minWidth:65,title:"高飞出局"
    }
    ,{
      key:"gs",label:"GS",minWidth:65,title:"先发"
    }
    ,{
      key:"decision",label:"W/L/SV",minWidth:88,title:"胜/负/救援（三选一，可不填）"
    }
    ,{
      key:"svo",label:"SVO",minWidth:65,title:"救援机会"
    }
    ,{
      key:"hld",label:"HLD",minWidth:65,title:"中继"
    }
    ,{
      key:"cg",label:"CG",minWidth:65,title:"完投"
    }
    ,{
      key:"pg",label:"PG",minWidth:65,title:"完封"
    }
    ,{
      key:"np",label:"NP",minWidth:70,title:"投球数"
    }
    ,{
      key:"pitchPa",label:"PA",minWidth:70,title:"面对打席（与 BF 同步）"
    }
    ,{
      key:"pitchBf",label:"BF",minWidth:70,title:"轮击数（面对打者总人次）"
    }
    ,{
      key:"pitAb",label:"AB",minWidth:77,title:"自由击球数（BF−BB−HBP−SH−SF；BB 含 IBB，与打者打数不同）"
    }
    ,{
      key:"pitE",label:"E",minWidth:77,title:"失误"
    }
    ],vl=P((()=>{migrateColumnFields347();return Dl(uo,null)})()),Kl=P((()=>{migrateColumnFields347();return Dl(io,Tt.map(e=>e.key))})()),Po=M(()=>{
      const t=vl.value;
      return t==null?[...Tt]:t.length===0?[]:Tt.filter(e=>t.includes(e.key))
    }
    ),Xa=M(()=>Wl(Po.value,Kl.value)),Sa=ii("(max-width: 768px)");
    function oe(t){
      return Sa.value?Math.max(44,t-16):t
    }
    const Jt=M(()=>Sa.value?34:40),Xt=M(()=>Sa.value?38:45),ke=P(null),Ve=P(null),hl=P([]),fl=P([]),Ro=M(()=>Wl(St,hl.value)),Oo=M(()=>Wl(Tt,fl.value)),Ct=P(!1),xl=P("batter"),Qa=P(410);
    function jl(){
      const t=typeof window<"u"?window.innerWidth:410;
      Qa.value=t<380?"100%":t<480?"92%":410
    }
    const Za=P(null),$a=P(null);
    let bl=null,yl=null;
    function Ta(){
      bl?.destroy(),yl?.destroy(),bl=null,yl=null,_e(()=>{
        const t=Za.value;
        t&&(bl=new mt(t,{
          animation:150,handle:".visibility-drag-handle",ghostClass:"visibility-item-ghost",onEnd(){
            const n=Array.from(t.querySelectorAll(".visibility-item")).map(c=>c.getAttribute("data-key")).filter(Boolean);
            n.length&&(hl.value=n)
          }
          
        }
        ));
        const e=$a.value;
        e&&(yl=new mt(e,{
          animation:150,handle:".visibility-drag-handle",ghostClass:"visibility-item-ghost",onEnd(){
            const n=Array.from(e.querySelectorAll(".visibility-item")).map(c=>c.getAttribute("data-key")).filter(Boolean);
            n.length&&(fl.value=n)
          }
          
        }
        ))
      }
      )
    }
    function ql(){
      jl(),xl.value="batter",ke.value=cl.value==null?null:[...cl.value],Ve.value=vl.value==null?null:[...vl.value],hl.value=[...Fl.value],fl.value=[...Kl.value],Ct.value=!0,_e(()=>Ta())
    }
    Oe(xl,()=>{
      Ct.value&&_e(()=>Ta())
    }
    ),Oe(Ct,t=>{
      t||(bl?.destroy(),yl?.destroy(),bl=null,yl=null)
    }
    );
    function Eo(t){
      const e=ke.value;
      return e==null?!0:e.length===0?!1:e.includes(t)
    }
    function No(t,e){
      if(e){
        if(ke.value==null)return;
        if(ke.value.length===0){
          ke.value=[t];
          return
        }
        const n=new Set(ke.value);
        n.add(t),ke.value=Array.from(n)
      }
      else ke.value==null?ke.value=St.map(n=>n.key).filter(n=>n!==t):ke.value=ke.value.filter(n=>n!==t)
    }
    function en(t){
      ke.value=t?null:[]
    }
    function zo(){
      const t=ke.value,e=St.map(n=>n.key);
      if(t==null)ke.value=[];
      else if(t.length===0)ke.value=null;
      else{
        const n=new Set(t),c=e.filter(u=>!n.has(u));
        ke.value=c.length===0?null:c
      }
      
    }
    function Lo(t){
      const e=Ve.value;
      return e==null?!0:e.length===0?!1:e.includes(t)
    }
    function Ao(t,e){
      if(e){
        if(Ve.value==null)return;
        if(Ve.value.length===0){
          Ve.value=[t];
          return
        }
        const n=new Set(Ve.value);
        n.add(t),Ve.value=Array.from(n)
      }
      else Ve.value==null?Ve.value=Tt.map(n=>n.key).filter(n=>n!==t):Ve.value=Ve.value.filter(n=>n!==t)
    }
    function tn(t){
      Ve.value=t?null:[]
    }
    function Mo(){
      const t=Ve.value,e=Tt.map(n=>n.key);
      if(t==null)Ve.value=[];
      else if(t.length===0)Ve.value=null;
      else{
        const n=new Set(t),c=e.filter(u=>!n.has(u));
        Ve.value=c.length===0?null:c
      }
      
    }
    async function Do(){
      await Vo(async()=>{
        cl.value=ke.value,vl.value=Ve.value,Fl.value=[...hl.value],Kl.value=[...fl.value],Gl(ro,cl.value),Gl(uo,vl.value),Gl(so,Fl.value),Gl(io,Kl.value),Ct.value=!1,J.success("已保存到本地")
      }
      )
    }
    function Go(){
      ke.value=null,Ve.value=null,hl.value=St.map(t=>t.key),fl.value=Tt.map(t=>t.key),_e(()=>Ta()),J.success("已恢复默认，请点击「保存」应用到表格")
    }
    const Wo={
      homeTeamId:[{
        required:!0,message:"请选择主队",trigger:"change"
      }
      ],awayTeamId:[{
        required:!0,message:"请选择客队",trigger:"change"
      }
      ]
    }
    ,m=aa({
      homeTeamId:void 0,awayTeamId:void 0,gameTime:"",gameEndTime:"",gameday:"",gameNumber:void 0,venue:"",stadiumId:null,status:"scheduled",gameMode:"BASEBALL",stageCode:null,groupCode:null,roundNo:void 0,bracketSlot:void 0,homeScoreByInning:[],awayScoreByInning:[],totalInnings:7,homeScore:void 0,awayScore:void 0,homeE:void 0,awayE:void 0,spectatorCount:void 0,umpireHp:"",umpire1b:"",umpire2b:"",umpire3b:"",recorders:"",gameTag:"",remark:"",isSpecialResult:!1,showRemarkInCard:!1,includeStatsInRanking:!0
    }
    ),te=P([]),le=P([]),engineManaged=P(!1),manualPitcherRunIds=new Set(),pitcherTransferVisible=P(!1),pitcherTransferSource=P(null),pitcherTransferTargets=P([]),reviewDirty=P(!1),reviewVersion=P(0),resultPositionRows=P({}),dirtyFieldingPlayers=new Set();
    let ln=0;
    function at(){
      return ln+=1,ln
    }
    const nt=P([]),ot=P([]),Fo=M(()=>{
      const t=m.homeTeamId,e=m.awayTeamId;
      return t!=null&&e!=null&&t!==e
    }
    ),D=aa({
      
    }
    ),ee=aa({
      
    }
    );
    function He(t){
      return t._asPitcher===!0
    }
    function st(t){
      return t._asCatcher===!0
    }
    function Te(t){
      return t._catcherOnly===!0
    }
    const je=M(()=>te.value.filter(He)),qe=M(()=>le.value.filter(He)),G=M(()=>te.value.filter(t=>!He(t)&&!Te(t)&&!t._fieldingOnly)),W=M(()=>le.value.filter(t=>!He(t)&&!Te(t)&&!t._fieldingOnly)),fieldingRowsAway=M(()=>resultFieldingRows(le.value)),fieldingRowsHome=M(()=>resultFieldingRows(te.value)),Yl=M(()=>le.value.filter(st)),Jl=M(()=>te.value.filter(st));
    // 守备表行：同名球员的打者行/投手行只保留一行；纯投手行以 P 纳入，补入的守备专用行也纳入。
    function resultFieldingRows(rows){
      const byPlayer=new Map();
      for(const row of rows){
        const id=Number(row?.id);
        if(!Number.isInteger(id)||id<=0)continue;
        const score=(row._fieldPosition?2:0)+(He(row)?0:1)+(row._fieldingOnly?1:0);
        const current=byPlayer.get(id);
        if(!current||score>current.score)byPlayer.set(id,{row,score})
      }
      return [...byPlayer.values()].map(item=>item.row)
    }
    function an(t,e,n){
      return Ni(t.map((c,u)=>({
        key:Pe(c),battingOrder:Number(O(t,u,e).battingOrder)||0,position:na(O(t,u,e).position)
      }
      )).filter(c=>c.battingOrder>=1),n,$.value,{extraBatter:epRule.value})
    }
    const gl=M(()=>an(W.value,!0,ne.value[m.awayTeamId]??"客队")),kl=M(()=>an(G.value,!1,ne.value[m.homeTeamId]??"主队")),Ko=M(()=>[gl.value,kl.value].filter(t=>!t.valid).map(t=>t.message).join("；"));
    function nn(t,e){
      const n=t.map((S,v)=>{
        const f=O(t,v,e);
        return{
          battingOrder:Number(f.battingOrder)||0,position:na(f.position)
        }
        
      }
      ).filter(S=>S.battingOrder>=1),c=new Set(n.map(S=>S.position).filter(Boolean)),u=[];
      for(const S of zi)c.has(S)||u.push(S);
      (m.gameMode||$.value)==="SOFTBALL"&&!c.has("XF")&&u.push("XF");
      const p=c.has("P"),_=c.has("DH");
      return(!p&&!_||p&&_)&&u.unshift("P","DH"),Array.from(new Set(u))
    }
    function on(t){
      const e=new Set(t);
      return[...ge.value].sort((n,c)=>(e.has(n)?0:1)-(e.has(c)?0:1))
    }
    function Me(t,e){
      return`${e?"★ ":""}${t==="EP"?"EP (额外打击者)":Ui(t)}`
    }
    const sn=M(()=>nn(W.value,!0)),rn=M(()=>nn(G.value,!1)),it=M(()=>new Set(sn.value)),rt=M(()=>new Set(rn.value)),Xl=M(()=>on(sn.value)),Ql=M(()=>on(rn.value)),Ca=M(()=>Ml.value?it.value:rt.value),xo=M(()=>Ml.value?Xl.value:Ql.value),Ba=M(()=>De.value?it.value:rt.value),jo=M(()=>De.value?Xl.value:Ql.value);
    function un(t,e,n){
      if(n<0||n>=t.length)return!1;
      const c=O(t,n,e),u=Number(c.battingOrder)||0;
      let p=na(c.position);
      if(u<1||!p)return!1;
      const _=(m.gameMode||$.value)==="SOFTBALL";
      _&&(p==="XF1"||p==="XF2")&&(p="XF");
      let S=0;
      for(let v=0;
      v<t.length;
      v++){
        const f=O(t,v,e),U=Number(f.battingOrder)||0;
        let k=na(f.position);
        if(U>=1&&_&&(k==="XF1"||k==="XF2")&&(k="XF"),U>=1&&k===p&&(S+=1),S>1)return!0
      }
      return!1
    }
    function qo({
      row:t,rowIndex:e
    }
    ){
      if(T(t))return"row-totals";
      const n=Pe(t);
      return gl.value.invalidRowKeys.has(n)||un(W.value,!0,e)?"row-invalid-fielding":""
    }
    function Yo({
      row:t,rowIndex:e
    }
    ){
      if(T(t))return"row-totals";
      const n=Pe(t);
      return kl.value.invalidRowKeys.has(n)||un(G.value,!1,e)?"row-invalid-fielding":""
    }
    function Ha(t,e){
      switch(t){
        case"away-batter":Ol.value=e;
        break;
        case"home-batter":El.value=e;
        break;
        case"away-pitcher":Nl.value=e;
        break;
        case"home-pitcher":zl.value=e;
        break;
        case"away-catcher":Ll.value=e;
        break;
        case"home-catcher":Al.value=e;
        break
      }
      
    }
    function dn(t,e){
      return e?t==="away-catcher"||t==="home-catcher"?Pe(e):T(e)?`totals-${t}`:Pe(e):""
    }
    function Qt(t,e){
      Ha(t,dn(t,e))
    }
    const EDITABLE_CELL_SELECTOR="input, textarea, select, .stat-input, .el-select, .el-input-number";
    function Zt(t,e){
      const c={
        "away-batter":ft.value,"home-batter":bt.value,"away-pitcher":yt.value,"home-pitcher":gt.value,"away-catcher":kt.value,"home-catcher":Vt.value
      }
      // 行点击/输入聚焦都保持当前行选中，不因再次点击而取消强调
      const u=dn(t,e);
      Ha(t,u),c?.setCurrentRow?.(e)
    }
    function Pe(t){
      const e=t;
      return e._rowId!=null?`row_${e._rowId}`:e.supplementId?`p_${t.id}_${e.supplementId}`:`p_${t.id}`
    }
    function Xo(t){
      const e=t?.trim();
      return e==="away-batter"||e==="home-batter"||e==="away-pitcher"||e==="home-pitcher"||e==="away-catcher"||e==="home-catcher"?e:null
    }
    function Qo(t){
      const e=Xo(t.closest("[data-game-result-nav]")?.getAttribute("data-game-result-nav"));
      if(e)return e;
      const n=t.closest(".el-table");
      return n?ft.value?.$el===n?"away-batter":bt.value?.$el===n?"home-batter":yt.value?.$el===n?"away-pitcher":gt.value?.$el===n?"home-pitcher":kt.value?.$el===n?"away-catcher":Vt.value?.$el===n?"home-catcher":null:null
    }
    // 键盘 Tab/程序聚焦也要把当前行同步到正在编辑的统计行
    function syncEditingRow(t){
      const e=t?.target;
      if(!(e instanceof HTMLElement)||!e.closest(".game-entry-page")||!e.closest(EDITABLE_CELL_SELECTOR))return;
      const n=e.closest("tr");
      if(!n||n.classList.contains("row-totals")||n.parentElement?.tagName!=="TBODY")return;
      const c=Qo(e);
      if(!c)return;
      const u=Array.from(n.parentElement.querySelectorAll("tr")).filter(p=>!p.classList.contains("row-totals")),p=u.indexOf(n);
      p>=0&&Zo(c,p)
    }
    function mn(t){
      const e=t.querySelector(".el-input-number .el-input__inner");
      if(e?.closest(".stat-input"))return e;
      const n=t.querySelector(".stat-input .el-input__inner");
      if(n)return n;
      const c=t.querySelector('input:not([type="checkbox"])');
      return c?.closest(".stat-input")?c:null
    }
    function pn(t){
      t.focus();
      try{
        t.select()
      }
      catch{
        
      }
      
    }
    function Zo(t,e){
      if(e<0)return;
      let n;
      switch(t){
        case"away-batter":n=W.value[e];
        break;
        case"home-batter":n=G.value[e];
        break;
        case"away-pitcher":n=qe.value[e];
        break;
        case"home-pitcher":n=je.value[e];
        break;
        case"away-catcher":n=Yl.value[e];
        break;
        case"home-catcher":n=Jl.value[e];
        break;
        default:return
      }
      if(!n)return;
      const c=Pe(n);
      switch(t){
        case"away-batter":Ol.value=c;
        break;
        case"home-batter":El.value=c;
        break;
        case"away-pitcher":Nl.value=c;
        break;
        case"home-pitcher":zl.value=c;
        break;
        case"away-catcher":Ll.value=c;
        break;
        case"home-catcher":Al.value=c;
        break
      }
      
    }
    function $t(t){
      if(B.value)return;
      const e=t.key;
      if(e!=="ArrowUp"&&e!=="ArrowDown"&&e!=="ArrowLeft"&&e!=="ArrowRight")return;
      const n=t.target;
      if(!n||!(n instanceof HTMLElement))return;
      const c=n instanceof HTMLInputElement?n:n.closest("input");
      if(!c||!(c instanceof HTMLInputElement)||!c.closest(".stat-input"))return;
      const u=c.closest("td");
      if(!u)return;
      const p=u.closest("tr");
      if(!p?.parentElement||p.parentElement.tagName!=="TBODY"||p.classList.contains("row-totals"))return;
      const _=Qo(c),S=p.parentElement,v=Array.from(S.querySelectorAll("tr")).filter(L=>!L.classList.contains("row-totals")),f=v.indexOf(p);
      if(f<0)return;
      const U=p.cells,k=u.cellIndex;
      if(e==="ArrowLeft"||e==="ArrowRight"){
        const L=e==="ArrowLeft"?-1:1;
        let se=k+L;
        for(;
        se>=0&&se<U.length;
        ){
          const F=mn(U[se]);
          if(F){
            t.preventDefault(),t.stopPropagation(),pn(F);
            return
          }
          se+=L
        }
        return
      }
      const x=f+(e==="ArrowUp"?-1:1);
      if(x<0||x>=v.length)return;
      t.preventDefault(),t.stopPropagation();
      const N=v[x].cells;
      if(k<0||k>=N.length)return;
      const A=N[k],Z=mn(A);
      Z&&(_&&Zo(_,x),pn(Z))
    }
    function cn(t,e,n){
      const c=String(n??"").trim(),u=c==="/"||c===""?c==="/"?"/":"":/^\d+$/.test(c)?c:t[e]??"";
      for(;
      t.length<=e;
      )t.push("");
      t[e]=u
    }
    function vn(t){
      if(!t||!t.length)return 0;
      for(let e=t.length-1;
      e>=0;
      e--)if(t[e]!=null&&t[e]!==""&&t[e]!=="/")return e+1;
      return 0
    }
    const Pa=M(()=>{
      const t=m.totalInnings??he.value,e=Math.max(vn(m.homeScoreByInning),vn(m.awayScoreByInning));
      return Math.max(7,t,e)
    }
    );
    function hn(t,e){
      return(t==="away"?m.awayScoreByInning:m.homeScoreByInning)[e]??""
    }
    function fn(t){
      return t?t.reduce((e,n)=>e+(n&&n!=="/"&&Number(n)||0),0):0
    }
    const bn=M(()=>fn(m.homeScoreByInning)),yn=M(()=>fn(m.awayScoreByInning));
    Oe(()=>m.gameday,t=>{
      if(!t||t.length<10)return;
      const e=n=>!n||n.length<19?`${t} 09:00:00`:t+n.slice(10);
      m.gameTime&&(m.gameTime=e(m.gameTime)),m.gameEndTime&&(m.gameEndTime=e(m.gameEndTime))
    }
    ),Oe(B,t=>{
      try{
        if(typeof window>"u")return;
        window.localStorage.setItem(oo,t?"1":"0")
      }
      catch{
        
      }
      
    }
    ,{
      immediate:!0
    }
    );
    const gn=M(()=>{
      const t=m.gameday;
      if(!t||t.length<10)return;
      const e=new Date(t+"T12:00:00");
      return Number.isNaN(e.getTime())?void 0:e
    }
    ),kn=M(()=>{
      const t=m.homeTeamId;
      return t==null?0:G.value.reduce((e,n)=>e+(Number(D[X(n,t)]?.h)||0),0)
    }
    ),Vn=M(()=>{
      const t=m.awayTeamId;
      return t==null?0:W.value.reduce((e,n)=>e+(Number(D[X(n,t)]?.h)||0),0)
    }
    ),_n=M(()=>{
      const t=m.homeTeamId;
      if(t==null)return bn.value;
      const e=G.value.reduce((n,c)=>n+(Number(D[X(c,t)]?.r)||0),0);
      return G.value.length?e:bn.value
    }
    ),wn=M(()=>{
      const t=m.awayTeamId;
      if(t==null)return yn.value;
      const e=W.value.reduce((n,c)=>n+(Number(D[X(c,t)]?.r)||0),0);
      return W.value.length?e:yn.value
    }
    ),In=M(()=>{
      const t=m.homeTeamId;
      return t==null?0:G.value.reduce((e,n)=>e+(Number(D[X(n,t)]?.e)||0),0)
    }
    ),Sn=M(()=>{
      const t=m.awayTeamId;
      return t==null?0:W.value.reduce((e,n)=>e+(Number(D[X(n,t)]?.e)||0),0)
    }
    );
    function O(t,e,n){
      const c=t[e],u=n?m.awayTeamId:m.homeTeamId;
      if(!c||u==null)return D._||={
        
      };
      const p=X(c,u);
      return p in D||(D[p]={
        ...Xe
      }
      ),D[p]
    }
    function H(t,e){
      const n=(t?qe.value:je.value)[e];
      if(!n||m.homeTeamId==null||m.awayTeamId==null)return ee._||={
        
      };
      const c=X(n,t?m.awayTeamId:m.homeTeamId);
      return c in ee||(ee[c]={
        ...Tl
      }
      ),ee[c]
    }
    function Zl(t,e){
      const n=(t?qe.value:je.value)[e],c=t?m.awayTeamId:m.homeTeamId;
      if(!n||c==null)return D._||={
        
      };
      const u=X(n,c);
      return u in D||(D[u]={
        ...Xe
      }
      ),D[u]
    }
    function Ce(t,e){
      const n=(t?Yl.value:Jl.value)[e],c=t?m.awayTeamId:m.homeTeamId;
      if(!n||c==null)return D._||={
        
      };
      const u=X(n,c);
      return u in D||(D[u]={
        ...Xe
      }
      ),D[u]
    }
    function catcherTotals(t){
      const e=t?Yl.value:Jl.value,n={pb:0,catcherSb:0,catcherCs:0};
      e.forEach((row,i)=>{
        const c=Ce(t,i);
        n.pb+=Number(c?.pb)||0,n.catcherSb+=Number(c?.catcherSb)||0,n.catcherCs+=Number(c?.catcherCs)||0
      }
      );
      return n
    }
    function catcherSummary(t){
      return ({columns:e})=>{
        const n=catcherTotals(t),nameIndex=Math.max(0,e.length-5),start=e.length-3,keys=["pb","catcherSb","catcherCs"];
        return e.map((c,i)=>i===nameIndex?"Totals":i>=start?String(n[keys[i-start]]):"")
      }
    }
    const catcherSummaryAway=catcherSummary(!0),catcherSummaryHome=catcherSummary(!1);
    function Tn(t,e){
      const n=H(t,e).pitcherOrder;
      return n!=null&&n>=1?n:"-"
    }
    function Fe(t,e){
      return t===0||!Number.isFinite(t)?"0":t.toFixed(e).replace(/\.?0+$/,"")
    }
    function Cn(t){
      const e=Number(t?.ab)||0,n=Number(t?.h)||0;
      return e<=0?"0":Fe(n/e,2)
    }
    function $o(t){
      const e=Number(t?.h)||0,n=Number(t?.doubles)||0,c=Number(t?.triples)||0,u=Number(t?.hr)||0,p=Number(t?.insideParkHr)||0;
      return Math.max(0,e-n-c-u-p)+n*2+c*3+u*4+p*4
    }
    function Vl(t){
      const e=Number(t?.pa)||0,n=Number(t?.h)||0,c=Number(t?.bbHp)||0;
      return e<=0?"0":Fe((n+c)/e,3)
    }
    function _l(t){
      const e=Number(t?.ab)||0;
      return e<=0?"0":Fe($o(t)/e,3)
    }
    function $l(t){
      const e=Number(Vl(t)),n=Number(_l(t));
      return!Number.isFinite(e)||!Number.isFinite(n)?"0":Fe(e+n,3)
    }
    function Bn(t){
      const e=Number(t?.er)||0,n=Number(t?.ip)||0;
      if(n<=0)return"0";
      const c=hi(n);
      return Fe(e*9/c,2)
    }
    function Hn(t){
      return t?(Number(t.sh)||0)+(Number(t.sf)||0):0
    }
    function Un(t,e){
      t&&(t.sh=Math.max(0,Math.floor(Number(e)||0)),t.sf=0)
    }
    function decisionValue(t){
      if(!t)return"";
      if(Number(t.w)>0)return"W";
      if(Number(t.l)>0)return"L";
      if(Number(t.sv)>0)return"SV";
      return""
    }
    function applyDecision(t,e){
      t&&(t.w=e==="W"?1:0,t.l=e==="L"?1:0,t.sv=e==="SV"?1:0)
    }
    function fieldingStatsFor(t,e){
      if(e==null)return{...Xe};
      const n=X(t,e);
      if(!(n in D))D[n]={...Xe};
      return D[n]
    }
    function fieldingStatsAway(t){
      return fieldingStatsFor(t,m.awayTeamId)
    }
    function fieldingStatsHome(t){
      return fieldingStatsFor(t,m.homeTeamId)
    }
    function Pn(t,e){
      const n=e?m.awayTeamId:m.homeTeamId;
      if(n==null)return{
        pa:0,ab:0,r:0,h:0,e:0,bbHp:0,sb:0,cs:0,so:0,rbi:0,doubles:0,triples:0,hr:0,insideParkHr:0,gdp:0,sh:0,sf:0,bb:0,ibb:0,hbp:0,io:0,shSf:0,fieldingGs:0,defInn:0,dp:0,po:0,a:0
      };
      let c=0,u=0,p=0,_=0,S=0,v=0,f=0,U=0,k=0,x=0,N=0,A=0,Z=0,L=0,se=0,F=0,w=0,h=0,E=0,gdp=0,sh=0,sf=0,bb=0,ibb=0,hbp=0,io=0;
      const b=[];
      for(const ye of t){
        const de=D[X(ye,n)];
        if(de){
          const l=de;
          c+=Number(de.pa)||0,u+=Number(de.ab)||0,p+=Number(de.r)||0,_+=Number(de.h)||0,S+=Number(de.e)||0,v+=Number(de.bbHp)||0,f+=Number(de.sb)||0,U+=Number(l.cs)||0,k+=Number(de.so)||0,x+=Number(de.rbi)||0,N+=Number(de.doubles)||0,A+=Number(de.triples)||0,Z+=Number(de.hr)||0,L+=Number(de.insideParkHr)||0,se+=(Number(l.sh)||0)+(Number(l.sf)||0),F+=Number(l.fieldingGs)||0,b.push(Number(l.defInn)||0),w+=Number(l.dp)||0,h+=Number(l.po)||0,E+=Number(l.a)||0,gdp+=Number(l.gdp)||0,sh+=Number(l.sh)||0,sf+=Number(l.sf)||0,bb+=Number(l.bb)||0,ibb+=Number(l.ibb)||0,hbp+=Number(l.hbp)||0,io+=Number(l.io)||0
        }
        
      }
      const ue=Zn(b);
      return{
        pa:c,ab:u,r:p,h:_,e:S,bbHp:v,sb:f,cs:U,so:k,rbi:x,doubles:N,triples:A,hr:Z,insideParkHr:L,gdp:gdp,sh:sh,sf:sf,bb:bb,ibb:ibb,hbp:hbp,io:io,shSf:se,fieldingGs:F,defInn:ue,dp:w,po:h,a:E
      }
      
    }
    const es=M(()=>Pn(W.value,!0)),ts=M(()=>Pn(G.value,!1)),ls=M(()=>{
      const t=W.value;
      return t.length===0?[]:[...t,{
        _totals:!0,...es.value
      }
      ]
    }
    ),as=M(()=>{
      const t=G.value;
      return t.length===0?[]:[...t,{
        _totals:!0,...ts.value
      }
      ]
    }
    );
    function Rn(t){
      const e=t?qe.value:je.value,n=t?m.awayTeamId:m.homeTeamId,c={
        ip:0,pitchR:0,er:0,pitchH:0,pitchDoubles:0,pitchTriples:0,pitchBbHp:0,pitchSo:0,pitchHr:0,pitchInsideParkHr:0,pitchSh:0,pitchSf:0,pitAb:0,pitE:0,pitchPa:0,pitchBf:0,np:0,pitchBb:0,pitchIbb:0,pitchHbp:0,pitchIo:0,pickoffAttempts:0,wp:0,bk:0,go:0,fo:0,gs:0,svo:0,cg:0,pg:0,w:0,l:0,sv:0,hld:0
      };
      if(n==null)return c;
      const u=[],p={
        ...c
      };
      for(let _=0;
      _<e.length;
      _++){
        const S=H(t,_),v=e[_],f=D[X(v,n)];
        p.pitAb+=Number(S.pitAb)||0,p.pitE+=Number(f?.e)||0,u.push(Number(S.ip)||0),p.pitchR+=Number(S.pitchR)||0,p.er+=Number(S.er)||0,p.pitchH+=Number(S.pitchH)||0,p.pitchDoubles+=Number(S.pitchDoubles)||0,p.pitchTriples+=Number(S.pitchTriples)||0,p.pitchBbHp+=Number(S.pitchBbHp)||0,p.pitchSo+=Number(S.pitchSo)||0,p.pitchHr+=Number(S.pitchHr)||0,p.pitchInsideParkHr+=Number(S.pitchInsideParkHr)||0,p.pitchSh+=Number(S.pitchSh)||0,p.pitchSf+=Number(S.pitchSf)||0,p.pitchPa+=Number(S.pitchPa)||0,p.pitchBf+=Number(S.pitchBf)||0,p.np+=Number(S.np)||0,p.pitchBb+=Number(S.pitchBb)||0,p.pitchIbb+=Number(S.pitchIbb)||0,p.pitchHbp+=Number(S.pitchHbp)||0,p.pitchIo+=Number(S.pitchIo)||0,p.pickoffAttempts+=Number(S.pickoffAttempts)||0,p.wp+=Number(S.wp)||0,p.bk+=Number(S.bk)||0,p.go+=Number(S.go)||0,p.fo+=Number(S.fo)||0,p.gs+=Number(S.gs)||0,p.svo+=Number(S.svo)||0,p.cg+=Number(S.cg)||0,p.pg+=Number(S.pg)||0,p.w+=Number(S.w)||0,p.l+=Number(S.l)||0,p.sv+=Number(S.sv)||0,p.hld+=Number(S.hld)||0
      }
      return p.ip=Zn(u),p
    }
    const ns=M(()=>Rn(!0)),os=M(()=>Rn(!1)),ss=M(()=>{
      const t=qe.value;
      if(t.length===0)return[];
      const e=ns.value;
      return[...t,{
        _totals:!0,...e
      }
      ]
    }
    ),is=M(()=>{
      const t=je.value;
      if(t.length===0)return[];
      const e=os.value;
      return[...t,{
        _totals:!0,...e
      }
      ]
    }
    );
    function T(t){
      return!!t?._totals
    }
    const wl=P(!1),De=P(!0),el=P("batter"),et=P(null),Ye=P(""),Il=P(""),rs=M(()=>De.value?ot.value:nt.value);
    function us(t){
      Il.value=t
    }
    const ea=M(()=>{
      const t=rs.value,e=Il.value.trim().toLowerCase();
      return e?t.filter(n=>{
        const c=(n.name??"").toLowerCase(),u=Re(n.number)??"";
        return c.includes(e)||u.includes(e)
      }
      ):t
    }
    );
    Oe([ea,Il],()=>{
      Il.value.trim()&&ea.value.length===1&&(et.value=ea.value[0].id,En())
    }
    );
    function tl(t,e="batter"){
      De.value=t,el.value=e,et.value=null,Ye.value="",xe.value="",$e.value="",_t.value="",Il.value="",wl.value=!0,_e(()=>{
        ua.value?.focus?.()
      }
      )
    }
    function On(){
      const t=et.value;
      return(De.value?ot.value:nt.value).find(e=>e.id===t)??null
    }
    function En(){
      const t=On();
      t?(Ye.value=(t.positions?.[0]??t.position??"")||"",xe.value=Re(t.number)??"",$e.value=t.batHand??"",_t.value=t.throwHand??""):(Ye.value="",xe.value="",$e.value="",_t.value="")
    }
    function Nn(){
      et.value;
      const t=On();
      if(!t||!m.homeTeamId||!m.awayTeamId)return;
      const e=De.value?m.awayTeamId:m.homeTeamId,n=el.value==="pitcher",c=el.value==="catcher",u=De.value?le.value:te.value;
      if(c){
        const v=u.find(f=>f.id===t.id&&(f.teamId==null||f.teamId===e));
        if(v){
          v._asCatcher=!0,Te(v)||(v._catcherOnly=!1);
          const f=X(v,e);
          f in D||(D[f]={
            ...Xe
          }
          );
          const U=D[f];
          Ye.value&&(U.position=Ye.value),xe.value&&(U.number=xe.value),$e.value&&(U.batHand=$e.value),J.success("该球员已在名单中，已合并捕手数据（未新增重复行）");
          return
        }
        
      }
      const p={
        ...t,supplementId:Date.now(),teamId:e,_asPitcher:n,...c?{
          _asCatcher:!0,_catcherOnly:!0
        }
        :{
          
        }
        
      };
      if(c){
        const v=De.value?le.value:te.value,f=v.filter(N=>!He(N)&&!Te(N)),U=v.filter(He),k=v.filter(N=>st(N)&&Te(N)),x=[...f,...U,...k,p];
        De.value?le.value=x:te.value=x
      }
      else De.value?le.value=[...le.value,p]:te.value=[...te.value,p];
      const _=X(p,e);
      _ in D||(D[_]={
        ...Xe
      }
      ),n&&!(_ in ee)&&(ee[_]={
        ...Tl
      }
      );
      const S=D[_];
      if(S.position=Ye.value||(c?"C":void 0)||t.positions?.[0]||t.position||void 0,S.number=xe.value||void 0,S.batHand=$e.value||void 0,n){
        const v=ee[_];
        v.position=Ye.value||t.positions?.[0]||t.position||"P",v.number=xe.value||void 0,v.throwHand=_t.value||void 0
      }
      if(da.value&&!c){
        const v=De.value?le.value:te.value;
        if(n){
          const f=v.filter(He),U=new Set(f.map(k=>H(De.value,f.indexOf(k)).pitcherOrder).filter(k=>k!=null&&k>=1));
          for(let k=1;
          k<=f.length;
          k++)if(!U.has(k)){
            ee[_].pitcherOrder=k;
            break
          }
          
        }
        else{
          const f=v.filter(k=>!He(k)&&!Te(k)),U=new Set(f.map(k=>D[X(k,e)]?.battingOrder).filter(k=>k!=null&&k>=1&&k<=q.value));
          for(let k=1;
          k<=q.value;
          k++)if(!U.has(k)){
            S.battingOrder=k;
            break
          }
          
        }
        
      }
      
    }
    function ds(){
      Nn(),et.value=null,Ye.value="",xe.value="",$e.value="",_t.value="",_e(()=>ua.value?.focus?.())
    }
    function ms(){
      Nn(),wl.value=!1
    }
    async function ps(t){
      const e=t?At.value:Mt.value;
      if(e.length===0)return;
      const n=t?m.awayTeamId:m.homeTeamId;
      if(n==null)return;
      try{
        await dt.confirm(t?`确定要移除选中的 ${e.length} 名捕手吗？`:`确定要删除选中的 ${e.length} 名捕手吗？`,t?"批量移除确认":"批量删除确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      const c=e.filter(p=>Te(p)),u=e.filter(p=>!Te(p));
      c.length&&Ra(t,c,!1);
      for(const p of u){
        p._asCatcher=!1;
        const _=D[X(p,n)];
        _&&(_.pb=0,_.catcherSb=0,_.catcherCs=0)
      }
      t?At.value=[]:Mt.value=[],_e(()=>{
        t?kt.value?.clearSelection?.():Vt.value?.clearSelection?.()
      }
      )
    }
    async function cs(t){
      const e=t?Et.value:Nt.value;
      if(e.length!==0){
        try{
          await dt.confirm(`确定要删除选中的 ${e.length} 名打者吗？`,"批量删除确认",{
            confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
          }
          )
        }
        catch{
          return
        }
        Ra(t,e,!1),t?Et.value=[]:Nt.value=[],_e(()=>{
          t?ft.value?.clearSelection?.():bt.value?.clearSelection?.()
        }
        )
      }
      
    }
    function Ra(t,e,n){
      if(m.homeTeamId==null||m.awayTeamId==null)return;
      const c=t?le.value:te.value,u=t?m.awayTeamId:m.homeTeamId,p=new Set(e.map(S=>Pe(S))),_=c.filter(S=>!p.has(Pe(S)));
      for(const S of e){
        const v=X(S,u),statId=n?ee[v]?.statId:D[v]?.statId;
        statId!=null&&removedStatRows.set(statId,`${S.teamId??u}_${S.id}_${n?1:0}`);
        _.some(f=>X(f,u)===v)||(delete D[v],delete ee[v])
      }
      t?le.value=_:te.value=_
    }
    function removedStatIdsFor(rows){
      const current=new Set(rows.map(S=>`${S.teamId}_${S.playerId}_${S.isPitcher?1:0}`));
      // 统计行已全部删除的球员不能再带逐位置 parts，否则后端按 stats 校验会 400；
      // 在生成保存 payload 前把其逐位置状态一并清掉。
      const activePlayers=new Set(rows.map(S=>`${S.teamId}_${S.playerId}`));
      for(const key of [...dirtyFieldingPlayers]){
        if(activePlayers.has(key))continue;
        dirtyFieldingPlayers.delete(key);
        if(key in resultPositionRows.value){
          const next={...resultPositionRows.value};
          delete next[key];
          resultPositionRows.value=next
        }
      }
      return [...removedStatRows].filter(([,key])=>!current.has(key)).map(([statId])=>statId)
    }
    function zn(t,e){
      const n=t?qe.value:je.value,c=t?le.value:te.value;
      if(!n[e]||m.homeTeamId==null||m.awayTeamId==null)return;
      const u=t?m.awayTeamId:m.homeTeamId,p=H(t,e),_=new Set(n.map((S,v)=>v===e?void 0:H(t,v).pitcherOrder).filter(S=>S!=null&&S>=1));
      if(p.pitcherOrder!=null&&p.pitcherOrder>=1)p.pitcherOrder=void 0,Ea(u,c,t);
      else for(let S=1;
      S<=n.length;
      S++)if(!_.has(S)){
        p.pitcherOrder=S;
        break
      }
      
    }
    async function backendDeleteCheck(t,row){
      const teamId=t?m.awayTeamId:m.homeTeamId;
      const stats=ee[X(row,teamId)];
      const statId=stats?.statId??stats?.id;
      if(statId==null)return null;
      try{
        const result=await il.checkStatRowDelete(pe.value,statId);
        return result?.data??null
      }
      catch{
        return null
      }
    }
    async function vs(t){
      const e=t?zt.value:Lt.value;
      if(e.length===0)return;
      const teamId=t?m.awayTeamId:m.homeTeamId;
      let blocker=null;
      for(const row of e){
        const fields=nonZeroPitcherFields(ee[X(row,teamId)],D[X(row,teamId)]);
        if(fields.length){
          blocker={row,fields};
          break
        }
      }
      if(blocker){
        const check=await backendDeleteCheck(t,blocker.row);
        if(check?.deletable===false){
          const action=check.recommendedAction;
          const dataText=(check.blockers??[]).filter(item=>item.type==="DATA_FIELD").map(item=>`${item.label}=${item.value}`).join("、");
          if(action==="ER_REVIEW"){
            J.warning(`该投手行仍有失分/自责分或 ER 判定：${dataText||"请先处理判定"}；请先在 ER 复核处理`);
            return
          }
          if(action==="FIELDING_REVIEW"){
            J.warning("该投手行仍有守备补记或守备位置数据；请先到「守备补记 A」处理");
            return
          }
        }
        const text=blocker.fields.map(field=>`${field.label}=${field.value}`).join("、");
        const engineFields=blocker.fields.some(field=>["pitchR","er","unearnedR","pendingR","earnedR"].includes(field.key));
        if(engineFields){
          J.warning(`该投手行仍有失分/自责分：${text}；请先在 ER 复核处理`);
          return
        }
        try{
          await dt.confirm(`该投手行还有数据：${text}。可先转记到其他投手，或清零后再删除。`,"无法删除",{
            confirmButtonText:"去转记",cancelButtonText:"取消",type:"warning"
          }
          )
        }
        catch{
          return
        }
        Ha(t?"away-pitcher":"home-pitcher",dn(t,blocker.row)),_e(()=>{
          (t?yt:gt).value?.setCurrentRow?.(blocker.row)
        }
        ),openPitcherTransfer(t,blocker.row);
        return
      }
      let backendBlocker=null;
      for(const row of e){
        const check=await backendDeleteCheck(t,row);
        if(check?.deletable===false){
          backendBlocker={row,check};
          break
        }
      }
      if(backendBlocker){
        const check=backendBlocker.check;
        const action=check.recommendedAction;
        if(action==="ER_REVIEW"){
          J.warning("该投手行仍有 ER 判定或失分；请先在 ER 复核处理");
          return
        }
        if(action==="FIELDING_REVIEW"){
          J.warning("该投手行仍有守备补记或守备位置数据；请先到「守备补记 A」处理");
          return
        }
        const dataText=(check.blockers??[]).filter(item=>item.type==="DATA_FIELD").map(item=>`${item.label}=${item.value}`).join("、");
        try{
          await dt.confirm(`该投手行还有数据：${dataText||"其他阻断项"}。可先转记到其他投手，或清零后再删除。`,"无法删除",{
            confirmButtonText:"去转记",cancelButtonText:"取消",type:"warning"
          }
          )
        }
        catch{
          return
        }
        Ha(t?"away-pitcher":"home-pitcher",dn(t,backendBlocker.row)),_e(()=>{
          (t?yt:gt).value?.setCurrentRow?.(backendBlocker.row)
        }
        ),openPitcherTransfer(t,backendBlocker.row);
        return
      }
      try{
        await dt.confirm(`确定要删除选中的 ${e.length} 名投手吗？`,"批量删除确认",{
          confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"
        }
        )
      }
      catch{
        return
      }
      Ra(t,e,!0),t?zt.value=[]:Lt.value=[],_e(()=>{
        t?yt.value?.clearSelection?.():gt.value?.clearSelection?.()
      }
      )
    }
    function openPitcherTransfer(t,e){
      const rows=t?ss.value:is.value;
      const key=t?Nl.value:zl.value,sourceKey=e?Pe(e):key;
      const teamId=t?m.awayTeamId:m.homeTeamId;
      const sourceIndex=rows.findIndex(row=>!T(row)&&Pe(row)===sourceKey);
      if(sourceIndex<0){
        J.warning("请先点击要转出的投手行，再点转记");
        return
      }
      const sourceRow=rows[sourceIndex];
      const sourceStats=ee[X(sourceRow,teamId)];
      const sourceStatId=sourceStats?.statId??sourceStats?.id;
      if(!sourceStats||sourceStatId==null){
        J.warning("原投手行尚未保存，请先保存后再转记");
        return
      }
      const sourceId=sourceRow?.playerId??sourceRow?.id??sourceStats.playerId;
      const source={
        playerId:sourceId,
        statId:sourceStatId,
        name:sourceRow?.name??sourceStats.name??"",
        number:sourceRow?.number??sourceStats.number??"",
        position:sourceStats.position??sourceRow?.position??"P",
        stats:sourceStats
      };
      const targets=[];
      rows.forEach((row,index)=>{
        if(index===sourceIndex||T(row))return;
        const stats=ee[X(row,teamId)];
        const playerId=row?.playerId??row?.id??stats?.playerId;
        if(playerId==null||sourceId==null||String(playerId)===String(sourceId))return;
        const number=row?.number??stats?.number??"";
        const name=row?.name??stats?.name??"";
        const position=stats?.position??row?.position??"P";
        targets.push({
          playerId,
          stats,
          label:`${number?number+"号 ":""}${name||("#"+playerId)}（${position}）`
        });
      });
      if(!targets.length){
        J.warning("同队没有其他可转记的投手");
        return
      }
      pitcherTransferSource.value=source;
      pitcherTransferTargets.value=targets;
      pitcherTransferVisible.value=!0;
    }
    async function confirmPitcherTransfer(targetPlayerId){
      const source=pitcherTransferSource.value;
      if(!source||!source.statId)return;
      pitcherTransferVisible.value=!1;
      const target=pitcherTransferTargets.value.find(item=>String(item.playerId)===String(targetPlayerId));
      const targetLabel=target?.label??String(targetPlayerId);
      const sourceLabel=`${source.number?source.number+"号 ":""}${source.name||("#"+source.playerId)}`;
      try{
        const result=await il.transferPitcher(pe.value,{
          sourceStatId:source.statId,
          targetPlayerId
        });
        const transferId=result?.data?.transferId;
        markReviewChanged();
        try{
          await dt.confirm(`已转记到 ${targetLabel}（目标已有值优先）。是否删除源行 ${sourceLabel}？`,"转记完成",{
            confirmButtonText:"删除源行",cancelButtonText:"暂不删除",type:"warning"
          })
        }
        catch{
          z.value=!1,await Na(),reviewDirty.value=!1;
          return
        }
        if(transferId!=null){
          await il.deletePitcherTransferSource(pe.value,transferId)
        }
        J.success("已转记并删除源行"),reviewDirty.value=!1;
        z.value=!1,await Na()
      }
      catch(e){
        J.error(e?.message??"转记失败"),reviewDirty.value=!1;
        z.value=!1,await Na()
      }
    }
    function markReviewChanged(){reviewDirty.value=!0,reviewVersion.value+=1}
    async function onResultBeforeLeave(t){
      if(!reviewDirty.value||t==="erReview"||t==="fieldingAdjustment")return!0;
      try{
        await dt.confirm("复核已修改服务器统计，是否重新加载最新统计？未保存的表格修改会丢失。","刷新统计",{
          confirmButtonText:"重新加载",cancelButtonText:"保留当前页",type:"warning"
        }
        )
      }
      catch{
        return!1
      }
      reviewDirty.value=!1,z.value=!1,await Na();
      return!0
    }
    async function ll(t,e){
      const n=e==="batter"?t?Cl:Bl:e==="pitcher"?t?Hl:Ul:t?Pl:Rl,c=e==="batter"?(t?Et:Nt).value:e==="pitcher"?(t?zt:Lt).value:(t?At:Mt).value,u=e==="batter"?(t?ft:bt).value:e==="pitcher"?(t?yt:gt).value:(t?kt:Vt).value;
      if(!n.value){
        n.value=!0;
        return
      }
      if(c.length===0){
        n.value=!1,_e(()=>u?.clearSelection?.());
        return
      }
      e==="batter"?await cs(t):e==="pitcher"?await vs(t):await ps(t)
    }
    function al(t,e){
      const n=e==="batter"?t?Dt:Gt:e==="pitcher"?t?Wt:Ft:t?Kt:xt;
      n.value=!n.value,_e(()=>{
        Bt(),Ht(),Ut()
      }
      )
    }
    function Ln(t,e){
      const n=t?le.value:te.value,c=t?m.awayTeamId:m.homeTeamId,u=D[X(n[e],c)];
      if(!u)return;
      const p=q.value;
      if(u.battingOrder!=null&&u.battingOrder>=1&&u.battingOrder<=p)u.battingOrder=void 0,Oa(c,n);
      else{
        const _=new Set(n.map(S=>D[X(S,c)]?.battingOrder).filter(S=>S!=null&&S>=1&&S<=p));
        for(let S=1;
        S<=p;
        S++)if(!_.has(S)){
          u.battingOrder=S;
          break
        }
        
      }
      
    }
    function Oa(t,e){
      const n=e.map(u=>({
        key:X(u,t)
      }
      )),c=q.value;
      n.filter(u=>{
        const p=D[u.key]?.battingOrder;
        return p!=null&&p>=1&&p<=c
      }
      ).forEach(({
        key:u
      }
      ,p)=>{
        D[u].battingOrder=p+1
      }
      )
    }
    function An(){
      m.stadiumId=Ee.value.find(t=>t.value===m.venue)?.stadiumId??null
    }
    async function Mn(t){
      pe.value=t?.id??null,engineManaged.value=t?.engineManaged===true,m.homeTeamId=t?.homeTeamId,m.awayTeamId=t?.awayTeamId,m.gameTime=t?.gameTime??"",m.gameEndTime=t?.gameEndTime??"",m.gameday=t?.gameday??"",m.gameNumber=t?.gameNumber,m.venue=t?.venue??"",m.stadiumId=t?.stadiumId??null,m.status=t?.status??"scheduled",m.gameMode=t?.gameMode||$.value,m.stageCode=t?.stageCode??null,m.groupCode=t?.groupCode??null,m.roundNo=t?.roundNo??void 0,m.bracketSlot=t?.bracketSlot??void 0,await Qn(t?.venue),An();
      const e=c=>c==null||c===""?"":c==="/"?"/":String(c),n=he.value;
      m.homeScoreByInning=t?.homeScoreByInning?.length?Array.from({
        length:Math.max(n,t.homeScoreByInning.length)
      }
      ,(c,u)=>e(t.homeScoreByInning[u])):Array.from({
        length:n
      }
      ,()=>""),m.awayScoreByInning=t?.awayScoreByInning?.length?Array.from({
        length:Math.max(n,t.awayScoreByInning.length)
      }
      ,(c,u)=>e(t.awayScoreByInning[u])):Array.from({
        length:n
      }
      ,()=>""),m.totalInnings=t?.totalInnings??Math.max(n,m.homeScoreByInning.length,m.awayScoreByInning.length),m.homeScore=t?.homeScore,m.awayScore=t?.awayScore,m.homeE=t?.homeE,m.awayE=t?.awayE,m.spectatorCount=t?.spectatorCount,m.umpireHp=t?.umpireHp??"",m.umpire1b=t?.umpire1b??"",m.umpire2b=t?.umpire2b??"",m.umpire3b=t?.umpire3b??"",m.recorders=t?.recorders??"",m.gameTag=t?.gameTag??"",m.remark=t?.remark??"",m.isSpecialResult=t?.isSpecialResult??!1,m.showRemarkInCard=t?.showRemarkInCard??!1,m.includeStatsInRanking=t?.includeStatsInRanking??!0,resultPositionRows.value={},dirtyFieldingPlayers.clear(),te.value=[],le.value=[],z.value=!1,Object.keys(D).forEach(c=>delete D[c]),Object.keys(ee).forEach(c=>delete ee[c]),_e(()=>Ps()),await ensureTeamOptions()
    }
    // 排赛候选兜底（Issue #318）：弹窗选项=候选（每次打开重置，防上次「历史」项泄漏）；
    // 既有主客队不在候选时仅作展示兜底（名称走全量名表，缺失再无声回退取名），保存仍走后端门槛
    async function ensureTeamOptions(){
      dlgTeams.value=[...cand.value];
      for(const c of[m.homeTeamId,m.awayTeamId]){
        if(c==null||dlgTeams.value.some(u=>u.id===c))continue;
        let u=K.value.find(p=>p.id===c)?.name??"";
        if(!u){
          try{
            u=(await fetchResult(`/api/team/${c}`))?.data?.name??""
          }catch{}
        }
        dlgTeams.value=[...dlgTeams.value,{
          id:c,name:u?`${u}（历史）`:String(c)
        }]
      }
    }
    function hs(t){
      t?(m.includeStatsInRanking=!1,m.showRemarkInCard=!0):(m.includeStatsInRanking=!0,m.showRemarkInCard=!1)
    }
    function Dn(){
      return lt.value?!!(m.homeTeamId!=null||m.awayTeamId!=null||te.value.length>0||le.value.length>0||m.gameday||m.gameTime||m.venue||m.homeScore!=null||m.awayScore!=null||m.remark||m.spectatorCount!=null||m.umpireHp||m.umpire1b||m.umpire2b||m.umpire3b||m.recorders||m.gameTag):!1
    }
    function fs(){
      return()=>!lt.value||ce.value||be.value||!Dn()?Promise.resolve(!0):dt.confirm("如有未保存的数据，离开本页面后将丢失，确定吗？","提示",{
        confirmButtonText:"离开",cancelButtonText:"留下",type:"warning"
      }
      ).then(()=>(ce.value=!0,!0)).catch(()=>!1)
    }
    Oe(lt,t=>{
      t?Se.setLeaveConfirmHandler(fs()):Se.setLeaveConfirmHandler(null)
    }
    ,{
      immediate:!0
    }
    ),ai(()=>{
      Se.setLeaveConfirmHandler(null),window.removeEventListener("resize",jl),document.removeEventListener("focusin",syncEditingRow)
    }
    ),mi((t,e)=>!lt.value||ce.value||be.value||!Dn()?!0:dt.confirm("如有未保存的数据，离开本页面后将丢失，确定吗？","提示",{
      confirmButtonText:"离开",cancelButtonText:"留下",type:"warning"
    }
    ).then(()=>(Se.removeTab(Ie.path),!0)).catch(()=>!1));
    function bs(){
      ve.push({
        name:"AdminGameNew",params:{
          eventId:Q.value
        }
        
      }
      )
    }
    function ys(){
      ve.push({
        name:"AdminGameLiveLineup",params:{
          eventId:Q.value
        }
        ,query:{
          new:"1"
        }
        
      }
      )
    }
    function gs(t){
      ve.push({
        name:"AdminGameLiveResume",params:{
          eventId:Q.value,gameId:t.id
        }
        
      }
      )
    }
    function goQuickRecord(t){
      ve.push({
        name:"AdminLiveGameQuickRecord",params:{
          eventId:Q.value,gameId:t.id
        }
        
      }
      )
    }
    function Eq(t){
      ve.push({
        name:"AdminGameLiveLineupGame",params:{
          eventId:Q.value,gameId:t.id
        }
        
      }
      )
    }
    function ks(t){
      ve.push({
        name:"AdminGameLiveWatch",params:{
          eventId:Q.value,gameId:t.id
        }
        ,query:{
          source:"server"
        }
        
      }
      )
    }
    function Vs(t){
      const e=ze.value;
      if(!e)throw new Error("无法解析租户路径，请从租户后台进入赛程页后再试");
      const n=ve.resolve({
        name:"PortalGameDetail",params:{
          tenantCode:e,eventId:String(Q.value),gameId:String(t)
        }
        
      }
      ),c=n.href||n.fullPath;
      return/^https?:\/\//i.test(c)?c:new URL(c,window.location.origin).href}function _s(t){if(!t.length){J.warning("请先勾选比赛");return}try{tt.value=t.map(e=>Vs(e.id)),ae.value=`${re.value.replace(/[/\\?%*:|"<>]/g,"_").slice(0,40)||"赛事"}_比赛拼图`,Ue.value=!0}catch(e){console.error(e),J.error(e?.message||"无法生成前台地址")}}function ws(t){ve.push({name:"AdminGameEdit",params:{eventId:Q.value,gameId:t.id}})}/* #702：BF 缺失时由 AB 反推；BB 已含 IBB，另加 HBP/SH/SF */function ta(t){if(t.pitchBf!=null)return t.pitchBf;if(t.pitAb==null)return;const e=Math.max(0,Math.floor(Number(t.pitAb)||0)),n=Number(t.pitchBb)||0,u=Number(t.pitchHbp)||0,sh=Number(t.pitchSh)||0,sf=Number(t.pitchSf)||0;return e+n+u+sh+sf}function Is(){Rt.value?.click()}async function Ss(t){const e=t.target,n=e.files?.[0];if(e.value="",!!n)try{let U=function(x,N,A,Z,L,se){for(const F of Z){if(nl(A,F))continue;const w=`${
      x
    }
    -${
      F.name
    }
    -${
      F.number??""
    }
    `;f.has(w)||f.set(w,{key:w,teamId:x,teamSide:N,name:F.name,number:F.number,role:L,position:F.position,rows:[]}),f.get(w).rows.push({type:se,row:F})}};const c=await n.text(),u=JSON.parse(c);let p,_;if(u.homeTeamName||u.awayTeamName){const x=Z=>K.value.find(L=>L.name===Z||L.name?.includes(Z)||Z?.includes(L.name??"")),N=u.homeTeamName?x(u.homeTeamName):null,A=u.awayTeamName?x(u.awayTeamName):null;if(u.homeTeamName&&!N){J.warning(`未找到主队「${
      u.homeTeamName
    }
    」`);return}if(u.awayTeamName&&!A){J.warning(`未找到客队「${
      u.awayTeamName
    }
    」`);return}p=N?.id,_=A?.id}if(p==null||_==null||p===_){J.warning("请确保 JSON 中包含可匹配的主队、客队名称");return}const[S,v]=await Promise.all([Je(p),Je(_)]),f=new Map;U(p,"home",S,u.batters?.home??[],"batter","batter"),U(_,"away",v,u.batters?.away??[],"batter","batter"),U(p,"home",S,u.pitchers?.home??[],"pitcher","pitcher"),U(_,"away",v,u.pitchers?.away??[],"pitcher","pitcher");const k=[...f.values()];if(k.length>0){Ze.value=k,We.value={},ct.value=S,vt.value=v,ht.value=p,ul.value=_,Ot.value=u,Ae.value=!0;return}await Wn(u,p,_,S,v,{})}catch(c){console.error(c),J.error("导入失败："+(c instanceof Error?c.message:"JSON 格式错误"))}}function Ts(t){const e={...We.value};t.playerId?e[t.key]=t.playerId:delete e[t.key],We.value=e}const Sl=P(null);async function Cs(t){if(!((We.value[t.key]??0)>0)&&!Sl.value){Sl.value=t.key;try{const e=t.number!=null&&t.number!==""?String(t.number):"",n=t.position||"P",c=(await La.create({teamId:t.teamId,name:t.name,number:e||void 0,positions:[n]}))?.data?.id;if(!c)throw new Error("创建成功但未返回球员 ID");const u=await La.get(c);if(!u)throw new Error("无法获取新创建的球员");t.teamSide==="home"?ct.value=[...ct.value,u]:vt.value=[...vt.value,u],We.value={...We.value,[t.key]:u.id},J.success(`已创建球员：${
      t.name
    }
     #${
      e||"-"
    }
    `)}catch(e){console.error(e),J.error(e instanceof Error?e.message:"创建球员失败")}finally{Sl.value=null}}}async function Bs(){const t=Ot.value,e=ht.value,n=ul.value;if(!(!t||e==null||n==null))try{await Wn(t,e,n,ct.value,vt.value,We.value),Gn()}catch(c){console.error(c),J.error("导入失败")}}function Gn(){Ae.value=!1,Ze.value=[],We.value={},Sl.value=null,Ot.value=null}async function Wn(t,e,n,c,u,p){let _=0,S=0;for(const w of t.batters?.home??[])_+=w.h??0;for(const w of t.batters?.away??[])S+=w.h??0;const v=w=>w==null||w===""?"":w==="/"?"/":String(Number(w)||0),f=t.homeScoreByInning?.length?t.homeScoreByInning.map(w=>v(w)):void 0,U=t.awayScoreByInning?.length?t.awayScoreByInning.map(w=>v(w)):void 0,k={homeTeamId:e,awayTeamId:n,homeScore:t.homeScore??0,awayScore:t.awayScore??0,homeH:_,awayH:S,homeE:t.homeE??0,awayE:t.awayE??0,homeScoreByInning:f,awayScoreByInning:U,totalInnings:t.totalInnings,gameday:t.gameday,gameTime:t.gameTime,gameEndTime:t.gameEndTime,gameNumber:t.gameNumber,venue:t.venue,remark:t.remark,status:["scheduled","live","final","postponed","cancelled"].includes(t.status||"")?t.status:"final",gameMode:$.value,spectatorCount:t.spectatorCount,umpireHp:t.umpireHp,umpire1b:t.umpire1b,umpire2b:t.umpire2b,umpire3b:t.umpire3b,recorders:t.recorders,gameTag:t.gameTag},x=(w,h,E)=>{const b=nl(w,E);if(b)return b;const ue=p[`${
      h
    }
    -${
      E.name
    }
    -${
      E.number??""
    }
    `];return ue?w.find(ye=>ye.id===ue)??{id:ue}:null},N=[],A=t.batters?.home??[],Z=t.batters?.away??[],L=t.pitchers?.home??[],se=t.pitchers?.away??[];for(let w=0;w<A.length;w++){const h=A[w],E=x(c,e,h);E&&N.push({teamId:e,playerId:E.id,battingOrder:h.battingOrder,listOrder:h.listOrder??w,position:h.position,number:h.number!=null?String(h.number):void 0,batHand:h.batHand,pa:h.pa??0,ab:h.ab??0,r:h.r??0,h:h.h??0,e:h.e??0,bbHp:h.bbHp??0,sb:h.sb??0,so:h.so??0,rbi:h.rbi??0,hr:h.hr??0,insideParkHr:h.insideParkHr??0,doubles:h.doubles,triples:h.triples,gdp:h.gdp,sh:h.sh,sf:h.sf,bb:h.bb,ibb:h.ibb,hbp:h.hbp,io:h.io,cs:h.cs})}for(let w=0;w<Z.length;w++){const h=Z[w],E=x(u,n,h);E&&N.push({teamId:n,playerId:E.id,battingOrder:h.battingOrder,listOrder:h.listOrder??w,position:h.position,number:h.number!=null?String(h.number):void 0,batHand:h.batHand,pa:h.pa??0,ab:h.ab??0,r:h.r??0,h:h.h??0,e:h.e??0,bbHp:h.bbHp??0,sb:h.sb??0,so:h.so??0,rbi:h.rbi??0,hr:h.hr??0,insideParkHr:h.insideParkHr??0,doubles:h.doubles,triples:h.triples,gdp:h.gdp,sh:h.sh,sf:h.sf,bb:h.bb,ibb:h.ibb,hbp:h.hbp,io:h.io,cs:h.cs})}for(let w=0;w<L.length;w++){const h=L[w],E=x(c,e,h);if(!E)continue;const b=ta(h);N.push({teamId:e,playerId:E.id,isPitcher:1,pitcherOrder:h.pitcherOrder,listOrder:h.listOrder??w,position:h.position??"P",number:h.number!=null?String(h.number):void 0,throwHand:h.throwHand,ip:h.ip??0,pitchR:h.pitchR??0,er:h.er??0,unearnedR:h.unearnedR,pendingR:h.pendingR,pitchH:h.pitchH??0,pitchDoubles:h.pitchDoubles??0,pitchTriples:h.pitchTriples??0,pitchBbHp:h.pitchBbHp??0,pitchSo:h.pitchSo??0,pitchHr:h.pitchHr??0,pitchInsideParkHr:h.pitchInsideParkHr??0,pitchSh:h.pitchSh??0,pitchSf:h.pitchSf??0,pitchPa:h.pitchPa,pitchBf:b,...h.pitAb!=null&&{pitchAb:Math.max(0,Math.floor(Number(h.pitAb)))},np:h.np,pitchBb:h.pitchBb,pitchIbb:h.pitchIbb,pitchHbp:h.pitchHbp,pitchIo:h.pitchIo,wp:h.wp,bk:h.bk,go:h.go,fo:h.fo,gs:h.gs,svo:h.svo,cg:h.cg,pg:h.pg,w:h.w,l:h.l,sv:h.sv,hld:h.hld})}for(let w=0;w<se.length;w++){const h=se[w],E=x(u,n,h);if(!E)continue;const b=ta(h);N.push({teamId:n,playerId:E.id,isPitcher:1,pitcherOrder:h.pitcherOrder,listOrder:h.listOrder??w,position:h.position??"P",number:h.number!=null?String(h.number):void 0,throwHand:h.throwHand,ip:h.ip??0,pitchR:h.pitchR??0,er:h.er??0,unearnedR:h.unearnedR,pendingR:h.pendingR,pitchH:h.pitchH??0,pitchDoubles:h.pitchDoubles??0,pitchTriples:h.pitchTriples??0,pitchBbHp:h.pitchBbHp??0,pitchSo:h.pitchSo??0,pitchHr:h.pitchHr??0,pitchInsideParkHr:h.pitchInsideParkHr??0,pitchSh:h.pitchSh??0,pitchSf:h.pitchSf??0,pitchPa:h.pitchPa,pitchBf:b,...h.pitAb!=null&&{pitchAb:Math.max(0,Math.floor(Number(h.pitAb)))},np:h.np,pitchBb:h.pitchBb,pitchIbb:h.pitchIbb,pitchHbp:h.pitchHbp,pitchIo:h.pitchIo,wp:h.wp,bk:h.bk,go:h.go,fo:h.fo,gs:h.gs,svo:h.svo,cg:h.cg,pg:h.pg,w:h.w,l:h.l,sv:h.sv,hld:h.hld})}const F=(await to.importGameResult(Q.value,{game:k,stats:N}))?.data?.id;if(!F)throw new Error("导入成功但未返回比赛 ID");J.success("导入成功"),await la();try{await dt.confirm("是否前往编辑该比赛？","导入完成",{confirmButtonText:"去编辑",cancelButtonText:"留在列表"}),await new Promise(w=>setTimeout(w,200)),await ve.push({name:"AdminGameEdit",params:{eventId:String(Q.value),gameId:String(F)}})}catch{}}async function Hs(t){try{const[e,n]=await Promise.all([il.get(t.id),eo.listByGame(t.id)]),c=n.list||[],u=e.homeTeamId,p=e.awayTeamId,[_,S]=await Promise.all([Je(u),Je(p)]),v=new Map;for(const w of[..._,...S])v.set(w.id,w);const f=c.filter(w=>w.teamId===u&&!Qe(w)).sort((w,h)=>(w.listOrder??9999)-(h.listOrder??9999)||(w.battingOrder??99)-(h.battingOrder??99)),U=c.filter(w=>w.teamId===p&&!Qe(w)).sort((w,h)=>(w.listOrder??9999)-(h.listOrder??9999)||(w.battingOrder??99)-(h.battingOrder??99)),k=c.filter(w=>w.teamId===u&&Qe(w)).sort((w,h)=>(w.listOrder??9999)-(h.listOrder??9999)||(w.pitcherOrder??99)-(h.pitcherOrder??99)),x=c.filter(w=>w.teamId===p&&Qe(w)).sort((w,h)=>(w.listOrder??9999)-(h.listOrder??9999)||(w.pitcherOrder??99)-(h.pitcherOrder??99)),N=w=>{const h=v.get(w.playerId),E=w.number;return{name:h?.name??"",number:E??(h?.number!=null?Re(h.number)||h.number:void 0),battingOrder:w.battingOrder,listOrder:w.listOrder,position:w.position,batHand:w.batHand,pa:w.pa,ab:w.ab,r:w.r,h:w.h,e:w.e,bbHp:w.bbHp,sb:w.sb,so:w.so,rbi:w.rbi,hr:w.hr,insideParkHr:w.insideParkHr,doubles:w.doubles,triples:w.triples,gdp:w.gdp,sh:w.sh,sf:w.sf,bb:w.bb,ibb:w.ibb,hbp:w.hbp,io:w.io,cs:w.cs}},A=w=>{const h=v.get(w.playerId),E=w.number;return{name:h?.name??"",number:E??(h?.number!=null?Re(h.number)||h.number:void 0),pitcherOrder:w.pitcherOrder,listOrder:w.listOrder,position:w.position,throwHand:w.throwHand,ip:w.ip,pitchH:w.pitchH,pitchDoubles:w.pitchDoubles,pitchTriples:w.pitchTriples,pitchR:w.pitchR,er:w.er,unearnedR:w.unearnedR,pendingR:w.pendingR,pitchBbHp:w.pitchBbHp,pitchSo:w.pitchSo,pitchHr:w.pitchHr,pitchInsideParkHr:w.pitchInsideParkHr,pitchSh:w.pitchSh,pitchSf:w.pitchSf,pitchPa:w.pitchPa,pitchBf:w.pitchBf,...w.pitchAb!=null&&{pitAb:w.pitchAb},np:w.np,pitchBb:w.pitchBb,pitchIbb:w.pitchIbb,pitchHbp:w.pitchHbp,pitchIo:w.pitchIo,pickoffAttempts:w.pickoffAttempts,wp:w.wp,bk:w.bk,go:w.go,fo:w.fo,gs:w.gs,svo:w.svo,cg:w.cg,pg:w.pg,w:w.w,l:w.l,sv:w.sv,hld:w.hld}},Z={homeTeamName:ne.value[u],awayTeamName:ne.value[p],homeScore:e.homeScore,awayScore:e.awayScore,homeE:e.homeE,awayE:e.awayE,homeScoreByInning:e.homeScoreByInning?.length?e.homeScoreByInning.map(String):void 0,awayScoreByInning:e.awayScoreByInning?.length?e.awayScoreByInning.map(String):void 0,totalInnings:e.totalInnings,gameday:e.gameday,gameTime:e.gameTime,gameEndTime:e.gameEndTime,gameNumber:e.gameNumber,venue:e.venue,remark:e.remark,status:e.status,spectatorCount:e.spectatorCount,umpireHp:e.umpireHp,umpire1b:e.umpire1b,umpire2b:e.umpire2b,umpire3b:e.umpire3b,recorders:e.recorders,gameTag:e.gameTag,weatherSummary:e.weatherSummary,weatherTempC:e.weatherTempC,weatherWind:e.weatherWind,weatherRainProbPct:e.weatherRainProbPct,batters:{home:f.map(N),away:U.map(N)},pitchers:{home:k.map(A),away:x.map(A)}},L=new Blob([JSON.stringify(Z,null,2)],{type:"application/json"}),se=URL.createObjectURL(L),F=document.createElement("a");F.href=se,F.download=`game-${t.id}-${ne.value[u]??"home"}-vs-${ne.value[p]??"away"}.json`.replace(/\s+/g,"-"),F.click(),URL.revokeObjectURL(se),J.success("导出成功")}catch(e){console.error(e),J.error("导出失败："+(e instanceof Error?e.message:"未知错误"))}}function nl(t,e){const n=e.number!=null&&e.number!==""?String(e.number):"",c=u=>{if(!n)return!0;if(u.number==null||u.number==="")return!1;const p=String(u.number);return p===n||Number(p)===Number(n)&&!isNaN(Number(n))};return t.find(u=>u.name===e.name&&c(u))??t.find(u=>u.name===e.name)??(n?t.find(u=>c(u)):void 0)}async function Us(t){const e=t.target,n=e.files?.[0];if(e.value="",!!n)try{const c=await n.text(),u=JSON.parse(c);let p=m.homeTeamId,_=m.awayTeamId;if(u.homeTeamName||u.awayTeamName){const E=ye=>K.value.find(de=>de.name===ye||de.name?.includes(ye)||ye?.includes(de.name??"")),b=u.homeTeamName?E(u.homeTeamName):null,ue=u.awayTeamName?E(u.awayTeamName):null;u.homeTeamName&&!b&&J.warning(`未找到主队「${
      u.homeTeamName
    }
    」，请先选择主队`),u.awayTeamName&&!ue&&J.warning(`未找到客队「${
      u.awayTeamName
    }
    」，请先选择客队`),b&&(p=b.id),ue&&(_=ue.id)}if(p==null||_==null||p===_){J.warning("请先选择主队和客队");return}const[S,v]=await Promise.all([Je(p),Je(_)]);m.homeTeamId=p,m.awayTeamId=_,u.homeScore!=null&&(m.homeScore=u.homeScore),u.awayScore!=null&&(m.awayScore=u.awayScore),u.homeE!=null&&(m.homeE=u.homeE),u.awayE!=null&&(m.awayE=u.awayE),u.spectatorCount!=null&&(m.spectatorCount=u.spectatorCount),u.umpireHp!=null&&(m.umpireHp=u.umpireHp),u.umpire1b!=null&&(m.umpire1b=u.umpire1b),u.umpire2b!=null&&(m.umpire2b=u.umpire2b),u.umpire3b!=null&&(m.umpire3b=u.umpire3b),u.recorders!=null&&(m.recorders=u.recorders),u.gameTag!=null&&(m.gameTag=u.gameTag);const f=E=>E==null||E===""?"":E==="/"?"/":String(Number(E)||0);u.homeScoreByInning?.length?m.homeScoreByInning=Array.from({length:Math.max(7,u.homeScoreByInning.length)},(E,b)=>f(u.homeScoreByInning[b])):u.homeScore!=null&&(m.homeScoreByInning=Array.from({length:7},(E,b)=>b===0?String(u.homeScore):"")),u.awayScoreByInning?.length?m.awayScoreByInning=Array.from({length:Math.max(7,u.awayScoreByInning.length)},(E,b)=>f(u.awayScoreByInning[b])):u.awayScore!=null&&(m.awayScoreByInning=Array.from({length:7},(E,b)=>b===0?String(u.awayScore):"")),nt.value=S,ot.value=v,Object.keys(D).forEach(E=>delete D[E]),Object.keys(ee).forEach(E=>delete ee[E]);const U=[],k=[],x=[],N=[],A=[],Z=u.batters?.home??[];for(let E=0;E<Z.length;E++){const b=Z[E],ue=nl(S,b);if(ue){U.push({...ue,teamId:p});const ye=X(ue,p);D[ye]={battingOrder:b.battingOrder??(U.length<=q.value?U.length:void 0),listOrder:b.listOrder??E,position:b.position,number:b.number!=null?String(b.number):void 0,batHand:b.batHand,pa:b.pa??0,ab:b.ab??0,r:b.r??0,h:b.h??0,e:b.e??0,bbHp:b.bbHp??0,sb:b.sb??0,so:b.so??0,rbi:b.rbi??0,hr:b.hr??0,insideParkHr:b.insideParkHr??0,...b.doubles!=null&&{doubles:b.doubles},...b.triples!=null&&{triples:b.triples},...b.gdp!=null&&{gdp:b.gdp},...b.sh!=null&&{sh:b.sh},...b.sf!=null&&{sf:b.sf},...b.bb!=null&&{bb:b.bb},...b.ibb!=null&&{ibb:b.ibb},...b.hbp!=null&&{hbp:b.hbp},...b.io!=null&&{io:b.io},...b.cs!=null&&{cs:b.cs}}}else A.push(`主队打者: ${
      b.name
    }
     #${
      b.number??"-"
    }
    `)}const L=u.batters?.away??[];for(let E=0;E<L.length;E++){const b=L[E],ue=nl(v,b);if(ue){x.push({...ue,teamId:_});const ye=X(ue,_);D[ye]={battingOrder:b.battingOrder??(x.length<=q.value?x.length:void 0),listOrder:b.listOrder??E,position:b.position,number:b.number!=null?String(b.number):void 0,batHand:b.batHand,pa:b.pa??0,ab:b.ab??0,r:b.r??0,h:b.h??0,e:b.e??0,bbHp:b.bbHp??0,sb:b.sb??0,so:b.so??0,rbi:b.rbi??0,hr:b.hr??0,insideParkHr:b.insideParkHr??0,...b.doubles!=null&&{doubles:b.doubles},...b.triples!=null&&{triples:b.triples},...b.gdp!=null&&{gdp:b.gdp},...b.sh!=null&&{sh:b.sh},...b.sf!=null&&{sf:b.sf},...b.bb!=null&&{bb:b.bb},...b.ibb!=null&&{ibb:b.ibb},...b.hbp!=null&&{hbp:b.hbp},...b.io!=null&&{io:b.io},...b.cs!=null&&{cs:b.cs}}}else A.push(`客队打者: ${
      b.name
    }
     #${
      b.number??"-"
    }
    `)}const se=u.pitchers?.home??[];for(let E=0;E<se.length;E++){const b=se[E],ue=nl(S,b);if(ue){const ye={...ue,teamId:p,_asPitcher:!0,_rowId:at()};k.push(ye);const de=X(ye,p),l=ta(b);ee[de]={pitcherOrder:b.pitcherOrder??k.length,listOrder:b.listOrder??E,position:b.position??"P",number:b.number!=null?String(b.number):void 0,throwHand:b.throwHand,ip:b.ip??0,pitchR:b.pitchR??0,er:b.er??0,pitchH:b.pitchH??0,pitchDoubles:b.pitchDoubles??0,pitchTriples:b.pitchTriples??0,pitchBbHp:b.pitchBbHp??0,pitchSo:b.pitchSo??0,pitchHr:b.pitchHr??0,pitchInsideParkHr:b.pitchInsideParkHr??0,pitchSh:b.pitchSh??0,pitchSf:b.pitchSf??0,...b.pitAb!=null&&{pitAb:b.pitAb,abManual:!0},...b.pitchPa!=null&&{pitchPa:b.pitchPa},...l!=null&&{pitchBf:l},...b.np!=null&&{np:b.np},...b.pitchBb!=null&&{pitchBb:b.pitchBb},...b.pitchIbb!=null&&{pitchIbb:b.pitchIbb},...b.pitchHbp!=null&&{pitchHbp:b.pitchHbp},...b.pitchIo!=null&&{pitchIo:b.pitchIo},...b.pickoffAttempts!=null&&{pickoffAttempts:b.pickoffAttempts},...b.wp!=null&&{wp:b.wp},...b.bk!=null&&{bk:b.bk},...b.go!=null&&{go:b.go},...b.fo!=null&&{fo:b.fo},...b.gs!=null&&{gs:b.gs},...b.svo!=null&&{svo:b.svo},...b.cg!=null&&{cg:b.cg},...b.pg!=null&&{pg:b.pg},...b.w!=null&&{w:b.w},...b.l!=null&&{l:b.l},...b.sv!=null&&{sv:b.sv},...b.hld!=null&&{hld:b.hld}}}else A.push(`主队投手: ${
      b.name
    }
     #${
      b.number??"-"
    }
    `)}const F=u.pitchers?.away??[];for(let E=0;E<F.length;E++){const b=F[E],ue=nl(v,b);if(ue){const ye={...ue,teamId:_,_asPitcher:!0,_rowId:at()};N.push(ye);const de=X(ye,_),l=ta(b);ee[de]={pitcherOrder:b.pitcherOrder??N.length,listOrder:b.listOrder??E,position:b.position??"P",number:b.number!=null?String(b.number):void 0,throwHand:b.throwHand,ip:b.ip??0,pitchR:b.pitchR??0,er:b.er??0,pitchH:b.pitchH??0,pitchDoubles:b.pitchDoubles??0,pitchTriples:b.pitchTriples??0,pitchBbHp:b.pitchBbHp??0,pitchSo:b.pitchSo??0,pitchHr:b.pitchHr??0,pitchInsideParkHr:b.pitchInsideParkHr??0,pitchSh:b.pitchSh??0,pitchSf:b.pitchSf??0,...b.pitAb!=null&&{pitAb:b.pitAb,abManual:!0},...b.pitchPa!=null&&{pitchPa:b.pitchPa},...l!=null&&{pitchBf:l},...b.np!=null&&{np:b.np},...b.pitchBb!=null&&{pitchBb:b.pitchBb},...b.pitchIbb!=null&&{pitchIbb:b.pitchIbb},...b.pitchHbp!=null&&{pitchHbp:b.pitchHbp},...b.pitchIo!=null&&{pitchIo:b.pitchIo},...b.pickoffAttempts!=null&&{pickoffAttempts:b.pickoffAttempts},...b.wp!=null&&{wp:b.wp},...b.bk!=null&&{bk:b.bk},...b.go!=null&&{go:b.go},...b.fo!=null&&{fo:b.fo},...b.gs!=null&&{gs:b.gs},...b.svo!=null&&{svo:b.svo},...b.cg!=null&&{cg:b.cg},...b.pg!=null&&{pg:b.pg},...b.w!=null&&{w:b.w},...b.l!=null&&{l:b.l},...b.sv!=null&&{sv:b.sv},...b.hld!=null&&{hld:b.hld}}}else A.push(`客队投手: ${
      b.name
    }
     #${
      b.number??"-"
    }
    `)}const w=(E,b)=>D[X(E,b)]?.listOrder??9999,h=(E,b)=>ee[X(E,b)]?.listOrder??9999;p!=null&&(U.sort((E,b)=>w(E,p)-w(b,p)),k.sort((E,b)=>h(E,p)-h(b,p))),_!=null&&(x.sort((E,b)=>w(E,_)-w(b,_)),N.sort((E,b)=>h(E,_)-h(b,_))),te.value=[...U,...k],le.value=[...x,...N],z.value=!1,Ke.value=p,Le.value=_,A.length>0&&J.warning(`以下球员未在阵容中找到，已跳过：${
      A.slice(0,5).join("；")
    }
    ${
      A.length>5?` 等${A.length}人`:""
    }
    `),J.success("数据导入完成"),_e(()=>{Bt(),Ht(),Ut()})}catch(c){console.error(c),J.error("导入失败："+(c instanceof Error?c.message:"JSON 格式错误"))}}function Ps(){Na()}function Fn(t){const e=new Set(Ia.value.map(n=>n._key));Ne.value=Ne.value.map(n=>e.has(n._key)?{...n,selected:t}:n)}Oe(wt,t=>{t||(jt.value="",It.value=[])}),Oe(jt,()=>{pl.value.length>0&&(Ne.value=Ne.value.map(t=>({...t,selected:_a(t)&&wa(t)})))}),Oe(It,()=>{pl.value.length>0&&(Ne.value=Ne.value.map(t=>({...t,selected:_a(t)&&wa(t)})))});async function ol(t,e){const n=t?m.awayTeamId:m.homeTeamId;if(n==null){J.warning("请先选择主队和客队");return}Ml.value=t;const c=t?"away":"home";ba.value=e==="pitcher"?`${c}-pitcher`:e==="catcher"?`${c}-catcher`:`${c}-batter`,jt.value="";try{const u=await Je(n);t?ot.value=u:nt.value=u,ya=0,Ne.value=u.map(p=>(ya+=1,{player:p,selected:!1,_key:`pr_${
      p.id
    }
    _${
      ya
    }
    `})),wt.value=!0}catch(u){J.error(u?.message??"获取球员列表失败")}}function Kn(t,e,n){const c=t?m.awayTeamId:m.homeTeamId;if(c==null||m.homeTeamId==null||m.awayTeamId==null||n.length===0)return;const u=t?le.value:te.value,p=u.filter(f=>!He(f)&&!Te(f)),_=u.filter(He),S=u.filter(f=>st(f)&&Te(f)),v=[];if(e==="catcher"){for(const U of n){const k=u.find(Z=>Z.id===U.id&&(Z.teamId==null||Z.teamId===c));if(k){k._asCatcher=!0,Te(k)||(k._catcherOnly=!1);continue}const x={...U,teamId:c,_rowId:at(),_asPitcher:!1,_asCatcher:!0,_catcherOnly:!0};v.push(x);const N=X(x,c);N in D||(D[N]={...Xe});const A=D[N];A.position=U.positions?.[0]??U.position??"C",A.number=Re(U.number)??A.number,A.batHand=U.batHand??A.batHand}t?le.value=[...p,..._,...S,...v]:te.value=[...p,..._,...S,...v];const f=v.length;f>0&&J.success(`已添加 ${
      f
    }
     名球员到捕手列表`)}else{const f=e==="pitcher";for(const U of n){const k={...U,teamId:c,_rowId:at(),_asPitcher:f};v.push(k);const x=X(k,c);x in D||(D[x]={...Xe});const N=D[x];if(N.position=U.positions?.[0]??U.position??void 0,N.number=Re(U.number)??N.number,N.batHand=U.batHand??N.batHand,f){x in ee||(ee[x]={...Tl});const A=ee[x];A.position=U.positions?.[0]??U.position??"P",A.number=Re(U.number)??A.number,A.throwHand=U.throwHand??A.throwHand}}if(f){let U=Math.max(0,..._.map(k=>Number(ee[X(k,c)]?.pitcherOrder)||0));for(const k of v){U+=1;const x=X(k,c);ee[x].pitcherOrder=U}t?le.value=[...p,..._,...S,...v]:te.value=[...p,..._,...S,...v]}else{const U=new Set,k=q.value;for(const x of p){const N=D[X(x,c)]?.battingOrder;N!=null&&N>=1&&N<=k&&U.add(N)}for(const x of v){const N=X(x,c);let A=!1;for(let Z=1;Z<=k;Z++)if(!U.has(Z)){D[N].battingOrder=Z,U.add(Z),A=!0;break}A||(D[N].battingOrder=void 0)}t?le.value=[...p,...v,..._,...S]:te.value=[...p,...v,..._,...S]}J.success(`已添加 ${
      v.length
    }
     名球员到${
      f?"投手":"打者"
    }
    列表`)}_e(()=>{Bt(),Ht(),Ut()})}async function xn(t){const e=t?m.awayTeamId:m.homeTeamId;if(e==null){J.warning("请先选择主队和客队");return}ga.value=t,ml.value=null;try{if(ka.value=await lo.list(e)??[],!ka.value.length){J.info("该球队暂无阵容模板，请先在「阵容模板」菜单中创建");return}dl.value=!0}catch(n){J.error(n?.message??"加载模板列表失败")}}async function Rs(){const t=ga.value,e=t?m.awayTeamId:m.homeTeamId,n=ml.value;if(!(e==null||n==null))try{const c=await lo.get(e,n);if(!c?.slots?.length){J.warning("模板数据为空");return}dl.value=!1,await Os(t,c.slots)}catch(c){J.error(c?.message??"加载模板失败")}}async function Os(t,e){const n=t?m.awayTeamId:m.homeTeamId;if(n==null||m.homeTeamId==null||m.awayTeamId==null)return;const c=[...e].sort((N,A)=>N.battingOrder-A.battingOrder),u=m.gameMode||$.value||"BASEBALL",p=no(u,epRule.value);if(c.length>p.max){const N=`${u==="SOFTBALL"?"垒球":"棒球"}最多 ${p.max} 人`;J.warning(`模板人数（${
      c.length
    }
    ）超出当前比赛模式上限：${
      N
    }
    ，请在阵容模板管理中调整后再试`);return}c.length<p.min&&J.info(`模板人数（${
      c.length
    }
    ）少于当前模式要求（至少 ${
      p.min
    }
     人），已应用，请手动补齐缺少的球员`);let _=[];try{_=await Je(n)}catch(N){J.error(N?.message??"获取名册失败");return}const S=new Map(_.map(N=>[N.id,N])),v=(t?le.value:te.value).filter(N=>!He(N)&&!Te(N)),f=q.value;for(const N of v){const A=D[X(N,n)];if(!A)continue;const Z=Number(A.battingOrder)||0;Z>=1&&Z<=f&&(A.battingOrder=void 0,A.position=void 0,A.fieldingGs=0)}const U=[],k=[];for(const N of c)if(!v.some(A=>A.id===N.playerId)){const A=S.get(N.playerId);if(!A){U.push(`球员 ID ${
      N.playerId
    }
     不在当前球队名册中，已跳过棒次 ${
      N.battingOrder
    }
    `);continue}k.push(A)}k.length&&Kn(t,"batter",k);const x=(t?le.value:te.value).filter(N=>!He(N)&&!Te(N));for(const N of c){const A=x.find(se=>se.id===N.playerId);if(!A)continue;const Z=X(A,n);Z in D||(D[Z]={...Xe});const L=D[Z];L.battingOrder=N.battingOrder,L.position=String(N.position||"").toUpperCase(),L.fieldingGs=1,N.number!=null&&String(N.number).trim()&&(L.number=String(N.number).trim()),N.batHand&&(L.batHand=N.batHand)}U.length?J.warning(U.join("；")):J.success("已应用阵容模板（请确认先发守备校验通过后再保存）"),_e(()=>{Bt(),Ht(),Ut()})}async function Es(){const t=ba.value,e=t.startsWith("away"),n=t.endsWith("pitcher")?"pitcher":t.endsWith("catcher")?"catcher":"batter";if((e?m.awayTeamId:m.homeTeamId)==null){wt.value=!1;return}const c=Ne.value.map((p,_)=>({row:p,idx:_})).filter(p=>p.row.selected).sort((p,_)=>p.idx-_.idx),u=c.map(p=>p.row.player);if(u.length===0){J.warning("请至少勾选一名球员");return}try{await dt.confirm(`将所选 ${
      u.length
    }
     名球员加入「${
      Va.value
    }
    」列表吗？`,"确认添加",{confirmButtonText:"确定",cancelButtonText:"取消"})}catch{return}wt.value=!1,Kn(e,n,c.map(p=>p.row.player))}function jn(t,e){return t.map((n,c)=>He(n)?c:-1).filter(n=>n>=0)}function Bt(){ma?.destroy(),pa?.destroy(),ma=null,pa=null;const t=ft.value?.$el?.querySelector?.(".el-table__body-wrapper tbody"),e=bt.value?.$el?.querySelector?.(".el-table__body-wrapper tbody");Dt.value&&t&&(ma=new mt(t,{handle:".drag-handle",filter:".row-totals",animation:150,onEnd(n){const c=W.value.length,u=n.oldIndex??-1,p=n.newIndex??-1;if(u<0||p<0||u>=c||p>=c)return;const _=[...W.value],[S]=_.splice(u,1);_.splice(p,0,S);const v=le.value.filter(f=>st(f)&&Te(f)),fo=le.value.filter(f=>f._fieldingOnly);le.value=[..._,...qe.value,...v,...fo],Oa(m.awayTeamId,_)}})),Gt.value&&e&&(pa=new mt(e,{handle:".drag-handle",filter:".row-totals",animation:150,onEnd(n){const c=G.value.length,u=n.oldIndex??-1,p=n.newIndex??-1;if(u<0||p<0||u>=c||p>=c)return;const _=[...G.value],[S]=_.splice(u,1);_.splice(p,0,S);const v=te.value.filter(f=>st(f)&&Te(f)),fo=te.value.filter(f=>f._fieldingOnly);te.value=[..._,...je.value,...v,...fo],Oa(m.homeTeamId,_)}}))}function Ht(){ca?.destroy(),va?.destroy(),ca=null,va=null;const t=yt.value?.$el?.querySelector?.(".el-table__body-wrapper tbody"),e=gt.value?.$el?.querySelector?.(".el-table__body-wrapper tbody");Wt.value&&t&&(ca=new mt(t,{handle:".drag-handle",filter:".row-totals",animation:150,onEnd(n){const c=[...le.value],u=jn(c,!0),p=n.oldIndex??-1,_=n.newIndex??-1;if(p<0||_<0||p>=u.length||_>=u.length)return;const S=u[p],v=u[_],[f]=c.splice(S,1),U=S<v?v-1:v;c.splice(U,0,f),le.value=c,Ea(m.awayTeamId,c,!0)}})),Ft.value&&e&&(va=new mt(e,{handle:".drag-handle",filter:".row-totals",animation:150,onEnd(n){const c=[...te.value],u=jn(c,!1),p=n.oldIndex??-1,_=n.newIndex??-1;if(p<0||_<0||p>=u.length||_>=u.length)return;const S=u[p],v=u[_],[f]=c.splice(S,1),U=S<v?v-1:v;c.splice(U,0,f),te.value=c,Ea(m.homeTeamId,c,!1)}}))}function qn(t){return t.map((e,n)=>st(e)?n:-1).filter(e=>e>=0)}function Ut(){ha?.destroy(),fa?.destroy(),ha=null,fa=null;const t=kt.value?.$el?.querySelector?.(".el-table__body-wrapper tbody"),e=Vt.value?.$el?.querySelector?.(".el-table__body-wrapper tbody");Kt.value&&t&&(ha=new mt(t,{handle:".drag-handle",animation:150,onEnd(n){const c=[...le.value],u=qn(c),p=n.oldIndex??-1,_=n.newIndex??-1;if(p<0||_<0||p>=u.length||_>=u.length)return;const S=u[p],v=u[_],[f]=c.splice(S,1),U=S<v?v-1:v;c.splice(U,0,f),le.value=c}})),xt.value&&e&&(fa=new mt(e,{handle:".drag-handle",animation:150,onEnd(n){const c=[...te.value],u=qn(c),p=n.oldIndex??-1,_=n.newIndex??-1;if(p<0||_<0||p>=u.length||_>=u.length)return;const S=u[p],v=u[_],[f]=c.splice(S,1),U=S<v?v-1:v;c.splice(U,0,f),te.value=c}}))}function Yn(){Cl.value=!1,Bl.value=!1,Hl.value=!1,Ul.value=!1,Pl.value=!1,Rl.value=!1,Dt.value=!1,Gt.value=!1,Wt.value=!1,Ft.value=!1,Kt.value=!1,xt.value=!1,_e(()=>{Bt(),Ht(),Ut()})}Oe([Dt,Gt,Wt,Ft,Kt,xt,ra],()=>{_e(()=>{Bt(),Ht(),Ut()})});function Ea(t,e,n){const c=e.filter(He);let u=1;c.forEach(p=>{const _=ee[X(p,t)];_&&_.pitcherOrder!=null&&_.pitcherOrder>=1&&(_.pitcherOrder=u++)})}function Ns(){const t=m.homeTeamId,e=m.awayTeamId;t==null||e==null||t===e||([m.homeTeamId,m.awayTeamId]=[e,t],[m.homeScoreByInning,m.awayScoreByInning]=[m.awayScoreByInning,m.homeScoreByInning],[m.homeScore,m.awayScore]=[m.awayScore,m.homeScore],[m.homeE,m.awayE]=[m.awayE,m.homeE],[te.value,le.value]=[le.value,te.value],[nt.value,ot.value]=[ot.value,nt.value],Ke.value=m.homeTeamId,Le.value=m.awayTeamId,Et.value=[],Nt.value=[],zt.value=[],Lt.value=[],At.value=[],Mt.value=[],ft.value?.clearSelection?.(),bt.value?.clearSelection?.(),yt.value?.clearSelection?.(),gt.value?.clearSelection?.(),kt.value?.clearSelection?.(),Vt.value?.clearSelection?.(),Yn(),J.success("已交换主客队数据"))}      // 结果录入逐位置守备（Issue #701 后续）：状态在页面，组件只改行对象并通过事件回写；
      // 每次变更都替换 resultPositionRows 引用，触发守备表 displayRows 重算。
      const BASEBALL_FIELDING_POSITIONS=["P","C","1B","2B","3B","SS","LF","CF","RF"];
      const SOFTBALL_FIELDING_POSITIONS=[...BASEBALL_FIELDING_POSITIONS,"XF","XF1","XF2"];
      function fieldingPlayerKey(row){
        const teamId=row?.teamId??m.homeTeamId;
        return `${teamId}_${row?.id}`
      }
      function positionRowsFor(row){
        return resultPositionRows.value[fieldingPlayerKey(row)]??[]
      }
      function allowedFieldingPositions(){
        return (m.gameMode||$.value)==="SOFTBALL"?SOFTBALL_FIELDING_POSITIONS:BASEBALL_FIELDING_POSITIONS
      }
      function u(playerId){
        return nt.value.find(item=>item.id===playerId)??ot.value.find(item=>item.id===playerId)
      }
      function fieldingPlayerName(key){
        const playerId=Number(String(key).split("_")[1]);
        return u(playerId)?.name??playerId
      }
      function validateDirtyFieldingPositions(){
        for(const key of dirtyFieldingPlayers){
          const error=validateFieldingPositionRows(resultPositionRows.value[key]??[],allowedFieldingPositions());
          if(error)throw new Error(`${fieldingPlayerName(key)} 逐位置守备：${error}`)
        }
      }
      function positionOptionsFor(row){
        return positionOptions(allowedFieldingPositions(),positionRowsFor(row))
      }
      function markFieldingPositionsChanged(row,nextRows){
        const key=fieldingPlayerKey(row);
        dirtyFieldingPlayers.add(key);
        const stats=D[X(row,row.teamId??m.homeTeamId)];
        const rows=nextRows??positionRowsFor(row);
        applyFieldingPositionTotals(stats,rows);
        row._fieldPosition=rows.length>0?rows[0].position:"";
        resultPositionRows.value={...resultPositionRows.value,[key]:[...rows]}
      }
      function addFieldingPosition(row,position){
        const rows=[...positionRowsFor(row)];
        const allowed=allowedFieldingPositions();
        const used=new Set(rows.map(item=>item.position));
        const normalize=value=>String(value??"").trim().toUpperCase();
        let target=normalize(position);
        if(!target){
          const current=normalize(row?._fieldPosition||row?.position);
          target=allowed.includes(current)&&!used.has(current)?current:""
        }
        if(!target)target=allowed.find(item=>!used.has(item))??"";
        if(!target){J.warning("守位已满");return}
        if(!allowed.includes(target)||used.has(target))return;
        const stats=D[X(row,row.teamId??m.homeTeamId)];
        const seed=rows.length===0;
        const seedCatcher=seed&&target==="C";
        rows.push({
          position:target,
          outs:seed?resultInningsToOuts(Number(stats?.defInn)||0):0,
          po:seed?Number(stats?.po)||0:0,
          a:seed?Number(stats?.a)||0:0,
          e:seed?Number(stats?.e)||0:0,
          dp:seed?Number(stats?.dp)||0:0,
          pb:seedCatcher?Number(stats?.pb)||0:0,
          catcherSb:seedCatcher?Number(stats?.catcherSb)||0:0,
          catcherCs:seedCatcher?Number(stats?.catcherCs)||0:0,
          fieldingGs:seed?Number(stats?.fieldingGs)===1:false
        });
        markFieldingPositionsChanged(row,rows)
      }
      async function removeFieldingPosition(row,position){
        try{
          await dt.confirm("确定删除该守位行？","删除确认",{confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"})
        }catch{
          return
        }
        const rows=positionRowsFor(row).filter(item=>item.position!==position);
        markFieldingPositionsChanged(row,rows)
      }
      async function Na(){const t=m.homeTeamId,e=m.awayTeamId;if(t==null||e==null||t===e){te.value=[],le.value=[],z.value=!1,Yn();return}const[n,c]=await Promise.all([Je(t),Je(e)]);if(nt.value=n,ot.value=c,pe.value&&z.value&&Ke.value===t&&Le.value===e&&(te.value.length>0||le.value.length>0))return;let p=[],_={},S={},fieldingPositionRows=[];if(pe.value){const[v,fp]=await Promise.all([eo.listByGame(pe.value),il.listFieldingPositions(pe.value).catch(()=>[])]);p=Array.isArray(v?.list)?v.list:[],fieldingPositionRows=Array.isArray(fp)?fp:[];manualPitcherRunIds.clear();removedStatRows.clear();const f=p.filter(h=>h.teamId===t),U=p.filter(h=>h.teamId===e),k=async h=>u(h)??await La.get(h),x=f.filter(h=>!Qe(h)).sort((h,E)=>(h.listOrder??9999)-(E.listOrder??9999)||(h.battingOrder??99)-(E.battingOrder??99)),N=f.filter(h=>Qe(h)).sort((h,E)=>(h.listOrder??9999)-(E.listOrder??9999)||(h.pitcherOrder??99)-(E.pitcherOrder??99)),A=U.filter(h=>!Qe(h)).sort((h,E)=>(h.listOrder??9999)-(E.listOrder??9999)||(h.battingOrder??99)-(E.battingOrder??99)),Z=U.filter(h=>Qe(h)).sort((h,E)=>(h.listOrder??9999)-(E.listOrder??9999)||(h.pitcherOrder??99)-(E.pitcherOrder??99)),L=(await Promise.all(x.map(h=>k(h.playerId)))).map(h=>h?{...h,teamId:t,_rowId:at()}:null),se=(await Promise.all(N.map(h=>k(h.playerId)))).map(h=>h?{...h,teamId:t,_asPitcher:!0,_rowId:at()}:null),F=(await Promise.all(A.map(h=>k(h.playerId)))).map(h=>h?{...h,teamId:e,_rowId:at()}:null),w=(await Promise.all(Z.map(h=>k(h.playerId)))).map(h=>h?{...h,teamId:e,_asPitcher:!0,_rowId:at()}:null);S={},L.forEach((h,E)=>{h&&(S[x[E].id]=X(h,t))}),F.forEach((h,E)=>{h&&(S[A[E].id]=X(h,e))}),_={},se.forEach((h,E)=>{h&&(_[N[E].id]=X(h,t))}),w.forEach((h,E)=>{h&&(_[Z[E].id]=X(h,e))}),te.value=[...L.filter(h=>h!=null),...se.filter(h=>h!=null)],le.value=[...F.filter(h=>h!=null),...w.filter(h=>h!=null)],z.value=!0,Ke.value=t,Le.value=e}else te.value=[],le.value=[];for(let v=0;v<G.value.length;v++){const f=G.value[v],U=X(f,t);U in D||(D[U]={...Xe});const k=D[U];k.position===void 0&&(k.position=f.positions?.[0]??f.position),k.number===void 0&&(k.number=Re(f.number)??void 0),k.batHand===void 0&&(k.batHand=f.batHand??void 0),k.battingOrder===void 0&&v<q.value?k.battingOrder=v+1:k.battingOrder===void 0&&(k.battingOrder=void 0)}for(let v=0;v<je.value.length;v++){const f=je.value[v],U=X(f,t);U in ee||(ee[U]={...Tl},ee[U].pitcherOrder=v+1,ee[U].position=f.positions?.[0]??f.position??"P",ee[U].number=Re(f.number)??void 0,ee[U].throwHand=f.throwHand??void 0)}for(let v=0;v<W.value.length;v++){const f=W.value[v],U=X(f,e);U in D||(D[U]={...Xe});const k=D[U];k.position===void 0&&(k.position=f.positions?.[0]??f.position),k.number===void 0&&(k.number=Re(f.number)??void 0),k.batHand===void 0&&(k.batHand=f.batHand??void 0),k.battingOrder===void 0&&v<q.value?k.battingOrder=v+1:k.battingOrder===void 0&&(k.battingOrder=void 0)}for(let v=0;v<qe.value.length;v++){const f=qe.value[v],U=X(f,e);U in ee||(ee[U]={...Tl},ee[U].pitcherOrder=v+1,ee[U].position=f.positions?.[0]??f.position??"P",ee[U].number=Re(f.number)??void 0,ee[U].throwHand=f.throwHand??void 0)}if(pe.value&&p.length>0){for(const v of p){const f=Ci(v.teamId,v.playerId);if(!Qe(v)){const U=S[v.id]??f;if(!D[U])continue;const k=D[U];k.statId=v.id,k.battingOrder=v.battingOrder??void 0,k.listOrder=v.listOrder??void 0,k.position=v.position??void 0,k.firstPosition=v.firstPosition??void 0,k.number=v.number??void 0,k.batHand=v.batHand??void 0,k.pa=v.pa??0,k.ab=v.ab??0,k.r=v.r??0,k.h=v.h??0,k.e=v.e??0,k.bbHp=v.bbHp??0,k.sb=v.sb??0,k.so=v.so??0,k.soSwing=v.soSwing??0,k.soLooking=v.soLooking??0,k.rbi=v.rbi??0,k.hr=v.hr??0,k.insideParkHr=v.insideParkHr??0,v.doubles!=null&&(k.doubles=v.doubles),v.triples!=null&&(k.triples=v.triples),v.gdp!=null&&(k.gdp=v.gdp),v.sh!=null&&(k.sh=v.sh),v.sf!=null&&(k.sf=v.sf),v.bb!=null&&(k.bb=v.bb),v.ibb!=null&&(k.ibb=v.ibb),v.hbp!=null&&(k.hbp=v.hbp),v.io!=null&&(k.io=v.io),v.cs!=null&&(k.cs=v.cs),v.tc!=null&&(k.tc=v.tc),v.po!=null&&(k.po=v.po),v.a!=null&&(k.a=v.a),k.fieldingGs=v.fieldingGs??0,k.defInn=v.defInn??0,k.dp=v.dp??0,k.pb=v.pb??0,k.catcherSb=v.catcherSb??0,k.catcherCs=v.catcherCs??0}if(Qe(v)){const U=_[v.id]??f;if(!ee[U])continue;const k=ee[U];k.statId=v.id,k.pitcherOrder=v.pitcherOrder??void 0,k.listOrder=v.listOrder??void 0,k.position=v.position??void 0,k.firstPosition=v.firstPosition??void 0,k.number=v.number??void 0,k.throwHand=v.throwHand??void 0,k.ip=v.ip??0,k.pitchR=v.pitchR??0,k.er=v.er??0,k.pitchH=v.pitchH??0,k.pitchDoubles=v.pitchDoubles??0,k.pitchTriples=v.pitchTriples??0,k.pitchBbHp=v.pitchBbHp??0,k.pitchSo=v.pitchSo??0,k.pitchHr=v.pitchHr??0,k.pitchInsideParkHr=v.pitchInsideParkHr??0,k.pitchSh=v.pitchSh??0,k.pitchSf=v.pitchSf??0,k.pitchPa=v.pitchPa??0,k.pitchBf=v.pitchBf??0,k.np=v.np??0,k.pitchBb=v.pitchBb??0,k.pitchIbb=v.pitchIbb??0,k.pitchHbp=v.pitchHbp??0,k.pitchIo=v.pitchIo??0,k.pickoffAttempts=v.pickoffAttempts??0,k.wp=v.wp??0,k.bk=v.bk??0,k.go=v.go??0,k.fo=v.fo??0,k.gs=v.gs??0,k.svo=v.svo??0,k.cg=v.cg??0,k.pg=v.pg??0,k.w=v.w??0,k.l=v.l??0,k.sv=v.sv??0,k.hld=v.hld??0;const ab=inferPitchAb({...k,pitchAb:v.pitchAb});k.pitAb=ab.pitAb,k.abManual=ab.abManual;const fd=D[U]??(D[U]={...Xe});fd.position=v.position??fd.position,fd.firstPosition=v.firstPosition??fd.firstPosition,fd.po=v.po??0,fd.a=v.a??0,fd.e=v.e??0,fd.tc=v.tc??0,fd.dp=v.dp??0,fd.pb=v.pb??0,fd.catcherSb=v.catcherSb??0,fd.catcherCs=v.catcherCs??0,fd.fieldingGs=v.fieldingGs??0,fd.defInn=v.defInn??0}}for(const v of te.value){const f=D[X(v,t)];f&&(f.pb??0)+(f.catcherSb??0)+(f.catcherCs??0)>0&&(v._asCatcher=!0)}for(const v of le.value){const f=D[X(v,e)];f&&(f.pb??0)+(f.catcherSb??0)+(f.catcherCs??0)>0&&(v._asCatcher=!0)}for(const v of te.value){const k=D[X(v,t)];if(k){k.bb=k.bb!=null?k.bb:(k.bbHp??0);k.hbp=k.hbp??0;k.ibb=k.ibb??0;k.io=k.io??0;k.bbHp=(Number(k.bb)||0)+(Number(k.hbp)||0)}const q=ee[X(v,t)];if(q){q.pitchBb=q.pitchBb!=null?q.pitchBb:(q.pitchBbHp??0);q.pitchHbp=q.pitchHbp??0;q.pitchIbb=q.pitchIbb??0;q.pitchIo=q.pitchIo??0;q.pitchDoubles=q.pitchDoubles??0;q.pitchTriples=q.pitchTriples??0;q.pitchSh=q.pitchSh??0;q.pitchSf=q.pitchSf??0;q.pitchBbHp=(Number(q.pitchBb)||0)+(Number(q.pitchHbp)||0)}}for(const v of le.value){const k=D[X(v,e)];if(k){k.bb=k.bb!=null?k.bb:(k.bbHp??0);k.hbp=k.hbp??0;k.ibb=k.ibb??0;k.io=k.io??0;k.bbHp=(Number(k.bb)||0)+(Number(k.hbp)||0)}const q=ee[X(v,e)];if(q){q.pitchBb=q.pitchBb!=null?q.pitchBb:(q.pitchBbHp??0);q.pitchHbp=q.pitchHbp??0;q.pitchIbb=q.pitchIbb??0;q.pitchIo=q.pitchIo??0;q.pitchDoubles=q.pitchDoubles??0;q.pitchTriples=q.pitchTriples??0;q.pitchSh=q.pitchSh??0;q.pitchSf=q.pitchSf??0;q.pitchBbHp=(Number(q.pitchBb)||0)+(Number(q.pitchHbp)||0)}}}
      resultPositionRows.value=groupFieldingPositionRows(fieldingPositionRows);
      dirtyFieldingPlayers.clear();
      // 逐位置是唯一编辑源：装载后立即用逐位置合计覆盖球员级守备值，
      // 保证只读合计与子行一致（无逐位置行的旧球员仍保留球员级值）。
      for(const [key,rows] of Object.entries(resultPositionRows.value)){
        for(const row of [...te.value,...le.value]){
          if(`${row.teamId}_${row.id}`!==key)continue;
          const stats=D[X(row,row.teamId??m.homeTeamId)];
          if(stats)applyFieldingPositionTotals(stats,rows);
          if(rows.length)row._fieldPosition=rows[0].position;
          break
        }
      }
      function mergeFieldingRows(teamId,rows){
        // Issue #701：球员级统计是人工修订后的最终值，逐位置合计只补全零/仅守备行，不再覆盖总表。
        mergeResultFieldingRows({
          teamId,
          rows,
          positionRows:fieldingPositionRows,
          statsByKey:D,
          keyOf:row=>X(row,teamId),
          isPitcherRow:He,
          createFieldingOnlyRow:playerId=>{
            const player=u(playerId)??{id:playerId,name:`#${playerId}`,number:""};
            return {...player,teamId,_rowId:at(),_fieldingOnly:!0}
          },
          hasPlayerStatRow:playerId=>p.some(stat=>String(stat.teamId)===String(teamId)&&Number(stat.playerId)===playerId)
        })
      }
      mergeFieldingRows(t,te.value),mergeFieldingRows(e,le.value),_e(()=>{Bt(),Ht(),Ut()})}function markPitcherRunManualByIndex(isHome,index){const row=(isHome?qe.value:je.value)[index];const id=row?.playerId??row?.id;id!=null&&manualPitcherRunIds.add(String(id))}
    function Jn(){const t=[...le.value,...te.value],e=[];for(const n of t){const c=X(n,n.teamId??m.homeTeamId??m.awayTeamId),u=D[c],p=He(n)?ee[c]:void 0,_=He(n)?p?.statId:u?.statId,S=u,v=p,f=n.teamId===m.awayTeamId,U=st(n)&&Te(n),k=p?f?qe.value.indexOf(n):je.value.indexOf(n):U?f?Yl.value.indexOf(n):Jl.value.indexOf(n):f?W.value.indexOf(n):G.value.indexOf(n),x={..._!=null?{id:_}:{},teamId:n.teamId??m.homeTeamId??m.awayTeamId,playerId:n.id,battingOrder:u?.battingOrder??void 0,listOrder:k>=0?k:void 0,position:(p??u)?.position??n.positions?.[0]??n.position,number:(p??u)?.number??void 0,batHand:u?.batHand??void 0,throwHand:p?.throwHand??void 0,pa:u?.pa??0,ab:u?.ab??0,r:u?.r??0,h:u?.h??0,e:u?.e??0,bbHp:(Number(u?.bb)||0)+(Number(u?.hbp)||0),sb:u?.sb??0,so:u?.so??0,soSwing:u?.soSwing??0,soLooking:u?.soLooking??0,rbi:u?.rbi??0,hr:u?.hr??0,insideParkHr:u?.insideParkHr??0,doubles:S?.doubles,triples:S?.triples,gdp:S?.gdp,sh:S?.sh,sf:S?.sf,bb:S?.bb,ibb:S?.ibb,hbp:S?.hbp,io:S?.io,cs:S?.cs,isPitcher:p?1:0,manualPitcherRunOverride:engineManaged.value&&m.status==="final"&&manualPitcherRunIds.has(String(n.id))?true:void 0,pitcherOrder:p&&p.pitcherOrder!=null&&p.pitcherOrder>=1?p.pitcherOrder:void 0,ip:p?.ip??0,pitchR:p?.pitchR??0,er:p?.er??0,pitchH:p?.pitchH??0,pitchDoubles:v?.pitchDoubles??0,pitchTriples:v?.pitchTriples??0,pitchBbHp:(Number(v?.pitchBb)||0)+(Number(v?.pitchHbp)||0),pitchSo:p?.pitchSo??0,pitchHr:p?.pitchHr??0,pitchInsideParkHr:p?.pitchInsideParkHr??0,pitchSh:v?.pitchSh??0,pitchSf:v?.pitchSf??0,pitchPa:v?.pitchPa,pitchBf:v?.pitchBf,pitchAb:p?savePitchAb(v):void 0,np:v?.np,pitchBb:v?.pitchBb??0,pitchIbb:v?.pitchIbb??0,pitchHbp:v?.pitchHbp??0,pitchIo:v?.pitchIo??0,pickoffAttempts:v?.pickoffAttempts??0,wp:v?.wp,bk:v?.bk,go:v?.go,fo:v?.fo,gs:v?.gs,svo:v?.svo,cg:v?.cg,pg:v?.pg,w:v?.w,l:v?.l,sv:v?.sv,hld:v?.hld,po:u?.po??void 0,a:u?.a??void 0,tc:u?.tc??void 0,fieldingGs:u?.fieldingGs,defInn:u?.defInn,dp:u?.dp,pb:S?.pb,catcherSb:S?.catcherSb,catcherCs:S?.catcherCs};e.push(x)}return e}function updateStageFields(n){m.stageCode=n.stageCode,m.groupCode=n.groupCode,m.roundNo=n.roundNo,m.bracketSlot=n.bracketSlot}async function zs(){if(reviewDirty.value){try{await dt.confirm("复核已修改服务器统计，保存前需重新加载最新统计，避免覆盖复核结果。","请先刷新统计",{confirmButtonText:"重新加载",cancelButtonText:"取消",type:"warning"})}catch{return}reviewDirty.value=!1,z.value=!1,await Na(),J.warning("已重新加载统计，请确认后再保存");return}if(Ge.value)try{if(await Ge.value.validate(),!m.isSpecialResult&&(!gl.value.valid||!kl.value.valid))throw new Error(Ko.value||"先发守备位置校验未通过");validateDirtyFieldingPositions();be.value=!0;let t=m.homeScoreByInning.length-1;for(;t>=0&&!m.homeScoreByInning[t];)t--;let e=m.awayScoreByInning.length-1;for(;e>=0&&!m.awayScoreByInning[e];)e--;const n=m.homeScoreByInning.slice(0,t+1).map(p=>p==="/"?"/":p?String(Number(p)||0):"0"),c=m.awayScoreByInning.slice(0,e+1).map(p=>p==="/"?"/":p?String(Number(p)||0):"0"),u={eventId:Q.value,homeTeamId:m.homeTeamId??void 0,awayTeamId:m.awayTeamId??void 0,gameTime:m.gameTime??void 0,gameEndTime:m.gameEndTime??void 0,gameday:m.gameday??void 0,gameNumber:m.gameNumber??void 0,venue:m.venue??void 0,stadiumId:m.stadiumId,status:m.status??void 0,gameMode:$.value,stageCode:m.stageCode??"",groupCode:m.groupCode??"",roundNo:m.roundNo??void 0,bracketSlot:m.bracketSlot??void 0,homeScoreByInning:n.length>0?n:void 0,awayScoreByInning:c.length>0?c:void 0,totalInnings:m.totalInnings??void 0,homeScore:_n.value,awayScore:wn.value,homeH:kn.value,awayH:Vn.value,homeE:In.value,awayE:Sn.value,spectatorCount:m.spectatorCount??void 0,umpireHp:m.umpireHp||void 0,umpire1b:m.umpire1b||void 0,umpire2b:m.umpire2b||void 0,umpire3b:m.umpire3b||void 0,recorders:m.recorders||void 0,gameTag:m.gameTag||void 0,remark:m.remark??void 0,isSpecialResult:m.isSpecialResult??void 0,showRemarkInCard:m.showRemarkInCard??void 0,includeStatsInRanking:m.includeStatsInRanking??void 0};if(pe.value){const p=Jn();await il.saveResult(pe.value,{game:u,stats:p,removedStatIds:removedStatIdsFor(p),fieldingPlayerParts:buildFieldingPlayerParts(dirtyFieldingPlayers,resultPositionRows.value)}),dirtyFieldingPlayers.clear(),removedStatRows.clear(),manualPitcherRunIds.clear(),J.success("修改成功")}else{const p={...u,eventId:Q.value,homeTeamId:m.homeTeamId,awayTeamId:m.awayTeamId,stadiumId:m.stadiumId??void 0},_=(await il.create(p))?.data?.id;if(!_)throw new Error("创建比赛成功但未返回比赛 ID");const S=Jn();await il.saveResult(_,{game:null,stats:S,removedStatIds:removedStatIdsFor(S),fieldingPlayerParts:buildFieldingPlayerParts(dirtyFieldingPlayers,resultPositionRows.value)}),dirtyFieldingPlayers.clear(),removedStatRows.clear(),manualPitcherRunIds.clear(),J.success("新增成功")}ce.value=!0,Se.removeTab(Ie.path),ve.push({name:"AdminGames",params:{eventId:Q.value}}),la()}catch(t){t?.message&&J.error(t.message||"保存失败")}finally{be.value=!1}}function Ls(t){dt.confirm("确定要删除该场比赛吗？此操作不可恢复。","删除确认",{confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"}).then(()=>il.delete(t.id)).then(()=>{Ri(Q.value,t.id),J.success("删除成功"),la()}).catch(e=>{e!=="cancel"&&J.error(e?.message||"删除失败")})}function Qv(t){dt.confirm("确定要删除该场比赛吗？删除后将从本租户运营面移除。","删除确认",{confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"}).then(()=>il.delete(t.id)).then(()=>{Ri(Q.value,t.id),J.success("删除成功"),la()}).catch(e=>{e!=="cancel"&&J.error(e?.message||"删除失败")})}async function la(){rl.value=!0;const t=await to.get(Q.value);re.value=t?.name??"当前赛事",$.value=t?.gameMode??"BASEBALL",eventFormat.value=t?.formatType??"",eventGroupCount.value=(()=>{const n=Number(t?.groupCount);return Number.isFinite(n)&&n>0?n:2})(),epRule.value=t?.specialRules?.extraBatter===!0;const[e,n,c]=await Promise.all([gi.selectOptions(),vi("/api/game/list",{eventId:Q.value}),eventRegistrationApi.gameTeamOptions(Q.value)]);K.value=e??[],cand.value=c??[],dlgTeams.value=[...cand.value],n.error?(J.error(n.error),pt.value=[]):pt.value=n.list,rl.value=!1}async function Xn(){const t=Ie.name;if(t==="AdminGameNew")Mn();else if(t==="AdminGameEdit"){const e=Number(Ie.params.gameId);if(e){const n=await il.get(e);n&&Mn(n)}}}Oe(()=>Ie.name,t=>{(t==="AdminGameNew"||t==="AdminGameEdit")&&Xn()},{immediate:!1});async function Qn(t){const e=(t??"").trim();try{const n=(await yi()??[]).filter(u=>(u.name??"").trim()!=="").map(u=>{const p=(u.name??"").trim(),_=(u.addrCity??"").trim();return{value:p,label:_?`${
      p
    }
    （${
      _
    }
    ）`:p,stadiumId:u.id}}),c=[...n];e&&!n.some(u=>u.value===e)&&c.unshift({value:e,label:`${
      e
    }
    （历史）`}),Ee.value=c}catch{Ee.value=e?[{value:e,label:`${
      e
    }
    （历史）`}]:[]}}return li(async()=>{jl(),window.addEventListener("resize",jl),document.addEventListener("focusin",syncEditingRow),await la(),Qn(),lt.value&&Xn()}),(t,e)=>{const n=sa,c=Wa,u=Fa,p=co,_=Gs,S=xs,v=js,f=Ds,U=Xs,k=si,x=Fs,N=yo,A=vo,Z=ri,L=Da,se=po,F=bo,w=Ga,h=ei,E=Zs,b=ho,ue=oi,ye=Ws,de=Ma;return a(),d("div",or,[s(Ki,{modelValue:Ue.value,"onUpdate:modelValue":e[0]||(e[0]=l=>Ue.value=l),urls:tt.value,"filename-base":ae.value},null,8,["modelValue","urls","filename-base"]),lt.value?(a(),V(b,{key:1,class:"game-entry-page"},{header:o(()=>[I("div",sr,[I("span",null,y(pe.value?"编辑比赛结果":"录入比赛结果")+" · "+y(re.value),1)]),I("div",ir,[Y(Be)("business:game:import")?(a(),V(n,{key:0,size:"default",onClick:Is},{default:o(()=>[...e[99]||(e[99]=[R("导入数据",-1)])]),_:1})):j("",!0),Y(Be)("business:game:saveResult")?(a(),V(n,{key:1,size:"default",disabled:!m.homeTeamId||!m.awayTeamId||m.homeTeamId===m.awayTeamId,onClick:Ns},{default:o(()=>[...e[100]||(e[100]=[R("主客对换",-1)])]),_:1},8,["disabled"])):j("",!0),I("input",{ref_key:"importFileInEntryRef",ref:Rt,type:"file",accept:".json",style:{display:"none"},onChange:Us},null,544),Y(Be)("business:game:saveResult")?(a(),V(n,{key:2,size:"default",type:"primary",loading:be.value,onClick:zs},{default:o(()=>[...e[101]||(e[101]=[R("保存比赛数据",-1)])]),_:1},8,["loading"])):j("",!0)])]),default:o(()=>[I("div",rr,[s(N,{ref_key:"formRef",ref:Ge,model:m,rules:Wo,"label-width":"120px",class:"game-entry-form"},{default:o(()=>[s(GameStageFields,{modelValue:{stageCode:m.stageCode,groupCode:m.groupCode,roundNo:m.roundNo,bracketSlot:m.bracketSlot},formatType:eventFormat.value,groupCount:eventGroupCount.value,"onUpdate:modelValue":updateStageFields}),s(v,{gutter:16},{default:o(()=>[s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"客队",prop:"awayTeamId"},{default:o(()=>[s(u,{modelValue:m.awayTeamId,"onUpdate:modelValue":e[2]||(e[2]=l=>m.awayTeamId=l),placeholder:"客队",style:{width:"100%"},filterable:"",onChange:Na},{default:o(()=>[(a(!0),d(C,null,me(dlgTeams.value,l=>(a(),V(c,{key:l.id,label:l.name,value:l.id},null,8,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"主队",prop:"homeTeamId"},{default:o(()=>[s(u,{modelValue:m.homeTeamId,"onUpdate:modelValue":e[3]||(e[3]=l=>m.homeTeamId=l),placeholder:"主队",style:{width:"100%"},filterable:"",onChange:Na},{default:o(()=>[(a(!0),d(C,null,me(dlgTeams.value,l=>(a(),V(c,{key:l.id,label:l.name,value:l.id},null,8,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"比赛日"},{default:o(()=>[s(S,{modelValue:m.gameday,"onUpdate:modelValue":e[4]||(e[4]=l=>m.gameday=l),type:"date","value-format":"YYYY-MM-DD",style:{width:"100%"},placeholder:"比赛日"},null,8,["modelValue"])]),_:1})]),_:1})]),_:1}),s(v,{gutter:16},{default:o(()=>[s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"开始时间"},{default:o(()=>[s(S,{modelValue:m.gameTime,"onUpdate:modelValue":e[5]||(e[5]=l=>m.gameTime=l),type:"datetime","value-format":"YYYY-MM-DD HH:mm:ss",style:{width:"100%"},placeholder:m.gameday?"选择时间":"选择日期时间","default-value":gn.value},null,8,["modelValue","placeholder","default-value"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"结束时间"},{default:o(()=>[s(S,{modelValue:m.gameEndTime,"onUpdate:modelValue":e[6]||(e[6]=l=>m.gameEndTime=l),type:"datetime","value-format":"YYYY-MM-DD HH:mm:ss",style:{width:"100%"},placeholder:m.gameday?"选择时间":"选择日期时间","default-value":gn.value},null,8,["modelValue","placeholder","default-value"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"场次"},{default:o(()=>[s(f,{modelValue:m.gameNumber,"onUpdate:modelValue":e[7]||(e[7]=l=>m.gameNumber=l),min:1,"controls-position":"right",placeholder:"第几场",style:{width:"100%"}},null,8,["modelValue"])]),_:1})]),_:1})]),_:1}),s(v,{gutter:16},{default:o(()=>[s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"场地"},{default:o(()=>[s(u,{modelValue:m.venue,"onUpdate:modelValue":e[8]||(e[8]=l=>m.venue=l),placeholder:"选择球场",clearable:"",filterable:"",style:{width:"100%"},onChange:An},{default:o(()=>[(a(!0),d(C,null,me(Ee.value,l=>(a(),V(c,{key:l.value,label:l.label,value:l.value},null,8,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"状态"},{default:o(()=>[s(u,{modelValue:m.status,"onUpdate:modelValue":e[9]||(e[9]=l=>m.status=l),style:{width:"100%"}},{default:o(()=>[s(c,{label:"未开始",value:"scheduled"}),s(c,{label:"进行中",value:"live"}),s(c,{label:"已结束",value:"final"}),s(c,{label:"延期",value:"postponed"}),s(c,{label:"取消",value:"cancelled"})]),_:1},8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"比赛模式"},{default:o(()=>[s(u,{modelValue:m.gameMode,"onUpdate:modelValue":e[10]||(e[10]=l=>m.gameMode=l),disabled:"",style:{width:"100%"}},{default:o(()=>[s(c,{label:"棒球",value:"BASEBALL"}),s(c,{label:"垒球",value:"SOFTBALL"})]),_:1},8,["modelValue"])]),_:1})]),_:1})]),_:1}),s(v,{gutter:16},{default:o(()=>[s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"场次标签"},{default:o(()=>[s(U,{modelValue:m.gameTag,"onUpdate:modelValue":e[11]||(e[11]=l=>m.gameTag=l),maxlength:"64","show-word-limit":"",placeholder:"如：冠军赛、季军赛",clearable:""},null,8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"特殊比赛"},{default:o(()=>[s(k,{modelValue:m.isSpecialResult,"onUpdate:modelValue":e[12]||(e[12]=l=>m.isSpecialResult=l),"active-text":"是","inactive-text":"否","inline-prompt":"",onChange:hs},null,8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"显示备注"},{default:o(()=>[s(k,{modelValue:m.showRemarkInCard,"onUpdate:modelValue":e[13]||(e[13]=l=>m.showRemarkInCard=l),"active-text":"是","inactive-text":"否","inline-prompt":""},null,8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"统计球员数据"},{default:o(()=>[s(k,{modelValue:m.includeStatsInRanking,"onUpdate:modelValue":e[14]||(e[14]=l=>m.includeStatsInRanking=l),disabled:!m.isSpecialResult,"active-text":"是","inactive-text":"否","inline-prompt":""},null,8,["modelValue","disabled"])]),_:1})]),_:1})]),_:1}),s(x,{"content-position":"left"},{default:o(()=>[...e[102]||(e[102]=[R("现场与环境",-1)])]),_:1}),s(v,{gutter:16},{default:o(()=>[s(_,{xs:24,sm:12,md:8},{default:o(()=>[s(p,{label:"观众人数"},{default:o(()=>[s(f,{modelValue:m.spectatorCount,"onUpdate:modelValue":e[15]||(e[15]=l=>m.spectatorCount=l),min:0,step:1,"controls-position":"right",style:{width:"100%"},placeholder:"可空"},null,8,["modelValue"])]),_:1})]),_:1})]),_:1}),s(v,{gutter:16},{default:o(()=>[s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"主审"},{default:o(()=>[s(U,{modelValue:m.umpireHp,"onUpdate:modelValue":e[16]||(e[16]=l=>m.umpireHp=l),maxlength:"128",placeholder:"姓名"},null,8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"一垒审"},{default:o(()=>[s(U,{modelValue:m.umpire1b,"onUpdate:modelValue":e[17]||(e[17]=l=>m.umpire1b=l),maxlength:"128",placeholder:"可空"},null,8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"二垒审"},{default:o(()=>[s(U,{modelValue:m.umpire2b,"onUpdate:modelValue":e[18]||(e[18]=l=>m.umpire2b=l),maxlength:"128",placeholder:"可空"},null,8,["modelValue"])]),_:1})]),_:1}),s(_,{xs:24,sm:12,md:6},{default:o(()=>[s(p,{label:"三垒审"},{default:o(()=>[s(U,{modelValue:m.umpire3b,"onUpdate:modelValue":e[19]||(e[19]=l=>m.umpire3b=l),maxlength:"128",placeholder:"可空"},null,8,["modelValue"])]),_:1})]),_:1})]),_:1}),s(v,{gutter:16},{default:o(()=>[s(_,{span:24},{default:o(()=>[s(p,{label:"记录员"},{default:o(()=>[s(U,{modelValue:m.recorders,"onUpdate:modelValue":e[20]||(e[20]=l=>m.recorders=l),maxlength:"500","show-word-limit":"",placeholder:"多人用逗号分隔，如：张三, 李四"},null,8,["modelValue"])]),_:1})]),_:1})]),_:1}),s(x,{"content-position":"left"},{default:o(()=>[...e[103]||(e[103]=[R("比分板",-1)])]),_:1}),s(p,{label:"总局数"},{default:o(()=>[s(f,{modelValue:m.totalInnings,"onUpdate:modelValue":e[21]||(e[21]=l=>m.totalInnings=l),min:1,max:20,"controls-position":"right",placeholder:"7",style:{width:"120px"}},null,8,["modelValue"])]),_:1}),I("div",ur,[I("table",dr,[I("thead",null,[I("tr",null,[e[104]||(e[104]=I("th",{class:"scoreboard-side"},null,-1)),(a(!0),d(C,null,me(Pa.value,l=>(a(),d("th",{key:l,class:"scoreboard-inning"},y(l),1))),128)),e[105]||(e[105]=I("th",{class:"scoreboard-r"},"R",-1)),e[106]||(e[106]=I("th",{class:"scoreboard-he"},"H",-1)),e[107]||(e[107]=I("th",{class:"scoreboard-he"},"E",-1))])]),I("tbody",null,[I("tr",null,[I("td",mr,y(m.awayTeamId!=null?ne.value[m.awayTeamId]:"客队"),1),(a(!0),d(C,null,me(Pa.value,l=>(a(),d("td",{key:"a"+l,class:"scoreboard-cell"},[s(U,{"model-value":hn("away",l-1),placeholder:"/",size:"small",class:"scoreboard-input","onUpdate:modelValue":i=>cn(m.awayScoreByInning,l-1,i)},null,8,["model-value","onUpdate:modelValue"])]))),128)),I("td",pr,y(wn.value),1),I("td",cr,y(Vn.value),1),I("td",vr,y(Sn.value),1)]),I("tr",null,[I("td",hr,y(m.homeTeamId!=null?ne.value[m.homeTeamId]:"主队"),1),(a(!0),d(C,null,me(Pa.value,l=>(a(),d("td",{key:"h"+l,class:"scoreboard-cell"},[s(U,{"model-value":hn("home",l-1),placeholder:"/",size:"small",class:"scoreboard-input","onUpdate:modelValue":i=>cn(m.homeScoreByInning,l-1,i)},null,8,["model-value","onUpdate:modelValue"])]))),128)),I("td",fr,y(_n.value),1),I("td",br,y(kn.value),1),I("td",yr,y(In.value),1)])])])]),s(p,{label:"备注"},{default:o(()=>[s(U,{modelValue:m.remark,"onUpdate:modelValue":e[22]||(e[22]=l=>m.remark=l),type:"textarea",rows:2,placeholder:"最多2000字",maxlength:"2000","show-word-limit":""},null,8,["modelValue"])]),_:1})]),_:1},8,["model"]),Fo.value&&!m.isSpecialResult?(a(),d(C,{key:0},[s(x,{"content-position":"left"},{default:o(()=>[...e[108]||(e[108]=[R("攻守记录",-1)])]),_:1}),s(E,{modelValue:ra.value,"onUpdate:modelValue":e[73]||(e[73]=l=>ra.value=l),class:"data-tabs",beforeLeave:onResultBeforeLeave},{default:o(()=>[s(h,{label:"打者数据",name:"batter"},{default:o(()=>[I("div",gr,[I("div",kr,[I("h4",Vr,[I("span",_r,y(ne.value[m.awayTeamId])+" 打者",1),I("span",wr,[s(n,{type:"primary",link:"",size:"small",onClick:e[23]||(e[23]=l=>tl(!0,"batter"))},{default:o(()=>[...e[109]||(e[109]=[R("补录本队球员",-1)])]),_:1}),s(n,{type:"primary",link:"",size:"small",onClick:e[24]||(e[24]=l=>ol(!0,"batter"))},{default:o(()=>[...e[110]||(e[110]=[R("选择上场球员",-1)])]),_:1}),Y(Be)("business:lineup-template:manage")?(a(),V(n,{key:0,type:"primary",link:"",size:"small",onClick:e[25]||(e[25]=l=>xn(!0))},{default:o(()=>[...e[111]||(e[111]=[R("应用阵容模板",-1)])]),_:1})):j("",!0),s(n,{type:"primary",link:"",size:"small",onClick:e[26]||(e[26]=l=>al(!0,"batter"))},{default:o(()=>[R(y(Dt.value?"完成球员排序":"球员排序"),1)]),_:1}),s(n,{type:"danger",link:"",size:"small",onClick:e[27]||(e[27]=l=>ll(!0,"batter"))},{default:o(()=>[R(y(Cl.value?`完成批量移除(${
      Et.value.length
    }
    )`:"批量移除"),1)]),_:1})]),I("span",Ir,[s(A,{modelValue:B.value,"onUpdate:modelValue":e[28]||(e[28]=l=>B.value=l)},{default:o(()=>[...e[112]||(e[112]=[R("输入步进按钮",-1)])]),_:1},8,["modelValue"]),s(n,{type:"primary",link:"",size:"small",onClick:ql},{default:o(()=>[...e[113]||(e[113]=[R("设置列表的数据项",-1)])]),_:1})])]),gl.value.valid?j("",!0):(a(),V(Z,{key:0,title:gl.value.message,type:"error",closable:!1,"show-icon":"",class:"lineup-validation-alert"},null,8,["title"])),s(w,Pt({ref_key:"awayBatterTableRef",ref:ft,"data-game-result-nav":"away-batter",data:ls.value,"row-key":l=>T(l)?"totals-away-batter":Pe(l),"row-class-name":qo,size:"small"},Y(ie),{"max-height":"520","border":!0,class:["compact-table",{"no-step-controls":!B.value}],"highlight-current-row":"","current-row-key":Ol.value,onCurrentChange:e[29]||(e[29]=l=>Qt("away-batter",l)),onRowClick:e[30]||(e[30]=(l,i,r)=>Zt("away-batter",l,r)),onSelectionChange:e[31]||(e[31]=l=>Et.value=l.filter(i=>!i._totals)),onKeydownCapture:$t}),{default:o(()=>[Cl.value?(a(),V(L,{key:0,type:"selection",width:Jt.value,align:"center",fixed:"left","class-name":"col-no-drag",selectable:l=>!T(l)},null,8,["width","selectable"])):j("",!0),Dt.value?(a(),V(L,{key:1,label:"",width:Xt.value,align:"center",fixed:"left","class-name":"col-drag col-no-drag"},{default:o(({row:l})=>[T(l)?j("",!0):(a(),V(se,{key:0,class:"drag-handle"},{default:o(()=>[s(Y(ut))]),_:1}))]),_:1},8,["width"])):j("",!0),(a(),d(C,null,me(ja,l=>s(L,{resizable:!0,key:"af-"+l.key,fixed:"left","min-width":oe(l.minWidth),align:"center","show-overflow-tooltip":l.key==="player","class-name":"col-no-drag"},{header:o(()=>[I("span",Sr,[l.key==="battingOrder"?(a(),V(F,{key:0,content:qa.value,placement:"top","show-after":350},{default:o(()=>[I("span",Tr,y(l.label),1)]),_:2},1032,["content"])):(a(),V(F,{key:1,content:l.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"]))])]),default:o(({row:i,$index:r})=>[l.key==="battingOrder"?(a(),d(C,{key:0},[T(i)?(a(),d("span",Cr)):(a(),d("span",{key:1,class:"batting-order-cell",onClick:g=>Ln(!0,r)},y(O(W.value,r,!0).battingOrder??"-"),9,Br))],64)):l.key==="player"?(a(),d(C,{key:1},[R(y(T(i)?"Totals":i.name),1)],64)):l.key==="number"?(a(),d(C,{key:2},[T(i)?(a(),d("span",Hr)):(a(),V(U,{key:1,modelValue:O(W.value,r,!0).number,"onUpdate:modelValue":g=>O(W.value,r,!0).number=g,placeholder:"背号",size:"small",class:"stat-input number-input"},null,8,["modelValue","onUpdate:modelValue"]))],64)):j("",!0)]),_:2},1032,["min-width","show-overflow-tooltip"])),64)),s(L,{resizable:!0,"min-width":oe(qt.minWidth),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:qt.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(qt.label),1)]),_:1},8,["content"])]),default:o(({row:l,$index:i})=>[T(l)?j("",!0):(a(),V(u,{key:0,modelValue:O(W.value,i,!0).position,"onUpdate:modelValue":r=>O(W.value,i,!0).position=r,placeholder:"位置",size:"small",clearable:"",filterable:"",class:"position-select"},{default:o(()=>[(a(!0),d(C,null,me(Xl.value,r=>(a(),V(c,{key:r,label:Me(r,it.value.has(r)),value:r},{default:o(()=>[I("span",{class:sl(it.value.has(r)?"recommended-position-option-text":"")},y(Me(r,it.value.has(r))),3)]),_:2},1032,["label","value"]))),128))]),_:1},8,["modelValue","onUpdate:modelValue"]))]),_:1},8,["min-width"]),(a(!0),d(C,null,me(Ya.value,l=>(a(),V(L,{key:"a-"+l.key,"min-width":oe(B.value?l.minWidth:Math.max(60,l.minWidth-12)),align:"center"},{header:o(()=>[s(F,{content:"title"in l?l.title:l.label,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"])]),default:o(({row:i,$index:r})=>[l.key==="e"?(a(),d(C,{key:0},[T(i)?(a(),d("span",Ur,y(i.e??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).e,"onUpdate:modelValue":g=>O(W.value,r,!0).e=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="fieldingGs"?(a(),d(C,{key:1},[T(i)?(a(),d("span",Pr,y(i.fieldingGs??"-"),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).fieldingGs,"onUpdate:modelValue":g=>O(W.value,r,!0).fieldingGs=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="defInn"?(a(),d(C,{key:2},[T(i)?(a(),d("span",Rr,y(Y($n)(i.defInn)),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).defInn,"onUpdate:modelValue":g=>O(W.value,r,!0).defInn=g,min:0,max:30,step:.1,precision:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="dp"?(a(),d(C,{key:3},[T(i)?(a(),d("span",Or,y(i.dp??"-"),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).dp,"onUpdate:modelValue":g=>O(W.value,r,!0).dp=g,min:0,max:20,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pa"?(a(),d(C,{key:4},[T(i)?(a(),d("span",Er,y(i.pa??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).pa,"onUpdate:modelValue":g=>O(W.value,r,!0).pa=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="ab"?(a(),d(C,{key:5},[T(i)?(a(),d("span",Nr,y(i.ab??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).ab,"onUpdate:modelValue":g=>O(W.value,r,!0).ab=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="r"?(a(),d(C,{key:6},[T(i)?(a(),d("span",zr,y(i.r??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).r,"onUpdate:modelValue":g=>O(W.value,r,!0).r=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="h"?(a(),d(C,{key:7},[T(i)?(a(),d("span",Lr,y(i.h??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).h,"onUpdate:modelValue":g=>O(W.value,r,!0).h=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="shSf"?(a(),d(C,{key:8},[T(i)?(a(),d("span",Ar,y(i.shSf??0),1)):(a(),V(f,{key:0,"model-value":Hn(O(W.value,r,!0)),min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",onChange:g=>Un(O(W.value,r,!0),g)},null,8,["model-value","controls","onChange"]))],64)):l.key==="bbHp"?(a(),d(C,{key:9},[T(i)?(a(),d("span",Mr,y(i.bbHp??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).bbHp,"onUpdate:modelValue":g=>O(W.value,r,!0).bbHp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sb"?(a(),d(C,{key:10},[T(i)?(a(),d("span",Dr,y(i.sb??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).sb,"onUpdate:modelValue":g=>O(W.value,r,!0).sb=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="cs"?(a(),d(C,{key:11},[T(i)?(a(),d("span",Gr,y(i.cs??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).cs,"onUpdate:modelValue":g=>O(W.value,r,!0).cs=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="so"?(a(),d(C,{key:12},[T(i)?(a(),d("span",Wr,y(i.so??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).so,"onUpdate:modelValue":g=>O(W.value,r,!0).so=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="rbi"?(a(),d(C,{key:13},[T(i)?(a(),d("span",Fr,y(i.rbi??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).rbi,"onUpdate:modelValue":g=>O(W.value,r,!0).rbi=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="doubles"?(a(),d(C,{key:14},[T(i)?(a(),d("span",Kr,y(i.doubles??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).doubles,"onUpdate:modelValue":g=>O(W.value,r,!0).doubles=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="triples"?(a(),d(C,{key:15},[T(i)?(a(),d("span",xr,y(i.triples??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).triples,"onUpdate:modelValue":g=>O(W.value,r,!0).triples=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="hr"?(a(),d(C,{key:16},[T(i)?(a(),d("span",jr,y(i.hr??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).hr,"onUpdate:modelValue":g=>O(W.value,r,!0).hr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="insideParkHr"?(a(),d(C,{key:17},[T(i)?(a(),d("span",qr,y(i.insideParkHr??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).insideParkHr,"onUpdate:modelValue":g=>O(W.value,r,!0).insideParkHr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="po"?(a(),d(C,{key:18},[T(i)?(a(),d("span",Yr,y(i.po??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).po,"onUpdate:modelValue":g=>O(W.value,r,!0).po=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="a"?(a(),d(C,{key:19},[T(i)?(a(),d("span",Jr,y(i.a??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).a,"onUpdate:modelValue":g=>O(W.value,r,!0).a=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="gdp"?(a(),d(C,{key:40},[T(i)?(a(),d("span",Lr,y(i.gdp??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).gdp,"onUpdate:modelValue":g=>O(W.value,r,!0).gdp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sh"?(a(),d(C,{key:41},[T(i)?(a(),d("span",Lr,y(i.sh??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).sh,"onUpdate:modelValue":g=>O(W.value,r,!0).sh=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sf"?(a(),d(C,{key:42},[T(i)?(a(),d("span",Lr,y(i.sf??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).sf,"onUpdate:modelValue":g=>O(W.value,r,!0).sf=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="bb"?(a(),d(C,{key:43},[T(i)?(a(),d("span",Lr,y(i.bb??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).bb,"onUpdate:modelValue":g=>O(W.value,r,!0).bb=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="ibb"?(a(),d(C,{key:44},[T(i)?(a(),d("span",Lr,y(i.ibb??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).ibb,"onUpdate:modelValue":g=>O(W.value,r,!0).ibb=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="hbp"?(a(),d(C,{key:45},[T(i)?(a(),d("span",Lr,y(i.hbp??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).hbp,"onUpdate:modelValue":g=>O(W.value,r,!0).hbp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="io"?(a(),d(C,{key:46},[T(i)?(a(),d("span",Lr,y(i.io??0),1)):(a(),V(f,{key:0,modelValue:O(W.value,r,!0).io,"onUpdate:modelValue":g=>O(W.value,r,!0).io=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):j("",!0)]),_:2},1032,["min-width"]))),128)),s(L,{resizable:!0,"min-width":oe(60),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"打击率（安打/打数）",placement:"top","show-after":350},{default:o(()=>[...e[114]||(e[114]=[I("span",null,"AVG",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",Xr,y((l.ab??0)>0?Fe((l.h??0)/(l.ab??1),2):"0"),1)):(a(),d("span",Qr,y(Cn(O(W.value,i,!0))),1))]),_:1},8,["min-width"]),s(L,{resizable:!0,"min-width":oe(66),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"上垒率",placement:"top","show-after":350},{default:o(()=>[...e[115]||(e[115]=[I("span",null,"OBP",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",Zr,y(Vl(l)),1)):(a(),d("span",$r,y(Vl(O(W.value,i,!0))),1))]),_:1},8,["min-width"]),s(L,{resizable:!0,"min-width":oe(66),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"长打率",placement:"top","show-after":350},{default:o(()=>[...e[116]||(e[116]=[I("span",null,"SLG",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",eu,y(_l(l)),1)):(a(),d("span",tu,y(_l(O(W.value,i,!0))),1))]),_:1},8,["min-width"]),s(L,{resizable:!0,"min-width":oe(66),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"攻击指数（上垒率+长打率）",placement:"top","show-after":350},{default:o(()=>[...e[117]||(e[117]=[I("span",null,"OPS",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",lu,y($l(l)),1)):(a(),d("span",au,y($l(O(W.value,i,!0))),1))]),_:1},8,["min-width"])]),_:1},16,["data","row-key","class","current-row-key"])]),I("div",nu,[I("h4",ou,[I("span",su,y(ne.value[m.homeTeamId])+" 打者",1),I("span",iu,[s(n,{type:"primary",link:"",size:"small",onClick:e[32]||(e[32]=l=>tl(!1,"batter"))},{default:o(()=>[...e[118]||(e[118]=[R("补录本队球员",-1)])]),_:1}),s(n,{type:"primary",link:"",size:"small",onClick:e[33]||(e[33]=l=>ol(!1,"batter"))},{default:o(()=>[...e[119]||(e[119]=[R("选择上场球员",-1)])]),_:1}),Y(Be)("business:lineup-template:manage")?(a(),V(n,{key:0,type:"primary",link:"",size:"small",onClick:e[34]||(e[34]=l=>xn(!1))},{default:o(()=>[...e[120]||(e[120]=[R("应用阵容模板",-1)])]),_:1})):j("",!0),s(n,{type:"primary",link:"",size:"small",onClick:e[35]||(e[35]=l=>al(!1,"batter"))},{default:o(()=>[R(y(Gt.value?"完成球员排序":"球员排序"),1)]),_:1}),s(n,{type:"danger",link:"",size:"small",onClick:e[36]||(e[36]=l=>ll(!1,"batter"))},{default:o(()=>[R(y(Bl.value?`完成批量移除(${
      Nt.value.length
    }
    )`:"批量删除"),1)]),_:1})]),I("span",ru,[s(A,{modelValue:B.value,"onUpdate:modelValue":e[37]||(e[37]=l=>B.value=l)},{default:o(()=>[...e[121]||(e[121]=[R("输入步进按钮",-1)])]),_:1},8,["modelValue"]),s(n,{type:"primary",link:"",size:"small",onClick:ql},{default:o(()=>[...e[122]||(e[122]=[R("设置列表的数据项",-1)])]),_:1})])]),kl.value.valid?j("",!0):(a(),V(Z,{key:0,title:kl.value.message,type:"error",closable:!1,"show-icon":"",class:"lineup-validation-alert"},null,8,["title"])),s(w,Pt({ref_key:"homeBatterTableRef",ref:bt,"data-game-result-nav":"home-batter",data:as.value,"row-key":l=>T(l)?"totals-home-batter":Pe(l),"row-class-name":Yo,size:"small"},Y(ie),{"max-height":"520","border":!0,class:["compact-table",{"no-step-controls":!B.value}],"highlight-current-row":"","current-row-key":El.value,onCurrentChange:e[38]||(e[38]=l=>Qt("home-batter",l)),onRowClick:e[39]||(e[39]=(l,i,r)=>Zt("home-batter",l,r)),onSelectionChange:e[40]||(e[40]=l=>Nt.value=l.filter(i=>!i._totals)),onKeydownCapture:$t}),{default:o(()=>[Bl.value?(a(),V(L,{key:0,type:"selection",width:Jt.value,align:"center",fixed:"left","class-name":"col-no-drag",selectable:l=>!T(l)},null,8,["width","selectable"])):j("",!0),Gt.value?(a(),V(L,{key:1,label:"",width:Xt.value,align:"center",fixed:"left","class-name":"col-drag col-no-drag"},{default:o(({row:l})=>[T(l)?j("",!0):(a(),V(se,{key:0,class:"drag-handle"},{default:o(()=>[s(Y(ut))]),_:1}))]),_:1},8,["width"])):j("",!0),(a(),d(C,null,me(ja,l=>s(L,{resizable:!0,key:"hf-"+l.key,fixed:"left","min-width":oe(l.minWidth),align:"center","show-overflow-tooltip":l.key==="player","class-name":"col-no-drag"},{header:o(()=>[I("span",uu,[l.key==="battingOrder"?(a(),V(F,{key:0,content:qa.value,placement:"top","show-after":350},{default:o(()=>[I("span",du,y(l.label),1)]),_:2},1032,["content"])):(a(),V(F,{key:1,content:l.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"]))])]),default:o(({row:i,$index:r})=>[l.key==="battingOrder"?(a(),d(C,{key:0},[T(i)?(a(),d("span",mu)):(a(),d("span",{key:1,class:"batting-order-cell",onClick:g=>Ln(!1,r)},y(O(G.value,r,!1).battingOrder??"-"),9,pu))],64)):l.key==="player"?(a(),d(C,{key:1},[R(y(T(i)?"Totals":i.name),1)],64)):l.key==="number"?(a(),d(C,{key:2},[T(i)?(a(),d("span",cu)):(a(),V(U,{key:1,modelValue:O(G.value,r,!1).number,"onUpdate:modelValue":g=>O(G.value,r,!1).number=g,placeholder:"背号",size:"small",class:"stat-input number-input"},null,8,["modelValue","onUpdate:modelValue"]))],64)):j("",!0)]),_:2},1032,["min-width","show-overflow-tooltip"])),64)),s(L,{resizable:!0,"min-width":oe(qt.minWidth),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:qt.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(qt.label),1)]),_:1},8,["content"])]),default:o(({row:l,$index:i})=>[T(l)?j("",!0):(a(),V(u,{key:0,modelValue:O(G.value,i,!1).position,"onUpdate:modelValue":r=>O(G.value,i,!1).position=r,placeholder:"位置",size:"small",clearable:"",filterable:"",class:"position-select"},{default:o(()=>[(a(!0),d(C,null,me(Ql.value,r=>(a(),V(c,{key:r,label:Me(r,rt.value.has(r)),value:r},{default:o(()=>[I("span",{class:sl(rt.value.has(r)?"recommended-position-option-text":"")},y(Me(r,rt.value.has(r))),3)]),_:2},1032,["label","value"]))),128))]),_:1},8,["modelValue","onUpdate:modelValue"]))]),_:1},8,["min-width"]),(a(!0),d(C,null,me(Ya.value,l=>(a(),V(L,{key:"h-"+l.key,"min-width":oe(B.value?l.minWidth:Math.max(60,l.minWidth-12)),align:"center"},{header:o(()=>[s(F,{content:"title"in l?l.title:l.label,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"])]),default:o(({row:i,$index:r})=>[l.key==="e"?(a(),d(C,{key:0},[T(i)?(a(),d("span",vu,y(i.e??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).e,"onUpdate:modelValue":g=>O(G.value,r,!1).e=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="fieldingGs"?(a(),d(C,{key:1},[T(i)?(a(),d("span",hu,y(i.fieldingGs??"-"),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).fieldingGs,"onUpdate:modelValue":g=>O(G.value,r,!1).fieldingGs=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="defInn"?(a(),d(C,{key:2},[T(i)?(a(),d("span",fu,y(Y($n)(i.defInn)),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).defInn,"onUpdate:modelValue":g=>O(G.value,r,!1).defInn=g,min:0,max:30,step:.1,precision:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="dp"?(a(),d(C,{key:3},[T(i)?(a(),d("span",bu,y(i.dp??"-"),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).dp,"onUpdate:modelValue":g=>O(G.value,r,!1).dp=g,min:0,max:20,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pa"?(a(),d(C,{key:4},[T(i)?(a(),d("span",yu,y(i.pa??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).pa,"onUpdate:modelValue":g=>O(G.value,r,!1).pa=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="ab"?(a(),d(C,{key:5},[T(i)?(a(),d("span",gu,y(i.ab??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).ab,"onUpdate:modelValue":g=>O(G.value,r,!1).ab=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="r"?(a(),d(C,{key:6},[T(i)?(a(),d("span",ku,y(i.r??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).r,"onUpdate:modelValue":g=>O(G.value,r,!1).r=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="h"?(a(),d(C,{key:7},[T(i)?(a(),d("span",Vu,y(i.h??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).h,"onUpdate:modelValue":g=>O(G.value,r,!1).h=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="shSf"?(a(),d(C,{key:8},[T(i)?(a(),d("span",_u,y(i.shSf??0),1)):(a(),V(f,{key:0,"model-value":Hn(O(G.value,r,!1)),min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",onChange:g=>Un(O(G.value,r,!1),g)},null,8,["model-value","controls","onChange"]))],64)):l.key==="bbHp"?(a(),d(C,{key:9},[T(i)?(a(),d("span",wu,y(i.bbHp??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).bbHp,"onUpdate:modelValue":g=>O(G.value,r,!1).bbHp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sb"?(a(),d(C,{key:10},[T(i)?(a(),d("span",Iu,y(i.sb??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).sb,"onUpdate:modelValue":g=>O(G.value,r,!1).sb=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="cs"?(a(),d(C,{key:11},[T(i)?(a(),d("span",Su,y(i.cs??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).cs,"onUpdate:modelValue":g=>O(G.value,r,!1).cs=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="so"?(a(),d(C,{key:12},[T(i)?(a(),d("span",Tu,y(i.so??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).so,"onUpdate:modelValue":g=>O(G.value,r,!1).so=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="rbi"?(a(),d(C,{key:13},[T(i)?(a(),d("span",Cu,y(i.rbi??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).rbi,"onUpdate:modelValue":g=>O(G.value,r,!1).rbi=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="doubles"?(a(),d(C,{key:14},[T(i)?(a(),d("span",Bu,y(i.doubles??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).doubles,"onUpdate:modelValue":g=>O(G.value,r,!1).doubles=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="triples"?(a(),d(C,{key:15},[T(i)?(a(),d("span",Hu,y(i.triples??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).triples,"onUpdate:modelValue":g=>O(G.value,r,!1).triples=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="hr"?(a(),d(C,{key:16},[T(i)?(a(),d("span",Uu,y(i.hr??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).hr,"onUpdate:modelValue":g=>O(G.value,r,!1).hr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="insideParkHr"?(a(),d(C,{key:17},[T(i)?(a(),d("span",Pu,y(i.insideParkHr??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).insideParkHr,"onUpdate:modelValue":g=>O(G.value,r,!1).insideParkHr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="po"?(a(),d(C,{key:18},[T(i)?(a(),d("span",Ru,y(i.po??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).po,"onUpdate:modelValue":g=>O(G.value,r,!1).po=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="a"?(a(),d(C,{key:19},[T(i)?(a(),d("span",Ou,y(i.a??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).a,"onUpdate:modelValue":g=>O(G.value,r,!1).a=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="gdp"?(a(),d(C,{key:40},[T(i)?(a(),d("span",Lr,y(i.gdp??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).gdp,"onUpdate:modelValue":g=>O(G.value,r,!1).gdp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sh"?(a(),d(C,{key:41},[T(i)?(a(),d("span",Lr,y(i.sh??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).sh,"onUpdate:modelValue":g=>O(G.value,r,!1).sh=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sf"?(a(),d(C,{key:42},[T(i)?(a(),d("span",Lr,y(i.sf??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).sf,"onUpdate:modelValue":g=>O(G.value,r,!1).sf=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="bb"?(a(),d(C,{key:43},[T(i)?(a(),d("span",Lr,y(i.bb??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).bb,"onUpdate:modelValue":g=>O(G.value,r,!1).bb=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="ibb"?(a(),d(C,{key:44},[T(i)?(a(),d("span",Lr,y(i.ibb??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).ibb,"onUpdate:modelValue":g=>O(G.value,r,!1).ibb=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="hbp"?(a(),d(C,{key:45},[T(i)?(a(),d("span",Lr,y(i.hbp??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).hbp,"onUpdate:modelValue":g=>O(G.value,r,!1).hbp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="io"?(a(),d(C,{key:46},[T(i)?(a(),d("span",Lr,y(i.io??0),1)):(a(),V(f,{key:0,modelValue:O(G.value,r,!1).io,"onUpdate:modelValue":g=>O(G.value,r,!1).io=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):j("",!0)]),_:2},1032,["min-width"]))),128)),s(L,{resizable:!0,"min-width":oe(60),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"打击率（安打/打数）",placement:"top","show-after":350},{default:o(()=>[...e[123]||(e[123]=[I("span",null,"AVG",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",Eu,y((l.ab??0)>0?Fe((l.h??0)/(l.ab??1),2):"0"),1)):(a(),d("span",Nu,y(Cn(O(G.value,i,!1))),1))]),_:1},8,["min-width"]),s(L,{resizable:!0,"min-width":oe(66),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"上垒率",placement:"top","show-after":350},{default:o(()=>[...e[124]||(e[124]=[I("span",null,"OBP",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",zu,y(Vl(l)),1)):(a(),d("span",Lu,y(Vl(O(G.value,i,!1))),1))]),_:1},8,["min-width"]),s(L,{resizable:!0,"min-width":oe(66),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"长打率",placement:"top","show-after":350},{default:o(()=>[...e[125]||(e[125]=[I("span",null,"SLG",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",Au,y(_l(l)),1)):(a(),d("span",Mu,y(_l(O(G.value,i,!1))),1))]),_:1},8,["min-width"]),s(L,{resizable:!0,"min-width":oe(66),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"攻击指数（上垒率+长打率）",placement:"top","show-after":350},{default:o(()=>[...e[126]||(e[126]=[I("span",null,"OPS",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",Du,y($l(l)),1)):(a(),d("span",Gu,y($l(O(G.value,i,!1))),1))]),_:1},8,["min-width"])]),_:1},16,["data","row-key","class","current-row-key"])])])]),_:1}),s(h,{label:"投手数据",name:"pitcher"},{default:o(()=>[I("div",Wu,[I("div",Fu,[I("h4",Ku,[I("span",xu,y(ne.value[m.awayTeamId])+" 投手",1),I("span",ju,[s(n,{type:"primary",link:"",size:"small",onClick:e[41]||(e[41]=l=>tl(!0,"pitcher"))},{default:o(()=>[...e[127]||(e[127]=[R("补录本队球员",-1)])]),_:1}),s(n,{type:"primary",link:"",size:"small",onClick:e[42]||(e[42]=l=>ol(!0,"pitcher"))},{default:o(()=>[...e[128]||(e[128]=[R("选择上场球员",-1)])]),_:1}),s(n,{type:"primary",link:"",size:"small",onClick:e[43]||(e[43]=l=>al(!0,"pitcher"))},{default:o(()=>[R(y(Wt.value?"完成球员排序":"球员排序"),1)]),_:1}),s(n,{type:"danger",link:"",size:"small",onClick:e[44]||(e[44]=l=>ll(!0,"pitcher"))},{default:o(()=>[R(y(Hl.value?`完成批量移除(${
      zt.value.length
    }

    )`:"批量删除"),1)]),_:1}),s(n,{type:"primary",link:"",size:"small",title:"先点击原投手行，再点转记",onClick:()=>openPitcherTransfer(!0)},{default:o(()=>[R("转记",-1)]),_:1}),s(PitcherTransferDialog,{modelValue:pitcherTransferVisible.value,"onUpdate:modelValue":g=>pitcherTransferVisible.value=g,source:pitcherTransferSource.value,targets:pitcherTransferTargets.value,onConfirm:confirmPitcherTransfer})]),I("span",qu,[s(A,{modelValue:B.value,"onUpdate:modelValue":e[45]||(e[45]=l=>B.value=l)},{default:o(()=>[...e[129]||(e[129]=[R("输入步进按钮",-1)])]),_:1},8,["modelValue"]),s(n,{type:"primary",link:"",size:"small",onClick:ql},{default:o(()=>[...e[130]||(e[130]=[R("设置列表的数据项",-1)])]),_:1})])]),s(w,Pt({ref_key:"awayPitcherTableRef",ref:yt,"data-game-result-nav":"away-pitcher",data:ss.value,"row-key":l=>T(l)?"totals-away-pitcher":Pe(l),"row-class-name":({row:l})=>T(l)?"row-totals":"",size:"small"},Y(ie),{"max-height":"240",class:["compact-table",{"no-step-controls":!B.value}],"highlight-current-row":"","current-row-key":Nl.value,onCurrentChange:e[46]||(e[46]=l=>Qt("away-pitcher",l)),onRowClick:e[47]||(e[47]=(l,i,r)=>Zt("away-pitcher",l,r)),onSelectionChange:e[48]||(e[48]=l=>zt.value=l.filter(i=>!i._totals)),onKeydownCapture:$t}),{default:o(()=>[Hl.value?(a(),V(L,{key:0,type:"selection",width:Jt.value,align:"center",fixed:"left","class-name":"col-no-drag",selectable:l=>!T(l)},null,8,["width","selectable"])):j("",!0),Wt.value?(a(),V(L,{key:1,label:"",width:Xt.value,align:"center",fixed:"left","class-name":"col-drag col-no-drag"},{default:o(({row:l})=>[T(l)?j("",!0):(a(),V(se,{key:0,class:"drag-handle"},{default:o(()=>[s(Y(ut))]),_:1}))]),_:1},8,["width"])):j("",!0),(a(),d(C,null,me(Ja,l=>s(L,{key:"apf-"+l.key,fixed:"left","min-width":oe(l.minWidth),align:"center","show-overflow-tooltip":l.key==="player","class-name":"col-no-drag"},{header:o(()=>[I("span",Yu,[l.key==="pitcherOrder"?(a(),V(F,{key:0,content:mo,placement:"top","show-after":350},{default:o(()=>[I("span",Ju,y(l.label),1)]),_:2},1024)):(a(),V(F,{key:1,content:l.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"]))])]),default:o(({row:i,$index:r})=>[l.key==="pitcherOrder"?(a(),d(C,{key:0},[T(i)?(a(),d("span",Xu)):(a(),d("span",{key:1,class:"batting-order-cell",onClick:g=>zn(!0,r)},y(Tn(!0,r)),9,Qu))],64)):l.key==="player"?(a(),d(C,{key:1},[R(y(T(i)?"Totals":i.name),1)],64)):l.key==="number"?(a(),d(C,{key:2},[T(i)?(a(),d("span",Zu)):(a(),V(U,{key:1,modelValue:H(!0,r).number,"onUpdate:modelValue":g=>H(!0,r).number=g,placeholder:"背号",size:"small",class:"stat-input number-input"},null,8,["modelValue","onUpdate:modelValue"]))],64)):j("",!0)]),_:2},1032,["min-width","show-overflow-tooltip"])),64)),s(L,{"min-width":oe(Yt.minWidth),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:Yt.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(Yt.label),1)]),_:1},8,["content"])]),default:o(({row:l,$index:i})=>[T(l)?j("",!0):(a(),V(u,{key:0,modelValue:H(!0,i).position,"onUpdate:modelValue":r=>H(!0,i).position=r,placeholder:"位置",size:"small",clearable:"",filterable:"",class:"position-select"},{default:o(()=>[(a(!0),d(C,null,me(Xl.value,r=>(a(),V(c,{key:r,label:Me(r,it.value.has(r)),value:r},{default:o(()=>[I("span",{class:sl(it.value.has(r)?"recommended-position-option-text":"")},y(Me(r,it.value.has(r))),3)]),_:2},1032,["label","value"]))),128))]),_:1},8,["modelValue","onUpdate:modelValue"]))]),_:1},8,["min-width"]),(a(!0),d(C,null,me(Xa.value,l=>(a(),V(L,{key:"ap-"+l.key,"min-width":oe(B.value?l.minWidth:Math.max(60,l.minWidth-12)),align:"center"},{header:o(()=>[s(F,{content:"title"in l?l.title:l.label,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"])]),default:o(({row:i,$index:r})=>[l.key==="ip"?(a(),d(C,{key:0},[T(i)?(a(),d("span",$u,y(Fe(i.ip??0,2)),1)):(a(),V(f,{key:0,modelValue:H(!0,r).ip,"onUpdate:modelValue":g=>H(!0,r).ip=g,min:0,step:.1,precision:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchR"?(a(),d(C,{key:1},[T(i)?(a(),d("span",ed,y(i.pitchR??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchR,"onUpdate:modelValue":g=>{H(!0,r).pitchR=g,markPitcherRunManualByIndex(!0,r)},min:0,disabled:engineManaged.value&&m.status!=="final",controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","disabled","controls"]))],64)):l.key==="er"?(a(),d(C,{key:2},[T(i)?(a(),d("span",td,y(i.er??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).er,"onUpdate:modelValue":g=>{H(!0,r).er=g,markPitcherRunManualByIndex(!0,r)},min:0,disabled:engineManaged.value&&m.status!=="final",controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","disabled","controls"]))],64)):l.key==="pitchH"?(a(),d(C,{key:3},[T(i)?(a(),d("span",ld,y(i.pitchH??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchH,"onUpdate:modelValue":g=>H(!0,r).pitchH=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchBbHp"?(a(),d(C,{key:4},[T(i)?(a(),d("span",ad,y(i.pitchBbHp??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchBbHp,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchBbHp=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchSo"?(a(),d(C,{key:5},[T(i)?(a(),d("span",nd,y(i.pitchSo??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchSo,"onUpdate:modelValue":g=>H(!0,r).pitchSo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchHr"?(a(),d(C,{key:6},[T(i)?(a(),d("span",od,y(i.pitchHr??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchHr,"onUpdate:modelValue":g=>H(!0,r).pitchHr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchInsideParkHr"?(a(),d(C,{key:7},[T(i)?(a(),d("span",sd,y(i.pitchInsideParkHr??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchInsideParkHr,"onUpdate:modelValue":g=>H(!0,r).pitchInsideParkHr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitAb"?(a(),d(C,{key:8},[T(i)?(a(),d("span",id,y(i.pitAb??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitAb,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitAb=g,p.abManual=!0},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitE"?(a(),d(C,{key:9},[T(i)?(a(),d("span",rd,y(i.pitE??0),1)):(a(),V(f,{key:0,modelValue:Zl(!0,r).e,"onUpdate:modelValue":g=>Zl(!0,r).e=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="np"?(a(),d(C,{key:10},[T(i)?(a(),d("span",ud,y(i.np??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).np,"onUpdate:modelValue":g=>H(!0,r).np=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchPa"?(a(),d(C,{key:11},[T(i)?(a(),d("span",dd,y(i.pitchPa??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchPa,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchPa=g,p.pitchBf=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchBf"?(a(),d(C,{key:12},[T(i)?(a(),d("span",md,y(i.pitchBf??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchBf,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchBf=g,p.pitchPa=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchBb"?(a(),d(C,{key:13},[T(i)?(a(),d("span",pd,y(i.pitchBb??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchBb,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchBb=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchIbb"?(a(),d(C,{key:14},[T(i)?(a(),d("span",cd,y(i.pitchIbb??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchIbb,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchIbb=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchHbp"?(a(),d(C,{key:15},[T(i)?(a(),d("span",vd,y(i.pitchHbp??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchHbp,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchHbp=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="wp"?(a(),d(C,{key:16},[T(i)?(a(),d("span",hd,y(i.wp??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).wp,"onUpdate:modelValue":g=>H(!0,r).wp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="bk"?(a(),d(C,{key:17},[T(i)?(a(),d("span",fd,y(i.bk??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).bk,"onUpdate:modelValue":g=>H(!0,r).bk=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="go"?(a(),d(C,{key:18},[T(i)?(a(),d("span",bd,y(i.go??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).go,"onUpdate:modelValue":g=>H(!0,r).go=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="fo"?(a(),d(C,{key:19},[T(i)?(a(),d("span",yd,y(i.fo??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).fo,"onUpdate:modelValue":g=>H(!0,r).fo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="gs"?(a(),d(C,{key:20},[T(i)?(a(),d("span",gd,y(i.gs??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).gs,"onUpdate:modelValue":g=>H(!0,r).gs=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="w"?(a(),d(C,{key:21},[T(i)?(a(),d("span",kd,y(i.w??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).w,"onUpdate:modelValue":g=>H(!0,r).w=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="l"?(a(),d(C,{key:22},[T(i)?(a(),d("span",Vd,y(i.l??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).l,"onUpdate:modelValue":g=>H(!0,r).l=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sv"?(a(),d(C,{key:23},[T(i)?(a(),d("span",_d,y(i.sv??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).sv,"onUpdate:modelValue":g=>H(!0,r).sv=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="hld"?(a(),d(C,{key:24},[T(i)?(a(),d("span",wd,y(i.hld??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).hld,"onUpdate:modelValue":g=>H(!0,r).hld=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="svo"?(a(),d(C,{key:25},[T(i)?(a(),d("span",Id,y(i.svo??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).svo,"onUpdate:modelValue":g=>H(!0,r).svo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="cg"?(a(),d(C,{key:26},[T(i)?(a(),d("span",Sd,y(i.cg??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).cg,"onUpdate:modelValue":g=>H(!0,r).cg=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pg"?(a(),d(C,{key:27},[T(i)?(a(),d("span",Td,y(i.pg??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pg,"onUpdate:modelValue":g=>H(!0,r).pg=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="decision"?(a(),d(C,{key:50},[T(i)?j("",!0):(a(),V(u,{modelValue:decisionValue(H(!0,r)),"onUpdate:modelValue":g=>applyDecision(H(!0,r),g),size:"small",class:"stat-input",style:{width:"80px"}},{default:o(()=>[V(c,{label:"-",value:""}),V(c,{label:"W",value:"W"}),V(c,{label:"L",value:"L"}),V(c,{label:"SV",value:"SV"})]),_:1},8,["modelValue","onUpdate:modelValue"]))],64)):l.key==="pitchDoubles"?(a(),d(C,{key:51},[T(i)?(a(),d("span",Lr,y(i.pitchDoubles??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchDoubles,"onUpdate:modelValue":g=>H(!0,r).pitchDoubles=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchTriples"?(a(),d(C,{key:52},[T(i)?(a(),d("span",Lr,y(i.pitchTriples??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchTriples,"onUpdate:modelValue":g=>H(!0,r).pitchTriples=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchSh"?(a(),d(C,{key:53},[T(i)?(a(),d("span",Lr,y(i.pitchSh??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchSh,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchSh=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchSf"?(a(),d(C,{key:54},[T(i)?(a(),d("span",Lr,y(i.pitchSf??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchSf,"onUpdate:modelValue":g=>{const p=H(!0,r);p.pitchSf=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchIo"?(a(),d(C,{key:55},[T(i)?(a(),d("span",Lr,y(i.pitchIo??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pitchIo,"onUpdate:modelValue":g=>H(!0,r).pitchIo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pickoffAttempts"?(a(),d(C,{key:56},[T(i)?(a(),d("span",Lr,y(i.pickoffAttempts??0),1)):(a(),V(f,{key:0,modelValue:H(!0,r).pickoffAttempts,"onUpdate:modelValue":g=>H(!0,r).pickoffAttempts=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):j("",!0)]),_:2},1032,["min-width"]))),128)),s(L,{"min-width":oe(60),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"防御率（自责分×9÷投球局数）",placement:"top","show-after":350},{default:o(()=>[...e[131]||(e[131]=[I("span",null,"ERA",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",Cd,y((l.ip??0)>0?Fe((l.er??0)*9/(l.ip??1),2):"0"),1)):(a(),d("span",Bd,y(Bn(H(!0,i))),1))]),_:1},8,["min-width"])]),_:1},16,["data","row-key","row-class-name","class","current-row-key"])]),I("div",Hd,[I("h4",Ud,[I("span",Pd,y(ne.value[m.homeTeamId])+" 投手",1),I("span",Rd,[s(n,{type:"primary",link:"",size:"small",onClick:e[49]||(e[49]=l=>tl(!1,"pitcher"))},{default:o(()=>[...e[132]||(e[132]=[R("补录本队球员",-1)])]),_:1}),s(n,{type:"primary",link:"",size:"small",onClick:e[50]||(e[50]=l=>ol(!1,"pitcher"))},{default:o(()=>[...e[133]||(e[133]=[R("选择上场球员",-1)])]),_:1}),s(n,{type:"primary",link:"",size:"small",onClick:e[51]||(e[51]=l=>al(!1,"pitcher"))},{default:o(()=>[R(y(Ft.value?"完成球员排序":"球员排序"),1)]),_:1}),s(n,{type:"danger",link:"",size:"small",onClick:e[52]||(e[52]=l=>ll(!1,"pitcher"))},{default:o(()=>[R(y(Ul.value?`完成批量移除(${
      Lt.value.length
    }
    )`:"批量删除"),1)]),_:1}),s(n,{type:"primary",link:"",size:"small",title:"先点击原投手行，再点转记",onClick:()=>openPitcherTransfer(!1)},{default:o(()=>[R("转记",-1)]),_:1})]),I("span",Od,[s(A,{modelValue:B.value,"onUpdate:modelValue":e[53]||(e[53]=l=>B.value=l)},{default:o(()=>[...e[134]||(e[134]=[R("输入步进按钮",-1)])]),_:1},8,["modelValue"]),s(n,{type:"primary",link:"",size:"small",onClick:ql},{default:o(()=>[...e[135]||(e[135]=[R("设置列表的数据项",-1)])]),_:1})])]),s(w,Pt({ref_key:"homePitcherTableRef",ref:gt,"data-game-result-nav":"home-pitcher",data:is.value,"row-key":l=>T(l)?"totals-home-pitcher":Pe(l),"row-class-name":({row:l})=>T(l)?"row-totals":"",size:"small"},Y(ie),{"max-height":"240",class:["compact-table",{"no-step-controls":!B.value}],"highlight-current-row":"","current-row-key":zl.value,onCurrentChange:e[54]||(e[54]=l=>Qt("home-pitcher",l)),onRowClick:e[55]||(e[55]=(l,i,r)=>Zt("home-pitcher",l,r)),onSelectionChange:e[56]||(e[56]=l=>Lt.value=l.filter(i=>!i._totals)),onKeydownCapture:$t}),{default:o(()=>[Ul.value?(a(),V(L,{key:0,type:"selection",width:Jt.value,align:"center",fixed:"left","class-name":"col-no-drag",selectable:l=>!T(l)},null,8,["width","selectable"])):j("",!0),Ft.value?(a(),V(L,{key:1,label:"",width:Xt.value,align:"center",fixed:"left","class-name":"col-drag col-no-drag"},{default:o(({row:l})=>[T(l)?j("",!0):(a(),V(se,{key:0,class:"drag-handle"},{default:o(()=>[s(Y(ut))]),_:1}))]),_:1},8,["width"])):j("",!0),(a(),d(C,null,me(Ja,l=>s(L,{key:"hpf-"+l.key,fixed:"left","min-width":oe(l.minWidth),align:"center","show-overflow-tooltip":l.key==="player","class-name":"col-no-drag"},{header:o(()=>[I("span",Ed,[l.key==="pitcherOrder"?(a(),V(F,{key:0,content:mo,placement:"top","show-after":350},{default:o(()=>[I("span",Nd,y(l.label),1)]),_:2},1024)):(a(),V(F,{key:1,content:l.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"]))])]),default:o(({row:i,$index:r})=>[l.key==="pitcherOrder"?(a(),d(C,{key:0},[T(i)?(a(),d("span",zd)):(a(),d("span",{key:1,class:"batting-order-cell",onClick:g=>zn(!1,r)},y(Tn(!1,r)),9,Ld))],64)):l.key==="player"?(a(),d(C,{key:1},[R(y(T(i)?"Totals":i.name),1)],64)):l.key==="number"?(a(),d(C,{key:2},[T(i)?(a(),d("span",Ad)):(a(),V(U,{key:1,modelValue:H(!1,r).number,"onUpdate:modelValue":g=>H(!1,r).number=g,placeholder:"背号",size:"small",class:"stat-input number-input"},null,8,["modelValue","onUpdate:modelValue"]))],64)):j("",!0)]),_:2},1032,["min-width","show-overflow-tooltip"])),64)),s(L,{"min-width":oe(Yt.minWidth),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:Yt.title,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(Yt.label),1)]),_:1},8,["content"])]),default:o(({row:l,$index:i})=>[T(l)?j("",!0):(a(),V(u,{key:0,modelValue:H(!1,i).position,"onUpdate:modelValue":r=>H(!1,i).position=r,placeholder:"位置",size:"small",clearable:"",filterable:"",class:"position-select"},{default:o(()=>[(a(!0),d(C,null,me(Ql.value,r=>(a(),V(c,{key:r,label:Me(r,rt.value.has(r)),value:r},{default:o(()=>[I("span",{class:sl(rt.value.has(r)?"recommended-position-option-text":"")},y(Me(r,rt.value.has(r))),3)]),_:2},1032,["label","value"]))),128))]),_:1},8,["modelValue","onUpdate:modelValue"]))]),_:1},8,["min-width"]),(a(!0),d(C,null,me(Xa.value,l=>(a(),V(L,{key:"hp-"+l.key,"min-width":oe(B.value?l.minWidth:Math.max(60,l.minWidth-12)),align:"center"},{header:o(()=>[s(F,{content:"title"in l?l.title:l.label,placement:"top","show-after":350},{default:o(()=>[I("span",null,y(l.label),1)]),_:2},1032,["content"])]),default:o(({row:i,$index:r})=>[l.key==="ip"?(a(),d(C,{key:0},[T(i)?(a(),d("span",Md,y(Fe(i.ip??0,2)),1)):(a(),V(f,{key:0,modelValue:H(!1,r).ip,"onUpdate:modelValue":g=>H(!1,r).ip=g,min:0,step:.1,precision:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchR"?(a(),d(C,{key:1},[T(i)?(a(),d("span",Dd,y(i.pitchR??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchR,"onUpdate:modelValue":g=>{H(!1,r).pitchR=g,markPitcherRunManualByIndex(!1,r)},min:0,disabled:engineManaged.value&&m.status!=="final",controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","disabled","controls"]))],64)):l.key==="er"?(a(),d(C,{key:2},[T(i)?(a(),d("span",Gd,y(i.er??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).er,"onUpdate:modelValue":g=>{H(!1,r).er=g,markPitcherRunManualByIndex(!1,r)},min:0,disabled:engineManaged.value&&m.status!=="final",controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","disabled","controls"]))],64)):l.key==="pitchH"?(a(),d(C,{key:3},[T(i)?(a(),d("span",Wd,y(i.pitchH??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchH,"onUpdate:modelValue":g=>H(!1,r).pitchH=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchBbHp"?(a(),d(C,{key:4},[T(i)?(a(),d("span",Fd,y(i.pitchBbHp??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchBbHp,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchBbHp=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchSo"?(a(),d(C,{key:5},[T(i)?(a(),d("span",Kd,y(i.pitchSo??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchSo,"onUpdate:modelValue":g=>H(!1,r).pitchSo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchHr"?(a(),d(C,{key:6},[T(i)?(a(),d("span",xd,y(i.pitchHr??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchHr,"onUpdate:modelValue":g=>H(!1,r).pitchHr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchInsideParkHr"?(a(),d(C,{key:7},[T(i)?(a(),d("span",jd,y(i.pitchInsideParkHr??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchInsideParkHr,"onUpdate:modelValue":g=>H(!1,r).pitchInsideParkHr=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitAb"?(a(),d(C,{key:8},[T(i)?(a(),d("span",qd,y(i.pitAb??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitAb,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitAb=g,p.abManual=!0},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitE"?(a(),d(C,{key:9},[T(i)?(a(),d("span",Yd,y(i.pitE??0),1)):(a(),V(f,{key:0,modelValue:Zl(!1,r).e,"onUpdate:modelValue":g=>Zl(!1,r).e=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="np"?(a(),d(C,{key:10},[T(i)?(a(),d("span",Jd,y(i.np??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).np,"onUpdate:modelValue":g=>H(!1,r).np=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchPa"?(a(),d(C,{key:11},[T(i)?(a(),d("span",Xd,y(i.pitchPa??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchPa,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchPa=g,p.pitchBf=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchBf"?(a(),d(C,{key:12},[T(i)?(a(),d("span",Qd,y(i.pitchBf??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchBf,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchBf=g,p.pitchPa=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchBb"?(a(),d(C,{key:13},[T(i)?(a(),d("span",Zd,y(i.pitchBb??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchBb,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchBb=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchIbb"?(a(),d(C,{key:14},[T(i)?(a(),d("span",$d,y(i.pitchIbb??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchIbb,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchIbb=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchHbp"?(a(),d(C,{key:15},[T(i)?(a(),d("span",em,y(i.pitchHbp??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchHbp,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchHbp=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="wp"?(a(),d(C,{key:16},[T(i)?(a(),d("span",tm,y(i.wp??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).wp,"onUpdate:modelValue":g=>H(!1,r).wp=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="bk"?(a(),d(C,{key:17},[T(i)?(a(),d("span",lm,y(i.bk??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).bk,"onUpdate:modelValue":g=>H(!1,r).bk=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="go"?(a(),d(C,{key:18},[T(i)?(a(),d("span",am,y(i.go??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).go,"onUpdate:modelValue":g=>H(!1,r).go=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="fo"?(a(),d(C,{key:19},[T(i)?(a(),d("span",nm,y(i.fo??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).fo,"onUpdate:modelValue":g=>H(!1,r).fo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="gs"?(a(),d(C,{key:20},[T(i)?(a(),d("span",om,y(i.gs??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).gs,"onUpdate:modelValue":g=>H(!1,r).gs=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="w"?(a(),d(C,{key:21},[T(i)?(a(),d("span",sm,y(i.w??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).w,"onUpdate:modelValue":g=>H(!1,r).w=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="l"?(a(),d(C,{key:22},[T(i)?(a(),d("span",im,y(i.l??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).l,"onUpdate:modelValue":g=>H(!1,r).l=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="sv"?(a(),d(C,{key:23},[T(i)?(a(),d("span",rm,y(i.sv??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).sv,"onUpdate:modelValue":g=>H(!1,r).sv=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="hld"?(a(),d(C,{key:24},[T(i)?(a(),d("span",um,y(i.hld??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).hld,"onUpdate:modelValue":g=>H(!1,r).hld=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="svo"?(a(),d(C,{key:25},[T(i)?(a(),d("span",dm,y(i.svo??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).svo,"onUpdate:modelValue":g=>H(!1,r).svo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="cg"?(a(),d(C,{key:26},[T(i)?(a(),d("span",mm,y(i.cg??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).cg,"onUpdate:modelValue":g=>H(!1,r).cg=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pg"?(a(),d(C,{key:27},[T(i)?(a(),d("span",pm,y(i.pg??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pg,"onUpdate:modelValue":g=>H(!1,r).pg=g,min:0,max:1,controls:B.value,"controls-position":"right",size:"small",class:"stat-input",placeholder:"0/1"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="decision"?(a(),d(C,{key:50},[T(i)?j("",!0):(a(),V(u,{modelValue:decisionValue(H(!1,r)),"onUpdate:modelValue":g=>applyDecision(H(!1,r),g),size:"small",class:"stat-input",style:{width:"80px"}},{default:o(()=>[V(c,{label:"-",value:""}),V(c,{label:"W",value:"W"}),V(c,{label:"L",value:"L"}),V(c,{label:"SV",value:"SV"})]),_:1},8,["modelValue","onUpdate:modelValue"]))],64)):l.key==="pitchDoubles"?(a(),d(C,{key:51},[T(i)?(a(),d("span",Lr,y(i.pitchDoubles??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchDoubles,"onUpdate:modelValue":g=>H(!1,r).pitchDoubles=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchTriples"?(a(),d(C,{key:52},[T(i)?(a(),d("span",Lr,y(i.pitchTriples??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchTriples,"onUpdate:modelValue":g=>H(!1,r).pitchTriples=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchSh"?(a(),d(C,{key:53},[T(i)?(a(),d("span",Lr,y(i.pitchSh??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchSh,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchSh=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchSf"?(a(),d(C,{key:54},[T(i)?(a(),d("span",Lr,y(i.pitchSf??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchSf,"onUpdate:modelValue":g=>{const p=H(!1,r);p.pitchSf=g,syncPitchAb(p)},min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):l.key==="pitchIo"?(a(),d(C,{key:55},[T(i)?(a(),d("span",Lr,y(i.pitchIo??0),1)):(a(),V(f,{key:0,modelValue:H(!1,r).pitchIo,"onUpdate:modelValue":g=>H(!1,r).pitchIo=g,min:0,controls:B.value,"controls-position":"right",size:"small",class:"stat-input"},null,8,["modelValue","onUpdate:modelValue","controls"]))],64)):j("",!0)]),_:2},1032,["min-width"]))),128)),s(L,{"min-width":oe(60),align:"center","class-name":"col-no-drag"},{header:o(()=>[s(F,{content:"防御率（自责分×9÷投球局数）",placement:"top","show-after":350},{default:o(()=>[...e[136]||(e[136]=[I("span",null,"ERA",-1)])]),_:1})]),default:o(({row:l,$index:i})=>[T(l)?(a(),d("span",cm,y((l.ip??0)>0?Fe((l.er??0)*9/(l.ip??1),2):"0"),1)):(a(),d("span",vm,y(Bn(H(!1,i))),1))]),_:1},8,["min-width"])]),_:1},16,["data","row-key","row-class-name","class","current-row-key"])])])]),_:1}),s(h,{label:"守备数据",name:"fielding"},{default:o(()=>[I("div",{style:{padding:"12px 0"}},[s(GameFieldingTable,{rows:fieldingRowsAway.value,title:(ne.value[m.awayTeamId]||"")+" 守备","stats-for":fieldingStatsAway,"position-rows-for":positionRowsFor,"position-options-for":positionOptionsFor,editable:m.status==="final",onAddPosition:addFieldingPosition,onRemovePosition:removeFieldingPosition,onPositionsChanged:markFieldingPositionsChanged},null,8,["rows","title","editable"]),s(GameFieldingTable,{rows:fieldingRowsHome.value,title:(ne.value[m.homeTeamId]||"")+" 守备","stats-for":fieldingStatsHome,"position-rows-for":positionRowsFor,"position-options-for":positionOptionsFor,editable:m.status==="final",onAddPosition:addFieldingPosition,onRemovePosition:removeFieldingPosition,onPositionsChanged:markFieldingPositionsChanged},null,8,["rows","title","editable"])])]),_:1}),s(h,{label:gText('liveGame.revision.tabErReview'),name:"erReview",lazy:""},{default:o(()=>[s(GameEarnedRunReviewPanel,{"game-id":pe.value,"game-status":m.status,onChanged:markReviewChanged},null,8,["game-id","game-status"])]),_:1}),s(h,{label:gText('liveGame.revision.tabFieldingAdjust'),name:"fieldingAdjustment",lazy:""},{default:o(()=>[s(LiveGameFieldingAdjustmentPanel,{visible:!0,"game-id":pe.value,"game-status":m.status,"remote-candidates":!0,onChanged:markReviewChanged},null,8,["game-id","game-status"])]),_:1}),s(h,{label:gText('liveGame.revision.tabAudit'),name:"revisionAudit",lazy:""},{default:o(()=>[s(GameRevisionAuditPanel,{"game-id":pe.value,"game-status":m.status,"refresh-key":reviewVersion.value},null,8,["game-id","game-status","refresh-key"])]),_:1}),s(h,{label:gText('liveGame.revision.tabStatBase'),name:"statBase",lazy:""},{default:o(()=>[s(GameStatBaseDiffPanel,{"game-id":pe.value,"game-status":m.status,"refresh-key":reviewVersion.value},null,8,["game-id","game-status","refresh-key"])]),_:1}),s(h,{label:gText('liveGame.revision.tabLedger'),name:"adjustmentLedger",lazy:""},{default:o(()=>[s(GameAdjustmentLedgerPanel,{"game-id":pe.value,"game-status":m.status,"refresh-key":reviewVersion.value},null,8,["game-id","game-status","refresh-key"])]),_:1}),s(h,{label:gText('liveGame.revision.tabIdentity'),name:"identityTransfer",lazy:""},{default:o(()=>[s(GameIdentityTransferPanel,{"game-id":pe.value,"game-status":m.status,"refresh-key":reviewVersion.value,onChanged:markReviewChanged},null,8,["game-id","game-status","refresh-key"])]),_:1})]),_:1},8,["modelValue"])],64)):j("",!0)])]),_:1})):(a(),V(nr,{key:0,list:pt.value,loading:rl.value,"event-name":re.value,"team-map":ne.value,"event-id":Q.value,onImportFileChange:Ss,onGoToLive:ys,onGoToNew:bs,onCollage:_s,onView:e[1]||(e[1]=l=>Y(ve).push({name:"AdminGameDetail",params:{eventId:String(Q.value),gameId:l.id}})),onEdit:ws,onExport:Hs,onDelete:Ls,onReturn:Qv,onResumeLive:gs,onResumeLineup:Eq,onViewLiveRecord:ks,onQuickRecord:goQuickRecord},null,8,["list","loading","event-name","team-map","event-id"])),s(ye,{modelValue:Ct.value,"onUpdate:modelValue":e[80]||(e[80]=l=>Ct.value=l),title:"列表数据项设置",size:Qa.value,direction:"rtl",class:"column-visibility-drawer-wrapper","close-on-click-modal":Y(we)},{footer:o(()=>[I("div",Om,[s(n,{onClick:Go},{default:o(()=>[...e[160]||(e[160]=[R("恢复默认",-1)])]),_:1}),I("div",Em,[s(n,{onClick:e[79]||(e[79]=l=>Ct.value=!1)},{default:o(()=>[...e[161]||(e[161]=[R("取消",-1)])]),_:1}),s(n,{type:"primary",loading:Y(Ka),disabled:Y(Ka),onClick:Do},{default:o(()=>[...e[162]||(e[162]=[R("保存",-1)])]),_:1},8,["loading","disabled"])])])]),default:o(()=>[I("div",Tm,[e[159]||(e[159]=I("p",{class:"column-visibility-draft-hint"},"在下方调整列顺序或勾选显示项后，需点击右下角「保存」才会应用到主表并写入本地。",-1)),s(E,{modelValue:xl.value,"onUpdate:modelValue":e[78]||(e[78]=l=>xl.value=l),class:"column-visibility-drawer-tabs"},{default:o(()=>[s(h,{label:"打者列表",name:"batter",lazy:""},{default:o(()=>[I("div",Cm,[I("div",Bm,[s(ue,null,{default:o(()=>[s(n,{size:"small",onClick:e[74]||(e[74]=l=>en(!0))},{default:o(()=>[...e[153]||(e[153]=[R("全选",-1)])]),_:1}),s(n,{size:"small",onClick:e[75]||(e[75]=l=>en(!1))},{default:o(()=>[...e[154]||(e[154]=[R("全不选",-1)])]),_:1}),s(n,{size:"small",onClick:zo},{default:o(()=>[...e[155]||(e[155]=[R("反选",-1)])]),_:1})]),_:1})]),I("div",{ref_key:"batterVisibilityListRef",ref:Za,class:"visibility-checkboxes"},[(a(!0),d(C,null,me(Ro.value,l=>(a(),d("div",{key:"b-"+l.key,class:"visibility-item","data-key":l.key},[s(se,{class:"visibility-drag-handle"},{default:o(()=>[s(Y(ut))]),_:1}),s(A,{"model-value":Eo(l.key),"onUpdate:modelValue":i=>No(l.key,i)},{default:o(()=>[I("span",null,y(l.label)+"（"+y(l.title)+"）",1)]),_:2},1032,["model-value","onUpdate:modelValue"])],8,Hm))),128))],512)])]),_:1}),s(h,{label:"投手列表",name:"pitcher",lazy:""},{default:o(()=>[I("div",Um,[I("div",Pm,[s(ue,null,{default:o(()=>[s(n,{size:"small",onClick:e[76]||(e[76]=l=>tn(!0))},{default:o(()=>[...e[156]||(e[156]=[R("全选",-1)])]),_:1}),s(n,{size:"small",onClick:e[77]||(e[77]=l=>tn(!1))},{default:o(()=>[...e[157]||(e[157]=[R("全不选",-1)])]),_:1}),s(n,{size:"small",onClick:Mo},{default:o(()=>[...e[158]||(e[158]=[R("反选",-1)])]),_:1})]),_:1})]),I("div",{ref_key:"pitcherVisibilityListRef",ref:$a,class:"visibility-checkboxes"},[(a(!0),d(C,null,me(Oo.value,l=>(a(),d("div",{key:"p-"+l.key,class:"visibility-item","data-key":l.key},[s(se,{class:"visibility-drag-handle"},{default:o(()=>[s(Y(ut))]),_:1}),s(A,{"model-value":Lo(l.key),"onUpdate:modelValue":i=>Ao(l.key,i)},{default:o(()=>[I("span",null,y(l.label)+"（"+y(l.title)+"）",1)]),_:2},1032,["model-value","onUpdate:modelValue"])],8,Rm))),128))],512)])]),_:1})]),_:1},8,["modelValue"])])]),_:1},8,["modelValue","size","close-on-click-modal"]),s(Yi,{modelValue:Ae.value,"onUpdate:modelValue":e[81]||(e[81]=l=>Ae.value=l),"unmatched-items":Ze.value,"resolution-map":We.value,"home-roster":ct.value,"away-roster":vt.value,"home-team-name":ne.value[ht.value??0],"away-team-name":ne.value[ul.value??0],"creating-key":Sl.value,"import-data":Ot.value,onResolve:Ts,onCreatePlayer:Cs,onConfirm:Bs,onCancel:Gn},null,8,["modelValue","unmatched-items","resolution-map","home-roster","away-roster","home-team-name","away-team-name","creating-key","import-data"]),s(de,{modelValue:dl.value,"onUpdate:modelValue":e[84]||(e[84]=l=>dl.value=l),title:"应用阵容模板",width:"440px","destroy-on-close":"","append-to-body":"","close-on-click-modal":Y(we)},{footer:o(()=>[s(n,{onClick:e[83]||(e[83]=l=>dl.value=!1)},{default:o(()=>[...e[163]||(e[163]=[R("取消",-1)])]),_:1}),s(n,{type:"primary",disabled:!ml.value,onClick:Rs},{default:o(()=>[...e[164]||(e[164]=[R("应用",-1)])]),_:1},8,["disabled"])]),default:o(()=>[I("p",Nm," 将模板中的打序、守备位置、背号、打击习惯写入当前"+y(ga.value?"客队":"主队")+"打者表（已占 1–"+y(q.value)+" 打序的会清空后再写入）。球员不在名册中时会跳过。若模板阵容人数与本场比赛模式不符，请先在阵容模板管理中调整。 ",1),s(u,{modelValue:ml.value,"onUpdate:modelValue":e[82]||(e[82]=l=>ml.value=l),placeholder:"选择模板",filterable:"",style:{width:"100%"}},{default:o(()=>[(a(!0),d(C,null,me(ka.value,l=>(a(),V(c,{key:l.id,label:l.description?`${
      l.name
    }
    `:l.name,value:l.id},null,8,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1},8,["modelValue","close-on-click-modal"]),s(de,{modelValue:wt.value,"onUpdate:modelValue":e[90]||(e[90]=l=>wt.value=l),title:`选择上场球员 · ${
      wo.value
    }
     · ${
      Va.value
    }
    `,width:"720px",class:"pick-roster-dialog","close-on-click-modal":Y(we),"destroy-on-close":""},{footer:o(()=>[s(n,{onClick:e[89]||(e[89]=l=>wt.value=!1)},{default:o(()=>[...e[168]||(e[168]=[R("取消",-1)])]),_:1}),s(n,{type:"primary",onClick:Es},{default:o(()=>[...e[169]||(e[169]=[R("确定添加",-1)])]),_:1})]),default:o(()=>[I("p",zm," 勾选球员后将加入「"+y(Va.value)+"」；打序/登板序请在主表内调整。筛选支持空格分词（姓名/背号混输、任一命中），命中项置顶并自动勾选。全选、全不选、反选仅作用于当前表格中显示的球员（受位置与关键词筛选限制）。 ",1),I("div",Lm,[s(U,{modelValue:jt.value,"onUpdate:modelValue":e[85]||(e[85]=l=>jt.value=l),clearable:"",placeholder:"筛选：姓名或背号，空格分隔",class:"pick-roster-filter-input"},null,8,["modelValue"]),s(u,{modelValue:It.value,"onUpdate:modelValue":e[86]||(e[86]=l=>It.value=l),placeholder:"位置筛选",clearable:"",multiple:"","collapse-tags":"","collapse-tags-tooltip":"",style:{width:"180px"}},{default:o(()=>[(a(!0),d(C,null,me(xo.value,l=>(a(),V(c,{key:l,label:Me(l,Ca.value.has(l)),value:l},{default:o(()=>[I("span",{class:sl(Ca.value.has(l)?"recommended-position-option-text":"")},y(Me(l,Ca.value.has(l))),3)]),_:2},1032,["label","value"]))),128))]),_:1},8,["modelValue"]),s(ue,null,{default:o(()=>[s(n,{onClick:e[87]||(e[87]=l=>Fn(!0))},{default:o(()=>[...e[165]||(e[165]=[R("全选",-1)])]),_:1}),s(n,{onClick:e[88]||(e[88]=l=>Fn(!1))},{default:o(()=>[...e[166]||(e[166]=[R("全不选",-1)])]),_:1}),s(n,{onClick:Co},{default:o(()=>[...e[167]||(e[167]=[R("反选",-1)])]),_:1})]),_:1})]),Io.value||So.value?(a(),d("p",Am,"筛选时按关键词顺序置顶并自动勾选。")):j("",!0),s(w,{data:Ia.value,"row-class-name":To,size:"small",border:"","max-height":"420","row-key":"_key","empty-text":"暂无球员"},{default:o(()=>[s(L,{resizable:!0,label:"添加",width:"56",align:"center"},{default:o(({row:l})=>[s(A,{"model-value":l.selected,onChange:i=>Bo(l,!!i)},null,8,["model-value","onChange"])]),_:1}),s(L,{resizable:!0,label:"球员","min-width":"300",align:"left","show-overflow-tooltip":""},{default:o(({row:l})=>[I("span",null,y(l.player.name),1),I("span",Mm," #"+y(Y(Re)(l.player.number)||"-")+" · "+y(l.player.positions?.[0]??l.player.position??"-"),1)]),_:1})]),_:1},8,["data"])]),_:1},8,["modelValue","title","close-on-click-modal"]),s(de,{modelValue:wl.value,"onUpdate:modelValue":e[98]||(e[98]=l=>wl.value=l),title:"补录本队球员",width:"400","close-on-click-modal":Y(we)},{footer:o(()=>[s(n,{onClick:e[97]||(e[97]=l=>wl.value=!1)},{default:o(()=>[...e[171]||(e[171]=[R("取消",-1)])]),_:1}),s(n,{type:"primary",disabled:!et.value,onClick:ds},{default:o(()=>[...e[172]||(e[172]=[R("添加",-1)])]),_:1},8,["disabled"]),s(n,{type:"primary",disabled:!et.value,onClick:ms},{default:o(()=>[...e[173]||(e[173]=[R("添加并关闭",-1)])]),_:1},8,["disabled"])]),default:o(()=>[e[174]||(e[174]=I("p",{class:"supplement-hint"},"可添加替补、备战席等，同一球员可多次补录，数据默认为 0，位置可调。",-1)),s(N,{"label-width":"80px"},{default:o(()=>[s(p,{label:"球员"},{default:o(()=>[s(u,{ref_key:"supplementPlayerSelectRef",ref:ua,modelValue:et.value,"onUpdate:modelValue":e[91]||(e[91]=l=>et.value=l),placeholder:"请选择",style:{width:"100%"},filterable:"","filter-method":us,onChange:En},{default:o(()=>[(a(!0),d(C,null,me(ea.value,l=>(a(),V(c,{key:l.id,label:`${
      l.name
    }
     #${
      Y(Re)(l.number)||"-"
    }
    `,value:l.id},null,8,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1}),s(p,{label:"背号"},{default:o(()=>[s(U,{modelValue:xe.value,"onUpdate:modelValue":e[92]||(e[92]=l=>xe.value=l),placeholder:"本场背号",clearable:"",style:{width:"100%"}},null,8,["modelValue"])]),_:1}),s(p,{label:"位置"},{default:o(()=>[s(u,{modelValue:Ye.value,"onUpdate:modelValue":e[93]||(e[93]=l=>Ye.value=l),placeholder:"可选",clearable:"",filterable:"",style:{width:"100%"}},{default:o(()=>[(a(!0),d(C,null,me(jo.value,l=>(a(),V(c,{key:l,label:Me(l,Ba.value.has(l)),value:l},{default:o(()=>[I("span",{class:sl(Ba.value.has(l)?"recommended-position-option-text":"")},y(Me(l,Ba.value.has(l))),3)]),_:2},1032,["label","value"]))),128))]),_:1},8,["modelValue"])]),_:1}),el.value!=="pitcher"?(a(),V(p,{key:0,label:"打击手"},{default:o(()=>[s(u,{modelValue:$e.value,"onUpdate:modelValue":e[94]||(e[94]=l=>$e.value=l),placeholder:"可选",clearable:"",style:{width:"100%"}},{default:o(()=>[(a(),d(C,null,me(["L","R","B"],l=>s(c,{key:l,label:Y(ao)(l),value:l},null,8,["label","value"])),64))]),_:1},8,["modelValue"])]),_:1})):j("",!0),el.value==="pitcher"?(a(),V(p,{key:1,label:"投球手"},{default:o(()=>[s(u,{modelValue:_t.value,"onUpdate:modelValue":e[95]||(e[95]=l=>_t.value=l),placeholder:"可选",clearable:"",style:{width:"100%"}},{default:o(()=>[(a(),d(C,null,me(["L","R","B"],l=>s(c,{key:l,label:Y(ao)(l),value:l},null,8,["label","value"])),64))]),_:1},8,["modelValue"])]),_:1})):j("",!0),el.value!=="catcher"?(a(),V(p,{key:2},{default:o(()=>[s(A,{modelValue:da.value,"onUpdate:modelValue":e[96]||(e[96]=l=>da.value=l)},{default:o(()=>[...e[170]||(e[170]=[R("自动编序（添加时自动分配打序/登板序）",-1)])]),_:1},8,["modelValue"])]),_:1})):j("",!0)]),_:1})]),_:1},8,["modelValue","close-on-click-modal"])])}}}),up=ia(Dm,[["__scopeId","data-v-91f236df"]]);

export default up;
