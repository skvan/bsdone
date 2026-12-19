<template>
  <div class="portal-fp">
    <div class="portal-fp__head">
      <h3 class="portal-fp__title">{{ t('stats.fieldingPositionsTitle') }}</h3>
      <span class="portal-fp__hint">{{
        scope === 'team' || qualifyOn
          ? t('stats.fieldingPositionsHint', { n: FIELDING_POSITION_MIN_OUTS })
          : t('stats.fieldingPositionsHintOff')
      }}</span>
      <!-- #763 上榜条件开关：仅球员 scope 显示；默认勾选（minOuts=9），取消勾选 emit 给父组件统一写 URL qual=0
           （不做本地 v-model：单一数据源为父级 zq，prop 回传后由 watch 重载，避免双请求/状态分叉） -->
      <el-checkbox
        v-if="scope !== 'team'"
        :model-value="qualifyOn"
        class="portal-fp__qualify"
        id="fp-qualification-toggle"
        name="fp-qualification-toggle"
        @update:model-value="onQualificationToggle"
        >{{ t('stats.qualificationToggleLabel') }}</el-checkbox
      >
    </div>
    <el-table
      v-loading="loading"
      :data="rows"
      stripe
      class="leaders-table stats-data-table portal-fp__table"
      :empty-text="t('stats.noData')"
      size="small"
    >
      <el-table-column type="index" :index="indexMethod" label="#" width="56" align="center" />
      <el-table-column :label="t('stats.positionBoardPlayer')" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="portal-fp__player">{{ row.playerName }}</span>
          <!-- #763：qualified === false 时标注未达上榜条件（与球员榜口径一致） -->
          <span v-if="row.qualified === false" class="leader-qual-badge">{{ t('stats.qualificationNotMet') }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="teamName" :label="t('stats.positionBoardTeam')" min-width="120" show-overflow-tooltip />
      <el-table-column :label="t('stats.positionBoardPosition')" width="90" align="center">
        <template #default="{ row }">{{ formatPositionDisplay(row) || '-' }}</template>
      </el-table-column>
      <el-table-column prop="gp" width="72" align="center">
        <template #header><StatsColHeader col-key="gp" header-key="gp" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="gs" width="80" align="center">
        <template #header><StatsColHeader col-key="gs" header-key="gsFielding" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="inn" width="80" align="center">
        <template #header><StatsColHeader col-key="inn" header-key="inn" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="po" width="80" align="center">
        <template #header><StatsColHeader col-key="po" header-key="po" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="a" width="80" align="center">
        <template #header><StatsColHeader col-key="a" header-key="a" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="e" width="80" align="center">
        <template #header><StatsColHeader col-key="e" header-key="e" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="dp" width="80" align="center">
        <template #header><StatsColHeader col-key="dp" header-key="dp" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="pb" width="80" align="center">
        <template #header><StatsColHeader col-key="pb" header-key="pb" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="catcherCs" width="80" align="center">
        <template #header><StatsColHeader col-key="catcherCs" header-key="catcherCs" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="catcherSb" width="80" align="center">
        <template #header><StatsColHeader col-key="catcherSb" header-key="catcherSb" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
      <el-table-column prop="tcPct" width="90" align="center">
        <template #header><StatsColHeader col-key="tcPct" header-key="tcPct" term-domain="fielding" term-subject="fielder" /></template>
      </el-table-column>
    </el-table>
    <div class="portal-fp__pager">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        small
        @current-change="load"
        @size-change="onSizeChange"
      />
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { statsApi } from '../../api/business';
import { formatPositionDisplay } from '../../utils/positionFormat';
import { StatsColHeader } from '../../components/portal/statsEventCascade.js';

const props = defineProps({
  years: { type: Array, default: () => [] },
  eventIds: { type: Array, default: () => [] },
  teamIds: { type: Array, default: () => [] },
  position: { type: String, default: '' },
  homeAway: { type: String, default: '' },
  gameMode: { type: String, default: '' },
  playerName: { type: String, default: '' },
  scope: { type: String, default: 'player' },
  // #763：由 PortalStats 透传（URL qual=0 深链回填）；默认勾选=保留标准上榜线
  qualificationOn: { type: Boolean, default: true },
});

const emit = defineEmits(['update:qualificationOn']);

const { t } = useI18n();
// #763：标准上榜线（与后端 LeaderQualification.FIELDING_POSITION_MIN_OUTS 一致，仅用于默认请求值/提示文案）
const FIELDING_POSITION_MIN_OUTS = 9;
// #763：单一数据源为父级 qualificationOn（URL qual 链路）；本 ref 仅由 prop watch 同步，用于渲染与请求
const qualifyOn = ref(props.qualificationOn !== false);
const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);

// #763：勾选变化只上报父组件（与投球/进攻共用 zq → URL qual=0 → prop 回传 → 下方 watch 重载）
function onQualificationToggle(val) {
  emit('update:qualificationOn', val === true);
}

async function load() {
  loading.value = true;
  try {
    const res = await statsApi.getFieldingPositions({
      years: props.years,
      eventIds: props.eventIds,
      teamIds: props.teamIds,
      position: props.position,
      homeAway: props.homeAway,
      gameMode: props.gameMode,
      playerName: props.playerName,
      // #763：勾选=维持现状 minOuts=9；取消勾选=0 去掉上榜门槛；球队 scope 无开关，恒为标准线 9
      minOuts: props.scope === 'team' || qualifyOn.value ? FIELDING_POSITION_MIN_OUTS : 0,
      page: page.value,
      pageSize: pageSize.value,
    });
    rows.value = Array.isArray(res?.list) ? res.list : [];
    total.value = Number(res?.total) || 0;
  } catch {
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function onSizeChange() {
  page.value = 1;
  load();
}

function indexMethod(index) {
  return (page.value - 1) * pageSize.value + index + 1;
}

watch(
  () => [props.years, props.eventIds, props.teamIds, props.position, props.homeAway, props.gameMode, props.playerName, props.scope],
  () => {
    page.value = 1;
    load();
  },
  { deep: true }
);

// #763：外部（URL qual=0 深链 / PortalStats 开关）同步内部状态；qualifyOn 变化统一驱动重载
watch(
  () => props.qualificationOn,
  (val) => {
    qualifyOn.value = val !== false;
  }
);

watch(qualifyOn, () => {
  page.value = 1;
  load();
});

onMounted(load);
</script>

<style scoped>
.portal-fp {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.portal-fp__head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.portal-fp__title {
  margin: 0;
  font-size: 15px;
}
.portal-fp__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.portal-fp__table {
  width: 100%;
}
.portal-fp__pager {
  display: flex;
  justify-content: flex-end;
}
.portal-fp :deep(.stats-col-header) {
  margin-inline: auto;
}
.portal-fp__qualify {
  margin-left: auto;
  height: auto;
}
.portal-fp .leader-qual-badge {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 3px;
  margin-left: 6px;
  padding: 0 4px;
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  vertical-align: middle;
}
</style>
