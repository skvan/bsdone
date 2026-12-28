// 账户与认证 API —— 行为与端点移植自编译产物 account chunk（B0 契约）
import { get, patch, post, put } from './request';
import { getTenantToken } from './tokenStorage';

// 认证 API（编译产物 authApi：登录/验证码/租户切换/当前用户/改密）
export const authApi = {
  me: () => get('/api/auth/me'),
  // 管理台/门户登录（Login.js / AccountLogin.js）
  login: (data) => post('/api/auth/login', data),
  // 验证码配置与图片（验证码关闭时后端返回 enabled=false）
  captchaOptions: (params) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return get(`/api/auth/captcha/options${qs}`);
  },
  captchaImage: (params) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return get(`/api/auth/captcha/image${qs}`);
  },
  // 点选验证码校验（门户登录页）
  verifyClickCaptcha: (data) => post('/api/auth/captcha/verify-click', data),
  switchTenant: (tenantId) => post('/api/auth/switch-tenant', { tenantId }),
  changePassword: (data) => patch('/api/auth/change-password', data),
  // 拖拽验证码校验（PortalDragCaptcha 使用）
  verifyDragCaptcha: (data) => post('/api/auth/captcha/verify-drag', data)
};

export const accountApi = {
  legalDocs: () => get('/api/auth/legal-docs'),
  sendSms: (data) => post('/api/auth/sms/send', data),
  register: (data) => post('/api/auth/register', data),
  loginByPhone: (data) => post('/api/auth/login-by-phone', data),
  // 微信注册/登录/绑定（Issue #848）：公开端点不带 Authorization；/account/wechat* 需登录
  wechatConfig: () => get('/api/auth/wechat/config'),
  wechatAuthorize: (data) => post('/api/auth/wechat/authorize', data),
  wechatLogin: (data) => post('/api/auth/wechat/login', data),
  wechatRegister: (data) => post('/api/auth/wechat/register', data),
  wechatBindStatus: () => get('/api/account/wechat'),
  wechatBindAuthorize: (data) => post('/api/account/wechat/bind/authorize', data),
  // 顶层回调页租户段不可靠：显式传 tenantCode 时同时指定租户头与该租户 token（无 token 时传空串，绝不回落到其他租户）
  wechatBind: (data, tenantCode) => {
    if (!tenantCode) return post('/api/account/wechat/bind', data);
    const token = getTenantToken(tenantCode);
    return post('/api/account/wechat/bind', data, {
      'X-Tenant-Code': tenantCode,
      Authorization: token ? `Bearer ${token}` : ''
    });
  },
  wechatUnbind: () => post('/api/account/wechat/unbind', {}),
  getProfile: () => get('/api/account/profile'),
  // 本人已认领的球员档案（未认领时 data 为 null；404 由调用方兜底）；超管可带 playerId 查看目标球员档案（Issue #862）
  getPlayerProfile: (playerId) => get(`/api/account/player-profile${playerId ? `?playerId=${encodeURIComponent(String(playerId))}` : ''}`)
    .then((res) => res?.data ?? null),
  // 本人档案编辑（SELF 通道，仅后端白名单字段生效）
  updateSelfProfile: (playerId, data) => put(`/api/account/player-profile/${playerId}`, data),
  // 当前用户信息（App 启动时恢复登录态；编译产物 authApi.me）
  me: () => get('/api/auth/me'),
  updateProfile: (data) => put('/api/account/profile', data),
  sendEmailCode: (data) => post('/api/account/email/send-code', data),
  bindEmail: (data) => post('/api/account/email/bind', data),
  changePhone: (data) => post('/api/account/phone/change', data),
  changePassword: (data) => patch('/api/auth/change-password', data),
  forgotPassword: (data) => post('/api/auth/password/forgot', data),
  resetPassword: (data) => post('/api/auth/password/reset', data),
  submitPlayerClaim: (data) => post('/api/account/player-claim', data),
  cancelPlayerClaim: (id) => post(`/api/account/player-claims/${id}/cancel`, {}),
  // 球员本人自助解除认领（Feature 解除认领；与 manage 台共用端点）
  releasePlayerClaim: (playerId) => post(`/api/account/player-profile/${playerId}/release-claim`, {}),
  myPlayerClaims: () => get('/api/account/player-claims'),
  pendingPlayerClaims: (params) => {
    const query = new URLSearchParams();
    if (params?.page != null) query.set('page', String(params.page));
    if (params?.pageSize != null) query.set('pageSize', String(params.pageSize));
    if (params?.keyword) query.set('keyword', params.keyword);
    if (params?.reviewerType) query.set('reviewerType', params.reviewerType);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return get(`/api/account/player-claims/pending${qs ? `?${qs}` : ''}`);
  },
  approvePlayerClaim: (id) => post(`/api/account/player-claims/${id}/approve`, {}),
  rejectPlayerClaim: (id, reason) => post(`/api/account/player-claims/${id}/reject`, { reason }),
  createClaimInvite: (teamId, data) => post(`/api/team/${teamId}/player-claim-invite`, data ?? {}),
  // 电子秩序册批 4（Issue #310）：球员候选搜索（排除本队球员）/ 邀请列表 / 撤销
  inviteCandidates: (teamId, params) => {
    const query = new URLSearchParams();
    if (params?.keyword) query.set('keyword', params.keyword);
    if (params?.page != null) query.set('page', String(params.page));
    if (params?.pageSize != null) query.set('pageSize', String(params.pageSize));
    const qs = query.toString();
    return get(`/api/team/${teamId}/player-invite-candidates${qs ? `?${qs}` : ''}`).then(
      (r) => r?.data ?? { list: [], total: 0 }
    );
  },
  listClaimInvites: (teamId) => get(`/api/team/${teamId}/player-claim-invites`).then((r) => r?.data ?? []),
  revokeClaimInvite: (teamId, id) => post(`/api/team/${teamId}/player-claim-invites/${id}/revoke`, {}),
  getClaimInvite: (token) => get(`/api/portal/player-claim-invite/${token}`),
  claimViaInvite: (token, data) => post(`/api/portal/player-claim-invite/${token}/claim`, data ?? {})
};
