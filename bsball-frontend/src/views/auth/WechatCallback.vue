<template>
  <div class="wechat-callback-page">
    <div class="wechat-callback-card">
      <h1 class="wechat-callback-card__title">{{ t('wechatAuth.callbackTitle') }}</h1>

      <template v-if="phase === 'processing'">
        <div class="wechat-callback-card__spinner" aria-hidden="true"></div>
        <p class="wechat-callback-card__hint">{{ t('wechatAuth.callbackProcessing') }}</p>
      </template>

      <template v-else-if="phase === 'needRegister'">
        <div v-if="wechatAvatar || wechatNickname" class="wechat-callback-card__wx">
          <img
            v-if="wechatAvatar"
            :src="wechatAvatar"
            class="wechat-callback-card__avatar"
            alt=""
            referrerpolicy="no-referrer"
          />
          <span v-if="wechatNickname" class="wechat-callback-card__nick">{{ wechatNickname }}</span>
        </div>
        <p class="wechat-callback-card__hint">{{ t('wechatAuth.registerHint') }}</p>
        <div class="wechat-callback-card__legal">
          <el-checkbox v-model="acceptLegal">{{ t('wechatAuth.acceptPrefix') }}</el-checkbox>
          <span class="wechat-callback-card__legal-links">
            <template v-for="(doc, index) in legalItems" :key="doc.key">
              <template v-if="index > 0">{{ ' ' + t('wechatAuth.and') + ' ' }}</template>
              <a
                v-if="doc.id"
                :href="legalUrl(doc.id)"
                target="_blank"
                rel="noopener noreferrer"
                >《{{ doc.title }}》</a
              >
              <span v-else>《{{ doc.title }}》</span>
            </template>
          </span>
        </div>
        <p v-if="registerError" class="wechat-callback-card__error">{{ registerError }}</p>
        <div class="wechat-callback-card__actions">
          <el-button @click="backToLogin">{{ t('wechatAuth.cancel') }}</el-button>
          <el-button type="success" :loading="submitting" @click="confirmRegister">
            {{ t('wechatAuth.confirmRegister') }}
          </el-button>
        </div>
      </template>

      <template v-else-if="phase === 'error'">
        <p class="wechat-callback-card__error">{{ errorMessage }}</p>
        <div class="wechat-callback-card__actions">
          <el-button type="primary" @click="backFromError">
            {{ isBind ? t('wechatAuth.backToProfile') : t('wechatAuth.backToLogin') }}
          </el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
// 微信授权回调页（Issue #848，顶层路由 /wechat/callback，不依附租户外壳）：
// 1) 校验 query.state 与发起前 sessionStorage 暂存一致（防串号/CSRF）；
// 2) purpose=bind → 调 /account/wechat/bind 完成绑定；否则调 /auth/wechat/login；
// 3) 已绑定直接登录并回跳；未绑定（needRegister）展示协议确认，确认后调 /auth/wechat/register 建号登录。
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ElButton, ElCheckbox, ElMessage } from 'element-plus';
import { accountApi } from '../../api/account';
import { useAuthStore } from '../../stores/auth';
import { DEFAULT_TENANT_CODE } from '../../utils/tenantRoute.js';
import {
  readWechatPending,
  clearWechatPending,
  resolveWechatScene,
  resolvePostAuthPath,
  resolveLoginTenantCode
} from '../../utils/wechatAuth.js';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const phase = ref('processing');
const errorMessage = ref('');
const pending = ref(null);
const scene = ref('');
const registerTicket = ref('');
const wechatNickname = ref('');
const wechatAvatar = ref('');
const legalDocs = ref(null);
const acceptLegal = ref(false);
const submitting = ref(false);
const registerError = ref('');

const tenantCode = computed(() => pending.value?.tenantCode || DEFAULT_TENANT_CODE);
const isBind = computed(() => pending.value?.purpose === 'bind');
const baseUrl = ((import.meta.env && import.meta.env.BASE_URL) || '/bs-ball/').replace(/\/+$/, '');
const legalItems = computed(() => [
  {
    key: 'terms',
    id: legalDocs.value?.termsOfService?.id,
    title: legalDocs.value?.termsOfService?.title || t('wechatAuth.termsFallback')
  },
  {
    key: 'privacy',
    id: legalDocs.value?.privacyPolicy?.id,
    title: legalDocs.value?.privacyPolicy?.title || t('wechatAuth.privacyFallback')
  }
]);

function legalUrl(id) {
  return `${baseUrl}/docs/${id}`;
}

function fail(message) {
  // 回调 code 一次性、pending 已失效：清掉暂存避免误用旧状态重试
  clearWechatPending();
  errorMessage.value = message || t('wechatAuth.callbackFailed');
  phase.value = 'error';
}

function backToLogin() {
  clearWechatPending();
  router.replace(`/${tenantCode.value}/account/login`);
}

function backFromError() {
  if (isBind.value) {
    clearWechatPending();
    router.replace(`/${tenantCode.value}/account/profile`);
    return;
  }
  backToLogin();
}

onMounted(async () => {
  const code = typeof route.query.code === 'string' ? route.query.code : '';
  const state = typeof route.query.state === 'string' ? route.query.state : '';
  if (!code || !state) {
    fail(t('wechatAuth.callbackMissingParams'));
    return;
  }
  // 严格校验：必须存在发起前暂存且 state 完全一致（缺失/不符一律拒绝，防登录 CSRF/会话固定）
  const stored = readWechatPending();
  if (!stored || stored.state !== state) {
    pending.value = null;
    fail(t('wechatAuth.callbackStateMismatch'));
    return;
  }
  pending.value = stored;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  scene.value = resolveWechatScene({ pending: stored, queryState: state, userAgent: ua });
  if (stored.purpose === 'bind') {
    await handleBind(code, state);
    return;
  }
  await handleLogin(code, state);
});

async function handleBind(code, state) {
  try {
    // 顶层回调路由的 URL 租户段不可靠：显式用 pending.tenantCode 指定租户与对应 token（H2）
    await accountApi.wechatBind({ scene: scene.value, code, state }, tenantCode.value);
    ElMessage.success(t('wechatAuth.bindSuccess'));
    clearWechatPending();
    const tc = tenantCode.value;
    const target = resolvePostAuthPath({
      tenantCode: tc,
      redirect: pending.value?.redirect,
      defaultPath: `/${tc}/account/profile`
    });
    await router.replace(target);
  } catch (e) {
    fail(e?.message || t('wechatAuth.bindFailed'));
  }
}

async function handleLogin(code, state) {
  try {
    const res = await accountApi.wechatLogin({ scene: scene.value, code, state });
    const data = res?.data || {};
    if (data.needRegister) {
      registerTicket.value = data.registerTicket || '';
      wechatNickname.value = data.nickname || '';
      wechatAvatar.value = data.avatarUrl || '';
      phase.value = 'needRegister';
      loadLegalDocs();
      return;
    }
    await finishLogin(data);
  } catch (e) {
    fail(e?.message || t('wechatAuth.callbackFailed'));
  }
}

async function loadLegalDocs() {
  try {
    const res = await accountApi.legalDocs();
    legalDocs.value = res?.data || null;
  } catch {
    legalDocs.value = null;
  }
}

async function confirmRegister() {
  if (!acceptLegal.value) {
    ElMessage.warning(t('wechatAuth.mustAcceptLegal'));
    return;
  }
  if (submitting.value) return;
  submitting.value = true;
  registerError.value = '';
  try {
    const res = await accountApi.wechatRegister({
      registerTicket: registerTicket.value,
      acceptTerms: true,
      acceptPrivacy: true
    });
    ElMessage.success(t('wechatAuth.registerSuccess'));
    await finishLogin(res?.data || {});
  } catch (e) {
    registerError.value = e?.message || t('wechatAuth.callbackFailed');
  } finally {
    submitting.value = false;
  }
}

async function finishLogin(data) {
  const user = data.user || {};
  const tc = resolveLoginTenantCode(user, pending.value);
  authStore.completeLogin(tc, data.token, user);
  clearWechatPending();
  phase.value = 'done';
  const target = resolvePostAuthPath({ tenantCode: tc, redirect: pending.value?.redirect });
  await router.replace(target);
}
</script>

<style scoped>
.wechat-callback-page {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 24px 16px;
  background: linear-gradient(135deg, #001529 0%, #051e45 100%);
  box-sizing: border-box;
}
:global(html.dark) .wechat-callback-page {
  background: linear-gradient(135deg, #0b1220 0%, #111827 100%);
}
.wechat-callback-card {
  width: 100%;
  max-width: 420px;
  padding: 36px 32px 30px;
  border-radius: 8px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  box-sizing: border-box;
}
.wechat-callback-card__title {
  margin: 0 0 18px;
  font-size: 22px;
  text-align: center;
}
.wechat-callback-card__spinner {
  width: 32px;
  height: 32px;
  margin: 18px auto 12px;
  border: 3px solid var(--el-border-color-lighter);
  border-top-color: var(--el-color-success);
  border-radius: 50%;
  animation: wechat-callback-spin 0.9s linear infinite;
}
@keyframes wechat-callback-spin {
  to {
    transform: rotate(360deg);
  }
}
.wechat-callback-card__hint {
  margin: 0 0 14px;
  color: var(--el-text-color-secondary);
  font-size: 14px;
  line-height: 1.6;
  text-align: center;
}
.wechat-callback-card__wx {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 12px;
}
.wechat-callback-card__avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
}
.wechat-callback-card__nick {
  font-size: 15px;
  color: var(--el-text-color-primary);
  font-weight: 600;
}
.wechat-callback-card__legal {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  margin-bottom: 14px;
  line-height: 1.6;
}
.wechat-callback-card__legal-links a {
  color: var(--el-color-primary);
  text-decoration: none;
}
.wechat-callback-card__legal-links a:hover {
  text-decoration: underline;
}
.wechat-callback-card__error {
  margin: 0 0 14px;
  color: var(--el-color-danger);
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
  word-break: break-word;
}
.wechat-callback-card__actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 8px;
}
</style>
