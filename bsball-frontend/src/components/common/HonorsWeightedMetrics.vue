<template>
  <div v-if="groups.length" class="honors-weighted" :class="{ 'is-dark': dark }">
    <div v-for="group in groups" :key="group.domain" class="honors-weighted-group">
      <span class="honors-weighted-domain">{{ t(`honors.weighted.${group.domain}`) }}</span>
      <span v-for="metric in group.metrics" :key="`${group.domain}-${metric.key}`" class="honors-weighted-metric">
        <StatGlossaryTip :glossary-key="metric.glossaryKey">
          <span class="honors-weighted-label">{{ t(`honors.stats.${metric.key}`) }}</span>
          <b class="honors-weighted-value">{{ metric.value }}</b>
        </StatGlossaryTip>
      </span>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import StatGlossaryTip from './StatGlossaryTip.vue';

defineProps({
  groups: { type: Array, default: () => [] },
  dark: { type: Boolean, default: false }
});

const { t } = useI18n();
</script>

<style scoped>
.honors-weighted {
  display: grid;
  gap: 5px;
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.45;
  color: var(--honors-text-muted, var(--bs-text-muted, #6b7280));
}
.honors-weighted-group {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 3px 10px;
}
.honors-weighted-domain {
  flex: none;
  font-weight: 700;
  opacity: 0.78;
}
.honors-weighted-metric {
  display: inline-flex;
  min-width: 0;
}
.honors-weighted-label {
  opacity: 0.72;
}
.honors-weighted-value {
  margin-left: 3px;
  font-weight: 700;
  color: var(--honors-ink, var(--bs-ink, inherit));
}
.honors-weighted.is-dark {
  color: rgba(255, 255, 255, 0.66);
}
.honors-weighted.is-dark .honors-weighted-domain {
  color: var(--honors-gold-soft, #e7d3a4);
  opacity: 1;
}
.honors-weighted.is-dark .honors-weighted-value {
  color: #fff;
}
</style>
