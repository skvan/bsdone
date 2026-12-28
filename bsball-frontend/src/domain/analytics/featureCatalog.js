// 用户行为埋点功能目录（前端唯一字典：采集器与后台「用户行为分析」页共用）
// 约定：route name 命中 ROUTE_FEATURES（或 route.meta.feature 命中 FEATURES）才采集；
// 新增/改名路由时同步维护；展示时未知 key 原样返回。
// 口径见 docs/superpowers/specs/用户行为埋点统计-设计-2026-12-28.md §2.2。

export const FEATURES = {
  portal_home: { name: '门户首页', group: '公开内容', channel: 'portal', order: 10 },
  portal_entry: { name: '门户入口/分区', group: '公开内容', channel: 'portal', order: 11 },
  site_intro: { name: '平台介绍', group: '公开内容', channel: 'portal', order: 12 },
  platform_docs: { name: '平台文档', group: '公开内容', channel: 'portal', order: 13 },
  articles: { name: '资讯与公告', group: '公开内容', channel: 'portal', order: 14 },
  events: { name: '赛事', group: '公开内容', channel: 'portal', order: 15 },
  leagues: { name: '联盟', group: '公开内容', channel: 'portal', order: 16 },
  teams: { name: '球队', group: '公开内容', channel: 'portal', order: 17 },
  players: { name: '明星球员', group: '公开内容', channel: 'portal', order: 18 },
  games: { name: '比赛详情', group: '公开内容', channel: 'portal', order: 19 },
  stats: { name: '数据排行', group: '公开内容', channel: 'portal', order: 20 },
  stadiums: { name: '球场', group: '公开内容', channel: 'portal', order: 21 },
  clubhouse_share: { name: '个人主页分享', group: '公开内容', channel: 'portal', order: 22 },
  account: { name: '账号与认领', group: '账号', channel: 'portal', order: 30 },
  clubhouse: { name: '我的主场', group: '个人功能', channel: 'member', order: 40 },
  my_page: { name: '赛后数据自录', group: '个人功能', channel: 'member', order: 41 },
  my_team: { name: '我的球队', group: '个人功能', channel: 'member', order: 42 },
  quick_record: { name: '快速记录', group: '个人功能', channel: 'member', order: 43 }
};

export const ROUTE_FEATURES = {
  PortalHome: 'portal_home',
  PortalEntry: 'portal_entry',
  PortalRegionSelect: 'portal_entry',
  PortalIntro: 'site_intro',
  PortalWelcome: 'site_intro',
  PlatformDocsIndex: 'platform_docs',
  PlatformArticleDetail: 'platform_docs',
  PortalArticleList: 'articles',
  PortalArticleDetail: 'articles',
  PortalAnnouncementDoc: 'articles',
  PortalEvents: 'events',
  PortalEventDetail: 'events',
  PortalEventHonors: 'events',
  PortalLeagues: 'leagues',
  PortalLeagueDetail: 'leagues',
  PortalTeams: 'teams',
  PortalTeamDetail: 'teams',
  PortalFreeAgents: 'teams',
  PortalStarPlayers: 'players',
  PortalGameDetail: 'games',
  PortalStats: 'stats',
  PortalStadiumDetail: 'stadiums',
  PortalClubhouseShare: 'clubhouse_share',
  PortalAccountLogin: 'account',
  PortalRegister: 'account',
  PortalForgotPassword: 'account',
  PortalAccountProfile: 'account',
  PortalPlayerClaimInvite: 'account',
  PortalClubhouse: 'clubhouse',
  PortalMyPage: 'my_page',
  PortalMyTeam: 'my_team',
  PortalMyTeamQuickRecord: 'quick_record',
  AdminLiveGameQuickRecord: 'quick_record'
};

export const ACTIONS = {
  'clubhouse.share_open': { name: '打开分享面板', featureKey: 'clubhouse' },
  'clubhouse.profile_edit_save': { name: '保存个人资料', featureKey: 'clubhouse' },
  'clubhouse.settings_save': { name: '保存数据范围设置', featureKey: 'clubhouse' },
  'clubhouse.layout_save': { name: '保存模块布局', featureKey: 'clubhouse' },
  'clubhouse.claim_submit': { name: '提交球员认领', featureKey: 'clubhouse' },
  'clubhouse.card_zoom': { name: '查看球星卡大图', featureKey: 'clubhouse' },
  'my_page.record_create': { name: '新增自录比赛', featureKey: 'my_page' },
  'my_page.record_update': { name: '修改自录比赛', featureKey: 'my_page' },
  'my_page.record_delete': { name: '删除自录比赛', featureKey: 'my_page' },
  'my_team.quick_record_open': { name: '进入快速记录', featureKey: 'my_team' },
  'quick_record.save': { name: '保存快速记录', featureKey: 'quick_record' },
  'quick_record.finish': { name: '结束比赛', featureKey: 'quick_record' }
};

function hasOwn(obj, key) {
  return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
}

export function hasAction(actionKey) {
  return hasOwn(ACTIONS, actionKey);
}

export function getActionName(actionKey) {
  return (hasOwn(ACTIONS, actionKey) && ACTIONS[actionKey].name) || actionKey || '';
}

export function getFeatureName(featureKey) {
  return (hasOwn(FEATURES, featureKey) && FEATURES[featureKey].name) || featureKey || '';
}

export function getFeatureGroup(featureKey) {
  return (hasOwn(FEATURES, featureKey) && FEATURES[featureKey].group) || '其他';
}

// 由 to.matched 拼路径模板（保留 :param 占位，去多余斜杠）
export function buildPagePath(matched) {
  const parts = [];
  for (const record of matched || []) {
    const raw = String(record && record.path != null ? record.path : '').trim();
    const p = raw.replace(/^\/+/, '').replace(/\/+$/, '');
    if (p) parts.push(p);
  }
  return parts.length ? `/${parts.join('/')}` : '/';
}

// 解析路由为受跟踪页面；未登记返回 null（不采集）
export function resolveTrackedPage(route) {
  if (!route || typeof route !== 'object') return null;
  const name = typeof route.name === 'string' ? route.name : '';
  if (!name) return null;
  let featureKey = hasOwn(ROUTE_FEATURES, name) ? ROUTE_FEATURES[name] : null;
  if (!featureKey && route.meta && typeof route.meta.feature === 'string' && hasOwn(FEATURES, route.meta.feature)) {
    featureKey = route.meta.feature;
  }
  if (!featureKey || !hasOwn(FEATURES, featureKey)) return null;
  return {
    pageKey: name,
    featureKey,
    channel: FEATURES[featureKey].channel,
    pagePath: buildPagePath(route.matched)
  };
}
