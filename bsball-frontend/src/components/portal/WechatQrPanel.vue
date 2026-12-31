<template>
  <div class="wechat-qr-panel">
    <p v-if="failed" class="wechat-qr-panel__fallback">
      {{ t('wechatAuth.qrLoadFailed') }}
      <a :href="authorizeUrl" rel="noopener">{{ t('wechatAuth.openQrPage') }}</a>
    </p>
    <div v-else class="wechat-qr-panel__stage">
      <div :id="containerId" class="wechat-qr-panel__box" aria-live="polite"></div>
      <div v-if="loading" class="wechat-qr-panel__loading">{{ t('wechatAuth.qrLoading') }}</div>
    </div>
    <div class="wechat-qr-panel__actions">
      <el-button link type="primary" size="small" @click="$emit('refresh')">
        {{ t('wechatAuth.refreshQr') }}
      </el-button>
    </div>
  </div>
</template>

<script setup>
// 微信内嵌二维码面板（Issue #848）：PC 扫码登录/绑定复用。
// 动态加载微信官方 wxLogin.js 渲染内嵌二维码；脚本不可用时降级为跳转授权页链接。
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ElButton } from 'element-plus';
import { loadWxLogin } from '../../utils/wechatAuth.js';

const props = defineProps({
  appId: { type: String, default: '' },
  scope: { type: String, default: 'snsapi_login' },
  redirectUri: { type: String, default: '' },
  state: { type: String, default: '' },
  authorizeUrl: { type: String, default: '' }
});
defineEmits(['refresh']);

const { t } = useI18n();
const loading = ref(true);
const failed = ref(false);

const containerId = `wechat-qr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

onMounted(async () => {
  try {
    const WxLogin = await loadWxLogin();
    // 官方参数：redirect_uri 需 UrlEncode；self_redirect=false 时扫码确认后在顶层窗口跳转回调页
    new WxLogin({
      self_redirect: false,
      id: containerId,
      appid: props.appId,
      scope: props.scope,
      redirect_uri: encodeURIComponent(props.redirectUri),
      state: props.state,
      stylelite: 1,
      fast_login: 1
    });
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.wechat-qr-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.wechat-qr-panel__stage {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  min-height: 250px;
}
.wechat-qr-panel__box {
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 240px;
  min-height: 250px;
}
.wechat-qr-panel__loading {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  background: var(--el-bg-color);
}
.wechat-qr-panel__fallback {
  margin: 8px 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  text-align: center;
  line-height: 1.6;
}
.wechat-qr-panel__fallback a {
  color: var(--el-color-primary);
}
.wechat-qr-panel__actions {
  text-align: center;
}
</style>
