// 门户分区地图共用色盘（Issue #751）—— 地理图（ECharts）与六角蜂巢图共用同一份，避免两处漂移。
// 取值与既有 PortalRegionMap.vue 内联常量完全一致（本次仅做抽离，不改视觉）。
export const REGION_COLORS = {
  NORTH: '#c9a45b',
  NORTHEAST: '#8fa8c8',
  EAST: '#3d7fb5',
  CENTRAL: '#2f7f7a',
  SOUTH: '#b5654b',
  SOUTHWEST: '#7c6aa8',
  NORTHWEST: '#9a8f6a'
};

// 港澳台 / 海域：不纳入分区，置灰不可选
export const UNASSIGNED_COLOR = '#c8ccd4';
// 选中色兜底值（暗色主题由 --bs-map-selected 令牌覆盖）
export const SELECTED_FALLBACK = '#C8102E';
export const SELECTED_BORDER = '#8E0B21';
export const BORDER_COLOR = 'rgba(7,26,51,.28)';
