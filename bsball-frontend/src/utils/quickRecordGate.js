// 快速记录入口闸门（任务 #40，2026-12-11 拍板，不得自行放宽或收紧）
// 口径：hasPerm('business:game:saveResult') || (features.includes('quick_record') && teamIds.length > 0)
// 为何要求 teamIds 非空（Leader 裁定）：后端 quick_record OR 守卫只作用于写入通道
// （save-live / live-snapshot / lineup-snapshot）；GameService.get() 等读取路径仍只走
// team／league 维度。「纯 quick_record 但无任何球队绑定」的账号可写不可读（GET 比赛 403），
// 前端不得让它看到按钮。features / teamIds 唯一权威来源为 GET /auth/me（任务 #36）。
// 消费方：Games.js 列表按钮、LiveGame.js 顶栏切换按钮、router/guards.js 的 meta.feature 闸门。
export function hasQuickRecordGate(user, hasPerm) {
  if (typeof hasPerm === 'function' && hasPerm('business:game:saveResult')) return true;
  const features = Array.isArray(user?.features) ? user.features : [];
  const teamIds = Array.isArray(user?.teamIds) ? user.teamIds : [];
  return features.includes('quick_record') && teamIds.length > 0;
}