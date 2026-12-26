/** 流浪商人这一批的贴图 — 草莓 / 蓝莓两样庄稼（籽、苗、中苗、成株、果实）+ 盲盒（2026-12-26 用户设定）
 *
 *  长在地里的三个阶段和茶草一样画在透明底上（交叉薄片），远远看要认得出是谁：
 *  草莓是直立的一根茎、红果子挂在叶子底下；蓝莓是一丛圆滚滚的矮灌木、蓝果子嵌在叶子里 */

import { Painter, TILE } from './TextureUtils';

export const BERRY_TILE_NAMES = [
  'strawberry_seed', 'strawberry_sprout', 'strawberry_mid', 'strawberry_plant', 'strawberry',
  'blueberry_seed', 'blueberry_sprout', 'blueberry_mid', 'blueberry_plant', 'blueberry',
  'blind_box',
];

const LEAF = { light: '#62bf55', mid: '#3f9a3c', dark: '#2a6e2a', stem: '#2f7a30' };
const BERRY_RED = { body: '#e23b4e', light: '#ff7a86', dark: '#b8202f', seed: '#f7e6a0' };
const BERRY_BLUE = { body: '#3f63c8', light: '#7d9be8', dark: '#27408f', crown: '#1e2f6a', seed: '#6b5236' };
const FLOWER = '#f6f2e4';

/** 成株上的小草莓：顶上一圈绿萼，往下收成尖，籽落在红果里。 */
const strawberryFruit = (c: CanvasRenderingContext2D, x: number, y: number): void => {
  c.fillStyle = LEAF.mid;
  c.fillRect(x, y, 4, 1);
  c.fillStyle = BERRY_RED.body;
  c.fillRect(x, y + 1, 4, 1);
  c.fillRect(x, y + 2, 5, 1);
  c.fillRect(x + 1, y + 3, 4, 1);
  c.fillRect(x + 1, y + 4, 2, 1);
  c.fillStyle = BERRY_RED.light;
  c.fillRect(x + 1, y + 2, 1, 1);
  c.fillStyle = BERRY_RED.seed;
  c.fillRect(x + 3, y + 2, 1, 1);
  c.fillRect(x + 2, y + 3, 1, 1);
};

export const BERRY_PAINTERS: Record<string, Painter> = {
  // 草莓籽（物品）：几粒鹅黄的椭圆形小籽
  strawberry_seed: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    for (const [dx, dy] of [[3, 4], [9, 3], [6, 8], [12, 9], [3, 12], [10, 12]]) {
      c.fillStyle = BERRY_RED.seed;
      c.fillRect(x + dx, y + dy, 2, 3);
      c.fillStyle = '#c9a94e';
      c.fillRect(x + dx + 1, y + dy + 2, 1, 1);
    }
  },

  // 草莓苗：土里冒出的一根短茎，顶着两片小叶
  strawberry_sprout: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 10, 2, 6);
    c.fillStyle = LEAF.mid;
    c.fillRect(x + 3, y + 9, 4, 2);
    c.fillRect(x + 9, y + 9, 4, 2);
    c.fillStyle = LEAF.light;
    c.fillRect(x + 3, y + 9, 3, 1);
    c.fillRect(x + 10, y + 9, 3, 1);
    c.fillStyle = LEAF.dark;
    c.fillRect(x + 6, y + 9, 1, 1);
    c.fillRect(x + 9, y + 9, 1, 1);
  },

  // 草莓中苗：茎长高了，四片叶子，顶上开一朵小白花（还没结果）
  strawberry_mid: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 6, 2, 10);
    const leaves: [number, 1 | -1][] = [[6, 1], [9, -1], [12, 1], [14, -1]];
    for (const [sy, dir] of leaves) {
      const lx = dir > 0 ? x + 9 : x + 2;
      c.fillStyle = LEAF.mid;
      c.fillRect(lx, y + sy, 5, 2);
      c.fillStyle = LEAF.light;
      c.fillRect(dir > 0 ? lx : lx + 1, y + sy, 4, 1);
      c.fillStyle = LEAF.dark;
      c.fillRect(dir > 0 ? lx + 4 : lx, y + sy + 1, 1, 1);
    }
    c.fillStyle = FLOWER;
    c.fillRect(x + 6, y + 3, 4, 2);
    c.fillRect(x + 7, y + 2, 2, 4);
    c.fillStyle = '#f2c94c';
    c.fillRect(x + 7, y + 3, 2, 1);
  },

  // 草莓植（成熟）：一根直立的茎、左右各三片大叶，叶子底下挂着两颗红草莓
  strawberry_plant: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 2, 2, 14);
    const leaves: [number, 1 | -1][] = [[3, 1], [5, -1], [7, 1], [9, -1]];
    for (const [sy, dir] of leaves) {
      const lx = dir > 0 ? x + 9 : x + 1;
      c.fillStyle = LEAF.mid;
      c.fillRect(lx, y + sy, 6, 2);
      c.fillStyle = LEAF.light;
      c.fillRect(dir > 0 ? lx : lx + 1, y + sy, 5, 1);
      c.fillStyle = LEAF.dark;
      c.fillRect(dir > 0 ? lx + 5 : lx, y + sy + 1, 1, 1);
    }
    c.fillStyle = LEAF.mid;
    c.fillRect(x + 5, y + 1, 6, 2); // 顶上两片叶
    c.fillStyle = LEAF.light;
    c.fillRect(x + 6, y + 1, 4, 1);
    strawberryFruit(c, x + 2, y + 9);
    strawberryFruit(c, x + 10, y + 10);
  },

  // 草莓（物品）：一颗上宽下尖的大红果，点着黄籽，顶上一圈绿萼
  strawberry: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = BERRY_RED.body;
    c.fillRect(x + 4, y + 5, 8, 1);
    c.fillRect(x + 3, y + 6, 10, 3);
    c.fillRect(x + 4, y + 9, 8, 2);
    c.fillRect(x + 5, y + 11, 6, 1);
    c.fillRect(x + 6, y + 12, 4, 1);
    c.fillRect(x + 7, y + 13, 2, 1);
    c.fillStyle = BERRY_RED.light;
    c.fillRect(x + 4, y + 6, 2, 2);
    c.fillStyle = BERRY_RED.dark;
    c.fillRect(x + 12, y + 7, 1, 3);
    c.fillRect(x + 10, y + 10, 2, 1);
    c.fillStyle = BERRY_RED.seed;
    for (const [dx, dy] of [[5, 7], [9, 7], [7, 9], [5, 10], [9, 10], [7, 12]]) c.fillRect(x + dx, y + dy, 1, 1);
    c.fillStyle = LEAF.mid;
    c.fillRect(x + 5, y + 3, 6, 2);
    c.fillRect(x + 3, y + 4, 2, 1);
    c.fillRect(x + 11, y + 4, 2, 1);
    c.fillStyle = LEAF.light;
    c.fillRect(x + 6, y + 3, 4, 1);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 1, 2, 2);
  },

  // 蓝莓籽（物品）：几粒深褐色的小籽，带一点蓝
  blueberry_seed: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    for (const [dx, dy] of [[3, 4], [10, 3], [6, 7], [12, 9], [3, 11], [9, 12]]) {
      c.fillStyle = BERRY_BLUE.seed;
      c.fillRect(x + dx, y + dy, 2, 2);
      c.fillStyle = BERRY_BLUE.light;
      c.fillRect(x + dx, y + dy, 1, 1);
    }
  },

  // 蓝莓苗：两片圆叶顶出来，中间一根短茎
  blueberry_sprout: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 11, 2, 5);
    for (const lx of [x + 3, x + 9]) {
      c.fillStyle = LEAF.mid;
      c.fillRect(lx, y + 9, 4, 3);
      c.fillStyle = LEAF.light;
      c.fillRect(lx + 1, y + 9, 2, 1);
      c.fillStyle = LEAF.dark;
      c.fillRect(lx + 3, y + 11, 1, 1);
    }
  },

  // 蓝莓中苗：长成一丛矮灌木，圆滚滚的一团叶子
  blueberry_mid: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = LEAF.mid;
    c.fillRect(x + 5, y + 8, 6, 1);
    c.fillRect(x + 3, y + 9, 10, 5);
    c.fillRect(x + 4, y + 14, 8, 1);
    c.fillStyle = LEAF.light;
    c.fillRect(x + 5, y + 9, 3, 1);
    c.fillRect(x + 4, y + 10, 2, 2);
    c.fillRect(x + 10, y + 9, 2, 1);
    c.fillStyle = LEAF.dark;
    c.fillRect(x + 11, y + 11, 2, 3);
    c.fillRect(x + 5, y + 14, 3, 1);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 15, 2, 1);
  },

  // 蓝莓植（成熟）：灌木团更大更高，里面嵌着三颗蓝莓
  blueberry_plant: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = LEAF.mid;
    c.fillRect(x + 5, y + 4, 6, 1);
    c.fillRect(x + 3, y + 5, 10, 9);
    c.fillRect(x + 2, y + 7, 12, 5);
    c.fillRect(x + 4, y + 14, 8, 1);
    c.fillStyle = LEAF.light;
    c.fillRect(x + 5, y + 5, 4, 1);
    c.fillRect(x + 4, y + 6, 2, 3);
    c.fillRect(x + 11, y + 6, 1, 2);
    c.fillStyle = LEAF.dark;
    c.fillRect(x + 12, y + 8, 2, 4);
    c.fillRect(x + 3, y + 11, 2, 1);
    c.fillRect(x + 5, y + 14, 3, 1);
    for (const [dx, dy] of [[4, 8], [10, 7], [7, 11]]) {
      c.fillStyle = BERRY_BLUE.body;
      c.fillRect(x + dx, y + dy, 3, 3);
      c.fillStyle = BERRY_BLUE.light;
      c.fillRect(x + dx, y + dy, 1, 1);
      c.fillStyle = BERRY_BLUE.crown;
      c.fillRect(x + dx + 1, y + dy, 1, 1);
    }
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 7, y + 15, 2, 1);
  },

  // 蓝莓（物品）：三颗分开的圆蓝果子（品字形），顶上带一片小叶子
  blueberry: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    for (const [dx, dy] of [[2, 4], [10, 4], [6, 9]]) {
      c.fillStyle = BERRY_BLUE.body;
      c.fillRect(x + dx + 1, y + dy, 2, 1);
      c.fillRect(x + dx, y + dy + 1, 4, 3);
      c.fillRect(x + dx + 1, y + dy + 4, 2, 1);
      c.fillStyle = BERRY_BLUE.light;
      c.fillRect(x + dx + 1, y + dy + 1, 2, 1);
      c.fillStyle = BERRY_BLUE.dark;
      c.fillRect(x + dx + 3, y + dy + 2, 1, 2);
      c.fillStyle = BERRY_BLUE.crown;
      c.fillRect(x + dx + 2, y + dy + 1, 1, 1);
    }
    c.fillStyle = LEAF.mid;
    c.fillRect(x + 7, y + 2, 5, 2);
    c.fillStyle = LEAF.light;
    c.fillRect(x + 8, y + 2, 3, 1);
    c.fillStyle = LEAF.stem;
    c.fillRect(x + 10, y + 4, 1, 1);
  },

  // 盲盒（物品）：棕色纸盒，上面一条深色盖子，盒面正中一个金黄的问号
  blind_box: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = '#c98b4b';
    c.fillRect(x + 2, y + 5, 12, 9);
    c.fillStyle = '#a8662f';
    c.fillRect(x + 2, y + 3, 12, 2);
    c.fillStyle = '#e0aa6c';
    c.fillRect(x + 2, y + 5, 12, 1);
    c.fillStyle = '#8a5223';
    c.fillRect(x + 2, y + 13, 12, 1);
    c.fillStyle = '#f5d35e';
    for (const [dx, dy] of [[7, 5], [8, 5], [9, 5], [6, 6], [10, 6], [9, 7], [10, 7], [8, 8], [9, 8], [8, 9], [8, 11]]) {
      c.fillRect(x + dx, y + dy, 1, 1);
    }
  },
};
