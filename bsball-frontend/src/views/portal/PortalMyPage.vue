<template>
  <div class="my-team-page mp-page">
    <div class="my-team-shell">
      <!-- 会话/球员档案确认中 -->
      <div v-if="checking" class="my-team-checking" role="status">
        <span class="my-team-checking__pulse" aria-hidden="true"></span>
        <span>{{ t('portal.myPage.checking') }}</span>
      </div>

      <!-- 加载失败 -->
      <div v-else-if="loadError" class="my-team-state" data-testid="mp-error">
        <el-empty :description="loadError">
          <el-button type="primary" @click="reload">{{ t('common.retry') }}</el-button>
        </el-empty>
      </div>

      <template v-else>
        <header class="my-team-hero mp-hero">
          <div class="my-team-hero__text">
            <router-link class="mp-back" :to="clubhousePath" data-testid="mp-back-link">
              ← {{ t('portal.myPage.back') }}
            </router-link>
            <p class="my-team-hero__kicker">BS BALL · MY PAGE</p>
            <h1 class="my-team-hero__title">{{ t('portal.myPage.title') }}</h1>
            <p class="my-team-hero__lead">{{ t('portal.myPage.lead') }}</p>
          </div>
          <div class="my-team-hero__actions">
            <span v-if="player" class="mp-player-chip" data-testid="mp-player-chip">
              <span v-if="player.number" class="mp-player-chip__num">#{{ player.number }}</span>
              {{ player.name }}
            </span>
            <el-button type="primary" data-testid="mp-add" @click="openCreate">
              {{ t('portal.myPage.actions.add') }}
            </el-button>
          </div>
        </header>

        <p class="mp-private-note" data-testid="mp-private-note">{{ t('portal.myPage.privateNote') }}</p>

        <!-- 页首攻守汇总（按自录记录实时计算，仅本人可见） -->
        <section class="mp-summary" data-testid="mp-summary">
          <article class="mp-summary-card mp-summary-card--games">
            <span class="mp-summary-card__kicker">{{ t('portal.myPage.summary.gamesKicker') }}</span>
            <b class="mp-summary-card__games" data-testid="mp-games-count">{{ summary.games }}</b>
            <span class="mp-summary-card__label">{{ t('portal.myPage.summary.games') }}</span>
          </article>

          <article class="mp-summary-card" data-testid="mp-summary-batting">
            <header class="mp-summary-card__head">
              <span class="mp-summary-card__kicker">BATTING</span>
              <h3>{{ t('portal.myPage.summary.batting') }}</h3>
            </header>
            <template v-if="summary.batting.hasData">
              <div class="mp-rate-row">
                <span>AVG <b>{{ formatRate(summary.batting.avg) }}</b></span>
                <span>OBP <b>{{ formatRate(summary.batting.obp) }}</b></span>
                <span>SLG <b>{{ formatRate(summary.batting.slg) }}</b></span>
                <span>OPS <b>{{ formatRate(summary.batting.ops) }}</b></span>
              </div>
              <div class="mp-count-row">
                <span>AB <b>{{ summary.batting.ab }}</b></span>
                <span>H <b>{{ summary.batting.h }}</b></span>
                <span>HR <b>{{ summary.batting.hr + summary.batting.insideParkHr }}</b></span>
                <span>RBI <b>{{ summary.batting.rbi }}</b></span>
                <span>R <b>{{ summary.batting.r }}</b></span>
                <span>SB <b>{{ summary.batting.sb }}</b></span>
                <span>BB <b>{{ summary.batting.bb }}</b></span>
                <span>SO <b>{{ summary.batting.so }}</b></span>
              </div>
            </template>
            <p v-else class="mp-summary-empty">{{ t('portal.myPage.summary.noData') }}</p>
          </article>

          <article class="mp-summary-card" data-testid="mp-summary-pitching">
            <header class="mp-summary-card__head">
              <span class="mp-summary-card__kicker">PITCHING</span>
              <h3>{{ t('portal.myPage.summary.pitching') }}</h3>
            </header>
            <template v-if="summary.pitching.hasData">
              <div class="mp-rate-row">
                <span>IP <b>{{ formatInnings(summary.pitching.ip) }}</b></span>
                <span>ERA <b>{{ formatRate(summary.pitching.era, 2) }}</b></span>
                <span>WHIP <b>{{ formatRate(summary.pitching.whip, 2) }}</b></span>
              </div>
              <div class="mp-count-row">
                <span>SO <b>{{ summary.pitching.pitchSo }}</b></span>
                <span>H <b>{{ summary.pitching.pitchH }}</b></span>
                <span>ER <b>{{ summary.pitching.er }}</b></span>
                <span>BB <b>{{ summary.pitching.pitchBb }}</b></span>
                <span>{{ t('portal.myPage.summary.wls') }} <b>{{ summary.pitching.w }}-{{ summary.pitching.l }}-{{ summary.pitching.sv }}</b></span>
              </div>
            </template>
            <p v-else class="mp-summary-empty">{{ t('portal.myPage.summary.noData') }}</p>
          </article>

          <article class="mp-summary-card" data-testid="mp-summary-fielding">
            <header class="mp-summary-card__head">
              <span class="mp-summary-card__kicker">FIELDING</span>
              <h3>{{ t('portal.myPage.summary.fielding') }}</h3>
            </header>
            <template v-if="summary.fielding.hasData">
              <div class="mp-rate-row">
                <span>FPCT <b>{{ formatRate(summary.fielding.fpct) }}</b></span>
                <span>TC <b>{{ summary.fielding.tc }}</b></span>
              </div>
              <div class="mp-count-row">
                <span>PO <b>{{ summary.fielding.po }}</b></span>
                <span>A <b>{{ summary.fielding.a }}</b></span>
                <span>E <b>{{ summary.fielding.e }}</b></span>
                <span>DP <b>{{ summary.fielding.dp }}</b></span>
                <span>INN <b>{{ formatInnings(summary.fielding.defInn) }}</b></span>
              </div>
            </template>
            <p v-else class="mp-summary-empty">{{ t('portal.myPage.summary.noData') }}</p>
          </article>
        </section>

        <!-- 逐场比赛记录：一行代表一场比赛 -->
        <section class="my-team-body mp-list" data-testid="mp-list">
          <header class="mp-list__head">
            <div>
              <p class="mp-list__kicker">GAME LOG</p>
              <h2>{{ t('portal.myPage.list.title') }}</h2>
              <p class="mp-list__desc">{{ t('portal.myPage.list.desc') }}</p>
            </div>
          </header>

          <div v-if="!records.length" class="mp-empty" data-testid="mp-empty">
            <p class="mp-empty__kicker">MY PAGE</p>
            <h3>{{ t('portal.myPage.empty.title') }}</h3>
            <p>{{ t('portal.myPage.empty.desc') }}</p>
            <el-button type="primary" @click="openCreate">{{ t('portal.myPage.actions.add') }}</el-button>
          </div>

          <div v-else class="mp-table-wrap">
            <el-table
              :data="rows"
              row-key="id"
              class="mp-table"
              data-testid="mp-table"
              :empty-text="t('portal.myPage.empty.title')"
            >
              <el-table-column :label="t('portal.myPage.list.gameday')" prop="gameday" width="112" fixed="left" />
              <el-table-column :label="t('portal.myPage.list.opponent')" min-width="130" show-overflow-tooltip>
                <template #default="{ row }">{{ row.opponent || '—' }}</template>
              </el-table-column>
              <el-table-column :label="t('portal.myPage.list.score')" min-width="110" show-overflow-tooltip>
                <template #default="{ row }">{{ row.score || '—' }}</template>
              </el-table-column>
              <el-table-column :label="t('portal.myPage.tabs.batting')" min-width="210">
                <template #default="{ row }">
                  <div class="mp-cell-main">{{ row.summary.batting }}</div>
                  <div v-if="row.summary.battingRates" class="mp-cell-sub">{{ row.summary.battingRates }}</div>
                </template>
              </el-table-column>
              <el-table-column :label="t('portal.myPage.tabs.pitching')" min-width="200">
                <template #default="{ row }">
                  <div class="mp-cell-main">{{ row.summary.pitching }}</div>
                  <div v-if="row.summary.pitchingRates" class="mp-cell-sub">{{ row.summary.pitchingRates }}</div>
                </template>
              </el-table-column>
              <el-table-column :label="t('portal.myPage.tabs.fielding')" min-width="170">
                <template #default="{ row }">
                  <div class="mp-cell-main">{{ row.summary.fielding }}</div>
                  <div v-if="row.summary.fieldingRates" class="mp-cell-sub">{{ row.summary.fieldingRates }}</div>
                </template>
              </el-table-column>
              <el-table-column :label="t('portal.myPage.list.remark')" min-width="130" show-overflow-tooltip>
                <template #default="{ row }">{{ row.remark || '—' }}</template>
              </el-table-column>
              <el-table-column :label="t('portal.myPage.list.actions')" width="140" fixed="right" align="center">
                <template #default="{ row }">
                  <el-button link type="primary" size="small" data-testid="mp-edit" @click="openEdit(row)">
                    {{ t('portal.myPage.actions.edit') }}
                  </el-button>
                  <el-button link type="danger" size="small" data-testid="mp-delete" @click="removeRecord(row)">
                    {{ t('portal.myPage.actions.delete') }}
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </section>
      </template>

      <MyPageRecordDialog
        v-model="dialogOpen"
        :record="editingRecord"
        :saving="saving"
        @submit="saveRecord"
      />
    </div>
  </div>
</template>

<script setup>
// 个人主场 MY PAGE：本人自录个人赛后数据（/:tenantCode/my-page，requiresPortalAuth）。
// 与 MY TEAM 快速记录同性质——私人自录、与官方比赛数据完全隔离（独立表，不进入任何官方统计/排行/评价/荣誉/公开主页）。
// 页面：页首自录攻守汇总 + 逐场列表（一行一场）+ 新增/编辑弹窗（复用办赛方结果录入三组字段，仅录本人一份、直接保存结果）。
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ElMessage, ElMessageBox } from 'element-plus';
import { myPageApi } from '../../api/clubhouse';
import { isAuthSessionError } from '../../api/request';
import { trackAction } from '../../utils/analyticsTracker';
import { useTenantRouter } from '../../composables/useTenantRouter';
import MyPageRecordDialog from '../../components/portal/MyPageRecordDialog.vue';
import {
  aggregateMyPageRecords,
  buildRecordRowSummary,
  formatInnings,
  formatRate
} from '../../utils/myPageStats.js';
import '../../styles/my-team.css';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { tenantCode, portalPath } = useTenantRouter();

const checking = ref(true);
const loadError = ref('');
const player = ref(null);
const records = ref([]);
const dialogOpen = ref(false);
const editingRecord = ref(null);
const saving = ref(false);

const clubhousePath = computed(() => portalPath('me'));
const summary = computed(() => aggregateMyPageRecords(records.value));
const rows = computed(() => records.value.map((record) => ({
  ...record,
  summary: buildRecordRowSummary(record)
})));

async function redirectToLogin() {
  await router.replace({
    name: 'PortalAccountLogin',
    params: { tenantCode: tenantCode.value },
    query: { redirect: route.fullPath }
  });
}

async function goUnclaimed() {
  // 未关联球员档案：与个人主场同口径，直接返回大区选择页（不弹提示）
  await router.replace({ name: 'PortalRegionSelect', params: { tenantCode: tenantCode.value } });
}

async function loadRecords() {
  loadError.value = '';
  try {
    const data = await myPageApi.list();
    if (!data) {
      await goUnclaimed();
      return;
    }
    player.value = data.player || null;
    records.value = Array.isArray(data.records) ? data.records : [];
  } catch (error) {
    if (isAuthSessionError(error)) {
      await redirectToLogin();
      return;
    }
    if (error?.apiCode === 404 || String(error?.message || '').includes('未关联')) {
      await goUnclaimed();
      return;
    }
    loadError.value = error?.message || t('portal.myPage.loadFailed');
  } finally {
    checking.value = false;
  }
}

async function reload() {
  checking.value = true;
  await loadRecords();
}

onMounted(loadRecords);

function compareRecords(a, b) {
  const ga = String(a?.gameday || '');
  const gb = String(b?.gameday || '');
  if (ga !== gb) return ga < gb ? 1 : -1;
  return Number(b?.id || 0) - Number(a?.id || 0);
}

function openCreate() {
  editingRecord.value = null;
  dialogOpen.value = true;
}

function openEdit(row) {
  editingRecord.value = row;
  dialogOpen.value = true;
}

async function saveRecord(payload) {
  if (saving.value) return;
  saving.value = true;
  try {
    const record = editingRecord.value;
    if (record) {
      const updated = await myPageApi.update(record.id, payload);
      records.value = records.value
        .map((item) => (item.id === record.id ? (updated || { ...item, ...payload }) : item))
        .sort(compareRecords);
      ElMessage.success(t('portal.myPage.dialog.updated'));
      trackAction('my_page.record_update');
    } else {
      const created = await myPageApi.create(payload);
      if (created) {
        records.value = [...records.value, created].sort(compareRecords);
      } else {
        await loadRecords();
      }
      ElMessage.success(t('portal.myPage.dialog.saved'));
      trackAction('my_page.record_create');
    }
    dialogOpen.value = false;
  } catch (error) {
    if (isAuthSessionError(error)) {
      await redirectToLogin();
      return;
    }
    ElMessage.error(error?.message || t('portal.myPage.dialog.saveFailed'));
  } finally {
    saving.value = false;
  }
}

async function removeRecord(row) {
  try {
    await ElMessageBox.confirm(
      t('portal.myPage.dialog.deleteConfirm', { date: row.gameday }),
      t('portal.myPage.dialog.deleteTitle'),
      {
        confirmButtonText: t('portal.myPage.actions.delete'),
        cancelButtonText: t('portal.myPage.dialog.cancel'),
        type: 'warning'
      }
    );
  } catch {
    return;
  }
  try {
    await myPageApi.remove(row.id);
    records.value = records.value.filter((item) => item.id !== row.id);
    ElMessage.success(t('portal.myPage.dialog.deleted'));
    trackAction('my_page.record_delete');
  } catch (error) {
    if (isAuthSessionError(error)) {
      await redirectToLogin();
      return;
    }
    ElMessage.error(error?.message || t('portal.myPage.dialog.deleteFailed'));
  }
}
</script>

<style scoped>
/* 设计语言：warm paper + deep navy + muted gold（DESIGN.md V3 almanac）；仅消费 --bs-* 令牌 */
.my-team-page {
  min-height: calc(100vh - var(--bs-header-height));
}
.my-team-shell {
  max-width: var(--bs-content-max);
  margin: 0 auto;
  padding: var(--bs-space-2xl) var(--bs-space-lg) var(--bs-space-section);
}
.my-team-checking {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-section) 0;
  color: var(--bs-text-muted);
  font-size: 14px;
  letter-spacing: 1px;
}
.my-team-checking__pulse {
  width: 8px;
  height: 8px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-accent);
  animation: my-page-pulse 1.2s ease-in-out infinite;
}
@keyframes my-page-pulse {
  0%, 100% { opacity: 0.35; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1); }
}
.my-team-state {
  padding: var(--bs-space-2xl) 0;
}

/* ---- hero ---- */
.my-team-hero {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--bs-space-lg);
  flex-wrap: wrap;
  padding: var(--bs-space-2xl) var(--bs-space-2xl) var(--bs-space-xl);
  border-radius: var(--bs-radius-xl);
  background:
    radial-gradient(640px 320px at 88% -30%, color-mix(in srgb, var(--bs-accent) 24%, transparent), transparent 62%),
    repeating-linear-gradient(0deg, var(--bs-hero-line) 0 1px, transparent 1px 28px),
    linear-gradient(150deg, var(--bs-hero-start) 0%, var(--bs-hero-mid) 55%, var(--bs-hero-end) 100%);
  color: var(--bs-on-hero);
  box-shadow: var(--bs-shadow-hero);
  animation: my-page-rise 0.45s ease both;
}
.my-team-hero__kicker {
  margin: 0 0 var(--bs-space-xs);
  font-family: var(--bs-font-num);
  font-size: 11px;
  letter-spacing: 3px;
  color: var(--bs-accent);
}
.my-team-hero__title {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 1px;
  line-height: 1.3;
}
.my-team-hero__lead {
  margin: var(--bs-space-xs) 0 0;
  font-size: 13px;
  color: var(--bs-hero-muted);
  letter-spacing: 0.5px;
}
.my-team-hero__actions {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
}
.mp-back {
  display: inline-block;
  margin-bottom: var(--bs-space-sm);
  color: var(--bs-on-hero);
  font-size: 12px;
  letter-spacing: 0.5px;
  text-decoration: none;
  opacity: 0.82;
  transition: opacity var(--bs-motion-fast) var(--bs-ease-out);
}
.mp-back:hover {
  opacity: 1;
  text-decoration: underline;
}
.mp-back:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
  border-radius: var(--bs-radius-xs);
}
.mp-player-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xxs);
  padding: var(--bs-space-xs) var(--bs-space-md);
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hero-card-border);
  background: var(--bs-hero-card);
  color: var(--bs-on-hero);
  font-family: var(--bs-font-serif);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.mp-player-chip__num {
  font-family: var(--bs-font-num);
  color: var(--bs-accent);
}

.mp-private-note {
  margin: var(--bs-space-md) 4px 0;
  padding: var(--bs-space-xs) var(--bs-space-md);
  border-left: 3px solid var(--bs-accent);
  border-radius: var(--bs-radius-sm);
  background: var(--bs-surface);
  border-top: 1px solid var(--bs-hairline-soft);
  border-right: 1px solid var(--bs-hairline-soft);
  border-bottom: 1px solid var(--bs-hairline-soft);
  font-size: 12px;
  line-height: 1.7;
  color: var(--bs-text-muted);
}

/* ---- 页首汇总 ---- */
.mp-summary {
  display: grid;
  grid-template-columns: minmax(140px, 0.7fr) repeat(3, minmax(0, 1fr));
  gap: var(--bs-space-md);
  margin-top: var(--bs-space-md);
}
.mp-summary-card {
  min-width: 0;
  padding: var(--bs-space-md) var(--bs-space-lg) var(--bs-space-md);
  border-radius: var(--bs-radius-lg);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
  animation: my-page-rise 0.5s ease both;
  animation-delay: 0.06s;
}
.mp-summary-card--games {
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: linear-gradient(160deg, var(--bs-surface), var(--bs-surface-soft));
}
.mp-summary-card__kicker {
  display: block;
  font-family: var(--bs-font-num);
  font-size: 10px;
  letter-spacing: 2px;
  color: var(--bs-accent-ink);
}
.mp-summary-card__games {
  margin-top: var(--bs-space-xs);
  font-family: var(--bs-font-num);
  font-size: 40px;
  line-height: 1;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--bs-ink);
}
.mp-summary-card__label {
  margin-top: var(--bs-space-xs);
  font-size: 12px;
  color: var(--bs-text-muted);
}
.mp-summary-card__head h3 {
  margin: 4px 0 0;
  font-family: var(--bs-font-serif);
  font-size: 17px;
  font-weight: 700;
  color: var(--bs-ink);
}
.mp-rate-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: var(--bs-space-sm);
  padding-bottom: var(--bs-space-xs);
  border-bottom: 1px solid var(--bs-hairline-soft);
  font-size: 11px;
  color: var(--bs-text-muted);
}
.mp-rate-row b {
  margin-left: 3px;
  font-family: var(--bs-font-num);
  font-size: 15px;
  color: var(--bs-ink);
}
.mp-count-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: var(--bs-space-xs);
  font-size: 11px;
  color: var(--bs-text-muted);
}
.mp-count-row b {
  margin-left: 2px;
  font-family: var(--bs-font-num);
  font-size: 12px;
  color: var(--bs-text);
}
.mp-summary-empty {
  margin: var(--bs-space-sm) 0 0;
  font-size: 12px;
  color: var(--bs-text-faint);
}

/* ---- 逐场列表 ---- */
.my-team-body {
  border-radius: var(--bs-radius-xl);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
  padding: var(--bs-space-lg) var(--bs-space-xl) var(--bs-space-xl);
  animation: my-page-rise 0.5s ease both;
  animation-delay: 0.1s;
}
.mp-list {
  margin-top: var(--bs-space-md);
}
.mp-list__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--bs-space-md);
}
.mp-list__kicker {
  margin: 0;
  font-family: var(--bs-font-num);
  font-size: 10px;
  letter-spacing: 2px;
  color: var(--bs-accent-ink);
}
.mp-list__head h2 {
  margin: 4px 0 0;
  font-family: var(--bs-font-serif);
  font-size: 20px;
  font-weight: 700;
  color: var(--bs-ink);
}
.mp-list__desc {
  margin: var(--bs-space-xxs) 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--bs-text-muted);
}
.mp-empty {
  max-width: 560px;
  margin: var(--bs-space-lg) auto var(--bs-space-md);
  padding: var(--bs-space-2xl) var(--bs-space-xl);
  text-align: center;
  border-radius: var(--bs-radius-xl);
  border: 1px dashed var(--bs-hairline);
  background: var(--bs-surface-soft);
}
.mp-empty__kicker {
  margin: 0 0 var(--bs-space-xs);
  font-family: var(--bs-font-num);
  font-size: 11px;
  letter-spacing: 3px;
  color: var(--bs-accent-ink);
}
.mp-empty h3 {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 20px;
  color: var(--bs-ink);
}
.mp-empty p:not(.mp-empty__kicker) {
  margin: var(--bs-space-sm) 0 var(--bs-space-lg);
  font-size: 13px;
  line-height: 1.8;
  color: var(--bs-text-muted);
}
.mp-table-wrap {
  width: 100%;
  overflow-x: auto;
}
.mp-table {
  width: 100%;
  background: transparent;
}
.mp-cell-main {
  font-size: 12px;
  line-height: 1.5;
  color: var(--bs-text);
  white-space: nowrap;
}
.mp-cell-sub {
  margin-top: 2px;
  font-family: var(--bs-font-num);
  font-size: 11px;
  color: var(--bs-text-muted);
  white-space: nowrap;
}

@keyframes my-page-rise {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 1024px) {
  .mp-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .my-team-shell {
    padding: var(--bs-space-lg) var(--bs-space-sm) var(--bs-space-2xl);
  }
  .my-team-hero {
    padding: var(--bs-space-xl) var(--bs-space-lg);
  }
  .my-team-hero__title {
    font-size: 24px;
  }
  .my-team-body {
    padding: var(--bs-space-md) var(--bs-space-sm) var(--bs-space-lg);
  }
  .mp-summary {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .my-team-hero,
  .mp-summary-card,
  .my-team-body,
  .my-team-checking__pulse {
    animation: none;
  }
}
</style>
