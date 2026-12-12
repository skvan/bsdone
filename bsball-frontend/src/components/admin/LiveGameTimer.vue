<template>
  <span class="lg-live-timer" :class="`is-${status}`" role="group" :aria-label="label">
    <svg class="lg-live-timer__clock" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4" />
      <path d="M8 4.6V8l2.3 1.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
    </svg>
    <span class="lg-live-timer__label">{{ label }}</span>
    <i class="lg-live-timer__dot" aria-hidden="true"></i>
    <span class="lg-live-timer__time" role="timer" :aria-label="label">{{ display }}</span>
    <button
      type="button"
      class="lg-live-timer__btn"
      :disabled="disabled"
      :aria-label="buttonAria"
      @click="$emit('toggle')"
    >
      {{ buttonText }}
    </button>
  </span>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  LIVE_TIMER_IDLE,
  LIVE_TIMER_RUNNING,
  elapsedLiveTimerMs,
  formatLiveTimer
} from '../../utils/liveGameTimer';

const props = defineProps({
  state: { type: Object, default: () => ({ status: LIVE_TIMER_IDLE, elapsedMs: 0, resumedAt: null }) },
  label: { type: String, default: '' },
  buttonText: { type: String, default: '' },
  buttonAria: { type: String, default: '' },
  disabled: { type: Boolean, default: false }
});

defineEmits(['toggle']);

// 走表放进组件内部：每秒只重渲染这个小组件，不驱动 LiveGame 单体重渲染
const now = ref(Date.now());
let tick = null;

onMounted(() => {
  tick = setInterval(() => {
    if (props.state?.status === LIVE_TIMER_RUNNING) now.value = Date.now();
  }, 1000);
});

onBeforeUnmount(() => {
  if (tick != null) {
    clearInterval(tick);
    tick = null;
  }
});

const status = computed(() => props.state?.status || LIVE_TIMER_IDLE);
const display = computed(() =>
  status.value === LIVE_TIMER_IDLE ? '--:--:--' : formatLiveTimer(elapsedLiveTimerMs(props.state, now.value))
);
</script>

<style scoped>
.lg-live-timer {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 6px 0 8px;
  box-sizing: border-box;
  border: 1px solid #f0d9a8;
  border-radius: 6px;
  background: #fff7e6;
  color: #8a5a12;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
  white-space: nowrap;
  user-select: none;
}

.lg-live-timer__clock {
  width: 11px;
  height: 11px;
  flex: 0 0 auto;
  color: #a16207;
}

.lg-live-timer__label {
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: #a16207;
}

.lg-live-timer__dot {
  width: 5px;
  height: 5px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #94a3b8;
}

.lg-live-timer.is-running .lg-live-timer__dot {
  background: #fbbf24;
  box-shadow: 0 0 6px rgba(251, 191, 36, 0.85);
  animation: lgLiveTimerPulse 2.2s ease-in-out infinite;
}

.lg-live-timer__time {
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.03em;
}

.lg-live-timer.is-idle .lg-live-timer__time,
.lg-live-timer.is-paused .lg-live-timer__time {
  opacity: 0.62;
}

.lg-live-timer__btn {
  height: 20px;
  margin-left: 1px;
  padding: 0 7px;
  border: 0;
  border-radius: 4px;
  background: #fbbf24;
  color: #3f2a06;
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  line-height: 20px;
  cursor: pointer;
  transition: filter 0.15s ease, transform 0.12s ease;
}

.lg-live-timer__btn:hover:not(:disabled) {
  filter: brightness(1.08);
}

.lg-live-timer__btn:active:not(:disabled) {
  transform: translateY(1px);
}

.lg-live-timer__btn:disabled {
  opacity: 0.55;
  cursor: default;
}

@keyframes lgLiveTimerPulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.42; }
}

@media (max-width: 520px) {
  .lg-live-timer {
    gap: 4px;
    padding: 0 5px 0 7px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lg-live-timer__dot { animation: none !important; }
  .lg-live-timer__btn { transition: none; }
}
</style>
