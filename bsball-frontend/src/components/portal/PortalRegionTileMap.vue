<template>
  <div class="bs-region-map bs-region-map--tile is-ready">
    <svg
      ref="svg"
      class="bs-region-tile__svg"
      :viewBox="`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`"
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
          'is-selected': tile.selected,
          'is-dim': tile.dim
        }"
        :data-tile="tile.adcode"
        :data-region-code="tile.code"
        role="button"
        tabindex="0"
        :aria-label="tile.label"
        :aria-pressed="tile.selected"
        @click="emit('select', tile.code)"
        @keydown="onKeydown($event, tile)"
      >
        <polygon
          v-for="(cell, i) in tile.cells"
          :key="i"
          class="bs-region-tile__shape"
          :points="cell.points"
          :fill="tile.fill"
        />
        <text class="bs-region-tile__label" :x="tile.cx" :y="tile.cy">{{ tile.name }}</text>
        <title>{{ tile.title }}</title>
      </g>
    </svg>
    <p class="bs-region-map__tip">{{ t('region.mapTipTile') }}</p>
  </div>
</template>

<script setup>
// #751 —— 分区页「等大六角 × 面积枚数」tilegram 视图（tile cartogram）。
// 色块面积按实际占比呈现：每省由若干等大六角拼成（格数 ∝ 面积^0.4，总数 88），
// hexGeometry pad=0 使同省与跨省六角无缝相邻（马赛克效果，无内部线条）。
// 34 省全独立配色（PROVINCE_COLORS，相邻省可区分）；选中反馈按分区生效——
// 选中分区或点击省份时，该分区全部省份一起放大 + 变红（--bs-map-selected），其余省暗化；
// region=ALL（含缺省）时全部 34 省一起亮起（全区=所有省份均为选中态，反馈 8：台湾不再独亮），
// 且不暗化任何省。
// 台湾/香港/澳门均可点选：台湾归属「全区」、港澳归属「华南」（映射见 portalRegionQuery.js）。
// 布局数据来自 portalRegionTileLayout.js（由 scripts/generate-region-tilegram.mjs 生成，
// 以常量提交，运行时不读 GeoJSON）；选中色与实景图共用 portalRegionPalette 口径。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { regionCodeFromProvinceAdcode } from '../../utils/portalRegionQuery';
import {
  PROVINCE_COLORS,
  UNASSIGNED_COLOR,
  SELECTED_FALLBACK
} from '../../utils/portalRegionPalette';
import {
  REGION_TILEGRAM,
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
const scale = ref(1); // 渲染区对 viewBox 的最小缩放比（宽/高取小者）
let themeObserver = null;
let resizeObserver = null;

const viewBox = tileViewBox(HEX_SIZE);
// pad=0：六角按外接尺寸原样绘制，同省/跨省均无缝拼贴
const { pointsAt } = hexGeometry(HEX_SIZE, 0);

// 字级按实际渲染比例保底：窄屏下不小于 11px（SVG 用户单位会随缩放变化）
const fontSize = computed(() => Math.max(13, MIN_LABEL_PX / (scale.value || 1)));

function readCssVar(name, fallback) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

const tiles = computed(() => {
  const highlight = selectedColor.value;
  // region=ALL（含缺省）：全部 34 省一起选中（全区=所有省份亮起），不暗化任何省；
  // region=七区之一：该区省份整体选中，其余省暗化
  const isAll = !props.region || props.region === 'ALL';
  return REGION_TILEGRAM.map((tile) => {
    const code = regionCodeFromProvinceAdcode(tile.adcode);
    const selected = isAll ? true : code === props.region;
    const dim = !isAll && !selected;
    const regionName = code === 'ALL' ? t('region.allShort') : regionLabel(code);
    const label = `${tile.name}（${regionName}）`;
    // 该省全部格子同色渲染；省名标在簇的连续质心（所有格中心均值），
    // 多格省（如 6 格的内蒙古）文字视觉居中，不再吸附某一格
    let sumX = 0;
    let sumY = 0;
    const cells = tile.cells.map((cell) => {
      const { cx, cy } = tileCenter(cell, HEX_SIZE);
      sumX += cx;
      sumY += cy;
      return { points: pointsAt(cx, cy) };
    });
    const cx = sumX / tile.cells.length;
    const cy = sumY / tile.cells.length;
    const title = tile.emphasized ? `${label} · ${t('region.mapTipTile')}` : label;
    return {
      adcode: tile.adcode,
      name: tile.name,
      code,
      cells,
      cx,
      cy,
      emphasized: tile.emphasized,
      selected,
      dim,
      fill: selected ? highlight : PROVINCE_COLORS[tile.adcode] || UNASSIGNED_COLOR,
      label,
      title
    };
  });
});

function regionLabel(code) {
  const key = `region.${String(code).toLowerCase()}`;
  return te(key) ? t(key) : String(code);
}

function onKeydown(event, tile) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    emit('select', tile.code);
  }
}

function measure() {
  const el = svg.value;
  if (!el) return;
  // 修复：按宽/高两个方向的缩放取小者，避免 SVG 定高时横向溢出导致字级偏大
  const rect = el.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    scale.value = Math.min(rect.width / viewBox.width, rect.height / viewBox.height);
  }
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
  stroke: none;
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
.bs-region-tile.is-dim {
  opacity: 0.35;
}
/* 选中反馈（反馈 3）：该分区省份整体放大 + 变红；fill 变红由 tiles 计算的 --bs-map-selected 完成 */
.bs-region-tile.is-selected {
  transform: scale(1.12);
  transform-box: fill-box;
  transform-origin: 50% 50%;
}
.bs-region-tile.is-selected .bs-region-tile__label {
  fill: #ffffff;
}
.bs-region-tile:hover .bs-region-tile__shape,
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
