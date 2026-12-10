#!/usr/bin/env node
// #751 —— 「等大六角 × 面积枚数 × 实心中国掩膜」tilegram 布局生成器（dev-only 工具，不进运行时 bundle）。
//
// 数据来源（stdin 喂入，不落盘）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json
//   （35 个 feature：34 个省级行政区 + 九段线 "100000_JD"；九段线不参与排布。）
//
// 重生成命令（结果以常量提交进 src/utils/portalRegionTileLayout.js，运行时不读 GeoJSON）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \
//     | node scripts/generate-region-tilegram.mjs > region-tilegram.json
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \
//     | node scripts/generate-region-tilegram.mjs --module > src/utils/portalRegionTileLayout.js
//
// 算法与口径（v2 实心掩膜方案，用户反馈：相邻省必须连在一起）：
//   1. 面积/质心/格数映射与 v1 一致：平面等积近似（lon×cos 中纬）、最大外环形心 + 人工锚点覆盖表
//      （ANCHOR_OVERRIDES，沿用位置审计口径）、n = max(1, round(k·share^0.4))、k 自适应 + 最大余数法、
//      总数精确 88。
//   2. 真实邻接推导（dev-only）：34 省边界点集（全部环顶点），两省最小点距 < ADJ_THRESHOLD(0.05°)
//      视为真实邻接；bbox 膨胀预筛 + 0.1° 网格分桶加速。
//   3. 实心掩膜：中国轮廓（34 省多边形并集）栅格化到 pointy-top 六角 lattice——候选格中心
//      point-in-any-polygon 测试（odd-r 相位经 isShiftedRow 与渲染端 tileCenter 严格一致）；
//      大陆主体 = 最大连通体 + 填洞（消除「6 邻全掩膜」的空格）；再经边界格增删（删最外围突出格、
//      按到轮廓点集距离补最近邻外格）使「大陆主体 + 岛格」恰好 88 格且实心（BFS 连通、无单格洞），
//      整体外轮廓贴近中国形状。
//   4. 分配（Voronoi 领地 + 平衡转移）：台湾/海南固定岛格（与大陆任何格切比雪夫 ≥2，栅格化
//      贴岸则 spiral 外推最近海域空位）；种子格经松弛（Voronoi 两轮散开，避免密集区挤团）；
//      掩膜格按「距种子 axial 最近」分给各省（Voronoi 领地，全覆盖、无空格争夺）；超额省把
//      边界格平衡转移给邻接缺额省（双方领地连通保持）至无缺额——掩膜每格必被认领且相邻省簇
//      自然共边；港澳领地强制贴广东（1:1 边界格交换保共边）；岛 ±1 邻域保护区格从主体剔除，
//      使「可分配主体格数」恰好等于大陆省需求总和（总账守恒）。
//   5. 邻接保真（硬门槛）：每对真实邻接省要求渲染口径至少共享 1 条边；点名块（东北辽吉黑链、
//      西北新甘青宁陕、藏川渝黔、粤港澳）必须 100% 达标，缺失用「边界格交换」修正（交换两省
//      边界格，不破坏格数/簇连通/岛屿离岸）；非点名对允许缺失，覆盖率目标 ≥80%，缺口在摘要列出。
//   6. 自检（渲染口径）：34 省、每省 n 格、每簇 BFS 连通、无重叠、总数 88、掩膜每格被认领且无洞、
//      labelCell∈本省、EMPHASIZED 在列、岛屿离岸（切比雪夫 ≥2）、位置审计（点名 10 省 <30°、
//      其余 <45°）、配色区分度（渲染共边省对 HSV 距离 ≥0.15，任一 FAIL 退出非零）。
//   7. 输出：stdout 机器可读 JSON（provinces[].cells 1 基 {r,c}，含 audit/adjacency/mask 明细）；
//      --module 时输出 portalRegionTileLayout.js 模块全文；stderr 人类可读摘要。运行期不落盘。

import { readFileSync } from 'node:fs';

// ---------- 随机种子（TILEGRAM_SEED，可复现产出） ----------
// 生成器依赖 Math.random 的环节：种子退火扰动、波前 tie-break、边界格增删与
// 交换修正的候选枚举。完美解（req=0+audit=0+覆盖≥80%）出现频率有限（实测约
// 1/36 尝试），为把自检全 PASS 的 best 组固化为可复现产出，支持 TILEGRAM_SEED
// 固定全局随机流（mulberry32）——同种子 + 同输入 + 同 palette 产出逐字节一致。
const SEED_ENV = Number(process.env.TILEGRAM_SEED || 0);
if (SEED_ENV > 0) {
  let s = SEED_ENV;
  Math.random = () => {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 可调参数 ----------
const TARGET_TOTAL = 88; // 全国总格数（硬约束）
const AREA_EXPONENT = 0.4; // 幂压缩指数
const JD_ADCODE = '100000_JD'; // 九段线，不参与排布
const EMPHASIZED_ADCODES = ['110000', '120000', '310000', '810000', '820000']; // 真实面积 <0.2%，需强调
const ADJ_THRESHOLD = 0.05; // 真实邻接判定：两省边界点集最小距离阈值（度）
const ADJ_GRID = 0.1; // 边界点分桶大小（度，≥ ADJ_THRESHOLD 保证 3×3 邻域覆盖）
const CONTOUR_GRID = 0.5; // 轮廓点分桶大小（度，掩膜外扩贴合评分用）
const ADJ_BONUS = 0.5; // 生长评分中「候选格邻真实邻接省簇」的引力减免
const REQUIRED_COVERAGE_TARGET = 0.8; // 非点名对共边覆盖率目标（报告口径）
const COLS_RANGE = [16, 16]; // lattice 列数（锁定最优组 16x15：全窗口 15-18×13-15 搜索的 best 组——req=0/审计全 PASS/覆盖 81.4%/贴合 0.991，配色瑕疵经 palette 调色解决；缩窗固化算力，产出用 TILEGRAM_SEED 复现）
const ROWS_RANGE = [15, 15]; // lattice 行数（同上，锁定 16x15 单组）
const MASK_SLACK = 16; // lattice 组粗筛：栅格化主体格数与目标差的容忍
const MAX_SWAPS = 400; // 边界格交换修正迭代上限（auditMode 需非单调多步跳出局部极小，拉长迭代提高 audit 归零率；交换是确定性的不耗随机流）
const ATTEMPTS_PER_LATTICE = 12; // 组内独立尝试次数：种子退火/波前生长随机性大，完美解（req=0+audit=0+覆盖≥80%）频率约 1/36 尝试或更低，多次独立重跑取最优（完美解早停省算力）；产出与搜索用同一值，同种子下命中 attempt 可复现

// ---------- 人工锚点覆盖表（adcode → [lon, lat]） ----------
// 真实质心（GeoJSON 最大外环形心）为基础，按历轮反馈微调（沿用 v1 口径，位置审计基准）：
//   - 台湾/海南：海上离岸锚（配合岛格外推保证切比雪夫 ≥2）；
//   - 港澳：珠江口海域锚（分配时贴广东种子格认领，锚只作 tie-break）；
//   - 其余为消除 lattice 粗分辨率方位漂移的方位修正。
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
  '440000': [115.2, 24.3], // 广东（东北微移，错开港澳锚）
  '710000': [124.8, 22.0], // 台湾（东南海域离岸锚）
  '460000': [108.2, 18.0], // 海南（雷州半岛以南海域离岸锚）
  '810000': [116.2, 21.9], // 香港（珠江口以东海域）
  '820000': [112.0, 21.5] // 澳门（珠江口以南海域）
};

// 钉子省偏移表（adcode → [dr, dc]）：单格小省在种子格基础上偏移一格落位（钳制掩膜内）。
const PIN_CELL_SHIFTS = {
  '120000': [0, 1], // 天津：北京东侧错列
  '310000': [0, 1] // 上海：浙江东侧一格
};

// 离岸岛屿省：格与任何其他省格切比雪夫距离 ≥2（岛格外推 + 保护区自检兜底）。
const ISLAND_ADCODES = new Set(['710000', '460000']);

// 位置审计阈值：点名省 <30°，其余省 <45°。
const AUDIT_STRICT_ADCODES = new Set([
  '370000', '140000', '610000', '410000', '420000',
  '430000', '510000', '530000', '110000', '120000'
]);
const AUDIT_MAX_DEG = 45;
const AUDIT_STRICT_MAX_DEG = 30;

// 邻接保真点名块（adcode 集合）：东北链（辽吉黑）/ 西北链（新甘青宁陕）/ 藏川渝黔 / 粤港澳。
// required 对 = 真实邻接表中两端均在本集合内的省对（与真实邻接口径自动一致）。
const REQUIRED_GROUP_ADCODES = new Set([
  '210000', '220000', '230000',
  '610000', '620000', '630000', '640000', '650000',
  '540000', '510000', '500000', '520000',
  '440000', '810000', '820000'
]);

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

// ---------- 基础几何工具 ----------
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

/** 外环形心（标准形心公式） */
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

/** ray casting：点是否在外环内（环闭合时首尾点重复不影响） */
function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 点是否在多边形内（外环内且不在任何内环内） */
function pointInPolygon(lon, lat, poly) {
  if (!pointInRing(lon, lat, poly[0])) return false;
  for (let i = 1; i < poly.length; i += 1) {
    if (pointInRing(lon, lat, poly[i])) return false;
  }
  return true;
}

// ---------- lattice 工具（0 基 offset 坐标，odd-r：奇数行右移半格） ----------
/** 行相位判定（唯一入口）：与渲染端 tileCenter（奇数行右移半格）严格一致 */
function isShiftedRow(r) {
  return (r & 1) === 1;
}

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

/** 六邻格（渲染口径）：奇数行右移半格 → 斜邻格在上下行取 (c, c+1)；偶数行取 (c-1, c) */
function neighborsOf(r, c) {
  return isShiftedRow(r)
    ? [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]]
    : [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]];
}

const key = (r, c) => `${r},${c}`;
const parseKey = (k) => k.split(',').map(Number);
const pairKey = (i, j) => `${Math.min(i, j)}-${Math.max(i, j)}`;

// ---------- 主流程 ----------
function readGeoJson() {
  const pathArg = process.argv.slice(2).find((a) => a !== '--module');
  if (pathArg) return JSON.parse(readFileSync(pathArg, 'utf8'));
  // 无路径参数：从 stdin 读取（便于 `git show … | node …`），不落盘
  return JSON.parse(readFileSync(0, 'utf8'));
}

function shortName(rawName) {
  return String(rawName || '').replace(NAME_SUFFIX, '');
}

/** BFS 连通判定（格 key 集合口径） */
function connectedSet(cellKeys) {
  if (cellKeys.size <= 1) return true;
  const first = cellKeys.values().next().value;
  const visited = new Set([first]);
  const queue = [first];
  while (queue.length) {
    const [r, c] = parseKey(queue.shift());
    for (const [nr, nc] of neighborsOf(r, c)) {
      const nk = key(nr, nc);
      if (cellKeys.has(nk) && !visited.has(nk)) {
        visited.add(nk);
        queue.push(nk);
      }
    }
  }
  return visited.size === cellKeys.size;
}

/** 去掉 exclKey 后剩余格是否仍连通 */
function connectedWithout(cellKeys, exclKey) {
  if (cellKeys.size <= 2) return true;
  const rest = new Set(cellKeys);
  rest.delete(exclKey);
  return connectedSet(rest);
}

/** 实心性：不存在「6 邻全是掩膜」的空格（无单格洞） */
function noHole(cellKeys) {
  const checked = new Set();
  for (const k of cellKeys) {
    const [r, c] = parseKey(k);
    for (const [nr, nc] of neighborsOf(r, c)) {
      const nk = key(nr, nc);
      if (cellKeys.has(nk) || checked.has(nk)) continue;
      checked.add(nk);
      if (neighborsOf(nr, nc).every(([ar, ac]) => cellKeys.has(key(ar, ac)))) return false;
    }
  }
  return true;
}

/** 迭代填洞：把「6 邻全是掩膜」的空格并入掩膜，直到无洞 */
function fillHoles(cellKeys) {
  let changed = true;
  let filled = 0;
  while (changed) {
    changed = false;
    const checked = new Set();
    for (const k of [...cellKeys]) {
      const [r, c] = parseKey(k);
      for (const [nr, nc] of neighborsOf(r, c)) {
        const nk = key(nr, nc);
        if (cellKeys.has(nk) || checked.has(nk)) continue;
        checked.add(nk);
        if (neighborsOf(nr, nc).every(([ar, ac]) => cellKeys.has(key(ar, ac)))) {
          cellKeys.add(nk);
          filled += 1;
          changed = true;
        }
      }
    }
  }
  return filled;
}

/** 最大连通体（返回新 Set） */
function largestComponent(cellKeys) {
  const seen = new Set();
  let best = null;
  for (const k of cellKeys) {
    if (seen.has(k)) continue;
    const comp = new Set([k]);
    const queue = [k];
    seen.add(k);
    while (queue.length) {
      const [r, c] = parseKey(queue.shift());
      for (const [nr, nc] of neighborsOf(r, c)) {
        const nk = key(nr, nc);
        if (cellKeys.has(nk) && !seen.has(nk)) {
          seen.add(nk);
          comp.add(nk);
          queue.push(nk);
        }
      }
    }
    if (!best || comp.size > best.size) best = comp;
  }
  return best || new Set();
}

async function main() {
  const moduleMode = process.argv.includes('--module');
  const geo = readGeoJson();
  const features = (geo.features || []).filter((f) => {
    const adcode = String(f.properties && f.properties.adcode);
    return adcode !== JD_ADCODE && PROVINCE_ADCODES.includes(adcode);
  });

  const failures = [];
  if (features.length !== PROVINCE_ADCODES.length) {
    failures.push(`省份 feature 数不符：期望 ${PROVINCE_ADCODES.length}，实际 ${features.length}`);
  }

  // 全国 bbox 与中纬度：按每省最大外环计算（排除南海诸岛等远海微岛对 bbox 的拉伸，
  // 使栅格化行/列分辨率不失真；南海诸岛本就位于主 bbox 外，栅格化自然不命中）
  let lonMin = Infinity;
  let lonMax = -Infinity;
  let latMin = Infinity;
  let latMax = -Infinity;

  // 每省：面积 + 最大外环形心（锚点覆盖）+ 全部多边形（栅格化/邻接用）+ 边界点 + bbox
  const provinces = [];
  let areaTotal = 0;
  const polysByProv = [];
  const ringCount = features.length;
  for (let i = 0; i < ringCount; i += 1) {
    const f = features[i];
    const adcode = String(f.properties.adcode);
    let area = 0;
    let bestRing = null;
    let bestRingArea = -1;
    const polys = []; // { poly, bbox }
    const bb = { lonMin: Infinity, lonMax: -Infinity, latMin: Infinity, latMax: -Infinity };
    forEachPolygon(f.geometry, (poly) => {
      area += polygonArea(poly);
      const outerArea = ringArea(poly[0]);
      if (outerArea > bestRingArea) {
        bestRingArea = outerArea;
        bestRing = poly[0];
      }
      const pb = { lonMin: Infinity, lonMax: -Infinity, latMin: Infinity, latMax: -Infinity };
      for (const [lon, lat] of poly[0]) {
        if (lon < pb.lonMin) pb.lonMin = lon;
        if (lon > pb.lonMax) pb.lonMax = lon;
        if (lat < pb.latMin) pb.latMin = lat;
        if (lat > pb.latMax) pb.latMax = lat;
        if (lon < bb.lonMin) bb.lonMin = lon;
        if (lon > bb.lonMax) bb.lonMax = lon;
        if (lat < bb.latMin) bb.latMin = lat;
        if (lat > bb.latMax) bb.latMax = lat;
      }
      polys.push({ poly, bbox: pb });
    });
    polysByProv.push(polys);
    for (const [lon, lat] of bestRing) {
      if (lon < lonMin) lonMin = lon;
      if (lon > lonMax) lonMax = lon;
      if (lat < latMin) latMin = lat;
      if (lat > latMax) latMax = lat;
    }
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
  const midLat = (latMin + latMax) / 2;
  const cosMid = Math.cos((midLat * Math.PI) / 180);
  const lonExtent = (lonMax - lonMin) * cosMid;
  const latExtent = latMax - latMin;
  for (const p of provinces) p.share = p.area / areaTotal;
  const idxByAdcode = new Map(provinces.map((p, i) => [p.adcode, i]));
  const ISLAND_IDX = new Set([...ISLAND_ADCODES].map((ad) => idxByAdcode.get(ad)));

  // 格数映射：n = max(1, round(k·share^0.4))，k 自适应使 round 总数不超目标；
  // 再用最大余数法（按 round 残差）修正到总数精确等于 TARGET_TOTAL（口径与 v1 一致，不变）
  const sumCompressed = provinces.reduce((acc, p) => acc + Math.pow(p.share, AREA_EXPONENT), 0);
  let k = TARGET_TOTAL / sumCompressed;
  const roundCount = (kk) =>
    provinces.reduce((acc, p) => acc + Math.max(1, Math.round(kk * Math.pow(p.share, AREA_EXPONENT))), 0);
  while (roundCount(k) > TARGET_TOTAL) k *= 0.95;
  const raw = provinces.map((p) => k * Math.pow(p.share, AREA_EXPONENT));
  const counts = provinces.map((_, i) => Math.max(1, Math.round(raw[i])));
  let diff = TARGET_TOTAL - counts.reduce((a, b) => a + b, 0);
  if (diff > 0) {
    const order = provinces.map((_, i) => i).sort((a, b) => (raw[b] - counts[b]) - (raw[a] - counts[a]));
    let g = 0;
    for (let i = 0; diff > 0 && i < order.length; i += 1, g += 1) {
      counts[order[i]] += 1;
      diff -= 1;
    }
    while (diff > 0) {
      counts[order[g % order.length]] += 1;
      diff -= 1;
      g += 1;
    }
  } else if (diff < 0) {
    const order = provinces.map((_, i) => i).sort((a, b) => (counts[a] - raw[a]) - (counts[b] - raw[b]));
    for (let i = 0; diff < 0 && i < order.length; i += 1) {
      if (counts[order[i]] > 1) {
        counts[order[i]] -= 1;
        diff += 1;
      }
    }
  }
  for (let i = 0; i < provinces.length; i += 1) provinces[i].n = counts[i];

  // ---------- 真实邻接推导（bbox 膨胀预筛 + 网格分桶点距） ----------
  const borderPts = provinces.map(() => []);
  for (let i = 0; i < provinces.length; i += 1) {
    const arr = borderPts[i];
    for (const { poly } of polysByProv[i]) {
      for (const ring of poly) {
        for (const [lon, lat] of ring) arr.push(lon, lat);
      }
    }
  }
  const ptGrids = provinces.map((_, i) => {
    const g = new Map();
    const arr = borderPts[i];
    for (let p = 0; p < arr.length; p += 2) {
      const gx = Math.floor(arr[p] / ADJ_GRID);
      const gy = Math.floor(arr[p + 1] / ADJ_GRID);
      const bk = gx * 100000 + gy;
      let bucket = g.get(bk);
      if (!bucket) {
        bucket = [];
        g.set(bk, bucket);
      }
      bucket.push([arr[p], arr[p + 1]]);
    }
    return g;
  });
  const provBBoxes = polysByProv.map((polys) => {
    const bb = { lonMin: Infinity, lonMax: -Infinity, latMin: Infinity, latMax: -Infinity };
    for (const { bbox } of polys) {
      if (bbox.lonMin < bb.lonMin) bb.lonMin = bbox.lonMin;
      if (bbox.lonMax > bb.lonMax) bb.lonMax = bbox.lonMax;
      if (bbox.latMin < bb.latMin) bb.latMin = bbox.latMin;
      if (bbox.latMax > bb.latMax) bb.latMax = bbox.latMax;
    }
    return bb;
  });
  const t2 = ADJ_THRESHOLD * ADJ_THRESHOLD;
  function pairClose(qi, rj) {
    // 查询侧 = 点数较少的省，目标侧分桶
    const queryIsI = borderPts[qi].length <= borderPts[rj].length * 2;
    const qArr = queryIsI ? borderPts[qi] : borderPts[rj];
    const grid = queryIsI ? ptGrids[rj] : ptGrids[qi];
    for (let p = 0; p < qArr.length; p += 2) {
      const gx = Math.floor(qArr[p] / ADJ_GRID);
      const gy = Math.floor(qArr[p + 1] / ADJ_GRID);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          const bucket = grid.get((gx + dx) * 100000 + (gy + dy));
          if (!bucket) continue;
          for (const [blon, blat] of bucket) {
            const dlon = qArr[p] - blon;
            const dlat = qArr[p + 1] - blat;
            if (dlon * dlon + dlat * dlat < t2) return true;
          }
        }
      }
    }
    return false;
  }
  const realPairs = [];
  for (let i = 0; i < provinces.length; i += 1) {
    for (let j = i + 1; j < provinces.length; j += 1) {
      const bi = provBBoxes[i];
      const bj = provBBoxes[j];
      if (bi.lonMin - ADJ_THRESHOLD > bj.lonMax || bj.lonMin - ADJ_THRESHOLD > bi.lonMax) continue;
      if (bi.latMin - ADJ_THRESHOLD > bj.latMax || bj.latMin - ADJ_THRESHOLD > bi.latMax) continue;
      if (pairClose(i, j)) realPairs.push([i, j]);
    }
  }
  const realPairSet = new Set(realPairs.map(([i, j]) => pairKey(i, j)));
  const requiredPairs = realPairs.filter(([i, j]) =>
    REQUIRED_GROUP_ADCODES.has(provinces[i].adcode) && REQUIRED_GROUP_ADCODES.has(provinces[j].adcode));
  const requiredSet = new Set(requiredPairs.map(([i, j]) => pairKey(i, j)));

  // 轮廓点分桶（掩膜外扩贴合评分）：全部省全部环顶点
  const contourGrid = new Map();
  for (let i = 0; i < provinces.length; i += 1) {
    const arr = borderPts[i];
    for (let p = 0; p < arr.length; p += 2) {
      const bk = Math.floor(arr[p] / CONTOUR_GRID) * 100000 + Math.floor(arr[p + 1] / CONTOUR_GRID);
      let bucket = contourGrid.get(bk);
      if (!bucket) {
        bucket = [];
        contourGrid.set(bk, bucket);
      }
      bucket.push([arr[p], arr[p + 1]]);
    }
  }
  function contourDist(lon, lat) {
    const gx = Math.floor(lon / CONTOUR_GRID);
    const gy = Math.floor(lat / CONTOUR_GRID);
    // 逐环扩际搜索：离岸岛格距最近轮廓点可超 1 桶宽，固定 3×3 邻域会误报 Infinity；
    // 窄 lattice（如 16 列）格宽可达 ~4°，外推岛格距轮廓可达 ~3 格，上限需覆盖 15°
    for (let rad = 1; rad <= 30; rad += 1) {
      let best = Infinity;
      for (let dx = -rad; dx <= rad; dx += 1) {
        for (let dy = -rad; dy <= rad; dy += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue; // 内环上一轮已扫
          const bucket = contourGrid.get((gx + dx) * 100000 + (gy + dy));
          if (!bucket) continue;
          for (const [blon, blat] of bucket) {
            const d = Math.hypot(lon - blon, lat - blat);
            if (d < best) best = d;
          }
        }
      }
      if (Number.isFinite(best)) return best;
    }
    return Infinity;
  }

  // ---------- 投影器（经纬 ↔ 格位，odd-r 相位与渲染端一致） ----------
  function makeProjector(colsT, rowsT) {
    return {
      colsT,
      rowsT,
      toCell(lon, lat) {
        const xn = ((lon - lonMin) * cosMid * (colsT - 1)) / lonExtent;
        const yn = ((latMax - lat) * (rowsT - 1)) / latExtent;
        // 归一化单位：r_f = yn；q_f = xn − r_f/2；cube round（x=q, z=r, y=-q-r）
        const qf = xn - yn / 2;
        let x = Math.round(qf);
        let z = Math.round(yn);
        let y = Math.round(-qf - yn);
        const dx = Math.abs(x - qf);
        const dz = Math.abs(z - yn);
        const dy = Math.abs(y - (-qf - yn));
        if (dx > dy && dx > dz) x = -y - z;
        else if (dy > dz) y = -x - z;
        else z = -x - y;
        return { r: z, c: x + rowHalfShift(z) };
      },
      lonLatOf(r, c) {
        const xn = c + (isShiftedRow(r) ? 0.5 : 0);
        const yn = r;
        return [
          lonMin + (xn * lonExtent) / (cosMid * (colsT - 1)),
          latMax - (yn * latExtent) / (rowsT - 1)
        ];
      }
    };
  }

  // ---------- 掩膜构建 ----------
  /** 栅格化：候选格中心 point-in-any-polygon 测试，返回 Map cellKey → 首命中省索引 */
  function rasterize(proj) {
    const hit = new Map();
    for (let r = 0; r < proj.rowsT; r += 1) {
      for (let c = 0; c < proj.colsT; c += 1) {
        const [lon, lat] = proj.lonLatOf(r, c);
        for (let i = 0; i < provinces.length; i += 1) {
          let inside = false;
          for (const { poly, bbox } of polysByProv[i]) {
            if (lon < bbox.lonMin || lon > bbox.lonMax || lat < bbox.latMin || lat > bbox.latMax) continue;
            if (pointInPolygon(lon, lat, poly)) {
              inside = true;
              break;
            }
          }
          if (inside) {
            hit.set(key(r, c), i);
            break;
          }
        }
      }
    }
    return hit;
  }

  /** 岛格保护区：岛格及其切比雪夫 ≤1 邻域（大陆主体不得侵入，保证岛屿离岸 ≥2） */
  function islandReserveKeys(islandCells) {
    const reserved = new Set();
    for (const cells of islandCells.values()) {
      for (const { r, c } of cells) {
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) reserved.add(key(r + dr, c + dc));
        }
      }
    }
    return reserved;
  }

  function minChebyshevTo(r, c, cellKeys) {
    let best = Infinity;
    for (const k of cellKeys) {
      const [kr, kc] = parseKey(k);
      const d = Math.max(Math.abs(kr - r), Math.abs(kc - c));
      if (d < best) best = d;
    }
    return best;
  }

  /** spiral 搜索：由近及远（axial 距离）找第一个满足谓词的格 */
  function spiralFind(proj, sr, sc, maxRadius, predicate) {
    const found = [];
    for (let dr = -maxRadius; dr <= maxRadius; dr += 1) {
      for (let dc = -maxRadius; dc <= maxRadius; dc += 1) {
        const r = sr + dr;
        const c = sc + dc;
        if (r < 0 || r >= proj.rowsT || c < 0 || c >= proj.colsT) continue;
        found.push({ r, c, d: axialDistance(offsetToAxial(r, c), offsetToAxial(sr, sc)) });
      }
    }
    found.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
    for (const f of found) {
      if (predicate(f.r, f.c)) return f;
    }
    return null;
  }

  /** 掩膜主体调整到恰好 target 格：缩（删最外围突出格）/ 扩（补最近邻外格，贴轮廓） */
  function adjustMain(main, target, proj, reserved) {
    let guard = 0;
    while (main.size !== target && guard < 600) {
      guard += 1;
      if (main.size > target) {
        // 候选：有非 main 邻格的边界格，按「6 邻 main 数升序、距质心降序」删
        let rSum = 0;
        let cSum = 0;
        for (const kk of main) {
          const [r, c] = parseKey(kk);
          rSum += r;
          cSum += c;
        }
        const cr = rSum / main.size;
        const cc = cSum / main.size;
        const cands = [];
        for (const kk of main) {
          const [r, c] = parseKey(kk);
          let inner = 0;
          for (const [nr, nc] of neighborsOf(r, c)) {
            if (main.has(key(nr, nc))) inner += 1;
          }
          if (inner === 6) continue;
          const dist = Math.hypot(r - cr, c - cc);
          cands.push({ kk, inner, dist });
        }
        cands.sort((a, b) => a.inner - b.inner || b.dist - a.dist);
        let removed = false;
        for (const cand of cands) {
          main.delete(cand.kk);
          if (connectedSet(main) && noHole(main)) {
            removed = true;
            break;
          }
          main.add(cand.kk);
        }
        if (!removed) return false;
      } else {
        // 候选：main 外邻空格（不在保护区），按「到轮廓点集距离升序」补
        const cands = [];
        for (const kk of main) {
          const [r, c] = parseKey(kk);
          for (const [nr, nc] of neighborsOf(r, c)) {
            const nk = key(nr, nc);
            if (main.has(nk) || reserved.has(nk)) continue;
            if (nr < 0 || nr >= proj.rowsT || nc < 0 || nc >= proj.colsT) continue;
            const [lon, lat] = proj.lonLatOf(nr, nc);
            cands.push({ nk, r: nr, c: nc, d: contourDist(lon, lat) });
          }
        }
        if (!cands.length) return false;
        cands.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
        main.add(cands[0].nk);
        fillHoles(main);
      }
    }
    return main.size === target && connectedSet(main) && noHole(main);
  }

  function buildMask(proj, targetMain, dbg) {
    const hit = rasterize(proj);
    // 大陆主体 = 非岛省命中格 → 填洞 → 最大连通体（游离小岛/岛链舍去）
    const main0 = new Set();
    for (const [kk, i] of hit) {
      if (!ISLAND_IDX.has(i)) main0.add(kk);
    }
    fillHoles(main0);
    const main = largestComponent(main0);
    fillHoles(main);
    // 岛格：优先取该省多边形命中的格（按距岛锚投影格 axial 距离）；贴岸则 spiral 外推至海域空位
    const islandCells = new Map();
    for (const i of ISLAND_IDX) {
      const nIs = provinces[i].n;
      const anchorCell = proj.toCell(provinces[i].centroidLon, provinces[i].centroidLat);
      const mine = [];
      for (const [kk, o] of hit) {
        if (o !== i) continue;
        const [r, c] = parseKey(kk);
        mine.push({ r, c, d: axialDistance(offsetToAxial(r, c), offsetToAxial(anchorCell.r, anchorCell.c)) });
      }
      mine.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
      const chosen = [];
      const taken = new Set();
      const pickOffshore = () => {
        const f = spiralFind(proj, anchorCell.r, anchorCell.c, 6, (r, c) => {
          const nk = key(r, c);
          return !main.has(nk) && !taken.has(nk) && minChebyshevTo(r, c, main) >= 2;
        });
        return f;
      };
      for (const cand of mine) {
        if (chosen.length >= nIs) break;
        if (minChebyshevTo(cand.r, cand.c, main) >= 2) {
          chosen.push({ r: cand.r, c: cand.c });
          taken.add(key(cand.r, cand.c));
        }
      }
      while (chosen.length < nIs) {
        const f = pickOffshore();
        if (!f) {
          if (dbg) dbg(`岛格 ${provinces[i].name} 外推失败（主体 ${main.size} 格）`);
          return null;
        }
        chosen.push({ r: f.r, c: f.c });
        taken.add(key(f.r, f.c));
      }
      islandCells.set(i, chosen);
    }
    const reserved = islandReserveKeys(islandCells);
    const islandTotal = [...islandCells.values()].reduce((acc, cells) => acc + cells.length, 0);
    // 主体目标 = 可分配格数（targetMain - islandTotal）+ 保护区格数（岛 ±1 邻域与主体的交集）。
    // 保护区格算入主体但不参与分配：先按含预留的目标调整，再剔除保护区，
    // 使「可分配主体格数」恰好等于大陆省需求总和（否则总账恒差 |reserved∩main| 格，分配必败）。
    for (let pass = 0; pass < 5; pass += 1) {
      const reserveInMain = [...reserved].filter((kk) => main.has(kk)).length;
      const target = targetMain - islandTotal + reserveInMain;
      if (main.size === target) break;
      if (!adjustMain(main, target, proj, reserved)) {
        if (dbg) dbg(`掩膜主体调整失败（栅格后 ${main.size} 格 → 目标 ${target}）`);
        return null;
      }
    }
    for (const kk of reserved) main.delete(kk);
    if (!connectedSet(main) || !noHole(main)) {
      if (dbg) dbg(`掩膜剔除保护区后不连通/有洞（${main.size} 格）`);
      return null;
    }
    return { main, islandCells, reserved, proj, rasterHitCount: hit.size };
  }

  // ---------- 分配（掩膜内 BFS 生长） ----------
  function attemptAssign(mask, dbg) {
    const { main, islandCells, proj } = mask;
    const cellLists = provinces.map(() => []);
    const seedAxials = [];
    const rawSeeds = [];
    for (let i = 0; i < provinces.length; i += 1) {
      let t = proj.toCell(provinces[i].centroidLon, provinces[i].centroidLat);
      if (!main.has(key(t.r, t.c))) {
        const near = spiralFind(proj, t.r, t.c, 8, (r, c) => main.has(key(r, c)));
        t = near ? { r: near.r, c: near.c } : { r: 0, c: 0 };
      }
      rawSeeds.push(t);
    }
    // 种子格松弛（配额加权 Voronoi 三轮）：质心投影种子格在华北/华东密集区挤成一团
    // 互相紧邻，且纯距离 Voronoi 区域大小与配额无关（种子稀疏的西部区域大而 n 小，
    // 长满后边缘留空格；种子密集的华中华东区域小而 n 大，长不满 → 空间封锁死锁）。
    // 距离除以 √n 作加权：区域格数 ≈ 半径² ∝ 权重² ∝ n，区域大小与配额匹配；
    // 再取各省内距原始种子最近的格作新种子。岛省种子格由 buildMask 固定，不参与。
    let lastVoronoi = null;
    for (let relax = 0; relax < 3; relax += 1) {
      const voronoi = new Map();
      for (const kk of main.keys()) {
        const [r, c] = parseKey(kk);
        const a = offsetToAxial(r, c);
        let bi = -1;
        let bd = Infinity;
        for (let i = 0; i < provinces.length; i += 1) {
          if (ISLAND_IDX.has(i)) continue;
          const s = rawSeeds[i];
          const d = axialDistance(a, offsetToAxial(s.r, s.c)) / Math.sqrt(provinces[i].n);
          if (d < bd || (d === bd && (bi < 0 || i < bi))) {
            bd = d;
            bi = i;
          }
        }
        voronoi.set(kk, bi);
      }
      for (let i = 0; i < provinces.length; i += 1) {
        if (ISLAND_IDX.has(i)) continue;
        const src = offsetToAxial(rawSeeds[i].r, rawSeeds[i].c);
        let best = null;
        for (const kk of main.keys()) {
          if (voronoi.get(kk) !== i) continue;
          const [r, c] = parseKey(kk);
          const d = axialDistance(offsetToAxial(r, c), src);
          if (!best || d < best.d || (d === best.d && (r < best.r || (r === best.r && c < best.c)))) {
            best = { r, c, d };
          }
        }
        if (best) rawSeeds[i] = { r: best.r, c: best.c };
      }
      lastVoronoi = voronoi;
    }
    // 加权 Voronoi 计算（配额 d/√n；距离平手时选 n 小者：港澳质心格与广东种子
    // 同点，若 idx 小的广东赢则澳门区域变 0 格被逐到远处——小省优先保种子格）
    const computeVoronoi = (seedsArr) => {
      const voronoi = new Map();
      for (const kk of main.keys()) {
        const [r, c] = parseKey(kk);
        const a = offsetToAxial(r, c);
        let bi = -1;
        let bd = Infinity;
        for (let i = 0; i < provinces.length; i += 1) {
          if (ISLAND_IDX.has(i)) continue;
          const s = seedsArr[i];
          const d = axialDistance(a, offsetToAxial(s.r, s.c)) / Math.sqrt(provinces[i].n);
          if (d < bd
            || (d === bd && (bi < 0
              || provinces[i].n < provinces[bi].n
              || (provinces[i].n === provinces[bi].n && i < bi)))) {
            bd = d;
            bi = i;
          }
        }
        voronoi.set(kk, bi);
      }
      return voronoi;
    };
    // 种子与区域同步：relax 循环后种子是「末轮区域内最近格」而 lastVoronoi 是
    // 末轮开头种子的区域——错位一轮会让部分省区域 0 格；用 relax 后种子重算，
    // 保证每省区域至少含自己的种子格（d=0）
    lastVoronoi = computeVoronoi(rawSeeds);
    // 种子布局优化（模拟退火）：Lloyd relax 只保证区域大小近似配额，不保证区域
    // 间邻接匹配真实邻接（直接领地缺失 19-29/70 是覆盖率瓶颈）。退火在 lattice
    // 上微移种子（保持互不重叠、格在掩膜内），目标 = 点名对缺失×200 + 一般
    // 邻接缺失×10 + 区域大小偏差×3 + 种子离质心投影距离²×1——邻接保真与
    // 位置保真同时优化。模拟用 computeVoronoi 同款加权距离（d/√n），保证退火
    // 评价与后续领地认领一致。
    const centroidAxials = provinces.map((p, i) => {
      if (ISLAND_IDX.has(i)) return null;
      let t = proj.toCell(p.centroidLon, p.centroidLat);
      if (!main.has(key(t.r, t.c))) {
        const near = spiralFind(proj, t.r, t.c, 8, (r, c) => main.has(key(r, c)));
        if (near) t = { r: near.r, c: near.c };
      }
      return offsetToAxial(t.r, t.c);
    });
    // 退火评价器：直接模拟「同步波前 BFS 生长」（与实际分配同算法）并统计
    // 邻接缺失/区域偏差——退火直接优化实际算法的输出，消除评价与实现的
    // 形状差异（加权 Voronoi 评估 miss 6-19 但 BFS 等距线实随 18-34）；
    // sizeDev 项同时反映死角量（未认领格 → 领地小于配额），退火自动避死角
    const voronoiStats = (seedsArr) => {
      const ownerSim = new Map();
      const areaSim = provinces.map(() => 0);
      const fr = provinces.map((_, i) => {
        if (ISLAND_IDX.has(i)) return [];
        const out = [];
        const seen = new Set();
        const sk = key(seedsArr[i].r, seedsArr[i].c);
        ownerSim.set(sk, i);
        areaSim[i] = 1;
        for (const [nr, nc] of neighborsOf(seedsArr[i].r, seedsArr[i].c)) {
          const nk = key(nr, nc);
          if (main.has(nk) && !ownerSim.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            out.push({ r: nr, c: nc });
          }
        }
        return out;
      });
      for (let round = 0; round < 90; round += 1) {
        const claims = new Map();
        for (let i = 0; i < provinces.length; i += 1) {
          if (ISLAND_IDX.has(i) || areaSim[i] >= provinces[i].n) continue;
          while (fr[i].length) {
            const cl = fr[i][0];
            const kk = key(cl.r, cl.c);
            if (ownerSim.has(kk)) { fr[i].shift(); continue; }
            const d = axialDistance(offsetToAxial(cl.r, cl.c), offsetToAxial(seedsArr[i].r, seedsArr[i].c));
            const prev = claims.get(kk);
            if (!prev || d < prev.d || (d === prev.d && i < prev.i)) claims.set(kk, { i, d, cl });
            break;
          }
        }
        if (claims.size === 0) break;
        for (const [kk, { i, cl }] of claims) {
          if (ownerSim.has(kk)) continue;
          ownerSim.set(kk, i);
          areaSim[i] += 1;
          fr[i].shift();
          for (const [nr, nc] of neighborsOf(cl.r, cl.c)) {
            const nk = key(nr, nc);
            if (main.has(nk) && !ownerSim.has(nk)) fr[i].push({ r: nr, c: nc });
          }
        }
      }
      const pairs = new Set();
      for (const [kk, i] of ownerSim) {
        const [r, c] = parseKey(kk);
        for (const [nr, nc] of neighborsOf(r, c)) {
          const j = ownerSim.get(key(nr, nc));
          if (j !== undefined && j !== i) pairs.add(pairKey(i, j));
        }
      }
      let miss = 0;
      let req = 0;
      for (const [i, j] of realPairs) {
        if (!pairs.has(pairKey(i, j))) {
          miss += 1;
          if (requiredSet.has(pairKey(i, j))) req += 1;
        }
      }
      let sizeDev = 0;
      let posPen = 0;
      for (let i = 0; i < provinces.length; i += 1) {
        if (ISLAND_IDX.has(i)) continue;
        sizeDev += Math.abs(areaSim[i] - provinces[i].n);
        posPen += axialDistance(offsetToAxial(seedsArr[i].r, seedsArr[i].c), centroidAxials[i]) ** 2;
      }
      // 审计成本（连续量）：模拟领地直接过位置审计——退火直接优化「领地
      // 中心 vs 真实质心」的角度超标和（河北/京津类密集区角度差是领地形状
      // 决定的，种子贴质心的 posPen 管不住）；岛省用真实岛格占位，死角省
      // （模拟未认领）补种子格防除零
      const listsSim = provinces.map(() => []);
      for (const [kk, i] of ownerSim) {
        const [r, c] = parseKey(kk);
        listsSim[i].push({ r, c });
      }
      for (const [i, cells] of islandCells) {
        listsSim[i] = cells.map((cl) => ({ ...cl }));
      }
      for (let i = 0; i < provinces.length; i += 1) {
        if (ISLAND_IDX.has(i) || listsSim[i].length > 0) continue;
        listsSim[i].push({ ...seedsArr[i] });
      }
      let auditCost = 0;
      for (const row of auditPositions(proj, listsSim)) {
        if (!row.pass) auditCost += row.deg - row.limit;
      }
      // 权重设计：req（点名块）最优先；sizeDev×70 压死角是模拟→实现 audit
      // 保真的关键——死角格会被 2b 强制搬运补齐（每格搬运改质心角度几度），
      // 实测退火解 sizeDev 5-11 → 2b 搬运 + 交换修正几十次 → 模拟
      // audit=0（12/12）漂移成实际 1 FAIL（内蒙古 51.7°）；压死角到 ≤2 可让
      // 实际领地≈模拟领地，模拟审计直通实现；auditCost×40 温和加压
      // （×200 历史教训：过强伤 req）；miss×20/posPen×3 微调
      return { score: req * 500 + miss * 20 + sizeDev * 70 + posPen * 3 + auditCost * 40, miss, req, sizeDev, posPen, auditCost, ownerSim };
    };
    // 退火最优解的模拟统计（含 ownerSim 认领表——分配初始化直接回放，
    // 模拟即实现）；声明在退火块外以便块外回放访问
    let globalStats = null;
    {
      // 多次重启取最优：退火路径随机波动大（同组 miss 可差 15），重启 3 次
      // 取 globalBest 显著稳定质量；sizeDev 权重 25 远高于 miss 10——死角格
      // 会被超配兜底分给满格邻省，而缺格省常在另一端，2b/链式转移被迫跨
      // 区长距离搬运（每格破坏 1-2 对共边，20 格缺口 → 缺失暴涨回 20+）；
      // 压死角比压 miss 对最终覆盖率更有效
      const STEPS = 8000;
      const RESTARTS = 20;
      const T0 = 30;
      const T1 = 0.4;
      const base = rawSeeds.map((s) => ({ ...s }));
      let globalBest = null;
      let globalBestScore = Infinity;
      for (let restart = 0; restart < RESTARTS; restart += 1) {
        const seedsArr = base.map((s) => ({ ...s }));
        let cur = voronoiStats(seedsArr);
        let bestState = seedsArr.map((s) => ({ ...s }));
        let bestScore = cur.score;
        const mainland = provinces.map((_, i) => i).filter((i) => !ISLAND_IDX.has(i));
        for (let step = 0; step < STEPS; step += 1) {
          const T = T0 * Math.pow(T1 / T0, step / STEPS);
          const i = mainland[Math.floor(Math.random() * mainland.length)];
          const dirs = neighborsOf(seedsArr[i].r, seedsArr[i].c);
          const cand = dirs[Math.floor(Math.random() * dirs.length)];
          const nk = key(cand[0], cand[1]);
          if (!main.has(nk)) continue;
          if (seedsArr.some((s, j) => j !== i && !ISLAND_IDX.has(j) && s.r === cand[0] && s.c === cand[1])) continue;
          const old = seedsArr[i];
          seedsArr[i] = { r: cand[0], c: cand[1] };
          const sim = voronoiStats(seedsArr);
          const dScore = sim.score - cur.score;
          if (dScore <= 0 || Math.random() < Math.exp(-dScore / T)) {
            cur = sim;
            if (cur.score < bestScore) {
              bestScore = cur.score;
              bestState = seedsArr.map((s) => ({ ...s }));
            }
          } else {
            seedsArr[i] = old;
          }
        }
        if (bestScore < globalBestScore) {
          globalBestScore = bestScore;
          globalBest = bestState;
          globalStats = voronoiStats(bestState);
        }
      }
      for (let i = 0; i < provinces.length; i += 1) {
        if (!ISLAND_IDX.has(i)) rawSeeds[i] = { ...globalBest[i] };
      }
      if (dbg) dbg(`  种子退火后(${RESTARTS}x${STEPS}): score=${globalBestScore.toFixed(0)} miss=${globalStats.miss}/${realPairs.length} req=${globalStats.req} sizeDev=${globalStats.sizeDev} posPen=${globalStats.posPen.toFixed(0)}`);
    }
    // 最终一致性：用退火后的种子重算一轮加权 Voronoi（退火保持种子互不重叠
    // 且在掩膜内，重算后种子 d=0 必属自己；领地与种子严格一致）
    lastVoronoi = computeVoronoi(rawSeeds);
    const seeds = rawSeeds;
    // 种子格保护集：种子格是各省质心投影锚点，被 2b/链转移/交换修正拿走后
    // 领地会整体漂离真实位置——采用软保护（评分加惩罚）：非种子格优先，
    // 仅当无可转移非种子格时才允许种子格转移（避免华北密集区种子格
    // 包围导致无解）
    const seedKeySet = new Set();
    for (let i = 0; i < provinces.length; i += 1) {
      if (ISLAND_IDX.has(i)) continue;
      seedKeySet.add(key(seeds[i].r, seeds[i].c));
    }
    if (dbg) {
      provinces.forEach((p, i) => {
        if (ISLAND_IDX.has(i)) return;
        dbg(`  种子 ${p.name} = (${seeds[i].r},${seeds[i].c}) n=${p.n}`);
      });
    }
    for (let i = 0; i < provinces.length; i += 1) {
      seedAxials.push(offsetToAxial(seeds[i].r, seeds[i].c));
    }
    // 1) 岛屿省固定岛格（离岸，不参与分配；岛 ±1 保护区格已由 buildMask 从主体剔除）
    const occupied = new Map();
    for (const [i, cells] of islandCells) {
      for (const { r, c } of cells) {
        occupied.set(key(r, c), i);
        cellLists[i].push({ r, c });
      }
    }
    const iGD = idxByAdcode.get('440000');
    const iHK = idxByAdcode.get('810000');
    const iMO = idxByAdcode.get('820000');
    const hkmo = new Set([iHK, iMO]);
    // 2) 认领初始化：直接回放退火最优解的模拟认领表——quickGrow 与实际生长
    //    主循环同算法，模拟即实现：领地从模拟结果出发，缺失继承退火评估的
    //    miss（6-20），避免「重新模拟一遍因实现偏差放大到 19-33」；死角残余
    //    格（模拟未认领）由下方同步波前主循环继续认领，波前封锁死角由借格/
    //    超配兜底。岛省（台湾/海南）领地 = 岛格，不参与生长；港澳 n=1 只占
    //    种子格（模拟保证 d=0 认领自己）。
    const islandTotal = [...islandCells.values()].reduce((acc, cs) => acc + cs.length, 0);
    const owner = occupied; // 岛格占位 Map 复用为全局认领表
    const area = provinces.map(() => 0);
    for (let i = 0; i < provinces.length; i += 1) {
      if (ISLAND_IDX.has(i)) area[i] = cellLists[i].length;
    }
    // 模拟认领表回放：ownerSim 的「格→省」映射直接写入 owner/cellLists
    // （模拟初始化保证每省种子格 d=0 认领自己，area[i] >= 1；种子互不重叠
    // 由退火约束保证，原种子撞格防御不再需要）
    if (!globalStats) globalStats = voronoiStats(rawSeeds);
    for (const [kk, i] of globalStats.ownerSim) {
      if (occupied.has(kk)) continue;
      owner.set(kk, i);
      const [r, c] = parseKey(kk);
      cellLists[i].push({ r, c });
      area[i] += 1;
    }
    // 波前初始化：每省种子格的未认领掩膜邻格（BFS 队列，先进先出）
    const frontiers = provinces.map((_, i) => {
      if (ISLAND_IDX.has(i)) return [];
      const out = [];
      const seen = new Set();
      for (const cl of cellLists[i]) {
        for (const [nr, nc] of neighborsOf(cl.r, cl.c)) {
          const nk = key(nr, nc);
          if (main.has(nk) && !owner.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            out.push({ r: nr, c: nc });
          }
        }
      }
      return out;
    });
    // 生长主循环（同步波前）：每轮所有未满格省同时从各自波前收集候选格
    // （先收集后提交），同格冲突归「距种子更近」者——相遇线为种子等距线，
    // 无顺序偏差（轮转制会让大省同轮先扩抢占边界格，小省领地畸形、缺失
    // 从退火评估的 6-20 暴涨到 17-37）；每省每轮只扩 1 格，直至全部满格
    // 或波前耗尽；波前封锁死角由借格/超配兕底。
    {
      const totalTarget = main.size;
      let claimedMain = 0;
      for (let i = 0; i < provinces.length; i += 1) {
        if (!ISLAND_IDX.has(i)) claimedMain += cellLists[i].length;
      }
      let stallGuard = 0;
      while (claimedMain < totalTarget && stallGuard < 900) {
        stallGuard += 1;
        // 收集阶段：每个未满格省的波前头（丢弃过期条目）作为候选，同格
        // 冲突按种子距离裁决（近者赢，平手 idx 小者赢）
        const claims = new Map();
        for (let i = 0; i < provinces.length; i += 1) {
          if (ISLAND_IDX.has(i) || area[i] >= provinces[i].n) continue;
          while (frontiers[i].length) {
            const cl = frontiers[i][0];
            const kk = key(cl.r, cl.c);
            if (owner.has(kk)) { frontiers[i].shift(); continue; } // 波前过期
            const d = axialDistance(offsetToAxial(cl.r, cl.c), seedAxials[i]);
            const prev = claims.get(kk);
            if (!prev || d < prev.d || (d === prev.d && i < prev.i)) {
              claims.set(kk, { i, d, cl });
            }
            break; // 每省每轮只候选 1 格
          }
        }
        let progressed = claims.size > 0;
        // 提交阶段：候选格统一认领（冲突已裁决，同格只会有一条 claim 胜出）
        for (const [kk, { i, cl }] of claims) {
          if (owner.has(kk)) continue; // 保险（理论上不会发生）
          owner.set(kk, i);
          cellLists[i].push(cl);
          area[i] += 1;
          claimedMain += 1;
          frontiers[i].shift(); // 移除已认领的波前头
          for (const [nr, nc] of neighborsOf(cl.r, cl.c)) {
            const nk = key(nr, nc);
            if (main.has(nk) && !owner.has(nk)) frontiers[i].push({ r: nr, c: nc });
          }
        }
        if (!progressed) {
          // 死角兕底：空格直接分配——优先缺格邻省（死角格本是其 BFS 波前
          // 该认领的格，领地自然扩张、邻接破坏≈0，总账守恒——死角格数 =
          // 缺口总量）；无缺格邻省时分给满格邻省（临时超配），超额由下方
          // 2b 重分配与链式转移传导给远端缺格省。（曾经试过「全空格×缺格
          // 邻省取距种子最近对」的形状感知版：波前自然延伸与最近对不一致
          // 导致更多波前重排，覆盖率 80-89% → 60-76% 倒退，已回滚。旧版
          // 更早还走过「借格」：借格在缺格省间链式传导极易振荡（A←P→Q→A
          // 环），900 轮空转、超配永不触发——空格分配一步到位，借格已删除。）
          let assigned = false;
            for (const kk of main.keys()) {
              if (owner.has(kk)) continue;
              const [r, c] = parseKey(kk);
              let taker = -1;
              // 优先缺格邻省：死角格本是其 BFS 波前该认领的格（领地自然扩张、
              // 邻接破坏≈0，总账守恒——死角格数 = 缺口总量）；满格邻省仅作
              // 次选（临时超配交 2b 传导）。
              for (const [nr, nc] of neighborsOf(r, c)) {
                const P = owner.get(key(nr, nc));
                if (P === undefined || ISLAND_IDX.has(P) || hkmo.has(P)) continue;
                if (area[P] < provinces[P].n) { taker = P; break; }
              }
              if (taker < 0) {
                // 次选满格邻省（临时超配交 2b 传导）：取距种子最近者——超配
                // 格留在地理正确的省领地边缘，2b 拿走时破坏最小
                let bestD = Infinity;
                for (const [nr, nc] of neighborsOf(r, c)) {
                  const P = owner.get(key(nr, nc));
                  if (P === undefined || ISLAND_IDX.has(P) || hkmo.has(P)) continue;
                  if (area[P] < provinces[P].n || cellLists[P].length < 2) continue;
                  const dP = axialDistance(offsetToAxial(r, c), seedAxials[P]);
                  if (dP < bestD) { bestD = dP; taker = P; }
                }
              }
              if (taker >= 0) {
                owner.set(kk, taker);
                cellLists[taker].push({ r, c });
                area[taker] += 1;
                claimedMain += 1;
                for (const [nr, nc] of neighborsOf(r, c)) {
                  const nk2 = key(nr, nc);
                  if (main.has(nk2) && !owner.has(nk2)) frontiers[taker].push({ r: nr, c: nc });
                }
                // 就地两步转移：taker 超配时立即把「邻缺格省」的格转出
                // （taker 净 0、缺格省缺口-1）——死角缺口在主循环内消解，
                // 避免 2b/链式转移跨全图长距离搬运（8 段 × 每段破坏 1-2 对
                // 共边），这是重分配后缺失从退火 miss 暴涨的主因
                if (area[taker] > provinces[taker].n) {
                  const takerKeys = new Set(cellLists[taker].map((c2) => key(c2.r, c2.c)));
                  const adjNeed = new Set();
                  for (const c2 of cellLists[taker]) {
                    for (const [nr2, nc2] of neighborsOf(c2.r, c2.c)) {
                      const A = owner.get(key(nr2, nc2));
                      if (A === undefined || ISLAND_IDX.has(A) || hkmo.has(A)) continue;
                      if (area[A] < provinces[A].n) adjNeed.add(A);
                    }
                  }
                  let toA = -1;
                  let toAd = Infinity;
                  for (const A of adjNeed) {
                    const dA = axialDistance(seedAxials[taker], seedAxials[A]);
                    if (dA < toAd) { toAd = dA; toA = A; }
                  }
                  if (toA >= 0) {
                    const aKeys = new Set(cellLists[toA].map((c2) => key(c2.r, c2.c)));
                    let pick = null;
                    for (const c2 of cellLists[taker]) {
                      const k2 = key(c2.r, c2.c);
                      if (!neighborsOf(c2.r, c2.c).some(([nr3, nc3]) => aKeys.has(key(nr3, nc3)))) continue;
                      if (!connectedWithout(takerKeys, k2)) continue;
                      const d3 = axialDistance(offsetToAxial(c2.r, c2.c), seedAxials[toA]);
                      if (!pick || d3 < pick.d) pick = { cl: c2, k: k2, d: d3 };
                    }
                    if (pick) {
                      owner.set(pick.k, toA);
                      cellLists[taker] = cellLists[taker].filter((c2) => !(c2.r === pick.cl.r && c2.c === pick.cl.c));
                      cellLists[toA].push({ r: pick.cl.r, c: pick.cl.c });
                      area[taker] -= 1;
                      area[toA] += 1;
                    }
                  }
                }
                assigned = true;
              }
            }
            if (!assigned) break; // 空格无陆省邻接（连通掩膜+总账守恒下不发生）
        }
      }
      if (dbg) {
        const deficits = provinces
          .map((p, i) => ({ name: p.name, d: ISLAND_IDX.has(i) ? 0 : provinces[i].n - area[i] }))
          .filter((x) => x.d !== 0);
        dbg(`  BFS 退出: claimed=${claimedMain}/${totalTarget} 残余缺口=[${deficits.map((x) => `${x.name}${x.d}`).join(' ')}]`);
      }
    }
    // 2b') 链式转移：缺额省与超额省不相邻时，沿省邻接图 BFS 最短路逐段搬运——
    //     每段 donor 让「邻 recv、让出后仍连通」且距自己种子最远的外缘格
    //     （领地向种子收缩不漂移），中段净 0；加权 Voronoi 区域残差小，
    //     链长通常 1-3 段，变形可控。
    const chainTransfer = () => {
      const adj = provinces.map(() => new Set());
      for (const [kk, i] of owner) {
        const [r, c] = parseKey(kk);
        for (const [nr, nc] of neighborsOf(r, c)) {
          const j = owner.get(key(nr, nc));
          if (j !== undefined && j !== i && !ISLAND_IDX.has(j)) {
            adj[i].add(j);
            adj[j].add(i);
          }
        }
      }
      const segPick = (donor, recv) => {
        const recvKeys = new Set(cellLists[recv].map((cl) => key(cl.r, cl.c)));
        const donorKeys = new Set(cellLists[donor].map((cl) => key(cl.r, cl.c)));
        // 邻接感知基准：当前全图缺失对数（链转移同样不许肆意破坏共边）；
        // 点名对缺失重罚（×400）——链式搬运跨区长距离，点名对保护贯穿
        // （曾加过 audit 感知：搬运评分被 audit 扣分干扰后缺格补不上，
        // 覆盖崩到 77%，已回滚——搬运通道的首要任务是面积守恒）
        const { pairs: basePairs } = renderAdjacency(cellLists);
        let baseMiss = 0;
        let baseReq = 0;
        for (const [i2, j2] of realPairs) {
          if (!basePairs.has(pairKey(i2, j2))) {
            baseMiss += 1;
            if (requiredSet.has(pairKey(i2, j2))) baseReq += 1;
          }
        }
        let pick = null;
        let pickScore = -Infinity;
        for (const cl of cellLists[donor]) {
          const kk = key(cl.r, cl.c);
          if (!neighborsOf(cl.r, cl.c).some(([nr, nc]) => recvKeys.has(key(nr, nc)))) continue;
          if (!connectedWithout(donorKeys, kk)) continue;
          // 邻接感知：模拟转移 kk（donor→recv）后的全图缺失——破坏既有共边
          // 多的候选被淘汰；tie-break 用领地紧凑（离 donor 种子远、离 recv 种子近）
          // 与种子格软保护（扣罚 1000）
          const tmpOwner = new Map(owner);
          tmpOwner.set(kk, recv);
          const simPairs = new Set();
          for (const [k2, i2] of tmpOwner) {
            const [r2, c2] = parseKey(k2);
            for (const [nr2, nc2] of neighborsOf(r2, c2)) {
              const j2 = tmpOwner.get(key(nr2, nc2));
              if (j2 !== undefined && j2 !== i2) simPairs.add(pairKey(i2, j2));
            }
          }
          let simMiss = 0;
          let simReq = 0;
          for (const [i2, j2] of realPairs) {
            if (!simPairs.has(pairKey(i2, j2))) {
              simMiss += 1;
              if (requiredSet.has(pairKey(i2, j2))) simReq += 1;
            }
          }
          const dOwn = axialDistance(offsetToAxial(cl.r, cl.c), seedAxials[donor]);
          const dRecv = axialDistance(offsetToAxial(cl.r, cl.c), seedAxials[recv]);
          const score = (simMiss - baseMiss) * 100 + (simReq - baseReq) * 400 + (dOwn - dRecv)
            - (seedKeySet.has(kk) ? 1000 : 0);
          if (!pick || score > pickScore) { pickScore = score; pick = cl; }
        }
        return pick;
      };
      const findChain = (src) => {
        if (deficitOf(src) < 0) return [src];
        const prev = new Map([[src, null]]);
        const queue = [src];
        while (queue.length) {
          const cur = queue.shift();
          for (const nb of adj[cur]) {
            if (prev.has(nb)) continue;
            if (!segPick(nb, cur)) continue;
            prev.set(nb, cur);
            if (deficitOf(nb) < 0) {
              const chain = [];
              for (let node = nb; node !== null; node = prev.get(node)) chain.push(node);
              chain.reverse();
              return chain;
            }
            queue.push(nb);
          }
        }
        return null;
      };
      for (let i = 0; i < provinces.length; i += 1) {
        if (deficitOf(i) <= 0) continue;
        const chain = findChain(i);
        if (!chain) continue;
        for (let s = chain.length - 1; s > 0; s -= 1) {
          const cl = segPick(chain[s], chain[s - 1]);
          if (!cl) break;
          owner.set(key(cl.r, cl.c), chain[s - 1]);
          cellLists[chain[s]] = cellLists[chain[s]].filter((c2) => !(c2.r === cl.r && c2.c === cl.c));
          cellLists[chain[s - 1]].push({ r: cl.r, c: cl.c });
          area[chain[s]] -= 1;
          area[chain[s - 1]] += 1;
        }
        return true;
      }
      return false;
    };
    // 2b) 区域配额重分配：区域格数 area[i] 与配额 n 的残差通过「边界格转移」
    //     精确消除——缺额省 need 从「邻其领地、属超额省、让出后仍连通」的格
    //     转移 1 格（选对 need 近、对超额省远的格，领地保持紧凑）；不相邻时
    //     由 2b') 链式转移接手；0 格省跳过邻接要求。总账守恒：缺额总量 = 超额总量。
    const deficitOf = (i) => (ISLAND_IDX.has(i) ? 0 : provinces[i].n - area[i]);
    if (dbg) {
      const probe = cellLists.map((list) => list.map((cl) => ({ ...cl })));
      const { pairs: pv } = renderAdjacency(probe);
      let mv = 0;
      for (const [i, j] of realPairs) if (!pv.has(pairKey(i, j))) mv += 1;
      dbg(`  Voronoi 直接领地缺失=${mv}/${realPairs.length}（重分配前基准）`);
    }
    for (let guard = 0; guard < 600; guard += 1) {
      const need = provinces.findIndex((_, i) => deficitOf(i) > 0);
      if (need < 0) break;
      const needKeys = new Set(cellLists[need].map((cl) => key(cl.r, cl.c)));
      // 邻接感知基准：当前全图缺失对数（模拟转移后缺失减少的候选优先）；
      // 点名对缺失单独计并重罚（×400）——2b/链式搬运是把退火 req=0 破坏
      // 成 req=6 的元凶，点名对保护必须贯穿所有搬格路径
      const { pairs: curPairs } = renderAdjacency(cellLists);
      let curMiss = 0;
      let curReq = 0;
      for (const [i, j] of realPairs) {
        if (!curPairs.has(pairKey(i, j))) {
          curMiss += 1;
          if (requiredSet.has(pairKey(i, j))) curReq += 1;
        }
      }
      let pick = null;
      // 两级扫描：先只从超额省拿（领地紧凑）；无解时扩散式再分配——从任意
      // ≥2 格省拿（被拿省变缺格由后续循环继续补，总账守恒；等效链式传导
      // 但更鲁棒，不要求链上每段预先验证连通）
      for (const onlySurplus of [true, false]) {
        for (let X = 0; X < provinces.length; X += 1) {
          if (ISLAND_IDX.has(X)) continue;
          if (onlySurplus ? deficitOf(X) >= 0 : cellLists[X].length < 2) continue;
        const XKeys = new Set(cellLists[X].map((cl) => key(cl.r, cl.c)));
        for (const cl of cellLists[X]) {
          const kk = key(cl.r, cl.c);
          if (needKeys.size > 0 && !neighborsOf(cl.r, cl.c).some(([nr, nc]) => needKeys.has(key(nr, nc)))) continue;
          if (!connectedWithout(XKeys, kk)) continue;
          // 邻接感知：模拟转移 kk（X→need）后的全图缺失——避免转移切断既有共边
          const tmpOwner = new Map(owner);
          tmpOwner.set(kk, need);
          const simPairs = new Set();
          for (const [k2, i2] of tmpOwner) {
            const [r2, c2] = parseKey(k2);
            for (const [nr2, nc2] of neighborsOf(r2, c2)) {
              const j2 = tmpOwner.get(key(nr2, nc2));
              if (j2 !== undefined && j2 !== i2) simPairs.add(pairKey(i2, j2));
            }
          }
          let simMiss = 0;
          let simReq = 0;
          for (const [i2, j2] of realPairs) {
            if (!simPairs.has(pairKey(i2, j2))) {
              simMiss += 1;
              if (requiredSet.has(pairKey(i2, j2))) simReq += 1;
            }
          }
          const dNeed = axialDistance(offsetToAxial(cl.r, cl.c), seedAxials[need]);
          const dX = axialDistance(offsetToAxial(cl.r, cl.c), seedAxials[X]);
          // 评分：邻接改善主导（每减 1 缺失 +100、每减 1 点名缺失 +400）+
          // 领地紧凑（dX-dNeed）- 种子格软惩罚 1000；缺格必须补，第一级
          // 恶化时选最小恶化
          const gainScore = (curMiss - simMiss) * 100 + (curReq - simReq) * 400 + (dX - dNeed)
            - (seedKeySet.has(kk) ? 1000 : 0);
          // 第一级（超额省）：无单调约束——转移减少总缺格数，邻接恶化时选最小恶化；
          // 第二级（扩散式）：单调收敛——只接受净改善，防 A拿B/B拿A 往复震荡，
          // 远程搬格（跨省传导）交给 chainTransfer 链式机制
          if (!onlySurplus && gainScore <= 0) continue;
          if (!pick || gainScore > pick.gainScore) pick = { X, cl, kk, gainScore };
        }
        }
        if (pick) break;
      }
      if (!pick) {
        if (!chainTransfer()) {
          if (dbg) {
            dbg(`区域重分配失败：${provinces[need].name} 缺 ${deficitOf(need)} 格且无可转移邻格`);
            const sym = (o) => (o === undefined ? '.' : o < 10 ? String(o) : String.fromCharCode(87 + o - 10));
            provinces.forEach((p, j) => dbg(`  领地图例 ${sym(j)}=${p.name}(n=${p.n},实际=${cellLists[j].length})`));
            for (let r = 0; r < proj.rowsT; r += 1) {
              let line = isShiftedRow(r) ? ' ' : '';
              for (let c = 0; c < proj.colsT; c += 1) line += sym(owner.get(key(r, c)));
              dbg(`  行${r < 10 ? ' ' : ''}${r}|${line}|`);
            }
          }
          return null;
        }
        continue;
      }
      owner.set(pick.kk, need);
      cellLists[pick.X] = cellLists[pick.X].filter((cl2) => !(cl2.r === pick.cl.r && cl2.c === pick.cl.c));
      cellLists[need].push({ r: pick.cl.r, c: pick.cl.c });
      area[pick.X] -= 1;
      area[need] += 1;
    }
    // 2b 兜底：评分转移卡住（候选全恶化被第二级拒 + 链式无解/震荡耗尽 guard）
    // 时仍有残差——放弃评分强制逐格转移（只保转移双方连通），每省格数精确
    // 命中是硬约束，残差=分配直接失败；总账守恒（缺额总量=超额总量）保证收敛
    for (let guard2 = 0; guard2 < 200; guard2 += 1) {
      const need2 = provinces.findIndex((_, i) => deficitOf(i) > 0);
      if (need2 < 0) break;
      const needKeys2 = new Set(cellLists[need2].map((cl) => key(cl.r, cl.c)));
      let moved = false;
      for (let X2 = 0; X2 < provinces.length && !moved; X2 += 1) {
        if (ISLAND_IDX.has(X2) || deficitOf(X2) >= 0 || cellLists[X2].length < 2) continue;
        const XKeys2 = new Set(cellLists[X2].map((cl) => key(cl.r, cl.c)));
        for (const cl of cellLists[X2]) {
          const kk2 = key(cl.r, cl.c);
          if (needKeys2.size > 0 && !neighborsOf(cl.r, cl.c).some(([nr, nc]) => needKeys2.has(key(nr, nc)))) continue;
          if (!connectedWithout(XKeys2, kk2)) continue;
          owner.set(kk2, need2);
          cellLists[X2] = cellLists[X2].filter((c2) => !(c2.r === cl.r && c2.c === cl.c));
          cellLists[need2].push({ r: cl.r, c: cl.c });
          area[X2] -= 1;
          area[need2] += 1;
          moved = true;
          break;
        }
      }
      if (!moved) {
        if (dbg) dbg(`收敛兜底失败：${provinces[need2].name} 缺 ${deficitOf(need2)} 格且无可强制转移邻格`);
        return null;
      }
    }
    // 2c) 港澳保底：港澳加权区域可能为 0 格（seed 在广东边缘被广东区域覆盖），
    //     强制从广东区让「距港澳种子最近」的格给港澳；广东缺额由 2b 循环补回。
    if (dbg) {
      const probe = cellLists.map((list) => list.map((cl) => ({ ...cl })));
      const { pairs: pv } = renderAdjacency(probe);
      let mv = 0;
      for (const [i, j] of realPairs) if (!pv.has(pairKey(i, j))) mv += 1;
      dbg(`  重分配后缺失=${mv}/${realPairs.length}`);
    }
    for (const i of [iHK, iMO]) {
      if (cellLists[i].length > 0) {
        const touch = cellLists[i].some((cl) =>
          neighborsOf(cl.r, cl.c).some(([nr, nc]) => owner.get(key(nr, nc)) === iGD));
        if (touch) continue;
        // 有格但不贴广东（港澳 seed 格被非粤邻省包围的退化态）：整块退回广东
        // 走保底重选，避免校验阶段「港澳未与广东共边」直接失败
        for (const cl of cellLists[i]) {
          owner.set(key(cl.r, cl.c), iGD);
          cellLists[iGD].push({ r: cl.r, c: cl.c });
        }
        area[iGD] += cellLists[i].length;
        cellLists[i] = [];
        area[i] = 0;
      }
      let pick = null;
      let pickLoose = null;
      for (const cl of cellLists[iGD]) {
        const d = axialDistance(offsetToAxial(cl.r, cl.c), seedAxials[i]);
        // 贴广东剩余格优先：转出后港澳格与广东剩余领地相邻 = 粤-港/粤-澳共边
        // （退回的不贴格其邻居仍全为非粤省，rest=false 自动排除，不会选回）
        const rest = cellLists[iGD].some((cl2) => !(cl2.r === cl.r && cl2.c === cl.c)
          && neighborsOf(cl2.r, cl2.c).some(([nr, nc]) => nr === cl.r && nc === cl.c));
        if (rest && (!pick || d < pick.d)) pick = { cl, d };
        if (!pickLoose || d < pickLoose.d) pickLoose = { cl, d };
      }
      const chosen = pick || pickLoose;
      if (!chosen) {
        if (dbg) dbg('港澳保底失败：广东区无格');
        return null;
      }
      const kk = key(chosen.cl.r, chosen.cl.c);
      owner.set(kk, i);
      cellLists[iGD] = cellLists[iGD].filter((cl2) => !(cl2.r === chosen.cl.r && cl2.c === chosen.cl.c));
      cellLists[i].push({ r: chosen.cl.r, c: chosen.cl.c });
      area[iGD] -= 1;
      area[i] += 1;
    }
    // 4) 校验：每省格数精确命中、簇连通、掩膜每格被认领、港澳贴广东
    //    （港澳保底/区域分区后紧邻广东，粤-港/粤-澳共边由校验把关）
    {
      const shortfalls = [];
      for (let i = 0; i < provinces.length; i += 1) {
        if (cellLists[i].length !== provinces[i].n) {
          shortfalls.push(`${provinces[i].name}${cellLists[i].length - provinces[i].n}`);
        }
      }
      if (shortfalls.length) {
        if (dbg) {
          dbg(`分配不足：缺[${shortfalls.join(' ')}]`);
          const sym = (o) => (o === undefined ? '.' : o < 10 ? String(o) : String.fromCharCode(87 + o - 10));
          provinces.forEach((p, j) => dbg(`  领地图例 ${sym(j)}=${p.name}(n=${p.n},实际=${cellLists[j].length})`));
          for (let r = 0; r < proj.rowsT; r += 1) {
            let line = isShiftedRow(r) ? ' ' : '';
            for (let c = 0; c < proj.colsT; c += 1) line += sym(owner.get(key(r, c)));
            dbg(`  行${r < 10 ? ' ' : ''}${r}|${line}|`);
          }
        }
        return null;
      }
    }
    for (let i = 0; i < provinces.length; i += 1) {
      if (!connectedSet(new Set(cellLists[i].map((cl) => key(cl.r, cl.c))))) {
        if (dbg) dbg(`领地不连通：${provinces[i].name}`);
        return null;
      }
    }
    if (owner.size !== main.size + islandTotal) {
      if (dbg) dbg(`掩膜认领不完整：owner=${owner.size}/${main.size + islandTotal}`);
      return null;
    }
    for (const i of [iHK, iMO]) {
      const touch = cellLists[i].some((cl) =>
        neighborsOf(cl.r, cl.c).some(([nr, nc]) => owner.get(key(nr, nc)) === iGD));
      if (!touch) {
        if (dbg) dbg(`港澳 ${provinces[i].name} 未与广东共边`);
        return null;
      }
    }
    return { cellLists, occupied: owner, seeds, seedAxials };
  }

  // ---------- 渲染口径邻接 + 邻接保真交换修正 ----------
  function renderAdjacency(cellLists) {
    const owner = new Map();
    cellLists.forEach((list, i) => list.forEach((cl) => owner.set(key(cl.r, cl.c), i)));
    const pairs = new Set();
    for (const [kk, i] of owner) {
      const [r, c] = parseKey(kk);
      for (const [nr, nc] of neighborsOf(r, c)) {
        const j = owner.get(key(nr, nc));
        if (j !== undefined && j !== i) pairs.add(pairKey(i, j));
      }
    }
    return { owner, pairs };
  }

  /** 邻接优化器（通用边界格交换）：每轮枚举所有省间相邻边界格对 (a∈X, b∈Y)，
   *  模拟交换并用综合评分（reqMissing×1000 + missing×10）挑最优，只要严格下降
   *  就执行——不再局限于「拉拢型」定向交换，能同时改善多个缺失对。
   *  不破坏格数/簇连通/岛屿离岸（岛格不参与交换，大陆格位不变故离岸距离不变）；
   *  单格省（n=1）不让格；种子格软保护（扰动计 cost，同分时优先无扰动交换）。 */
  function optimizeAdjacency(cellLists, protectedKeys, proj) {
    const swaps = [];
    let lastSwap = null;   // 上一次交换（防撤销震荡）
    let noImprove = 0;     // 连续 plateau 轮数
    const scoreOf = (lists) => {
      const { pairs } = renderAdjacency(lists);
      let miss = 0;
      let req = 0;
      for (const [i, j] of realPairs) {
        if (!pairs.has(pairKey(i, j))) {
          miss += 1;
          if (requiredSet.has(pairKey(i, j))) req += 1;
        }
      }
      let auditFails = 0;
      let auditCost = 0;
      if (proj) {
        for (const row of auditPositions(proj, lists)) {
          if (!row.pass) {
            auditFails += 1;
            auditCost += row.deg - row.limit; // 超标角度和：连续量，给交换方向感
          }
        }
      }
      return { miss, req, auditFails, auditCost };
    };
    for (let iter = 0; iter < MAX_SWAPS; iter += 1) {
      const cur = scoreOf(cellLists);
      if (cur.req === 0 && cur.auditFails === 0
        && cur.miss <= Math.ceil(realPairs.length * (1 - REQUIRED_COVERAGE_TARGET))) break;
      // 定向 audit 修复模式判定（先于 allowRise）：req 已清零但 audit 还有
      // FAIL 时切专用评分——通用评分的 miss 项会淹没 audit 微调（修 7°
      // 才 840 分 vs miss+5 扣 100；实测交换修正全在 dScore=0 的 plateau
      // 空转收敛，audit FAIL 纹丝不动）——audit 主导（Fails ×10000 +
      // Cost ×500），miss 只 ×5，允许适度 miss 恶化换取 audit 归零；
      // req 仍保 ×3000 防恶化回退
      const auditMode = cur.req === 0 && cur.auditFails > 0;
      // 退火式放宽：修复 req 对常需「先恶化后恢复」的两步协同交换，单步
      // 严格不上升会死锁在中间态——早期允许暂时上升（每轮线性收紧），
      // 防震荡靠 lastSwap 禁撤销 + noImprove 计数停机；auditMode 上升容忍
      // 不衰减（修 audit 常需 miss 微恶化的非单调多步路径跳出局部极小）
      const allowRise = auditMode ? 25 : Math.max(0, 30 - iter * 0.6);
      const wMiss = auditMode ? 5 : 20;
      const wFail = auditMode ? 10000 : 3000;
      const wCost = auditMode ? 500 : 120;
      const curScore = cur.req * 3000 + cur.miss * wMiss
        + cur.auditFails * wFail + cur.auditCost * wCost;
      // 枚举交换对：轴向距离 ≤2 的跨省格对（原「边界格对」修不了隔 2 格
      // 的缺失对；双方均 ≥2 格大陆省）
      const owner = new Map();
      cellLists.forEach((list, i) => list.forEach((cl) => owner.set(key(cl.r, cl.c), i)));
      const cellsAll = [];
      cellLists.forEach((list, i) => {
        if (ISLAND_IDX.has(i) || list.length < 2) return;
        for (const cl of list) cellsAll.push({ r: cl.r, c: cl.c, X: i });
      });
      const borders = [];
      for (let p = 0; p < cellsAll.length; p += 1) {
        for (let q = p + 1; q < cellsAll.length; q += 1) {
          const X = cellsAll[p].X;
          const Y = cellsAll[q].X;
          if (X === Y) continue;
          const d2 = axialDistance(
            offsetToAxial(cellsAll[p].r, cellsAll[p].c),
            offsetToAxial(cellsAll[q].r, cellsAll[q].c)
          );
          if (d2 > 2) continue;
          borders.push({ a: { r: cellsAll[p].r, c: cellsAll[p].c }, X, b: { r: cellsAll[q].r, c: cellsAll[q].c }, Y });
        }
      }
      let bestSwap = null;
      for (const bd of borders) {
        const { a, b, X, Y } = bd;
        if (a.r === b.r && a.c === b.c) continue;
        // 禁止撤销上一次交换（防 plateau 震荡）
        if (lastSwap && X === lastSwap.Y && Y === lastSwap.X
          && key(a.r, a.c) === lastSwap.aKey && key(b.r, b.c) === lastSwap.bKey) continue;
        const setX = new Set(cellLists[X].map((cl) => key(cl.r, cl.c)));
        const setY = new Set(cellLists[Y].map((cl) => key(cl.r, cl.c)));
        setX.delete(key(a.r, a.c));
        setX.add(key(b.r, b.c));
        setY.delete(key(b.r, b.c));
        setY.add(key(a.r, a.c));
        if (!connectedSet(setX) || !connectedSet(setY)) continue;
        // 模拟交换 → 全量缺失统计
        const tmpOwner = new Map(owner);
        tmpOwner.set(key(a.r, a.c), Y);
        tmpOwner.set(key(b.r, b.c), X);
        const simPairs = new Set();
        for (const [kk, i] of tmpOwner) {
          const [r, c] = parseKey(kk);
          for (const [nr, nc] of neighborsOf(r, c)) {
            const j = tmpOwner.get(key(nr, nc));
            if (j !== undefined && j !== i) simPairs.add(pairKey(i, j));
          }
        }
        let miss = 0;
        let req = 0;
        for (const [i, j] of realPairs) {
          if (!simPairs.has(pairKey(i, j))) {
            miss += 1;
            if (requiredSet.has(pairKey(i, j))) req += 1;
          }
        }
        // 模拟交换后的领地列表（只拷贝受影响两省，其余引用原表）——
        // audit 与缺失同口径评估
        const tmpLists = cellLists.slice();
        tmpLists[X] = [...cellLists[X].filter((cl) => !(cl.r === a.r && cl.c === a.c)), { r: b.r, c: b.c }];
        tmpLists[Y] = [...cellLists[Y].filter((cl) => !(cl.r === b.r && cl.c === b.c)), { r: a.r, c: a.c }];
        const simA = scoreOf(tmpLists);
        const simScore = req * 3000 + miss * wMiss + simA.auditFails * wFail + simA.auditCost * wCost;
        if (simScore > curScore + allowRise) continue; // 允许暂时上升（退火），下降或平分优先
        const seedPen = (protectedKeys.has(key(a.r, a.c)) ? 50 : 0)
          + (protectedKeys.has(key(b.r, b.c)) ? 50 : 0);
        const cost = axialDistance(offsetToAxial(a.r, a.c), offsetToAxial(b.r, b.c)) + seedPen;
        if (bestSwap && (simScore > bestSwap.simScore
          || (simScore === bestSwap.simScore && cost >= bestSwap.cost))) continue;
        bestSwap = {
          a: { ...a }, b: { ...b }, X, Y, simScore, cost,
          dReq: req - cur.req,
          dMiss: miss - cur.miss,
          dAuditFails: simA.auditFails - cur.auditFails,
          dAuditCost: Number((simA.auditCost - cur.auditCost).toFixed(1))
        };
      }
      if (!bestSwap) break; // 无候选 → 收敛
      // 执行交换
      const { a, b, X, Y } = bestSwap;
      cellLists[X] = cellLists[X].filter((cl) => !(cl.r === a.r && cl.c === a.c));
      cellLists[X].push({ r: b.r, c: b.c });
      cellLists[Y] = cellLists[Y].filter((cl) => !(cl.r === b.r && cl.c === b.c));
      cellLists[Y].push({ r: a.r, c: a.c });
      lastSwap = { aKey: key(a.r, a.c), bKey: key(b.r, b.c), X, Y };
      if (bestSwap.simScore < curScore) noImprove = 0;
      else if ((noImprove += 1) >= 120) break; // 连续 120 轮 plateau 无改善 → 停（拉长给 auditMode 非单调路径机会）
      swaps.push({
        target: `${provinces[X].name}-${provinces[Y].name}`,
        gave: `${provinces[X].name} 格(${a.r + 1},${a.c + 1}) ↔ ${provinces[Y].name} 格(${b.r + 1},${b.c + 1})`,
        dScore: bestSwap.simScore - curScore,
        dReq: bestSwap.dReq,
        dMiss: bestSwap.dMiss,
        dAuditFails: bestSwap.dAuditFails,
        dAuditCost: bestSwap.dAuditCost
      });
    }
    return swaps;
  }

  // ---------- 位置审计（连续格坐标口径，与 lattice 拉伸一致） ----------
  function auditPositions(proj, cellLists) {
    const xnOf = (lon) => ((lon - lonMin) * cosMid * (proj.colsT - 1)) / lonExtent;
    const ynOf = (lat) => ((latMax - lat) * (proj.rowsT - 1)) / latExtent;
    const geoXY = provinces.map((p) => ({ x: xnOf(p.centroidLon), y: ynOf(p.centroidLat) }));
    const tileXYRaw = provinces.map((p, i) => {
      // 0 格省（2b/链式转移的临时态）跳过防除零；临时态不参与审计（deg=0 放行）
      if (!cellLists[i] || !cellLists[i].length) return null;
      let sx = 0;
      let sy = 0;
      for (const cl of cellLists[i]) {
        const cc = cellCenter(cl.r, cl.c);
        sx += cc.x;
        sy += cc.y;
      }
      return { x: sx / cellLists[i].length, y: sy / cellLists[i].length / 1.5 };
    });
    // 0 格省同时从全国中心均值中剔除（geo/tile 同口径）
    const validXY = provinces.map((_, i) => ({ geo: geoXY[i], tile: tileXYRaw[i] })).filter((x) => x.tile);
    const meanOf = (arr) => ({
      x: arr.reduce((acc, p) => acc + p.x, 0) / arr.length,
      y: arr.reduce((acc, p) => acc + p.y, 0) / arr.length
    });
    const geoC = meanOf(validXY.map((x) => x.geo));
    const tileC = meanOf(validXY.map((x) => x.tile));
    const angleDeg = (p, c) => (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI;
    const wrapDeg = (deg) => {
      const d = Math.abs(deg) % 360;
      return d > 180 ? 360 - d : d;
    };
    return provinces.map((p, i) => {
      const t = tileXYRaw[i];
      const rawDeg = t ? angleDeg(geoXY[i], geoC) - angleDeg(t, tileC) : 0;
      const deg = t ? wrapDeg(rawDeg) : 0;
      const strict = AUDIT_STRICT_ADCODES.has(p.adcode);
      const limit = strict ? AUDIT_STRICT_MAX_DEG : AUDIT_MAX_DEG;
      return {
        adcode: p.adcode,
        name: p.name,
        strict,
        limit,
        deg: Number(deg.toFixed(1)),
        raw: Number(rawDeg.toFixed(1)),
        pass: deg <= limit
      };
    });
  }

  // ---------- 配色区分度（渲染共边省对 HSV 距离 ≥0.15） ----------
  let provinceColors = null;
  try {
    const paletteMod = await import('../src/utils/portalRegionPalette.js');
    if (paletteMod && paletteMod.PROVINCE_COLORS && typeof paletteMod.PROVINCE_COLORS === 'object') {
      provinceColors = paletteMod.PROVINCE_COLORS;
    }
  } catch {
    // 优雅跳过：色盘文件缺失或不可解析时不阻塞布局自检
  }
  function colorCheck(cellLists, pairs) {
    if (!provinceColors) return { skipped: true };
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
      const dh = Math.min(dhRaw, 360 - dhRaw);
      return Math.hypot(dh / 360, a.s - b.s, a.v - b.v);
    };
    let paletteFails = [];
    let worst = null;
    let checked = 0;
    for (const pk of pairs) {
      const [i, j] = pk.split('-').map(Number);
      const colorA = provinceColors[provinces[i].adcode];
      const colorB = provinceColors[provinces[j].adcode];
      if (!colorA || !colorB) {
        paletteFails.push(`配色区分度：${provinces[i].name} 或 ${provinces[j].name} 在 PROVINCE_COLORS 缺色`);
        continue;
      }
      const d = hsvDistance(hexToHsv(colorA), hexToHsv(colorB));
      checked += 1;
      if (!worst || d < worst.d) worst = { pair: `${provinces[i].name}-${provinces[j].name}`, d };
      if (d < 0.15) {
        paletteFails.push(`配色区分度：${provinces[i].name}-${provinces[j].name}（${colorA} vs ${colorB}）HSV 距离 ${d.toFixed(3)} < 0.15`);
      }
    }
    return { skipped: false, checked, worst, fails: paletteFails };
  }

  // ---------- lattice 组循环：栅格化 → 掩膜 → 分配 → 交换修正 → 审计 → 评分 ----------
  const targetMain = TARGET_TOTAL;
  const results = [];
  let rasterized = 0;
  for (let colsT = COLS_RANGE[0]; colsT <= COLS_RANGE[1]; colsT += 1) {
    for (let rowsT = ROWS_RANGE[0]; rowsT <= ROWS_RANGE[1]; rowsT += 1) {
      const proj = makeProjector(colsT, rowsT);
      let hitMainCount = 0;
      // 粗筛：栅格化主体格数（未填洞/未修剪）与 88 差距过大的组跳过
      const hit = rasterize(proj);
      rasterized += 1;
      for (const [kk, i] of hit) {
        if (!ISLAND_IDX.has(i)) hitMainCount += 1;
      }
      if (Math.abs(hitMainCount - targetMain) > MASK_SLACK) {
        if (process.env.TILEGRAM_DEBUG) process.stderr.write(`  组 ${colsT}x${rowsT} 粗筛跳过 hitMain=${hitMainCount}\n`);
        continue;
      }
      let mask;
      try {
        mask = buildMask(proj, targetMain, (msg) => {
          if (process.env.TILEGRAM_DEBUG) process.stderr.write(`  组 ${colsT}x${rowsT} 掩膜：${msg}\n`);
        });
      } catch (err) {
        if (process.env.TILEGRAM_DEBUG) process.stderr.write(`  组 ${colsT}x${rowsT} 掩膜失败：${err.message}\n`);
        continue;
      }
      if (!mask) continue;
      // 组内多次独立尝试：attemptAssign 每次调用都独立跑种子退火（globalStats
      // 为其函数内局部变量），波前生长与交换路径也随退火解不同而不同——
      // 保留组内 score 最优者，完美解早停省算力
      let groupBest = null;
      for (let attempt = 0; attempt < ATTEMPTS_PER_LATTICE; attempt += 1) {
        let assignRes;
        try {
          assignRes = attemptAssign(mask, (msg) => {
            if (process.env.TILEGRAM_DEBUG) process.stderr.write(`  组 ${colsT}x${rowsT} 分配#${attempt + 1}：${msg}\n`);
          });
        } catch (err) {
          if (process.env.TILEGRAM_DEBUG) process.stderr.write(`  组 ${colsT}x${rowsT} 分配失败：${err.message}\n`);
          continue;
        }
        if (!assignRes) continue;
        // 种子格保护集：交换修正不得转移各省质心投影锚点格
        const protectedSeeds = new Set();
        for (let i = 0; i < provinces.length; i += 1) {
          if (!ISLAND_IDX.has(i)) protectedSeeds.add(key(assignRes.seeds[i].r, assignRes.seeds[i].c));
        }
        const swaps = optimizeAdjacency(assignRes.cellLists, protectedSeeds, proj);
        if (process.env.TILEGRAM_DEBUG && swaps.length) {
          const last = swaps[swaps.length - 1];
          process.stderr.write(`  组 ${colsT}x${rowsT} 交换修正 ${swaps.length} 次（末次 ${last.target} dScore=${last.dScore} dReq=${last.dReq} dMiss=${last.dMiss} dAuditFails=${last.dAuditFails} dAuditCost=${last.dAuditCost}）\n`);
        }
        const audits = auditPositions(proj, assignRes.cellLists);
        const auditFails = audits.filter((row) => !row.pass).length;
        const auditCostSum = audits.reduce((acc, row) => acc + (row.pass ? 0 : row.deg - row.limit), 0);
        const { pairs } = renderAdjacency(assignRes.cellLists);
        const missingPairs = realPairs.filter(([i, j]) => !pairs.has(pairKey(i, j)));
        const reqMissingPairs = missingPairs.filter(([i, j]) => requiredSet.has(pairKey(i, j)));
        const missingRatio = missingPairs.length / Math.max(1, realPairs.length);
        const color = colorCheck(assignRes.cellLists, pairs);
        const colorFails = color.skipped ? 0 : color.fails.length;
        // 质量分：全部格到本省种子格距离平方和 + 掩膜贴合（平均轮廓距离）
        let quality = 0;
        let boundarySum = 0;
        let boundaryN = 0;
        for (let i = 0; i < provinces.length; i += 1) {
          const cent = offsetToAxial(assignRes.seeds[i].r, assignRes.seeds[i].c);
          for (const cl of assignRes.cellLists[i]) {
            quality += axialDistance(offsetToAxial(cl.r, cl.c), cent) ** 2;
          }
        }
        for (let i = 0; i < provinces.length; i += 1) {
          for (const cl of assignRes.cellLists[i]) {
            const [lon, lat] = proj.lonLatOf(cl.r, cl.c);
            boundarySum += contourDist(lon, lat);
            boundaryN += 1;
          }
        }
        const avgBoundary = boundaryN ? boundarySum / boundaryN : Infinity;
        // 评分权重对齐验收硬门槛：audit 全 PASS 是最稀缺状态（频率约 1/50
        // 尝试，余者总有一个省领地被随机性推歪），×15000 锁定 audit=0 起点
        // （audit=1 且 req=0 的解被压制）——req 缺失可由交换修正定向修复且
        // 修复率高，而 audit 小偏差的修复靠交换全凭运气；覆盖/缺失/配色低
        // 权重微调。覆盖 ≥80% 是任务「目标」（软门槛）；req 与 audit 都
        // 是硬门槛——overMissing 阈值 75%，避免覆盖权重压过 audit
        const overMissing = Math.max(0, missingPairs.length - Math.ceil(realPairs.length * 0.25));
        const score = reqMissingPairs.length * 5000
          + auditFails * 15000 + auditCostSum * 20
          + overMissing * 2000
          + missingPairs.length * 20
          + colorFails * 50
          + avgBoundary * 10
          + quality * 0.001;
        if (process.env.TILEGRAM_DEBUG) {
          process.stderr.write(`  组 ${colsT}x${rowsT} 尝试${attempt + 1} score=${score.toFixed(1)}`
            + ` required缺失=${reqMissingPairs.length} 覆盖=${((1 - missingRatio) * 100).toFixed(0)}%`
            + ` 审计瑕疵=${auditFails} 配色瑕疵=${colorFails} 贴合=${avgBoundary.toFixed(3)}\n`);
        }
        if (!groupBest || score < groupBest.score) {
          groupBest = {
            colsT,
            rowsT,
            proj,
            mask,
            cellLists: assignRes.cellLists,
            swaps,
            audits,
            auditFails,
            pairs,
            missingPairs,
            reqMissingPairs,
            missingRatio,
            color,
            avgBoundary,
            score
          };
        }
        // 完美解早停：点名块全达标 + 审计全 PASS + 覆盖≥目标 → 硬门槛全过
        if (reqMissingPairs.length === 0 && auditFails === 0
          && missingPairs.length <= Math.ceil(realPairs.length * (1 - REQUIRED_COVERAGE_TARGET))) break;
      }
      if (groupBest) results.push(groupBest);
    }
  }
  if (!results.length) {
    throw new Error(`排布失败：${rasterized} 组 lattice 中无可用掩膜/分配（可放宽 COLS/ROWS_RANGE 或 MASK_SLACK）`);
  }
  results.sort((a, b) => a.score - b.score);
  const best = results[0];

  if (process.env.TILEGRAM_DEBUG) {
    const sym = (o) => (o < 10 ? String(o) : String.fromCharCode(87 + o - 10));
    process.stderr.write(`# best 组 ${best.colsT}x${best.rowsT} 领地图:\n`);
    provinces.forEach((p, j) => process.stderr.write(`#   ${sym(j)}=${p.name}(n=${p.n})\n`));
    for (let r = 0; r < best.proj.rowsT; r += 1) {
      let line = isShiftedRow(r) ? ' ' : '';
      for (let c = 0; c < best.proj.colsT; c += 1) {
        const kk = key(r, c);
        const i = best.cellLists.findIndex((list) => list.some((cl) => cl.r === r && cl.c === c));
        line += i >= 0 ? sym(i) : (best.mask.main.has(kk) ? '?' : ' ');
      }
      process.stderr.write(`# 行${r < 10 ? ' ' : ''}${r}|${line}|\n`);
    }
  }

  const { proj, mask, cellLists } = best;
  for (let i = 0; i < provinces.length; i += 1) provinces[i].cells = cellLists[i];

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
    prov.cells.sort((a, b) => (a.r - b.r) || (a.c - b.c));
    prov.labelCell = { ...prov.labelCell };
  }

  // ---------- 自检 ----------
  const { owner: finalOwner, pairs: finalPairs } = renderAdjacency(cellLists);
  // 1) 每省格数精确命中映射
  for (const prov of provinces) {
    if (!prov.cells || prov.cells.length !== prov.n) {
      failures.push(`${prov.adcode} 格数 ${prov.cells ? prov.cells.length : 0} ≠ 应得 ${prov.n}`);
    }
  }
  // 2) 无重叠
  const allKeys = provinces.flatMap((p) => p.cells.map((cl) => key(cl.r, cl.c)));
  if (new Set(allKeys).size !== allKeys.length) failures.push('存在格子重叠');
  // 3) 每簇 BFS 连通
  for (const prov of provinces) {
    const cellSet = new Set(prov.cells.map((cl) => key(cl.r, cl.c)));
    if (!connectedSet(cellSet)) failures.push(`${prov.adcode} 簇不连通`);
  }
  // 4) 总格数
  const total = provinces.reduce((acc, p) => acc + p.cells.length, 0);
  if (total !== TARGET_TOTAL) failures.push(`总格数 ${total} ≠ ${TARGET_TOTAL}`);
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
  // 7) 岛屿离岸：与任何其他省格子切比雪夫距离 ≥2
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
  // 8) 实心掩膜：掩膜每格被认领 + 无洞 + 主体连通
  const usedKeys = new Set(allKeys);
  for (const kk of best.mask.main) {
    if (!finalOwner.has(kk)) failures.push(`掩膜格(${kk}) 未被认领`);
  }
  if (!noHole(new Set(finalOwner.keys()))) failures.push('掩膜存在单格洞（6 邻全掩膜的空格）');
  if (!connectedSet(best.mask.main)) failures.push('掩膜主体不连通');
  // 9) 邻接保真：点名块 100% 达标（硬门槛）；非点名对覆盖率目标 ≥80%（报告口径）
  const finalMissing = realPairs.filter(([i, j]) => !finalPairs.has(pairKey(i, j)));
  const finalReqMissing = finalMissing.filter(([i, j]) => requiredSet.has(pairKey(i, j)));
  const coverage = 1 - finalMissing.length / Math.max(1, realPairs.length);
  for (const [i, j] of finalReqMissing) {
    failures.push(`邻接保真（点名块）：${provinces[i].name}-${provinces[j].name} 渲染不共边`);
  }
  if (coverage < REQUIRED_COVERAGE_TARGET) {
    process.stderr.write(`# WARN 邻接覆盖率 ${(coverage * 100).toFixed(1)}% < 目标 ${REQUIRED_COVERAGE_TARGET * 100}%（非硬门槛，缺口清单见摘要）\n`);
  }
  // 10) 配色区分度（渲染共边省对，按最终邻接重算）
  const finalColor = colorCheck(cellLists, finalPairs);
  if (!finalColor.skipped) {
    for (const f of finalColor.fails) failures.push(f);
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

  const pairDesc = (pair) => pair
    .map((i) => `${provinces[i].adcode}(${provinces[i].name})`)
    .join(' ~ ');

  const result = {
    generator: 'scripts/generate-region-tilegram.mjs',
    source: 'v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json',
    mapping: { k: Number(k.toFixed(4)), exponent: AREA_EXPONENT, targetTotal: TARGET_TOTAL, totalCells: total },
    lattice: {
      colsT: proj.colsT,
      rowsT: proj.rowsT,
      bbox,
      cols: bbox.cMax - bbox.cMin + 1,
      rows: bbox.rMax - bbox.rMin + 1
    },
    mask: {
      mainCells: best.mask.main.size,
      islandCells: [...best.mask.islandCells.entries()].map(([i, cells]) => ({
        adcode: provinces[i].adcode,
        name: provinces[i].name,
        cells: cells.map((cl) => ({ r: cl.r + 1, c: cl.c + 1 }))
      })),
      solid: noHole(new Set(finalOwner.keys())) && connectedSet(best.mask.main),
      avgBoundaryDeg: Number(best.avgBoundary.toFixed(3)),
      rasterCandidates: rasterized
    },
    adjacency: {
      thresholdDeg: ADJ_THRESHOLD,
      realPairCount: realPairs.length,
      realPairs: realPairs.map((pair) => ({
        a: provinces[pair[0]].adcode,
        b: provinces[pair[1]].adcode,
        name: `${provinces[pair[0]].name}-${provinces[pair[1]].name}`
      })),
      required: {
        total: requiredPairs.length,
        missing: finalReqMissing.map((pair) => pairDesc(pair)),
        pass: finalReqMissing.length === 0
      },
      coverage: {
        matched: realPairs.length - finalMissing.length,
        total: realPairs.length,
        ratio: Number(coverage.toFixed(3)),
        missing: finalMissing.map((pair) => pairDesc(pair))
      },
      swaps: best.swaps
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
      audit: best.audits[idx]
    })),
    checks: {
      passed: failures.length === 0,
      failures,
      totalCells: total,
      provinceCount: provinces.length,
      colorCheck: finalColor.skipped
        ? 'skipped: 未能导入 ../src/utils/portalRegionPalette.js'
        : { checked: finalColor.checked, worst: finalColor.worst, failCount: finalColor.fails.length }
    }
  };

  // ---------- stderr 摘要 ----------
  const lines = [];
  lines.push(`# k=${k.toFixed(4)} exponent=${AREA_EXPONENT} 目标=${TARGET_TOTAL} 实际=${total}`);
  lines.push(`# lattice: colsT=${proj.colsT} rowsT=${proj.rowsT}（候选栅格化 ${rasterized} 组，完整评估 ${results.length} 组）`);
  lines.push(`# 掩膜: 主体 ${best.mask.main.size} 格 + 岛格 ${result.mask.islandCells.map((m) => `${m.name}${m.cells.length}`).join('、')}`
    + ` 实心=${result.mask.solid ? 'PASS(连通+无洞)' : 'FAIL'} 平均轮廓距离=${best.avgBoundary.toFixed(3)}°`);
  lines.push(`# 真实邻接: ${realPairs.length} 对（阈值 ${ADJ_THRESHOLD}°）；required 点名对 ${requiredPairs.length} 对`);
  lines.push(`# 邻接覆盖率: ${result.adjacency.coverage.matched}/${realPairs.length} = ${(coverage * 100).toFixed(1)}%`
    + `（目标 ≥${REQUIRED_COVERAGE_TARGET * 100}%）`);
  if (finalMissing.length) {
    lines.push(`# 缺失共边对（${finalMissing.length}）: ${finalMissing.map((pair) => pairDesc(pair)).join('、')}`);
  }
  lines.push(`# 点名块: ${finalReqMissing.length === 0 ? '全部达标 PASS' : `FAIL ${finalReqMissing.map((pair) => pairDesc(pair)).join('、')}`}`);
  if (best.swaps.length) {
    lines.push(`# 边界格交换修正 ${best.swaps.length} 次:`);
    for (const s of best.swaps) lines.push(`#   [${s.target}] ${s.gave}`);
  }
  const iGD = idxByAdcode.get('440000');
  const iHK = idxByAdcode.get('810000');
  const iMO = idxByAdcode.get('820000');
  const shareEdge = (a, b) => finalPairs.has(pairKey(a, b));
  lines.push(`# 港澳-广东共边: 粤-港=${shareEdge(iGD, iHK) ? 'PASS' : 'FAIL'} 粤-澳=${shareEdge(iGD, iMO) ? 'PASS' : 'FAIL'}`
    + ` 港-澳（无需）=${shareEdge(iHK, iMO) ? '共边' : '不共边'}`);
  const sorted = [...provinces].sort((a, b) => b.cells.length - a.cells.length || b.share - a.share);
  for (const p of sorted) {
    lines.push(`${p.adcode} ${p.name.padEnd(3, '　')} share=${(p.share * 100).toFixed(2)}% cells=${p.cells.length}`);
  }
  const single = provinces.filter((p) => p.cells.length === 1).map((p) => p.name).join('、');
  lines.push(`# 单格省：${single}`);
  const auditSorted = [...best.audits].sort((a, b) => b.deg - a.deg);
  lines.push('# 位置审计（偏差降序，点名省限 30°/其余 45°）：');
  for (const row of auditSorted) {
    lines.push(`#   ${row.adcode} ${row.name.padEnd(3, '　')} ${row.strict ? '[点名]' : '     '} ${row.deg}°/ ${row.limit}° 带符号=${row.raw}° ${row.pass ? 'PASS' : 'FAIL'}`);
  }
  if (finalColor.skipped) {
    lines.push('# 自检[配色区分度] 未能导入 ../src/utils/portalRegionPalette.js 的 PROVINCE_COLORS，优雅跳过');
  } else {
    lines.push(`# 自检[配色区分度] 共边省对 ${finalColor.checked} 对，阈值 0.15，最差 ${finalColor.worst.pair} ${finalColor.worst.d.toFixed(3)}`
      + ` → ${finalColor.fails.length === 0 ? 'PASS' : `FAIL(${finalColor.fails.length})`}`);
  }
  lines.push(`# 自检：${failures.length === 0 ? 'PASS' : `FAIL ${failures.join('; ')}`}`);
  process.stderr.write(`${lines.join('\n')}\n`);

  if (moduleMode) {
    process.stdout.write(emitModule(provinces, bbox, k, proj.colsT, proj.rowsT));
  } else {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  }
  if (failures.length > 0) process.exitCode = 1;
}

// ---------- portalRegionTileLayout.js 模块输出（--module） ----------
function emitModule(provinces, bbox, k, colsT, rowsT) {
  const tileLines = provinces.map((p) => {
    const cells = p.cells.map((cl) => `{ r: ${cl.r + 1}, c: ${cl.c + 1} }`).join(', ');
    const label = `labelCell: { r: ${p.labelCell.r + 1}, c: ${p.labelCell.c + 1} }`;
    const emph = EMPHASIZED_ADCODES.includes(p.adcode) ? ', emphasized: true' : '';
    return `  { name: '${p.name}', adcode: '${p.adcode}'${emph}, cells: [${cells}], ${label} }`;
  });
  return `// #751 —— 「等大六角 × 面积枚数 × 实心中国掩膜」tilegram 布局数据（tile cartogram）。
// 本文件由 scripts/generate-region-tilegram.mjs 生成后以常量提交，运行时不读 GeoJSON、不依赖 vue。
// 重生成命令（--module 直接重写本文件；JSON 审计输出见生成器头注释）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \\
//     | node scripts/generate-region-tilegram.mjs --module > src/utils/portalRegionTileLayout.js
// 口径：r=行（1..ROWS，自北向南）、c=列（1..COLS，自西向东），奇数行渲染时右移半格
// （pointy-top 六角，以 0 基行索引判断奇偶）。
// 格数映射：n = max(1, round(k·share^0.4))，k≈${k.toFixed(4)}、幂压缩 0.4、全国总格数 88。
// 排布（v2 实心掩膜方案）：中国轮廓栅格化到 pointy-top 六角 lattice（colsT=${colsT}×rowsT=${rowsT}），大陆主体
// 取最大连通体 + 填洞（无「6 邻全掩膜」空格）并经边界格增删恰好 88 格；真实邻接由 34 省边界
// 点集推导（阈值 0.05°），每对真实邻接省要求渲染口径至少共边 1 条（点名块 100% 达标，边界格
// 交换修正兜底）；台湾/海南离岸（切比雪夫 ≥2）；港澳贴广东共边；位置审计（点名 10 省 <30°、
// 其余 <45°）与配色区分度（共边省对 HSV 距离 ≥0.15）随生成器自检通过。算法详见生成器头注释。

// 真实面积 <0.2% 的省级行政区（京津沪港澳）：渲染强调外环以便点选。
export const EMPHASIZED_ADCODES = ${JSON.stringify(EMPHASIZED_ADCODES)};

// 已用格 bbox（1 基）：r${bbox.rMin}-${bbox.rMax}、c${bbox.cMin}-${bbox.cMax}；LATTICE_ROWS/COLS 为 bbox 右下角（格坐标 1 基上界，
// 即全部格满足 1 ≤ r ≤ LATTICE_ROWS、1 ≤ c ≤ LATTICE_COLS）。
export const LATTICE_COLS = ${bbox.cMax};
export const LATTICE_ROWS = ${bbox.rMax};

// name 为界面短名（简体中文，与现网地理图 hover 标签同源口径）；adcode 用于推导所属大区；
// cells 为该省全部格（1 基，面积枚数）；labelCell 为省名标注格（簇内到其他格距离和最小，
// 组件侧实际用簇的连续质心定位文字，见 PortalRegionTileMap.vue）；emphasized 省见 EMPHASIZED_ADCODES。
// 台湾（710000）/海南（460000）独立落于东南/南海域，与大陆各省均不共边不共角（切比雪夫 ≥2）。
export const REGION_TILEGRAM = [
${tileLines.join(',\n')},
];

/** 六角（pointy-top）几何：外接圆半径 size；返回每格中心与多边形顶点。 */
export function hexGeometry(size, pad = 1) {
  const width = Math.sqrt(3) * size; // 水平间距
  const rowStep = 1.5 * size; // 垂直间距
  const radius = Math.max(1, size - pad);
  const pointsAt = (cx, cy) => {
    const pts = [];
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 180) * (60 * i - 90);
      pts.push(\`\${(cx + radius * Math.cos(angle)).toFixed(2)},\${(cy + radius * Math.sin(angle)).toFixed(2)}\`);
    }
    return pts.join(' ');
  };
  return { width, rowStep, pointsAt };
}

/** 网格坐标 → 六角中心（奇数行右移半格，1 基坐标；tile 需含 r/c）。 */
export function tileCenter(tile, size) {
  const { width, rowStep } = hexGeometry(size);
  const row = tile.r - 1;
  const col = tile.c - 1;
  return {
    cx: col * width + (row % 2 ? width / 2 : 0) + width / 2,
    cy: row * rowStep + size
  };
}

/** 已用格整体求界的 viewBox（含 pad；返回 {x,y,width,height}，x/y 允许非 0 起点）。 */
export function tileViewBox(size, pad = 8) {
  const { width } = hexGeometry(size);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const tile of REGION_TILEGRAM) {
    for (const cell of tile.cells) {
      const { cx, cy } = tileCenter(cell, size);
      if (cx - width / 2 < minX) minX = cx - width / 2;
      if (cx + width / 2 > maxX) maxX = cx + width / 2;
      if (cy - size < minY) minY = cy - size;
      if (cy + size > maxY) maxY = cy + size;
    }
  }
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2
  };
}
`;
}

main().catch((err) => {
  process.stderr.write(`${(err && err.stack) || err}\n`);
  process.exitCode = 1;
});
