<template>
  <section class="qbx" :data-state="loadState" :aria-label="t('admin.quickRecord.boxScoreTitle')">
    <div class="qbx__head">
      <span class="qbx__bar" aria-hidden="true"></span>
      <h3 class="qbx__title">{{ t('admin.quickRecord.boxScoreTitle') }}</h3>
    </div>

    <!-- 载入中（模块 chunk + 数据首次并行装载） -->
    <p v-if="loadState === 'loading'" class="qbx__hint" role="status">
      {{ t('admin.quickRecord.boxScoreLoading') }}
    </p>

    <!-- 装载失败（断网/离线暂存未同步等）：提示 + 重试 -->
    <div v-else-if="loadState === 'error'" class="qbx__fail" role="alert">
      <p class="qbx__hint qbx__hint--error">{{ loadErrorText || t('admin.quickRecord.boxScoreLoadFailed') }}</p>
      <button type="button" class="qbx__retry" @click="loadAll">
        {{ t('admin.quickRecord.retry') }}
      </button>
    </div>

    <!-- 记分表本体：完整版 GameDetailContent（赛后统计权威组件，页内滚动/表格内部横滚） -->
    <div v-else-if="contentComp && detail" class="qbx__content">
      <component
        :is="contentComp"
        :game="detail.game"
        :stats="detail.stats"
        :teams="detail.teams"
        :players-map="detail.playersMap"
        :batter-fields="detail.batterFields"
        :pitcher-fields="detail.pitcherFields"
        :fielding-fields="detail.fieldingFields"
        :decimal-places="detail.decimalPlaces"
        :rate-display-style="detail.rateDisplayStyle"
        :show-trailing-zeros="detail.showTrailingZeros"
      />
    </div>
  </section>
</template>

<script setup>
// #770 T4 赛后记分表：完赛并 final 保存后，页内渲染完整版记分表（GameDetailContent）。
// 组件与 legacy CSS 动态 import（不进主 chunk）；数据接线对齐完整版 GameDetail.js：
//   gameApi.get → gameStatsApi 数据端点（GET /api/game/{id}/stats）→ fetchPlayersByTeam→playersMap
//   → 两队信息（selectOptions 仅返回可见球队，不触发 /team/{id} 403；Issue #873）→ 缺员补集（playerApi.listByIds）→ listFieldingPositions 挂守位。
// 欄位設定 readFieldSettings/DEFAULT_*（与完整版同源同键，共用用户已保存的列配置）。
// 失败口径：模块 chunk 或任一必经请求失败 → 提示 + 重试；不做第二套表格。
import { shallowRef, ref, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { gameApi, teamApi, playerApi, fetchPlayersByTeam } from '../../../api/business.js';
import { fetchListResult } from '../../../api/request.js';
import { buildTeamPlayersMap, addTeamEntryPlayers } from '../../../utils/teamPlayersMap.js';
import { attachFieldingPositions } from '../../../utils/gameFieldingRows.js';
import {
  readFieldSettings,
  DEFAULT_BATTER_FIELDS,
  DEFAULT_PITCHER_FIELDS,
  DEFAULT_FIELDING_FIELDS
} from '../../../utils/gameDetailFieldSettingsStorage.js';

const props = defineProps({
  gameId: { type: [Number, String], required: true }
});

const { t } = useI18n();

// ── 欄位設定：与完整版 GameDetail.js 同参（decimalPlaces=2 / leadingZero / 不补零）──
const fieldSettings = readFieldSettings({
  defaultBatterFields: DEFAULT_BATTER_FIELDS,
  defaultPitcherFields: DEFAULT_PITCHER_FIELDS,
  defaultFieldingFields: DEFAULT_FIELDING_FIELDS,
  defaultDecimalPlaces: 2,
  defaultRateDisplayStyle: 'leadingZero',
  defaultShowTrailingZeros: false
});

const contentComp = shallowRef(null);
const detail = ref(null);
const loadState = ref('loading'); // loading | ready | error
const loadErrorText = ref('');
let loadSeq = 0; // 重试竞态守卫：过期响应一律丢弃

// 动态加载：组件模块 + legacy CSS 同 chunk 批次；模块 Promise 复用（重试不重复下载）
let contentModulePromise = null;
function loadContentModule() {
  if (!contentModulePromise) {
    contentModulePromise = Promise.all([
      import('../GameDetailContent.js'),
      import('../../../styles/legacy/game-detail.css')
    ]).then(([mod]) => mod.default)
      .catch((err) => {
        // M2：失败时清空缓存，下次重试重新 import——
        // 否则 rejected promise 永久缓存，重试钮拿到同一个失败结果，记分表死锁
        contentModulePromise = null;
        throw err;
      });
  }
  return contentModulePromise;
}

// 统计行取数：同一端点（GET /api/game/{id}/stats），但需错误透明——
// gameStatsApi.listByGame 走 fetchList 吞错回空，无法区分「失败」与「空数据」，
// 故此处用 fetchListResult 直接取同端点（business.js 未改动）。
async function fetchStatsRows(gid) {
  const { list, error } = await fetchListResult(`/api/game/${gid}/stats`);
  if (error) throw new Error(error);
  return list ?? [];
}

// 数据装配（对齐完整版 GameDetail.js 装载序列）
async function fetchDetail() {
  const gid = Number(props.gameId);
  const game = await gameApi.get(gid);
  if (!game) throw new Error(t('admin.quickRecord.boxScoreLoadFailed'));

  const statsRaw = await fetchStatsRows(gid);
  const [homePlayers, awayPlayers] = await Promise.all([
    game.homeTeamId ? fetchPlayersByTeam(game.homeTeamId) : Promise.resolve([]),
    game.awayTeamId ? fetchPlayersByTeam(game.awayTeamId) : Promise.resolve([])
  ]);
  // Issue #873：受限账号可能无权读对手球队（/team/{id} 403 会弹全局权限提示）——
  // 改用 selectOptions（只返回当前账号可见球队，无 403）；取不到的球队跳过，记分表回落 #id 展示
  const teamOptions = await teamApi.selectOptions().catch(() => []);
  const findTeam = (id) => (teamOptions ?? []).find((t) => Number(t?.id) === Number(id)) ?? null;
  const homeTeam = findTeam(game.homeTeamId);
  const awayTeam = findTeam(game.awayTeamId);

  // H33：playersMap 复合键（teamId:playerId）+ 单键兼容；补集按注册段生成按队副本
  const playersMap = buildTeamPlayersMap(homePlayers ?? [], game.homeTeamId, awayPlayers ?? [], game.awayTeamId);
  const missingIds = [...new Set(statsRaw.map((row) => row?.playerId).filter((id) => id != null && !playersMap[id]))];
  if (missingIds.length) {
    addTeamEntryPlayers(playersMap, (await playerApi.listByIds(missingIds)).list ?? []);
  }

  const fieldingPositions = await gameApi.listFieldingPositions(gid).catch(() => []);
  const stats = attachFieldingPositions(statsRaw, fieldingPositions ?? []);

  return {
    game,
    stats,
    teams: [homeTeam, awayTeam].filter(Boolean),
    playersMap,
    batterFields: fieldSettings.batterFields,
    pitcherFields: fieldSettings.pitcherFields,
    fieldingFields: fieldSettings.fieldingFields,
    decimalPlaces: fieldSettings.decimalPlaces,
    rateDisplayStyle: fieldSettings.rateDisplayStyle,
    showTrailingZeros: fieldSettings.showTrailingZeros
  };
}

async function loadAll() {
  const seq = ++loadSeq;
  loadState.value = 'loading';
  loadErrorText.value = '';
  try {
    const comp = await loadContentModule();
    if (seq !== loadSeq) return;
    contentComp.value = comp;
    const data = await fetchDetail();
    if (seq !== loadSeq) return;
    detail.value = data;
    loadState.value = 'ready';
  } catch (err) {
    if (seq !== loadSeq) return;
    loadErrorText.value = err?.message || t('admin.quickRecord.boxScoreLoadFailed');
    loadState.value = 'error';
  }
}

onMounted(() => {
  void loadAll();
});

onBeforeUnmount(() => {
  loadSeq += 1; // 在途响应作废
});
</script>

<style scoped>
/* ── 容器：录制卡内的赛后子卡（仅消费 --bs-* 令牌，深浅主题随 html.dark 翻转） ── */
.qbx {
  min-width: 0;
  margin-top: var(--bs-space-md);
  padding: var(--bs-space-md);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
}

.qbx__head {
  display: flex;
  align-items: center;
  gap: var(--bs-space-xs);
}

.qbx__bar {
  flex: 0 0 auto;
  width: 4px;
  height: 16px;
  border-radius: var(--bs-radius-full);
  background: var(--qr-accent, var(--bs-chart-2));
}

.qbx__title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qbx__hint {
  margin: var(--bs-space-sm) 0 0;
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  line-height: 1.7;
}

.qbx__hint--error {
  color: var(--bs-danger);
}

.qbx__fail {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--bs-space-sm);
}

/* 重试钮：与页面既有按钮同规格（44px 触控目标） */
.qbx__retry {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 var(--bs-space-md);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qbx__retry:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

/* 记分表本体：允许页内纵向滚动；表格内部横滚由 GameDetailContent 自带 CSS 承担
   （.line-score-scroll overflow-x:auto / ElTable 自适应宽度）。min-width:0 防撐破。 */
.qbx__content {
  min-width: 0;
  margin-top: var(--bs-space-sm);
}
</style>
