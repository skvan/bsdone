<template>
  <div class="qpp">
    <!-- 主按键区：2×2 大按钮 + 「⋯」溢出列 -->
    <div class="qpp__main">
      <div class="qpp__grid" :aria-label="t('admin.quickRecord.padGridAria')">
        <button
          type="button"
          class="qpp__key qpp__key--strike"
          :disabled="disabled"
          @click="emit('pitch', 'strike')"
        >{{ t('admin.quickRecord.padStrike') }}</button>
        <button
          type="button"
          class="qpp__key qpp__key--ball"
          :disabled="disabled"
          @click="emit('pitch', 'ball')"
        >{{ t('admin.quickRecord.padBall') }}</button>
        <button
          type="button"
          class="qpp__key qpp__key--foul"
          :disabled="disabled"
          @click="emit('pitch', 'foul')"
        >{{ t('admin.quickRecord.padFoul') }}</button>
        <button
          type="button"
          class="qpp__key qpp__key--hit"
          :disabled="disabled"
          @click="emit('hit')"
        >{{ t('admin.quickRecord.padHit') }}</button>
      </div>

      <div class="qpp__side">
        <button
          type="button"
          class="qpp__more"
          :disabled="disabled"
          :aria-expanded="menuOpen"
          :aria-label="t('admin.quickRecord.padMore')"
          @click="menuOpen = !menuOpen"
        >⋯</button>
        <div v-if="menuOpen" class="qpp__menu" role="menu">
          <button
            type="button"
            class="qpp__menu-item"
            role="menuitem"
            @click="pickExtra('hbp')"
          >{{ t('admin.quickRecord.padHbp') }}</button>
          <button
            type="button"
            class="qpp__menu-item"
            role="menuitem"
            @click="pickExtra('ibb')"
          >{{ t('admin.quickRecord.padIbb') }}</button>
          <!-- T2 盗垒：仅无进行中打席且垒上有可盗跑者时可用（stealAvailable 由页面给） -->
          <button
            type="button"
            class="qpp__menu-item"
            role="menuitem"
            :disabled="!stealAvailable"
            @click="pickSteal"
          >{{ t('admin.quickRecord.padSteal') }}</button>
          <!-- #803 跑者移动：仅无进行中打席且垒上有跑者时可用（moveAvailable 由页面给） -->
          <button
            type="button"
            class="qpp__menu-item"
            role="menuitem"
            :disabled="!moveAvailable"
            @click="pickMove"
          >{{ t('admin.quickRecord.padMove') }}</button>
          <!-- T3 换人：比赛未结束即可用（subAvailable 由页面给＝引擎全局门禁 available；打席中进攻方置灰由 QrSubSheet 按队 canSub 处理） -->
          <button
            type="button"
            class="qpp__menu-item"
            role="menuitem"
            :disabled="!subAvailable"
            @click="pickSub"
          >{{ t('admin.quickRecord.padSub') }}</button>
        </div>
      </div>
    </div>

    <!-- 辅助列：撤销 / 重做 / 下一棒 -->
    <div class="qpp__aux">
      <button
        type="button"
        class="qpp__aux-btn"
        :disabled="disabled || !canUndo"
        @click="emit('undo')"
      >↩ {{ t('admin.quickRecord.padUndo') }}</button>
      <button
        type="button"
        class="qpp__aux-btn"
        :disabled="disabled || !canRedo"
        @click="emit('redo')"
      >↪ {{ t('admin.quickRecord.padRedo') }}</button>
      <button
        type="button"
        class="qpp__aux-btn"
        :disabled="disabled"
        @click="nextArmed = true"
      >{{ t('admin.quickRecord.padNext') }}</button>
    </div>

    <!-- 下一棒：慎用型二次确认（跳过打者不记打席） -->
    <div v-if="nextArmed" class="qpp__confirm" role="alertdialog" :aria-label="t('admin.quickRecord.padNextConfirmTitle')">
      <p class="qpp__confirm-title">{{ t('admin.quickRecord.padNextConfirmTitle') }}</p>
      <p class="qpp__confirm-text">{{ t('admin.quickRecord.padNextConfirmText') }}</p>
      <div class="qpp__confirm-actions">
        <button type="button" class="qpp__confirm-cancel" @click="nextArmed = false">
          {{ t('admin.quickRecord.confirmCancel') }}
        </button>
        <button type="button" class="qpp__confirm-yes" @click="onNext">
          {{ t('admin.quickRecord.padNextConfirmYes') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
// #770 快速记录·投球键盘：好球/坏球/界外/击出四大键（≥44px 触控），
// ⋯ 溢出菜单收纳触身球/故意四坏/盗垒（T2）/跑者移动（#803）/换人（T3）；底部辅助列撤销/重做/下一棒（二次确认）。
// 组件不含业务逻辑：全部动作经事件上抛，由页面调引擎后刷新视图。
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps({
  disabled: { type: Boolean, default: false },
  canUndo: { type: Boolean, default: false },
  canRedo: { type: Boolean, default: false },
  // T2 盗垒入口可用性：无进行中打席且垒上有人（页面算好传入）
  stealAvailable: { type: Boolean, default: false },
  // #803 跑者移动入口可用性：无进行中打席且垒上有跑者（页面算好传入）
  moveAvailable: { type: Boolean, default: false },
  // T3 换人入口可用性：比赛未结束（页面算好传入＝引擎全局门禁 available；打席中进攻方置灰由 QrSubSheet 按队 canSub 处理）
  subAvailable: { type: Boolean, default: false }
});

const emit = defineEmits(['pitch', 'hit', 'undo', 'redo', 'next', 'steal', 'move', 'sub']);

const { t } = useI18n();

const menuOpen = ref(false);
const nextArmed = ref(false);

function pickExtra(kind) {
  menuOpen.value = false;
  emit('pitch', kind);
}

function pickSteal() {
  menuOpen.value = false;
  emit('steal');
}

function pickMove() {
  menuOpen.value = false;
  emit('move');
}

function pickSub() {
  menuOpen.value = false;
  emit('sub');
}

function onNext() {
  nextArmed.value = false;
  emit('next');
}
</script>

<style scoped>
.qpp {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

/* ── 主按键区 ── */
.qpp__main {
  display: flex;
  gap: var(--bs-space-xs);
}

.qpp__grid {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xs);
}

.qpp__key {
  min-height: 64px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  color: var(--bs-text);
  font-size: 1.0625rem;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    transform var(--bs-motion-fast) var(--bs-ease-out);
}

.qpp__key:active:not(:disabled) {
  transform: scale(0.97);
}

.qpp__key:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qpp__key:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qpp__key--strike {
  background: var(--bs-surface-soft);
}

.qpp__key--hit {
  background: var(--qr-accent, var(--bs-chart-2));
  border-color: transparent;
  color: var(--bs-on-hero);
}

/* ── ⋯ 溢出列 ── */
.qpp__side {
  position: relative;
  flex: 0 0 auto;
}

.qpp__more {
  width: 48px;
  min-height: 64px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  color: var(--bs-text-muted);
  font-size: 1.25rem;
  letter-spacing: 2px;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qpp__more:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qpp__more:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qpp__menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 30;
  min-width: 128px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
  box-shadow: var(--bs-shadow-lg);
}

.qpp__menu-item {
  min-height: 44px;
  padding: 0 var(--bs-space-sm);
  border: 0;
  border-radius: var(--bs-radius-sm);
  background: transparent;
  color: var(--bs-text);
  font-size: 0.875rem;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.qpp__menu-item:hover {
  background: var(--bs-surface-soft);
}

.qpp__menu-item:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qpp__menu-item:disabled:hover {
  background: transparent;
}

.qpp__menu-item:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: -2px;
}

/* ── 辅助列 ── */
.qpp__aux {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--bs-space-xs);
}

.qpp__aux-btn {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qpp__aux-btn:hover:not(:disabled) {
  background: var(--bs-surface-soft);
}

.qpp__aux-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.qpp__aux-btn:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

/* ── 下一棒二次确认 ── */
.qpp__confirm {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-sm) var(--bs-space-md);
  border: 1px solid var(--bs-danger);
  border-radius: var(--bs-radius-md);
  background: color-mix(in srgb, var(--bs-danger) 8%, var(--bs-surface));
}

.qpp__confirm-title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-text);
}

.qpp__confirm-text {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--bs-text-muted);
}

.qpp__confirm-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xs);
}

.qpp__confirm-cancel {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-size: 0.875rem;
  cursor: pointer;
}

.qpp__confirm-yes {
  min-height: 44px;
  border: 1px solid transparent;
  border-radius: var(--bs-radius-md);
  background: var(--bs-danger);
  color: var(--bs-on-hero);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.qpp__confirm-cancel:focus-visible,
.qpp__confirm-yes:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .qpp__key:active:not(:disabled) {
    transform: none;
  }
}
</style>
