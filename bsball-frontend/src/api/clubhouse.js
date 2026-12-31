// 个人驾驶舱 API —— 模块化布局 v3-modular（桌面端可调宽高）
import { get, post, put, del } from './request';

function queryString(params) {
  const query = new URLSearchParams();
  if (params?.teamId != null && params.teamId !== '') query.set('teamId', String(params.teamId));
  if (params?.leagueId != null && params.leagueId !== '') query.set('leagueId', String(params.leagueId));
  if (params?.eventId != null && params.eventId !== '') query.set('eventId', String(params.eventId));
  if (params?.gameMode) query.set('gameMode', String(params.gameMode));
  return query.toString();
}

function drillQuery(params) {
  const query = new URLSearchParams(queryString(params));
  if (params?.metric) query.set('metric', String(params.metric));
  if (params?.page != null) query.set('page', String(params.page));
  if (params?.pageSize != null) query.set('pageSize', String(params.pageSize));
  return query.toString();
}

// 目标球员参数：仅超管在公开主页进入完整编辑视图时由 PortalClubhouse 传入（Issue #862）。
function withPlayerQuery(qs, playerId) {
  const target = playerId ? `playerId=${encodeURIComponent(String(playerId))}` : '';
  const merged = [qs, target].filter(Boolean).join('&');
  return merged ? `?${merged}` : '';
}

export const clubhouseApi = {
  dashboard: (params, playerId) => {
    const qs = withPlayerQuery(queryString(params), playerId);
    return get(`/api/account/clubhouse${qs}`).then((res) => res?.data ?? null);
  },
  milestones: (playerId) => get(`/api/account/clubhouse/milestones${withPlayerQuery('', playerId)}`)
    .then((res) => res?.data ?? null),
  honors: (playerId) => get(`/api/account/clubhouse/honors${withPlayerQuery('', playerId)}`)
    .then((res) => res?.data ?? null),
  sprays: (params, playerId) => {
    const qs = withPlayerQuery(queryString(params), playerId);
    return get(`/api/account/clubhouse/sprays${qs}`).then((res) => res?.data ?? null);
  },
  playerStats: (params, playerId) => {
    const qs = withPlayerQuery(queryString(params), playerId);
    return get(`/api/account/clubhouse/player-stats${qs}`).then((res) => res?.data ?? null);
  },
  playerStatsDrillDown: (domain, params, playerId) => {
    const qs = withPlayerQuery(drillQuery(params), playerId);
    return get(`/api/account/clubhouse/player-stats/drill-down/${encodeURIComponent(domain)}${qs}`)
      .then((res) => res?.data ?? { list: [], total: 0 });
  },
  saveConfig: (config, playerId) => put(`/api/account/clubhouse/config${withPlayerQuery('', playerId)}`, config)
    .then((res) => res?.data ?? null),
  resetConfig: (playerId) => post(`/api/account/clubhouse/config/reset${withPlayerQuery('', playerId)}`, {})
    .then((res) => res?.data ?? null)
};

// 个人主场 MY PAGE：本人自录赛后数据（独立表，与官方数据/team_private 隔离；仅本人可读写）。
export const myPageApi = {
  list: () => get('/api/account/clubhouse/my-page/records').then((res) => res?.data ?? null),
  create: (payload) => post('/api/account/clubhouse/my-page/records', payload).then((res) => res?.data ?? null),
  update: (id, payload) => put(`/api/account/clubhouse/my-page/records/${id}`, payload).then((res) => res?.data ?? null),
  remove: (id) => del(`/api/account/clubhouse/my-page/records/${id}`)
};

// 公开个人主页：免登录只读，按球员 ID 取数；范围参数与 /account/clubhouse 一致。
export const publicClubhouseApi = {
  dashboard: (playerId, params) => {
    const qs = queryString(params);
    return get(`/api/player/${playerId}/clubhouse${qs ? `?${qs}` : ''}`).then((res) => res?.data ?? null);
  },
  milestones: (playerId) => get(`/api/player/${playerId}/clubhouse/milestones`).then((res) => res?.data ?? null),
  honors: (playerId) => get(`/api/player/${playerId}/clubhouse/honors`).then((res) => res?.data ?? null),
  sprays: (playerId, params) => {
    const qs = queryString(params);
    return get(`/api/player/${playerId}/clubhouse/sprays${qs ? `?${qs}` : ''}`).then((res) => res?.data ?? null);
  },
  playerStats: (playerId, params) => {
    const qs = queryString(params);
    return get(`/api/player/${playerId}/clubhouse/player-stats${qs ? `?${qs}` : ''}`).then((res) => res?.data ?? null);
  },
  playerStatsDrillDown: (playerId, domain, params) => {
    const qs = drillQuery(params);
    return get(`/api/player/${playerId}/clubhouse/player-stats/drill-down/${encodeURIComponent(domain)}${qs ? `?${qs}` : ''}`)
      .then((res) => res?.data ?? { list: [], total: 0 });
  }
};
