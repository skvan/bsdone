<template>
  <ShareDialog
    v-model="visible"
    :kicker="t('clubhouse.share.kicker')"
    :title="preview.title || t('clubhouse.share.previewTitle')"
    :description="preview.desc || t('clubhouse.share.previewDesc')"
    :share-url="shareUrl"
    :footnote="t('clubhouse.share.publicHint')"
    :poster-enabled="imageEnabled"
    :poster-title="t('share.poster.clubhouseTitle')"
    :poster-desc="t('share.poster.clubhouseDesc')"
    :poster-action="imageGenerating ? t('clubhouse.share.imageGenerating') : t('clubhouse.share.imageEntry')"
    :poster-loading="imageGenerating"
    @generate-poster="emit('save-image')"
  />
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ShareDialog from './ShareDialog.vue';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  shareUrl: { type: String, default: '' },
  preview: { type: Object, default: () => ({}) },
  imageEnabled: { type: Boolean, default: false },
  imageGenerating: { type: Boolean, default: false }
});
const emit = defineEmits(['update:modelValue', 'save-image']);
const { t } = useI18n();

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
});
</script>
