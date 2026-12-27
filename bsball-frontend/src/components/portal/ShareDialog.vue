<template>
  <el-dialog
    v-model="visible"
    class="share-dialog"
    width="min(462px, calc(100vw - 24px))"
    align-center
    append-to-body
    destroy-on-close
    :show-close="false"
  >
    <div class="sd">
      <div class="sd-top">
        <div class="sd-head-main">
          <span v-if="kicker" class="sd-kicker">{{ kicker }}</span>
          <h3 class="sd-context">{{ title }}</h3>
          <p v-if="description" class="sd-desc">{{ description }}</p>
        </div>
        <button type="button" class="sd-close" :aria-label="t('share.close')" @click="visible = false">×</button>
      </div>

      <div class="sd-platforms" role="group" :aria-label="t('share.platformsLabel')">
        <button type="button" class="sd-plat" @click="onPlatform('wechat')">
          <span class="sd-plat-ico sd-ico-wechat" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M9 4C5.7 4 3 6.2 3 9c0 1.6.9 3 2.3 3.9L5 15l2.2-1.1c.6.2 1.2.3 1.8.4-.1-.4-.2-.9-.2-1.3 0-3 2.9-5.4 6.4-5.4h.4C14.9 5.5 12.2 4 9 4zm-2.2 3.1c.5 0 .9.4.9.9s-.4.9-.9.9-.9-.4-.9-.9.4-.9.9-.9zm4.4 0c.5 0 .9.4.9.9s-.4.9-.9.9-.9-.4-.9-.9.4-.9.9-.9z" />
              <path d="M21 12.7c0-2.3-2.2-4.1-4.9-4.1s-4.9 1.8-4.9 4.1 2.2 4.1 4.9 4.1c.5 0 1.1-.1 1.6-.2L19 17l-.2-1.7c1.3-.7 2.2-1.6 2.2-2.6zm-6.5-1.2c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7zm3.2 0c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7z" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.wechatFriend') }}</span>
        </button>
        <button type="button" class="sd-plat" @click="onPlatform('moments')">
          <span class="sd-plat-ico sd-ico-moments" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <circle cx="12" cy="12" r="3.2" />
              <circle cx="12" cy="4" r="1.6" />
              <circle cx="12" cy="20" r="1.6" />
              <circle cx="4" cy="8" r="1.6" />
              <circle cx="20" cy="8" r="1.6" />
              <circle cx="4" cy="16" r="1.6" />
              <circle cx="20" cy="16" r="1.6" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.moments') }}</span>
        </button>
        <button type="button" class="sd-plat" @click="onPlatform('xhs')">
          <span class="sd-plat-ico sd-ico-xhs" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M4 5.5A1.5 1.5 0 015.5 4H11v16H5.5A1.5 1.5 0 014 18.5v-13z" />
              <path d="M13 4h5.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H13V4z" />
              <path d="M7 8h2M7 11.5h2M15 8h2M15 11.5h2" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.xhs') }}</span>
        </button>
        <button type="button" class="sd-plat" @click="onPlatform('whatsapp')">
          <span class="sd-plat-ico sd-ico-wa" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3a9 9 0 00-7.7 13.6L3 21l4.6-1.2A9 9 0 1012 3zm0 2a7 7 0 110 14 7 7 0 01-3.5-1l-.4-.2-2.2.6.6-2.1-.2-.4A7 7 0 0112 5z" />
              <path d="M9.4 8.7c.2-.4.4-.4.6-.5h.5c.2 0 .4 0 .6.4l.8 1.8c.1.2 0 .4-.1.5l-.5.6c-.1.2-.2.3 0 .6a7.2 7.2 0 002.8 2.4c.3.1.4.1.6-.1l.6-.8c.2-.2.3-.2.5-.1l1.8.9c.3.1.4.2.4.4 0 .2-.1 1-.5 1.5-.4.5-1.2.9-2.3.9-1.1 0-3-.8-4.4-2.2-1.4-1.4-2-2.9-2-4 0-1 .5-1.8 1-2.3z" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.whatsapp') }}</span>
        </button>
        <button type="button" class="sd-plat" @click="onPlatform('facebook')">
          <span class="sd-plat-ico sd-ico-fb" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M13.6 21v-7.1h2.4l.4-2.8h-2.8V9.3c0-.8.2-1.4 1.4-1.4h1.5V5.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2.1H8.3v2.8h2.4V21h2.9z" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.facebook') }}</span>
        </button>
        <button type="button" class="sd-plat" @click="onPlatform('instagram')">
          <span class="sd-plat-ico sd-ico-ig" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <rect x="4" y="4" width="16" height="16" rx="4.5" />
              <circle cx="12" cy="12" r="3.6" />
              <circle cx="17" cy="7" r="1.1" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.instagram') }}</span>
        </button>
        <button type="button" class="sd-plat" @click="onPlatform('x')">
          <span class="sd-plat-ico sd-ico-x" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 4l6.9 9.1L4.4 20h2.5l5.2-5.4L16.9 20H20l-7.2-9.5L18.7 4h-2.4l-4.7 5L7.1 4H4z" />
            </svg>
          </span>
          <span class="sd-plat-label">{{ t('share.platforms.x') }}</span>
        </button>
      </div>

      <div v-if="guide" class="sd-guide" role="status">
        <b>{{ guide.title }}</b>
        <span>{{ guide.body }}</span>
      </div>

      <div class="sd-link-row">
        <span class="sd-link-url" :title="shareUrl">{{ shareUrl }}</span>
        <button type="button" class="sd-copy" :disabled="!shareUrl" @click="copyLink()">{{ copied ? t('share.copied') : t('share.copy') }}</button>
      </div>

      <div v-if="posterEnabled && posterTitle" class="sd-poster-row">
        <div class="sd-poster-info">
          <b>{{ posterTitle }}</b>
          <span v-if="posterDesc">{{ posterDesc }}</span>
        </div>
        <button
          type="button"
          class="sd-poster-btn"
          :disabled="posterDisabled || posterLoading"
          @click="emit('generate-poster')"
        >
          {{ posterAction }}
        </button>
      </div>
      <slot name="poster-extra"></slot>

      <div v-if="!isWechat && qrUrl" class="sd-qr-strip">
        <img :src="qrUrl" class="sd-qr" :alt="t('share.qrAlt')" />
        <div class="sd-qr-text">
          <b>{{ t('share.qrCaption') }}</b>
          <span>{{ t('share.qrTip') }}</span>
        </div>
      </div>

      <p v-if="footnote" class="sd-footnote">{{ footnote }}</p>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import QrCode from 'qrcode';
import { isWechatBrowser } from '../../utils/wechatJssdk';
import {
  buildFacebookShareUrl,
  buildWhatsappShareUrl,
  buildXShareUrl
} from '../../utils/sharePlatforms';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  kicker: { type: String, default: '' },
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  shareUrl: { type: String, default: '' },
  footnote: { type: String, default: '' },
  posterEnabled: { type: Boolean, default: false },
  posterTitle: { type: String, default: '' },
  posterDesc: { type: String, default: '' },
  posterAction: { type: String, default: '' },
  posterLoading: { type: Boolean, default: false },
  posterDisabled: { type: Boolean, default: false }
});
const emit = defineEmits(['update:modelValue', 'generate-poster']);
const { t } = useI18n();

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
});
const isWechat = computed(() => isWechatBrowser());
const guide = ref(null);
const copied = ref(false);
const qrUrl = ref('');

let copiedTimer = 0;
let qrSeq = 0;
let qrForUrl = '';

watch(visible, (open) => {
  guide.value = null;
  copied.value = false;
  if (open) ensureQr();
});
watch(() => props.shareUrl, () => {
  if (visible.value) ensureQr();
});

async function ensureQr() {
  const url = props.shareUrl;
  if (!url || isWechat.value) {
    qrUrl.value = '';
    return;
  }
  if (qrUrl.value && qrForUrl === url) return;
  const seq = ++qrSeq;
  try {
    const dataUrl = await QrCode.toDataURL(url, { width: 360, margin: 1, errorCorrectionLevel: 'M' });
    if (seq === qrSeq && props.shareUrl === url) {
      qrUrl.value = dataUrl;
      qrForUrl = url;
    }
  } catch {
    if (seq === qrSeq) qrUrl.value = '';
  }
}

// 无网页分享能力的平台：点击后静默复制链接，并提示去 App 内粘贴
const COPY_GUIDE_KEYS = {
  xhs: ['share.guideXhsTitle', 'share.guideXhsBody'],
  instagram: ['share.guideIgTitle', 'share.guideIgBody']
};

function copyWithTextarea(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    if (!document.execCommand('copy')) throw new Error('copy failed');
  } finally {
    ta.remove();
  }
}

async function writeClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // 剪贴板 API 被拒：回退到 textarea 复制
    }
  }
  copyWithTextarea(text);
}

async function copyLink(withFeedback = true) {
  if (!props.shareUrl) return false;
  try {
    await writeClipboard(props.shareUrl);
    if (withFeedback) {
      ElMessage.success(t('share.copySuccess'));
      copied.value = true;
      window.clearTimeout(copiedTimer);
      copiedTimer = window.setTimeout(() => { copied.value = false; }, 1500);
    }
    return true;
  } catch {
    ElMessage.error(t('share.copyFail'));
    return false;
  }
}

function showGuide(titleKey, bodyKey) {
  guide.value = { title: t(titleKey), body: t(bodyKey) };
}

// 复制成功才展示「已复制」引导，避免复制失败时文案自相矛盾
async function copyAndGuide(guideKeys) {
  const ok = await copyLink(false);
  if (ok) showGuide(...guideKeys);
}

async function onPlatform(key) {
  if (key === 'wechat' || key === 'moments') {
    if (isWechat.value) {
      showGuide('share.guideWechatTitle', 'share.guideWechatBody');
    } else {
      await copyAndGuide(['share.guideOutsideWechatTitle', 'share.guideOutsideWechatBody']);
    }
    return;
  }
  const guideKeys = COPY_GUIDE_KEYS[key];
  if (guideKeys) {
    await copyAndGuide(guideKeys);
    return;
  }
  const url = platformUrl(key);
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

function platformUrl(key) {
  if (!props.shareUrl) return '';
  if (key === 'whatsapp') return buildWhatsappShareUrl(props.shareUrl, props.title);
  if (key === 'facebook') return buildFacebookShareUrl(props.shareUrl);
  if (key === 'x') return buildXShareUrl(props.shareUrl, props.title);
  return '';
}
</script>

<style scoped>
:global(.share-dialog) {
  padding: 0;
  border-radius: 18px;
  background: var(--bs-surface);
  box-shadow: 0 26px 60px rgba(0, 0, 0, 0.28);
}

/* 覆盖全局移动端弹窗固定 96dvh/96vw 尺寸，分享弹窗按内容自适应 */
:global(body .el-overlay .el-dialog.share-dialog) {
  height: auto !important;
  width: min(462px, calc(100vw - 24px)) !important;
  max-width: none !important;
  margin: auto !important;
}

:global(.share-dialog .el-dialog__header) {
  display: none;
}

/* 覆盖全局移动端弹窗 body 固定高度（96dvh-118px），分享弹窗按内容自适应 */
:global(body .el-overlay .el-dialog.share-dialog .el-dialog__body) {
  height: auto !important;
  max-height: calc(100dvh - 24px);
  padding: 0 !important;
  overflow-y: auto;
}

.sd {
  padding: 20px 22px 18px;
  color: var(--bs-text);
  font-family: var(--bs-font-sans);
}

.sd-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.sd-head-main {
  min-width: 0;
  flex: 1;
}

.sd-kicker {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--bs-accent-ink);
  text-transform: uppercase;
}

.sd-context {
  margin: 7px 0 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--bs-ink);
}

.sd-desc {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--bs-text-muted);
}

.sd-close {
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  border: 1px solid var(--bs-hairline);
  border-radius: 50%;
  background: var(--bs-surface);
  color: var(--bs-text-muted);
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
}

.sd-close:hover {
  border-color: var(--bs-accent);
  color: var(--bs-accent-ink);
}

.sd-platforms {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin: 18px 0 4px;
}

.sd-plat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 2px 0;
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}

.sd-plat-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  color: #fff;
  transition: transform var(--bs-motion-fast, 160ms) ease;
}

.sd-plat:hover .sd-plat-ico {
  transform: translateY(-2px);
}

.sd-plat-label {
  font-size: 11px;
  color: var(--bs-text);
  white-space: nowrap;
}

.sd-plat-ico svg {
  width: 24px;
  height: 24px;
}

.sd-ico-wechat,
.sd-ico-moments {
  background: #07c160;
}

.sd-ico-xhs {
  background: #ff2442;
}

.sd-ico-wa {
  background: linear-gradient(145deg, #25d366 8%, #128c7e 92%);
}

.sd-ico-fb {
  background: #1877f2;
}

.sd-ico-ig {
  background: radial-gradient(circle at 28% 110%, #fdc468 6%, #f58529 24%, #dd2a7b 52%, #8134af 78%, #515bd4 96%);
}

.sd-ico-x {
  background: #0f1419;
}

.sd-guide {
  display: grid;
  gap: 2px;
  margin: 12px 0 0;
  padding: 9px 11px;
  border-left: 3px solid var(--bs-accent);
  border-radius: 6px;
  background: var(--bs-accent-soft);
  color: var(--bs-accent-ink);
  font-size: 11px;
  line-height: 1.6;
}

.sd-guide b {
  font-size: 12px;
}

.sd-link-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding: 5px 5px 5px 11px;
  border: 1px solid var(--bs-hairline);
  border-radius: 10px;
  background: var(--bs-canvas-soft);
}

.sd-link-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--bs-font-num);
  font-size: 11px;
  color: var(--bs-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sd-copy {
  flex: 0 0 auto;
  min-height: 32px;
  padding: 4px 16px;
  border: 0;
  border-radius: 8px;
  background: var(--bs-ink);
  color: var(--bs-surface);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.sd-copy:hover:not(:disabled) {
  opacity: 0.88;
}

.sd-copy:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sd-poster-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding: 9px 12px;
  border: 1px solid var(--bs-accent);
  border-radius: 10px;
  background: var(--bs-accent-soft);
}

.sd-poster-info {
  display: grid;
  gap: 1px;
  min-width: 0;
}

.sd-poster-info b {
  font-size: 12px;
  color: var(--bs-accent-ink);
}

.sd-poster-info span {
  font-size: 11px;
  color: var(--bs-text-muted);
}

.sd-poster-btn {
  flex: 0 0 auto;
  min-height: 32px;
  padding: 4px 13px;
  border: 1px solid var(--bs-accent);
  border-radius: 999px;
  background: var(--bs-surface);
  color: var(--bs-accent-ink);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.sd-poster-btn:hover:not(:disabled) {
  background: var(--bs-accent-soft);
}

.sd-poster-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sd-qr-strip {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px dashed var(--bs-hairline);
  border-radius: 10px;
  background: var(--bs-surface-soft);
}

.sd-qr {
  flex: 0 0 auto;
  width: 76px;
  height: 76px;
  border-radius: 6px;
  background: #fff;
  display: block;
}

.sd-qr-text {
  display: grid;
  gap: 2px;
}

.sd-qr-text b {
  font-size: 12px;
  color: var(--bs-ink);
}

.sd-qr-text span {
  font-size: 11px;
  color: var(--bs-text-muted);
}

.sd-footnote {
  margin: 12px 0 0;
  font-size: 11px;
  line-height: 1.65;
  color: var(--bs-text-muted);
}

@media (max-width: 540px) {
  .sd-platforms {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    row-gap: 14px;
  }

  .sd {
    padding: 18px 16px 16px;
  }
}
</style>
