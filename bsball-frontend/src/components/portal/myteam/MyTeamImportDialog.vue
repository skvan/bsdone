<template>
  <el-dialog
    :model-value="modelValue"
    :title="t('portal.myTeam.import.title')"
    width="720px"
    destroy-on-close
    class="my-team-import-dialog"
    @update:model-value="(v) => emit('update:modelValue', v)"
  >
    <p class="import-hint">{{ t('portal.myTeam.import.hint', { team: team?.name ?? '' }) }}</p>
    <el-input
      v-model="text"
      type="textarea"
      :rows="7"
      :placeholder="t('portal.myTeam.import.placeholder')"
      class="import-textarea"
    />
    <div class="import-actions">
      <el-button plain size="small" @click="downloadTemplate">{{ t('portal.myTeam.import.template') }}</el-button>
      <el-button type="primary" plain size="small" :disabled="!text.trim()" @click="parse">
        {{ t('portal.myTeam.import.parse') }}
      </el-button>
      <span v-if="parsedRows.length" class="import-parsed">
        {{ t('portal.myTeam.import.parsed', { n: parsedRows.length }) }}
      </span>
    </div>

    <template v-if="parsedRows.length">
      <!-- 预览复用 EventRosterTable：勾选决定哪些行进入导入 -->
      <EventRosterTable
        ref="previewRef"
        :rows="parsedRows"
        selectable
        :empty-text="t('portal.myTeam.import.noRows')"
        @selection-change="(rows) => (selection = rows)"
      />
      <div class="import-strategy">
        <span class="import-strategy__label">{{ t('portal.myTeam.import.strategy') }}</span>
        <el-radio-group v-model="strategy" size="small">
          <el-radio-button value="skip">{{ t('portal.myTeam.import.skip') }}</el-radio-button>
          <el-radio-button value="overwrite">{{ t('portal.myTeam.import.overwrite') }}</el-radio-button>
        </el-radio-group>
        <span class="import-strategy__hint">{{ t('portal.myTeam.import.strategyHint') }}</span>
      </div>
    </template>

    <template #footer>
      <el-button @click="emit('update:modelValue', false)">{{ t('common.cancel') }}</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="!selection.length"
        @click="submit"
      >
        {{ t('portal.myTeam.import.submit', { n: selection.length }) }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
// MyTeamImportDialog —— MY TEAM 批量导入（任务 #39）
// 契约：POST /api/player/import { items: Player[], duplicateStrategy: 'skip'|'overwrite' }
//       → { created, updated, skipped }；去重键 name+birthDate（双非空才参与）。
// items 走 Player  legacy 字段（teamId/number/positions），后端 syncLegacyEntry 补球队经历。
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import EventRosterTable from '../../admin/EventRosterTable.vue';
import { playerApi } from '../../../api/business';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  team: { type: Object, default: null }
});
const emit = defineEmits(['update:modelValue', 'done']);

const { t } = useI18n();

const text = ref('');
const parsedRows = ref([]);
const selection = ref([]);
const strategy = ref('skip');
const submitting = ref(false);
const previewRef = ref(null);

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) {
      text.value = '';
      parsedRows.value = [];
      selection.value = [];
      strategy.value = 'skip';
    }
  }
);

// 简易 CSV：逗号分列（不支持引号内逗号），positions 用 / 分隔；首行含 name 视为表头
function parse() {
  const lines = text.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) {
    ElMessage.warning(t('portal.myTeam.import.noRows'));
    return;
  }
  const body = /(^|,)name(,|$)/i.test(lines[0]) ? lines.slice(1) : lines;
  const rows = [];
  for (const line of body) {
    const cells = line.split(',').map((c) => c.trim());
    const name = cells[0] ?? '';
    if (!name) continue;
    const number = cells[1] ? cells[1].replace(/\D/g, '').slice(0, 4) : '';
    const positions = (cells[2] ?? '').split('/').map((p) => p.trim().toUpperCase()).filter(Boolean);
    const birthDate = /^\d{4}-\d{2}-\d{2}$/.test(cells[3] ?? '') ? cells[3] : null;
    rows.push({
      name,
      number: number || null,
      positions,
      birthDate,
      teamId: props.team?.id ?? null
    });
  }
  if (!rows.length) {
    ElMessage.warning(t('portal.myTeam.import.noRows'));
    return;
  }
  parsedRows.value = rows;
  selection.value = [];
  // 默认全选（el-table 勾选态受控性差，经 expose 的 toggleRowSelection 回填）
  nextTick(() => {
    rows.forEach((row) => previewRef.value?.toggleRowSelection(row, true));
  });
}

async function submit() {
  if (!selection.value.length || props.team?.id == null) return;
  submitting.value = true;
  try {
    const result = await playerApi.import({
      items: selection.value.map((r) => ({
        name: r.name,
        number: r.number,
        positions: r.positions,
        birthDate: r.birthDate,
        teamId: props.team.id
      })),
      duplicateStrategy: strategy.value
    });
    ElMessage.success(
      t('portal.myTeam.import.done', {
        created: result?.created ?? 0,
        updated: result?.updated ?? 0,
        skipped: result?.skipped ?? 0
      })
    );
    emit('update:modelValue', false);
    emit('done');
  } catch (e) {
    ElMessage.error(e?.message || t('portal.myTeam.import.failed'));
  } finally {
    submitting.value = false;
  }
}

function downloadTemplate() {
  const content = 'name,number,positions,birthDate\n张三,10,P/C,2000-01-01\n李四,23,SS,2001-05-12\n';
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'my-team-import-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<style scoped>
.import-hint {
  margin: 0 0 var(--bs-space-sm);
  font-size: 12px;
  line-height: 1.7;
  color: var(--bs-text-muted);
}
.import-textarea :deep(textarea) {
  font-family: var(--bs-font-num);
  font-size: 12px;
}
.import-actions {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  margin: var(--bs-space-sm) 0 var(--bs-space-md);
  flex-wrap: wrap;
}
.import-parsed {
  font-size: 12px;
  color: var(--bs-accent-ink);
  font-family: var(--bs-font-num);
  letter-spacing: 1px;
}
.import-strategy {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  margin-top: var(--bs-space-md);
  flex-wrap: wrap;
}
.import-strategy__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--bs-ink);
}
.import-strategy__hint {
  font-size: 12px;
  color: var(--bs-text-muted);
}
</style>