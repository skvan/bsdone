<template>
  <el-button
    circle
    class="game-share-fab"
    :title="t('gameShare.entry')"
    :aria-label="t('gameShare.entry')"
    @click="openShare"
  >
    <el-icon><Share /></el-icon>
  </el-button>

  <ShareDialog
    v-model="visible"
    :kicker="t('gameShare.kicker')"
    :title="shareTitle"
    :description="shareMeta?.desc || ''"
    :share-url="shareUrl"
    :footnote="t('share.footnote')"
    :poster-enabled="true"
    :poster-title="posterRowTitle"
    :poster-desc="t('share.poster.gameDesc')"
    :poster-action="t('share.poster.gameAction')"
    :poster-disabled="!dataReady"
    @generate-poster="generatePoster"
  >
    <template #poster-extra>
      <div v-if="generating" class="gs-poster-loading">
        <span class="gs-spinner" aria-hidden="true"></span>
        {{ t('gameShare.posterGenerating') }}
      </div>
      <div v-else-if="posterPreview" class="gs-poster-result">
        <img :src="posterPreview" class="gs-poster-img" :alt="t('gameShare.posterAlt')" />
        <div class="gs-poster-btns">
          <el-button type="primary" size="small" @click="savePoster">{{ t('gameShare.savePoster') }}</el-button>
          <el-button size="small" plain @click="generatePoster">{{ t('gameShare.regeneratePoster') }}</el-button>
        </div>
        <p class="gs-longpress">{{ t('gameShare.longPressHint') }}</p>
      </div>
    </template>
  </ShareDialog>

  <!-- 战报海报离屏渲染区：尺寸 360x450，导出 3 倍图 -->
  <teleport to="body">
    <div ref="posterRef" class="gsp" aria-hidden="true">
      <div class="gsp-top">
        <span class="gsp-event">{{ eventName }}</span>
        <span class="gsp-game">{{ gameLabel }}</span>
      </div>
      <div class="gsp-score">
        <div class="gsp-team">
          <div class="gsp-badge">{{ awayInitial }}</div>
          <div class="gsp-team-name">{{ awayName }}</div>
          <div class="gsp-num">{{ awayScoreText }}</div>
        </div>
        <div class="gsp-colon">{{ scoreSeparator }}</div>
        <div class="gsp-team">
          <div class="gsp-badge">{{ homeInitial }}</div>
          <div class="gsp-team-name">{{ homeName }}</div>
          <div class="gsp-num">{{ homeScoreText }}</div>
        </div>
      </div>
      <div v-if="hasLineScore" class="gsp-line">
        <table>
          <thead>
            <tr>
              <th></th>
              <th v-for="inning in inningRows" :key="inning">{{ inning }}</th>
              <th>R</th>
              <th>H</th>
              <th>E</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="gsp-line-team">{{ awayName }}</td>
              <td v-for="(cell, i) in awayInningCells" :key="'a' + i">{{ cell }}</td>
              <td>{{ valueOrDash(game?.awayScore) }}</td>
              <td>{{ valueOrDash(game?.awayH) }}</td>
              <td>{{ valueOrDash(game?.awayE) }}</td>
            </tr>
            <tr>
              <td class="gsp-line-team">{{ homeName }}</td>
              <td v-for="(cell, i) in homeInningCells" :key="'h' + i">{{ cell }}</td>
              <td>{{ valueOrDash(game?.homeScore) }}</td>
              <td>{{ valueOrDash(game?.homeH) }}</td>
              <td>{{ valueOrDash(game?.homeE) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="gsp-meta">{{ posterDateTime }}<template v-if="venue"><br />{{ venue }}</template></div>
      <div class="gsp-bottom">
        <img v-if="qrUrl" :src="qrUrl" class="gsp-qr" alt="" />
        <div class="gsp-qr-cap">
          <b>{{ t('gameShare.qrCaption') }}</b>
          <span>{{ displayHost }}</span>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import { Share } from '@element-plus/icons-vue';
import QrCode from 'qrcode';
import html2canvas from 'html2canvas';
import { eventApi, gameApi, teamApi } from '../../api/business';
import { resolveAssetUrl } from '../../api/request';
import { buildGameShareMeta, buildGameShareUrl, gameDateTime } from '../../composables/useGameShare';
import { useWechatShare } from '../../composables/useWechatShare';
import { isWechatBrowser } from '../../utils/wechatJssdk';
import ShareDialog from './ShareDialog.vue';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const gameId = computed(() => Number(route.params.gameId) || 0);
const eventId = computed(() => Number(route.params.eventId) || 0);
const tenantCode = computed(() => String(route.params.tenantCode || ''));

const game = ref(null);
const homeTeam = ref(null);
const awayTeam = ref(null);
const event = ref(null);
const visible = ref(false);
const generating = ref(false);
const dataReady = ref(false);
const posterPreview = ref('');
const qrUrl = ref('');
const posterRef = ref(null);
const isWechat = computed(() => isWechatBrowser());
const displayHost = typeof window !== 'undefined' ? window.location.host : 'bsdone.com';
let loadSeq = 0;
let qrSeq = 0;
let posterObjectUrl = '';

async function loadData() {
  if (!gameId.value) return;
  const seq = ++loadSeq;
  dataReady.value = false;
  try {
    const data = await gameApi.get(gameId.value);
    if (seq !== loadSeq || !data) return;
    game.value = data;
    const [home, away, ev] = await Promise.all([
      data.homeTeamId ? teamApi.get(data.homeTeamId) : Promise.resolve(null),
      data.awayTeamId ? teamApi.get(data.awayTeamId) : Promise.resolve(null),
      data.eventId ? eventApi.get(data.eventId) : Promise.resolve(null)
    ]);
    if (seq !== loadSeq) return;
    homeTeam.value = home;
    awayTeam.value = away;
    event.value = ev;
    dataReady.value = true;
  } catch (e) {
    console.warn('[GameShare] 比赛分享数据加载失败', e);
  }
}

onMounted(() => {
  // 微信内需要尽早拿到比赛数据以配置右上角分享卡片；其他浏览器等用户打开弹窗再加载
  if (isWechat.value) loadData();
});
watch(gameId, () => {
  visible.value = false;
  qrSeq += 1;
  qrUrl.value = '';
  game.value = null;
  homeTeam.value = null;
  awayTeam.value = null;
  event.value = null;
  dataReady.value = false;
  if (isWechat.value) loadData();
});
watch(visible, (open) => {
  if (open) return;
  generating.value = false;
  posterPreview.value = '';
  revokePoster();
});

const shareUrl = computed(() =>
  gameId.value ? buildGameShareUrl(router, gameId.value, eventId.value, 'share', tenantCode.value) : ''
);
const posterShareUrl = computed(() =>
  gameId.value ? buildGameShareUrl(router, gameId.value, eventId.value, 'poster', tenantCode.value) : ''
);
const shareMeta = computed(() => {
  if (!shareUrl.value) return null;
  const meta = buildGameShareMeta(game.value, homeTeam.value, awayTeam.value, event.value, {
    resolveAsset: (url) => resolveAssetUrl(url) || '',
    fallbackHome: t('gameShare.fallbackHome'),
    fallbackAway: t('gameShare.fallbackAway')
  });
  if (!meta) return null;
  meta.link = shareUrl.value;
  return meta;
});
const shareTitle = computed(() => (dataReady.value ? shareMeta.value?.title : '') || t('gameShare.loading'));
const posterRowTitle = computed(() => (posterPreview.value || generating.value ? '' : t('share.poster.gameTitle')));

useWechatShare(shareMeta);

const homeName = computed(() => teamLabel(homeTeam.value, t('gameShare.fallbackHome')));
const awayName = computed(() => teamLabel(awayTeam.value, t('gameShare.fallbackAway')));
const homeInitial = computed(() => firstChar(homeName.value));
const awayInitial = computed(() => firstChar(awayName.value));
const eventName = computed(() => event.value?.name || t('gameShare.fallbackEvent'));
const gameLabel = computed(() => (game.value?.gameNumber != null ? `GAME ${game.value.gameNumber}` : 'GAME'));
const hasScore = computed(() => {
  const status = String(game.value?.status || '');
  return (status === 'final' || status === 'live') && game.value?.homeScore != null && game.value?.awayScore != null;
});
const awayScoreText = computed(() => (hasScore.value ? game.value.awayScore : ''));
const homeScoreText = computed(() => (hasScore.value ? game.value.homeScore : ''));
const scoreSeparator = computed(() => (hasScore.value ? ':' : 'VS'));
const hasLineScore = computed(() => {
  const away = game.value?.awayScoreByInning;
  const home = game.value?.homeScoreByInning;
  return (Array.isArray(away) && away.length > 0) || (Array.isArray(home) && home.length > 0);
});
const inningRows = computed(() => {
  const away = Array.isArray(game.value?.awayScoreByInning) ? game.value.awayScoreByInning : [];
  const home = Array.isArray(game.value?.homeScoreByInning) ? game.value.homeScoreByInning : [];
  const total = Math.max(Number(game.value?.totalInnings) || 0, away.length, home.length, 1);
  return Array.from({ length: total }, (_, i) => i + 1);
});
const awayInningCells = computed(() => inningCells(game.value?.awayScoreByInning));
const homeInningCells = computed(() => inningCells(game.value?.homeScoreByInning));
const posterDateTime = computed(() => gameDateTime(game.value));
const venue = computed(() => String(game.value?.venue || '').trim());

function teamLabel(team, fallback) {
  return String(team?.name || team?.shortName || '').trim() || fallback;
}

function firstChar(name) {
  return Array.from(String(name || '?'))[0] || '?';
}

function valueOrDash(value) {
  return value == null || value === '' ? '–' : value;
}

function inningCells(values) {
  return inningRows.value.map((n) => {
    const v = Array.isArray(values) ? values[n - 1] : null;
    return v == null || v === '' ? '–' : v;
  });
}

async function ensurePosterQr() {
  if (!posterShareUrl.value || qrUrl.value) return;
  const seq = ++qrSeq;
  try {
    const url = await QrCode.toDataURL(posterShareUrl.value, { width: 480, margin: 1, errorCorrectionLevel: 'M' });
    if (seq === qrSeq) qrUrl.value = url;
  } catch {
    if (seq === qrSeq) qrUrl.value = '';
  }
}

function openShare() {
  if (!game.value) loadData();
  visible.value = true;
}

async function generatePoster() {
  if (generating.value) return;
  if (!dataReady.value) {
    ElMessage.info(t('gameShare.dataLoading'));
    return;
  }
  generating.value = true;
  try {
    await ensurePosterQr();
    await nextTick();
    const el = posterRef.value;
    if (!el) throw new Error('poster element missing');
    const canvas = await html2canvas(el, {
      scale: 3,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#0e2a47',
      logging: false
    });
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('poster blob failed'))), 'image/png');
    });
    const url = URL.createObjectURL(blob);
    // 生成期间弹窗被关闭/切换比赛：丢弃结果，避免遗留 blob URL
    if (!visible.value) {
      URL.revokeObjectURL(url);
      return;
    }
    revokePoster();
    posterObjectUrl = url;
    posterPreview.value = url;
  } catch (e) {
    console.error('[GameShare] 海报生成失败', e);
    ElMessage.error(t('gameShare.posterFail'));
  } finally {
    generating.value = false;
  }
}

function savePoster() {
  if (!posterPreview.value) return;
  const link = document.createElement('a');
  link.href = posterPreview.value;
  link.download = `比赛战报-${gameId.value || 'game'}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function revokePoster() {
  if (posterObjectUrl) {
    URL.revokeObjectURL(posterObjectUrl);
    posterObjectUrl = '';
  }
}

onBeforeUnmount(() => {
  revokePoster();
  loadSeq += 1;
  qrSeq += 1;
});
</script>

<style scoped>
.game-share-fab {
  width: var(--portal-backtop-btn-size, 40px);
  height: var(--portal-backtop-btn-size, 40px);
  padding: 0;
  background: var(--el-bg-color-overlay, #fff);
  color: var(--el-text-color-primary);
  border: 1px solid var(--el-border-color-lighter);
  box-shadow: var(--el-box-shadow-light, 0 2px 12px rgba(0, 0, 0, 0.12));
  box-sizing: border-box;
}

.game-share-fab:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
}

.gs-poster-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
  padding: 22px;
  border-radius: 10px;
  background: var(--bs-canvas-soft);
  color: var(--bs-text-muted);
  font-size: 13px;
}

.gs-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--bs-hairline);
  border-top-color: var(--bs-accent);
  border-radius: 50%;
  animation: gs-spin 0.8s linear infinite;
}

@keyframes gs-spin {
  to {
    transform: rotate(360deg);
  }
}

.gs-poster-result {
  margin-top: 10px;
  text-align: center;
}

.gs-poster-img {
  width: min(100%, 300px);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(9, 30, 51, 0.28);
  display: block;
  margin: 0 auto;
}

.gs-poster-btns {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
}

.gs-longpress {
  margin: 6px 0 0;
  font-size: 11px;
  color: var(--bs-text-faint);
}

/* 战报海报：360x450，导出 3 倍图 */
.gsp {
  position: fixed;
  left: -10000px;
  top: 0;
  z-index: -1;
  width: 360px;
  height: 450px;
  padding: 22px 22px 16px;
  box-sizing: border-box;
  overflow: hidden;
  background: linear-gradient(165deg, #12395b 0%, #0e2a47 55%, #091e33 100%);
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.gsp-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.gsp-event {
  font-size: 12px;
  color: #e8dcc4;
  letter-spacing: 0.04em;
}

.gsp-game {
  flex: 0 0 auto;
  padding: 2px 7px;
  border: 1px solid rgba(201, 164, 92, 0.6);
  border-radius: 999px;
  color: #c9a45c;
  font-size: 9px;
}

.gsp-score {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18px;
}

.gsp-team {
  width: 100px;
  text-align: center;
}

.gsp-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: 0 auto 6px;
  border-radius: 50%;
  background: #fff;
  color: #0e2a47;
  font-size: 14px;
  font-weight: 800;
}

.gsp-team-name {
  font-size: 13px;
  font-weight: 600;
}

.gsp-num {
  margin-top: 4px;
  font-size: 32px;
  font-weight: 800;
  line-height: 1;
}

.gsp-colon {
  color: #c9a45c;
  font-size: 20px;
}

.gsp-line {
  margin-top: 14px;
  padding: 7px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
  border-bottom: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 9px;
  color: #d7dee8;
}

.gsp-line table {
  width: 100%;
  border-collapse: collapse;
}

.gsp-line th,
.gsp-line td {
  padding: 2px 2px;
  text-align: center;
  font-weight: 500;
}

.gsp-line th {
  color: #9fb0c3;
}

.gsp-line-team {
  max-width: 44px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gsp-meta {
  margin-top: 10px;
  color: #c7d2df;
  font-size: 10px;
  line-height: 1.7;
}

.gsp-bottom {
  position: absolute;
  right: 22px;
  bottom: 16px;
  left: 22px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.gsp-qr {
  width: 64px;
  height: 64px;
  padding: 4px;
  border-radius: 6px;
  background: #fff;
  display: block;
}

.gsp-qr-cap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  color: #e8dcc4;
  font-size: 9px;
  text-align: right;
}

.gsp-qr-cap b {
  color: #fff;
  font-size: 11px;
}
</style>
