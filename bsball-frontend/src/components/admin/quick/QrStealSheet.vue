<template>
  <Teleport to="body">
    <div v-if="open" class="qst">
      <div class="qst__backdrop" @click="emit('cancel')"></div>
      <div class="qst__sheet" role="dialog" aria-modal="true" :aria-label="sheetTitle">
        <span class="qst__grip" aria-hidden="true"></span>
        <h3 class="qst__title">{{ sheetTitle }}</h3>

        <!-- 盗垒模式（T2）：阶段 1 跑者清单（目标垒有人禁用）→ 阶段 2 成功/失败二择 -->
        <template v-if="mode === 'steal'">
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
        </template>

        <!-- #803 跑者移动模式：跑者清单 → 目标（空垒/本垒，占用禁用）→ 原因 -->
        <template v-else>
          <template v-if="!picked">
            <p class="qst__hint">{{ t('admin.quickRecord.movePickHint') }}</p>
            <p v-if="!rows.length" class="qst__empty">{{ t('admin.quickRecord.stealEmpty') }}</p>
            <div v-else class="qst__list" role="listbox" :aria-label="t('admin.quickRecord.movePickHint')">
              <button
                v-for="row in rows"
                :key="row.fromBase"
                type="button"
                class="qst__row"
                role="option"
                :aria-selected="false"
                @click="picked = row"
              >
                <span class="qst__base">{{ t(`admin.quickRecord.stealBase${row.fromBase}`) }}</span>
                <span class="qst__runner">
                  <span v-if="row.runner.number != null && row.runner.number !== ''" class="qst__num">#{{ row.runner.number }}</span>
                  <span class="qst__name">{{ row.runner.name }}</span>
                </span>
              </button>
            </div>
          </template>

          <!-- #804 修复（评审 Minor 6）：非三垒跑者选回本垒物理上不成立，sheet 内二次确认 -->
          <template v-else-if="homeConfirm">
            <p class="qst__ask">{{ t('admin.quickRecord.moveHomeConfirm') }}</p>
            <p class="qst__hint">{{ pickedLabel }} → {{ t('admin.quickRecord.stealToHome') }}</p>
            <div class="qst__actions">
              <button
                type="button"
                class="qst__pick qst__pick--ok"
                @click="confirmHome"
              >
                <b>{{ t('admin.quickRecord.moveHomeConfirmOk') }}</b>
              </button>
              <button
                type="button"
                class="qst__pick qst__pick--fail"
                @click="homeConfirm = false"
              >
                <b>‹ {{ t('admin.quickRecord.moveTargetHint') }}</b>
              </button>
            </div>
          </template>

          <template v-else-if="!target">
            <p class="qst__hint">{{ t('admin.quickRecord.moveTargetHint') }}：{{ pickedLabel }}</p>
            <div class="qst__grid" role="listbox" :aria-label="t('admin.quickRecord.moveTargetHint')">
              <button
                v-for="opt in moveTargets"
                :key="String(opt.value)"
                type="button"
                class="qst__cell"
                role="option"
                :aria-selected="false"
                :disabled="opt.disabled"
                :title="opt.blocked ? t('admin.quickRecord.moveTargetBlocked') : undefined"
                @click="pickTarget(opt)"
              >{{ opt.label }}</button>
            </div>
            <button type="button" class="qst__back" @click="picked = null">‹ {{ t('admin.quickRecord.movePickHint') }}</button>
          </template>

          <template v-else>
            <p class="qst__ask">{{ t('admin.quickRecord.moveCauseHint') }}：{{ movePickedLabel }}</p>
            <div class="qst__grid" role="listbox" :aria-label="t('admin.quickRecord.moveCauseHint')">
              <button
                v-for="c in moveCauses"
                :key="c.value"
                type="button"
                class="qst__cell"
                role="option"
                :aria-selected="false"
                @click="pickCause(c.value)"
              >{{ t(`admin.quickRecord.${c.key}`) }}</button>
            </div>
            <button type="button" class="qst__back" @click="target = null">‹ {{ t('admin.quickRecord.moveTargetHint') }}</button>
          </template>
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
// #803 扩充跑者移动模式（mode='move'）：跑者 → 目标（空垒/本垒，占用禁用）→ 原因；
// 结果经 move({fromBase, to, cause}) 上抛，由页面调 engine.moveRunner 后刷新视图。
// #804 评审修复：steal 确认补回目标垒箭头（Minor 3）、移动原因移除 STOLEN_BASE（Minor 4）、
// 非三垒回本垒 sheet 内二次确认（Minor 6）。
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  open: { type: Boolean, default: false },
  // 'steal'＝盗垒两阶段；'move'＝跑者移动三阶段（#803）
  mode: { type: String, default: 'steal' },
  // [{fromBase, runner:{playerId,name,number}, targetFree}]（页面从引擎 view.bases 派生）
  rows: { type: Array, default: () => [] },
  // #803 move 模式目标占用判断数据源（引擎 view.bases：{1,2,3}）
  bases: { type: Object, default: () => ({}) }
});

const emit = defineEmits(['pick', 'move', 'cancel']);

const { t } = useI18n();

const picked = ref(null);
const target = ref(null); // #803 move 模式已选目标（1/2/3 或 'home'）
// #804 修复（评审 Minor 6）：非三垒回本垒二次确认态
const homeConfirm = ref(false);

watch(() => props.open, (v) => {
  if (v) { picked.value = null; target.value = null; homeConfirm.value = false; } // 每次打开重置选择
});

function targetLabel(fromBase) {
  if (fromBase === 3) return t('admin.quickRecord.stealToHome');
  if (fromBase === 2) return t('admin.quickRecord.stealToThird');
  return t('admin.quickRecord.stealToSecond');
}

const pickedLabel = computed(() => {
  if (!picked.value) return '';
  const base = `${t(`admin.quickRecord.stealBase${picked.value.fromBase}`)} · ${picked.value.runner.name}`;
  // #804 修复（评审 Minor 3）：steal 二择确认补回目标垒箭头；move 模式目标未选不加箭头
  return props.mode === 'steal' ? `${base} → ${targetLabel(picked.value.fromBase)}` : base;
});

const sheetTitle = computed(() =>
  props.mode === 'move' ? t('admin.quickRecord.moveTitle') : t('admin.quickRecord.stealTitle')
);

// #803 move 模式目标选项：三个垒位＋本垒；起点与占用垒禁用（blocked 提示占用）
const moveTargets = computed(() => {
  const from = picked.value?.fromBase ?? null;
  const opts = [];
  for (const b of [1, 2, 3]) {
    opts.push({
      value: b,
      label: t(`admin.quickRecord.stealBase${b}`),
      disabled: b === from || !!props.bases?.[b],
      blocked: b !== from && !!props.bases?.[b]
    });
  }
  opts.push({ value: 'home', label: t('admin.quickRecord.stealToHome'), disabled: false, blocked: false });
  return opts;
});

// #803 移动原因选项（与引擎 MOVE_RUN_CAUSES 同序）。
// #804 修复（评审 Minor 4）：移除 STOLEN_BASE——盗垒一律走盗垒 sheet（含 CS 语义与记功），
// 避免移动选单出现与盗垒统计口径不一致的同名按钮（引擎移动不记 sb）。
const moveCauses = [
  { value: 'WILD_PITCH', key: 'moveCauseWildPitch' },
  { value: 'PASSED_BALL', key: 'moveCausePassedBall' },
  { value: 'ERROR', key: 'moveCauseError' },
  { value: 'OTHER', key: 'moveCauseOther' }
];

const movePickedLabel = computed(() => {
  if (!picked.value || !target.value) return '';
  const fromLabel = t(`admin.quickRecord.stealBase${picked.value.fromBase}`);
  const toLabel = target.value === 'home'
    ? t('admin.quickRecord.stealToHome')
    : t(`admin.quickRecord.stealBase${target.value}`);
  return `${fromLabel} · ${picked.value.runner.name} → ${toLabel}`;
});

function pickTarget(opt) {
  if (opt.disabled) return;
  // #804 修复（评审 Minor 6）：非三垒跑者选回本垒物理上不成立，sheet 内二次确认；
  // 引擎层保留纠错自由（不挡）
  if (opt.value === 'home' && picked.value?.fromBase !== 3) {
    homeConfirm.value = true;
    return;
  }
  target.value = opt.value;
}

function confirmHome() {
  target.value = 'home';
  homeConfirm.value = false;
}

function pickCause(cause) {
  emit('move', { fromBase: picked.value.fromBase, to: target.value, cause });
}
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

/* ── #803 移动模式：目标/原因网格 ── */
.qst__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xs);
}

.qst__cell {
  min-height: 48px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  color: var(--bs-text);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    transform var(--bs-motion-fast) var(--bs-ease-out);
}

.qst__cell:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qst__cell:active:not(:disabled) {
  transform: scale(0.97);
}

.qst__cell:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qst__cell:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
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
  .qst__row:active:not(:disabled),
  .qst__cell:active:not(:disabled) {
    transform: none;
  }
}
</style>
