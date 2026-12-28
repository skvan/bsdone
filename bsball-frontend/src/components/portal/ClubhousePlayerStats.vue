<template>
  <div class="ps-module">
    <div class="ps-head">
      <div>
        <span class="kicker">PLAYER STATS</span>
        <h3>{{ translate('clubhouse.modules.playerStats.label') }} <small v-if="scopeLabel">{{ scopeLabel }}</small></h3>
      </div>
      <div class="ps-tabs" role="tablist" :aria-label="translate('clubhouse.modules.playerStats.label')">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          type="button"
          role="tab"
          class="ps-tab"
          :class="{ 'is-active': dimension === tab.key }"
          :aria-selected="dimension === tab.key"
          @click="dimension = tab.key"
        >
          {{ translate(tab.labelKey) }}
        </button>
      </div>
    </div>

    <div v-if="error" class="ps-empty">
      <span>{{ error }}</span>
      <el-button link type="primary" @click="load">{{ translate('clubhouse.empty.reload') }}</el-button>
    </div>
    <el-skeleton v-else-if="loading && !payload" :rows="5" animated />

    <template v-else>
      <div v-if="dimension === 'career'" class="ps-career">
        <p class="ps-hint">{{ translate('clubhouse.modules.playerStats.drillHint') }}</p>
        <div v-if="careerCards.length" class="ps-cards">
          <article v-for="card in careerCards" :key="card.domain" class="ps-card" :class="card.domain">
            <h4>{{ translate(card.titleKey) }}</h4>
            <div class="ps-grid">
              <div
                v-for="item in card.items"
                :key="item.key"
                class="ps-item"
                :class="{ 'is-drillable': item.drillable }"
                :role="item.drillable ? 'button' : undefined"
                :tabindex="item.drillable ? 0 : undefined"
                @click="item.drillable && openDrill(card.domain, item)"
                @keydown.enter.prevent="item.drillable && openDrill(card.domain, item)"
                @keydown.space.prevent="item.drillable && openDrill(card.domain, item)"
              >
                <b>{{ item.value }}</b>
                <span>{{ item.label }} <small>({{ item.abbr }})</small></span>
              </div>
            </div>
          </article>
        </div>
        <div v-else class="ps-empty">{{ translate('player.noStatsForGameMode') }}</div>
      </div>

      <div v-else-if="dimension === 'bySeason'" class="ps-season">
        <template v-if="seasonTables.length">
          <section v-for="table in seasonTables" :key="table.domain" class="ps-table-block">
            <h4>{{ translate(table.titleKey) }}</h4>
            <div class="ps-table-scroll">
              <table class="ps-table">
                <thead>
                  <tr>
                    <th>{{ translate('player.seasonEventColumn') }}</th>
                    <th>{{ translate('player.seasonTeamColumn') }}</th>
                    <th v-for="col in table.columns" :key="col.key">{{ col.label }}<small> {{ col.abbr }}</small></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in table.rows" :key="row.eventId">
                    <td class="ps-season-cell">{{ seasonLabel(row) }}</td>
                    <td>{{ row.teamNames || '—' }}</td>
                    <td v-for="col in table.columns" :key="col.key">{{ col.cell(row) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>
        <div v-else class="ps-empty">{{ translate('player.noSeasonData') }}</div>
      </div>

      <div v-else class="ps-gamelog">
        <div v-if="gameLogRows.length" class="ps-table-scroll">
          <table class="ps-table">
            <thead>
              <tr>
                <th>{{ translate('player.date') }}</th>
                <th>{{ translate('player.event') }}</th>
                <th>{{ translate('player.team') }}</th>
                <th>{{ translate('player.score') }}</th>
                <th>{{ translate('player.battingShort') }}</th>
                <th>{{ translate('player.pitchingShort') }}</th>
                <th>{{ translate('player.fieldingShort') }}</th>
                <th>{{ translate('player.detail') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in gameLogRows" :key="`${row.gameId}-${row.teamId}`">
                <td>{{ row.gameday || '—' }}</td>
                <td>{{ row.eventName || '—' }}</td>
                <td>{{ row.teamName || '—' }}</td>
                <td>{{ scoreText(row) }}</td>
                <td>{{ battingLine(row.batting) }}</td>
                <td>{{ pitchingLine(row.pitching) }}</td>
                <td>{{ fieldingLine(row.fielding) }}</td>
                <td>
                  <button v-if="row.gameId && row.eventId" type="button" class="ps-link" @click="openGame(row)">{{ translate('player.detail') }}</button>
                  <span v-else>—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="ps-empty">{{ translate('player.noGameLog') }}</div>
      </div>
    </template>

    <el-dialog v-model="drill.open" :title="drillTitle" width="min(860px, 94vw)" append-to-body>
      <div class="ps-table-scroll">
        <table class="ps-table">
          <thead>
            <tr>
              <th>{{ translate('player.statDrill.colDate') }}</th>
              <th>{{ translate('player.statDrill.colEvent') }}</th>
              <th>{{ translate('player.statDrill.colTeam') }}</th>
              <th>{{ translate('player.statDrill.colScore') }}</th>
              <th>{{ translate('player.statDrill.colSide') }}</th>
              <th>{{ translate('player.statDrill.colValue') }}</th>
              <th>{{ translate('player.statDrill.viewGame') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in drill.rows" :key="`${row.gameId}-${index}`">
              <td>{{ row.gameday || '—' }}</td>
              <td>{{ row.eventName || '—' }}</td>
              <td>{{ row.teamName || '—' }}</td>
              <td>{{ scoreText(row) }}</td>
              <td>{{ row.isHome ? translate('player.statDrill.sideHome') : translate('player.statDrill.sideAway') }}</td>
              <td>{{ drillCell(row.metricValue) }}</td>
              <td>
                <button v-if="row.gameId && row.eventId" type="button" class="ps-link" @click="openGame(row)">{{ translate('player.statDrill.viewGame') }}</button>
                <span v-else>—</span>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="!drill.loading && !drill.rows.length" class="ps-empty">{{ drill.error || translate('player.statDrill.empty') }}</div>
        <div v-else-if="drill.loading" class="ps-empty">…</div>
      </div>
      <div v-if="drill.total > drill.pageSize" class="ps-drill-pager">
        <el-pagination
          small
          background
          layout="prev, pager, next"
          :total="drill.total"
          :page-size="drill.pageSize"
          :current-page="drill.page"
          @current-change="loadDrill"
        />
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { clubhouseApi, publicClubhouseApi } from '../../api/clubhouse';
import { formatInningsPitched } from '../../utils/inningsFormat';
import { useTenantRouter } from '../../composables/useTenantRouter';

const props = defineProps({
  playerId: { type: Number, default: 0 },
  publicPlayerId: { type: Number, default: 0 },
  targetPlayerId: { type: Number, default: 0 },
  readonlyView: { type: Boolean, default: false },
  scopeParams: { type: Object, default: () => ({}) },
  scopeLabel: { type: String, default: '' }
});

const { t: translate } = useI18n();
const router = useRouter();
const { tenantCode } = useTenantRouter();

const TABS = [
  { key: 'career', labelKey: 'player.dimensionCareer' },
  { key: 'bySeason', labelKey: 'player.dimensionBySeason' },
  { key: 'gameLog', labelKey: 'player.dimensionGameLog' }
];

const dimension = ref('career');
const payload = ref(null);
const loading = ref(false);
const error = ref('');

function numberValue(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function formatRate(value, digits) {
  if (value == null || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(digits);
}

function formatCount(value) {
  return value == null || value === '' ? '—' : String(value);
}

function formatInnings(value) {
  return formatInningsPitched(Number(value));
}

function battingBbHp(row) {
  if (row.bbHp != null) return row.bbHp;
  return numberValue(row.bb) + numberValue(row.ibb) + numberValue(row.hbp);
}

function battingSingles(row) {
  if (row.singles != null) return row.singles;
  return Math.max(0, numberValue(row.h) - numberValue(row.doubles) - numberValue(row.triples)
    - numberValue(row.hr) - numberValue(row.insideParkHr));
}

function pitchingBbHp(row) {
  if (row.pitchBbHp != null) return row.pitchBbHp;
  return numberValue(row.pitchBb) + numberValue(row.pitchIbb) + numberValue(row.pitchHbp);
}

function pitchingAtBats(row) {
  if (row.pitchAb != null) return row.pitchAb;
  return Math.max(0, numberValue(row.pitchBf) - numberValue(row.pitchBb)
    - numberValue(row.pitchIbb) - numberValue(row.pitchHbp));
}

const BATTING_METRICS = [
  { key: 'GP', labelKey: 'player.careerBat.gp', abbr: 'GP', drill: 'gp', value: (r) => formatCount(r.gp), kind: 'int' },
  { key: 'PA', labelKey: 'player.careerBat.pa', abbr: 'PA', drill: 'pa', value: (r) => formatCount(r.pa), kind: 'int' },
  { key: 'AB', labelKey: 'player.careerBat.ab', abbr: 'AB', drill: 'ab', value: (r) => formatCount(r.ab), kind: 'int' },
  { key: 'AVG', labelKey: 'player.careerBat.avg', abbr: 'AVG', drill: 'avg', value: (r) => formatRate(r.avg, 3), kind: 'rate' },
  { key: 'OBP', labelKey: 'player.careerBat.obp', abbr: 'OBP', drill: 'obp', value: (r) => formatRate(r.obp, 3), kind: 'rate' },
  { key: 'SLG', labelKey: 'player.careerBat.slg', abbr: 'SLG', drill: 'slg', value: (r) => formatRate(r.slg, 3), kind: 'rate' },
  { key: 'OPS', labelKey: 'player.careerBat.ops', abbr: 'OPS', drill: 'ops', value: (r) => formatRate(r.ops, 3), kind: 'rate' },
  { key: 'H', labelKey: 'player.careerBat.h', abbr: 'H', drill: 'h', value: (r) => formatCount(r.h), kind: 'int' },
  { key: '1B', labelKey: 'player.careerBat.singles', abbr: '1B', drill: 'singles', value: (r) => formatCount(battingSingles(r)), kind: 'int' },
  { key: '2B', labelKey: 'player.careerBat.doubles', abbr: '2B', drill: 'doubles', value: (r) => formatCount(r.doubles), kind: 'int' },
  { key: '3B', labelKey: 'player.careerBat.triples', abbr: '3B', drill: 'triples', value: (r) => formatCount(r.triples), kind: 'int' },
  { key: 'HR', labelKey: 'player.careerBat.hr', abbr: 'HR', drill: 'hr', value: (r) => formatCount(r.hr), kind: 'int' },
  { key: 'IPHR', labelKey: 'player.careerBat.iphr', abbr: 'IPHR', drill: 'insideParkHr', value: (r) => formatCount(r.insideParkHr ?? 0), kind: 'int' },
  { key: 'SH+SF', labelKey: 'player.careerBat.shSf', abbr: 'SH+SF', drill: 'shSf', value: (r) => formatCount(numberValue(r.sh) + numberValue(r.sf)), kind: 'int' },
  { key: 'TB', labelKey: 'player.careerBat.tb', abbr: 'TB', drill: 'tb', value: (r) => formatCount(r.tb), kind: 'int' },
  { key: 'RBI', labelKey: 'player.careerBat.rbi', abbr: 'RBI', drill: 'rbi', value: (r) => formatCount(r.rbi), kind: 'int' },
  { key: 'R', labelKey: 'player.careerBat.r', abbr: 'R', drill: 'r', value: (r) => formatCount(r.r), kind: 'int' },
  { key: 'SB', labelKey: 'player.careerBat.sb', abbr: 'SB', drill: 'sb', value: (r) => formatCount(r.sb), kind: 'int' },
  { key: 'CS', labelKey: 'player.careerBat.cs', abbr: 'CS', drill: 'cs', value: (r) => formatCount(r.cs), kind: 'int' },
  { key: 'BB+HP', labelKey: 'player.careerBat.bbHp', abbr: 'BB+HP', drill: 'bbHp', value: (r) => formatCount(battingBbHp(r)), kind: 'int' },
  { key: 'SO', labelKey: 'player.careerBat.so', abbr: 'SO', drill: 'so', value: (r) => formatCount(r.so), kind: 'int' }
];

const PITCHING_METRICS = [
  { key: 'GP', labelKey: 'player.careerPitch.gp', abbr: 'GP', drill: 'gp', value: (r) => formatCount(r.gp), kind: 'int' },
  { key: 'IP', labelKey: 'player.careerPitch.ip', abbr: 'IP', drill: 'ip', value: (r) => formatInnings(r.ip), kind: 'ip' },
  { key: 'ERA', labelKey: 'player.careerPitch.era', abbr: 'ERA', drill: 'era', value: (r) => formatRate(r.era, 2), kind: 'rate' },
  { key: 'WHIP', labelKey: 'player.careerPitch.whip', abbr: 'WHIP', drill: 'whip', value: (r) => formatRate(r.whip, 2), kind: 'rate' },
  { key: 'BF', labelKey: 'player.careerPitch.pitchBf', abbr: 'BF', drill: 'pitchBf', value: (r) => formatCount(r.pitchBf ?? 0), kind: 'int' },
  { key: 'AB', labelKey: 'player.careerPitch.pitchAb', abbr: 'AB', drill: 'pitchAb', value: (r) => formatCount(pitchingAtBats(r)), kind: 'int' },
  { key: 'GG', labelKey: 'player.careerPitch.ggComplete', abbr: 'CG', drill: 'cg', value: (r) => formatCount(r.cg), kind: 'int' },
  { key: 'PG', labelKey: 'player.careerPitch.pgShutout', abbr: 'SHO', drill: 'pg', value: (r) => formatCount(r.pg), kind: 'int' },
  { key: 'H', labelKey: 'player.careerPitch.pitchH', abbr: 'H', drill: 'pitchH', value: (r) => formatCount(r.pitchH), kind: 'int' },
  { key: 'HR', labelKey: 'player.careerPitch.pitchHr', abbr: 'HR', drill: 'pitchHr', value: (r) => formatCount(r.pitchHr), kind: 'int' },
  { key: 'IPHR', labelKey: 'player.careerPitch.pitchInsideParkHr', abbr: 'IPHR', drill: 'pitchInsideParkHr', value: (r) => formatCount(r.pitchInsideParkHr ?? 0), kind: 'int' },
  { key: 'BB+HP', labelKey: 'player.careerPitch.bbHp', abbr: 'BB+HP', drill: 'pitchBbHp', value: (r) => formatCount(pitchingBbHp(r)), kind: 'int' },
  { key: 'SO', labelKey: 'player.careerPitch.so', abbr: 'SO', drill: 'pitchSo', value: (r) => formatCount(r.pitchSo), kind: 'int' },
  { key: 'WP', labelKey: 'player.careerPitch.wp', abbr: 'WP', drill: 'wp', value: (r) => formatCount(r.wp), kind: 'int' },
  { key: 'BK', labelKey: 'player.careerPitch.bk', abbr: 'BK', drill: 'bk', value: (r) => formatCount(r.bk), kind: 'int' }
];

const FIELDING_METRICS = [
  { key: 'GP', labelKey: 'player.careerFld.gp', abbr: 'GP', drill: 'gp', value: (r) => formatCount(r.gp), kind: 'int' },
  { key: 'INN', labelKey: 'player.careerFld.inn', abbr: 'INN', drill: 'inn', value: (r) => formatInnings(r.inn ?? 0), kind: 'inn' },
  { key: 'TC', labelKey: 'player.careerFld.tc', abbr: 'TC', drill: 'tc', value: (r) => formatCount(r.tc), kind: 'int' },
  { key: 'PO', labelKey: 'player.careerFld.po', abbr: 'PO', drill: 'po', value: (r) => formatCount(r.po), kind: 'int' },
  { key: 'A', labelKey: 'player.careerFld.a', abbr: 'A', drill: 'a', value: (r) => formatCount(r.a), kind: 'int' },
  { key: 'E', labelKey: 'player.careerFld.e', abbr: 'E', drill: 'e', value: (r) => formatCount(r.e), kind: 'int' },
  { key: 'TC%', labelKey: 'player.careerFld.tcPct', abbr: 'FPCT', drill: 'tcPct', value: (r) => (r.tcPct == null || r.tcPct === '' ? '—' : String(r.tcPct)), kind: 'pct' },
  { key: 'PB', labelKey: 'player.careerFld.pb', abbr: 'PB', drill: 'pb', value: (r) => formatCount(r.pb ?? 0), kind: 'int' },
  { key: 'CS', labelKey: 'player.careerFld.catcherCs', abbr: 'CS', drill: 'catcherCs', value: (r) => formatCount(r.catcherCs ?? 0), kind: 'int' }
];

const DOMAIN_CONFIG = {
  batting: {
    titleKey: 'player.statCardBatting',
    hasData: (row) => row && (numberValue(row.ab) > 0 || numberValue(row.pa) > 0),
    metrics: BATTING_METRICS
  },
  pitching: {
    titleKey: 'player.statCardPitching',
    hasData: (row) => row && numberValue(row.ip) > 0,
    metrics: PITCHING_METRICS
  },
  fielding: {
    titleKey: 'player.statCardFielding',
    hasData: (row) => row && ['gp', 'inn', 'tc', 'po', 'a', 'e', 'pb', 'catcherCs'].some((key) => numberValue(row[key]) > 0),
    metrics: FIELDING_METRICS
  }
};

const careerCards = computed(() => {
  const stats = payload.value?.stats || {};
  return Object.entries(DOMAIN_CONFIG).flatMap(([domain, config]) => {
    const row = stats[domain] || {};
    if (!config.hasData(row)) return [];
    return [{
      domain,
      titleKey: config.titleKey,
      items: config.metrics.map((metric) => {
        const value = metric.value(row);
        const emptyPct = metric.kind === 'pct' && (value === '—' || value === '0' || value === '0.0%');
        return {
          key: metric.key,
          abbr: metric.abbr,
          label: translate(metric.labelKey),
          value,
          drill: metric.drill,
          kind: metric.kind,
          drillable: Boolean(metric.drill) && !emptyPct
        };
      })
    }];
  });
});

function seasonLabel(row) {
  return translate('player.seasonBlock', {
    season: row.season || '—',
    event: row.eventName || translate('player.unnamedEvent')
  });
}

const seasonTables = computed(() => {
  const rows = payload.value?.bySeason || [];
  return Object.entries(DOMAIN_CONFIG).flatMap(([domain, config]) => {
    const domainRows = rows.filter((row) => config.hasData(row?.[domain]));
    if (!domainRows.length) return [];
    return [{
      domain,
      titleKey: config.titleKey,
      rows: domainRows,
      columns: config.metrics.map((metric) => ({
        key: metric.key,
        abbr: metric.abbr,
        label: translate(metric.labelKey),
        cell: (row) => metric.value(row[domain] || {})
      }))
    }];
  });
});

const gameLogRows = computed(() => payload.value?.gameLog || []);

function scoreText(row) {
  return `${row.homeScore ?? '–'} - ${row.awayScore ?? '–'}`;
}

function battingLine(batting) {
  if (!batting || (numberValue(batting.pa) === 0 && numberValue(batting.ab) === 0)) return '—';
  let text = `${batting.h ?? 0}-${batting.ab ?? 0}`;
  if (numberValue(batting.rbi) > 0) text += `, ${batting.rbi} RBI`;
  if (numberValue(batting.hr) > 0) text += `, ${batting.hr} HR`;
  return text;
}

function pitchingLine(pitching) {
  if (!pitching || numberValue(pitching.ip) === 0) return '—';
  let text = `${formatInnings(pitching.ip)} IP, ${pitching.er ?? 0} ER`;
  if (numberValue(pitching.w) > 0) text += ', W';
  if (numberValue(pitching.l) > 0) text += ', L';
  return text;
}

function fieldingLine(fielding) {
  if (!fielding) return '—';
  const hasChances = numberValue(fielding.tc) > 0 || numberValue(fielding.po) > 0 || numberValue(fielding.a) > 0;
  const innings = numberValue(fielding.inn) > 0 ? formatInnings(fielding.inn) : '';
  if (!hasChances && !innings) return '—';
  const parts = [];
  if (innings) parts.push(`${innings} INN`);
  if (hasChances || numberValue(fielding.e) > 0) parts.push(`TC ${fielding.tc ?? 0}, E ${fielding.e ?? 0}`);
  return parts.join(', ');
}

const drill = reactive({
  open: false,
  domain: '',
  metric: '',
  label: '',
  kind: 'int',
  page: 1,
  pageSize: 20,
  total: 0,
  rows: [],
  loading: false,
  error: ''
});
const drillTitle = computed(() => [drill.label, translate('player.statDrill.titleSuffix')].filter(Boolean).join(' · '));
let drillSeq = 0;

function drillCell(value) {
  if (value == null || value === '') return '—';
  if (drill.kind === 'ip' || drill.kind === 'inn') {
    const num = Number(value);
    return Number.isFinite(num) ? formatInnings(num) : String(value);
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
  }
  return String(value);
}

function scopeQuery() {
  const scope = props.scopeParams || {};
  return {
    teamId: scope.teamId || null,
    leagueId: scope.leagueId || null,
    eventId: scope.eventId || null,
    gameMode: scope.gameMode || ''
  };
}

async function loadDrill(page = drill.page) {
  if (!drill.domain || !drill.metric) return;
  drill.page = page;
  drill.loading = true;
  drill.error = '';
  const seq = ++drillSeq;
  try {
    const params = { metric: drill.metric, page: drill.page, pageSize: drill.pageSize, ...scopeQuery() };
    const result = props.readonlyView
      ? await publicClubhouseApi.playerStatsDrillDown(props.publicPlayerId, drill.domain, params)
      : await clubhouseApi.playerStatsDrillDown(drill.domain, params, props.targetPlayerId);
    if (seq !== drillSeq) return;
    drill.rows = result?.list || [];
    drill.total = Number(result?.total) || 0;
  } catch (err) {
    if (seq !== drillSeq) return;
    drill.rows = [];
    drill.total = 0;
    drill.error = err?.message || translate('player.statDrill.loadError');
  } finally {
    if (seq === drillSeq) drill.loading = false;
  }
}

function openDrill(domain, item) {
  if (!item.drill) return;
  drill.open = true;
  drill.domain = domain;
  drill.metric = item.drill;
  drill.label = item.label;
  drill.kind = item.kind || 'int';
  drill.page = 1;
  drill.pageSize = 20;
  drill.total = 0;
  drill.rows = [];
  drill.error = '';
  loadDrill(1);
}

function gameRoute(row) {
  const params = {
    tenantCode: tenantCode.value,
    eventId: String(row.eventId),
    gameId: String(row.gameId)
  };
  const query = props.playerId ? { hp: String(props.playerId) } : {};
  return { name: 'PortalGameDetail', params, query };
}

function openGame(row) {
  if (!row.gameId || !row.eventId) return;
  drill.open = false;
  router.push(gameRoute(row));
}

let loadSeq = 0;
async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  error.value = '';
  try {
    const params = scopeQuery();
    const result = props.readonlyView
      ? await publicClubhouseApi.playerStats(props.publicPlayerId, params)
      : await clubhouseApi.playerStats(params, props.targetPlayerId);
    if (seq !== loadSeq) return;
    payload.value = result || null;
  } catch (err) {
    if (seq !== loadSeq) return;
    payload.value = null;
    error.value = err?.message || translate('clubhouse.modules.playerStats.loadFailed');
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

watch(
  () => [
    props.scopeParams?.teamId,
    props.scopeParams?.leagueId,
    props.scopeParams?.eventId,
    props.scopeParams?.gameMode,
    props.readonlyView,
    props.publicPlayerId,
    props.targetPlayerId,
    props.playerId
  ],
  () => {
    drill.open = false;
    load();
  },
  { immediate: true }
);
</script>

<style scoped>
.ps-module { min-width: 0; }
.ps-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.ps-head .kicker { display: block; font-size: 10px; font-weight: 700; letter-spacing: .16em; color: var(--bs-text-muted); }
.ps-head h3 { margin: 5px 0 0; font-family: var(--bs-font-serif); font-size: 19px; line-height: 1.2; color: var(--bs-ink); }
.ps-head h3 small { margin-left: 6px; font-family: var(--bs-font-sans); font-size: 11px; font-weight: 400; color: var(--bs-text-muted); }
.ps-tabs { display: inline-flex; padding: 2px; border: 1px solid var(--bs-hairline); border-radius: 999px; background: var(--bs-surface-soft); }
.ps-tab { padding: 5px 14px; border: 0; border-radius: 999px; background: none; font-family: var(--bs-font-sans); font-size: 12px; color: var(--bs-text-muted); cursor: pointer; }
.ps-tab.is-active { background: var(--bs-surface); color: var(--bs-ink); font-weight: 700; box-shadow: var(--bs-shadow-sm); }
.ps-hint { margin: 10px 0 0; font-size: 11px; color: var(--bs-text-muted); }
.ps-empty { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 26px 0; font-size: 12px; color: var(--bs-text-muted); }
.ps-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; margin-top: 10px; }
.ps-card { min-width: 0; padding: 13px 14px; border: 1px solid var(--bs-hairline-soft); border-radius: 12px; background: var(--bs-surface-soft); }
.ps-card h4 { margin: 0 0 10px; font-size: 13px; color: var(--bs-ink); }
.ps-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 7px; }
.ps-item { display: flex; flex-direction: column; gap: 2px; padding: 6px 8px; border: 1px solid transparent; border-radius: 8px; background: var(--bs-surface); }
.ps-item.is-drillable { cursor: pointer; }
.ps-item.is-drillable:hover, .ps-item.is-drillable:focus-visible { border-color: var(--bs-accent); outline: none; }
.ps-item b { font-family: var(--bs-font-num); font-size: 15px; line-height: 1.15; color: var(--bs-ink); }
.ps-item span { font-size: 10px; color: var(--bs-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ps-item small { font-family: var(--bs-font-num); color: var(--bs-text-faint); }
.ps-season, .ps-gamelog { margin-top: 10px; }
.ps-table-block + .ps-table-block { margin-top: 14px; }
.ps-table-block h4 { margin: 0 0 6px; font-size: 12px; color: var(--bs-ink); }
.ps-table-scroll { overflow-x: auto; max-width: 100%; }
.ps-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ps-table th, .ps-table td { padding: 7px 9px; border-bottom: 1px solid var(--bs-hairline-soft); text-align: left; white-space: nowrap; }
.ps-table th { font-size: 11px; font-weight: 700; color: var(--bs-text-muted); background: var(--bs-surface-soft); }
.ps-table th small { font-family: var(--bs-font-num); font-weight: 400; color: var(--bs-text-faint); }
.ps-table td { color: var(--bs-text); }
.ps-table .ps-season-cell { font-weight: 600; color: var(--bs-ink); }
.ps-link { padding: 0; border: 0; background: none; color: var(--bs-accent-ink); font-size: 12px; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
.ps-drill-pager { display: flex; justify-content: flex-end; margin-top: 12px; }
@media (max-width: 720px) {
  .ps-cards { grid-template-columns: 1fr; }
  .ps-grid { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); }
}
</style>
