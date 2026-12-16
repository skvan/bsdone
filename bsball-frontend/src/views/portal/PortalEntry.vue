<template>
  <div class="portal-entry">
    <!-- 态一：确认会话中 -->
    <div v-if="checking" class="portal-entry__checking" role="status">
      <span class="portal-entry__pulse" aria-hidden="true"></span>
      <span>{{ t('portal.entry.loading') }}</span>
    </div>

    <!-- 态二：未登入 —— 免登入进入 region / 登入（redirect 指回本页） -->
    <section v-else-if="!loggedIn" class="portal-entry__panel" key="guest">
      <header class="portal-entry__hero">
        <p class="portal-entry__kicker">BS BALL · PORTAL</p>
        <h1 class="portal-entry__title">{{ t('portal.entry.title') }}</h1>
        <p class="portal-entry__lead">{{ t('portal.entry.lead') }}</p>
      </header>
      <div class="portal-entry__cards">
        <button type="button" class="portal-entry__card portal-entry__card--browse" @click="goRegion">
          <span class="portal-entry__num" aria-hidden="true">01</span>
          <span class="portal-entry__name">{{ t('portal.entry.guestBrowse') }}</span>
          <span class="portal-entry__desc">{{ t('portal.entry.guestBrowseDesc') }}</span>
          <span class="portal-entry__arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" class="portal-entry__card portal-entry__card--login" @click="goLogin">
          <span class="portal-entry__num" aria-hidden="true">02</span>
          <span class="portal-entry__name">{{ t('portal.entry.login') }}</span>
          <span class="portal-entry__desc">{{ t('portal.entry.loginDesc') }}</span>
          <span class="portal-entry__arrow" aria-hidden="true">→</span>
        </button>
      </div>
    </section>

    <!-- 态三：已登入且具 MY TEAM 资格 —— 选择页（无资格者已在 resolveSession 中导往 /me） -->
    <section v-else class="portal-entry__panel" key="choose">
      <header class="portal-entry__hero">
        <p class="portal-entry__kicker">BS BALL · PORTAL</p>
        <h1 class="portal-entry__title">{{ t('portal.entry.chooseTitle', { name: displayName }) }}</h1>
        <p class="portal-entry__lead">{{ t('portal.entry.chooseLead') }}</p>
      </header>
      <div class="portal-entry__cards">
        <button type="button" class="portal-entry__card portal-entry__card--team" @click="goMyTeam">
          <span class="portal-entry__num" aria-hidden="true">01</span>
          <span class="portal-entry__name">{{ t('portal.myTeam.nav.myTeam') }}</span>
          <span class="portal-entry__desc">{{ t('portal.entry.myTeamDesc') }}</span>
          <span class="portal-entry__arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" class="portal-entry__card portal-entry__card--clubhouse" @click="goClubhouse">
          <span class="portal-entry__num" aria-hidden="true">02</span>
          <span class="portal-entry__name">{{ t('portal.myTeam.nav.myClubhouse') }}</span>
          <span class="portal-entry__desc">{{ t('portal.entry.myClubhouseDesc') }}</span>
          <span class="portal-entry__arrow" aria-hidden="true">→</span>
        </button>
      </div>
      <p class="portal-entry__aside">
        <button type="button" class="portal-entry__link" @click="goPortalHome">{{ t('portal.entry.browsePortal') }}</button>
      </p>
    </section>
  </div>
</template>

<script setup>
// PortalEntry —— 门户入口页（任务 #38，2026-12-11）
// 三态：未登入（免登入→region／登入→AccountLogin 带 redirect 回本页）；
//       已登入且具 MY TEAM 资格（MY TEAM／我的主场 选择页＋「先逛逛门户」次要连结）；
//       已登入但无资格（直接导 /:tenantCode/me）。
// 资格口径（拍板，不得放宽）：（roleCodes 含 team_manager 或 teamIds 非空）且 features 含 quick_record。
// 会话判定以 GET /auth/me 为权威（旧会话 localStorage 可能缺三字段）；401 由 request 层按门户语义清理。
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../../stores/auth';
import { useTenantRouter } from '../../composables/useTenantRouter';
import { resolveToken } from '../../api/tokenStorage';
import { authApi } from '../../api/account';
import { hasMyTeamAccess } from '../../utils/myTeamAccess';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { tenantCode, portalPath } = useTenantRouter();

const checking = ref(true);
const loggedIn = ref(false);
const displayName = computed(() => (auth.displayName || auth.user?.username || '').trim());

async function resolveSession() {
  if (!resolveToken(tenantCode.value)) {
    loggedIn.value = false;
    checking.value = false;
    return;
  }
  try {
    const res = await authApi.me();
    if (res?.data) {
      // /auth/me 响应为包装形状 data={user:{...}}（与 App.vue 消费口径一致）；兼容旧扁平形状
      const user = res.data?.user ?? res.data;
      auth.setUser(user, tenantCode.value);
      loggedIn.value = true;
      if (!hasMyTeamAccess(user)) {
        // 无资格：直接导我的主场（/me 路由 requiresPortalAuth，token 已在）
        await router.replace(portalPath('me'));
        return;
      }
    } else {
      loggedIn.value = false;
    }
  } catch {
    // me() 失败（含会话失效）：按未登入呈现；request 层已清理失效会话
    loggedIn.value = false;
  }
  checking.value = false;
}
onMounted(resolveSession);

function goRegion() { router.push(portalPath('region')); }
function goLogin() {
  router.push({
    name: 'PortalAccountLogin',
    params: { tenantCode: tenantCode.value },
    query: { redirect: route.fullPath }
  });
}
// MY TEAM 页面本体由任务 #39 落地（/:tenantCode/my-team）；本页只负责入口
function goMyTeam() { router.push(portalPath('my-team')); }
function goClubhouse() { router.push(portalPath('me')); }
function goPortalHome() { router.push(portalPath('')); }
</script>

<style scoped>
/* 设计语言：warm paper + deep navy + muted gold（DESIGN.md V3 almanac）；仅消费 --bs-* 令牌 */
.portal-entry {
  max-width: var(--bs-content-max);
  margin: 0 auto;
  padding: var(--bs-space-2xl) var(--bs-space-lg) var(--bs-space-section);
  color: var(--bs-text);
  font-family: var(--bs-font-sans);
}
.portal-entry__checking {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--bs-space-sm);
  padding: var(--bs-space-section) 0;
  color: var(--bs-text-muted);
  font-size: 14px;
  letter-spacing: 1px;
}
.portal-entry__pulse {
  width: 8px;
  height: 8px;
  border-radius: var(--bs-radius-full);
  background: var(--bs-accent);
  animation: portal-entry-pulse 1.2s ease-in-out infinite;
}
@keyframes portal-entry-pulse {
  0%, 100% { opacity: .35; transform: scale(.8); }
  50% { opacity: 1; transform: scale(1); }
}
.portal-entry__panel {
  border-radius: var(--bs-radius-xl);
  background: var(--bs-surface);
  border: 1px solid var(--bs-hairline);
  box-shadow: var(--bs-shadow-sm);
  overflow: hidden;
  animation: portal-entry-rise .45s ease both;
}
.portal-entry__hero {
  position: relative;
  padding: var(--bs-space-3xl) var(--bs-space-2xl) var(--bs-space-2xl);
  background:
    radial-gradient(640px 320px at 88% -30%, color-mix(in srgb, var(--bs-accent) 24%, transparent), transparent 62%),
    repeating-linear-gradient(0deg, var(--bs-hero-line) 0 1px, transparent 1px 28px),
    linear-gradient(150deg, var(--bs-hero-start) 0%, var(--bs-hero-mid) 55%, var(--bs-hero-end) 100%);
  color: var(--bs-on-hero);
}
.portal-entry__kicker {
  margin: 0 0 var(--bs-space-sm);
  font-family: var(--bs-font-num);
  font-size: 11px;
  letter-spacing: 3px;
  color: var(--bs-accent);
}
.portal-entry__title {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 1px;
  line-height: 1.3;
}
.portal-entry__lead {
  margin: var(--bs-space-sm) 0 0;
  font-size: 14px;
  color: var(--bs-hero-muted);
  letter-spacing: .5px;
}
.portal-entry__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--bs-space-lg);
  padding: var(--bs-space-2xl);
}
.portal-entry__card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--bs-space-xs);
  padding: var(--bs-space-xl) var(--bs-space-lg);
  text-align: left;
  border-radius: var(--bs-radius-lg);
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface-soft);
  color: var(--bs-text);
  cursor: pointer;
  font-family: var(--bs-font-sans);
  transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
  animation: portal-entry-rise .5s ease both;
}
.portal-entry__card:nth-child(1) { animation-delay: .08s; }
.portal-entry__card:nth-child(2) { animation-delay: .18s; }
.portal-entry__card:hover {
  transform: translateY(-3px);
  border-color: var(--bs-accent);
  box-shadow: var(--bs-shadow-md);
}
.portal-entry__card:focus-visible {
  outline: 2px solid var(--bs-accent);
  outline-offset: 2px;
}
.portal-entry__num {
  font-family: var(--bs-font-num);
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--bs-accent-ink);
}
.portal-entry__name {
  font-family: var(--bs-font-serif);
  font-size: 20px;
  font-weight: 700;
  color: var(--bs-ink);
  letter-spacing: 1px;
}
.portal-entry__desc {
  font-size: 12px;
  line-height: 1.7;
  color: var(--bs-text-muted);
}
.portal-entry__arrow {
  position: absolute;
  right: var(--bs-space-lg);
  bottom: var(--bs-space-md);
  color: var(--bs-accent-ink);
  transition: transform .16s ease;
}
.portal-entry__card:hover .portal-entry__arrow { transform: translateX(4px); }
.portal-entry__card--login,
.portal-entry__card--team {
  background: var(--bs-accent-soft);
  border-color: color-mix(in srgb, var(--bs-accent) 45%, var(--bs-hairline));
}
.portal-entry__aside {
  margin: 0;
  padding: 0 var(--bs-space-2xl) var(--bs-space-2xl);
  text-align: center;
}
.portal-entry__link {
  border: none;
  background: none;
  padding: var(--bs-space-xs) var(--bs-space-sm);
  font-size: 13px;
  letter-spacing: 1px;
  color: var(--bs-text-muted);
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
  font-family: var(--bs-font-sans);
}
.portal-entry__link:hover { color: var(--bs-accent-ink); }
@keyframes portal-entry-rise {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (max-width: 640px) {
  .portal-entry { padding: var(--bs-space-lg) var(--bs-space-sm) var(--bs-space-2xl); }
  .portal-entry__hero { padding: var(--bs-space-2xl) var(--bs-space-lg); }
  .portal-entry__title { font-size: 24px; }
  .portal-entry__cards { padding: var(--bs-space-lg); gap: var(--bs-space-md); }
}
@media (prefers-reduced-motion: reduce) {
  .portal-entry__panel, .portal-entry__card, .portal-entry__pulse { animation: none; }
  .portal-entry__card, .portal-entry__arrow { transition: none; }
}
</style>