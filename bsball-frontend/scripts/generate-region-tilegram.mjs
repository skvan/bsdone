#!/usr/bin/env node
// #751 —— 「等大六角 × 面积枚数」tilegram 布局生成器（dev-only 工具，不进运行时 bundle）。
//
// 数据来源：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json
//   （35 个 feature：34 个省级行政区 + 九段线 "100000_JD"；九段线不参与排布。）
//
// 重生成命令（结果以常量提交进 src/utils/portalRegionTileLayout.js，运行时不读 GeoJSON）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \
//     | node scripts/generate-region-tilegram.mjs > /tmp/region-tilegram.json
//   （或 `node scripts/generate-region-tilegram.mjs <path/to/100000_full.json>`）
//
// 算法与口径：
//   1. 面积：平面等积近似 x = lon × cos(全国 bbox 中纬度)，shoelace 外环面积减内环；
//      相对面积 share = 省面积 / Σ省面积（0~1）。
//   2. 质心：取该省面积最大的外环（最大多边形外环）的形心，不依赖 properties.centroid
//      （河北 130000 / 甘肃 620000 的 centroid 字段缺失也不受影响）。
//   3. 格数映射：n = max(1, round(k × share^AREA_EXPONENT))（幂压缩指数 0.4）,
//      k 自适应调节使 round 总数不超 TARGET_TOTAL（80–100 区间内取 88），
//      再用最大余数法（按 round 残差）把总数精确修正到 TARGET_TOTAL，保证每省 ≥ 1 格。
//   4. 排布：pointy-top 等大六角 lattice（列距 √3·R、行距 1.5·R；0 基奇数行右移半格，
//      odd-r 行相位判定统一经 isShiftedRow，与渲染端 tileCenter 口径严格一致）；
//      每省质心换算到连续格坐标后 cube-round 得「质心格」（lattice 规模自适应重试）；
//      序贯轮转生长：按格数降序（同数按 share 降序）轮转，每轮每省认领 1 格——
//      簇空省先取质心格（被占则取距质心格最近的空格），
//      非空省从簇边界取距本省质心格最近的空格（BFS 区域生长，保连片守恒）；
//      被合围时由「救援转移」（相邻富余省让出有出路的一格）兜底；
//      最后在全部成功的 lattice 参数组中，按「格到本省质心格距离平方和 + bbox 面积」选最优组。
//   5. labelCell：簇内「到其他格距离和最小」的格（近似质心格）。
//   6. 人工锚点覆盖表（ANCHOR_OVERRIDES，adcode → [lon, lat]）：按真实地理方位微调质心，
//      消除 lattice 粗分辨率（每格 ≈3.2–3.6°）与 BFS 生长造成的方位漂移；
//      只点名的省（山东/山西/陕西/河南/湖北/湖南/四川/云南/北京/天津）与岛屿必覆。
//   7. 离岸保护区（ISLAND_ADCODES = 台湾/海南）：离岸省质心格及其切比雪夫距离 ≤1 的
//      邻域为保留格，大陆省不得认领（claim/生长/救援转移一律排除），保证岛屿格子与
//      任何其他省格子切比雪夫距离 ≥2（不共边不共角，独立落在空白海域）。
//   8. 自检（渲染口径邻接）：34 省、每省 ≥1 格、每簇 BFS 连通、两两无重叠、总数精确
//      命中目标且在 80–100、cells 全在 lattice 内、labelCell 属于本省、EMPHASIZED_ADCODES
//      五项在列、岛屿离岸（切比雪夫 ≥2）、位置审计（见下）。
//   9. 位置审计：对每省比较「真实锚点相对全图中心的角度」与「lattice 簇质心相对已用格
//      中心的角度」（连续格坐标口径，与 lattice 拉伸一致）；偏差 >45° 即 FAIL，
//      点名 9 省（山东/山西/陕西/河南/湖北/湖南/四川/云南/北京/天津）要求 <30°。
//   10. 配色区分度（Issue #751 QA 复验防回归）：能 import 到 src/utils/portalRegionPalette.js
//       的 PROVINCE_COLORS 时，对渲染口径全部共边省对校验 HSV 距离 ≥0.15
//       （口径 hypot(环形dh/360, Δs, Δv)；四川赭石 vs 陕西卡其曾为 0.139 不达标），
//       任一 FAIL 即退出非零；palette 缺失/不可导入时优雅跳过并提示（布局生成不依赖色盘）。
//
// 输出：stdout 为机器可读 JSON（provinces[].cells 为 1 基 {r,c}，含 audit 明细）；
//       stderr 为人类可读摘要。运行期间不读写任何临时文件。

import { readFileSync } from 'node:fs';

// ---------- 可调参数 ----------
const TARGET_TOTAL = 88; // 全国总格数目标（硬约束区间 80–100）
const AREA_EXPONENT = 0.4; // 幂压缩指数
const LATTICE_FILL = 0.26; // 中国轮廓对 bbox 格位的经验填充率（决定 lattice 规模；越小分辨率越高、簇越贴质心）
const LATTICE_MARGIN = 3; // 排布网格在质心映射范围外预留的边距（格数）
const JD_ADCODE = '100000_JD'; // 九段线，不参与排布
const EMPHASIZED_ADCODES = ['110000', '120000', '310000', '810000', '820000']; // 真实面积 <0.2%，需强调

// ---------- 人工锚点覆盖表（adcode → [lon, lat]） ----------
// 真实质心（GeoJSON 最大外环形心）为基础，按用户反馈微调：
//   - 山东：东移至半岛沿海，落在河南（微西移）东侧临海位（反馈 4）；
//   - 山西/陕西：南压，纠正「陕西跑到山西北边」的 BFS 漂移（反馈 4/7）；
//   - 河北：西南移让出京津位，北京/天津在河北中北部偏东（反馈 7）；
//   - 天津：东移错开列，保持「北京西北 — 天津东南」；
//   - 台湾：东南海上离岸锚（配合保护区保证切比雪夫 ≥2，反馈 2）；
//   - 海南：雷州半岛以南海上离岸锚（反馈 2）；
//   - 港澳：珠江口以南海上微调，避免与广东质心格重叠。
const ANCHOR_OVERRIDES = {
  '110000': [116.6, 40.6], // 北京（微北）
  '120000': [118.2, 39.1], // 天津（东移，北京东南）
  '130000': [115.3, 38.6], // 河北（西南移，让出京津）
  '140000': [111.9, 37.0], // 山西（微西南）
  '370000': [119.3, 36.5], // 山东（东移至半岛，河南东侧临海）
  '410000': [113.1, 34.2], // 河南（微西北，拉开湖北/山东）
  '610000': [108.6, 34.2], // 陕西（南压，山西西南）
  '420000': [112.3, 31.0], // 湖北
  '430000': [111.7, 27.6], // 湖南
  '510000': [102.7, 30.6], // 四川
  '530000': [101.5, 25.0], // 云南
  '350000': [117.6, 26.3], // 福建（微西，让出台湾海域）
  '440000': [115.2, 24.3], // 广东（东北微移，错开香港质心格）
  '710000': [124.8, 22.0], // 台湾（东南海域离岸锚）
  '460000': [108.2, 18.0], // 海南（雷州半岛以南海域离岸锚）
  '810000': [116.2, 21.9], // 香港（珠江口以东海域，错开台湾保护区）
  '820000': [112.0, 21.5] // 澳门（珠江口以南海域，与香港错列）
};

// 钔子省偏移表（adcode → [dr, dc]）：单格小省在质心格基础上偏移一格落位，
// 解决 lattice 粗分辨率下「质心格重叠 → BFS 挤走」的漂移（京津沪）。
// 钔子省在轮转开始前优先 claim（claim 顺序：钉子省 → 按格数降序的序贯轮转）。
const PIN_CELL_SHIFTS = {
  '120000': [0, 1], // 天津：北京东侧错列（高清 lattice 下 [1,1] 会推过东南，审计偏差超标）
  '310000': [0, 1] // 上海：浙江东侧一格
};

// 离岸岛屿省：格子与任何其他省格子切比雪夫距离 ≥2（保护区机制保证，自检兜底）。
const ISLAND_ADCODES = new Set(['710000', '460000']);

// 位置审计阈值：点名省 <30°，其余省 <45°（角度制，相对全图中心的方位偏差）。
const AUDIT_STRICT_ADCODES = new Set([
  '370000', '140000', '610000', '410000', '420000',
  '430000', '510000', '530000', '110000', '120000'
]);
const AUDIT_MAX_DEG = 45;
const AUDIT_STRICT_MAX_DEG = 30;

// 34 个省级行政区 adcode 白名单（与 v2.5/dev datav-bound 完全一致）。
const PROVINCE_ADCODES = [
  '110000', '120000', '130000', '140000', '150000',
  '210000', '220000', '230000', '310000', '320000',
  '330000', '340000', '350000', '360000', '370000',
  '410000', '420000', '430000', '440000', '450000',
  '460000', '500000', '510000', '520000', '530000',
  '540000', '610000', '620000', '630000', '640000',
  '650000', '710000', '810000', '820000'
];

const NAME_SUFFIX = /(特别行政区|维吾尔自治区|回族自治区|壮族自治区|自治区|省|市)$/;

// ---------- 几何工具 ----------
/** shoelace 有向面积（绝对值） */
function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

/** 外环形心（标准形心公式，环闭合时首尾点重复不影响） */
function ringCentroid(ring) {
  let cx = 0;
  let cy = 0;
  let a = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const cross = x1 * y2 - x2 * y1;
    a += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  a /= 2;
  if (Math.abs(a) < 1e-12) {
    // 退化环：退回顶点均值
    let sx = 0;
    let sy = 0;
    for (const [x, y] of ring) {
      sx += x;
      sy += y;
    }
    return [sx / ring.length, sy / ring.length];
  }
  return [cx / (6 * a), cy / (6 * a)];
}

/** 面积（外环 − 内环，绝对值口径） */
function polygonArea(poly) {
  let area = ringArea(poly[0]);
  for (let i = 1; i < poly.length; i += 1) area -= ringArea(poly[i]);
  return area;
}

function forEachPolygon(geometry, fn) {
  if (!geometry) return;
  if (geometry.type === 'Polygon') {
    fn(geometry.coordinates);
  } else if (geometry.type === 'MultiPolygon') {
    for (const poly of geometry.coordinates) fn(poly);
  }
}

// ---------- lattice 工具（0 基 offset 坐标，odd-r：奇数行右移半格） ----------
/**
 * 行相位判定（唯一入口）：0 基行索引为奇数 → 该行整体右移半格（odd-r）。
 * 与渲染端 tileCenter（cx = c·width + (奇行 ? width/2 : 0)，列距 √3·R、行距 1.5·R）
 * 严格一致；neighborsOf / offsetToAxial / toCellAt 一律经本函数取相位，杜绝相位错配。
 */
function isShiftedRow(r) {
  return (r & 1) === 1;
}

/** odd-r 坐标换算的半格补偿量 = floor(r / 2)（由 isShiftedRow 推导） */
function rowHalfShift(r) {
  return isShiftedRow(r) ? (r - 1) / 2 : r / 2;
}

function offsetToAxial(r, c) {
  return { q: c - rowHalfShift(r), r };
}

function axialDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** 渲染同款格中心（归一化单位：列距 1、行距 1.5），与 tileCenter 同口径 */
function cellCenter(r, c) {
  return { x: c + (isShiftedRow(r) ? 0.5 : 0), y: r * 1.5 };
}

// ---------- 主流程 ----------
function readGeoJson() {
  const pathArg = process.argv[2];
  if (pathArg) return JSON.parse(readFileSync(pathArg, 'utf8'));
  // 无路径参数：从 stdin 读取（便于 `git show … | node …`），不落盘
  return JSON.parse(readFileSync(0, 'utf8'));
}

function shortName(rawName) {
  return String(rawName || '').replace(NAME_SUFFIX, '');
}

async function main() {
  const geo = readGeoJson();
  const features = (geo.features || []).filter((f) => {
    const adcode = String(f.properties && f.properties.adcode);
    return adcode !== JD_ADCODE && PROVINCE_ADCODES.includes(adcode);
  });

  const failures = [];
  if (features.length !== PROVINCE_ADCODES.length) {
    failures.push(`省份 feature 数不符：期望 ${PROVINCE_ADCODES.length}，实际 ${features.length}`);
  }

  // 全国 bbox 与中纬度
  let lonMin = Infinity;
  let lonMax = -Infinity;
  let latMin = Infinity;
  let latMax = -Infinity;
  for (const f of features) {
    forEachPolygon(f.geometry, (poly) => {
      for (const pt of poly[0]) {
        const [lon, lat] = pt;
        if (lon < lonMin) lonMin = lon;
        if (lon > lonMax) lonMax = lon;
        if (lat < latMin) latMin = lat;
        if (lat > latMax) latMax = lat;
      }
    });
  }
  const midLat = (latMin + latMax) / 2;
  const cosMid = Math.cos((midLat * Math.PI) / 180);
  if (process.env.TILEGRAM_DEBUG) {
    process.stderr.write(`bbox: lon ${lonMin}-${lonMax} lat ${latMin}-${latMax} midLat=${midLat.toFixed(2)} cosMid=${cosMid.toFixed(3)}\n`);
  }

  // 每省：面积 + 最大外环形心
  const provinces = [];
  let areaTotal = 0;
  for (const f of features) {
    const adcode = String(f.properties.adcode);
    let area = 0; // 平面近似（度²·cos 后单位，仅用于相对占比）
    let bestRing = null;
    let bestRingArea = -1;
    forEachPolygon(f.geometry, (poly) => {
      area += polygonArea(poly);
      const outerArea = ringArea(poly[0]);
      if (outerArea > bestRingArea) {
        bestRingArea = outerArea;
        bestRing = poly[0];
      }
    });
    const anchored = ANCHOR_OVERRIDES[adcode];
    const [lon, lat] = anchored || ringCentroid(bestRing);
    provinces.push({
      adcode,
      name: shortName(f.properties.name),
      area,
      anchored: Boolean(anchored),
      centroidLon: lon,
      centroidLat: lat
    });
    areaTotal += area;
  }
  for (const p of provinces) p.share = p.area / areaTotal;

  // 格数映射：n = max(1, round(k·share^0.4))，k 自适应使 round 总数不超目标；
  // 再用最大余数法（按 round 残差）修正到总数精确等于 TARGET_TOTAL
  const sumCompressed = provinces.reduce((acc, p) => acc + Math.pow(p.share, AREA_EXPONENT), 0);
  let k = TARGET_TOTAL / sumCompressed;
  const roundCount = (kk) =>
    provinces.reduce((acc, p) => acc + Math.max(1, Math.round(kk * Math.pow(p.share, AREA_EXPONENT))), 0);
  while (roundCount(k) > TARGET_TOTAL) k *= 0.95;

  const raw = provinces.map((p) => k * Math.pow(p.share, AREA_EXPONENT));
  const cells = provinces.map((_, i) => Math.max(1, Math.round(raw[i])));
  let diff = TARGET_TOTAL - cells.reduce((a, b) => a + b, 0);
  if (diff > 0) {
    const order = provinces.map((_, i) => i).sort((a, b) => (raw[b] - cells[b]) - (raw[a] - cells[a]));
    for (let i = 0; diff > 0 && i < order.length; i += 1) {
      cells[order[i]] += 1;
      diff -= 1;
    }
    let g = 0;
    while (diff > 0) {
      cells[order[g % order.length]] += 1;
      diff -= 1;
      g += 1;
    }
  } else if (diff < 0) {
    const order = provinces.map((_, i) => i).sort((a, b) => (cells[a] - raw[a]) - (cells[b] - raw[b]));
    for (let i = 0; diff < 0 && i < order.length; i += 1) {
      if (cells[order[i]] > 1) {
        cells[order[i]] -= 1;
        diff += 1;
      }
    }
  }

  // 质心映射参数（aspect 决定 lattice 目标规模；排布失败时自动微调重试）
  const lonExtent = (lonMax - lonMin) * cosMid;
  const latExtent = latMax - latMin;
  const aspect = lonExtent / latExtent;
  const baseCols = Math.max(8, Math.round(Math.sqrt((TARGET_TOTAL / LATTICE_FILL) * aspect)));
  const baseRows = Math.max(8, Math.round((TARGET_TOTAL / LATTICE_FILL) / baseCols));
  if (process.env.TILEGRAM_DEBUG) {
    process.stderr.write(`aspect=${aspect.toFixed(3)} baseCols=${baseCols} baseRows=${baseRows} k=${k.toFixed(3)} cells=${cells.join(',')}\n`);
  }

  const key = (r, c) => `${r},${c}`;

  /** 六邻格（渲染口径）：奇数行右移半格 → 斜邻格在上下行取 (c, c+1)；偶数行取 (c-1, c) */
  function neighborsOf(r, c) {
    return isShiftedRow(r)
      ? [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]]
      : [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]];
  }

  /** 经纬 → 连续格坐标 → cube round（pointy-top axial，北为上；xn/yn 已是列距/行距单位） */
  function toCellAt(lon, lat, colsT, rowsT) {
    const xn = (lon - lonMin) * cosMid * ((colsT - 1) / lonExtent);
    const yn = (latMax - lat) * ((rowsT - 1) / latExtent); // 北为上
    // 归一化单位下：格中心 y = 1.5·r 且 1 行距 = 1 单位 → r_f = yn；
    // 格中心 x = √3·(q + r/2) 且 1 列距 = √3 单位 → q_f = xn − r_f/2
    const rf = yn;
    const qf = xn - rf / 2;
    // cube round（x=q, z=r, y=-q-r）
    let x = Math.round(qf);
    let z = Math.round(rf);
    let y = Math.round(-qf - rf);
    const dx = Math.abs(x - qf);
    const dz = Math.abs(z - rf);
    const dy = Math.abs(y - (-qf - rf));
    if (dx > dy && dx > dz) x = -y - z;
    else if (dy > dz) y = -x - z;
    else z = -x - y;
    return { r: z, c: x + rowHalfShift(z) };
  }

  for (let i = 0; i < provinces.length; i += 1) provinces[i].n = cells[i];

  /**
   * 在给定 lattice 规模下执行「序贯轮转 BFS 区域生长」排布：
   * 按格数降序（同数按 share 降序）轮转，每轮每省认领 1 格：
   *   簇空省先取质心格（被占则取距质心格最近的空格）；
   *   非空省从簇边界取「距本省质心格最近」的空格（BFS 区域生长）。
   * 保连片与守恒；全轮无进展时用救援转移兜底；
   * 若仍无法补足，抛错由外层换 lattice 参数重试。
   */
  function attemptLayout(colsT, rowsT) {
    // 质心格 bbox 动态平移：保证全部质心格落在 [MARGIN, grid-MARGIN-1]，四周留生长空间
    const rawCells = provinces.map((p) => toCellAt(p.centroidLon, p.centroidLat, colsT, rowsT));
    const cMin = Math.min(...rawCells.map((t) => t.c));
    const cMax = Math.max(...rawCells.map((t) => t.c));
    const rMin = Math.min(...rawCells.map((t) => t.r));
    const rMax = Math.max(...rawCells.map((t) => t.r));
    const cShift = LATTICE_MARGIN - cMin;
    const rShift = LATTICE_MARGIN - rMin;
    const centroidCells = rawCells.map((t) => ({ r: t.r + rShift, c: t.c + cShift }));
    const gridCols = cMax + cShift + 1 + LATTICE_MARGIN;
    const gridRows = rMax + rShift + 1 + LATTICE_MARGIN;
    const inGrid = (r, c) => r >= 0 && r < gridRows && c >= 0 && c < gridCols;
    const occupied = new Map(); // key "r,c" -> province index
    const centroidAxials = centroidCells.map((t) => offsetToAxial(t.r, t.c));
    const cellLists = provinces.map(() => []);
    const remaining = provinces.map((p) => p.n);

    // 离岸保护区：离岸省质心格及其切比雪夫距离 ≤1 邻域为保留格，
    // 大陆省不得认领（claim/生长/救援转移一律排除），保证岛屿离岸（切比雪夫 ≥2）。
    const reserveKeys = new Set();
    for (let i = 0; i < provinces.length; i += 1) {
      if (!ISLAND_ADCODES.has(provinces[i].adcode)) continue;
      const t = centroidCells[i];
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) reserveKeys.add(key(t.r + dr, t.c + dc));
      }
    }
    const isIsland = (provIdx) => ISLAND_ADCODES.has(provinces[provIdx].adcode);
    const forbidden = (provIdx, r, c) => !isIsland(provIdx) && reserveKeys.has(key(r, c));

    // 连片偏好（防回归门槛）：候选格与本省已认领簇相邻时打分轻微减免，
    // 使「与簇边界相邻」的候选优先于同距游离格；只在空格上打分，不引入重叠、不挤占他省。
    const CONTIGUITY_BIAS = 0.25;

    /** 全网格找距指定格最近的空格；provIdx 给出且该省已有格时启用连片偏好（tie 按 r,c） */
    function nearestFreeFrom(sr, sc, provIdx) {
      let best = null;
      const srcAxial = offsetToAxial(sr, sc);
      const mineSet = provIdx !== undefined && cellLists[provIdx].length > 0
        ? new Set(cellLists[provIdx].map((cl) => key(cl.r, cl.c)))
        : null;
      for (let r = 0; r < gridRows; r += 1) {
        for (let c = 0; c < gridCols; c += 1) {
          if (occupied.has(key(r, c))) continue;
          if (forbidden(provIdx, r, c)) continue;
          const d = axialDistance(offsetToAxial(r, c), srcAxial)
            - (mineSet && neighborsOf(r, c).some(([nr, nc]) => mineSet.has(key(nr, nc))) ? CONTIGUITY_BIAS : 0);
          if (!best || d < best.d || (d === best.d && (r < best.r || (r === best.r && c < best.c)))) {
            best = { r, c, d };
          }
        }
      }
      return best;
    }

    /** 判断格簇是否 BFS 连通 */
    function isConnected(cells) {
      if (cells.length === 0) return true;
      const set = new Set(cells.map((cl) => key(cl.r, cl.c)));
      const visited = new Set([key(cells[0].r, cells[0].c)]);
      const queue = [cells[0]];
      while (queue.length) {
        const cur = queue.shift();
        for (const [nr, nc] of neighborsOf(cur.r, cur.c)) {
          const k2 = key(nr, nc);
          if (set.has(k2) && !visited.has(k2)) {
            visited.add(k2);
            queue.push({ r: nr, c: nc });
          }
        }
      }
      return visited.size === cells.length;
    }

    /**
     * 救援转移：边界全占且未满额的省，从相邻富余省（簇 ≥2 格且去该格后仍连通）
     * 转移一格给自己；让出者剩余需求 +1 下轮重新生长。守恒且保连片。
     */
    function rescueTrapped() {
      for (let i = 0; i < provinces.length; i += 1) {
        if (remaining[i] <= 0 || cellLists[i].length === 0) continue;
        const mine = cellLists[i];
        const hasFreeBorder = mine.some((cl) =>
          neighborsOf(cl.r, cl.c).some(([nr, nc]) => inGrid(nr, nc) && !occupied.has(key(nr, nc))));
        if (hasFreeBorder) continue;
        const cent = centroidAxials[i];
        let transfer = null;
        for (const cl of mine) {
          for (const [nr, nc] of neighborsOf(cl.r, cl.c)) {
            if (!inGrid(nr, nc)) continue;
            if (forbidden(i, nr, nc)) continue;
            const owner = occupied.get(key(nr, nc));
            if (owner === undefined || owner === i) continue;
            if (cellLists[owner].length < 2) continue;
            const rest = cellLists[owner].filter((cl2) => !(cl2.r === nr && cl2.c === nc));
            if (!isConnected(rest)) continue;
            // 让出者必须仍有生长出路（剩余簇边界存在自由格），
            // 否则会与被救省形成「互转同一格」的救援振荡死循环
            const restHasFree = rest.some((cl2) =>
              neighborsOf(cl2.r, cl2.c).some(([nr2, nc2]) => inGrid(nr2, nc2) && !occupied.has(key(nr2, nc2))));
            if (!restHasFree) continue;
            // 转移格按「距被救省质心格最近」优先，保证救援不把格子搬离地理位置
            const d = axialDistance(offsetToAxial(nr, nc), cent);
            if (!transfer || d < transfer.d) transfer = { owner, r: nr, c: nc, d };
          }
        }
        if (transfer) {
          if (process.env.TILEGRAM_TRACE) {
            process.stderr.write(`[救援] ${provinces[transfer.owner].name} -> ${provinces[i].name} 格(${transfer.r + 1},${transfer.c + 1})\n`);
          }
          occupied.set(key(transfer.r, transfer.c), i);
          cellLists[transfer.owner] = cellLists[transfer.owner]
            .filter((cl2) => !(cl2.r === transfer.r && cl2.c === transfer.c));
          cellLists[i].push({ r: transfer.r, c: transfer.c });
          remaining[transfer.owner] += 1;
          remaining[i] -= 1;
          return true;
        }
      }
      return false;
    }

    const totalNeed = provinces.reduce((acc, p) => acc + p.n, 0);
    let claimedCount = 0;
    const claim = (i, r, c, round) => {
      occupied.set(key(r, c), i);
      cellLists[i].push({ r, c });
      remaining[i] -= 1;
      claimedCount += 1;
      if (process.env.TILEGRAM_TRACE) {
        const t = centroidCells[i];
        const kind = cellLists[i].length === 1 && r === t.r && c === t.c ? '质心' : '生长/补格';
        process.stderr.write(`[轮${round}] ${provinces[i].name} <- (${r + 1},${c + 1}) ${kind} ${cellLists[i].length}/${provinces[i].n}\n`);
      }
    };
    // 钔子省优先落位（claim 顺序在最前）：锚点偏移格被占/入保护区/出格时逐级退让
    // （偏移格 → 质心格 → nearestFreeFrom），保证京津沪不随大省 BFS 漂移。
    for (let i = 0; i < provinces.length; i += 1) {
      const shift = PIN_CELL_SHIFTS[provinces[i].adcode];
      if (!shift || provinces[i].n !== 1) continue;
      const t = centroidCells[i];
      let target = { r: t.r + shift[0], c: t.c + shift[1] };
      if (!inGrid(target.r, target.c) || occupied.has(key(target.r, target.c)) || forbidden(i, target.r, target.c)) {
        target = { r: t.r, c: t.c };
      }
      if (!inGrid(target.r, target.c) || occupied.has(key(target.r, target.c)) || forbidden(i, target.r, target.c)) {
        const f = nearestFreeFrom(t.r, t.c, i);
        if (f) target = { r: f.r, c: f.c };
      }
      claim(i, target.r, target.c, 0);
    }
    // 序贯轮转：每轮按格数降序逐省认领 1 格，保证每省每轮都向质心推进、不被饿死
    const order = provinces
      .map((_, i) => i)
      .sort((a, b) => (provinces[b].n - provinces[a].n) || (provinces[b].share - provinces[a].share));
    for (let round = 1; claimedCount < totalNeed && round <= 800; round += 1) {
      let progressed = false;
      for (const i of order) {
        if (remaining[i] <= 0) continue;
        const mine = cellLists[i];
        if (mine.length === 0) {
          const t = centroidCells[i];
          // 簇空省优先取质心格；但离岸保护区对非岛屿省一律禁入（否则质心格落进
          // 保护区时，港澳这类首轮 claim 的小省会混进海南/台湾保护区，破坏切比雪夫 ≥2）
          if (!occupied.has(key(t.r, t.c)) && !forbidden(i, t.r, t.c)) {
            claim(i, t.r, t.c, round);
            progressed = true;
          } else {
            // 质心格被占（质心格重叠的大省先拿）：取距质心格最近的空格（带连片偏好）
            const f = nearestFreeFrom(t.r, t.c, i);
            if (f) {
              claim(i, f.r, f.c, round);
              progressed = true;
            }
          }
        } else {
          // 簇边界取「距本省质心格最近」的空格（BFS 区域生长；大陆省跳过离岸保护区）
          let best = null;
          for (const cl of mine) {
            for (const [nr, nc] of neighborsOf(cl.r, cl.c)) {
              if (!inGrid(nr, nc) || occupied.has(key(nr, nc))) continue;
              if (forbidden(i, nr, nc)) continue;
              if (mine.some((m2) => m2.r === nr && m2.c === nc)) continue;
              const d = axialDistance(offsetToAxial(nr, nc), centroidAxials[i]);
              if (!best || d < best.d || (d === best.d && (nr < best.r || (nr === best.r && nc < best.c)))) {
                best = { r: nr, c: nc, d };
              }
            }
          }
          if (best) {
            claim(i, best.r, best.c, round);
            progressed = true;
          }
        }
      }
      if (!progressed && !rescueTrapped()) break;
    }
    for (let i = 0; i < provinces.length; i += 1) {
      if (cellLists[i].length < provinces[i].n) {
        const dbg = cellLists[i].map((cl) => `${cl.r},${cl.c}`).join(' ');
        const err = new Error(`领土不足：${provinces[i].adcode}（${cellLists[i].length}/${provinces[i].n}）cells=[${dbg}]`);
        err.centroidTable = centroidCells.map((t, i2) => `${provinces[i2].adcode}(${t.r},${t.c})`).join(' ');
        throw err;
      }
    }
    return { cellLists, gridCols, gridRows, colsT, rowsT, centroidCells };
  }

  // lattice 参数候选：按偏移从小到大尝试，保证排布成功
  const candidates = [];
  for (const dRows of [-3, -2, -1, 0, 1, 2, 3]) {
    for (const dCols of [-3, -2, -1, 0, 1, 2, 3]) {
      const rowsT = baseRows + dRows;
      const colsT = baseCols + dCols;
      if (rowsT < 8 || colsT < 8) continue;
      candidates.push({ rowsT, colsT, dist: Math.abs(dRows) + Math.abs(dCols) });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);

  let layout = null;
  let bestScore = Infinity;
  let okCount = 0;
  let lastError = null;
  // 质量分：全部格到本省质心格的距离平方和（越小越贴质心），加 bbox 面积微惩
  const scoreOf = (lay) => {
    let sum = 0;
    for (let i = 0; i < provinces.length; i += 1) {
      const cent = offsetToAxial(lay.centroidCells[i].r, lay.centroidCells[i].c);
      for (const cl of lay.cellLists[i]) sum += axialDistance(offsetToAxial(cl.r, cl.c), cent) ** 2;
    }
    const bb = usedBBox(lay.cellLists);
    return sum + 0.05 * ((bb.rMax - bb.rMin + 1) * (bb.cMax - bb.cMin + 1));
  };
  const usedBBox = (lists) => {
    let rMin = Infinity; let rMax = -Infinity; let cMin = Infinity; let cMax = -Infinity;
    for (const list of lists) {
      for (const cl of list) {
        if (cl.r < rMin) rMin = cl.r;
        if (cl.r > rMax) rMax = cl.r;
        if (cl.c < cMin) cMin = cl.c;
        if (cl.c > cMax) cMax = cl.c;
      }
    }
    return { rMin, rMax, cMin, cMax };
  };
  for (const cand of candidates) {
    try {
      const lay = attemptLayout(cand.colsT, cand.rowsT);
      okCount += 1;
      // 选组双优先：① 位置审计全 PASS（每项瑕疵重惩，避免选中 score 最小但点名省偏差超标的组）；
      // ② 质量分：全部格到本省质心格的距离平方和（越小越贴质心）+ bbox 面积微惩
      const auditFails = auditPositions(lay).filter((row) => !row.pass).length;
      const rawScore = scoreOf(lay);
      const score = rawScore + auditFails * 100;
      if (process.env.TILEGRAM_DEBUG) {
        process.stderr.write(`  组 colsT=${cand.colsT} rowsT=${cand.rowsT} 成功 score=${rawScore.toFixed(1)}`
          + (auditFails ? ` 审计瑕疵x${auditFails}` : ' 审计全过')
          + (score < bestScore ? ' *' : '') + '\n');
      }
      if (score < bestScore) {
        bestScore = score;
        layout = lay;
      }
    } catch (err) {
      lastError = err;
      if (process.env.TILEGRAM_DEBUG) {
        process.stderr.write(`  组 colsT=${cand.colsT} rowsT=${cand.rowsT} 失败：${err.message}\n`);
      }
    }
  }
  if (!layout) {
    process.stderr.write(`质心格表: ${lastError && lastError.centroidTable}\n`);
    throw new Error(`排布失败（已尝试 ${candidates.length} 组 lattice 参数，成功 0 组，末次：${lastError && lastError.message}）`);
  }
  if (process.env.TILEGRAM_DEBUG) {
    process.stderr.write(`成功 ${okCount}/${candidates.length} 组，最优 score=${bestScore.toFixed(1)}\n`);
  }

  for (let i = 0; i < provinces.length; i += 1) provinces[i].cells = layout.cellLists[i];
  if (process.env.TILEGRAM_DEBUG) {
    process.stderr.write(`质心格表(1基): ${layout.centroidCells.map((t, i2) => `${provinces[i2].name}(${t.r + 1},${t.c + 1})`).join(' ')}\n`);
  }

  // labelCell：簇内到其他格距离和最小
  for (const prov of provinces) {
    const axials = prov.cells.map((cl) => offsetToAxial(cl.r, cl.c));
    let bestIdx = 0;
    let bestSum = Infinity;
    for (let i = 0; i < axials.length; i += 1) {
      let sum = 0;
      for (let j = 0; j < axials.length; j += 1) sum += axialDistance(axials[i], axials[j]);
      if (sum < bestSum) {
        bestSum = sum;
        bestIdx = i;
      }
    }
    prov.labelCell = prov.cells[bestIdx];
  }

  // 排序 cells（按 r,c 稳定序），全部转 1 基输出
  for (const prov of provinces) {
    prov.cells.sort((a, b) => (a.r - b.r) || (a.c - b.c));
    prov.labelCell = { ...prov.labelCell };
  }

  // ---------- 位置审计（连续格坐标口径，与 lattice 拉伸一致） ----------
  // 真实侧：锚点 → (xn, yn)（toCellAt 同款映射）；lattice 侧：簇质心 = mean(cellCenter)，
  // 其中 x 同单位、y 除以 1.5（cellCenter y 以 1.5 为行距，xn/yn 以 1 行为 1 单位）。
  function auditPositions(lay) {
    const xnOf = (lon) => (lon - lonMin) * cosMid * ((lay.colsT - 1) / lonExtent);
    const ynOf = (lat) => (latMax - lat) * ((lay.rowsT - 1) / latExtent);
    const geoXY = provinces.map((p) => ({ x: xnOf(p.centroidLon), y: ynOf(p.centroidLat) }));
    const tileXY = provinces.map((p, i) => {
      let sx = 0;
      let sy = 0;
      for (const cl of lay.cellLists[i]) {
        const cc = cellCenter(cl.r, cl.c);
        sx += cc.x;
        sy += cc.y;
      }
      return { x: sx / lay.cellLists[i].length, y: sy / lay.cellLists[i].length / 1.5 };
    });
    const meanOf = (arr) => ({
      x: arr.reduce((acc, p) => acc + p.x, 0) / arr.length,
      y: arr.reduce((acc, p) => acc + p.y, 0) / arr.length
    });
    const geoC = meanOf(geoXY);
    const tileC = meanOf(tileXY);
    const angleDeg = (p, c) => (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI;
    const wrapDeg = (deg) => {
      const d = Math.abs(deg) % 360;
      return d > 180 ? 360 - d : d;
    };
    return provinces.map((p, i) => {
      const deg = wrapDeg(angleDeg(geoXY[i], geoC) - angleDeg(tileXY[i], tileC));
      const strict = AUDIT_STRICT_ADCODES.has(p.adcode);
      const limit = strict ? AUDIT_STRICT_MAX_DEG : AUDIT_MAX_DEG;
      return {
        adcode: p.adcode,
        name: p.name,
        strict,
        limit,
        deg: Number(deg.toFixed(1)),
        pass: deg <= limit
      };
    });
  }
  const audits = auditPositions(layout);
  for (const row of audits) {
    if (!row.pass) failures.push(`位置审计：${row.adcode}（${row.name}）偏差 ${row.deg}° > ${row.limit}°`);
  }

  // ---------- 自检 ----------
  // 1) 34 省各有 ≥1 格
  for (const prov of provinces) {
    if (!prov.cells || prov.cells.length < 1) failures.push(`${prov.adcode} 无格子`);
    if (prov.cells.length !== prov.n) failures.push(`${prov.adcode} 格数 ${prov.cells.length} ≠ 应得 ${prov.n}`);
  }
  // 2) 无重叠
  const allKeys = provinces.flatMap((p) => p.cells.map((cl) => key(cl.r, cl.c)));
  if (new Set(allKeys).size !== allKeys.length) failures.push('存在格子重叠');
  // 3) 每簇 BFS 连通
  for (const prov of provinces) {
    const cellSet = new Set(prov.cells.map((cl) => key(cl.r, cl.c)));
    const start = prov.cells[0];
    const visited = new Set([key(start.r, start.c)]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      for (const [nr, nc] of neighborsOf(cur.r, cur.c)) {
        const k2 = key(nr, nc);
        if (cellSet.has(k2) && !visited.has(k2)) {
          visited.add(k2);
          queue.push({ r: nr, c: nc });
        }
      }
    }
    if (visited.size !== prov.cells.length) {
      failures.push(`${prov.adcode} 簇不连通（${visited.size}/${prov.cells.length}）`);
    }
  }
  // 3.5) cells 全部落在 lattice 内
  for (const prov of provinces) {
    for (const cl of prov.cells) {
      if (cl.r < 0 || cl.r >= layout.gridRows || cl.c < 0 || cl.c >= layout.gridCols) {
        failures.push(`${prov.adcode} 格(${cl.r + 1},${cl.c + 1}) 超出 lattice ${layout.gridRows}×${layout.gridCols}`);
      }
    }
  }
  // 4) 总格数（精确命中目标，且在硬约束区间内）
  const total = provinces.reduce((acc, p) => acc + p.cells.length, 0);
  if (total !== TARGET_TOTAL) failures.push(`总格数 ${total} ≠ ${TARGET_TOTAL}`);
  if (total < 80 || total > 100) failures.push(`总格数 ${total} 超出 80–100`);
  // 5) labelCell 属于本簇
  for (const prov of provinces) {
    if (!prov.cells.some((cl) => cl.r === prov.labelCell.r && cl.c === prov.labelCell.c)) {
      failures.push(`${prov.adcode} labelCell 不在簇内`);
    }
  }
  // 6) EMPHASIZED 全部在列
  const adcodeSet = new Set(provinces.map((p) => p.adcode));
  for (const ad of EMPHASIZED_ADCODES) {
    if (!adcodeSet.has(ad)) failures.push(`强调省 ${ad} 缺失`);
  }
  // 7) 岛屿离岸：ISLAND 省每格与任何其他省格子切比雪夫距离 ≥2（不共边不共角）
  const chebyshev = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
  for (const isl of provinces) {
    if (!ISLAND_ADCODES.has(isl.adcode)) continue;
    for (const other of provinces) {
      if (other.adcode === isl.adcode) continue;
      for (const a of isl.cells) {
        for (const b of other.cells) {
          if (chebyshev(a, b) < 2) {
            failures.push(`离岸不足：${isl.adcode}(${a.r + 1},${a.c + 1}) 与 ${other.adcode}(${b.r + 1},${b.c + 1}) 切比雪夫距离 <2`);
          }
        }
      }
    }
  }
  // 8) 配色区分度（防回归固化，Issue #751 QA 复验）：能 import 到 src/utils/portalRegionPalette.js
  //    的 PROVINCE_COLORS（相对路径引入）时，对渲染口径全部共边省对校验 HSV 距离 ≥0.15
  //    （口径 hypot(环形dh/360, Δs, Δv)）；任一 FAIL 即退出非零。
  //    palette 缺失/不可导入时优雅跳过并提示（布局生成不依赖色盘文件）。
  let paletteCheckLine = '';
  let provinceColors = null;
  try {
    const paletteMod = await import('../src/utils/portalRegionPalette.js');
    if (paletteMod && paletteMod.PROVINCE_COLORS && typeof paletteMod.PROVINCE_COLORS === 'object') {
      provinceColors = paletteMod.PROVINCE_COLORS;
    }
  } catch {
    // 优雅跳过：色盘文件缺失或不可解析时不阻塞布局自检
  }
  if (provinceColors) {
    const hexToHsv = (hex) => {
      const m = String(hex).replace('#', '');
      const r = parseInt(m.slice(0, 2), 16) / 255;
      const g = parseInt(m.slice(2, 4), 16) / 255;
      const b = parseInt(m.slice(4, 6), 16) / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      let h = 0;
      if (d > 0) {
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
      }
      if (h < 0) h += 360;
      return { h, s: max === 0 ? 0 : d / max, v: max };
    };
    const hsvDistance = (a, b) => {
      const dhRaw = Math.abs(a.h - b.h) % 360;
      const dh = Math.min(dhRaw, 360 - dhRaw); // 色相环形距离
      return Math.hypot(dh / 360, a.s - b.s, a.v - b.v);
    };
    // 共边省对（渲染口径）：与 neighborsOf 同源的六邻关系推导，不另维护邻接表
    const cellOwner = new Map();
    for (let i = 0; i < provinces.length; i += 1) {
      for (const cl of layout.cellLists[i]) cellOwner.set(key(cl.r, cl.c), i);
    }
    const colorPairs = new Set();
    for (const [cellKey, i] of cellOwner) {
      const [r, c] = cellKey.split(',').map(Number);
      for (const [nr, nc] of neighborsOf(r, c)) {
        const j = cellOwner.get(key(nr, nc));
        if (j === undefined || j === i) continue;
        colorPairs.add([Math.min(i, j), Math.max(i, j)].join('-'));
      }
    }
    let paletteFails = 0;
    let worst = null;
    let checked = 0;
    for (const pairKey of colorPairs) {
      const [i, j] = pairKey.split('-').map(Number);
      const pa = provinces[i];
      const pb = provinces[j];
      const colorA = provinceColors[pa.adcode];
      const colorB = provinceColors[pb.adcode];
      if (!colorA || !colorB) {
        paletteFails += 1;
        failures.push(`配色区分度：${pa.adcode}（${pa.name}）或 ${pb.adcode}（${pb.name}）在 PROVINCE_COLORS 缺色`);
        continue;
      }
      const d = hsvDistance(hexToHsv(colorA), hexToHsv(colorB));
      checked += 1;
      if (!worst || d < worst.d) worst = { pair: `${pa.name}-${pb.name}`, d };
      if (d < 0.15) {
        paletteFails += 1;
        failures.push(`配色区分度：${pa.name}-${pb.name}（${colorA} vs ${colorB}）HSV 距离 ${d.toFixed(3)} < 0.15`);
      }
    }
    if (checked > 0) {
      paletteCheckLine = `# 自检[配色区分度] 共边省对 ${checked} 对，阈值 0.15，最差 ${worst.pair} ${worst.d.toFixed(3)} → ${paletteFails === 0 ? 'PASS' : `FAIL(${paletteFails})`}`;
    }
  } else {
    paletteCheckLine = '# 自检[配色区分度] 未能导入 ../src/utils/portalRegionPalette.js 的 PROVINCE_COLORS，优雅跳过';
  }

  // 已用格 bbox（1 基）
  const usedR = provinces.flatMap((p) => p.cells.map((cl) => cl.r + 1));
  const usedC = provinces.flatMap((p) => p.cells.map((cl) => cl.c + 1));
  const bbox = {
    rMin: Math.min(...usedR),
    rMax: Math.max(...usedR),
    cMin: Math.min(...usedC),
    cMax: Math.max(...usedC)
  };

  const result = {
    generator: 'scripts/generate-region-tilegram.mjs',
    source: 'v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json',
    mapping: { k: Number(k.toFixed(4)), exponent: AREA_EXPONENT, targetTotal: TARGET_TOTAL, totalCells: total },
    lattice: {
      gridCols: layout.gridCols,
      gridRows: layout.gridRows,
      targetCols: layout.colsT,
      targetRows: layout.rowsT,
      bbox,
      cols: bbox.cMax - bbox.cMin + 1,
      rows: bbox.rMax - bbox.rMin + 1
    },
    provinces: provinces.map((p, idx) => ({
      adcode: p.adcode,
      name: p.name,
      share: Number((p.share * 100).toFixed(2)),
      anchored: p.anchored,
      centroid: [Number(p.centroidLon.toFixed(2)), Number(p.centroidLat.toFixed(2))],
      cells: p.cells.map((cl) => ({ r: cl.r + 1, c: cl.c + 1 })),
      labelCell: { r: p.labelCell.r + 1, c: p.labelCell.c + 1 },
      emphasized: EMPHASIZED_ADCODES.includes(p.adcode),
      audit: audits[idx]
    })),
    checks: { passed: failures.length === 0, failures, totalCells: total, provinceCount: provinces.length }
  };

  // stderr 摘要
  const lines = [];
  lines.push(`# k=${k.toFixed(4)} exponent=${AREA_EXPONENT} 目标=${TARGET_TOTAL} 实际=${total}`);
  lines.push(`# lattice 参数: colsT=${layout.colsT} rowsT=${layout.rowsT}（网格 ${layout.gridCols}×${layout.gridRows}）`);
  lines.push(`# lattice bbox(1基): r${bbox.rMin}-${bbox.rMax} c${bbox.cMin}-${bbox.cMax}（${result.lattice.rows}×${result.lattice.cols}）`);
  const sorted = [...provinces].sort((a, b) => b.cells.length - a.cells.length || b.share - a.share);
  for (const p of sorted) {
    lines.push(`${p.adcode} ${p.name.padEnd(3, '　')} share=${(p.share * 100).toFixed(2)}% cells=${p.cells.length}`);
  }
  const single = provinces.filter((p) => p.cells.length === 1).map((p) => p.name).join('、');
  lines.push(`# 单格省：${single}`);
  const auditSorted = [...audits].sort((a, b) => b.deg - a.deg);
  lines.push('# 位置审计（偏差降序，点名省限 30°/其余 45°）：');
  for (const row of auditSorted) {
    lines.push(`#   ${row.adcode} ${row.name.padEnd(3, '　')} ${row.strict ? '[点名]' : '     '} ${row.deg}° / ${row.limit}° ${row.pass ? 'PASS' : 'FAIL'}`);
  }
  lines.push(`# 自检：${failures.length === 0 ? 'PASS' : `FAIL ${failures.join('; ')}`}`);
  if (paletteCheckLine) lines.push(paletteCheckLine);
  process.stderr.write(`${lines.join('\n')}\n`);

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (failures.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  process.stderr.write(`${(err && err.stack) || err}\n`);
  process.exitCode = 1;
});
