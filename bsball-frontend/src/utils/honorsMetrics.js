// 赛事荣誉高权重指标：按个人主场评分权重顺序展示各领域高权重指标，并映射到 glossary.term 术语键。

const STAT_GLOSSARY_KEYS = {
  avg: 'avg',
  obp: 'obp',
  slg: 'slg',
  ops: 'ops',
  hr: 'hr',
  rbi: 'rbi',
  sb: 'sb',
  pa: 'pa',
  gp: 'gp',
  gs: 'gs',
  era: 'era',
  whip: 'whip',
  ip: 'ip',
  so: 'so',
  w: 'w',
  l: 'l',
  sv: 'sv',
  hld: 'hld',
  po: 'po',
  a: 'a',
  e: 'e',
  dp: 'dp',
  inn: 'inn',
  pb: 'pb',
  catcherCs: 'catcherCs',
  tcPct: 'tcPct',
  woba: 'woba',
  rbiPa: 'rbiPa',
  sbPa: 'sbPa',
  fip: 'fip',
  k9: 'so9',
  bb9: 'bb9',
  fpct: 'tcPct',
  tcPerGame: 'tcPerGame',
  poPerGame: 'poPerGame',
  aPerGame: 'aPerGame',
  rangeFactor: 'rangeFactor'
};

// 各领域质量轴（按权重降序）：打击 wOBA 0.50/OBP 0.20/SLG 0.15/RBI-PA 0.10/SB-PA 0.05；
// 投球 FIP 0.50/K9 0.20/BB9 0.15/WHIP 0.15；守备 FPCT 0.30/TC-G 0.15/PO-G 0.15/A-G 0.15/RF9 0.15。
const WEIGHTED_METRICS = {
  batting: ['woba', 'obp', 'slg', 'rbiPa', 'sbPa'],
  pitching: ['fip', 'k9', 'bb9', 'whip'],
  fielding: ['fpct', 'tcPerGame', 'poPerGame', 'aPerGame', 'rangeFactor']
};

// 主统计口径已在基础数据块/额外行展示的指标键：综合场景下避免重复展示。
const PRIMARY_DUPLICATE_KEYS = {
  batting: ['obp', 'slg'],
  pitching: ['whip'],
  fielding: ['fpct']
};

const GROUPED_DOMAINS = ['batting', 'pitching', 'fielding'];
const DOMAIN_ORDERS = {
  batting: ['batting', 'fielding', 'pitching'],
  fielding: ['fielding', 'batting', 'pitching'],
  pitching: ['pitching', 'fielding', 'batting']
};
const CATEGORY_DOMAINS = {
  goldGlove: ['fielding'],
  silverSlugger: ['batting'],
  bestPitcher: ['pitching']
};

/** 统计键 → glossary.term 术语键（用于指标悬浮解释）。 */
export function statGlossaryKey(key) {
  return STAT_GLOSSARY_KEYS[key] || '';
}

/**
 * MVP 缺少综合评分或角色时的展示统计口径：基础打击键优先于投球权重键（whip/k9 等会并入所有球员 stats，
 * 不能据此判定投手），再判投球基础键与守备基础键。
 */
export function mvpFallbackKind(stats) {
  if (!stats) return 'batting';
  if ('avg' in stats || 'ops' in stats || 'pa' in stats) return 'batting';
  if ('era' in stats || 'ip' in stats || 'so' in stats) return 'pitching';
  if (('tcPct' in stats || 'inn' in stats || 'po' in stats) && !('ops' in stats) && !('avg' in stats)) return 'fielding';
  return 'batting';
}

/** 球员展示统计类型：出场池分组结构按已有分组取，平铺 stats 走基础键判定。 */
export function playerStatsKind(player) {
  const stats = player?.stats;
  if (!stats) return 'batting';
  if ('batting' in stats || 'pitching' in stats || 'fielding' in stats) {
    if (stats.batting) return 'batting';
    if (stats.pitching) return 'pitching';
    return stats.fielding ? 'fielding' : 'batting';
  }
  return mvpFallbackKind(stats);
}

/** 合并平铺/分组统计：出场池 participants 的 stats 为 batting/pitching/fielding 分组。 */
function flattenStats(stats) {
  if (!stats || typeof stats !== 'object') return null;
  if (!GROUPED_DOMAINS.some((domain) => domain in stats)) return stats;
  const merged = { ...stats };
  for (const domain of GROUPED_DOMAINS) {
    if (stats[domain] && typeof stats[domain] === 'object') Object.assign(merged, stats[domain]);
  }
  return merged;
}

function domainsFor(category, kind) {
  return CATEGORY_DOMAINS[category] || DOMAIN_ORDERS[kind] || DOMAIN_ORDERS.batting;
}

/**
 * 生成荣誉卡片/详情的权重指标分组。
 * category: lineup | mvp | bestPitcher | goldGlove | silverSlugger
 * kind: 当前主数据口径 batting | pitching | fielding（综合场景下决定展示顺序与去重）
 * stats: 平铺 stats 或分组 stats（participants）
 */
export function weightedMetricGroups(category, kind, stats) {
  const source = flattenStats(stats);
  if (!source) return [];
  const groups = [];
  for (const domain of domainsFor(category, kind)) {
    const duplicates = domain === kind ? (PRIMARY_DUPLICATE_KEYS[domain] || []) : [];
    const metrics = WEIGHTED_METRICS[domain]
      .filter((key) => !duplicates.includes(key) && source[key] != null && source[key] !== '')
      .map((key) => ({ key, glossaryKey: statGlossaryKey(key), value: source[key] }));
    if (metrics.length) groups.push({ domain, metrics });
  }
  return groups;
}
