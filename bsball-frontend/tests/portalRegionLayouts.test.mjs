// 门户分区页双形态布局常量冒烟单测（Issue #751 任务 #13）：
//   A 六角蜂巢（portalRegionHexLayout.js） + C 块状拼接（portalRegionBlockLayout.js）
//   ① 34 省齐全、两形态 adcode 集合一致
//   ② A：每省 ≥1 格、格两两无重叠、label ∈ 本省格、岛屿离岸、放大块不相交、相位单一、
//        陆区无白色空洞（≥4 邻口径 + 封闭空洞洪泛独立复算）、outline = 去同省共享边的边界边集
//   ③ C：共享 arc 一致（无开缝：无同向共享边 / 共享省对 ≥ 51 / 两两侵入深度 ≤ 2 量化单位）
//   ⑨ C：开缝检测① —— 共享边界链两侧逐顶点一致（端点相同但中间不同且露底 = 0）
//   ⑩ C：开缝检测② —— 并集栅格 + 外部洪泛 + PIP 交叉校验，封闭空洞像素 = 0
//   ④ 标签点落在本省多边形内（5 小省落在放大块上）
//   ⑤ 放大块与省块 / 其他放大块无重叠
//   ⑥ 九段线缺席
//   ⑦ 两模块体积 ≤ 上限
//   ⑧ 配色区分度（HSV ≥ 0.15，按本模块算出的新共边关系）
// 任务23 标签防碰撞（全局防碰撞放置）：
//   T① 每省标签中心落在自己区域内（A=label∈本省格；C=PIP 本省块 / 小省自家放大块）
//   T② 29 非放大省标签盒不撞放大块足迹、距引线 ≥ 0.1°（两形态）
//   T③ 两形态标签盒两两净距 ≥ 0.1° + 不压他省放大块 bbox（渲染口径 0.93°/字；无豁免）
//   T④ 点名 12 省尽量居中（距质心 ≤ 容差）且无硬遮挡（逐省断言）
// 运行：node --test tests/portalRegionLayouts.test.mjs
// 注意：本测试**不 import 生成器**（生成器是 dev-only 且需 stdin 喂 GeoJSON）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HEX_EDGE_DEG,
  ENLARGED_ADCODES,
  ENLARGED_HEX_SCALE,
  REGION_HEX,
  hexGeometry,
  tileCenter,
  hexViewBox
} from '../src/utils/portalRegionHexLayout.js';
import {
  BLOCK_UNIT,
  REGION_BLOCKS,
  BLOCK_BBOX,
  blockViewBox
} from '../src/utils/portalRegionBlockLayout.js';
import { PROVINCE_COLORS } from '../src/utils/portalRegionPalette.js';

// ---------- 体积上限（字节） ----------
const HEX_MAX_BYTES = 30 * 1024;
const BLOCK_MAX_BYTES = 40 * 1024;
/** C 形态量化后允许的擦边侵入深度（量化单位）：0.02° × BLOCK_UNIT。 */
const OVERLAP_EPS_UNITS = 0.02 * BLOCK_UNIT;
const COLOR_MIN_DISTANCE = 0.15;
const ISLAND_ADCODES = ['460000', '710000']; // 海南 / 台湾

// ---------- 几何工具（测试内自实现，保持与渲染口径一致） ----------
/** 解析 `M x,y L x,y … Z` 紧凑 path → 扁平环列表（evenodd 语义）。 */
function parseD(d) {
  const rings = [];
  let cur = null;
  const re = /([MLZ])(-?\d+)?(?:,(-?\d+))?/g;
  let m;
  while ((m = re.exec(d)) !== null) {
    if (m[1] === 'M') {
      if (cur && cur.length) rings.push(cur);
      cur = [[Number(m[2]), Number(m[3])]];
    } else if (m[1] === 'L') {
      cur.push([Number(m[2]), Number(m[3])]);
    } else {
      if (cur && cur.length) rings.push(cur);
      cur = null;
    }
  }
  if (cur && cur.length) rings.push(cur);
  return rings;
}

function bboxOf(rings) {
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
  return { minX, minY, maxX, maxY };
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

/** evenodd：所有环 XOR 计数为奇数则在内；dist = 到所有环边界的最小距离。 */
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

function pointToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function cross(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** 严格相交（共线 / 共端点 / 共边不算）——共享省界两侧方向相反，故不会误判。 */
function segsIntersect(p1, p2, p3, p4) {
  const d1 = cross(p3[0], p3[1], p4[0], p4[1], p1[0], p1[1]);
  const d2 = cross(p3[0], p3[1], p4[0], p4[1], p2[0], p2[1]);
  const d3 = cross(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
  const d4 = cross(p1[0], p1[1], p2[0], p2[1], p4[0], p4[1]);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/**
 * 两组扁平环（evenodd）的**侵入深度**：0 = 不相交 / 仅共边共点。
 * 采样 = 交叉边对中点 + 双方全部顶点（无交叉时仍可能存在局部顶点侵入）。
 */
function overlapDepth(ringsA, ringsB, stopAbove = Infinity) {
  const bbA = bboxOf(ringsA);
  const bbB = bboxOf(ringsB);
  if (bbA.maxX < bbB.minX || bbA.minX > bbB.maxX || bbA.maxY < bbB.minY || bbA.minY > bbB.maxY) return 0;
  let depth = 0;
  const consider = (px, py, other) => {
    const r = pointToRingsDist(px, py, other);
    if (r.inside && r.dist > depth) depth = r.dist;
  };
  for (const ra of ringsA) {
    for (let i = 0, j = ra.length - 1; i < ra.length; j = i++) {
      for (const rb of ringsB) {
        for (let k = 0, l = rb.length - 1; k < rb.length; l = k++) {
          if (!segsIntersect(ra[j], ra[i], rb[l], rb[k])) continue;
          consider((ra[j][0] + ra[i][0]) / 2, (ra[j][1] + ra[i][1]) / 2, ringsB);
          consider((rb[l][0] + rb[k][0]) / 2, (rb[l][1] + rb[k][1]) / 2, ringsA);
          if (depth > stopAbove) return depth;
        }
      }
    }
  }
  for (const ring of ringsA) {
    for (const [x, y] of ring) {
      consider(x, y, ringsB);
      if (depth > stopAbove) return depth;
    }
  }
  for (const ring of ringsB) {
    for (const [x, y] of ring) {
      consider(x, y, ringsA);
      if (depth > stopAbove) return depth;
    }
  }
  return depth;
}

/** 两组扁平环是否**面积重叠**（仅共边/共点不算；严格口径）。 */
function ringsAreaOverlap(ringsA, ringsB) {
  for (const ra of ringsA) {
    for (let i = 0, j = ra.length - 1; i < ra.length; j = i++) {
      for (const rb of ringsB) {
        for (let k = 0, l = rb.length - 1; k < rb.length; l = k++) {
          if (segsIntersect(ra[j], ra[i], rb[l], rb[k])) return true;
        }
      }
    }
  }
  for (const ring of ringsA) {
    for (const [x, y] of ring) {
      const r = pointToRingsDist(x, y, ringsB);
      if (r.inside && r.dist > 1e-7) return true;
    }
  }
  for (const ring of ringsB) {
    for (const [x, y] of ring) {
      const r = pointToRingsDist(x, y, ringsA);
      if (r.inside && r.dist > 1e-7) return true;
    }
  }
  return false;
}

// ---------- 开缝检测（与生成器自检 ⑩⑪ 同款；只用模块导出数据复算，不 import 生成器） ----------
// 背景（#751 QA 独立复验的 P1 缺陷）：block 形态有 4 处真实开缝，形态为
// 「共享 arc 两端点相同、但中间顶点不同」——两侧各自 DP 简化。
// 既有的 ③ 断言拦不住它：两端点相同时既不产生同向共享边，也不产生侵入深度。

/**
 * 偏差覆盖校验：链 A / B 端点相同但中间顶点不同。
 * 构造偏差闭环 D = A ⊕ reverse(B)，在其 bbox 内以 res（1/4 量化单位）做局部栅格：
 *   · covered = 任一省多边形（evenodd 跨该省全部环）覆盖的像素
 *   · insideD = 偏差闭环 evenodd 填充的像素
 * 返回 insideD 中未被 covered 的像素数（跳过中心落在 D 边界上的像素，避免填充舍入假象）；
 * > 0 ⇒ 偏差区域存在真实空洞 = 开缝。
 */
function deviationHolePixels(chainA, chainB, ringsByProv, res = 0.25) {
  const A = chainA.map((k) => k.split(',').map(Number));
  const B = chainB.map((k) => k.split(',').map(Number)).reverse();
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

/**
 * 开缝检测①：共享边界链逐顶点比对。
 * 链 = 省 i 的环上「相邻两个与省 j 共享的顶点之间的完整路径」（含两端）。
 * 中间顶点**不要求**属于 j —— 这是关键：若要求整条链的顶点都属于对方，
 * 「端点相同但中间顶点不同」的开缝链会被切成碎片，检测器直接空转。
 * 不参与比对的三类（仅计数）：impure / degenerate / wholeRing。
 */
function findSeamMismatches(ringsByProv) {
  const key = (p) => `${p[0]},${p[1]}`;
  const vertSets = ringsByProv.map((rings) => {
    const s = new Set();
    for (const ring of rings) for (const p of ring) s.add(key(p));
    return s;
  });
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
        const holePx = deviationHolePixels(a.keys, cand.keys, ringsByProv);
        const rec = { i, j, lenA: a.keys.length, lenB: cand.keys.length, seqA: a.keys, seqB: cand.keys, holePixels: holePx };
        if (holePx > 0) {
          mismatchCount += 1;
          mismatches.push(rec);
        } else {
          compensated += 1;
        }
      }
    }
  }
  return { chains, matched, unpaired, impure, degenerate, wholeRing, compensated, mismatchCount, mismatches };
}

/**
 * 开缝检测②：并集栅格 + 外部洪泛 + PIP 交叉校验（QA 独立复验的同款方法）。
 * 栅格**必须留 PAD**：否则陆地同时触左右边界时，外部会被切成两块而误报巨型空洞。
 */
function countClosedHoles(ringsByProv, pad = 20) {
  const all = [];
  for (let i = 0; i < ringsByProv.length; i += 1) {
    for (const ring of ringsByProv[i]) all.push({ i, ring });
  }
  const bb = bboxOf(all.map((r) => r.ring));
  const minX = Math.floor(bb.minX) - pad;
  const minY = Math.floor(bb.minY) - pad;
  const W = Math.ceil(bb.maxX) - minX + pad;
  const H = Math.ceil(bb.maxY) - minY + pad;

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

  const seen = new Uint8Array(W * H);
  let holePixels = 0;
  const comps = [];
  for (let start = 0; start < covered.length; start += 1) {
    if (covered[start] || outside[start] || seen[start]) continue;
    let h2 = 0;
    let t2 = 0;
    queue[t2++] = start;
    seen[start] = 1;
    let cminX = W;
    let cmaxX = 0;
    let cminY = H;
    let cmaxY = 0;
    const samples = [];
    while (h2 < t2) {
      const idx = queue[h2++];
      holePixels += 1;
      const x = idx % W;
      const y = (idx - x) / W;
      if (x < cminX) cminX = x;
      if (x > cmaxX) cmaxX = x;
      if (y < cminY) cminY = y;
      if (y > cmaxY) cmaxY = y;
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
    comps.push({ pixels: t2, bbox: [cminX + minX, cminY + minY, cmaxX + minX, cmaxY + minY], samples });
  }
  comps.sort((a, b) => b.pixels - a.pixels);

  let pipConflicts = 0;
  for (const c of comps.slice(0, 200)) {
    for (const [px, py] of c.samples) {
      for (let i = 0; i < ringsByProv.length; i += 1) {
        if (!pointToRingsDist(px, py, ringsByProv[i]).inside) continue;
        pipConflicts += 1;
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
    topComponents: comps.slice(0, 8).map((c) => ({ pixels: c.pixels, bbox: c.bbox })),
    pipConflicts
  };
}

/** 尖顶六角 6 顶点（与 hexGeometry().pointsAt 同角度口径）。 */
function hexVerts(cx, cy, radius) {
  const pts = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 90);
    pts.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return pts;
}

/** 分离轴定理：存在分离轴（含相切）即视为不相交。 */
function convexSeparated(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i += 1) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const nx = p2[1] - p1[1];
      const ny = -(p2[0] - p1[0]);
      let minA = Infinity;
      let maxA = -Infinity;
      let minB = Infinity;
      let maxB = -Infinity;
      for (const [x, y] of A) {
        const d = x * nx + y * ny;
        if (d < minA) minA = d;
        if (d > maxA) maxA = d;
      }
      for (const [x, y] of B) {
        const d = x * nx + y * ny;
        if (d < minB) minB = d;
        if (d > maxB) maxB = d;
      }
      if (maxA < minB || maxB < minA) return true;
    }
  }
  return false;
}

/** odd-r 六角 6 邻接（奇数行右移半格，与 tileCenter 行相位一致）。 */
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

// ---------- 配色（HSV 距离口径 hypot(环形dh/360, Δs, Δv)） ----------
function hexToHsv(hex) {
  const v = hex.replace('#', '');
  const r = parseInt(v.slice(0, 2), 16) / 255;
  const g = parseInt(v.slice(2, 4), 16) / 255;
  const b = parseInt(v.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}
function hsvDistance(a, b) {
  let dh = Math.abs(a.h - b.h);
  if (dh > 180) dh = 360 - dh;
  return Math.hypot(dh / 360, a.s - b.s, a.v - b.v);
}

// ---------- 预处理 ----------
const hexSrc = readFileSync(new URL('../src/utils/portalRegionHexLayout.js', import.meta.url), 'utf8');
const blockSrc = readFileSync(new URL('../src/utils/portalRegionBlockLayout.js', import.meta.url), 'utf8');
const hexByCode = new Map(REGION_HEX.map((t) => [t.adcode, t]));
const blockByCode = new Map(REGION_BLOCKS.map((b) => [b.adcode, b]));
const blockRings = new Map(REGION_BLOCKS.map((b) => [b.adcode, parseD(b.d)]));

/** A 形态：格 key → 省。 */
const hexOwner = new Map();
for (const tile of REGION_HEX) {
  for (let i = 0; i < tile.cells.length; i += 2) {
    hexOwner.set(`${tile.cells[i]},${tile.cells[i + 1]}`, tile.adcode);
  }
}

/** C 形态：无向边 key → Map(省 → Set(方向))。 */
const edgeMap = new Map();
for (const b of REGION_BLOCKS) {
  for (const ring of blockRings.get(b.adcode)) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j];
      const c = ring[i];
      const forward = a[0] < c[0] || (a[0] === c[0] && a[1] < c[1]);
      const key = forward ? `${a[0]},${a[1]}>${c[0]},${c[1]}` : `${c[0]},${c[1]}>${a[0]},${a[1]}`;
      let byProv = edgeMap.get(key);
      if (!byProv) {
        byProv = new Map();
        edgeMap.set(key, byProv);
      }
      let dirs = byProv.get(b.adcode);
      if (!dirs) {
        dirs = new Set();
        byProv.set(b.adcode, dirs);
      }
      dirs.add(forward ? 'fwd' : 'rev');
    }
  }
}

// ---------- ① 34 省齐全 ----------
test('① 34 省齐全：两形态各 34 项、adcode 唯一且集合一致', () => {
  assert.equal(REGION_HEX.length, 34);
  assert.equal(REGION_BLOCKS.length, 34);
  const hexCodes = REGION_HEX.map((t) => t.adcode);
  const blockCodes = REGION_BLOCKS.map((b) => b.adcode);
  assert.equal(new Set(hexCodes).size, 34);
  assert.equal(new Set(blockCodes).size, 34);
  assert.deepEqual([...hexCodes].sort(), [...blockCodes].sort());
  for (const t of REGION_HEX) {
    assert.match(t.adcode, /^\d{6}$/);
    assert.ok(typeof t.name === 'string' && t.name.length > 0, `${t.adcode} 缺 name`);
  }
  for (const b of REGION_BLOCKS) {
    assert.match(b.adcode, /^\d{6}$/);
    assert.ok(typeof b.name === 'string' && b.name.length > 0, `${b.adcode} 缺 name`);
  }
  assert.deepEqual([...ENLARGED_ADCODES].sort(), ['110000', '120000', '310000', '810000', '820000']);
  assert.equal(new Set(ENLARGED_ADCODES).size, 5);
});

// ---------- ② A 形态 ----------
test('② A：每省 ≥1 格、cells 编码合法、格两两无重叠', () => {
  const seen = new Set();
  let total = 0;
  for (const tile of REGION_HEX) {
    assert.ok(Array.isArray(tile.cells), `${tile.name} cells 非数组`);
    assert.equal(tile.cells.length % 2, 0, `${tile.name} cells 长度须为偶数`);
    const n = tile.cells.length / 2;
    assert.ok(n >= 1, `${tile.name} 零格`);
    for (let i = 0; i < tile.cells.length; i += 2) {
      const r = tile.cells[i];
      const c = tile.cells[i + 1];
      assert.ok(Number.isInteger(r) && Number.isInteger(c), `${tile.name} 格坐标非整数`);
      assert.ok(r >= 0 && c >= 0, `${tile.name} 格坐标为负`);
      const key = `${r},${c}`;
      assert.ok(!seen.has(key), `重复格 ${key}（${tile.name}）`);
      seen.add(key);
      total += 1;
    }
  }
  assert.equal(total, hexOwner.size);
  assert.ok(total >= 800, `总格数异常偏少：${total}`);
});

test('② A：几何口径单一来源（odd-r 0 基，奇数行右移半格）', () => {
  const size = HEX_EDGE_DEG * BLOCK_UNIT;
  const { width, rowStep } = hexGeometry(size);
  assert.ok(Math.abs(width - Math.sqrt(3) * size) < 1e-9);
  assert.ok(Math.abs(rowStep - 1.5 * size) < 1e-9);
  const c00 = tileCenter({ r: 0, c: 0 }, size);
  const c01 = tileCenter({ r: 0, c: 1 }, size);
  const c10 = tileCenter({ r: 1, c: 0 }, size);
  const c20 = tileCenter({ r: 2, c: 0 }, size);
  assert.ok(Math.abs(c00.cx - width / 2) < 1e-9);
  assert.ok(Math.abs(c01.cx - (width / 2 + width)) < 1e-9, '同一行相邻格距 = width');
  assert.ok(Math.abs(c10.cx - width) < 1e-9, '奇数行须右移半格');
  assert.ok(Math.abs(c20.cx - width / 2) < 1e-9, '偶数行不得偏移');
  assert.ok(Math.abs(c00.cy - size) < 1e-9);
  assert.ok(Math.abs(c10.cy - (rowStep + size)) < 1e-9);
  assert.ok(Math.abs(c20.cy - (2 * rowStep + size)) < 1e-9);
  // 单一相位函数：模块内不得出现第二处行相位实现
  assert.equal((hexSrc.match(/r % 2/g) || []).length, 1, '行相位只能有一处定义');
});

test('② A：label 落在本省格；5 小省 label === enlarged 且 leader 端点合法', () => {
  for (const tile of REGION_HEX) {
    const hasCell = (cell) =>
      tile.cells.some((v, i) => i % 2 === 0 && v === cell.r && tile.cells[i + 1] === cell.c);
    if (ENLARGED_ADCODES.includes(tile.adcode)) {
      assert.ok(tile.enlarged, `${tile.name} 缺 enlarged`);
      assert.ok(tile.leader, `${tile.name} 缺 leader`);
      assert.equal(tile.label.r, tile.enlarged.r, `${tile.name} label 未落在放大块`);
      assert.equal(tile.label.c, tile.enlarged.c, `${tile.name} label 未落在放大块`);
      // 放大块倍数由生成器落位决定（0.6° 布局统一 1.95，≤ 上限 ENLARGED_HEX_SCALE）
      assert.ok(
        typeof tile.enlarged.scale === 'number' &&
        Number.isFinite(tile.enlarged.scale) &&
        tile.enlarged.scale > 1 &&
        tile.enlarged.scale <= ENLARGED_HEX_SCALE,
        `${tile.name} enlarged.scale 非法：${tile.enlarged.scale}`
      );
      assert.ok(hasCell(tile.leader.from), `${tile.name} leader.from 不在本省格`);
      assert.equal(tile.leader.to.r, tile.enlarged.r);
      assert.equal(tile.leader.to.c, tile.enlarged.c);
      assert.ok(!hexOwner.has(`${tile.enlarged.r},${tile.enlarged.c}`), `${tile.name} 放大块压在省格上`);
    } else {
      assert.equal(tile.enlarged, undefined, `${tile.name} 不应有 enlarged`);
      assert.equal(tile.leader, undefined, `${tile.name} 不应有 leader`);
      assert.ok(hasCell(tile.label), `${tile.name} label 格不在本省格集合内`);
    }
  }
});

test('② A：台湾 / 海南自然离岸（不与任何其他省格共边共角）', () => {
  const centers = [];
  for (const tile of REGION_HEX) {
    for (let i = 0; i < tile.cells.length; i += 2) {
      const { cx, cy } = tileCenter({ r: tile.cells[i], c: tile.cells[i + 1] }, HEX_EDGE_DEG);
      centers.push({ adcode: tile.adcode, name: tile.name, r: tile.cells[i], c: tile.cells[i + 1], cx, cy });
    }
  }
  const problems = [];
  for (const a of centers) {
    if (!ISLAND_ADCODES.includes(a.adcode)) continue;
    for (const b of centers) {
      if (b.adcode === a.adcode) continue;
      if (Math.hypot(a.cx - b.cx, a.cy - b.cy) <= 2 * HEX_EDGE_DEG + 0.02) {
        problems.push(`${a.name}@${a.r},${a.c} 与 ${b.name}@${b.r},${b.c} 共边/共角`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('② A：放大块六角与任何省格 / 其他放大块均不相交', () => {
  const R = HEX_EDGE_DEG;
  const centers = [];
  for (const [key] of hexOwner) {
    const [r, c] = key.split(',').map(Number);
    const { cx, cy } = tileCenter({ r, c }, R);
    centers.push({ cx, cy });
  }
  const big = [];
  for (const adcode of ENLARGED_ADCODES) {
    const en = hexByCode.get(adcode).enlarged;
    const { cx, cy } = tileCenter(en, R);
    const rr = R * (en.scale ?? ENLARGED_HEX_SCALE);
    const verts = hexVerts(cx, cy, rr);
    big.push({ adcode, cx, cy, rr, verts });
    for (const o of centers) {
      if (Math.hypot(cx - o.cx, cy - o.cy) > rr + R) continue;
      assert.ok(convexSeparated(verts, hexVerts(o.cx, o.cy, R)), `放大块 ${adcode} 与省格相交`);
    }
  }
  for (let i = 0; i < big.length; i += 1) {
    for (let j = i + 1; j < big.length; j += 1) {
      if (Math.hypot(big[i].cx - big[j].cx, big[i].cy - big[j].cy) > big[i].rr + big[j].rr) continue;
      assert.ok(
        convexSeparated(big[i].verts, big[j].verts),
        `放大块 ${big[i].adcode} / ${big[j].adcode} 相交`
      );
    }
  }
});

test('② A：hexViewBox 覆盖全部格心与放大块（含 pad）', () => {
  const size = HEX_EDGE_DEG * BLOCK_UNIT;
  const vb = hexViewBox(size);
  assert.ok(vb.width > 0 && vb.height > 0);
  const inside = (cx, cy, half) =>
    cx - half >= vb.x - 1e-6 &&
    cx + half <= vb.x + vb.width + 1e-6 &&
    cy - half >= vb.y - 1e-6 &&
    cy + half <= vb.y + vb.height + 1e-6;
  const { width } = hexGeometry(size);
  for (const tile of REGION_HEX) {
    for (let i = 0; i < tile.cells.length; i += 2) {
      const { cx, cy } = tileCenter({ r: tile.cells[i], c: tile.cells[i + 1] }, size);
      assert.ok(inside(cx, cy, Math.max(width / 2, size)), `${tile.name} 格心越出 viewBox`);
    }
    if (tile.enlarged) {
      const { cx, cy } = tileCenter(tile.enlarged, size);
      assert.ok(inside(cx, cy, size * tile.enlarged.scale), `${tile.name} 放大块越出 viewBox`);
    }
  }
  const base = hexViewBox(size, 0);
  assert.ok(base.width > 0 && base.height > 0);
  assert.equal(hexViewBox(size, 16).width, base.width + 32);
  assert.equal(hexViewBox(size, 16).height, base.height + 32);
  assert.equal(hexViewBox(size, 16).x, base.x - 16);
  assert.equal(hexViewBox(size, 16).y, base.y - 16);
});

test('② A：陆区无白色空洞（≥4 邻已认领的空白格 = 0；封闭空洞 = 0；独立复算）', () => {
  // 反馈 1：IMG_5191 红色省块中的白色六角空洞。独立复算口径（不依赖生成器）：
  //   栅格 = 数据格 bbox 外扩 2 圈；空白格满足「已认领邻居 ≥4」或「外部洪泛不可达」即违例。
  //   豁免（生成器 ③b 同款，属于「真正的外海」的一部分）：
  //     a) 台湾/海南 2R+0.02 缓冲带（岛屿离岸约束刻意留白）；
  //     b) SEA_ZONES 放大块落位海域矩形（京津→渤海/黄海、沪→东海、港澳→南海）。
  //     注：PROJ 常数与生成器报告同步（来源 v2.5/dev 的 100000_full.json）；
  //     生成器更换 GeoJSON 或调整环过滤后须更新此处（否则违例格会以坐标形式显式报错）。
  const R = HEX_EDGE_DEG;
  let maxR = 0;
  let maxC = 0;
  for (const k of hexOwner.keys()) {
    const [r, c] = k.split(',').map(Number);
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  const rows = maxR + 2;
  const cols = maxC + 2;
  const adjacent = (r, c) => {
    const offs = r % 2
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    return offs
      .map(([dr, dc]) => [r + dr, c + dc])
      .filter(([nr, nc]) => nr >= 0 && nc >= 0 && nr < rows && nc < cols);
  };
  const islandCenters = [];
  for (const tile of REGION_HEX) {
    if (!ISLAND_ADCODES.includes(tile.adcode)) continue;
    for (let i = 0; i < tile.cells.length; i += 2) {
      islandCenters.push(tileCenter({ r: tile.cells[i], c: tile.cells[i + 1] }, R));
    }
  }
  const PROJ = { lon0: 73.502355, latTop: 53.563269, cos0: 0.8191520442889918 };
  const SEA_ZONE_RECTS = [
    { lon: [117.6, 124.6], lat: [33.5, 40.6] },
    { lon: [121.8, 126.8], lat: [25.8, 31.8] },
    { lon: [110.0, 118.5], lat: [15.5, 21.8] }
  ];
  const isExempt = (r, c) => {
    const { cx, cy } = tileCenter({ r, c }, R);
    if (islandCenters.some((o) => Math.hypot(cx - o.cx, cy - o.cy) <= 2 * R + 0.02)) return true;
    const lon = PROJ.lon0 + cx / PROJ.cos0;
    const lat = PROJ.latTop - cy;
    return SEA_ZONE_RECTS.some((z) => lon >= z.lon[0] && lon <= z.lon[1] && lat >= z.lat[0] && lat <= z.lat[1]);
  };
  // 口径 1（用户指定）：不存在「周围 ≥4 邻均为已认领格」的空白格
  const crowded = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (hexOwner.has(`${r},${c}`) || isExempt(r, c)) continue;
      const n = adjacent(r, c).filter(([nr, nc]) => hexOwner.has(`${nr},${nc}`)).length;
      if (n >= 4) crowded.push(`${r},${c}（${n} 邻）`);
    }
  }
  assert.deepEqual(
    crowded,
    [],
    `存在 ≥4 邻已认领的空白格（陆区空洞/浅湾残留）：${crowded.join('; ')}`
  );
  // 口径 2：封闭空洞（从栅格边缘 + 豁免格种子向内洪泛，不可达的空白格 = 0）
  const outside = new Set();
  const stack = [];
  const push = (r, c) => {
    const k = `${r},${c}`;
    if (r < 0 || c < 0 || r >= rows || c >= cols || hexOwner.has(k) || outside.has(k)) return;
    outside.add(k);
    stack.push([r, c]);
  };
  for (let r = 0; r < rows; r += 1) {
    push(r, 0);
    push(r, cols - 1);
  }
  for (let c = 0; c < cols; c += 1) {
    push(0, c);
    push(rows - 1, c);
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (isExempt(r, c)) push(r, c);
    }
  }
  while (stack.length) {
    const [r, c] = stack.pop();
    for (const [nr, nc] of adjacent(r, c)) push(nr, nc);
  }
  const enclosed = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!hexOwner.has(`${r},${c}`) && !outside.has(`${r},${c}`)) enclosed.push(`${r},${c}`);
    }
  }
  assert.deepEqual(
    enclosed,
    [],
    `存在外部洪泛不可达的空白格（封闭陆区空洞）：${enclosed.join('; ')}`
  );
});

test('② A：outline 省界轮廓 = 该省格边集去同省共享边（独立复算、逐边相等）', () => {
  // 反馈 1/5：IMG_5191 黑缝 = pad 缝 + 同省内部六角描边。组件省界描边只画 outline；
  // 本测试独立复算「该省全部格的边去掉同省共享边（count==1）」的边界边集合，
  // 逐边与数据 outline 比对：同省共享边必须被去掉、跨省边保留（两省 outline 在
  // 共享边两侧顶点完全一致 = 自然贴合）；含洞省（河北围京津）须有外环+洞环子路径。
  const R = HEX_EDGE_DEG;
  const q = (v) => Math.round(v * BLOCK_UNIT);
  for (const tile of REGION_HEX) {
    assert.ok(typeof tile.outline === 'string' && tile.outline.length > 0, `${tile.name} 缺 outline`);
    const rings = parseD(tile.outline);
    assert.ok(rings.length >= 1, `${tile.name} outline 解析为空`);
    const gotEdges = new Set();
    for (const ring of rings) {
      assert.ok(ring.length >= 3, `${tile.name} outline 子路径顶点 <3`);
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j];
        const b = ring[i];
        const fwd = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
        gotEdges.add(fwd ? `${a[0]},${a[1]}>${b[0]},${b[1]}` : `${b[0]},${b[1]}>${a[0]},${a[1]}`);
      }
    }
    const counts = new Map();
    for (let i = 0; i < tile.cells.length; i += 2) {
      const { cx, cy } = tileCenter({ r: tile.cells[i], c: tile.cells[i + 1] }, R);
      const vs = [];
      for (let vi = 0; vi < 6; vi += 1) {
        const angle = (Math.PI / 180) * (60 * vi - 90);
        vs.push([q(cx + R * Math.cos(angle)), q(cy + R * Math.sin(angle))]);
      }
      for (let vi = 0; vi < 6; vi += 1) {
        const a = vs[vi];
        const b = vs[(vi + 1) % 6];
        const fwd = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
        const key = fwd ? `${a[0]},${a[1]}>${b[0]},${b[1]}` : `${b[0]},${b[1]}>${a[0]},${a[1]}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    const want = new Set();
    for (const [key, n] of counts) {
      assert.ok(n === 1 || n === 2, `${tile.name} 边被 ${n} 格共享（不可能）`);
      if (n === 1) want.add(key);
    }
    assert.equal(gotEdges.size, want.size, `${tile.name} outline 边数 ${gotEdges.size} ≠ 独立复算边界边 ${want.size}`);
    for (const key of want) {
      assert.ok(gotEdges.has(key), `${tile.name} outline 缺边界边 ${key}（多描了同省共享边或坐标漂移）`);
    }
  }
  // 含洞省抽查：京津格群完全嵌于河北（区域外邻居全为河北 = 封闭洞）时，
  // 河北 outline 须 ≥2 子路径（外环 + 洞环）。任务 #29 后北京 (15,33) 与
  // 天津 (16,34) 共边连通，区域外邻含渤海空白/山东，洞形态消失——按连通
  // 性自适应（外环恒须 ≥1）。
  const hb = REGION_HEX.find((t) => t.adcode === '130000');
  const jjRegion = new Set();
  for (const tile of REGION_HEX) {
    if (tile.adcode !== '110000' && tile.adcode !== '120000') continue;
    for (let i = 0; i < tile.cells.length; i += 2) {
      jjRegion.add(`${tile.cells[i]},${tile.cells[i + 1]}`);
    }
  }
  const jjNbOf = (r, c) =>
    (r % 2
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
    ).map(([dr, dc]) => [r + dr, c + dc]);
  const jjNbOwners = new Set();
  for (const k of jjRegion) {
    const [r, c] = k.split(',').map(Number);
    for (const [nr, nc] of jjNbOf(r, c)) {
      if (jjRegion.has(`${nr},${nc}`)) continue;
      jjNbOwners.add(hexOwner.get(`${nr},${nc}`) ?? '空白');
    }
  }
  const jjEnclosed = jjNbOwners.size === 1 && jjNbOwners.has('130000');
  assert.ok(
    parseD(hb.outline).length >= (jjEnclosed ? 2 : 1),
    jjEnclosed ? '河北 outline 应含洞环（外环+洞环 ≥2 子路径）' : '河北 outline 至少含外环（≥1 子路径）'
  );
});

// ---------- ③ C 形态 ----------
test('③ C：d 格式合法、量化后无退化子路径与相邻重复点', () => {
  const SUBPATH = 'M-?\\d+,-?\\d+(?:L-?\\d+,-?\\d+)+Z';
  const dRe = new RegExp(`^(?:${SUBPATH})+$`);
  for (const b of REGION_BLOCKS) {
    assert.ok(typeof b.d === 'string' && b.d.length > 0, `${b.name} d 为空`);
    assert.match(b.d, dRe, `${b.name} d 格式不符（须为 M x,y L x,y … Z 的多子路径紧凑写法）`);
    const rings = blockRings.get(b.adcode);
    assert.ok(rings.length >= 1, `${b.name} 无子路径`);
    for (const ring of rings) {
      const uniq = new Set(ring.map(([x, y]) => `${x},${y}`));
      assert.ok(uniq.size >= 3, `${b.name} 存在退化子路径（不同点 ${uniq.size}）`);
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        assert.notDeepEqual(ring[j], ring[i], `${b.name} 存在相邻重复点`);
      }
      for (const [x, y] of ring) {
        assert.ok(Number.isInteger(x) && Number.isInteger(y), `${b.name} 顶点未量化为整数`);
      }
    }
  }
});

test('③ C：河北京津洞区被北京/天津块精确覆盖（PIP + 共享边贴合核查）', () => {
  // 反馈 1：IMG_5192 河北/天津一带深色空洞的核查口径。河北 d 的子路径结构 =
  //   主环（环京津 C 形，含京津大洞，洞经渤海湾口与外海连通）+ 廊坊/北三县飞地环
  //   （evenodd 下飞地单独填河北色，属正常语义，不是洞）。独立复算三口径：
  //   1) 京津块内采样点不得侵入河北主环本体（洞区语义成立）；
  //   2) 主环中两端点均与京津块共享的边（洞边界候选）必须逐边出现在京/津块无向
  //      边集中 —— 共享 arc 贴合 = 洞区除渤海开口外被京津块精确覆盖、无露背景缝隙；
  //   3) 每个飞地环内存在「环内且主环外」的采样点（evenodd 飞地语义生效）。
  const rings = blockRings.get('130000');
  assert.ok(rings.length >= 2, `河北应有主环+飞地环（实际 ${rings.length} 个子路径）`);
  const areaOf = (ring) => {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    }
    return Math.abs(a / 2);
  };
  const sorted = [...rings].sort((x, y) => areaOf(y) - areaOf(x));
  const main = sorted[0];
  const enclaves = sorted.slice(1);
  const bjRings = blockRings.get('110000');
  const tjRings = blockRings.get('120000');
  assert.ok(bjRings.length >= 1 && tjRings.length >= 1, '缺北京/天津块环');
  const step = BLOCK_UNIT * HEX_EDGE_DEG / 6; // ≈0.1° 网格采样
  // 口径 1：京津块内采样不侵入河北本体
  let sampledIn = 0;
  const scanBloc = (bbox, blocRings, label) => {
    for (let x = bbox.minX + step / 2; x < bbox.maxX; x += step) {
      for (let y = bbox.minY + step / 2; y < bbox.maxY; y += step) {
        if (!blocRings.some((r) => pointInRing(x, y, r))) continue;
        sampledIn += 1;
        assert.equal(pointInRing(x, y, main), false, `${label}块内采样点 (${x},${y}) 侵入河北主环本体`);
      }
    }
  };
  scanBloc(bboxOf(bjRings), bjRings, '北京');
  scanBloc(bboxOf(tjRings), tjRings, '天津');
  assert.ok(sampledIn >= 20, `京津块采样点过少（${sampledIn}）`);
  // 口径 2：主环洞边界边与京津块边集逐边贴合
  const edgeKey = (a, b) =>
    a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])
      ? `${a[0]},${a[1]}>${b[0]},${b[1]}`
      : `${b[0]},${b[1]}>${a[0]},${a[1]}`;
  const borderVerts = new Set();
  const borderEdges = new Set();
  for (const r of [...bjRings, ...tjRings]) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      borderVerts.add(`${r[i][0]},${r[i][1]}`);
      borderEdges.add(edgeKey(r[j], r[i]));
    }
  }
  let holeEdges = 0;
  for (let i = 0, j = main.length - 1; i < main.length; j = i++) {
    const ka = `${main[j][0]},${main[j][1]}`;
    const kb = `${main[i][0]},${main[i][1]}`;
    if (!borderVerts.has(ka) || !borderVerts.has(kb)) continue;
    holeEdges += 1;
    assert.ok(
      borderEdges.has(edgeKey(main[j], main[i])),
      `河北主环洞边界边 ${ka}~${kb} 不在京/津块边集中（洞区露背景缝隙）`
    );
  }
  assert.ok(holeEdges >= 6, `主环洞边界候选边过少（${holeEdges}），口径可能退化`);
  // 口径 3：每个飞地环内存在「环内且主环外」的采样点（evenodd 飞地语义生效）
  for (let ei = 0; ei < enclaves.length; ei += 1) {
    const en = enclaves[ei];
    const eb = bboxOf([en]);
    // 北三县等飞地环极小（bbox 可能 < 常规步长），步长按 bbox 自适应
    const enStep = Math.max(1, Math.min(step, (eb.maxX - eb.minX) / 4, (eb.maxY - eb.minY) / 4));
    let ok = false;
    for (let x = eb.minX + enStep / 2; x < eb.maxX && !ok; x += enStep) {
      for (let y = eb.minY + enStep / 2; y < eb.maxY && !ok; y += enStep) {
        if (pointInRing(x, y, en) && !pointInRing(x, y, main)) ok = true;
      }
    }
    assert.ok(ok, `河北飞地环 ${ei} 无「环内且主环外」采样点（evenodd 飞地语义失效）`);
  }
});

test('③ C：无开缝 —— 共享边两侧方向必相反、共享省对 ≥ 51、无三省共边', () => {
  let sharedEdges = 0;
  let sameDir = 0;
  let mixedDir = 0;
  let threeProv = 0;
  const pairs = new Set();
  for (const [, byProv] of edgeMap) {
    if (byProv.size >= 3) {
      threeProv += 1;
      continue;
    }
    if (byProv.size !== 2) continue;
    const [a, b] = [...byProv.keys()].sort();
    const dirA = [...byProv.get(a)];
    const dirB = [...byProv.get(b)];
    // 「同省双向」= 该省的洞环与外环沿同一条边贴合共边（量化后洞塌缩贴边，属正常，
    //  evenodd 下不影响填充）；此时只要两侧存在相反走向即视为缝合。
    const hasOpposite = dirA.some((x) => dirB.some((y) => x !== y));
    const hasSame = dirA.some((x) => dirB.some((y) => x === y));
    if (!hasOpposite) {
      sameDir += 1;
      continue;
    }
    if (hasSame) mixedDir += 1;
    sharedEdges += 1;
    pairs.add(`${a}-${b}`);
  }
  assert.equal(sameDir, 0, '存在同向共享边（= 省界开缝 / 重叠）');
  assert.equal(threeProv, 0, '存在被 ≥3 省共享的同一条边');
  assert.ok(sharedEdges > 0, '未检出任何共享省界边');
  assert.ok(pairs.size >= 51, `共享省对数不足：${pairs.size}`);
  assert.ok(mixedDir <= sharedEdges);
});

test('③ C：无重叠 —— 两两侵入深度 ≤ OVERLAP_EPS（量化单位）', () => {
  const codes = REGION_BLOCKS.map((b) => b.adcode);
  const bbs = codes.map((code) => bboxOf(blockRings.get(code)));
  const problems = [];
  let maxDepth = 0;
  for (let i = 0; i < codes.length; i += 1) {
    for (let j = i + 1; j < codes.length; j += 1) {
      const a = bbs[i];
      const b = bbs[j];
      if (a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY) continue;
      const depth = overlapDepth(blockRings.get(codes[i]), blockRings.get(codes[j]), OVERLAP_EPS_UNITS);
      if (depth > maxDepth) maxDepth = depth;
      if (depth > OVERLAP_EPS_UNITS) {
        problems.push(`${codes[i]}/${codes[j]} 侵入 ${depth.toFixed(3)}`);
      }
    }
  }
  assert.deepEqual(problems, []);
  assert.ok(maxDepth <= OVERLAP_EPS_UNITS, `最大侵入 ${maxDepth.toFixed(3)} > ${OVERLAP_EPS_UNITS}`);
});

// ---------- ⑨⑩ 开缝检测（#751 QA 独立复验的 P1 缺陷形态） ----------
test('⑨ C：开缝检测① —— 共享边界链两侧逐顶点一致（端点相同但中间不同且露底 = 0）', () => {
  const ringsByProv = REGION_BLOCKS.map((b) => blockRings.get(b.adcode));
  const r = findSeamMismatches(ringsByProv);
  assert.ok(r.chains > 0, '未检出任何共享边界链');
  assert.ok(r.matched > 0, '未检出任何逐顶点一致的共享链');
  const detail = r.mismatches
    .slice(0, 5)
    .map((m) => {
      const a = REGION_BLOCKS[m.i];
      const b = REGION_BLOCKS[m.j];
      return (
        `${a.name}(${a.adcode}) / ${b.name}(${b.adcode}) 偏差露底 ${m.holePixels} px\n` +
        `      A(${m.lenA}): ${m.seqA.join(' → ')}\n` +
        `      B(${m.lenB}): ${m.seqB.join(' → ')}`
      );
    })
    .join('\n');
  assert.equal(r.mismatchCount, 0, `共享边界链开缝 ${r.mismatchCount} 处：\n${detail}`);
});

test('⑩ C：开缝检测② —— 并集栅格 + 外部洪泛 + PIP 交叉校验，封闭空洞像素 = 0', () => {
  const ringsByProv = REGION_BLOCKS.map((b) => blockRings.get(b.adcode));
  const r = countClosedHoles(ringsByProv, 20);
  assert.ok(r.width > 0 && r.height > 0);
  assert.equal(r.pipConflicts, 0, '空洞像素落入了某个省多边形（栅格填充漏判，测量假象）');
  const detail = r.topComponents.map((c) => `   px=${c.pixels} bbox=${c.bbox.join(',')}`).join('\n');
  assert.equal(r.holePixels, 0, `封闭空洞 ${r.components} 个连通域 / ${r.holePixels} px：\n${detail}`);
});

// ---------- ④ 标签 ----------
test('④ 标签点落在本省多边形内（C：evenodd；5 小省落在放大块中心）', () => {
  const problems = [];
  for (const b of REGION_BLOCKS) {
    assert.ok(Array.isArray(b.label) && b.label.length === 2, `${b.name} label 形状不符`);
    const [lx, ly] = b.label;
    assert.ok(Number.isInteger(lx) && Number.isInteger(ly), `${b.name} label 未量化`);
    if (ENLARGED_ADCODES.includes(b.adcode)) {
      assert.ok(b.enlarged && b.leader, `${b.name} 缺 enlarged / leader`);
      // 任务 #39 F5：5 小省标签可离开自家放大块（避让他省放大块 bbox / 引线 / 标签盒），
      // 但中心须落在块内或距其 bbox ≤ ENLARGED_LABEL_BBOX_TOL_DEG（与生成器自检④ / T① 同口径）；
      // 另设「偏离块中心 ≤ 2.5°」兜底上限（= 1.8° 容差 + 放大块半边长 ≈ 0.65°）。
      const enRingsSvg = parseD(b.enlarged.d);
      const er = pointToRingsDist(lx, ly, enRingsSvg);
      const inTol =
        bboxOutsideDistDeg(lx / BLOCK_UNIT, ly / BLOCK_UNIT, toDegRings(enRingsSvg)) <=
        ENLARGED_LABEL_BBOX_TOL_DEG;
      if (!er.inside && !inTol) {
        problems.push(`${b.name} 标签不在放大块足迹内且距 bbox > ${ENLARGED_LABEL_BBOX_TOL_DEG}°`);
      }
      const dxC = Math.abs(lx - b.enlarged.center[0]);
      const dyC = Math.abs(ly - b.enlarged.center[1]);
      const centerMax = 2.5;
      if (dxC > centerMax * BLOCK_UNIT || dyC > centerMax * BLOCK_UNIT) {
        problems.push(
          `${b.name} 标签偏离放大块中心过大 (${(dxC / BLOCK_UNIT).toFixed(2)},${(dyC / BLOCK_UNIT).toFixed(2)})°`
        );
      }
      assert.deepEqual(b.leader.to, b.enlarged.center);
    } else {
      assert.equal(b.enlarged, undefined, `${b.name} 不应有 enlarged`);
      assert.equal(b.leader, undefined, `${b.name} 不应有 leader`);
      const r = pointToRingsDist(lx, ly, blockRings.get(b.adcode));
      if (!r.inside) problems.push(`${b.name} 标签点不在本省块内`);
    }
  }
  assert.deepEqual(problems, []);
});

// ---------- ⑤ 放大块无重叠 ----------
test('⑤ C：放大块与任何省块 / 其他放大块无面积重叠', () => {
  const enlarged = ENLARGED_ADCODES.map((code) => ({
    code,
    rings: parseD(blockByCode.get(code).enlarged.d)
  }));
  const problems = [];
  for (const e of enlarged) {
    for (const b of REGION_BLOCKS) {
      if (ringsAreaOverlap(e.rings, blockRings.get(b.adcode))) {
        problems.push(`放大块 ${e.code} 与省块 ${b.name} 重叠`);
      }
    }
  }
  for (let i = 0; i < enlarged.length; i += 1) {
    for (let j = i + 1; j < enlarged.length; j += 1) {
      if (ringsAreaOverlap(enlarged[i].rings, enlarged[j].rings)) {
        problems.push(`放大块 ${enlarged[i].code} / ${enlarged[j].code} 重叠`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

// ---------- ⑥ 九段线缺席 ----------
test('⑥ 九段线缺席（两模块数据不含 100000_JD，省名不含「九段」）', () => {
  assert.ok(!hexSrc.includes('100000_JD'), 'A 模块出现九段线 adcode');
  assert.ok(!blockSrc.includes('100000_JD'), 'C 模块出现九段线 adcode');
  // 注：模块头注释会合法提到「九段线不参与」，故只对**数据**（省名 / adcode）做断言。
  for (const t of REGION_HEX) {
    assert.notEqual(t.adcode, '100000_JD');
    assert.ok(!/九段/.test(t.name), `A 省名含「九段」：${t.name}`);
  }
  for (const b of REGION_BLOCKS) {
    assert.notEqual(b.adcode, '100000_JD');
    assert.ok(!/九段/.test(b.name), `C 省名含「九段」：${b.name}`);
  }
  assert.ok(!hexByCode.has('100000_JD'));
  assert.ok(!blockByCode.has('100000_JD'));
});

// ---------- ⑦ 体积 ----------
test('⑦ 体积上限：A ≤ 30 KB、C ≤ 40 KB', () => {
  const hexBytes = Buffer.byteLength(hexSrc, 'utf8');
  const blockBytes = Buffer.byteLength(blockSrc, 'utf8');
  assert.ok(hexBytes <= HEX_MAX_BYTES, `A 体积 ${hexBytes} > ${HEX_MAX_BYTES}`);
  assert.ok(blockBytes <= BLOCK_MAX_BYTES, `C 体积 ${blockBytes} > ${BLOCK_MAX_BYTES}`);
});

// ---------- viewBox 语义 ----------
test('C：BLOCK_BBOX / blockViewBox 语义一致且覆盖全部顶点', () => {
  const all = [];
  for (const b of REGION_BLOCKS) {
    for (const ring of blockRings.get(b.adcode)) all.push(...ring);
    if (b.enlarged) for (const ring of parseD(b.enlarged.d)) all.push(...ring);
  }
  const bb = bboxOf([all]);
  assert.equal(BLOCK_BBOX.x, bb.minX);
  assert.equal(BLOCK_BBOX.y, bb.minY);
  assert.equal(BLOCK_BBOX.width, bb.maxX - bb.minX);
  assert.equal(BLOCK_BBOX.height, bb.maxY - bb.minY);
  const vb = blockViewBox();
  assert.equal(vb.x, BLOCK_BBOX.x - 8);
  assert.equal(vb.y, BLOCK_BBOX.y - 8);
  assert.equal(vb.width, BLOCK_BBOX.width + 16);
  assert.equal(vb.height, BLOCK_BBOX.height + 16);
  assert.equal(BLOCK_UNIT, 100);
});

// ---------- ⑧ 配色区分度 ----------
test('⑧ 配色区分度：按新共边关系（A 6 邻接 ∪ C 共享省对）HSV ≥ 0.15', () => {
  const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const pairs = new Set();
  for (const [key, adcode] of hexOwner) {
    const [r, c] = key.split(',').map(Number);
    for (const [nr, nc] of hexNeighbors(r, c)) {
      const other = hexOwner.get(`${nr},${nc}`);
      if (!other || other === adcode) continue;
      pairs.add(pairKey(adcode, other));
    }
  }
  for (const [, byProv] of edgeMap) {
    if (byProv.size !== 2) continue;
    const [a, b] = [...byProv.keys()];
    pairs.add(pairKey(a, b));
  }
  assert.ok(pairs.size >= 51, `共边省对数不足：${pairs.size}`);
  const rows = [];
  const missing = [];
  for (const pk of pairs) {
    const [a, b] = pk.split('-');
    if (!PROVINCE_COLORS[a] || !PROVINCE_COLORS[b]) {
      missing.push(pk);
      continue;
    }
    rows.push({ pair: pk, d: hsvDistance(hexToHsv(PROVINCE_COLORS[a]), hexToHsv(PROVINCE_COLORS[b])) });
  }
  assert.deepEqual(missing, [], '存在缺色的省');
  rows.sort((x, y) => x.d - y.d);
  const worst = rows[0].d;
  assert.ok(
    worst >= COLOR_MIN_DISTANCE,
    `最差共边省对 ${rows[0].pair} HSV 距离 ${worst.toFixed(4)} < ${COLOR_MIN_DISTANCE}`
  );
});

// ---------- 任务23 标签防碰撞（与生成器 ⑤½/⑨½ 同口径） ----------
// 任务 #39 F4：字宽改**实测渲染口径**。桌面 SVG 定高 425px、block viewBox 5061×3558
// → 1x scale = 425/3558 ≈ 0.1195 → fontSize = max(13, 11/scale) = 92.09 单位/字 = 0.9209°
// （David 浏览器 computed fontSize 实测 92.0894px；hex viewBox 4968×3556 → 0.9204°）。
// 旧值 0.72° 低估 28%，会把渲染上仍重叠的标签盒判为已分离（北京×河北实测 x 隙 −1.813px）。
// 取 0.93°（实测 + 1% 字形余量），与生成器 LABEL_FONT_DEG 同一常量。
// 文本盒 = 中文字数×字宽 + 四向边距 0.06°；引线安全距 0.1°（生成器 LEADER_CLEAR_DEG）。
const LABEL_FONT_DEG = 0.93;
const LABEL_PAD_DEG = 0.06;
const LEADER_CLEAR_DEG = 0.1;
// 任务 #39 F4：标签盒之间最小净距（度；与生成器 LABEL_GAP_DEG 同口径）。
// 仅判「不相交」时京津首解净距仅 0.01°（0.12px @1x），渲染上贴死，故统一要求 ≥ 0.1°。
const LABEL_GAP_DEG = 0.1;
// 用户点名省（任务 23 + 任务 27 合并 18 省）：
//   任务 23 修遮挡组：陕西/重庆/江西/江苏；居中组：内蒙古/四川/西藏/青海/广东/湖南/新疆/广西
//   任务 27 追加：黑龙江/云南/吉林/辽宁/山东/甘肃
const NAMED_PROVINCES = [
  '610000', '500000', '360000', '320000', '150000', '510000',
  '540000', '630000', '440000', '430000', '650000', '450000',
  '230000', '530000', '220000', '210000', '370000', '620000'
];
// 任务 #39 F4：京津豁免已解除 —— 两形态标签盒两两不相交是**硬断言**（无豁免对）。
// 任务 #39 F5：5 小省标签允许偏离**自家放大块 bbox** 的上限（度；与生成器
// ENLARGED_LABEL_BBOX_TOL_DEG 同口径，5 小省统一生效）。上限理由：标签与放大块的关联由
// 引线（止于块中心）维持，1x 视图下 1.8° ≈ 21.5px 仍可追线；再大则视觉归属变弱。
const ENLARGED_LABEL_BBOX_TOL_DEG = 1.8;

/** 环组 bbox → 盒形 {x0,y0,x1,y1}（度平面；任务 #39 F5 放大块 bbox 障碍）。 */
function bboxOfRingsDeg(rings) {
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

/** 点到环组 bbox 的外部距离（度平面；点在 bbox 内 = 0）。 */
function bboxOutsideDistDeg(px, py, rings) {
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
// 点名省居中容差：A 按 0.6° 格粒度允许避让移动 ≤ 1.6°（实测最大广东 1.52，港澳块/引线挤占）；
// C 实测最大 0.52°，容差 0.6°。
const NAMED_OFF_MAX_HEX = 1.6;
const NAMED_OFF_MAX_BLOCK = 0.6;
// 任务 #41：甘肃标签按用户拍板移至陇原段（宁夏正下方）——甘肃为「Hexi 走廊 + 陇原」
// 两段式版图，标签距 37 格全簇质心必然 ~4.31°（label 格 (20,24) 由 LABEL_TARGET_OVERRIDES
// 目标点改指陇原段 16 格质心后选出，距陇原段质心 0.57° 的最优可行格），原 1.6° 上限
// 对两段式版图的标签位置 override 不适用，显式单列（非静默放宽）。
const NAMED_OFF_SPECIAL_HEX = { '620000': 5.0 };

/** 标签文本盒（度平面）：中文字数×字号估宽 + 四向边距（与生成器 labelBox 同式）。 */
function labelBoxDeg(cx, cy, name) {
  const hw = (name.length * LABEL_FONT_DEG) / 2 + LABEL_PAD_DEG;
  const hh = LABEL_FONT_DEG / 2 + LABEL_PAD_DEG;
  return { cx, cy, hw, hh, x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
}

function boxesOverlapDeg(a, b) {
  return !(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1);
}

/** 两盒净距（度；负 = 相交）：各轴分离量的最大值（与生成器 boxGap 同式）。 */
function boxGapDeg(a, b) {
  return Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1);
}

/** 盒到线段的最小距离（度平面；0 = 线段穿过盒）。 */
function boxToSegDistDeg(bb, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((bb.cx - ax) * dx + (bb.cy - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = ax + t * dx;
  const py = ay + t * dy;
  return Math.hypot(Math.max(bb.x0 - px, 0, px - bb.x1), Math.max(bb.y0 - py, 0, py - bb.y1));
}

/** 盒与环组相交（度平面）：环顶点落盒内 / 盒角在环内 / 盒边与环边严格相交。 */
function boxHitsRingsDeg(bb, rings) {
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
  const edges = [
    [corners[0], corners[1]],
    [corners[1], corners[2]],
    [corners[2], corners[3]],
    [corners[3], corners[0]]
  ];
  for (const ring of rings) {
    for (const [px, py] of corners) {
      if (pointInRing(px, py, ring)) return true;
    }
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      for (const e of edges) {
        if (segsIntersect(ring[j], ring[i], e[0], e[1])) return true;
      }
    }
  }
  return false;
}

/** pointy-top 六角顶点（度平面，顶点角 60i-90，与渲染端 tile 形状一致）。 */
function hexVertsDeg(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 180) * (60 * i - 90);
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return [pts];
}

/** 环面积加权质心（度平面；扁平环列表按绝对面积加权，洞环影响可忽略）。 */
function centroidOfDeg(ringsSvg) {
  let A = 0;
  let X = 0;
  let Y = 0;
  for (const ring0 of ringsSvg) {
    const ring = ring0.map(([x, y]) => [x / BLOCK_UNIT, y / BLOCK_UNIT]);
    let a = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const cr = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
      a += cr;
      cx += (ring[j][0] + ring[i][0]) * cr;
      cy += (ring[j][1] + ring[i][1]) * cr;
    }
    a /= 2;
    const absA = Math.abs(a);
    A += absA;
    X += absA * (a ? cx / (6 * a) : ring[0][0]);
    Y += absA * (a ? cy / (6 * a) : ring[0][1]);
  }
  return { x: X / A, y: Y / A };
}

const toDegRings = (ringsSvg) => ringsSvg.map((ring) => ring.map(([x, y]) => [x / BLOCK_UNIT, y / BLOCK_UNIT]));

// T① 每省标签中心落在自己区域内（A：非放大省 label∈本省格、小省 label∈放大块格；C：PIP 本省块，小省在自家放大块内）
test('任务23 T① 每省标签中心落在自己区域内（两形态）', () => {
  for (const tile of REGION_HEX) {
    if (ENLARGED_ADCODES.includes(tile.adcode)) {
      assert.equal(tile.label.r, tile.enlarged.r, `A ${tile.name} 标签中心不在自家放大块格`);
      assert.equal(tile.label.c, tile.enlarged.c, `A ${tile.name} 标签中心不在自家放大块格`);
      // 任务 #39 F5：labelShift（整数 SVG 单位）偏移后中心仍须落在自家放大块六角内
      const sh = tile.labelShift ?? [0, 0];
      const { cx, cy } = tileCenter(tile.enlarged, HEX_EDGE_DEG);
      const rings = hexVertsDeg(cx, cy, HEX_EDGE_DEG * tile.enlarged.scale);
      const moved = pointToRingsDist(cx + sh[0] / BLOCK_UNIT, cy + sh[1] / BLOCK_UNIT, rings);
      assert.ok(moved.inside, `A ${tile.name} labelShift 后标签中心不在自家放大块六角内`);
      continue;
    }
    const hasCell = (cell) =>
      tile.cells.some((v, i) => i % 2 === 0 && v === cell.r && tile.cells[i + 1] === cell.c);
    assert.ok(hasCell(tile.label), `A ${tile.name} 标签中心不在本省格`);
    // 任务 #40③：普通省 labelShift（LABEL_SHIFT_OVERRIDES）偏移后中心仍须落在自家格六角内
    const shN = tile.labelShift ?? [0, 0];
    if (shN[0] !== 0 || shN[1] !== 0) {
      const { cx, cy } = tileCenter(tile.label, HEX_EDGE_DEG);
      const moved = pointToRingsDist(
        cx + shN[0] / BLOCK_UNIT,
        cy + shN[1] / BLOCK_UNIT,
        hexVertsDeg(cx, cy, HEX_EDGE_DEG)
      );
      assert.ok(moved.inside, `A ${tile.name} labelShift 后标签中心不在自家格六角内`);
    }
  }
  for (const b of REGION_BLOCKS) {
    const rings = ENLARGED_ADCODES.includes(b.adcode)
      ? toDegRings(parseD(b.enlarged.d))
      : toDegRings(blockRings.get(b.adcode));
    const lx = b.label[0] / BLOCK_UNIT;
    const ly = b.label[1] / BLOCK_UNIT;
    const r = pointToRingsDist(lx, ly, rings);
    // 任务 #39 F5：5 小省标签可离开自家放大块，中心须在块内或距其 bbox ≤ 容差（与生成器自检④同口径）
    const ok =
      r.inside ||
      (ENLARGED_ADCODES.includes(b.adcode) && bboxOutsideDistDeg(lx, ly, rings) <= ENLARGED_LABEL_BBOX_TOL_DEG);
    assert.ok(ok, `C ${b.name} 标签中心不在本省${ENLARGED_ADCODES.includes(b.adcode) ? '放大块' : '块'}内`);
  }
});

// T② 29 非放大省标签盒不撞放大块足迹、与引线距离 ≥ 阈值（两形态；小省标签在自家放大块上，豁免）
test('任务23 T② 29 省标签盒不撞放大块足迹、距引线 ≥ 0.1°（两形态）', () => {
  // A 形态（度平面）
  const hexFootprints = REGION_HEX.filter((t) => t.enlarged).map((t) => {
    const { cx, cy } = tileCenter(t.enlarged, HEX_EDGE_DEG);
    return { name: t.name, rings: hexVertsDeg(cx, cy, HEX_EDGE_DEG * t.enlarged.scale) };
  });
  const hexLeaders = REGION_HEX.filter((t) => t.enlarged).map((t) => {
    const from = tileCenter(t.leader.from, HEX_EDGE_DEG);
    const to = tileCenter(t.leader.to, HEX_EDGE_DEG);
    return { name: t.name, x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy };
  });
  let hexChecked = 0;
  for (const tile of REGION_HEX) {
    if (ENLARGED_ADCODES.includes(tile.adcode)) continue;
    hexChecked += 1;
    const { cx, cy } = tileCenter(tile.label, HEX_EDGE_DEG);
    const bb = labelBoxDeg(cx, cy, tile.name);
    for (const f of hexFootprints) {
      assert.ok(!boxHitsRingsDeg(bb, f.rings), `A ${tile.name} 标签盒撞 ${f.name} 放大块足迹`);
    }
    for (const l of hexLeaders) {
      const d = boxToSegDistDeg(bb, l.x1, l.y1, l.x2, l.y2);
      assert.ok(
        d >= LEADER_CLEAR_DEG,
        `A ${tile.name} 标签盒距 ${l.name} 引线 ${d.toFixed(3)}° < ${LEADER_CLEAR_DEG}°`
      );
    }
  }
  assert.equal(hexChecked, 29);
  // C 形态（SVG 单位 → 度平面）
  const blkFootprints = REGION_BLOCKS.filter((b) => b.enlarged).map((b) => ({
    name: b.name,
    rings: toDegRings(parseD(b.enlarged.d))
  }));
  const blkLeaders = REGION_BLOCKS.filter((b) => b.leader).map((b) => ({
    name: b.name,
    x1: b.leader.from[0] / BLOCK_UNIT,
    y1: b.leader.from[1] / BLOCK_UNIT,
    x2: b.leader.to[0] / BLOCK_UNIT,
    y2: b.leader.to[1] / BLOCK_UNIT
  }));
  let blkChecked = 0;
  for (const b of REGION_BLOCKS) {
    if (ENLARGED_ADCODES.includes(b.adcode)) continue;
    blkChecked += 1;
    const bb = labelBoxDeg(b.label[0] / BLOCK_UNIT, b.label[1] / BLOCK_UNIT, b.name);
    for (const f of blkFootprints) {
      assert.ok(!boxHitsRingsDeg(bb, f.rings), `C ${b.name} 标签盒撞 ${f.name} 放大块足迹`);
    }
    for (const l of blkLeaders) {
      const d = boxToSegDistDeg(bb, l.x1, l.y1, l.x2, l.y2);
      assert.ok(
        d >= LEADER_CLEAR_DEG,
        `C ${b.name} 标签盒距 ${l.name} 引线 ${d.toFixed(3)}° < ${LEADER_CLEAR_DEG}°`
      );
    }
  }
  assert.equal(blkChecked, 29);
});

// T③ 任务 #39 F4/F5：两形态标签盒（渲染口径 0.93°/字）两两净距 ≥ LABEL_GAP_DEG
// + 不压他省放大块 bbox。无豁免对：京津在 F4 已错位分离（原 BOX_EXEMPT_PAIRS 已删除）。
test('任务 #39 T③ 两形态标签盒净距 ≥ 0.1° 且不压他省放大块 bbox（渲染口径，无豁免）', () => {
  const hexBoxes = REGION_HEX.map((t) => {
    const { cx, cy } = tileCenter(t.label, HEX_EDGE_DEG);
    const sh = t.labelShift ?? [0, 0];
    return {
      ad: t.adcode,
      name: t.name,
      box: labelBoxDeg(cx + sh[0] / BLOCK_UNIT, cy + sh[1] / BLOCK_UNIT, t.name)
    };
  });
  const hexEnlarged = REGION_HEX.filter((t) => t.enlarged).map((t) => {
    const { cx, cy } = tileCenter(t.enlarged, HEX_EDGE_DEG);
    return {
      ad: t.adcode,
      name: t.name,
      box: bboxOfRingsDeg(hexVertsDeg(cx, cy, HEX_EDGE_DEG * t.enlarged.scale))
    };
  });
  for (let i = 0; i < hexBoxes.length; i += 1) {
    for (let j = i + 1; j < hexBoxes.length; j += 1) {
      const g = boxGapDeg(hexBoxes[i].box, hexBoxes[j].box);
      assert.ok(
        g >= LABEL_GAP_DEG - 1e-9,
        `A ${hexBoxes[i].name} 与 ${hexBoxes[j].name} 标签盒净距 ${g.toFixed(3)}° < ${LABEL_GAP_DEG}°`
      );
    }
    for (const e of hexEnlarged) {
      if (e.ad === hexBoxes[i].ad) continue;
      assert.ok(
        !boxesOverlapDeg(hexBoxes[i].box, e.box),
        `A ${hexBoxes[i].name} 标签盒压 ${e.name} 放大块 bbox`
      );
    }
  }
  const blkBoxes = REGION_BLOCKS.map((b) => ({
    ad: b.adcode,
    name: b.name,
    box: labelBoxDeg(b.label[0] / BLOCK_UNIT, b.label[1] / BLOCK_UNIT, b.name)
  }));
  const blkEnlarged = REGION_BLOCKS.filter((b) => b.enlarged).map((b) => ({
    ad: b.adcode,
    name: b.name,
    box: bboxOfRingsDeg(toDegRings(parseD(b.enlarged.d)))
  }));
  for (let i = 0; i < blkBoxes.length; i += 1) {
    for (let j = i + 1; j < blkBoxes.length; j += 1) {
      const g = boxGapDeg(blkBoxes[i].box, blkBoxes[j].box);
      assert.ok(
        g >= LABEL_GAP_DEG - 1e-9,
        `C ${blkBoxes[i].name} 与 ${blkBoxes[j].name} 标签盒净距 ${g.toFixed(3)}° < ${LABEL_GAP_DEG}°`
      );
    }
    for (const e of blkEnlarged) {
      if (e.ad === blkBoxes[i].ad) continue;
      assert.ok(
        !boxesOverlapDeg(blkBoxes[i].box, e.box),
        `C ${blkBoxes[i].name} 标签盒压 ${e.name} 放大块 bbox`
      );
    }
  }
});

// 任务 #36：块状港澳标签按**实际渲染字宽**（0.93°/字）判盒，两盒不得相交且 x 向净隙 ≥ 0.70°。
// #39 F4 起 0.93° 已是全局 LABEL_FONT_DEG，本条复用同一常量；
// 换算依据：viewBox 5061×3558、桌面 SVG 定高 425px → 1x scale=425/3558≈0.1195，
// 渲染端 fontSize=max(13,11/scale)=92.1 单位/字=0.921°；8px = 8/scale = 66.97 单位。
test('任务 #36 块状港澳标签实际渲染口径（0.93°/字）盒不相交且净隙 ≥ 0.70°（≥8px @ 1x）', () => {
  const GAP_MIN_DEG = 0.7;
  const hw = (name) => (name.length * LABEL_FONT_DEG) / 2 + LABEL_PAD_DEG;
  const hk = blockByCode.get('810000');
  const mo = blockByCode.get('820000');
  assert.ok(hk && mo, '港澳块状数据缺失');
  const hkX = hk.label[0] / BLOCK_UNIT;
  const moX = mo.label[0] / BLOCK_UNIT;
  const gapDeg = hkX - hw('香港') - (moX + hw('澳门'));
  assert.ok(
    gapDeg >= GAP_MIN_DEG - 1e-9,
    `港澳标签盒 x 向净隙 ${gapDeg.toFixed(3)}° < ${GAP_MIN_DEG}°（1x 需 ≥8px）`
  );
  assert.ok(hkX > moX, '香港标签必须明显位于澳门标签右侧（用户原话「香港可以靠右一点」）');
  const scale1x = 425 / blockViewBox().height;
  const gapPx = gapDeg * BLOCK_UNIT * scale1x;
  assert.ok(gapPx >= 8, `1x 视图港澳标签净隙 ${gapPx.toFixed(2)}px < 8px`);
  // 引线仍止于各自放大块中心（标签与块的关联由引线维持）
  assert.deepEqual(hk.leader.to, hk.enlarged.center, '香港引线终点应为自家放大块中心');
  assert.deepEqual(mo.leader.to, mo.enlarged.center, '澳门引线终点应为自家放大块中心');
});

// T④ 点名 12 省尽量居中（距质心 ≤ 容差）且无硬遮挡（足迹 / 引线 / 他省标签盒）
test('任务23 T④ 点名 12 省距质心 ≤ 容差且无硬遮挡（逐省）', () => {
  const hexFootprints = REGION_HEX.filter((t) => t.enlarged).map((t) => {
    const { cx, cy } = tileCenter(t.enlarged, HEX_EDGE_DEG);
    return { name: t.name, rings: hexVertsDeg(cx, cy, HEX_EDGE_DEG * t.enlarged.scale) };
  });
  const hexLeaders = REGION_HEX.filter((t) => t.enlarged).map((t) => {
    const from = tileCenter(t.leader.from, HEX_EDGE_DEG);
    const to = tileCenter(t.leader.to, HEX_EDGE_DEG);
    return { name: t.name, x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy };
  });
  const blkFootprints = REGION_BLOCKS.filter((b) => b.enlarged).map((b) => ({
    name: b.name,
    rings: toDegRings(parseD(b.enlarged.d))
  }));
  const blkLeaders = REGION_BLOCKS.filter((b) => b.leader).map((b) => ({
    name: b.name,
    x1: b.leader.from[0] / BLOCK_UNIT,
    y1: b.leader.from[1] / BLOCK_UNIT,
    x2: b.leader.to[0] / BLOCK_UNIT,
    y2: b.leader.to[1] / BLOCK_UNIT
  }));
  const blkBoxes = REGION_BLOCKS.map((b) => ({
    ad: b.adcode,
    name: b.name,
    box: labelBoxDeg(b.label[0] / BLOCK_UNIT, b.label[1] / BLOCK_UNIT, b.name)
  }));
  for (const ad of NAMED_PROVINCES) {
    const tile = hexByCode.get(ad);
    const b = blockByCode.get(ad);
    assert.ok(tile && b, `点名省缺失：${ad}`);
    // A：距本省格簇质心 ≤ 容差；不撞足迹 / 引线
    let sx = 0;
    let sy = 0;
    const n = tile.cells.length / 2;
    for (let i = 0; i < tile.cells.length; i += 2) {
      const { cx, cy } = tileCenter({ r: tile.cells[i], c: tile.cells[i + 1] }, HEX_EDGE_DEG);
      sx += cx;
      sy += cy;
    }
    const { cx: hlx, cy: hly } = tileCenter(tile.label, HEX_EDGE_DEG);
    const hexOff = Math.hypot(hlx - sx / n, hly - sy / n);
    const hexOffMax = NAMED_OFF_SPECIAL_HEX[ad] ?? NAMED_OFF_MAX_HEX;
    assert.ok(
      hexOff <= hexOffMax,
      `A ${tile.name} 标签距格簇质心 ${hexOff.toFixed(3)}° > ${hexOffMax}°`
    );
    const hbb = labelBoxDeg(hlx, hly, tile.name);
    for (const f of hexFootprints) {
      assert.ok(!boxHitsRingsDeg(hbb, f.rings), `A ${tile.name} 标签盒撞 ${f.name} 放大块足迹`);
    }
    for (const l of hexLeaders) {
      const d = boxToSegDistDeg(hbb, l.x1, l.y1, l.x2, l.y2);
      assert.ok(d >= LEADER_CLEAR_DEG, `A ${tile.name} 标签盒距 ${l.name} 引线 ${d.toFixed(3)}° < ${LEADER_CLEAR_DEG}°`);
    }
    // C：距面积加权质心 ≤ 容差；不撞足迹 / 引线 / 他省标签盒
    const g = centroidOfDeg(blockRings.get(ad));
    const lx = b.label[0] / BLOCK_UNIT;
    const ly = b.label[1] / BLOCK_UNIT;
    const blkOff = Math.hypot(lx - g.x, ly - g.y);
    assert.ok(
      blkOff <= NAMED_OFF_MAX_BLOCK,
      `C ${b.name} 标签距面积质心 ${blkOff.toFixed(3)}° > ${NAMED_OFF_MAX_BLOCK}°`
    );
    const bbb = labelBoxDeg(lx, ly, b.name);
    for (const f of blkFootprints) {
      assert.ok(!boxHitsRingsDeg(bbb, f.rings), `C ${b.name} 标签盒撞 ${f.name} 放大块足迹`);
    }
    for (const l of blkLeaders) {
      const d = boxToSegDistDeg(bbb, l.x1, l.y1, l.x2, l.y2);
      assert.ok(d >= LEADER_CLEAR_DEG, `C ${b.name} 标签盒距 ${l.name} 引线 ${d.toFixed(3)}° < ${LEADER_CLEAR_DEG}°`);
    }
    for (const o of blkBoxes) {
      if (o.ad === ad) continue;
      const g = boxGapDeg(bbb, o.box);
      assert.ok(g >= LABEL_GAP_DEG - 1e-9, `C ${b.name} 与 ${o.name} 标签盒净距 ${g.toFixed(3)}° < ${LABEL_GAP_DEG}°`);
    }
  }
});

// 任务 #41：甘肃 hex 标签按用户拍板落在宁夏正下方陇原段 9 格内（LABEL_TARGET_OVERRIDES
// 目标点改指陇原段 16 格质心后，评估器选出的最优可行格为 (20,24)）
test('任务 #41 甘肃 hex 标签落在宁夏下方陇原段', () => {
  const gs = REGION_HEX.find((t) => t.adcode === '620000');
  assert.ok(gs, '甘肃条目缺失');
  const longyuan9 = [
    [20, 23], [20, 24], [20, 25], [20, 26],
    [21, 23], [21, 24], [21, 25],
    [22, 24], [22, 25]
  ];
  assert.ok(
    longyuan9.some(([r, c]) => gs.label.r === r && gs.label.c === c),
    `A 甘肃标签 (${gs.label.r},${gs.label.c}) 未落在宁夏正下方陇原段 9 格内`
  );
});
