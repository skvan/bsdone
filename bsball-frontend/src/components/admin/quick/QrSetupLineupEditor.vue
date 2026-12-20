<template>
  <div class="qse">
    <!-- 名冊池：點選加入打序 -->
    <div class="qse__pool" :class="`qse__pool--${poolState}`">
      <p class="qse__pool-title">{{ t('admin.quickRecord.setup.pickHint') }}</p>
      <p v-if="poolState === 'loading'" class="qse__hint">{{ t('admin.quickRecord.setup.rosterLoading') }}</p>
      <p v-else-if="poolState === 'failed'" class="qse__hint qse__hint--danger">
        {{ t('admin.quickRecord.setup.rosterLoadFailed') }}
      </p>
      <p v-else-if="!poolLeft.length" class="qse__hint">{{ t('admin.quickRecord.setup.rosterEmpty') }}</p>
      <ul v-else class="qse__pool-list">
        <li v-for="p in poolLeft" :key="p.id">
          <button
            type="button"
            class="qse__pool-item"
            :disabled="orderFull"
            @click="addToOrder(p)"
          >
            <span class="qse__no" aria-hidden="true">{{ p.number ?? '–' }}</span>
            <span class="qse__name">{{ displayName(p) }}</span>
            <span class="qse__add" aria-hidden="true">+</span>
          </button>
        </li>
      </ul>
    </div>

    <!-- 打序：上下移 / 移出 -->
    <div class="qse__order">
      <p class="qse__order-title">
        {{ t('admin.quickRecord.setup.orderTitle', { n: modelValue.length }) }}
      </p>
      <p v-if="!modelValue.length" class="qse__hint">{{ t('admin.quickRecord.setup.orderEmpty') }}</p>
      <ol v-else class="qse__order-list">
        <li
          v-for="(row, idx) in modelValue"
          :key="row.id"
          class="qse__order-row"
          :class="{ 'qse__order-row--pitcher': isPitcherRow(row) }"
        >
          <span class="qse__slot" aria-hidden="true">{{ idx + 1 }}</span>
          <span class="qse__no" aria-hidden="true">{{ row.number ?? '–' }}</span>
          <span class="qse__name">{{ displayName(row) }}</span>
          <!-- M1：先发投手行守位恒 P（由 pitcherId 推导落码）；其余行手动选守位
               （九方位码与引擎 E 归责 direction 同码；不选则 E 归责退守球队级兜底） -->
          <span v-if="isPitcherRow(row)" class="qse__pos" aria-hidden="true">P</span>
          <select
            v-else
            class="qse__pos-select"
            :value="row.position ?? ''"
            :aria-label="t('admin.quickRecord.setup.positionAria')"
            @change="setPosition(row, $event)"
          >
            <option value="">{{ t('admin.quickRecord.setup.positionNone') }}</option>
            <option v-for="code in POSITION_OPTIONS" :key="code" :value="code">{{ code }}</option>
          </select>
          <span class="qse__row-btns">
            <button
              type="button"
              class="qse__row-btn"
              :disabled="idx === 0"
              :aria-label="t('admin.quickRecord.setup.moveUp')"
              @click="move(idx, -1)"
            ><span class="qse__chevron qse__chevron--up" aria-hidden="true"></span></button>
            <button
              type="button"
              class="qse__row-btn"
              :disabled="idx === modelValue.length - 1"
              :aria-label="t('admin.quickRecord.setup.moveDown')"
              @click="move(idx, 1)"
            ><span class="qse__chevron qse__chevron--down" aria-hidden="true"></span></button>
            <button
              type="button"
              class="qse__row-btn qse__row-btn--remove"
              :aria-label="t('admin.quickRecord.setup.remove')"
              @click="removeAt(idx)"
            >×</button>
          </span>
        </li>
      </ol>
    </div>

    <!-- 先發投手：從打序選或（主隊）另選在役投手（僅守備） -->
    <div class="qse__pitcher">
      <label class="qse__field-label" for="qr-pitcher-select">
        {{ t('admin.quickRecord.setup.pitcherLabel') }}
      </label>
      <select
        id="qr-pitcher-select"
        class="qse__select"
        :value="pitcherId ?? ''"
        @change="onPitcherChange"
      >
        <option value="">{{ t('admin.quickRecord.setup.pitcherNone') }}</option>
        <optgroup v-if="modelValue.length" :label="t('admin.quickRecord.setup.pitcherFromOrder')">
          <option v-for="(row, idx) in modelValue" :key="row.id" :value="row.id">
            {{ t('admin.quickRecord.setup.battingSlot', { n: idx + 1 }) }} · {{ displayName(row) }}
          </option>
        </optgroup>
        <optgroup v-if="allowOutsidePitcher && outsidePitcherOptions.length" :label="t('admin.quickRecord.setup.pitcherOther')">
          <option v-for="p in outsidePitcherOptions" :key="p.id" :value="p.id">
            {{ displayName(p) }}（{{ t('admin.quickRecord.setup.pitcherOutside') }}）
          </option>
        </optgroup>
      </select>
      <p class="qse__hint">{{ t('admin.quickRecord.setup.pitcherHint') }}</p>
    </div>
  </div>
</template>

<script setup>
// #770 快速记录·设置流步骤组件：名册点选进打序 + 上下移调整 + 先发投手指定。
// 纯展示/编辑组件：数据由 QrSetupFlow 注入（名册池/已选打序/投手），API 调用不在此发生。
// 主队（步骤1）允许「另选在役投手（仅守备）」；客队号码模式投手限定打序内（默认 1 号）。
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { applyPitcherPosition, playerDisplayText } from '../../../utils/quickRecord/setup.js';
import { DIRECTIONS } from '../../../utils/quickRecord/texts.js';

const props = defineProps({
  /** 名册池（fetchRosterPlayers 行已映射为 {id,name,number}） */
  pool: { type: Array, default: () => [] },
  /** loading | ready | failed | empty（由父层根据 fetch 结果归一） */
  poolState: { type: String, default: 'ready' },
  /** 打序行 [{id, name, number, teamId, position}] */
  modelValue: { type: Array, default: () => [] },
  /** 先发投手 playerId；在打序内的行自动标 position=P */
  pitcherId: { type: Number, default: null },
  /** 允许「另选在役投手（仅守备，不进打序）」 */
  allowOutsidePitcher: { type: Boolean, default: false },
  /** 打序行数上限（BASEBALL 12 / SOFTBALL 11，对齐 useLineupBoard absMax） */
  maxRows: { type: Number, default: 12 }
});

const emit = defineEmits(['update:modelValue', 'update:pitcherId']);

const { t } = useI18n();

const poolLeft = computed(() =>
  props.pool.filter((p) => !props.modelValue.some((r) => Number(r.id) === Number(p.id)))
);

const orderFull = computed(() => props.modelValue.length >= props.maxRows);

// 仅守备投手候选：名册池中未进打序者
const outsidePitcherOptions = computed(() => poolLeft.value);

function displayName(row) {
  return playerDisplayText(row);
}

function isPitcherRow(row) {
  return props.pitcherId != null && Number(row.id) === Number(props.pitcherId);
}

// M1：守位下拉选项（九方位去掉 P——P 由先发投手推导，不在手动选项内，避免与落码规则冲突）
const POSITION_OPTIONS = DIRECTIONS.filter((code) => code !== 'P');

// 手动选守位：整组替换 emit（行 position 是引擎 E 归责的匹配依据，落进 setup 产物快照）
function setPosition(row, e) {
  const pos = e.target.value;
  const next = props.modelValue.map((r) => (
    Number(r.id) === Number(row.id) ? { ...r, position: pos } : r
  ));
  emit('update:modelValue', next);
}

// 投手变更联动落码：新投手行 position='P'、旧投手行清回 ''（防残留旧码把 E 归责到非在场投手）。
// 父层步骤③的 v-model 直接改 pitcherId 也经此同步（prop 驱动，组件不自持状态）
watch(() => props.pitcherId, (pid, prev) => {
  if (pid === prev) return;
  const prevId = Number.isFinite(Number(prev)) ? Number(prev) : null;
  const curId = Number.isFinite(Number(pid)) ? Number(pid) : null;
  if (prevId == null && curId == null) return;
  const changed = props.modelValue.some((r) => {
    const id = Number(r.id);
    return (prevId != null && id === prevId && r.position !== '')
      || (curId != null && id === curId && r.position !== 'P');
  });
  if (!changed) return;
  let next = props.modelValue.map((r) => (
    prevId != null && Number(r.id) === prevId ? { ...r, position: '' } : r
  ));
  next = applyPitcherPosition(next, curId);
  emit('update:modelValue', next);
});

function addToOrder(player) {
  if (orderFull.value) return;
  if (props.modelValue.some((r) => Number(r.id) === Number(player.id))) return;
  emit('update:modelValue', [...props.modelValue, {
    id: Number(player.id),
    name: player.name ?? '',
    number: player.number ?? null,
    teamId: player.teamId ?? null,
    position: ''
  }]);
}

function move(idx, delta) {
  const to = idx + delta;
  if (to < 0 || to >= props.modelValue.length) return;
  const next = [...props.modelValue];
  const [moved] = next.splice(idx, 1);
  next.splice(to, 0, moved);
  emit('update:modelValue', next);
}

function removeAt(idx) {
  const row = props.modelValue[idx];
  if (!row) return;
  const next = props.modelValue.filter((_, i) => i !== idx);
  emit('update:modelValue', next);
  // 移除的正是先发投手 → 投手一并清空（避免悬挂引用）
  if (isPitcherRow(row)) emit('update:pitcherId', null);
}

function onPitcherChange(e) {
  const raw = e.target.value;
  const id = raw === '' ? null : Number(raw);
  emit('update:pitcherId', Number.isFinite(id) ? id : null);
}
</script>

<style scoped>
/* 样式只消费 --bs-* 令牌；触控目标 ≥44px；字号 ≥11px；390px 无横滚 */
.qse {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-md);
}

.qse__pool-title,
.qse__order-title {
  margin: 0 0 var(--bs-space-xxs);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--bs-text-muted);
}

.qse__hint {
  margin: var(--bs-space-xxs) 0 0;
  color: var(--bs-text-faint);
  font-size: 0.75rem;
  line-height: 1.6;
}

.qse__hint--danger {
  color: var(--bs-danger);
}

/* ── 名冊池 ─────────────────────────── */
.qse__pool-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: var(--bs-space-xxs);
}

.qse__pool-item {
  width: 100%;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xs);
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    border-color var(--bs-motion-fast) var(--bs-ease-out);
}

.qse__pool-item:hover {
  background: var(--bs-surface-soft);
}

.qse__pool-item:disabled {
  opacity: 0.5;
  cursor: default;
}

.qse__pool-item:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qse__no {
  flex: 0 0 auto;
  min-width: 2ch;
  font-family: var(--bs-font-num);
  font-weight: 700;
  color: var(--bs-text-muted);
  font-size: 0.75rem;
}

.qse__name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qse__add {
  flex: 0 0 auto;
  font-family: var(--bs-font-num);
  font-size: 1rem;
  color: var(--qr-accent, var(--bs-chart-2));
}

/* ── 打序 ───────────────────────────── */
.qse__order-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xxs);
}

.qse__order-row {
  display: flex;
  align-items: center;
  gap: var(--bs-space-xs);
  min-height: 44px;
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
}

.qse__order-row--pitcher {
  border-color: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 55%, transparent);
}

.qse__slot {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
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

.qse__pos {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 14%, transparent);
  color: var(--qr-accent, var(--bs-chart-2));
  font-family: var(--bs-font-num);
  font-size: 11px;
  font-weight: 700;
}

/* M1：守位下拉（行内紧凑，高度对齐 qse__row-btn；390px 无横滚） */
.qse__pos-select {
  flex: 0 0 auto;
  width: 82px;
  min-height: 34px;
  padding: 0 var(--bs-space-xxs);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-sm);
  background: var(--bs-surface-soft);
  color: var(--bs-text);
  font-family: var(--bs-font-num);
  font-size: 12px;
  appearance: auto;
}

.qse__pos-select:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qse__row-btns {
  flex: 0 0 auto;
  display: inline-flex;
  gap: var(--bs-space-xxs);
  margin-left: auto;
}

.qse__row-btn {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-sm);
  background: var(--bs-surface-soft);
  color: var(--bs-text-muted);
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qse__row-btn:hover:not(:disabled) {
  background: var(--bs-surface-elevated);
}

.qse__row-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.qse__row-btn:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qse__row-btn--remove {
  color: var(--bs-danger);
}

.qse__chevron {
  width: 8px;
  height: 8px;
  border-right: 2px solid currentcolor;
  border-bottom: 2px solid currentcolor;
}

.qse__chevron--up {
  transform: rotate(-135deg) translate(1px, 1px);
}

.qse__chevron--down {
  transform: rotate(45deg) translate(-1px, -1px);
}

/* ── 先發投手 ────────────────────────── */
.qse__field-label {
  display: block;
  margin: 0 0 var(--bs-space-xxs);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--bs-text-muted);
}

.qse__select {
  width: 100%;
  min-height: 44px;
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-family: var(--bs-font-sans);
  font-size: 0.875rem;
  appearance: auto;
}

.qse__select:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}
</style>
