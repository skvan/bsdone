<template>
  <div class="qrp">
    <div class="qrp__head">
      <button
        type="button"
        class="qrp__back"
        :disabled="disabled"
        @click="emit('back')"
      >‹ {{ t('admin.quickRecord.resBack') }}</button>
      <span v-if="direction" class="qrp__dir-chip">{{ t(`admin.quickRecord.dir${direction}`) }}</span>
    </div>

    <section
      v-for="group in groups"
      :key="group.key"
      class="qrp__group"
    >
      <h4 class="qrp__group-title">{{ group.title }}</h4>
      <div class="qrp__grid" :class="`qrp__grid--${group.key}`">
        <button
          v-for="code in group.codes"
          :key="code"
          type="button"
          class="qrp__opt"
          :class="{ 'qrp__opt--hit': group.key === 'hits', 'qrp__opt--out': group.key === 'outs' }"
          :disabled="disabled || !!gateReasons[code]"
          :title="gateReasons[code] || undefined"
          :aria-disabled="gateReasons[code] ? 'true' : undefined"
          @click="emit('pick', code)"
        >{{ t(`admin.quickRecord.res${code}`) }}</button>
      </div>
    </section>

    <!-- 局面闸提示（对齐完整版 LiveGamePitchMenu.vue 口径；仅在有限用时显示） -->
    <p v-if="gateNotice" class="qrp__gate" role="note">{{ gateNotice }}</p>
  </div>
</template>

<script setup>
// #770 快速记录·结果选择：安打/出局/其他三组（结果码对齐 advancement.js）。
// 「返回方向」由页面调 engine.undo() 回退到方向选择。
// T2 局面闸：SF 需 outs<2 且三垒有人；SH 需 outs<2 且垒上有人；DP 需 outs<2 且一垒有人
// （对齐完整版 LiveGamePitchMenu.vue）；禁用＋title 提示，引擎 setResult 同步守卫兜底。
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { HIT_CODES, OUT_CODES, OTHER_CODES } from '../../../utils/quickRecord/advancement.js';

const props = defineProps({
  direction: { type: String, default: null },
  disabled: { type: Boolean, default: false },
  outs: { type: Number, default: 0 },
  bases: { type: Object, default: () => ({ 1: null, 2: null, 3: null }) }
});

const emit = defineEmits(['pick', 'back']);

const { t } = useI18n();

const groups = computed(() => [
  { key: 'hits', title: t('admin.quickRecord.resGroupHits'), codes: HIT_CODES },
  { key: 'outs', title: t('admin.quickRecord.resGroupOuts'), codes: OUT_CODES },
  { key: 'others', title: t('admin.quickRecord.resGroupOthers'), codes: OTHER_CODES }
]);

// SF/SH/DP 当前局面禁用原因（空串 = 可用）
const gateReasons = computed(() => {
  const outs = Number(props.outs ?? 0);
  const b = props.bases ?? {};
  const runnerOn = (base) => !!b[base];
  const map = {};
  if (outs >= 2 || !runnerOn(3)) map.SF = t('admin.quickRecord.resGateSF');
  if (outs >= 2 || (!runnerOn(1) && !runnerOn(2) && !runnerOn(3))) map.SH = t('admin.quickRecord.resGateSH');
  if (outs >= 2 || !runnerOn(1)) map.DP = t('admin.quickRecord.resGateDP');
  return map;
});

const gateNotice = computed(() => {
  const parts = Object.entries(gateReasons.value)
    .map(([code, reason]) => `${t(`admin.quickRecord.res${code}`)}：${reason}`);
  return parts.length ? `${t('admin.quickRecord.resGateNotice')}：${parts.join('；')}` : '';
});
</script>

<style scoped>
.qrp {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

.qrp__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-xs);
}

.qrp__back {
  min-height: 44px;
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qrp__back:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qrp__back:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qrp__back:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qrp__dir-chip {
  padding: 4px 10px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 12%, transparent);
  color: var(--qr-accent, var(--bs-chart-2));
  font-size: 0.75rem;
  font-weight: 600;
}

.qrp__group {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
}

.qrp__group-title {
  margin: 0;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--bs-text-faint);
}

.qrp__grid {
  display: grid;
  gap: var(--bs-space-xs);
}

.qrp__grid--hits {
  grid-template-columns: repeat(2, 1fr);
}

.qrp__grid--outs {
  grid-template-columns: repeat(3, 1fr);
}

.qrp__grid--others {
  grid-template-columns: repeat(3, 1fr);
}

.qrp__opt {
  min-height: 48px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  color: var(--bs-text);
  font-size: 0.875rem;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    transform var(--bs-motion-fast) var(--bs-ease-out);
}

.qrp__opt:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qrp__opt:active:not(:disabled) {
  transform: scale(0.97);
}

.qrp__opt:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qrp__opt:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

/* 安打主键强化、出局红调 */
.qrp__opt--hit {
  font-weight: 600;
}

.qrp__opt--out {
  color: var(--bs-danger);
}

/* 局面闸提示条：受限码＋条件（≥11px 正文） */
.qrp__gate {
  margin: 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: color-mix(in srgb, var(--bs-danger) 6%, transparent);
  color: var(--bs-text-muted);
  font-size: 11px;
  line-height: 1.6;
}

@media (prefers-reduced-motion: reduce) {
  .qrp__opt:active:not(:disabled) {
    transform: none;
  }
}
</style>
