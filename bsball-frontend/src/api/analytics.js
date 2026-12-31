// 用户行为分析 API（仅超管；GET /sys/analytics/*）
// 失败由 getData 统一 toast 并返回 null，页面显示空态与重试按钮
import { getData } from './request';

const BASE = '/api/sys/analytics';

export const analyticsApi = {
  overview: (params) => getData(`${BASE}/overview`, params),
  pages: (params) => getData(`${BASE}/pages`, params),
  features: (params) => getData(`${BASE}/features`, params),
  flows: (params) => getData(`${BASE}/flows`, params)
};
