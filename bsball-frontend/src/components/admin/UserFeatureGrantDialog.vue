<template>
  <el-dialog
    :model-value="modelValue"
    :title="`功能授权：${user?.nickname || user?.username || ''}`"
    width="440"
    :close-on-click-modal="false"
    @update:model-value="(v) => emit('update:modelValue', v)"
    @open="load"
  >
    <div v-loading="loading" class="user-feature-grant">
      <p class="user-feature-grant__hint">勾选授予该账号的功能；取消勾选并保存即撤销（整体替换）。</p>
      <el-checkbox v-model="quickRecord" :disabled="loading || !!loadError">
        快速记录（quick_record）
      </el-checkbox>
      <p class="user-feature-grant__tip">保存成功后最迟 30 秒生效（后端功能缓存 TTL 30s）。</p>
      <p v-if="loadError" class="user-feature-grant__error">{{ loadError }}</p>
      <p v-if="saveError" class="user-feature-grant__error">{{ saveError }}</p>
    </div>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="saving" :disabled="loading || !!loadError" @click="save">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
// 功能授权对话框（任务 #38，2026-12-11）——用户管理页操作列入口
// 契约（后端任务 #37）：GET /sys/user-feature/list?userId= → string[]；
// PUT /sys/user-feature/replace {userId, featureKeys} → boolean（整体替换）。
// 400/403/404 错误文案由 request 层归一后经 e.message 呈现；code=1000(no_data) 视为空清单。
// 文案沿用管理端惯例（简体中文硬编码，与 Users.js/Roles.js 一致；管理台 i18n 属 Phase 3 未定案）。
import { ref } from 'vue';
import { ElDialog, ElCheckbox, ElButton, ElMessage, vLoading } from 'element-plus';
import { userFeatureApi, FEATURE_KEY_QUICK_RECORD } from '../../api/userFeature';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  user: { type: Object, default: null }
});
const emit = defineEmits(['update:modelValue']);

const loading = ref(false);
const saving = ref(false);
const quickRecord = ref(false);
const loadError = ref('');
const saveError = ref('');

async function load() {
  loadError.value = '';
  saveError.value = '';
  quickRecord.value = false;
  if (!props.user?.id) return;
  loading.value = true;
  try {
    const keys = await userFeatureApi.list(props.user.id);
    quickRecord.value = Array.isArray(keys) && keys.includes(FEATURE_KEY_QUICK_RECORD);
  } catch (e) {
    loadError.value = e?.message || '加载功能授权失败';
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!props.user?.id || saving.value) return;
  saveError.value = '';
  saving.value = true;
  try {
    const featureKeys = quickRecord.value ? [FEATURE_KEY_QUICK_RECORD] : [];
    await userFeatureApi.replace(props.user.id, featureKeys);
    ElMessage.success('功能授权已保存，最迟 30 秒生效');
    emit('update:modelValue', false);
  } catch (e) {
    saveError.value = e?.message || '保存失败';
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.user-feature-grant__hint {
  margin: 0 0 var(--bs-space-sm);
  font-size: 13px;
  color: var(--bs-text-muted);
}
.user-feature-grant__tip {
  margin: var(--bs-space-sm) 0 0;
  font-size: 12px;
  color: var(--bs-text-faint);
}
.user-feature-grant__error {
  margin: var(--bs-space-sm) 0 0;
  font-size: 12px;
  color: var(--bs-danger);
}
</style>