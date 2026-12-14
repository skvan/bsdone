<template>
  <Teleport to="body">
    <div v-if="open && conflict" class="qcp">
      <div class="qcp__backdrop" @click="emit('close')"></div>
      <div class="qcp__sheet" role="alertdialog" aria-modal="true" :aria-label="t('admin.quickRecord.conflictTitle')">
        <span class="qcp__grip" aria-hidden="true"></span>
        <h3 class="qcp__title">{{ t('admin.quickRecord.conflictTitle') }}</h3>
        <p class="qcp__type" role="status">{{ conflictTypeText }}</p>

        <!-- 本地暂存内容摘要：payload 中的比分 / 事件数 / 半局，随端点键取不同键位 -->
        <dl class="qcp__facts">
          <div class="qcp__fact">
            <dt>{{ t('admin.quickRecord.conflictLocal') }}</dt>
            <dd>
              <template v-if="summary.scoreLine">
                <span>{{ t('admin.quickRecord.conflictScore', { score: summary.scoreLine }) }}</span>
              </template>
              <span v-if="summary.events != null">
                {{ t('admin.quickRecord.conflictEvents', { n: summary.events }) }}
              </span>
              <span v-if="summary.halfLine">{{ summary.halfLine }}</span>
            </dd>
          </div>
          <div class="qcp__fact">
            <dt>{{ t('admin.quickRecord.conflictServer') }}</dt>
            <dd>{{ conflict.serverMessage || '—' }}</dd>
          </div>
        </dl>

        <!-- 三个人工裁决动作：重试 / （仅 live-snapshot 409）强推 / 放弃本地；全部 ≥44px；
             放弃持久化进行中（discarding）时全部禁用，防并发裁决 -->
        <div class="qcp__actions">
          <button type="button" class="qcp__act qcp__act--retry" :disabled="discarding" @click="emit('retry')">
            {{ t('admin.quickRecord.conflictRetry') }}
          </button>
          <button
            v-if="conflict.endpointKey === 'live-snapshot'"
            type="button"
            class="qcp__act qcp__act--force"
            :disabled="discarding"
            @click="emit('force')"
          >
            {{ t('admin.quickRecord.conflictForce') }}
          </button>
          <!-- 放弃本地：discarding 期间禁用——clear 持久化确认前不算已放弃，面板保持打开 -->
          <button type="button" class="qcp__act qcp__act--discard" :disabled="discarding" @click="emit('discard')">
            {{ t('admin.quickRecord.conflictDiscard') }}
          </button>
        </div>
        <button type="button" class="qcp__later" :disabled="discarding" @click="emit('close')">
          {{ t('admin.quickRecord.conflictClose') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// #770 快速记录·离线重放冲突人工确认面板（task5）：
// replayAll 撞 409 时由页面打开。展示冲突类型（messageKey 对应文案）+ 本地暂存摘要
// （payload 比分 / 逐棒事件数 / 半局）vs 伺服器 409 回应，动作裁决后由页面驱动队列。
// 样式仅消费 --bs-* 令牌（深浅双主题自动跟随）；底部浮层对齐 QrStrikeoutPicker 先例。
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { OFFLINE_ENDPOINT_KEYS } from '../../../utils/quickRecord/offlineQueue.js';

const props = defineProps({
  open: { type: Boolean, default: false },
  conflict: { type: Object, default: null },
  // 放弃本地暂存的持久化进行中（页面 await offlineQueue.clear 期间）：禁用全部裁决动作
  discarding: { type: Boolean, default: false }
});

const emit = defineEmits(['retry', 'discard', 'force', 'close']);

const { t } = useI18n();

const conflictTypeText = computed(() => {
  const key = props.conflict?.messageKey || 'admin.quickRecord.saveConflict';
  return t(key);
});

// 从暂存记录 payload 提取人可读摘要（纯函数，只读不改）
const summary = computed(() => {
  const record = props.conflict?.record;
  const payload = record?.payload ?? {};
  const out = { scoreLine: '', events: null, halfLine: '' };
  if (record?.endpointKey === OFFLINE_ENDPOINT_KEYS.SAVE_LIVE) {
    const g = payload.game ?? {};
    out.scoreLine = `${Number(g.awayScore ?? 0)} : ${Number(g.homeScore ?? 0)}`;
  } else if (record?.endpointKey === OFFLINE_ENDPOINT_KEYS.SNAPSHOT) {
    const td = payload.teamsData ?? {};
    out.scoreLine = `${Number(td.away?.score ?? 0)} : ${Number(td.home?.score ?? 0)}`;
    out.events = Array.isArray(payload.playEvents) ? payload.playEvents.length : 0;
  } else if (record?.endpointKey === OFFLINE_ENDPOINT_KEYS.RECONSTRUCT) {
    const halfKey = payload.half === 'bottom' ? 'statusBottom' : 'statusTop';
    out.halfLine = t('admin.quickRecord.conflictHalf', { inning: Number(payload.inning ?? 0), half: t(`admin.quickRecord.${halfKey}`) });
    out.events = Array.isArray(payload.plays) ? payload.plays.length : 0;
  }
  return out;
});
</script>

<style scoped>
.qcp {
  position: fixed;
  inset: 0;
  z-index: 2100;
}

.qcp__backdrop {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--bs-ink) 45%, transparent);
}

.qcp__sheet {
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
  border: 1px solid var(--bs-danger);
  border-bottom: 0;
  border-radius: var(--bs-radius-lg) var(--bs-radius-lg) 0 0;
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-md);
  animation: qcp-rise var(--bs-motion-base) var(--bs-ease-out);
}

@keyframes qcp-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .qcp__sheet {
    animation: none;
  }
}

.qcp__grip {
  align-self: center;
  width: 40px;
  height: 4px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-hairline);
}

.qcp__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--bs-ink);
  text-align: center;
}

.qcp__type {
  margin: 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: color-mix(in srgb, var(--bs-danger) 10%, transparent);
  color: var(--bs-danger);
  font-size: 0.8125rem;
  line-height: 1.6;
  text-align: center;
}

/* 本地 / 伺服器 摘要两栏事实卡 */
.qcp__facts {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
}

.qcp__fact {
  padding: var(--bs-space-xs) var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
}

.qcp__fact dt {
  margin: 0 0 var(--bs-space-xxs);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--bs-text-faint);
}

.qcp__fact dd {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: var(--bs-space-xxs) var(--bs-space-sm);
  font-family: var(--bs-font-num);
  font-size: 0.875rem;
  color: var(--bs-text);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

/* 三个裁决动作：44px 触控、纵向堆叠防 390px 拥挤 */
.qcp__actions {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
}

.qcp__act {
  min-height: 44px;
  border-radius: var(--bs-radius-md);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qcp__act:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

/* 持久化进行中：禁用态（放弃暂存未确认前不得再次裁决或关面板） */
.qcp__act:disabled,
.qcp__later:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.qcp__act--retry {
  border: 1px solid var(--bs-chart-2);
  background: var(--bs-chart-2);
  color: var(--bs-on-hero);
}

.qcp__act--retry:hover {
  opacity: 0.92;
}

.qcp__act--force {
  border: 1px dashed var(--bs-danger);
  background: color-mix(in srgb, var(--bs-danger) 8%, transparent);
  color: var(--bs-danger);
}

.qcp__act--discard {
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
}

.qcp__act--discard:hover {
  background: color-mix(in srgb, var(--bs-danger) 8%, transparent);
  color: var(--bs-danger);
}

.qcp__later {
  min-height: 44px;
  border: 0;
  background: transparent;
  color: var(--bs-text-faint);
  font-size: 0.75rem;
  cursor: pointer;
}

.qcp__later:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}
</style>
