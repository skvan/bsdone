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
    <template v-else>
      <div v-if="groups.length" class="hn-groups">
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
      <div v-else class="hn-empty">{{ translate('clubhouse.honors.empty') }}</div>
    </template>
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
.hn-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; margin-top: 12px; }
.hn-event { min-width: 0; padding: 12px 14px; border: 1px solid var(--bs-hairline-soft); border-radius: 12px; background: var(--bs-surface-soft); }
.hn-event-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.hn-event-head b { font-size: 13px; color: var(--bs-ink); }
.hn-event-head span { font-size: 10px; color: var(--bs-text-muted); }
.hn-badges { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.hn-badge { display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; border: 1px solid var(--bs-hairline); border-radius: 999px; background: var(--bs-surface); font-size: 11px; line-height: 1.4; }
.hn-badge em { font-style: normal; font-weight: 700; color: var(--bs-ink); }
.hn-badge small { font-size: 10px; color: var(--bs-text-muted); }
.hn-badge.is-award { border-color: var(--bs-accent-soft); background: var(--bs-accent-soft); }
.hn-badge.is-award em { color: var(--bs-accent-ink); }
.hn-badge.is-lineup { border-color: var(--bs-hairline); }
@media (max-width: 720px) {
  .hn-groups { grid-template-columns: 1fr; }
}
</style>
