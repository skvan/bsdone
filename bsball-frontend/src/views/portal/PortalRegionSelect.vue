<template>
  <div class="bs-region-page">
    <header class="bs-region-hero">
      <p class="bs-region-hero__eyebrow">{{ t('region.dataScope') }}</p>
      <h1 class="bs-region-hero__title">{{ t('region.selectTitle') }}</h1>
      <p class="bs-region-hero__hint">{{ t('region.hint') }}</p>
      <p class="bs-region-hero__current">
        <span class="bs-region-hero__current-label">{{ t('region.current') }}</span>
        <strong class="bs-region-hero__current-value" data-testid="region-current">{{ regionLabel }}</strong>
      </p>
    </header>

    <section class="bs-region-map-slot" :aria-label="t('region.selectTitle')">
      <div class="bs-region-viewswitch" role="group" :aria-label="t('region.viewSwitch')">
        <button
          type="button"
          class="bs-region-viewswitch__btn"
          :class="{ 'is-active': viewMode === 'tile' }"
          :aria-pressed="viewMode === 'tile'"
          data-view="tile"
          @click="setView('tile')"
        >
          {{ t('region.viewTile') }}
        </button>
        <button
          type="button"
          class="bs-region-viewswitch__btn"
          :class="{ 'is-active': viewMode === 'real' }"
          :aria-pressed="viewMode === 'real'"
          data-view="real"
          @click="setView('real')"
        >
          {{ t('region.viewReal') }}
        </button>
      </div>
      <!-- 任务22：tile 地图用显式选中态 selectedRegion（null=未选取全暗）；
           实景图仍用数据口径 region（本轮只改 tile 视觉语义）。 -->
      <component
        :is="activeMap"
        v-if="activeMap"
        :region="store.region"
        :selected-region="store.selectedRegion"
        @select="onSelect"
      />
      <p v-else class="bs-region-map-slot__loading" role="status">
        {{ loadFailed ? t('region.mapUnavailable') : t('region.mapLoading') }}
      </p>
    </section>

    <section class="bs-region-buttons" role="group" :aria-label="t('region.selectTitle')">
      <!-- 全区：语义等同“未筛选”（'ALL' 不进 PORTAL_REGION_CODES，仅作为 region 值）。
           任务22：按压态绑定显式选中态 selectedRegion（未选取时 8 键全暗）。 -->
      <button
        type="button"
        class="bs-region-btn"
        :class="{ 'is-active': store.selectedRegion === 'ALL' }"
        :aria-pressed="store.selectedRegion === 'ALL'"
        data-region="ALL"
        @click="onSelect('ALL')"
      >
        {{ t('region.allShort') }}
      </button>
      <button
        v-for="group in store.groups"
        :key="group.code"
        type="button"
        class="bs-region-btn"
        :class="{ 'is-active': store.selectedRegion === group.code }"
        :aria-pressed="store.selectedRegion === group.code"
        :data-region="group.code"
        @click="onSelect(group.code)"
      >
        {{ groupLabel(group) }}
      </button>
    </section>

    <section v-if="provinceOptions.length" class="bs-region-provinces" role="group" :aria-label="t('region.province')">
      <span class="bs-region-provinces__label">{{ t('region.province') }}</span>
      <button
        type="button"
        class="bs-region-province"
        :class="{ 'is-active': !store.provinceAdcode }"
        @click="onSelectProvince('')"
      >
        {{ t('region.provinceAll') }}
      </button>
      <button
        v-for="province in provinceOptions"
        :key="province.adcode"
        type="button"
        class="bs-region-province"
        :class="{ 'is-active': store.provinceAdcode === province.adcode }"
        :data-province="province.adcode"
        @click="onSelectProvince(province.adcode)"
      >
        {{ province.name }}
      </button>
    </section>

    <section class="bs-region-entries" data-testid="region-entries">
      <header class="bs-region-entries__head">
        <h2 class="bs-region-entries__title">{{ t('region.entriesTitle') }}</h2>
        <p class="bs-region-entries__sub">
          {{ t('region.entriesSub', { region: regionLabel }) }}
        </p>
      </header>
      <div class="bs-region-entry-grid">
        <RouterLink
          v-for="entry in entries"
          :key="entry.key"
          :to="entry.to"
          class="bs-region-entry"
          :data-entry="entry.key"
        >
          <span class="bs-region-entry__mark" aria-hidden="true">{{ entry.mark }}</span>
          <span class="bs-region-entry__name">{{ t(entry.labelKey) }}</span>
          <span class="bs-region-entry__desc">{{ t(entry.descKey) }}</span>
        </RouterLink>
      </div>
      <button v-if="isFiltered" type="button" class="bs-region-entries__clear" data-testid="region-clear" @click="onClear">
        {{ t('region.clear') }}
      </button>
    </section>

    <section v-if="isFiltered" class="bs-region-gap">
      <p class="bs-region-gap__text">{{ t('region.dataGapHint') }}</p>
    </section>
  </div>
</template>

<script setup>
// #751 P2 —— 分区地图页（门户外壳内：/:tenantCode/region）
// 决策：地图是增强，七区按钮始终存在；选中后停留本页，展示当前大区 + 入口卡；详情页不受影响。
import { computed, markRaw, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { usePortalRegion } from '../../composables/usePortalRegion';
import { useTenantRouter } from '../../composables/useTenantRouter';

const { t, te } = useI18n();
const { portalPath } = useTenantRouter();
const { store, regionLabel, isFiltered, fetchGroups, applyInitial, writeRoute } = usePortalRegion();

// 地图视图：六角蜂巢（tile，纯 SVG，默认）/ 实景边界（real，ECharts 懒加载）。
// 两个组件各自按需加载——只有切到实景才会拉 echarts（~1.1MB）；加载失败时七区按钮仍可用。
const VIEW_STORAGE_KEY = 'bs-ball-portal-region-view';
const VIEW_MODES = ['tile', 'real'];
const viewMode = ref('tile');
const tileComponent = ref(null);
const realComponent = ref(null);
const loadFailed = ref(false);

const activeMap = computed(() => (viewMode.value === 'tile' ? tileComponent.value : realComponent.value));

function readStoredView() {
  try {
    const stored = localStorage.getItem(VIEW_STORAGE_KEY);
    return VIEW_MODES.includes(stored) ? stored : 'tile';
  } catch {
    return 'tile';
  }
}

async function ensureView(mode) {
  if (mode === 'tile') {
    if (tileComponent.value) return;
    try {
      const mod = await import('../../components/portal/PortalRegionTileMap.vue');
      tileComponent.value = markRaw(mod.default);
    } catch {
      loadFailed.value = true;
    }
    return;
  }
  if (realComponent.value) return;
  try {
    const mod = await import('../../components/portal/PortalRegionMap.vue');
    realComponent.value = markRaw(mod.default);
  } catch {
    loadFailed.value = true;
  }
}

function setView(mode) {
  const next = VIEW_MODES.includes(mode) ? mode : 'tile';
  viewMode.value = next;
  loadFailed.value = false;
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  } catch {
    // ignore：隐私模式下写不进去不影响本次会话
  }
  void ensureView(next);
}

const ENTRY_DEFS = [
  { key: 'events', path: 'events', labelKey: 'nav.events', descKey: 'region.entryEvents', mark: '01' },
  { key: 'teams', path: 'teams', labelKey: 'nav.teams', descKey: 'region.entryTeams', mark: '02' },
  { key: 'leagues', path: 'leagues', labelKey: 'nav.leagues', descKey: 'region.entryLeagues', mark: '03' },
  { key: 'stats', path: 'stats', labelKey: 'nav.stats', descKey: 'region.entryStats', mark: '04' },
  {
    key: 'star-players',
    path: 'star-players',
    labelKey: 'nav.starPlayers',
    descKey: 'region.entryStarPlayers',
    mark: '05'
  }
];

const entries = computed(() =>
  ENTRY_DEFS.map((def) => ({
    ...def,
    // #751 P2 region：5 张入口卡统一携带当前大区/省份（ALL → store.query 为空对象，链接不带 region）。
    // 联盟自 P3 起也支持按区请求（由 PortalLeagues 保证）；入口卡统一携带当前 store.query。
    to: { path: portalPath(def.path), query: { ...store.query } }
  }))
);

const provinceOptions = computed(() => {
  const group = store.groups.find((g) => g.code === store.region);
  const adcodes = Array.isArray(group?.provinceAdcodes) ? group.provinceAdcodes : [];
  return adcodes
    .map((adcode) => ({ adcode: String(adcode), name: store.provinceNames[String(adcode)] || String(adcode) }))
    .filter((row) => row.adcode);
});

function groupLabel(group) {
  const key = `region.${String(group?.code || '').toLowerCase()}`;
  return te(key) ? t(key) : String(group?.name || group?.code || '');
}

function onSelect(code) {
  // 任务22（反馈 3）：显式选中态往返——点已选中的分区（或全区/台湾）→ 取消回未选取态
  //（8 键全暗、34 省全暗、URL 清 region/provinceAdcode）；点其他分区 = 切换选中；
  // 未选取时点全区/台湾 = 选中 ALL（全区亮起）。地图块与分区按钮同走此函数。
  // store.region 仍是数据口径（null→'ALL' 不过滤），hero 文案与入口卡行为不变。
  const requested = String(code || 'ALL');
  const next = requested === store.selectedRegion ? null : requested;
  store.setSelectedRegion(next);
  void writeRoute({ region: store.region, provinceAdcode: store.provinceAdcode });
}

function onSelectProvince(adcode) {
  store.setProvince(adcode);
  void writeRoute({ region: store.region, provinceAdcode: store.provinceAdcode });
}

function onClear() {
  // 评审 n8：只清除 region/provinceAdcode，其余 query（eventId/years/…）保留——复用 writeRoute。
  // 任务22：清除 = 回未选取态（setSelectedRegion(null) 同步视觉态与省份下钻）。
  store.setSelectedRegion(null);
  void writeRoute({ region: store.region, provinceAdcode: store.provinceAdcode });
}

onMounted(async () => {
  // 评审 m7：初始大区推导收敛到纯函数 resolveInitialRegion（URL 优先，缺省用本地默认值）
  applyInitial();
  const initialView = readStoredView();
  viewMode.value = initialView;
  await ensureView(initialView);
  await fetchGroups().catch(() => {});
});
</script>

<style scoped>
.bs-region-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px 0 40px;
  font-family: var(--bs-font-sans);
}
.bs-region-hero {
  position: relative;
  overflow: hidden;
  padding: 24px 24px;
  border-radius: var(--bs-radius-lg, 14px);
  background:
    radial-gradient(120% 120% at 88% -20%, rgba(201, 164, 91, 0.32), transparent 62%),
    linear-gradient(140deg, var(--bs-hero-start), var(--bs-hero-mid) 62%, var(--bs-hero-end));
  color: var(--bs-on-hero);
  box-shadow: 0 18px 40px -28px rgba(4, 16, 32, 0.9);
}
.bs-region-hero::after {
  content: '';
  position: absolute;
  inset: 8px;
  border: 1px solid var(--bs-hero-line);
  border-radius: calc(var(--bs-radius-lg, 14px) - 4px);
  pointer-events: none;
}
.bs-region-hero__eyebrow {
  margin: 0 0 6px;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--bs-accent);
}
.bs-region-hero__title {
  margin: 0;
  font-family: var(--bs-font-sans);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0;
}
.bs-region-hero__hint {
  margin: 8px 0 0;
  max-width: 62ch;
  font-size: 13px;
  line-height: 1.65;
  color: var(--bs-hero-muted);
}
.bs-region-hero__current {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 12px 0 0;
}
.bs-region-hero__current-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--bs-hero-muted);
}
.bs-region-hero__current-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--bs-accent);
}
.bs-region-map-slot__loading {
  margin: 0;
  padding: 22px;
  border: 1px dashed var(--bs-hairline);
  border-radius: var(--bs-radius-md, 10px);
  color: var(--bs-text-muted);
  font-size: 12px;
  text-align: center;
}
.bs-region-viewswitch {
  display: inline-flex;
  margin-bottom: 10px;
  border: 1px solid var(--bs-hairline);
  border-radius: 999px;
  overflow: hidden;
  background: var(--bs-surface);
}
.bs-region-viewswitch__btn {
  min-height: 36px;
  padding: 0 16px;
  border: 0;
  background: transparent;
  color: var(--bs-text-muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.bs-region-viewswitch__btn:hover {
  color: var(--bs-accent-ink);
}
.bs-region-viewswitch__btn.is-active {
  background: var(--bs-accent);
  color: var(--bs-on-accent);
  font-weight: 600;
}
.bs-region-viewswitch__btn:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.bs-region-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.bs-region-btn {
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid var(--bs-hairline);
  border-radius: 999px;
  background: var(--bs-surface);
  color: var(--bs-text);
  font: inherit;
  font-size: 14px;
  letter-spacing: 0;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, color 0.15s, transform 0.15s;
}
.bs-region-btn:hover {
  border-color: var(--bs-accent);
  transform: translateY(-1px);
}
.bs-region-btn.is-active {
  border-color: var(--bs-accent);
  background: var(--bs-accent);
  color: var(--bs-on-accent);
  font-weight: 600;
}
.bs-region-btn:focus-visible,
.bs-region-province:focus-visible,
.bs-region-entry:focus-visible,
.bs-region-entries__clear:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.bs-region-provinces {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md, 10px);
  background: var(--bs-surface-soft);
}
.bs-region-provinces__label {
  margin-right: 4px;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--bs-accent-ink);
}
.bs-region-province {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--bs-hairline);
  border-radius: 999px;
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.bs-region-province.is-active {
  border-color: var(--bs-accent);
  color: var(--bs-accent-ink);
  background: var(--bs-accent-soft);
  font-weight: 600;
}
.bs-region-entries {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.bs-region-entries__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.bs-region-entries__title {
  margin: 0;
  font-family: var(--bs-font-sans);
  font-size: 20px;
  font-weight: 600;
  color: var(--bs-ink);
}
.bs-region-entries__sub {
  margin: 0;
  font-size: 12px;
  color: var(--bs-text-muted);
}
.bs-region-entry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}
.bs-region-entry {
  display: grid;
  grid-template-columns: 34px 1fr;
  grid-template-rows: auto auto;
  gap: 2px 12px;
  padding: 16px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md, 10px);
  background: var(--bs-surface);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
}
.bs-region-entry:hover {
  border-color: var(--bs-accent);
  transform: translateY(-2px);
  box-shadow: 0 12px 24px -20px rgba(7, 26, 51, 0.6);
}
.bs-region-entry__mark {
  grid-row: span 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--bs-accent-soft);
  color: var(--bs-accent-ink);
  font-family: var(--bs-font-num);
  font-size: 13px; /* 序号标记：语言中立（不硬编码中文） */
  font-weight: 700;
  letter-spacing: 0.02em;
}
.bs-region-entry__name {
  font-size: 16px;
  font-weight: 600;
  color: var(--bs-ink);
}
.bs-region-entry__desc {
  font-size: 13px;
  color: var(--bs-text-muted);
}
.bs-region-entries__clear {
  align-self: flex-start;
  min-height: 44px;
  padding: 0 20px;
  border: 1px solid var(--bs-accent);
  border-radius: 999px;
  background: transparent;
  color: var(--bs-accent-ink);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.bs-region-entries__clear:hover { background: var(--bs-accent-soft); }
.bs-region-gap {
  padding: 12px 14px;
  border-left: 3px solid var(--bs-accent);
  border-radius: 0 var(--bs-radius-sm, 6px) var(--bs-radius-sm, 6px) 0;
  background: var(--bs-surface-soft);
}
.bs-region-gap__text {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--bs-text-muted);
}
@media (max-width: 640px) {
  .bs-region-page { gap: 16px; padding: 12px 0 32px; }
  .bs-region-hero { padding: 16px 18px; }
  .bs-region-hero__title { font-size: 18px; }
  .bs-region-buttons { gap: 8px; }
  .bs-region-btn { flex: 1 1 calc(50% - 8px); padding: 0 12px; font-size: 13px; }
  .bs-region-province { min-height: 44px; }
  .bs-region-entry-grid { grid-template-columns: 1fr; }
}
</style>
