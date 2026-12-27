<template>
  <el-dialog
    :model-value="modelValue"
    :title="record ? t('portal.myPage.dialog.editTitle') : t('portal.myPage.dialog.createTitle')"
    width="min(980px, 96vw)"
    top="4vh"
    class="my-page-dialog"
    :close-on-click-modal="!saving"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @update:model-value="(value) => emit('update:modelValue', value)"
  >
    <div class="mp-dialog-body">
      <p class="mp-dialog-note">{{ t('portal.myPage.privateNote') }}</p>
      <div class="mp-basic-grid">
        <label class="mp-basic-field">
          <span class="mp-basic-field__label">{{ t('portal.myPage.dialog.gameday') }} <i>*</i></span>
          <el-date-picker
            v-model="form.gameday"
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="t('portal.myPage.dialog.gamedayPlaceholder')"
            class="mp-basic-control"
            data-testid="mp-gameday"
          />
        </label>
        <label class="mp-basic-field">
          <span class="mp-basic-field__label">{{ t('portal.myPage.dialog.opponent') }}</span>
          <el-input
            v-model="form.opponent"
            maxlength="100"
            :placeholder="t('portal.myPage.dialog.opponentPlaceholder')"
            data-testid="mp-opponent"
          />
        </label>
        <label class="mp-basic-field">
          <span class="mp-basic-field__label">{{ t('portal.myPage.dialog.score') }}</span>
          <el-input
            v-model="form.score"
            maxlength="50"
            :placeholder="t('portal.myPage.dialog.scorePlaceholder')"
            data-testid="mp-score"
          />
        </label>
        <label class="mp-basic-field mp-basic-field--full">
          <span class="mp-basic-field__label">{{ t('portal.myPage.dialog.remark') }}</span>
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="2"
            maxlength="500"
            show-word-limit
            :placeholder="t('portal.myPage.dialog.remarkPlaceholder')"
            data-testid="mp-remark"
          />
        </label>
      </div>

      <el-tabs v-model="activeTab" class="mp-dialog-tabs">
        <el-tab-pane :label="t('portal.myPage.tabs.batting')" name="batting">
          <div class="mp-rates" data-testid="mp-rates-batting">
            <span>AVG <b>{{ formatRate(battingRates.avg) }}</b></span>
            <span>OBP <b>{{ formatRate(battingRates.obp) }}</b></span>
            <span>SLG <b>{{ formatRate(battingRates.slg) }}</b></span>
            <span>OPS <b>{{ formatRate(battingRates.ops) }}</b></span>
          </div>
          <div class="mp-field-grid">
            <label v-for="field in MY_PAGE_BATTING_FIELDS" :key="field.key" class="mp-field">
              <span class="mp-field__label" :title="fieldTitle(field)">{{ field.label }}</span>
              <el-input-number
                :model-value="form.stats[field.key]"
                :min="0"
                :max="fieldMax(field)"
                :step="field.step ?? 1"
                :precision="field.precision ?? 0"
                :controls="false"
                size="small"
                class="mp-field__input"
                :data-testid="`mp-field-${field.key}`"
                @update:model-value="(value) => onFieldChange(field, value)"
              />
            </label>
          </div>
        </el-tab-pane>
        <el-tab-pane :label="t('portal.myPage.tabs.pitching')" name="pitching">
          <div class="mp-rates" data-testid="mp-rates-pitching">
            <span>IP <b>{{ formatInnings(pitchingRates.ip) }}</b></span>
            <span>ERA <b>{{ formatRate(pitchingRates.era, 2) }}</b></span>
            <span>WHIP <b>{{ formatRate(pitchingRates.whip, 2) }}</b></span>
          </div>
          <p class="mp-tab-hint">{{ t('portal.myPage.dialog.pitchAbHint') }}</p>
          <div class="mp-field-grid">
            <template v-for="field in MY_PAGE_PITCHING_FIELDS" :key="field.key">
              <div v-if="field.special === 'decision'" class="mp-field">
                <span class="mp-field__label" :title="t('portal.myPage.fields.decision')">{{ field.label }}</span>
                <el-select
                  :model-value="decisionValue(form.stats)"
                  size="small"
                  class="mp-field__input"
                  data-testid="mp-field-decision"
                  :aria-label="t('portal.myPage.fields.decision')"
                  @update:model-value="(value) => onDecisionChange(value)"
                >
                  <el-option label="—" value="" />
                  <el-option label="W" value="W" />
                  <el-option label="L" value="L" />
                  <el-option label="SV" value="SV" />
                </el-select>
              </div>
              <label v-else class="mp-field">
                <span class="mp-field__label" :title="fieldTitle(field)">{{ field.label }}</span>
                <el-input-number
                  :model-value="form.stats[field.key]"
                  :min="0"
                  :max="fieldMax(field)"
                  :step="field.step ?? 1"
                  :precision="field.precision ?? 0"
                  :controls="false"
                  size="small"
                  class="mp-field__input"
                  :data-testid="`mp-field-${field.key}`"
                  @update:model-value="(value) => onFieldChange(field, value)"
                />
              </label>
            </template>
          </div>
        </el-tab-pane>
        <el-tab-pane :label="t('portal.myPage.tabs.fielding')" name="fielding">
          <div class="mp-rates" data-testid="mp-rates-fielding">
            <span>TC <b>{{ fieldingRates.tc }}</b></span>
            <span>FPCT <b>{{ formatRate(fieldingRates.fpct) }}</b></span>
          </div>
          <div class="mp-field-grid">
            <label v-for="field in MY_PAGE_FIELDING_FIELDS" :key="field.key" class="mp-field">
              <span class="mp-field__label" :title="fieldTitle(field)">{{ field.label }}</span>
              <el-input-number
                :model-value="form.stats[field.key]"
                :min="0"
                :max="fieldMax(field)"
                :step="field.step ?? 1"
                :precision="field.precision ?? 0"
                :controls="false"
                size="small"
                class="mp-field__input"
                :data-testid="`mp-field-${field.key}`"
                @update:model-value="(value) => onFieldChange(field, value)"
              />
            </label>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>
    <template #footer>
      <el-button :disabled="saving" @click="emit('update:modelValue', false)">{{ t('portal.myPage.dialog.cancel') }}</el-button>
      <el-button type="primary" :loading="saving" data-testid="mp-save" @click="submit">{{ t('portal.myPage.dialog.save') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
// MY PAGE 自录比赛记录弹窗：复用办赛方结果录入的三组字段（打者/投手/守备），仅录当前球员本人一份；
// 直接保存最终数据（无 live/status 流程）；派生率值只做展示，不落库。
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import {
  MY_PAGE_BATTING_FIELDS,
  MY_PAGE_PITCHING_FIELDS,
  MY_PAGE_FIELDING_FIELDS,
  applyDecision,
  calcAutoPitchAb,
  createEmptyMyPageStats,
  decisionValue,
  syncPitchAb,
  syncPitchPaBf,
  toFormStats,
  toPayloadStats
} from '../../utils/myPageFields.js';
import {
  calcBattingRates,
  calcFieldingRates,
  calcPitchingRates,
  formatInnings,
  formatRate
} from '../../utils/myPageStats.js';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  record: { type: Object, default: null },
  saving: { type: Boolean, default: false }
});
const emit = defineEmits(['update:modelValue', 'submit']);

const { t } = useI18n();
const activeTab = ref('batting');
const abManual = ref(false);
const form = reactive({
  gameday: '',
  opponent: '',
  score: '',
  remark: '',
  stats: createEmptyMyPageStats()
});

const battingRates = computed(() => calcBattingRates(form.stats));
const pitchingRates = computed(() => calcPitchingRates(form.stats));
const fieldingRates = computed(() => calcFieldingRates(form.stats));

function todayValue() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function resetForm() {
  const record = props.record;
  form.gameday = record?.gameday || todayValue();
  form.opponent = record?.opponent || '';
  form.score = record?.score || '';
  form.remark = record?.remark || '';
  const stats = toFormStats(record?.stats);
  const auto = calcAutoPitchAb(stats);
  // My Page 落库值始终是自动计算或人工覆写后的结果：与当前自动值不同（含人工改为 0）即视为人工值
  abManual.value = Boolean(record) && stats.pitchAb !== auto;
  form.stats = stats;
  activeTab.value = 'batting';
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetForm();
  },
  { immediate: true }
);
watch(
  () => props.record,
  () => {
    if (props.modelValue) resetForm();
  }
);

function fieldTitle(field) {
  if (field?.titleKey) return t(field.titleKey);
  if (!field?.colKey) return field?.label || '';
  return t(`stats.col.${field.colKey}`);
}

function fieldMax(field) {
  return field.max ?? (field.decimal ? 99 : 999);
}

function onFieldChange(field, value) {
  const key = field.key;
  const numeric = Math.max(0, Number(value) || 0);
  if (key === 'pitchPa' || key === 'pitchBf') {
    syncPitchPaBf(form.stats, key, numeric);
    syncPitchAb(form.stats, abManual.value);
    return;
  }
  if (key === 'pitchAb') {
    form.stats.pitchAb = Math.max(0, Math.floor(numeric));
    abManual.value = true;
    return;
  }
  form.stats[key] = field.decimal ? numeric : Math.max(0, Math.floor(numeric));
  if (['pitchBb', 'pitchHbp', 'pitchSh', 'pitchSf'].includes(key)) {
    syncPitchAb(form.stats, abManual.value);
  }
}

function onDecisionChange(value) {
  applyDecision(form.stats, value);
}

function submit() {
  if (!form.gameday) {
    ElMessage.warning(t('portal.myPage.dialog.gamedayRequired'));
    return;
  }
  emit('submit', {
    gameday: form.gameday,
    opponent: (form.opponent || '').trim(),
    score: (form.score || '').trim(),
    remark: (form.remark || '').trim(),
    stats: toPayloadStats(form.stats)
  });
}
</script>

<style scoped>
/* 仅消费 --bs-* 令牌：弹窗默认随组件 DOM 留在 .my-team-page 作用域内（未 append-to-body） */
.mp-dialog-body {
  display: flex;
  flex-direction: column;
  gap: var(--bs-space-md);
}
.mp-dialog-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--bs-text-muted);
}
.mp-basic-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--bs-space-sm) var(--bs-space-md);
}
.mp-basic-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.mp-basic-field--full {
  grid-column: 1 / -1;
}
.mp-basic-field__label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--bs-text);
}
.mp-basic-field__label i {
  font-style: normal;
  color: var(--bs-danger);
}
.mp-basic-control {
  width: 100%;
}
.mp-dialog-tabs :deep(.el-tabs__header) {
  margin-bottom: var(--bs-space-sm);
}
.mp-tab-hint {
  margin: 0 0 var(--bs-space-sm);
  font-size: 11px;
  line-height: 1.6;
  color: var(--bs-text-muted);
}
.mp-rates {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  padding: 8px 12px;
  border-radius: var(--bs-radius-md);
  border: 1px solid var(--bs-hairline-soft);
  background: var(--bs-surface-soft);
  font-size: 11px;
  color: var(--bs-text-muted);
}
.mp-rates b {
  margin-left: 4px;
  font-family: var(--bs-font-num);
  font-size: 14px;
  color: var(--bs-ink);
}
.mp-field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 8px 10px;
  padding-top: 10px;
}
.mp-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.mp-field__label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--bs-text-muted);
  cursor: default;
}
.mp-field__input {
  width: 100%;
}
.mp-field__input :deep(.el-input__inner) {
  text-align: center;
}
.mp-field__input :deep(.el-select__wrapper) {
  min-height: 24px;
}
@media (max-width: 640px) {
  .mp-basic-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .mp-field-grid {
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 6px 8px;
  }
}
</style>
