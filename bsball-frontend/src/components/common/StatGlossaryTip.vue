<template>
  <el-tooltip
    :content="content"
    placement="top"
    :show-after="200"
    :disabled="!content"
    popper-class="honors-stat-glossary-tip"
  >
    <span class="honors-stat-trigger"><slot /></span>
  </el-tooltip>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  glossaryKey: { type: String, default: '' },
  text: { type: String, default: '' }
});

const { t, te } = useI18n();

const content = computed(() => {
  if (props.text) return props.text;
  const key = props.glossaryKey;
  if (!key) return '';
  const nameKey = `glossary.term.${key}.fullName`;
  if (!te(nameKey)) return '';
  const name = t(nameKey);
  const defKey = `glossary.term.${key}.definition`;
  const definition = te(defKey) ? t(defKey) : '';
  return definition ? `${name}\n${definition}` : name;
});
</script>

<style>
.honors-stat-trigger {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  min-width: 0;
}
.honors-stat-glossary-tip {
  white-space: pre-line;
  max-width: 320px;
  font-size: 12px;
  line-height: 1.5;
}
</style>
