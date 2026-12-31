<template>
  <div v-if="visible" class="wechat-auth-entry">
    <div class="wechat-auth-entry__divider"><span>{{ t('wechatAuth.divider') }}</span></div>
    <el-button
      v-if="showMainButton"
      class="wechat-auth-entry__btn"
      :loading="busy"
      @click="handleMainClick"
    >
      <svg class="wechat-auth-entry__icon" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M9.2 4C5.2 4 2 6.7 2 10c0 1.9 1.1 3.6 2.8 4.7L4 17l2.6-1.3c.8.2 1.7.3 2.6.3h.5c-.2-.6-.3-1.2-.3-1.9 0-3.1 2.9-5.6 6.5-5.6h.5C15.9 5.9 12.9 4 9.2 4zM6.8 8.7a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8zm5 0a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8z" />
        <path fill="currentColor" d="M15.9 9.9c-3 0-5.4 2-5.4 4.4s2.4 4.4 5.4 4.4c.7 0 1.4-.1 2-.3L20 19.5l-.7-2c1.3-.9 2.1-2.1 2.1-3.5 0-2.3-2.5-4.1-5.5-4.1zm-1.8 3.7a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5zm3.6 0a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5z" />
      </svg>
      <span>{{ mainButtonText }}</span>
    </el-button>
    <p v-else-if="showMobileHint" class="wechat-auth-entry__hint">{{ t('wechatAuth.inWechatHint') }}</p>
    <div v-else-if="showQrPanel" class="wechat-auth-entry__qr">
      <p class="wechat-auth-entry__qr-title">{{ t('wechatAuth.qrHint') }}</p>
      <WechatQrPanel
        :key="qr.state"
        :app-id="qr.appId"
        :scope="qr.scope"
        :redirect-uri="qr.redirectUri"
        :state="qr.state"
        :authorize-url="qr.authorizeUrl"
        @refresh="startWebQr(true)"
      />
      <el-button link size="small" @click="qrOpen = false">{{ t('wechatAuth.collapseQr') }}</el-button>
    </div>
    <p v-if="error" class="wechat-auth-entry__error">{{ error }}</p>
  </div>
</template>

<script setup>
// 登录/注册页微信入口（Issue #848）：
// - 微信内 H5：用户点击按钮触发服务号网页授权（用户手势，避免被微信降级为快照页）；
// - PC 浏览器：展开内嵌二维码（网站应用扫码）；手机浏览器（微信外）提示在微信中打开。
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { ElButton } from 'element-plus';
import { accountApi } from '../../api/account';
import { resolveTenantCodeFromRoute } from '../../utils/tenantRoute.js';
import {
  buildWechatPending,
  saveWechatPending,
  isWechatInApp,
  isMobileBrowser
} from '../../utils/wechatAuth.js';
import WechatQrPanel from './WechatQrPanel.vue';

const props = defineProps({
  mode: { type: String, default: 'login' }
});

const { t } = useI18n();
const route = useRoute();
const tenantCode = computed(() => resolveTenantCodeFromRoute(route));
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const inWechat = isWechatInApp(ua);
const mobile = isMobileBrowser(ua);

const config = ref({ mpConfigured: false, webConfigured: false, webAppId: '' });
const busy = ref(false);
const qrOpen = ref(false);
const qr = ref(null);
const error = ref('');

const visible = computed(() => {
  if (inWechat) return !!config.value.mpConfigured;
  if (mobile) return !!config.value.mpConfigured;
  return !!config.value.webConfigured;
});
const showMainButton = computed(() => {
  if (inWechat) return config.value.mpConfigured;
  return !mobile && config.value.webConfigured && !qrOpen.value;
});
const showMobileHint = computed(() => !inWechat && mobile && config.value.mpConfigured);
const showQrPanel = computed(
  () => !inWechat && !mobile && config.value.webConfigured && qrOpen.value && !!qr.value
);
const mainButtonText = computed(() => {
  if (inWechat) return props.mode === 'register' ? t('wechatAuth.registerButton') : t('wechatAuth.loginButton');
  return t('wechatAuth.qrOpen');
});

function redirectTarget() {
  return typeof route.query.redirect === 'string' ? route.query.redirect : null;
}

function handleMainClick() {
  if (inWechat) {
    startMpLogin();
  } else {
    startWebQr();
  }
}

function saveLoginPending(scene, state) {
  saveWechatPending(
    buildWechatPending({
      scene,
      state,
      purpose: 'login',
      mode: props.mode,
      tenantCode: tenantCode.value,
      redirect: redirectTarget()
    })
  );
}

onMounted(async () => {
  try {
    const res = await accountApi.wechatConfig();
    const data = res?.data || {};
    config.value = {
      mpConfigured: !!data.mpConfigured,
      webConfigured: !!data.webConfigured,
      webAppId: data.webAppId || ''
    };
  } catch {
    // 未配置/网络异常：保持默认（不展示入口），不影响现有登录注册
  }
});

async function startMpLogin() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const res = await accountApi.wechatAuthorize({ scene: 'mp', tenantCode: tenantCode.value });
    const data = res?.data || {};
    if (!data.authorizeUrl || !data.state) throw new Error(t('wechatAuth.loginFailed'));
    saveLoginPending('mp', data.state);
    window.location.href = data.authorizeUrl;
  } catch (e) {
    error.value = e?.message || t('wechatAuth.loginFailed');
    busy.value = false;
  }
}

async function startWebQr(refresh = false) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const res = await accountApi.wechatAuthorize({ scene: 'web', tenantCode: tenantCode.value });
    const data = res?.data || {};
    if (!data.appId || !data.state || !data.redirectUri) throw new Error(t('wechatAuth.loginFailed'));
    qr.value = data;
    qrOpen.value = true;
    saveLoginPending('web', data.state);
  } catch (e) {
    error.value = e?.message || t('wechatAuth.loginFailed');
    if (refresh) qrOpen.value = false;
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.wechat-auth-entry {
  margin-top: 14px;
}
.wechat-auth-entry__divider {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  margin: 4px 0 12px;
}
.wechat-auth-entry__divider::before,
.wechat-auth-entry__divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--el-border-color-lighter);
}
.wechat-auth-entry__btn {
  width: 100%;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #fff;
  background: var(--el-color-success);
  border-color: var(--el-color-success);
}
.wechat-auth-entry__btn:hover,
.wechat-auth-entry__btn:focus {
  color: #fff;
  background: var(--el-color-success-light-3);
  border-color: var(--el-color-success-light-3);
}
.wechat-auth-entry__icon {
  width: 18px;
  height: 18px;
}
.wechat-auth-entry__hint {
  text-align: center;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  margin: 0;
}
.wechat-auth-entry__qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 0 2px;
}
.wechat-auth-entry__qr-title {
  text-align: center;
  color: var(--el-text-color-regular);
  font-size: 13px;
  margin: 0 0 4px;
}
.wechat-auth-entry__error {
  color: var(--el-color-danger);
  text-align: center;
  font-size: 13px;
  margin: 8px 0 0;
  word-break: break-word;
}
</style>
