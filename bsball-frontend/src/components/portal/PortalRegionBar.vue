<template>
  <div
    v-if="visible"
    class="bs-region-bar"
    :class="{ 'bs-region-bar--indicator': isIndicator }"
    role="group"
    :aria-label="t('region.dataScope')"
    :data-testid="isIndicator ? 'region-scope' : 'region-bar'"
  >
    <span class="bs-region-bar__label">{{ t('region.dataScope') }}</span>
    <template v-if="isIndicator">
      <strong class="bs-region-bar__value" data-testid="region-scope-value">{{ scopeValue }}</strong>
      <button type="button" class="bs-region-bar__clear" data-testid="region-scope-clear" @click="onClear">
        {{ t('region.clear') }}
      </button>
      <span class="bs-region-bar__hint">{{ t(hintKey) }}</span>
    </template>
    <template v-else>
      <label class="bs-region-bar__field">
        <span class="bs-region-bar__sr">{{ t('region.selectTitle') }}</span>
        <select class="bs-region-bar__select" :value="store.region" @change="onChange">
          <option value="ALL">{{ t('region.all') }}</option>
          <option v-for="group in selectGroups" :key="group.code" :value="group.code">
            {{ labelOf(group) }}
          </option>
        </select>
      </label>
      <button v-if="isFiltered" type="button" class="bs-region-bar__clear" @click="onClear">
        {{ t('region.clear') }}
      </button>
      <span v-if="isFiltered" class="bs-region-bar__hint">{{ t(hintKey) }}</span>
    </template>
  </div>
</template>

<script setup>
// #751 P2 —— Scope bar（DESIGN.md：单行 surface bar + 金色「数据范围」标签）
// 供列表页/统计页复用；选中即写 URL + 持久化（URL 是运行时真相）。
// mode="indicator"：只读作用域指示（当前大区名 + 清除入口），供赛事页/首页球队区块
// 等「不提供切换控件、但必须显式告知已被收窄」的区块复用（Issue #751 P2 评审 Major 1）。
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { usePortalRegion } from '../../composables/usePortalRegion';

const props = defineProps({
  mode: { type: String, default: 'select' },
  // 提示文案的 i18n 键（赛事页/首页球队区块各自说明「哪些区块被收窄」）
  hintKey: { type: String, default: 'region.barHint' }
});
const emit = defineEmits(['change']);
const { t, te } = useI18n();
const { store, isFiltered, fetchGroups, writeRoute } = usePortalRegion();

const isIndicator = computed(() => props.mode === 'indicator');
// 指示模式在未筛选时完全不渲染（不占位、不打扰）
const visible = computed(() => !isIndicator.value || isFiltered.value);
// 当前作用域名：大区名（省份已知时补省名，与目录一致）
const scopeValue = computed(() => {
  const province = store.provinceAdcode ? store.provinceNames[String(store.provinceAdcode)] : '';
  const region = store.regionLabel;
  return province ? `${region} · ${province}` : region;
});

// groups 异步拉取（或拉取失败）时，为已选中的大区保留临时选项，
// 避免 <select> 无匹配 option 导致显示空值。
const selectGroups = computed(() => {
  const list = store.groups || [];
  const code = store.region;
  if (!code || code === 'ALL' || list.some((group) => group.code === code)) return list;
  return [{ code, name: store.regionLabel }, ...list];
});

function labelOf(group) {
  const key = `region.${String(group.code || '').toLowerCase()}`;
  return te(key) ? t(key) : String(group.name || group.code || '');
}

onMounted(() => {
  // 目录用于下拉与省份名；未筛选的指示模式不需要它（regionLabel 走 i18n）
  if (!store.loaded && (visible.value || !isIndicator.value)) fetchGroups().catch(() => {});
});

async function onChange(event) {
  const next = event?.target?.value || 'ALL';
  // 复验 F1（#751 任务28）：与分区页 onSelect 同构——先 setSelectedRegion 同步显式
  // 选中态，再走 writeRoute 回声路径。Scope bar 的 ALL 与清除同口径 = 未选取；
  // 若直接 writeRoute（syncSelected:false 回声不重推选中态），stale 的 selectedRegion
  // 会被 persist 一并入 localStorage，重进分区页即「hero=华东、地图全区亮起」的口径分裂。
  // 参数须带 reconcile 后的完整态（provinceAdcode），否则回声会把 setSelectedRegion
  // 刚归一的省份覆盖回空（writeRoute 用 URL 语义覆盖 store）。
  store.setSelectedRegion(next === 'ALL' ? null : next);
  await writeRoute({ region: store.region, provinceAdcode: store.provinceAdcode });
  emit('change', next);
}

async function onClear() {
  // 清除 = 未选取（与 store.clear / 分区页 onClear 同口径）
  store.setSelectedRegion(null);
  await writeRoute({ region: store.region, provinceAdcode: store.provinceAdcode });
  emit('change', 'ALL');
}
</script>

<style scoped>
.bs-region-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 14px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md, 10px);
  background: var(--bs-surface);
  box-shadow: 0 1px 2px rgba(7, 26, 51, 0.04);
}
.bs-region-bar__label {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bs-accent-soft);
  color: var(--bs-accent-ink);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  white-space: nowrap;
}
.bs-region-bar--indicator {
  gap: 8px;
  padding: 6px 12px;
}
.bs-region-bar__value {
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--bs-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 640px) {
  .bs-region-bar--indicator { padding: 6px 10px; }
  .bs-region-bar__value { font-size: 13px; }
}
.bs-region-bar__field {
  position: relative;
  display: inline-flex;
  min-width: 0;
}
.bs-region-bar__select {
  min-height: 36px;
  max-width: 46vw;
  padding: 0 30px 0 12px;
  border: 1px solid var(--bs-hairline);
  border-radius: 999px;
  background: var(--bs-surface-soft);
  color: var(--bs-text);
  font: inherit;
  font-size: 13px;
  line-height: 34px;
  appearance: none;
  cursor: pointer;
  text-overflow: ellipsis;
}
.bs-region-bar__select:hover { border-color: var(--bs-accent); }
.bs-region-bar__select:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.bs-region-bar__field::after {
  content: '';
  position: absolute;
  top: 50%;
  right: 12px;
  width: 6px;
  height: 6px;
  margin-top: -7px;
  border-right: 1.5px solid var(--bs-text-muted);
  border-bottom: 1.5px solid var(--bs-text-muted);
  transform: rotate(45deg);
  pointer-events: none;
}
.bs-region-bar__clear {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--bs-accent-ink);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.bs-region-bar__clear:hover { border-color: var(--bs-accent); background: var(--bs-accent-soft); }
.bs-region-bar__hint {
  flex: 1 1 180px;
  min-width: 0;
  font-size: 12px;
  color: var(--bs-text-muted);
}
.bs-region-bar__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 640px) {
  .bs-region-bar { gap: 8px; padding: 8px 10px; }
  .bs-region-bar__select { min-height: 44px; max-width: 60vw; line-height: 42px; }
  .bs-region-bar__clear { min-height: 44px; }
  .bs-region-bar__hint { display: none; }
}
</style>
