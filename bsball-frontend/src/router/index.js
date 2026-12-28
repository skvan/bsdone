// 路由骨架（B1）—— 按 B0 提取契约（out/contracts/routes.md，99 条）全量注册
// 约定：
//  - 未迁移页面统一指向 PlaceholderView；meta.plannedComponent 记录计划组件（后续批次按此替换）
//  - meta.requiresAuth 标记管理端路由（守卫见 ./guards.js，B1-b 已落地）
//  - 门户端 /:tenantCode 为用户侧；/docs、/404、/service-unavailable 为平台级页面
import { createRouter, createWebHistory } from 'vue-router';
import PlaceholderView from '../views/placeholder/PlaceholderView.vue';
import TenantShell from '../layouts/TenantShell.vue';
import AdminLayout from '../components/admin/AdminLayout.js';
import AccountLogin from '../views/auth/AccountLogin.js';
import Register from '../views/auth/Register.js';
import ForgotPassword from '../views/auth/ForgotPassword.js';
import PlayerClaimInvite from '../views/auth/PlayerClaimInvite.js';
import WechatCallback from '../views/auth/WechatCallback.vue';
import Login from '../views/auth/Login.js';
import Users from '../views/admin/Users.js';
import Roles from '../views/admin/Roles.js';
import Menus from '../views/admin/Menus.js';
import Apis from '../views/admin/Apis.js';
import Dict from '../views/admin/Dict.js';
import Announcements from '../views/admin/Announcements.js';
import Content from '../views/admin/Content.js';
import ContentEdit from '../views/admin/ContentEdit.js';
import Resources from '../views/admin/Resources.js';
import MediaIcons from '../views/admin/MediaIcons.js';
import MediaGallery from '../views/admin/MediaGallery.js';
import LoginLogs from '../views/admin/LoginLogs.js';
import OperationLogs from '../views/admin/OperationLogs.js';
import PortalDevtoolsReportList from '../views/admin/PortalDevtoolsReportList.js';
import Home from '../views/portal/Home.js';
import Welcome from '../views/portal/Welcome.vue';
import Intro from '../views/portal/Intro.vue';
// #751 P2：分区地图页（门户外壳内 /:tenantCode/region；地图懒加载 echarts）
import PortalRegionSelect from '../views/portal/PortalRegionSelect.vue';
// 任务 #38：门户入口页（三态：未登入／已登入有资格选择页／无资格导 /me）
import PortalEntry from '../views/portal/PortalEntry.vue';
// 任务 #39：MY TEAM 页（球队负责人门户管理域：名册/数据/单人明细）
import PortalMyTeam from '../views/portal/PortalMyTeam.vue';
// Issue #770：MY TEAM 快速记录独立门户页（只需门户登录 + MY TEAM 资格闸门，不依赖 admin events 菜单）
import PortalMyTeamQuickRecord from '../views/portal/PortalMyTeamQuickRecord.vue';
import PortalLayout from '../components/portal/PortalLayout.js';
import News from '../views/portal/News.js';
import NoticeDetail from '../views/portal/NoticeDetail.js';
import AnnouncementDoc from '../views/portal/AnnouncementDoc.js';
import PortalEvents from '../views/portal/PortalEvents.js';
import PortalEventDetail from '../views/portal/PortalEventDetail.vue';
import PortalEventHonors from '../views/portal/PortalEventHonors.vue';
import PortalLeagues from '../views/portal/PortalLeagues.js';
import PortalLeagueDetail from '../views/portal/PortalLeagueDetail.js';
import PortalTeams from '../views/portal/PortalTeams.js';
import PortalFreeAgents from '../views/portal/PortalFreeAgents.js';
import PortalTeamDetail from '../views/portal/PortalTeamDetail.js';
import StarPlayers from '../views/portal/StarPlayers.js';
import PortalStats from '../views/portal/PortalStats.js';
import PortalGameDetail from '../views/portal/PortalGameDetail.js';
import PortalStadiumDetail from '../views/portal/PortalStadiumDetail.js';
import PortalAccountProfile from '../views/portal/PortalAccountProfile.js';
import PortalClubhouse from '../views/portal/PortalClubhouse.vue';
import PortalMyPage from '../views/portal/PortalMyPage.vue';
import PortalVisitHitList from '../views/admin/PortalVisitHitList.js';
import PortalFeedbackList from '../views/admin/PortalFeedbackList.js';
import IpLocationCache from '../views/admin/IpLocationCache.js';
import Tenants from '../views/admin/Tenants.js';
import IpAccessPolicy from '../views/admin/IpAccessPolicy.js';
import Leagues from '../views/admin/Leagues.js';
import Stadiums from '../views/admin/Stadiums.js';
import StadiumDistribution from '../views/admin/StadiumDistribution.js';
import Teams from '../views/admin/Teams.js';
import Coaches from '../views/admin/Coaches.js';
import PlayerList from '../views/admin/PlayerList.js';
import PlayerClaimReview from '../views/admin/PlayerClaimReview.js';
import PlayerDetail from '../views/admin/PlayerDetail.js';
import Events from '../views/admin/Events.js';
import EventBracket from '../views/admin/EventBracket.js';
import EventTeams from '../views/admin/EventTeams.vue';
import EventOrderBook from '../views/admin/EventOrderBook.vue';
import EventHonors from '../views/admin/EventHonors.vue';
import TeamEventRegistrations from '../views/admin/TeamEventRegistrations.vue';
import TeamLineupGames from '../views/admin/TeamLineupGames.vue';
import TeamGameLineup from '../views/admin/TeamGameLineup.vue';
import LiveGameLineupBoard from '../views/admin/LiveGameLineupBoard.vue';
import LiveGameWatch from '../views/admin/LiveGameWatch.js';
import LiveGame from '../views/admin/LiveGame.js';
import Games from '../views/admin/Games.js';
import GameDetail from '../views/admin/GameDetail.js';
import PlatformDocsShell from '../views/portal/PlatformDocsShell.js';
import PlatformDocsList from '../views/portal/PlatformDocsList.js';
import DataMonitor from '../views/admin/DataMonitor.js';
import ServerMonitor from '../views/admin/ServerMonitor.js';
import CacheMonitor from '../views/admin/CacheMonitor.js';
import CacheList from '../views/admin/CacheList.js';
import Dashboard from '../views/admin/Dashboard.js';
import AppConfig from '../views/admin/AppConfig.js';
import LineupTemplates from '../views/admin/LineupTemplates.js';
import HistoryRecordList from '../views/admin/HistoryRecordList.js';
import HighlightMomentList from '../views/admin/HighlightMomentList.js';
import PlatformAsset from '../views/admin/PlatformAsset.js';
import { installRouterGuards } from './guards';
import { ROUTE_TITLES, ROUTE_TITLE_KEYS } from './legacy-meta';

// 占位路由工厂
function ph(plannedComponent, extraMeta = {}) {
  return { component: PlaceholderView, meta: { plannedComponent, ...extraMeta } };
}

const adminChild = (path, name, plannedComponent, extra = {}) => ({
  path,
  name,
  ...ph(plannedComponent, { requiresAuth: true, ...extra })
});

const routes = [
    // 新版展示/入口页（无门户外壳）：品牌展示 + 门户/管理台入口（Issue #105 双轨体验对齐）
    { path: '/welcome', name: 'PortalWelcome', component: Welcome },
    // 新版系统介绍页（H27：官网介绍页完整移植；入口页「系统介绍」卡指此页）
    { path: '/intro', name: 'PortalIntro', component: Intro, meta: { title: '系统介绍' } },
    // 根路径默认落地 welcome
    { path: '/', redirect: '/welcome' },
    {
      path: '/docs',
      component: PlatformDocsShell,
      children: [
        { path: '', name: 'PlatformDocsIndex', component: PlatformDocsList },
        { path: ':id', name: 'PlatformArticleDetail', component: NoticeDetail }
      ]
    },
    { path: '/404', name: 'NotFound', ...ph('NotFound') },
    { path: '/service-unavailable', name: 'ServiceUnavailable', ...ph('ServiceUnavailable') },
    // 微信授权回调页（Issue #848）：顶层稳定地址（不依赖租户码），env 回调地址配 <站点>/wechat/callback
    { path: '/wechat/callback', name: 'WechatCallback', component: WechatCallback, meta: { titleKey: 'wechatAuth.callbackTitle' } },
    // 旧版 /admin/* 直达路径（编译产物中的正则路由）——原行为待 B2 运行态核验，暂回落 404
    { path: '/admin/:pathMatch(.*)*', name: 'LegacyAdminFallback', redirect: '/404' },
    {
      path: '/:tenantCode',
      name: 'TenantShell',
      component: TenantShell,
      children: [
        // 门户外壳（PortalLayout：页头导航/页脚/主题）包裹所有门户页面——与旧版编译产物结构对齐
        {
          path: '',
          name: 'PortalLayoutShell',
          component: PortalLayout,
          children: [
            // 任务 #38：门户入口页（放门户外壳内，避开 tenantRoute RESERVED_CODES 与 base 剥离陷阱）
            { path: 'portal-entry', name: 'PortalEntry', component: PortalEntry, meta: { titleKey: 'portal.entry.title' } },
            // #751 P2：分区地图页（入口页「免登入进入」落地；选中大区后停留本页展示入口卡）
            { path: 'region', name: 'PortalRegionSelect', component: PortalRegionSelect },
            { path: '', name: 'PortalHome', component: Home },
            { path: 'article', name: 'PortalArticleList', component: News },
        { path: 'article/:id', name: 'PortalArticleDetail', component: NoticeDetail },
        { path: 'events', name: 'PortalEvents', component: PortalEvents },
        { path: 'events/:eventId', name: 'PortalEventDetail', component: PortalEventDetail },
        // 公开荣誉页（Issue #832）：游客只读，管理端开启「公开分享」后可见
        { path: 'events/:eventId/honors', name: 'PortalEventHonors', component: PortalEventHonors, meta: { title: '赛事荣誉' } },
        { path: 'leagues', name: 'PortalLeagues', component: PortalLeagues },
        { path: 'leagues/:id', name: 'PortalLeagueDetail', component: PortalLeagueDetail },
        { path: 'events/:eventId/games', name: 'PortalEventGamesRedirect', redirect: { name: 'PortalEvents' } },
        { path: 'events/:eventId/games/:gameId', name: 'PortalGameDetail', component: PortalGameDetail },
        { path: 'teams', name: 'PortalTeams', component: PortalTeams },
        { path: 'teams/free-agents', name: 'PortalFreeAgents', component: PortalFreeAgents },
        { path: 'star-players', name: 'PortalStarPlayers', component: StarPlayers },
        { path: 'teams/:id', name: 'PortalTeamDetail', component: PortalTeamDetail },
        { path: 'stadiums/:id', name: 'PortalStadiumDetail', component: PortalStadiumDetail },
        { path: 'players/:id/clubhouse', name: 'PortalClubhouseShare', component: PortalClubhouse, meta: { title: '个人主页', readonly: true } },
        { path: 'stats', name: 'PortalStats', component: PortalStats },
        { path: 'docs/:id', name: 'PortalAnnouncementDoc', component: AnnouncementDoc },
        { path: 'me', name: 'PortalClubhouse', component: PortalClubhouse, meta: { title: '我的主场', requiresPortalAuth: true } },
        // Issue #856：MY PAGE 个人赛后数据自录（页内要求已关联球员档案；独立存储，与官方数据隔离）
        { path: 'my-page', name: 'PortalMyPage', component: PortalMyPage, meta: { titleKey: 'portal.myPage.title', requiresPortalAuth: true } },
        // 任务 #39：MY TEAM（资格闸门在页内用 useMyTeamAccess 判定，无资格导 /me）
        { path: 'my-team', name: 'PortalMyTeam', component: PortalMyTeam, meta: { titleKey: 'portal.myTeam.title', requiresPortalAuth: true } },
        // Issue #770：快速记录独立页（门户内，仅我方球队侧私人维度；资格闸门在页内 useMyTeamAccess）
        { path: 'my-team/quick-record', name: 'PortalMyTeamQuickRecord', component: PortalMyTeamQuickRecord, meta: { titleKey: 'portal.myTeam.quickRecord.title', requiresPortalAuth: true } },
        { path: 'account/profile', name: 'PortalAccountProfile', component: PortalAccountProfile },
        { path: 'account/login', name: 'PortalAccountLogin', component: AccountLogin },
        { path: 'account/register', name: 'PortalRegister', component: Register },
        { path: 'account/forgot-password', name: 'PortalForgotPassword', component: ForgotPassword },
        { path: 'claim/:token', name: 'PortalPlayerClaimInvite', component: PlayerClaimInvite }
          ]
        },
        { path: 'admin/login', name: 'AdminLogin', component: Login, meta: { requiresAuth: false } },
        {
          path: 'admin',
          name: 'AdminRoot',
          component: AdminLayout,
          meta: { requiresAuth: true },
          children: [
            { path: '', redirect: { name: 'AdminDashboard' } },
            { path: 'dashboard', name: 'AdminDashboard', component: Dashboard },
            { path: 'users', name: 'AdminUsers', component: Users },
            { path: 'roles', name: 'AdminRoles', component: Roles },
            { path: 'menus', name: 'AdminMenus', component: Menus },
            { path: 'apis', name: 'AdminApis', component: Apis },
            { path: 'dict', name: 'AdminDict', component: Dict },
            { path: 'announcements', name: 'AdminAnnouncements', component: Announcements },
            { path: 'articles', name: 'AdminArticles', component: Content },
            { path: 'articles/new', name: 'AdminArticlesNew', component: ContentEdit },
            { path: 'articles/:id/edit', name: 'AdminArticlesEdit', component: ContentEdit },
            { path: 'content', name: 'AdminContent', component: Content },
            { path: 'content/new', name: 'AdminContentNew', component: ContentEdit },
            { path: 'content/:id/edit', name: 'AdminContentEdit', component: ContentEdit },
            { path: 'config', name: 'AdminConfig', component: AppConfig },
            { path: 'resources', name: 'AdminResources', component: Resources },
            { path: 'media-icons', name: 'AdminMediaIcons', component: MediaIcons },
            { path: 'media-gallery', name: 'AdminMediaGallery', component: MediaGallery },
            { path: 'login-logs', name: 'AdminLoginLogs', component: LoginLogs },
            { path: 'operation-logs', name: 'AdminOperationLogs', component: OperationLogs },
            { path: 'tenants', name: 'AdminTenants', component: Tenants },
            { path: 'monitor/data', name: 'AdminMonitorData', component: DataMonitor },
            { path: 'monitor/server', name: 'AdminMonitorServer', component: ServerMonitor },
            { path: 'monitor/cache', name: 'AdminMonitorCache', component: CacheMonitor },
            { path: 'monitor/cache-list', name: 'AdminMonitorCacheList', component: CacheList },
            { path: 'monitor/portal-devtools-report', name: 'AdminMonitorPortalDevtoolsReport', component: PortalDevtoolsReportList },
            { path: 'monitor/portal-visit-hit', name: 'AdminMonitorPortalVisitHit', component: PortalVisitHitList },
            { path: 'monitor/portal-feedback', name: 'AdminMonitorPortalFeedback', component: PortalFeedbackList },
            // 用户行为分析（超管专属）：菜单由后端种子 menu 下发（仅绑 admin 角色），接口 /sys/analytics/* 另有超管守卫
            { path: 'monitor/user-behavior', name: 'AdminMonitorUserBehavior', component: () => import('../views/admin/UserBehaviorAnalytics.vue'), meta: { title: '用户行为分析' } },
            { path: 'monitor/ip-access-policy', name: 'AdminMonitorIpAccessPolicy', component: IpAccessPolicy },
            { path: 'ip-location-cache', name: 'AdminIpLocationCache', component: IpLocationCache },
            { path: 'leagues', name: 'AdminLeagues', component: Leagues },
            { path: 'stadiums/distribution', name: 'AdminStadiumDistribution', component: StadiumDistribution },
            { path: 'stadiums', name: 'AdminStadiums', component: Stadiums },
            { path: 'teams', name: 'AdminTeams', component: Teams },
            { path: 'lineup-templates', name: 'AdminLineupTemplates', component: LineupTemplates },
            { path: 'coaches', name: 'AdminCoaches', component: Coaches },
            { path: 'players', name: 'AdminPlayerList', component: PlayerList },
            { path: 'players/:id', name: 'AdminPlayerDetail', component: PlayerDetail },
            { path: 'player-claims', name: 'AdminPlayerClaimReview', component: PlayerClaimReview },
            { path: 'teams/:id/players', name: 'AdminTeamPlayers', component: PlayerList },
            { path: 'events', name: 'AdminEvents', component: Events },
            { path: 'events/:eventId/teams', name: 'AdminEventTeams', component: EventTeams, meta: { title: '参赛球队' } },
            { path: 'events/:eventId/order-book', name: 'AdminEventOrderBook', component: EventOrderBook, meta: { title: '秩序册' } },
            { path: 'events/:eventId/honors', name: 'AdminEventHonors', component: EventHonors, meta: { title: '赛事荣誉' } },
            { path: 'teams/:id/event-registrations', name: 'AdminTeamEventRegistrations', component: TeamEventRegistrations, meta: { title: '赛事报名' } },
            { path: 'teams/:id/lineup-games/:eventId', name: 'AdminTeamLineupGames', component: TeamLineupGames, meta: { title: '赛前阵容' } },
            { path: 'teams/:id/lineup-games/:eventId/:gameId', name: 'AdminTeamGameLineup', component: TeamGameLineup, meta: { title: '赛前阵容' } },
            { path: 'events/:eventId/bracket', name: 'AdminEventBracket', component: EventBracket },
            { path: 'events/:eventId/games', name: 'AdminGames', component: Games },
            { path: 'events/:eventId/games/new', name: 'AdminGameNew', component: Games },
            { path: 'events/:eventId/games/:gameId/edit', name: 'AdminGameEdit', component: Games },
            { path: 'events/:eventId/games/:gameId/live', name: 'AdminGameLiveResume', component: LiveGame },
            // #770 快速記錄：行動優先輕量錄製頁（骨架）；與 live 錄入頁互為入口，懶加載避免併入主包
            { path: 'events/:eventId/games/:gameId/quick', name: 'AdminLiveGameQuickRecord', component: () => import('../views/admin/LiveGameQuickRecord.vue'), meta: { feature: 'quick_record' } },
            { path: 'events/:eventId/games/:gameId/lineup', name: 'AdminGameLiveLineupGame', component: LiveGameLineupBoard },
            { path: 'events/:eventId/games/:gameId/watch', name: 'AdminGameLiveWatch', component: LiveGameWatch },
            { path: 'events/:eventId/games/:gameId', name: 'AdminGameDetail', component: GameDetail, meta: { quickRecordAccess: true } },
            { path: 'events/:eventId/games/live', name: 'AdminGameLiveLineup', component: LiveGameLineupBoard },
            { path: 'history-records', name: 'AdminHistoryRecords', component: HistoryRecordList },
            { path: 'highlight-moments', name: 'AdminHighlightMoments', component: HighlightMomentList },
            // 平台资产页（超管；批次 4b Task 4b-4）：菜单 path=/admin/platform-asset 经后端菜单树下发至超管侧边栏
            { path: 'platform-asset', name: 'AdminPlatformAsset', component: PlatformAsset, meta: { title: '平台资产' } }
          ]
        }
      ]
    },
    { path: '/:pathMatch(.*)*', name: 'NotFoundCatchAll', redirect: '/404' }
];

// 回填原版 meta 标题（页面标题/标签页标题/面包屑末级）
// 必须在 createRouter 之前执行：matcher 对路由记录做浅拷贝，meta 若原本为 undefined，
// 在 createRouter 之后补 meta 不会反映到运行时 route.meta（B1-c 冒烟曾因 CSS 文本假阳性未暴露）
function applyLegacyMeta(records) {
  for (const record of records || []) {
    if (record.name) {
      record.meta = record.meta || {};
      if (record.meta.title == null && ROUTE_TITLES[record.name]) record.meta.title = ROUTE_TITLES[record.name];
      if (record.meta.titleKey == null && ROUTE_TITLE_KEYS[record.name]) record.meta.titleKey = ROUTE_TITLE_KEYS[record.name];
    }
    if (record.children) applyLegacyMeta(record.children);
  }
}
applyLegacyMeta(routes);

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
});

installRouterGuards(router);

export default router;
