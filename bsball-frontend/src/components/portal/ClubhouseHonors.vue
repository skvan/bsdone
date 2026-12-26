<template>
  <div class="hn-module">
    <div class="hn-head">
      <div>
        <span class="kicker">HONORS</span>
        <h3>{{ translate('clubhouse.modules.honors.label') }} <small>{{ translate('clubhouse.honors.subtitle') }}</small></h3>
      </div>
      <span v-if="counts.total" class="hn-summary">{{ translate('clubhouse.honors.summary', { lineup: counts.bestLineup, awards: counts.awards }) }}</span>
    </div>

    <div v-if="error" class="hn-empty">
      <span>{{ error }}</span>
      <el-button link type="primary" @click="emit('reload')">{{ translate('clubhouse.empty.reload') }}</el-button>
    </div>
    <el-skeleton v-else-if="loading && !items.length" :rows="3" animated />
    <template v-else-if="groups.length">
      <div class="trophy-case">
        <div class="trophy-case-head">
          <div class="trophy-case-title">
            <b>{{ translate('clubhouse.honors.trophyTitle') }}</b>
            <span>{{ translate('clubhouse.honors.trophyKicker') }}</span>
          </div>
          <span class="trophy-case-sub">{{ translate('clubhouse.honors.trophySubtitle') }}</span>
        </div>
        <div class="trophy-grid">
          <article
            v-for="trophy in trophies"
            :key="trophy.key"
            class="trophy"
            :class="{ 'is-locked': trophy.count === 0 }"
          >
            <span class="trophy-count">×{{ trophy.count }}</span>
            <div class="trophy-slot">
              <img :src="trophy.image" :alt="trophy.name" loading="lazy" draggable="false">
            </div>
            <span class="trophy-name">{{ trophy.name }}</span>
            <span class="trophy-en">{{ trophy.en }}</span>
            <span class="trophy-plate">{{ trophy.count ? (trophy.latestEventName || '—') : translate('clubhouse.honors.trophyNone') }}</span>
          </article>
        </div>
      </div>

      <div class="detail-head">
        <span class="bar" />
        <b>{{ translate('clubhouse.honors.detailsTitle') }}</b>
        <span class="detail-sub">{{ translate('clubhouse.honors.detailsSubtitle') }}</span>
      </div>
      <div class="hn-groups">
        <article v-for="group in groups" :key="group.key" class="hn-event">
          <div class="hn-event-head">
            <b>{{ group.eventName || '—' }}</b>
            <span v-if="group.meta">{{ group.meta }}</span>
          </div>
          <div class="hn-badges">
            <span
              v-for="(honor, index) in group.items"
              :key="`${honor.category}-${honor.awardType || 'lineup'}-${honor.position || ''}-${index}`"
              class="hn-badge"
              :class="honor.category === 'award' ? 'is-award' : 'is-lineup'"
            >
              <em>{{ honorTitle(honor) }}</em>
              <small v-if="positionLabel(honor.position)">{{ positionLabel(honor.position) }}</small>
            </span>
          </div>
        </article>
      </div>
    </template>
    <div v-else class="hn-empty">{{ translate('clubhouse.honors.empty') }}</div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  payload: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' }
});
const emit = defineEmits(['reload']);

const { t: translate } = useI18n();
const AWARD_KEYS = {
  MVP: 'awards.mvp',
  BEST_PITCHER: 'awards.bestPitcher',
  GOLD_GLOVE: 'awards.goldGlove',
  SILVER_SLUGGER: 'awards.silverSlugger'
};
const TROPHY_DEFS = [
  {
    key: 'mvp',
    image: new URL('./honors-trophy-mvp.png', import.meta.url).href,
    name: 'MVP',
    en: 'MOST VALUABLE PLAYER',
    match: (item) => item.category === 'award' && item.awardType === 'MVP'
  },
  {
    key: 'pitcher',
    image: new URL('./honors-trophy-pitcher.png', import.meta.url).href,
    nameKey: 'awards.bestPitcher',
    en: 'BEST PITCHER',
    match: (item) => item.category === 'award' && item.awardType === 'BEST_PITCHER'
  },
  {
    key: 'goldGlove',
    image: new URL('./honors-trophy-gold-glove.png', import.meta.url).href,
    nameKey: 'awards.goldGlove',
    en: 'GOLD GLOVE',
    match: (item) => item.category === 'award' && item.awardType === 'GOLD_GLOVE'
  },
  {
    key: 'silverSlugger',
    image: new URL('./honors-trophy-silver-slugger.png', import.meta.url).href,
    nameKey: 'awards.silverSlugger',
    en: 'SILVER SLUGGER',
    match: (item) => item.category === 'award' && item.awardType === 'SILVER_SLUGGER'
  },
  {
    key: 'bestLineup',
    image: new URL('./honors-trophy-lineup.png', import.meta.url).href,
    nameKey: 'clubhouse.honors.bestLineup',
    en: 'BEST LINEUP',
    match: (item) => item.category === 'best_lineup'
  }
];

const items = computed(() => (Array.isArray(props.payload?.items) ? props.payload.items : []));
function countByCategory(category) {
  return items.value.filter((item) => item.category === category).length;
}
const counts = computed(() => {
  const total = Number(props.payload?.total ?? items.value.length) || 0;
  const bestLineup = Number(props.payload?.bestLineupCount ?? countByCategory('best_lineup')) || 0;
  const awards = Number(props.payload?.awardCount ?? countByCategory('award')) || 0;
  return { total, bestLineup, awards };
});

function latestEventName(matched) {
  let latest = null;
  for (const item of matched) {
    if (!item?.eventName) continue;
    if (!latest || String(item.eventEndDate || '') > String(latest.eventEndDate || '')) latest = item;
  }
  return latest ? latest.eventName : '';
}

const trophies = computed(() => TROPHY_DEFS.map((def) => {
  const matched = items.value.filter(def.match);
  return {
    key: def.key,
    image: def.image,
    en: def.en,
    name: def.nameKey ? translate(def.nameKey) : def.name,
    count: matched.length,
    latestEventName: latestEventName(matched)
  };
}));

const groups = computed(() => {
  const map = new Map();
  for (const item of items.value) {
    const key = item.eventId != null ? String(item.eventId) : `event-${item.eventName || ''}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        eventName: item.eventName || '',
        eventEndDate: item.eventEndDate || '',
        teamNames: [],
        items: []
      });
    }
    const group = map.get(key);
    if (item.teamName && !group.teamNames.includes(item.teamName)) group.teamNames.push(item.teamName);
    group.items.push(item);
  }
  return [...map.values()].map((group) => ({
    ...group,
    meta: [...group.teamNames, group.eventEndDate].filter(Boolean).join(' · ')
  }));
});

function honorTitle(honor) {
  if (honor.category === 'best_lineup') return translate('clubhouse.honors.bestLineup');
  const key = AWARD_KEYS[honor.awardType];
  return key ? translate(key) : (honor.awardType || '');
}

function positionLabel(position) {
  if (!position) return '';
  const key = `honors.pos.${position}`;
  const label = translate(key);
  return label === key ? position : label;
}
</script>

<style scoped>
.hn-module { min-width: 0; }
.hn-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.hn-head .kicker { display: block; font-size: 10px; font-weight: 700; letter-spacing: .16em; color: var(--bs-text-muted); }
.hn-head h3 { margin: 5px 0 0; font-family: var(--bs-font-serif); font-size: 19px; line-height: 1.2; color: var(--bs-ink); }
.hn-head h3 small { margin-left: 6px; font-family: var(--bs-font-sans); font-size: 11px; font-weight: 400; color: var(--bs-text-muted); }
.hn-summary { font-size: 11px; color: var(--bs-text-muted); white-space: nowrap; }
.hn-empty { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 26px 0; font-size: 12px; color: var(--bs-text-muted); }

/* 荣誉奖杯陈列（MLB 风格） */
.trophy-case {
  position: relative;
  overflow: hidden;
  margin-top: 11px;
  padding: 12px 12px 10px;
  border-radius: 16px;
  border: 1px solid rgba(201, 164, 91, .38);
  background:
    radial-gradient(520px 180px at 18% -10%, rgba(216, 183, 117, .22), transparent 70%),
    radial-gradient(460px 200px at 88% 112%, rgba(89, 196, 242, .12), transparent 68%),
    linear-gradient(160deg, #071A33 0%, #0A2442 46%, #0D2C4E 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08), 0 14px 30px rgba(7, 26, 51, .18);
}
.trophy-case::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: repeating-linear-gradient(90deg, rgba(255, 255, 255, .025) 0 1px, transparent 1px 72px);
}
.trophy-case-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 0 4px 8px;
}
.trophy-case-title { display: flex; align-items: baseline; gap: 8px; color: #fff; }
.trophy-case-title b {
  font-family: var(--bs-font-serif);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: .02em;
}
.trophy-case-title span {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .24em;
  color: rgba(216, 183, 117, .82);
}
.trophy-case-sub { font-size: 10px; color: rgba(255, 255, 255, .5); }
.trophy-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
.trophy {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 6px 7px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, .13);
  background: linear-gradient(180deg, rgba(255, 255, 255, .085), rgba(255, 255, 255, .025) 58%, rgba(0, 0, 0, .16));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .12), 0 10px 18px rgba(0, 0, 0, .2);
}
.trophy::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 2px;
  width: 120px;
  height: 96px;
  transform: translateX(-50%);
  background: radial-gradient(ellipse at center, rgba(255, 226, 163, .22), transparent 68%);
  pointer-events: none;
}
.trophy.is-locked { opacity: .5; }
.trophy.is-locked .trophy-slot img { filter: grayscale(1); }
.trophy-count {
  position: absolute;
  top: 6px;
  right: 6px;
  min-width: 26px;
  height: 19px;
  padding: 0 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid rgba(216, 183, 117, .6);
  background: rgba(7, 26, 51, .72);
  color: #F1DDAE;
  font: 700 11px/1 var(--bs-font-num);
  letter-spacing: .02em;
}
.trophy-slot {
  position: relative;
  width: 44%;
  max-width: 58px;
  margin: 0 auto;
  aspect-ratio: 1 / 1.12;
  overflow: hidden;
  border-radius: 9px;
  background: #fff;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .6), 0 6px 12px rgba(0, 0, 0, .34);
}
.trophy-slot img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.trophy-name {
  position: relative;
  z-index: 1;
  margin-top: 5px;
  font-size: 12px;
  font-weight: 700;
  color: #F6F1E5;
  letter-spacing: .04em;
}
.trophy-en {
  margin-top: 1px;
  font: 700 8px/1.2 var(--bs-font-num);
  letter-spacing: .16em;
  color: rgba(216, 183, 117, .78);
  text-align: center;
}
.trophy-plate {
  position: relative;
  z-index: 1;
  margin-top: 4px;
  padding: 1px 7px;
  border-radius: 4px;
  border: 1px solid rgba(216, 183, 117, .34);
  background: linear-gradient(180deg, rgba(201, 164, 91, .18), rgba(201, 164, 91, .07));
  color: rgba(255, 255, 255, .6);
  font-size: 9px;
  letter-spacing: .04em;
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detail-head { display: flex; align-items: center; gap: 8px; margin: 11px 2px 7px; }
.detail-head .bar { width: 10px; height: 2px; border-radius: 2px; background: var(--bs-accent); }
.detail-head b { font-size: 13px; color: var(--bs-ink); }
.detail-head .detail-sub { margin-left: auto; font-size: 10px; color: var(--bs-text-faint); }

.hn-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 10px; }
.hn-event { min-width: 0; padding: 10px 12px; border: 1px solid var(--bs-hairline-soft); border-radius: 11px; background: var(--bs-surface-soft); }
.hn-event-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.hn-event-head b { font-size: 17px; font-weight: 700; line-height: 1.25; color: var(--bs-ink); }
.hn-event-head span { font-size: 11px; color: var(--bs-text-muted); }
.hn-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
.hn-badge { display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; border: 1px solid var(--bs-hairline); border-radius: 999px; background: var(--bs-surface); font-size: 11px; line-height: 1.4; }
.hn-badge em { font-style: normal; font-weight: 700; color: var(--bs-ink); }
.hn-badge small { font-size: 10px; color: var(--bs-text-muted); }
.hn-badge.is-award { border-color: var(--bs-accent-soft); background: var(--bs-accent-soft); }
.hn-badge.is-award em { color: var(--bs-accent-ink); }
.hn-badge.is-lineup { border-color: var(--bs-hairline); }

@media (max-width: 720px) {
  .trophy-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .trophy { padding: 7px 5px 6px; }
  .trophy-case { padding: 10px 8px 9px; border-radius: 13px; }
  .trophy-case-head { padding-bottom: 9px; flex-wrap: wrap; gap: 4px 10px; }
  .trophy-case-title b { font-size: 14px; }
  .trophy-case-sub { font-size: 9px; }
  .trophy-slot { border-radius: 8px; }
  .trophy-name { font-size: 11px; }
  .trophy-en { font-size: 7px; }
  .trophy-plate { font-size: 8px; padding: 1px 6px; }
  .hn-event-head b { font-size: 16px; }
  .hn-groups { grid-template-columns: 1fr; }
}
</style>
