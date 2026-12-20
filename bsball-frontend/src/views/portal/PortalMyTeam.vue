<template>
  <div class="my-team-page">
    <div class="my-team-shell">
      <!-- 资格确认中 -->
      <div v-if="checking" class="my-team-checking" role="status">
        <span class="my-team-checking__pulse" aria-hidden="true"></span>
        <span>{{ t('portal.myTeam.checking') }}</span>
      </div>

      <!-- 球队清单加载失败 -->
      <div v-else-if="teamsState === 'error'" class="my-team-state">
        <el-empty :description="t('portal.myTeam.loadTeamsFailed')">
          <el-button type="primary" @click="loadTeams">{{ t('common.retry') }}</el-button>
        </el-empty>
      </div>

      <!-- my-managed 回空（含 code=1000 no_data）：空态，不报错 -->
      <div v-else-if="teamsState === 'empty'" class="my-team-state" data-testid="my-team-empty">
        <div class="my-team-empty-card">
          <p class="my-team-empty-card__kicker">MY TEAM</p>
          <h2 class="my-team-empty-card__title">{{ t('portal.myTeam.emptyTeams') }}</h2>
          <p class="my-team-empty-card__desc">{{ t('portal.myTeam.emptyTeamsDesc') }}</p>
          <el-button type="primary" plain @click="goClubhouse">{{ t('portal.myTeam.nav.myClubhouse') }}</el-button>
        </div>
      </div>

      <!-- 主视图 -->
      <template v-else-if="selectedTeam">
        <header class="my-team-hero">
          <div class="my-team-hero__text">
            <p class="my-team-hero__kicker">BS BALL · MY TEAM</p>
            <!-- 任务 #806：标题=MY TEAM · 球队全称（缺省回落语言包 title；路由标签页标题仍用 meta.titleKey 原键） -->
            <h1 class="my-team-hero__title">{{ heroTitle }}</h1>
            <p class="my-team-hero__lead">{{ t('portal.myTeam.lead') }}</p>
          </div>
          <div class="my-team-hero__actions" data-testid="my-team-actions">
            <button type="button" class="my-team-action my-team-action--quick" data-testid="my-team-quick-record" @click="goQuickRecord">
              <span class="my-team-action__num" aria-hidden="true">●</span>
              {{ t('portal.myTeam.actions.quickRecord') }}
            </button>
            <!-- 任务 #806：口径切换按钮（私人纪录 ↔ 联盟数据），viewMode 状态提升至本组件传给 MyTeamStatsPanel -->
            <button
              type="button"
              class="my-team-action"
              :class="{ 'my-team-action--scope-active': statsViewMode === 'official' }"
              data-testid="my-team-scope-toggle"
              :aria-pressed="statsViewMode === 'official'"
              @click="toggleStatsView"
            >
              {{ statsViewMode === 'official' ? t('portal.myTeam.actions.privateData') : t('portal.myTeam.actions.leagueData') }}
            </button>
            <button type="button" class="my-team-action" data-testid="my-team-clubhouse-link" @click="goClubhouse">
              {{ t('portal.myTeam.nav.myClubhouse') }} →
            </button>
          </div>
        </header>

        <!-- 球队切换器：清单唯一来源 GET /team/my-managed；默认选第一队 -->
        <nav class="my-team-switcher" data-testid="my-team-switcher" :aria-label="t('portal.myTeam.switchTeam')">
          <button
            v-for="team in teams"
            :key="team.id"
            type="button"
            class="my-team-pill"
            :class="{ 'is-active': Number(team.id) === Number(selectedTeamId) }"
            :data-testid="`my-team-option-${team.id}`"
            :aria-pressed="Number(team.id) === Number(selectedTeamId)"
            @click="selectTeam(team.id)"
          >
            <span class="my-team-pill__name">{{ team.name }}</span>
            <span v-if="team.shortName" class="my-team-pill__short">{{ team.shortName }}</span>
          </button>
        </nav>

        <section class="my-team-body">
          <el-tabs v-model="activeTab" class="my-team-tabs">
            <el-tab-pane :label="t('portal.myTeam.tabs.roster')" name="roster">
              <MyTeamRosterPanel
                data-testid="my-team-roster"
                :team="selectedTeam"
                :teams="teams"
                @open-detail="openDetail"
                @changed="onRosterChanged"
              />
            </el-tab-pane>
            <el-tab-pane :label="t('portal.myTeam.tabs.stats')" name="stats" lazy>
              <MyTeamStatsPanel
                ref="statsRef"
                data-testid="my-team-stats"
                :team="selectedTeam"
                :view-mode="statsViewMode"
                @open-detail="openDetail"
              />
            </el-tab-pane>
          </el-tabs>
        </section>
      </template>

      <!-- 单人明细：复用 PlayerDetailContent（内部自取 stats/by-season/game-log/drill-down） -->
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
// PortalMyTeam —— MY TEAM 页（任务 #39，/:tenantCode/my-team）
// 资格闸门：useMyTeamAccess().refresh() 经 /auth/me 补齐旧会话三字段后按 hasMyTeamAccess 判定，
// 无资格直访导 /me（与 PortalEntry 同口径，不得放宽）。
// 球队切换器唯一权威来源：GET /team/my-managed（manage 域）；code=1000(no_data) 走空态不报错。
// 管理域读取（名册/数据/报名清单）经 business.js 封装显式带 X-Scope-Context: manage。
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import MyTeamRosterPanel from '../../components/portal/myteam/MyTeamRosterPanel.vue';
import MyTeamStatsPanel from '../../components/portal/myteam/MyTeamStatsPanel.vue';
import PlayerDetailContent from '../../components/admin/PlayerDetailContent.js';
import { myManagedTeams, playerApi, teamApi, leagueApi } from '../../api/business';
import { useMyTeamAccess } from '../../composables/useMyTeamAccess';
import { useAuthStore } from '../../stores/auth';
import { useTenantRouter } from '../../composables/useTenantRouter';
import { DEFAULT_AVATAR_SVG_PATH } from '../../utils/placeholderAssets';
import '../../styles/my-team.css';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { portalPath, adminPath } = useTenantRouter();
const { eligible, refresh } = useMyTeamAccess();
const auth = useAuthStore();

const defaultAvatar = DEFAULT_AVATAR_SVG_PATH;
const checking = ref(true);
const teamsState = ref('loading'); // loading | ready | error | empty
const teams = ref([]);
const selectedTeamId = ref(null);
const activeTab = ref('roster');
const statsRef = ref(null);
// 任务 #806：口径视图状态提升（private=私人默认 / official=联盟数据），hero 切换按钮驱动面板重查
const statsViewMode = ref('private');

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

// 任务 #806：hero 标题 = MY TEAM · 球队全称；球队名缺省回落语言包 title（防清单尚未就绪）
const heroTitle = computed(() => {
  const name = selectedTeam.value?.name;
  return name ? `MY TEAM · ${name}` : t('portal.myTeam.title');
});

// 口径切换：同时切到数据 tab（快速记录旁的「联盟数据/私人数据」按钮）
function toggleStatsView() {
  statsViewMode.value = statsViewMode.value === 'private' ? 'official' : 'private';
  activeTab.value = 'stats';
}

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
// 快速记录入口：落管理域赛事列表（/admin/events，比赛行的「快速记录」动作在赛事域内）
// #45 Minor 5：teamIds 非空但无 team_manager 角色码的 persona 可能未获 /admin/events 菜单，
// 直接 push 会被路由守卫 canAccess 拦下（入口可见但目标不可达的死路）；先预判并提示，不再导航。
function goQuickRecord() {
  if (!auth.canAccess(adminPath('events'))) {
    ElMessage.warning('当前账号未获赛事菜单权限，无法进入快速记录入口');
    return;
  }
  router.push(adminPath('events'));
}

function onRosterChanged() {
  statsRef.value?.reload?.();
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
    // 无资格（含旧会话刷新后仍无资格）：导我的主场，与 PortalEntry 同口径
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
.my-team-action {
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-xs) var(--bs-space-md);
  border-radius: var(--bs-radius-full);
  border: 1px solid var(--bs-hero-card-border);
  background: var(--bs-hero-card);
  color: var(--bs-on-hero);
  font-family: var(--bs-font-sans);
  font-size: 13px;
  letter-spacing: 1px;
  cursor: pointer;
  transition: border-color var(--bs-motion-fast) var(--bs-ease-out), background var(--bs-motion-fast) var(--bs-ease-out), transform var(--bs-motion-fast) var(--bs-ease-out);
}
.my-team-action:hover {
  border-color: var(--bs-accent);
  transform: translateY(-1px);
}
.my-team-action:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.my-team-action--quick {
  background: var(--bs-accent);
  border-color: var(--bs-accent);
  color: var(--bs-on-accent);
  font-weight: 600;
}
.my-team-action--quick:hover {
  background: var(--bs-accent-hover);
  border-color: var(--bs-accent-hover);
}
/* 任务 #806：口径切换按钮激活态（official 时高亮） */
.my-team-action--scope-active {
  background: color-mix(in srgb, var(--bs-accent) 18%, var(--bs-hero-card));
  border-color: var(--bs-accent);
}
.my-team-action__num {
  font-size: 9px;
  line-height: 1;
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

/* ---- 主体卡 ---- */
.my-team-body {
  border-radius: var(--bs-radius-xl);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
  padding: var(--bs-space-lg) var(--bs-space-xl) var(--bs-space-xl);
  animation: my-team-rise 0.5s ease both;
  animation-delay: 0.08s;
}
.my-team-tabs :deep(.el-tabs__item) {
  font-family: var(--bs-font-serif);
  font-size: 15px;
  letter-spacing: 1px;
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
}
@media (prefers-reduced-motion: reduce) {
  .my-team-hero,
  .my-team-body,
  .my-team-checking__pulse {
    animation: none;
  }
  .my-team-action,
  .my-team-pill {
    transition: none;
  }
}
</style>