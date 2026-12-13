// 用户功能授权 API（任务 #38；后端任务 #37 SysUserFeatureApi）
// 契约：Result 封装；code=1000(no_data) 视为空结果（request 层 isSuccessCode 已放行 1000-1999）。
//  - GET /sys/user-feature/list?userId= → data: string[]（无授予回 []；未登入 401；缺 userId 400；越权 403）
//  - PUT /sys/user-feature/replace {userId, featureKeys} → data: boolean（整体替换，不在清单内者软删撤销）
//    未知 key 400「不支持的功能键: xxx」；用户不存在 404；越权 403。
// 目前唯一合法 feature_key：quick_record。后端缓存 TTL 30s，保存成功后最迟 30 秒生效。
import { get, put } from './request';

export const FEATURE_KEY_QUICK_RECORD = 'quick_record';

export const userFeatureApi = {
  list: (userId) =>
    get(`/api/sys/user-feature/list?userId=${encodeURIComponent(userId)}`).then((r) => r?.data ?? []),
  replace: (userId, featureKeys) => put('/api/sys/user-feature/replace', { userId, featureKeys })
};