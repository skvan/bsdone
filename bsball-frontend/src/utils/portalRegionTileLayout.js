// #751 —— 「等大六角 × 面积枚数」tilegram 布局数据（tile cartogram）。
// 本文件由 scripts/generate-region-tilegram.mjs 生成后以常量提交，运行时不读 GeoJSON、不依赖 vue。
// 重生成命令（输出 JSON 后，按 provinces[] / lattice 同步下方常量）：
//   git show v2.5/dev:bsball_project/webapps/bs-ball/geo/datav-bound/100000_full.json \
//     | node scripts/generate-region-tilegram.mjs > /tmp/region-tilegram.json
// 口径：r=行（1..ROWS，自北向南）、c=列（1..COLS，自西向东），奇数行渲染时右移半格
// （pointy-top 六角，以 0 基行索引判断奇偶）。
// 格数映射：n = max(1, round(k·share^0.4))，k≈12.74、幂压缩 0.4、全国总格数 88（目标区间 80–100）；
// 排布为按格数降序的序贯轮转 BFS 区域生长（高分 lattice 21×21，选组按「位置审计全 PASS 优先 +
// 距离平方和」），并带人工锚点覆盖表（山东/山西/陕西/河南/湖北/湖南/四川/云南/京津等）与
// 台湾/海南离岸保护区（岛屿格与任何其他省格切比雪夫距离 ≥2、独立落于空白海域）；
// 位置自检（真实方位角 vs lattice 簇质心方位角，点名省 <30°、其余 <45°）随生成器自检通过。
// 算法详见生成器脚本头注释。

// 真实面积 <0.2% 的省级行政区（京津沪港澳）：渲染强调外环以便点选。
export const EMPHASIZED_ADCODES = ['110000', '120000', '310000', '810000', '820000'];

// 已用格 bbox（1 基）：r3-16、c3-20；LATTICE_ROWS/COLS 为 bbox 右下角（格坐标 1 基上界，
// 即全部格满足 1 ≤ r ≤ LATTICE_ROWS、1 ≤ c ≤ LATTICE_COLS）。
export const LATTICE_COLS = 20;
export const LATTICE_ROWS = 16;

// name 为界面短名（简体中文，与现网地理图 hover 标签同源口径）；adcode 用于推导所属大区；
// cells 为该省全部格（1 基，面积枚数）；labelCell 为省名标注格（簇内到其他格距离和最小，
// 组件侧实际用簇的连续质心定位文字，见 PortalRegionTileMap.vue）；emphasized 省见 EMPHASIZED_ADCODES。
// 台湾（710000）/海南（460000）独立落于东南/南海域，与大陆各省均不共边不共角。
export const REGION_TILEGRAM = [
  { name: '北京', adcode: '110000', emphasized: true, cells: [{ r: 7, c: 14 }], labelCell: { r: 7, c: 14 } },
  { name: '天津', adcode: '120000', emphasized: true, cells: [{ r: 8, c: 17 }], labelCell: { r: 8, c: 17 } },
  { name: '河北', adcode: '130000', emphasized: false, cells: [{ r: 7, c: 15 }, { r: 8, c: 15 }, { r: 8, c: 16 }], labelCell: { r: 8, c: 15 } },
  { name: '山西', adcode: '140000', emphasized: false, cells: [{ r: 8, c: 12 }, { r: 9, c: 13 }], labelCell: { r: 9, c: 13 } },
  { name: '内蒙古', adcode: '150000', emphasized: false, cells: [{ r: 4, c: 13 }, { r: 4, c: 14 }, { r: 5, c: 14 }, { r: 5, c: 15 }, { r: 6, c: 13 }, { r: 6, c: 14 }], labelCell: { r: 5, c: 14 } },
  { name: '辽宁', adcode: '210000', emphasized: false, cells: [{ r: 6, c: 15 }, { r: 7, c: 16 }], labelCell: { r: 7, c: 16 } },
  { name: '吉林', adcode: '220000', emphasized: false, cells: [{ r: 5, c: 18 }, { r: 5, c: 19 }, { r: 6, c: 18 }], labelCell: { r: 6, c: 18 } },
  { name: '黑龙江', adcode: '230000', emphasized: false, cells: [{ r: 3, c: 19 }, { r: 3, c: 20 }, { r: 4, c: 18 }, { r: 4, c: 19 }], labelCell: { r: 4, c: 19 } },
  { name: '上海', adcode: '310000', emphasized: true, cells: [{ r: 11, c: 17 }], labelCell: { r: 11, c: 17 } },
  { name: '江苏', adcode: '320000', emphasized: false, cells: [{ r: 9, c: 16 }, { r: 10, c: 16 }], labelCell: { r: 10, c: 16 } },
  { name: '浙江', adcode: '330000', emphasized: false, cells: [{ r: 12, c: 16 }, { r: 12, c: 17 }], labelCell: { r: 12, c: 16 } },
  { name: '安徽', adcode: '340000', emphasized: false, cells: [{ r: 10, c: 15 }, { r: 11, c: 15 }], labelCell: { r: 11, c: 15 } },
  { name: '福建', adcode: '350000', emphasized: false, cells: [{ r: 12, c: 14 }, { r: 13, c: 15 }], labelCell: { r: 13, c: 15 } },
  { name: '江西', adcode: '360000', emphasized: false, cells: [{ r: 11, c: 16 }, { r: 12, c: 15 }], labelCell: { r: 12, c: 15 } },
  { name: '山东', adcode: '370000', emphasized: false, cells: [{ r: 8, c: 14 }, { r: 9, c: 15 }], labelCell: { r: 9, c: 15 } },
  { name: '河南', adcode: '410000', emphasized: false, cells: [{ r: 8, c: 13 }, { r: 9, c: 14 }, { r: 10, c: 14 }], labelCell: { r: 9, c: 14 } },
  { name: '湖北', adcode: '420000', emphasized: false, cells: [{ r: 10, c: 13 }, { r: 11, c: 13 }, { r: 11, c: 14 }], labelCell: { r: 11, c: 13 } },
  { name: '湖南', adcode: '430000', emphasized: false, cells: [{ r: 12, c: 13 }, { r: 13, c: 13 }, { r: 13, c: 14 }], labelCell: { r: 13, c: 13 } },
  { name: '广东', adcode: '440000', emphasized: false, cells: [{ r: 13, c: 16 }, { r: 14, c: 15 }], labelCell: { r: 14, c: 15 } },
  { name: '广西', adcode: '450000', emphasized: false, cells: [{ r: 13, c: 12 }, { r: 14, c: 11 }, { r: 14, c: 12 }], labelCell: { r: 14, c: 12 } },
  { name: '海南', adcode: '460000', emphasized: false, cells: [{ r: 16, c: 12 }], labelCell: { r: 16, c: 12 } },
  { name: '重庆', adcode: '500000', emphasized: false, cells: [{ r: 11, c: 12 }, { r: 12, c: 12 }], labelCell: { r: 12, c: 12 } },
  { name: '四川', adcode: '510000', emphasized: false, cells: [{ r: 10, c: 9 }, { r: 10, c: 10 }, { r: 11, c: 9 }, { r: 11, c: 10 }], labelCell: { r: 11, c: 10 } },
  { name: '贵州', adcode: '520000', emphasized: false, cells: [{ r: 12, c: 10 }, { r: 13, c: 11 }], labelCell: { r: 13, c: 11 } },
  { name: '云南', adcode: '530000', emphasized: false, cells: [{ r: 13, c: 10 }, { r: 14, c: 9 }, { r: 14, c: 10 }], labelCell: { r: 14, c: 10 } },
  { name: '西藏', adcode: '540000', emphasized: false, cells: [{ r: 10, c: 4 }, { r: 10, c: 5 }, { r: 11, c: 4 }, { r: 11, c: 5 }, { r: 11, c: 6 }], labelCell: { r: 11, c: 5 } },
  { name: '陕西', adcode: '610000', emphasized: false, cells: [{ r: 9, c: 12 }, { r: 10, c: 11 }, { r: 10, c: 12 }], labelCell: { r: 10, c: 12 } },
  { name: '甘肃', adcode: '620000', emphasized: false, cells: [{ r: 7, c: 10 }, { r: 7, c: 11 }, { r: 8, c: 9 }, { r: 8, c: 10 }], labelCell: { r: 8, c: 10 } },
  { name: '青海', adcode: '630000', emphasized: false, cells: [{ r: 8, c: 7 }, { r: 8, c: 8 }, { r: 9, c: 7 }, { r: 9, c: 8 }], labelCell: { r: 9, c: 8 } },
  { name: '宁夏', adcode: '640000', emphasized: false, cells: [{ r: 8, c: 11 }, { r: 9, c: 11 }], labelCell: { r: 9, c: 11 } },
  { name: '新疆', adcode: '650000', emphasized: false, cells: [{ r: 6, c: 3 }, { r: 6, c: 4 }, { r: 7, c: 3 }, { r: 7, c: 4 }, { r: 7, c: 5 }, { r: 8, c: 3 }], labelCell: { r: 7, c: 4 } },
  { name: '台湾', adcode: '710000', emphasized: false, cells: [{ r: 15, c: 17 }], labelCell: { r: 15, c: 17 } },
  { name: '香港', adcode: '810000', emphasized: true, cells: [{ r: 15, c: 14 }], labelCell: { r: 15, c: 14 } },
  { name: '澳门', adcode: '820000', emphasized: true, cells: [{ r: 14, c: 13 }], labelCell: { r: 14, c: 13 } },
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
      pts.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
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
