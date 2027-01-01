<template>
  <div class="qsf">
    <!-- 引导卡：403 守卫 / 门①名单校验失败 → 改走完整秩序册流程 -->
    <div v-if="guidance" class="qsf__guidance" role="alert">
      <p class="qsf__guidance-title">{{ t('admin.quickRecord.setup.guidanceTitle') }}</p>
      <p class="qsf__guidance-desc">{{ t('admin.quickRecord.setup.guidanceDesc') }}</p>
      <p v-if="guidance.reason" class="qsf__guidance-reason">{{ guidance.reason }}</p>
      <div class="qsf__guidance-actions">
        <button type="button" class="qsf__btn qsf__btn--primary" @click="goFullBoard">
          {{ t('admin.quickRecord.setup.guidanceOpenBoard') }}
        </button>
        <button type="button" class="qsf__btn" @click="dismissGuidance">
          {{ t('admin.quickRecord.setup.guidanceRetry') }}
        </button>
      </div>
    </div>

    <template v-else>
      <!-- 步骤条 1-2-3 -->
      <ol class="qsf__steps" :aria-label="t('admin.quickRecord.setup.stepsAria')">
        <li v-for="(s, i) in stepDefs" :key="s.key">
          <button
            type="button"
            class="qsf__step"
            :class="{ 'qsf__step--current': step === i + 1, 'qsf__step--done': stepDone(i + 1) }"
            :disabled="i + 1 > step"
            @click="goStep(i + 1)"
          >
            <span class="qsf__step-num" aria-hidden="true">{{ stepDone(i + 1) ? '✓' : i + 1 }}</span>
            <span class="qsf__step-label">{{ s.label }}</span>
          </button>
        </li>
      </ol>

      <!-- 步骤 1：主队名单（双模式 tab：名册选择 / 输入建档） -->
      <section v-if="step === 1" class="qsf__panel" aria-labelledby="qsf-step1-title">
        <h3 id="qsf-step1-title" class="qsf__panel-title">
          {{ t('admin.quickRecord.setup.stepHome') }}<span v-if="names.home" class="qsf__panel-team">· {{ names.home }}</span>
        </h3>
        <p v-if="sides.home.restricted === true" class="qsf__restricted">
          {{ t('admin.quickRecord.setup.restrictedNote') }}
        </p>
        <p class="qsf__hint">
          {{ t('admin.quickRecord.setup.homeHint', { n: baseCount }) }}
        </p>

        <div class="qsf__tabs" role="tablist">
          <button
            type="button"
            class="qsf__tab"
            :class="{ 'qsf__tab--on': homeMode === 'roster' }"
            role="tab"
            :aria-selected="homeMode === 'roster'"
            @click="homeMode = 'roster'"
          >
            {{ t('admin.quickRecord.setup.tabRoster') }}
          </button>
          <button
            type="button"
            class="qsf__tab"
            :class="{ 'qsf__tab--on': homeMode === 'numbers' }"
            role="tab"
            :aria-selected="homeMode === 'numbers'"
            @click="homeMode = 'numbers'"
          >
            {{ t('admin.quickRecord.setup.tabNumbers') }}
          </button>
        </div>

        <!-- 从名册选择 -->
        <div v-if="homeMode === 'roster'" role="tabpanel">
          <QrSetupLineupEditor
            v-model="homeOrder"
            v-model:pitcher-id="homePitcherId"
            :pool="sides.home.pool"
            :pool-state="sides.home.poolState"
            :allow-outside-pitcher="true"
            :max-rows="maxRows"
          />
        </div>

        <!-- 输入建档（复用客队建档链：为本队建档后行直接进入打序） -->
        <div v-else role="tabpanel">
          <QrSetupNumbers
            :team-id="teamIds.home"
            :create-player="createPlayer"
            :max="maxRows"
            @created="onHomeCreated"
            @forbidden="showGuidance('createForbidden')"
            @error="(msg) => (stepError = msg)"
          />
        </div>

        <p v-if="rosterSyncing" class="qsf__hint" role="status">
          {{ t('admin.quickRecord.setup.rosterSubmitting') }}
        </p>
        <p v-if="stepError" class="qsf__hint qsf__hint--danger" aria-live="polite">{{ stepError }}</p>

        <div class="qsf__nav">
          <button
            type="button"
            class="qsf__btn qsf__btn--primary qsf__nav-next"
            :disabled="!homeReady || rosterSyncing"
            @click="goStep(2)"
          >
            {{ t('admin.quickRecord.setup.next') }}
          </button>
          <p v-if="!homeReady" class="qsf__hint qsf__hint--warn">{{ homeBlockReason }}</p>
          <button type="button" class="qsf__link" @click="goFullBoard">
            {{ t('admin.quickRecord.setup.fullBoardLink') }}
          </button>
        </div>
      </section>

      <!-- 步骤 2：客队名单（双模式 tab） -->
      <section v-else-if="step === 2" class="qsf__panel" aria-labelledby="qsf-step2-title">
        <h3 id="qsf-step2-title" class="qsf__panel-title">
          {{ t('admin.quickRecord.setup.stepAway') }}<span v-if="names.away" class="qsf__panel-team">· {{ names.away }}</span>
        </h3>
        <p v-if="sides.away.restricted === true" class="qsf__restricted">
          {{ t('admin.quickRecord.setup.restrictedNote') }}
        </p>

        <div class="qsf__tabs" role="tablist">
          <button
            type="button"
            class="qsf__tab"
            :class="{ 'qsf__tab--on': awayMode === 'numbers' }"
            role="tab"
            :aria-selected="awayMode === 'numbers'"
            @click="awayMode = 'numbers'"
          >
            {{ t('admin.quickRecord.setup.tabNumbers') }}
          </button>
          <button
            type="button"
            class="qsf__tab"
            :class="{ 'qsf__tab--on': awayMode === 'roster' }"
            role="tab"
            :aria-selected="awayMode === 'roster'"
            @click="awayMode = 'roster'"
          >
            {{ t('admin.quickRecord.setup.tabRoster') }}
          </button>
        </div>

        <!-- 仅号码快速建档 -->
        <div v-if="awayMode === 'numbers'" role="tabpanel">
          <QrSetupNumbers
            :team-id="teamIds.away"
            :create-player="createPlayer"
            :max="maxRows"
            @created="onAwayCreated"
            @forbidden="showGuidance('createForbidden')"
            @error="(msg) => (stepError = msg)"
          />
        </div>

        <!-- 从名册选择 -->
        <div v-else role="tabpanel">
          <QrSetupLineupEditor
            v-model="awayOrder"
            v-model:pitcher-id="awayPitcherId"
            :pool="sides.away.pool"
            :pool-state="sides.away.poolState"
            :allow-outside-pitcher="true"
            :max-rows="maxRows"
          />
        </div>

        <p v-if="rosterSyncing" class="qsf__hint" role="status">
          {{ t('admin.quickRecord.setup.rosterSubmitting') }}
        </p>
        <p v-if="stepError" class="qsf__hint qsf__hint--danger" aria-live="polite">{{ stepError }}</p>

        <div class="qsf__nav">
          <button type="button" class="qsf__btn" @click="goStep(1)">
            {{ t('admin.quickRecord.setup.prev') }}
          </button>
          <button
            type="button"
            class="qsf__btn qsf__btn--primary qsf__nav-next"
            :disabled="!awayReady || rosterSyncing"
            @click="goStep(3)"
          >
            {{ t('admin.quickRecord.setup.next') }}
          </button>
        </div>
        <p v-if="!awayReady" class="qsf__hint qsf__hint--warn">{{ awayBlockReason }}</p>
        <button type="button" class="qsf__link" @click="goFullBoard">
          {{ t('admin.quickRecord.setup.fullBoardLink') }}
        </button>
      </section>

      <!-- 步骤 3：确认开赛 -->
      <section v-else class="qsf__panel" aria-labelledby="qsf-step3-title">
        <h3 id="qsf-step3-title" class="qsf__panel-title">{{ t('admin.quickRecord.setup.stepConfirm') }}</h3>
        <p class="qsf__hint">{{ t('admin.quickRecord.setup.confirmHint') }}</p>

        <div class="qsf__summary">
          <div class="qsf__side">
            <p class="qsf__side-title">{{ t('admin.quickRecord.setup.confirmHome', { name: names.home }) }}</p>
            <ol class="qsf__lineup">
              <li v-for="(row, idx) in homeOrder" :key="row.id">
                <span class="qsf__slot" aria-hidden="true">{{ idx + 1 }}</span>
                <span class="qsf__name">{{ displayText(row) }}</span>
                <span v-if="Number(row.id) === Number(homePitcherId)" class="qsf__pos" aria-hidden="true">P</span>
              </li>
            </ol>
            <label class="qsf__field-label" for="qsf-home-pitcher">
              {{ t('admin.quickRecord.setup.confirmPitcherLabel') }}
            </label>
            <select id="qsf-home-pitcher" v-model.number="homePitcherId" class="qsf__select">
              <option :value="null">{{ t('admin.quickRecord.setup.pitcherNone') }}</option>
              <option v-for="row in homeOrder" :key="row.id" :value="row.id">
                {{ t('admin.quickRecord.setup.battingSlot', { n: homeOrder.indexOf(row) + 1 }) }} · {{ displayText(row) }}
              </option>
              <option v-for="p in homeOutsidePitchers" :key="p.id" :value="p.id">
                {{ displayText(p) }}（{{ t('admin.quickRecord.setup.pitcherOutside') }}）
              </option>
            </select>
          </div>

          <div class="qsf__side">
            <p class="qsf__side-title">{{ t('admin.quickRecord.setup.confirmAway', { name: names.away }) }}</p>
            <ol class="qsf__lineup">
              <li v-for="(row, idx) in awayOrder" :key="row.id">
                <span class="qsf__slot" aria-hidden="true">{{ idx + 1 }}</span>
                <span class="qsf__name">{{ displayText(row) }}</span>
                <span v-if="Number(row.id) === Number(awayPitcherId)" class="qsf__pos" aria-hidden="true">P</span>
              </li>
            </ol>
            <label class="qsf__field-label" for="qsf-away-pitcher">
              {{ t('admin.quickRecord.setup.confirmPitcherLabel') }}
            </label>
            <select id="qsf-away-pitcher" v-model.number="awayPitcherId" class="qsf__select">
              <option :value="null">{{ t('admin.quickRecord.setup.pitcherNone') }}</option>
              <option v-for="row in awayOrder" :key="row.id" :value="row.id">
                {{ t('admin.quickRecord.setup.battingSlot', { n: awayOrder.indexOf(row) + 1 }) }} · {{ displayText(row) }}
              </option>
              <option v-for="p in awayOutsidePitchers" :key="p.id" :value="p.id">
                {{ displayText(p) }}（{{ t('admin.quickRecord.setup.pitcherOutside') }}）
              </option>
            </select>
          </div>
        </div>

        <p v-if="submitting" class="qsf__hint" role="status">{{ t('admin.quickRecord.setup.starting') }}</p>
        <p v-if="stepError" class="qsf__hint qsf__hint--danger" aria-live="polite">{{ stepError }}</p>

        <div class="qsf__nav">
          <button type="button" class="qsf__btn" :disabled="submitting" @click="goStep(2)">
            {{ t('admin.quickRecord.setup.prev') }}
          </button>
          <button
            type="button"
            class="qsf__btn qsf__btn--primary qsf__nav-next"
            :disabled="submitting"
            @click="startRecord"
          >
            {{ t('admin.quickRecord.setup.startRecord') }}
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
// #770 快速记录·赛前设置流（task4）：无快照时把「赛前准备未完成」占位升级为
// 三步设置：①主队名单（名册点选 / 输入建档）→ ②客队名单（仅号码快速建档 / 名册选择）
// → ③确认开赛（组装门① payload → POST lineup-snapshot → 页面重新 bootstrap 进录制）。
// 规则与 I/O 契约在 utils/quickRecord/setup.js；本组件负责编排、进度与引导。
// 后端契约（已核对）：私人赛事输入建档走 quick-temp-player（虚拟球员，不入正式名册/档案）；
// 正式赛事沿用 player/create + 秩序册名单；门① 校验 {side}Lineup/Bench 行 id + FieldingPitcherId ∈ 报名名单（受限赛事），违规 400。
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  fetchRosterPlayers, playerApi, teamApi, eventRegistrationApi, gameApi
} from '../../../api/business.js';
import {
  baseLineupCount, maxLineupRows, buildRowsFromCreated, buildSetupLineupPayload,
  ensureRosterSubmitted, playerDisplayText
} from '../../../utils/quickRecord/setup.js';
import QrSetupLineupEditor from './QrSetupLineupEditor.vue';
import QrSetupNumbers from './QrSetupNumbers.vue';

const props = defineProps({
  gameId: { type: [String, Number], required: true },
  eventId: { type: [String, Number], required: true },
  /** GameResponseDTO.gameMode（'BASEBALL'|'SOFTBALL'），异常值按 BASEBALL 归一 */
  gameMode: { type: String, default: 'BASEBALL' },
  /** {home, away} teamId（GameResponseDTO） */
  teamIds: { type: Object, default: () => ({ home: null, away: null }) },
  /** Issue #873：赛事作用域（team_private 时输入建档创建虚拟球员，不进正式名册/档案） */
  eventScope: { type: String, default: '' }
});

const emit = defineEmits(['completed']);

const { t } = useI18n();
const router = useRouter();

// ── 基础派生 ────────────────────────────────
const maxRows = computed(() => maxLineupRows(props.gameMode));
const baseCount = computed(() => baseLineupCount(props.gameMode));
const displayText = playerDisplayText;

// 队名对照（GameResponseDTO 不带队名；失败静默回落通用称谓）
const names = reactive({ home: '', away: '' });

// ── 步骤与各侧状态 ─────────────────────────────
const step = ref(1);
const homeMode = ref('roster'); // 'roster' | 'numbers'（主队名册通常在册，默认名册选择）
const awayMode = ref('numbers'); // 'numbers' | 'roster'
const homeOrder = ref([]);
const homePitcherId = ref(null);
const awayOrder = ref([]);
const awayPitcherId = ref(null);
const homeCreated = ref(false); // 主队输入模式建档完成标记
const awayCreated = ref(false); // 客队号码模式建档完成标记
const rosterSyncing = ref(false);
const submitting = ref(false);
const stepError = ref('');
// 引导卡：null | {reason}（403 守卫 / 门① 名单校验 / 受限名单提交失败）
const guidance = ref(null);
// 名册池（fetchRosterPlayers 已映射 {id,name,number}）与受限标记
const sides = reactive({
  home: { pool: [], poolState: 'loading', restricted: null },
  away: { pool: [], poolState: 'loading', restricted: null }
});

const stepDefs = computed(() => [
  { key: 'home', label: t('admin.quickRecord.setup.stepHome') },
  { key: 'away', label: t('admin.quickRecord.setup.stepAway') },
  { key: 'confirm', label: t('admin.quickRecord.setup.stepConfirm') }
]);

// 投手「仅守备」候选：名册池中未进打序者（步骤3下拉用）；输入模式投手只能来自已建档打序
const homeOutsidePitchers = computed(() =>
  homeMode.value === 'numbers'
    ? []
    : sides.home.pool.filter((p) => !homeOrder.value.some((r) => Number(r.id) === Number(p.id)))
);
const awayOutsidePitchers = computed(() =>
  awayMode.value === 'numbers'
    ? []
    : sides.away.pool.filter((p) => !awayOrder.value.some((r) => Number(r.id) === Number(p.id)))
);

// ── 步骤门控 ────────────────────────────────
const homeReady = computed(() => {
  const hasOrder = homeMode.value === 'numbers' ? homeCreated.value : homeOrder.value.length > 0;
  return hasOrder && homePitcherId.value != null;
});
const awayReady = computed(() => {
  const hasOrder = awayMode.value === 'numbers' ? awayCreated.value : awayOrder.value.length > 0;
  return hasOrder && awayPitcherId.value != null;
});
const homeBlockReason = computed(() => {
  const hasOrder = homeMode.value === 'numbers' ? homeCreated.value : homeOrder.value.length > 0;
  if (!hasOrder) return t('admin.quickRecord.setup.orderTooFew', { n: 1 });
  if (homePitcherId.value == null) return t('admin.quickRecord.setup.noPitcherWarn');
  return '';
});
const awayBlockReason = computed(() => {
  const hasOrder = awayMode.value === 'numbers' ? awayCreated.value : awayOrder.value.length > 0;
  if (!hasOrder) return t('admin.quickRecord.setup.orderTooFew', { n: 1 });
  if (awayPitcherId.value == null) return t('admin.quickRecord.setup.noPitcherWarn');
  return '';
});

function stepDone(n) {
  if (n === 1) return homeReady.value;
  if (n === 2) return awayReady.value;
  return false;
}

function goStep(n) {
  if (n > 2 && !homeReady.value) return;
  if (n > 3 && !awayReady.value) return;
  stepError.value = '';
  step.value = n;
}

// ── 数据装载 ────────────────────────────────
onMounted(() => {
  void loadNames();
  void loadPool('home');
  void loadPool('away');
});

async function loadNames() {
  try {
    // Issue #873：球队名走门户公开口径（正式球队 + 当前账号可用快速球队）
    const options = await teamApi.selectOptionsPublic();
    const nameOf = (id) => options.find((o) => Number(o?.id) === Number(id))?.name ?? '';
    names.home = nameOf(props.teamIds?.home) || t('admin.quickRecord.teamHome');
    names.away = nameOf(props.teamIds?.away) || t('admin.quickRecord.teamAway');
  } catch {
    names.home = names.home || t('admin.quickRecord.teamHome');
    names.away = names.away || t('admin.quickRecord.teamAway');
  }
}

/** 名册池：受限=秩序册名单；未受限=本队在役。失败显性化（不误判「未受限」） */
async function loadPool(side) {
  const teamId = Number(props.teamIds?.[side]);
  const s = sides[side];
  if (!Number.isFinite(teamId) || teamId <= 0) {
    s.poolState = 'failed';
    return;
  }
  s.poolState = 'loading';
  const res = await fetchRosterPlayers(props.eventId, teamId);
  if (res.failed) {
    s.poolState = 'failed';
    s.restricted = null;
    return;
  }
  s.restricted = res.restricted;
  s.pool = (res.players ?? []).map((p) => ({
    id: Number(p.playerId ?? p.id),
    name: p.name ?? '',
    number: p.number ?? null,
    teamId
  }));
  s.poolState = s.pool.length ? 'ready' : 'empty';
}

// ── 输入建档回调（主队输入模式 / 客队号码模式共用 createPlayer）─────────
// Issue #873：私人赛事创建虚拟球员（不进正式名册/档案）；正式赛事沿用正式球员建档 + 秩序册流程
const createPlayer = (data) => (props.eventScope === 'team_private'
  ? playerApi.createQuickTemp(props.gameId, data)
  : playerApi.create(data));

/** 建档全部成功公共路径（主/客同构，仅 side 与 goStep 目标不同）：打序=输入顺序；
 *  先发投手默认 1 号（可改）；受限赛事并单提交名单（ensureRosterSubmitted 单提交）；
 *  成功后置位 created 标记并跳 nextStep（置位先于跳步，403 引导卡路径逐字保留） */
async function onSideCreated(side, created, nextStep) {
  const order = side === 'home' ? homeOrder : awayOrder;
  const pitcherId = side === 'home' ? homePitcherId : awayPitcherId;
  const createdFlag = side === 'home' ? homeCreated : awayCreated;
  order.value = buildRowsFromCreated(created, Number(props.teamIds?.[side]) || null);
  pitcherId.value = Number(created?.[0]?.playerId) || null; // 默认 1 号（可改）
  createdFlag.value = true;
  if (sides[side].restricted === true) {
    rosterSyncing.value = true;
    const result = await ensureRosterSubmitted({
      eventId: props.eventId,
      teamId: Number(props.teamIds?.[side]),
      createdIds: (created ?? []).map((c) => c.playerId),
      restricted: true,
      fetchRosterRows: () => eventRegistrationApi.roster(props.eventId, Number(props.teamIds?.[side])),
      submitRoster: eventRegistrationApi.submitRoster
    });
    rosterSyncing.value = false;
    if (!result.ok) {
      showGuidance(result.forbidden ? 'rosterForbidden' : 'rosterFailed', result.reason);
      return;
    }
  }
  goStep(nextStep);
}

/** 建档全部成功（主队输入模式）：打序=输入顺序 → 步骤 2 */
function onHomeCreated(created) {
  return onSideCreated('home', created, 2);
}

/** 建档全部成功（客队号码模式）：打序=号码输入顺序 → 步骤 3 */
function onAwayCreated(created) {
  return onSideCreated('away', created, 3);
}

// ── 步骤 3：确认开赛 → 门① payload → 重新 bootstrap ──
async function startRecord() {
  stepError.value = '';
  if (!homeOrder.value.length || !awayOrder.value.length) {
    stepError.value = t('admin.quickRecord.setup.orderTooFew', { n: 1 });
    return;
  }
  if (homePitcherId.value == null || awayPitcherId.value == null) {
    stepError.value = t('admin.quickRecord.setup.noPitcherWarn');
    return;
  }
  submitting.value = true;
  try {
    const payload = buildSetupLineupPayload({
      gameId: props.gameId,
      gameMode: props.gameMode,
      teamIds: { home: Number(props.teamIds?.home) || null, away: Number(props.teamIds?.away) || null },
      homeRows: homeOrder.value,
      awayRows: awayOrder.value,
      homePitcherId: homePitcherId.value,
      awayPitcherId: awayPitcherId.value,
      homeRoster: sides.home.pool,
      awayRoster: sides.away.pool
    });
    await gameApi.saveLineup(Number(props.gameId), JSON.stringify(payload));
    // 成功：快照已落库（gameStarted:true），页面重新 bootstrap 还原进录制；
    // 开赛翻牌（scheduled→live）由首次 saveGame(status live) 带出
    emit('completed');
  } catch (e) {
    const code = Number(e?.apiCode);
    if (code === 400 || code === 403) {
      // 门① 名单校验 / 权限守卫：回退引导（契约 3 的 400 回退路径）
      showGuidance(code === 403 ? 'rosterForbidden' : 'lineupGate', e?.message ?? '');
    } else {
      stepError.value = e?.message || t('admin.quickRecord.setup.errSaveLineup');
    }
  } finally {
    submitting.value = false;
  }
}

// ── 引导卡 ────────────────────────────────
const GUIDANCE_REASONS = {
  createForbidden: 'admin.quickRecord.setup.errCreateForbidden',
  rosterForbidden: 'admin.quickRecord.setup.errRosterForbidden',
  rosterFailed: 'admin.quickRecord.setup.errRosterFailed',
  lineupGate: 'admin.quickRecord.setup.errLineupGate'
};

function showGuidance(kind, reason = '') {
  stepError.value = '';
  guidance.value = { kind, reason, text: t(GUIDANCE_REASONS[kind] ?? GUIDANCE_REASONS.rosterFailed) };
}

function dismissGuidance() {
  guidance.value = null;
}

/** 改用完整秩序册：跳阵容板（既有比赛入口），回来后页面重新 bootstrap */
function goFullBoard() {
  router.push({
    name: 'AdminGameLiveLineupGame',
    params: { eventId: String(props.eventId), gameId: String(props.gameId) }
  });
}
</script>

<style scoped>
/* 样式只消费 --bs-* 令牌；触控 ≥44px；字号 ≥11px；390px 无横滚；深浅主题均走令牌 */
.qsf {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-md);
}

.qsf__hint {
  margin: var(--bs-space-xxs) 0 0;
  color: var(--bs-text-muted);
  font-size: 0.75rem;
  line-height: 1.7;
}

.qsf__hint--warn {
  color: var(--bs-chart-1);
}

.qsf__hint--danger {
  color: var(--bs-danger);
}

/* ── 步骤条 ───────────────────────────── */
.qsf__steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--bs-space-xxs);
}

.qsf__step {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-xxs) var(--bs-space-xs);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  color: var(--bs-text-muted);
  font-size: 0.75rem;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    border-color var(--bs-motion-fast) var(--bs-ease-out);
}

.qsf__step:disabled {
  cursor: default;
  opacity: 0.65;
}

.qsf__step:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qsf__step--current {
  border-color: var(--qr-accent, var(--bs-chart-2));
  background: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 10%, transparent);
  color: var(--bs-text);
}

.qsf__step--done .qsf__step-num {
  background: var(--bs-success);
  border-color: var(--bs-success);
  color: var(--bs-on-hero);
}

.qsf__step-num {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface-elevated);
  font-family: var(--bs-font-num);
  font-size: 11px;
  font-weight: 700;
}

.qsf__step-label {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ── 面板 ─────────────────────────────── */
.qsf__panel {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
  padding-top: var(--bs-space-xxs);
}

.qsf__panel-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qsf__panel-team {
  margin-left: var(--bs-space-xxs);
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--bs-text-muted);
}

.qsf__restricted {
  margin: 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: color-mix(in srgb, var(--bs-chart-2) 9%, transparent);
  color: var(--bs-text-muted);
  font-size: 11px;
  line-height: 1.6;
}

/* ── 双模式 tab ─────────────────────────── */
.qsf__tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--bs-space-xxs);
}

.qsf__tab {
  min-height: 44px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out),
    border-color var(--bs-motion-fast) var(--bs-ease-out);
}

.qsf__tab--on {
  border-color: var(--qr-accent, var(--bs-chart-2));
  background: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 12%, transparent);
  color: var(--bs-text);
  font-weight: 600;
}

.qsf__tab:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

/* ── 导航/按钮 ──────────────────────────── */
.qsf__nav {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
}

.qsf__btn {
  min-height: 44px;
  padding: 0 var(--bs-space-lg);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  color: var(--bs-text);
  font-size: 0.875rem;
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qsf__btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.qsf__btn:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

.qsf__btn--primary {
  border-color: var(--qr-accent, var(--bs-chart-2));
  background: var(--qr-accent, var(--bs-chart-2));
  color: var(--bs-on-hero);
  font-weight: 600;
}

.qsf__nav-next {
  margin-left: auto;
}

.qsf__link {
  min-height: 44px;
  padding: 0 var(--bs-space-sm);
  border: none;
  background: transparent;
  color: var(--qr-accent, var(--bs-chart-2));
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.qsf__link:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

/* ── 确认摘要 ──────────────────────────── */
.qsf__summary {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-md);
}

.qsf__side {
  padding: var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xxs);
}

.qsf__side-title {
  margin: 0 0 var(--bs-space-xxs);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--bs-text);
}

.qsf__lineup {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.qsf__lineup li {
  display: flex;
  align-items: center;
  gap: var(--bs-space-xs);
  min-height: 32px;
  font-size: 0.8125rem;
  color: var(--bs-text);
}

.qsf__slot {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--bs-radius-full);
  background: var(--bs-surface-elevated);
  border: 1px solid var(--bs-hairline-soft);
  font-family: var(--bs-font-num);
  font-size: 11px;
  font-weight: 700;
  color: var(--bs-text-muted);
}

.qsf__name {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qsf__pos {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: var(--bs-radius-full);
  background: color-mix(in srgb, var(--qr-accent, var(--bs-chart-2)) 14%, transparent);
  color: var(--qr-accent, var(--bs-chart-2));
  font-family: var(--bs-font-num);
  font-size: 11px;
  font-weight: 700;
}

.qsf__field-label {
  display: block;
  margin-top: var(--bs-space-xxs);
  font-size: 11px;
  font-weight: 600;
  color: var(--bs-text-muted);
}

.qsf__select {
  width: 100%;
  min-height: 44px;
  padding: 0 var(--bs-space-sm);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text);
  font-family: var(--bs-font-sans);
  font-size: 0.875rem;
}

.qsf__select:focus-visible {
  outline: 2px solid var(--qr-accent, var(--bs-chart-2));
  outline-offset: 2px;
}

/* ── 引导卡 ─────────────────────────────── */
.qsf__guidance {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-md);
  border: 1px solid color-mix(in srgb, var(--bs-danger) 45%, transparent);
  border-radius: var(--bs-radius-lg);
  background: color-mix(in srgb, var(--bs-danger) 6%, transparent);
}

.qsf__guidance-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--bs-danger);
}

.qsf__guidance-desc {
  margin: 0;
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  line-height: 1.7;
}

.qsf__guidance-reason {
  margin: 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 11px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.qsf__guidance-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--bs-space-sm);
}
</style>
