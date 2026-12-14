// MY TEAM 入口资格 composable（任务 #38）
// 登录响应与 /auth/me 均带 roleCodes/teamIds/features（后端任务 #36）；
// 旧会话的 localStorage 用户对象可能缺三字段，故提供 refresh() 经 /auth/me 刷新。
import { computed } from 'vue';
import { useAuthStore } from '../stores/auth';
import { authApi } from '../api/account';
import { resolveToken } from '../api/tokenStorage';
import { hasMyTeamAccess } from '../utils/myTeamAccess';

export function useMyTeamAccess() {
  const auth = useAuthStore();
  const eligible = computed(() => hasMyTeamAccess(auth.user));

  // 有 token 才刷新；失败静默（401 时 request 层已按门户语义清理会话）
  async function refresh() {
    if (!resolveToken()) return null;
    try {
      const res = await authApi.me();
      if (res?.data) {
        // /auth/me 响应为包装形状 data={user:{...}}（与 App.vue 消费口径一致）；兼容旧扁平形状
        const user = res.data?.user ?? res.data;
        auth.setUser(user);
        return user;
      }
    } catch {
      // 静默：资格按既有 store 数据判定
    }
    return null;
  }

  return { eligible, refresh };
}