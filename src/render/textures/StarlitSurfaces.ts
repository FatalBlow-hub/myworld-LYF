/** 星辉材质。用 16 格循环纹样做木纹、砖缝、草簇；不改原有 UV 或透明蒙版。 */
import { type Painter, TILE } from './TextureUtils';

type Dot = (x: number, y: number, n: number) => void;
function pattern(palette: string[], draw: (dot: Dot) => void): Painter {
  return (ctx, x, y) => {
    draw((u, v, n) => {
      ctx.fillStyle = '#' + palette[n];
      ctx.fillRect(x + ((u + TILE) % TILE), y + ((v + TILE) % TILE), 1, 1);
    });
  };
}
function fillTile(dot: Dot, fn: (x: number, y: number) => number) {
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) dot(x, y, fn(x, y));
}
const soil = ['62393a', '82482e', '995930', 'a9693b', 'b77a43', 'ce9056'];
const turf = ['376c3c', '518938', '64a339', '73b541', '89c849', 'a6d257'];
function grain(x: number, y: number) {
  return (x * 37 + y * 53 + (x * y + 19) * (x + 3 * y) * 13) % 89;
}
function earth(dot: Dot, offset = 0) {
  fillTile(dot, (x, y) => offset + 2 + (grain(x, y) < 13 ? 1 : 0));
  for (const [x, y] of [
    [2, 3],
    [5, 12],
    [9, 7],
    [12, 13],
    [15, 1],
    [0, 10],
    [4, 5],
  ]) {
    dot(x, y, offset + 1);
    dot(x + 1, y, offset + 1);
    dot(x, y - 1, offset + 4);
    dot(x + 2, y, offset + 3);
  }
}
function boards(colors: string[]): Painter {
  return pattern(colors, (dot) => {
    fillTile(dot, (x, y) => {
      const seam = (x + (y >> 2) * 7 + 3) % 16;
      if (y % 4 === 3 || seam === 0) return 0;
      if (y % 4 === 0) return seam < 6 ? 4 : 3;
      if (seam === 1) return 1;
      const g = grain(x >> 1, y);
      return g < 21 ? 3 : g < 32 ? 1 : 2;
    });
    for (const [x, y] of [
      [7, 6],
      [13, 13],
    ]) {
      dot(x, y, 0);
      dot(x - 1, y, 1);
      dot(x + 1, y, 1);
      dot(x, y - 1, 4);
    }
  });
}
function leaves(colors: string[], flowers = false): Painter {
  return pattern(colors, (dot) => {
    fillTile(dot, (x, y) => 1 + (grain(x, y) < 35 ? 1 : 0));
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 4; col++) {
        const x = col * 4 + (row % 2) * 2,
          y = row * 3 + (grain(col, row) % 2);
        dot(x, y, 3);
        dot(x + 1, y, 4);
        dot(x - 1, y + 1, 2);
        dot(x, y + 1, 2);
        dot(x + 1, y + 1, 3);
        dot(x + 2, y, 2);
        dot(x, y + 2, 0);
        dot(x + 1, y + 2, 1);
      }
    if (flowers)
      for (const [x, y] of [
        [3, 4],
        [12, 8],
        [6, 13],
      ]) {
        dot(x - 1, y, 5);
        dot(x + 1, y, 4);
        dot(x, y - 1, 5);
        dot(x, y + 1, 4);
        dot(x, y, 6);
      }
  });
}
export const STARLIT_SURFACES: Record<string, Painter> = {
  grass_top: pattern(turf, (dot) => {
    fillTile(dot, (x, y) => (grain(x >> 1, y) % 8 === 0 ? 2 : 3));
    for (const [x, y] of [
      [1, 2],
      [5, 9],
      [11, 11],
      [9, 4],
      [14, 1],
      [1, 12],
      [13, 7],
      [6, 15],
    ]) {
      dot(x, y, 2);
      dot(x - 1, y - 1, 4);
      dot(x + 1, y - 1, 4);
      dot(x + 2, y - 2, 5);
    }
  }),
  grass_side: pattern([...turf, ...soil], (dot) => {
    earth(dot, 6);
    for (let x = 0; x < 16; x++) {
      const h = [4, 4, 5, 6, 3, 4, 4, 5, 4, 3, 5, 6, 5, 3, 4, 5][x];
      for (let y = 0; y < h; y++) dot(x, y, y === 0 ? 4 : y === h - 1 ? 1 : grain(x, y) > 45 ? 3 : 2);
      dot(x, h, 7);
    }
  }),
  dirt: pattern(soil, (dot) => earth(dot)),
  sand: pattern(['cb995b', 'e2b86f', 'f2d28a', 'f3d790', 'ffeaaf', 'ffedbc'], (dot) => earth(dot)),
  stone: pattern(['666379', '777a91', '888ca1', '9396a9', 'a2a6b6', 'adaec1'], (dot) => earth(dot)),
  leaves: leaves(['254c35', '306036', '417c39', '56983e', '73ac48']),
  leaves_sakura: leaves(['b35583', 'dd779c', 'f194ae', 'ffa5c2', 'ffccce', 'ffebe2', 'ffc756'], true),
  leaves_plain_autumn: leaves(['8e3a36', 'b94e2e', 'df6925', 'f69133', 'ffbe51']),
  wood_side: pattern(['58302a', '733f28', '90532b', 'a56134', 'b4773c', 'cf9048'], (dot) => {
    fillTile(dot, (x, y) => {
      const a = (x + ((x === 6 || x === 11) && y > 6 && y < 12 ? 1 : 0)) % 16;
      const base = [0, 2, 3, 1, 4, 2, 1, 2, 4, 3, 1, 2, 3, 1, 2, 2][a];
      return base + (grain(x, y >> 2) % 4 === 0 ? 1 : 0);
    });
  }),
  wood_top: pattern(['6f3e25', 'ab652e', 'd39143', 'e5a85a', 'ffca7c'], (dot) => {
    fillTile(dot, (x, y) => {
      const n = Math.max(Math.abs(7.5 - x), Math.abs(7.5 - y));
      return n === 7.5 ? 0 : n === 6.5 ? 4 : n === 4.5 || n === 2.5 || n < 1 ? 1 : grain(x, y) < 20 ? 2 : 3;
    });
  }),
  planks: boards(['6f3d2d', '9a592e', 'ba7639', 'cf8e49', 'e9a15f']),
  planks_dark: boards(['341e28', '49282b', '66342a', '794027', '92532f']),
  planks_light: boards(['966734', 'c08e50', 'e6bc78', 'f2d495', 'ffeba3']),
  soul_planks: boards(['1c3755', '325477', '3b7490', '4e8ca0', '74bfce']),
  brick: pattern(['743c3b', 'a04936', 'bd583d', 'd36c46', 'e88752', 'eeb480'], (dot) => {
    fillTile(dot, (x, y) => {
      const c = (x + 4 * ((y >> 2) % 2)) % 8;
      if (y % 4 === 3 || c === 7) return 5;
      if (y % 4 === 2) return 1;
      if (!c) return 0;
      return y % 4 === 0 ? 4 : grain(x, y) > 35 ? 2 : 3;
    });
  }),
  cobble: pattern(['47495e', '5f6074', '75788c', '8c8fa2', 'a2a6b7', 'c0c5cf'], (dot) => {
    fillTile(dot, (x, y) => {
      const yy = y % 4,
        xx = (x + ((y >> 2) % 2) * 4) % 8;
      if (xx === 0 || yy === 3 || (yy === 0 && xx === 7)) return 0;
      if (xx === 1 || yy === 0) return xx === 1 ? 4 : 5;
      if (yy === 2 || xx === 7) return 1;
      return grain(x, y) < 48 ? 2 : 3;
    });
  }),
};

/** 只做一次图集着色。暖高光、靛色背光，保留作物阶段和功能方块标记。 */
export function tintAtlas(ctx: CanvasRenderingContext2D) {
  const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const a = image.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    const l = 0.3 * a[i] + 0.58 * a[i + 1] + 0.12 * a[i + 2];
    const dark = Math.max(0, 1 - l / 155);
    a[i] = a[i] + (a[i] - l) * 0.07 + 5;
    a[i + 1] = a[i + 1] + (a[i + 1] - l) * 0.055 + 2;
    a[i + 2] = a[i + 2] + (a[i + 2] - l) * 0.02 + dark * 15;
  }
  ctx.putImageData(image, 0, 0);
}
