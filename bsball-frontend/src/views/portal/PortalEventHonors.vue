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

      <div class="honors-grid">
        <section class="honors-panel">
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
            <div
              v-for="slot in fieldSlots"
              :key="slot.position"
              class="honors-marker"
              :class="{ 'is-empty': !slot.player }"
              :style="FIELD_MARKERS[slot.position]"
            >
              <span class="honors-marker-badge">{{ slot.position }}</span>
              <span class="honors-marker-name">{{ playerName(slot.player) }}</span>
              <span v-if="slot.player" class="honors-marker-metric">
                <template v-for="(token, index) in markerMetricTokens(slot)" :key="token.key">
                  <span v-if="index" class="honors-sep"> · </span>
                  <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                </template>
              </span>
            </div>
          </div>
          <div v-if="lineupDetailSlots.length" class="honors-extra">
            <div v-for="slot in lineupDetailSlots" :key="slot.position" class="honors-lineup-item">
              <div class="honors-lineup-head">
                <span class="honors-extra-badge">{{ slot.position }}</span>
                <div class="honors-lineup-title">
                  <b>{{ playerName(slot.player) }}</b>
                  <span>{{ positionLabel(slot.position) }}<template v-if="playerSub(slot.player)"> · {{ playerSub(slot.player) }}</template></span>
                </div>
                <span class="honors-lineup-meta">
                  <template v-for="(token, index) in markerMetricTokens(slot)" :key="token.key">
                    <span v-if="index" class="honors-sep"> · </span>
                    <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                  </template>
                </span>
              </div>
              <HonorsWeightedMetrics :groups="lineupWeightedGroups(slot)" />
            </div>
          </div>
        </section>

        <section class="honors-panel">
          <div class="honors-panel-head">
            <span class="honors-panel-label">{{ t('honors.tabs.awards') }}</span>
          </div>
          <div class="honors-headline">
            <div v-for="award in headlineAwards" :key="award.awardType" class="honors-headline-card">
              <span class="honors-headline-name">{{ awardTitle(award) }}</span>
              <b class="honors-headline-player">{{ playerName(award.player) }}</b>
              <span v-if="award.player" class="honors-headline-sub">{{ playerSub(award.player) }}</span>
              <span v-if="award.player" class="honors-headline-meta">
                <template v-for="(token, index) in awardMetaTokens(award)" :key="token.key">
                  <span v-if="index" class="honors-sep"> · </span>
                  <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                </template>
              </span>
              <HonorsWeightedMetrics v-if="award.player" :groups="awardWeightedGroups(award)" />
            </div>
          </div>

          <div v-for="group in positionAwardGroups" :key="group.key" class="honors-award-group">
            <span class="honors-award-title">{{ group.title }}</span>
            <ul>
              <li v-for="award in group.awards" :key="`${group.key}-${award.position}`">
                <span class="honors-award-pos">{{ positionLabel(award.position) }}（{{ award.position }}）</span>
                <b>{{ playerName(award.player) }}</b>
                <span v-if="award.player" class="honors-award-meta">
                  <template v-for="(token, index) in awardMetaTokens(award)" :key="token.key">
                    <span v-if="index" class="honors-sep"> · </span>
                    <StatGlossaryTip :glossary-key="token.glossaryKey" :text="token.tip || ''">{{ token.text }}</StatGlossaryTip>
                  </template>
                </span>
                <div v-if="award.player" class="honors-award-weighted">
                  <HonorsWeightedMetrics :groups="awardWeightedGroups(award)" />
                </div>
              </li>
            </ul>
          </div>
        </section>
      </div>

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
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { eventHonorsApi } from '../../api/business';
import ShareDialog from '../../components/portal/ShareDialog.vue';
import HonorsWeightedMetrics from '../../components/common/HonorsWeightedMetrics.vue';
import StatGlossaryTip from '../../components/common/StatGlossaryTip.vue';
import { mvpFallbackKind, playerStatsKind, weightedMetricGroups } from '../../utils/honorsMetrics';
import { buildEventHonorsShareMeta, buildEventHonorsShareUrl } from '../../composables/useEventHonorsShare';
import { useWechatShare } from '../../composables/useWechatShare';
import {
  goldGlovePositions,
  lineupPositions,
  normalizeGameMode,
  silverSluggerPositions
} from '../../utils/honorsOptions';

const FIELD_MARKERS = {
  LF: { left: '20%', top: '29%' },
  CF: { left: '50%', top: '17%' },
  RF: { left: '80%', top: '29%' },
  '3B': { left: '33%', top: '69%' },
  SS: { left: '42%', top: '58%' },
  '2B': { left: '58%', top: '58%' },
  '1B': { left: '67%', top: '69%' },
  P: { left: '50%', top: '74%' },
  C: { left: '50%', top: '90%' }
};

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

const gameMode = computed(() => normalizeGameMode(data.value?.gameMode));
const modeLabel = computed(() => t(gameMode.value === 'SOFTBALL' ? 'honors.modeSoftball' : 'honors.modeBaseball'));
const slots = computed(() => data.value?.slots ?? []);
const awards = computed(() => data.value?.awards ?? []);

const orderedLineupSlots = computed(() => {
  const byPosition = new Map(slots.value.map((slot) => [slot.position, slot]));
  return lineupPositions(gameMode.value)
    .map((position) => byPosition.get(position) ?? { position, player: null });
});
const fieldSlots = computed(() => orderedLineupSlots.value.filter((slot) => FIELD_MARKERS[slot.position]));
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

function playerName(player) {
  return player?.playerName || t('honors.noPlayer');
}

function playerSub(player) {
  if (!player) return '';
  const number = player.number ? `#${player.number}` : '';
  return [number, player.teamName].filter(Boolean).join(' · ');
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
  const overall = player?.stats?.overallScore;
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

.honors-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}

.honors-panel {
  padding: 16px;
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

.honors-field {
  position: relative;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  aspect-ratio: 420 / 330;
  border-radius: 10px;
  overflow: hidden;
  background: #1d5a42;
}

.honors-field-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.honors-field-foul {
  stroke: rgba(255, 255, 255, 0.55);
  stroke-width: 2;
  fill: none;
}

.honors-field-grass {
  fill: #2f7d5c;
}

.honors-field-bases {
  fill: #fff;
}

.honors-field-mound {
  fill: #d7a875;
  stroke: rgba(255, 255, 255, 0.4);
}

.honors-field-plate {
  fill: #fff;
}

.honors-marker {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  min-width: 58px;
  padding: 3px 6px 4px;
  border: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 6px;
  background: rgba(22, 38, 63, 0.88);
  color: #fff;
  line-height: 1.2;
}

.honors-marker.is-empty {
  background: rgba(22, 38, 63, 0.55);
}

.honors-marker-badge {
  font-size: 11px;
  font-weight: 700;
  color: var(--bs-accent, #c9a45b);
}

.honors-marker-name {
  max-width: 84px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 600;
}

.honors-marker-metric {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  font-size: 10px;
  color: rgba(255, 255, 255, 0.74);
  white-space: nowrap;
}

.honors-sep {
  opacity: 0.7;
}

.honors-extra {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.honors-lineup-item {
  display: grid;
  gap: 5px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--bs-hairline);
  border-radius: 10px;
  background: var(--bs-surface-soft);
}

.honors-lineup-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.honors-lineup-title {
  display: grid;
  gap: 1px;
  min-width: 0;
  flex: 1 1 auto;
}

.honors-lineup-title b {
  font-size: 12px;
  color: var(--bs-ink);
}

.honors-lineup-title span {
  font-size: 10px;
  color: var(--bs-text-muted);
}

.honors-lineup-meta {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  flex: 0 0 auto;
  font-size: 10px;
  color: var(--bs-text);
}

.honors-extra-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--bs-ink);
  color: var(--bs-surface);
  font-size: 10px;
  font-weight: 700;
}

.honors-headline {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.honors-headline-card {
  display: grid;
  gap: 2px;
  padding: 12px 14px;
  border: 1px solid var(--bs-accent);
  border-radius: 10px;
  background: var(--bs-accent-soft);
}

.honors-headline-name {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--bs-accent-ink);
}

.honors-headline-player {
  margin-top: 2px;
  font-size: 17px;
  color: var(--bs-ink);
}

.honors-headline-sub {
  font-size: 11px;
  color: var(--bs-text-muted);
}

.honors-headline-meta {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--bs-text);
}

.honors-award-group {
  margin-top: 14px;
}

.honors-award-title {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--bs-ink);
}

.honors-award-group ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.honors-award-group li {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  padding: 7px 10px;
  border: 1px solid var(--bs-hairline-soft);
  border-radius: 8px;
  background: var(--bs-surface-soft);
  font-size: 12px;
}

.honors-award-pos {
  min-width: 96px;
  color: var(--bs-text-muted);
}

.honors-award-group li b {
  color: var(--bs-ink);
}

.honors-award-meta {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  flex-wrap: wrap;
  margin-left: auto;
  font-size: 11px;
  color: var(--bs-text-muted);
}

.honors-award-weighted {
  flex-basis: 100%;
  min-width: 0;
}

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

@media (max-width: 900px) {
  .honors-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .honors-hero {
    flex-direction: column;
    align-items: flex-start;
    padding: 20px 18px;
    border-radius: var(--bs-radius-lg, 12px);
  }

  .honors-hero h1 {
    font-size: 22px;
  }

  .honors-panel {
    padding: 12px;
  }

  .honors-headline {
    grid-template-columns: 1fr;
  }

  .honors-award-meta {
    margin-left: 0;
  }

  .honors-extra {
    grid-template-columns: 1fr;
  }

  .honors-lineup-head {
    flex-wrap: wrap;
  }

  .honors-lineup-meta {
    flex-basis: 100%;
    padding-left: 36px;
  }
}
</style>
