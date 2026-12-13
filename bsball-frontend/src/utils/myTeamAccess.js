// MY TEAM 资格判断（任务 #38，2026-12-11 拍板，不得自行放宽）
// 口径：（roleCodes 含 team_manager 或 teamIds 非空）且 features 含 quick_record。
// 原因：后端对「纯 quick_record 但无任何球队绑定」的账号只放行写入、读取仍 403，
// 故前端不得让此类账号看到 MY TEAM 入口。三字段唯一权威来源为 GET /auth/me。
export function hasMyTeamAccess(user) {
  if (!user) return false;
  const roleCodes = Array.isArray(user.roleCodes) ? user.roleCodes : [];
  const teamIds = Array.isArray(user.teamIds) ? user.teamIds : [];
  const features = Array.isArray(user.features) ? user.features : [];
  const teamBound = roleCodes.includes('team_manager') || teamIds.length > 0;
  return teamBound && features.includes('quick_record');
}