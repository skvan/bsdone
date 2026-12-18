<template>
  <Teleport to="body">
    <div v-if="open" class="qsub">
      <div class="qsub__backdrop" @click="emit('cancel')"></div>
      <div class="qsub__sheet" role="dialog" aria-modal="true" :aria-label="t('admin.quickRecord.subTitle')">
        <span class="qsub__grip" aria-hidden="true"></span>
        <h3 class="qsub__title">{{ t('admin.quickRecord.subTitle') }}</h3>

        <!-- 阶段 1：选球队（板凳池为空或 #804 打席中禁止换的一侧禁用：没有可上场球员／进攻队须等打席结束） -->
        <template v-if="step === 1">
          <p class="qsub__hint">{{ t('admin.quickRecord.subPickTeamHint') }}</p>
          <div class="qsub__teams">
            <button
              v-for="team in teams"
              :key="team.side"
              type="button"
              class="qsub__team"
              :disabled="!team.pool.length || team.canSub === false"
              :title="teamAbBlockedReason(team)"
              @click="pickTeam(team)"
            >
              <b>{{ team.teamName || teamLabel(team.side) }}</b>
              <span>{{ t('admin.quickRecord.subPoolCount', { n: team.pool.length }) }}</span>
            </button>
          </div>
          <!-- #804：打席中进攻队列灰的原因提示 -->
          <p v-if="activeAbBlockedHint" class="qsub__ab-blocked" role="status">
            {{ activeAbBlockedHint }}
          </p>
        </template>

        <!-- 阶段 2：选槽位（换下＝该槽当前占用者，自动带出；显示守位与现任投手徽标） -->
        <template v-else-if="step === 2">
          <p class="qsub__hint">{{ t('admin.quickRecord.subPickSlotHint') }}</p>
          <div class="qsub__list" role="listbox" :aria-label="t('admin.quickRecord.subPickSlotHint')">
            <button
              v-for="sl in pickedTeam.slots"
              :key="sl.slot"
              type="button"
              class="qsub__row"
              role="option"
              :aria-selected="false"
              @click="pickSlot(sl)"
            >
              <span class="qsub__slot">{{ t('admin.quickRecord.subSlotN', { slot: sl.slot }) }}</span>
              <span class="qsub__runner">
                <span v-if="sl.number != null && sl.number !== ''" class="qsub__num">#{{ sl.number }}</span>
                <span class="qsub__name">{{ sl.name }}</span>
              </span>
              <span class="qsub__pos">{{ sl.position || '-' }}</span>
              <span v-if="sl.isCurrentPitcher" class="qsub__pitcher">{{ t('admin.quickRecord.subCurrentPitcher') }}</span>
            </button>
          </div>
          <button type="button" class="qsub__back" @click="goBackTo(1)">
            ‹ {{ t('admin.quickRecord.subPickTeamHint') }}
          </button>
        </template>

        <!-- 阶段 3：选换上球员（名册池＝板凳减现有阵容，由引擎视图过滤） -->
        <template v-else-if="step === 3">
          <p class="qsub__hint">{{ t('admin.quickRecord.subPickInHint') }}</p>
          <p v-if="!pickedTeam.pool.length" class="qsub__empty">{{ t('admin.quickRecord.subPoolEmpty') }}</p>
          <div v-else class="qsub__list" role="listbox" :aria-label="t('admin.quickRecord.subPickInHint')">
            <button
              v-for="p in pickedTeam.pool"
              :key="p.playerId"
              type="button"
              class="qsub__row"
              role="option"
              :aria-selected="false"
              @click="pickIn(p)"
            >
              <span v-if="p.number != null && p.number !== ''" class="qsub__num">#{{ p.number }}</span>
              <span class="qsub__name">{{ p.name }}</span>
              <span class="qsub__pos">{{ p.position || '-' }}</span>
            </button>
          </div>
          <button type="button" class="qsub__back" @click="goBackTo(2)">
            ‹ {{ t('admin.quickRecord.subPickSlotHint') }}
          </button>
        </template>

        <!-- 阶段 4：确认摘要（【队名】第N棒 + 换下/换上两行；投手槽提示换投） -->
        <template v-else>
          <p class="qsub__ask">{{ t('admin.quickRecord.subConfirmAsk') }}</p>
          <div class="qsub__summary">
            <p class="qsub__summary-team">
              【{{ pickedTeam.teamName }}】{{ t('admin.quickRecord.subSlotN', { slot: pickedSlot.slot }) }}
            </p>
            <p class="qsub__summary-row">
              <span class="qsub__summary-label">{{ t('admin.quickRecord.subOutLabel') }}</span>
              <span class="qsub__summary-player">{{ playerLabel(pickedSlot) }}</span>
            </p>
            <p class="qsub__summary-row">
              <span class="qsub__summary-label">{{ t('admin.quickRecord.subInLabel') }}</span>
              <span class="qsub__summary-player">{{ playerLabel(pickedIn) }}</span>
            </p>
            <p v-if="isPitcherChange" class="qsub__summary-note">{{ t('admin.quickRecord.subPitcherChangeHint') }}</p>
          </div>
          <button type="button" class="qsub__confirm" @click="confirm">
            {{ t('admin.quickRecord.subConfirm') }}
          </button>
          <button type="button" class="qsub__back" @click="goBackTo(3)">
            ‹ {{ t('admin.quickRecord.subPickInHint') }}
          </button>
        </template>

        <button type="button" class="qsub__cancel" @click="emit('cancel')">
          {{ t('admin.quickRecord.confirmCancel') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// #770 快速记录·换人记录浮层（T3）：⋯ 菜单换人入口弹出（底部浮层，对齐 QrStealSheet 先例）。
// 四阶段：选球队 → 选槽位（换下＝当前占用者自动带出，显示守位/现任投手）→ 选换上球员
// （名册池＝板凳减现有阵容，由引擎 getSubstitutionView() 过滤）→ 确认摘要；
// 结果经 pick({team, slot, outPlayerId, inPlayerId}) 上抛，由页面调 engine.substitute 后刷新视图。
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  open: { type: Boolean, default: false },
  // 引擎 getSubstitutionView() 输出：{available, teams:[{side, canSub, teamName, slots, pool, fieldingPitcherId}]}
  view: { type: Object, default: null }
});

const emit = defineEmits(['pick', 'cancel']);

const { t } = useI18n();

const step = ref(1);
const pickedTeam = ref(null); // 所选侧视图对象（slots/pool 引用）
const pickedSlot = ref(null); // 所选槽位（含当前占用者：playerId/name/number/position/isCurrentPitcher）
const pickedIn = ref(null);   // 所选换上球员

watch(() => props.open, (v) => {
  if (v) {
    // 每次打开重置流程
    step.value = 1;
    pickedTeam.value = null;
    pickedSlot.value = null;
    pickedIn.value = null;
  }
});

const teams = computed(() => props.view?.teams ?? []);

// #804：打席中存在禁用侧（进攻队 canSub=false）时的统一提示文案；非打席中返回空
const activeAbBlockedHint = computed(() => {
  if (props.view?.activeAb !== true) return '';
  return teams.value.some((team) => team.canSub === false)
    ? t('admin.quickRecord.subAbBlocked')
    : '';
});

/** 阶段 1 球队按钮禁用原因：打席中禁用提示优先，其次板凳池为空 */
function teamAbBlockedReason(team) {
  if (team.canSub === false && props.view?.activeAb) return t('admin.quickRecord.subAbBlocked');
  if (!team.pool.length) return t('admin.quickRecord.subPoolEmpty');
  return undefined;
}

function teamLabel(side) {
  return side === 'home' ? t('admin.quickRecord.teamHome') : t('admin.quickRecord.teamAway');
}

function goBackTo(to) {
  step.value = to;
  if (to <= 2) pickedIn.value = null;
  if (to <= 1) pickedSlot.value = null;
}

function pickTeam(team) {
  pickedTeam.value = team;
  step.value = 2;
}

function pickSlot(sl) {
  pickedSlot.value = sl;
  step.value = 3;
}

function pickIn(p) {
  pickedIn.value = p;
  step.value = 4;
}

// 换投判定与引擎 substitute 同口径：槽位现任防御投手或守位 P
const isPitcherChange = computed(() =>
  pickedSlot.value?.isCurrentPitcher === true || pickedSlot.value?.position === 'P'
);

function playerLabel(p) {
  const num = p?.number != null && p?.number !== '' ? `#${p.number} ` : '';
  return `${num}${p?.name ?? ''} (${p?.position || '-'})`;
}

function confirm() {
  emit('pick', {
    team: pickedTeam.value.side,
    slot: pickedSlot.value.slot,
    outPlayerId: pickedSlot.value.playerId,
    inPlayerId: pickedIn.value.playerId
  });
}
</script>

<style scoped>
.qsub {
  position: fixed;
  inset: 0;
  z-index: 2000;
}

.qsub__backdrop {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--bs-ink) 45%, transparent);
}

.qsub__sheet {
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

.qsub__grip {
  align-self: center;
  width: 40px;
  height: 4px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-hairline);
}

.qsub__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--bs-ink);
  text-align: center;
}

.qsub__hint,
.qsub__ask {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
  text-align: center;
}

.qsub__empty {
  margin: 0;
  padding: var(--bs-space-sm) 0;
  font-size: 0.8125rem;
  color: var(--bs-text-faint);
  text-align: center;
}

/* ── 阶段 1：球队二选 ── */
.qsub__teams {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xs);
}

/* #804：打席中进攻队禁用提示 */
.qsub__ab-blocked {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
  text-align: center;
}

.qsub__team {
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

.qsub__team:active:not(:disabled) {
  transform: scale(0.97);
}

.qsub__team:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qsub__team:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

.qsub__team b {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--bs-text);
}

.qsub__team span {
  font-size: 11px;
  color: var(--bs-text-muted);
}

/* ── 阶段 2/3：槽位与名册池清单 ── */
.qsub__list {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
  max-height: 46vh;
  overflow-y: auto;
}

.qsub__row {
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

.qsub__row:hover {
  background: var(--bs-surface-soft);
}

.qsub__row:active {
  transform: scale(0.99);
}

.qsub__row:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

.qsub__slot {
  flex: 0 0 auto;
  min-width: 44px;
  padding: 3px 10px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--bs-chart-2) 12%, transparent);
  color: var(--bs-chart-2);
  font-size: 11px;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
}

.qsub__runner {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.qsub__num {
  flex: 0 0 auto;
  font-family: var(--bs-font-num);
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--bs-text-faint);
}

.qsub__name {
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qsub__pos {
  flex: 0 0 auto;
  font-size: 0.8125rem;
  color: var(--bs-text-muted);
}

.qsub__pitcher {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--bs-danger) 10%, transparent);
  color: var(--bs-danger);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

/* ── 阶段 4：确认摘要 ── */
.qsub__summary {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-sm) var(--bs-space-md);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-elevated);
}

.qsub__summary-team {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qsub__summary-row {
  margin: 0;
  display: flex;
  align-items: baseline;
  gap: var(--bs-space-sm);
}

.qsub__summary-label {
  flex: 0 0 auto;
  min-width: 44px;
  font-size: 11px;
  font-weight: 600;
  color: var(--bs-text-muted);
}

.qsub__summary-player {
  min-width: 0;
  font-size: 0.875rem;
  color: var(--bs-text);
}

.qsub__summary-note {
  margin: 0;
  font-size: 11px;
  color: var(--bs-danger);
}

.qsub__confirm {
  min-height: 48px;
  border: 1px solid transparent;
  border-radius: var(--bs-radius-md);
  background: var(--bs-chart-2);
  color: var(--bs-on-hero);
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qsub__confirm:hover {
  background: color-mix(in srgb, var(--bs-chart-2) 88%, var(--bs-ink));
}

.qsub__confirm:focus-visible {
  outline: 2px solid var(--bs-chart-2);
  outline-offset: 2px;
}

.qsub__back {
  min-height: 44px;
  border: 0;
  background: transparent;
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qsub__cancel {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.875rem;
  cursor: pointer;
}

@media (prefers-reduced-motion: reduce) {
  .qsub__team:active:not(:disabled),
  .qsub__row:active {
    transform: none;
  }
}
</style>
