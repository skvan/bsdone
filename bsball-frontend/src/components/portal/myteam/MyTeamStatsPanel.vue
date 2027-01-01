<template>
  <div v-loading="loading" class="stats-panel">
    <!-- 任务 #70（数据边界二期）：私人纪录分区——球队私有赛事的比赛，独立于正式数据区块（任务 #806：仅私人口径视图显示） -->
    <section v-if="viewMode === 'private' && showGames" class="pg-section" data-testid="my-team-private-games">
      <div class="pg-section__head">
        <div class="pg-section__intro">
          <h3 class="pg-section__title">{{ t('portal.myTeam.privateGames.title') }}</h3>
          <p class="pg-section__desc">{{ t('portal.myTeam.privateGames.desc') }}</p>
        </div>
        <el-button
          v-if="canQuickRecord"
          type="primary"
          plain
          data-testid="pg-create-btn"
          @click="openCreateDialog"
        >
          <el-icon class="btn-icon"><Plus /></el-icon>
          {{ t('portal.myTeam.privateGames.create') }}
        </el-button>
      </div>
      <div v-if="pgError" class="pg-section__empty">{{ pgError }}</div>
      <div v-else-if="!pgGames.length" class="pg-section__empty">{{ t('portal.myTeam.privateGames.empty') }}</div>
      <ul v-else class="pg-list">
        <li v-for="g in pgGames" :key="g.id" class="pg-list__item" data-testid="pg-item">
          <span class="pg-list__time">{{ formatPgTime(g) }}</span>
          <el-tag v-if="showTeamTag" size="small" effect="plain" class="pg-list__team" data-testid="pg-team-tag">{{ team.name }}</el-tag>
          <span class="pg-list__vs">{{ t('portal.myTeam.privateGames.vs') }} {{ opponentName(g) }}</span>
          <el-tag :type="pgTagType(g.status)" size="small" class="pg-list__status">{{ pgStatusLabel(g.status) }}</el-tag>
          <span class="pg-list__score">{{ pgScore(g) }}</span>
          <span class="pg-list__actions">
            <el-button
              v-if="canContinueRecord(g)"
              size="small"
              type="primary"
              plain
              data-testid="pg-continue"
              @click="goQuickRecord(g)"
            >
              {{ t('portal.myTeam.privateGames.continueRecord') }}
            </el-button>
            <el-button
              v-else-if="g.status === 'final'"
              size="small"
              plain
              data-testid="pg-view-sheet"
              @click="goRecordSheet(g)"
            >
              {{ t('portal.myTeam.privateGames.viewRecordSheet') }}
            </el-button>
            <el-button
              v-if="canQuickRecord && isOwnedPrivateGame(g)"
              size="small"
              plain
              type="danger"
              :loading="pgDeletingId === g.id"
              data-testid="pg-delete"
              @click="deletePrivateGame(g)"
            >
              {{ t('portal.myTeam.privateGames.delete') }}
            </el-button>
          </span>
        </li>
      </ul>
    </section>

    <!-- 任务 #806：联盟口径视图——战绩卡（/stats/standings 本队行，口径=standings 现状）＋逐场比赛列表 -->
    <template v-if="viewMode === 'official' && !privateOnly">
      <section class="standing-card" data-testid="my-team-standing">
        <h3 class="standing-card__title">
          {{ t('portal.myTeam.standing.title') }}
          <span class="pg-official-badge" data-testid="pg-official-badge">{{ t('portal.myTeam.quickRecord.officialBadge') }}</span>
        </h3>
        <div v-if="standingRow" class="standing-card__grid">
          <div class="standing-card__cell">
            <span class="standing-card__num">{{ standingRow.win ?? 0 }}</span>
            <span class="standing-card__label">{{ t('stats.col.win') }}</span>
          </div>
          <div class="standing-card__cell">
            <span class="standing-card__num">{{ standingRow.draw ?? 0 }}</span>
            <span class="standing-card__label">{{ t('stats.col.draw') }}</span>
          </div>
          <div class="standing-card__cell">
            <span class="standing-card__num">{{ standingRow.loss ?? 0 }}</span>
            <span class="standing-card__label">{{ t('stats.col.loss') }}</span>
          </div>
          <div class="standing-card__cell">
            <!-- 评审 M1：winPct 为 0-1 double，照门户积分榜 formatPct 口径（.667）；缺失显 — -->
            <span class="standing-card__num">{{ standingRow.winPct == null ? '—' : formatPct(standingRow.winPct) }}</span>
            <span class="standing-card__label">{{ t('stats.col.winRate') }}</span>
          </div>
          <div class="standing-card__cell standing-card__cell--recent">
            <span class="standing-card__num standing-card__num--recent">{{ recentRecord }}</span>
            <span class="standing-card__label">{{ t('stats.col.recentRecord') }}</span>
          </div>
        </div>
        <div v-else class="standing-card__empty">{{ standingError || t('portal.myTeam.standing.empty') }}</div>
      </section>

      <section class="og-section" data-testid="my-team-official-games">
        <h3 class="og-section__title">
          {{ t('portal.myTeam.officialGames.title') }}
          <span class="pg-official-badge" data-testid="pg-official-games-badge">{{ t('portal.myTeam.quickRecord.officialBadge') }}</span>
        </h3>
        <div v-if="ogError" class="og-section__empty">{{ ogError }}</div>
        <div v-else-if="!ogGames.length" class="og-section__empty">{{ t('portal.myTeam.officialGames.empty') }}</div>
        <ul v-else class="og-list">
          <li v-for="g in ogGames" :key="g.id" class="og-list__item" data-testid="og-item">
            <span class="og-list__time">{{ formatPgTime(g) }}</span>
            <span class="og-list__event">{{ g.eventName || '—' }}</span>
            <span class="og-list__vs">
              <el-tag size="small" class="og-list__side" :type="g.isHome ? 'success' : 'info'">
                {{ g.isHome ? t('portal.myTeam.officialGames.isHome') : t('portal.myTeam.officialGames.isAway') }}
              </el-tag>
              {{ t('portal.myTeam.privateGames.vs') }} {{ g.opponentName || '—' }}
            </span>
            <el-tag
              v-if="ogResultKind(g)"
              :type="ogResultTagType(g)"
              size="small"
              class="og-list__result"
              data-testid="og-result"
            >
              {{ ogResultLabel(g) }}
            </el-tag>
            <el-tag :type="pgTagType(g.status)" size="small" class="og-list__status">{{ pgStatusLabel(g.status) }}</el-tag>
            <span class="og-list__score">{{ pgScore(g) }}</span>
            <span class="og-list__actions">
              <el-button
                v-if="g.status === 'final'"
                size="small"
                plain
                data-testid="og-view-sheet"
                @click="goRecordSheet(g)"
              >
                {{ t('portal.myTeam.privateGames.viewRecordSheet') }}
              </el-button>
            </span>
          </li>
        </ul>
        <div v-if="ogTotal > ogSize" class="stats-pagination">
          <AdminPagination
            v-model:currentPage="ogPage"
            v-model:pageSize="ogSize"
            :total="ogTotal"
            :page-sizes="[10, 20, 50]"
            @change="loadOfficialGames"
          />
        </div>
      </section>
    </template>

    <!-- #770：快速记录独立页按 showStats 拆分数据区（仅统计面板渲染数据区） -->
    <template v-if="showStats">
    <!-- #770：可选插槽（快速记录页在数据区前插入自己的分区标题；MY TEAM 主页未传则无影响） -->
    <slot name="stats-head" />
    <!-- 评审 M2：数据区标题随视图口径分流（联盟=officialSection / 私人=privateSection）；scopeNote 仍三态 -->
    <h3 class="pg-official-title">
      {{ t(viewMode === 'official' ? 'portal.myTeam.stats.officialSection' : 'portal.myTeam.stats.privateSection') }}
      <span v-if="viewMode === 'official' && !privateOnly" class="pg-official-badge" data-testid="pg-stats-official-badge">{{ t('portal.myTeam.quickRecord.officialBadge') }}</span>
    </h3>
    <div class="stats-filters">
      <el-select
        v-model="selectedEvents"
        multiple
        collapse-tags
        collapse-tags-tooltip
        clearable
        filterable
        :placeholder="t('portal.myTeam.stats.eventsPlaceholder')"
        class="stats-filter stats-filter--events"
        @change="onFilterChange"
      >
        <el-option
          v-for="ev in eventOptions"
          :key="ev.eventId"
          :label="ev.season ? `${ev.eventName}（${ev.season}）` : ev.eventName"
          :value="ev.eventId"
        />
      </el-select>
      <el-select
        v-model="selectedYears"
        multiple
        collapse-tags
        clearable
        :placeholder="t('portal.myTeam.stats.yearsPlaceholder')"
        class="stats-filter stats-filter--years"
        @change="onFilterChange"
      >
        <el-option v-for="y in yearOptions" :key="y" :label="String(y)" :value="y" />
      </el-select>
      <el-select v-model="gameMode" class="stats-filter stats-filter--mode" @change="onFilterChange">
        <el-option :label="t('portal.myTeam.stats.modeAll')" value="" />
        <el-option :label="t('portal.myTeam.stats.modeBaseball')" value="BASEBALL" />
        <el-option :label="t('portal.myTeam.stats.modeSoftball')" value="SOFTBALL" />
      </el-select>
      <span class="stats-filters__spacer"></span>
      <el-button plain @click="openSettings">
        <el-icon class="btn-icon"><Setting /></el-icon>
        {{ t('portal.myTeam.stats.fieldSettings') }}
      </el-button>
    </div>

    <el-tabs v-model="tab" class="stats-tabs" @tab-change="onTabChange">
      <el-tab-pane :label="t('portal.myTeam.stats.batting')" name="batting" />
      <el-tab-pane :label="t('portal.myTeam.stats.pitching')" name="pitching" />
      <el-tab-pane :label="t('stats.fielding')" name="fielding" />
    </el-tabs>

    <p class="stats-hint">
      {{ t('portal.myTeam.stats.hint', { n: total }) }}
      <span class="stats-hint__note">{{ t('portal.myTeam.stats.noRecordNote') }}</span>
      <!-- 任务 #67：来源标签（后端 meta.statsScope：all=管理上下文看全部；official=仅正式赛事） -->
      <span v-if="scopeNote" class="stats-hint__scope">{{ scopeNote }}</span>
    </p>

    <div v-if="error" class="stats-error">
      <el-empty :description="error">
        <el-button type="primary" @click="load">{{ t('common.retry') }}</el-button>
      </el-empty>
    </div>
    <PortalLeadersTable
      v-else
      :rows="displayRows"
      :row-key="rowKey"
      :is-mobile="isMobile"
      :empty-text="t('portal.myTeam.stats.empty')"
      :default-sort="tableDefaultSort"
      :index-offset="(page - 1) * pageSize"
      :show-team-column="false"
      :metric-cols="metricCols"
      :metric-key-prefix="`${tab}-`"
      :is-stats-rate-col="rawRateCol"
      :format-stats-rate="rawRateValue"
      :format-position-display="formatPositionDisplay"
      :player-link="playerLink"
      :team-link="teamLink"
      @sort-change="onSortChange"
      @row-click="onRowClick"
    />

    <div class="stats-pagination">
      <AdminPagination
        v-model:currentPage="page"
        v-model:pageSize="pageSize"
        :total="total"
        :page-sizes="[10, 20, 30, 50, 100]"
        @change="load"
      />
    </div>
    </template>

    <!-- 数据项调整（复用管理端抽屉；任务 #806 起端点含守备输出，守备 tab 正常展示） -->
    <GameDetailFieldSettingsDrawer
      v-model="settingsVisible"
      :batter-items="batterItems"
      :pitcher-items="pitcherItems"
      :default-batter-items="defaultBatterItems"
      :default-pitcher-items="defaultPitcherItems"
      :fielding-items="fieldingItems"
      :default-fielding-items="defaultFieldingItems"
      :decimal-places="numericSettings.decimalPlaces"
      :default-decimal-places="2"
      :rate-display-style="numericSettings.rateDisplayStyle"
      :default-rate-display-style="'leadingZero'"
      :show-trailing-zeros="numericSettings.showTrailingZeros"
      :default-show-trailing-zeros="true"
      :is-small-screen="isMobile"
      @save="onSettingsSave"
    />

    <!-- 任务 #70：新建私人比赛对话框（对手必选；时间/场地可选；gameday 由后端派生） -->
    <el-dialog
      v-model="pgDialogVisible"
      :title="t('portal.myTeam.privateGames.dialogTitle')"
      width="420px"
      :close-on-click-modal="false"
    >
      <el-form label-width="86px" @submit.prevent>
        <el-form-item :label="t('portal.myTeam.privateGames.opponentLabel')" required>
          <div style="display: flex; gap: 8px; width: 100%;">
            <el-select
              v-model="pgForm.awayTeamId"
              filterable
              :placeholder="t('portal.myTeam.privateGames.opponentPlaceholder')"
              style="flex: 1; min-width: 0;"
              data-testid="pg-opponent-select"
            >
              <el-option v-for="o in pgOpponentChoices" :key="o.id" :label="o.name" :value="o.id" />
            </el-select>
            <el-button plain data-testid="pg-quick-team-create" @click="createQuickTeam">
              {{ t('portal.myTeam.privateGames.newQuickTeam') }}
            </el-button>
          </div>
        </el-form-item>
        <el-form-item :label="t('portal.myTeam.privateGames.battingOrderLabel')">
          <el-radio-group v-model="pgForm.battingFirst" data-testid="pg-batting-order">
            <el-radio :value="false" data-testid="pg-batting-second">
              {{ t('portal.myTeam.privateGames.battingSecond') }}
            </el-radio>
            <el-radio :value="true" data-testid="pg-batting-first">
              {{ t('portal.myTeam.privateGames.battingFirst') }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="t('portal.myTeam.privateGames.timeLabel')">
          <el-date-picker
            v-model="pgForm.gameTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            :placeholder="t('portal.myTeam.privateGames.timePlaceholder')"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="t('portal.myTeam.privateGames.venueLabel')">
          <el-input
            v-model="pgForm.venue"
            :placeholder="t('portal.myTeam.privateGames.venuePlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pgDialogVisible = false">{{ t('portal.myTeam.privateGames.cancel') }}</el-button>
        <el-button
          type="primary"
          :loading="pgSubmitting"
          data-testid="pg-submit"
          @click="submitPrivateGame"
        >
          {{ t('portal.myTeam.privateGames.submit') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
// MyTeamStatsPanel —— MY TEAM 球员数据（任务 #39）
// 数据唯一来源：GET /team/{teamId}/player-stats（manage 域，LEFT JOIN 名册：
// total 恒为当前名册数，含无出赛纪录者）。
// e2e 契约（任务 #40 定案）：率值字串原样呈现（avg '0.333'、ip '12.1'、era '2.45'），
// 不重新格式化/转数字——故不走 formatStatsRate/ip formatter，直接透传后端字串。
// 列宇宙沿用门户全局统计列设置（useStatsTableMeta），叠加本页局部可见性/顺序；
// 数值控制（小数位/率值样式/尾零）保存时写全局 statsDisplayStorage，供门户统计页消费。
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Setting } from '@element-plus/icons-vue';
import { PortalLeadersTable } from '../statsEventCascade.js';
import AdminPagination from '../../admin/AdminPagination.js';
import GameDetailFieldSettingsDrawer from '../../admin/GameDetailFieldSettingsDrawer.js';
import { teamPlayerStats, myTeamRegistrations, gameApi, statsApi, quickTeamApi } from '../../../api/business';
import { useStatsTableMeta, qa, Qa, Za, ci, ol } from '../../../composables/useStatsTableMeta';
import { readLocalJson, writeLocalJson } from '../../../utils/statsDisplayStorage';
import { formatPositionDisplay } from '../../../utils/positionFormat';
import { useTenantRouter } from '../../../composables/useTenantRouter';
import { useAuthStore } from '../../../stores/auth';
import { hasQuickRecordGate } from '../../../utils/quickRecordGate';
import { mergeOpponentChoices } from '../../../utils/myTeamPrivateGames';

const props = defineProps({
  team: { type: Object, required: true },
  // 任务 #806：口径视图（'private'=私人默认 / 'official'=联盟数据），由 PortalMyTeam hero 切换按钮驱动
  viewMode: { type: String, default: 'private' },
  // #770：快速记录独立页复用——最小可选开关（默认值保持 MY TEAM 主页既有行为不变）
  privateOnly: { type: Boolean, default: false },
  showGames: { type: Boolean, default: true },
  showStats: { type: Boolean, default: true },
  showTeamTag: { type: Boolean, default: false }
});
const emit = defineEmits(['open-detail']);

const { t, te } = useI18n();
const { portalPath, adminPath } = useTenantRouter();
const router = useRouter();
const auth = useAuthStore();
const meta = useStatsTableMeta();

// 率值/局数原样透传（e2e 契约）：不做率值列判定、不重格式化
function rawRateCol() {
  return false;
}
function rawRateValue(value) {
  return value;
}

const LOCAL_SETTINGS_KEY = 'bsball.portal.myTeam.fieldVisibility';

const tab = ref('batting');
const selectedEvents = ref([]);
const selectedYears = ref([]);
const gameMode = ref('');
const page = ref(1);
const pageSize = ref(20);
const sortProp = ref('battingGp');
const sortOrder = ref('desc');
const rows = ref([]);
const total = ref(0);
const loading = ref(false);
const error = ref(null);
const statsScope = ref(null);
const registrations = ref([]);
// 任务 #806：联盟口径——战绩卡（standings 本队行）＋逐场比赛列表
const standingRow = ref(null);
const standingError = ref(null);
const ogGames = ref([]);
const ogTotal = ref(0);
const ogPage = ref(1);
const ogSize = ref(10);
const ogError = ref(null);
const settingsVisible = ref(false);
const isMobile = ref(typeof window !== 'undefined' && window.innerWidth < 768);

// ---- 私人纪录（任务 #70 数据边界二期）：本队私有赛事的比赛 + 新建私人比赛 ----
const pgGames = ref([]);
const pgEventId = ref(null);
const pgPrivateEventName = ref(null);
const pgOpponents = ref([]);
const pgQuickTeams = ref([]);
const pgError = ref(null);
const pgDialogVisible = ref(false);
const pgSubmitting = ref(false);
const pgDeletingId = ref(null);
const pgForm = reactive({ awayTeamId: null, battingFirst: false, gameTime: '', venue: '' });
// 快录闸门（任务 #40 拍板口径）：quick 路由守卫同款判定，防死路预判
const canQuickRecord = computed(() => hasQuickRecordGate(auth.user, (code) => auth.hasPerm(code)));
// Issue #873：对手候选 = 正式球队 + 本队快速球队（仅本队可用）
const pgOpponentChoices = computed(() => mergeOpponentChoices(pgOpponents.value, pgQuickTeams.value, props.team.id));

const numericSettings = reactive({ decimalPlaces: 2, rateDisplayStyle: 'leadingZero', showTrailingZeros: true });
const localSettings = ref(readLocalSettings());

let loadSeq = 0;
// 任务 #815 评审 Minor 5：战绩卡/逐场列表独立乱序守卫序号（与球员表 loadSeq 互不干扰）
let standingSeq = 0;
let ogSeq = 0;

function readLocalSettings() {
  const saved = readLocalJson(LOCAL_SETTINGS_KEY, null);
  return {
    batting: { order: saved?.batting?.order ?? [], visibility: saved?.batting?.visibility ?? null },
    pitching: { order: saved?.pitching?.order ?? [], visibility: saved?.pitching?.visibility ?? null },
    fielding: { order: saved?.fielding?.order ?? [], visibility: saved?.fielding?.visibility ?? null }
  };
}

function defaultSortProp(which) {
  if (which === 'batting') return 'battingGp';
  if (which === 'pitching') return 'pitchingGp';
  return 'fieldingGp';
}

// 任务 #806（拍板约束）：赛事过滤器与视图口径对应——
// 私人模式仅列本队私人赛事（private-games 的 owner 赛事 eventId/privateEventName）；
// 联盟模式列本队正式赛事报名清单（listTeamRegistrations 后端已过滤私人赛事＝纯正式选项源）。
const eventOptions = computed(() => {
  if (props.viewMode === 'private') {
    return pgEventId.value != null
      ? [{ eventId: pgEventId.value, eventName: pgPrivateEventName.value ?? t('portal.myTeam.privateGames.title'), season: '' }]
      : [];
  }
  return registrations.value ?? [];
});
const yearOptions = computed(() => {
  const years = new Set([new Date().getFullYear()]);
  if (props.viewMode === 'private') {
    for (const g of pgGames.value ?? []) {
      const m = String(g?.gameTime ?? '').match(/(19\d{2}|20\d{2})/);
      if (m) years.add(Number(m[1]));
    }
  } else {
    for (const reg of registrations.value ?? []) {
      for (const source of [reg.season, reg.startDate, reg.endDate]) {
        const m = String(source ?? '').match(/(19\d{2}|20\d{2})/);
        if (m) years.add(Number(m[1]));
      }
    }
  }
  return [...years].sort((a, b) => b - a);
});

// 列映射：STATS_*_COLS 的 gp prop 对应端点 battingGp/pitchingGp/fieldingGp（守备 gs→fieldingGs）；其余同名
function mapProp(col, which) {
  if (which === 'fielding') {
    if (col.prop === 'gp') return 'fieldingGp';
    if (col.prop === 'gs') return 'fieldingGs';
    return col.prop;
  }
  return col.prop === 'gp' ? defaultSortProp(which) : col.prop;
}

const metricCols = computed(() => {
  const which = tab.value;
  const base = which === 'batting' ? meta.visibleBattingCols.value
    : which === 'pitching' ? meta.visiblePitchingCols.value
    : meta.visibleFieldingCols.value;
  const local = localSettings.value[which];
  const visSet = local.visibility ? new Set(local.visibility) : null;
  let cols = base.filter((c) => !visSet || visSet.has(c.key));
  if (local.order?.length) {
    const idx = new Map(local.order.map((k, i) => [k, i]));
    cols = [...cols].sort((a, b) => (idx.get(a.key) ?? 1e9) - (idx.get(b.key) ?? 1e9));
  }
  return cols.map((c) => ({
    key: c.key,
    prop: mapProp(c, which),
    width: c.width,
    colKey: c.colKey,
    sortable: true
  }));
});

// 端点行 → 展示行：uniformNo → number（PortalLeadersTable 契约）；其余栏位原样透传
const displayRows = computed(() =>
  (rows.value ?? []).map((r) => ({ ...r, number: r.uniformNo ?? null }))
);

const tableDefaultSort = computed(() => ({
  prop: sortProp.value,
  order: sortOrder.value === 'asc' ? 'ascending' : 'descending'
}));

function rowKey(row) {
  return String(row.playerId);
}
function playerLink(playerId) {
  return portalPath(`players/${playerId}/clubhouse`);
}
function teamLink(teamId) {
  return portalPath(`teams/${teamId}`);
}

async function load() {
  if (!props.showStats) return;
  const seq = ++loadSeq;
  loading.value = true;
  error.value = null;
  // 任务 #806：口径与视图绑定——private/official 显式传 statsScope（后端三态分流）
  const res = await teamPlayerStats(props.team.id, {
    statsScope: props.viewMode === 'official' ? 'official' : 'private',
    eventIds: selectedEvents.value,
    years: selectedYears.value,
    gameMode: gameMode.value || undefined,
    page: page.value,
    pageSize: pageSize.value,
    sortProp: sortProp.value,
    sortOrder: sortOrder.value
  });
  if (seq !== loadSeq) return;
  loading.value = false;
  if (res.error) {
    error.value = res.error;
    rows.value = [];
    total.value = 0;
    statsScope.value = null;
    return;
  }
  rows.value = res.list;
  total.value = res.total;
  statsScope.value = res.meta?.statsScope ?? null;
}

// 任务 #67/#806：来源标签文案（meta.statsScope 三态：all/official/private）
const scopeNote = computed(() => {
  if (statsScope.value === 'all') return t('portal.myTeam.stats.scopeNoteAll');
  if (statsScope.value === 'official') return t('portal.myTeam.stats.scopeNoteOfficial');
  if (statsScope.value === 'private') return t('portal.myTeam.stats.scopeNotePrivate');
  return '';
});

async function loadRegistrations() {
  registrations.value = (await myTeamRegistrations(props.team.id)) ?? [];
}

// ---- 联盟口径（任务 #806）：战绩卡（standings 本队行，口径=standings 现状 final+official） ----
// 任务 #815 评审 Major 1：端点支持 teamId 行级过滤——不再拉前 200 行后 find（租户球队>200 时截断丢行）
async function loadStanding() {
  // 任务 #815 评审 Minor 5：快速切视图/换队/连续改筛选时旧响应不再覆盖新状态
  const seq = ++standingSeq;
  standingError.value = null;
  try {
    const data = await statsApi.getStandings({
      teamId: props.team.id,
      eventIds: selectedEvents.value,
      years: selectedYears.value,
      gameMode: gameMode.value || undefined,
      page: 1,
      pageSize: 200
    });
    if (seq !== standingSeq) return;
    const list = Array.isArray(data?.list) ? data.list : [];
    standingRow.value = list.find((r) => Number(r.teamId) === Number(props.team.id)) ?? null;
  } catch (e) {
    if (seq !== standingSeq) return;
    standingRow.value = null;
    standingError.value = e?.message ?? t('portal.myTeam.standing.empty');
  }
}

const recentRecord = computed(() => {
  const r = standingRow.value;
  if (!r) return '—';
  return `${r.recentW ?? 0}-${r.recentD ?? 0}-${r.recentL ?? 0}`;
});

// 评审 M1：胜率格式化照 PortalTournamentStandings.formatPct 口径（0-1 double → '.667'；>=1 → '1.000'）
function formatPct(value) {
  const number = Number(value) || 0;
  return number >= 1 ? '1.000' : number.toFixed(3).replace(/^0/, '');
}

// ---- 联盟口径（任务 #806）：逐场比赛列表（GET /team/{id}/official-games，含全部状态） ----
// 任务 #815 评审 Minor 3：多选赛事 eventIds 全量下推＋gameMode 透传——过滤器与逐场列表口径严格对应
async function loadOfficialGames() {
  // 任务 #815 评审 Minor 5：旧响应不再覆盖新状态
  const seq = ++ogSeq;
  ogError.value = null;
  const res = await gameApi.myTeamOfficialGames(props.team.id, {
    eventIds: selectedEvents.value.length ? selectedEvents.value : undefined,
    years: selectedYears.value,
    gameMode: gameMode.value || undefined,
    page: ogPage.value,
    size: ogSize.value
  });
  if (seq !== ogSeq) return;
  if (res.error) {
    ogError.value = res.error;
    ogGames.value = [];
    ogTotal.value = 0;
    return;
  }
  ogGames.value = res.list;
  ogTotal.value = res.total;
}

// 本队视角结果（final 且比分非空）：win/loss/draw——W-L-D 结果标签
function ogResultKind(g) {
  if (g?.status !== 'final' || g?.homeScore == null || g?.awayScore == null) return null;
  const my = g.isHome ? g.homeScore : g.awayScore;
  const opp = g.isHome ? g.awayScore : g.homeScore;
  if (my > opp) return 'win';
  if (my < opp) return 'loss';
  return 'draw';
}

function ogResultLabel(g) {
  const kind = ogResultKind(g);
  if (kind === 'win') return t('stats.col.win');
  if (kind === 'loss') return t('stats.col.loss');
  if (kind === 'draw') return t('stats.col.draw');
  return '';
}

function ogResultTagType(g) {
  const kind = ogResultKind(g);
  if (kind === 'win') return 'success';
  if (kind === 'loss') return 'danger';
  return 'info';
}

// ---- 私人纪录（任务 #70）：管理域端点 GET /team/{id}/private-games（MY_TEAM_MANAGE_HEADERS） ----
// 评审 m1：postponed 状态补映射（此前误回退显示「未开始」）
const PG_STATUS_KEYS = { scheduled: 'statusScheduled', live: 'statusLive', final: 'statusFinal', cancelled: 'statusCancelled', postponed: 'statusPostponed' };

async function loadPrivateGames() {
  pgError.value = null;
  try {
    const data = await gameApi.myTeamPrivateGames(props.team.id);
    pgEventId.value = data?.eventId ?? null;
    pgPrivateEventName.value = data?.privateEventName ?? null;
    pgGames.value = data?.games ?? [];
    pgOpponents.value = data?.opponentOptions ?? [];
    pgQuickTeams.value = data?.quickTeams ?? [];
  } catch (e) {
    pgEventId.value = null;
    pgPrivateEventName.value = null;
    pgGames.value = [];
    pgOpponents.value = [];
    pgQuickTeams.value = [];
    pgError.value = e?.apiCode === 403 ? t('portal.myTeam.privateGames.loadDenied') : t('portal.myTeam.privateGames.loadFailed');
  }
}

// GameResponseDTO 无队名：对手名从 opponentOptions（id→name）映射；
// 任务 #73（M3 聚合）：本队可为客队（对手=主队）或主队（对手=客队），按主客判断取对手
function opponentName(g) {
  const oppId = g?.homeTeamId === props.team.id ? g?.awayTeamId : g?.homeTeamId;
  const hit = (pgOpponentChoices.value ?? []).find((o) => o.id === oppId);
  return hit?.name ?? '—';
}

function formatPgTime(g) {
  return g?.gameTime ? String(g.gameTime).replace('T', ' ') : '—';
}

function pgStatusLabel(status) {
  return t(`portal.myTeam.privateGames.${PG_STATUS_KEYS[status] ?? 'statusScheduled'}`);
}

function pgTagType(status) {
  if (status === 'live') return 'danger';
  if (status === 'final') return 'success';
  if (status === 'cancelled') return 'info';
  return 'warning';
}

// 比分仅 live/final 有意义；未开打/取消显示占位
function pgScore(g) {
  if (g?.status === 'live' || g?.status === 'final') return `${g.homeScore ?? 0} : ${g.awayScore ?? 0}`;
  return '— : —';
}

// 归属判定：本队 owner 私人赛事（eventId === 本队私人赛事 eventId）内的比赛才可继续记录/写入；
// 归属队（创建方）可为后攻主队或先攻客队，对方场次只读（后端写守卫按 owner_team_id 判定，渲染层前置拦截防死路）
function isOwnedPrivateGame(g) {
  return g?.eventId != null && pgEventId.value != null && g.eventId === pgEventId.value;
}

function canContinueRecord(g) {
  return isOwnedPrivateGame(g) && (g?.status === 'live' || g?.status === 'scheduled');
}

function openCreateDialog() {
  pgForm.awayTeamId = null;
  pgForm.battingFirst = false;
  pgForm.gameTime = '';
  pgForm.venue = '';
  pgDialogVisible.value = true;
}

/** Issue #873：新建本队快速球队（虚拟，仅本队可用），创建后直接选中为对手。 */
async function createQuickTeam() {
  try {
    const { value } = await ElMessageBox.prompt(
      t('portal.myTeam.privateGames.newQuickTeamPrompt'),
      t('portal.myTeam.privateGames.newQuickTeamTitle'),
      {
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel'),
        inputValidator: (v) => (String(v ?? '').trim() ? true : t('portal.myTeam.privateGames.newQuickTeamRequired'))
      }
    );
    const name = String(value ?? '').trim();
    if (!name) return;
    const created = await quickTeamApi.create(props.team.id, name);
    if (created?.id != null) {
      pgQuickTeams.value = [...pgQuickTeams.value, created];
      pgForm.awayTeamId = created.id;
      ElMessage.success(t('portal.myTeam.privateGames.newQuickTeamCreated'));
    }
  } catch (e) {
    if (e === 'cancel' || e === 'close') return;
    ElMessage.error(e?.message ?? t('portal.myTeam.privateGames.newQuickTeamFailed'));
  }
}

async function submitPrivateGame() {
  if (!pgForm.awayTeamId) {
    ElMessage.warning(t('portal.myTeam.privateGames.chooseOpponent'));
    return;
  }
  pgSubmitting.value = true;
  try {
    // 归属队（ownerTeamId）=本队（创建方）；主客按所选的先后攻落库：我方先攻→客队，我方后攻→主队
    const myTeamId = props.team.id;
    const opponentTeamId = pgForm.awayTeamId;
    const myBatFirst = pgForm.battingFirst === true;
    const payload = {
      ownerTeamId: myTeamId,
      homeTeamId: myBatFirst ? opponentTeamId : myTeamId,
      awayTeamId: myBatFirst ? myTeamId : opponentTeamId
    };
    if (pgForm.gameTime) payload.gameTime = pgForm.gameTime;
    if (pgForm.venue) payload.venue = pgForm.venue;
    const res = await gameApi.createPrivate(payload);
    const created = res?.data ?? {};
    ElMessage.success(t('portal.myTeam.privateGames.created'));
    pgDialogVisible.value = false;
    await loadPrivateGames();
    // 建赛成功直跳快速记录页（events/:eventId/games/:gameId/quick，带 gameId）
    if (created.eventId != null && created.id != null) {
      router.push(adminPath(`events/${created.eventId}/games/${created.id}/quick`));
    }
  } catch (e) {
    ElMessage.error(e?.message ?? t('portal.myTeam.privateGames.createFailed'));
  } finally {
    pgSubmitting.value = false;
  }
}

// 删除本队归属的私人比赛（误建/重复场次清理）：二次确认 → DELETE /game/private/{id} → 刷新列表与数据区
async function deletePrivateGame(g) {
  if (!g?.id || !isOwnedPrivateGame(g)) return;
  try {
    await ElMessageBox.confirm(
      t('portal.myTeam.privateGames.deleteConfirm'),
      t('portal.myTeam.privateGames.deleteConfirmTitle'),
      {
        confirmButtonText: t('portal.myTeam.privateGames.delete'),
        cancelButtonText: t('portal.myTeam.privateGames.cancel'),
        type: 'warning'
      }
    );
  } catch {
    return;
  }
  pgDeletingId.value = g.id;
  try {
    await gameApi.deletePrivate(g.id);
    ElMessage.success(t('portal.myTeam.privateGames.deleted'));
    await loadPrivateGames();
    await load();
  } catch (e) {
    ElMessage.error(e?.message ?? t('portal.myTeam.privateGames.deleteFailed'));
  } finally {
    pgDeletingId.value = null;
  }
}

function goQuickRecord(g) {
  // 任务 #73（M3 聚合）：games 含他队私人赛事场次，每场 eventId 可能不同——按项取，不用全局 pgEventId
  if (g?.eventId == null || g?.id == null) return;
  // 非本队归属赛事场次写入会被后端 403——渲染层已滤「继续记录」，跳转兜底 return
  if (!isOwnedPrivateGame(g)) return;
  if (!canQuickRecord.value) {
    ElMessage.warning(t('portal.myTeam.privateGames.noQuickAccess'));
    return;
  }
  router.push(adminPath(`events/${g.eventId}/games/${g.id}/quick`));
}

function goRecordSheet(g) {
  if (g?.eventId == null || g?.id == null) return;
  // M-1：AdminGameDetail 路由带 quickRecordAccess，有 admin events 菜单或 quick_record 闸门任一即可进入
  // （无两者才提示，防死路预判；保留 auth.canAccess(adminPath('events')) 既有口径）
  if (!auth.canAccess(adminPath('events')) && !canQuickRecord.value) {
    ElMessage.warning(t('portal.myTeam.privateGames.noMenuAccess'));
    return;
  }
  router.push(adminPath(`events/${g.eventId}/games/${g.id}`));
}

function onFilterChange() {
  page.value = 1;
  // 任务 #806：联盟口径下过滤器变更联动战绩卡与逐场列表（同一套赛事/年份/赛制口径）
  if (props.viewMode === 'official') {
    ogPage.value = 1;
    loadStanding();
    loadOfficialGames();
  }
  load();
}

function onTabChange(which) {
  sortProp.value = defaultSortProp(which);
  sortOrder.value = 'desc';
  page.value = 1;
  load();
}

// 伺服器排序（白名单=端点输出栏位）；取消排序回落本 tab 默认（出赛数降序）
function onSortChange({ prop, order }) {
  if (prop && order) {
    sortProp.value = prop;
    sortOrder.value = order === 'ascending' ? 'asc' : 'desc';
  } else {
    sortProp.value = defaultSortProp(tab.value);
    sortOrder.value = 'desc';
  }
  page.value = 1;
  load();
}

function onRowClick(row) {
  if (row?.playerId != null) emit('open-detail', row.playerId);
}

// ---- 数据项调整抽屉 ----
function colLabel(col) {
  const key = `stats.colEn.${col.colKey}`;
  return te(key) ? t(key) : String(col.colKey).toUpperCase();
}

function drawerItems(cols, which) {
  const local = localSettings.value[which];
  const visSet = local.visibility ? new Set(local.visibility) : null;
  let ordered = [...cols];
  if (local.order?.length) {
    const idx = new Map(local.order.map((k, i) => [k, i]));
    ordered.sort((a, b) => (idx.get(a.key) ?? 1e9) - (idx.get(b.key) ?? 1e9));
  }
  return ordered.map((c) => ({ key: c.key, label: colLabel(c), visible: !visSet || visSet.has(c.key) }));
}

const batterItems = computed(() => drawerItems(meta.STATS_BATTING_COLS, 'batting'));
const pitcherItems = computed(() => drawerItems(meta.STATS_PITCHING_COLS, 'pitching'));
const defaultBatterItems = computed(() => meta.STATS_BATTING_COLS.map((c) => ({ key: c.key, label: colLabel(c), visible: true })));
const defaultPitcherItems = computed(() => meta.STATS_PITCHING_COLS.map((c) => ({ key: c.key, label: colLabel(c), visible: true })));
// 任务 #806：端点已含守备输出，守备列宇宙按真实可见性进抽屉
const fieldingItems = computed(() => drawerItems(meta.STATS_FIELDING_COLS, 'fielding'));
const defaultFieldingItems = computed(() => meta.STATS_FIELDING_COLS.map((c) => ({ key: c.key, label: colLabel(c), visible: true })));

function openSettings() {
  numericSettings.decimalPlaces = readLocalJson(Za, 2) === 3 ? 3 : 2;
  numericSettings.rateDisplayStyle = readLocalJson(qa, 'leadingZero') === 'dot' ? 'dot' : 'leadingZero';
  numericSettings.showTrailingZeros = readLocalJson(Qa, true) === true;
  settingsVisible.value = true;
}

function onSettingsSave(payload) {
  localSettings.value = {
    batting: {
      order: payload.batterItems.map((i) => i.key),
      visibility: payload.batterItems.filter((i) => i.visible).map((i) => i.key)
    },
    pitching: {
      order: payload.pitcherItems.map((i) => i.key),
      visibility: payload.pitcherItems.filter((i) => i.visible).map((i) => i.key)
    },
    fielding: {
      order: payload.fieldingItems.map((i) => i.key),
      visibility: payload.fieldingItems.filter((i) => i.visible).map((i) => i.key)
    }
  };
  writeLocalJson(LOCAL_SETTINGS_KEY, localSettings.value);
  // 数值控制写全局显示设置（与门户统计页单一真相源），随后重载共享 meta
  ol(qa, payload.rateDisplayStyle);
  ol(Qa, payload.showTrailingZeros);
  ol(Za, payload.decimalPlaces);
  ci();
  ElMessage.success(t('portal.myTeam.stats.settingsSaved'));
}

function onResize() {
  isMobile.value = window.innerWidth < 768;
}
onMounted(() => window.addEventListener('resize', onResize, { passive: true }));
onBeforeUnmount(() => window.removeEventListener('resize', onResize));

// 任务 #806（拍板约束）：切换视图时过滤器选中值与分页/排序同步重置（避免残留他口径选项），
// 赛事下拉选项源按视图口径自动切换（eventOptions computed 分流）。
watch(
  () => props.viewMode,
  (mode) => {
    selectedEvents.value = [];
    selectedYears.value = [];
    gameMode.value = '';
    page.value = 1;
    ogPage.value = 1;
    sortProp.value = defaultSortProp(tab.value);
    sortOrder.value = 'desc';
    standingRow.value = null;
    standingError.value = null;
    if (mode === 'official' && !props.privateOnly) {
      loadStanding();
      loadOfficialGames();
    } else {
      ogGames.value = [];
      ogTotal.value = 0;
      ogError.value = null;
    }
    if (props.showStats) load();
  }
);

watch(
  () => props.team.id,
  () => {
    selectedEvents.value = [];
    selectedYears.value = [];
    gameMode.value = '';
    page.value = 1;
    ogPage.value = 1;
    sortProp.value = defaultSortProp(tab.value);
    sortOrder.value = 'desc';
    // 评审 m2：换队重置战绩卡与逐场列表（对齐 viewMode watch，防残留上一队数据）
    standingRow.value = null;
    standingError.value = null;
    ogGames.value = [];
    ogTotal.value = 0;
    ogError.value = null;
    if (props.showStats) loadRegistrations();
    if (props.showGames) loadPrivateGames();
    if (props.viewMode === 'official' && !props.privateOnly) {
      loadStanding();
      loadOfficialGames();
    }
    if (props.showStats) load();
  },
  { immediate: true }
);

// 名册变更（移出/邀请/导入/编辑）后由主页调用刷新
defineExpose({ reload: load });
</script>

<style scoped>
.stats-panel {
  min-height: 320px;
}
.stats-filters {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
}
.stats-filter--events {
  width: 260px;
}
.stats-filter--years {
  width: 180px;
}
.stats-filter--mode {
  width: 130px;
}
.stats-filters__spacer {
  flex: 1;
}
.btn-icon {
  margin-right: var(--bs-space-xxs);
}
.stats-tabs {
  margin-top: var(--bs-space-xs);
}
.stats-tabs :deep(.el-tabs__header) {
  margin-bottom: var(--bs-space-xs);
}
.stats-hint {
  margin: 0 0 var(--bs-space-sm);
  font-size: 12px;
  color: var(--bs-text-muted);
  letter-spacing: 0.5px;
}
.stats-hint__note {
  margin-left: var(--bs-space-sm);
  color: var(--bs-text-faint);
}
.stats-hint__scope {
  margin-left: var(--bs-space-sm);
  color: var(--bs-text-faint);
}
.stats-error {
  padding: var(--bs-space-xl) 0;
}
.stats-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--bs-space-md);
}
/* ---- 私人纪录分区（任务 #70）---- */
.pg-section {
  border: 1px solid var(--bs-border-color, #e4e7ed);
  border-radius: 8px;
  padding: var(--bs-space-md);
  margin-bottom: var(--bs-space-md);
  background: var(--bs-bg-secondary, #fafafa);
}
.pg-section__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--bs-space-sm);
}
.pg-section__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.pg-section__desc {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--bs-text-muted);
}
.pg-section__empty {
  padding: var(--bs-space-md) 0;
  font-size: 13px;
  color: var(--bs-text-muted);
  text-align: center;
}
.pg-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.pg-list__item {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  padding: var(--bs-space-xs) 0;
  border-top: 1px dashed var(--bs-border-color, #e4e7ed);
  font-size: 13px;
}
.pg-list__time {
  min-width: 150px;
  color: var(--bs-text-muted);
}
.pg-list__vs {
  flex: 1;
  min-width: 120px;
}
.pg-list__score {
  min-width: 64px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.pg-list__actions {
  display: flex;
  gap: var(--bs-space-xs);
}
.pg-official-title {
  margin: 0 0 var(--bs-space-sm);
  font-size: 15px;
  font-weight: 600;
}
@media (max-width: 640px) {
  .stats-filter--events,
  .stats-filter--years,
  .stats-filter--mode {
    width: 100%;
  }
}
/* ---- 联盟口径：战绩卡＋逐场列表（任务 #806，--bs-* 令牌） ---- */
.standing-card,
.og-section {
  border: 1px solid var(--bs-hairline);
  border-radius: 8px;
  padding: var(--bs-space-md);
  margin-bottom: var(--bs-space-md);
  background: var(--bs-bg-secondary, #fafafa);
}
.standing-card__title,
.og-section__title {
  margin: 0 0 var(--bs-space-sm);
  font-size: 15px;
  font-weight: 600;
}
.standing-card__grid {
  display: flex;
  gap: var(--bs-space-md);
  flex-wrap: wrap;
}
.standing-card__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 64px;
  padding: var(--bs-space-xs) var(--bs-space-sm);
  border-radius: 6px;
  background: var(--bs-surface, #fff);
  border: 1px solid var(--bs-hairline);
}
.standing-card__cell--recent {
  border-color: color-mix(in srgb, var(--bs-accent) 40%, var(--bs-hairline));
}
.standing-card__num {
  font-family: var(--bs-font-num);
  font-size: 20px;
  font-weight: 700;
  color: var(--bs-ink);
  font-variant-numeric: tabular-nums;
}
.standing-card__num--recent {
  font-size: 15px;
  letter-spacing: 1px;
}
.standing-card__label {
  margin-top: 2px;
  font-size: 11px;
  color: var(--bs-text-muted);
}
.standing-card__empty,
.og-section__empty {
  padding: var(--bs-space-md) 0;
  font-size: 13px;
  color: var(--bs-text-muted);
  text-align: center;
}
.og-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.og-list__item {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  padding: var(--bs-space-xs) 0;
  border-top: 1px dashed var(--bs-hairline);
  font-size: 13px;
}
.og-list__time {
  min-width: 150px;
  color: var(--bs-text-muted);
}
.og-list__event {
  flex: 1;
  min-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.og-list__vs {
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xxs);
  min-width: 150px;
}
.og-list__result {
  font-family: var(--bs-font-num);
  font-weight: 700;
}
.og-list__score {
  min-width: 64px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.og-list__actions {
  display: flex;
  gap: var(--bs-space-xs);
}
/* ---- #770：官方口径徽标与场次球队标签（仅消费 --bs-* 令牌；金色小字用 accent-ink） ---- */
.pg-official-badge {
  display: inline-flex;
  align-items: center;
  margin-left: var(--bs-space-xs);
  padding: 2px var(--bs-space-xs);
  border-radius: var(--bs-radius-full);
  border: 1px solid color-mix(in srgb, var(--bs-accent) 45%, var(--bs-hairline));
  background: var(--bs-accent-soft);
  color: var(--bs-accent-ink);
  font-family: var(--bs-font-num);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  vertical-align: middle;
}
.pg-list__team {
  flex: 0 0 auto;
  border-color: var(--bs-hairline);
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 11px;
}
</style>