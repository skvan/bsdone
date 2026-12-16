<template>
  <Teleport to="body">
    <div v-if="open" class="qst">
      <div class="qst__backdrop" @click="emit('cancel')"></div>
      <div class="qst__sheet" role="dialog" aria-modal="true" :aria-label="t('admin.quickRecord.stealTitle')">
        <span class="qst__grip" aria-hidden="true"></span>
        <h3 class="qst__title">{{ t('admin.quickRecord.stealTitle') }}</h3>

        <!-- 阶段 1：跑者清单（垒位＋背号姓名＋盗往目标垒；目标垒有人禁用） -->
        <template v-if="!picked">
          <p class="qst__hint">{{ t('admin.quickRecord.stealPickHint') }}</p>
          <p v-if="!rows.length" class="qst__empty">{{ t('admin.quickRecord.stealEmpty') }}</p>
          <div v-else class="qst__list" role="listbox" :aria-label="t('admin.quickRecord.stealPickHint')">
            <button
              v-for="row in rows"
              :key="row.fromBase"
              type="button"
              class="qst__row"
              role="option"
              :aria-selected="false"
              :disabled="!row.targetFree"
              :title="row.targetFree ? undefined : t('admin.quickRecord.stealTargetBlocked')"
              @click="picked = row"
            >
              <span class="qst__base">{{ t(`admin.quickRecord.stealBase${row.fromBase}`) }}</span>
              <span class="qst__runner">
                <span v-if="row.runner.number != null && row.runner.number !== ''" class="qst__num">#{{ row.runner.number }}</span>
                <span class="qst__name">{{ row.runner.name }}</span>
              </span>
              <span class="qst__to">{{ targetLabel(row.fromBase) }}</span>
            </button>
          </div>
        </template>

        <!-- 阶段 2：成功/失败二择确认 -->
        <template v-else>
          <p class="qst__ask">{{ t('admin.quickRecord.stealAsk') }}：{{ pickedLabel }}</p>
          <div class="qst__actions">
            <button
              type="button"
              class="qst__pick qst__pick--ok"
              @click="emit('pick', { fromBase: picked.fromBase, success: true })"
            >
              <b>{{ t('admin.quickRecord.stealSuccess') }}</b>
              <span>SB</span>
            </button>
            <button
              type="button"
              class="qst__pick qst__pick--fail"
              @click="emit('pick', { fromBase: picked.fromBase, success: false })"
            >
              <b>{{ t('admin.quickRecord.stealFail') }}</b>
              <span>CS</span>
            </button>
          </div>
          <button type="button" class="qst__back" @click="picked = null">‹ {{ t('admin.quickRecord.stealPickHint') }}</button>
        </template>

        <button type="button" class="qst__cancel" @click="emit('cancel')">
          {{ t('admin.quickRecord.confirmCancel') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// #770 快速记录·盗垒记录浮层（T2）：⋯ 菜单盗垒入口弹出（底部浮层，对齐 QrStrikeoutPicker 先例）。
// 两阶段：跑者清单（1/2 垒盗次垒、3 垒盗本垒；目标垒有人禁用）→ 成功/失败二择确认；
// 结果经 pick({fromBase, success}) 上抛，由页面调 engine.stealAttempt 后刷新视图。
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  open: { type: Boolean, default: false },
  // [{fromBase, runner:{playerId,name,number}, targetFree}]（页面从引擎 view.bases 派生）
  rows: { type: Array, default: () => [] }
});

const emit = defineEmits(['pick', 'cancel']);

const { t } = useI18n();

const picked = ref(null);

watch(() => props.open, (v) => {
  if (v) picked.value = null; // 每次打开重置选择
});

function targetLabel(fromBase) {
  if (fromBase === 3) return t('admin.quickRecord.stealToHome');
  if (fromBase === 2) return t('admin.quickRecord.stealToThird');
  return t('admin.quickRecord.stealToSecond');
}

const pickedLabel = computed(() => {
  if (!picked.value) return '';
  return `${t(`admin.quickRecord.stealBase${picked.value.fromBase}`)} · ${picked.value.runner.name} → ${targetLabel(picked.value.fromBase)}`;
});
</script>

<style scoped>
.qst {
  position: fixed;
  inset: 0;
  z-index: 2000;
}

.qst__backdrop {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--bs-ink) 45%, transparent);
}

.qst__sheet {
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

.qst__grip {
  align-self: center;
  width: 40px;
  height: 4px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-hairline);
}

.qst__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--bs-ink);
  text-align: center;
}

.qst__hint,
.qst__ask {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
  text-align: center;
}

.qst__empty {
  margin: 0;
  padding: var(--bs-space-sm) 0;
  font-size: 0.8125rem;
  color: var(--bs-text-faint);
  text-align: center;
}

/* ── 跑者清单 ── */
.qst__list {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
}

.qst__row {
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  cursor: pointer;
  text-align: left;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qst__row:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qst__row:active:not(:disabled) {
  transform: scale(0.99);
}

.qst__row:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qst__row:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

.qst__base {
  flex: 0 0 auto;
  min-width: 44px;
  padding: 3px 10px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--bs-chart-2) 12%, transparent);
  color: var(--bs-chart-2);
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}

.qst__runner {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.qst__num {
  flex: 0 0 auto;
  font-family: var(--bs-font-num);
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--bs-text-faint);
}

.qst__name {
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qst__to {
  flex: 0 0 auto;
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
}

/* ── 成功/失败二择 ── */
.qst__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xs);
}

.qst__pick {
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

.qst__pick:active {
  transform: scale(0.97);
}

.qst__pick:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

.qst__pick b {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--bs-text);
}

.qst__pick span {
  font-family: var(--bs-font-num);
  font-size: 0.75rem;
  font-weight: 700;
}

.qst__pick--ok {
  border-color: color-mix(in srgb, var(--bs-chart-2) 45%, transparent);
  background: color-mix(in srgb, var(--bs-chart-2) 10%, var(--bs-surface));
}

.qst__pick--ok span {
  color: var(--bs-chart-2);
}

.qst__pick--fail {
  border-color: color-mix(in srgb, var(--bs-danger) 45%, transparent);
  background: color-mix(in srgb, var(--bs-danger) 8%, var(--bs-surface));
}

.qst__pick--fail span {
  color: var(--bs-danger);
}

.qst__back {
  min-height: 44px;
  border: 0;
  background: transparent;
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qst__cancel {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.875rem;
  cursor: pointer;
}

@media (prefers-reduced-motion: reduce) {
  .qst__pick:active,
  .qst__row:active:not(:disabled) {
    transform: none;
  }
}
</style>
