<template>
  <div class="qdp">
    <div class="qdp__head">
      <span class="qdp__title">{{ t('admin.quickRecord.dirTitle') }}</span>
      <span v-if="batter" class="qdp__batter">
        {{ batter.order }}. {{ batter.name }}<template v-if="batter.number"> #{{ batter.number }}</template>
      </span>
    </div>

    <div class="qdp__grid" role="group" :aria-label="t('admin.quickRecord.dirTitle')">
      <button
        v-for="dir in DIRECTIONS"
        :key="dir"
        type="button"
        class="qdp__cell"
        :disabled="disabled"
        @click="emit('pick', dir)"
      >{{ t(`admin.quickRecord.dir${dir}`) }}</button>
    </div>

    <button
      type="button"
      class="qdp__back"
      :disabled="disabled"
      @click="emit('back')"
    >‹ {{ t('admin.quickRecord.dirBack') }}</button>
  </div>
</template>

<script setup>
// #770 快速记录·方向选择：九宫格（投捕一二三游左中右），「返回投球」由页面调 engine.undo() 回退。
import { useI18n } from 'vue-i18n';
import { DIRECTIONS } from '../../../utils/quickRecord/texts.js';

defineProps({
  batter: { type: Object, default: null },
  disabled: { type: Boolean, default: false }
});

const emit = defineEmits(['pick', 'back']);

const { t } = useI18n();
</script>

<style scoped>
.qdp {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

.qdp__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-xs);
}

.qdp__title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qdp__batter {
  font-size: 0.75rem;
  color: var(--bs-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qdp__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--bs-space-xs);
}

.qdp__cell {
  min-height: 52px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  color: var(--bs-text);
  font-size: 0.9375rem;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    transform var(--bs-motion-fast) var(--bs-ease-out);
}

.qdp__cell:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qdp__cell:active:not(:disabled) {
  transform: scale(0.97);
}

.qdp__cell:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qdp__cell:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qdp__back {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.875rem;
  cursor: pointer;
}

.qdp__back:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qdp__back:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qdp__back:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .qdp__cell:active:not(:disabled) {
    transform: none;
  }
}
</style>
