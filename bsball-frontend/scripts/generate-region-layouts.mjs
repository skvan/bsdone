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
//   ⑩ C 开缝检测①（共享边界链逐顶点一致）  ⑪ C 开缝检测②（封闭空洞像素 = 0）
//   ⑫ 渲染口径标签无碰撞（任务 #39 F4/F5：标签盒两两净距 ≥ LABEL_GAP_DEG + 不压他省放大块 bbox
//      + 距他省引线 ≥ LEADER_CLEAR_DEG + 港澳净隙 ≥ HKMO_LABEL_GAP_DEG）
//   ⑬ 每省连通分量 = 1（任务 #39 O1：odd-r 6 邻接；非主簇分量须逐格列入
//      ENCLAVE_COMPONENT_WHITELIST 飞地白名单，否则 FAIL）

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
const OVERLAP_EPS_DEG = 0.02; // 量化后（渲染数据）重叠判定容差（平面度）： 侵入深度 ≤ 该值视为「擦边」而非重叠
// 任务23 标签防碰撞口径（度平面，1°=BLOCK_UNIT 个 SVG 用户单位）：
//   渲染端 SVG 字高 = max(13, 11/scale)，scale = 渲染区对 viewBox 的最小缩放比（宽/高取小者）。
//   **任务 #39 F4：全局改用实测渲染口径** —— block viewBox 5061×3558、桌面 SVG 定高 425px
//   → 1x scale = 425/3558 ≈ 0.1195 → fontSize = 92.09 单位/字 = **0.9209°**（David 浏览器
//   computed fontSize 实测 92.0894px；hex viewBox 4968×3556 同理 0.9204°）。旧值 0.72° 是
//   scale≈0.17 时代的估值，**低估 28%**，导致「生成器判为已分离」在渲染上实为重叠
//   （David 实测：北京×河北 x 间隙 −1.813px / y 重叠 6.802px；京津 em box 重叠 26.9px(x)/11.1px(y)）。
//   取 **0.93°**（实测 0.9209° + 1% 字形余量）作为**全局唯一**字宽常量：原港澳专项
//   HKMO_LABEL_FONT_DEG 删除，港澳与其余 33 省统一口径（两种形态同用）。
//   文本盒 = 中文字数×字宽（≈字号）+ 四向边距 PAD；引线净距阈值用于「引线不穿字」。
const LABEL_FONT_DEG = 0.93;
const LABEL_PAD_DEG = 0.06;
const LEADER_CLEAR_DEG = 0.1;
// 任务 #39 F4：标签盒之间**最小净距**（度）。仅要求「不相交」时渲染上仍可能贴死
// （京津首解盒净距仅 0.01° = 0.12px @1x），故统一要求 ≥ 0.1°（≈1.2px，与引线净距同量级）。
const LABEL_GAP_DEG = 0.1;
// 任务 #30/#36/#39：港澳两标签 x 向净隙。目标 1x 视图肉眼可见间隙 ≥8px
// → 8/scale = 66.97 单位 → GAP 取 0.70°（≈8.36px）；香港标签必须明显位于澳门右侧。
const HKMO_LABEL_GAP_DEG = 0.7;
// 任务 #39 F5：小省标签允许偏离**自家放大块 bbox** 的上限（度），5 小省统一生效（原仅港澳）。
// 上限理由：标签与放大块的关联由引线（止于块中心）维持，1x 视图下 1.8° ≈ 21.5px 仍可追线；
// 再大则标签视觉归属变弱，故 1.8° 为硬上限（超出即自检 FAIL，不静默放宽）。
const ENLARGED_LABEL_BBOX_TOL_DEG = 1.8;
const HKMO_ADCODES = new Set(['810000', '820000']);
// 任务 #39 O1：蜂巢飞地白名单。自检 ⑬ 要求每省连通分量 = 1（odd-r 6 邻接）；非主簇分量
// （孤立单格或多格飞地）必须逐格列入白名单（键 `adcode@r,c`，多格飞地逐格列）才放行——
// 地理上合理的飞地（如河北廊坊 / 北三县，若栅格化产生）不得被自动合并，只能显式白名单。
// 当前为空：34 省全部单连通（云南孤立单格 (28,24) 已归四川，见 CELL_OWNER_OVERRIDES）。
const ENCLAVE_COMPONENT_WHITELIST = new Set([]);

// 任务 #40③：普通省标签微调 override（hex 形态）。键 adcode → [dx, dy]（整数 SVG 单位，
//   1 单位 = 0.01°）。labelCell 选格器粒度是「格」（行距 0.9°），无法实现小幅位移；
//   override 在 ⑤½ 29 省标签选格完成后应用：落点须仍在自家 label 格六角内（T① 同口径），
//   且不引入任何 hard 冲突（他省放大块 bbox / 他省引线 / 已放标签盒净距 < LABEL_GAP_DEG），
//   违规直接 throw（不静默放宽）。块状形态用 polylabel + 0.1° 绝对晶格选点，无需 override。
const LABEL_SHIFT_OVERRIDES = {
  '150000': [0, 40] // 内蒙古三字标签下移 0.4°（实测 label(10,31) 距 115 格质心 0.58°=6.9px，下移后 0.86°=10.2px，仍稳落自家格六角内）
};

// 任务 #41：普通省标签选格目标点 override（hex 形态，平面度坐标 x=(lon−lon0)·cos35°、
//   y=(latTop−lat)）。候选仍 = 本省全部格，仅把「距全簇质心」的目标点改指；分层冲突
//   评估（hard/soft/d）与硬约束（放大块 bbox / 引线 / 标签盒净距）全走既有逻辑，
//   违规由评估器自动换格。
//   甘肃版图为「Hexi 走廊 + 陇原」两段式：37 格全簇质心 (22.29,15.68) 被 Hexi 21 格
//   拉向西北，标签默认落 Hexi/陇中交界 (16,21)（距陇原段质心 4.84°）；按用户拍板把
//   目标点改指陇原段 16 格（lon≥103°E）质心 (25.92,18.26)，标签移到宁夏下方陇原段
//   中央（预检最优 (20,24)，距陇原段质心 0.57°；并列最近的 (19,24) 撞宁夏标签盒
//   净距 −0.15° 被评估器排除）。
const LABEL_TARGET_OVERRIDES = {
  '620000': [25.92, 18.26] // 甘肃：陇原段 16 格质心（宁夏正下方 9 格质心 (25.98,19.30)）
};
const REPAIR_EPS_DEG = 0.012; // 未量化收敛门槛：比 OVERLAP_EPS_DEG 更严，给量化舍入（实测最多放大 ≈0.006°）留余量
const MERGE_MAX_DEV_DEG = 0.02; // 共享链配对：两条同端点段判定为「同一条省界」的最大几何偏离（度）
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

// ---------- 标签防碰撞工具（任务23，度平面） ----------
/** 标签文本盒：中心 + 半宽半高（中文字数×字号估宽 + 四向边距）。 */
function labelBox(cx, cy, name, fontDeg = LABEL_FONT_DEG) {
  const hw = (name.length * fontDeg) / 2 + LABEL_PAD_DEG;
  const hh = fontDeg / 2 + LABEL_PAD_DEG;
  return { cx, cy, hw, hh, x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
}

function boxOverlap(a, b) {
  return !(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1);
}

/** 两盒净距（度；负 = 相交）：各轴分离量的最大值。任务 #39 F4 标签最小净距用。 */
function boxGap(a, b) {
  return Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1);
}

/** 环组 bbox → 盒形 {x0,y0,x1,y1}（任务 #39 F5：放大块 bbox 作为标签放置硬障碍）。 */
function boxOfRings(rings) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { x0: minX, y0: minY, x1: maxX, y1: maxY };
}

/** 点到环组 bbox 的外部距离（点在 bbox 内 = 0；任务 #30 港澳标签 bbox 容差用）。 */
function bboxOutsideDist(px, py, rings) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return Math.hypot(Math.max(minX - px, 0, px - maxX), Math.max(minY - py, 0, py - maxY));
}

/**
 * 盒与环组（扁平环列表，evenodd）相交判定：
 * 环顶点落盒内 / 盒角在环组内 / 盒边与环边严格相交（共点共边不算）。
 */
function boxHitsRings(bb, rings) {
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x > bb.x0 && x < bb.x1 && y > bb.y0 && y < bb.y1) return true;
    }
  }
  const corners = [
    [bb.x0, bb.y0],
    [bb.x1, bb.y0],
    [bb.x1, bb.y1],
    [bb.x0, bb.y1]
  ];
  for (const [x, y] of corners) {
    if (pointToRingsDist(x, y, rings).inside) return true;
  }
  const edges = [
    [corners[0], corners[1]],
    [corners[1], corners[2]],
    [corners[2], corners[3]],
    [corners[3], corners[0]]
  ];
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      for (const e of edges) {
        if (segsIntersect(ring[j], ring[i], e[0], e[1])) return true;
      }
    }
  }
  return false;
}

/** 盒到线段的距离（0 = 线段穿过盒或端点落盒内）。 */
function boxToSegDist(bb, ax, ay, bx, by) {
  const corners = [
    [bb.x0, bb.y0],
    [bb.x1, bb.y0],
    [bb.x1, bb.y1],
    [bb.x0, bb.y1]
  ];
  const edges = [
    [corners[0], corners[1]],
    [corners[1], corners[2]],
    [corners[2], corners[3]],
    [corners[3], corners[0]]
  ];
  const a = [ax, ay];
  const b = [bx, by];
  for (const e of edges) {
    if (segsIntersect(a, b, e[0], e[1])) return 0;
  }
  for (const [px, py] of [a, b]) {
    if (px > bb.x0 && px < bb.x1 && py > bb.y0 && py < bb.y1) return 0;
  }
  let d = Infinity;
  const samples = [...corners, [bb.cx, bb.y0], [bb.cx, bb.y1], [bb.x0, bb.cy], [bb.x1, bb.cy]];
  for (const [px, py] of samples) {
    d = Math.min(d, pointToSegDist(px, py, ax, ay, bx, by));
  }
  return d;
}

/** 多边形数组（[poly, ...]，每 poly = [outer, ...holes]）压平成环列表。 */
function polyRings(polys) {
  const rings = [];
  for (const poly of polys) for (const ring of poly) rings.push(ring);
  return rings;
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

  // ①½ 手工归属覆盖（任务 #29 用户逐格微调，复验口径）：PIP 之后、强制格/岛屿/
  //    空洞填充之前应用。键 "r,c" → 目标省 adcode；表内格均为已认领格改归属/互换，
  //    不产生新空白格。已由边界诊断确认：
  //    - 青川界 (22,19)：四川侧 6 邻中 4 邻青海（22,20/22,18/21,19/21,18）的石渠
  //      凸出部尖端点状格，嵌在青海青绿色域中 —— 用户所指「绿点」。
  //    - 黔川界 (29,23)：贵州西北角孤立格（格心 103.95°E/26.86°N 威宁西部，
  //      6 邻中川 2 黔 2 滇 2，黔川共享边界上贵州侧最深入的格）—— 用户所指
  //      「绿点」，改归四川。PIP 真值为贵州，按用户指认调整。
  //    - 北京接津：北京原格 (14,33)（偶行）的 SE 右下邻 = (15,33)（tileCenter 实算
  //      与天津 (16,34) 心距 1.000×width、共边）。新格 (15,33) 先从河北划给北京，
  //      原格 (14,33) 挪出后 6 邻 = 5 河北 + 1 北京，按「≥4 邻已认领口径」以多数
  //      邻居（河北）回填，不产生空洞。
  //    - 港澳互换：香港 (34,31) ↔ 澳门 (35,31)，两格互相邻接且各邻广东，互换后
  //      几何结构不变。
  //    - 甘肃孤立绿点 (21,21)（任务 #35①，Ivan hit-test 实证）：颜色 #87a05a 甘肃绿、
  //      格心 SVG(2286,1950)，6 邻 = 青海 4（21,20 / 20,21 / 20,22 / 22,21）+ 四川 2
  //      （21,22 / 22,22），完全嵌在青川之间。**非连通桥**：甘肃簇 38 格 = 主簇 37 + 该
  //      孤立单格（odd-r 6 邻接连通分量数 = 2），改归青海后甘肃主簇 37 格仍单连通，
  //      无需连带调整其他格。上一轮改的 (22,19) 是赭石棕格（已归青海），用户当时看到的
  //      绿点实为本格。
  //    - 云南孤立单格 (28,24)（任务 #39 O1 连通性自检）：金色云南格嵌在川黔之间，
  //      6 邻 = 四川 5 + 贵州 1，同构于 #35① 的甘肃 (21,21)「被异省完全包围的
  //      单格孤立分量」→ 按多数邻省归属四川。云南主簇 30 格仍单连通，四川多
  //      1 格不改变其连通性；总格数 / 无重叠 / 无空洞 / HSV 均不变。
  const CELL_OWNER_OVERRIDES = {
    '22,19': '630000', // 青川界格：归青海（PIP 真值四川石渠，按用户指认）
    '21,21': '630000', // 甘肃孤立绿点：归青海（Ivan hit-test 实证；非连通桥，甘肃主簇不受影响）
    '29,23': '510000', // 黔川界绿点：归四川（PIP 真值贵州威宁，按用户指认）
    '28,24': '510000', // 云南孤立单格：归四川（任务 #39 O1；6 邻 = 川×5 + 黔×1，多数邻省）
    '15,33': '110000', // 北京右下新格：从河北划出（与天津 (16,34) 共边）
    '14,33': '130000', // 北京原格：按多数邻居（5 河北）回填河北
    '34,31': '820000', // 港澳互换：原香港格归澳门
    '35,31': '810000' // 港澳互换：原澳门格归香港
  };
  const overrideLog = [];
  for (const [k, adcode] of Object.entries(CELL_OWNER_OVERRIDES)) {
    const pi = provinces.findIndex((p) => p.adcode === adcode);
    if (pi < 0) throw new Error(`归属覆盖目标省缺失：${adcode}（格 ${k}）`);
    const prev = owner.get(k);
    owner.set(k, pi);
    // prev === undefined：PIP 未认领的海域空白格（澳门 (35,31) 实测如此，其格位
    // 原由 ② 强制格划出）——覆盖即提前定向认领，等价于把强制格落点固定到该格。
    overrideLog.push({
      cell: k,
      from: prev === undefined ? null : provinces[prev].adcode,
      to: adcode
    });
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

  // ③b 陆区空洞填充（反馈 1：IMG_5191 红块中的白色六角空洞）：
  //    未被认领的格满足下列之一即按「已认领邻居多数省」迭代归属，直到收敛——
  //    (a) 外部洪泛不可达（被已认领格封闭包围：封闭小海湾一并填掉）；
  //    (b) 格心落在中国并集内（PIP 漏判的陆地格）；
  //    (c) 已认领邻居 ≥4（开口浅湾的蚕食残留，与自检/单测独立复算口径一致）。
  //    真正的外海（开阔水域）保持空白；台湾/海南 2R 缓冲带不填（保住 ③ 的离岸约束）。
  const chinaOwnerAt = (cx, cy) => {
    for (let i = 0; i < provinces.length; i += 1) {
      if (pointInProvince(cx, cy, provinces[i])) return i;
    }
    return -1;
  };
  const hexAdj = (r, c) => {
    const offs = r % 2
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    const out = [];
    for (const [dr, dc] of offs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
      out.push([nr, nc]);
    }
    return out;
  };
  // 外部洪泛：与栅格边缘空白格 6 连通可达 = 真外海（填充只会减少空白格，洪泛一次即可）
  const outside = new Set();
  {
    const stack = [];
    const pushBlank = (r, c) => {
      const k = key(r, c);
      if (owner.has(k) || outside.has(k)) return;
      outside.add(k);
      stack.push([r, c]);
    };
    for (let r = 0; r < rows; r += 1) {
      pushBlank(r, 0);
      pushBlank(r, cols - 1);
    }
    for (let c = 0; c < cols; c += 1) {
      pushBlank(0, c);
      pushBlank(rows - 1, c);
    }
    while (stack.length) {
      const [r, c] = stack.pop();
      for (const [nr, nc] of hexAdj(r, c)) pushBlank(nr, nc);
    }
  }
  const islandCenters = [];
  for (const [k, i] of owner) {
    if (!islandSet.has(provinces[i].adcode)) continue;
    const [r, c] = parseKey(k);
    islandCenters.push(cellCenter(r, c));
  }
  const nearIsland = (r, c) => {
    const { cx, cy } = cellCenter(r, c);
    return islandCenters.some((o) => Math.hypot(cx - o.cx, cy - o.cy) <= 2 * R + 0.02);
  };
  // 放大块落位海域（SEA_ZONES 矩形）内空白格豁免填充：这些格必须保持空白供京津沪港澳
  // 放大块落位（zone 即「真正的外海」的一部分，视觉上本来就该留白）；渤海湾顶贴岸格若被
  // ≥4 邻口径蚕食，京津放大块会被挤到黄海（引线 >7°，观感不可接受）。自检 ②+ 与单测同步豁免。
  const inSeaZone = (r, c) => {
    const { cx, cy } = cellCenter(r, c);
    const lon = proj.lon0 + cx / proj.COS0;
    const lat = proj.latTop - cy;
    for (const z of Object.values(SEA_ZONES)) {
      if (lon >= z.lon[0] && lon <= z.lon[1] && lat >= z.lat[0] && lat <= z.lat[1]) return true;
    }
    return false;
  };
  // PIP 种子：格心落在中国并集内的空白格（几何属性不随填充变化，一次性判定）
  const pipOwner = new Map();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (owner.has(key(r, c)) || nearIsland(r, c) || inSeaZone(r, c)) continue;
      const { cx, cy } = cellCenter(r, c);
      const pi = chinaOwnerAt(cx, cy);
      if (pi >= 0) pipOwner.set(key(r, c), pi);
    }
  }
  const fillLog = { pip: 0, enclosed: 0, edge: 0, byProv: new Map() };
  const bumpFill = (pi, why) => {
    fillLog[why] += 1;
    fillLog.byProv.set(pi, (fillLog.byProv.get(pi) || 0) + 1);
  };
  const pickMajority = (r, c) => {
    const cnt = new Map();
    for (const [nr, nc] of hexAdj(r, c)) {
      const o = owner.get(key(nr, nc));
      if (o !== undefined) cnt.set(o, (cnt.get(o) || 0) + 1);
    }
    let best = -1;
    let bestN = 0;
    let total = 0;
    for (const [pi, n] of cnt) {
      total += n;
      if (n > bestN) {
        bestN = n;
        best = pi;
      }
    }
    return { best, total };
  };
  let fillProgress = true;
  let fillRounds = 0;
  while (fillProgress && fillRounds < 400) {
    fillRounds += 1;
    fillProgress = false;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const k = key(r, c);
        if (owner.has(k) || nearIsland(r, c) || inSeaZone(r, c)) continue;
        let target = -1;
        let why = null;
        if (pipOwner.has(k)) {
          target = pipOwner.get(k);
          why = 'pip';
        } else {
          const { best, total } = pickMajority(r, c);
          if (!outside.has(k)) {
            // 封闭空洞：有已认领邻居才归属（边缘先填、向中心传播）
            if (best >= 0) {
              target = best;
              why = 'enclosed';
            }
          } else if (total >= 4 && best >= 0) {
            target = best;
            why = 'edge';
          }
        }
        if (target < 0) continue;
        owner.set(k, target);
        bumpFill(target, why);
        fillProgress = true;
      }
    }
  }
  if (fillProgress) throw new Error('陆区空洞填充未收敛（400 轮上限）');
  rebuild();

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
  // 候选格最少（最受限）的省先放；逐级降倍数**收集全部可行方案**，取「5 省引线总和最短」
  // 的一档（平票取更大倍数）：0.6° 栅格下渤海湾顶放不下 2.2× 块（凸分离需与岸格保持
  // 近 (s+1)·R 的中心距），固定 2.2 会把京津放大块挤到黄海（引线 >7°）；降一档即可落回渤海湾。
  const order = [...ENLARGED_ADCODES].sort((a, b) => candLists.get(a).length - candLists.get(b).length);
  let uniformScale = 0;
  let plan = null;
  let bestLeaderSum = Infinity;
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
    if (!ok) continue;
    const leaderSum = [...planNow.values()].reduce((acc, cand) => acc + cand.d, 0);
    if (leaderSum < bestLeaderSum - 1e-9) {
      bestLeaderSum = leaderSum;
      uniformScale = scale;
      plan = planNow;
    }
  }
  if (!plan) {
    throw new Error(
      `放大块落位失败：5 省在倍数 ≥ ${MIN_ENLARGED_SCALE} 下均无可行位置（候选数 ${JSON.stringify(
        [...candLists].map(([k, v]) => [k, v.length])
      )}）`
    );
  }
  // ⑤¾ 放大块落位人工覆盖（任务 #35③，用户 Ivan 浏览器实证）：小格互换（#29）后自动
  //    落位仍按「引线最短」把香港放大块放在左下 (36,30)、澳门放右侧 (35,33)，用户第一眼
  //    看到的带字大块与修复前完全一致。按用户要求整体互换：香港放大块 + 标签在右侧、
  //    澳门在左侧。覆盖格必须仍在候选列表内（SEA_ZONES 内的海域空白格），且在统一倍数下
  //    与全部省格、其他放大块两两不相交，否则 throw（不静默回退，保证产物确定性与自检可解释）。
  const ENLARGED_CELL_OVERRIDES = {
    '810000': { r: 35, c: 33 }, // 香港放大块 + 标签 → 右侧
    '820000': { r: 36, c: 30 } // 澳门放大块 + 标签 → 左侧
  };
  {
    const fixed = [];
    for (const [adcode, cell] of Object.entries(ENLARGED_CELL_OVERRIDES)) {
      const cand = (candLists.get(adcode) || []).find((cd) => cd.r === cell.r && cd.c === cell.c);
      if (!cand) {
        throw new Error(
          `放大块覆盖格不在候选内（须为 SEA_ZONES 内的海域空白格）：${adcode} → ${cell.r},${cell.c}`
        );
      }
      fixed.push([adcode, cand]);
    }
    const others = [...plan.entries()]
      .filter(([adcode]) => !ENLARGED_CELL_OVERRIDES[adcode])
      .map(([adcode, cd]) => ({ cx: cd.cx, cy: cd.cy, rr: R * uniformScale, adcode }));
    const placedFixed = [];
    for (const [adcode, cand] of fixed) {
      if (!fitsAt(cand.cx, cand.cy, uniformScale, [...others, ...placedFixed])) {
        throw new Error(
          `放大块覆盖格不可行（与省格/其他放大块相交）：${adcode} → ${cand.r},${cand.c} @${uniformScale}×`
        );
      }
      placedFixed.push({ cx: cand.cx, cy: cand.cy, rr: R * uniformScale, adcode });
      plan.set(adcode, cand);
    }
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

  // 任务 #39 F5：小省标签在自家放大块六角内微调（labelShift = 整数 SVG 单位偏移，adcode → [dx, dy]）。
  //   声明在 ⑤½ 块外，供 emit / 自检读取。
  const labelShift = new Map();

  // ⑤½ 标签全局防碰撞（任务23 + 任务 #39 F4/F5）：
  //    · F4：盒宽统一改**渲染口径** LABEL_FONT_DEG=0.93（全局唯一常量），标签盒两两不相交；
  //    · F5：5 个放大块的 **bbox** 作硬障碍（bbox ⊇ 六角足迹）。小省标签绑定在自家放大块格上
  //      （T①：label 格 = enlarged 格），故在**自家放大块六角内**微调（labelShift，整数 SVG 单位）
  //      以避开他省放大块 bbox / 他省引线 / 已放标签盒；29 省标签格仍在本省格候选里按分层冲突挑选。
  {
    // 远距回选参数（任务27）：纯避让可能把标签推到离簇质心极远（甘肃 hex 3.97°）——
    // 甘肃被内蒙古/青海环绕，质心附近格 soft=3~4，纯 (hard,soft,d) 序把它推到 3.97° 外。
    // lenient 记录首个 hard=0 且 soft≤上限的候选（候选已按距质心升序，首个即最小 d）；
    // 仅当最终 best 为 hard=0 且 d 超限时启用。实测（v2.5/dev 数据）仅甘肃触发，
    // d 3.970→0.78；广东 1.523 等其余省不受影响。
    const FAR_RECALL_DEG = 2.0;
    const FAR_RECALL_SOFT = 4;
    const leaderSegs = [];
    for (const adcode of ENLARGED_ADCODES) {
      const from = fromCellOf.get(adcode);
      const to = plan.get(adcode);
      const a = cellCenter(from.r, from.c);
      const b = cellCenter(to.r, to.c);
      leaderSegs.push({ adcode, x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy });
    }
    // F5：放大块障碍 = 六角足迹 rings + bbox（bbox 作硬障碍，⊇ 足迹）
    const enlargedHexes = [];
    for (const adcode of ENLARGED_ADCODES) {
      const en = enlarged.get(adcode);
      const { cx, cy } = cellCenter(en.r, en.c);
      const rr = R * en.scale;
      const rings = [hexVerts(cx, cy, rr)];
      enlargedHexes.push({ adcode, rings, box: boxOfRings(rings), cx, cy, rr });
    }
    // 邻格障碍（他省异色格）：全部省格中心，判定时 bbox 预筛。owner 的值是省份索引。
    const grid = [];
    for (const [k, pi] of owner) {
      const [r, c] = parseKey(k);
      const { cx, cy } = cellCenter(r, c);
      grid.push({ cx, cy, pi });
    }
    const placedBoxes = [];
    // 任务 #39 F5：小省标签在自家放大块六角内微调（labelShift = 整数 SVG 单位偏移）。
    //   候选 = 格心 + 整数单位（1 单位 = 0.01°，即渲染端实际落点），中心须仍在自家六角内（T①）；
    //   硬约束 = 他省放大块 bbox / 他省引线净距 / 已放标签盒；取离格心最近的可行偏移。
    for (const adcode of ENLARGED_ADCODES) {
      const si = provinces.findIndex((p) => p.adcode === adcode);
      const e = enlargedHexes.find((x) => x.adcode === adcode);
      const name = provinces[si].name;
      const K = Math.ceil(e.rr * BLOCK_UNIT); // 偏移上限（单位）= 六角外接圆半径
      const cands = [];
      for (let kx = -K; kx <= K; kx += 1) {
        for (let ky = -K; ky <= K; ky += 1) {
          const x = e.cx + kx / BLOCK_UNIT;
          const y = e.cy + ky / BLOCK_UNIT;
          if (!pointToRingsDist(x, y, e.rings).inside) continue;
          cands.push({ kx, ky, x, y, d: Math.hypot(kx, ky) });
        }
      }
      cands.sort((a, b) => a.d - b.d || a.kx - b.kx || a.ky - b.ky);
      let best = null;
      for (const cand of cands) {
        const bb = labelBox(cand.x, cand.y, name);
        let hard = 0;
        for (const o of enlargedHexes) {
          if (o.adcode === adcode) continue;
          if (boxOverlap(bb, o.box)) hard += 1; // F5：他省放大块 bbox
        }
        for (const l of leaderSegs) {
          if (l.adcode === adcode) continue;
          if (boxToSegDist(bb, l.x1, l.y1, l.x2, l.y2) < LEADER_CLEAR_DEG) hard += 1;
        }
        for (const pb of placedBoxes) {
          if (boxGap(bb, pb.box) < LABEL_GAP_DEG) hard += 1;
        }
        if (!best || hard < best.hard || (hard === best.hard && cand.d < best.d - 1e-9)) {
          best = { hard, d: cand.d, kx: cand.kx, ky: cand.ky, box: bb };
        }
        if (best.hard === 0 && best.d === 0) break; // 零偏移即可行（现状）
      }
      if (!best) throw new Error(`A 小省标签无候选：${name}`);
      if (best.hard > 0) {
        throw new Error(`A 小省标签无法避开他省放大块 bbox / 引线 / 标签盒：${name}（hard=${best.hard}）`);
      }
      labelShift.set(adcode, [best.kx, best.ky]);
      placedBoxes.push({ adcode, box: best.box });
    }
    const order = provinces
      .map((p, i) => ({ i, n: (cellsByProv.get(i) || []).length }))
      .filter(({ i }) => !ENLARGED_ADCODES.includes(provinces[i].adcode))
      .sort((a, b) => a.n - b.n || a.i - b.i);
    for (const { i } of order) {
      const p = provinces[i];
      const cells = cellsByProv.get(i) || [];
      if (!cells.length) continue;
      let sx = 0;
      let sy = 0;
      for (const cl of cells) {
        const { cx, cy } = cellCenter(cl.r, cl.c);
        sx += cx;
        sy += cy;
      }
      const gx0 = sx / cells.length;
      const gy0 = sy / cells.length;
      // 任务 #41：标签选格目标点 override（仅甘肃）——候选与评估不变，仅目标点改指
      const tgtOv = LABEL_TARGET_OVERRIDES[p.adcode];
      const gx = tgtOv ? tgtOv[0] : gx0;
      const gy = tgtOv ? tgtOv[1] : gy0;
      const cands = cells
        .map((cl) => {
          const { cx, cy } = cellCenter(cl.r, cl.c);
          return { r: cl.r, c: cl.c, cx, cy, d: Math.hypot(cx - gx, cy - gy) };
        })
        .sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
      let best = null;
      let lenient = null;
      for (const cand of cands) {
        const bb = labelBox(cand.cx, cand.cy, p.name);
        // 分层冲突：hard = 放大块足迹 / 引线 / 已放标签盒（直接遮挡）；soft = 邻省格异色（观感干扰）
        let hard = 0;
        let soft = 0;
        for (const e of enlargedHexes) {
          if (boxOverlap(bb, e.box)) hard += 1; // 任务 #39 F5：放大块 bbox 硬障碍（⊇ 六角足迹）
        }
        for (const l of leaderSegs) {
          if (boxToSegDist(bb, l.x1, l.y1, l.x2, l.y2) < LEADER_CLEAR_DEG) hard += 1;
        }
        for (const pb of placedBoxes) {
          if (boxGap(bb, pb.box) < LABEL_GAP_DEG) hard += 1;
        }
        for (const g of grid) {
          if (g.pi === i) continue;
          if (Math.abs(g.cx - cand.cx) > bb.hw + R || Math.abs(g.cy - cand.cy) > bb.hh + R) continue;
          if (boxHitsRings(bb, [hexVerts(g.cx, g.cy, R)])) soft += 1;
        }
        if (
          !best ||
          hard < best.hard ||
          (hard === best.hard && soft < best.soft) ||
          (hard === best.hard && soft === best.soft && cand.d < best.d - 1e-9)
        ) {
          best = { hard, soft, d: cand.d, r: cand.r, c: cand.c };
        }
        if (!lenient && hard === 0 && soft <= FAR_RECALL_SOFT) {
          lenient = { hard, soft, d: cand.d, r: cand.r, c: cand.c };
        }
        if (best.hard === 0 && best.soft === 0) break; // 候选已按距质心升序，首个零冲突即最优
      }
      if (best.hard === 0 && best.d > FAR_RECALL_DEG && lenient && lenient.d < best.d) {
        best = lenient; // 远距回选：接受 ≤FAR_RECALL_SOFT 个 soft 干扰换回质心附近
      }
      labelCell.set(i, { r: best.r, c: best.c });
      const { cx, cy } = cellCenter(best.r, best.c);
      placedBoxes.push({ adcode: p.adcode, box: labelBox(cx, cy, p.name) });
    }
    // 任务 #40③：普通省标签微调 override（LABEL_SHIFT_OVERRIDES）。落点须仍在自家
    //   label 格六角内（T① 同口径），且不引入任何 hard 冲突（他省放大块 bbox /
    //   他省引线 / 已放标签盒净距 < LABEL_GAP_DEG），违规直接 throw（不静默放宽）。
    //   同时更新 placedBoxes，保证本块内已记录的盒与新落点一致。
    for (const [adcode, [dx, dy]] of Object.entries(LABEL_SHIFT_OVERRIDES)) {
      const si = provinces.findIndex((p) => p.adcode === adcode);
      if (si < 0) throw new Error(`标签微调 override 省缺失：${adcode}`);
      if (ENLARGED_ADCODES.includes(adcode)) continue; // 5 小省由 ⑤½ 求解器处理，不走 override
      const lb = labelCell.get(si);
      const { cx, cy } = cellCenter(lb.r, lb.c);
      const nx = cx + dx / BLOCK_UNIT;
      const ny = cy + dy / BLOCK_UNIT;
      if (!pointToRingsDist(nx, ny, [hexVerts(cx, cy, R)]).inside) {
        throw new Error(`标签微调 override 落出自家格六角：${provinces[si].name}（${adcode}）`);
      }
      const nb = labelBox(nx, ny, provinces[si].name);
      for (const e of enlargedHexes) {
        if (e.adcode === adcode) continue;
        if (boxOverlap(nb, e.box)) {
          throw new Error(`标签微调 override 压他省放大块 bbox：${provinces[si].name} → ${e.adcode}`);
        }
      }
      for (const l of leaderSegs) {
        if (l.adcode === adcode) continue;
        if (boxToSegDist(nb, l.x1, l.y1, l.x2, l.y2) < LEADER_CLEAR_DEG) {
          throw new Error(`标签微调 override 距他省引线 < ${LEADER_CLEAR_DEG}°：${provinces[si].name} → ${l.adcode}`);
        }
      }
      for (const pb of placedBoxes) {
        if (pb.adcode === adcode) continue;
        if (boxGap(nb, pb.box) < LABEL_GAP_DEG) {
          throw new Error(
            `标签微调 override 净距 ${boxGap(nb, pb.box).toFixed(3)}° < ${LABEL_GAP_DEG}°：${provinces[si].name} × ${pb.adcode}`
          );
        }
      }
      labelShift.set(adcode, [dx, dy]);
      const pbi = placedBoxes.findIndex((b) => b.adcode === adcode);
      if (pbi >= 0) placedBoxes[pbi].box = nb;
    }
  }

  return {
    owner,
    cellsByProv,
    labelCell,
    labelShift,
    polylabelOf,
    enlarged,
    leader,
    rows,
    cols,
    forced,
    islandMoves,
    enlargedLog,
    fillLog,
    overrideLog
  };
}

/**
 * 每省省界外轮廓（d 字符串）：该省全部格的边集合中去掉同省共享边（出现 2 次的边），
 * 剩余边界边（含跨省边——两省轮廓自然贴合）拼成闭合环（反馈 5：省市界线清晰）。
 * 坐标 = 度 × BLOCK_UNIT（整数），与 C 形态 d 同一 SVG 用户单位体系；渲染端以 fill=none
 * 描边画省界，不会描出同省内部六角线（IMG_5191 黑缝根治）。
 * 六角栅格每顶点由 3 个格共享：同省 3 格 → 3 边全内部；2 同 1 异 / 1 同 2 异 →
 * 边界边顶点度数恒为 2，拼环必闭合；含洞省（河北围京津）产出外环+洞环多子路径。
 */
function buildHexOutlines(hex, provinces) {
  const R = HEX_EDGE_DEG;
  const VQ = 1e6; // 顶点键量化（度空间 1e-6°≈0.1m；共享边两侧顶点浮点噪声 ~1e-15°，键恒一致）
  const vkey = (x, y) => `${Math.round(x * VQ)},${Math.round(y * VQ)}`;
  const outlines = new Map();
  const stats = [];
  for (let i = 0; i < provinces.length; i += 1) {
    const cells = hex.cellsByProv.get(i) || [];
    if (cells.length === 0) throw new Error(`outline：${provinces[i].name} 零格`);
    const edges = new Map(); // ekey -> { ax, ay, ka, kb, n }
    const vpos = new Map(); // vkey -> [x, y] 度空间实际坐标（首见）
    for (const cl of cells) {
      const { cx, cy } = tileCenter(cl, R);
      const vs = [];
      for (let vi = 0; vi < 6; vi += 1) {
        const angle = (Math.PI / 180) * (60 * vi - 90);
        const vx = cx + R * Math.cos(angle);
        const vy = cy + R * Math.sin(angle);
        vs.push([vx, vy]);
        const vk = vkey(vx, vy);
        if (!vpos.has(vk)) vpos.set(vk, [vx, vy]);
      }
      for (let vi = 0; vi < 6; vi += 1) {
        const a = vs[vi];
        const b = vs[(vi + 1) % 6];
        const ka = vkey(a[0], a[1]);
        const kb = vkey(b[0], b[1]);
        const ekey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const e = edges.get(ekey);
        if (e) e.n += 1;
        else edges.set(ekey, { ax: a[0], ay: a[1], ka, kb, n: 1 });
      }
    }
    const boundary = [];
    for (const e of edges.values()) {
      if (e.n === 1) boundary.push(e);
      else if (e.n > 2) throw new Error(`outline：${provinces[i].name} 边被 ${e.n} 格共享（不可能）`);
    }
    // 拼环：每个顶点恰有 2 条边界边
    const byV = new Map();
    boundary.forEach((e, ei) => {
      for (const vk of [e.ka, e.kb]) {
        if (!byV.has(vk)) byV.set(vk, []);
        byV.get(vk).push(ei);
      }
    });
    const used = new Uint8Array(boundary.length);
    const rings = [];
    for (let s = 0; s < boundary.length; s += 1) {
      if (used[s]) continue;
      const pts = [boundary[s].ka];
      let end = boundary[s].kb;
      used[s] = 1;
      let guard = 0;
      while (end !== pts[0] && guard++ <= boundary.length) {
        pts.push(end);
        let nxt = -1;
        for (const x of byV.get(end) || []) {
          if (!used[x]) {
            nxt = x;
            break;
          }
        }
        if (nxt < 0) throw new Error(`outline：${provinces[i].name} 轮廓链未闭合`);
        const e = boundary[nxt];
        used[nxt] = 1;
        end = e.ka === end ? e.kb : e.ka;
      }
      if (end !== pts[0]) throw new Error(`outline：${provinces[i].name} 轮廓环未闭合`);
      rings.push(pts);
    }
    const toXY = (vk) => {
      const [x, y] = vpos.get(vk);
      return `${Math.round(x * BLOCK_UNIT)},${Math.round(y * BLOCK_UNIT)}`;
    };
    const d = rings.map((pts) => `M${pts.map(toXY).join('L')}Z`).join('');
    if (!d) throw new Error(`outline：${provinces[i].name} 空轮廓`);
    outlines.set(provinces[i].adcode, d);
    stats.push({ adcode: provinces[i].adcode, name: provinces[i].name, rings: rings.length, edges: boundary.length });
  }
  return { outlines, stats };
}

// ---------- C 块状拼接 ----------
/** 拓扑保持简化：以共享顶点建 arc，每条 arc 只 DP 一次并回填给所有共享省。 */
function buildBlockLayout(provinces, proj) {
  const vKey = (pt) => `${pt[0]},${pt[1]}`; // 原始经纬度（数据源内共享顶点数值严格相等）
  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

  // ⓪ 环清洗：源数据存在「相邻重复顶点」（[v, v]），会把顶点出现次数翻倍，并制造出
  //    「首尾同 key 的假闭合段」。这里按环去掉连续重复点与闭合尾点（环改用循环下标）。
  const provRings = provinces.map((p) =>
    p.rawPolygons.map((rawPoly, pi) =>
      rawPoly.map((srcRaw, ri) => {
        const srcProj = p.polygons[pi][ri];
        let n = srcRaw.length;
        if (n > 1 && vKey(srcRaw[0]) === vKey(srcRaw[n - 1])) n -= 1;
        const keep = [];
        for (let k = 0; k < n; k += 1) {
          if (keep.length && vKey(srcRaw[keep[keep.length - 1]]) === vKey(srcRaw[k])) continue;
          keep.push(k);
        }
        while (keep.length > 1 && vKey(srcRaw[keep[0]]) === vKey(srcRaw[keep[keep.length - 1]])) keep.pop();
        return { raw: keep.map((k) => srcRaw[k]), proj: keep.map((k) => srcProj[k]) };
      })
    )
  );

  // ① 顶点 → 省集合 + 在所有保留环中出现的总次数 occ
  //    occ ≥ 3 = 该顶点被 3 个以上的环共用（三省交汇点 / 同省多环自接触 / 环自触），
  //    必须切分，否则一条 arc 会横跨两条不同边界（例如河北主环 + 北三县飞地环在同一点
  //    与天津相接，若不切，天津一侧会把两条边界连成一条 arc，河北一侧却是两条）。
  const vertProvs = new Map();
  const occ = new Map();
  for (let i = 0; i < provRings.length; i += 1) {
    for (const poly of provRings[i]) {
      for (const ring of poly) {
        for (const pt of ring.raw) {
          const k = vKey(pt);
          let s = vertProvs.get(k);
          if (!s) {
            s = new Set();
            vertProvs.set(k, s);
          }
          s.add(i);
          occ.set(k, (occ.get(k) || 0) + 1);
        }
      }
    }
  }

  // ② 切点：本地规则 + **全局化**
  //    本地规则：occ(v) ≥ 3，或 |S(v)| ≥ 2 且相邻顶点的省集合与 S(v) 不同。
  //    全局化：任一环判为切点的顶点，在**所有**包含它的环里都切 —— 这是「共享省界两侧
  //    切点一致」的关键。逐环本地判定会让同一条省界在两省里被切成不同的段，arc key
  //    因此失配，两侧各自生成单省 arc 并各自 DP → 省界开缝（#751 QA 复验的 P1 缺陷）。
  const cutKeys = new Set();
  for (let i = 0; i < provRings.length; i += 1) {
    for (const poly of provRings[i]) {
      for (const ring of poly) {
        const n = ring.raw.length;
        if (n === 0) continue;
        const sets = ring.raw.map((pt) => vertProvs.get(vKey(pt)));
        for (let k = 0; k < n; k += 1) {
          const key = vKey(ring.raw[k]);
          if ((occ.get(key) || 0) >= 3) {
            cutKeys.add(key);
            continue;
          }
          const s = sets[k];
          if (s.size < 2) continue;
          const prev = sets[(k - 1 + n) % n];
          const next = sets[(k + 1) % n];
          if (!sameSet(s, prev) || !sameSet(s, next)) cutKeys.add(key);
        }
      }
    }
  }

  // ③ 按切点把每个环切成段（段 = 相邻两切点之间的顶点序列，含两端）
  const ringSegs = provRings.map((polys) => polys.map((rings) => rings.map(() => [])));
  const allSegs = [];
  for (let i = 0; i < provRings.length; i += 1) {
    for (let pi = 0; pi < provRings[i].length; pi += 1) {
      for (let ri = 0; ri < provRings[i][pi].length; ri += 1) {
        const ring = provRings[i][pi][ri];
        const n = ring.raw.length;
        if (n === 0) continue;
        const cuts = [];
        for (let k = 0; k < n; k += 1) if (cutKeys.has(vKey(ring.raw[k]))) cuts.push(k);
        const lists = [];
        if (cuts.length <= 1) {
          const c0 = cuts.length === 1 ? cuts[0] : 0;
          const idxs = [];
          for (let k = 0; k <= n; k += 1) idxs.push((c0 + k) % n);
          lists.push(idxs);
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
            lists.push(idxs);
          }
        }
        for (const idxs of lists) {
          const rawKeys = idxs.map((k) => vKey(ring.raw[k]));
          const pts = idxs.map((k) => ring.proj[k]);
          // cover：整段**所有**顶点都与该外省共享 → 这一段确实落在该省界上
          const any = new Set();
          for (const k of rawKeys) for (const p of vertProvs.get(k)) if (p !== i) any.add(p);
          const cover = [...any].filter((c) => rawKeys.every((k) => vertProvs.get(k).has(c)));
          const seg = { i, pi, ri, rawKeys, pts, cover, arcKey: null, origIdx: null };
          ringSegs[i][pi][ri].push(seg);
          allSegs.push(seg);
        }
      }
    }
  }

  // ④ 共享省界配对 → 规范 arc
  //    旧实现拿「端点 + 中间顶点串逐字相同」当 arc key。源数据里同一条省界在两省的
  //    中间顶点采样常常不同（一侧 4 个点、另一侧 2 个点），key 因此失配 → 两侧各自
  //    生成单省 arc → 各自 DP / 各自加锚点 / 各自量化 → 省界开缝（#751 QA 复验 P1）。
  //    新实现：同端点对的段按「cover 互指 + 几何偏离最小」贪心配对，配对后只建**一条**
  //    规范 arc（取顶点数较多的那段作参考），两侧省都拿到**同一组顶点**（方向相反）。
  //    之后 DP / 锚点 / 容差减半 / 量化全部只作用于共享 arc，两侧永远逐点一致。
  const projectOnSeg = (p, a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return { d: Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)), t };
  };
  const distToPolyline = (p, line) => {
    let best = Infinity;
    for (let u = 0; u + 1 < line.length; u += 1) {
      const d = projectOnSeg(p, line[u], line[u + 1]).d;
      if (d < best) best = d;
    }
    return best;
  };
  const polylineDev = (A, B) => {
    let m = 0;
    for (const p of A) m = Math.max(m, distToPolyline(p, B));
    for (const p of B) m = Math.max(m, distToPolyline(p, A));
    return m;
  };
  const sameKeySet = (A, B) => {
    if (A.rawKeys.length !== B.rawKeys.length) return false;
    const s = new Set(A.rawKeys);
    return B.rawKeys.every((k) => s.has(k));
  };
  const segDev = (A, B) => (sameKeySet(A, B) ? 0 : polylineDev(A.pts, B.pts));
  const ptDist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

  // 开放段按**无序端点对**分组；闭合段（首尾同 key）统一进一个桶（起点可能不同）。
  const openGroups = new Map();
  const closedBucket = [];
  for (const s of allSegs) {
    const a = s.rawKeys[0];
    const b = s.rawKeys[s.rawKeys.length - 1];
    if (a === b) {
      closedBucket.push(s);
      continue;
    }
    const gk = a <= b ? `${a}~${b}` : `${b}~${a}`;
    if (!openGroups.has(gk)) openGroups.set(gk, []);
    openGroups.get(gk).push(s);
  }

  const pairs = [];
  const pairIn = (list) => {
    const shared = list.filter((s) => s.cover.length > 0);
    const cands = [];
    for (let x = 0; x < shared.length; x += 1) {
      for (let y = x + 1; y < shared.length; y += 1) {
        const A = shared[x];
        const B = shared[y];
        if (A.i === B.i) continue;
        if (!A.cover.includes(B.i) || !B.cover.includes(A.i)) continue;
        const dev = segDev(A, B);
        if (dev > MERGE_MAX_DEV_DEG) continue;
        cands.push({ x, y, dev });
      }
    }
    cands.sort((p, q) => p.dev - q.dev);
    const used = new Set();
    for (const c of cands) {
      if (used.has(c.x) || used.has(c.y)) continue;
      used.add(c.x);
      used.add(c.y);
      pairs.push([shared[c.x], shared[c.y]]);
    }
  };
  for (const list of openGroups.values()) pairIn(list);
  pairIn(closedBucket);

  const arcs = new Map(); // arcKey → { points, provs: Set, anchors: Set, simplified, origToNew }
  let arcSeq = 0;
  /**
   * 用 members 的并集建一条规范 arc：参考段 = 顶点数最多者，其余成员**独有**的顶点
   * 按其在参考折线上的投影位置插入；随后所有成员都拿**整条 arc**（方向 / 旋转按各自
   * 环的走向对齐），因此两侧省的边界顶点序列逐点一致。
   */
  const registerArc = (members) => {
    const ref = members.reduce((m, s) => (s.rawKeys.length > m.rawKeys.length ? s : m), members[0]);
    const closed = ref.rawKeys[0] === ref.rawKeys[ref.rawKeys.length - 1];
    const refLen = closed ? ref.rawKeys.length - 1 : ref.rawKeys.length;
    const items = [];
    const seen = new Set();
    for (let t = 0; t < refLen; t += 1) {
      seen.add(ref.rawKeys[t]);
      items.push({ key: ref.rawKeys[t], pos: t, pt: ref.pts[t] });
    }
    for (const s of members) {
      if (s === ref) continue;
      const sClosed = s.rawKeys[0] === s.rawKeys[s.rawKeys.length - 1];
      const sLen = sClosed ? s.rawKeys.length - 1 : s.rawKeys.length;
      for (let t = 0; t < sLen; t += 1) {
        const k = s.rawKeys[t];
        if (seen.has(k)) continue;
        seen.add(k);
        const p = s.pts[t];
        let best = Infinity;
        let bestPos = 0;
        for (let u = 0; u + 1 < ref.pts.length; u += 1) {
          const r = projectOnSeg(p, ref.pts[u], ref.pts[u + 1]);
          if (r.d < best) {
            best = r.d;
            bestPos = u + r.t;
          }
        }
        items.push({ key: k, pos: bestPos, pt: p });
      }
    }
    items.sort((x, y) => x.pos - y.pos);
    const points = items.map((it) => it.pt);
    if (closed) points.push(points[0]); // 闭合 arc 补回尾点（与首点严格相等）
    const n = points.length;
    const L = closed ? n - 1 : n;
    const keyIdx = new Map();
    for (let t = 0; t < L; t += 1) if (!keyIdx.has(items[t].key)) keyIdx.set(items[t].key, t);

    const ak = `A${arcSeq++}`;
    const arc = { points, provs: new Set(), anchors: new Set(), simplified: null, origToNew: null, closed };
    arcs.set(ak, arc);

    for (const s of members) {
      arc.provs.add(s.i);
      s.arcKey = ak;
      if (s === ref) {
        s.origIdx = Array.from({ length: n }, (_, t) => t);
        continue;
      }
      // 起点：段首顶点在规范 arc 中的下标（开放段必命中端点；闭合段取最近点）
      let startIdx = keyIdx.get(s.rawKeys[0]);
      if (startIdx === undefined) {
        let bd = Infinity;
        startIdx = 0;
        for (let t = 0; t < L; t += 1) {
          const d = ptDist(s.pts[0], points[t]);
          if (d < bd) {
            bd = d;
            startIdx = t;
          }
        }
      }
      let dir;
      if (!closed) {
        dir = startIdx === 0 ? 1 : -1;
      } else {
        // 闭合段：用「最近点下标单调性」判正反
        const sLen = s.rawKeys.length - 1;
        const circ = (x, y) => {
          const d = Math.abs(x - y) % L;
          return Math.min(d, L - d);
        };
        let sf = 0;
        let sb = 0;
        for (let t = 0; t < sLen; t += 1) {
          let bd = Infinity;
          let bi = 0;
          for (let u = 0; u < L; u += 1) {
            const d = ptDist(s.pts[t], points[u]);
            if (d < bd) {
              bd = d;
              bi = u;
            }
          }
          sf += circ(bi, (startIdx + t) % L);
          sb += circ(bi, (((startIdx - t) % L) + L) % L);
        }
        dir = sf <= sb ? 1 : -1;
      }
      const origIdx = [];
      for (let t = 0; t < n; t += 1) {
        if (!closed) origIdx.push(dir === 1 ? t : n - 1 - t);
        else origIdx.push((((startIdx + dir * t) % L) + L) % L);
      }
      s.origIdx = origIdx;
    }
    return ak;
  };

  for (const [A, B] of pairs) registerArc([A, B]);
  const brokenSegs = []; // 未配对但 cover≠∅ 的共享段（诊断用；理想为 0）
  for (const s of allSegs) {
    if (s.arcKey) continue;
    registerArc([s]);
    if (s.cover.length > 0) brokenSegs.push(s);
  }

  // provArcs[i][polyIdx][ringIdx] = [{ arcKey, origIdx }]
  const provArcs = ringSegs.map((polys) =>
    polys.map((rings) => rings.map((segs) => segs.map((s) => ({ arcKey: s.arcKey, origIdx: s.origIdx }))))
  );

  // ⑤ 每条 arc 只 DP 一次（保留原始下标映射，回填时两侧省拿到同一组简化顶点）
  //    支持「锚点」（arc.anchors）：被锚住的原始顶点在 DP 中强制保留，用于在重叠处
  //    局部恢复原始形状而不必把整条 arc 的容差减半（否则顶点数与体积爆炸）。
  const simplifyArc = (arc, tol) => {
    const n = arc.points.length;
    // 容差上限 = 本 arc 自身尺度（bbox 对角线）的 1/4：否则极小 arc（飞地 / 岛屿 / 洞的
    // 边界）会被 DP 压成一条线段甚至一个点，整块几何被**静默删除**（量化后 <3 个不同点
    // → 子路径丢弃）。arc 是共享的，两侧省同步受益，不因此开缝。
    const abb = bboxOf(arc.points);
    const span = Math.hypot(abb.maxX - abb.minX, abb.maxY - abb.minY);
    const tolEff = Math.min(tol, span * 0.25);
    const stops = [0, n - 1];
    for (const a of arc.anchors) if (a > 0 && a < n - 1) stops.push(a);
    stops.sort((x, y) => x - y);
    const uniq = [];
    for (const s of stops) if (uniq.length === 0 || uniq[uniq.length - 1] !== s) uniq.push(s);
    const kept = [];
    for (let s = 0; s < uniq.length - 1; s += 1) {
      const a = uniq[s];
      const b = uniq[s + 1];
      const sub = douglasPeuckerIdx(arc.points.slice(a, b + 1), tolEff);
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

  // ⑥ 回填重建各省环（共享 arc 两侧拿到同一顶点序列 → 不开缝、不重叠）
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

  // ⑦ 收敛循环：极小省钳制 + 简化越界修复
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

  // ⑧ 标签：简化后最大环的 polylabel（保证落在简化后的块内）
  const blockLabel = new Map();
  for (let i = 0; i < provinces.length; i += 1) {
    blockLabel.set(i, polylabel(largestPolyOf(blockPolys[i])));
  }

  // ⑨ 放大块：该省简化形状等比放大至最长边 ENLARGED_BLOCK_SIZE_DEG，落在海域空白处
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

  // ⑩ 共享省对（配色共边关系用）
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

  // ⑨½ 标签全局防碰撞（任务23 + 任务 #39 F4/F5）：
  //    · F4：盒宽统一改**渲染口径** LABEL_FONT_DEG=0.93（全局唯一常量）→ **所有标签盒两两不相交**
  //      （含京津；原 BOX_EXEMPT_PAIRS 豁免已解除，无解直接 throw，不静默放宽）；
  //    · F5：5 个放大块的 **bbox** 作硬障碍（bbox ⊇ 足迹）。小省标签因此可离开自家块
  //      （澳门下移/左移、京津错位），但中心须满足 T①：落在自家放大块内，或距其 bbox
  //      ≤ ENLARGED_LABEL_BBOX_TOL_DEG；标签离块后自家引线不得穿字。
  //    放置顺序：5 小省先放（海域，受 T① 容差约束），再按面积升序放 29 省（陆上，可避让）。
  //    硬约束 = 他省放大块 bbox / 他省引线净距 / 已放标签盒 / 自家引线（仅离块时）；
  //    软约束 = 他省块（异色遮挡）。
  //    港澳一对：澳门先放，香港后放并附加「香港盒左缘 ≥ 澳门盒右缘 + HKMO_LABEL_GAP_DEG」；
  //    京津一对：北京先放、天津后放；天津无解则回退换下一个北京候选（上限 PAIR_BACKTRACK_MAX）。
  {
    const leaderSegs = [...enlargedLeader].map(([adcode, ld]) => ({
      adcode,
      x1: ld.from[0],
      y1: ld.from[1],
      x2: ld.to[0],
      y2: ld.to[1]
    }));
    // F5：放大块障碍 = 足迹环 + bbox（bbox 作硬障碍，⊇ 足迹）
    const enlargedObstacles = [...enlargedBlocks].map(([adcode, en]) => ({
      adcode,
      rings: en.poly,
      box: boxOfRings(en.poly)
    }));
    const provRings = provinces.map((_, j) => polyRings(blockPolys[j]));
    const placedBoxes = [];
    const STEP = 0.1; // 29 省内网格采样步长（度）
    const SMALL_STEP = 0.01; // 5 小省外扩网格步长（度，= 量化粒度 1/BLOCK_UNIT）
    const PAIR_BACKTRACK_MAX = 200; // 成对放置回退上限（A 候选数）
    const SMALL_SCAN_MAX = 5000; // 小省候选扫描上限（按距块中心升序）
    // 远距回选参数（任务27）：同 ⑤½——甘肃块形态形状碎（走廊细条+凹形边界），
    // 全省网格采样内不存在 soft≤1 的盒位置，纯避让把它推到距质心 2.46°；
    // 接受 ≤2 个他省块干扰换回 hard=0 的最近候选（实测 d 2.461→0.42）。
    const FAR_RECALL_DEG = 0.6;
    const FAR_RECALL_SOFT = 2;
    // 面积加权质心（度平面，多边形洞环以负面积并入）：polylabel 是「最大内切圆心」，
    // 对内蒙古/西藏这类多部件/细长省可能落在宽阔部（呼伦贝尔/藏北）而非视觉中央，
    // 任务23 要求「尽量居中」故改用质心作目标。
    const centroidOf = (polys) => {
      let A = 0;
      let X = 0;
      let Y = 0;
      for (const poly of polys) {
        for (let k = 0; k < poly.length; k += 1) {
          const ring = poly[k];
          let a = 0;
          let cx = 0;
          let cy = 0;
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
            a += cross;
            cx += (ring[j][0] + ring[i][0]) * cross;
            cy += (ring[j][1] + ring[i][1]) * cross;
          }
          a /= 2;
          const s = k === 0 ? 1 : -1; // 洞环以负面积并入
          A += s * a;
          X += s * a * (a ? cx / (6 * a) : ring[0][0]);
          Y += s * a * (a ? cy / (6 * a) : ring[0][1]);
        }
      }
      return { x: X / A, y: Y / A };
    };

    /**
     * 候选评估：hard = 他省放大块 bbox（F5）/ 他省引线净距 / 已放标签盒 / 自家引线（标签离块时）；
     * soft = 他省块（异色遮挡）。onBlock = 标签中心是否仍在自家放大块内。
     */
    const evalCand = (i, x, y, onBlock) => {
      const p = provinces[i];
      const bx = labelBox(x, y, p.name);
      let hard = 0;
      let soft = 0;
      for (const e of enlargedObstacles) {
        if (e.adcode === p.adcode) continue;
        if (boxOverlap(bx, e.box)) hard += 1; // F5：放大块 bbox 硬障碍
      }
      for (const l of leaderSegs) {
        if (l.adcode === p.adcode) continue;
        if (boxToSegDist(bx, l.x1, l.y1, l.x2, l.y2) < LEADER_CLEAR_DEG) hard += 1;
      }
      for (const pb of placedBoxes) {
        if (boxGap(bx, pb.box) < LABEL_GAP_DEG) hard += 1;
      }
      // 自家引线：标签中心仍在自家放大块内 → 允许压线（现状：标签画在块上、引线止于块中心）；
      // 标签离块后引线不得穿字（净距同他省引线）。
      const own = leaderSegs.find((l) => l.adcode === p.adcode);
      if (own && !onBlock && boxToSegDist(bx, own.x1, own.y1, own.x2, own.y2) < LEADER_CLEAR_DEG) {
        hard += 1;
      }
      for (let j = 0; j < provinces.length; j += 1) {
        if (j === i) continue;
        const ob = blockBbox[j];
        if (bx.x1 < ob.minX || bx.x0 > ob.maxX || bx.y1 < ob.minY || bx.y0 > ob.maxY) continue;
        if (boxHitsRings(bx, provRings[j])) soft += 1;
      }
      return { hard, soft, x, y, box: bx };
    };

    /** 5 小省候选：自家放大块 bbox 外扩 TOL 的 0.01° 网格，中心须满足 T①；按距块中心升序。 */
    const smallCandsOf = (i) => {
      const p = provinces[i];
      const en = enlargedBlocks.get(p.adcode);
      const bb = boxOfRings(en.poly);
      const TOL = ENLARGED_LABEL_BBOX_TOL_DEG;
      const nx = Math.round((bb.x1 - bb.x0 + 2 * TOL) / SMALL_STEP);
      const ny = Math.round((bb.y1 - bb.y0 + 2 * TOL) / SMALL_STEP);
      const cands = [];
      for (let kx = 0; kx <= nx; kx += 1) {
        const x = bb.x0 - TOL + kx * SMALL_STEP;
        for (let ky = 0; ky <= ny; ky += 1) {
          const y = bb.y0 - TOL + ky * SMALL_STEP;
          const inside = pointToRingsDist(x, y, en.poly).inside;
          // T①：中心落在自家放大块内，或距其 bbox ≤ 容差
          const outside = Math.hypot(Math.max(bb.x0 - x, 0, x - bb.x1), Math.max(bb.y0 - y, 0, y - bb.y1));
          if (!inside && outside > TOL + 1e-9) continue;
          cands.push({ x, y, inside, d: Math.hypot(x - en.center[0], y - en.center[1]) });
        }
      }
      cands.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
      return cands;
    };

    /** 可行候选（hard = 0），保持距块中心升序。 */
    const feasibleOf = (i, cands) => {
      const out = [];
      for (const cand of cands) {
        const ev = evalCand(i, cand.x, cand.y, cand.inside);
        if (ev.hard === 0) out.push({ ...ev, d: cand.d });
      }
      return out;
    };

    /** 在可行候选里挑最优：soft 最小优先，其次距块中心最近（扫描上限 SMALL_SCAN_MAX）。 */
    const pickFromFeasible = (list) => {
      let best = null;
      const n = Math.min(list.length, SMALL_SCAN_MAX);
      for (let k = 0; k < n; k += 1) {
        const c = list[k];
        if (!best || c.soft < best.soft || (c.soft === best.soft && c.d < best.d - 1e-9)) best = c;
        if (best.soft === 0) break;
      }
      return best;
    };

    /** 成对放置：A 取最近可行（无解则回退下一个 A 候选），B 在 A 落定后取最优可行。 */
    const placePair = (adA, adB, pairOk) => {
      const iA = provinces.findIndex((p) => p.adcode === adA);
      const iB = provinces.findIndex((p) => p.adcode === adB);
      const fA = feasibleOf(iA, smallCandsOf(iA));
      const fB = feasibleOf(iB, smallCandsOf(iB));
      if (!fA.length) throw new Error(`C 小省标签无候选：${provinces[iA].name}`);
      let tried = 0;
      for (const ca of fA) {
        tried += 1;
        if (tried > PAIR_BACKTRACK_MAX) break;
        const pickB = pickFromFeasible(fB.filter((cb) => pairOk(ca.box, cb.box)));
        if (!pickB) continue;
        blockLabel.set(iA, { x: ca.x, y: ca.y });
        blockLabel.set(iB, { x: pickB.x, y: pickB.y });
        placedBoxes.push({ adcode: adA, box: ca.box });
        placedBoxes.push({ adcode: adB, box: pickB.box });
        return;
      }
      throw new Error(`C 小省标签成对放置失败：${provinces[iA].name}/${provinces[iB].name}（回退 ${tried} 次）`);
    };

    // 5 小省先放：港澳一对（澳门先、香港后带净隙）、京津一对（北京先、天津后）、上海单独
    placePair('820000', '810000', (moBox, hkBox) => hkBox.x0 >= moBox.x1 + HKMO_LABEL_GAP_DEG - 1e-9);
    placePair('110000', '120000', (aBox, bBox) => boxGap(aBox, bBox) >= LABEL_GAP_DEG);
    {
      const iS = provinces.findIndex((p) => p.adcode === '310000');
      const pick = pickFromFeasible(feasibleOf(iS, smallCandsOf(iS)));
      if (!pick) throw new Error('C 小省标签无候选：上海');
      blockLabel.set(iS, { x: pick.x, y: pick.y });
      placedBoxes.push({ adcode: '310000', box: pick.box });
    }

    // 29 省按面积升序：候选 = 本省块内 0.1° 网格（evenodd 全环 PIP，含河北洞环语义）
    const order = provinces
      .map((p, i) => ({ i, area: provinceArea(blockPolys[i]) }))
      .filter(({ i }) => !ENLARGED_ADCODES.includes(provinces[i].adcode))
      .sort((a, b) => a.area - b.area || a.i - b.i);
    for (const { i } of order) {
      const p = provinces[i];
      const regionRings = provRings[i];
      const regionBb = blockBbox[i];
      const target = centroidOf(blockPolys[i]); // 面积加权质心（尽量居中）
      // 候选晶格锚定在**绝对坐标**（与字宽无关）：改 LABEL_FONT_DEG 时只有真被约束推开的标签
      // 才会移动，不会因「网格起点 = bbox + 半盒宽」而让 34 省标签整体漂移（#39 F4 可审计性）。
      const collect = (step) => {
        const out = [];
        const x0 = Math.ceil((regionBb.minX - 1e-9) / step) * step;
        const y0 = Math.ceil((regionBb.minY - 1e-9) / step) * step;
        for (let x = x0; x <= regionBb.maxX + 1e-9; x += step) {
          for (let y = y0; y <= regionBb.maxY + 1e-9; y += step) {
            if (!pointToRingsDist(x, y, regionRings).inside) continue;
            out.push({ x, y, d: Math.hypot(x - target.x, y - target.y) });
          }
        }
        return out;
      };
      let cands = collect(STEP);
      if (!cands.length) cands = collect(STEP / 10); // 退化：区域太窄，0.1° 晶格无落点
      cands.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
      let best = null;
      let lenient = null;
      for (const cand of cands) {
        const ev = evalCand(i, cand.x, cand.y, true);
        if (
          !best ||
          ev.hard < best.hard ||
          (ev.hard === best.hard && ev.soft < best.soft) ||
          (ev.hard === best.hard && ev.soft === best.soft && cand.d < best.d - 1e-9)
        ) {
          best = { hard: ev.hard, soft: ev.soft, d: cand.d, x: cand.x, y: cand.y };
        }
        if (!lenient && ev.hard === 0 && ev.soft <= FAR_RECALL_SOFT) {
          lenient = { hard: ev.hard, soft: ev.soft, d: cand.d, x: cand.x, y: cand.y };
        }
        if (best.hard === 0 && best.soft === 0) break;
      }
      if (best && best.hard === 0 && best.d > FAR_RECALL_DEG && lenient && lenient.d < best.d) {
        best = lenient; // 远距回选：接受 ≤FAR_RECALL_SOFT 个 soft 干扰换回目标点附近
      }
      if (!best) {
        // 双重退化：网格未命中任何 PIP 点（理论上不可能）→ 直接落在目标点
        best = { hard: Infinity, soft: 0, d: 0, x: target.x, y: target.y };
      }
      blockLabel.set(i, { x: best.x, y: best.y });
      placedBoxes.push({ adcode: p.adcode, box: labelBox(best.x, best.y, p.name) });
    }

    // 终检（F4/F5）：标签盒两两不相交 + 不压他省放大块 bbox；违规直接 throw（不静默放宽）。
    const allBoxes = provinces.map((p, i) => {
      const lb = blockLabel.get(i);
      return { adcode: p.adcode, name: p.name, box: labelBox(lb.x, lb.y, p.name) };
    });
    for (let a = 0; a < allBoxes.length; a += 1) {
      for (let b = a + 1; b < allBoxes.length; b += 1) {
        if (boxGap(allBoxes[a].box, allBoxes[b].box) < LABEL_GAP_DEG) {
          throw new Error(
            `C 标签盒净距 ${boxGap(allBoxes[a].box, allBoxes[b].box).toFixed(3)}° < ${LABEL_GAP_DEG}°（渲染口径 ${LABEL_FONT_DEG}°/字）：${allBoxes[a].name}×${allBoxes[b].name}`
          );
        }
      }
      for (const e of enlargedObstacles) {
        if (e.adcode === allBoxes[a].adcode) continue;
        if (boxOverlap(allBoxes[a].box, e.box)) {
          throw new Error(`C 标签压他省放大块 bbox：${allBoxes[a].name} → ${e.adcode}`);
        }
      }
    }
  }

  return {
    arcs,
    provArcs,
    brokenSegs,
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

/**
 * 开缝检测 ①：共享边界链**逐顶点**比对（#751 QA 复验的 P1 缺陷形态）。
 *
 * 链的定义：省 i 的环上，**相邻两个与省 j 共享的顶点之间的完整路径**（含两端）。
 * 中间顶点**不要求**属于 j —— 这正是关键：若要求整条链的顶点都属于对方，
 * 「端点相同但中间顶点不同」的开缝链会被切成碎片（中间顶点是单侧 DP 出来的），
 * 检测器直接空转（旧数据上实测 mismatchCount = 0）。
 *
 * 两侧同端点的链必须**逐顶点完全一致**（方向相反）。端点相同但中间不同 =
 * 两侧各自简化 = 省界开缝。既有断言（同向共享边 = 0 / 三省共边 = 0 / 侵入深度 ≤ eps）
 * 都拦不住这种缺陷：两端点相同时既不产生同向边，也不产生侵入。
 *
 * 三类**不算开缝**的情形不参与比对（仅计数）：
 *   · impure    ：链的中间顶点属于 i / j 以外的第三个省 —— 两省只在两端点接触，
 *                 中间那段是各自的边界（如河北/天津被北京隔开），不是共享省界；
 *   · degenerate：链内顶点重复 —— 省界在该处自触（零面积尖刺 / 内联气泡），
 *                 量化后两个不同源顶点可能并成同一个整数点；
 *   · wholeRing ：整条环的顶点全部属于对方（微飞地 / 微洞）。两个省各自的微环
 *                 顶点集常常只是部分重合，不是同一条省界；只有顶点集完全相同的才比对。
 *
 * 端点相同但中间顶点不同的链（候选开缝）还要过**偏差覆盖校验**：
 * 源数据里存在「微气泡」——省 i 的主环在该处绕一个零面积尖刺（A→M→B），
 * 同时省 i 另有一个 3 顶点微环正好是三角形 ABM，把偏差填平；省 j 则直接走弦 AB。
 * 此时两侧链确实「端点相同、中间不同」，但**没有任何像素露底**。
 * 因此用 deviationHolePixels 在偏差闭环内以 1/4 量化单位做局部栅格裁决：
 * 偏差区域内存在未被任何省覆盖的像素 → 真实开缝（mismatchCount）；否则记为 compensated。
 *
 * 返回：
 *   chains / matched / unpaired / impure / degenerate / wholeRing / compensated
 *   mismatchCount = 端点相同、中间不同、**且偏差区域露底** —— 真实开缝，**必须为 0**
 */
const keysToPts = (keys) => keys.map((k) => k.split(',').map(Number));

/**
 * 偏差覆盖校验：链 A / B 端点相同但中间顶点不同。
 * 构造偏差闭环 D = A ⊕ reverse(B)，在其 bbox 内以 res（默认 1/4 量化单位）做局部栅格：
 *   · covered = 任一省多边形（evenodd 跨该省全部环）覆盖的像素
 *   · insideD = 偏差闭环 evenodd 填充的像素
 * 返回 insideD 中未被 covered 的像素数（跳过中心落在 D 边界上的像素）；> 0 ⇒ 偏差区域存在真实空洞 = 开缝。
 */
function deviationHolePixels(chainA, chainB, ringsByProv, res = 0.25) {
  const A = keysToPts(chainA);
  const B = keysToPts(chainB).reverse();
  const loop = A.concat(B.slice(1, Math.max(1, B.length - 1)));
  if (loop.length < 3) return 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of loop) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const pad = 2;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const MAXDIM = 4096;
  const eff = Math.max(res, (maxX - minX) / MAXDIM, (maxY - minY) / MAXDIM);
  const W = Math.max(1, Math.ceil((maxX - minX) / eff));
  const H = Math.max(1, Math.ceil((maxY - minY) / eff));

  const scanFill = (ring, target) => {
    const n = ring.length;
    for (let py = 0; py < H; py += 1) {
      const y = minY + (py + 0.5) * eff;
      const xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[j];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil((xs[k] - minX) / eff - 0.5));
        const to = Math.min(W - 1, Math.floor((xs[k + 1] - minX) / eff - 0.5));
        for (let px = from; px <= to; px += 1) target[py * W + px] ^= 1;
      }
    }
  };

  const covered = new Uint8Array(W * H);
  const mask = new Uint8Array(W * H);
  for (const rings of ringsByProv) {
    for (const ring of rings) scanFill(ring, mask);
    for (let t = 0; t < mask.length; t += 1) {
      if (mask[t]) {
        covered[t] = 1;
        mask[t] = 0;
      }
    }
  }
  const insideD = new Uint8Array(W * H);
  scanFill(loop, insideD);
  // 像素中心恰好落在偏差闭环边上的像素必须跳过：那条边同时也是省界本身，
  // 扫描线填充的舍入方向在「偏差闭环」与「省覆盖」两侧可能不一致，会产生
  // 边界假象（实测：山东/河南 微三角 4 个像素中心全部落在 A→M 边上）。
  const distToLoop = (px, py) => {
    let best = Infinity;
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const d = pointToSegDist(px, py, loop[j][0], loop[j][1], loop[i][0], loop[i][1]);
      if (d < best) best = d;
    }
    return best;
  };
  let holes = 0;
  for (let t = 0; t < insideD.length; t += 1) {
    if (!insideD[t] || covered[t]) continue;
    const px = t % W;
    const py = (t - px) / W;
    if (distToLoop(minX + (px + 0.5) * eff, minY + (py + 0.5) * eff) < eff) continue;
    holes += 1;
  }
  return holes;
}

function findSeamChainMismatches(ringsByProv, provinces) {
  const key = (p) => `${p[0]},${p[1]}`;
  const vertSets = ringsByProv.map((rings) => {
    const s = new Set();
    for (const ring of rings) for (const p of ring) s.add(key(p));
    return s;
  });
  // 顶点 → 所属省集合（判断链的中间顶点是否牵涉第三个省）
  const vertProvs = new Map();
  for (let i = 0; i < ringsByProv.length; i += 1) {
    for (const ring of ringsByProv[i]) {
      for (const p of ring) {
        const k = key(p);
        let s = vertProvs.get(k);
        if (!s) {
          s = new Set();
          vertProvs.set(k, s);
        }
        s.add(i);
      }
    }
  }
  /** 取省 i 的所有环上「相邻两个与省 j 共享的顶点之间的完整路径」 */
  const chainsOf = (i, j) => {
    const other = vertSets[j];
    const out = [];
    for (const ring of ringsByProv[i]) {
      const n = ring.length;
      if (n < 2) continue;
      const mark = ring.map((p) => other.has(key(p)));
      if (mark.every(Boolean)) {
        out.push({ keys: ring.map(key), closed: true });
        continue;
      }
      const start = mark.indexOf(false);
      const anchors = [];
      for (let t = 1; t <= n; t += 1) {
        const k = (start + t) % n;
        if (mark[k]) anchors.push(k);
      }
      if (anchors.length < 2) continue;
      for (let u = 0; u < anchors.length; u += 1) {
        const a = anchors[u];
        const b = anchors[(u + 1) % anchors.length];
        const keys = [];
        let k = a;
        let guard = 0;
        do {
          keys.push(key(ring[k]));
          if (k === b) break;
          k = (k + 1) % n;
          guard += 1;
        } while (guard <= n);
        // 中间顶点牵涉第三个省 → 不是 i/j 共享省界
        let impure = false;
        for (let t = 1; t + 1 < keys.length; t += 1) {
          const s = vertProvs.get(keys[t]);
          for (const p of s) {
            if (p !== i && p !== j) {
              impure = true;
              break;
            }
          }
          if (impure) break;
        }
        out.push({ keys, closed: false, impure });
      }
    }
    return out;
  };
  const sameSeq = (a, b) =>
    a.length === b.length &&
    (a.every((k, t) => k === b[t]) || a.every((k, t) => k === b[b.length - 1 - t]));
  const sameCyclic = (a, b) => {
    if (a.length !== b.length) return false;
    const m = a.length;
    for (let off = 0; off < m; off += 1) {
      let fwd = true;
      let rev = true;
      for (let t = 0; t < m; t += 1) {
        if (a[t] !== b[(off + t) % m]) fwd = false;
        if (a[t] !== b[(((off - t) % m) + m) % m]) rev = false;
      }
      if (fwd || rev) return true;
    }
    return false;
  };
  const hasDup = (keys) => new Set(keys).size !== keys.length;
  const sameKeySet = (a, b) =>
    a.length === b.length && new Set(a).size === new Set(b).size && a.every((k) => b.includes(k));

  let chains = 0;
  let matched = 0;
  let unpaired = 0;
  let impure = 0;
  let degenerate = 0;
  let wholeRing = 0;
  let compensated = 0;
  let mismatchCount = 0;
  const mismatches = [];
  const compensatedSamples = [];
  for (let i = 0; i < ringsByProv.length; i += 1) {
    for (let j = i + 1; j < ringsByProv.length; j += 1) {
      const A = chainsOf(i, j);
      if (A.length === 0) continue;
      const B = chainsOf(j, i);
      for (const a of A) {
        chains += 1;
        let cand = null;
        if (a.closed) {
          const cands = B.filter((b) => b.closed && sameKeySet(a.keys, b.keys));
          if (cands.length === 0) {
            wholeRing += 1;
            continue;
          }
          if (cands.some((b) => sameCyclic(a.keys, b.keys))) {
            matched += 1;
            continue;
          }
          cand = cands[0];
        } else {
          if (a.impure) {
            impure += 1;
            continue;
          }
          if (hasDup(a.keys)) {
            degenerate += 1;
            continue;
          }
          const a0 = a.keys[0];
          const a1 = a.keys[a.keys.length - 1];
          const cands = B.filter((b) => {
            if (b.closed || b.impure || hasDup(b.keys)) return false;
            const b0 = b.keys[0];
            const b1 = b.keys[b.keys.length - 1];
            return (b0 === a0 && b1 === a1) || (b0 === a1 && b1 === a0);
          });
          if (cands.length === 0) {
            unpaired += 1;
            continue;
          }
          if (cands.some((b) => sameSeq(a.keys, b.keys))) {
            matched += 1;
            continue;
          }
          cand = cands[0];
        }
        // 端点相同但中间顶点不同 → 偏差覆盖校验裁决（见函数头注释）
        const holePx = deviationHolePixels(a.keys, cand.keys, ringsByProv);
        const rec = {
          a: provinces?.[i]?.adcode ?? i,
          b: provinces?.[j]?.adcode ?? j,
          nameA: provinces?.[i]?.name,
          nameB: provinces?.[j]?.name,
          lenA: a.keys.length,
          lenB: cand.keys.length,
          seqA: a.keys,
          seqB: cand.keys,
          holePixels: holePx
        };
        if (holePx > 0) {
          mismatchCount += 1;
          if (mismatches.length < 20) mismatches.push(rec);
        } else {
          compensated += 1;
          if (compensatedSamples.length < 20) compensatedSamples.push(rec);
        }
      }
    }
  }
  return {
    chains,
    matched,
    unpaired,
    impure,
    degenerate,
    wholeRing,
    compensated,
    mismatchCount,
    mismatches,
    compensatedSamples
  };
}

/**
 * 开缝检测 ②：并集栅格 + 外部洪泛 + PIP 双向交叉校验（QA 独立复验的同款方法）。
 *
 * · 栅格**必须留 PAD**（默认 20 量化单位）：否则陆地同时触左右边界时，外部会被切成两块，
 *   洪泛从四条边界出发仍会把中间那块的空洞误报成「封闭空洞」。
 * · evenodd 扫描线填充（像素取中心 x+0.5, y+0.5），多环 / 洞按 evenodd 合并。
 * · 从四条边界 BFS 洪泛未覆盖像素 = 外部；未覆盖且外部不可达 = **封闭空洞**。
 * · PIP 交叉校验：空洞像素中心不得落在任何省多边形内（evenodd 跨该省全部环）；若落入
 *   说明栅格填充漏判，该空洞是测量假象而非真实开缝。
 */
function countClosedHoles(ringsByProv, provinces, pad = 20) {
  const all = [];
  for (let i = 0; i < ringsByProv.length; i += 1) {
    for (const ring of ringsByProv[i]) all.push({ i, ring });
  }
  const bb = bboxOf(all.flatMap((r) => r.ring));
  const minX = Math.floor(bb.minX) - pad;
  const minY = Math.floor(bb.minY) - pad;
  const W = Math.ceil(bb.maxX) - minX + pad;
  const H = Math.ceil(bb.maxY) - minY + pad;

  // evenodd 扫描线填充
  const covered = new Uint8Array(W * H);
  for (const { ring } of all) {
    const n = ring.length;
    for (let py = 0; py < H; py += 1) {
      const y = minY + py + 0.5;
      const xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[j];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil(xs[k] - minX - 0.5));
        const to = Math.min(W - 1, Math.floor(xs[k + 1] - minX - 0.5));
        for (let px = from; px <= to; px += 1) covered[py * W + px] = 1;
      }
    }
  }

  // 外部洪泛：从四条边界出发，只走未覆盖像素
  const outside = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let qh = 0;
  let qt = 0;
  const push = (idx) => {
    if (outside[idx] || covered[idx]) return;
    outside[idx] = 1;
    queue[qt++] = idx;
  };
  for (let x = 0; x < W; x += 1) {
    push(x);
    push((H - 1) * W + x);
  }
  for (let y = 0; y < H; y += 1) {
    push(y * W);
    push(y * W + W - 1);
  }
  while (qh < qt) {
    const idx = queue[qh++];
    const x = idx % W;
    if (x > 0) push(idx - 1);
    if (x < W - 1) push(idx + 1);
    if (idx >= W) push(idx - W);
    if (idx < (H - 1) * W) push(idx + W);
  }

  // 封闭空洞 = 未覆盖且外部不可达；按连通域统计
  const seen = new Uint8Array(W * H);
  let holePixels = 0;
  const comps = [];
  for (let start = 0; start < covered.length; start += 1) {
    if (covered[start] || outside[start] || seen[start]) continue;
    let h2 = 0;
    let t2 = 0;
    queue[t2++] = start;
    seen[start] = 1;
    let minPx = W;
    let maxPx = 0;
    let minPy = H;
    let maxPy = 0;
    const samples = [];
    while (h2 < t2) {
      const idx = queue[h2++];
      holePixels += 1;
      const x = idx % W;
      const y = (idx - x) / W;
      if (x < minPx) minPx = x;
      if (x > maxPx) maxPx = x;
      if (y < minPy) minPy = y;
      if (y > maxPy) maxPy = y;
      if (samples.length < 4) samples.push([minX + x + 0.5, minY + y + 0.5]);
      const tryPush = (nIdx) => {
        if (covered[nIdx] || outside[nIdx] || seen[nIdx]) return;
        seen[nIdx] = 1;
        queue[t2++] = nIdx;
      };
      if (x > 0) tryPush(idx - 1);
      if (x < W - 1) tryPush(idx + 1);
      if (idx >= W) tryPush(idx - W);
      if (idx < (H - 1) * W) tryPush(idx + W);
    }
    comps.push({
      pixels: t2,
      bbox: [minPx + minX, minPy + minY, maxPx + minX, maxPy + minY],
      samples
    });
  }
  comps.sort((a, b) => b.pixels - a.pixels);

  // PIP 交叉校验：空洞像素中心不得落在任何省多边形内
  let pipConflicts = 0;
  const pipDetail = [];
  for (const c of comps.slice(0, 200)) {
    for (const [px, py] of c.samples) {
      for (let i = 0; i < ringsByProv.length; i += 1) {
        if (!pointToRingsDist(px, py, ringsByProv[i]).inside) continue;
        pipConflicts += 1;
        if (pipDetail.length < 10) {
          pipDetail.push({ x: px, y: py, adcode: provinces?.[i]?.adcode ?? i, name: provinces?.[i]?.name });
        }
        break;
      }
    }
  }

  return {
    pad,
    width: W,
    height: H,
    holePixels,
    components: comps.length,
    topComponents: comps.slice(0, 10).map((c) => ({ pixels: c.pixels, bbox: c.bbox })),
    pipConflicts,
    pipDetail
  };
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

function emitHexModule(provinces, hex, stats, outlines) {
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
    // 任务 #39 F5 + #40③：标签微调（整数 SVG 单位；仅非零时输出；来源 = 5 小省 ⑤½ 求解 +
    //   普通省 LABEL_SHIFT_OVERRIDES）
    const shift = hex.labelShift?.get(p.adcode);
    if (shift && (shift[0] !== 0 || shift[1] !== 0)) parts.push(`labelShift: [${shift[0]}, ${shift[1]}]`);
    const en = hex.enlarged.get(p.adcode);
    if (en) {
      const ld = hex.leader.get(p.adcode);
      parts.push(`enlarged: { r: ${en.r}, c: ${en.c}, scale: ${en.scale} }`);
      parts.push(`leader: { from: { r: ${ld.from.r}, c: ${ld.from.c} }, to: { r: ${ld.to.r}, c: ${ld.to.c} } }`);
    }
    parts.push(`outline: '${outlines.get(p.adcode) ?? ''}'`);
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
    '//   - 格心落在哪个省就属哪个省（point-in-polygon）；栅格化后陆区空洞按已认领邻居多数省',
    '//     迭代归属（封闭小海湾一并填掉），真正的外海保持空白。',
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
    '//   label     省名标注格 { r, c }（本省格集合中距目标点最近的一格；目标点默认 = polylabel，',
    '//              5 小省 = 放大块格，甘肃 = LABEL_TARGET_OVERRIDES 陇原段质心）',
    '//   labelShift 仅非零时：标签相对格心的偏移 [dx, dy]（整数 SVG 单位；任务 #39 F5 小省',
    '//              避让 + 任务 #40③ 普通省 LABEL_SHIFT_OVERRIDES，偏移后标签中心仍在自家六角内 ）',
    '//   enlarged  仅 5 省：放大块 { r, c, scale }（海域空白格；scale=线性倍数，与任何省格/放大块六角不相交）',
    '//   leader    仅 5 省：引线两端 { from: {r,c}, to: {r,c} }（from=原位标注格，to=放大块格）',
    '//   outline   省界外轮廓 path（整数 SVG 单位）：该省全部格的边去掉同省共享边（跨省边保留），',
    '//              渲染端画省界描边用，不描内部六角线；含洞省（河北围京津）为外环+洞环多子路径',
    '//',
    `// 本次产出统计（实测）：总格数 ${stats.totalCells}（栅格 ${stats.rows}×${stats.cols}），` +
      `每省 ${stats.minCells}–${stats.maxCells} 格，强制格 ${stats.forced.length}，` +
      `岛屿外推 ${stats.islandMoves.length}，陆区空洞填充 ${stats.filled.total}（PIP ${stats.filled.pip}/封闭 ${stats.filled.enclosed}/浅湾 ${stats.filled.edge}），` +
      `放大块 ${stats.enlarged.length}（统一倍数 ${stats.enlargedScale}），outline 边界边 ${stats.outlineEdges}。`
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
  const emittedVerts = [];
  let droppedRings = 0;
  for (let i = 0; i < provinces.length; i += 1) {
    const p = provinces[i];
    const polys = block.blockPolys[i];
    let v = 0;
    for (const poly of polys) {
      for (const ring of poly) {
        const r = cleanRing(ring);
        if (!r) {
          droppedRings += 1;
          continue;
        }
        for (const pt of r) pts.push(pt);
        v += r.length;
      }
    }
    emittedVerts.push(v);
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
  // 头注释统计一律用**实际落盘（量化 + 清理后）**的顶点数，避免与实测值漂移。
  stats.totalVertices = emittedVerts.reduce((s, n) => s + n, 0);
  stats.minVerts = Math.min(...emittedVerts);
  stats.maxVerts = Math.max(...emittedVerts);
  provinces.forEach((_, i) => {
    if (stats.perProvince?.[i]) stats.perProvince[i].verts = emittedVerts[i];
  });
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
    '//   - 以共享顶点建 arc：切点 = 被 ≥3 个环共用的顶点，或相邻顶点的省集合发生变化的顶点；',
    '//     **切点全局化**（任一环判为切点的顶点，在所有包含它的环里都切）。',
    '//   - 同端点对的段按「cover 互指 + 几何偏离最小」配对成一条**规范 arc**（取顶点数较多',
    '//     的那段作参考，其余独有顶点按投影位置并入），两侧省拿到**同一组顶点**（方向相反）。',
    '//     源数据里同一条省界在两省的中间顶点采样常常不同，旧的「逐字相同」arc key 会失配，',
    '//     两侧各自 DP → 省界开缝。',
    '//   - **每条 arc 只做一次 Douglas-Peucker 简化**（容差 0.2°，且不超过 arc 自身尺度的 1/4，',
    '//     防止飞地 / 岛屿 / 洞的边界被压成线段而静默删除），再回填给共享它的两个省；',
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
      `顶点级共享 ${stats.sharedVertexPairs} 对），落盘总顶点 ${stats.totalVertices}，` +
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
  const { provinces, hex, block, hexSrc, blockSrc, colors, colorPairs, proj } = ctx;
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

  // ②+ A 陆区无空洞：栅格内不存在「≥4 邻已认领」的空白格（独立复算口径；
  //     台湾/海南 2R 离岸缓冲带豁免——离岸约束优先于空洞口径，与填充算法一致）
  {
    const R = HEX_EDGE_DEG;
    const islandCodes = new Set(ISLAND_ADCODES);
    const islCenters = [];
    for (const [k, i] of hex.owner) {
      if (!islandCodes.has(provinces[i].adcode)) continue;
      const [r, c] = parseKey(k);
      islCenters.push(tileCenter({ r, c }, R));
    }
    const bad = [];
    const inSeaZoneChk = (r, c) => {
      const { cx, cy } = tileCenter({ r, c }, R);
      const lon = proj.lon0 + cx / proj.COS0;
      const lat = proj.latTop - cy;
      for (const z of Object.values(SEA_ZONES)) {
        if (lon >= z.lon[0] && lon <= z.lon[1] && lat >= z.lat[0] && lat <= z.lat[1]) return true;
      }
      return false;
    };
    for (let r = 0; r < hex.rows; r += 1) {
      for (let c = 0; c < hex.cols; c += 1) {
        if (hex.owner.has(key(r, c))) continue;
        const { cx, cy } = tileCenter({ r, c }, R);
        if (islCenters.some((o) => Math.hypot(cx - o.cx, cy - o.cy) <= 2 * R + 0.02)) continue;
        if (inSeaZoneChk(r, c)) continue; // 放大块落位海域豁免（与填充算法同口径）
        const offs =
          r % 2
            ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
            : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
        let owned = 0;
        for (const [dr, dc] of offs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= hex.rows || nc >= hex.cols) continue;
          if (hex.owner.has(key(nr, nc))) owned += 1;
        }
        if (owned >= 4) bad.push(`(${r},${c})×${owned}`);
      }
    }
    add('②+', 'A 陆区无空洞（不存在 ≥4 邻已认领的空白格，独立复算）', bad.length === 0, {
      blanks: bad.slice(0, 12)
    });
  }

  // ②* A outline 省界轮廓：34 省齐备、格式合法（M…Z 环集合，环顶点 ≥3 且坐标有限）
  {
    const bad = [];
    let count = 0;
    for (const line of hexSrc.split('\n')) {
      const m = line.match(/adcode: '(\d+)'/);
      if (!m) continue;
      count += 1;
      const om = line.match(/outline: '([^']*)'/);
      const d = om ? om[1] : '';
      if (!d) {
        bad.push(`${m[1]} 缺 outline`);
        continue;
      }
      if (!d.startsWith('M') || !d.endsWith('Z')) {
        bad.push(`${m[1]} 格式非法`);
        continue;
      }
      const rings = d
        .split('Z')
        .filter(Boolean)
        .map((seg) => seg.slice(1).split('L').map((p) => p.split(',').map(Number)));
      if (
        rings.some(
          (ring) => ring.length < 3 || ring.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))
        )
      ) {
        bad.push(`${m[1]} 环非法`);
      }
    }
    add('②*', 'A outline 省界轮廓齐备（34 省）且环格式合法', count === 34 && bad.length === 0, {
      count,
      problems: bad.slice(0, 12)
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
        else {
          // 任务 #39 F5：labelShift 后的标签中心须仍在自家放大块六角内（T①）
          const { cx, cy } = tileCenter(lb, HEX_EDGE_DEG);
          const sh = hex.labelShift?.get(adcode) ?? [0, 0];
          const rings = [hexVerts(cx, cy, HEX_EDGE_DEG * (en.scale ?? ENLARGED_HEX_SCALE))];
          if (!pointToRingsDist(cx + sh[0] / BLOCK_UNIT, cy + sh[1] / BLOCK_UNIT, rings).inside) {
            problems.push(`A ${nm} 标签偏移后不在自家放大块内`);
          }
        }
        const eb = block.enlargedBlocks.get(adcode);
        const bl = block.blockLabel.get(i);
        // 任务23：小省标签在自家放大块足迹内防碰撞避让（可偏离块中心），PIP 判定；
        // 任务 #39 F5：5 小省统一口径 —— 中心落在自家放大块内，或距其 bbox ≤ 容差。
        // （旧实现只对港澳生效且误乘 BLOCK_UNIT，容差被放大 100 倍 → 判定恒真。）
        if (!eb || !bl) {
          problems.push(`C ${nm} 标签未落在放大块`);
        } else {
          const rel = pointToRingsDist(bl.x, bl.y, eb.poly);
          const outside = bboxOutsideDist(bl.x, bl.y, eb.poly);
          const ok = rel.inside || outside <= ENLARGED_LABEL_BBOX_TOL_DEG;
          if (!ok) {
            problems.push(`C ${nm} 标签未落在放大块（距 bbox ${outside.toFixed(3)}° > ${ENLARGED_LABEL_BBOX_TOL_DEG}°）`);
          }
        }
      } else {
        const cells = hex.cellsByProv.get(i) || [];
        const lb = hex.labelCell.get(i);
        if (!lb || !cells.some((cl) => cl.r === lb.r && cl.c === lb.c)) problems.push(`A ${nm} 标签格不在本省`);
        // 任务 #40③：普通省 labelShift（LABEL_SHIFT_OVERRIDES）偏移后中心仍须在自家格六角内
        const shN = hex.labelShift?.get(adcode) ?? [0, 0];
        if (lb && (shN[0] !== 0 || shN[1] !== 0)) {
          const t0 = tileCenter(lb, HEX_EDGE_DEG);
          if (
            !pointToRingsDist(
              t0.cx + shN[0] / BLOCK_UNIT,
              t0.cy + shN[1] / BLOCK_UNIT,
              [hexVerts(t0.cx, t0.cy, HEX_EDGE_DEG)]
            ).inside
          ) {
            problems.push(`A ${nm} 标签偏移后不在自家格六角内`);
          }
        }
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
    // 任务 #35③：放大块引线两两不相交（港澳「带字大块」互换后仍须成立）
    const cross = (ox, oy, px, py, qx, qy) => (px - ox) * (qy - oy) - (py - oy) * (qx - ox);
    const segsCross = (A, B) => {
      const d1 = cross(A.x1, A.y1, A.x2, A.y2, B.x1, B.y1);
      const d2 = cross(A.x1, A.y1, A.x2, A.y2, B.x2, B.y2);
      const d3 = cross(B.x1, B.y1, B.x2, B.y2, A.x1, A.y1);
      const d4 = cross(B.x1, B.y1, B.x2, B.y2, A.x2, A.y2);
      return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
    };
    const leaderSegs = [];
    for (const adcode of ENLARGED_ADCODES) {
      const ld = hex.leader.get(adcode);
      if (!ld) continue;
      const a = tileCenter(ld.from, R);
      const b = tileCenter(ld.to, R);
      leaderSegs.push({ adcode, x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy });
    }
    for (let a = 0; a < leaderSegs.length; a += 1) {
      for (let b = a + 1; b < leaderSegs.length; b += 1) {
        if (segsCross(leaderSegs[a], leaderSegs[b])) {
          problems.push(`A 引线 ${leaderSegs[a].adcode}/${leaderSegs[b].adcode} 相交`);
        }
      }
    }
    add('⑤', '放大块与省块/其他放大块无重叠；引线两两不相交', problems.length === 0, { problems: problems.slice(0, 10) });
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

  // ⑩ 开缝检测 ①：共享边界链逐顶点一致（端点相同但中间顶点不同 = 0）
  {
    const r = findSeamChainMismatches(ctx.quantizedRings, provinces);
    add('⑩', 'C 开缝检测①：共享边界链两侧逐顶点一致（端点相同但中间不同 = 0）', r.mismatchCount === 0, {
      chains: r.chains,
      matched: r.matched,
      unpaired: r.unpaired,
      impure: r.impure,
      degenerate: r.degenerate,
      wholeRing: r.wholeRing,
      compensated: r.compensated,
      compensatedSamples: r.compensatedSamples,
      mismatchCount: r.mismatchCount,
      mismatchSamples: r.mismatches
    });
  }

  // ⑪ 开缝检测 ②：并集栅格 + 外部洪泛 + PIP 交叉校验，封闭空洞像素 = 0
  {
    const r = countClosedHoles(ctx.quantizedRings, provinces, 20);
    add('⑪', 'C 开缝检测②：并集栅格 + 外部洪泛 + PIP 交叉校验，封闭空洞像素 = 0',
      r.holePixels === 0 && r.pipConflicts === 0, {
        pad: r.pad,
        raster: `${r.width}×${r.height}`,
        holePixels: r.holePixels,
        components: r.components,
        topComponents: r.topComponents,
        pipConflicts: r.pipConflicts,
        pipDetail: r.pipDetail
      });
  }

  // ⑫ 渲染口径标签无碰撞（任务 #39 F4/F5）
  //    · F4：全局字宽改渲染口径（LABEL_FONT_DEG=0.93°/字）→ 两形态标签盒两两不相交
  //      （含京津，原 BOX_EXEMPT_PAIRS 豁免已解除）；
  //    · F5：标签盒不得压任何**他省**放大块 bbox（bbox ⊇ 足迹）；距他省引线 ≥ LEADER_CLEAR_DEG；
  //    · 港澳两盒 x 向净隙 ≥ HKMO_LABEL_GAP_DEG（香港在右）。
  {
    const problems = [];
    const R = HEX_EDGE_DEG;
    const hexBoxes = provinces.map((p, i) => {
      const lb = hex.labelCell.get(i);
      const { cx, cy } = tileCenter(lb, R);
      const sh = hex.labelShift?.get(p.adcode) ?? [0, 0];
      return {
        adcode: p.adcode,
        name: p.name,
        box: labelBox(cx + sh[0] / BLOCK_UNIT, cy + sh[1] / BLOCK_UNIT, p.name)
      };
    });
    const hexEnlarged = ENLARGED_ADCODES.map((adcode) => {
      const en = hex.enlarged.get(adcode);
      const { cx, cy } = tileCenter(en, R);
      return { adcode, box: boxOfRings([hexVerts(cx, cy, R * (en.scale ?? ENLARGED_HEX_SCALE))]) };
    });
    const hexLeaders = ENLARGED_ADCODES.map((adcode) => {
      const ld = hex.leader.get(adcode);
      const a = tileCenter(ld.from, R);
      const b = tileCenter(ld.to, R);
      return { adcode, x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy };
    });
    for (let a = 0; a < hexBoxes.length; a += 1) {
      for (let b = a + 1; b < hexBoxes.length; b += 1) {
        if (boxGap(hexBoxes[a].box, hexBoxes[b].box) < LABEL_GAP_DEG) {
          problems.push(
            `A ${hexBoxes[a].name}×${hexBoxes[b].name} 标签盒净距 ${boxGap(hexBoxes[a].box, hexBoxes[b].box).toFixed(3)}°`
          );
        }
      }
      for (const e of hexEnlarged) {
        if (e.adcode === hexBoxes[a].adcode) continue;
        if (boxOverlap(hexBoxes[a].box, e.box)) {
          problems.push(`A ${hexBoxes[a].name} 标签压 ${e.adcode} 放大块 bbox`);
        }
      }
      for (const l of hexLeaders) {
        if (l.adcode === hexBoxes[a].adcode) continue;
        const d = boxToSegDist(hexBoxes[a].box, l.x1, l.y1, l.x2, l.y2);
        if (d < LEADER_CLEAR_DEG) problems.push(`A ${hexBoxes[a].name} 标签距 ${l.adcode} 引线 ${d.toFixed(3)}°`);
      }
    }
    const blkBoxes = provinces.map((p, i) => {
      const lb = block.blockLabel.get(i);
      return { adcode: p.adcode, name: p.name, box: labelBox(lb.x, lb.y, p.name) };
    });
    const blkEnlarged = [...block.enlargedBlocks].map(([adcode, en]) => ({ adcode, box: boxOfRings(en.poly) }));
    const blkLeaders = [...block.enlargedLeader].map(([adcode, ld]) => ({
      adcode,
      x1: ld.from[0],
      y1: ld.from[1],
      x2: ld.to[0],
      y2: ld.to[1]
    }));
    for (let a = 0; a < blkBoxes.length; a += 1) {
      for (let b = a + 1; b < blkBoxes.length; b += 1) {
        if (boxGap(blkBoxes[a].box, blkBoxes[b].box) < LABEL_GAP_DEG) {
          problems.push(
            `C ${blkBoxes[a].name}×${blkBoxes[b].name} 标签盒净距 ${boxGap(blkBoxes[a].box, blkBoxes[b].box).toFixed(3)}°`
          );
        }
      }
      for (const e of blkEnlarged) {
        if (e.adcode === blkBoxes[a].adcode) continue;
        if (boxOverlap(blkBoxes[a].box, e.box)) {
          problems.push(`C ${blkBoxes[a].name} 标签压 ${e.adcode} 放大块 bbox`);
        }
      }
      for (const l of blkLeaders) {
        if (l.adcode === blkBoxes[a].adcode) continue;
        const d = boxToSegDist(blkBoxes[a].box, l.x1, l.y1, l.x2, l.y2);
        if (d < LEADER_CLEAR_DEG) problems.push(`C ${blkBoxes[a].name} 标签距 ${l.adcode} 引线 ${d.toFixed(3)}°`);
      }
    }
    // 港澳净隙（两形态）
    for (const [tag, boxes] of [['A', hexBoxes], ['C', blkBoxes]]) {
      const hk = boxes.find((b) => b.adcode === '810000');
      const mo = boxes.find((b) => b.adcode === '820000');
      const gap = hk.box.x0 - mo.box.x1;
      if (gap < HKMO_LABEL_GAP_DEG - 1e-9) {
        problems.push(`${tag} 港澳标签净隙 ${gap.toFixed(3)}° < ${HKMO_LABEL_GAP_DEG}°`);
      }
    }
    add(
      '⑫',
      `渲染口径标签无碰撞（${LABEL_FONT_DEG}°/字：标签盒两两净距 ≥ ${LABEL_GAP_DEG}° + 不压他省放大块 bbox + 距他省引线 ≥ ${LEADER_CLEAR_DEG}° + 港澳净隙 ≥ ${HKMO_LABEL_GAP_DEG}°）`,
      problems.length === 0,
      { problems: problems.slice(0, 10) }
    );
  }

  // ⑬ 每省连通分量 = 1（任务 #39 O1）：odd-r 6 邻接 BFS 求每省连通分量；非主簇分量
  //    （孤立单格 / 多格飞地）必须逐格列入 ENCLAVE_COMPONENT_WHITELIST（键 `adcode@r,c`）
  //    才放行——地理合理飞地不自动合并；未列入则 FAIL。块状形态为几何 PIP 无格概念，不适用。
  {
    const problems = [];
    let wlCells = 0; // 实际被白名单放行的格数（PASS 时进 title）
    for (let i = 0; i < provinces.length; i += 1) {
      const p = provinces[i];
      const cells = hex.cellsByProv.get(i) || [];
      if (!cells.length) continue;
      const unvisited = new Set(cells.map((cl) => key(cl.r, cl.c)));
      const comps = [];
      for (const cl of cells) {
        const k0 = key(cl.r, cl.c);
        if (!unvisited.has(k0)) continue;
        const comp = [];
        const stack = [[cl.r, cl.c]];
        unvisited.delete(k0);
        while (stack.length) {
          const [r, c] = stack.pop();
          comp.push([r, c]);
          for (const [nr, nc] of hexNeighbors(r, c)) {
            const nk = key(nr, nc);
            if (unvisited.has(nk)) {
              unvisited.delete(nk);
              stack.push([nr, nc]);
            }
          }
        }
        comps.push(comp);
      }
      // 主簇 = 最大分量（并列时取最靠西北者，保证确定性）
      comps.sort((a, b) => b.length - a.length || a[0][0] - b[0][0] || a[0][1] - b[0][1]);
      for (let ci = 1; ci < comps.length; ci += 1) {
        const comp = comps[ci];
        const missing = comp.filter(([r, c]) => !ENCLAVE_COMPONENT_WHITELIST.has(`${p.adcode}@${r},${c}`));
        wlCells += comp.length - missing.length;
        if (missing.length) {
          problems.push(
            `${p.name}（${p.adcode}）连通分量 ${comps.length} 个：非主簇分量 ${comp.length} 格（${missing
              .slice(0, 4)
              .map(([r, c]) => `(${r},${c})`)
              .join(' ')}${missing.length > 4 ? ' …' : ''}）未列入 ENCLAVE_COMPONENT_WHITELIST`
          );
        }
      }
    }
    add(
      '⑬',
      `每省连通分量 = 1（odd-r 6 邻接；非主簇分量须逐格列入 ENCLAVE_COMPONENT_WHITELIST；白名单放行 ${wlCells} 格；${
        problems.length ? `${problems.length} 个省份分量 > 1` : '34 省全部单连通'
      }）`,
      problems.length === 0,
      { problems: problems.slice(0, 10) }
    );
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
  const hexOutlines = buildHexOutlines(hex, provinces);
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
    overrides: hex.overrideLog,
    islandMoves: hex.islandMoves,
    filled: {
      total: hex.fillLog.pip + hex.fillLog.enclosed + hex.fillLog.edge,
      pip: hex.fillLog.pip,
      enclosed: hex.fillLog.enclosed,
      edge: hex.fillLog.edge
    },
    outlineEdges: hexOutlines.stats.reduce((s, o) => s + o.edges, 0),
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
    unpairedSharedSegs: block.brokenSegs.length,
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

  const hexSrc = emitHexModule(provinces, hex, hexStats, hexOutlines.outlines);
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
    quantizedRings,
    proj
  });
  const failed = checks.filter((c) => !c.ok);

  const colorReport = colors ? checkColors(colorPairs.all, colors) : null;
  const bytes = {
    hex: Buffer.byteLength(hexSrc, 'utf8'),
    block: Buffer.byteLength(blockSrc, 'utf8')
  };

  // stderr：人类可读摘要
  const log = (s) => process.stderr.write(`${s}\n`);
  log(`[A 六角] 栅格 ${hexStats.rows}×${hexStats.cols}，总格数 ${hexStats.totalCells}，每省 ${hexStats.minCells}–${hexStats.maxCells} 格，强制格 ${hexStats.forced.length}，岛屿外推 ${hexStats.islandMoves.length}，陆区填充 ${hexStats.filled.total}（PIP ${hexStats.filled.pip}/封闭 ${hexStats.filled.enclosed}/浅湾 ${hexStats.filled.edge}），outline 边界边 ${hexStats.outlineEdges}`);
  for (const f of hexStats.forced) log(`  · 强制格 ${f.adcode} @(${f.r},${f.c}) ← ${f.from ?? '海域空白'}`);
  for (const o of hexStats.overrides) log(`  · 归属覆盖 ${o.cell}: ${o.from ?? '海域空白'} → ${o.to}`);
  for (const m of hexStats.islandMoves) log(`  · 岛屿外推 ${m.adcode} dr=${m.dr} dc=${m.dc}`);
  for (const e of hexStats.enlarged) log(`  · 放大块 ${e.name}(${e.adcode}) → ${e.zone} 格(${e.cell.r},${e.cell.c}) ×${e.scale} lon=${e.lon} lat=${e.lat} 引线 ${e.leaderLenDeg}°`);
  log(`[C 块状] arc ${blockStats.arcs} 条（2 省共享 ${blockStats.sharedArcs} 条 / ${blockStats.sharedPairs} 对省；顶点级共享 ${blockStats.sharedVertexPairs} 对），顶点 ${blockStats.totalVertices}，每省 ${blockStats.minVerts}–${blockStats.maxVerts}，钳制 ${blockStats.clamp.length} 次，重叠修复 ${blockStats.overlapRepairs.length} 次，未配对共享段 ${blockStats.unpairedSharedSegs} 条`);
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
