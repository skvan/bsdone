<template>
  <div class="qel">
    <p v-if="!logs.length" class="qel__empty">{{ t('admin.quickRecord.logEmpty') }}</p>
    <ol v-else class="qel__list" :aria-label="t('admin.quickRecord.logTitle')">
      <li v-for="(line, i) in reversedLogs" :key="`${i}-${line}`" class="qel__line">
        {{ line }}
      </li>
    </ol>
  </div>
</template>

<script setup>
// #770 快速记录·事件日志：展示引擎 eventLog 尾部切片（最新在上）。
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  logs: { type: Array, default: () => [] }
});

const { t } = useI18n();

const reversedLogs = computed(() => [...props.logs].reverse());
</script>

<style scoped>
.qel {
  max-height: 132px;
  overflow-y: auto;
  padding: var(--bs-space-xs) var(--bs-space-sm);
  border: 1px solid var(--bs-hairline-soft);
  border-radius: var(--bs-radius-md);
  background: var(--bs-surface-soft);
}

.qel__empty {
  margin: 0;
  font-size: 0.75rem;
  color: var(--bs-text-faint);
  text-align: center;
  line-height: 2;
}

.qel__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.qel__line {
  padding: 3px 0;
  border-bottom: 1px dashed var(--bs-hairline-soft);
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--bs-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qel__line:first-child {
  color: var(--bs-text);
}

.qel__line:last-child {
  border-bottom: 0;
}
</style>
