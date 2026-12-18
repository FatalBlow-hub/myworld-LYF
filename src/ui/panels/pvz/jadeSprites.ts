/** 植物大战僵尸·翡翠之城立绘 — 6 种翡翠植物 + 专属僵尸的配件 + 深绿地块/轨道/旋风/药水瓶/翡翠冰块
 *
 *  sprites.ts 已经很长，这个世界的新立绘单独放这里；坐标口径和它一样
 *  （植物画在格子中心 (x,y)，僵尸画在格底 (x,base) 头朝左）。
 *  这里不 import sprites.ts——它要调这里画，反过来引就循环了，所以三个画图小零件各留一份。 */

import { PLANTS, ROWS } from './data';
import { JADE_EXC_EVERY } from './jade-data';
import type { Plant, Zombie, PvzSim } from './engine';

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

/** 翡翠之城六种植物的立绘；不是翡翠植物返回 false（sprites.ts 接着走它自己的 switch） */
export function drawJadePlant(c: C, p: Plant, x: number, y: number): boolean {
  switch (p.kind) {
    case 'jexc': {                                             // 翡翠能源开挖器：钻机 + 顶上镶一块翡翠原石
      R(c, x - 13, y - 3, 26, 4, '#4a545e');                    // 底座
      R(c, x - 9, y - 18, 18, 15, '#7a8794');                   // 机箱
      R(c, x - 9, y - 18, 18, 3, '#9aa6b2');
      R(c, x - 7, y - 13, 6, 5, '#5a6570'); R(c, x + 1, y - 13, 6, 5, '#5a6570'); // 散热口
      R(c, x - 2, y - 27, 4, 9, '#8a96a2');                     // 井架
      TRI(c, x - 9, y - 27, x + 9, y - 27, x, y - 34, '#9aa6b2');
      if ((p.swing ?? 0) > 0) O(c, x, y - 38, 7.5, 'rgba(168,255,216,.55)'); // 刚产完的那一秒：顶上的翡翠亮一下
      GEM(c, x, y - 38, 4.5, '#3ae89a'); GEM(c, x - 1, y - 39, 1.8, '#c8ffe8');
      const spin = Math.floor(p.t * 8) % 2;                     // 钻头一开一合像在转
      TRI(c, x - 7 + spin, y - 3, x + 7 + spin, y - 3, x + spin, y + 4, '#d0d6de');
      O(c, x, y - 7, 2.5, spin ? '#ffe97a' : '#c89a2a');        // 运转指示灯一闪一闪
      GEM(c, x - 16, y - 4, 3, '#2ab878'); GEM(c, x + 16, y - 5, 3.5, '#3ae89a'); // 底座旁挖出来的碎翡翠
      // 底座下面的进度槽：离下一次产翡翠之石还有多久（22 秒产 75，直接入账——不给条槽看不出它在攒）
      R(c, x - 13, y + 7, 26, 2, 'rgba(0,0,0,.35)');
      R(c, x - 13, y + 7, 26 * Math.min(1, p.t / JADE_EXC_EVERY), 2, '#5ae8a0');
      return true;
    }
    case 'jshooter': {                                         // 翡翠射手：翡翠脑袋 + 额头一块小翡翠
      const kick = (p.swing ?? 0) > 0 ? 2 : 0;                  // 开火后坐：脑袋往左缩一下
      const hx = x - kick;
      R(c, x - 2, y - 16, 4, 16, '#2a7a4a');                    // 茎
      TRI(c, x - 2, y - 8, x - 10, y - 5, x - 2, y - 3, '#3aa868');
      TRI(c, x + 2, y - 11, x + 10, y - 8, x + 2, y - 5, '#3aa868');
      R(c, hx + 6, y - 25, 9, 6, '#1f9a6a'); R(c, hx + 13, y - 26, 3, 8, '#1f9a6a'); // 炮口朝右
      O(c, hx, y - 22, 9, '#2ab878'); O(c, hx - 3, y - 26, 3, '#5ae8a0');
      GEM(c, hx - 1, y - 33, 4, '#a8ffd8');
      O(c, hx - 2, y - 24, 1.8, '#fff'); O(c, hx - 2, y - 24, 1, '#12301f');
      return true;
    }
    case 'jnut': {                                             // 翡翠坚果：一块切出面的翡翠
      O(c, x, y - 12, 13, '#1f8a5a'); O(c, x, y - 14, 11, '#3ac88a');
      TRI(c, x - 8, y - 20, x - 1, y - 24, x - 3, y - 15, 'rgba(255,255,255,.3)'); // 切面高光
      TRI(c, x + 2, y - 8, x + 9, y - 12, x + 7, y - 4, 'rgba(10,80,50,.35)');   // 切面阴影
      if (p.hp < PLANTS.jnut.hp * 0.5) { R(c, x - 3, y - 20, 2, 10, '#0f5a3a'); R(c, x + 2, y - 16, 2, 8, '#0f5a3a'); } // 半血：裂纹
      O(c, x - 3, y - 12, 1.5, '#0f3a26'); O(c, x + 4, y - 12, 1.5, '#0f3a26'); // 眼睛
      return true;
    }
    case 'jlett': {                                            // 玉冻生菜：一层层玉色菜叶 + 冰碴
      R(c, x - 2, y - 8, 4, 8, '#3a8a5a');                     // 菜帮
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.5;
        O(c, x + Math.cos(a) * 9, y - 14 + Math.sin(a) * 7, 4.5, '#8ae8b8');
      }
      O(c, x, y - 15, 4.5, '#d8fff0');
      O(c, x - 7, y - 19, 1.3, '#fff'); O(c, x + 6, y - 12, 1.3, '#fff'); O(c, x + 1, y - 23, 1.3, '#fff');
      return true;
    }
    case 'jbox':                                               // 翡翠方框单独画（一般套在植物上，那一层在 sprites.ts 画）
      c.strokeStyle = '#3ac88a'; c.lineWidth = 4; c.strokeRect(x - 18, y - 34, 36, 36); c.lineWidth = 1;
      return true;
    case 'jwhirl': {                                           // 旋风萝卜：白萝卜 + 绿缨子，放旋风那一下身边绕一道风
      TRI(c, x - 8, y - 12, x + 8, y - 12, x, y + 1, '#f2f8ee');
      R(c, x - 8, y - 16, 16, 5, '#5ae8a0');                    // 露出土的绿肩
      TRI(c, x - 2, y - 16, x - 13, y - 28, x - 5, y - 16, '#3ac88a'); // 缨子三片
      TRI(c, x - 2, y - 16, x, y - 32, x + 3, y - 16, '#3ac88a');
      TRI(c, x + 2, y - 16, x + 13, y - 27, x + 6, y - 16, '#3ac88a');
      R(c, x - 4, y - 14, 2, 2.5, '#222'); R(c, x + 2, y - 14, 2, 2.5, '#222');
      if ((p.swing ?? 0) > 0) {
        c.strokeStyle = 'rgba(90,232,160,.85)'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y - 10, 17, -0.6, 1.6); c.stroke(); c.lineWidth = 1;
      }
      return true;
    }
    default: return false;
  }
}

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

/** 翡翠之城的地面上层：最左几列深绿专属地块的矿纹 + 矿车铺下的轨道。画在地板格子上面、植物下面。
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

/** 被翡翠药水冻住的植物：罩一块半透明的翡翠冰块（画在植物上面） */
export function drawJadeIce(c: C, x: number, y: number): void {
  c.fillStyle = 'rgba(60,220,140,.4)'; c.fillRect(x - 17, y - 38, 34, 40);
  c.strokeStyle = 'rgba(168,255,216,.9)'; c.lineWidth = 1.5; c.strokeRect(x - 17, y - 38, 34, 40);
  c.beginPath(); c.moveTo(x - 10, y - 30); c.lineTo(x + 2, y - 18); c.moveTo(x + 6, y - 34); c.lineTo(x + 12, y - 26); c.stroke();
  c.lineWidth = 1;
}
