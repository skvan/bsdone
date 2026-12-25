<template>
  <div class="my-team-page qr-page">
    <div class="my-team-shell">
      <!-- 资格确认中 -->
      <div v-if="checking" class="my-team-checking" role="status">
        <span class="my-team-checking__pulse" aria-hidden="true"></span>
        <span>{{ t('portal.myTeam.quickRecord.checking') }}</span>
      </div>

      <!-- 球队清单加载失败 -->
      <div v-else-if="teamsState === 'error'" class="my-team-state" data-testid="qr-teams-error">
        <el-empty :description="t('portal.myTeam.quickRecord.loadTeamsFailed')">
          <el-button type="primary" @click="loadTeams">{{ t('common.retry') }}</el-button>
        </el-empty>
      </div>

      <!-- my-managed 回空（含 code=1000 no_data）：空态，不报错 -->
      <div v-else-if="teamsState === 'empty'" class="my-team-state" data-testid="qr-empty">
        <div class="my-team-empty-card">
          <p class="my-team-empty-card__kicker">MY TEAM · QUICK RECORD</p>
          <h2 class="my-team-empty-card__title">{{ t('portal.myTeam.quickRecord.emptyTeams') }}</h2>
          <p class="my-team-empty-card__desc">{{ t('portal.myTeam.quickRecord.emptyTeamsDesc') }}</p>
          <el-button type="primary" plain @click="goClubhouse">{{ t('portal.myTeam.nav.myClubhouse') }}</el-button>
        </div>
      </div>

      <!-- 主视图：仅「我方球队」侧三大块（私人口径） -->
      <template v-else-if="selectedTeam">
        <header class="my-team-hero qr-hero">
          <div class="my-team-hero__text">
            <router-link class="qr-back" :to="backTo" data-testid="qr-back-link">
              ← {{ t('portal.myTeam.quickRecord.back') }}
            </router-link>
            <p class="my-team-hero__kicker">BS BALL · MY TEAM · QUICK RECORD</p>
            <h1 class="my-team-hero__title">{{ t('portal.myTeam.quickRecord.title') }}</h1>
            <p class="my-team-hero__lead">{{ t('portal.myTeam.quickRecord.lead') }}</p>
          </div>
          <div class="my-team-hero__actions">
            <span
              class="qr-team-chip"
              :title="t('portal.myTeam.quickRecord.teamTag')"
              data-testid="qr-team-tag"
            >{{ selectedTeam.name }}</span>
          </div>
        </header>

        <!-- 球队切换器：清单唯一来源 GET /team/my-managed；默认选第一队（或 query.teamId） -->
        <nav
          class="my-team-switcher"
          data-testid="qr-team-switcher"
          :aria-label="t('portal.myTeam.quickRecord.switchTeam')"
        >
          <button
            v-for="team in teams"
            :key="team.id"
            type="button"
            class="my-team-pill"
            :class="{ 'is-active': Number(team.id) === Number(selectedTeamId) }"
            :data-testid="`qr-team-option-${team.id}`"
            :aria-pressed="Number(team.id) === Number(selectedTeamId)"
            @click="selectTeam(team.id)"
          >
            <span class="my-team-pill__name">{{ team.name }}</span>
            <span v-if="team.shortName" class="my-team-pill__short">{{ team.shortName }}</span>
          </button>
        </nav>

        <div class="qr-sections">
          <!-- ①② 快速记录场次 + 我方球员数据：合并为单个 MyTeamStatsPanel 实例（m-1 方案 A）：
               同时 showGames+showStats → private-games 只请求一次，赛事/年份筛选下拉选项完整；
               ② 分区标题经 #stats-head 插槽插入场次区与数据区之间（三大区块 testid 保持齐备） -->
          <section class="my-team-body qr-section" data-testid="qr-section-games">
            <header class="qr-section__head">
              <div class="qr-section__intro">
                <h2 class="qr-section__title">{{ t('portal.myTeam.quickRecord.sections.games') }}</h2>
                <p class="qr-section__desc">{{ t('portal.myTeam.quickRecord.sections.gamesDesc') }}</p>
              </div>
              <span
                class="qr-section__team"
                :title="t('portal.myTeam.quickRecord.teamTag')"
                data-testid="qr-section-games-team"
              >{{ selectedTeam.name }}</span>
            </header>
            <MyTeamStatsPanel
              :team="selectedTeam"
              view-mode="private"
              :private-only="true"
              :show-games="true"
              :show-stats="true"
              :show-team-tag="true"
              @open-detail="openDetail"
            >
              <template #stats-head>
                <header
                  class="qr-section__head qr-section__head--sub"
                  data-testid="qr-section-stats"
                >
                  <div class="qr-section__intro">
                    <h2 class="qr-section__title">{{ t('portal.myTeam.quickRecord.sections.stats') }}</h2>
                    <p class="qr-section__desc">{{ t('portal.myTeam.quickRecord.sections.statsDesc') }}</p>
                  </div>
                  <span
                    class="qr-section__team"
                    :title="t('portal.myTeam.quickRecord.teamTag')"
                    data-testid="qr-section-stats-team"
                  >{{ selectedTeam.name }}</span>
                </header>
              </template>
            </MyTeamStatsPanel>
          </section>

          <!-- ③ 球员生涯 / 近期 / 成长曲线 -->
          <section class="my-team-body qr-section" data-testid="qr-section-growth">
            <header class="qr-section__head">
              <div class="qr-section__intro">
                <h2 class="qr-section__title">{{ t('portal.myTeam.quickRecord.sections.growth') }}</h2>
                <p class="qr-section__desc">{{ t('portal.myTeam.quickRecord.sections.growthDesc') }}</p>
              </div>
              <span
                class="qr-section__team"
                :title="t('portal.myTeam.quickRecord.teamTag')"
                data-testid="qr-section-growth-team"
              >{{ selectedTeam.name }}</span>
            </header>
            <MyTeamPlayerGrowthPanel :team="selectedTeam" />
          </section>
        </div>
      </template>

      <!-- 单人明细：复用 PlayerDetailContent（el-drawer，尺寸按视口切换） -->
      <el-drawer
        v-model="detailVisible"
        :title="detailPlayer?.name || t('portal.myTeam.detail.title')"
        :size="detailDrawerSize"
        direction="rtl"
        class="my-team-detail-drawer"
        destroy-on-close
      >
        <div v-if="detailPlayer" class="my-team-detail">
          <div class="my-team-detail__bar">
            <el-button link type="primary" @click="openDetailPortalPage">{{ t('portal.myTeam.detail.openPortal') }} →</el-button>
          </div>
          <PlayerDetailContent
            :player="detailPlayer"
            :team="detailTeam"
            :league="detailLeague"
            :highlights="[]"
            :histories="[]"
            :default-avatar-img="defaultAvatar"
            :team-link-to="detailTeam ? portalPath(`teams/${detailTeam.id}`) : ''"
          />
        </div>
        <el-skeleton v-else :rows="8" animated />
      </el-drawer>
    </div>
  </div>
</template>

<script setup>
// #770：PortalMyTeamQuickRecord —— MY TEAM 快速记录独立门户页（/:tenantCode/my-team/quick-record）
// 资格闸门：与 MY TEAM 主页同口径（useMyTeamAccess().refresh() 后 !eligible → 导 /me）。
// 页面只展示「我方球队」侧私人口径三大块：
//   ① 快速记录场次 + ② 我方球员数据（合并为单个 MyTeamStatsPanel：viewMode=private、privateOnly、
//      showGames+showStats 同时开启——private-games 只请求一次，赛事/年份筛选选项完整；
//      ② 分区标题经 #stats-head 插槽插入；statsScope=private 固定，打击/投球/守备三 tab）
//   ③ 球员生涯/近期/成长曲线（MyTeamPlayerGrowthPanel：private-player-game-log + echarts）
// 管理域读取均经 business.js 显式带 X-Scope-Context: manage；球队切换器唯一权威来源 GET /team/my-managed。
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import MyTeamStatsPanel from '../../components/portal/myteam/MyTeamStatsPanel.vue';
import MyTeamPlayerGrowthPanel from '../../components/portal/myteam/MyTeamPlayerGrowthPanel.vue';
import PlayerDetailContent from '../../components/admin/PlayerDetailContent.js';
import { myManagedTeams, playerApi, teamApi, leagueApi } from '../../api/business';
import { useMyTeamAccess } from '../../composables/useMyTeamAccess';
import { useTenantRouter } from '../../composables/useTenantRouter';
import { DEFAULT_AVATAR_SVG_PATH } from '../../utils/placeholderAssets';
import '../../styles/my-team.css';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { portalPath } = useTenantRouter();
const { eligible, refresh } = useMyTeamAccess();

const defaultAvatar = DEFAULT_AVATAR_SVG_PATH;
const checking = ref(true);
const teamsState = ref('loading'); // loading | ready | error | empty
const teams = ref([]);
const selectedTeamId = ref(null);

const detailVisible = ref(false);
const detailPlayer = ref(null);
const detailTeam = ref(null);
const detailLeague = ref(null);
const detailDrawerSize = computed(() =>
  typeof window !== 'undefined' && window.innerWidth < 768 ? '100%' : '860px'
);

const selectedTeam = computed(
  () => teams.value.find((x) => Number(x.id) === Number(selectedTeamId.value)) ?? null
);

const backTo = computed(() => ({
  path: portalPath('my-team'),
  query: route.query.teamId ? { teamId: route.query.teamId } : {}
}));

async function loadTeams() {
  teamsState.value = 'loading';
  const list = await myManagedTeams();
  if (list == null) {
    teamsState.value = 'error';
    return;
  }
  teams.value = list;
  if (!list.length) {
    teamsState.value = 'empty';
    return;
  }
  const fromQuery = Number(route.query.teamId);
  const hit = list.find((x) => Number(x.id) === fromQuery);
  selectedTeamId.value = hit ? hit.id : list[0].id;
  teamsState.value = 'ready';
}

function selectTeam(id) {
  if (Number(id) === Number(selectedTeamId.value)) return;
  selectedTeamId.value = id;
  router.replace({ query: { ...route.query, teamId: String(id) } });
}

function goClubhouse() {
  router.push(portalPath('me'));
}

async function openDetail(playerId) {
  detailVisible.value = true;
  detailPlayer.value = null;
  detailTeam.value = null;
  detailLeague.value = null;
  const player = await playerApi.get(playerId);
  if (!player) {
    detailVisible.value = false;
    return;
  }
  detailPlayer.value = player;
  if (player.teamId != null) {
    detailTeam.value = await teamApi.get(player.teamId);
    if (detailTeam.value?.leagueId != null) {
      detailLeague.value = await leagueApi.get(detailTeam.value.leagueId);
    }
  }
}

function openDetailPortalPage() {
  if (detailPlayer.value?.id == null) return;
  detailVisible.value = false;
  router.push(portalPath(`players/${detailPlayer.value.id}/clubhouse`));
}

onMounted(async () => {
  await refresh();
  if (!eligible.value) {
    // 无资格（含旧会话刷新后仍无资格）：导我的主场，与 PortalEntry / PortalMyTeam 同口径
    await router.replace(portalPath('me'));
    return;
  }
  checking.value = false;
  await loadTeams();
});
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
  animation: my-team-pulse 1.2s ease-in-out infinite;
}
@keyframes my-team-pulse {
  0%, 100% { opacity: 0.35; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1); }
}
.my-team-state {
  padding: var(--bs-space-2xl) 0;
}
.my-team-empty-card {
  max-width: 560px;
  margin: 0 auto;
  padding: var(--bs-space-3xl) var(--bs-space-2xl);
  text-align: center;
  border-radius: var(--bs-radius-xl);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
}
.my-team-empty-card__kicker {
  margin: 0 0 var(--bs-space-sm);
  font-family: var(--bs-font-num);
  font-size: 11px;
  letter-spacing: 3px;
  color: var(--bs-accent-ink);
}
.my-team-empty-card__title {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 24px;
  font-weight: 700;
  color: var(--bs-ink);
}
.my-team-empty-card__desc {
  margin: var(--bs-space-sm) 0 var(--bs-space-xl);
  font-size: 13px;
  line-height: 1.8;
  color: var(--bs-text-muted);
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
  animation: my-team-rise 0.45s ease both;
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
.qr-back {
  display: inline-block;
  margin-bottom: var(--bs-space-sm);
  color: var(--bs-on-hero);
  font-size: 12px;
  letter-spacing: 0.5px;
  text-decoration: none;
  opacity: 0.82;
  transition: opacity var(--bs-motion-fast) var(--bs-ease-out);
}
.qr-back:hover {
  opacity: 1;
  text-decoration: underline;
}
.qr-back:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
  border-radius: var(--bs-radius-xs);
}
.qr-team-chip {
  display: inline-flex;
  align-items: center;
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

/* ---- 球队切换器 ---- */
.my-team-switcher {
  display: flex;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  margin: var(--bs-space-lg) 0;
}
.my-team-pill {
  display: inline-flex;
  align-items: baseline;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-xs) var(--bs-space-lg);
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  color: var(--bs-text);
  cursor: pointer;
  font-family: var(--bs-font-sans);
  transition: border-color var(--bs-motion-fast) var(--bs-ease-out), background var(--bs-motion-fast) var(--bs-ease-out), box-shadow var(--bs-motion-fast) var(--bs-ease-out);
}
.my-team-pill:hover {
  border-color: var(--bs-accent);
  box-shadow: var(--bs-shadow-sm);
}
.my-team-pill:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.my-team-pill.is-active {
  background: var(--bs-accent-soft);
  border-color: var(--bs-accent);
}
.my-team-pill__name {
  font-family: var(--bs-font-serif);
  font-size: 15px;
  font-weight: 700;
  color: var(--bs-ink);
  letter-spacing: 1px;
}
.my-team-pill.is-active .my-team-pill__name {
  color: var(--bs-accent-ink);
}
.my-team-pill__short {
  font-family: var(--bs-font-num);
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--bs-text-faint);
}

/* ---- 三分区 ---- */
.qr-sections {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-lg);
}
.my-team-body {
  border-radius: var(--bs-radius-xl);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
  padding: var(--bs-space-lg) var(--bs-space-xl) var(--bs-space-xl);
  animation: my-team-rise 0.5s ease both;
  animation-delay: 0.08s;
}
.qr-section__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--bs-space-md);
}
.qr-section__head--sub {
  margin-top: var(--bs-space-xl);
  padding-top: var(--bs-space-lg);
  border-top: 1px solid var(--bs-hairline);
}
.qr-section__intro {
  min-width: 0;
}
.qr-section__title {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--bs-ink);
}
.qr-section__desc {
  margin: var(--bs-space-xxs) 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--bs-text-muted);
}
.qr-section__team {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 2px var(--bs-space-sm);
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface-soft);
  color: var(--bs-text-muted);
  font-size: 12px;
  letter-spacing: 0.5px;
}
.my-team-detail__bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: var(--bs-space-xs);
}
@keyframes my-team-rise {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (max-width: 768px) {
  .qr-section__head {
    align-items: flex-start;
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
  .qr-section__title {
    font-size: 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .my-team-hero,
  .my-team-body,
  .my-team-checking__pulse {
    animation: none;
  }
  .my-team-pill,
  .qr-back {
    transition: none;
  }
}
</style>
