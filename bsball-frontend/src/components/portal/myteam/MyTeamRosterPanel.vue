<template>
  <div class="my-team-main admin-main">
    <AdminListScaffold fill-mode>
      <template #filters>
        <div class="roster-filters">
          <el-input
            v-model="keyword"
            :placeholder="t('portal.myTeam.roster.searchPlaceholder')"
            clearable
            class="roster-search"
            :prefix-icon="Search"
            @input="onKeywordInput"
            @clear="onKeywordClear"
          />
          <span class="roster-filters__spacer"></span>
          <el-button plain @click="inviteVisible = true">
            <el-icon class="btn-icon"><Plus /></el-icon>
            {{ t('portal.myTeam.roster.invite') }}
          </el-button>
          <el-button type="primary" @click="importVisible = true">
            <el-icon class="btn-icon"><Upload /></el-icon>
            {{ t('portal.myTeam.roster.import') }}
          </el-button>
        </div>
      </template>

      <template #default="{ tableMaxHeight }">
        <el-table
          v-loading="loading"
          :data="rows"
          :max-height="tableMaxHeight"
          row-key="id"
          class="roster-table"
          @sort-change="onSortChange"
        >
          <el-table-column prop="name" :label="t('portal.myTeam.roster.colName')" min-width="180" sortable="custom">
            <template #default="{ row }">
              <span class="roster-player">
                <span class="roster-avatar-wrap">
                  <img
                    class="roster-avatar"
                    :src="row.avatar ? resolveAssetUrl(row.avatar) : defaultAvatar"
                    alt=""
                    loading="lazy"
                    @error="onAvatarError"
                  />
                  <PlayerClaimedBadge v-if="row.userId != null" />
                </span>
                <span class="roster-name">{{ row.name || row.playerName || '-' }}</span>
              </span>
            </template>
          </el-table-column>
          <el-table-column :label="t('portal.myTeam.roster.colNumber')" width="90" align="center">
            <template #default="{ row }">
              <span class="roster-number">{{ entryNumber(row) || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="t('portal.myTeam.roster.colPositions')" min-width="140">
            <template #default="{ row }">{{ entryPositions(row).join(' / ') || '-' }}</template>
          </el-table-column>
          <el-table-column :label="t('portal.myTeam.roster.colGender')" width="80" align="center">
            <template #default="{ row }">{{ row.gender === 1 ? t('accountProfile.genderMale') : row.gender === 2 ? t('accountProfile.genderFemale') : '-' }}</template>
          </el-table-column>
          <el-table-column :label="t('portal.myTeam.roster.colStatus')" width="100" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status === 'active' ? 'success' : 'info'" effect="light" size="small">
                {{ row.status === 'active' ? t('portal.myTeam.roster.statusActive') : t('portal.myTeam.roster.statusRetired') }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="t('portal.myTeam.roster.colActions')" width="200" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="emit('open-detail', row.id)">
                {{ t('portal.myTeam.roster.detail') }}
              </el-button>
              <el-button link type="primary" @click="openEdit(row)">
                {{ t('portal.myTeam.roster.edit') }}
              </el-button>
              <el-button link type="danger" @click="removePlayer(row)">
                {{ t('portal.myTeam.roster.remove') }}
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="roster-empty">
              <p class="roster-empty__title">{{ t('portal.myTeam.roster.empty') }}</p>
              <p class="roster-empty__desc">{{ t('portal.myTeam.roster.emptyDesc') }}</p>
              <el-button type="primary" plain @click="inviteVisible = true">{{ t('portal.myTeam.roster.invite') }}</el-button>
            </div>
          </template>
        </el-table>
      </template>

      <template #pagination>
        <AdminPagination
          v-model:currentPage="page"
          v-model:pageSize="pageSize"
          :total="total"
          @change="load"
        />
      </template>
    </AdminListScaffold>

    <!-- 邀请球员（复用管理端对话框；关闭后刷新名册——直接入队会立即生效） -->
    <InvitePlayerDialog v-model="inviteVisible" :team-id="team.id" :team-name="team.name" />

    <!-- 批量导入 -->
    <MyTeamImportDialog v-model="importVisible" :team="team" @done="onImportDone" />

    <!-- 编辑球员：基本字段 + 球队经历（PlayerTeamEntriesEditor 直接改响应式数组） -->
    <el-dialog
      v-model="editVisible"
      :title="t('portal.myTeam.edit.title', { name: editForm.name || '' })"
      width="720px"
      destroy-on-close
      class="roster-edit-dialog"
    >
      <el-form label-width="88px" label-position="top" @submit.prevent>
        <div class="edit-grid">
          <el-form-item :label="t('portal.myTeam.edit.name')" required>
            <el-input v-model="editForm.name" maxlength="50" />
          </el-form-item>
          <el-form-item :label="t('portal.myTeam.edit.birthDate')">
            <el-date-picker
              v-model="editForm.birthDate"
              type="date"
              value-format="YYYY-MM-DD"
              :placeholder="t('portal.myTeam.edit.birthDate')"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item :label="t('portal.myTeam.edit.batHand')">
            <el-select v-model="editForm.batHand" clearable style="width: 100%">
              <el-option v-for="h in HAND_OPTIONS" :key="h" :label="h" :value="h" />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('portal.myTeam.edit.throwHand')">
            <el-select v-model="editForm.throwHand" clearable style="width: 100%">
              <el-option v-for="h in HAND_OPTIONS" :key="h" :label="h" :value="h" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item :label="t('portal.myTeam.edit.entries')">
          <PlayerTeamEntriesEditor :entries="editForm.teamEntries" :teams="teams" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">{{ t('portal.myTeam.edit.save') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
// MyTeamRosterPanel —— MY TEAM 名册（任务 #39）
// 名册唯一来源：playerApi.list({ teamId }, { scope: 'manage' }) 伺服器分页/排序/搜索，
// 不做全量拉取（禁用 fetchPlayersByTeam）。背号/守位按 H32 口径取本队 current 经历段。
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import { Search, Plus, Upload } from '@element-plus/icons-vue';
import AdminListScaffold from '../../admin/AdminListScaffold.js';
import AdminPagination from '../../admin/AdminPagination.js';
import PlayerClaimedBadge from '../../admin/PlayerClaimedBadge.vue';
import PlayerTeamEntriesEditor from '../../admin/PlayerTeamEntriesEditor.vue';
import InvitePlayerDialog from '../../admin/InvitePlayerDialog.vue';
import MyTeamImportDialog from './MyTeamImportDialog.vue';
import { playerApi } from '../../../api/business';
import { resolveAssetUrl } from '../../../api/request';
import { DEFAULT_AVATAR_SVG_PATH, onAvatarError } from '../../../utils/placeholderAssets';
import { confirmAction } from '../../../utils/confirmAction';

const props = defineProps({
  team: { type: Object, required: true },
  teams: { type: Array, default: () => [] }
});
const emit = defineEmits(['open-detail', 'changed']);

const { t } = useI18n();
const defaultAvatar = DEFAULT_AVATAR_SVG_PATH;
const HAND_OPTIONS = ['L', 'R', 'B'];

const keyword = ref('');
const page = ref(1);
const pageSize = ref(20);
const sortProp = ref('');
const sortOrder = ref('');
const rows = ref([]);
const total = ref(0);
const loading = ref(false);

const inviteVisible = ref(false);
const importVisible = ref(false);
const editVisible = ref(false);
const saving = ref(false);
const editRow = ref(null);
const editForm = reactive({ name: '', birthDate: '', batHand: '', throwHand: '', teamEntries: [] });

let searchTimer = null;
let loadSeq = 0;

async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const res = await playerApi.list(
      {
        teamId: props.team.id,
        keyword: keyword.value.trim() || undefined,
        page: page.value,
        pageSize: pageSize.value,
        sortProp: sortProp.value || undefined,
        sortOrder: sortOrder.value || undefined
      },
      { scope: 'manage' }
    );
    if (seq !== loadSeq) return;
    rows.value = res.list ?? [];
    total.value = res.total ?? 0;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function onKeywordInput() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchTimer = null;
    page.value = 1;
    load();
  }, 300);
}
function onKeywordClear() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = null;
  page.value = 1;
  load();
}
onBeforeUnmount(() => searchTimer && clearTimeout(searchTimer));

// 伺服器排序：sortProp 须为 Player 实体属性（name）；背号按经历段显示，不做全域排序
function onSortChange({ prop, order }) {
  if (prop === 'name' && order) {
    sortProp.value = 'name';
    sortOrder.value = order === 'ascending' ? 'asc' : 'desc';
  } else {
    sortProp.value = '';
    sortOrder.value = '';
  }
  page.value = 1;
  load();
}

function teamEntry(row) {
  const entries = Array.isArray(row.teamEntries) ? row.teamEntries : [];
  return (
    entries.find((e) => Number(e.teamId) === Number(props.team.id) && e.current) ??
    entries.find((e) => Number(e.teamId) === Number(props.team.id)) ??
    null
  );
}
function entryNumber(row) {
  return teamEntry(row)?.number ?? row.number ?? row.uniformNo ?? '';
}
function entryPositions(row) {
  const entry = teamEntry(row);
  const positions = entry?.positions ?? row.positions;
  if (Array.isArray(positions) && positions.length) return positions;
  // 回退：player-stats 形状的单字串 position（e2e mock 兼容）
  const raw = row.position;
  return typeof raw === 'string' && raw && raw !== '-'
    ? raw.split(/[,、/]/).map((p) => p.trim()).filter(Boolean)
    : [];
}

async function removePlayer(row) {
  const ok = await confirmAction(
    t('portal.myTeam.roster.removeConfirm', { name: row.name ?? '', team: props.team.name ?? '' }),
    t('portal.myTeam.roster.removeTitle')
  );
  if (!ok) return;
  try {
    await playerApi.removeFromTeam(row.id, props.team.id);
    ElMessage.success(t('portal.myTeam.roster.removeDone'));
    await load();
    emit('changed');
  } catch (e) {
    ElMessage.error(e?.message || t('portal.myTeam.roster.removeFailed'));
  }
}

function openEdit(row) {
  editRow.value = row;
  editForm.name = row.name ?? '';
  editForm.birthDate = row.birthDate ?? '';
  editForm.batHand = row.batHand ?? '';
  editForm.throwHand = row.throwHand ?? '';
  editForm.teamEntries = (Array.isArray(row.teamEntries) ? row.teamEntries : []).map((e) => ({
    teamId: e.teamId ?? null,
    number: e.number ?? '',
    positions: Array.isArray(e.positions) ? [...e.positions] : [],
    current: !!e.current
  }));
  editVisible.value = true;
}

async function saveEdit() {
  if (!editForm.name.trim()) {
    ElMessage.warning(t('portal.myTeam.edit.nameRequired'));
    return;
  }
  // 经历段映射（对齐管理端编辑 payload 口径）：过滤空段、校验无效/重复球队
  const seen = new Set();
  let entries;
  try {
    entries = editForm.teamEntries
      .filter((e) => e && e.teamId != null && e.teamId !== '')
      .map((e) => {
        const teamId = Number(e.teamId);
        if (!Number.isFinite(teamId) || teamId <= 0) throw new Error(t('portal.myTeam.edit.invalidTeam'));
        if (seen.has(teamId)) throw new Error(t('portal.myTeam.edit.duplicateTeam'));
        seen.add(teamId);
        const number = e.number != null ? String(e.number).trim() : '';
        return {
          teamId,
          number: number || null,
          positions: Array.isArray(e.positions) ? [...e.positions] : [],
          current: !!e.current
        };
      });
  } catch (e) {
    ElMessage.warning(e.message);
    return;
  }
  if (!entries.some((e) => e.current)) {
    ElMessage.warning(t('portal.myTeam.edit.currentRequired'));
    return;
  }
  saving.value = true;
  try {
    await playerApi.update(editRow.value.id, {
      ...editRow.value,
      name: editForm.name.trim(),
      birthDate: editForm.birthDate || null,
      batHand: editForm.batHand || null,
      throwHand: editForm.throwHand || null,
      teamEntries: entries
    });
    ElMessage.success(t('portal.myTeam.edit.saved'));
    editVisible.value = false;
    await load();
    emit('changed');
  } catch (e) {
    ElMessage.error(e?.message || t('portal.myTeam.edit.saveFailed'));
  } finally {
    saving.value = false;
  }
}

// 邀请对话框关闭后刷新（未认领球员「直接入队」立即生效）
watch(inviteVisible, (visible) => {
  if (!visible) {
    load();
    emit('changed');
  }
});

function onImportDone() {
  load();
  emit('changed');
}

watch(
  () => props.team.id,
  () => {
    keyword.value = '';
    page.value = 1;
    sortProp.value = '';
    sortOrder.value = '';
    load();
  },
  { immediate: true }
);
</script>

<style scoped>
.roster-filters {
  display: flex;
  align-items: center;
  gap: var(--bs-space-sm);
  flex-wrap: wrap;
  padding-bottom: var(--bs-space-sm);
}
.roster-search {
  width: 260px;
  max-width: 100%;
}
.roster-filters__spacer {
  flex: 1;
}
.btn-icon {
  margin-right: var(--bs-space-xxs);
}
.roster-player {
  display: inline-flex;
  align-items: center;
  gap: var(--bs-space-xs);
}
.roster-avatar-wrap {
  position: relative;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
}
.roster-avatar {
  width: 30px;
  height: 30px;
  border-radius: var(--bs-radius-full);
  object-fit: cover;
  border: 1px solid var(--bs-hairline);
  background: var(--bs-surface-soft);
}
.roster-name {
  font-weight: 600;
  color: var(--bs-ink);
}
.roster-number {
  font-family: var(--bs-font-num);
  letter-spacing: 1px;
  color: var(--bs-accent-ink);
}
.roster-empty {
  padding: var(--bs-space-xl) 0;
}
.roster-empty__title {
  margin: 0;
  font-family: var(--bs-font-serif);
  font-size: 16px;
  font-weight: 700;
  color: var(--bs-ink);
}
.roster-empty__desc {
  margin: var(--bs-space-xs) 0 var(--bs-space-md);
  font-size: 12px;
  color: var(--bs-text-muted);
}
.edit-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 var(--bs-space-lg);
}
@media (max-width: 640px) {
  .edit-grid {
    grid-template-columns: 1fr;
  }
  .roster-search {
    width: 100%;
  }
}
</style>