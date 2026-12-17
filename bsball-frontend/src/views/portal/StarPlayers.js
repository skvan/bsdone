// StarPlayers —— 行为保真移植自编译产物 StarPlayers-Bkhl1oj3（recon-gen-b3.mjs 生成，勿手改）
// 别名身份经 recon-probe2.mjs 运行时探针实证；body 为编译产物正文原样
import { ElRadioGroup as me, ElRadioButton as we, ElTableColumn as ye, ElSkeleton as _e, ElMessage as he, ElTable as ge, ElTabs as be, ElOption as fe, ElTabPane as ke, ElSelect as Ae, ElSkeletonItem as Se } from 'element-plus';
import { nextTick as ve, createElementBlock as c, defineComponent as ce, createTextVNode as P, computed as R, toDisplayString as w, createElementVNode as p, unref as i, createBlock as K, ref as y, createVNode as l, openBlock as m, withCtx as v, Fragment as S, resolveComponent as xe, watch as z, onMounted as Pe, renderList as E, createCommentVNode as Ee } from 'vue';
import { useI18n as Te } from 'vue-i18n';
import { useRouter as Be, useRoute as Ie } from 'vue-router';
import { resolveAssetUrl as Me } from '../../api/request';
import { exportSfc as Le } from '../../utils/exportSfc';
import { statsApi as Ne } from '../../api/business';
import { playerApi as Ve } from '../../api/business';
import { eventApi as Fe } from '../../api/business';
import { useTenantRouter as qe } from '../../composables/useTenantRouter';
import { DEFAULT_AVATAR_SVG_PATH as Ge } from '../../utils/placeholderAssets';
import { parseYearList as Re } from '../../utils/portalYearQuery';
import '../../styles/legacy/star-players.css';
// #751 P2 region：门户外壳大区筛选（勿手改文件的登记性偏离）
import PortalRegionBar from '../../components/portal/PortalRegionBar.vue';
import { usePortalRegion as Ur } from '../../composables/usePortalRegion';
var Ce={
  class:"star-players-page"
}
,Oe={
  key:0,class:"leaders-view"
}
,De={
  class:"filters"
}
,Ue={
  key:0,class:"cards-wrap cards-wrap--skeleton"
}
,$e={
  class:"metric-card__head metric-card__head--sk"
}
,Ye={
  class:"metric-card__body metric-card__body--sk"
}
,je={
  class:"champion-panel champion-panel--sk"
}
,Ke={
  class:"ranking-panel ranking-panel--sk"
}
,ze={
  key:1,class:"cards-wrap"
}
,He={
  class:"metric-card__head"
}
,Qe={
  class:"metric-card__desc"
}
,We={
  key:0,class:"metric-card__body"
}
,Je={
  class:"champion-panel"
}
,Xe=["src","alt"],Ze={
  class:"champion-team"
}
,ea={
  class:"champion-value"
}
,aa={
  class:"champion-label"
}
,ta={
  class:"ranking-panel"
}
,la={
  class:"team-name"
}
,ra={
  key:1,class:"awards-view"
}
,na={
  class:"awards-toolbar"
}
,sa=10,oa=10,ia=ce({
  __name:"StarPlayers",setup(ua){
    const L=y("leaders"),N=y("batting"),V=y(2026),F=y(!1),_=y([]),g=y([]),f=y("BASEBALL"),T=y([]),B=y(new Map),C=Ge,{
      t:o,te:H
    }
    =Te(),Q=new Set(["era","w","sv","hld","so"]);
    function W(e){
      return Q.has(e.key)?"pitching":"batting"
    }
    function J(e){
      const t=`starPlayers.metrics.${e.key}`;
      return H(t)?o(t):e.title
    }
    function X(e){
      return o(`starPlayers.metricGroup.${W(e)}`)
    }
    const AWARD_KEY_BY_CN={
      '安打王':'hits','打击王':'avg','打点王':'rbi','盗垒王':'sb','全垒打王':'hr',
      '胜投王':'w','夺三振王':'so','防御率王':'era','最佳救援投手':'reliever','最佳中继投手':'holder',
      '投手':'p','捕手':'c','一垒手':'1b','二垒手':'2b','三垒手':'3b','游击手':'ss','外野手':'of','指定打击':'dh',
      '年度MVP':'mvp','最佳进步奖':'improved','年度新人奖':'rookie','年度最佳总教练':'manager','东山再起奖':'comeback'
    };
    function awardText(row){
      const key=AWARD_KEY_BY_CN[row.award]||row.award;
      const i18nKey=`starPlayers.award.${key}`;
      return H(i18nKey)?o(i18nKey):row.award;
    }
    function winnerText(row){
      return row.winner==='待公布'?o('starPlayers.awards.pending'):row.winner;
    }
    const{
      portalPath:O
    }
    =qe(),d=Ie(),Z=Be(),q=y(!1);
    // #751 P2 region：URL 优先同步（大区/省份由 portalRegion store 持有；query 变更由下方 watcher 善后）
    const{
      regionQuery:Rq,syncFromRoute:Rs
    }
    =Ur();
    Rs();
    const ee=[2026,2025,2024,2023],ae={
      2026:{
        batting:[{
          award:"安打王",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"打击王",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"打点王",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"盗垒王",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"全垒打王",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ],pitching:[{
          award:"胜投王",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ,{
          award:"夺三振王",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ,{
          award:"防御率王",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ,{
          award:"最佳救援投手",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ,{
          award:"最佳中继投手",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ],goldGlove:[{
          award:"投手",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ,{
          award:"捕手",winner:"待公布",team:"-",position:"C",value:"-"
        }
        ,{
          award:"一垒手",winner:"待公布",team:"-",position:"1B",value:"-"
        }
        ,{
          award:"二垒手",winner:"待公布",team:"-",position:"2B",value:"-"
        }
        ,{
          award:"三垒手",winner:"待公布",team:"-",position:"3B",value:"-"
        }
        ,{
          award:"游击手",winner:"待公布",team:"-",position:"SS",value:"-"
        }
        ,{
          award:"外野手",winner:"待公布",team:"-",position:"OF",value:"-"
        }
        ,{
          award:"外野手",winner:"待公布",team:"-",position:"OF",value:"-"
        }
        ,{
          award:"外野手",winner:"待公布",team:"-",position:"OF",value:"-"
        }
        ],bestTen:[{
          award:"投手",winner:"待公布",team:"-",position:"P",value:"-"
        }
        ,{
          award:"捕手",winner:"待公布",team:"-",position:"C",value:"-"
        }
        ,{
          award:"一垒手",winner:"待公布",team:"-",position:"1B",value:"-"
        }
        ,{
          award:"二垒手",winner:"待公布",team:"-",position:"2B",value:"-"
        }
        ,{
          award:"三垒手",winner:"待公布",team:"-",position:"3B",value:"-"
        }
        ,{
          award:"游击手",winner:"待公布",team:"-",position:"SS",value:"-"
        }
        ,{
          award:"外野手",winner:"待公布",team:"-",position:"OF",value:"-"
        }
        ,{
          award:"外野手",winner:"待公布",team:"-",position:"OF",value:"-"
        }
        ,{
          award:"外野手",winner:"待公布",team:"-",position:"OF",value:"-"
        }
        ,{
          award:"指定打击",winner:"待公布",team:"-",position:"DH",value:"-"
        }
        ],others:[{
          award:"年度MVP",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"最佳进步奖",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"年度新人奖",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"年度最佳总教练",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ,{
          award:"东山再起奖",winner:"待公布",team:"-",position:"-",value:"-"
        }
        ]
      }
      ,2025:{
        batting:[],pitching:[],goldGlove:[],bestTen:[],others:[]
      }
      ,2024:{
        batting:[],pitching:[],goldGlove:[],bestTen:[],others:[]
      }
      ,2023:{
        batting:[],pitching:[],goldGlove:[],bestTen:[],others:[]
      }
      
    }
    ,te=R(()=>ae[V.value]?.[N.value]??[]),le=R(()=>Array.from(new Set(T.value.map(e=>e.year).filter(e=>Number.isFinite(e)))).sort((e,t)=>t-e)),re=R(()=>{
      if(!_.value.length)return T.value;
      const e=new Set(_.value);
      return T.value.filter(t=>t.year!=null&&e.has(t.year))
    }
    );
    function ne(e){
      const t=Array.isArray(e)?e[0]:e;
      return t==null||t===""?[]:String(t).split(/[,，]/).map(n=>parseInt(n.trim(),10)).filter(n=>Number.isFinite(n)&&n>0)
    }
    function D(){
      q.value=!0;
      try{
        _.value=Re(d.query.years)??[],g.value=ne(d.query.eventIds);
        const e=Array.isArray(d.query.gameMode)?d.query.gameMode[0]:d.query.gameMode;
        e==="BASEBALL"||e==="SOFTBALL"?f.value=e:f.value="BASEBALL"
      }
      finally{
        ve(()=>{
          q.value=!1
        }
        )
      }
      
    }
    function U(){
      if(q.value)return;
      const e=d.query,t={
        
      };
      for(const[u,s]of Object.entries(e))u==="years"||u==="eventIds"||s==null||s===""||(t[u]=Array.isArray(s)?String(s[0]??""):String(s));
      _.value.length&&(t.years=[..._.value].sort((u,s)=>u-s).join(",")),g.value.length&&(t.eventIds=[...new Set(g.value)].sort((u,s)=>u-s).join(",")),f.value&&(t.gameMode=f.value);
      const n=Array.isArray(d.query.years)?d.query.years[0]:d.query.years,h=Array.isArray(d.query.eventIds)?d.query.eventIds[0]:d.query.eventIds,r=Array.isArray(d.query.gameMode)?d.query.gameMode[0]:d.query.gameMode;
      (n??"")===(t.years??"")&&(h??"")===(t.eventIds??"")&&(r??"")===(t.gameMode??"")||Z.replace({
        path:d.path,query:t
      }
      )
    }
    function se(e){
      const t=String(e.season||"").match(/\d{4}/)?.[0];
      if(t)return Number(t);
      const n=String(e.startDate||"").match(/\d{4}/)?.[0];
      return n?Number(n):null
    }
    function $(e,t=0){
      if(e==null||e==="")return"-";
      const n=Number(e);
      return Number.isFinite(n)?t>0?n.toFixed(t):String(Math.trunc(n)===n?n:n.toFixed(3)):String(e)
    }
    function x(e){
      return e.rows.length>0?e.rows[0]:null
    }
    async function oe(e){
      const t=e.map(u=>u[0]?.playerId).filter(u=>Number.isFinite(Number(u))),n=Array.from(new Set(t.map(u=>Number(u))));
      if(!n.length){
        B.value=new Map;
        return
      }
      const h=await Ve.listByIds(n),r=new Map;
      for(const u of h){
        const s=Number(u.id),M=String(u.avatar||"").trim();
        Number.isFinite(s)&&M&&r.set(s,Me(M)||C)
      }
      B.value=r
    }
    const ie=["era","avg","w","h","sv","hr","hld","rbi","so","sb"],G=y([]);
    async function ue(){
      T.value=((await Fe.list({
        page:1,pageSize:200
      }
      )).list??[]).map(e=>({
        id:Number(e.id),name:String(e.name||`#${e.id}`),season:e.season??null,year:se({
          season:e.season,startDate:e.startDate
        }
        )
      }
      ))
    }
    async function I(){
      F.value=!0;
      try{
        const e=(await Ne.getStarTopList({
          // #751 P2 region：明星榜按大区收窄（getStarTopList 白名单已透传）
          ...Rq(),years:_.value.length?_.value:void 0,eventIds:g.value.length?g.value:void 0,gameMode:f.value||void 0,limit:sa
        }
        ))?.metrics??[],t=new Map(e.map(r=>[r.key,r])),n=ie.map(r=>t.get(r)).filter(r=>!!r).map(r=>({
          key:r.key,title:r.title,group:r.group,valueLabel:r.valueLabel,valueProp:r.valueProp,rows:r.rows??[]
        }
        )),h=new Set(n.map(r=>r.key));
        for(const r of e)h.has(r.key)||n.push({
          key:r.key,title:r.title,group:r.group,valueLabel:r.valueLabel,valueProp:r.valueProp,rows:r.rows??[]
        }
        );
        G.value=n;
        try{
          await oe(G.value.map(r=>r.rows))
        }
        catch{
          B.value=new Map
        }
        
      }
      catch{
        he.error(o("starPlayers.loadFailed"))
      }
      finally{
        F.value=!1
      }
      
    }
    z([_,g],()=>{
      U(),L.value==="leaders"&&I()
    }
    );
    function de(){
      U(),I()
    }
    return z(()=>d.query,()=>{
      D(),L.value==="leaders"&&I()
    }
    ),Pe(async()=>{
      await ue(),D(),await I()
    }
    ),(e,t)=>{
      const n=fe,h=Ae,r=we,u=me,s=Se,M=_e,Y=xe("router-link"),b=ye,j=ge,k=ke,pe=be;
      return m(),c("div",Ce,[l(PortalRegionBar,{key:"region-bar"}),L.value==="leaders"?(m(),c("div",Oe,[p("div",De,[l(h,{
        modelValue:_.value,"onUpdate:modelValue":t[0]||(t[0]=a=>_.value=a),multiple:"",clearable:"","collapse-tags":"","collapse-tags-tooltip":"",class:"filter-select",placeholder:i(o)("starPlayers.allYears")
      }
      ,{
        default:v(()=>[(m(!0),c(S,null,E(le.value,a=>(m(),K(n,{
          key:a,label:String(a),value:a
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","placeholder"]),l(h,{
        modelValue:g.value,"onUpdate:modelValue":t[1]||(t[1]=a=>g.value=a),multiple:"",clearable:"","collapse-tags":"","collapse-tags-tooltip":"",class:"filter-select filter-select--event",placeholder:i(o)("starPlayers.allSeasons")
      }
      ,{
        default:v(()=>[(m(!0),c(S,null,E(re.value,a=>(m(),K(n,{
          key:a.id,label:`${a.name}${a.season?` (${
            a.season
          }
          )`:""}`,value:a.id
        }
        ,null,8,["label","value"]))),128))]),_:1
      }
      ,8,["modelValue","placeholder"]),l(u,{
        modelValue:f.value,"onUpdate:modelValue":t[2]||(t[2]=a=>f.value=a),class:"events-view-toggle",style:{
          "margin-left":"8px"
        }
        ,onChange:de
      }
      ,{
        default:v(()=>[l(r,{
          value:"BASEBALL"
        }
        ,{
          default:v(()=>[P(w(i(o)("stats.gameModeBaseball")),1)]),_:1
        }
        ),l(r,{
          value:"SOFTBALL"
        }
        ,{
          default:v(()=>[P(w(i(o)("stats.gameModeSoftball")),1)]),_:1
        }
        )]),_:1
      }
      ,8,["modelValue"])]),F.value?(m(),c("div",Ue,[(m(),c(S,null,E(oa,a=>p("section",{
        key:"sk-"+a,class:"metric-card metric-card--skeleton"
      }
      ,[l(M,{
        animated:"",rows:0
      }
      ,{
        template:v(()=>[p("div",$e,[l(s,{
          variant:"text",style:{
            width:"42%",height:"16px"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"22%",height:"12px"
          }
          
        }
        )]),p("div",Ye,[p("div",je,[l(s,{
          variant:"image",style:{
            width:"132px",height:"165px",margin:"0 auto"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"70%",height:"14px",margin:"10px auto 0"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"48%",height:"12px",margin:"6px auto 0"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"36%",height:"22px",margin:"10px auto 0"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"28%",height:"12px",margin:"6px auto 0"
          }
          
        }
        )]),p("div",Ke,[l(s,{
          variant:"text",style:{
            width:"100%",height:"12px","margin-bottom":"10px"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"92%",height:"12px","margin-bottom":"10px"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"88%",height:"12px","margin-bottom":"10px"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"90%",height:"12px","margin-bottom":"10px"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"85%",height:"12px","margin-bottom":"10px"
          }
          
        }
        ),l(s,{
          variant:"text",style:{
            width:"78%",height:"12px"
          }
          
        }
        )])])]),_:1
      }
      )])),64))])):(m(),c("div",ze,[(m(!0),c(S,null,E(G.value,a=>(m(),c("section",{
        key:a.key,class:"metric-card"
      }
      ,[p("header",He,[p("h3",null,w(J(a)),1),p("span",Qe,w(X(a)),1)]),x(a)?(m(),c("div",We,[p("div",Je,[p("img",{
        src:B.value.get(Number(x(a).playerId))||i(C),alt:String(x(a).playerName||""),class:"champion-photo"
      }
      ,null,8,Xe),l(Y,{
        to:i(O)(`players/${x(a).playerId}/clubhouse`),class:"champion-name"
      }
      ,{
        default:v(()=>[P(w(x(a).playerName),1)]),_:2
      }
      ,1032,["to"]),p("div",Ze,w(x(a).teamName||"-"),1),p("div",ea,w($(x(a)[a.valueProp],a.decimals)),1),p("div",aa,w(a.valueLabel),1)]),p("div",ta,[l(j,{
        data:a.rows,size:"small",class:"metric-table","empty-text":i(o)("stats.noData")
      }
      ,{
        default:v(()=>[l(b,{
          type:"index",width:"52",align:"center"
        }
        ),l(b,{
          "min-width":"150",label:i(o)("stats.player")
        }
        ,{
          default:v(({
            row:A
          }
          )=>[l(Y,{
            to:i(O)(`players/${A.playerId}/clubhouse`),class:"portal-entity-link"
          }
          ,{
            default:v(()=>[P(w(A.playerName),1)]),_:2
          }
          ,1032,["to"]),p("span",la," / "+w(A.teamName||"-"),1)]),_:1
        }
        ,8,["label"]),l(b,{
          label:a.valueLabel,"min-width":"90",align:"center"
        }
        ,{
          default:v(({
            row:A
          }
          )=>[P(w($(A[a.valueProp],a.decimals)),1)]),_:2
        }
        ,1032,["label"])]),_:2
      }
      ,1032,["data","empty-text"])])])):Ee("",!0)]))),128))]))])):(m(),c("div",ra,[p("div",na,[l(h,{
        modelValue:V.value,"onUpdate:modelValue":t[3]||(t[3]=a=>V.value=a),class:"filter-select",placeholder:i(o)("starPlayers.awards.yearPlaceholder")
      }
      ,{
        default:v(()=>[(m(),c(S,null,E(ee,a=>l(n,{
          key:a,label:String(a),value:a
        }
        ,null,8,["label","value"])),64))]),_:1
      }
      ,8,["modelValue","placeholder"])]),l(pe,{
        modelValue:N.value,"onUpdate:modelValue":t[4]||(t[4]=a=>N.value=a)
      }
      ,{
        default:v(()=>[l(k,{
          label:i(o)("starPlayers.awards.tabBatting"),name:"batting"
        }
        ,null,8,["label"]),l(k,{
          label:i(o)("starPlayers.awards.tabPitching"),name:"pitching"
        }
        ,null,8,["label"]),l(k,{
          label:i(o)("starPlayers.awards.tabGoldGlove"),name:"goldGlove"
        }
        ,null,8,["label"]),l(k,{
          label:i(o)("starPlayers.awards.tabBestTen"),name:"bestTen"
        }
        ,null,8,["label"]),l(k,{
          label:i(o)("starPlayers.awards.tabOthers"),name:"others"
        }
        ,null,8,["label"])]),_:1
      }
      ,8,["modelValue"]),l(j,{
        data:te.value,stripe:"",class:"awards-table","empty-text":i(o)("starPlayers.awards.empty")
      }
      ,{
        default:v(()=>[l(b,{
          label:i(o)("starPlayers.awards.colAward"),"min-width":"180"
        }
        ,{
          default:v(({row:a})=>[P(w(awardText(a)),1)]),_:2
        }
        ,8,["label"]),l(b,{
          label:i(o)("starPlayers.awards.colWinner"),"min-width":"160"
        }
        ,{
          default:v(({row:a})=>[P(w(winnerText(a)),1)]),_:2
        }
        ,8,["label"]),l(b,{
          prop:"team",label:i(o)("starPlayers.awards.colTeam"),"min-width":"140"
        }
        ,null,8,["label"]),l(b,{
          prop:"position",label:i(o)("starPlayers.awards.colPosition"),"min-width":"110"
        }
        ,null,8,["label"]),l(b,{
          prop:"value",label:i(o)("starPlayers.awards.colValue"),"min-width":"110"
        }
        ,null,8,["label"])]),_:1
      }
      ,8,["data","empty-text"])]))])
    }
    
  }
  
}
),ba=Le(ia,[["__scopeId","data-v-753b7572"]]);

export default ba;
