/** 风怪一族的图标 — 沙球 / 雪球（圆滚滚的一颗球）和它们的专属 DIY 手册（白纸，右下角画着那颗球） */

import { Painter, TILE, fill } from './TextureUtils';

export const WIND_TILE_NAMES = ['ball_sand', 'ball_snow', 'manual_ball_sand', 'manual_ball_snow'];

/** 一颗球的轮廓：12 行，每行 [起点 x, 宽度]（整颗占第 2~13 行，直径 12 格） */
const ROWS: [number, number][] = [
  [6, 5], [4, 8], [3, 10], [3, 11], [2, 12], [2, 12], [2, 12], [2, 12], [3, 11], [3, 10], [4, 8], [6, 5],
];

/** 画一颗球：底色 + 左上受光 + 右下背光 + 几粒颗粒 */
const ball = (c: CanvasRenderingContext2D, x: number, y: number, base: string, light: string, dark: string, grain: string): void => {
  c.clearRect(x, y, TILE, TILE);
  c.fillStyle = base;
  ROWS.forEach(([sx, w], r) => c.fillRect(x + sx, y + 2 + r, w, 1));
  c.fillStyle = light;
  c.fillRect(x + 5, y + 3, 3, 1); c.fillRect(x + 4, y + 4, 2, 2);
  c.fillStyle = dark;
  c.fillRect(x + 9, y + 11, 3, 1); c.fillRect(x + 8, y + 10, 3, 1); c.fillRect(x + 10, y + 9, 2, 1);
  c.fillStyle = grain;
  c.fillRect(x + 7, y + 6, 1, 1); c.fillRect(x + 10, y + 6, 1, 1); c.fillRect(x + 5, y + 9, 1, 1);
};

/** 专属手册：和普通 DIY 手册同一张纸、同几行字，右下角多一颗 4×4 的小球 */
const manualWithBall = (c: CanvasRenderingContext2D, x: number, y: number, paper: string, ballColor: string): void => {
  fill(c, x, y, paper);
  c.fillStyle = '#c9c4b0'; c.fillRect(x, y + 15, TILE, 1); c.fillRect(x + 15, y, 1, TILE);
  c.fillStyle = '#333333';
  for (let i = 0; i < 4; i++) c.fillRect(x + 3, y + 3 + i * 3, 10 - i * 2, 1);
  c.fillStyle = ballColor;
  c.fillRect(x + 10, y + 10, 4, 4);
};

export const WIND_PAINTERS: Record<string, Painter> = {
  ball_sand: (c, x, y) => ball(c, x, y, '#d9c27a', '#efe0a8', '#a8904c', '#b89e58'),
  ball_snow: (c, x, y) => ball(c, x, y, '#f4f8ff', '#ffffff', '#b8c8e0', '#d8e2f0'),
  manual_ball_sand: (c, x, y) => manualWithBall(c, x, y, '#f2efe4', '#d9c27a'),
  manual_ball_snow: (c, x, y) => manualWithBall(c, x, y, '#f2efe4', '#e8effc'),
};
