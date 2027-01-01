<template>
  <div class="qr-page">
    <header class="qr-topbar">
      <button
        type="button"
        class="qr-back"
        :aria-label="t('admin.quickRecord.back')"
        :title="t('admin.quickRecord.back')"
        @click="goBack"
      >
        <span class="qr-back-chevron" aria-hidden="true"></span>
      </button>
      <div class="qr-heading">
        <h1 class="qr-title">{{ t('admin.quickRecord.title') }}</h1>
        <p class="qr-subtitle">
          {{ t('admin.quickRecord.subtitle', { eventId, gameId, tenantCode }) }}
        </p>
      </div>
      <span class="qr-live-dot" aria-hidden="true"></span>
    </header>

    <main class="qr-body">
      <section class="qr-card" aria-labelledby="qr-setup-title">
        <div class="qr-card-head">
          <span class="qr-step-num" aria-hidden="true">1</span>
          <h2 id="qr-setup-title" class="qr-card-title">
            {{ t('admin.quickRecord.setupTitle') }}
          </h2>
        </div>
        <!-- 载入中 / 载入失败 -->
        <p v-if="phase === 'loading'" class="qr-card-hint">{{ t('admin.quickRecord.loading') }}</p>
        <p v-else-if="phase === 'error'" class="qr-card-hint">{{ loadError || t('admin.quickRecord.loadFailed') }}</p>
        <!-- 赛前准备未完成：三步设置流（#770 task4）：主队名单 → 客队名单（仅号码快速建档/名册选择） → 确认开赛 -->
        <template v-else-if="phase === 'prepMissing'">
          <QrSetupFlow
            :game-id="gameId"
            :event-id="eventId"
            :game-mode="gameInfo?.gameMode"
            :team-ids="setupTeamIds"
            :event-scope="eventScope"
            @completed="bootstrap"
          />
        </template>
        <!-- 就绪：对阵信息 + 还原状态 -->
        <template v-else>
          <p class="qr-card-hint">{{ matchupLine }}</p>
          <p v-if="trustNotice" class="qr-trust" role="status">
            {{ t('admin.quickRecord.trustWarning') }}
          </p>
          <p v-else-if="restoredFromSnapshot" class="qr-restore-ok">
            {{ t('admin.quickRecord.restoreOk') }}
          </p>
        </template>
      </section>

      <section v-if="phase !== 'prepMissing'" class="qr-card qr-card--record" aria-labelledby="qr-record-title">
        <div class="qr-card-head">
          <span class="qr-step-num" aria-hidden="true">2</span>
          <h2 id="qr-record-title" class="qr-card-title">{{ t('admin.quickRecord.recordTitle') }}</h2>
        </div>

        <!-- 载入中 / 载入失败（失败时给重试入口） -->
        <div v-if="!view" class="qr-loading-row">
          <p class="qr-card-hint">{{ loadError || t('admin.quickRecord.loading') }}</p>
          <button v-if="phase === 'error'" type="button" class="qr-back-to-schedule" @click="bootstrap">
            {{ t('admin.quickRecord.retry') }}
          </button>
        </div>

        <!-- 录制主界面 -->
        <div v-else class="qr-live">
          <QrStatusBar
            :scores="view.scores"
            :team-names="view.teamNames"
            :inning="view.inning"
            :is-top="view.isTop"
            :balls="view.balls"
            :strikes="view.strikes"
            :outs="view.outs"
            :bases="view.bases"
            :team-errors="view.teamErrors"
          />

          <!-- 离线暂存横幅（task5）：断网录制中 / 有待上传 / 上传中 / 放弃本地后提示；
               与下方 saving/savedOk/saveFailed 徽章并存不互斥 -->
          <div
            v-if="offlineBannerVisible"
            class="qr-offline"
            :class="{ 'qr-offline--online': isOnline && !offlineReplaying }"
            role="status"
          >
            <span class="qr-offline__dot" aria-hidden="true"></span>
            <div class="qr-offline__text">
              <p class="qr-offline__title">{{ offlineBannerTitle }}</p>
              <p v-if="offlineBannerCount" class="qr-offline__count">{{ offlineBannerCount }}</p>
            </div>
            <!-- 放弃本地暂存后：以伺服器现值为准，重新整理页面即可还原现场 -->
            <button
              v-if="discardedLocal"
              type="button"
              class="qr-offline__upload"
              @click="reloadToServerState"
            >{{ t('admin.quickRecord.conflictReload') }}</button>
            <button
              v-else-if="!offlineReplaying && offlinePending > 0"
              type="button"
              class="qr-offline__upload"
              :disabled="!isOnline"
              @click="replayQueue('manual')"
            >{{ t('admin.quickRecord.offlineUploadNow') }}</button>
          </div>

          <div v-if="view.batter" class="qr-atbat">
            <span class="qr-atbat__batter">
              {{ t('admin.quickRecord.atBat', { order: view.batter.order, name: view.batter.name }) }}
            </span>
            <span v-if="view.pitcherName" class="qr-atbat__pitcher">
              {{ t('admin.quickRecord.vsPitcher', { name: view.pitcherName }) }}
            </span>
          </div>

          <p v-if="errorHint" class="qr-error" aria-live="polite">{{ errorHint }}</p>

          <!-- 三振确认弹出时投球键盘保持可见但禁用（浮层盖在其上） -->
          <QrPitchPad
            v-if="view.phase === 'pitch' || view.phase === 'strikeoutConfirm'"
            :disabled="view.phase !== 'pitch'"
            :can-undo="view.canUndo"
            :can-redo="view.canRedo"
            :steal-available="stealAvailable"
            :move-available="moveAvailable"
            :sub-available="subAvailable"
            @pitch="onPitch"
            @hit="run('startHit')"
            @undo="run('undo')"
            @redo="run('redo')"
            @next="run('nextBatter')"
            @steal="stealSheetOpen = true"
            @move="moveSheetOpen = true"
            @sub="subSheetOpen = true"
          />

          <QrDirectionPicker
            v-else-if="view.phase === 'direction'"
            :batter="view.batter"
            @pick="(dir) => run('setDirection', dir)"
            @back="run('undo')"
          />

          <QrResultPicker
            v-else-if="view.phase === 'result'"
            :direction="view.direction"
            :outs="view.outs"
            :bases="view.bases"
            @pick="(code) => run('setResult', code)"
            @back="run('undo')"
          />

          <QrBaseConfirm
            v-else-if="view.phase === 'confirm'"
            :preview="view.preview"
            @confirm="run('confirmPlay')"
            @edit="(edit) => run('applyPreviewEdit', edit)"
            @back="run('undo')"
          />

          <div v-else-if="view.phase === 'gameEnd'" class="qr-ended">
            <p class="qr-ended__text">{{ t('admin.quickRecord.gameEnded') }}</p>
            <button type="button" class="qr-ended__undo" @click="run('undo')">
              {{ t('admin.quickRecord.padUndo') }}
            </button>
          </div>

          <!-- T4 赛后记分表：完赛且 final 保存成功后，页内渲染完整版记分表（GameDetailContent 动态加载） -->
          <QrBoxScore
            v-if="view.phase === 'gameEnd' && finalSaved"
            :game-id="gameId"
          />

          <QrStrikeoutPicker
            :open="view.phase === 'strikeoutConfirm'"
            :balls="view.balls"
            :strikes="view.strikes"
            @pick="(kind) => run('resolveStrikeout', kind)"
            @cancel="run('undo')"
          />

          <!-- T2 盗垒浮层：跑者清单 → 成功/失败二择；结果走 engine.stealAttempt。
               #803 同组件复用跑者移动模式（mode='move'）：跑者 → 目标 → 原因；走 engine.moveRunner -->
          <QrStealSheet
            :open="(stealSheetOpen || moveSheetOpen) && view.phase === 'pitch'"
            :mode="moveSheetOpen ? 'move' : 'steal'"
            :rows="stealRows"
            :bases="view.bases"
            @pick="onStealPick"
            @move="onRunnerMove"
            @cancel="onRunnerSheetCancel"
          />

          <!-- T3 换人浮层：选球队 → 选槽位（换下＝当前占用者自动）→ 选上（名册池）→ 确认摘要；
               结果走 engine.substitute；入口为全局门禁（subAvailable），
               #804 打席中按队门禁（防守队可换/进攻队列灰）下沉到 QrSubSheet；
               #770 C：私人赛开放「临时加人」建档通道（canAddTempPlayer），建档后注入板凳池 -->
          <QrSubSheet
            :open="subSheetOpen && view.phase === 'pitch'"
            :view="subView"
            :allow-create-player="canAddTempPlayer"
            :create-player="createTempPlayer"
            @pick="onSubPick"
            @created="onSubPlayerCreated"
            @cancel="subSheetOpen = false"
          />

          <QrEventLog :logs="view.logs" />

          <!-- 辅助列：保存状态徽章 + 手动保存 + 结束比赛 + 完赛返回赛程 -->
          <div class="qr-actions">
            <span
              v-if="saveState !== 'idle'"
              class="qr-save-badge"
              :class="`qr-save-badge--${saveState}`"
              role="status"
              :aria-label="t('admin.quickRecord.saveStateAria')"
            >{{ saveBadgeText }}</span>
            <!-- M1 兜底：gameEnd 相位保留保存入口（save-live final 全量 upsert 幂等，
                 快照 isGameEnd 已落库但 final 未落库时，可重触发 final 补落库 → 出口可达） -->
            <button
              v-if="view.phase === 'pitch' || view.phase === 'gameEnd'"
              type="button"
              class="qr-save-btn"
              :disabled="saveState === 'saving'"
              @click="onManualSave"
            >
              {{ t('admin.quickRecord.saveBtn') }}
            </button>
            <!-- 结束比赛：低风险低调入口，二次点击确认 -->
            <button
              v-if="view.phase === 'pitch'"
              type="button"
              class="qr-end-btn"
              :class="{ 'qr-end-btn--armed': endArmed }"
              @click="onEndClick"
            >
              {{ endArmed ? t('admin.quickRecord.endConfirm') : t('admin.quickRecord.endGame') }}
            </button>
            <a
              v-if="view.phase === 'gameEnd' && finalSaved"
              class="qr-back-link"
              href="#"
              @click.prevent="goSchedule"
            >{{ t('admin.quickRecord.backToSchedule') }}</a>
          </div>
        </div>
      </section>
    </main>

    <!-- 离线重放 409 冲突人工确认面板（task5）：重试 / 强推（仅 live-snapshot）/ 放弃本地 -->
    <QrConflictPanel
      :open="!!conflictInfo"
      :conflict="conflictInfo"
      :discarding="discardInFlight"
      @retry="onConflictRetry"
      @discard="onConflictDiscard"
      @force="onConflictForce"
      @close="conflictInfo = null"
    />

    <footer class="qr-footer">
      <p>{{ t('admin.quickRecord.footer') }}</p>
    </footer>
  </div>
</template>

<script setup>
// #770 快速记录：移动优先的轻量录制页。录制核心为纯前端状态机（utils/quickRecord/engine.js，零 API 依赖）；
// 持久化经 utils/quickRecord/persistence.js 对接 save-live/live-snapshot 双写与 ER 半局重建。
// 进场：读比赛详情 → 拉云端现场快照 → 引擎 restore（无快照则引导赛前准备流程）。
// 样式仅消费 design-tokens.css 的 --bs-* 令牌；管理台蓝主色惯例以 --bs-chart-2（蓝）映射使用，不硬编码色值。
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { createQuickRecordEngine } from '../../utils/quickRecord/engine.js';
import { saveGame, reconstructHalfInning, seedPushedPlayEventCount } from '../../utils/quickRecord/persistence.js';
import { offlineQueue } from '../../utils/quickRecord/offlineQueue.js';
import { trackAction } from '../../utils/analyticsTracker';
import { fetchRosterPlayers, gameApi, teamApi, eventApi, playerApi } from '../../api/business.js';
import QrStatusBar from '../../components/admin/quick/QrStatusBar.vue';
import QrSetupFlow from '../../components/admin/quick/QrSetupFlow.vue';
import QrPitchPad from '../../components/admin/quick/QrPitchPad.vue';
import QrDirectionPicker from '../../components/admin/quick/QrDirectionPicker.vue';
import QrResultPicker from '../../components/admin/quick/QrResultPicker.vue';
import QrBaseConfirm from '../../components/admin/quick/QrBaseConfirm.vue';
import QrStrikeoutPicker from '../../components/admin/quick/QrStrikeoutPicker.vue';
import QrStealSheet from '../../components/admin/quick/QrStealSheet.vue';
import QrSubSheet from '../../components/admin/quick/QrSubSheet.vue';
import QrEventLog from '../../components/admin/quick/QrEventLog.vue';
import QrConflictPanel from '../../components/admin/quick/QrConflictPanel.vue';
import QrBoxScore from '../../components/admin/quick/QrBoxScore.vue';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const eventId = computed(() => String(route.params.eventId ?? ''));
const gameId = computed(() => String(route.params.gameId ?? ''));
const tenantCode = computed(() => String(route.params.tenantCode ?? ''));
// 比赛详情（teamIds/gameMode）——prepMissing 时供设置流使用（GameResponseDTO 不带队名，队名由设置流自取）
const gameInfo = ref(null);
const setupTeamIds = computed(() => ({
  home: Number(gameInfo.value?.homeTeamId) || null,
  away: Number(gameInfo.value?.awayTeamId) || null
}));

// ── 进场装载（真实数据路径）─────────────────
// phase: loading → ready（有快照，restore 进录制）/ prepMissing（无快照，引导赛前准备）/ error
const phase = ref('loading');
const trustNotice = ref(false); // playEventsComplete !== true 时的资料可信度提示
const restoredFromSnapshot = ref(false);
const matchupLine = computed(() => {
  if (!view.value) return '';
  return `${view.value.teamNames.away} vs ${view.value.teamNames.home}`;
});

function safeParseSnapshot(json) {
  try {
    return typeof json === 'string' ? JSON.parse(json) : json;
  } catch {
    return null;
  }
}

/**
 * 进场装载：比赛详情（teamIds/status）→ 云端现场快照 → 引擎构造 + restore。
 * GameResponseDTO 不带队名，用 teamApi.selectOptions() 对照补齐；gameMode 以快照为准。
 */
async function bootstrap() {
  phase.value = 'loading';
  loadError.value = '';
  view.value = null;
  finalSaved.value = false; // 重进 bootstrap 先复位完赛标记（恢复条件见下）
  try {
    const gid = Number(gameId.value);
    if (!Number.isFinite(gid) || gid <= 0) throw new Error(t('admin.quickRecord.loadFailed'));
    const game = await gameApi.get(gid);
    if (!game) throw new Error(t('admin.quickRecord.loadFailed'));
    gameInfo.value = game;
    // Issue #873：先判定赛事作用域（私人赛决定赛前建档走虚拟球员接口 + 临时加人入口）
    await loadEventScope();
    const snapshotJson = await gameApi.getLiveSnapshot(gid);
    const snapshot = snapshotJson ? safeParseSnapshot(snapshotJson) : null;
    if (!snapshot || (!Array.isArray(snapshot.homeLineup) && !Array.isArray(snapshot.awayLineup))) {
      // 无快照：赛前准备（名单/赛置）未完成，引导回赛程页（设置流在 #770 task4）
      phase.value = 'prepMissing';
      return;
    }
    // Issue #873：球队名走门户公开口径（正式球队 + 当前账号可用快速球队）
    const names = await teamApi.selectOptionsPublic().catch(() => []);
    const nameOf = (id) => names.find((o) => Number(o?.id) === Number(id))?.name ?? '';
    const awayTeamId = Number(snapshot.setupForm?.awayTeamId) || Number(game.awayTeamId) || null;
    const homeTeamId = Number(snapshot.setupForm?.homeTeamId) || Number(game.homeTeamId) || null;
    const normRow = (r, i) => ({
      playerId: Number(r?.playerId ?? r?.id),
      name: r?.name ?? '',
      number: r?.number ?? null,
      position: r?.position ?? '',
      battingOrder: Number(r?.battingOrder ?? i + 1)
    });
    const config = {
      gameMode: snapshot.gameMode === 'SOFTBALL' ? 'SOFTBALL' : 'BASEBALL',
      lineups: {
        away: (Array.isArray(snapshot.awayLineup) ? snapshot.awayLineup : []).map(normRow),
        home: (Array.isArray(snapshot.homeLineup) ? snapshot.homeLineup : []).map(normRow)
      },
      fieldingPitcherIds: {
        away: snapshot.awayFieldingPitcherId ?? null,
        home: snapshot.homeFieldingPitcherId ?? null
      },
      teamIds: { away: awayTeamId, home: homeTeamId },
      teamNames: {
        away: nameOf(awayTeamId) || t('admin.quickRecord.teamAway'),
        home: nameOf(homeTeamId) || t('admin.quickRecord.teamHome')
      }
    };
    engine.value = createQuickRecordEngine(config);
    const restored = engine.value.restoreFromSnapshot(snapshot);
    restoredFromSnapshot.value = restored?.ok === true;
    if (restored?.ok === true) {
      // 刷新/隔日重开续录：云端快照的 playEvents 条数即服务器现值，播种为撤销缩短判定基线
      seedPushedPlayEventCount(gid, Array.isArray(snapshot.playEvents) ? snapshot.playEvents.length : 0);
    }
    // M1：完赛快照重载恢复 finalSaved——记分表与「返回赛程」入口都依赖它，
    // 不恢复则 final 保存成功后刷新页面 → 完赛态无入口死锁
    finalSaved.value = restored?.ok === true && snapshot?.gameState?.isGameEnd === true;
    // 逐棒证据缺证书（playEventsComplete !== true）时展示资料可信度提示；数据仍可还原
    trustNotice.value = restored?.ok === true && restored.playEventsComplete !== true;
    // 快照带来的半局结束事件视为已定案（进场不重复 reconstruct）
    const st = engine.value.getState();
    for (const e of st.halfEvents) reconstructedHalves.set(halfKey(e), e.atSequence);
    phase.value = 'ready';
    refresh();
    // T3 换人：名册池异步灌板凳（环境动作不动 undo/日志；失败静默不阻塞录制）
    void syncBenchFromRoster();
  } catch (err) {
    loadError.value = err?.message ?? t('admin.quickRecord.loadFailed');
    phase.value = 'error';
  }
}

/** T3：拉双侧 roster-players 灌引擎板凳池。与阵容互斥/已存在行不覆盖由引擎把关；
 *  失败静默（板凳池空时换人入口自然禁用）；restore 带回的 bench 行保留，仅补缺失的名册球员。 */
async function syncBenchFromRoster() {
  const st = engine.value?.getState();
  if (!st || !eventId.value) return;
  for (const side of ['away', 'home']) {
    const tid = Number(st.teamIds?.[side]);
    if (!Number.isFinite(tid) || tid <= 0) continue;
    try {
      const pool = await fetchRosterPlayers(eventId.value, tid);
      if (Array.isArray(pool?.players) && pool.players.length) {
        engine.value?.syncBenchPool(side, pool.players);
      }
    } catch { /* 拉取失败不阻塞录制 */ }
  }
  refresh();
}

// ── #770 C 临时加人：私人赛（eventScope==='team_private'）才开放换人浮层建档入口 ──
// GameResponseDTO 不带 eventScope → 读 Event（GET /api/event/{id} 无权限注解可读）；
// 读取失败保守隐藏（受限赛事语义优先，宁可少入口不可多入口）。
const eventScope = ref('');
const canAddTempPlayer = ref(false);

async function loadEventScope() {
  eventScope.value = '';
  canAddTempPlayer.value = false;
  if (!eventId.value) return;
  try {
    const event = await eventApi.get(eventId.value);
    eventScope.value = String(event?.eventScope ?? '');
    canAddTempPlayer.value = eventScope.value === 'team_private';
  } catch { /* 失败保守隐藏 */ }
}

onMounted(() => {
  void bootstrap();
  // S2：debounce 窗口内关页丢数据——有未保存变更时拦浏览器关页/刷新
  window.addEventListener('beforeunload', onWindowBeforeUnload);
  // ── 离线恢复重放接线（task5）：订阅队列状态 + online/offline 事件 + 轮询恢复侦测 ──
  // 进场 pending 检查：跨会话残留的暂存也要被发现（subscribe 推初始态，再显式现算一次）
  unsubOffline = offlineQueue.subscribe(updateOfflineState);
  void offlineQueue.getPending().then((items) => { offlinePending.value = items.length; });
  isOnline.value = typeof navigator !== 'undefined' ? navigator.onLine : true;
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  // 轮询恢复侦测：navigator.onLine 为 true 但实际断网（ captive portal 等）时，
  // 定期尝试重放；失败自动保留队列（重放前不做 ping，失败即保留，对齐 task 设计）
  recoveryTimer = setInterval(() => {
    if (isOnline.value && offlinePending.value > 0 && !offlineReplaying.value) void replayQueue('poll');
  }, RECOVERY_POLL_MS);
});

onBeforeUnmount(() => {
  clearTimeout(errorTimer);
  clearTimeout(endTimer);
  clearTimeout(autoSaveTimer);
  if (unsubOffline) unsubOffline();
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
  window.removeEventListener('beforeunload', onWindowBeforeUnload); // S2
  clearInterval(recoveryTimer);
});

// ── 引擎与视图桥接──────────────────────
// 引擎为纯对象 mutate：以 getView() 产出的全新视图对象驱动 Vue 响应式（每次动作后 refresh）。
const engine = ref(null);
const view = ref(null);
const loadError = ref('');
const errorHint = ref('');
const endArmed = ref(false);
let errorTimer = null;
let endTimer = null;

function refresh() {
  view.value = engine.value?.getView() ?? null;
}

// ── 保存编排──────────────────────
const AUTO_SAVE_DELAY_MS = 2500; // 打席落定/撤销后的去抖自动保存节奏
const saveState = ref('idle');   // idle | saving | saved | failed
const finalSaved = ref(false);
let autoSaveTimer = null;
let saveBadgeTimer = null;
// 已定案半局（halfKey → atSequence）：进场灌入快照事件；undo 重打同半局内容一致时后端幂等
const reconstructedHalves = new Map();

function halfKey(e) {
  return `${e?.inning}-${e?.isTop === false ? 'bottom' : 'top'}`;
}

const saveBadgeText = computed(() => {
  if (saveState.value === 'saving') return t('admin.quickRecord.saving');
  if (saveState.value === 'saved') return t('admin.quickRecord.savedOk');
  if (saveState.value === 'queued') return t('admin.quickRecord.queuedOffline');
  if (saveState.value === 'failed') return t('admin.quickRecord.saveFailed');
  return '';
});

function scheduleAutoSave() {
  // W2：重放进行中不排程——防「重放提交的旧 payload」与「debounce 将发的新 payload」竞态互覆；
  // 抑制的保存由 replayQueue 收尾按 saveDeferredByReplay 补排，录制不丢保存节奏。
  if (offlineQueue.isReplaying()) {
    saveDeferredByReplay = true;
    return;
  }
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => { void doSave({ status: 'live' }); }, AUTO_SAVE_DELAY_MS);
}

/** W2：重放中推迟保存——轮询等待重放结束（上限 30s）；超时放弃本次，由重放收尾补排兜底 */
function waitReplaySettled() {
  return new Promise((resolve) => {
    let tries = 0;
    const tick = () => {
      tries += 1;
      if (!offlineQueue.isReplaying() || tries > 30) resolve();
      else setTimeout(tick, 1000);
    };
    tick();
  });
}

async function doSave({ status = 'live' } = {}) {
  if (!engine.value) return;
  // W2：与重放互斥——重放进行中推迟保存，否则本地新全量与重放中的旧 payload 竞态互覆
  if (offlineQueue.isReplaying()) {
    await waitReplaySettled();
    if (offlineQueue.isReplaying()) return;
  }
  clearTimeout(autoSaveTimer);
  saveState.value = 'saving';
  try {
    await saveGame(engine.value, { status, gameId: Number(gameId.value) });
    saveState.value = 'saved';
    hasUnsavedChanges = false; // S2：已安全落库，离页守卫放行
    if (status === 'final') finalSaved.value = true;
  } catch (e) {
    // 离线暂存（task5）：请求已被队列收编，显示「已离线暂存」而非「保存失败」；
    // 409 冲突等真实失败仍由 persistence 挂 messageKey，此处保留失败徽章
    saveState.value = e?.isOfflineQueued ? 'queued' : 'failed';
    if (e?.isOfflineQueued) hasUnsavedChanges = false; // S2：已入队不丢，离页守卫放行
    if (!e?.isOfflineQueued) console.error('[quickRecord] save failed', e);
  } finally {
    clearTimeout(saveBadgeTimer);
    saveBadgeTimer = setTimeout(() => {
      if (saveState.value !== 'saving') saveState.value = 'idle';
    }, 3000);
  }
}

async function onManualSave() {
  clearTimeout(autoSaveTimer);
  await doSave({ status: engine.value?.getState()?.gameEnd ? 'final' : 'live' });
  if (saveState.value === 'saved') trackAction('quick_record.save');
}

// ── 离线暂存与恢复重放（#770 task5）──────────────────
const RECOVERY_POLL_MS = 20000; // 恢复侦测轮询节奏（真实断网恢复探测）
const offlinePending = ref(0);
const offlineReplaying = ref(false);
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);
const conflictInfo = ref(null);   // 409 冲突面板数据（replayAll onConflict 上报）
const discardedLocal = ref(false); // 「放棄本地暫存」后以伺服器现值为准的持续提示
let unsubOffline = null;
let recoveryTimer = null;

function updateOfflineState(s) {
  if (!s) return;
  offlinePending.value = s.pending;
  offlineReplaying.value = s.replaying;
}

function onOnline() {
  isOnline.value = true;
  void replayQueue('online');
}

function onOffline() {
  isOnline.value = false;
}

/** 重放离线队列：online 事件 / 轮询 / 手动按钮共用；失败保留队列，409 弹冲突面板 */
async function replayQueue(trigger = 'auto') {
  if (offlineReplaying.value || offlinePending.value <= 0) return;
  const res = await offlineQueue.replayAll({
    onConflict: (c) => { conflictInfo.value = c; }
  });
  // W2：重放期间被抑制的自动保存在收尾补排（409 冲突未裁决时不排，避免覆盖争议现场）
  if (saveDeferredByReplay) {
    saveDeferredByReplay = false;
    if (!conflictInfo.value) scheduleAutoSave();
  }
  if (res.ok) {
    discardedLocal.value = false;
    engine.value?.appendLog?.(t('admin.quickRecord.offlineReplayDone'));
    refresh();
  } else if (!res.conflict && trigger === 'manual') {
    // 手动重试且网络仍未恢复：记日志；自动重放失败静默保留（横幅持续提示待上传）
    engine.value?.appendLog?.(t('admin.quickRecord.offlineReplayFailed'));
    refresh();
  }
}

function onConflictRetry() {
  conflictInfo.value = null;
  void replayQueue('manual');
}

const discardInFlight = ref(false); // 放弃本地暂存的持久化进行中（clear 确认前面板保持打开）

/** 放弃本地暂存：清队列并等待持久化确认，以伺服器现值为准；之后才提示重新整理页面还原现场 */
async function onConflictDiscard() {
  // W1 收尾（复验缺陷）：clear 的 IDB 删除事务未 complete 前不得进入 discardedLocal 态——
  // 过早引导「刷新还原」会杀掉进行中的删除事务，已放弃的暂存会复活（复验 2/2 稳定复现）。
  // 持久化确认前面板保持打开、全部动作禁用；失败提示重试（暂存仍在，不算已放弃）。
  if (discardInFlight.value) return;
  // W1①：按冲突记录的比赛作用域清队列（他场暂存不受影响）；取不到 gameId 时兜底当前页比赛
  const gid = Number(conflictInfo.value?.record?.gameId) || Number(gameId.value);
  discardInFlight.value = true;
  try {
    await offlineQueue.clear(gid);
    conflictInfo.value = null;
    discardedLocal.value = true;
    engine.value?.appendLog?.(t('admin.quickRecord.conflictDiscarded'));
    refresh();
  } catch {
    // 存储事务失败：IDB 原子回滚，暂存仍在——不算已放弃，保持面板打开提示重试
    ElMessage.error(t('admin.quickRecord.discardFailed'));
  } finally {
    discardInFlight.value = false;
  }
}

/** 强推（仅事件清零类 409 / live-snapshot）：带 allowEvidenceShrink:true 重发该条，成功后继续重放余量 */
async function onConflictForce() {
  const c = conflictInfo.value;
  if (!c?.record) return;
  conflictInfo.value = null;
  try {
    await offlineQueue.replayOne(c.record.id, {
      patchPayload: (p) => ({ ...(p ?? {}), allowEvidenceShrink: true })
    });
    engine.value?.appendLog?.(t('admin.quickRecord.offlineReplayDone'));
    refresh();
    await replayQueue('auto');
  } catch (e) {
    if (Number(e?.apiCode) === 409) {
      conflictInfo.value = { ...c, serverMessage: e?.message ?? '' };
    }
  }
}

function reloadToServerState() {
  window.location.reload();
}

// ── S2：离页守卫 ──────────────────────
// debounce 窗口内关页/路由离开会丢未保存动作：距上次保存成功（或离线入队）后有新动作时，
// beforeunload 弹浏览器原生确认、路由离开弹二次确认（对齐 LiveGame leave guard 风格）；
// 完赛态（final 已保存）与无变更时不拦。
let hasUnsavedChanges = false;
let saveDeferredByReplay = false; // W2：重放中被抑制的自动保存（收尾补排）

function needLeaveGuard() {
  if (!engine.value || phase.value !== 'ready') return false;
  const st = engine.value.getState();
  if (st?.gameEnd) return false;
  return hasUnsavedChanges;
}

function onWindowBeforeUnload(e) {
  if (!needLeaveGuard()) return;
  e.preventDefault();
  e.returnValue = ''; // 触发浏览器原生「确认离开」
}

onBeforeRouteLeave(async () => {
  if (!needLeaveGuard()) return true;
  try {
    await ElMessageBox.confirm(
      t('admin.quickRecord.leaveConfirm'),
      t('admin.quickRecord.leaveTitle'),
      {
        confirmButtonText: t('admin.quickRecord.leaveStay'),
        cancelButtonText: t('admin.quickRecord.leaveLeave'),
        type: 'warning'
      }
    );
    return false; // 留下继续记录
  } catch {
    return true; // 用户确认离开
  }
});

const offlineBannerVisible = computed(() =>
  offlineReplaying.value || offlinePending.value > 0 || !isOnline.value || discardedLocal.value
);

const offlineBannerTitle = computed(() => {
  if (discardedLocal.value) return t('admin.quickRecord.conflictDiscarded');
  if (offlineReplaying.value) return t('admin.quickRecord.offlineUploading');
  if (!isOnline.value) return t('admin.quickRecord.offlineBadge');
  return t('admin.quickRecord.offlinePendingTitle');
});

const offlineBannerCount = computed(() => {
  if (offlineReplaying.value || discardedLocal.value || offlinePending.value <= 0) return '';
  return t('admin.quickRecord.offlinePending', { n: offlinePending.value });
});

/** 半局结束：先定案自责分（失败不阻塞录制，记 eventLog），再立即保存 */
async function handleHalfEnd(halfEvent) {
  const er = await reconstructHalfInning(Number(gameId.value), engine.value, halfEvent);
  if (er && er.ok === false) {
    // 离线时 reconstruct 已入队：按 messageKey 记「已离线暂存」而非「重建失败」
    engine.value?.appendLog?.(t(er.messageKey ?? 'admin.quickRecord.erReconstructFailed'));
    refresh();
  }
  await doSave({ status: 'live' });
}

/** 动作成功后的保存编排：新半局结束事件 → 立即定案+保存；否则 debounce 自动保存 */
function afterAction() {
  const st = engine.value?.getState();
  if (!st) return;
  hasUnsavedChanges = true; // S2：每次成功动作（含 undo/redo）后置脏，保存成功/入队后清除
  const last = st.halfEvents[st.halfEvents.length - 1];
  if (last && reconstructedHalves.get(halfKey(last)) !== last.atSequence) {
    reconstructedHalves.set(halfKey(last), last.atSequence);
    void handleHalfEnd(last);
    return;
  }
  scheduleAutoSave();
}

/** 统一动作入口：调引擎 → 刷新视图；失败原因短暂行内提示（aria-live 播报） */
function run(action, ...args) {
  const result = engine.value?.[action]?.(...args);
  if (result && result.ok === false) {
    errorHint.value = result.reason ?? '';
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => { errorHint.value = ''; }, 2500);
  } else {
    errorHint.value = '';
    afterAction();
  }
  refresh();
  return result;
}

function onPitch(kind) {
  endArmed.value = false;
  run('recordBall', kind);
}

// ── T2 盗垒接线：跑者清单从引擎局面派生；仅无进行中打席且垒上有人时开放入口 ──
const stealSheetOpen = ref(false);

const stealRows = computed(() => {
  const bases = view.value?.bases ?? {};
  const rows = [];
  for (const base of [1, 2, 3]) {
    const runner = bases[base];
    if (!runner) continue;
    rows.push({
      fromBase: base,
      runner: {
        playerId: Number(runner.playerId),
        name: runner.name,
        number: runner.number ?? null
      },
      targetFree: base === 3 || !bases[base + 1]
    });
  }
  return rows;
});

const stealAvailable = computed(() =>
  view.value?.phase === 'pitch'
  && view.value?.activeAb === false
  && stealRows.value.some((row) => row.targetFree)
);

function onStealPick({ fromBase, success }) {
  stealSheetOpen.value = false;
  run('stealAttempt', { fromBase, success });
}

// ── #803 跑者移动接线：与盗垒同窗口（无进行中打席＋垒上有跑者）；浮层复用 QrStealSheet
// 移动模式（跑者 → 目标 → 原因），结果走 engine.moveRunner（空垒移位/本垒走台账得分）──
const moveSheetOpen = ref(false);

const moveAvailable = computed(() =>
  view.value?.phase === 'pitch'
  && view.value?.activeAb === false
  && stealRows.value.length > 0
);

function onRunnerMove({ fromBase, to, cause }) {
  moveSheetOpen.value = false;
  run('moveRunner', { from: fromBase, to, cause });
}

/** 盗垒/跑者移动共用浮层：关闭时两标志一起清（互斥不会同时为真，兜底防悬挂） */
function onRunnerSheetCancel() {
  stealSheetOpen.value = false;
  moveSheetOpen.value = false;
}

// ── T3 换人接线：入口为全局门禁（getSubstitutionView().available：未完赛且无待确认局面）；
// #804 打席中按队门禁（防守队可换/进攻队列灰）下沉到 QrSubSheet 的 teams[].canSub；
// 浮层数据源为引擎换人视图（槽位占用者/守位/名册池），确认后经 run('substitute') 落引擎 ──
const subSheetOpen = ref(false);

// 依赖 view.value（每次引擎动作后 refresh 重建）→ 引擎状态变更时重算
const subView = computed(() => {
  if (!view.value || !engine.value?.getSubstitutionView) return null;
  return engine.value.getSubstitutionView();
});

const subAvailable = computed(() =>
  view.value?.phase === 'pitch' && subView.value?.available === true
);

function onSubPick({ team, slot, outPlayerId, inPlayerId }) {
  subSheetOpen.value = false;
  run('substitute', { team, slot, outPlayerId, inPlayerId });
}

// ── #770 C 临时加人：建档（Issue #873 私人比赛走 quick-temp-player 虚拟球员，不入正式名册/档案）→
// 引擎 syncBenchPool 注入板凳池。
// syncBenchPool 是环境动作（不推快照、不动 undo/日志）：建档不可撤销属明确语义；
// 注入后 afterAction() 触发 debounce 自动保存，临时球员随快照 quickRecordBench/awayBench
// 双形状落库，续录 restoreFromSnapshot（benchAware 恒还原）不丢人。
const createTempPlayer = (data) => playerApi.createQuickTemp(gameId.value, data);

function onSubPlayerCreated({ side, playerId, number, name }) {
  engine.value?.syncBenchPool(side, [{ playerId, name, number, position: '' }]);
  refresh();
  afterAction();
}

/** 结束比赛：二次点击确认（4 秒不点自动解除）→ 终局保存（final + gameEndTime） */
async function onEndClick() {
  if (!endArmed.value) {
    endArmed.value = true;
    clearTimeout(endTimer);
    endTimer = setTimeout(() => { endArmed.value = false; }, 4000);
    return;
  }
  endArmed.value = false;
  clearTimeout(endTimer);
  const result = run('markGameEnd');
  if (!result || result.ok === false) return;
  finalSaved.value = false;
  // 当前半局若已产出 playEvents 而未凑满三出局（中局收官），补一次定案重建（无事件时 skipped）
  const st = engine.value.getState();
  await reconstructHalfInning(Number(gameId.value), engine.value, { inning: st.inning, isTop: st.isTop });
  await doSave({ status: 'final' });
  if (saveState.value === 'saved') trackAction('quick_record.finish');
}

/** 返回赛程页（AdminGames：events/:eventId/games） */
function goSchedule() {
  router.push({ name: 'AdminGames', params: { eventId: eventId.value } });
}

function goBack() {
  if (window.history.length > 1) {
    router.back();
    return;
  }
  router.push({
    name: 'AdminGameDetail',
    params: { eventId: eventId.value, gameId: gameId.value }
  });
}
</script>

<style scoped>
.qr-page {
  /* 管理台藍主色慣例（DESIGN.md：管理台暫不重繪）：取令牌中的藍作為本頁 accent */
  --qr-accent: var(--bs-chart-2);

  min-height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bs-canvas);
  color: var(--bs-text);
  font-family: var(--bs-font-sans);
}

/* ── 頂部標題列 ─────────────────────────────── */
.qr-topbar {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-sm) var(--bs-space-md);
  background: var(--bs-surface);
  border-bottom: 1px solid var(--bs-hairline);
  box-shadow: var(--bs-shadow-sm);
}

.qr-back {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  cursor: pointer;
  transition: background var(--bs-motion-fast) var(--bs-ease-out);
}

.qr-back:hover {
  background: var(--bs-surface-elevated);
}

.qr-back:focus-visible {
  outline: 2px solid var(--qr-accent);
  outline-offset: 2px;
}

.qr-back-chevron {
  width: 10px;
  height: 10px;
  border-left: 2px solid var(--bs-text-muted);
  border-bottom: 2px solid var(--bs-text-muted);
  transform: rotate(45deg);
  margin-left: 3px;
}

.qr-heading {
  flex: 1;
  min-width: 0;
}

.qr-title {
  margin: 0;
  font-size: 1.0625rem;
  line-height: 1.3;
  font-weight: 600;
  color: var(--bs-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qr-title::after {
  content: "";
  display: block;
  width: 28px;
  height: 3px;
  margin-top: 3px;
  border-radius: var(--bs-radius-full);
  background: var(--qr-accent);
}

.qr-subtitle {
  margin: var(--bs-space-xxs) 0 0;
  font-size: 0.75rem;
  color: var(--bs-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qr-live-dot {
  flex: 0 0 auto;
  width: 10px;
  height: 10px;
  border-radius: var(--bs-radius-full);
  background: var(--qr-accent);
}

/* ── 主區域：兩個佔位區塊 ────────────────────── */
.qr-body {
  flex: 1;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  padding: var(--bs-space-lg) var(--bs-space-md) var(--bs-space-2xl);
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-md);
}

.qr-card {
  background: var(--bs-surface);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-lg);
  box-shadow: var(--bs-shadow-sm);
  padding: var(--bs-space-md) var(--bs-space-md) var(--bs-space-lg);
}

/* 錄製主界面卡片以管理台藍色頂線區分 */
.qr-card--record {
  border-top: 3px solid var(--qr-accent);
}

.qr-card-head {
  display: flex;
  align-items: center;
  gap: var(--bs-space-xs);
}

.qr-step-num {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--bs-radius-full);
  background: var(--qr-accent);
  color: var(--bs-on-hero);
  font-family: var(--bs-font-num);
  font-size: 0.875rem;
  font-weight: 600;
}

.qr-card-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qr-card-hint {
  margin: var(--bs-space-sm) 0 0;
  color: var(--bs-text-muted);
  font-size: 0.875rem;
  line-height: 1.7;
}

/* ── 錄製主界面 ─────────────────────────── */
.qr-live {
  margin-top: var(--bs-space-md);
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-sm);
}

.qr-atbat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-xs);
}

.qr-atbat__batter {
  min-width: 0;
  color: var(--bs-text);
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qr-atbat__pitcher {
  flex: 0 0 auto;
  color: var(--bs-text-muted);
  font-size: 0.75rem;
}

.qr-error {
  margin: 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: color-mix(in srgb, var(--bs-danger) 8%, transparent);
  color: var(--bs-danger);
  font-size: 0.75rem;
  line-height: 1.6;
}

.qr-ended {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-sm) var(--bs-space-md);
  border: 1px dashed var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
}

.qr-ended__text {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--bs-ink);
}

.qr-ended__undo {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 var(--bs-space-md);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qr-ended__undo:focus-visible {
  outline: 2px solid var(--qr-accent);
  outline-offset: 2px;
}

/* 结束比赛：低调入口，二次点击确认变红 */
.qr-end-btn {
  min-height: 44px;
  border: 1px dashed var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: transparent;
  color: var(--bs-text-faint);
  font-size: 0.8125rem;
  cursor: pointer;
}

.qr-end-btn--armed {
  border: 1px solid var(--bs-danger);
  background: color-mix(in srgb, var(--bs-danger) 8%, transparent);
  color: var(--bs-danger);
}

.qr-end-btn:focus-visible {
  outline: 2px solid var(--qr-accent);
  outline-offset: 2px;
}

/* ── 輔助列：保存徽章 / 儲存 / 結束比賽 ─────────── */
.qr-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--bs-space-sm);
}

.qr-save-badge {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 2px 10px;
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hairline-soft);
  background: var(--bs-surface-soft);
  color: var(--bs-text-muted);
  font-size: 11px;
  line-height: 1.4;
}

.qr-save-badge--saved {
  border-color: transparent;
  background: color-mix(in srgb, var(--bs-success) 12%, transparent);
  color: var(--bs-success);
}

.qr-save-badge--failed {
  border-color: transparent;
  background: color-mix(in srgb, var(--bs-danger) 10%, transparent);
  color: var(--bs-danger);
}

.qr-save-btn {
  flex: 1 1 auto;
  min-height: 44px;
  border: 1px solid var(--qr-accent);
  border-radius: var(--bs-radius-md);
  background: var(--qr-accent);
  color: var(--bs-on-hero);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: opacity var(--bs-motion-fast) var(--bs-ease-out);
}

.qr-save-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.qr-save-btn:focus-visible,
.qr-back-link:focus-visible,
.qr-back-to-schedule:focus-visible {
  outline: 2px solid var(--qr-accent);
  outline-offset: 2px;
}

.qr-back-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 var(--bs-space-md);
  color: var(--qr-accent);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
}

/* ── 离线暂存横幅（task5）：暖色（chart-4）=未上送；蓝色（chart-2）=有网待上传/上传中 ── */
.qr-offline {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-sm) var(--bs-space-md);
  border: 1px solid color-mix(in srgb, var(--bs-chart-4) 45%, transparent);
  border-radius: var(--bs-radius-md);
  background: color-mix(in srgb, var(--bs-chart-4) 10%, transparent);
}

.qr-offline--online {
  border-color: color-mix(in srgb, var(--bs-chart-2) 45%, transparent);
  background: color-mix(in srgb, var(--bs-chart-2) 8%, transparent);
}

.qr-offline__dot {
  flex: 0 0 auto;
  width: 9px;
  height: 9px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-chart-4);
}

.qr-offline--online .qr-offline__dot {
  background: var(--bs-chart-2);
}

.qr-offline__text {
  flex: 1;
  min-width: 0;
}

.qr-offline__title {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--bs-text);
  line-height: 1.5;
}

.qr-offline__count {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--bs-text-muted);
}

.qr-offline__upload {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 var(--bs-space-md);
  border: 1px solid var(--bs-chart-4);
  border-radius: var(--bs-radius-md);
  background: transparent;
  color: var(--bs-text);
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
}

.qr-offline--online .qr-offline__upload {
  border-color: var(--bs-chart-2);
}

.qr-offline__upload:disabled {
  opacity: 0.55;
  cursor: default;
}

.qr-offline__upload:focus-visible {
  outline: 2px solid var(--qr-accent);
  outline-offset: 2px;
}

/* 已离线暂存徽章（queued）：暖色警示，与 failed 区分 */
.qr-save-badge--queued {
  border-color: transparent;
  background: color-mix(in srgb, var(--bs-chart-4) 14%, transparent);
  color: var(--bs-text);
}

/* 还原/信任提示 */
.qr-trust {
  margin: var(--bs-space-xs) 0 0;
  padding: var(--bs-space-xxs) var(--bs-space-sm);
  border-radius: var(--bs-radius-sm);
  background: color-mix(in srgb, var(--bs-chart-2) 8%, transparent);
  color: var(--bs-text-muted);
  font-size: 0.75rem;
  line-height: 1.6;
}

.qr-restore-ok {
  margin: var(--bs-space-xxs) 0 0;
  color: var(--bs-success);
  font-size: 0.75rem;
}

/* 赛前准备未完成 / 载入失败：返回/重试入口 */
.qr-back-to-schedule {
  min-height: 44px;
  margin-top: var(--bs-space-sm);
  padding: 0 var(--bs-space-lg);
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
  color: var(--bs-text);
  font-size: 0.875rem;
  cursor: pointer;
}

.qr-loading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bs-space-sm);
}

.qr-loading-row .qr-back-to-schedule {
  flex: 0 0 auto;
  margin-top: 0;
}

/* ── 底部說明 ──────────────────────────────── */
.qr-footer {
  padding: var(--bs-space-md) var(--bs-space-md) var(--bs-space-lg);
  text-align: center;
}

.qr-footer p {
  margin: 0;
  color: var(--bs-text-faint);
  font-size: 0.75rem;
  line-height: 1.6;
}

/* 入場動效：錯落淡入（尊重使用者減動效偏好） */
@media (prefers-reduced-motion: no-preference) {
  .qr-topbar,
  .qr-card,
  .qr-footer {
    animation: qr-rise var(--bs-motion-base) var(--bs-ease-out) backwards;
  }

  .qr-card--setup,
  .qr-body .qr-card:first-child {
    animation-delay: 60ms;
  }

  .qr-body .qr-card:last-child {
    animation-delay: 140ms;
  }

  .qr-footer {
    animation-delay: 220ms;
  }

  .qr-live-dot {
    animation: qr-pulse 2.4s var(--bs-ease-out) infinite;
  }
}

@keyframes qr-rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes qr-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.35;
  }
}

/* 大屏微調：放寬留白 */
@media (min-width: 768px) {
  .qr-topbar {
    padding: var(--bs-space-md) var(--bs-space-xl);
  }

  .qr-body {
    padding-top: var(--bs-space-xl);
  }
}
</style>
