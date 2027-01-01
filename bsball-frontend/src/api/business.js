// 业务域 API —— 行为与端点移植自编译产物 business chunk（B0 契约）
import { get, getData, post, put, del, fetchList, fetchListResult, fetchResult, fetchAllPages, request, isAuthSessionError, isApiBizError } from './request';
import { ElMessage } from 'element-plus';

// Issue #873：门户公开数据读取（正式球队基本信息 / 正式球员名单等门户已公开的数据）。
// 管理区路径默认携带 X-Scope-Context: manage 触发管理域窄读（受限账号读对手正式球队会 403/空集）；
// 这些数据在门户本就公开可读，显式按公开口径读取，避免 MY TEAM 私人快速记录/回顾触发权限提示。
const PUBLIC_READ_OPTIONS = { method: 'GET', publicRead: true };

async function fetchPublicData(url) {
  try {
    const res = await request(url, PUBLIC_READ_OPTIONS);
    return res?.data ?? null;
  } catch (e) {
    if (!isAuthSessionError(e) && !(isApiBizError(e) && e.apiCode === 404)) {
      ElMessage.error(e?.message ?? '加载失败');
    }
    return null;
  }
}

async function fetchPublicListResult(url, params) {
  try {
    const data = (await request(myTeamQueryUrl(url, params), PUBLIC_READ_OPTIONS)).data;
    return { list: data?.list ?? [], total: data?.total ?? 0, error: null };
  } catch (e) {
    if (isAuthSessionError(e)) return { list: [], total: 0, error: null };
    ElMessage.error(e?.message ?? '加载失败');
    return { list: [], total: 0, error: e?.message ?? '加载失败' };
  }
}

export const leagueApi = {
  list: (params) => fetchList('/api/league/list', params),
  get: (id) => getData(`/api/league/${id}`),
  create: (data) => post('/api/league/create', data),
  update: (id, data) => put(`/api/league/update/${id}`, data),
  delete: (id) => del(`/api/league/delete/${id}`),
  // ---- 建盟链路（批次①）：门户自助申请 + 管理端审核 ----
  portalCreate: (data) => post('/api/portal/league-create', data),
  pendingCreateRequests: (params) => fetchList('/api/league/create-request/list', params),
  approveCreateRequest: (id) => post(`/api/league/create-request/${id}/approve`, {}),
  rejectCreateRequest: (id, reason) => post(`/api/league/create-request/${id}/reject`, { reason }),
  // ---- 建盟链路（批次②）：联盟主办方管理（仅超管/租管） ----
  owners: (id) => getData(`/api/league/${id}/owners`).then((d) => d ?? []),
  assignOwner: (id, userId) => post(`/api/league/${id}/owner/assign`, { userId }),
  revokeOwner: (id, userId) => del(`/api/league/${id}/owner/${userId}`),
  // ---- 联赛收费能力（Issue #275）：specialRulesEnabled 控制该联赛是否可配置赛事级特殊规则；
  //      extraBatter/forceHalf 旧键 deprecated（已迁移到赛事级）；GET 返回生效值（含默认兜底） ----
  specialRules: (id) => getData(`/api/league/${id}/special-rules`),
  updateSpecialRules: (id, rules) => put(`/api/league/${id}/special-rules`, { rules }),
  // ---- Issue #751 P3：把联盟省/市 adcode 回填给「两 adcode 均为空」的参赛球队（默认值语义，
  //      绝不覆盖；幂等可重复执行）。响应 data：{leagueId, leagueAdcodes, updated[], skipped[],
  //      updatedCount, skippedCount}；联盟无 adcode 时后端 400（region.league.no-adcode） ----
  syncTeamRegions: (id) => post(`/api/league/${id}/sync-team-regions`, {}).then((r) => r?.data ?? r)
};

// 球队负责人管理（建盟链路批次：指派球队管理员；受限角色仅本队；无主球队由超管/租管指派，Issue #318）
export const teamManagerApi = {
  list: (teamId) => getData(`/api/team/${teamId}/managers`).then((d) => d ?? []),
  assign: (teamId, userId) => post(`/api/team/${teamId}/managers`, { userId }),
  remove: (teamId, userId) => del(`/api/team/${teamId}/managers/${userId}`)
};

export const regionApi = {
  chinaChildren: (parentAdcode) =>
    getData(
      parentAdcode
        ? `/api/region/china/children?parentAdcode=${encodeURIComponent(parentAdcode)}`
        : '/api/region/china/children'
    ).then((data) => data ?? []),
  // Issue #751 P1/P2：中国七大区分组目录（静态，不查库；不含 ALL）→ [{code,name,provinceAdcodes[]}]
  chinaGroups: () => getData('/api/region/china/groups').then((data) => data ?? [])
};

export const stadiumApi = {
  list: (params) => fetchList('/api/stadium/list', params),
  geoJson: () => getData('/api/stadium/geojson'),
  nearby: (lng, lat, radiusMeters = 50000) =>
    getData(`/api/stadium/nearby?lng=${lng}&lat=${lat}&radiusMeters=${radiusMeters}`),
  get: (id) => getData(`/api/stadium/${id}`),
  create: (data) => post('/api/stadium/create', data),
  update: (id, data) => put(`/api/stadium/update/${id}`, data),
  delete: (id) => del(`/api/stadium/delete/${id}`)
};

export const teamApi = {
  list: (params) => fetchList('/api/team/list', params),
  selectOptions: () => get('/api/team/select-options').then((r) => r?.data ?? []),
  // Issue #873：门户公开口径（正式球队 + 当前账号可用的快速球队；用于快速记录/回顾显示球队名）
  selectOptionsPublic: () => request('/api/team/select-options', PUBLIC_READ_OPTIONS).then((r) => r?.data ?? []),
  get: (id) => getData(`/api/team/${id}`),
  getPublic: (id) => fetchPublicData(`/api/team/${id}`),
  create: (data) => post('/api/team/create', data),
  update: (id, data) => put(`/api/team/update/${id}`, data),
  delete: (id) => del(`/api/team/delete/${id}`)
};

// ---- MY TEAM（Issue #39）：门户管理域读取封装 ----
// 门户路径 /{tenant}/my-team 不在 request.js 的 isManageContext()（只认 /{tenant}/admin）内，
// 故此处显式带 X-Scope-Context: manage（buildHeaders 的 ...custom 允许覆盖），
// 让后端走窄域过滤：只回本人可见球队/球员。失败口径与 fetchListResult 一致（无 toast，error 显性化）。
const MY_TEAM_MANAGE_HEADERS = { 'X-Scope-Context': 'manage' };

function myTeamQueryUrl(url, params) {
  if (!params || !Object.keys(params).length) return url;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  if (!qs) return url;
  return url + (url.includes('?') ? '&' : '?') + qs;
}

async function fetchManageListResult(url, params) {
  try {
    const data = (await request(myTeamQueryUrl(url, params), { method: 'GET', headers: MY_TEAM_MANAGE_HEADERS })).data;
    // 任务 #67：透传 meta（如 player-stats 的 statsScope 来源标签摘要），缺省 null
    return { list: data?.list ?? [], total: data?.total ?? 0, meta: data?.meta ?? null, error: null };
  } catch (e) {
    if (isAuthSessionError(e)) return { list: [], total: 0, error: null };
    return { list: [], total: 0, error: e?.message ?? '加载失败' };
  }
}

/** 本人可管理球队清单（MY TEAM 球队切换器唯一权威来源）。失败 toast 并回 null，与空数组区分。 */
export async function myManagedTeams() {
  try {
    const data = (await request('/api/team/my-managed', { method: 'GET', headers: MY_TEAM_MANAGE_HEADERS })).data;
    return Array.isArray(data) ? data : [];
  } catch (e) {
    if (isAuthSessionError(e)) return null;
    ElMessage.error(e?.message ?? '加载失败');
    return null;
  }
}

/** MY TEAM 快速球队（Issue #873）：仅归属球队可用可见的虚拟对阵球队；创建/清单均走 manage 域。 */
export const quickTeamApi = {
  list: async (ownerTeamId) => {
    const data = (await request(`/api/team/${ownerTeamId}/quick-teams`, { method: 'GET', headers: MY_TEAM_MANAGE_HEADERS })).data;
    return Array.isArray(data) ? data : [];
  },
  create: async (ownerTeamId, name) => {
    const res = await post(`/api/team/${ownerTeamId}/quick-teams`, { name }, MY_TEAM_MANAGE_HEADERS);
    return res?.data ?? null;
  }
};

/** 球队球员数据页（LEFT JOIN 名册：total 恒为当前名册数，含无纪录者；率值为字符串）。
 * 任务 #806：statsScope 口径显式切换（'private'=仅私人赛事 / 'official'=仅正式赛事）随 params 透传。 */
export function teamPlayerStats(teamId, params = {}) {
  const query = { ...params };
  if (Array.isArray(query.eventIds)) query.eventIds = query.eventIds.length ? query.eventIds.join(',') : undefined;
  if (Array.isArray(query.years)) query.years = query.years.length ? query.years.join(',') : undefined;
  return fetchManageListResult(`/api/team/${teamId}/player-stats`, query);
}

/** 本队赛事报名清单（manage 域），供数据页赛事筛选选项。失败回 null。 */
export async function myTeamRegistrations(teamId) {
  try {
    const data = (await request(`/api/team/${teamId}/event-registrations`, { method: 'GET', headers: MY_TEAM_MANAGE_HEADERS })).data;
    return Array.isArray(data) ? data : [];
  } catch (e) {
    if (isAuthSessionError(e)) return null;
    return null;
  }
}

export const lineupTemplateApi = {
  listPage: (params) => fetchList('/api/lineup-template/list', params),
  list: (teamId) => getData(`/api/team/${teamId}/lineup-template/list`),
  get: (teamId, templateId) => getData(`/api/team/${teamId}/lineup-template/${templateId}`),
  create: (teamId, data) => post(`/api/team/${teamId}/lineup-template/create`, data),
  update: (teamId, templateId, data) => put(`/api/team/${teamId}/lineup-template/update/${templateId}`, data),
  delete: (teamId, templateId) => del(`/api/team/${teamId}/lineup-template/delete/${templateId}`),
  copyFromGame: (teamId, data) => post(`/api/team/${teamId}/lineup-template/copy-from-game`, data)
};

export const personnelChangeApi = {
  list: (params) => fetchList('/api/personnel-change/list', params),
  create: (data) => post('/api/personnel-change/create', data)
};

export const highlightMomentApi = {
  list: (params) => fetchList('/api/highlight-moment/list', params),
  create: (data) => post('/api/highlight-moment/create', data),
  update: (id, data) => put(`/api/highlight-moment/update/${id}`, data),
  delete: (id) => del(`/api/highlight-moment/delete/${id}`)
};

/** 阵容选人池（Issue #310）：restricted=true 时 players=报名名单球员；false 时=该队 current 全量在役。
 * Issue #873：按门户公开口径读取（正式球队公开名册 / 归属球队快速球队虚拟球员），不触发管理域 403。 */
export async function fetchRosterPlayers(eventId, teamId) {
  const d = await fetchPublicData(`/api/event/${eventId}/teams/${teamId}/roster-players`);
  if (d == null) return { restricted: null, players: [], failed: true };
  return { restricted: d.restricted === true, players: d.players ?? [] };
}

/** 录入选人入口（受限赛事自动收敛为报名名单；未受限/加载失败回落全量在役行）。 */
export async function fetchEntryPool(eventId, teamId) {
  if (eventId != null && eventId !== '') {
    const pool = await fetchRosterPlayers(eventId, teamId);
    if (pool.restricted === true) return pool.players;
    // 未受限：回落 /player/list 全量球员行（含头像等完整字段，录入页卡片渲染依赖）；
    // 加载失败：同样回落全量（门②仍兜底），避免录入选人不可用
  }
  return fetchPlayersByTeam(teamId);
}

export const coachApi = {
  list: (params) => fetchList('/api/coach/list', params),
  selectOptions: () => get('/api/coach/select-options').then((r) => r?.data ?? []),
  get: (id) => getData(`/api/coach/${id}`),
  create: (data) => post('/api/coach/create', data),
  update: (id, data) => put(`/api/coach/update/${id}`, data),
  delete: (id) => del(`/api/coach/delete/${id}`)
};

export const playerApi = {
  selectOptions: () => get('/api/player/select-options').then((r) => r?.data ?? []),
  teamOptions: (teamId) => get(`/api/player/team-options?teamId=${encodeURIComponent(String(teamId))}`).then((r) => r?.data ?? []),
  // options.scope === 'manage'（MY TEAM 门户）：显式带 X-Scope-Context: manage 走窄域过滤；
  // 默认路径行为与既有契约完全一致（fetchList + toast）。
  list: (params, options) => {
    const query = { ...params };
    if (query.teamId === undefined || query.teamId === null || query.teamId === '') delete query.teamId;
    if (Array.isArray(query.ids) && query.ids.length) query.ids = query.ids.join(',');
    else delete query.ids;
    if (options?.scope === 'manage') {
      return fetchManageListResult('/api/player/list', query).then((r) => {
        if (r.error) ElMessage.error(r.error);
        return { list: r.list, total: r.total };
      });
    }
    return fetchList('/api/player/list', query);
  },
  // Issue #873：按门户公开口径按 ids 补全球员信息（正式球员公开；虚拟球员仅归属球队上下文可见）
  listByIds: (ids) =>
    ids.length
      ? fetchPublicListResult('/api/player/list', { ids: ids.join(',') }).then(({ list, total }) => ({ list, total }))
      : Promise.resolve({ list: [], total: 0 }),
  checkFullNameDuplicate: async (name, excludeId) => {
    const trimmed = name.trim();
    if (!trimmed) return { duplicate: false };
    const query = new URLSearchParams({ name: trimmed });
    if (excludeId != null) query.set('excludeId', String(excludeId));
    const { data, error } = await fetchResult(`/api/player/check-full-name?${query}`);
    if (error || !data) return { duplicate: false };
    return { duplicate: !!data.duplicate };
  },
  get: (id) => getData(`/api/player/${id}`),
  getStats: (id, params) => getData(`/api/player/${id}/stats`, params),
  getStatsBySeason: (id, params) => getData(`/api/player/${id}/stats/by-season`, params).then((data) => data ?? []),
  getGameLog: (id, options) => {
    const params = { limit: options?.limit ?? 30 };
    if (options?.gameMode) params.gameMode = options.gameMode;
    return getData(`/api/player/${id}/stats/game-log`, params).then((data) => data ?? []);
  },
  drillDownBatting: (id, params) => fetchList(`/api/player/${id}/stats/drill-down/batting`, params),
  drillDownPitching: (id, params) => fetchList(`/api/player/${id}/stats/drill-down/pitching`, params),
  drillDownFielding: (id, params) => fetchList(`/api/player/${id}/stats/drill-down/fielding`, params),
  create: (data) => post('/api/player/create', data),
  // Issue #873：私人快速记录虚拟球员建档（player_scope=quick，不进正式名册/档案，仅该场私人比赛可见）
  createQuickTemp: (gameId, data) => post(`/api/game/${gameId}/quick-temp-player`, data),
  update: (id, data) => put(`/api/player/update/${id}`, data),
  delete: (id) => del(`/api/player/delete/${id}`),
  removeFromTeam: (id, teamId) => post(`/api/player/remove-from-team/${id}`, { teamId }),
  restore: (id) => post(`/api/player/restore/${id}`, {}),
  deleteBatch: (ids) => post('/api/player/delete-batch', { ids }),
  releaseClaim: (id) => post(`/api/account/player-profile/${id}/release-claim`, {}),
  import: async (data) => (await post('/api/player/import', data)).data
};

// --- playerApi 辅助（缓存/全量/按队拉取） ---

const PLAYERS_BY_TEAM_TTL = 30000;
const playersByTeamCache = new Map();
const playersByTeamInflight = new Map();

export async function fetchPlayersByTeam(teamId) {
  const cached = playersByTeamCache.get(teamId);
  if (cached && Date.now() - cached.ts < PLAYERS_BY_TEAM_TTL) return cached.data;
  let inflight = playersByTeamInflight.get(teamId);
  if (!inflight) {
    inflight = (async () => {
      const list = [];
      let page = 1;
      let failed = false;
      while (page <= 200) {
        // Issue #873：正式球队名册公开读取；快速球队返回归属球队虚拟球员（后端按当前账号鉴权）
        const { list: pageList, total, error } = await fetchPublicListResult('/api/player/list', { teamId, page, pageSize: 100 });
        if (error) {
          failed = true;
          break;
        }
        const rows = pageList ?? [];
        list.push(...rows);
        if (list.length >= (total ?? 0) || rows.length < 100) break;
        page += 1;
      }
      // H32：背号严格归属球队注册段；快速球队虚拟球员无 teamEntries，回退档案自身背号
      for (const item of list) {
        const entry = (item.teamEntries ?? []).find((e) => Number(e.teamId) === Number(teamId) && e.current);
        item.number = entry ? entry.number ?? null : (item.number ?? null);
      }
      if (!failed) playersByTeamCache.set(teamId, { data: list, ts: Date.now() });
      return list;
    })();
    inflight.finally(() => {
      playersByTeamInflight.delete(teamId);
    });
    playersByTeamInflight.set(teamId, inflight);
  }
  return inflight;
}

export async function fetchAllLeagues() {
  const { list } = await fetchAllPages('/api/league/list');
  return list;
}

export async function fetchAllStadiums() {
  const { list } = await fetchAllPages('/api/stadium/list');
  return list;
}

export async function fetchAllPlayers(params) {
  const { list } = await fetchAllPages('/api/player/list', params);
  return list;
}

export async function fetchGamesByTeam(teamId) {
  const { list, error } = await fetchAllPages('/api/game/list', { teamId });
  if (error) throw new Error(error);
  return list;
}

export const eventApi = {
  list: (params) => fetchList('/api/event/list', params),
  get: (id) => getData(`/api/event/${id}`),
  create: (data) => post('/api/event/create', data),
  update: (id, data) => put(`/api/event/update/${id}`, data),
  delete: (id) => del(`/api/event/delete/${id}`),
  importGameResult: (id, data) => post(`/api/event/${id}/import-game-result`, data),
  // 赛事积分榜 + 淘汰赛对阵（Issue #665）
  getTournament: (id) => getData(`/api/event/${id}/tournament`)
};

// 电子秩序册（Issue #310）：赛事参赛登记（办赛方侧）与球队报名（球队侧）
export const eventRegistrationApi = {
  invite: (eventId, data) => post(`/api/event/${eventId}/teams/invite`, data ?? {}).then((r) => r?.data ?? {}),
  listEventTeams: (eventId) => getData(`/api/event/${eventId}/teams`).then((d) => d ?? []),
  // 赛事可邀请球队（Issue #315）：本租户全部未删球队（不受管理域过滤），供办赛方邀请
  invitableTeams: (eventId) => getData(`/api/event/${eventId}/team-options`).then((d) => d ?? []),
  // 排赛候选球队（Issue #318 决策 8/11）：报名制或已有参赛记录→仅已确认且锁定名单；历史无参赛记录赛事→本租户全量
  gameTeamOptions: (eventId) => getData(`/api/event/${eventId}/game-team-options`).then((d) => d ?? []),
  remove: (eventId, teamId) => post(`/api/event/${eventId}/teams/${teamId}/remove`, {}),
  lock: (eventId, teamId) => post(`/api/event/${eventId}/teams/${teamId}/lock`, {}),
  unlock: (eventId, teamId) => post(`/api/event/${eventId}/teams/${teamId}/unlock`, {}),
  roster: (eventId, teamId) => getData(`/api/event/${eventId}/teams/${teamId}/roster`).then((d) => d ?? []),
  myRegistrations: (teamId) => getData(`/api/team/${teamId}/event-registrations`).then((d) => d ?? []),
  confirm: (eventId, teamId) => post(`/api/event/${eventId}/teams/${teamId}/confirm`, {}),
  decline: (eventId, teamId) => post(`/api/event/${eventId}/teams/${teamId}/decline`, {}),
  // 撤销报名（球队侧自助退赛，Issue #310 延伸）：仅已确认且本队尚无已开赛比赛
  withdraw: (eventId, teamId) => post(`/api/event/${eventId}/teams/${teamId}/withdraw`, {}),
  submitRoster: (eventId, teamId, playerIds) => put(`/api/event/${eventId}/teams/${teamId}/roster`, { playerIds }),
  // 小组赛分组（Issue #665）：groupCode 传 null 清除分组
  updateGroup: (eventId, teamId, groupCode) => put(`/api/event/${eventId}/teams/${teamId}/group`, { groupCode })
};

// 赛事荣誉（Issue #307）：赛事结束后读取系统推荐/保存最佳阵容与个人奖项
export const eventHonorsApi = {
  // 用原始 get（抛错）而非 getData：需在页面区分「赛事未结束 400」与通用加载失败，
  // 且避免 getData 的全局「加载失败」toast 抢占页面的专用提示。
  get: async (eventId) => (await get(`/api/event/${eventId}/honors`)).data ?? null,
  save: (eventId, data) => put(`/api/event/${eventId}/honors`, data),
  // 公开分享开关（Issue #832）：管理端读取/保存；公开页免登录读取（未公开 403）
  getShare: async (eventId) => (await get(`/api/event/${eventId}/honors/share`)).data ?? null,
  saveShare: async (eventId, enabled) =>
    (await put(`/api/event/${eventId}/honors/share`, { enabled })).data ?? null,
  getPublic: async (eventId) => (await get(`/api/event/${eventId}/honors/public`)).data ?? null
};

// 赛前阵容提交（电子打序单）：球队侧列表/上下文/保存 + 办赛方读取
export const teamLineupApi = {
  listGames: (teamId, eventId) => getData(`/api/team/${teamId}/lineup-games`, { eventId }),
  getContext: (teamId, gameId) => getData(`/api/team/${teamId}/lineup-games/${gameId}`),
  save: (teamId, gameId, data) => put(`/api/team/${teamId}/lineup-games/${gameId}`, data),
  // 办赛方读取用 fetchResult：失败时不弹全局提示，由阵容页决定是否降级
  listSubmissions: (gameId) => fetchResult(`/api/game/${gameId}/lineup-submissions`)
};

export const gameApi = {
  list: (params) => {
    const query = typeof params === 'number' ? { eventId: params } : params;
    const out = {};
    if (query?.eventId != null) out.eventId = query.eventId;
    if (query?.eventIds?.length) out.eventIds = query.eventIds.join(',');
    if (query?.years?.length) out.years = query.years.join(',');
    if (query?.teamId != null) out.teamId = query.teamId;
    // #751 P2 region：门户大区/省份过滤（白名单透传；ALL/空由调用方 regionQuery() 过滤掉）
    if (query?.region != null) out.region = query.region;
    if (query?.provinceAdcode != null) out.provinceAdcode = query.provinceAdcode;
    if (query?.page != null) out.page = query.page;
    if (query?.pageSize != null) out.pageSize = query.pageSize;
    if (query?.sortProp != null) out.sortProp = query.sortProp;
    if (query?.sortOrder != null) out.sortOrder = query.sortOrder;
    return fetchList('/api/game/list', Object.keys(out).length ? out : undefined);
  },
  get: (id) => getData(`/api/game/${id}`),
  create: (data) => post('/api/game/create', data),
  update: (id, data) => put(`/api/game/update/${id}`, data),
  delete: (id) => del(`/api/game/delete/${id}`),
  saveLive: (id, data) => post(`/api/game/${id}/save-live`, data),
  substitutions: (id) => fetchList(`/api/game/${id}/substitutions`),
  listFieldingPositions: async (id) => {
    const { list } = await fetchListResult(`/api/game/${id}/fielding-positions`);
    return list;
  },
  reconstructEarnedRuns: (id, data) => post(`/api/game/${id}/earned-runs/reconstruct`, data),
  listEarnedRunPlayKeys: async (id) =>
    (await get(`/api/game/${id}/earned-runs/play-keys`))?.data?.keys ?? [],
  listEarnedRunDecisions: (id) => fetchResult(`/api/game/${id}/earned-runs/decisions`),
  overrideEarnedRunDecision: (id, decisionId, data) =>
    put(`/api/game/${id}/earned-runs/decisions/${decisionId}`, data),
  reassignEarnedRunDecision: (id, decisionId, data) =>
    post(`/api/game/${id}/earned-runs/decisions/${decisionId}/reassign`, data),
  voidEarnedRunDecision: (id, decisionId, data) =>
    post(`/api/game/${id}/earned-runs/decisions/${decisionId}/void`, data),
  revokeEarnedRunDecisionAdjustment: (id, adjustmentId) =>
    post(`/api/game/${id}/earned-runs/decision-adjustments/${adjustmentId}/revoke`, {}),
  listPitcherRunTotals: (id) => fetchResult(`/api/game/${id}/earned-runs/pitchers`),
  overridePitcherRuns: (id, playerId, data) =>
    put(`/api/game/${id}/earned-runs/pitchers/${playerId}/override`, data),
  revokePitcherRunOverride: (id, overrideId) =>
    post(`/api/game/${id}/earned-runs/overrides/${overrideId}/revoke`, {}),
  transferPitcher: (id, data) => post(`/api/game/${id}/pitcher-transfers`, data),
  deletePitcherTransferSource: (id, transferId) =>
    post(`/api/game/${id}/pitcher-transfers/${transferId}/delete-source`, {}),
  previewIdentityTransfer: (id, sourcePlayerId, targetPlayerId) => {
    const query = new URLSearchParams({
      sourcePlayerId: String(sourcePlayerId),
      targetPlayerId: String(targetPlayerId)
    });
    return fetchResult(`/api/game/${id}/identity-transfers/preview?${query}`);
  },
  transferIdentity: (id, data) => post(`/api/game/${id}/identity-transfers`, data),
  deleteIdentityTransferSource: (id, transferId) =>
    post(`/api/game/${id}/identity-transfers/${transferId}/delete-source`, {}),
  listFieldingAdjustments: (id) => fetchResult(`/api/game/${id}/fielding-adjustments`),
  listFieldingAdjustmentCandidates: (id) =>
    fetchResult(`/api/game/${id}/fielding-adjustments/candidates`),
  listRevisionAudit: (id) => fetchResult(`/api/game/${id}/revision-audit`),
  compareStatBase: (id) => fetchResult(`/api/game/${id}/stat-base/compare`),
  listStatAdjustments: (id) => fetchResult(`/api/game/${id}/adjustments`),
  checkStatRowDelete: (id, statId) =>
    fetchResult(`/api/game/${id}/stat-rows/${statId}/delete-check`),
  createFieldingAdjustment: (id, data) => post(`/api/game/${id}/fielding-adjustments`, data),
  revokeFieldingAdjustment: (id, adjustmentId) =>
    post(`/api/game/${id}/fielding-adjustments/${adjustmentId}/revoke`, {}),
  getLiveSnapshot: async (id) => {
    const { data } = await fetchResult(`/api/game/${id}/live-snapshot?_t=${Date.now()}`);
    return data?.snapshotJson ?? '';
  },
  saveLiveSnapshot: (id, snapshotJson, allowEvidenceShrink) => post(`/api/game/${id}/live-snapshot`, { snapshotJson, allowEvidenceShrink }),
  // 电子秩序册（Issue #310）门①：阵容专用保存（受限赛事校验阵容球员 ⊆ 报名名单）
  saveLineup: (id, snapshotJson) => post(`/api/game/${id}/lineup-snapshot`, { snapshotJson }),
  saveResult: (id, data) => post(`/api/game/${id}/save-result`, data),
  // 任务 #70（数据边界二期）：快录新建私人比赛（MY TEAM 入口）——主队/对手必填，时间/场地可选；
  // 返回 {id, eventId}（跳 AdminLiveGameQuickRecord 需双参数 events/:eventId/games/:gameId/quick）
  createPrivate: (data) => post('/api/game/private', data),
  // 快录删除私人比赛（MY TEAM 私人纪录）：仅本队归属的 team_private 赛事比赛（服务层归属队守卫）
  deletePrivate: (id) => del(`/api/game/private/${id}`),
  // MY TEAM 私人纪录分区（manage 域）：{eventId, privateEventName, games[], opponentOptions[]}
  // 未建过私人赛事时 eventId=null、games=[]（后端 lazy 创建只在 POST /game/private 触发）
  myTeamPrivateGames: (teamId) =>
    request(`/api/team/${teamId}/private-games`, { method: 'GET', headers: MY_TEAM_MANAGE_HEADERS }).then((r) => r?.data ?? null),
  // #770：本队私人赛事球员逐场日志（manage 域），DTO 与 /player/{id}/stats/game-log 同形；
  // 返回纯数组（Result<List<...>> 解包，非数组兜底 []，失败由 request 抛出交调用方展示）
  myTeamPrivatePlayerGameLog: (teamId, { playerId, limit = 30, gameMode } = {}) => {
    const params = { playerId, limit };
    if (gameMode) params.gameMode = gameMode;
    return request(myTeamQueryUrl(`/api/team/${teamId}/private-player-game-log`, params), {
      method: 'GET',
      headers: MY_TEAM_MANAGE_HEADERS
    }).then((r) => (Array.isArray(r?.data) ? r.data : []));
  },
  // 任务 #806：MY TEAM 联盟口径逐场比赛列表（manage 域）：PageResult {list,total}，
  // 行含 id/eventId/eventName/gameTime/status/homeTeamId/awayTeamId/homeScore/awayScore/isHome/opponentId/opponentName（含全部状态）
  myTeamOfficialGames: (teamId, params = {}) =>
    fetchManageListResult(`/api/team/${teamId}/official-games`, params)
};

export const gameStatsApi = {
  listByGame: (gameId) => fetchList(`/api/game/${gameId}/stats`),
  create: (data) => post('/api/game/stats/create', data),
  update: (id, data) => put(`/api/game/stats/update/${id}`, data),
  delete: (id) => del(`/api/game/stats/delete/${id}`)
};

// 统计榜参数序列化（与编译产物逐字一致）
// #751 P2 region：region/provinceAdcode 白名单透传（P2 起门户统计榜按区收窄）
function statsQuery(params) {
  const parts = [];
  if (params?.eventId != null) parts.push(`eventId=${params.eventId}`);
  if (params?.eventIds?.length) parts.push(`eventIds=${params.eventIds.join(',')}`);
  if (params?.years?.length) parts.push(`years=${params.years.join(',')}`);
  if (params?.teamIds?.length) parts.push(`teamIds=${params.teamIds.join(',')}`);
  else if (params?.teamId != null) parts.push(`teamId=${params.teamId}`);
  if (params?.region) parts.push(`region=${encodeURIComponent(params.region)}`);
  if (params?.provinceAdcode) parts.push(`provinceAdcode=${encodeURIComponent(params.provinceAdcode)}`);
  if (params?.playerName) parts.push(`playerName=${encodeURIComponent(params.playerName)}`);
  if (params?.position) parts.push(`position=${encodeURIComponent(params.position)}`);
  if (params?.homeAway) parts.push(`homeAway=${encodeURIComponent(params.homeAway)}`);
  if (params?.batterHand) parts.push(`batterHand=${encodeURIComponent(params.batterHand)}`);
  if (params?.pitcherHand) parts.push(`pitcherHand=${encodeURIComponent(params.pitcherHand)}`);
  if (params?.gameMode) parts.push(`gameMode=${encodeURIComponent(params.gameMode)}`);
  if (params?.minOuts != null) parts.push(`minOuts=${params.minOuts}`);
  // #763 上榜条件开关：默认开启（缺省不传 = 后端 true）；仅取消勾选时显式传 false
  if (params?.applyQualification === false) parts.push('applyQualification=false');
  if (params?.page != null) parts.push(`page=${params.page}`);
  if (params?.pageSize != null) parts.push(`pageSize=${params.pageSize}`);
  if (params?.sortProp) parts.push(`sortProp=${encodeURIComponent(params.sortProp)}`);
  if (params?.sortOrder) parts.push(`sortOrder=${encodeURIComponent(params.sortOrder)}`);
  return parts.length ? '?' + parts.join('&') : '';
}

function standingsQuery(params) {
  const parts = [];
  if (params?.eventIds?.length) parts.push(`eventIds=${params.eventIds.join(',')}`);
  if (params?.years?.length) parts.push(`years=${params.years.join(',')}`);
  if (params?.gameMode) parts.push(`gameMode=${encodeURIComponent(params.gameMode)}`);
  // 任务 #815 评审 Major 1：teamId 行级过滤（战绩卡只取本队行）
  if (params?.teamId != null) parts.push(`teamId=${params.teamId}`);
  // #751 P2 region：积分榜按区收窄
  if (params?.region) parts.push(`region=${encodeURIComponent(params.region)}`);
  if (params?.provinceAdcode) parts.push(`provinceAdcode=${encodeURIComponent(params.provinceAdcode)}`);
  if (params?.page != null) parts.push(`page=${params.page}`);
  if (params?.pageSize != null) parts.push(`pageSize=${params.pageSize}`);
  return parts.length ? '?' + parts.join('&') : '';
}

export const statsApi = {
  getBatting: (params) => getData(`/api/stats/leaders/batting${statsQuery(params)}`),
  getPitching: (params) => getData(`/api/stats/leaders/pitching${statsQuery(params)}`),
  getFielding: (params) => getData(`/api/stats/leaders/fielding${statsQuery(params)}`),
  getFieldingPositions: (params) => getData(`/api/stats/leaders/fielding-positions${statsQuery(params)}`),
  getStandings: (params) => getData(`/api/stats/standings${standingsQuery(params)}`),
  getTeamBatting: (params) => getData(`/api/stats/leaders/team-batting${statsQuery(params)}`),
  getTeamPitching: (params) => getData(`/api/stats/leaders/team-pitching${statsQuery(params)}`),
  getTeamFielding: (params) => getData(`/api/stats/leaders/team-fielding${statsQuery(params)}`),
  getStarTopList: (params) => {
    const parts = [];
    if (params?.eventId != null) parts.push(`eventId=${params.eventId}`);
    if (params?.eventIds?.length) parts.push(`eventIds=${params.eventIds.join(',')}`);
    if (params?.years?.length) parts.push(`years=${params.years.join(',')}`);
    if (params?.gameMode) parts.push(`gameMode=${encodeURIComponent(params.gameMode)}`);
    // #751 P2 region：明星球员榜按区收窄
    if (params?.region) parts.push(`region=${encodeURIComponent(params.region)}`);
    if (params?.provinceAdcode) parts.push(`provinceAdcode=${encodeURIComponent(params.provinceAdcode)}`);
    if (params?.limit != null) parts.push(`limit=${params.limit}`);
    if (params?.includeMetrics?.length) parts.push(`includeMetrics=${encodeURIComponent(params.includeMetrics.join(','))}`);
    return getData(`/api/stats/star/toplist${parts.length ? `?${parts.join('&')}` : ''}`);
  }
};

export const hitSprayApi = {
  save: (data) => post('/api/hit-spray', data),
  saveBatch: (data) => post('/api/hit-spray/batch', data),
  getByGame: (gameId) => get(`/api/hit-spray/game/${gameId}`),
  getByPlayerAndGame: (playerId, gameId) => get(`/api/hit-spray/player/${playerId}/game/${gameId}`),
  getByTeamAndGame: (teamId, gameId) => get(`/api/hit-spray/team/${teamId}/game/${gameId}`)
};
