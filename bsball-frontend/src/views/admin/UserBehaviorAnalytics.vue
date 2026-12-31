<template>
  <div class="uba-page">
    <el-card shadow="never" class="uba-toolbar-card">
      <div class="uba-toolbar">
        <h2 class="uba-title">用户行为分析</h2>
        <div v-if="isSuperAdmin" class="uba-filters">
          <el-radio-group v-model="presetDays" @change="applyPreset">
            <el-radio-button :value="7">近7天</el-radio-button>
            <el-radio-button :value="14">近14天</el-radio-button>
            <el-radio-button :value="30">近30天</el-radio-button>
            <el-radio-button :value="90">近90天</el-radio-button>
          </el-radio-group>
          <el-date-picker
            v-model="customRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :clearable="false"
            class="uba-date"
            @change="applyCustomRange"
          />
          <el-select v-model="tenantId" class="uba-select" @change="reloadAll">
            <el-option :value="0" label="全部租户" />
            <el-option v-for="t in tenants" :key="t.id" :value="t.id" :label="t.name" />
          </el-select>
          <el-select v-model="channel" class="uba-select uba-select--channel" @change="reloadAll">
            <el-option value="" label="全部渠道" />
            <el-option value="portal" label="门户公开" />
            <el-option value="member" label="会员功能" />
          </el-select>
          <el-button type="primary" :loading="overviewLoading" @click="reloadAll">查询</el-button>
        </div>
      </div>
    </el-card>

    <el-card v-if="!isSuperAdmin" shadow="never" class="uba-card">
      <el-empty description="仅超级管理员可查看" />
    </el-card>

    <template v-else>
      <div class="uba-kpis">
        <el-card v-for="item in kpiCards" :key="item.label" shadow="never" class="uba-kpi">
          <div class="uba-kpi-label">{{ item.label }}</div>
          <div class="uba-kpi-value">{{ item.value }}</div>
        </el-card>
      </div>

      <el-card v-loading="overviewLoading" shadow="never" class="uba-card">
        <template #header><span>访问趋势（PV / UV / 会话）</span></template>
        <div v-if="hasSeries" ref="trendEl" class="uba-trend"></div>
        <el-empty v-else-if="!overviewLoading" description="暂无数据">
          <el-button type="primary" @click="loadOverview">重试</el-button>
        </el-empty>
      </el-card>

      <el-card shadow="never" class="uba-card">
        <el-tabs v-model="activeTab" @tab-change="loadTab">
          <el-tab-pane label="功能热度" name="features">
            <div v-loading="tabLoading.features">
              <template v-if="features.length">
                <div class="uba-bars">
                  <div v-for="(f, idx) in featureTop" :key="f.featureKey" class="uba-bar-row">
                    <span class="uba-bar-label">{{ idx + 1 }}. {{ getFeatureName(f.featureKey) }}</span>
                    <span class="uba-bar-track"><span class="uba-bar-fill" :style="{ width: barWidth(f.pv) }"></span></span>
                    <span class="uba-bar-value">{{ fmtNum(f.pv) }}</span>
                  </div>
                </div>
                <el-table :data="features" size="small" stripe>
                  <el-table-column label="功能" min-width="140">
                    <template #default="{ row }">{{ getFeatureName(row.featureKey) }}</template>
                  </el-table-column>
                  <el-table-column label="分组" min-width="110">
                    <template #default="{ row }">{{ getFeatureGroup(row.featureKey) }}</template>
                  </el-table-column>
                  <el-table-column prop="pv" label="PV" min-width="80" align="right" />
                  <el-table-column prop="uv" label="UV" min-width="80" align="right" />
                  <el-table-column label="登录用户数" min-width="100" align="right">
                    <template #default="{ row }">{{ fmtNum(row.loggedUsers) }}</template>
                  </el-table-column>
                  <el-table-column prop="actionCount" label="动作次数" min-width="90" align="right" />
                  <el-table-column label="平均停留" min-width="100" align="right">
                    <template #default="{ row }">{{ fmtDuration(row.avgDurationMs) }}</template>
                  </el-table-column>
                  <el-table-column label="PV占比" min-width="90" align="right">
                    <template #default="{ row }">{{ fmtPct(row.share) }}</template>
                  </el-table-column>
                </el-table>
              </template>
              <el-empty v-else-if="!tabLoading.features" description="暂无数据">
                <el-button type="primary" @click="loadTab('features', true)">重试</el-button>
              </el-empty>
            </div>
          </el-tab-pane>

          <el-tab-pane label="页面排行" name="pages">
            <div v-loading="tabLoading.pages">
              <el-table v-if="pages.length" :data="pages" size="small" stripe>
                <el-table-column label="页面" min-width="180">
                  <template #default="{ row }">{{ pageName(row.pageKey) }}</template>
                </el-table-column>
                <el-table-column label="所属功能" min-width="120">
                  <template #default="{ row }">{{ getFeatureName(row.featureKey) }}</template>
                </el-table-column>
                <el-table-column prop="pv" label="PV" min-width="80" align="right" />
                <el-table-column prop="uv" label="UV" min-width="80" align="right" />
                <el-table-column label="平均停留" min-width="100" align="right">
                  <template #default="{ row }">{{ fmtDuration(row.avgDurationMs) }}</template>
                </el-table-column>
                <el-table-column label="登录用户占比" min-width="110" align="right">
                  <template #default="{ row }">{{ fmtPct(row.loggedRatio) }}</template>
                </el-table-column>
              </el-table>
              <el-empty v-else-if="!tabLoading.pages" description="暂无数据">
                <el-button type="primary" @click="loadTab('pages', true)">重试</el-button>
              </el-empty>
            </div>
          </el-tab-pane>

          <el-tab-pane label="访问路径" name="flows">
            <div v-loading="tabLoading.flows">
              <template v-if="flows">
                <div class="uba-grid-2">
                  <div>
                    <h4 class="uba-subtitle">入口页 Top10</h4>
                    <el-table :data="flows.entries || []" size="small" stripe>
                      <el-table-column label="页面" min-width="120">
                        <template #default="{ row }">{{ pageName(row.pageKey) }}</template>
                      </el-table-column>
                      <el-table-column prop="sessions" label="会话数" min-width="72" align="right" />
                      <el-table-column label="占比" min-width="64" align="right">
                        <template #default="{ row }">{{ fmtPct(row.share) }}</template>
                      </el-table-column>
                    </el-table>
                    <h4 class="uba-subtitle">退出页 Top10</h4>
                    <el-table :data="flows.exits || []" size="small" stripe>
                      <el-table-column label="页面" min-width="120">
                        <template #default="{ row }">{{ pageName(row.pageKey) }}</template>
                      </el-table-column>
                      <el-table-column prop="sessions" label="会话数" min-width="72" align="right" />
                      <el-table-column label="占比" min-width="64" align="right">
                        <template #default="{ row }">{{ fmtPct(row.share) }}</template>
                      </el-table-column>
                    </el-table>
                  </div>
                  <div>
                    <h4 class="uba-subtitle">典型路径 Top10</h4>
                    <el-table :data="flows.paths || []" size="small" stripe>
                      <el-table-column label="路径" min-width="150">
                        <template #default="{ row }">{{ pathText(row) }}</template>
                      </el-table-column>
                      <el-table-column prop="sessions" label="会话数" min-width="72" align="right" />
                      <el-table-column label="占比" min-width="64" align="right">
                        <template #default="{ row }">{{ fmtPct(row.share) }}</template>
                      </el-table-column>
                    </el-table>
                  </div>
                </div>
                <h4 class="uba-subtitle">页面流转 Top20</h4>
                <el-table :data="flows.transitions || []" size="small" stripe>
                  <el-table-column label="从页面" min-width="110">
                    <template #default="{ row }">{{ pageName(row.fromPageKey) }}</template>
                  </el-table-column>
                  <el-table-column label="到页面" min-width="110">
                    <template #default="{ row }">{{ pageName(row.toPageKey) }}</template>
                  </el-table-column>
                  <el-table-column prop="count" label="次数" min-width="56" align="right" />
                  <el-table-column label="占来源页比例" min-width="92" align="right">
                    <template #default="{ row }">{{ fmtPct(row.fromShare) }}</template>
                  </el-table-column>
                </el-table>
              </template>
              <el-empty v-else-if="!tabLoading.flows" description="暂无数据">
                <el-button type="primary" @click="loadTab('flows', true)">重试</el-button>
              </el-empty>
            </div>
          </el-tab-pane>

          <el-tab-pane label="用户构成" name="composition">
            <template v-if="comp">
              <el-row :gutter="16">
                <el-col :xs="12" :sm="6">
                  <div class="uba-stat">
                    <div class="uba-stat-label">游客 UV</div>
                    <div class="uba-stat-value">{{ fmtNum(comp.auth.guestUv) }}</div>
                  </div>
                </el-col>
                <el-col :xs="12" :sm="6">
                  <div class="uba-stat">
                    <div class="uba-stat-label">登录用户 UV</div>
                    <div class="uba-stat-value">{{ fmtNum(comp.auth.loggedUv) }}</div>
                  </div>
                </el-col>
                <el-col :xs="12" :sm="6">
                  <div class="uba-stat">
                    <div class="uba-stat-label">新访客 UV</div>
                    <div class="uba-stat-value">{{ fmtNum(comp.visitorType.newUv) }}</div>
                  </div>
                </el-col>
                <el-col :xs="12" :sm="6">
                  <div class="uba-stat">
                    <div class="uba-stat-label">回访率</div>
                    <div class="uba-stat-value">{{ fmtPct(comp.revisitRate) }}</div>
                  </div>
                </el-col>
              </el-row>
              <el-row :gutter="16" class="uba-comp-tables">
                <el-col :xs="24" :sm="12">
                  <h4 class="uba-subtitle">设备分布</h4>
                  <el-table :data="comp.device || []" size="small" stripe>
                    <el-table-column prop="deviceType" label="设备" min-width="100" />
                    <el-table-column prop="uv" label="UV" min-width="80" align="right" />
                    <el-table-column prop="pv" label="PV" min-width="80" align="right" />
                  </el-table>
                </el-col>
                <el-col :xs="24" :sm="12">
                  <h4 class="uba-subtitle">登录用户活跃天数分布</h4>
                  <el-table :data="comp.activeDays || []" size="small" stripe>
                    <el-table-column prop="bucket" label="活跃天数" min-width="100" />
                    <el-table-column prop="users" label="用户数" min-width="80" align="right" />
                  </el-table>
                </el-col>
              </el-row>
            </template>
            <el-empty v-else-if="!overviewLoading" description="暂无数据">
              <el-button type="primary" @click="loadOverview">重试</el-button>
            </el-empty>
          </el-tab-pane>
        </el-tabs>
      </el-card>
    </template>
  </div>
</template>

<script setup>
// 用户行为分析（仅超管）：GET /sys/analytics/{overview,pages,features,flows}
// 口径见 docs/superpowers/specs/用户行为埋点统计-设计-2026-12-28.md §8-§9
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useAuthStore } from '../../stores/auth';
import { tenantApi } from '../../api/system';
import { analyticsApi } from '../../api/analytics';
import { ROUTE_TITLES, ROUTE_TITLE_KEYS } from '../../router/legacy-meta';
import { t } from '../../i18n';
import { getFeatureName, getFeatureGroup } from '../../domain/analytics/featureCatalog';

const auth = useAuthStore();
const isSuperAdmin = computed(() => auth.user?.superAdmin === true);

const presetDays = ref(14);
const customRange = ref(presetRange(14));
const tenantId = ref(0);
const channel = ref('');
const tenants = ref([]);

const overview = ref(null);
const overviewLoading = ref(false);
const features = ref([]);
const pages = ref([]);
const flows = ref(null);
const activeTab = ref('features');
const tabLoading = reactive({ features: false, pages: false, flows: false });
const loadedTabs = reactive({ features: false, pages: false, flows: false });

const trendEl = ref(null);

function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function presetRange(days) {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1));
  return [fmtDate(start), fmtDate(end)];
}

function queryParams(extra = {}) {
  const [from, to] = customRange.value || [];
  const params = { from, to, ...extra };
  if (tenantId.value > 0) params.tenantId = tenantId.value;
  if (channel.value) params.channel = channel.value;
  return params;
}

function fmtNum(v) {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n.toLocaleString('zh-CN') : '0';
}

function fmtPct(v) {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : '0.0%';
}

function fmtDuration(ms) {
  const n = Number(ms ?? 0);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 60000) return `${(n / 1000).toFixed(1)} 秒`;
  return `${Math.floor(n / 60000)} 分 ${Math.round((n % 60000) / 1000)} 秒`;
}

// 门户路由中文标题优先取 ROUTE_TITLE_KEYS（i18n 键），其次 ROUTE_TITLES，再兜底本页登记的中文名
const PAGE_NAME_FALLBACK = {
  PortalEntry: '门户入口',
  PortalEventDetail: '赛事详情',
  PortalEventHonors: '赛事荣誉',
  PortalClubhouseShare: '个人主页',
  PortalMyPage: 'MY PAGE',
  PortalMyTeam: 'MY TEAM · 我的球队',
  PortalMyTeamQuickRecord: '快速记录'
};

function pageName(key) {
  if (!key) return '—';
  const i18nKey = ROUTE_TITLE_KEYS[key];
  if (i18nKey) {
    const text = t(i18nKey);
    if (text && text !== i18nKey) return text;
  }
  return ROUTE_TITLES[key] || PAGE_NAME_FALLBACK[key] || key;
}

function pathText(row) {
  return (row?.steps || []).map(pageName).join(' → ');
}

const kpiCards = computed(() => {
  const k = overview.value?.kpis;
  if (!k) return [];
  return [
    { label: 'PV', value: fmtNum(k.pv) },
    { label: 'UV', value: fmtNum(k.uv) },
    { label: '会话数', value: fmtNum(k.sessions) },
    { label: '人均浏览页数', value: Number(k.pagesPerSession ?? 0).toFixed(2) },
    { label: '平均停留', value: fmtDuration(k.avgDurationMs) },
    { label: '登录用户占比', value: fmtPct(k.loggedUserRatio) },
    { label: '新访客占比', value: fmtPct(k.newVisitorRatio) }
  ];
});

const hasSeries = computed(() => Array.isArray(overview.value?.series) && overview.value.series.length > 0);
const comp = computed(() => overview.value?.composition || null);
const featureTop = computed(() => features.value.slice(0, 10));
const maxFeaturePv = computed(() => Math.max(...featureTop.value.map((f) => Number(f.pv) || 0), 1));

function barWidth(pv) {
  const pct = Math.round(((Number(pv) || 0) / maxFeaturePv.value) * 100);
  return `${Math.max(2, pct)}%`;
}

let echartsLib = null;
let trendChart = null;

async function renderTrend() {
  await nextTick();
  const el = trendEl.value;
  const series = overview.value?.series || [];
  if (!el || !series.length) return;
  try {
    if (!echartsLib) {
      const mod = await import('../../utils/echartsVendor.js');
      echartsLib = mod.t;
    }
    if (trendChart && typeof trendChart.getDom === 'function' && trendChart.getDom() !== el) {
      trendChart.dispose();
      trendChart = null;
    }
    if (!trendChart) trendChart = echartsLib.init(el);
    trendChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['PV', 'UV', '会话数'] },
      grid: { left: 48, right: 24, top: 40, bottom: 32 },
      xAxis: { type: 'category', data: series.map((p) => p.date) },
      yAxis: { type: 'value' },
      series: [
        { name: 'PV', type: 'line', smooth: true, data: series.map((p) => p.pv) },
        { name: 'UV', type: 'line', smooth: true, data: series.map((p) => p.uv) },
        { name: '会话数', type: 'line', smooth: true, data: series.map((p) => p.sessions) }
      ]
    });
  } catch {
    // 图表失败不影响其余数据
  }
}

async function loadOverview() {
  overviewLoading.value = true;
  try {
    const data = await analyticsApi.overview(queryParams());
    overview.value = data || null;
    if (data) await renderTrend();
  } finally {
    overviewLoading.value = false;
  }
}

async function loadFeatures() {
  tabLoading.features = true;
  try {
    const data = await analyticsApi.features(queryParams());
    if (Array.isArray(data)) {
      features.value = data;
      loadedTabs.features = true;
    }
  } finally {
    tabLoading.features = false;
  }
}

async function loadPages() {
  tabLoading.pages = true;
  try {
    const data = await analyticsApi.pages(queryParams({ sort: 'pv', limit: 20 }));
    if (Array.isArray(data)) {
      pages.value = data;
      loadedTabs.pages = true;
    }
  } finally {
    tabLoading.pages = false;
  }
}

async function loadFlows() {
  tabLoading.flows = true;
  try {
    const data = await analyticsApi.flows(queryParams());
    if (data) {
      flows.value = data;
      loadedTabs.flows = true;
    }
  } finally {
    tabLoading.flows = false;
  }
}

function loadTab(tab, force = false) {
  if (!force && loadedTabs[tab]) return;
  if (tab === 'features') loadFeatures();
  else if (tab === 'pages') loadPages();
  else if (tab === 'flows') loadFlows();
}

function reloadAll() {
  loadedTabs.features = false;
  loadedTabs.pages = false;
  loadedTabs.flows = false;
  loadOverview();
  loadTab(activeTab.value, true);
}

function applyPreset(days) {
  presetDays.value = days;
  customRange.value = presetRange(days);
  reloadAll();
}

function applyCustomRange() {
  presetDays.value = null;
  reloadAll();
}

function onResize() {
  try {
    trendChart?.resize();
  } catch {
    // ignore
  }
}

onMounted(async () => {
  if (!isSuperAdmin.value) return;
  window.addEventListener('resize', onResize);
  loadOverview();
  loadTab(activeTab.value);
  const res = await tenantApi.list({ pageSize: 500 });
  tenants.value = res?.list || [];
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
  try {
    trendChart?.dispose();
  } catch {
    // ignore
  }
  trendChart = null;
});
</script>

<style scoped>
.uba-page {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.uba-page :deep(.el-card) {
  min-width: 0;
  max-width: 100%;
}

.uba-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.uba-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.uba-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.uba-date {
  width: 260px;
}

.uba-select {
  width: 160px;
}

.uba-select--channel {
  width: 130px;
}

.uba-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 12px;
}

.uba-kpi-label {
  font-size: 13px;
  color: #909399;
}

.uba-kpi-value {
  margin-top: 6px;
  font-size: 22px;
  font-weight: 600;
}

.uba-trend {
  width: 100%;
  height: 300px;
}

.uba-bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.uba-bar-row {
  display: grid;
  grid-template-columns: minmax(96px, 160px) minmax(0, 1fr) 64px;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.uba-bar-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.uba-bar-track {
  height: 12px;
  border-radius: 6px;
  background: #f0f2f5;
  overflow: hidden;
}

.uba-bar-fill {
  display: block;
  height: 100%;
  border-radius: 6px;
  background: #409eff;
}

.uba-bar-value {
  text-align: right;
  color: #606266;
}

.uba-subtitle {
  margin: 12px 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.uba-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 16px;
}

.uba-grid-2 > * {
  min-width: 0;
}

.uba-stat {
  padding: 12px 16px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}

.uba-stat-label {
  font-size: 13px;
  color: #909399;
}

.uba-stat-value {
  margin-top: 6px;
  font-size: 20px;
  font-weight: 600;
}

.uba-comp-tables {
  margin-top: 16px;
}

@media (max-width: 640px) {
  .uba-page {
    padding: 8px;
  }

  .uba-page :deep(.el-card__body) {
    padding: 12px;
  }

  .uba-filters {
    width: 100%;
  }

  .uba-date {
    width: 100%;
  }

  .uba-select {
    width: calc(50% - 4px);
  }

  .uba-kpis {
    grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
    gap: 8px;
  }

  .uba-kpi-value {
    font-size: 18px;
  }

  .uba-trend {
    height: 240px;
  }
}
</style>
