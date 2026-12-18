<template>
  <div v-loading="loading" class="stats-panel">
    <div class="stats-filters">
      <el-select
        v-model="selectedEvents"
        multiple
        collapse-tags
        collapse-tags-tooltip
        clearable
        filterable
        :placeholder="t('portal.myTeam.stats.eventsPlaceholder')"
        class="stats-filter stats-filter--events"
        @change="onFilterChange"
      >
        <el-option
          v-for="ev in eventOptions"
          :key="ev.eventId"
          :label="ev.season ? `${ev.eventName}（${ev.season}）` : ev.eventName"
          :value="ev.eventId"
        />
      </el-select>
      <el-select
        v-model="selectedYears"
        multiple
        collapse-tags
        clearable
        :placeholder="t('portal.myTeam.stats.yearsPlaceholder')"
        class="stats-filter stats-filter--years"
        @change="onFilterChange"
      >
        <el-option v-for="y in yearOptions" :key="y" :label="String(y)" :value="y" />
      </el-select>
      <el-select v-model="gameMode" class="stats-filter stats-filter--mode" @change="onFilterChange">
        <el-option :label="t('portal.myTeam.stats.modeAll')" value="" />
        <el-option :label="t('portal.myTeam.stats.modeBaseball')" value="BASEBALL" />
        <el-option :label="t('portal.myTeam.stats.modeSoftball')" value="SOFTBALL" />
      </el-select>
      <span class="stats-filters__spacer"></span>
      <el-button plain @click="openSettings">
        <el-icon class="btn-icon"><Setting /></el-icon>
        {{ t('portal.myTeam.stats.fieldSettings') }}
      </el-button>
    </div>

    <el-tabs v-model="tab" class="stats-tabs" @tab-change="onTabChange">
      <el-tab-pane :label="t('portal.myTeam.stats.batting')" name="batting" />
      <el-tab-pane :label="t('portal.myTeam.stats.pitching')" name="pitching" />
    </el-tabs>

    <p class="stats-hint">
      {{ t('portal.myTeam.stats.hint', { n: total }) }}
      <span class="stats-hint__note">{{ t('portal.myTeam.stats.noRecordNote') }}</span>
      <!-- 任务 #67：来源标签（后端 meta.statsScope：all=管理上下文看全部；official=仅正式赛事） -->
      <span v-if="scopeNote" class="stats-hint__scope">{{ scopeNote }}</span>
    </p>

    <div v-if="error" class="stats-error">
      <el-empty :description="error">
        <el-button type="primary" @click="load">{{ t('common.retry') }}</el-button>
      </el-empty>
    </div>
    <PortalLeadersTable
      v-else
      :rows="displayRows"
      :row-key="rowKey"
      :is-mobile="isMobile"
      :empty-text="t('portal.myTeam.stats.empty')"
      :default-sort="tableDefaultSort"
      :index-offset="(page - 1) * pageSize"
      :show-team-column="false"
      :metric-cols="metricCols"
      :metric-key-prefix="`${tab}-`"
      :is-stats-rate-col="rawRateCol"
      :format-stats-rate="rawRateValue"
      :format-position-display="formatPositionDisplay"
      :player-link="playerLink"
      :team-link="teamLink"
      @sort-change="onSortChange"
      @row-click="onRowClick"
    />

    <div class="stats-pagination">
      <AdminPagination
        v-model:currentPage="page"
        v-model:pageSize="pageSize"
        :total="total"
        :page-sizes="[10, 20, 30, 50, 100]"
        @change="load"
      />
    </div>

    <!-- 数据项调整（复用管理端抽屉；守备 tab 由 .my-team-page 作用域隐藏——端点无守备输出） -->
    <GameDetailFieldSettingsDrawer
      v-model="settingsVisible"
      :batter-items="batterItems"
      :pitcher-items="pitcherItems"
      :default-batter-items="defaultBatterItems"
      :default-pitcher-items="defaultPitcherItems"
      :fielding-items="fieldingItems"
      :default-fielding-items="fieldingItems"
      :decimal-places="numericSettings.decimalPlaces"
      :default-decimal-places="2"
      :rate-display-style="numericSettings.rateDisplayStyle"
      :default-rate-display-style="'leadingZero'"
      :show-trailing-zeros="numericSettings.showTrailingZeros"
      :default-show-trailing-zeros="true"
      :is-small-screen="isMobile"
      @save="onSettingsSave"
    />
  </div>
</template>

<script setup>
// MyTeamStatsPanel —— MY TEAM 球员数据（任务 #39）
// 数据唯一来源：GET /team/{teamId}/player-stats（manage 域，LEFT JOIN 名册：
// total 恒为当前名册数，含无出赛纪录者）。
// e2e 契约（任务 #40 定案）：率值字串原样呈现（avg '0.333'、ip '12.1'、era '2.45'），
// 不重新格式化/转数字——故不走 formatStatsRate/ip formatter，直接透传后端字串。
// 列宇宙沿用门户全局统计列设置（useStatsTableMeta），叠加本页局部可见性/顺序；
// 数值控制（小数位/率值样式/尾零）保存时写全局 statsDisplayStorage，供门户统计页消费。
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import { Setting } from '@element-plus/icons-vue';
import { PortalLeadersTable } from '../statsEventCascade.js';
import AdminPagination from '../../admin/AdminPagination.js';
import GameDetailFieldSettingsDrawer from '../../admin/GameDetailFieldSettingsDrawer.js';
import { teamPlayerStats, myTeamRegistrations } from '../../../api/business';
import { useStatsTableMeta, qa, Qa, Za, ci, ol } from '../../../composables/useStatsTableMeta';
import { readLocalJson, writeLocalJson } from '../../../utils/statsDisplayStorage';
import { formatPositionDisplay } from '../../../utils/positionFormat';
import { useTenantRouter } from '../../../composables/useTenantRouter';

const props = defineProps({
  team: { type: Object, required: true }
});
const emit = defineEmits(['open-detail']);

const { t, te } = useI18n();
const { portalPath } = useTenantRouter();
const meta = useStatsTableMeta();

// 率值/局数原样透传（e2e 契约）：不做率值列判定、不重格式化
function rawRateCol() {
  return false;
}
function rawRateValue(value) {
  return value;
}

const LOCAL_SETTINGS_KEY = 'bsball.portal.myTeam.fieldVisibility';

const tab = ref('batting');
const selectedEvents = ref([]);
const selectedYears = ref([]);
const gameMode = ref('');
const page = ref(1);
const pageSize = ref(20);
const sortProp = ref('battingGp');
const sortOrder = ref('desc');
const rows = ref([]);
const total = ref(0);
const loading = ref(false);
const error = ref(null);
const statsScope = ref(null);
const registrations = ref([]);
const settingsVisible = ref(false);
const isMobile = ref(typeof window !== 'undefined' && window.innerWidth < 768);

const numericSettings = reactive({ decimalPlaces: 2, rateDisplayStyle: 'leadingZero', showTrailingZeros: true });
const localSettings = ref(readLocalSettings());

let loadSeq = 0;

function readLocalSettings() {
  const saved = readLocalJson(LOCAL_SETTINGS_KEY, null);
  return {
    batting: { order: saved?.batting?.order ?? [], visibility: saved?.batting?.visibility ?? null },
    pitching: { order: saved?.pitching?.order ?? [], visibility: saved?.pitching?.visibility ?? null }
  };
}

function defaultSortProp(which) {
  return which === 'batting' ? 'battingGp' : 'pitchingGp';
}

const eventOptions = computed(() => registrations.value ?? []);
const yearOptions = computed(() => {
  const years = new Set([new Date().getFullYear()]);
  for (const reg of registrations.value ?? []) {
    for (const source of [reg.season, reg.startDate, reg.endDate]) {
      const m = String(source ?? '').match(/(19\d{2}|20\d{2})/);
      if (m) years.add(Number(m[1]));
    }
  }
  return [...years].sort((a, b) => b - a);
});

// 列映射：STATS_*_COLS 的 gp prop 对应端点 battingGp/pitchingGp；其余同名
function mapProp(col, which) {
  return col.prop === 'gp' ? defaultSortProp(which) : col.prop;
}

const metricCols = computed(() => {
  const which = tab.value;
  const base = which === 'batting' ? meta.visibleBattingCols.value : meta.visiblePitchingCols.value;
  const local = localSettings.value[which];
  const visSet = local.visibility ? new Set(local.visibility) : null;
  let cols = base.filter((c) => !visSet || visSet.has(c.key));
  if (local.order?.length) {
    const idx = new Map(local.order.map((k, i) => [k, i]));
    cols = [...cols].sort((a, b) => (idx.get(a.key) ?? 1e9) - (idx.get(b.key) ?? 1e9));
  }
  return cols.map((c) => ({
    key: c.key,
    prop: mapProp(c, which),
    width: c.width,
    colKey: c.colKey,
    sortable: true
  }));
});

// 端点行 → 展示行：uniformNo → number（PortalLeadersTable 契约）；其余栏位原样透传
const displayRows = computed(() =>
  (rows.value ?? []).map((r) => ({ ...r, number: r.uniformNo ?? null }))
);

const tableDefaultSort = computed(() => ({
  prop: sortProp.value,
  order: sortOrder.value === 'asc' ? 'ascending' : 'descending'
}));

function rowKey(row) {
  return String(row.playerId);
}
function playerLink(playerId) {
  return portalPath(`players/${playerId}/clubhouse`);
}
function teamLink(teamId) {
  return portalPath(`teams/${teamId}`);
}

async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  error.value = null;
  const res = await teamPlayerStats(props.team.id, {
    eventIds: selectedEvents.value,
    years: selectedYears.value,
    gameMode: gameMode.value || undefined,
    page: page.value,
    pageSize: pageSize.value,
    sortProp: sortProp.value,
    sortOrder: sortOrder.value
  });
  if (seq !== loadSeq) return;
  loading.value = false;
  if (res.error) {
    error.value = res.error;
    rows.value = [];
    total.value = 0;
    statsScope.value = null;
    return;
  }
  rows.value = res.list;
  total.value = res.total;
  statsScope.value = res.meta?.statsScope ?? null;
}

// 任务 #67：来源标签文案（i18n 五语 key：portal.myTeam.stats.scopeNoteAll/scopeNoteOfficial）
const scopeNote = computed(() => {
  if (statsScope.value === 'all') return t('portal.myTeam.stats.scopeNoteAll');
  if (statsScope.value === 'official') return t('portal.myTeam.stats.scopeNoteOfficial');
  return '';
});

async function loadRegistrations() {
  registrations.value = (await myTeamRegistrations(props.team.id)) ?? [];
}

function onFilterChange() {
  page.value = 1;
  load();
}

function onTabChange(which) {
  sortProp.value = defaultSortProp(which);
  sortOrder.value = 'desc';
  page.value = 1;
  load();
}

// 伺服器排序（白名单=端点输出栏位）；取消排序回落本 tab 默认（出赛数降序）
function onSortChange({ prop, order }) {
  if (prop && order) {
    sortProp.value = prop;
    sortOrder.value = order === 'ascending' ? 'asc' : 'desc';
  } else {
    sortProp.value = defaultSortProp(tab.value);
    sortOrder.value = 'desc';
  }
  page.value = 1;
  load();
}

function onRowClick(row) {
  if (row?.playerId != null) emit('open-detail', row.playerId);
}

// ---- 数据项调整抽屉 ----
function colLabel(col) {
  const key = `stats.colEn.${col.colKey}`;
  return te(key) ? t(key) : String(col.colKey).toUpperCase();
}

function drawerItems(cols, which) {
  const local = localSettings.value[which];
  const visSet = local.visibility ? new Set(local.visibility) : null;
  let ordered = [...cols];
  if (local.order?.length) {
    const idx = new Map(local.order.map((k, i) => [k, i]));
    ordered.sort((a, b) => (idx.get(a.key) ?? 1e9) - (idx.get(b.key) ?? 1e9));
  }
  return ordered.map((c) => ({ key: c.key, label: colLabel(c), visible: !visSet || visSet.has(c.key) }));
}

const batterItems = computed(() => drawerItems(meta.STATS_BATTING_COLS, 'batting'));
const pitcherItems = computed(() => drawerItems(meta.STATS_PITCHING_COLS, 'pitching'));
const defaultBatterItems = computed(() => meta.STATS_BATTING_COLS.map((c) => ({ key: c.key, label: colLabel(c), visible: true })));
const defaultPitcherItems = computed(() => meta.STATS_PITCHING_COLS.map((c) => ({ key: c.key, label: colLabel(c), visible: true })));
// 端点无守备输出：传全可见集合以通过抽屉 minVisible>=3 校验，tab 由 CSS 隐藏
const fieldingItems = computed(() => meta.STATS_FIELDING_COLS.map((c) => ({ key: c.key, label: colLabel(c), visible: true })));

function openSettings() {
  numericSettings.decimalPlaces = readLocalJson(Za, 2) === 3 ? 3 : 2;
  numericSettings.rateDisplayStyle = readLocalJson(qa, 'leadingZero') === 'dot' ? 'dot' : 'leadingZero';
  numericSettings.showTrailingZeros = readLocalJson(Qa, true) === true;
  settingsVisible.value = true;
}

function onSettingsSave(payload) {
  localSettings.value = {
    batting: {
      order: payload.batterItems.map((i) => i.key),
      visibility: payload.batterItems.filter((i) => i.visible).map((i) => i.key)
    },
    pitching: {
      order: payload.pitcherItems.map((i) => i.key),
      visibility: payload.pitcherItems.filter((i) => i.visible).map((i) => i.key)
    }
  };
  writeLocalJson(LOCAL_SETTINGS_KEY, localSettings.value);
  // 数值控制写全局显示设置（与门户统计页单一真相源），随后重载共享 meta
  ol(qa, payload.rateDisplayStyle);
  ol(Qa, payload.showTrailingZeros);
  ol(Za, payload.decimalPlaces);
  ci();
  ElMessage.success(t('portal.myTeam.stats.settingsSaved'));
}

function onResize() {
  isMobile.value = window.innerWidth < 768;
}
onMounted(() => window.addEventListener('resize', onResize, { passive: true }));
onBeforeUnmount(() => window.removeEventListener('resize', onResize));

watch(
  () => props.team.id,
  () => {
    selectedEvents.value = [];
    selectedYears.value = [];
    gameMode.value = '';
    page.value = 1;
    sortProp.value = defaultSortProp(tab.value);
    sortOrder.value = 'desc';
    loadRegistrations();
    load();
  },
  { immediate: true }
);

// 名册变更（移出/邀请/导入/编辑）后由主页调用刷新
defineExpose({ reload: load });
</script>

<style scoped>
.stats-panel {
  min-height: 320px;
}
.stats-filters {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
}
.stats-filter--events {
  width: 260px;
}
.stats-filter--years {
  width: 180px;
}
.stats-filter--mode {
  width: 130px;
}
.stats-filters__spacer {
  flex: 1;
}
.btn-icon {
  margin-right: var(--bs-space-xxs);
}
.stats-tabs {
  margin-top: var(--bs-space-xs);
}
.stats-tabs :deep(.el-tabs__header) {
  margin-bottom: var(--bs-space-xs);
}
.stats-hint {
  margin: 0 0 var(--bs-space-sm);
  font-size: 12px;
  color: var(--bs-text-muted);
  letter-spacing: 0.5px;
}
.stats-hint__note {
  margin-left: var(--bs-space-sm);
  color: var(--bs-text-faint);
}
.stats-hint__scope {
  margin-left: var(--bs-space-sm);
  color: var(--bs-text-faint);
}
.stats-error {
  padding: var(--bs-space-xl) 0;
}
.stats-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--bs-space-md);
}
@media (max-width: 640px) {
  .stats-filter--events,
  .stats-filter--years,
  .stats-filter--mode {
    width: 100%;
  }
}
</style>