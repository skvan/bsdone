// 六角蜂巢（tile cartogram）排版表（Issue #751）—— 34 个省级行政区 → 网格坐标。
// r=行（1..ROWS，自北向南），c=列（1..COLS，自西向东）；奇数行渲染时右移半格（pointy-top 六角）。
// 排版原则：按各省几何中心经纬度归格后微调去碰撞，整体拼出接近中国轮廓；每省固定一格，
// 因此上海/天津/北京/香港/澳门等小行政区与新疆/内蒙等大省等大、同样可点。
// 纯数据模块（不依赖 vue），便于 node --test 直测。
export const TILE_COLS = 8;
export const TILE_ROWS = 8;

// name 为界面短名（简体中文，与现网地理图 hover 标签同源口径）；adcode 用于推导所属大区。
export const REGION_TILES = [
  { name: '黑龙江', adcode: '230000', r: 1, c: 6 },

  { name: '新疆', adcode: '650000', r: 2, c: 1 },
  { name: '内蒙古', adcode: '150000', r: 2, c: 4 },
  { name: '吉林', adcode: '220000', r: 2, c: 5 },
  { name: '辽宁', adcode: '210000', r: 2, c: 6 },

  { name: '甘肃', adcode: '620000', r: 3, c: 2 },
  { name: '宁夏', adcode: '640000', r: 3, c: 3 },
  { name: '山西', adcode: '140000', r: 3, c: 4 },
  { name: '河北', adcode: '130000', r: 3, c: 5 },
  { name: '北京', adcode: '110000', r: 3, c: 6 },
  { name: '天津', adcode: '120000', r: 3, c: 7 },

  { name: '青海', adcode: '630000', r: 4, c: 2 },
  { name: '陕西', adcode: '610000', r: 4, c: 3 },
  { name: '河南', adcode: '410000', r: 4, c: 4 },
  { name: '山东', adcode: '370000', r: 4, c: 5 },
  { name: '江苏', adcode: '320000', r: 4, c: 6 },

  { name: '西藏', adcode: '540000', r: 5, c: 1 },
  { name: '四川', adcode: '510000', r: 5, c: 2 },
  { name: '重庆', adcode: '500000', r: 5, c: 3 },
  { name: '湖北', adcode: '420000', r: 5, c: 4 },
  { name: '安徽', adcode: '340000', r: 5, c: 5 },
  { name: '浙江', adcode: '330000', r: 5, c: 6 },
  { name: '上海', adcode: '310000', r: 5, c: 7 },

  { name: '云南', adcode: '530000', r: 6, c: 2 },
  { name: '贵州', adcode: '520000', r: 6, c: 3 },
  { name: '湖南', adcode: '430000', r: 6, c: 4 },
  { name: '江西', adcode: '360000', r: 6, c: 5 },
  { name: '福建', adcode: '350000', r: 6, c: 6 },

  { name: '广西', adcode: '450000', r: 7, c: 3 },
  { name: '广东', adcode: '440000', r: 7, c: 4 },
  { name: '澳门', adcode: '820000', r: 7, c: 5 },
  { name: '香港', adcode: '810000', r: 7, c: 6 },
  { name: '台湾', adcode: '710000', r: 7, c: 7 },

  { name: '海南', adcode: '460000', r: 8, c: 4 }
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

/** 网格坐标 → 六角中心（奇数行右移半格，1 基坐标）。 */
export function tileCenter(tile, size) {
  const { width, rowStep } = hexGeometry(size);
  const row = tile.r - 1;
  const col = tile.c - 1;
  return {
    cx: col * width + (row % 2 ? width / 2 : 0) + width / 2,
    cy: row * rowStep + size
  };
}

/** 整幅六角图的 viewBox 尺寸（含少量内边距）。 */
export function tileViewBox(size, cols = TILE_COLS, rows = TILE_ROWS, pad = 8) {
  const { width, rowStep } = hexGeometry(size);
  return {
    width: cols * width + width / 2 + pad * 2,
    height: (rows - 1) * rowStep + size * 2 + pad * 2
  };
}
