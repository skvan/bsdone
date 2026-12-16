<template>
  <div class="qsn">
    <p class="qsn__hint">{{ t('admin.quickRecord.setup.numbersHint') }}</p>

    <textarea
      v-model="text"
      class="qsn__textarea"
      :placeholder="placeholder"
      :disabled="running"
      rows="6"
      inputmode="numeric"
      :aria-label="t('admin.quickRecord.setup.numbersAria')"
    ></textarea>

    <div class="qsn__tools">
      <button type="button" class="qsn__tool-btn" :disabled="running" @click="prefill">
        {{ t('admin.quickRecord.setup.prefill') }}
      </button>
      <button type="button" class="qsn__tool-btn" :disabled="running || !text" @click="clearAll">
        {{ t('admin.quickRecord.setup.clear') }}
      </button>
      <span class="qsn__count" role="status">
        {{ t('admin.quickRecord.setup.numbersCount', { n: parsed.numbers.length, max }) }}
      </span>
    </div>

    <!-- 校验提示 -->
    <p v-if="parsed.invalid.length" class="qsn__warn qsn__warn--danger" aria-live="polite">
      {{ t('admin.quickRecord.setup.numbersInvalid', { lines: parsed.invalid.join('、') }) }}
    </p>
    <p v-if="parsed.duplicates.length" class="qsn__warn" aria-live="polite">
      {{ t('admin.quickRecord.setup.numbersDuplicate', { numbers: parsed.duplicates.join('、') }) }}
    </p>

    <!-- 逐号建檔进度 -->
    <ul v-if="rows.length" class="qsn__rows" aria-live="polite">
      <li
        v-for="(row, idx) in rows"
        :key="row.number"
        class="qsn__row"
        :class="`qsn__row--${row.status}`"
      >
        <span class="qsn__slot" aria-hidden="true">{{ idx + 1 }}</span>
        <span class="qsn__no" aria-hidden="true">#{{ row.number }}</span>
        <span class="qsn__status">
          <template v-if="row.status === 'ok'">✓</template>
          <template v-else-if="row.status === 'failed'">{{ row.message || t('admin.quickRecord.setup.errCreateFailed') }}</template>
          <template v-else-if="row.status === 'creating'">{{ t('admin.quickRecord.setup.creating') }}</template>
          <template v-else>…</template>
        </span>
      </li>
    </ul>

    <div class="qsn__actions">
      <button
        v-if="!rows.length"
        type="button"
        class="qsn__submit"
        :disabled="running || !parsed.numbers.length || !!invalidBlock"
        @click="startCreate"
      >
        {{ t('admin.quickRecord.setup.submitNumbers', { n: parsed.numbers.length }) }}
      </button>
      <button
        v-else-if="hasFailures"
        type="button"
        class="qsn__submit"
        :disabled="running"
        @click="retryFailed"
      >
        {{ t('admin.quickRecord.setup.retryFailed') }}
      </button>
      <p v-if="running" class="qsn__progress" role="status">
        {{ t('admin.quickRecord.setup.creatingProgress', { done: doneCount, total: rows.length }) }}
      </p>
    </div>
  </div>
</template>

<script setup>
// #770 快速记录·设置流步骤2「仅号码快速建档」：
// textarea 一行一号（支持整批粘贴/全角数字归一）＋ 预填 1-9 ＋ 去重校验；
// 逐个 player/create（进度可见、单个失败可重试、403 守卫上抛引导）。
// 解析/建档规则在 utils/quickRecord/setup.js（node 可冒烟）；本组件只做编排与展示。
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { parseNumberLines, PREFILL_NUMBERS, createPlayersByNumbers } from '../../../utils/quickRecord/setup.js';

const props = defineProps({
  /** 客队 teamId（create payload {teamId, number}） */
  teamId: { type: Number, default: null },
  /** 注入的建档函数：(data) => Promise<Result>；父层传 playerApi.create */
  createPlayer: { type: Function, required: true },
  /** 打序行数上限（BASEBALL 12 / SOFTBALL 11） */
  max: { type: Number, default: 12 }
});

const emit = defineEmits(['created', 'forbidden', 'error']);

const { t } = useI18n();

const text = ref('');
const running = ref(false);
// [{ number, status: 'pending'|'creating'|'ok'|'failed', playerId?, message? }]
const rows = ref([]);

const parsed = computed(() => parseNumberLines(text.value, { max: props.max }));

// 无效行/超上限时禁止提交（重复行仅提示、自动去重不阻塞）
const invalidBlock = computed(() => {
  if (parsed.value.invalid.length) return true;
  return parsed.value.numbers.length === 0 && text.value.trim() !== '';
});

const placeholder = computed(() => PREFILL_NUMBERS.join('\n'));
const hasFailures = computed(() => rows.value.some((r) => r.status === 'failed'));
const doneCount = computed(() => rows.value.filter((r) => r.status === 'ok').length);

function prefill() {
  text.value = PREFILL_NUMBERS.join('\n');
}

function clearAll() {
  text.value = '';
  rows.value = [];
}

/** 按 numbers 逐个建档；rows 状态就地更新（重试只动失败行，保留已成功行）；403 → forbidden 上抛 */
async function runCreate(numbers) {
  running.value = true;
  for (const n of numbers) {
    const row = rows.value.find((r) => r.number === n);
    if (row) row.status = 'pending';
  }
  try {
    const result = await createPlayersByNumbers({
      teamId: props.teamId,
      numbers,
      createPlayer: async (data) => {
        const row = rows.value.find((r) => r.number === data.number);
        if (row) row.status = 'creating';
        return props.createPlayer(data);
      }
    });
    for (const c of result.created) {
      const row = rows.value.find((r) => r.number === c.number);
      if (row) {
        row.status = 'ok';
        row.playerId = c.playerId;
      }
    }
    for (const f of result.failures) {
      const row = rows.value.find((r) => r.number === f.number);
      if (row) {
        row.status = 'failed';
        row.message = f.forbidden ? '' : (f.message || t('admin.quickRecord.setup.errCreateFailed'));
      }
    }
    if (result.forbidden) {
      emit('forbidden');
      return;
    }
    if (!rows.value.some((r) => r.status === 'failed' || r.status === 'pending' || r.status === 'creating')) {
      // 全部成功：回收 playerId 列表（按打序=号码输入顺序）上抛
      emit('created', rows.value.map((r) => ({ number: r.number, playerId: r.playerId })));
    }
  } catch (e) {
    emit('error', e?.message ?? String(e));
  } finally {
    running.value = false;
  }
}

function startCreate() {
  if (running.value || invalidBlock.value) return;
  rows.value = parsed.value.numbers.map((n) => ({ number: n, status: 'pending' }));
  void runCreate(parsed.value.numbers);
}

/** 重试失败项（保留已成功的行） */
function retryFailed() {
  if (running.value) return;
  const failedNumbers = rows.value.filter((r) => r.status === 'failed').map((r) => r.number);
  if (!failedNumbers.length) return;
  void runCreate(failedNumbers);
}
</script>

<style scoped>
/* 样式只消费 --bs-* 令牌；触控 ≥44px；字号 ≥11px；390px 无横滚 */
.qsn {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

.qsn__hint {
  margin: 0;
  color: var(--bs-text-muted);
  font-size: 0.75rem;
  line-height: 1.6;
}

.qsn__textarea {
  width: 100%;
  min-height: 132px;
  padding: var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-family: var(--bs-font-num);
  font-size: 0.9375rem;
  line-height: 1.8;
  resize: vertical;
}

.qsn__textarea:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qsn__tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--bs-space-xs);
}

.qsn__tool-btn {
  min-height: 44px;
  padding: 0 var(--bs-space-md);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  color: var(--bs-text);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qsn__tool-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.qsn__tool-btn:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qsn__count {
  margin-left: auto;
  font-family: var(--bs-font-num);
  font-size: 11px;
  color: var(--bs-text-faint);
}

.qsn__warn {
  margin: 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: color-mix(in srgb, var(--bs-chart-1) 10%, transparent);
  color: var(--bs-text-muted);
  font-size: 11px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.qsn__warn--danger {
  background: color-mix(in srgb, var(--bs-danger) 10%, transparent);
  color: var(--bs-danger);
}

.qsn__rows {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xxs);
}

.qsn__row {
  display: flex;
  align-items: center;
  gap: var(--bs-space-xs);
  min-height: 36px;
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  font-size: 0.8125rem;
}

.qsn__row--ok {
  border-color: transparent;
  background: color-mix(in srgb, var(--bs-success) 10%, transparent);
}

.qsn__row--failed {
  border-color: transparent;
  background: color-mix(in srgb, var(--bs-danger) 10%, transparent);
}

.qsn__slot {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--bs-radius-full);
  background: var(--bs-surface-soft);
  border: 1px solid var(--bs-hairline-soft);
  font-family: var(--bs-font-num);
  font-size: 11px;
  font-weight: 700;
  color: var(--bs-text-muted);
}

.qsn__no {
  flex: 0 0 auto;
  font-family: var(--bs-font-num);
  font-weight: 700;
}

.qsn__status {
  flex: 1;
  min-width: 0;
  margin-left: auto;
  text-align: right;
  font-size: 11px;
  color: var(--bs-text-faint);
  overflow-wrap: anywhere;
}

.qsn__row--ok .qsn__status {
  color: var(--bs-success);
  font-weight: 700;
}

.qsn__row--failed .qsn__status {
  color: var(--bs-danger);
}

.qsn__actions {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xxs);
}

.qsn__submit {
  min-height: 44px;
  border: 1px solid var(--qr-accent, var(--bs-chart-2));
  border-radius: var(--bs-radius-md);
  background: var(--qr-accent, var(--bs-chart-2));
  color: var(--bs-on-hero);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: opacity var(--bs-motion-fast) var(--bs-ease-out);
}

.qsn__submit:disabled {
  opacity: 0.55;
  cursor: default;
}

.qsn__submit:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qsn__progress {
  margin: 0;
  text-align: center;
  font-size: 11px;
  color: var(--bs-text-muted);
}
</style>
