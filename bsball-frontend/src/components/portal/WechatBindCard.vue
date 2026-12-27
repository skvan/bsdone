<template>
  <el-card class="profile-card wechat-bind-card" shadow="never">
    <template #header>
      <span>{{ t('wechatAuth.bindSection') }}</span>
    </template>
    <div class="wechat-bind-card__body">
      <div class="wechat-bind-card__row">
        <img
          v-if="status.bound && status.avatarUrl"
          :src="status.avatarUrl"
          class="wechat-bind-card__avatar"
          alt=""
          referrerpolicy="no-referrer"
        />
        <div class="wechat-bind-card__info">
          <span class="wechat-bind-card__label">{{ t('wechatAuth.bindLabel') }}</span>
          <span class="wechat-bind-card__value">
            {{ status.bound ? status.nickname || t('wechatAuth.defaultNickname') : t('wechatAuth.unbound') }}
          </span>
        </div>
        <el-button
          v-if="status.bound"
          link
          type="danger"
          :loading="unbinding"
          @click="handleUnbind"
        >
          {{ t('wechatAuth.unbindButton') }}
        </el-button>
        <el-button
          v-else-if="bindButtonVisible"
          link
          type="primary"
          :loading="starting"
          @click="startBind"
        >
          {{ t('wechatAuth.bindButton') }}
        </el-button>
      </div>
      <p v-if="status.bound && status.boundAt" class="wechat-bind-card__time">
        {{ t('wechatAuth.boundAt') }}：{{ formatTime(status.boundAt) }}
      </p>
      <p v-else-if="hint" class="wechat-bind-card__hint">{{ hint }}</p>
    </div>

    <el-dialog
      v-model="qrOpen"
      :title="t('wechatAuth.bindQrTitle')"
      width="360px"
      destroy-on-close
    >
      <div class="wechat-bind-card__qr">
        <p class="wechat-bind-card__qr-hint">{{ t('wechatAuth.bindQrHint') }}</p>
        <WechatQrPanel
          v-if="qr"
          :key="qr.state"
          :app-id="qr.appId"
          :scope="qr.scope"
          :redirect-uri="qr.redirectUri"
          :state="qr.state"
          :authorize-url="qr.authorizeUrl"
          @refresh="startWebBind()"
        />
      </div>
    </el-dialog>
  </el-card>
</template>

<script setup>
// 个人资料页微信绑定卡片（Issue #848）：展示绑定状态、发起绑定（微信内网页授权 / PC 扫码）、解绑。
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { ElButton, ElCard, ElDialog, ElMessage, ElMessageBox } from 'element-plus';
import { accountApi } from '../../api/account';
import { resolveTenantCodeFromRoute } from '../../utils/tenantRoute.js';
import { buildWechatPending, saveWechatPending, isWechatInApp, isMobileBrowser } from '../../utils/wechatAuth.js';
import WechatQrPanel from './WechatQrPanel.vue';

const { t } = useI18n();
const route = useRoute();
const tenantCode = computed(() => resolveTenantCodeFromRoute(route));
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const inWechat = isWechatInApp(ua);
const mobile = isMobileBrowser(ua);

const status = ref({ bound: false });
const config = ref({ mpConfigured: false, webConfigured: false });
const starting = ref(false);
const unbinding = ref(false);
const qrOpen = ref(false);
const qr = ref(null);

const canBind = computed(() => !!(config.value.mpConfigured || config.value.webConfigured));
const bindButtonVisible = computed(() => {
  if (inWechat) return !!config.value.mpConfigured;
  if (mobile) return false;
  return !!config.value.webConfigured;
});
const hint = computed(() => {
  if (status.value.bound) return '';
  if (!canBind.value) return t('wechatAuth.notConfiguredHint');
  if (!bindButtonVisible.value) {
    return mobile && !inWechat ? t('wechatAuth.bindInWechatHint') : t('wechatAuth.pcOnlyBindHint');
  }
  return '';
});

function formatTime(value) {
  return String(value || '').replace('T', ' ').slice(0, 16);
}

function profilePath() {
  return `/${tenantCode.value}/account/profile`;
}

function saveBindPending(scene, state) {
  saveWechatPending(
    buildWechatPending({
      scene,
      state,
      purpose: 'bind',
      tenantCode: tenantCode.value,
      redirect: profilePath()
    })
  );
}

async function loadStatus() {
  try {
    const res = await accountApi.wechatBindStatus();
    status.value = res?.data || { bound: false };
  } catch {
    // 保持未绑定展示，不阻断页面其它功能
  }
}

async function loadConfig() {
  try {
    const res = await accountApi.wechatConfig();
    const data = res?.data || {};
    config.value = { mpConfigured: !!data.mpConfigured, webConfigured: !!data.webConfigured };
  } catch {
    // 未配置/网络异常：保持默认（不展示绑定入口），不阻断页面其它功能
  }
}

onMounted(async () => {
  await Promise.allSettled([loadStatus(), loadConfig()]);
});

async function startBind() {
  if (starting.value) return;
  if (inWechat && config.value.mpConfigured) {
    starting.value = true;
    try {
      const res = await accountApi.wechatBindAuthorize({ scene: 'mp' });
      const data = res?.data || {};
      if (!data.authorizeUrl || !data.state) throw new Error(t('wechatAuth.bindFailed'));
      saveBindPending('mp', data.state);
      window.location.href = data.authorizeUrl;
    } catch (e) {
      ElMessage.error(e?.message || t('wechatAuth.bindFailed'));
      starting.value = false;
    }
    return;
  }
  await startWebBind();
}

async function startWebBind() {
  if (starting.value) return;
  starting.value = true;
  try {
    const res = await accountApi.wechatBindAuthorize({ scene: 'web' });
    const data = res?.data || {};
    if (!data.appId || !data.state || !data.redirectUri) throw new Error(t('wechatAuth.bindFailed'));
    qr.value = data;
    qrOpen.value = true;
    saveBindPending('web', data.state);
  } catch (e) {
    ElMessage.error(e?.message || t('wechatAuth.bindFailed'));
    qrOpen.value = false;
  } finally {
    starting.value = false;
  }
}

async function handleUnbind() {
  try {
    await ElMessageBox.confirm(t('wechatAuth.unbindConfirm'), t('wechatAuth.unbindButton'), {
      type: 'warning',
      confirmButtonText: t('accountProfile.confirm'),
      cancelButtonText: t('accountProfile.cancel')
    });
  } catch {
    return;
  }
  unbinding.value = true;
  try {
    await accountApi.wechatUnbind();
    ElMessage.success(t('wechatAuth.unbindSuccess'));
    await loadStatus();
  } catch (e) {
    ElMessage.error(e?.message || t('wechatAuth.unbindFailed'));
  } finally {
    unbinding.value = false;
  }
}
</script>

<style scoped>
.wechat-bind-card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wechat-bind-card__row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.wechat-bind-card__avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.wechat-bind-card__info {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.wechat-bind-card__label {
  color: var(--el-text-color-secondary);
  font-size: 14px;
}
.wechat-bind-card__value {
  color: var(--el-text-color-primary);
  font-size: 14px;
  word-break: break-word;
}
.wechat-bind-card__time,
.wechat-bind-card__hint {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.wechat-bind-card__qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.wechat-bind-card__qr-hint {
  margin: 0 0 4px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  text-align: center;
}
</style>
