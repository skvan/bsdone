import { createApp } from 'vue';
import { createPinia } from 'pinia';
import ElementPlus, { ElDialog, ElMessageBox } from 'element-plus';
import 'element-plus/dist/index.css';
// 暗色主题变量表（全部规则以 html.dark 门控，亮色零影响）；对齐旧版编译产物，
// 缺失会导致深色主题下 --el-* 变量不切换，卡片/文字仍为亮色值（首页等门户页白底不可读）。
import 'element-plus/theme-chalk/dark/css-vars.css';
import App from './App.vue';
import router from './router';
import { i18n } from './i18n';
import { useSettingsStore } from './stores/settings';
import { startVersionCheck } from './composables/useVersionCheck';
import { initAnalytics } from './utils/analyticsTracker';
import { installMessageDedupe } from './utils/messageDedupe';
import { installPortalDevtoolsGuard } from './composables/portalDevtoolsGuard';
import './styles/index.css';
// 网站设计语言（DESIGN.md）：--bs-* 语义令牌与 .clubhouse-page 作用域映射
import './styles/design-tokens.css';

// 装配顺序对齐编译产物入口：消息去重 ur() → pinia → 弹窗默认值补丁 → i18n → Element Plus → router → mount → 版本检查 → devtools 检测上报
// 说明：全局注册 Element Plus 与旧版编译产物行为对齐（旧入口 chunk 全局注册）。
// 路由 99 条已全量注册；页面/布局按批次以 meta.plannedComponent 逐个替换。
// 全局消息去重（ElMessage.error/warning 2.5s 同文案抑制；对应编译产物 ur()）
installMessageDedupe();

const app = createApp(App);

app.use(createPinia());

// 弹窗点击遮罩关闭默认值取自界面设置（编译产物对两个 EP 弹窗组件打补丁）
try {
  const settings = useSettingsStore();
  ElMessageBox.props.closeOnClickModal.default = () => settings.modalCloseOnClickMask;
  ElDialog.props.closeOnClickModal.default = () => settings.modalCloseOnClickMask;
} catch {
  // ignore
}

app.use(i18n);
app.use(ElementPlus);
app.use(router);

// 浏览器历史滚动恢复交由路由 scrollBehavior 处理（与编译产物一致）
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
}

app.mount('#app');

// 版本更新检查（立即检查 + 5 分钟轮询 + 可见性触发）
startVersionCheck();

// 用户行为埋点（生产构建 + 真实浏览器启用；采集范围由功能目录白名单决定）
initAnalytics();

// 开发者工具检测上报（门户路径启用；对应编译产物 Se.isReady().then(() => nr(Se))）
router.isReady().then(() => {
  installPortalDevtoolsGuard(router);
});
