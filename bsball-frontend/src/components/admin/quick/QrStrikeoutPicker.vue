<template>
  <Teleport to="body">
    <div v-if="open" class="qsk">
      <div class="qsk__backdrop" @click="emit('cancel')"></div>
      <div class="qsk__sheet" role="dialog" aria-modal="true" :aria-label="t('admin.quickRecord.soTitle')">
        <span class="qsk__grip" aria-hidden="true"></span>
        <h3 class="qsk__title">{{ t('admin.quickRecord.soTitle') }}</h3>
        <p class="qsk__count">{{ t('admin.quickRecord.soCount', { balls, strikes }) }}</p>
        <div class="qsk__actions">
          <button
            type="button"
            class="qsk__pick qsk__pick--swing"
            @click="emit('pick', 'swing')"
          >
            <b>{{ t('admin.quickRecord.soSwing') }}</b>
            <span>K</span>
          </button>
          <button
            type="button"
            class="qsk__pick qsk__pick--looking"
            @click="emit('pick', 'looking')"
          >
            <b>{{ t('admin.quickRecord.soLooking') }}</b>
            <span>ꓘ</span>
          </button>
        </div>
        <button type="button" class="qsk__cancel" @click="emit('cancel')">
          {{ t('admin.quickRecord.confirmCancel') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// #770 快速记录·三振确认：第三颗好球后弹出（底部浮层），预设挥空三振、可选目送三振；
// 取消由页面调 engine.undo() 回到两好球。Teleport 到 body + backdrop，对齐 LiveGamePitchMenu 浮层先例。
import { useI18n } from 'vue-i18n';

defineProps({
  open: { type: Boolean, default: false },
  balls: { type: Number, default: 0 },
  strikes: { type: Number, default: 0 }
});

const emit = defineEmits(['pick', 'cancel']);

const { t } = useI18n();
</script>

<style scoped>
.qsk {
  position: fixed;
  inset: 0;
  z-index: 2000;
}

.qsk__backdrop {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--bs-ink) 45%, transparent);
}

.qsk__sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-xs) var(--bs-space-md) var(--bs-space-lg);
  border: 1px solid var(--bs-hairline);
  border-bottom: 0;
  border-radius: var(--bs-radius-lg) var(--bs-radius-lg) 0 0;
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-lg);
}

.qsk__grip {
  align-self: center;
  width: 40px;
  height: 4px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-hairline);
}

.qsk__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--bs-ink);
  text-align: center;
}

.qsk__count {
  margin: 0;
  font-family: var(--bs-font-num);
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
  text-align: center;
}

.qsk__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xs);
}

.qsk__pick {
  min-height: 64px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    transform var(--bs-motion-fast) var(--bs-ease-out);
}

.qsk__pick:active {
  transform: scale(0.97);
}

.qsk__pick:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

.qsk__pick b {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--bs-text);
}

.qsk__pick span {
  font-family: var(--bs-font-num);
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--bs-danger);
}

.qsk__pick--swing {
  border-color: color-mix(in srgb, var(--bs-chart-2) 45%, transparent);
  background: color-mix(in srgb, var(--bs-chart-2) 10%, var(--bs-surface));
}

.qsk__cancel {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.875rem;
  cursor: pointer;
}

@media (prefers-reduced-motion: reduce) {
  .qsk__pick:active {
    transform: none;
  }
}
</style>
