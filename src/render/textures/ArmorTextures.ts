/** 盔甲贴图 — 铁盔甲 / 金盔甲 / 无尽盔甲的图标（一件胸甲：两只肩护 + 一块护胸，领口和腋下留空） */

import { Painter, TILE } from './TextureUtils';

export const ARMOR_TILE_NAMES = ['armor_iron', 'armor_gold', 'armor_endless'];

/** 无尽盔甲从上往下的彩虹带（和无尽之剑/无尽之镐的剑刃、镐头是同一组颜色） */
const RAINBOW = ['#e84545', '#f08a2e', '#f0d43a', '#5ec84a', '#3ac8c8', '#4a7ae8', '#8a4ae8'];

/** 画一件胸甲：col(dy) 给出第 dy 行用什么颜色。肩护占第 2~4 行、护胸占第 5~13 行 */
const chestplate = (c: CanvasRenderingContext2D, x: number, y: number, col: (dy: number) => string, edge?: { light: string; dark: string }): void => {
  c.clearRect(x, y, TILE, TILE);
  const px = (dx: number, dy: number, w: number, h: number, fill: string): void => {
    c.fillStyle = fill;
    c.fillRect(x + dx, y + dy, w, h);
  };
  // 肩护：左右各 4 格宽、3 格高，中间 6 格留给领口
  for (let dy = 2; dy <= 4; dy++) { px(2, dy, 4, 1, col(dy)); px(10, dy, 4, 1, col(dy)); }
  // 护胸：8 格宽，从第 5 行到第 12 行；最下面一行（第 13 行）收窄成下摆
  for (let dy = 5; dy <= 12; dy++) px(4, dy, 8, 1, col(dy));
  px(5, 13, 6, 1, col(13));
  if (edge) {
    px(2, 2, 4, 1, edge.light); px(10, 2, 4, 1, edge.light); // 肩护上沿受光
    px(4, 5, 8, 1, edge.light);                               // 护胸上沿受光
    px(4, 5, 1, 8, edge.light);                               // 左缘受光
    px(2, 4, 4, 1, edge.dark); px(10, 4, 4, 1, edge.dark);    // 肩护下沿
    px(11, 5, 1, 8, edge.dark);                               // 右缘背光
    px(4, 12, 8, 1, edge.dark); px(5, 13, 6, 1, edge.dark);   // 下摆
    px(7, 6, 2, 1, edge.dark); px(7, 8, 2, 1, edge.dark);     // 胸口两道甲片缝
  }
};

export const ARMOR_PAINTERS: Record<string, Painter> = {
  armor_iron: (c, x, y) => chestplate(c, x, y, () => '#d0d4d8', { light: '#f4f6f8', dark: '#7a8088' }),
  armor_gold: (c, x, y) => chestplate(c, x, y, () => '#f0c030', { light: '#f8e478', dark: '#a87410' }),
  // 无尽盔甲：整件按行染彩虹（上红下紫），亮边压白、暗缝压深紫，和另外两件同一个轮廓
  armor_endless: (c, x, y) => {
    const col = (dy: number): string => RAINBOW[Math.min(RAINBOW.length - 1, Math.floor((dy - 2) / 12 * RAINBOW.length))];
    chestplate(c, x, y, col, { light: '#f0f4ff', dark: '#3a2a5a' });
  },
};
