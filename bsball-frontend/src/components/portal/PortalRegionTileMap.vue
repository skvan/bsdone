<template>
  <div class="bs-region-map bs-region-map--tile is-ready">
    <div class="bs-region-styleswitch" role="group" :aria-label="t('region.viewSwitch')">
      <button
        type="button"
        class="bs-region-styleswitch__btn"
        :class="{ 'is-active': style === 'hex' }"
        :aria-pressed="style === 'hex'"
        data-style="hex"
        @click="setStyle('hex')"
      >
        {{ t('region.styleHex') }}
      </button>
      <button
        type="button"
        class="bs-region-styleswitch__btn"
        :class="{ 'is-active': style === 'block' }"
        :aria-pressed="style === 'block'"
        data-style="block"
        @click="setStyle('block')"
      >
        {{ t('region.styleBlock') }}
      </button>
    </div>
    <svg
      ref="svg"
      class="bs-region-tile__svg"
      :class="style === 'hex' ? 'is-hex' : 'is-block'"
      :viewBox="`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`"
      preserveAspectRatio="xMidYMid meet"
      role="group"
      :aria-label="t('region.selectTitle')"
      :style="{ '--tile-font': `${fontSize}px`, '--tile-border': borderColor }"
    >
      <g
        v-for="tile in tiles"
        :key="tile.adcode"
        class="bs-region-tile"
        :class="{
          'is-selected': tile.selected,
          'is-lifted': tile.lifted,
          'is-enlarged': !!tile.enlargedD
        }"
        :data-tile="tile.adcode"
        :data-region-code="tile.code"
        role="button"
        tabindex="0"
        :aria-label="tile.label"
        :aria-pressed="tile.selected"
        @click="emit('select', tile.code)"
        @keydown="onKeydown($event, tile)"
        @mouseenter="hoverAdcode = tile.adcode"
        @mouseleave="hoverAdcode = null"
        @focus="onTileFocus(tile, $event)"
        @blur="hoverAdcode = null"
      >
        <path
          class="bs-region-tile__shape"
          :d="tile.d"
          :fill="tile.fill"
          fill-rule="evenodd"
        />
        <path
          v-if="tile.outlineD"
          class="bs-region-tile__outline"
          :d="tile.outlineD"
        />
        <path
          v-if="tile.enlargedD"
          class="bs-region-tile__enlarged"
          :d="tile.enlargedD"
          :fill="tile.fill"
          fill-rule="evenodd"
        />
        <!-- 任务 #43：hex 标签保留省 g 内（34/34 命中本省无遮盖）；block 标签提升到顶层 labels 层 -->
        <text v-if="style === 'hex'" class="bs-region-tile__label" :x="tile.cx" :y="tile.cy">{{ tile.name }}</text>
        <title>{{ tile.title }}</title>
      </g>
      <!-- 引线独立 overlay 层：置于省 g 之外，避免省 g 的 bbox 膨胀影响点击命中 -->
      <g class="bs-region-tile__leaders" aria-hidden="true" style="pointer-events: none">
        <line
          v-for="leader in leaders"
          :key="leader.adcode"
          class="bs-region-tile__leader"
          :x1="leader.x1"
          :y1="leader.y1"
          :x2="leader.x2"
          :y2="leader.y2"
        />
      </g>
      <!-- 任务 #43：块状形态标签独立顶层 —— SVG 按 DOM 序绘制，标签与省形同层混排时，
           外置标签（北京落在山东形上）/跨段标签（甘肃左半压青海）会被后绘他省形遮盖。
           所有省形（含放大块）与引线先绘、标签最后绘；pointer-events:none 不阻挡省形点击；
           交互态（选中白字 / hover 黑字 / 光晕）由 class 镜像（is-selected / is-hover / is-enlarged）。 -->
      <g v-if="style === 'block'" class="bs-region-tile__labels" aria-hidden="true" style="pointer-events: none">
        <text
          v-for="tile in tiles"
          :key="tile.adcode"
          class="bs-region-tile__label"
          :class="{
            'is-selected': tile.selected,
            'is-hover': hoverAdcode === tile.adcode,
            'is-enlarged': !!tile.enlargedD
          }"
          :data-tile="tile.adcode"
          :x="tile.cx"
          :y="tile.cy"
        >{{ tile.name }}</text>
      </g>
    </svg>
    <p class="bs-region-map__tip">{{ t('region.mapTipTile') }}</p>
  </div>
</template>

<script setup>
// #751 —— 分区页 tile 视图双形态（任务 #14）：
//   A「六角蜂巢」（默认）：等大尖顶六角，格心落在哪个省就属哪个省，轮廓与相对位置来自真实地理；
//   C「块状拼接」：真实省界拓扑保持简化（arc 单次 DP 回填，省界不开缝），大小不一的直边块。
// 两者共用同一套交互契约：34 个省 g（role=button / tabindex / aria-pressed / <title>）。
// 任务22 选取语义：视觉态由 selectedRegion 驱动（任务 #32 未选取全亮：null=未选取→
// 34 省各自省色全亮不压暗；'ALL'=全区亮起；七区码=该区 selected+lifted、其余省保持原色全亮）；
// 未传 selectedRegion（旧调用方）回退 region（ALL=全亮）。
// 数据口径 region 不变（ALL=不过滤），hero 文案 / 入口卡不受影响。
// 京津沪港澳 5 省面积极小：用外置放大块（enlarged）+ 引线（leader）标示，
// 放大块属于该省 g（可点、随选中态变色），引线画在独立 overlay 层（不参与点击命中）。
// 台湾点击仍 emit 'ALL'、港澳 emit 'SOUTH'（映射见 portalRegionQuery.js，不在此改）。
// 布局数据来自 portalRegionHexLayout.js / portalRegionBlockLayout.js（由
// scripts/generate-region-layouts.mjs 产出后以常量提交，运行时不读 GeoJSON）。
// 几何口径单一来源：hex 形态的格心一律走 tileCenter()（0 基 odd-r，奇数行右移半格），
// 六角顶点一律走 hexGeometry().pointsAt()，**不得在组件内另写行相位**。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { regionCodeFromProvinceAdcode } from '../../utils/portalRegionQuery';
import {
  PROVINCE_COLORS,
  UNASSIGNED_COLOR,
  SELECTED_STRONG_FALLBACK,
  BORDER_COLOR
} from '../../utils/portalRegionPalette';
import {
  HEX_EDGE_DEG,
  ENLARGED_HEX_SCALE,
  REGION_HEX,
  hexGeometry,
  tileCenter,
  hexViewBox
} from '../../utils/portalRegionHexLayout';
import { BLOCK_UNIT, REGION_BLOCKS, blockViewBox } from '../../utils/portalRegionBlockLayout';

const props = defineProps({
  region: { type: String, default: 'ALL' },
  // 任务22：显式选中态（null=未选取 / 'ALL'=全区 / 七区码）。分区页必传；
  // undefined（未传）时回退 region 兼容旧调用方。
  selectedRegion: { type: String, default: undefined }
});
const emit = defineEmits(['select']);
const { t, te } = useI18n();

// 与 C 形态统一 viewBox 单位体系：1° = BLOCK_UNIT 个 SVG 用户单位
const HEX_SIZE = HEX_EDGE_DEG * BLOCK_UNIT;
const STYLE_KEY = 'bs-ball-portal-region-style';
const THEME_ATTRS = ['class', 'data-portal-theme'];
const MIN_LABEL_PX = 11; // 设计契约：正文字级下限 11px
const borderColor = BORDER_COLOR;

const svg = ref(null);
const selectedColor = ref(SELECTED_STRONG_FALLBACK);
const scale = ref(1); // 渲染区对 viewBox 的最小缩放比（宽/高取小者）
const style = ref(readStoredStyle());
// 任务 #43：块状顶层标签的 hover/focus-visible 黑字态镜像（标签已移出省 g，
// 原 :hover/:focus-visible 后代选择器跨不到顶层，由省 g 事件同步 adcode）
const hoverAdcode = ref(null);
let themeObserver = null;
let resizeObserver = null;

// hex 形态几何：pad=0 无缝（反馈 1：格间黑缝根源是 pad=1 的几何缝 + 逐格描边），
// 省界观感由生成器预算的 outline 轮廓层承担，不再描内部六角线
const { pointsAt } = hexGeometry(HEX_SIZE);
/** pointsAt 返回 "x,y x,y …"（无括号），转成与 C 形态同形的 `M x,y L x,y … Z` 子路径。 */
const polyToPath = (points) => `M${points.split(' ').join('L')}Z`;

const viewBox = computed(() => (style.value === 'block' ? blockViewBox() : hexViewBox(HEX_SIZE)));

// 字级按实际渲染比例保底：窄屏下不小于 11px（SVG 用户单位会随缩放变化）
const fontSize = computed(() => Math.max(13, MIN_LABEL_PX / (scale.value || 1)));

function readStoredStyle() {
  if (typeof window === 'undefined' || !window.localStorage) return 'hex';
  try {
    return window.localStorage.getItem(STYLE_KEY) === 'block' ? 'block' : 'hex';
  } catch {
    return 'hex';
  }
}

function setStyle(next) {
  if (next !== 'hex' && next !== 'block') return;
  style.value = next;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STYLE_KEY, next);
  } catch {
    // 隐私模式等场景下写入失败：仅本次会话内生效
  }
}

function readCssVar(name, fallback) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

const tiles = computed(() => {
  const highlight = selectedColor.value;
  // 任务22：视觉选中态解耦 —— 任务 #32 未选取全亮：selectedRegion（null=未选取→34 省各自
  // 省色全亮、0 selected）；'ALL'=全区亮起（34 selected）；七区码=该区 selected+lifted、
  // 其余省保持原色全亮不压暗（is-dim 机制已移除）。
  // undefined（旧调用方未传）回退数据口径 region（ALL/缺省=全亮）。
  const visualRegion =
    props.selectedRegion !== undefined ? props.selectedRegion : props.region || 'ALL';
  const isAll = visualRegion === 'ALL';
  const isBlock = style.value === 'block';
  const source = isBlock ? REGION_BLOCKS : REGION_HEX;
  return source.map((entry) => {
    const code = regionCodeFromProvinceAdcode(entry.adcode);
    const selected = isAll || (!!visualRegion && code === visualRegion);
    const regionName = code === 'ALL' ? t('region.allShort') : regionLabel(code);
    const label = `${entry.name}（${regionName}）`;
    let d = '';
    let enlargedD = '';
    let outlineD = '';
    let cx = 0;
    let cy = 0;
    let leader = null;
    if (isBlock) {
      d = entry.d;
      enlargedD = entry.enlarged?.d ?? '';
      [cx, cy] = entry.label;
      if (entry.leader) {
        leader = {
          x1: entry.leader.from[0],
          y1: entry.leader.from[1],
          x2: entry.leader.to[0],
          y2: entry.leader.to[1]
        };
      }
    } else {
      // 每省一条 path：本省全部格子的六角作为多子路径拼进去
      const parts = [];
      for (let i = 0; i < entry.cells.length; i += 2) {
        const { cx: px, cy: py } = tileCenter({ r: entry.cells[i], c: entry.cells[i + 1] }, HEX_SIZE);
        parts.push(polyToPath(pointsAt(px, py)));
      }
      d = parts.join('');
      if (entry.enlarged) {
        const { cx: ex, cy: ey } = tileCenter(entry.enlarged, HEX_SIZE);
        // 放大块倍数用数据值（0.6° 布局统一倍数为落位算出的 1.95，非上限 2.2）
        const { pointsAt: epAt } = hexGeometry(HEX_SIZE * (entry.enlarged.scale ?? ENLARGED_HEX_SCALE));
        enlargedD = polyToPath(epAt(ex, ey));
      }
      outlineD = entry.outline || '';
      const center = tileCenter(entry.label, HEX_SIZE);
      // 任务 #39 F5：5 小省标签可在自家放大块六角内微调（labelShift = 整数 SVG 单位，
      // 1° = BLOCK_UNIT 单位，与 HEX_SIZE 同一体系），避让他省放大块 bbox / 引线 / 标签盒
      const shift = entry.labelShift ?? [0, 0];
      cx = center.cx + shift[0];
      cy = center.cy + shift[1];
      if (entry.leader) {
        const from = tileCenter(entry.leader.from, HEX_SIZE);
        const to = tileCenter(entry.leader.to, HEX_SIZE);
        leader = { x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy };
      }
    }
    return {
      adcode: entry.adcode,
      name: entry.name,
      code,
      d,
      enlargedD,
      outlineD,
      cx,
      cy,
      leader,
      selected,
      lifted: !isAll && selected,
      fill: selected ? highlight : PROVINCE_COLORS[entry.adcode] || UNASSIGNED_COLOR,
      label,
      title: label
    };
  });
});

const leaders = computed(() =>
  tiles.value.filter((tile) => tile.leader).map((tile) => ({ adcode: tile.adcode, ...tile.leader }))
);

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

// 任务 #43：键盘 focus-visible 才镜像黑字（与 hex 既有 :focus-visible 口径一致，
// 鼠标点击引发的 focus 不触发）
function onTileFocus(tile, event) {
  hoverAdcode.value = event.target.matches(':focus-visible') ? tile.adcode : null;
}

function measure() {
  const el = svg.value;
  if (!el) return;
  // 按宽/高两个方向的缩放取小者，避免 SVG 定高时横向溢出导致字级偏大
  const rect = el.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    scale.value = Math.min(rect.width / viewBox.value.width, rect.height / viewBox.value.height);
  }
}

// 形态切换后 viewBox 改变 → 缩放比与字级需重算
watch(style, () => {
  nextTick(() => measure());
});

onMounted(() => {
  // 选中色读强化令牌 --bs-map-selected-strong（中国红 #DE2910，反馈 6）；
  // 实景地图 PortalRegionMap 仍用 --bs-map-selected，两令牌解耦互不影响
  selectedColor.value = readCssVar('--bs-map-selected-strong', SELECTED_STRONG_FALLBACK);
  measure();
  if (typeof ResizeObserver !== 'undefined' && svg.value) {
    resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(svg.value);
  }
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      selectedColor.value = readCssVar('--bs-map-selected-strong', SELECTED_STRONG_FALLBACK);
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
.bs-region-styleswitch {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
.bs-region-styleswitch__btn {
  padding: 3px 10px;
  border: 1px solid var(--bs-hairline);
  border-radius: 999px;
  background: transparent;
  color: var(--bs-text-faint);
  font-family: var(--bs-font-sans);
  font-size: 12px;
  line-height: 1.6;
  cursor: pointer;
}
.bs-region-styleswitch__btn.is-active {
  border-color: var(--bs-accent);
  color: var(--bs-text);
  font-weight: 600;
}
.bs-region-styleswitch__btn:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.bs-region-tile__svg {
  width: 100%;
  height: 425px;
  display: block;
}
.bs-region-tile {
  cursor: pointer;
  transition: filter 0.18s;
  outline: none;
}
/* 省块与放大块描边：block 形态用细描边（non-scaling-stroke）画真实省界；
   hex 形态 pad=0 格间无缝，shape 自身不描边（避免描出同省内部六角线 = IMG_5191 黑缝），
   省界观感由 outline 轮廓层承担；放大块在海域孤悬，保持细描边成块感 */
.bs-region-tile__shape,
.bs-region-tile__enlarged {
  stroke: var(--tile-border, rgba(7, 26, 51, 0.28));
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  transition: transform 0.18s;
}
.bs-region-tile__svg.is-hex .bs-region-tile__shape {
  stroke: none;
}
/* hex 省界外轮廓：生成器预算的「去同省共享边」边界环（跨省边保留），只描省市界线（反馈 5） */
.bs-region-tile__outline {
  fill: none;
  stroke: var(--tile-border, rgba(7, 26, 51, 0.28));
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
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
/* 任务 #36② 暗色可读性：块状形态下 5 小省（京津沪港澳）的标签可能被标签分离算法移出
   放大块色块（香港标签右移 2.06° 后整盒落在页面背景上）。标签 fill 恒为深色（省色调色板
   不随主题变化），落到暗色页面背景（--bs-surface-soft #101823）上几乎不可读 → 用
   paint-order 描边光晕：描边先画、fill 后画，字形内部颜色不变，只在字形外缘留一圈光晕；
   光晕色只消费令牌（--bs-map-label-halo / --bs-map-label-halo-selected，双主题声明），
   不在组件内硬编码。stroke-width 用 em，随字级等比缩放（窄屏字级变小时光晕同比变细）；
   取 0.14em：实测渲染盒间隙 10.13px @1x，扣除两侧光晕（各 0.77px）后净可见间隙 8.59px，
   仍 ≥ 8px（任务 #36① 硬要求）。
   仅作用于「块状 + 有放大块」的标签（任务 #43 后块状标签全部在顶层 labels 层，
   is-enlarged 由 class 镜像）：蜂巢形态标签恒压色块，不加光晕，保持既有观感；
   hover 黑字 / 选中白字两条规则只改 fill，与本规则不冲突。 */
.bs-region-tile__svg.is-block .bs-region-tile__labels .bs-region-tile__label.is-enlarged {
  paint-order: stroke fill;
  stroke: var(--bs-map-label-halo);
  stroke-width: 0.14em;
  stroke-linejoin: round;
}
.bs-region-tile__svg.is-block .bs-region-tile__labels .bs-region-tile__label.is-enlarged.is-selected {
  stroke: var(--bs-map-label-halo-selected);
}
/* 任务 #43：块状顶层标签交互态镜像 —— 选中白字；hover / focus-visible 黑字
   （is-hover 由省 g mouseenter/focus 同步，选中态优先保持白字） */
.bs-region-tile__labels .bs-region-tile__label.is-selected {
  fill: #ffffff;
}
.bs-region-tile__labels .bs-region-tile__label.is-hover:not(.is-selected) {
  fill: var(--bs-map-label-hover, #000000);
}
.bs-region-tile__leader {
  fill: none;
  stroke: var(--tile-border, rgba(7, 26, 51, 0.28));
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
/* 选中反馈：fill 中国红由 tiles 计算的 --bs-map-selected-strong 完成；
   单区选中时该区省份浮上（scale 1.06 + 投影，is-lifted），ALL 全亮态不缩放维持整图现状。
   缩放作用在图形自身（transform-box: fill-box），避免 5 小省的放大块把省 g 的 bbox 撑大
   导致省块与放大块一起向外位移。 */
.bs-region-tile.is-lifted .bs-region-tile__shape,
.bs-region-tile.is-lifted .bs-region-tile__enlarged {
  transform: scale(1.06);
  transform-box: fill-box;
  transform-origin: 50% 50%;
  filter: drop-shadow(0 2px 4px rgba(7, 26, 51, 0.4));
}
.bs-region-tile.is-selected .bs-region-tile__label {
  fill: #ffffff;
}
/* hover 反馈（#751 任务 #31）：省块加深（--bs-map-hover-filter，亮 0.82/暗 0.9）
   + 省名变黑（--bs-map-label-hover），两形态共用；选中省标签保持白字
   （:not(.is-selected)）；focus-visible 同步加深但不盖掉焦点描边 */
.bs-region-tile:hover .bs-region-tile__shape,
.bs-region-tile:hover .bs-region-tile__enlarged,
.bs-region-tile:focus-visible .bs-region-tile__shape,
.bs-region-tile:focus-visible .bs-region-tile__enlarged {
  filter: var(--bs-map-hover-filter, brightness(0.82));
}
.bs-region-tile:hover:not(.is-selected) .bs-region-tile__label,
.bs-region-tile:focus-visible:not(.is-selected) .bs-region-tile__label {
  fill: var(--bs-map-label-hover, #000000);
}
/* 选中（浮上）与 hover 同现：加深与 drop-shadow 组合而非覆盖 */
.bs-region-tile.is-lifted:hover .bs-region-tile__shape,
.bs-region-tile.is-lifted:hover .bs-region-tile__enlarged,
.bs-region-tile.is-lifted:focus-visible .bs-region-tile__shape,
.bs-region-tile.is-lifted:focus-visible .bs-region-tile__enlarged {
  filter: var(--bs-map-hover-filter, brightness(0.82))
    drop-shadow(0 2px 4px rgba(7, 26, 51, 0.4));
}
.bs-region-tile:focus-visible .bs-region-tile__shape,
.bs-region-tile:focus-visible .bs-region-tile__enlarged {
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
