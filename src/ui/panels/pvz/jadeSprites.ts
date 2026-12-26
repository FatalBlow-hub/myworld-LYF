/** 植物大战僵尸·翡翠之城立绘 — 专属僵尸的配件 + 深绿地块/轨道/旋风/药水瓶/翡翠冰块
 *
 *  sprites.ts 已经很长，这个世界的新立绘单独放这里；坐标口径和它一样
 *  （植物画在格子中心 (x,y)，僵尸画在格底 (x,base) 头朝左）。
 *  这里不 import sprites.ts——它要调这里画，反过来引就循环了，所以三个画图小零件各留一份。 */

import { ROWS } from './data';
import type { Zombie, PvzSim } from './engine';

type C = CanvasRenderingContext2D;
const R = (c: C, x: number, y: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const O = (c: C, x: number, y: number, r: number, col: string): void => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const TRI = (c: C, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, col: string): void => {
  c.fillStyle = col; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill();
};
/** 翡翠原石：上下尖的菱形 */
const GEM = (c: C, x: number, y: number, r: number, col: string): void => {
  c.fillStyle = col; c.beginPath();
  c.moveTo(x, y - r); c.lineTo(x + r * 0.8, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.8, y); c.closePath(); c.fill();
};

/** 翡翠之城专属僵尸的配件，画在通用僵尸身子上（sprites.ts 的 zBody 调）。
 *  g 是那边算好的身材：s=放大倍数，top=头顶 y，bw/h=身宽/身高 */
export function jadeZParts(c: C, x: number, base: number, z: Zombie, g: { s: number; top: number; bw: number; h: number }): void {
  const { s, top, bw, h } = g;
  const body = base - 8 * s - h;                                // 身子顶
  if (z.kind === 'jpotion') {                                   // 翡翠药水法师：尖顶法师帽 + 长袍 + 手里的翡翠药水瓶
    R(c, x - bw / 2, body + h / 2, bw, h / 2, '#2a8a5a');
    R(c, x - 9 * s, top - 1, 18 * s, 2.5 * s, '#1f6a4a');       // 帽檐
    TRI(c, x - 8 * s, top - 1, x + 8 * s, top - 1, x + 2 * s, top - 15 * s, '#1f6a4a');
    GEM(c, x + s, top - 5 * s, 2.4 * s, '#a8ffd8');
    R(c, x - bw / 2 - 10 * s, body + 6, 5 * s, 6 * s, '#7ae8a8'); // 药水瓶
    R(c, x - bw / 2 - 9 * s, body + 3, 3 * s, 3 * s, '#4ab878');
  } else if (z.kind === 'jarmor') {                             // 翡翠之甲：翡翠头盔 + 胸甲 + 护肩
    R(c, x - 7 * s, top - 4 * s, 14 * s, 6 * s, '#2a8a5a'); R(c, x - 7 * s, top - 4 * s, 14 * s, 2 * s, '#5ae8a0');
    R(c, x - bw / 2, body + 2, bw, 8 * s, '#1f9a6a'); R(c, x - bw / 2 + 2, body + 4, bw - 4, 1.5, '#5ae8a0');
    R(c, x - bw / 2 - 2 * s, body + 1, 5 * s, 4 * s, '#3ac88a'); R(c, x + bw / 2 - 3 * s, body + 1, 5 * s, 4 * s, '#3ac88a');
  } else if (z.kind === 'jcart') {                              // 矿车：车身盖住腿、四个小轮子、车里装着翡翠原石；头戴矿工帽
    R(c, x - 6 * s, top - 3 * s, 12 * s, 3.5 * s, '#e8c84a'); O(c, x - 5 * s, top - 1.5 * s, 2 * s, '#fffbe0'); // 安全帽 + 矿灯
    c.fillStyle = '#5a4a3a';
    c.beginPath(); c.moveTo(x - 18, base - 16); c.lineTo(x + 18, base - 16); c.lineTo(x + 14, base - 4); c.lineTo(x - 14, base - 4); c.closePath(); c.fill();
    R(c, x - 19, base - 17, 38, 2.5, '#8a7a6a');                // 车沿
    R(c, x - 12, base - 13, 24, 1.5, '#3f3226'); R(c, x - 13, base - 9, 26, 1.5, '#3f3226'); // 车身铁箍
    GEM(c, x - 14, base - 19, 4, '#3ae89a'); GEM(c, x + 14, base - 20, 4.5, '#2ab878'); GEM(c, x + 9, base - 18, 3, '#3ae89a');
    for (const wx of [-13, -5, 5, 13]) { O(c, x + wx, base - 3, 3, '#222'); O(c, x + wx, base - 3, 1.2, '#999'); }
  }
}

/** 翡翠之城的地面上层：最左几列深绿地块的矿纹 + 矿车铺下的轨道。画在地板格子上面、植物下面。
 *  g 是草坪左上角和格子大小（draw.ts 的 GX/GY/CW/CH） */
export function drawJadeGround(c: C, sim: PvzSim, g: { x: number; y: number; w: number; h: number }, tiles: number): void {
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < tiles; col++) {
    for (let i = 0; i < 3; i++) {                              // 深绿地块上散着几点翡翠矿纹
      GEM(c, g.x + col * g.w + 8 + ((i * 13 + col * 7 + r * 5) % 24), g.y + r * g.h + 14 + i * 22, 2.6, 'rgba(90,232,160,.45)');
    }
  }
  for (const key of sim.railTiles.keys()) {
    const [r, col] = key.split(',').map(Number);
    const x = g.x + col * g.w, y = g.y + r * g.h;
    R(c, x + 1, y + 1, g.w - 1, g.h - 1, 'rgba(90,70,50,.3)');  // 碎石底
    for (let i = 0; i < 5; i++) R(c, x + 4, y + 6 + i * (g.h - 16) / 4, g.w - 9, 4, '#6a4a2a'); // 枕木（矿车沿行左右开，轨道横着铺）
    R(c, x + 1, y + g.h / 2 - 6, g.w - 1, 3, '#b8c2cc'); R(c, x + 1, y + g.h / 2 + 3, g.w - 1, 3, '#b8c2cc');
  }
}

/** 旋风萝卜放出的旋风：三道绿弧顺时针转（右旋），带几个白点 */
export function drawWhirl(c: C, x: number, y: number, t: number): void {
  c.save();
  c.translate(x, y);
  c.strokeStyle = 'rgba(90,232,160,.9)'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {                                // 角度越转越大 = 顺时针
    const a = t * 9 + (i * Math.PI * 2) / 3;
    c.beginPath(); c.ellipse(0, 0, 11, 18, 0, a, a + 1.6); c.stroke();
  }
  c.lineWidth = 1;
  for (let i = 0; i < 3; i++) { const a = -t * 9 + i * 2.1; O(c, Math.cos(a) * 7, Math.sin(a) * 11 - 2, 1.8, 'rgba(255,255,255,.85)'); }
  c.restore();
}

/** 药水法师的药水瓶：k=飞行进度（0 起飞 → 1 落地），一路转圈，后面拖两点绿光 */
export function drawPotion(c: C, x: number, y: number, k: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(k * Math.PI * 8);                                   // 飞这一路转 4 圈
  R(c, -4, -3, 8, 8, '#7ae8a8'); c.strokeStyle = '#1f9a6a'; c.lineWidth = 1; c.strokeRect(-4, -3, 8, 8);
  R(c, -1.5, - 8, 3, 5, '#4ab878'); R(c, -2.2, -9.6, 4.4, 2, '#8a5a2a'); // 瓶颈 + 软木塞
  c.restore();
  O(c, x - Math.cos(k * 6) * 5, y + 7, 1.6, 'rgba(122,232,168,.6)');
  O(c, x + Math.sin(k * 6) * 5, y + 12, 1.2, 'rgba(122,232,168,.4)');
}
