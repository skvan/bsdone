#!/usr/bin/env node
// #751 任务 #13 —— 门户分区页「A 六角蜂巢」+「C 块状拼接」双形态布局生成器
// （dev-only 工具，不进运行时 bundle；产物以常量提交，运行期零数据依赖）。
//
// 数据来源（stdin 喂入，不落盘）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json
//   （35 个 feature：34 个省级行政区 + 九段线 "100000_JD"；九段线不参与排布。）
//
// 重生成命令（在 bsball-frontend 下；--module 直接产出布局模块全文，--write 直接落盘）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \
//     | node scripts/generate-region-layouts.mjs --write
//   等价单模块形式（stdout）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \
//     | node scripts/generate-region-layouts.mjs --module hex
//   ⚠️ 不要用 `> src/utils/portalRegionHexLayout.js` 重定向：本生成器 import 了该模块，
//      shell 重定向会先截断文件导致 import 失败；落盘请用 --write（writeFileSync）。
//   （不带 --module/--write 时 stdout 输出机器可读 JSON 审计结果；stderr 始终是人类可读摘要。）
//   本生成器**完全确定性**（无随机调用）；LAYOUT_SEED=<n> 额外把 Math.random 固定为
//   可复现流（防御性占位），同输入 + 同种子产出逐字节一致。
//
// 几何口径单一来源（此前踩过「生成器与渲染端行相位不一致导致簇断裂」的坑）：
//   六角的列距 / 行距 / 行相位只在 src/utils/portalRegionHexLayout.js 的 hexGeometry /
//   tileCenter 定义一次；本生成器 **import 该模块的同一组常量与函数** 计算格心，
//   量化单位只在 portalRegionBlockLayout.js 的 BLOCK_UNIT 定义一次。改模块常量后
//   重跑生成器即可（HEX_EDGE_DEG 改分辨率、BLOCK_UNIT 改量化精度）。
//
// 算法链：
//   0. 解析：34 省 MultiPolygon（排除九段线）；环过滤（<MIN_RING_AREA_DEG2 的极小环丢弃——
//      南海诸岛等会把 bbox 向南拉远；每省至少保留最大环，澳门等极小省不被滤掉；
//      **与外省共享顶点的环（飞地 / 洞）一律保留**，否则会留下空洞）。
//   1. 投影：平面等积近似 x = (lon - LON0)·cos(LAT0)、y = (LAT_TOP - lat)，单位「度」，
//      y 轴向下（与 SVG/行号方向一致）。
//   2. A 六角蜂巢：pointy-top 等大六角（边长 HEX_EDGE_DEG），格心（tileCenter 口径）
//      point-in-polygon 归属真实省；全覆覆盖无空洞（仅真实凹处/海域留白）；每省强制
//      ≥1 格（零格省取 polylabel 所在格从邻省划出，优先划格数多的省）；台湾/海南离岸
//      （栅格化后若与大陆格共边/共角，整体外推至最近海域空位）；5 小省外置放大块 + 引线。
//   3. C 块状拼接：以**共享顶点**建 arc（切点 = ≥3 省交汇点，或 |S|=2 且相邻顶点有 |S|=1
//      即共享边界在海岸终止），每条 arc **只做一次** Douglas-Peucker 简化（容差
//      DP_TOLERANCE_DEG）并回填给共享它的所有省 → 省界不开缝、不重叠（逐省独立 DP
//      会在 70 对省界上全部开缝）。
//      收敛循环（⑤）：
//        · 极小省钳制：简化后顶点数 <MIN_VERTICES 或面积 <原始×MIN_AREA_RATIO 时，
//          对该省参与的 arc 逐级精化（容差减半，共享邻省同步受益），末几轮退回原始顶点；
//        · 越界修复：DP 可能把某条 arc 推过邻省边界造成两省块面积重叠，此时在重叠
//          证据点周围 REPAIR_RADIUS_DEG 内给原始顶点**加锚点**（强制保留），只在重叠
//          处局部恢复原始形状 —— 顶点数 / 体积增量极小（整省减半会把体积撑到 180 KB）。
//      重叠判定用**侵入深度**（采样 = 交叉边对中点 + 双方**全部顶点**；无交叉时也必须扫全部
//      顶点，否则会漏掉「局部顶点侵入但边界不交叉」的情况）：收敛循环用 REPAIR_EPS_DEG=0.012
//      （未量化），emit 后再用 OVERLAP_EPS_DEG=0.02（量化后）复核一次。原始 GeoJSON 自带 4 处
//      擦边瑕疵（京津冀交汇点深度 0.0052、豫鄂交界深度 0.0016），不改数据无法消除。
//   4. 标签：每省离线算 polylabel（最大内切圆圆心，多环省取最大环）；5 小省标签落在
//      放大块上。
//   5. 放大块 + 引线：京津沪港澳 5 省放大块落在最近海域空白处（渤海/东海/南海），
//      引线最短化；放大块不得与任何省块 / 其他放大块 / 台湾海南格重叠。
//   6. 配色区分度：按两形态共边关系（A 六角 6 邻接 + C 共享 arc）的并集重算 HSV
//      距离（hypot(环形 dh/360, Δs, Δv)），门槛 COLOR_MIN_DISTANCE。
//
// 自检清单（任一 FAIL 退出非零）：
//   ① 34 省齐全（两形态）          ② A 每省 ≥1 格且全局无重叠格
//   ③ C 共享 arc 一致（开缝数 = 0、块间无重叠、未量化侵入 ≤ REPAIR_EPS_DEG、
//      量化后侵入 ≤ OVERLAP_EPS_DEG、无退化子路径）
//   ④ 标签点落在本省（A：label∈cells；C：label∈d）
//   ⑤ 放大块与省块/其他放大块无重叠  ⑥ 九段线未出现
//   ⑦ 体积上限（A ≤ 30 KB、C ≤ 40 KB） ⑧ 配色区分度（HSV ≥ COLOR_MIN_DISTANCE）
//   ⑨ 几何口径单一来源（产出模块内的几何函数与生成器所用函数逐字同源）

import { readFileSync, writeFileSync } from 'node:fs';
import {
  HEX_EDGE_DEG,
  ENLARGED_ADCODES,
  ENLARGED_HEX_SCALE,
  hexGeometry,
  tileCenter,
  hexViewBox
} from '../src/utils/portalRegionHexLayout.js';
import { BLOCK_UNIT, blockViewBox } from '../src/utils/portalRegionBlockLayout.js';

// ---------- 随机种子（LAYOUT_SEED，可复现产出） ----------
const SEED_ENV = Number(process.env.LAYOUT_SEED || 0);
if (SEED_ENV > 0) {
  let s = SEED_ENV;
  Math.random = () => {
    s |= 0;
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 可调参数 ----------
const JD_ADCODE = '100000_JD'; // 九段线，不参与排布
const LAT0 = 35; // 投影基准纬度（cos 压缩经度方向）
const MIN_RING_AREA_DEG2 = 0.1; // 环面积阈值（平面度²）：滤掉南海诸岛等极小环（会把 bbox 向南拉远）
const DP_TOLERANCE_DEG = 0.2; // arc Douglas-Peucker 容差（度）
const MIN_VERTICES = 4; // 极小省钳制：简化后环最少顶点数（不得塌缩成三角形）
const MIN_AREA_RATIO = 0.6; // 极小省钳制：简化后面积 ≥ 原始面积 × 该比例
const HEX_MAX_BYTES = 30 * 1024; // A 模块体积上限
const BLOCK_MAX_BYTES = 40 * 1024; // C 模块体积上限
const COLOR_MIN_DISTANCE = 0.15; // 配色区分度门槛（HSV 距离）
const ISLAND_ADCODES = ['710000', '460000']; // 台湾/海南：离岸，不与大陆格共边共角
const ENLARGED_BLOCK_SIZE_DEG = 1.2; // C 形态放大块目标最长边（度）
const ENLARGED_SIZE_STEPS = [ENLARGED_BLOCK_SIZE_DEG, 1.0, 0.8, 0.65]; // C 放大块尺寸回退阶梯
const MIN_ENLARGED_SCALE = 1.6; // A 放大块线性倍数下限（低于此值不再视为「放大」）
const OVERLAP_EPS_DEG = 0.02; // 量化后（渲染数据）重叠判定容差（平面度）：侵入深度 ≤ 该值视为「擦边」而非重叠
const REPAIR_EPS_DEG = 0.012; // 未量化收敛门槛：比 OVERLAP_EPS_DEG 更严，给量化舍入（实测最多放大 ≈0.006°）留余量
const NAME_SUFFIX = /(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/;

// 放大块落位海域（lon/lat 范围）：京津→渤海/黄海北部、沪→东海、港澳→南海。
// 范围均限定在中国海域内（不越过朝鲜半岛 / 越南 / 菲律宾 / 台湾）；
// 候选按引线长度升序，实际落点总是「能放下放大块的最近海域空白处」。
const SEA_ZONES = {
  '110000': { name: '渤海/黄海', lon: [117.6, 124.6], lat: [33.5, 40.6] },
  '120000': { name: '渤海/黄海', lon: [117.6, 124.6], lat: [33.5, 40.6] },
  '310000': { name: '东海', lon: [121.8, 126.8], lat: [25.8, 31.8] },
  '810000': { name: '南海', lon: [110.0, 118.5], lat: [15.5, 21.8] },
  '820000': { name: '南海', lon: [110.0, 118.5], lat: [15.5, 21.8] }
};

// ---------- 基础几何 ----------
function bboxOf(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(a / 2);
}

function polygonArea(poly) {
  let a = ringArea(poly[0]);
  for (let k = 1; k < poly.length; k += 1) a -= ringArea(poly[k]);
  return a;
}

function provinceArea(polys) {
  let a = 0;
  for (const poly of polys) a += polygonArea(poly);
  return a;
}

function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if ((yi > py) !== (yj > py)) {
      const xCross = ((xj - xi) * (py - yi)) / (yj - yi) + xi;
      if (px < xCross) inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(px, py, poly) {
  if (!pointInRing(px, py, poly[0])) return false;
  for (let k = 1; k < poly.length; k += 1) {
    if (pointInRing(px, py, poly[k])) return false; // 洞内不算
  }
  return true;
}

function pointToSegDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function pointToPolygonDist(px, py, poly) {
  let minD = Infinity;
  for (const ring of poly) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const d = pointToSegDist(px, py, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
      if (d < minD) minD = d;
    }
  }
  let inside = pointInRing(px, py, poly[0]);
  for (let k = 1; k < poly.length; k += 1) {
    if (pointInRing(px, py, poly[k])) inside = false;
  }
  return { dist: minD, inside };
}

/** 扁平环列表（evenodd 语义，与 emit 出的 d 子路径一致）的点距离 + 内外判定。 */
function pointToRingsDist(px, py, rings) {
  let minD = Infinity;
  let hits = 0;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const d = pointToSegDist(px, py, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
      if (d < minD) minD = d;
    }
    if (pointInRing(px, py, ring)) hits += 1;
  }
  return { dist: minD, inside: hits % 2 === 1 };
}

function pointInProvince(px, py, prov) {
  const bb = prov.bbox;
  if (px < bb.minX || px > bb.maxX || py < bb.minY || py > bb.maxY) return false;
  for (const poly of prov.polygons) {
    if (pointInPolygon(px, py, poly)) return true;
  }
  return false;
}

/** 最大内切圆圆心（polylabel，网格迭代细化版）：多环取外环，洞按外部处理。 */
function polylabel(poly, precision = 1e-3) {
  const bb = bboxOf(poly[0]);
  const w = bb.maxX - bb.minX;
  const h = bb.maxY - bb.minY;
  if (w <= 0 || h <= 0) return { x: bb.minX, y: bb.minY, dist: 0 };
  const evalAt = (x, y) => {
    const r = pointToPolygonDist(x, y, poly);
    return r.inside ? r.dist : -r.dist;
  };
  let best = { x: bb.minX + w / 2, y: bb.minY + h / 2, dist: -Infinity };
  best.dist = evalAt(best.x, best.y);
  let cell = Math.min(w, h) / 6;
  let region = { minX: bb.minX, minY: bb.minY, maxX: bb.maxX, maxY: bb.maxY };
  for (let iter = 0; iter < 40 && cell > precision; iter += 1) {
    let improved = null;
    for (let x = region.minX; x <= region.maxX + 1e-12; x += cell) {
      for (let y = region.minY; y <= region.maxY + 1e-12; y += cell) {
        const d = evalAt(x, y);
        if (d > best.dist && (!improved || d > improved.dist)) improved = { x, y, dist: d };
      }
    }
    if (improved) best = improved;
    region = {
      minX: best.x - 2 * cell,
      minY: best.y - 2 * cell,
      maxX: best.x + 2 * cell,
      maxY: best.y + 2 * cell
    };
    cell /= 2;
  }
  return best;
}

/** Douglas-Peucker 简化，返回**保留下来的顶点下标**（保留首尾；闭合弧首尾同点时先按最远点拆两段）。 */
function douglasPeuckerIdx(pts, tol) {
  if (pts.length <= 2) return pts.map((_, i) => i);
  const a = pts[0];
  const b = pts[pts.length - 1];
  if (a[0] === b[0] && a[1] === b[1]) {
    let far = 1;
    let farD = -1;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const d = Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]);
      if (d > farD) {
        farD = d;
        far = i;
      }
    }
    if (farD <= tol) return [0, pts.length - 1];
    const left = douglasPeuckerIdx(pts.slice(0, far + 1), tol);
    const right = douglasPeuckerIdx(pts.slice(far), tol);
    return left.slice(0, -1).concat(right.map((i) => i + far));
  }
  let maxD = 0;
  let idx = -1;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const d = pointToSegDist(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1]);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= tol || idx < 0) return [0, pts.length - 1];
  const left = douglasPeuckerIdx(pts.slice(0, idx + 1), tol);
  const right = douglasPeuckerIdx(pts.slice(idx), tol);
  return left.slice(0, -1).concat(right.map((i) => i + idx));
}

function segsIntersect(p1, p2, p3, p4) {
  const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = orient(p3, p4, p1);
  const d2 = orient(p3, p4, p2);
  const d3 = orient(p1, p2, p3);
  const d4 = orient(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** 两多边形（[outer, ...holes]）是否相交：边界交叉或互相包含（严格，放大块落位用）。 */
function polysIntersect(polyA, polyB) {
  for (const ra of polyA) {
    for (let i = 0, j = ra.length - 1; i < ra.length; j = i++) {
      for (const rb of polyB) {
        for (let k = 0, l = rb.length - 1; k < rb.length; l = k++) {
          if (segsIntersect(ra[j], ra[i], rb[l], rb[k])) return true;
        }
      }
    }
  }
  if (pointInPolygon(polyA[0][0][0], polyA[0][0][1], polyB)) return true;
  if (pointInPolygon(polyB[0][0][0], polyB[0][0][1], polyA)) return true;
  return false;
}

// ---------- 配色（HSV 距离口径，与既有生成器一致） ----------
function hexToHsv(hex) {
  const m = String(hex).replace('#', '');
  const r = parseInt(m.slice(0, 2), 16) / 255;
  const g = parseInt(m.slice(2, 4), 16) / 255;
  const b = parseInt(m.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvDistance(a, b) {
  const dhRaw = Math.abs(a.h - b.h) % 360;
  const dh = Math.min(dhRaw, 360 - dhRaw);
  return Math.hypot(dh / 360, a.s - b.s, a.v - b.v);
}

/** 读 palette 的 PROVINCE_COLORS（生成器自检用；缺失则跳过配色自检并告警）。 */
function readProvinceColors() {
  try {
    const src = readFileSync(new URL('../src/utils/portalRegionPalette.js', import.meta.url), 'utf8');
    const m = src.match(/export const PROVINCE_COLORS = \{([\s\S]*?)\n\};/);
    if (!m) return null;
    const colors = {};
    const re = /'(\d{6})'\s*:\s*'(#[0-9a-fA-F]{6})'/g;
    let hit = re.exec(m[1]);
    while (hit) {
      colors[hit[1]] = hit[2];
      hit = re.exec(m[1]);
    }
    return colors;
  } catch {
    return null;
  }
}

// ---------- 解析 GeoJSON ----------
function readGeoJson() {
  return JSON.parse(readFileSync(0, 'utf8'));
}

function shortName(raw) {
  return String(raw || '').replace(/\s+/g, '').replace(NAME_SUFFIX, '');
}

/** 解析 34 省（排除九段线），返回 [{ adcode, name, rawPolygons }]（原始经纬度）。 */
function parseProvinces(geo) {
  const list = [];
  for (const ft of geo.features) {
    const adcode = String(ft.properties?.adcode ?? '');
    if (adcode === JD_ADCODE || ft.properties?.adchar === 'JD') continue;
    const geom = ft.geometry;
    const rawPolygons = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    list.push({ adcode, name: shortName(ft.properties?.name), rawPolygons });
  }
  return list;
}

// ---------- 环过滤 + 投影 ----------
/** 过滤极小环（南海诸岛等）→ 定投影原点 → 投影到平面度坐标。 */
function buildProvinces(rawList) {
  const COS0 = Math.cos((LAT0 * Math.PI) / 180);
  const approxArea = (ring) => {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += ring[j][0] * COS0 * ring[i][1] - ring[i][0] * COS0 * ring[j][1];
    }
    return Math.abs(a / 2);
  };
  const vKey = (pt) => `${pt[0]},${pt[1]}`;
  // 全量顶点 → 省集合：用于判定「该环是否与外省共享顶点」（飞地 / 洞不能丢）
  const vertProvs = new Map();
  rawList.forEach((p, i) => {
    for (const poly of p.rawPolygons) {
      for (const ring of poly) {
        for (const pt of ring) {
          const k = vKey(pt);
          let s = vertProvs.get(k);
          if (!s) {
            s = new Set();
            vertProvs.set(k, s);
          }
          s.add(i);
        }
      }
    }
  });
  const isShared = (ring) => ring.some((pt) => (vertProvs.get(vKey(pt))?.size || 0) >= 2);
  const filtered = rawList.map((p) => {
    const withArea = p.rawPolygons.map((poly) => ({
      poly,
      area: approxArea(poly[0]),
      shared: isShared(poly[0])
    }));
    withArea.sort((a, b) => b.area - a.area);
    // 保留：最大环 / 面积达标 / 与外省共享顶点
    const kept = withArea.filter((x, i) => i === 0 || x.area >= MIN_RING_AREA_DEG2 || x.shared);
    return {
      adcode: p.adcode,
      name: p.name,
      rawPolygons: kept.map((x) => x.poly),
      droppedRings: withArea.length - kept.length
    };
  });
  let lon0 = Infinity;
  let latTop = -Infinity;
  for (const p of filtered) {
    for (const poly of p.rawPolygons) {
      for (const ring of poly) {
        for (const [lo, la] of ring) {
          if (lo < lon0) lon0 = lo;
          if (la > latTop) latTop = la;
        }
      }
    }
  }
  const provinces = filtered.map((p) => {
    const polygons = p.rawPolygons.map((poly) =>
      poly.map((ring) => ring.map(([lo, la]) => [(lo - lon0) * COS0, latTop - la]))
    );
    const allPts = [];
    for (const poly of polygons) {
      for (const ring of poly) {
        for (const pt of ring) allPts.push(pt);
      }
    }
    return {
      adcode: p.adcode,
      name: p.name,
      rawPolygons: p.rawPolygons,
      polygons,
      bbox: bboxOf(allPts),
      area: provinceArea(polygons),
      droppedRings: p.droppedRings
    };
  });
  return { provinces, lon0, latTop, COS0 };
}

/** 多边形集合中面积最大的一个（polys: [poly, ...]，poly = [outer, ...holes]）。 */
function largestPolyOf(polys) {
  let best = polys[0];
  let bestArea = -1;
  for (const poly of polys) {
    const a = polygonArea(poly);
    if (a > bestArea) {
      bestArea = a;
      best = poly;
    }
  }
  return best;
}

// ---------- A 六角蜂巢 ----------
const key = (r, c) => `${r},${c}`;
const parseKey = (k) => k.split(',').map(Number);

function hexVerts(cx, cy, radius) {
  const pts = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 180) * (60 * i - 90);
    pts.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
  }
  return pts;
}

/** 凸多边形分离轴检测：true = 两多边形不相交。 */
function convexSeparated(A, B) {
  const axes = [];
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1];
      const ny = -(q[0] - p[0]);
      const len = Math.hypot(nx, ny);
      if (len > 0) axes.push([nx / len, ny / len]);
    }
  }
  for (const [nx, ny] of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    for (const [x, y] of A) {
      const d = x * nx + y * ny;
      if (d < minA) minA = d;
      if (d > maxA) maxA = d;
    }
    let minB = Infinity;
    let maxB = -Infinity;
    for (const [x, y] of B) {
      const d = x * nx + y * ny;
      if (d < minB) minB = d;
      if (d > maxB) maxB = d;
    }
    if (maxA < minB || maxB < minA) return true;
  }
  return false;
}

/** 构建 A 六角蜂巢：格心归属 + 每省 ≥1 格 + 岛屿离岸 + 标签格 + 放大块落位。 */
function buildHexLayout(provinces, proj) {
  const R = HEX_EDGE_DEG;
  const { width, rowStep } = hexGeometry(R);
  let maxX = 0;
  let maxY = 0;
  for (const p of provinces) {
    if (p.bbox.maxX > maxX) maxX = p.bbox.maxX;
    if (p.bbox.maxY > maxY) maxY = p.bbox.maxY;
  }
  const rows = Math.ceil(maxY / rowStep) + 2;
  const cols = Math.ceil(maxX / width) + 2;

  // ① 格心 point-in-polygon 归属
  const owner = new Map();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const { cx, cy } = tileCenter({ r, c }, R);
      for (let i = 0; i < provinces.length; i += 1) {
        if (pointInProvince(cx, cy, provinces[i])) {
          owner.set(key(r, c), i);
          break;
        }
      }
    }
  }

  const cellsByProv = new Map();
  const rebuild = () => {
    cellsByProv.clear();
    for (const [k, i] of owner) {
      const [r, c] = parseKey(k);
      if (!cellsByProv.has(i)) cellsByProv.set(i, []);
      cellsByProv.get(i).push({ r, c });
    }
    for (const list of cellsByProv.values()) list.sort((a, b) => a.r - b.r || a.c - b.c);
  };
  rebuild();

  // ② 每省强制 ≥1 格：零格省取 polylabel 最近格（空白格直接占，已占格从邻省划出）。
  //    硬约束：**绝不从只剩 1 格的省划出**（否则零格省会来回互抢、永不收敛）。
  const pickForcedCell = (px, py) => {
    const r0 = Math.max(0, Math.round((py - R) / rowStep));
    const shift0 = r0 % 2 ? width / 2 : 0;
    const c0 = Math.max(0, Math.round((px - width / 2 - shift0) / width));
    let best = null;
    for (let dr = -12; dr <= 12; dr += 1) {
      for (let dc = -12; dc <= 12; dc += 1) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
        const prev = owner.get(key(r, c));
        if (prev !== undefined && (cellsByProv.get(prev)?.length || 0) <= 1) continue;
        const { cx, cy } = tileCenter({ r, c }, R);
        const d = Math.hypot(cx - px, cy - py);
        if (!best || d < best.d - 1e-12) best = { r, c, d, prev };
      }
    }
    return best;
  };
  const forced = [];
  for (let guard = 0; guard < 200; guard += 1) {
    const zero = provinces.findIndex((_, i) => !(cellsByProv.get(i)?.length > 0));
    if (zero < 0) break;
    const pl = polylabel(largestPolyOf(provinces[zero].polygons));
    const pick = pickForcedCell(pl.x, pl.y);
    if (!pick) throw new Error(`零格省无法落格：${provinces[zero].name}`);
    const k = key(pick.r, pick.c);
    const prev = owner.get(k);
    owner.set(k, zero);
    forced.push({
      adcode: provinces[zero].adcode,
      from: prev === undefined ? null : provinces[prev].adcode,
      r: pick.r,
      c: pick.c
    });
    rebuild();
  }
  const stillZero = provinces.filter((_, i) => !(cellsByProv.get(i)?.length > 0)).map((p) => p.name);
  if (stillZero.length > 0) throw new Error(`零格省未收敛：${stillZero.join('、')}`);

  // ③ 岛屿离岸：台湾/海南与大陆格不共边不共角（中心距 > 2R）；相邻则整体外推
  const islandSet = new Set(ISLAND_ADCODES);
  const islandIdx = provinces.map((p, i) => (islandSet.has(p.adcode) ? i : -1)).filter((i) => i >= 0);
  const cellCenter = (r, c) => tileCenter({ r, c }, R);
  const islandMoves = [];
  for (const ii of islandIdx) {
    const cells = cellsByProv.get(ii) || [];
    if (cells.length === 0) continue;
    const others = [];
    for (const [k, i] of owner) {
      if (i === ii) continue;
      const [r, c] = parseKey(k);
      const { cx, cy } = cellCenter(r, c);
      others.push({ r, c, cx, cy, i });
    }
    const othersKey = new Set(others.map((o) => key(o.r, o.c)));
    const fits = (dr, dc) => {
      for (const cl of cells) {
        const nr = cl.r + dr;
        const nc = cl.c + dc;
        if (nr < 0 || nc < 0) return false;
        if (othersKey.has(key(nr, nc))) return false; // 不重叠
        const { cx, cy } = cellCenter(nr, nc);
        for (const o of others) {
          if (Math.hypot(cx - o.cx, cy - o.cy) <= 2 * R + 0.02) return false; // 共边/共角
        }
      }
      return true;
    };
    let move = null;
    const maxRing = 30;
    for (let ring = 0; ring <= maxRing && !move; ring += 1) {
      for (let dr = -ring; dr <= ring && !move; dr += 1) {
        for (let dc = -ring; dc <= ring && !move; dc += 1) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
          if (fits(dr, dc)) move = { dr, dc };
        }
      }
    }
    if (!move) throw new Error(`岛屿外推失败：${provinces[ii].name}`);
    if (move.dr !== 0 || move.dc !== 0) {
      for (const cl of cells) owner.delete(key(cl.r, cl.c));
      for (const cl of cells) owner.set(key(cl.r + move.dr, cl.c + move.dc), ii);
      islandMoves.push({ adcode: provinces[ii].adcode, dr: move.dr, dc: move.dc });
      rebuild();
    }
  }

  // ④ 标签格：本省格集合中距 polylabel 点最近的一格（5 小省稍后改为放大块格）
  const labelCell = new Map();
  const polylabelOf = new Map();
  for (let i = 0; i < provinces.length; i += 1) {
    const pl = polylabel(largestPolyOf(provinces[i].polygons));
    polylabelOf.set(i, pl);
    const cells = cellsByProv.get(i) || [];
    let best = null;
    for (const cl of cells) {
      const { cx, cy } = cellCenter(cl.r, cl.c);
      const d = Math.hypot(cx - pl.x, cy - pl.y);
      if (!best || d < best.d) best = { r: cl.r, c: cl.c, d };
    }
    if (best) labelCell.set(i, { r: best.r, c: best.c });
  }

  // ⑤ 放大块落位：海域空白格；SAT 保证与所有省格 / 其他放大块六角严格不相交。
  //    倍数取「5 省都能达到的最大统一倍数」（≤ ENLARGED_HEX_SCALE，下限 MIN_ENLARGED_SCALE）；
  //    候选已按引线长度升序，同倍数下取引线最短的一格。
  const allCells = [];
  for (const [k, i] of owner) {
    const [r, c] = parseKey(k);
    const { cx, cy } = cellCenter(r, c);
    allCells.push({ r, c, cx, cy, i });
  }
  const fitsAt = (cx, cy, scale, placedList) => {
    const rr = R * scale;
    const big = hexVerts(cx, cy, rr);
    for (const o of allCells) {
      if (Math.hypot(cx - o.cx, cy - o.cy) > rr + R) continue; // 外接圆已分离
      if (!convexSeparated(big, hexVerts(o.cx, o.cy, R))) return false;
    }
    for (const pz of placedList) {
      if (Math.hypot(cx - pz.cx, cy - pz.cy) > rr + pz.rr) continue;
      if (!convexSeparated(big, hexVerts(pz.cx, pz.cy, pz.rr))) return false;
    }
    return true;
  };
  const candLists = new Map();
  const fromCellOf = new Map();
  for (const adcode of ENLARGED_ADCODES) {
    const i = provinces.findIndex((p) => p.adcode === adcode);
    if (i < 0) throw new Error(`放大块省缺失：${adcode}`);
    const from = labelCell.get(i);
    fromCellOf.set(adcode, from);
    const fromCenter = cellCenter(from.r, from.c);
    const zone = SEA_ZONES[adcode];
    const cands = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (owner.has(key(r, c))) continue; // 空白格
        const { cx, cy } = cellCenter(r, c);
        const lon = proj.lon0 + cx / proj.COS0;
        const lat = proj.latTop - cy;
        if (lon < zone.lon[0] || lon > zone.lon[1] || lat < zone.lat[0] || lat > zone.lat[1]) continue;
        cands.push({ r, c, cx, cy, d: Math.hypot(cx - fromCenter.cx, cy - fromCenter.cy) });
      }
    }
    cands.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
    candLists.set(adcode, cands);
  }
  // 候选格最少（最受限）的省先放；逐级降倍数直到 5 省全部落位（引线最短优先）。
  const order = [...ENLARGED_ADCODES].sort((a, b) => candLists.get(a).length - candLists.get(b).length);
  let uniformScale = 0;
  let plan = null;
  for (let s = ENLARGED_HEX_SCALE; s >= MIN_ENLARGED_SCALE - 1e-9; s -= 0.05) {
    const scale = Number(s.toFixed(2));
    const placedNow = [];
    const planNow = new Map();
    let ok = true;
    for (const adcode of order) {
      let chosen = null;
      for (const cand of candLists.get(adcode)) {
        if (!fitsAt(cand.cx, cand.cy, scale, placedNow)) continue;
        chosen = cand;
        break;
      }
      if (!chosen) {
        ok = false;
        break;
      }
      placedNow.push({ cx: chosen.cx, cy: chosen.cy, rr: R * scale, adcode });
      planNow.set(adcode, chosen);
    }
    if (ok) {
      uniformScale = scale;
      plan = planNow;
      break;
    }
  }
  if (!plan) {
    throw new Error(
      `放大块落位失败：5 省在倍数 ≥ ${MIN_ENLARGED_SCALE} 下均无可行位置（候选数 ${JSON.stringify(
        [...candLists].map(([k, v]) => [k, v.length])
      )}）`
    );
  }
  const enlarged = new Map();
  const leader = new Map();
  const enlargedLog = [];
  for (const adcode of ENLARGED_ADCODES) {
    const i = provinces.findIndex((p) => p.adcode === adcode);
    const from = fromCellOf.get(adcode);
    const zone = SEA_ZONES[adcode];
    const chosen = plan.get(adcode);
    enlarged.set(adcode, { r: chosen.r, c: chosen.c, scale: uniformScale });
    leader.set(adcode, { from: { r: from.r, c: from.c }, to: { r: chosen.r, c: chosen.c } });
    labelCell.set(i, { r: chosen.r, c: chosen.c }); // 小省标签落在放大块上
    enlargedLog.push({
      adcode,
      name: provinces[i].name,
      zone: zone.name,
      cell: { r: chosen.r, c: chosen.c },
      scale: uniformScale,
      lon: Number((proj.lon0 + chosen.cx / proj.COS0).toFixed(2)),
      lat: Number((proj.latTop - chosen.cy).toFixed(2)),
      leaderLenDeg: Number(chosen.d.toFixed(3))
    });
  }

  return {
    owner,
    cellsByProv,
    labelCell,
    polylabelOf,
    enlarged,
    leader,
    rows,
    cols,
    forced,
    islandMoves,
    enlargedLog
  };
}

// ---------- C 块状拼接 ----------
/** 拓扑保持简化：以共享顶点建 arc，每条 arc 只 DP 一次并回填给所有共享省。 */
function buildBlockLayout(provinces, proj) {
  const vKey = (pt) => `${pt[0]},${pt[1]}`; // 原始经纬度（数据源内共享顶点数值严格相等）

  // ① 顶点 → 省集合
  const vertProvs = new Map();
  for (let i = 0; i < provinces.length; i += 1) {
    for (const poly of provinces[i].rawPolygons) {
      for (const ring of poly) {
        for (const pt of ring) {
          const k = vKey(pt);
          let s = vertProvs.get(k);
          if (!s) {
            s = new Set();
            vertProvs.set(k, s);
          }
          s.add(i);
        }
      }
    }
  }
  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  const ptStr = (p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
  /** 闭合 arc 的旋转 / 方向对齐：返回 segPts 每个顶点在 arcPts 中的下标（按 seg 方向）。 */
  const alignClosed = (arcPts, segPts) => {
    const m = arcPts.length - 1;
    const eq = (p, q) => p[0] === q[0] && p[1] === q[1];
    for (let off = 0; off < m; off += 1) {
      for (const dir of [1, -1]) {
        let ok = true;
        for (let t = 0; t < segPts.length; t += 1) {
          let idx = off + dir * t;
          idx = ((idx % m) + m) % m;
          if (!eq(arcPts[idx], segPts[t])) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const out = [];
          for (let t = 0; t < segPts.length; t += 1) {
            let idx = off + dir * t;
            idx = ((idx % m) + m) % m;
            out.push(idx);
          }
          return out;
        }
      }
    }
    return null;
  };

  // ② 每环按「切点」切 arc：
  //    切点 = 顶点 v 满足 |S(v)| ≥ 3（≥3 省交汇点），或 |S(v)| = 2 且相邻顶点存在 |S| = 1
  //    （共享边界在海岸终止——不切的话两侧省会各自带上自己的海岸顶点，arc 逐字失配）。
  //    arc = 相邻两切点之间的顶点序列（含两端）；共享它的省拿到**同一组顶点**。
  const arcs = new Map(); // arcKey → { points, provs: Set, simplified, origToNew }
  const provArcs = []; // provArcs[i][polyIdx][ringIdx] = [{ arcKey, origIdx }]
  for (let i = 0; i < provinces.length; i += 1) {
    const polyArcs = [];
    for (let pi = 0; pi < provinces[i].rawPolygons.length; pi += 1) {
      const rawPoly = provinces[i].rawPolygons[pi];
      const projPoly = provinces[i].polygons[pi];
      const ringArcs = [];
      for (let ri = 0; ri < rawPoly.length; ri += 1) {
        const rawRing = rawPoly[ri];
        const projRing = projPoly[ri];
        let n = rawRing.length;
        if (n > 1 && vKey(rawRing[0]) === vKey(rawRing[n - 1])) n -= 1; // 去闭合重复尾点
        const sets = [];
        for (let k = 0; k < n; k += 1) sets.push(vertProvs.get(vKey(rawRing[k])));
        const cuts = [];
        for (let k = 0; k < n; k += 1) {
          const s = sets[k];
          if (s.size >= 3) {
            cuts.push(k);
            continue;
          }
          if (s.size === 2) {
            const prev = sets[(k - 1 + n) % n];
            const next = sets[(k + 1) % n];
            if (prev.size === 1 || next.size === 1) cuts.push(k);
            else if ((prev.size === 2 && !sameSet(s, prev)) || (next.size === 2 && !sameSet(s, next))) cuts.push(k);
          }
        }
        const segs = [];
        if (cuts.length === 0) {
          const idxs = [];
          for (let k = 0; k <= n; k += 1) idxs.push(k % n); // 整环一条闭合 arc
          segs.push(idxs);
        } else if (cuts.length === 1) {
          const idxs = [];
          for (let k = 0; k <= n; k += 1) idxs.push((cuts[0] + k) % n);
          segs.push(idxs);
        } else {
          for (let s = 0; s < cuts.length; s += 1) {
            const a = cuts[s];
            const b = cuts[(s + 1) % cuts.length];
            const idxs = [a];
            let k = a;
            let guard = 0;
            while (k !== b && guard <= n) {
              k = (k + 1) % n;
              idxs.push(k);
              guard += 1;
            }
            segs.push(idxs);
          }
        }
        const segRefs = [];
        for (const idxs of segs) {
          const pts = idxs.map((k) => projRing[k]);
          const a = vKey(rawRing[idxs[0]]);
          const b = vKey(rawRing[idxs[idxs.length - 1]]);
          let ak;
          let canon;
          if (a === b) {
            // 闭合 arc：key 必须旋转无关 + 方向无关
            const body = pts.slice(0, -1);
            const m = body.length;
            let best = null;
            for (let off = 0; off < m; off += 1) {
              const rot = body.slice(off).concat(body.slice(0, off));
              const f = rot.map(ptStr).join(';');
              const r = rot.slice().reverse().map(ptStr).join(';');
              const kk = f <= r ? f : r;
              if (best === null || kk < best) best = kk;
            }
            ak = `C|${best}`;
            canon = pts;
          } else {
            const forward = a <= b; // 方向规范化，保证共享 arc 的 key 唯一
            canon = forward ? pts : pts.slice().reverse();
            ak = `${forward ? a : b}|${canon.slice(1, -1).map(ptStr).join(';')}|${forward ? b : a}`;
          }
          if (!arcs.has(ak)) arcs.set(ak, { points: canon, provs: new Set(), anchors: new Set() });
          const arc = arcs.get(ak);
          arc.provs.add(i);
          let origIdx;
          if (a === b) {
            origIdx = alignClosed(arc.points, pts);
            if (!origIdx) throw new Error(`闭合 arc 对齐失败：${provinces[i].name}`);
          } else {
            origIdx = pts.map((_, t) => (canon === pts ? t : pts.length - 1 - t));
          }
          segRefs.push({ arcKey: ak, origIdx });
        }
        ringArcs.push(segRefs);
      }
      polyArcs.push(ringArcs);
    }
    provArcs.push(polyArcs);
  }

  // ③ 每条 arc 只 DP 一次（保留原始下标映射，回填时两侧省拿到同一组简化顶点）
  //    支持「锚点」（arc.anchors）：被锚住的原始顶点在 DP 中强制保留，用于在重叠处
  //    局部恢复原始形状而不必把整条 arc 的容差减半（否则顶点数与体积爆炸）。
  const simplifyArc = (arc, tol) => {
    const n = arc.points.length;
    const stops = [0, n - 1];
    for (const a of arc.anchors) if (a > 0 && a < n - 1) stops.push(a);
    stops.sort((x, y) => x - y);
    const uniq = [];
    for (const s of stops) if (uniq.length === 0 || uniq[uniq.length - 1] !== s) uniq.push(s);
    const kept = [];
    for (let s = 0; s < uniq.length - 1; s += 1) {
      const a = uniq[s];
      const b = uniq[s + 1];
      const sub = douglasPeuckerIdx(arc.points.slice(a, b + 1), tol);
      for (let t = 0; t < sub.length - 1; t += 1) kept.push(sub[t] + a);
    }
    kept.push(uniq[uniq.length - 1]);
    arc.simplified = kept.map((t) => arc.points[t]);
    arc.origToNew = new Array(n).fill(-1);
    kept.forEach((t, k) => {
      arc.origToNew[t] = k;
    });
  };
  for (const arc of arcs.values()) simplifyArc(arc, DP_TOLERANCE_DEG);

  // ④ 回填重建各省环（共享 arc 两侧拿到同一顶点序列 → 不开缝、不重叠）
  const rebuild = () => {
    const out = [];
    for (let i = 0; i < provinces.length; i += 1) {
      const polys = [];
      for (const polySegs of provArcs[i]) {
        const rings = [];
        for (const segs of polySegs) {
          const pts = [];
          const pushPt = (p) => {
            if (pts.length > 0) {
              const last = pts[pts.length - 1];
              if (last[0] === p[0] && last[1] === p[1]) return;
            }
            pts.push(p);
          };
          for (const seg of segs) {
            const arc = arcs.get(seg.arcKey);
            for (const t of seg.origIdx) {
              const np = arc.origToNew[t];
              if (np < 0) continue; // 被 DP 丢弃
              pushPt(arc.simplified[np]);
            }
          }
          if (pts.length > 1) {
            const first = pts[0];
            const last = pts[pts.length - 1];
            if (first[0] === last[0] && first[1] === last[1]) pts.pop();
          }
          rings.push(pts);
        }
        polys.push(rings);
      }
      out.push(polys);
    }
    return out;
  };

  // ⑤ 收敛循环：极小省钳制 + 简化越界修复
  //    · 钳制：简化后最大环顶点数 < MIN_VERTICES 或面积 < 原始 × MIN_AREA_RATIO
  //      → 该省参与的 arc **容差逐级减半**（共享邻省同步受益），末几轮退回原始顶点
  //    · 越界：简化后两省块出现面积重叠（DP 把某条 arc 推过了邻省边界）
  //      → 在重叠证据点周围 REPAIR_RADIUS_DEG 内**加锚点**（强制保留原始顶点），
  //        只在重叠处局部恢复原始形状，顶点增量极小；锚点无法定位时才退回整省减半
  //    每条 arc 只简化一次并回填给共享它的两侧省，所以精化永远同步，不会因此重新开缝。
  const arcTol = new Map();
  let blockPolys = rebuild();
  const clampLog = [];
  const overlapLog = [];
  const maxRingVerts = (polys) => Math.max(...polys.map((poly) => poly[0].length));
  const refineProv = (i, forceRaw) => {
    for (const polySegs of provArcs[i]) {
      for (const segs of polySegs) {
        for (const seg of segs) {
          const cur = arcTol.get(seg.arcKey) ?? DP_TOLERANCE_DEG;
          arcTol.set(seg.arcKey, forceRaw ? 0 : cur / 2);
        }
      }
    }
  };
  const bboxOfPolys = (polys) => {
    const pts = [];
    for (const poly of polys) for (const ring of poly) for (const pt of ring) pts.push(pt);
    return bboxOf(pts);
  };
  /**
   * 返回所有侵入深度 > REPAIR_EPS_DEG 的省对 { i, j, depth, hits }
   * （共边 / 共点 / 擦边不算）；hits 为侵入证据点，用于精准定位需要加锚点的原始顶点。
   */
  const findOverlaps = (polys) => {
    const bbs = polys.map(bboxOfPolys);
    const out = [];
    for (let i = 0; i < polys.length; i += 1) {
      for (let j = i + 1; j < polys.length; j += 1) {
        const ba = bbs[i];
        const bb = bbs[j];
        if (ba.maxX < bb.minX || ba.minX > bb.maxX || ba.maxY < bb.minY || ba.minY > bb.maxY) continue;
        const r = blocksOverlapDepth(polys[i], polys[j], {
          stopAbove: REPAIR_EPS_DEG,
          minDepth: REPAIR_EPS_DEG,
          collect: 12
        });
        if (r.depth > REPAIR_EPS_DEG) out.push({ i, j, depth: r.depth, hits: r.hits });
      }
    }
    return out;
  };
  const REPAIR_RADIUS_DEG = 0.25; // 重叠证据点周围该半径内的原始顶点加为锚点
  const MAX_REFINE_ITER = 24;
  for (let iter = 0; iter < MAX_REFINE_ITER; iter += 1) {
    const bad = [];
    for (let i = 0; i < provinces.length; i += 1) {
      const verts = maxRingVerts(blockPolys[i]);
      const area = provinceArea(blockPolys[i]);
      if (verts < MIN_VERTICES || area < provinces[i].area * MIN_AREA_RATIO) {
        bad.push({ i, verts, area, ratio: area / provinces[i].area });
      }
    }
    const ov = findOverlaps(blockPolys);
    if (bad.length === 0 && ov.length === 0) break;
    const forceRaw = iter >= MAX_REFINE_ITER - 4; // 最后几轮退回原始顶点
    for (const b of bad) refineProv(b.i, forceRaw);
    let anchored = 0;
    for (const o of ov) {
      for (const pt of o.hits) {
        for (const arc of arcs.values()) {
          for (let t = 0; t < arc.points.length; t += 1) {
            const p = arc.points[t];
            if (Math.hypot(p[0] - pt[0], p[1] - pt[1]) > REPAIR_RADIUS_DEG) continue;
            if (!arc.anchors.has(t)) {
              arc.anchors.add(t);
              anchored += 1;
            }
          }
        }
      }
    }
    if (ov.length > 0 && anchored === 0) {
      // 证据点没定位到任何原始顶点 → 退回整省容差减半
      for (const o of ov) {
        refineProv(o.i, forceRaw);
        refineProv(o.j, forceRaw);
      }
    }
    for (const [ak, arc] of arcs) simplifyArc(arc, arcTol.get(ak) ?? DP_TOLERANCE_DEG);
    blockPolys = rebuild();
    for (const b of bad) {
      clampLog.push({
        adcode: provinces[b.i].adcode,
        name: provinces[b.i].name,
        iter,
        verts: b.verts,
        areaRatio: Number(b.ratio.toFixed(3))
      });
    }
    for (const o of ov) {
      overlapLog.push({
        a: provinces[o.i].adcode,
        b: provinces[o.j].adcode,
        iter,
        depth: Number(o.depth.toFixed(4))
      });
    }
  }

  // ⑥ 标签：简化后最大环的 polylabel（保证落在简化后的块内）
  const blockLabel = new Map();
  for (let i = 0; i < provinces.length; i += 1) {
    blockLabel.set(i, polylabel(largestPolyOf(blockPolys[i])));
  }

  // ⑦ 放大块：该省简化形状等比放大至最长边 ENLARGED_BLOCK_SIZE_DEG，落在海域空白处
  const blockBbox = blockPolys.map(bboxOfPolys);
  const enlargedPolyOf = (polys, cx, cy, targetDeg) => {
    const ring = largestPolyOf(polys)[0];
    const bb = bboxOf(ring);
    const span = Math.max(bb.maxX - bb.minX, bb.maxY - bb.minY);
    const k = span > 0 ? targetDeg / span : 1;
    const mx = (bb.minX + bb.maxX) / 2;
    const my = (bb.minY + bb.maxY) / 2;
    return [ring.map(([x, y]) => [cx + (x - mx) * k, cy + (y - my) * k])];
  };
  const enlargedBlocks = new Map(); // adcode → { poly, center: [x,y] }
  const enlargedLeader = new Map(); // adcode → { from: [x,y], to: [x,y] }
  const placed = [];
  const enlargedLog = [];
  for (const adcode of ENLARGED_ADCODES) {
    const i = provinces.findIndex((p) => p.adcode === adcode);
    if (i < 0) throw new Error(`放大块省缺失：${adcode}`);
    const from = blockLabel.get(i);
    const zone = SEA_ZONES[adcode];
    const cands = [];
    for (let lon = zone.lon[0]; lon <= zone.lon[1] + 1e-9; lon += 0.25) {
      for (let lat = zone.lat[0]; lat <= zone.lat[1] + 1e-9; lat += 0.25) {
        const px = (lon - proj.lon0) * proj.COS0;
        const py = proj.latTop - lat;
        cands.push({ px, py, d: Math.hypot(px - from.x, py - from.y) });
      }
    }
    cands.sort((a, b) => a.d - b.d || a.px - b.px || a.py - b.py);
    let chosen = null;
    for (const cand of cands) {
      for (const size of ENLARGED_SIZE_STEPS) {
        const big = enlargedPolyOf(blockPolys[i], cand.px, cand.py, size);
        const bb = bboxOf(big[0]);
        let clear = true;
        for (let j = 0; j < provinces.length && clear; j += 1) {
          const pb = blockBbox[j];
          if (bb.maxX < pb.minX || bb.minX > pb.maxX || bb.maxY < pb.minY || bb.minY > pb.maxY) continue;
          for (const poly of blockPolys[j]) {
            if (polysIntersect(big, poly)) {
              clear = false;
              break;
            }
          }
        }
        if (!clear) continue;
        for (const pz of placed) {
          if (polysIntersect(big, pz.poly)) {
            clear = false;
            break;
          }
        }
        if (clear) {
          chosen = { ...cand, poly: big, size };
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) throw new Error(`C 放大块落位失败：${provinces[i].name}（${zone.name}）`);
    placed.push({ poly: chosen.poly, adcode });
    enlargedBlocks.set(adcode, { poly: chosen.poly, center: [chosen.px, chosen.py] });
    enlargedLeader.set(adcode, { from: [from.x, from.y], to: [chosen.px, chosen.py] });
    blockLabel.set(i, { x: chosen.px, y: chosen.py }); // 小省标签落在放大块上
    enlargedLog.push({
      adcode,
      name: provinces[i].name,
      zone: zone.name,
      center: [Number(chosen.px.toFixed(3)), Number(chosen.py.toFixed(3))],
      sizeDeg: chosen.size,
      lon: Number((proj.lon0 + chosen.px / proj.COS0).toFixed(2)),
      lat: Number((proj.latTop - chosen.py).toFixed(2)),
      leaderLenDeg: Number(chosen.d.toFixed(3))
    });
  }

  // ⑧ 共享省对（配色共边关系用）
  //    · sharedPairs：共享**边**（同一条 arc）的省对 —— 块状图上真正共边
  //    · vertexPairs：共享**顶点**的省对（含仅在一点相接），与调研口径（70 对）交叉校验
  const sharedPairs = [];
  for (const arc of arcs.values()) {
    if (arc.provs.size === 2) {
      const [a, b] = [...arc.provs].sort((x, y) => x - y);
      sharedPairs.push([a, b]);
    }
  }
  const vertexPairSet = new Set();
  for (const s of vertProvs.values()) {
    if (s.size < 2) continue;
    const arr = [...s].sort((x, y) => x - y);
    for (let a = 0; a < arr.length; a += 1) {
      for (let b = a + 1; b < arr.length; b += 1) vertexPairSet.add(`${arr[a]}-${arr[b]}`);
    }
  }
  const vertexPairs = [...vertexPairSet].map((k) => k.split('-').map(Number));

  return {
    arcs,
    provArcs,
    blockPolys,
    blockLabel,
    blockBbox,
    enlargedBlocks,
    enlargedLeader,
    enlargedLog,
    sharedPairs,
    vertexPairs,
    clampLog,
    overlapLog,
    arcTol
  };
}

// ---------- 自检 ----------
function pointInBlock(px, py, polys) {
  for (const poly of polys) {
    if (pointInPolygon(px, py, poly)) return true;
  }
  return false;
}

function distToBlock(px, py, polys) {
  let minD = Infinity;
  for (const poly of polys) {
    const { dist } = pointToPolygonDist(px, py, poly);
    if (dist < minD) minD = dist;
  }
  return minD;
}

function pointStrictlyInPolygon(px, py, poly, eps = 1e-7) {
  if (!pointInPolygon(px, py, poly)) return false;
  return pointToPolygonDist(px, py, poly).dist > eps;
}

/**
 * 两多边形（[outer, ...holes]）的**侵入深度**（平面度）：0 = 不相交 / 仅共边共点。
 * 采样 = 双方顶点 + 交叉边对的中点；`stopAbove` 用于提前返回（只需判定是否超门槛时）。
 *
 * 为什么不用「有边交叉就算重叠」：原始 GeoJSON 自带 4 处擦边瑕疵——
 *   京津冀交汇点（117.20E, 40.07N）1 处交叉，侵入深度 0.0052；
 *   豫鄂交界（112.72E, 32.36N）湖北 2 顶点落入河南，侵入深度 0.0016。
 * 这些在不改数据的前提下无法消除（拓扑上共享顶点严格相等），且远小于
 * OVERLAP_EPS_DEG=0.02（约 0.024°，在 60° 宽的图上 ≈0.04% 宽度，不可见）。
 */
function polyOverlapDepth(polyA, polyB, opts = {}) {
  const { stopAbove = Infinity, minDepth = 0, collect = 0, evenOdd = false } = opts;
  // evenOdd = true 时 polyA/polyB 是**扁平环列表**（emit 出的 d 子路径），bbox 取全部环
  const bbA = evenOdd ? bboxOf(polyA.flat()) : bboxOf(polyA[0]);
  const bbB = evenOdd ? bboxOf(polyB.flat()) : bboxOf(polyB[0]);
  if (bbA.maxX < bbB.minX || bbA.minX > bbB.maxX || bbA.maxY < bbB.minY || bbA.minY > bbB.maxY) {
    return { depth: 0, crossed: false, at: null, hits: [] };
  }
  const mids = [];
  let crossed = false;
  for (const ra of polyA) {
    for (let i = 0, j = ra.length - 1; i < ra.length; j = i++) {
      const a1 = ra[j];
      const a2 = ra[i];
      for (const rb of polyB) {
        for (let k = 0, l = rb.length - 1; k < rb.length; l = k++) {
          const b1 = rb[l];
          const b2 = rb[k];
          if (!segsIntersect(a1, a2, b1, b2)) continue;
          crossed = true;
          mids.push([(a1[0] + a2[0]) / 2, (a1[1] + a2[1]) / 2, polyB]);
          mids.push([(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2, polyA]);
        }
      }
    }
  }
  let depth = 0;
  let at = null;
  const hits = [];
  const consider = (px, py, other) => {
    const r = evenOdd ? pointToRingsDist(px, py, other) : pointToPolygonDist(px, py, other);
    if (!r.inside) return;
    if (r.dist > depth) {
      depth = r.dist;
      at = [px, py];
    }
    if (r.dist > minDepth && hits.length < collect) hits.push([px, py]);
  };
  for (const [x, y, other] of mids) {
    consider(x, y, other);
    if (depth > stopAbove) return { depth, crossed, at, hits };
  }
  // 无论有否边交叉，都要扫双方**全部顶点**：无交叉时仍可能存在「局部顶点侵入」
  // （河南/湖北：湖北 1 个顶点落入河南 0.1085°，两侧边界却不交叉，早期版本只测
  //   双方首顶点导致漏检）。
  for (const ra of polyA) {
    for (const [x, y] of ra) {
      consider(x, y, polyB);
      if (depth > stopAbove) return { depth, crossed, at, hits };
    }
  }
  for (const rb of polyB) {
    for (const [x, y] of rb) {
      consider(x, y, polyA);
      if (depth > stopAbove) return { depth, crossed, at, hits };
    }
  }
  return { depth, crossed, at, hits };
}

/** 两个省块（多边形集合）的最大侵入深度。 */
function blocksOverlapDepth(polysA, polysB, opts = {}) {
  let depth = 0;
  let crossed = false;
  let at = null;
  const hits = [];
  for (const pa of polysA) {
    for (const pb of polysB) {
      const r = polyOverlapDepth(pa, pb, opts);
      if (r.depth > depth) {
        depth = r.depth;
        at = r.at;
      }
      if (r.crossed) crossed = true;
      for (const h of r.hits) if (hits.length < (opts.collect ?? 0)) hits.push(h);
      if (depth > (opts.stopAbove ?? Infinity)) return { depth, crossed, at, hits };
    }
  }
  return { depth, crossed, at, hits };
}

/** 两多边形是否**面积重叠**（仅共边/共点不算；严格口径，放大块自检用）。 */
function polysOverlap(polyA, polyB) {
  for (const ra of polyA) {
    for (let i = 0, j = ra.length - 1; i < ra.length; j = i++) {
      for (const rb of polyB) {
        for (let k = 0, l = rb.length - 1; k < rb.length; l = k++) {
          if (segsIntersect(ra[j], ra[i], rb[l], rb[k])) return true;
        }
      }
    }
  }
  for (const ra of polyA) {
    for (const [x, y] of ra) {
      if (pointStrictlyInPolygon(x, y, polyB)) return true;
    }
  }
  for (const rb of polyB) {
    for (const [x, y] of rb) {
      if (pointStrictlyInPolygon(x, y, polyA)) return true;
    }
  }
  return false;
}

function blocksOverlap(polysA, polysB) {
  for (const pa of polysA) {
    for (const pb of polysB) {
      if (polysOverlap(pa, pb)) return true;
    }
  }
  return false;
}

/**
 * 开缝检测（几何证明）：对每条被恰好 2 省共享的 arc，逐个检查其**原始**顶点
 * 是否仍被简化后的某一方块覆盖（或贴在其边界 eps 内）。逐省独立 DP 会让共享
 * 边界两侧各自简化 → 原始边界点落进无人区 → 这里计为开缝。
 */
function countSeamGaps(block, eps = 0.02) {
  let gaps = 0;
  const samples = [];
  for (const [ak, arc] of block.arcs) {
    if (arc.provs.size !== 2) continue;
    const [a, b] = [...arc.provs];
    const pa = block.blockPolys[a];
    const pb = block.blockPolys[b];
    for (const p of arc.points) {
      if (pointInBlock(p[0], p[1], pa) || pointInBlock(p[0], p[1], pb)) continue;
      const d = Math.min(distToBlock(p[0], p[1], pa), distToBlock(p[0], p[1], pb));
      if (d > eps) {
        gaps += 1;
        if (samples.length < 10) {
          samples.push({ arc: ak, x: Number(p[0].toFixed(4)), y: Number(p[1].toFixed(4)), d: Number(d.toFixed(4)) });
        }
      }
    }
  }
  return { gaps, samples };
}

function countBlockOverlaps(block, provinces) {
  const polys = block.blockPolys;
  let overlaps = 0;
  let micro = 0;
  let maxMicro = 0;
  const detail = [];
  const microDetail = [];
  for (let i = 0; i < polys.length; i += 1) {
    for (let j = i + 1; j < polys.length; j += 1) {
      const ba = block.blockBbox[i];
      const bb = block.blockBbox[j];
      if (ba.maxX < bb.minX || ba.minX > bb.maxX || ba.maxY < bb.minY || ba.minY > bb.maxY) continue;
      const { depth, crossed } = blocksOverlapDepth(polys[i], polys[j]);
      if (depth > REPAIR_EPS_DEG) {
        overlaps += 1;
        if (detail.length < 10) {
          detail.push({
            a: provinces?.[i]?.adcode ?? i,
            b: provinces?.[j]?.adcode ?? j,
            nameA: provinces?.[i]?.name,
            nameB: provinces?.[j]?.name,
            depth: Number(depth.toFixed(4))
          });
        }
      } else if (crossed || depth > 0) {
        micro += 1;
        if (depth > maxMicro) maxMicro = depth;
        if (microDetail.length < 10) {
          microDetail.push({
            a: provinces?.[i]?.adcode ?? i,
            b: provinces?.[j]?.adcode ?? j,
            depth: Number(depth.toFixed(4))
          });
        }
      }
    }
  }
  return { overlaps, detail, micro, maxMicro, microDetail };
}

/**
 * 量化后（= emit 出的 d，渲染端真正使用的数据）的省块两两侵入深度检测。
 * 坐标已是 BLOCK_UNIT 量化的整数，门槛 = OVERLAP_EPS_DEG × BLOCK_UNIT。
 */
function countQuantizedOverlaps(ringsByProv, provinces) {
  const bbs = ringsByProv.map((rings) => bboxOf(rings.flat()));
  const eps = OVERLAP_EPS_DEG * BLOCK_UNIT;
  let overlaps = 0;
  let maxDepth = 0;
  const detail = [];
  for (let i = 0; i < ringsByProv.length; i += 1) {
    for (let j = i + 1; j < ringsByProv.length; j += 1) {
      const ba = bbs[i];
      const bb = bbs[j];
      if (ba.maxX < bb.minX || ba.minX > bb.maxX || ba.maxY < bb.minY || ba.minY > bb.maxY) continue;
      const { depth } = polyOverlapDepth(ringsByProv[i], ringsByProv[j], { evenOdd: true });
      if (depth > maxDepth) maxDepth = depth;
      if (depth > eps) {
        overlaps += 1;
        if (detail.length < 10) {
          detail.push({
            a: provinces?.[i]?.adcode ?? i,
            b: provinces?.[j]?.adcode ?? j,
            depth: Number(depth.toFixed(3))
          });
        }
      }
    }
  }
  return { overlaps, maxDepth, detail, eps };
}

/** odd-r 六角 6 邻接（与 tileCenter 的行相位一致：奇数行右移半格）。 */
function hexNeighbors(r, c) {
  const odd = r % 2 === 1;
  return [
    [r, c - 1],
    [r, c + 1],
    odd ? [r - 1, c] : [r - 1, c - 1],
    odd ? [r - 1, c + 1] : [r - 1, c],
    odd ? [r + 1, c] : [r + 1, c - 1],
    odd ? [r + 1, c + 1] : [r + 1, c]
  ];
}

/** 配色共边关系 = A 六角 6 邻接 ∪ C 共享 arc 省对。 */
function collectColorPairs(provinces, hex, block) {
  const all = new Set();
  const hexPairs = new Set();
  const blockPairs = new Set();
  const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  for (const [k, i] of hex.owner) {
    const [r, c] = parseKey(k);
    for (const [nr, nc] of hexNeighbors(r, c)) {
      const j = hex.owner.get(key(nr, nc));
      if (j === undefined || j === i) continue;
      const pk = pairKey(provinces[i].adcode, provinces[j].adcode);
      if (pk.split('-')[0] === pk.split('-')[1]) continue;
      all.add(pk);
      hexPairs.add(pk);
    }
  }
  for (const [a, b] of block.sharedPairs) {
    const pk = pairKey(provinces[a].adcode, provinces[b].adcode);
    all.add(pk);
    blockPairs.add(pk);
  }
  return { all: [...all].sort(), hexPairs: hexPairs.size, blockPairs: blockPairs.size };
}

function checkColors(pairs, colors) {
  const rows = [];
  const missing = [];
  let worst = Infinity;
  for (const pk of pairs) {
    const [a, b] = pk.split('-');
    const ca = colors[a];
    const cb = colors[b];
    if (!ca || !cb) {
      missing.push(pk);
      continue;
    }
    const d = hsvDistance(hexToHsv(ca), hexToHsv(cb));
    rows.push({ pair: pk, a: ca, b: cb, d: Number(d.toFixed(4)) });
    if (d < worst) worst = d;
  }
  rows.sort((x, y) => x.d - y.d || (x.pair < y.pair ? -1 : 1));
  return { rows, worst, missing };
}

// ---------- 产出模块全文 ----------
const q = (v) => Math.round(v * BLOCK_UNIT);
/**
 * 量化后去重连续重复点；不同点 < 3 个时返回 null（退化子路径，丢弃）。
 * 规则只依赖量化坐标，所以共享 arc 两侧省块清理结果逐点一致，不会因此开缝。
 */
const cleanRing = (ring) => {
  const out = [];
  for (const [x, y] of ring) {
    const px = q(x);
    const py = q(y);
    if (out.length && out[out.length - 1][0] === px && out[out.length - 1][1] === py) continue;
    out.push([px, py]);
  }
  while (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) {
    out.pop();
  }
  return out.length >= 3 ? out : null;
};
const ringPath = (ring) => {
  const r = cleanRing(ring);
  return r ? `M${r.map(([x, y]) => `${x},${y}`).join('L')}Z` : '';
};
const polyPath = (poly) => poly.map(ringPath).join('');

function emitHexModule(provinces, hex, stats) {
  const rows = [];
  for (let i = 0; i < provinces.length; i += 1) {
    const p = provinces[i];
    const cells = (hex.cellsByProv.get(i) || []).flatMap((cl) => [cl.r, cl.c]);
    const label = hex.labelCell.get(i);
    const parts = [
      `name: '${p.name}'`,
      `adcode: '${p.adcode}'`,
      `cells: [${cells.join(',')}]`,
      `label: { r: ${label.r}, c: ${label.c} }`
    ];
    const en = hex.enlarged.get(p.adcode);
    if (en) {
      const ld = hex.leader.get(p.adcode);
      parts.push(`enlarged: { r: ${en.r}, c: ${en.c}, scale: ${en.scale} }`);
      parts.push(`leader: { from: { r: ${ld.from.r}, c: ${ld.from.c} }, to: { r: ${ld.to.r}, c: ${ld.to.c} } }`);
    }
    rows.push(`  { ${parts.join(', ')} }`);
  }
  const head = [
    '// 门户分区页「A 六角蜂巢」布局常量（Issue #751 任务 #13）—— 运行时零数据依赖。',
    '// 本文件由 scripts/generate-region-layouts.mjs 产出后以常量提交；',
    '// 运行时不读 GeoJSON、不依赖 vue、不依赖生成器。',
    '//',
    '// 重生成命令（在 bsball-frontend 下）：',
    '//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \\',
    '//     | node scripts/generate-region-layouts.mjs --write',
    '//   （本模块被生成器 import，落盘必须用 --write；不要用 shell 重定向覆盖本文件。）',
    '//',
    '// 形态口径（等大尖顶六角，轮廓与相对位置完全来自真实地理）：',
    '//   - 六角边长 HEX_EDGE_DEG（度，可调；改常量后重跑生成器即可）。',
    '//   - 格心落在哪个省就属哪个省（point-in-polygon），全覆覆盖无空洞，仅真实凹处/海域留白。',
    '//   - 每省强制 ≥1 格（零格省取 polylabel 最近格，从邻省划出或占海域空白格）。',
    '//   - 台湾/海南离岸：与任何非本省格中心距 > 2·HEX_EDGE_DEG（不共边、不共角）。',
    '//   - 京津沪港澳 5 省另有外置放大块（enlarged）+ 引线（leader），落在最近海域空白格。',
    '//',
    '// 坐标口径：',
    '//   - cells / label / enlarged / leader 全部是 lattice 格坐标 { r, c }（0 基整数）。',
    '//   - r = 行（自北向南递增），c = 列（自西向东递增）；odd-r 相位：**奇数行右移半格**。',
    '//   - 几何常量（列距 width=√3·size、行距 rowStep=1.5·size、行相位）只在 hexGeometry /',
    '//     tileCenter 一处定义；生成器 import 本模块的同一组函数算格心，杜绝口径漂移。',
    '//   - size 单位 = SVG 用户单位；与 C 形态统一体系时取 size = HEX_EDGE_DEG × BLOCK_UNIT。',
    '//',
    '// 字段形状（REGION_HEX 的 34 项）：',
    '//   name      界面短名（简体中文）',
    '//   adcode    6 位省码字符串',
    '//   cells     扁平整数数组 [r0,c0, r1,c1, ...]（每两个一组 = 一个格；0 基）',
    '//   label     省名标注格 { r, c }（本省格集合中距 polylabel 点最近的一格；5 小省 = 放大块格）',
    '//   enlarged  仅 5 省：放大块 { r, c, scale }（海域空白格；scale=线性倍数，与任何省格/放大块六角不相交）',
    '//   leader    仅 5 省：引线两端 { from: {r,c}, to: {r,c} }（from=原位标注格，to=放大块格）',
    '//',
    `// 本次产出统计：总格数 ${stats.totalCells}（栅格 ${stats.rows}×${stats.cols}），` +
      `每省 ${stats.minCells}–${stats.maxCells} 格，强制格 ${stats.forced.length}，` +
      `岛屿外推 ${stats.islandMoves.length}，放大块 ${stats.enlarged.length}（统一倍数 ${stats.enlargedScale}）。`
  ].join('\n');
  return [
    head,
    '',
    `// 六角边长（度）。改此常量后重跑生成器即可得到新分辨率的布局。`,
    `export const HEX_EDGE_DEG = ${HEX_EDGE_DEG};`,
    '',
    '// 真实面积极小、需外置放大块的 5 个省级行政区。',
    `export const ENLARGED_ADCODES = ${JSON.stringify(ENLARGED_ADCODES)};`,
    '',
    '// 放大块相对普通格的线性倍数（渲染端画放大六角用）。',
    `export const ENLARGED_HEX_SCALE = ${ENLARGED_HEX_SCALE};`,
    '',
    '// 34 省级行政区六角布局（字段语义见文件头）。',
    'export const REGION_HEX = [',
    rows.join(',\n'),
    '];',
    '',
    `export ${hexGeometry.toString()}`,
    '',
    `export ${tileCenter.toString()}`,
    '',
    `export ${hexViewBox.toString()}`,
    ''
  ].join('\n');
}

function emitBlockModule(provinces, block, stats) {
  const rows = [];
  const pts = [];
  const empties = [];
  let droppedRings = 0;
  for (let i = 0; i < provinces.length; i += 1) {
    const p = provinces[i];
    const polys = block.blockPolys[i];
    for (const poly of polys) {
      for (const ring of poly) {
        const r = cleanRing(ring);
        if (!r) {
          droppedRings += 1;
          continue;
        }
        for (const pt of r) pts.push(pt);
      }
    }
    const lb = block.blockLabel.get(i);
    const d = polys.map(polyPath).join('');
    if (d === '') empties.push(p.adcode);
    const parts = [
      `name: '${p.name}'`,
      `adcode: '${p.adcode}'`,
      `d: '${d}'`,
      `label: [${q(lb.x)}, ${q(lb.y)}]`
    ];
    const en = block.enlargedBlocks.get(p.adcode);
    if (en) {
      const ld = block.enlargedLeader.get(p.adcode);
      for (const ring of en.poly) {
        const r = cleanRing(ring);
        if (r) for (const pt of r) pts.push(pt);
      }
      parts.push(`enlarged: { d: '${polyPath(en.poly)}', center: [${q(en.center[0])}, ${q(en.center[1])}] }`);
      parts.push(`leader: { from: [${q(ld.from[0])}, ${q(ld.from[1])}], to: [${q(ld.to[0])}, ${q(ld.to[1])}] }`);
    }
    rows.push(`  { ${parts.join(', ')} }`);
  }
  stats.emit = { droppedRings, empties };
  const bb = bboxOf(pts);
  const head = [
    '// 门户分区页「C 块状拼接」布局常量（Issue #751 任务 #13）—— 运行时零数据依赖。',
    '// 本文件由 scripts/generate-region-layouts.mjs 产出后以常量提交；',
    '// 运行时不读 GeoJSON、不依赖 vue、不依赖生成器。',
    '//',
    '// 重生成命令（在 bsball-frontend 下）：',
    '//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \\',
    '//     | node scripts/generate-region-layouts.mjs --write',
    '//   （本模块被生成器 import，落盘必须用 --write；不要用 shell 重定向覆盖本文件。）',
    '//',
    '// 形态口径（真实省界拓扑保持简化，大小不一的直边块拼成中国轮廓）：',
    '//   - 以共享顶点建 arc（junction = ≥3 省交汇点，或整环无 junction 时取环首），',
    '//     **每条 arc 只做一次 Douglas-Peucker 简化（容差 0.2°）并回填给共享它的两个省**，',
    '//     省界不开缝、不重叠（逐省独立 DP 会在 70 对省界上全部开缝）。',
    '//   - 极小省做最小面积/最少顶点钳制（不得塌缩成退化三角形）。',
    '//   - 九段线不参与；南海诸岛等极小环按面积阈值过滤（避免 bbox 向南拉远）。',
    '//   - 京津沪港澳 5 省另有外置放大块（enlarged）+ 引线（leader）。',
    '//',
    '// 坐标口径：',
    '//   - 平面投影 x = (lon - LON0)·cos(LAT0)、y = (LAT_TOP - lat)，单位「度」；',
    '//     再乘 BLOCK_UNIT 量化为整数（1° = BLOCK_UNIT 个 SVG 用户单位，精度 0.01°）。',
    '//   - y 轴向下（SVG 语义），与 A 形态 tileCenter 的行方向一致。',
    '//   - d 为 SVG path 字符串：`M x,y L x,y … Z`（无空格紧凑写法），多环/洞为多子路径，',
    '//     渲染端须用 fill-rule="evenodd"（洞靠 evenodd 挖空）。',
    '//   - 已清理量化后的连续重复点；不同点 <3 的退化子路径直接丢弃（两侧省规则一致，不开缝）。',
    '//   - label / leader / enlarged.center 均为同一坐标系下的整数点 [x, y]。',
    '//   - 共享 arc 的两侧省块拿到**同一组量化整数顶点**，故量化后依然不开缝。',
    '//',
    '// 字段形状（REGION_BLOCKS 的 34 项）：',
    '//   name      界面短名（简体中文）',
    '//   adcode    6 位省码字符串',
    '//   d         省块 path（整数坐标；含洞时为多子路径，evenodd）',
    '//   label     省名标注点 [x, y]（最大内切圆圆心 polylabel；5 小省落在放大块中心）',
    '//   enlarged  仅 5 省：放大块 { d, center: [x, y] }（该省形状的等比放大版，落在海域空白处）',
    '//   leader    仅 5 省：引线两端 { from: [x, y], to: [x, y] }（from=原位标注点，to=放大块中心）',
    '//',
    `// 本次产出统计：arc ${stats.arcs} 条（其中 2 省共享 ${stats.sharedArcs} 条 / ${stats.sharedPairs} 对省；` +
      `顶点级共享 ${stats.sharedVertexPairs} 对），简化后总顶点 ${stats.totalVertices}，` +
      `每省 ${stats.minVerts}–${stats.maxVerts} 顶点，极小省钳制 ${stats.clamp.length} 次，` +
      `重叠修复 ${stats.overlapRepairs.length} 次，放大块 ${stats.enlarged.length}，` +
      `量化后退化子路径丢弃 ${stats.emit.droppedRings} 条。`
  ].join('\n');
  return [
    head,
    '',
    '// 量化单位：1 平面度 = BLOCK_UNIT 个 SVG 用户单位（生成器与渲染端共用）。',
    `export const BLOCK_UNIT = ${BLOCK_UNIT};`,
    '',
    '// 34 省级行政区块状布局（字段语义见文件头）。',
    'export const REGION_BLOCKS = [',
    rows.join(',\n'),
    '];',
    '',
    '// 全部块（含放大块）的 bbox（不含 pad；blockViewBox 在其上加 pad）。',
    `export const BLOCK_BBOX = { x: ${bb.minX}, y: ${bb.minY}, width: ${bb.maxX - bb.minX}, height: ${bb.maxY - bb.minY} };`,
    '',
    `export ${blockViewBox.toString()}`,
    ''
  ].join('\n');
}

// ---------- 自检汇总 ----------
function runSelfChecks(ctx) {
  const { provinces, hex, block, hexSrc, blockSrc, colors, colorPairs } = ctx;
  const checks = [];
  const add = (id, title, ok, detail) => checks.push({ id, title, ok: Boolean(ok), detail });

  // ① 34 省齐全
  {
    const codes = provinces.map((p) => p.adcode);
    const uniq = new Set(codes);
    const hexCount = (hexSrc.match(/adcode: '/g) || []).length;
    const blockCount = (blockSrc.match(/adcode: '/g) || []).length;
    const ok = provinces.length === 34 && uniq.size === 34 && provinces.every((p) => p.name) &&
      hexCount === 34 && blockCount === 34;
    add('①', '34 省齐全（两形态）', ok, {
      provinces: provinces.length,
      unique: uniq.size,
      hexEntries: hexCount,
      blockEntries: blockCount
    });
  }

  // ② A 每省 ≥1 格、无重叠、岛屿离岸
  {
    const problems = [];
    const seen = new Set();
    let total = 0;
    for (let i = 0; i < provinces.length; i += 1) {
      const cells = hex.cellsByProv.get(i) || [];
      if (cells.length < 1) problems.push(`${provinces[i].name} 零格`);
      for (const cl of cells) {
        const k = key(cl.r, cl.c);
        if (seen.has(k)) problems.push(`重复格 ${k}`);
        seen.add(k);
        total += 1;
      }
    }
    const R = HEX_EDGE_DEG;
    const centers = [];
    for (const [k, i] of hex.owner) {
      const [r, c] = parseKey(k);
      const { cx, cy } = tileCenter({ r, c }, R);
      centers.push({ r, c, cx, cy, i });
    }
    const islandSet = new Set(ISLAND_ADCODES);
    for (const a of centers) {
      if (!islandSet.has(provinces[a.i].adcode)) continue;
      for (const b of centers) {
        if (b.i === a.i) continue;
        if (Math.hypot(a.cx - b.cx, a.cy - b.cy) <= 2 * R + 0.02) {
          problems.push(`${provinces[a.i].name} 与 ${provinces[b.i].name} 共边/共角 @${a.r},${a.c}`);
        }
      }
    }
    add('②', 'A 每省 ≥1 格且无重叠（含台湾/海南离岸）', problems.length === 0, {
      totalCells: total,
      problems: problems.slice(0, 10)
    });
  }

  // ③ C 共享 arc 一致（开缝数 = 0、无重叠）
  {
    const { gaps, samples } = countSeamGaps(block);
    const { overlaps, detail, micro, maxMicro, microDetail } = countBlockOverlaps(block, provinces);
    const emitOk = !blockSrc.includes("d: ''") && !/d: '[^']*M(?:-?\d+,-?\d+){0,2}Z/.test(blockSrc);
    // 量化后（emit 出的 d，渲染端真正使用的数据）再检一次：量化舍入不得引入新的侵入
    const q = countQuantizedOverlaps(ctx.quantizedRings, provinces);
    add(
      '③',
      'C 共享 arc 一致（开缝数 = 0、块间无重叠、量化后无退化子路径且无侵入）',
      gaps === 0 && overlaps === 0 && emitOk && q.overlaps === 0,
      {
        gaps,
        overlaps,
        overlapEps: OVERLAP_EPS_DEG,
        repairEps: REPAIR_EPS_DEG,
        emitOk,
        droppedRings: ctx.blockStats?.emit?.droppedRings ?? null,
        gapSamples: samples,
        overlapSamples: detail,
        microOverlaps: micro,
        maxMicroDepth: Number(maxMicro.toFixed(4)),
        microSamples: microDetail,
        quantizedOverlaps: q.overlaps,
        quantizedMaxDepth: Number(q.maxDepth.toFixed(3)),
        quantizedEps: q.eps,
        quantizedSamples: q.detail
      }
    );
  }

  // ④ 标签落在本省
  {
    const problems = [];
    for (let i = 0; i < provinces.length; i += 1) {
      const adcode = provinces[i].adcode;
      const nm = provinces[i].name;
      if (ENLARGED_ADCODES.includes(adcode)) {
        const en = hex.enlarged.get(adcode);
        const lb = hex.labelCell.get(i);
        if (!en || !lb || lb.r !== en.r || lb.c !== en.c) problems.push(`A ${nm} 标签未落在放大块`);
        const eb = block.enlargedBlocks.get(adcode);
        const bl = block.blockLabel.get(i);
        if (!eb || !bl || Math.abs(bl.x - eb.center[0]) > 1e-9 || Math.abs(bl.y - eb.center[1]) > 1e-9) {
          problems.push(`C ${nm} 标签未落在放大块`);
        }
      } else {
        const cells = hex.cellsByProv.get(i) || [];
        const lb = hex.labelCell.get(i);
        if (!lb || !cells.some((cl) => cl.r === lb.r && cl.c === lb.c)) problems.push(`A ${nm} 标签格不在本省`);
        const bl = block.blockLabel.get(i);
        if (!bl || !pointInBlock(bl.x, bl.y, block.blockPolys[i])) problems.push(`C ${nm} 标签点不在本省块内`);
      }
    }
    add('④', '标签点落在本省（A：label∈cells；C：label∈块）', problems.length === 0, {
      problems: problems.slice(0, 10)
    });
  }

  // ⑤ 放大块无重叠
  {
    const problems = [];
    const R = HEX_EDGE_DEG;
    const centers = [];
    for (const [k] of hex.owner) {
      const [r, c] = parseKey(k);
      const { cx, cy } = tileCenter({ r, c }, R);
      centers.push({ cx, cy });
    }
    const hexEnlarged = [];
    const scales = new Set();
    for (const adcode of ENLARGED_ADCODES) {
      const en = hex.enlarged.get(adcode);
      if (!en) {
        problems.push(`A 放大块缺失 ${adcode}`);
        continue;
      }
      const scale = en.scale ?? ENLARGED_HEX_SCALE;
      scales.add(scale);
      if (scale < MIN_ENLARGED_SCALE - 1e-9 || scale > ENLARGED_HEX_SCALE + 1e-9) {
        problems.push(`A 放大块 ${adcode} 倍数越界 ${scale}`);
      }
      const rr = R * scale;
      const { cx, cy } = tileCenter(en, R);
      const big = hexVerts(cx, cy, rr);
      hexEnlarged.push({ adcode, big, cx, cy, rr });
      if (hex.owner.has(key(en.r, en.c))) problems.push(`A 放大块 ${adcode} 压在省格上`);
      for (const o of centers) {
        if (Math.hypot(cx - o.cx, cy - o.cy) > rr + R) continue;
        if (!convexSeparated(big, hexVerts(o.cx, o.cy, R))) {
          problems.push(`A 放大块 ${adcode} 与省格相交`);
          break;
        }
      }
    }
    if (scales.size > 1) problems.push(`A 放大块倍数不统一：${[...scales].join('/')}`);
    for (let a = 0; a < hexEnlarged.length; a += 1) {
      for (let b = a + 1; b < hexEnlarged.length; b += 1) {
        const A = hexEnlarged[a];
        const B = hexEnlarged[b];
        if (Math.hypot(A.cx - B.cx, A.cy - B.cy) > A.rr + B.rr) continue;
        if (!convexSeparated(A.big, B.big)) problems.push(`A 放大块 ${A.adcode}/${B.adcode} 相交`);
      }
    }
    const blockEnlarged = [];
    for (const adcode of ENLARGED_ADCODES) {
      const en = block.enlargedBlocks.get(adcode);
      if (!en) {
        problems.push(`C 放大块缺失 ${adcode}`);
        continue;
      }
      blockEnlarged.push({ adcode, poly: en.poly });
      for (let j = 0; j < block.blockPolys.length; j += 1) {
        if (blocksOverlap([en.poly], block.blockPolys[j])) {
          problems.push(`C 放大块 ${adcode} 与省块 ${provinces[j].name} 相交`);
          break;
        }
      }
    }
    for (let a = 0; a < blockEnlarged.length; a += 1) {
      for (let b = a + 1; b < blockEnlarged.length; b += 1) {
        if (polysOverlap(blockEnlarged[a].poly, blockEnlarged[b].poly)) {
          problems.push(`C 放大块 ${blockEnlarged[a].adcode}/${blockEnlarged[b].adcode} 相交`);
        }
      }
    }
    add('⑤', '放大块与省块/其他放大块无重叠', problems.length === 0, { problems: problems.slice(0, 10) });
  }

  // ⑥ 九段线未出现
  {
    const bad = [];
    if (provinces.some((p) => p.adcode === JD_ADCODE)) bad.push('省份列表含九段线');
    if (hexSrc.includes(JD_ADCODE)) bad.push('A 模块文本出现九段线 adcode');
    if (blockSrc.includes(JD_ADCODE)) bad.push('C 模块文本出现九段线 adcode');
    if (provinces.some((p) => /九段/.test(p.name))) bad.push('省份名含「九段」');
    add('⑥', '九段线未出现', bad.length === 0, { bad });
  }

  // ⑦ 体积上限
  {
    const hb = Buffer.byteLength(hexSrc, 'utf8');
    const bb = Buffer.byteLength(blockSrc, 'utf8');
    add('⑦', `体积上限（A ≤ ${HEX_MAX_BYTES} B、C ≤ ${BLOCK_MAX_BYTES} B）`, hb <= HEX_MAX_BYTES && bb <= BLOCK_MAX_BYTES, {
      hexBytes: hb,
      blockBytes: bb,
      hexMax: HEX_MAX_BYTES,
      blockMax: BLOCK_MAX_BYTES
    });
  }

  // ⑧ 配色区分度
  {
    if (!colors) {
      add('⑧', `配色区分度（HSV ≥ ${COLOR_MIN_DISTANCE}）`, false, { error: '无法读取 PROVINCE_COLORS' });
    } else {
      const { rows, worst, missing } = checkColors(colorPairs.all, colors);
      add('⑧', `配色区分度（HSV ≥ ${COLOR_MIN_DISTANCE}）`, missing.length === 0 && worst >= COLOR_MIN_DISTANCE, {
        pairs: colorPairs.all.length,
        hexPairs: colorPairs.hexPairs,
        blockPairs: colorPairs.blockPairs,
        worst,
        worst10: rows.slice(0, 10),
        missing
      });
    }
  }

  // ⑨ 几何口径单一来源
  {
    const ok = hexSrc.includes(hexGeometry.toString()) &&
      hexSrc.includes(tileCenter.toString()) &&
      hexSrc.includes(hexViewBox.toString()) &&
      blockSrc.includes(blockViewBox.toString());
    add('⑨', '几何口径单一来源（模块函数与生成器所用函数逐字同源）', ok, {});
  }

  return checks;
}

// ---------- main ----------
function main() {
  const argv = process.argv.slice(2);
  const moduleIdx = argv.indexOf('--module');
  const moduleName = moduleIdx >= 0 ? argv[moduleIdx + 1] : null;
  const doWrite = argv.includes('--write');

  const geo = readGeoJson();
  const rawList = parseProvinces(geo);
  const { provinces, lon0, latTop, COS0 } = buildProvinces(rawList);
  const proj = { lon0, latTop, COS0 };
  const hex = buildHexLayout(provinces, proj);
  const block = buildBlockLayout(provinces, proj);

  // 量化后的扁平环列表（与 emit 出的 d 完全一致；渲染端真正使用的数据）
  const quantizedRings = block.blockPolys.map((polys) =>
    polys.flatMap((poly) => poly.map(cleanRing).filter(Boolean))
  );

  const cellCounts = provinces.map((_, i) => (hex.cellsByProv.get(i) || []).length);
  const hexStats = {
    rows: hex.rows,
    cols: hex.cols,
    totalCells: cellCounts.reduce((s, n) => s + n, 0),
    minCells: Math.min(...cellCounts),
    maxCells: Math.max(...cellCounts),
    forced: hex.forced,
    islandMoves: hex.islandMoves,
    enlarged: hex.enlargedLog,
    enlargedScale: hex.enlargedLog[0]?.scale ?? ENLARGED_HEX_SCALE,
    perProvince: provinces.map((p, i) => ({ adcode: p.adcode, name: p.name, cells: cellCounts[i] }))
  };
  const vertCounts = provinces.map((_, i) =>
    block.blockPolys[i].reduce((s, poly) => s + poly.reduce((t, ring) => t + ring.length, 0), 0)
  );
  const blockStats = {
    arcs: block.arcs.size,
    sharedArcs: [...block.arcs.values()].filter((a) => a.provs.size === 2).length,
    sharedPairs: new Set(block.sharedPairs.map(([a, b]) => `${a}-${b}`)).size,
    sharedVertexPairs: new Set(block.vertexPairs.map(([a, b]) => `${a}-${b}`)).size,
    refineIters: block.overlapLog.length,
    totalVertices: vertCounts.reduce((s, n) => s + n, 0),
    minVerts: Math.min(...vertCounts),
    maxVerts: Math.max(...vertCounts),
    clamp: block.clampLog,
    overlapRepairs: block.overlapLog,
    enlarged: block.enlargedLog,
    perProvince: provinces.map((p, i) => ({
      adcode: p.adcode,
      name: p.name,
      verts: vertCounts[i],
      polys: block.blockPolys[i].length
    }))
  };

  const hexSrc = emitHexModule(provinces, hex, hexStats);
  const blockSrc = emitBlockModule(provinces, block, blockStats);
  const colors = readProvinceColors();
  const colorPairs = collectColorPairs(provinces, hex, block);
  const checks = runSelfChecks({
    provinces,
    hex,
    block,
    hexSrc,
    blockSrc,
    colors,
    colorPairs,
    blockStats,
    quantizedRings
  });
  const failed = checks.filter((c) => !c.ok);

  const colorReport = colors ? checkColors(colorPairs.all, colors) : null;
  const bytes = {
    hex: Buffer.byteLength(hexSrc, 'utf8'),
    block: Buffer.byteLength(blockSrc, 'utf8')
  };

  // stderr：人类可读摘要
  const log = (s) => process.stderr.write(`${s}\n`);
  log(`[A 六角] 栅格 ${hexStats.rows}×${hexStats.cols}，总格数 ${hexStats.totalCells}，每省 ${hexStats.minCells}–${hexStats.maxCells} 格，强制格 ${hexStats.forced.length}，岛屿外推 ${hexStats.islandMoves.length}`);
  for (const f of hexStats.forced) log(`  · 强制格 ${f.adcode} @(${f.r},${f.c}) ← ${f.from ?? '海域空白'}`);
  for (const m of hexStats.islandMoves) log(`  · 岛屿外推 ${m.adcode} dr=${m.dr} dc=${m.dc}`);
  for (const e of hexStats.enlarged) log(`  · 放大块 ${e.name}(${e.adcode}) → ${e.zone} 格(${e.cell.r},${e.cell.c}) ×${e.scale} lon=${e.lon} lat=${e.lat} 引线 ${e.leaderLenDeg}°`);
  log(`[C 块状] arc ${blockStats.arcs} 条（2 省共享 ${blockStats.sharedArcs} 条 / ${blockStats.sharedPairs} 对省；顶点级共享 ${blockStats.sharedVertexPairs} 对），顶点 ${blockStats.totalVertices}，每省 ${blockStats.minVerts}–${blockStats.maxVerts}，钳制 ${blockStats.clamp.length} 次，重叠修复 ${blockStats.overlapRepairs.length} 次`);
  for (const c of blockStats.clamp) log(`  · 钳制 ${c.name}(${c.adcode}) 第 ${c.iter} 轮 verts=${c.verts} areaRatio=${c.areaRatio}`);
  for (const o of blockStats.overlapRepairs) log(`  · 重叠修复 ${o.a}/${o.b} 第 ${o.iter} 轮`);
  for (const e of blockStats.enlarged) log(`  · 放大块 ${e.name}(${e.adcode}) → ${e.zone} center=(${e.center[0]},${e.center[1]}) ${e.sizeDeg}° lon=${e.lon} lat=${e.lat} 引线 ${e.leaderLenDeg}°`);
  log(`[配色] 共边省对 ${colorPairs.all.length}（A ${colorPairs.hexPairs} ∪ C ${colorPairs.blockPairs}）`);
  if (colorReport) {
    for (const r of colorReport.rows.slice(0, 10)) log(`  · ${r.pair} ${r.a}/${r.b} = ${r.d}`);
    log(`  门槛 ${COLOR_MIN_DISTANCE}，最差 ${Number(colorReport.worst.toFixed(4))}`);
  }
  log(`[体积] A ${bytes.hex} B / C ${bytes.block} B`);
  for (const c of checks) log(`[自检 ${c.id}] ${c.ok ? 'PASS' : 'FAIL'} ${c.title}${c.ok ? '' : ` → ${JSON.stringify(c.detail)}`}`);
  log(failed.length === 0 ? '自检全部 PASS' : `自检 FAIL ${failed.length} 项`);

  if (doWrite) {
    writeFileSync(new URL('../src/utils/portalRegionHexLayout.js', import.meta.url), hexSrc);
    writeFileSync(new URL('../src/utils/portalRegionBlockLayout.js', import.meta.url), blockSrc);
    log('已写入 src/utils/portalRegionHexLayout.js 与 src/utils/portalRegionBlockLayout.js');
  }
  if (moduleName === 'hex') {
    process.stdout.write(hexSrc);
  } else if (moduleName === 'block') {
    process.stdout.write(blockSrc);
  } else if (!doWrite) {
    process.stdout.write(
      `${JSON.stringify(
        {
          proj: { lon0, latTop, cos0: COS0 },
          hex: hexStats,
          block: blockStats,
          colors: colorReport
            ? { threshold: COLOR_MIN_DISTANCE, worst: colorReport.worst, worst10: colorReport.rows.slice(0, 10), missing: colorReport.missing }
            : null,
          bytes,
          checks
        },
        null,
        2
      )}\n`
    );
  }

  if (failed.length > 0) process.exitCode = 1;
}

main();
