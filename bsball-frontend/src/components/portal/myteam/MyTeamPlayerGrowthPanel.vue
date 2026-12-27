<template>
  <div class="qr-growth" data-testid="qr-growth-panel">
    <!-- 球员选择器：数据源 teamPlayerStats(private) 行列表 -->
    <div class="qr-growth__toolbar">
      <label class="qr-growth__field">
        <span class="qr-growth__label">{{ t('portal.myTeam.quickRecord.growth.selectPlayer') }}</span>
        <el-select
          v-model="selectedPlayerId"
          class="qr-growth__select"
          filterable
          :teleported="false"
          :placeholder="t('portal.myTeam.quickRecord.growth.selectPlayer')"
          data-testid="qr-player-select"
        >
          <el-option
            v-for="p in players"
            :key="p.playerId"
            :label="playerOptionLabel(p)"
            :value="p.playerId"
          />
        </el-select>
      </label>
      <span
        v-if="teamLabel"
        class="qr-growth__team-tag"
        :title="t('portal.myTeam.quickRecord.teamTag')"
        data-testid="qr-growth-team-tag"
      >{{ teamLabel }}</span>
    </div>

    <!-- 球员清单三态 -->
    <div v-if="playersState === 'loading'" class="qr-growth__state" role="status">
      <span class="qr-growth__pulse" aria-hidden="true"></span>
      <span>{{ t('common.loading') }}</span>
    </div>
    <div v-else-if="playersState === 'error'" class="qr-growth__state" data-testid="qr-growth-players-error">
      <el-empty :description="t('portal.myTeam.quickRecord.growth.playersLoadFailed')">
        <el-button type="primary" plain @click="loadPlayers">{{ t('common.retry') }}</el-button>
      </el-empty>
    </div>
    <div v-else-if="playersState === 'empty'" class="qr-growth__state" data-testid="qr-growth-players-empty">
      <el-empty :description="t('portal.myTeam.quickRecord.growth.playersEmpty')" />
    </div>

    <template v-else-if="selectedPlayerId != null">
      <!-- 逐场日志加载中/失败 -->
      <div v-if="entriesState === 'loading'" class="qr-growth__state" role="status" data-testid="qr-growth-loading">
        <span class="qr-growth__pulse" aria-hidden="true"></span>
        <span>{{ t('common.loading') }}</span>
      </div>
      <div v-else-if="entriesState === 'error'" class="qr-growth__state" data-testid="qr-growth-error">
        <el-empty :description="logError || t('portal.myTeam.quickRecord.growth.loadFailed')">
          <el-button type="primary" plain @click="loadGameLog">{{ t('common.retry') }}</el-button>
        </el-empty>
      </div>

      <template v-else>
        <!-- ① 生涯合计（private 口径：优先 player-stats 行，字段不足回退逐场日志聚合） -->
        <section class="qr-card" data-testid="qr-career-card">
          <header class="qr-card__head">
            <h3 class="qr-card__title">{{ t('portal.myTeam.quickRecord.growth.careerTitle') }}</h3>
            <span class="qr-card__meta">{{ selectedPlayerLabel }}</span>
          </header>
          <div class="qr-metrics">
            <div class="qr-metric">
              <span class="qr-metric__value" data-testid="qr-career-games">{{ career.games }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.games') }}</span>
            </div>
            <div class="qr-metric">
              <span class="qr-metric__value">{{ career.pa }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.pa') }}</span>
            </div>
            <div class="qr-metric">
              <span class="qr-metric__value">{{ career.ab }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.ab') }}</span>
            </div>
            <div class="qr-metric">
              <span class="qr-metric__value" data-testid="qr-career-h">{{ career.h }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.h') }}</span>
            </div>
            <div class="qr-metric">
              <span class="qr-metric__value">{{ career.hr }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.hr') }}</span>
            </div>
            <div class="qr-metric">
              <span class="qr-metric__value">{{ career.rbi }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.rbi') }}</span>
            </div>
            <div class="qr-metric">
              <span class="qr-metric__value" data-testid="qr-career-avg">{{ career.avg }}</span>
              <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.avg') }}</span>
            </div>
          </div>
          <p
            v-if="career.source === 'log'"
            class="qr-card__note"
            data-testid="qr-career-log-note"
          >{{ t('portal.myTeam.quickRecord.growth.careerFromLogNote') }}</p>
        </section>

        <!-- 无场次态 -->
        <div
          v-if="entriesState === 'ready' && !entries.length"
          class="qr-growth__state qr-card"
          data-testid="qr-growth-no-games"
        >
          <el-empty :description="t('portal.myTeam.quickRecord.growth.noGames')" />
        </div>

        <template v-else-if="entries.length">
          <!-- ② 近 N 场（5/10/20）汇总 -->
          <section class="qr-card" data-testid="qr-recent-card">
            <header class="qr-card__head">
              <h3 class="qr-card__title">{{ t('portal.myTeam.quickRecord.growth.recentTitle', { n: recent.limit }) }}</h3>
              <div
                class="qr-range"
                role="group"
                :aria-label="t('portal.myTeam.quickRecord.growth.recentRangeLabel')"
              >
                <button
                  v-for="n in RECENT_OPTIONS"
                  :key="n"
                  type="button"
                  class="qr-range__btn"
                  :class="{ 'is-active': recentWindow === n }"
                  :aria-pressed="recentWindow === n"
                  :data-testid="`qr-range-${n}`"
                  @click="recentWindow = n"
                >
                  {{ t('portal.myTeam.quickRecord.growth.recentOption', { n }) }}
                </button>
              </div>
            </header>
            <div class="qr-metrics qr-metrics--recent">
              <div class="qr-metric">
                <span class="qr-metric__value" data-testid="qr-recent-games">{{ recent.games }}</span>
                <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.games') }}</span>
              </div>
              <div class="qr-metric">
                <span class="qr-metric__value">{{ recent.pa }}</span>
                <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.pa') }}</span>
              </div>
              <div class="qr-metric">
                <span class="qr-metric__value" data-testid="qr-recent-h">{{ recent.h }}</span>
                <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.h') }}</span>
              </div>
              <div class="qr-metric">
                <span class="qr-metric__value">{{ recent.hr }}</span>
                <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.hr') }}</span>
              </div>
              <div class="qr-metric">
                <span class="qr-metric__value">{{ recent.rbi }}</span>
                <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.rbi') }}</span>
              </div>
              <div class="qr-metric">
                <span class="qr-metric__value" data-testid="qr-recent-avg">{{ recent.avg }}</span>
                <span class="qr-metric__label">{{ t('portal.myTeam.quickRecord.growth.metrics.avg') }}</span>
              </div>
            </div>
          </section>

          <!-- ③ 成长曲线（echarts 懒加载；每系列 ≤30 点；左轴累计安打 + 右轴 5 场滚动场均安打） -->
          <section class="qr-card" data-testid="qr-growth-chart-card">
            <header class="qr-card__head">
              <h3 class="qr-card__title">{{ t('portal.myTeam.quickRecord.growth.chartTitle') }}</h3>
              <span class="qr-card__meta">{{ t('portal.myTeam.quickRecord.growth.chartWindowNote', { points: GROWTH_MAX_POINTS, window: GROWTH_WINDOW }) }}</span>
            </header>
            <p class="qr-growth__summary" data-testid="qr-growth-summary">{{ summaryText }}</p>
            <div
              v-if="hasChartData"
              ref="chartHost"
              class="qr-growth__chart"
              data-testid="qr-growth-chart"
              role="img"
              :aria-label="chartAria"
            ></div>
            <div v-else class="qr-growth__state" data-testid="qr-growth-chart-empty">
              {{ t('portal.myTeam.quickRecord.growth.noGames') }}
            </div>
            <p class="qr-legend" aria-hidden="true">
              <span class="qr-legend__item">
                <i class="qr-legend__line qr-legend__line--solid"></i>
                {{ t('portal.myTeam.quickRecord.growth.chartCumulativeHits') }}
              </span>
              <span class="qr-legend__item">
                <i class="qr-legend__line qr-legend__line--dashed"></i>
                {{ t('portal.myTeam.quickRecord.growth.chartRollingAvg', { n: growth.windowSize }) }}
              </span>
            </p>
          </section>
        </template>
      </template>
    </template>
  </div>
</template>

<script setup>
// #770：MyTeamPlayerGrowthPanel —— 快速记录页「球员生涯 / 近期 / 成长曲线」区块
// 数据口径：
//   - 球员清单 & 生涯合计行：GET /team/{id}/player-stats?statsScope=private（manage 域）
//   - 逐场日志：GET /team/{id}/private-player-game-log（manage 域，DTO 同 game-log）
// 纯计算逻辑集中在 utils/privatePlayerGrowth.js；本组件只负责取数、展示与 echarts 生命周期。
// 设计约束（DESIGN.md）：仅消费 --bs-* 令牌；echarts 颜色用 getComputedStyle 读 CSS 变量（不支持 var(...)）；
// 监听 html.dark / html[data-portal-theme] 主题变化；ResizeObserver + onBeforeUnmount dispose；
// 每系列点数 ≤30；prefers-reduced-motion 关闭动画；金色仅用于图形/大号数字，小字用 --bs-accent-ink。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { teamPlayerStats, gameApi } from '../../../api/business';
import {
  aggregateRecent,
  buildCareerSummary,
  buildGrowthSeries
} from '../../../utils/privatePlayerGrowth.js';

const props = defineProps({
  team: { type: Object, required: true }
});

const { t } = useI18n();
const RECENT_OPTIONS = [5, 10, 20];
const GROWTH_WINDOW = 5;
const GROWTH_MAX_POINTS = 30;
const GAME_LOG_LIMIT = 100;

const playersState = ref('loading'); // loading | ready | error | empty
const players = ref([]);
const selectedPlayerId = ref(null);
const entriesState = ref('idle'); // idle | loading | ready | error
const entries = ref([]);
const logError = ref(null);
const recentWindow = ref(5);

const chartHost = ref(null);
let chart = null;
let echartsLib = null;
let alive = true;
let themeObserver = null;
let resizeObserver = null;
let resizeRaf = 0;
let playerSeq = 0;
let logSeq = 0;

const selectedRow = computed(
  () => players.value.find((p) => String(p.playerId) === String(selectedPlayerId.value)) ?? null
);

const teamLabel = computed(() => selectedRow.value?.teamName || props.team?.name || '');

function playerOptionLabel(player) {
  const name = player?.playerName || String(player?.playerId ?? '');
  const no = player?.uniformNo != null && player?.uniformNo !== '' ? ` #${player.uniformNo}` : '';
  return `${name}${no}`;
}

const selectedPlayerLabel = computed(() =>
  selectedRow.value ? playerOptionLabel(selectedRow.value) : ''
);

const career = computed(() => buildCareerSummary(selectedRow.value, entries.value));
const recent = computed(() => aggregateRecent(entries.value, recentWindow.value));
const growth = computed(() =>
  buildGrowthSeries(entries.value, { windowSize: GROWTH_WINDOW, maxPoints: GROWTH_MAX_POINTS })
);
const hasChartData = computed(() => growth.value.points.length > 0);

const summaryText = computed(() =>
  t('portal.myTeam.quickRecord.growth.chartSummary', {
    games: growth.value.summary.games,
    hits: growth.value.summary.totalHits,
    rolling: growth.value.summary.rollingAvg,
    window: GROWTH_WINDOW,
    avg: career.value.avg
  })
);
const chartAria = computed(() =>
  t('portal.myTeam.quickRecord.growth.chartAria', { summary: summaryText.value })
);

async function loadPlayers() {
  const seq = ++playerSeq;
  playersState.value = 'loading';
  const res = await teamPlayerStats(props.team.id, { statsScope: 'private', page: 1, pageSize: 100 });
  if (seq !== playerSeq) return;
  if (res?.error) {
    playersState.value = 'error';
    players.value = [];
    selectedPlayerId.value = null;
    entries.value = [];
    entriesState.value = 'idle';
    return;
  }
  const list = Array.isArray(res?.list) ? res.list : [];
  players.value = list
    .map((r) => ({
      ...r,
      playerId: r.playerId ?? r.id,
      playerName: r.playerName ?? r.name ?? '',
      uniformNo: r.uniformNo ?? r.number ?? null,
      teamName: r.teamName ?? ''
    }))
    .filter((r) => r.playerId != null);
  if (!players.value.length) {
    playersState.value = 'empty';
    selectedPlayerId.value = null;
    entries.value = [];
    entriesState.value = 'idle';
    return;
  }
  playersState.value = 'ready';
  const current = players.value.find((p) => String(p.playerId) === String(selectedPlayerId.value));
  if (!current) {
    selectedPlayerId.value = players.value[0].playerId;
    return;
  }
  selectedPlayerId.value = current.playerId;
  await loadGameLog();
}

async function loadGameLog() {
  const playerId = selectedPlayerId.value;
  if (playerId == null || playersState.value !== 'ready') {
    entries.value = [];
    entriesState.value = 'idle';
    return;
  }
  const seq = ++logSeq;
  entriesState.value = 'loading';
  logError.value = null;
  try {
    const list = await gameApi.myTeamPrivatePlayerGameLog(props.team.id, {
      playerId,
      limit: GAME_LOG_LIMIT
    });
    if (seq !== logSeq) return;
    entries.value = Array.isArray(list) ? list : [];
    entriesState.value = 'ready';
  } catch (e) {
    if (seq !== logSeq) return;
    entries.value = [];
    entriesState.value = 'error';
    logError.value =
      e?.apiCode === 403
        ? t('portal.myTeam.quickRecord.growth.loadDenied')
        : e?.message || t('portal.myTeam.quickRecord.growth.loadFailed');
  }
}

watch(selectedPlayerId, () => {
  loadGameLog();
});

watch(
  () => props.team?.id,
  () => {
    players.value = [];
    selectedPlayerId.value = null;
    entries.value = [];
    entriesState.value = 'idle';
    playersState.value = 'loading';
    loadPlayers();
  },
  { immediate: true }
);

// ---- echarts 生命周期（懒加载 + 主题变量 + resize + dispose） ----
function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function readCssVar(name, fallback = '') {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.documentElement) {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(name);
  return value && value.trim() ? value.trim() : fallback;
}

function readPalette() {
  const rootStyle =
    typeof window !== 'undefined' && typeof document !== 'undefined' && document.documentElement
      ? getComputedStyle(document.documentElement)
      : null;
  const baseColor = (rootStyle && rootStyle.color) || 'black';
  const series1 = readCssVar('--bs-chart-1', baseColor);
  const series2 = readCssVar('--bs-chart-2', series1);
  return {
    series1,
    series2,
    grid: readCssVar('--bs-chart-grid', series1),
    fill: readCssVar('--bs-chart-fill', 'transparent'),
    ink: readCssVar('--bs-ink', baseColor),
    muted: readCssVar('--bs-text-muted', baseColor),
    surface: readCssVar('--bs-surface', 'transparent'),
    hairline: readCssVar('--bs-hairline', series1)
  };
}

async function ensureEcharts() {
  if (echartsLib) return echartsLib;
  const mod = await import('../../../utils/echartsVendor.js');
  echartsLib = mod?.t ?? mod?.default ?? mod;
  return echartsLib;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildOption(series, palette) {
  const labels = series.points.map((p) => p.gameday || `#${p.index}`);
  const cumulativeName = t('portal.myTeam.quickRecord.growth.chartCumulativeHits');
  const rollingName = t('portal.myTeam.quickRecord.growth.chartRollingAvg', { n: series.windowSize });
  return {
    animation: !prefersReducedMotion(),
    grid: { left: 8, right: 10, top: 24, bottom: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: palette.surface,
      borderColor: palette.hairline,
      textStyle: { color: palette.ink, fontSize: 12 },
      axisPointer: { type: 'line', lineStyle: { color: palette.grid } },
      formatter(params) {
        const list = Array.isArray(params) ? params : [params];
        const idx = list[0]?.dataIndex ?? 0;
        const point = series.points[idx];
        if (!point) return '';
        const dateLabel = t('portal.myTeam.quickRecord.growth.tooltipDate');
        return [
          `${escapeHtml(dateLabel)} ${escapeHtml(point.gameday || '—')}`,
          `${escapeHtml(cumulativeName)}: ${point.cumulativeHits}`,
          `${escapeHtml(rollingName)}: ${point.rollingAvg}`
        ].join('<br/>');
      }
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: palette.grid } },
      axisTick: { show: false },
      axisLabel: {
        color: palette.muted,
        fontSize: 11,
        hideOverlap: true,
        formatter(value) {
          const text = String(value ?? '');
          return text.length > 5 ? text.slice(5) : text;
        }
      }
    },
    // m-4：双 y 轴——左轴累计安打（整数累计），右轴 5 场滚动场均安打（量纲小，避免压成直线）
    yAxis: [
      {
        type: 'value',
        position: 'left',
        min: 0,
        splitNumber: 4,
        splitLine: { lineStyle: { color: palette.grid, type: 'dashed' } },
        axisLabel: { color: palette.muted, fontSize: 11 }
      },
      {
        type: 'value',
        position: 'right',
        min: 0,
        splitNumber: 4,
        splitLine: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: palette.muted, fontSize: 11 }
      }
    ],
    series: [
      {
        name: cumulativeName,
        type: 'line',
        yAxisIndex: 0,
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        data: series.points.map((p) => p.cumulativeHits),
        lineStyle: { width: 2, color: palette.series1 },
        itemStyle: { color: palette.series1 },
        areaStyle: { color: palette.fill }
      },
      {
        name: rollingName,
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        symbol: 'none',
        data: series.points.map((p) => p.rollingAvg),
        lineStyle: { width: 2, type: 'dashed', color: palette.series2 },
        itemStyle: { color: palette.series2 }
      }
    ]
  };
}

function disposeChart() {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (chart) {
    try {
      chart.dispose();
    } catch {
      /* 忽略重复销毁 */
    }
    chart = null;
  }
}

async function renderChart() {
  if (!alive) return;
  const host = chartHost.value;
  const series = growth.value;
  if (!host || !series.points.length) {
    disposeChart();
    return;
  }
  const echarts = await ensureEcharts();
  if (!alive) return;
  const currentHost = chartHost.value;
  if (!currentHost || currentHost !== host) return;
  if (chart && typeof chart.getDom === 'function' && chart.getDom() !== host) {
    disposeChart();
  }
  if (!chart) {
    chart = echarts.init(host, null, { renderer: 'canvas' });
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (chart) chart.resize();
      });
      resizeObserver.observe(host);
    }
  }
  chart.setOption(buildOption(series, readPalette()), true);
  chart.resize();
}

function onWindowResize() {
  if (typeof window === 'undefined') return;
  if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
  resizeRaf = window.requestAnimationFrame(() => {
    resizeRaf = 0;
    if (chart) chart.resize();
  });
}

watch(
  [growth, hasChartData],
  async () => {
    await nextTick();
    renderChart();
  },
  { flush: 'post' }
);

onMounted(() => {
  alive = true;
  if (
    typeof MutationObserver !== 'undefined' &&
    typeof document !== 'undefined' &&
    document.documentElement
  ) {
    themeObserver = new MutationObserver(() => {
      renderChart();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-portal-theme']
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onWindowResize, { passive: true });
  }
});

onBeforeUnmount(() => {
  alive = false;
  if (themeObserver) {
    themeObserver.disconnect();
    themeObserver = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', onWindowResize);
    if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
  }
  resizeRaf = 0;
  disposeChart();
});
</script>

<style scoped>
/* 仅消费 --bs-* 令牌；浅/深主题由 design-tokens.css 双套令牌自动跟随 */
.qr-growth {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-md);
}
.qr-growth__toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
}
.qr-growth__field {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xxs);
  flex: 1 1 220px;
  max-width: 360px;
  min-width: 200px;
}
.qr-growth__label {
  font-size: 12px;
  color: var(--bs-text-muted);
}
.qr-growth__select {
  width: 100%;
}
.qr-growth__team-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px var(--bs-space-sm);
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 12px;
  letter-spacing: 0.5px;
}
.qr-growth__state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-lg) 0;
  color: var(--bs-text-muted);
  font-size: 13px;
}
.qr-growth__pulse {
  width: 8px;
  height: 8px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-accent);
  animation: qr-growth-pulse 1.2s ease-in-out infinite;
}
@keyframes qr-growth-pulse {
  0%, 100% { opacity: 0.35; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1); }
}
.qr-card {
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-lg);
  padding: var(--bs-space-md);
  background: var(--bs-surface-soft);
}
.qr-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--bs-space-sm);
}
.qr-card__title {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--bs-ink);
}
.qr-card__meta {
  font-family: var(--bs-font-num);
  font-size: 12px;
  color: var(--bs-text-muted);
}
.qr-card__note {
  margin: var(--bs-space-sm) 0 0;
  font-size: 12px;
  color: var(--bs-text-faint);
}
.qr-metrics {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: var(--bs-space-sm);
}
.qr-metrics--recent {
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.qr-metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: var(--bs-space-sm) var(--bs-space-xs);
  border-radius: var(--bs-radius-md);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
}
.qr-metric__value {
  font-family: var(--bs-font-num);
  font-size: 20px;
  font-weight: 700;
  color: var(--bs-ink);
  font-variant-numeric: tabular-nums;
}
.qr-metric__label {
  font-size: 11px;
  color: var(--bs-text-muted);
  letter-spacing: 0.5px;
}
.qr-range {
  display: inline-flex;
  gap: var(--bs-space-xxs);
  padding: 2px;
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
}
.qr-range__btn {
  padding: 2px var(--bs-space-sm);
  border: 1px solid transparent;
  border-radius: var(--bs-radius-full);
  background: transparent;
  color: var(--bs-text-muted);
  font-family: var(--bs-font-sans);
  font-size: 12px;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out), color var(--bs-motion-fast) var(--bs-ease-out);
}
.qr-range__btn:hover {
  color: var(--bs-ink);
}
.qr-range__btn:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.qr-range__btn.is-active {
  background: var(--bs-accent-soft);
  border-color: var(--bs-accent);
  color: var(--bs-accent-ink);
  font-weight: 600;
}
.qr-growth__summary {
  margin: 0 0 var(--bs-space-sm);
  font-size: 12px;
  color: var(--bs-text-muted);
  line-height: 1.6;
}
.qr-growth__chart {
  width: 100%;
  height: 260px;
}
.qr-legend {
  display: flex;
  align-items: center;
  gap: var(--bs-space-md);
  flex-wrap: wrap;
  margin: var(--bs-space-sm) 0 0;
  font-size: 12px;
  color: var(--bs-text-muted);
}
.qr-legend__item {
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xxs);
}
.qr-legend__line {
  display: inline-block;
  width: 18px;
  height: 0;
  border-top: 2px solid var(--bs-chart-1);
}
.qr-legend__line--dashed {
  border-top-style: dashed;
  border-top-color: var(--bs-chart-2);
}
@media (max-width: 768px) {
  .qr-metrics,
  .qr-metrics--recent {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .qr-growth__chart {
    height: 220px;
  }
}
@media (max-width: 640px) {
  .qr-growth__field {
    max-width: none;
    width: 100%;
  }
  .qr-metrics,
  .qr-metrics--recent {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .qr-metric__value {
    font-size: 17px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .qr-growth__pulse {
    animation: none;
  }
  .qr-range__btn {
    transition: none;
  }
}
</style>
