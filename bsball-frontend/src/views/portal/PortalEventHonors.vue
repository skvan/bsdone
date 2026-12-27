<template>
  <div class="honors-public-page">
    <el-skeleton v-if="loading" :rows="6" animated class="honors-skeleton" />

    <div v-else-if="status" class="honors-empty" role="status">
      <div class="honors-empty-card">
        <span class="honors-empty-kicker">EVENT HONORS</span>
        <h1>{{ emptyTitle }}</h1>
        <p>{{ emptyDesc }}</p>
        <div class="honors-empty-actions">
          <button v-if="status === 'error'" type="button" class="honors-btn gold" @click="load">
            {{ t('honors.public.retry') }}
          </button>
          <button type="button" class="honors-btn" @click="goBack">{{ emptyBackLabel }}</button>
        </div>
      </div>
    </div>

    <template v-else-if="data">
      <section class="honors-hero">
        <div class="honors-hero-main">
          <span class="honors-hero-kicker">{{ t('honors.public.kicker') }}</span>
          <h1>{{ data.eventName }}<span class="honors-hero-sep"> · </span>{{ t('honors.title') }}</h1>
          <p>{{ t('honors.public.subtitle') }}</p>
        </div>
        <button type="button" class="honors-share-btn" :aria-label="t('honors.public.shareEntry')" @click="shareOpen = true">
          {{ t('honors.public.shareEntry') }}
        </button>
      </section>

      <section class="honors-panel honors-lineup-panel">
        <div class="honors-panel-head">
          <span class="honors-panel-label">{{ t('honors.tabs.lineup') }}</span>
          <span class="honors-panel-meta">{{ modeLabel }}</span>
        </div>
        <div class="honors-field">
          <svg class="honors-field-svg" viewBox="0 0 420 330" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <defs>
              <linearGradient id="honors-public-grass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#2f7d5c" />
                <stop offset="1" stop-color="#1d5a42" />
              </linearGradient>
              <linearGradient id="honors-public-dirt" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#c99565" />
                <stop offset="1" stop-color="#a9744a" />
              </linearGradient>
            </defs>
            <path d="M210 20 C302 28 390 118 398 252 L22 252 C30 118 118 28 210 20 Z" fill="url(#honors-public-grass)" />
            <path class="honors-field-foul" d="M210 302 L40 118 M210 302 L380 118" />
            <path d="M210 148 L312 232 L210 318 L108 232 Z" fill="url(#honors-public-dirt)" />
            <path class="honors-field-grass" d="M210 174 L286 232 L210 292 L134 232 Z" />
            <path class="honors-field-bases" d="M210 150 L216 156 L210 162 L204 156 Z M306 232 L312 238 L306 244 L300 238 Z M210 306 L216 312 L210 318 L204 312 Z M114 232 L120 238 L114 244 L108 238 Z" />
            <circle class="honors-field-mound" cx="210" cy="238" r="15" />
            <path class="honors-field-plate" d="M203 300 L217 300 L217 306 L210 311 L203 306 Z" />
          </svg>
          <template v-for="slot in orderedLineupSlots" :key="slot.position">
            <RouterLink
              v-if="slot.player"
              class="field-card-slot"
              :class="`pos-${slot.position}`"
              :to="playerHomeTo(slot.player)"
              :aria-label="playerHomeAria(slot.player)"
            >
              <ClubhousePlayerCard v-bind="playerCardProps(slot.player, slot.position)" :scale="fieldScale" />
            </RouterLink>
            <div v-else class="field-empty" :class="`pos-${slot.position}`">
              <b>{{ slot.position }}</b>
              <span>{{ t('honors.noPlayer') }}</span>
            </div>
          </template>
        </div>

        <template v-if="lineupDetailSlots.length">
          <div class="detail-section-head">
            <span class="detail-bar" />
            <b>{{ t('honors.positionsTitle') }}</b>
            <span class="detail-sub">{{ t('honors.positionsHint', { total: slots.length }) }}</span>
          </div>
          <div class="honors-detail-grid">
            <article v-for="slot in lineupDetailSlots" :key="slot.position" class="honors-detail-card">
              <RouterLink class="pcard-link" :to="playerHomeTo(slot.player)" :aria-label="playerHomeAria(slot.player)">
                <ClubhousePlayerCard v-bind="playerCardProps(slot.player, slot.position)" :scale="detailScale" />
              </RouterLink>
              <div class="honors-detail-body">
                <div class="detail-card-head">
                  <span class="detail-pos">{{ slot.position }}</span>
                  <span class="detail-title">{{ positionLabel(slot.position) }} · {{ t('honors.tabs.lineup') }}</span>
                </div>
                <div class="detail-meta-line">
                  <template v-for="(token, index) in markerMetricTokens(slot)" :key="token.key">
                    <span v-if="index" class="honors-sep"> · </span>
                    <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                  </template>
                </div>
                <HonorsWeightedMetrics :groups="lineupWeightedGroups(slot)" />
              </div>
            </article>
          </div>
        </template>
      </section>

      <section class="honors-panel honors-awards-panel">
        <div class="honors-panel-head">
          <span class="honors-panel-label">{{ t('honors.tabs.awards') }}</span>
        </div>
        <div class="honors-feature-grid">
          <article
            v-for="award in headlineAwards"
            :key="award.awardType"
            class="honors-detail-card honors-feature-card"
            :class="{ 'is-mvp': award.awardType === 'MVP' }"
          >
            <template v-if="award.player">
              <RouterLink class="pcard-link" :to="playerHomeTo(award.player)" :aria-label="playerHomeAria(award.player)">
                <ClubhousePlayerCard v-bind="awardCardProps(award)" :scale="featureScale" />
              </RouterLink>
              <div class="honors-detail-body">
                <div class="detail-card-head">
                  <span class="detail-pos">{{ awardCardPosition(award) }}</span>
                  <span class="detail-title">{{ awardTitle(award) }}</span>
                </div>
                <div class="detail-meta-line">
                  <template v-for="(token, index) in awardMetaTokens(award)" :key="token.key">
                    <span v-if="index" class="honors-sep"> · </span>
                    <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                  </template>
                </div>
                <HonorsWeightedMetrics :groups="awardWeightedGroups(award)" />
              </div>
            </template>
            <template v-else>
              <div class="detail-card-placeholder is-feature">
                <span>{{ awardTitle(award) }}</span>
              </div>
              <div class="honors-detail-body">
                <div class="detail-card-head">
                  <span class="detail-title">{{ awardTitle(award) }}</span>
                </div>
                <span class="detail-empty">{{ t('honors.noPlayer') }}</span>
              </div>
            </template>
          </article>
        </div>

        <div v-for="group in positionAwardGroups" :key="group.key" class="honors-award-group">
          <div class="detail-section-head">
            <span class="detail-bar" />
            <b>{{ group.title }}</b>
          </div>
          <div class="honors-detail-grid">
            <article v-for="award in group.awards" :key="`${group.key}-${award.position}`" class="honors-detail-card">
              <template v-if="award.player">
                <RouterLink class="pcard-link" :to="playerHomeTo(award.player)" :aria-label="playerHomeAria(award.player)">
                  <ClubhousePlayerCard v-bind="awardCardProps(award)" :scale="detailScale" />
                </RouterLink>
                <div class="honors-detail-body">
                  <div class="detail-card-head">
                    <span class="detail-pos">{{ award.position }}</span>
                    <span class="detail-title">{{ group.title }} · {{ positionLabel(award.position) }}</span>
                  </div>
                  <div class="detail-meta-line">
                    <template v-for="(token, index) in awardMetaTokens(award)" :key="token.key">
                      <span v-if="index" class="honors-sep"> · </span>
                      <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                    </template>
                  </div>
                  <HonorsWeightedMetrics :groups="awardWeightedGroups(award)" />
                </div>
              </template>
              <template v-else>
                <div class="detail-card-placeholder">
                  <b>{{ award.position }}</b>
                  <span>{{ positionLabel(award.position) }}</span>
                </div>
                <div class="honors-detail-body">
                  <div class="detail-card-head">
                    <span class="detail-pos">{{ award.position }}</span>
                    <span class="detail-title">{{ group.title }} · {{ positionLabel(award.position) }}</span>
                  </div>
                  <span class="detail-empty">{{ t('honors.noPlayer') }}</span>
                </div>
              </template>
            </article>
          </div>
        </div>
      </section>

      <p class="honors-foot">{{ t('honors.public.footer') }}</p>

      <ShareDialog
        v-model="shareOpen"
        :kicker="t('honors.public.shareKicker')"
        :title="shareTitle"
        :description="shareDescription"
        :share-url="shareUrl"
        :footnote="t('honors.public.shareFootnote')"
      />
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { eventHonorsApi } from '../../api/business';
import { resolveAssetUrl } from '../../api/request';
import ClubhousePlayerCard from '../../components/portal/ClubhousePlayerCard.vue';
import ShareDialog from '../../components/portal/ShareDialog.vue';
import HonorsWeightedMetrics from '../../components/common/HonorsWeightedMetrics.vue';
import StatGlossaryTip from '../../components/common/StatGlossaryTip.vue';
import { mvpFallbackKind, playerStatsKind, weightedMetricGroups } from '../../utils/honorsMetrics';
import { buildEventHonorsShareMeta, buildEventHonorsShareUrl } from '../../composables/useEventHonorsShare';
import { useMediaQuery } from '../../composables/useMediaQuery';
import { useWechatShare } from '../../composables/useWechatShare';
import {
  goldGlovePositions,
  lineupPositions,
  normalizeGameMode,
  silverSluggerPositions
} from '../../utils/honorsOptions';

const AWARD_TITLE_KEYS = {
  MVP: 'awards.mvp',
  BEST_PITCHER: 'awards.bestPitcher',
  GOLD_GLOVE: 'awards.goldGlove',
  SILVER_SLUGGER: 'awards.silverSlugger'
};

const STATS_KIND_BY_AWARD = {
  MVP: 'batting',
  BEST_PITCHER: 'pitching',
  GOLD_GLOVE: 'fielding',
  SILVER_SLUGGER: 'batting'
};

const AWARD_CATEGORY = {
  MVP: 'mvp',
  BEST_PITCHER: 'bestPitcher',
  GOLD_GLOVE: 'goldGlove',
  SILVER_SLUGGER: 'silverSlugger'
};

const EMPTY_COPY = {
  notPublic: { titleKey: 'honors.public.notPublicTitle', descKey: 'honors.public.notPublicDesc' },
  notFound: { titleKey: 'honors.public.notFoundTitle', descKey: 'honors.public.notFoundDesc' },
  error: { titleKey: 'honors.public.loadFailedTitle', descKey: 'honors.public.loadFailedDesc' }
};

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const eventId = computed(() => Number(route.params.eventId) || 0);
const tenantCode = computed(() => String(route.params.tenantCode || ''));

const loading = ref(true);
const data = ref(null);
const status = ref('');
const shareOpen = ref(false);
const isMobileViewport = useMediaQuery('(max-width: 760px)');

const gameMode = computed(() => normalizeGameMode(data.value?.gameMode));
const modeLabel = computed(() => t(gameMode.value === 'SOFTBALL' ? 'honors.modeSoftball' : 'honors.modeBaseball'));
const slots = computed(() => data.value?.slots ?? []);
const awards = computed(() => data.value?.awards ?? []);

const orderedLineupSlots = computed(() => {
  const byPosition = new Map(slots.value.map((slot) => [slot.position, slot]));
  return lineupPositions(gameMode.value)
    .map((position) => byPosition.get(position) ?? { position, player: null });
});
const lineupDetailSlots = computed(() => orderedLineupSlots.value.filter((slot) => slot.player));
const headlineAwards = computed(() =>
  ['MVP', 'BEST_PITCHER'].map((type) => findAward(type, '') ?? { awardType: type, position: '', player: null })
);
const positionAwardGroups = computed(() => [
  {
    key: 'gg',
    title: t('awards.goldGlove'),
    awards: orderedPositionAwards('GOLD_GLOVE', goldGlovePositions(gameMode.value))
  },
  {
    key: 'ss',
    title: t('awards.silverSlugger'),
    awards: orderedPositionAwards('SILVER_SLUGGER', silverSluggerPositions(gameMode.value))
  }
]);

const fieldScale = computed(() => (isMobileViewport.value ? 0.21 : 0.34));
const detailScale = computed(() => (isMobileViewport.value ? 0.48 : 0.62));
const featureScale = computed(() => (isMobileViewport.value ? 0.54 : 0.72));

const emptyCopy = computed(() => EMPTY_COPY[status.value] ?? EMPTY_COPY.error);
const emptyTitle = computed(() => t(emptyCopy.value.titleKey));
const emptyDesc = computed(() => t(emptyCopy.value.descKey));
const emptyBackLabel = computed(() => (status.value === 'notFound' ? t('honors.public.backEvents') : t('honors.public.backEvent')));

const shareUrl = computed(() => (data.value && eventId.value
  ? buildEventHonorsShareUrl(router, eventId.value, 'share', tenantCode.value)
  : ''));
const shareTitle = computed(() => (data.value?.eventName
  ? `${data.value.eventName} · ${t('honors.title')}`
  : t('honors.title')));
const shareMeta = computed(() => {
  const meta = buildEventHonorsShareMeta(data.value);
  if (!meta || !shareUrl.value) return null;
  return { ...meta, link: shareUrl.value };
});
const shareDescription = computed(() => {
  const parts = [];
  const mvp = findAward('MVP', '')?.player?.playerName;
  if (mvp) parts.push(`MVP ${mvp}`);
  const pitcher = findAward('BEST_PITCHER', '')?.player?.playerName;
  if (pitcher) parts.push(`${t('awards.bestPitcher')} ${pitcher}`);
  return parts.join(' · ') || t('honors.public.shareDescFallback');
});
useWechatShare(shareMeta);

async function load() {
  loading.value = true;
  status.value = '';
  try {
    const result = await eventHonorsApi.getPublic(eventId.value);
    data.value = result;
    if (!result) status.value = 'error';
  } catch (e) {
    data.value = null;
    status.value = errorStatusOf(e);
  } finally {
    loading.value = false;
  }
}

function errorStatusOf(error) {
  if (error?.apiCode === 403) return 'notPublic';
  if (error?.apiCode === 404) return 'notFound';
  return 'error';
}

function goBack() {
  if (status.value === 'notFound') {
    router.push({ name: 'PortalEvents', params: { tenantCode: tenantCode.value } });
    return;
  }
  if (eventId.value) {
    router.push({
      name: 'PortalEventDetail',
      params: { tenantCode: tenantCode.value, eventId: String(eventId.value) }
    });
  }
}

function findAward(type, position) {
  return awards.value.find((award) => award.awardType === type && (award.position || '') === position) ?? null;
}

function orderedPositionAwards(type, positions) {
  return positions.map((position) => findAward(type, position) ?? { awardType: type, position, player: null });
}

function statsKindOf(award) {
  return STATS_KIND_BY_AWARD[award.awardType] || 'batting';
}

function statsOf(player, kind) {
  const stats = player?.stats;
  if (!stats) return null;
  if ('batting' in stats || 'pitching' in stats || 'fielding' in stats) return stats[kind] ?? null;
  return stats;
}

function formatValue(value) {
  return value == null || value === '' ? '-' : String(value);
}

function positionLabel(position) {
  return t(`honors.pos.${position}`);
}

function handSideText(raw) {
  const side = String(raw || '').replace(/[投打]$/, '').trim().toUpperCase();
  if (side === 'L') return t('honors.public.handLeft');
  if (side === 'R') return t('honors.public.handRight');
  if (side === 'B') return t('honors.public.handBoth');
  return side || '-';
}

function throwBatText(throwHand, batHand) {
  if (!throwHand && !batHand) return '—';
  return t('honors.public.throwBatValue', {
    throwHand: handSideText(throwHand),
    batHand: handSideText(batHand)
  });
}

function playerCardProps(player, position) {
  if (!player) return null;
  const overall = player.stats?.overallScore;
  const numericScore = overall == null || overall === '' ? null : Number(overall);
  return {
    player: { name: player.playerName || '', avatar: player.avatar || '' },
    grade: player.stats?.overallGrade || '',
    score: Number.isFinite(numericScore) ? numericScore : null,
    positionLabel: position || player.primaryPosition || '—',
    throwBatLabel: throwBatText(player.throwHand, player.batHand),
    teamName: player.teamName || '',
    teamLogo: resolveAssetUrl(player.teamLogo || '') || '',
    teamCrest: (player.teamName || '?').slice(0, 2)
  };
}

// 非空球员必带 playerId（后端球员池过滤空 ID、人工行 player_id NOT NULL），不可返回 null 交给 RouterLink
function playerHomeTo(player) {
  return { name: 'PortalClubhouseShare', params: { tenantCode: tenantCode.value, id: String(player.playerId) } };
}

function playerHomeAria(player) {
  return t('honors.public.viewPlayerHome', { name: player.playerName || '' });
}

function awardCardPosition(award) {
  if (award.awardType === 'MVP') return award.player?.primaryPosition || 'DH';
  if (award.awardType === 'BEST_PITCHER') return 'P';
  return award.position || award.player?.primaryPosition || '—';
}

function awardCardProps(award) {
  return playerCardProps(award?.player, awardCardPosition(award));
}

function statToken(key, value) {
  return { key, text: `${t(`honors.stats.${key}`)} ${formatValue(value)}`, glossaryKey: key };
}

function overallToken(overall, tip) {
  return {
    key: 'overall',
    text: `${t('honors.stats.overallShort')} ${formatValue(overall)}`,
    glossaryKey: '',
    tip
  };
}

function markerMetricTokens(slot) {
  const player = slot?.player;
  if (!player) return [];
  const overall = player.stats?.overallScore;
  if (overall != null) {
    return [overallToken(overall, t('honors.ruleLineupScore'))];
  }
  if (slot.position === 'P') {
    return [statToken('era', statsOf(player, 'pitching')?.era)];
  }
  return [statToken('ops', statsOf(player, 'batting')?.ops)];
}

function lineupWeightedGroups(slot) {
  if (!slot?.player) return [];
  const kind = slot.position === 'P' ? 'pitching' : 'batting';
  return weightedMetricGroups('lineup', kind, slot.player.stats);
}

function awardTitle(award) {
  return t(AWARD_TITLE_KEYS[award.awardType] || AWARD_TITLE_KEYS.SILVER_SLUGGER);
}

function awardCategory(awardType) {
  return AWARD_CATEGORY[awardType] || 'silverSlugger';
}

function awardMetaTokens(award) {
  const player = award.player;
  if (!player) return [];
  if (award.awardType === 'MVP') {
    const overall = player.stats?.overallScore;
    if (overall != null) {
      return [overallToken(overall, t('honors.ruleAwards'))];
    }
  }
  const kind = award.awardType === 'MVP' ? mvpFallbackKind(player.stats) : statsKindOf(award);
  const stats = statsOf(player, kind);
  if (kind === 'pitching') {
    return [statToken('era', stats?.era), statToken('so', stats?.so)];
  }
  if (kind === 'fielding') {
    return [statToken('tcPct', stats?.tcPct)];
  }
  return [statToken('ops', stats?.ops), statToken('hr', stats?.hr)];
}

function awardWeightedGroups(award) {
  if (!award?.player) return [];
  const kind = award.awardType === 'MVP' ? playerStatsKind(award.player) : statsKindOf(award);
  return weightedMetricGroups(awardCategory(award.awardType), kind, award.player.stats);
}

onMounted(load);
</script>

<style scoped>
.honors-public-page {
  width: 100%;
  padding-bottom: 16px;
  color: var(--bs-text);
  font-family: var(--bs-font-sans);
}

.honors-skeleton {
  padding: 16px;
  border-radius: var(--bs-radius-xl, 18px);
  background: var(--bs-surface);
}

.honors-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 26px 28px;
  border-radius: var(--bs-radius-xl, 18px);
  background: linear-gradient(180deg, var(--bs-hero-start) 0%, var(--bs-hero-mid) 60%, var(--bs-hero-end) 100%);
  color: var(--bs-on-hero);
  box-shadow: var(--bs-shadow-hero, 0 26px 60px rgba(0, 0, 0, 0.2));
}

.honors-hero-main {
  min-width: 0;
}

.honors-hero-kicker {
  display: inline-block;
  padding: 2px 9px;
  border: 1px solid rgba(201, 164, 91, 0.55);
  border-radius: 999px;
  color: var(--bs-accent-hover, #d8b775);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.honors-hero h1 {
  margin: 12px 0 0;
  font-family: var(--bs-font-serif);
  font-size: 28px;
  line-height: 1.25;
  font-weight: 700;
}

.honors-hero-sep {
  color: var(--bs-accent, #c9a45b);
}

.honors-hero p {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--bs-hero-muted, rgba(255, 255, 255, 0.55));
}

.honors-share-btn {
  flex: 0 0 auto;
  min-height: 36px;
  padding: 6px 20px;
  border: 1px solid rgba(201, 164, 91, 0.7);
  border-radius: 999px;
  background: rgba(201, 164, 91, 0.14);
  color: var(--bs-accent-hover, #d8b775);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: transform var(--bs-motion-fast, 160ms) ease, background var(--bs-motion-fast, 160ms) ease;
}

.honors-share-btn:hover {
  transform: translateY(-2px);
  background: rgba(201, 164, 91, 0.24);
}

.honors-panel {
  margin-top: 14px;
  padding: 18px 20px 16px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-lg, 12px);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
}

.honors-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.honors-panel-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--bs-accent-ink);
}

.honors-panel-meta {
  font-size: 11px;
  color: var(--bs-text-muted);
}

/* 球场：9 守位 + DH/XF 迷你球星卡 */
.honors-field {
  position: relative;
  width: min(860px, 100%);
  aspect-ratio: 420 / 330;
  margin: 0 auto;
  border-radius: 14px;
  overflow: hidden;
  background: #1d5a42;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08), inset 0 0 60px rgba(0, 0, 0, 0.22);
}

.honors-field::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(420px 260px at 50% 24%, rgba(255, 255, 255, 0.1), transparent 70%),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.025) 0 2px, transparent 2px 58px);
}

.honors-field-svg {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.honors-field-foul {
  stroke: rgba(255, 255, 255, 0.55);
  stroke-width: 2;
  fill: none;
}

.honors-field-grass { fill: #2f7d5c; }
.honors-field-bases { fill: #fff; }
.honors-field-mound { fill: #d7a875; stroke: rgba(255, 255, 255, 0.4); }
.honors-field-plate { fill: #fff; }

.pos-LF { --x: 17%; --y: 30%; }
.pos-CF { --x: 50%; --y: 14%; }
.pos-RF { --x: 83%; --y: 30%; }
.pos-3B { --x: 28%; --y: 67%; }
.pos-SS { --x: 40%; --y: 54%; }
.pos-2B { --x: 60%; --y: 54%; }
.pos-1B { --x: 72%; --y: 67%; }
.pos-P { --x: 50%; --y: 73%; }
.pos-C { --x: 50%; --y: 91%; }
.pos-DH { --x: 87%; --y: 91%; }
.pos-XF { --x: 50%; --y: 38%; }

.field-card-slot,
.field-empty {
  position: absolute;
  left: var(--x);
  top: var(--y);
  z-index: 4;
  transform: translate(-50%, -50%);
}

.field-card-slot,
.pcard-link {
  display: block;
  color: inherit;
  text-decoration: none;
}

.field-card-slot :deep(.pcard),
.pcard-link :deep(.pcard) {
  transition: transform var(--bs-motion-fast, 160ms) ease;
}

.field-card-slot { border-radius: 12px; }

.field-card-slot:hover,
.field-card-slot:focus-visible {
  z-index: 6;
}

.pcard-link {
  justify-self: start;
  width: fit-content;
  border-radius: 16px;
}

.field-card-slot:hover :deep(.pcard),
.field-card-slot:focus-visible :deep(.pcard),
.pcard-link:hover :deep(.pcard),
.pcard-link:focus-visible :deep(.pcard) {
  transform: translateY(-2px);
}

.field-card-slot:focus-visible {
  outline: 2px solid var(--bs-accent, #c9a45b);
  outline-offset: -2px;
}

.pcard-link:focus-visible {
  outline: 2px solid var(--bs-accent-ink, #7a5a1f);
  outline-offset: 4px;
}

.field-empty {
  width: 70px;
  padding: 10px 4px;
  border-radius: 9px;
  border: 1.5px dashed rgba(255, 255, 255, 0.42);
  background: rgba(7, 22, 43, 0.5);
  color: rgba(255, 255, 255, 0.8);
  text-align: center;
  line-height: 1.35;
}

.field-empty b {
  display: block;
  color: var(--bs-accent, #c9a45b);
  font-size: 12px;
}

.field-empty span { font-size: 8px; }

.detail-section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 2px 9px;
}

.detail-bar {
  width: 3px;
  height: 15px;
  border-radius: 2px;
  background: var(--bs-accent, #c9a45b);
}

.detail-section-head b {
  font-size: 14px;
  font-weight: 700;
  color: var(--bs-ink);
}

.detail-sub {
  margin-left: auto;
  font-size: 10px;
  color: var(--bs-text-faint, var(--bs-text-muted));
}

/* 球星卡详情卡：竖向球星卡在左，数据保留在右 */
.honors-detail-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 14px;
}

.honors-detail-card {
  --card-scale: 0.62;
  display: grid;
  grid-template-columns: calc(204px * var(--card-scale)) minmax(0, 1fr);
  align-items: start;
  gap: 10px;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--bs-hairline);
  border-radius: 14px;
  background: var(--bs-surface-soft);
  box-shadow: 0 5px 16px rgba(7, 26, 51, 0.06);
}

.honors-feature-card { --card-scale: 0.72; gap: 12px; padding: 12px; }
.honors-feature-card.is-mvp {
  border-color: var(--bs-accent);
  background: linear-gradient(135deg, var(--bs-surface) 0%, var(--bs-accent-soft) 100%);
}

.honors-detail-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.detail-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.detail-pos {
  display: inline-grid;
  place-items: center;
  flex: none;
  min-width: 24px;
  height: 20px;
  padding: 0 5px;
  border-radius: 5px;
  background: var(--bs-ink);
  color: var(--bs-surface);
  font: 750 10px/1 var(--bs-font-num, sans-serif);
  letter-spacing: 0.02em;
}

.detail-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 700;
  color: var(--bs-ink);
}

.detail-meta-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px;
  font-size: 11px;
  color: var(--bs-text);
}

.honors-sep { opacity: 0.7; }

.detail-card-placeholder {
  width: calc(204px * var(--card-scale));
  height: calc(286px * var(--card-scale));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 1px dashed var(--bs-hairline);
  border-radius: 12px;
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 11px;
  text-align: center;
}

.detail-card-placeholder b {
  font: italic 800 18px/1 var(--bs-font-num, sans-serif);
  color: var(--bs-accent-ink);
}

.detail-card-placeholder.is-feature span { font-size: 13px; font-weight: 700; }

.detail-empty {
  font-size: 11px;
  color: var(--bs-text-muted);
  padding: 4px 0;
}

.honors-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 14px;
}

.honors-award-group { margin-top: 16px; }

.honors-foot {
  margin: 16px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--bs-text-muted);
}

.honors-empty {
  display: flex;
  justify-content: center;
  padding: 48px 16px;
}

.honors-empty-card {
  max-width: 420px;
  padding: 28px 26px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-xl, 18px);
  background: var(--bs-surface);
  box-shadow: var(--bs-shadow-sm);
  text-align: center;
}

.honors-empty-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--bs-accent-ink);
}

.honors-empty-card h1 {
  margin: 10px 0 0;
  font-size: 20px;
  color: var(--bs-ink);
}

.honors-empty-card p {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--bs-text-muted);
}

.honors-empty-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 18px;
}

.honors-btn {
  min-height: 36px;
  padding: 6px 18px;
  border: 1px solid var(--bs-hairline);
  border-radius: 999px;
  background: var(--bs-surface);
  color: var(--bs-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.honors-btn:hover {
  border-color: var(--bs-accent);
  color: var(--bs-accent-ink);
}

.honors-btn.gold {
  border-color: var(--bs-accent);
  background: var(--bs-accent-soft);
  color: var(--bs-accent-ink);
  font-weight: 500;
}

@media (max-width: 1020px) {
  .honors-detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .honors-feature-grid { grid-template-columns: 1fr; }
}

@media (max-width: 760px) {
  .honors-field {
    aspect-ratio: 420 / 380;
    border-radius: 10px;
  }

  .pos-LF { --x: 16%; --y: 27%; }
  .pos-CF { --x: 50%; --y: 13%; }
  .pos-RF { --x: 84%; --y: 27%; }
  .pos-3B { --x: 25%; --y: 65%; }
  .pos-SS { --x: 39%; --y: 48%; }
  .pos-2B { --x: 61%; --y: 48%; }
  .pos-1B { --x: 75%; --y: 65%; }
  .pos-P { --x: 50%; --y: 68%; }
  .pos-C { --x: 50%; --y: 90%; }
  .pos-DH { --x: 86%; --y: 90%; }
  .pos-XF { --x: 50%; --y: 36%; }

  .field-empty { width: 48px; padding: 6px 2px; border-radius: 6px; }
  .field-empty b { font-size: 9px; }
  .field-empty span { font-size: 6px; }

  .honors-detail-grid { grid-template-columns: 1fr; gap: 10px; }
  .honors-feature-grid { gap: 10px; }
  .honors-detail-card { --card-scale: 0.48; gap: 9px; padding: 8px; border-radius: 12px; }
  .honors-feature-card { --card-scale: 0.54; gap: 10px; padding: 10px; }
  .detail-title { font-size: 11px; }
  .detail-card-placeholder { border-radius: 10px; }

  .honors-hero {
    flex-direction: column;
    align-items: flex-start;
    padding: 20px 18px;
    border-radius: var(--bs-radius-lg, 12px);
  }

  .honors-hero h1 { font-size: 22px; }
  .honors-panel { padding: 12px; border-radius: 10px; }
}
</style>
