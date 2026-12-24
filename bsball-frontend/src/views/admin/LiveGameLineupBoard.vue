<template>
  <div v-loading="loading" class="admin-page live-game-lineup-board">
    <div class="lineup-board-header">
      <span class="header-left">{{ lt('liveGame.lineup.title') }} · {{ eventName }}</span>
      <div class="header-actions">
        <el-button v-if="hasPerm('business:lineup-template:manage')" @click="openTemplates(activeTeam)">{{ lt('liveGame.lineup.applyTemplate') }}</el-button>
        <el-button v-if="gameStatus !== 'live'" :disabled="!canSave || saving" @click="save(false)">{{ lt('liveGame.lineup.save') }}</el-button>
        <el-button v-if="gameStatus !== 'live'" :disabled="!canSave || saving" @click="save(true)">{{ lt('liveGame.lineup.saveExit') }}</el-button>
        <el-button type="primary" :disabled="!canStartEntry" :loading="saving" @click="startEntry">{{ lt('liveGame.lineup.startEntry') }}</el-button>
      </div>
    </div>

    <!-- 设置区：与旧件同字段同校验 -->
    <el-form :model="setupForm" :label-width="isEnglish ? '110px' : '90px'" class="setup-form">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item :label="lt('liveGame.lineup.mode')">
            <el-select v-model="mode" :placeholder="lt('liveGame.lineup.mode')" disabled style="width: 100%">
              <el-option :label="lt('liveGame.lineup.baseball')" value="BASEBALL" />
              <el-option :label="lt('liveGame.lineup.softball')" value="SOFTBALL" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item :label="lt('liveGame.lineup.venue')">
            <el-select v-model="setupForm.venue" :placeholder="lt('liveGame.lineup.venuePlaceholder')" clearable filterable style="width: 100%">
              <el-option v-for="s in stadiums" :key="s.value" :label="s.label" :value="s.value" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item :label="lt('liveGame.lineup.awayTeam')" required>
            <el-select
              v-model="setupForm.awayTeamId"
              :placeholder="lt('liveGame.lineup.awayPlaceholder')"
              filterable
              style="width: 100%"
              @change="loadRosters"
            >
              <el-option v-for="t in teams" :key="t.id" :label="t.name" :value="t.id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item :label="lt('liveGame.lineup.homeTeam')" required>
            <el-select
              v-model="setupForm.homeTeamId"
              :placeholder="lt('liveGame.lineup.homePlaceholder')"
              filterable
              style="width: 100%"
              @change="loadRosters"
            >
              <el-option v-for="t in teams" :key="t.id" :label="t.name" :value="t.id" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item :label="lt('liveGame.lineup.gameTime')">
            <el-date-picker
              v-model="gameTime"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              :placeholder="lt('liveGame.lineup.gameTimePlaceholder')"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <el-divider content-position="left">{{ rosterHint }}</el-divider>

    <el-radio-group v-model="activeTeam" class="team-switch">
      <el-radio-button value="away">{{ awayTeamName }}{{ lt('liveGame.lineup.awaySuffix') }}</el-radio-button>
      <el-radio-button value="home">{{ homeTeamName }}{{ lt('liveGame.lineup.homeSuffix') }}</el-radio-button>
    </el-radio-group>

    <div v-if="teamSubmissionBanner" class="team-submission-banner">
      <span>{{ teamSubmissionBanner.text }}</span>
      <el-button
        v-if="teamSubmissionBanner.pending"
        size="small"
        type="primary"
        plain
        @click="loadTeamSubmission(activeTeam)"
      >
        载入球队阵容
      </el-button>
    </div>

    <div v-if="ohtaniRule" class="ohtani-rule-bar">
      <el-button
        size="small"
        type="primary"
        plain
        :disabled="ohtaniButtonDisabled"
        @click="onToggleOhtani"
      >
        {{ ohtaniButtonLabel }}
      </el-button>
      <span class="ohtani-rule-bar__hint">{{ ohtaniHint }}</span>
    </div>

    <div v-if="pending" class="lineup-pending-hint">
      {{ lt('liveGame.lineup.pendingHint', { player: pending.player.name }) }}
    </div>

    <div class="lineup-board">
      <LineupFieldBoard
        ref="fieldBoard"
        :mode="mode"
        :slots="fieldSlotViews"
        :hover-code="hoverSlotCode"
        @slot-click="onSlotClick"
      />
      <LineupBattingOrder
        ref="battingRef"
        :rows="board.rows.value"
        :error-indices="errorIndices"
        :max-count="board.maxCount.value"
        :drop-hover="isBattingHover"
        :drop-line="battingDropLine"
        @reorder="({ from, to }) => board.reorderBatting(from, to)"
        @pick="(id) => onPick(findPlayer(id))"
      />
      <LineupPoolPanel
        ref="poolRef"
        :pool="board.pool.value"
        :bench="board.bench.value"
        :roster="board.roster.value"
        :pending-player-id="pending ? pending.player.id : null"
        :hover-kind="hoverPanelKind"
        :lineup-ids="board.rows.value.filter((r) => !isPlaceholder(r)).map((r) => r.id)"
        @pick="onPick"
        @batch-change="(ids) => board.setBench(ids)"
      />
    </div>

    <!-- 仅保留 EP 未开放等画布上看不出来的规则提示；空位/重复/无效位置由卡槽直接呈现 -->
    <div v-if="lineupErrorMsg" class="lineup-warn">{{ lineupErrorMsg }}</div>

    <!-- 模板对话框：应用前二次确认 -->
    <el-dialog v-model="templateDialog.visible" :title="lt('liveGame.lineup.templateDialogTitle')" width="420px" :close-on-click-modal="false">
      <div class="template-source">
        <div class="template-source__label">{{ lt('liveGame.lineup.templateSource') }}</div>
        <el-radio-group v-model="templateDialog.source" @change="onTemplateSourceChange">
          <el-radio-button value="team">{{ lt('liveGame.lineup.templateSourceTeam') }}</el-radio-button>
          <el-radio-button value="lastGame">{{ lt('liveGame.lineup.templateSourceLastGame') }}</el-radio-button>
        </el-radio-group>
      </div>
      <template v-if="templateDialog.source === 'team'">
        <el-select v-model="templateDialog.selected" :placeholder="lt('liveGame.lineup.templatePlaceholder')" filterable style="width: 100%">
          <el-option v-for="t in templateDialog.list" :key="t.id" :label="t.name" :value="t.id" />
        </el-select>
        <div v-if="!templateDialog.list.length" class="template-source__hint">{{ lt('liveGame.lineup.templateNone') }}</div>
      </template>
      <div v-else v-loading="templateDialog.lastGame.loading" class="template-last-game">
        <div v-if="templateDialog.lastGame.loading" class="template-source__hint">{{ lt('common.loading') }}</div>
        <div v-else-if="templateDialog.lastGame.failed" class="template-source__hint">{{ lt('liveGame.lineup.templateLastGameLoadFailed') }}</div>
        <div v-else-if="templateDialog.lastGame.template" class="template-source__hint">{{ templateLastGameInfo }}</div>
        <div v-else-if="templateDialog.lastGame.loaded" class="template-source__hint">{{ lt('liveGame.lineup.templateLastGameNone') }}</div>
      </div>
      <template #footer>
        <el-button @click="templateDialog.visible = false">{{ lt('liveGame.common.cancel') }}</el-button>
        <el-button type="primary" :disabled="templateApplyDisabled" @click="applyTemplate">{{ lt('liveGame.lineup.apply') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, vLoading } from 'element-plus';
import { eventApi, gameApi, gameStatsApi, eventRegistrationApi, fetchAllStadiums, fetchPlayersByTeam, fetchRosterPlayers, lineupTemplateApi, teamLineupApi } from '../../api/business';
import { fetchResult } from '../../api/request';
import { filterOutOfRoster, filterTemplateByPool, pickPoolId } from '../../utils/rosterPool';
import { pickFinalGamesForTeam, templateFromLastGameSnapshot } from '../../utils/lastGameLineupTemplate';
import { isBusinessError } from '../../utils/apiError';
import { usePermission } from '../../composables/usePermission';
import { useTabsStore } from '../../stores/tabs';
import { useMediaQuery } from '../../composables/useMediaQuery';
import { useLineupBoard } from '../../composables/useLineupBoard';
import { useLineupDrag } from '../../composables/useLineupDrag';
import { slotsForMode } from '../../utils/lineupFieldPositions';
import { isPlaceholder, findRowIndex, posOf } from '../../utils/lineupBoardRules';
import { visibleLineupError } from '../../utils/lineupValidationMessage';
import { buildLineupDraft, parseLineupDraft, resolveLineupResumeInit, splitGameTime, toLocalGameTime } from '../../utils/lineupDraft';
import { buildStartingBenchRows, buildStartingLineupRows, buildStartingPitcherRow } from '../../utils/lineupStartingPosition';
import {
  formatLineupDateTime,
  hasTeamLineupData,
  parseTeamLineupDraft,
  snapshotSideHasData,
  submissionIsNewer,
  toBoardDraft
} from '../../utils/teamLineupDraft';
import { writeEntryBootstrap } from '../../utils/liveGameStorage';
import LineupFieldBoard from '../../components/admin/LineupFieldBoard.vue';
import LineupBattingOrder from '../../components/admin/LineupBattingOrder.vue';
import LineupPoolPanel from '../../components/admin/LineupPoolPanel.vue';
import { useLiveGameText } from '../../composables/useLiveGameText';
import '../../styles/lineup-board.css';

// 兜底：保证 v-loading 指令在 <script setup> 下可解析（与全局注册等价）
void vLoading;

const { text: lt, isEnglish } = useLiveGameText();
const route = useRoute();
const router = useRouter();
const tabs = useTabsStore();
const { hasPerm } = usePermission();
// 桌面整卡拖动（#340）：精指针设备隐藏打线把手、整行可拖排序；触屏设备保留把手 + sortablejs
const isFinePointer = useMediaQuery('(pointer: fine)');

const eventId = computed(() => Number(route.params.eventId));
const gameId = computed(() => {
  const n = Number(route.params.gameId);
  return Number.isFinite(n) && n > 0 ? n : null;
});

const loading = ref(true);
const saving = ref(false);
const mode = ref('BASEBALL');
const eventName = ref('');
const extraBatter = ref(false);     // 赛事级「额外打击者（EP）」开关；缺省/加载失败保持 false（fail-closed）
const ohtaniRule = ref(false);      // 赛事级「大谷规则（DH 兼先发投手）」；缺省/加载失败保持 false（fail-closed）
const game = ref(null);
const currentGameId = ref(null);
const gameStatus = ref('');
const teams = ref([]);
const stadiums = ref([]);
const setupForm = ref({ homeTeamId: undefined, awayTeamId: undefined, venue: '' });
const gameTime = ref('');
const activeTeam = ref('away');
const pending = ref(null);          // 点选点放：{ player }
function freshLastGame() {
  return { loading: false, loaded: false, template: null, game: null, failed: false };
}
const templateDialog = ref({
  visible: false,
  team: 'away',
  source: 'team',
  list: [],
  selected: null,
  lastGame: freshLastGame(),
});
let templateOpenSeq = 0;      // 打开弹窗请求序号：防旧列表回写
let lastGameLoadSeq = 0;      // 上一场比赛加载序号：防旧结果回写、切源后不残留 loading
const templateApplyDisabled = computed(() => {
  const dlg = templateDialog.value;
  return dlg.source === 'lastGame'
    ? dlg.lastGame.loading || !dlg.lastGame.template
    : dlg.selected == null;
});
function lastGameDateText(g) {
  const gameday = typeof g?.gameday === 'string' ? g.gameday.trim() : '';
  if (gameday) return gameday.slice(0, 10);
  const { gameday: fromTime } = splitGameTime(g?.gameTime);
  if (fromTime) return fromTime;
  return formatLineupDateTime(g?.gameTime, '').slice(0, 10);
}
const templateLastGameInfo = computed(() => {
  const g = templateDialog.value.lastGame.game;
  if (!g) return '';
  const date = lastGameDateText(g);
  const opponent = g.opponentName || '-';
  return lt('liveGame.lineup.templateLastGameInfo', { date, opponent });
});
const unavailable = ref({ home: [], away: [] });   // 快照透传，无 UI
const teamSubmissions = ref({ home: null, away: null });       // 办赛方读取到的球队赛前提交
const pendingTeamSubmissions = ref({ home: null, away: null }); // 已有编辑、等待办赛方手动载入的提交
const loadedSubmissionAt = ref({ home: null, away: null });     // 已载入的提交时间（写入快照，避免重复提示）
const autoLoadedSubmission = ref({ home: false, away: false }); // 本次进入是否自动载入
const dragHover = ref(null);        // 拖拽中指针所在的可释放区域（null = 不在任何区域）
const dragSource = ref(null);       // 本次拖起来源 { isRow, playerId }（onDragStart 记录、落点处置后清空）
// 顶部规则提示：随联赛开关动态（关：棒球 9 / 垒球 10；开：棒球 9-12（含 EP）/ 垒球 10-11）
const rosterHint = computed(() => {
  if (mode.value === 'SOFTBALL') return lt(extraBatter.value ? 'liveGame.lineup.rosterSoftballExtra' : 'liveGame.lineup.rosterSoftball');
  return lt(extraBatter.value ? 'liveGame.lineup.rosterBaseballExtra' : 'liveGame.lineup.rosterBaseball');
});

const awayBoard = useLineupBoard(mode, computed(() => setupForm.value.awayTeamId ?? null), {
  extraBatter,
  ohtaniRule,
  text: lt,
});
const homeBoard = useLineupBoard(mode, computed(() => setupForm.value.homeTeamId ?? null), {
  extraBatter,
  ohtaniRule,
  text: lt,
});
const boardOf = (team) => (team === 'away' ? awayBoard : homeBoard);
const board = computed(() => boardOf(activeTeam.value));
const ohtaniAction = computed(() => {
  const b = board.value;
  if (!ohtaniRule.value) return 'none';
  if (b.hasDhPitcher.value && !b.hasP.value) return 'cancel-dh-pitcher';
  if (b.hasP.value && !b.hasDh.value) return 'pitcher-to-dh';
  if (!b.hasDh.value && b.fieldingPitcherId.value != null) return 'pitcher-to-dh';
  if (b.hasDh.value && !b.hasP.value) return 'dh-to-pitcher';
  return 'none';
});
const ohtaniButtonLabel = computed(() => {
  if (ohtaniAction.value === 'cancel-dh-pitcher') return lt('liveGame.lineup.cancelDhPitch');
  if (ohtaniAction.value === 'pitcher-to-dh') return lt('liveGame.lineup.pitcherToDh');
  return lt('liveGame.lineup.setDhPitch');
});
const ohtaniButtonDisabled = computed(() => ohtaniAction.value === 'none');
const ohtaniHint = computed(() => {
  if (!ohtaniRule.value) return '';
  const b = board.value;
  if (b.hasDhPitcher.value && !b.hasP.value) return lt('liveGame.lineup.ohtaniOk');
  if (b.hasP.value && b.hasDh.value) return lt('liveGame.lineup.ohtaniHasP');
  if (b.hasP.value || b.fieldingPitcherId.value != null) return lt('liveGame.lineup.ohtaniPitcherToDhHint');
  if (b.hasDh.value) return lt('liveGame.lineup.ohtaniSetDhPitchHint');
  return lt('liveGame.lineup.ohtaniNoDh');
});
function onToggleOhtani() {
  const action = ohtaniAction.value;
  if (action === 'cancel-dh-pitcher' || action === 'dh-to-pitcher') {
    board.value.toggleDhPitcher();
  } else if (action === 'pitcher-to-dh') {
    board.value.setPitcherAsDh();
  }
  showNotice(board.value);
}

const teamsReady = computed(() =>
  setupForm.value.homeTeamId != null &&
  setupForm.value.awayTeamId != null &&
  setupForm.value.homeTeamId !== setupForm.value.awayTeamId
);
const canSave = computed(() => teamsReady.value);
const canStartEntry = computed(() => teamsReady.value && awayBoard.lineupComplete.value && homeBoard.lineupComplete.value);

const homeTeamName = computed(() => teams.value.find((t) => t.id === setupForm.value.homeTeamId)?.name ?? lt('liveGame.team.home'));
const awayTeamName = computed(() => teams.value.find((t) => t.id === setupForm.value.awayTeamId)?.name ?? lt('liveGame.team.away'));

const errorIndices = computed(() => board.value.validation.value.errorRowIndices ?? []);
const lineupErrorMsg = computed(() => {
  const msg = visibleLineupError(board.value.validation.value.msg);
  return msg && isEnglish.value ? lt('liveGame.lineup.notice.epNotOpenInline') : msg;
});

// 球队端赛前阵容提示：空侧自动带出；已有编辑时只提示，由办赛方手动载入
const teamSubmissionBanner = computed(() => {
  const submission = teamSubmissions.value[activeTeam.value];
  if (!submission) return null;
  const sideLabel = activeTeam.value === 'home' ? '主队' : '客队';
  const at = formatLineupDateTime(submission.updatedAt, '时间未知');
  if (pendingTeamSubmissions.value[activeTeam.value]) {
    return { pending: true, text: `${sideLabel}已保存赛前阵容（${at}），当前页面已有编辑` };
  }
  if (autoLoadedSubmission.value[activeTeam.value]) {
    return { pending: false, text: `已载入${sideLabel}赛前阵容（${at}）` };
  }
  return null;
});

// R1：球场卡槽视图（9 守备位 + DH）
const fieldSlotViews = computed(() => {
  const b = board.value;
  const rows = b.rows.value;
  const filledRows = rows.filter((r) => !isPlaceholder(r));
  const errIdx = b.validation.value.errorRowIndices ?? [];
  // 当前「持牌」球员 id：球场卡命中它 = 拿起态描边
  const pickedId = pending.value?.player ? String(pending.value.player.id) : null;
  return slotsForMode(mode.value).map((slot) => {
    const code = slot.code;
    const rowIndex = rows.findIndex((r) => !isPlaceholder(r) && posOf(r) === code);
    const row = rowIndex >= 0 ? rows[rowIndex] : null;
    let player = row;
    let badge = '';
    let orderRow = row;  // 棒次来源行：通常即 row；大谷规则下 P 槽改用 DH 行
    // P 槽为空但已指定投手 → 悬停显示；大谷规则下该球员可能同时是打线中的 DH（同一球员两处展示）
    if (!row && code === 'P' && b.fieldingPitcherId.value != null) {
      const dhPitcherRow = rows.find(
        (r) => !isPlaceholder(r) && posOf(r) === 'DH' && String(r.id) === String(b.fieldingPitcherId.value)
      );
      player = b.roster.value.find((p) => String(p.id) === String(b.fieldingPitcherId.value)) ?? null;
      if (player) badge = dhPitcherRow ? lt('liveGame.lineup.badgeTwoWay') : lt('liveGame.lineup.badgeFieldOnly');
      if (dhPitcherRow) orderRow = dhPitcherRow;
    }
    const orderIndex = orderRow ? filledRows.findIndex((r) => String(r.id) === String(orderRow.id)) + 1 : 0;
    const error = rowIndex >= 0 && errIdx.includes(rowIndex);
    const selfPending = !!player && String(player.id) === pickedId;
    return { code, label: lt(`liveGame.lineup.position.${code}`), player: player ?? null, orderIndex, badge, error, pending: pendingAccepts(code), selfPending };
  });
});

// 待放置球员能否落到该槽（用于卡槽呼吸高亮）
function pendingAccepts(code) {
  const p = pending.value?.player;
  if (!p) return false;
  const b = board.value;
  const inRows = b.rows.value.some((r) => !isPlaceholder(r) && String(r.id) === String(p.id));
  const occ = b.rows.value.find((r) => !isPlaceholder(r) && posOf(r) === code) ?? null;
  if (code === 'DH') return !occ || String(occ.id) === String(p.id);
  if (occ) return true;       // 占用槽：顶替 / 对调
  if (inRows) return true;    // 已在打线：换位置
  return !b.battingFull.value; // 空槽：未满员才可新增
}

/* ---------------- 拖拽装配（interactjs 委托绑定） ---------------- */
const fieldBoard = ref(null);
const battingRef = ref(null);
const poolRef = ref(null);

// 拖拽悬停态分发：指针所在区域高亮「松手会落在这里」（无高亮 = 松手即移出阵容）
const hoverSlotCode = computed(() => (dragHover.value?.kind === 'slot' ? dragHover.value.code : ''));
const isBattingHover = computed(() => dragHover.value?.kind === 'batting');
const hoverPanelKind = computed(() =>
  dragHover.value?.kind === 'bench' || dragHover.value?.kind === 'pool' ? dragHover.value.kind : ''
);

// 桌面整卡拖动打线行的插入线（#340）：gap ∈ [0, others.length]，gap === from 即原位（不显示）；
// beforeId = 线画在该行上方；gap 到末尾 = afterId 贴在最后一行下方
const battingDropLine = computed(() => {
  if (!isFinePointer.value || !dragSource.value?.isRow) return null;
  const hover = dragHover.value;
  if (hover?.kind !== 'batting' || hover.index == null) return null;
  const b = board.value;
  const playerId = dragSource.value.playerId;
  const from = findRowIndex(b.rows.value, playerId);
  if (from < 0) return null;
  const others = b.rows.value.filter((r) => !isPlaceholder(r) && String(r.id) !== String(playerId));
  const gap = hover.index;
  if (gap > others.length || gap === from) return null;
  return {
    beforeId: others[gap]?.id ?? null,
    afterId: gap === others.length ? others[others.length - 1]?.id ?? null : null,
  };
});

const { bind, unbind, wasRecentDrag } = useLineupDrag({
  onDragStart(el) {
    // 记录来源：打线行整体拖动（桌面重排）与其它卡片在落点逻辑中分派
    dragSource.value = {
      isRow: el.classList.contains('lineup-batting__row'),
      playerId: el.dataset.playerId ?? null,
    };
  },
  onDrop(el, target) {
    const playerId = el.dataset.playerId;
    const player = playerId != null ? findPlayer(playerId) : null;
    if (player) handleDrop(player, target);
    dragSource.value = null;
  },
  onCancel() {
    dragSource.value = null;
  },
  // 指针一移动即进入拖拽语境 → 退出待放置（纯长按原地释放 = 点击，不在此清，保证点选的切换/取消语义）
  onHover(target) {
    if (pending.value) clearPending();
    dragHover.value = target;
  },
});

function findPlayer(playerId) {
  const b = board.value;
  return (
    b.rows.value.find((r) => String(r.id) === String(playerId)) ??
    b.bench.value.find((p) => String(p.id) === String(playerId)) ??
    b.roster.value.find((p) => String(p.id) === String(playerId)) ??
    null
  );
}

// R2：三个组件均 expose 返回原生元素的方法；draggedEl = 被拖元素（打线行 rect 列表需排除自身，供插入位 gap）
function getLayout(draggedEl = null) {
  const battingEl = battingRef.value?.getListEl?.() ?? null;
  const benchEl = poolRef.value?.getBenchEl?.() ?? null;
  const poolEl = poolRef.value?.getPoolEl?.() ?? null;
  const toRect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };
  const battingRowRects = battingEl
    ? [...battingEl.querySelectorAll('.lineup-batting__row')]
        .filter((rowEl) => rowEl !== draggedEl)
        .map((rowEl) => {
          const r = rowEl.getBoundingClientRect();
          return { top: r.top, height: r.height };
        })
    : null;
  return {
    slotRects: fieldBoard.value?.getSlotRects?.() ?? [],
    battingRect: toRect(battingEl),
    battingRowRects,
    benchRect: toRect(benchEl),
    poolRect: toRect(poolEl),
  };
}

function handleDrop(player, target) {
  const b = board.value;
  // 桌面整卡拖动打线行（#340）：落在打线列表 = 按插入位重排棒次（移动端行内排序仍走把手 + sortablejs）
  if (target.kind === 'batting' && isFinePointer.value && dragSource.value?.isRow && target.index != null) {
    const from = findRowIndex(b.rows.value, player.id);
    if (from >= 0) {
      b.reorderBatting(from, target.index);
      showNotice(b);
      return;
    }
  }
  if (target.kind === 'slot') b.placeAtSlot(player, target.code);
  else if (target.kind === 'batting') b.addToBatting(player);
  else if (target.kind === 'bench') {
    // 决策（DH / 打线内 / 仅守备投手 / 纯池球员）由规则层统一处理
    b.sendToBench(player.id);
  }
  else if (target.kind === 'pool') {
    // 替补卡片拖回池 = 从替补名单移除；场上球员 / 仅守备投手拖回池 = 直接从阵容移除
    const inBench = b.bench.value.some((p) => String(p.id) === String(player.id));
    const inRows = findRowIndex(b.rows.value, player.id) >= 0;
    const fieldingPitcher =
      b.fieldingPitcherId.value != null && String(b.fieldingPitcherId.value) === String(player.id);
    if (inBench) {
      b.setBench(b.bench.value.filter((p) => String(p.id) !== String(player.id)).map((p) => p.id));
    } else if (inRows || fieldingPitcher) {
      b.sendToPool(player.id);
    }
  }
  else if (target.kind === 'outside') {
    // 松手处不在任何可释放区域（无高亮）= 移出：阵容内球员（含 DH / 仅守备投手）回替补；
    // 池/替补卡片落在空白处 = 取消（无副作用）
    const inLineup =
      findRowIndex(b.rows.value, player.id) >= 0 ||
      (b.fieldingPitcherId.value != null && String(b.fieldingPitcherId.value) === String(player.id));
    if (inLineup) b.sendToBench(player.id);
  }
  showNotice(b);
}

/* ---------------- 点选点放 ---------------- */
function onPick(player) {
  if (wasRecentDrag()) return; // 拖拽结束后浏览器会补发一次 click → 与点选点放互斥（Task 1 spike 实测）
  if (pending.value && String(pending.value.player.id) === String(player.id)) return clearPending();
  pending.value = { player };
}
// 点卡片/卡槽以外区域 = 取消待放置（设计稿 §四.3 修订：池/替补卡、球场卡槽、打线行的点击均已 stop）
function onDocClick() {
  if (!pending.value) return;
  clearPending();
}
// 卡槽单击（球场卡槽 @click.stop 到达）：持牌 → 落位/顶替/对调；无牌且该槽有人 → 「拿起」进入待放置
// （2026-10-12 负责人口径：单击已落位卡片=拿起；原「操作面板」已移除，功能由拖拽与拿起覆盖）
// 拿起取「卡槽视图的 player」而非 slotOfRow：覆盖仅守备投手（无打线行、由 fieldingPitcherId 合成）的情形
function onSlotClick(code) {
  if (pending.value) {
    board.value.placeAtSlot(pending.value.player, code);
    showNotice(board.value);
    clearPending();
    return;
  }
  const occ = fieldSlotViews.value.find((s) => s.code === code)?.player ?? null;
  if (occ) onPick(occ);
}
function clearPending() { pending.value = null; }
function showNotice(b) {
  const msg = b.consumeNotice();
  if (msg) ElMessage.warning(msg);
}

/* ---------------- 名册 / 比赛载入 ---------------- */
// 电子秩序册（Issue #310）：受限赛事选人池=报名名单；未受限回落本队全量在役
const rosterPools = ref({ home: null, away: null });

async function loadRosters() {
  if (!setupForm.value.homeTeamId || !setupForm.value.awayTeamId) return;
  let [homePool, awayPool] = await Promise.all([
    fetchRosterPlayers(eventId.value, setupForm.value.homeTeamId),
    fetchRosterPlayers(eventId.value, setupForm.value.awayTeamId),
  ]);
  if (homePool.failed || awayPool.failed) {
    // 秩序册服务不可用：回落本队全名册保持可用（保存时门①/门②仍兜底），并提示
    ElMessage.warning(lt('liveGame.lineup.rosterFallback'));
    homePool = { restricted: false, players: await fetchPlayersByTeam(setupForm.value.homeTeamId) };
    awayPool = { restricted: false, players: await fetchPlayersByTeam(setupForm.value.awayTeamId) };
  }
  rosterPools.value = { home: homePool, away: awayPool };
  homeBoard.setRoster(homePool.players);
  awayBoard.setRoster(awayPool.players);
  unavailable.value = { home: [], away: [] };
  warnEmptyPool(lt('liveGame.team.home'), homePool);
  warnEmptyPool(lt('liveGame.team.away'), awayPool);
}

// 受限赛事下池空提示（未报名 / 未提交名单）
function warnEmptyPool(label, pool) {
  if (pool?.restricted === true && !(pool.players ?? []).length) {
    ElMessage.warning(lt('liveGame.lineup.poolEmpty', { label }));
  }
}

/** 拉取本场双方球队提交（失败降级为空，不阻断阵容页）。 */
async function loadTeamSubmissions(gameIdValue) {
  const empty = { home: null, away: null };
  if (!gameIdValue) return empty;
  const { data, error } = await teamLineupApi.listSubmissions(gameIdValue);
  if (error || !Array.isArray(data)) {
    if (error) console.warn('[LiveGameLineup] 球队赛前阵容加载失败', error);
    teamSubmissions.value = empty;
    return empty;
  }
  const bySide = { home: null, away: null };
  for (const submission of data) {
    if (submission?.side === 'home' || submission?.side === 'away') {
      bySide[submission.side] = submission;
    }
  }
  teamSubmissions.value = bySide;
  return bySide;
}

/**
 * 每侧选源：快照已有实际阵容 → 用快照；空侧 → 自动用球队提交；
 * 快照有编辑且球队提交比“已载入版本”新 → 仅记录为待载入，不覆盖。
 */
function resolveSideDraft(side, snapshot, submission) {
  const submissionDraft = submission ? parseTeamLineupDraft(submission.lineupJson) : null;
  const hasSnapshotSide = snapshotSideHasData(snapshot, side);
  const hasSubmission = hasTeamLineupData(submissionDraft);
  if (hasSubmission && !hasSnapshotSide) {
    autoLoadedSubmission.value[side] = true;
    loadedSubmissionAt.value[side] = submission.updatedAt ?? null;
    pendingTeamSubmissions.value[side] = null;
    return toBoardDraft(submissionDraft);
  }
  if (hasSubmission && hasSnapshotSide) {
    const loadedAt = snapshot?.teamLineupLoadedAt?.[side] ?? null;
    if (submissionIsNewer(submission.updatedAt, loadedAt)) {
      pendingTeamSubmissions.value[side] = submission;
    } else {
      loadedSubmissionAt.value[side] = loadedAt;
    }
  }
  if (!snapshot && !hasSubmission) return null;
  return {
    rows: snapshot?.[`${side}Lineup`] ?? [],
    bench: snapshot?.[`${side}Bench`] ?? [],
    fieldingPitcherId: snapshot?.[`${side}FieldingPitcherId`] ?? null,
    lastDhAddedFromPoolId: snapshot?.[`${side}LastDhAddedFromPoolId`] ?? null
  };
}

function applySideDraft(side, source, pool) {
  if (!source) return;
  const filtered = filterOutOfRoster(source.rows, source.bench, pool);
  const removedNames = (filtered.removed ?? []).map((x) => x.name || x.id).filter((x) => x != null);
  if (removedNames.length) {
    ElMessage.warning(`已从阵容中移除未报名球员：${removedNames.join('、')}`);
  }
  const target = side === 'home' ? homeBoard : awayBoard;
  target.loadDraft({
    rows: filtered.keptRows,
    bench: filtered.keptBench,
    fieldingPitcherId: pickPoolId(source.fieldingPitcherId, pool),
    lastDhAddedFromPoolId: pickPoolId(source.lastDhAddedFromPoolId, pool)
  });
}

/** 办赛方手动载入球队提交（覆盖该侧当前阵容）。 */
async function loadTeamSubmission(side) {
  const submission = pendingTeamSubmissions.value[side];
  if (!submission) return;
  try {
    await ElMessageBox.confirm(
      '将用球队提交的赛前阵容覆盖当前该队阵容，是否继续？',
      '载入球队赛前阵容'
    );
  } catch {
    return;
  }
  const draft = parseTeamLineupDraft(submission.lineupJson);
  if (!draft || !hasTeamLineupData(draft)) {
    ElMessage.warning('球队提交的阵容数据为空或格式不正确');
    return;
  }
  applySideDraft(side, toBoardDraft(draft), rosterPools.value[side]);
  loadedSubmissionAt.value[side] = submission.updatedAt ?? null;
  pendingTeamSubmissions.value[side] = null;
  autoLoadedSubmission.value[side] = true;
  ElMessage.success('已载入球队赛前阵容');
}

// 旧件 qi()：保存比赛记录时的字段集合（顺序与默认值逐条对齐）
function gamePayload(g) {
  const e = g ?? {};
  return {
    eventId: e.eventId,
    homeTeamId: e.homeTeamId,
    awayTeamId: e.awayTeamId,
    gameTime: e.gameTime,
    gameday: e.gameday,
    gameEndTime: e.gameEndTime ?? undefined,
    gameNumber: e.gameNumber ?? undefined,
    stadiumId: e.stadiumId ?? undefined,
    homeScore: e.homeScore ?? undefined,
    awayScore: e.awayScore ?? undefined,
    homeScoreByInning: e.homeScoreByInning ?? undefined,
    awayScoreByInning: e.awayScoreByInning ?? undefined,
    totalInnings: e.totalInnings ?? undefined,
    homeH: e.homeH ?? undefined,
    awayH: e.awayH ?? undefined,
    homeE: e.homeE ?? undefined,
    awayE: e.awayE ?? undefined,
    spectatorCount: e.spectatorCount ?? undefined,
    umpireHp: e.umpireHp ?? undefined,
    umpire1b: e.umpire1b ?? undefined,
    umpire2b: e.umpire2b ?? undefined,
    umpire3b: e.umpire3b ?? undefined,
    recorders: e.recorders ?? undefined,
    gameTag: e.gameTag ?? undefined,
    remark: e.remark ?? undefined,
    isSpecialResult: e.isSpecialResult ?? false,
    showRemarkInCard: e.showRemarkInCard ?? false,
    includeStatsInRanking: e.includeStatsInRanking ?? true,
  };
}

// 旧件 zs()：比赛时间/日期/场馆 ID 解析
function resolvedGameTime() {
  const first = splitGameTime(gameTime.value ? gameTime.value : toLocalGameTime());
  const resolved = first.gameTime && first.gameday ? first : splitGameTime(toLocalGameTime());
  const stadiumId = stadiums.value.find((s) => s.value === setupForm.value.venue)?.stadiumId
    ?? (game.value && game.value.venue === setupForm.value.venue ? game.value.stadiumId ?? null : null);
  return { gameTime: resolved.gameTime, gameday: resolved.gameday, stadiumId };
}

function draftPayload(gid) {
  const t = resolvedGameTime();
  return buildLineupDraft({
    gameId: gid,
    gameMode: mode.value,
    homeTeamId: setupForm.value.homeTeamId,
    awayTeamId: setupForm.value.awayTeamId,
    venue: setupForm.value.venue,
    gameTime: t.gameTime,
    gameday: t.gameday,
    homeLineup: homeBoard.rows.value,
    awayLineup: awayBoard.rows.value,
    homeBench: homeBoard.bench.value,
    awayBench: awayBoard.bench.value,
    homeFieldingPitcherId: homeBoard.fieldingPitcherId.value,
    awayFieldingPitcherId: awayBoard.fieldingPitcherId.value,
    homeLastDhAddedFromPoolId: homeBoard.lastDhAddedFromPoolId.value,
    awayLastDhAddedFromPoolId: awayBoard.lastDhAddedFromPoolId.value,
    homeUnavailablePlayerIds: unavailable.value.home,
    awayUnavailablePlayerIds: unavailable.value.away,
    teamLineupLoadedAt: loadedSubmissionAt.value
  });
}

// 旧件 Es()：载入比赛与门控
function hasRecordedGameStat(row) {
  return [
    'pa', 'ab', 'r', 'h', 'e', 'bbHp', 'sb', 'so', 'soSwing', 'soLooking', 'rbi',
    'doubles', 'triples', 'hr', 'insideParkHr', 'gdp', 'sh', 'sf', 'bb', 'ibb', 'hbp', 'io', 'cs',
    'ip', 'pitchH', 'pitchDoubles', 'pitchTriples',
    'pitchBbHp', 'pitchSo', 'pitchHr', 'pitchInsideParkHr', 'pitchSh', 'pitchSf', 'pitchPa',
    'pitchBf', 'pitchAb', 'np', 'pitchBb', 'pitchIbb', 'pitchHbp', 'pitchIo', 'pickoffAttempts', 'wp', 'bk',
    'go', 'fo', 'tc', 'po', 'a', 'dp', 'pb', 'catcherSb', 'catcherCs'
  ].some((key) => Number(row?.[key] ?? 0) > 0);
}

async function loadGame(id) {
  try {
    const e = await gameApi.get(id);
    if (e == null || e.id == null) {
      ElMessage.warning(lt('liveGame.lineup.gameMissing'));
      await router.replace({ name: 'AdminGames', params: { eventId: String(eventId.value) } });
      return;
    }
    gameStatus.value = e.status ?? '';
    if (e.status === 'final') {
      ElMessage.warning(lt('liveGame.lineup.gameFinal'));
      await router.replace({ name: 'AdminGames', params: { eventId: String(eventId.value) } });
      return;
    }
    if (e.status === 'live') {
      const r = await gameStatsApi.listByGame(id).catch(() => null);
      if ((r?.list ?? []).some(hasRecordedGameStat)) {
        ElMessage.warning(lt('liveGame.lineup.gameLive'));
        await router.replace({ name: 'AdminGameLiveResume', params: { eventId: String(eventId.value), gameId: String(id) } });
        return;
      }
    }
    const n = parseLineupDraft(await gameApi.getLiveSnapshot(id).catch(() => ''));
    const t = resolveLineupResumeInit(e, n);
    game.value = e;
    currentGameId.value = id;
    teamSubmissions.value = { home: null, away: null };
    pendingTeamSubmissions.value = { home: null, away: null };
    loadedSubmissionAt.value = { home: null, away: null };
    autoLoadedSubmission.value = { home: false, away: false };
    setupForm.value.homeTeamId = t.homeTeamId ?? undefined;
    setupForm.value.awayTeamId = t.awayTeamId ?? undefined;
    setupForm.value.venue = t.venue ?? '';
    if (t.gameMode) mode.value = t.gameMode;
    if (t.gameTime) gameTime.value = splitGameTime(t.gameTime).gameTime;
    if (teamsReady.value) {
      await loadRosters();
      const submissions = await loadTeamSubmissions(id);
      const homeSource = resolveSideDraft('home', n, submissions.home);
      const awaySource = resolveSideDraft('away', n, submissions.away);
      applySideDraft('home', homeSource, rosterPools.value.home);
      applySideDraft('away', awaySource, rosterPools.value.away);
      if (n) {
        // 电子秩序册（Issue #310）：载入存量草稿时剔除名单外球员并提示
        const homeFiltered = filterOutOfRoster(n.homeLineup, n.homeBench, rosterPools.value.home);
        const awayFiltered = filterOutOfRoster(n.awayLineup, n.awayBench, rosterPools.value.away);
        const removedNames = [...homeFiltered.removed, ...awayFiltered.removed]
          .map((x) => x.name || x.id)
          .filter((x) => x != null);
        if (removedNames.length) {
          ElMessage.warning(lt('liveGame.lineup.removedUnregistered', { names: removedNames.join(isEnglish.value ? ', ' : '、') }));
        }
        homeBoard.loadDraft({
          rows: homeFiltered.keptRows,
          bench: homeFiltered.keptBench,
          fieldingPitcherId: pickPoolId(n.homeFieldingPitcherId, rosterPools.value.home),
          lastDhAddedFromPoolId: pickPoolId(n.homeLastDhAddedFromPoolId, rosterPools.value.home),
        });
        awayBoard.loadDraft({
          rows: awayFiltered.keptRows,
          bench: awayFiltered.keptBench,
          fieldingPitcherId: pickPoolId(n.awayFieldingPitcherId, rosterPools.value.away),
          lastDhAddedFromPoolId: pickPoolId(n.awayLastDhAddedFromPoolId, rosterPools.value.away),
        });
        unavailable.value.home = Array.isArray(n.homeUnavailablePlayerIds) ? n.homeUnavailablePlayerIds : [];
        unavailable.value.away = Array.isArray(n.awayUnavailablePlayerIds) ? n.awayUnavailablePlayerIds : [];
      }
    }
  } catch (err) {
    ElMessage.error(err?.message ?? lt('liveGame.lineup.loadLineupFailed'));
  }
}

// 旧件 Ns()：保存 / 保存并退出
async function save(exit) {
  if (setupForm.value.homeTeamId == null || setupForm.value.awayTeamId == null) {
    ElMessage.warning(lt('liveGame.lineup.selectTeams'));
    return;
  }
  if (setupForm.value.homeTeamId === setupForm.value.awayTeamId) {
    ElMessage.warning(lt('liveGame.lineup.sameTeams'));
    return;
  }
  saving.value = true;
  try {
    const cu = resolvedGameTime();
    let id = currentGameId.value;
    if (id == null) {
      const res = await gameApi.create({
        eventId: eventId.value,
        homeTeamId: setupForm.value.homeTeamId,
        awayTeamId: setupForm.value.awayTeamId,
        venue: setupForm.value.venue || undefined,
        stadiumId: cu.stadiumId ?? undefined,
        gameMode: mode.value,
        gameday: cu.gameday,
        gameTime: cu.gameTime,
        status: 'scheduled',
      });
      id = res?.data?.id ?? null;
      if (id == null) {
        ElMessage.error(res?.msg || lt('liveGame.lineup.saveFailed'));
        return;
      }
      currentGameId.value = id;
      game.value = { id, eventId: eventId.value, venue: setupForm.value.venue, stadiumId: cu.stadiumId ?? undefined };
    } else {
      await gameApi.saveResult(id, {
        game: {
          ...gamePayload(game.value),
          eventId: eventId.value,
          homeTeamId: setupForm.value.homeTeamId,
          awayTeamId: setupForm.value.awayTeamId,
          venue: setupForm.value.venue || undefined,
          stadiumId: cu.stadiumId ?? undefined,
          gameMode: mode.value,
          gameday: cu.gameday,
          gameTime: cu.gameTime,
          status: 'scheduled',
        },
      });
    }
    const payload = draftPayload(id);
    await gameApi.saveLineup(id, JSON.stringify(payload));
    ElMessage.success(lt('liveGame.lineup.savedContinue'));
    if (exit) {
      tabs.removeTab(route.path);
      await router.replace({ name: 'AdminGames', params: { eventId: String(eventId.value) } });
    } else if (route.name !== 'AdminGameLiveLineupGame' || String(route.params.gameId) !== String(id)) {
      await router.replace({ name: 'AdminGameLiveLineupGame', params: { eventId: String(eventId.value), gameId: String(id) } });
    }
  } catch (err) {
    ElMessage.error(err?.message ?? lt('liveGame.lineup.saveFailed'));
  } finally {
    saving.value = false;
  }
}

// 旧件 rl()：开始录入
async function startEntry() {
  if (!canStartEntry.value) return;
  saving.value = true;
  try {
    const cu = resolvedGameTime();
    let id = currentGameId.value;
    if (id == null) {
      const res = await gameApi.create({
        eventId: eventId.value,
        homeTeamId: setupForm.value.homeTeamId,
        awayTeamId: setupForm.value.awayTeamId,
        venue: setupForm.value.venue || undefined,
        stadiumId: cu.stadiumId ?? undefined,
        status: 'live',
        gameMode: mode.value,
        gameday: cu.gameday,
        gameTime: cu.gameTime,
      });
      id = res?.data?.id ?? null;
      if (!id) {
        ElMessage.error(res?.msg || lt('liveGame.lineup.createGameFailed'));
        return;
      }
      currentGameId.value = id;
    } else {
      await gameApi.saveResult(id, {
        game: {
          ...gamePayload(game.value),
          eventId: eventId.value,
          homeTeamId: setupForm.value.homeTeamId,
          awayTeamId: setupForm.value.awayTeamId,
          venue: setupForm.value.venue || undefined,
          stadiumId: cu.stadiumId ?? undefined,
          gameMode: mode.value,
          gameday: cu.gameday,
          gameTime: cu.gameTime,
          status: 'live',
        },
      });
    }
    const payload = {
      v: 1,
      savedAt: Date.now(),
      gameId: id,
      gameMode: mode.value,
      gameStarted: true,
      setupForm: {
        homeTeamId: setupForm.value.homeTeamId,
        awayTeamId: setupForm.value.awayTeamId,
        venue: setupForm.value.venue,
        gameTime: cu.gameTime,
        gameday: cu.gameday,
      },
      homeLineup: buildStartingLineupRows(homeBoard.rows.value),
      awayLineup: buildStartingLineupRows(awayBoard.rows.value),
      homeBench: buildStartingBenchRows(homeBoard.bench.value, homeBoard.fieldingPitcherId.value),
      awayBench: buildStartingBenchRows(awayBoard.bench.value, awayBoard.fieldingPitcherId.value),
      homeFieldingPitcherRow: buildStartingPitcherRow(
        homeBoard.rows.value, homeBoard.bench.value, homeBoard.roster.value,
        homeBoard.fieldingPitcherId.value, setupForm.value.homeTeamId
      ),
      awayFieldingPitcherRow: buildStartingPitcherRow(
        awayBoard.rows.value, awayBoard.bench.value, awayBoard.roster.value,
        awayBoard.fieldingPitcherId.value, setupForm.value.awayTeamId
      ),
      awayFieldingPitcherId: awayBoard.fieldingPitcherId.value,
      homeFieldingPitcherId: homeBoard.fieldingPitcherId.value,
      awayLastDhAddedFromPoolId: awayBoard.lastDhAddedFromPoolId.value,
      homeLastDhAddedFromPoolId: homeBoard.lastDhAddedFromPoolId.value,
      awayUnavailablePlayerIds: unavailable.value.away,
      homeUnavailablePlayerIds: unavailable.value.home,
      gameState: {
        inning: 1,
        isTop: true,
        outs: 0,
        balls: mode.value === 'SOFTBALL' ? 1 : 0,
        strikes: mode.value === 'SOFTBALL' ? 1 : 0,
        runsAway: 0,
        runsHome: 0,
        runners: [null, null, null, null],
      },
      teamsData: {
        home: { score: 0, innings: Array(7).fill(0) },
        away: { score: 0, innings: Array(7).fill(0) },
      },
    };
    try {
      await gameApi.saveLineup(id, JSON.stringify(payload));
    } catch (error) {
      if (isBusinessError(error)) {
        // 业务校验失败（如秩序册名单外球员 400）：中止进入录入，先修正阵容（不写 bootstrap）
        ElMessage.error(error.message ?? lt('liveGame.lineup.lineupInvalid'));
        return;
      }
      console.warn('[LiveGameLineup] initial snapshot save failed', error);
      ElMessage.warning(lt('liveGame.lineup.initialSyncFailed'));
    }
    // 保存成功或网络降级均写入录入引导（业务校验失败路径已在上面 return，不写）
    writeEntryBootstrap(eventId.value, id, payload);
    ElMessage.success(lt('liveGame.lineup.savedEntering'));
    await router.replace({ name: 'AdminGameLiveResume', params: { eventId: String(eventId.value), gameId: String(id) } });
  } catch (err) {
    ElMessage.error(err?.message ?? lt('liveGame.lineup.saveLineupFailed'));
  } finally {
    saving.value = false;
  }
}

/* ---------------- 阵容模板 ---------------- */
const LAST_GAME_PAGE_SIZE = 100;
const LAST_GAME_MAX_PAGES = 5;

async function openTemplates(team) {
  const teamId = team === 'away' ? setupForm.value.awayTeamId : setupForm.value.homeTeamId;
  if (!teamId) {
    ElMessage.warning(lt('liveGame.lineup.selectTeams'));
    return;
  }
  const dlg = templateDialog.value;
  const seq = ++templateOpenSeq;
  lastGameLoadSeq += 1; // 作废此前进行中的上一场加载
  dlg.team = team;
  dlg.selected = null;
  dlg.list = [];
  dlg.lastGame = freshLastGame();
  let list = [];
  let listFailed = false;
  try {
    const result = await lineupTemplateApi.list(teamId);
    if (Array.isArray(result)) list = result;
    else listFailed = true; // getData 失败时返回 null（内部已提示），按失败停留队伍模板
  } catch (err) {
    ElMessage.error(err?.message ?? lt('liveGame.lineup.templateListFailed'));
    listFailed = true;
  }
  if (seq !== templateOpenSeq) return;
  dlg.list = list;
  // 列表请求失败时停留队伍模板；仅成功且为空列表才默认切到上一场比赛并加载
  dlg.source = !listFailed && !list.length ? 'lastGame' : 'team';
  dlg.visible = true;
  if (dlg.source === 'lastGame') await loadLastGameTemplate(team);
}

function onTemplateSourceChange(source) {
  const dlg = templateDialog.value;
  if (source === 'lastGame') {
    dlg.source = 'lastGame';
    if (!dlg.lastGame.loading && (!dlg.lastGame.loaded || dlg.lastGame.failed)) {
      loadLastGameTemplate(dlg.team);
    }
    return;
  }
  dlg.source = 'team';
  lastGameLoadSeq += 1; // 切回队伍模板：作废进行中的上一场加载
  dlg.lastGame = freshLastGame();
}

async function loadLastGameTemplate(team) {
  const dlg = templateDialog.value;
  const teamId = team === 'away' ? setupForm.value.awayTeamId : setupForm.value.homeTeamId;
  if (!teamId) {
    dlg.lastGame = { ...freshLastGame(), loaded: true };
    return;
  }
  const seq = ++lastGameLoadSeq;
  dlg.lastGame = { ...freshLastGame(), loading: true };
  const isStale = () => seq !== lastGameLoadSeq
    || templateDialog.value !== dlg
    || !dlg.visible
    || dlg.team !== team
    || dlg.source !== 'lastGame';
  const excludeGameId = gameId.value ?? currentGameId.value;
  let accumulated = [];
  let candidates = [];
  let firstPageFailed = false;
  // 分页收集已完赛场次：后端返回全部状态且按 gameTime 倒序，未来 scheduled 场次可能挤占首页
  for (let page = 1; page <= LAST_GAME_MAX_PAGES; page += 1) {
    let res;
    try {
      res = await gameApi.myTeamOfficialGames(teamId, { page, size: LAST_GAME_PAGE_SIZE });
    } catch {
      if (page === 1) firstPageFailed = true;
      break;
    }
    if (isStale()) return;
    if (!res || res.error || !Array.isArray(res.list)) {
      if (page === 1) firstPageFailed = true;
      break;
    }
    accumulated = accumulated.concat(res.list);
    candidates = pickFinalGamesForTeam(accumulated, { excludeGameId, limit: 5 });
    const reachedTotal = typeof res.total === 'number' && accumulated.length >= res.total;
    if (candidates.length >= 5 || res.list.length < LAST_GAME_PAGE_SIZE || reachedTotal) break;
  }
  if (isStale()) return;
  if (firstPageFailed) {
    dlg.lastGame = { ...freshLastGame(), loaded: true, failed: true };
    return;
  }
  for (const g of candidates) {
    let template = null;
    try {
      const raw = await gameApi.getLiveSnapshot(g.id);
      template = templateFromLastGameSnapshot(raw, { teamId });
    } catch {
      template = null; // 单场快照读取失败：跳过继续向前找
    }
    if (isStale()) return;
    if (template) {
      dlg.lastGame = { loading: false, loaded: true, template, game: g, failed: false };
      return;
    }
  }
  dlg.lastGame = { loading: false, loaded: true, template: null, game: null, failed: false };
}

async function applyTemplate() {
  const dlg = templateDialog.value;
  const team = dlg.team;
  const teamId = team === 'away' ? setupForm.value.awayTeamId : setupForm.value.homeTeamId;
  if (!teamId) return;
  try {
    let t = null;
    if (dlg.source === 'lastGame') {
      t = dlg.lastGame.template;
      if (!t?.slots?.length) {
        ElMessage.warning(lt('liveGame.lineup.templateEmpty'));
        return;
      }
    } else {
      const id = dlg.selected;
      if (id == null) return;
      t = await lineupTemplateApi.get(teamId, id);
      if (!t?.slots?.length) {
        ElMessage.warning(lt('liveGame.lineup.templateEmpty'));
        return;
      }
    }
    await ElMessageBox.confirm(lt('liveGame.lineup.templateConfirm'), lt('liveGame.lineup.templateConfirmTitle'));
    // 电子秩序册（Issue #310）：受限赛事下过滤模板中的名单外球员（槽位置空待选、替补/投手剔除）
    const filtered = filterTemplateByPool(t, rosterPools.value[team]);
    if (filtered.removedCount > 0) {
      ElMessage.warning(lt('liveGame.lineup.templateRemoved', { count: filtered.removedCount }));
    }
    boardOf(team).applyTemplate({
      slots: filtered.slots,
      benchPlayerIds: filtered.benchPlayerIds,
      pitcherId: filtered.pitcherId,
    });
    dlg.visible = false;
  } catch (err) {
    if (err === 'cancel' || err === 'close') return; // 用户取消二次确认
    ElMessage.error(err?.message ?? lt('liveGame.lineup.templateLoadFailed'));
  }
}

/* ---------------- notice 联动（两个 board 都要监听） ---------------- */
watch(() => awayBoard.notice.value, (msg) => { if (msg) ElMessage.warning(awayBoard.consumeNotice()); });
watch(() => homeBoard.notice.value, (msg) => { if (msg) ElMessage.warning(homeBoard.consumeNotice()); });

// 排赛候选兜底（Issue #318）：既有主客队不在候选（未报名/未锁定）时仅作展示兜底，保存/录入仍走后端门槛
async function ensureSetupTeamOptions() {
  for (const id of [setupForm.value.homeTeamId, setupForm.value.awayTeamId]) {
    if (id == null || teams.value.some((t) => t.id === id)) continue;
    // 名称取不到时不阻断加载，退回展示 ID；走 fetchResult 免弹全局错误提示（受限角色可能无权读该队）
    let name = '';
    try {
      name = (await fetchResult(`/api/team/${id}`))?.data?.name ?? '';
    } catch { /* 网络异常同样退回 ID 展示 */ }
    teams.value = [...teams.value, { id, name: name ? `${name}${lt('liveGame.lineup.historySuffix')}` : String(id) }];
  }
}

/* ---------------- 生命周期 ---------------- */
onMounted(async () => {
  try {
    const e = await eventApi.get(eventId.value);
    eventName.value = e?.name ?? '';
    mode.value = e?.gameMode ?? 'BASEBALL';
    // 联赛级特殊规则：缺字段/加载失败保持 false（fail-closed），仅显式 true 才开启
    extraBatter.value = e?.specialRules?.extraBatter === true;
    ohtaniRule.value = e?.specialRules?.ohtaniRule === true;
    const [teamList, stadiumList] = await Promise.all([
      eventRegistrationApi.gameTeamOptions(eventId.value),
      fetchAllStadiums().catch(() => []),
    ]);
    teams.value = teamList ?? [];
    stadiums.value = (stadiumList ?? []).map((c) => ({ value: c.name, label: c.name, stadiumId: c.id }));
    gameTime.value = toLocalGameTime();
    if (gameId.value != null) {
      await loadGame(gameId.value);
    } else {
      const q = route.query;
      if (q.homeTeamId) setupForm.value.homeTeamId = Number(q.homeTeamId);
      if (q.awayTeamId) setupForm.value.awayTeamId = Number(q.awayTeamId);
      if (q.venue) setupForm.value.venue = String(q.venue);
      if (teamsReady.value) await loadRosters();
    }
    await ensureSetupTeamOptions();
  } catch (err) {
    ElMessage.error(err?.message ?? lt('liveGame.lineup.loadFailed'));
  } finally {
    loading.value = false;
  }
  await nextTick();
  // F18：选择器委托绑定一次即可（interactjs 按选择器委托监听，覆盖后续动态渲染的卡片）；
  // 打线行亦可拖起（拖到卡槽=落位、拖离所有区域=移出打线）；桌面整卡拖动 = 按插入位重排棒次（#340），
  // 行内把手（移动端）由 sortablejs 接管（ignoreFrom）
  bind(['.lineup-card', '.lineup-batting__row'], getLayout);
  document.addEventListener('click', onDocClick);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  unbind();
});
</script>

<style scoped>
.team-submission-banner {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0 4px;
  padding: 8px 12px;
  border: 1px solid #d9e8ff;
  border-radius: 8px;
  background: #f4f8ff;
  color: #4a5b6f;
  font-size: 13px;
}

.ohtani-rule-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0 4px;
}
.ohtani-rule-bar__hint {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.45;
}
.template-source {
  margin-bottom: 12px;
}
.template-source__label {
  margin-bottom: 6px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.template-source__hint {
  margin-top: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.45;
}
.template-last-game {
  min-height: 40px;
}
</style>
