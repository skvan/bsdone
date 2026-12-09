<template>
  <div class="bs-region-map bs-region-map--tile is-ready">
    <svg
      ref="svg"
      class="bs-region-tile__svg"
      :viewBox="`0 0 ${viewBox.width} ${viewBox.height}`"
      preserveAspectRatio="xMidYMid meet"
      role="group"
      :aria-label="t('region.selectTitle')"
      :style="{ '--tile-font': `${fontSize}px` }"
    >
      <g
        v-for="tile in tiles"
        :key="tile.adcode"
        class="bs-region-tile"
        :class="{
          'is-gray': !tile.code,
          'is-selected': tile.selected,
          'is-dim': tile.dim
        }"
        :data-tile="tile.adcode"
        :data-region-code="tile.code || undefined"
        :role="tile.code ? 'button' : 'img'"
        :tabindex="tile.code ? 0 : undefined"
        :aria-label="tile.label"
        :aria-pressed="tile.code ? tile.selected : undefined"
        @click="tile.code && emit('select', tile.code)"
        @keydown="onKeydown($event, tile)"
      >
        <polygon class="bs-region-tile__shape" :points="tile.points" :fill="tile.fill" />
        <text class="bs-region-tile__label" :x="tile.cx" :y="tile.cy">{{ tile.name }}</text>
        <title>{{ tile.label }}</title>
      </g>
    </svg>
    <p class="bs-region-map__tip">{{ t('region.mapTipTile') }}</p>
  </div>
</template>

<script setup>
// #751 —— 分区页「六角蜂巢」视图（tile cartogram）
// 每省固定一格、等大可点：小行政区（沪/津/京/港/澳）不再被大省淹没。
// 纯 SVG、无第三方依赖；分色与选区口径与 PortalRegionMap.vue 完全一致（共用 portalRegionPalette）。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { regionCodeFromProvinceAdcode } from '../../utils/portalRegionQuery';
import {
  REGION_COLORS,
  UNASSIGNED_COLOR,
  SELECTED_FALLBACK
} from '../../utils/portalRegionPalette';
import {
  REGION_TILES,
  TILE_COLS,
  TILE_ROWS,
  hexGeometry,
  tileCenter,
  tileViewBox
} from '../../utils/portalRegionTileLayout';

const props = defineProps({
  region: { type: String, default: 'ALL' }
});
const emit = defineEmits(['select']);
const { t, te } = useI18n();

const HEX_SIZE = 40; // 外接圆半径（用户单位）
const THEME_ATTRS = ['class', 'data-portal-theme'];
const MIN_LABEL_PX = 11; // 设计契约：正文字级下限 11px

const svg = ref(null);
const selectedColor = ref(SELECTED_FALLBACK);
const scale = ref(1); // 渲染宽度 / viewBox 宽度
let themeObserver = null;
let resizeObserver = null;

const viewBox = tileViewBox(HEX_SIZE, TILE_COLS, TILE_ROWS);
const { pointsAt } = hexGeometry(HEX_SIZE);

// 字级按实际渲染比例保底：窄屏下不小于 11px（SVG 用户单位会随缩放变化）
const fontSize = computed(() => Math.max(13, MIN_LABEL_PX / (scale.value || 1)));

function readCssVar(name, fallback) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

const activeCode = computed(() => {
  const code = String(props.region || 'ALL');
  return code && code !== 'ALL' ? code : '';
});

const tiles = computed(() => {
  const highlight = selectedColor.value;
  return REGION_TILES.map((tile) => {
    const code = regionCodeFromProvinceAdcode(tile.adcode);
    const { cx, cy } = tileCenter(tile, HEX_SIZE);
    const selected = !!code && activeCode.value === code;
    const dim = !!code && !!activeCode.value && !selected;
    const regionName = code ? regionLabel(code) : t('region.tileOutOfScope');
    return {
      ...tile,
      code,
      cx,
      cy,
      points: pointsAt(cx, cy),
      selected,
      dim,
      fill: !code ? UNASSIGNED_COLOR : selected ? highlight : REGION_COLORS[code],
      label: `${tile.name}（${regionName}）`
    };
  });
});

function regionLabel(code) {
  const key = `region.${String(code).toLowerCase()}`;
  return te(key) ? t(key) : String(code);
}

function onKeydown(event, tile) {
  if (!tile.code) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    emit('select', tile.code);
  }
}

function measure() {
  const el = svg.value;
  if (!el) return;
  const rendered = el.getBoundingClientRect().width;
  if (rendered > 0) scale.value = rendered / viewBox.width;
}

onMounted(() => {
  selectedColor.value = readCssVar('--bs-map-selected', SELECTED_FALLBACK);
  measure();
  if (typeof ResizeObserver !== 'undefined' && svg.value) {
    resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(svg.value);
  }
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      selectedColor.value = readCssVar('--bs-map-selected', SELECTED_FALLBACK);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: THEME_ATTRS });
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  themeObserver?.disconnect();
  themeObserver = null;
});
</script>

<style scoped>
.bs-region-map--tile {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-lg, 14px);
  background:
    radial-gradient(120% 90% at 15% 0%, var(--bs-accent-soft), transparent 60%),
    var(--bs-surface-soft);
}
.bs-region-tile__svg {
  width: 100%;
  height: 425px;
  display: block;
}
.bs-region-tile {
  cursor: pointer;
  transition: opacity 0.18s, transform 0.18s, filter 0.18s;
  outline: none;
}
.bs-region-tile__shape {
  stroke: rgba(7, 26, 51, 0.22);
  stroke-width: 1;
}
.bs-region-tile__label {
  font-family: var(--bs-font-sans);
  font-size: var(--tile-font, 13px);
  font-weight: 600;
  fill: #20150a;
  text-anchor: middle;
  dominant-baseline: central;
  pointer-events: none;
}
.bs-region-tile.is-gray {
  cursor: default;
}
.bs-region-tile.is-gray .bs-region-tile__label {
  fill: #5c5c5c;
}
.bs-region-tile.is-dim {
  opacity: 0.35;
}
.bs-region-tile.is-selected .bs-region-tile__shape {
  stroke: #8e0b21;
  stroke-width: 2.5;
}
.bs-region-tile:hover:not(.is-gray) .bs-region-tile__shape,
.bs-region-tile:focus-visible .bs-region-tile__shape {
  filter: brightness(1.06);
}
.bs-region-tile:focus-visible .bs-region-tile__shape {
  stroke: var(--bs-accent);
  stroke-width: 2.5;
}
.bs-region-map__tip {
  margin: 0;
  color: var(--bs-text-faint);
  font-size: 12px;
  text-align: center;
}
@media (max-width: 640px) {
  .bs-region-tile__svg {
    height: 300px;
  }
}
</style>
