<template>
  <div v-if="preview" class="qbc">
    <div class="qbc__head">
      <span class="qbc__title">{{ t('admin.quickRecord.cfTitle') }}</span>
      <span class="qbc__result">
        {{ t(`admin.quickRecord.res${preview.code}`) }}
        <template v-if="preview.direction"> · {{ t(`admin.quickRecord.dir${preview.direction}`) }}</template>
      </span>
    </div>

    <p class="qbc__hint">{{ t('admin.quickRecord.cfHint') }}</p>

    <!-- 垒包预览：点击垒位循环微调跑者去向（打者不在微调范围） -->
    <div class="qbc__diamond-wrap">
      <button
        v-for="b in [1, 2, 3]"
        :key="b"
        type="button"
        class="qbc__base"
        :class="[
          `qbc__base--${b}`,
          { 'is-on': !!preview.basesAfter[b] }
        ]"
        :aria-label="baseAria(b)"
        @click="emit('edit', { type: 'baseCycle', base: b })"
      >
        <b v-if="preview.basesAfter[b]">{{ runnerNumber(preview.basesAfter[b]) }}</b>
      </button>
      <span class="qbc__plate" aria-hidden="true"></span>

      <!-- 打者去向 chip -->
      <span class="qbc__batter-chip" :class="{ 'qbc__batter-chip--out': preview.batterOutcome === 'out' }">
        <template v-if="preview.batterOutcome === 'out'">{{ t('admin.quickRecord.cfBatterOut') }}</template>
        <template v-else-if="preview.batterBase === 4">{{ t('admin.quickRecord.cfBatterScore') }}</template>
        <template v-else-if="preview.batterBase">{{ t(`admin.quickRecord.cfToBase${preview.batterBase}`) }}</template>
        <template v-else>{{ t(`admin.quickRecord.res${preview.code}`) }}</template>
        · {{ t('admin.quickRecord.cfBatter') }} {{ preview.batter?.number ? `#${preview.batter.number}` : preview.batter?.name }}
      </span>
    </div>

    <!-- 局面摘要 -->
    <div class="qbc__summary">
      <span v-if="preview.runs.length" class="qbc__chip qbc__chip--score">
        {{ t('admin.quickRecord.cfRuns', { n: preview.runs.length }) }}
        <em>{{ runnerList(preview.runs) }}</em>
      </span>
      <span v-if="preview.outRunners.length" class="qbc__chip qbc__chip--out">
        {{ t('admin.quickRecord.cfOuts', { n: preview.outRunners.length }) }}
        <em>{{ runnerList(preview.outRunners) }}</em>
      </span>
      <span v-if="!preview.runs.length && !preview.outRunners.length" class="qbc__chip qbc__chip--quiet">
        {{ t('admin.quickRecord.cfNoChange') }}
      </span>
    </div>

    <!-- 打点微调 -->
    <div class="qbc__rbi">
      <span class="qbc__rbi-label">{{ t('admin.quickRecord.cfRbi') }}</span>
      <div class="qbc__rbi-stepper">
        <button
          type="button"
          class="qbc__rbi-btn"
          :disabled="preview.rbi <= 0"
          :aria-label="t('admin.quickRecord.cfRbiMinus')"
          @click="emit('edit', { type: 'rbi', value: preview.rbi - 1 })"
        >−</button>
        <span class="qbc__rbi-value">{{ preview.rbi }}</span>
        <button
          type="button"
          class="qbc__rbi-btn"
          :disabled="preview.rbi >= 4"
          :aria-label="t('admin.quickRecord.cfRbiPlus')"
          @click="emit('edit', { type: 'rbi', value: preview.rbi + 1 })"
        >＋</button>
      </div>
    </div>

    <div class="qbc__actions">
      <button type="button" class="qbc__back" @click="emit('back')">
        {{ t('admin.quickRecord.cfBack') }}
      </button>
      <button type="button" class="qbc__confirm" @click="emit('confirm')">
        {{ t('admin.quickRecord.cfConfirm') }}
      </button>
    </div>
  </div>
</template>

<script setup>
// #770 快速记录·局面确认：预推垒包预览 + 点击垒位循环微调（占垒→得分→出局→空）+ 打点手动微调。
// 所有微调经 edit 事件上抛（页面调 engine.applyPreviewEdit），确认后由页面调 engine.confirmPlay()。
import { useI18n } from 'vue-i18n';

defineProps({
  preview: { type: Object, default: null }
});

const emit = defineEmits(['confirm', 'edit', 'back']);

const { t } = useI18n();

function runnerNumber(runner) {
  return runner?.number ?? '?';
}

function runnerList(entries) {
  return entries
    .map((e) => (e.runner?.number ? `#${e.runner.number}` : e.runner?.name ?? '?'))
    .join(' ');
}

function baseAria(base) {
  return t('admin.quickRecord.cfBaseN', { n: base });
}
</script>

<style scoped>
.qbc {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

.qbc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-xs);
}

.qbc__title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qbc__result {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--qr-accent, var(--bs-chart-2));
}

.qbc__hint {
  margin: 0;
  font-size: 0.6875rem;
  color: var(--bs-text-faint);
}

/* ── 垒包预览 ── */
.qbc__diamond-wrap {
  position: relative;
  width: 132px;
  height: 108px;
  margin: var(--bs-space-xs) auto;
}

.qbc__base {
  position: absolute;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--bs-hairline);
  border-radius: 5px;
  background: var(--bs-surface-elevated);
  transform: rotate(45deg);
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    border-color var(--bs-motion-fast) var(--bs-ease-out);
}

.qbc__base.is-on {
  background: var(--bs-success);
  border-color: var(--bs-success);
}

.qbc__base b {
  transform: rotate(-45deg);
  font-family: var(--bs-font-num);
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--bs-on-hero);
}

.qbc__base:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qbc__base--2 {
  top: 0;
  left: 50%;
  margin-left: -17px;
}

.qbc__base--1 {
  right: 12px;
  bottom: 14px;
}

.qbc__base--3 {
  left: 12px;
  bottom: 14px;
}

.qbc__plate {
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border: 1.5px solid var(--bs-hairline-soft);
  transform: rotate(45deg);
}

.qbc__batter-chip {
  position: absolute;
  left: 50%;
  bottom: -8px;
  transform: translateX(-50%);
  white-space: nowrap;
  padding: 3px 10px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 12%, var(--bs-surface));
  border: 1px solid color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 30%, transparent);
  color: var(--qr-accent, var(--bs-chart-2));
  font-size: 0.6875rem;
  font-weight: 600;
}

.qbc__batter-chip--out {
  background: color-mix(in srgb, var(--bs-danger) 10%, var(--bs-surface));
  border-color: color-mix(in srgb, var(--bs-danger) 30%, transparent);
  color: var(--bs-danger);
}

/* ── 摘要与打点 ── */
.qbc__summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--bs-space-xs);
  justify-content: center;
}

.qbc__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: var(--bs-radius-full);
  font-size: 0.75rem;
}

.qbc__chip em {
  font-style: normal;
  font-family: var(--bs-font-num);
  font-size: 0.6875rem;
  color: var(--bs-text-muted);
}

.qbc__chip--score {
  background: color-mix(in srgb, var(--bs-success) 12%, transparent);
  color: var(--bs-success);
}

.qbc__chip--out {
  background: color-mix(in srgb, var(--bs-danger) 10%, transparent);
  color: var(--bs-danger);
}

.qbc__chip--quiet {
  background: var(--bs-surface-soft);
  color: var(--bs-text-faint);
}

.qbc__rbi {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--bs-space-sm);
}

.qbc__rbi-label {
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
}

.qbc__rbi-stepper {
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xs);
}

.qbc__rbi-btn {
  width: 44px;
  height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-size: 1rem;
  cursor: pointer;
}

.qbc__rbi-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.qbc__rbi-btn:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qbc__rbi-value {
  min-width: 28px;
  text-align: center;
  font-family: var(--bs-font-num);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--bs-ink);
}

/* ── 动作 ── */
.qbc__actions {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: var(--bs-space-xs);
}

.qbc__back {
  min-height: 48px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.9375rem;
  cursor: pointer;
}

.qbc__back:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qbc__back:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qbc__confirm {
  min-height: 48px;
  border: 1px solid transparent;
  border-radius: var(--bs-radius-md);
  background: var(--qr-accent, var(--bs-chart-2));
  color: var(--bs-on-hero);
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform var(--bs-motion-fast) var(--bs-ease-out);
}

.qbc__confirm:active {
  transform: scale(0.97);
}

.qbc__confirm:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .qbc__confirm:active {
    transform: none;
  }
}
</style>
