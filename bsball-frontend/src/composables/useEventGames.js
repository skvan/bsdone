// 门户赛事数据组合式 —— 行为移植自编译产物 useEventGames chunk（逐字）
import { computed, ref, onMounted, watch } from 'vue';
import { fetchResult, fetchAllPages } from '../api/request';
// #751 P2 region：门户赛程按大区收窄（仅比赛列表带 region；队伍/赛事选项仍全区）
import { usePortalRegion } from './usePortalRegion';

// 从赛事/比赛记录提取年份（入口 S）
export function getEventYear(item) {
  const text = item.gameday || item.gameTime || '';
  if (!text) return null;
  const year = parseInt(String(text).slice(0, 4), 10);
  return isNaN(year) ? null : year;
}

const GAME_STATUSES = ['scheduled', 'live', 'final', 'postponed', 'cancelled'];

function normalizeGameStatus(value) {
  if (value == null || String(value).trim() === '') return 'scheduled';
  const lower = String(value).trim().toLowerCase();
  return GAME_STATUSES.includes(lower) ? lower : 'scheduled';
}

// 赛事/比赛/球队全量加载（入口 M）
export function useEventGames() {
  const loading = ref(true);
  const error = ref(null);
  const events = ref([]);
  const gamesWithMeta = ref([]);
  const teamsFull = ref([]);
  // #751 P2 region：URL 是运行时真相（进入页面先同步，避免跨页脏态）
  const { regionQuery, syncFromRoute, store: regionStore } = usePortalRegion();
  syncFromRoute();
  // #751 P2 评审 M1：请求序列号——并发/乱序时只让「最后一次选择」的响应落地（过期响应整包丢弃）
  let reqSeq = 0;
  async function load() {
    const seq = ++reqSeq;
    loading.value = true;
    error.value = null;
    try {
      // #751 P2 region：仅比赛列表带大区；/api/team/select-options 与 /api/event/list 不加
      const [gamesRes, teamsRes, eventsRes] = await Promise.all([
        fetchAllPages('/api/game/list', { ...regionQuery() }),
        fetchResult('/api/team/select-options'),
        fetchAllPages('/api/event/list', {})
      ]);
      if (gamesRes.error) throw new Error(gamesRes.error);
      if (teamsRes.error) throw new Error(teamsRes.error);
      if (eventsRes.error) throw new Error(eventsRes.error);
      // 过期响应（请求期间用户又切了大区/清除了大区）直接丢弃，避免旧大区数据覆盖新选择
      if (seq !== reqSeq) return;
      const teams = teamsRes.data ?? [];
      teamsFull.value = teams;
      const teamNameById = Object.fromEntries(teams.map((t) => [t.id, t.name]));
      gamesWithMeta.value = gamesRes.list.map((g) => ({ ...g, homeName: teamNameById[g.homeTeamId], awayName: teamNameById[g.awayTeamId] }));
      // #751 P2 region：选区内没有比赛的赛事不展示（赛事目录本身仍全区拉取，不影响其他调用方）
      // 评审 n9：作用域判定统一用「参数对象非空」而不是单看 region 字段（只选省份同样算收窄）
      const scoped = Object.keys(regionQuery()).length > 0;
      const eventsWithGames = scoped
        ? (() => {
            const activeEventIds = new Set(gamesRes.list.map((g) => g.eventId));
            return eventsRes.list.filter((ev) => activeEventIds.has(ev.id));
          })()
        : eventsRes.list;
      events.value = eventsWithGames.sort((a, b) => {
        const left = a.startDate || '';
        return (b.startDate || '').localeCompare(left);
      });
    } catch (e) {
      // 过期请求的失败不落地（否则会把最新一次请求的 error 写成旧请求的报错）
      if (seq !== reqSeq) return;
      error.value = e?.message ?? '加载失败';
    } finally {
      // 只有最后一次请求负责复位加载态：过期请求的 finally 不能提前关掉新请求的 loading
      if (seq === reqSeq) loading.value = false;
    }
  }
  onMounted(load);
  // #751 P2 评审 M1：大区/省份变更（含 Scope bar 的「查看全部大区」）立即回退/重取全量
  // —— 本文件为行为保真移植件，此处是按区接线的登记性偏离，除 region 外不改变原有语义。
  watch(
    () => [regionStore.region, regionStore.provinceAdcode],
    () => {
      // 评审 M1：加载期间的切换/清除不再丢弃（旧实现 `if (loading.value) return` 会把选择吞掉，
      // 导致「URL 已清空、无指示条，但列表仍是旧大区数据」的静默错配）；
      // 这里总是重新发起请求，由 reqSeq 保证最后一次选择胜出、过期响应不回写。
      void load();
    }
  );
  return { loading, error, events, gamesWithMeta, teamsFull, retry: load, isFiltered: computed(() => regionStore.isFiltered) };
}

// 按赛事分组 + 多维过滤（入口 T）
export function computeEventGroups(eventsRef, gamesRef, eventIdRef, yearsRef, teamIdsRef, statusRef, gameModeRef) {
  return computed(() => {
    const byEvent = new Map();
    eventsRef.value.forEach((ev) => byEvent.set(ev.id, { ...ev, games: [] }));
    let list = gamesRef.value;
    if (eventIdRef.value) list = list.filter((g) => g.eventId === eventIdRef.value);
    if (yearsRef?.value && yearsRef.value.length > 0) {
      const years = yearsRef.value;
      list = list.filter((g) => {
        const year = getEventYear(g);
        return year != null && years.includes(year);
      });
    }
    if (teamIdsRef?.value && teamIdsRef.value.length > 0) {
      const teamIds = new Set(teamIdsRef.value.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0));
      list = list.filter((g) => teamIds.has(g.homeTeamId) || teamIds.has(g.awayTeamId));
    }
    const status = statusRef?.value;
    if (status != null && status !== '') list = list.filter((g) => normalizeGameStatus(g.status) === status);
    const gameMode = gameModeRef?.value;
    if (gameMode) list = list.filter((g) => (byEvent.get(g.eventId)?.gameMode || 'BASEBALL') === gameMode);
    list.forEach((g) => {
      const group = byEvent.get(g.eventId);
      if (group) group.games.push(g);
    });
    let groups = Array.from(byEvent.values());
    if (gameMode) groups = groups.filter((g) => g.games.length > 0);
    groups.sort((a, b) => {
      const left = a.startDate || '';
      return (b.startDate || '').localeCompare(left);
    });
    return groups;
  });
}
