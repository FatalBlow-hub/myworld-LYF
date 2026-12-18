/** 植物大战僵尸·角色立绘 — 按 PVZ+MC 风格用基础图形拼画，不再用"色块+文字"糊弄
 *
 *  坐标口径：植物画在格子中心 (x,y)；僵尸画在格底 (x,base) 头朝左（朝家走）。
 *  每个函数 = 一个角色；共用零件：茎秆/叶/眼睛/四肢。 */

import { PLANTS, ZOMBIES, ALIEN_Z, WILD_Z, LADDER_KINDS, PlantKind } from './data';
import { SPACE_SKIN } from './space-data';
import { Plant, Zombie } from './engine';
import { drawJadePlant, jadeZParts } from './jadeSprites';
import { isBossKind } from './boss';

/** 外星来客/狂野/西安模式开关（draw.ts 每帧同步 sim 标记） */
export let ALIEN = false, WILD = false, XIAN = false;
export function setAlien(v: boolean): void { ALIEN = v; }
export function setWild(v: boolean): void { WILD = v; }
export function setXian(v: boolean): void { XIAN = v; }
/** 狂野植物借用原版立绘 + 橙色光环 */
const WILD_DRAW: Partial<Record<PlantKind, PlantKind>> = {
  wsun: 'sunflower', wpea: 'pea', wnut: 'nut', wdbl: 'pea', wboom: 'nut', wheal: 'sunflower',
  wjuice: 'venom', wthrow: 'catapult', wtorch: 'nut', wpear: 'nut', wshroom: 'mosspea', wspike: 'spike', wevo: 'mosspea',
};
/** 伦敦植物借用原版立绘（射手/坚果/地刺同款换色） */
const LONDON_DRAW: Partial<Record<PlantKind, PlantKind>> = {
  lsun: 'sunflower', lpea: 'pea', espike: 'spike', hydropea: 'mosspea',
};

type C = CanvasRenderingContext2D;
const R = (c: C, x: number, y: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const O = (c: C, x: number, y: number, r: number, col: string): void => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const TRI = (c: C, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, col: string): void => {
  c.fillStyle = col; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill();
};

/** 茎秆+两片小叶（大多数植物的下半身） */
function stem(c: C, x: number, y: number, h = 16): void {
  R(c, x - 2, y - h, 4, h, '#3a7a24');
  TRI(c, x - 2, y - h + 6, x - 10, y - h + 10, x - 2, y - h + 12, '#4a9a34');
  TRI(c, x + 2, y - h + 8, x + 10, y - h + 12, x + 2, y - h + 14, '#4a9a34');
}
/** 小草叶丛（底座） */
function grass(c: C, x: number, y: number): void {
  TRI(c, x - 8, y, x - 6, y - 8, x - 4, y, '#3a8a2e');
  TRI(c, x - 3, y, x - 1, y - 10, x + 1, y, '#46a038');
  TRI(c, x + 4, y, x + 6, y - 8, x + 8, y, '#3a8a2e');
}
/** 射手头：圆脑袋+朝右的炮口管 */
function shooterHead(c: C, x: number, y: number, head: string, tube: string): void {
  O(c, x, y - 22, 9, head);
  R(c, x + 6, y - 25, 9, 6, tube);                 // 炮口朝右（僵尸从右来）
  R(c, x + 13, y - 26, 3, 8, tube);                // 炮口沿
  O(c, x - 2, y - 24, 1.8, '#fff'); O(c, x - 2, y - 24, 1, '#222');
}
function leaf(c: C, x: number, y: number): void { TRI(c, x, y, x + 6, y - 8, x + 8, y, '#4a9a34'); }

export function drawPlant(c: C, p: Plant, x: number, y: number): void {
  // 伦敦借用立绘：向日葵/铁豆/电地刺/水豆套原版造型（只在伦敦世界出现）
  const lend = LONDON_DRAW[p.kind];
  if (lend && lend !== p.kind) { drawPlant(c, { ...p, kind: lend }, x, y); return; }
  if (p.kind.startsWith('w')) { // 狂野植物：橙色光环 + 借用原版立绘（全世界通用后带去别的世界也这么画，不然只剩个色块）
    c.fillStyle = '#f8882a';
    c.globalAlpha = 0.35; c.beginPath(); c.ellipse(x, y + 12, 15, 5, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    const dk = WILD_DRAW[p.kind];
    if (dk && dk !== p.kind) { drawPlant(c, { ...p, kind: dk }, x, y); return; }
  }
  if (p.space && SPACE_SKIN[p.kind]) { // 太空版植物（外星来客的卡种出来的）：脚下紫色光环，带去别的世界也这么画
    c.fillStyle = SPACE_SKIN[p.kind]!.color;
    c.globalAlpha = 0.35; c.beginPath(); c.ellipse(x, y + 12, 15, 5, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  }
  if ((p.blackhole ?? 0) > 0) { // 太空西瓜黑洞：黑漩涡
    c.fillStyle = '#0a0a1a'; c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#6a5aff'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, 10, 0, Math.PI * 1.4); c.stroke(); c.lineWidth = 1;
    return;
  }
  switch (p.kind) {
    case 'sunflower': {
      stem(c, x, y);
      for (let i = 0; i < 8; i++) {                  // 八片黄花瓣
        const a = (i / 8) * Math.PI * 2;
        O(c, x + Math.cos(a) * 9, y - 22 + Math.sin(a) * 9, 4, '#f8c81c');
      }
      O(c, x, y - 22, 7, '#7a4a1c');                 // 花盘
      O(c, x - 2, y - 24, 1.2, '#4a2c10'); O(c, x + 2, y - 20, 1.2, '#4a2c10');
      break;
    }
    case 'sunbud': {
      stem(c, x, y, 10);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        O(c, x + Math.cos(a) * 5, y - 14 + Math.sin(a) * 5, 2.5, '#f8e88a');
      }
      O(c, x, y - 14, 4, '#c89028');
      break;
    }
    case 'pea': case 'snow': case 'venom': {
      const icy = p.kind === 'snow', ven = p.kind === 'venom';
      stem(c, x, y);
      leaf(c, x - 4, y - 4);
      shooterHead(c, x, y, icy ? '#7ac8e8' : ven ? '#3a8a2a' : '#4aa832',
        icy ? '#58a8d0' : ven ? '#2a6a20' : '#388a24');
      if (icy) TRI(c, x - 3, y - 32, x, y - 38, x + 3, y - 32, '#b8e8f8'); // 头顶小冰棱
      if (ven) { O(c, x + 2, y - 26, 1.5, '#7a2a8a'); O(c, x - 4, y - 20, 1.5, '#7a2a8a'); }
      break;
    }
    case 'arrow': {
      grass(c, x, y);
      R(c, x - 2, y - 14, 4, 14, '#3a7a24');
      for (const dy of [-18, -13, -8]) {              // 三支箭斜架着
        R(c, x - 2, y + dy, 14, 1.5, '#c8b088');
        TRI(c, x + 12, y + dy + 1, x + 17, y + dy - 1, x + 17, y + dy + 3, '#5ad8a8'); // 箭头朝右
        R(c, x - 4, y + dy - 1, 3, 3, '#e8f0d8');     // 箭尾羽
      }
      break;
    }
    case 'nut': case 'bamboo': {
      if (p.kind === 'bamboo') {                      // 竹子坚盾：一截竹墙
        R(c, x - 10, y - 30, 20, 30, '#c8b04a');
        for (const dy of [-24, -14, -4]) R(c, x - 10, y + dy, 20, 3, '#8a7a2a'); // 竹节
        R(c, x - 10, y - 30, 20, 2, '#e0cc6a');
      } else {                                        // 坚果：胖椭球+裂纹
        O(c, x, y - 12, 13, '#8a5a2a');
        O(c, x, y - 14, 11, '#a8723a');
        if (p.hp < PLANTS.nut.hp * 0.5) { R(c, x - 3, y - 20, 2, 10, '#5f3f1c'); R(c, x + 2, y - 16, 2, 8, '#5f3f1c'); }
        O(c, x - 3, y - 12, 1.5, '#3a2a14'); O(c, x + 4, y - 12, 1.5, '#3a2a14'); // 眼睛
      }
      break;
    }
    case 'potato': {
      if (!p.armed) {                                 // 没成型：土包+信号杆
        O(c, x, y - 2, 8, '#6a4a26');
        R(c, x - 1, y - 16, 2, 14, '#4a3a20');
        O(c, x, y - 18, 3.5, '#e83a3a');              // 红灯
        O(c, x, y - 18, 1.5, '#ff9a8a');
      } else {
        O(c, x, y - 4, 10, '#c8a04a');                // 成型：大土豆
        O(c, x - 3, y - 8, 2, '#8a6a30'); O(c, x + 3, y - 6, 2, '#8a6a30');
        R(c, x - 1, y - 18, 2, 6, '#4a9a34');         // 顶芽
        O(c, x - 3, y - 10, 1.5, '#3a2a14'); O(c, x + 4, y - 10, 1.5, '#3a2a14');
      }
      break;
    }
    case 'catapult': {                                // 枫叶投手：木架子+抛臂+筐里枫叶
      R(c, x - 8, y - 4, 16, 4, '#7a5a30');           // 底座
      R(c, x - 2, y - 20, 4, 18, '#8a6a3a');          // 立杆
      R(c, x - 2, y - 22, 14, 3, '#a8804a');          // 抛臂
      R(c, x + 10, y - 24, 6, 5, '#5f4020');          // 筐
      TRI(c, x + 9, y - 24, x + 13, y - 30, x + 17, y - 24, '#e8823a'); // 枫叶弹
      O(c, x - 2, y - 21, 2, '#4a3010');
      break;
    }
    case 'umbrella': {                                // 香菇保护伞：大伞盖
      R(c, x - 3, y - 18, 6, 18, '#b08a55');
      O(c, x, y - 20, 20, '#c8a868');
      c.fillStyle = '#a8804a'; c.beginPath(); c.arc(x, y - 20, 20, Math.PI, 0); c.fill();
      O(c, x - 8, y - 24, 3, '#f0e0b0'); O(c, x + 6, y - 26, 3, '#f0e0b0');
      break;
    }
    case 'spike': {                                   // 柳条刺刺：一地尖刺
      for (const dx of [-12, -6, 0, 6, 12])
        TRI(c, x + dx - 3, y, x + dx, y - 12, x + dx + 3, y, '#7a5a3a');
      R(c, x - 14, y - 2, 28, 3, '#5a3a20');
      break;
    }
    case 'chomper': {                                 // 大嘴花：大紫色嘴巴+牙
      stem(c, x, y, 12);
      const open = (p.chew ?? 0) <= 0;
      O(c, x, y - 20, 11, '#8a3a8a');
      c.fillStyle = '#5f1a5f';
      c.beginPath(); c.ellipse(x, y - 20, 9, open ? 6 : 1.5, 0, 0, Math.PI * 2); c.fill();
      for (const dx of [-5, 0, 5]) TRI(c, x + dx - 2, y - 22, x + dx, y - 18, x + dx + 2, y - 22, '#fff'); // 牙
      break;
    }
    case 'hypno': {                                   // 粉伞伞：粉蘑菇+斑点
      R(c, x - 3, y - 14, 6, 14, '#e8c8d8');
      O(c, x, y - 18, 12, '#e87ab8');
      c.fillStyle = '#c85a98'; c.beginPath(); c.arc(x, y - 18, 12, Math.PI, 0); c.fill();
      O(c, x - 5, y - 22, 2.5, '#f8d8e8'); O(c, x + 5, y - 20, 2.5, '#f8d8e8'); O(c, x, y - 26, 2, '#f8d8e8');
      break;
    }
    case 'melon': {                                   // 变身西瓜：条纹瓜+问号
      O(c, x, y - 10, 12, '#3aa84a');
      for (const dx of [-6, 0, 6]) R(c, x + dx - 1, y - 20, 2, 18, '#2a7a34');
      c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
      c.fillText('?', x, y - 6);
      break;
    }
    case 'gloom': {                                   // 氢能灯：灯杆+蓝光球
      R(c, x - 2, y - 16, 4, 16, '#3a3a8a');
      O(c, x, y - 22, 8, '#6a7af8');
      O(c, x, y - 22, 5, '#a8b8ff');
      O(c, x - 1, y - 24, 2, '#e0e8ff');
      break;
    }
    case 'iceshroom': {                               // 冰霜菇：冰蓝蘑菇+霜花
      R(c, x - 3, y - 10, 6, 10, '#d8f0f8');
      O(c, x, y - 14, 10, '#b8e8f8');
      c.fillStyle = '#88c8e8'; c.beginPath(); c.arc(x, y - 14, 10, Math.PI, 0); c.fill();
      O(c, x - 4, y - 16, 2, '#fff'); O(c, x + 4, y - 12, 2, '#fff');
      break;
    }
    case 'dandelion': {                               // 蒲公英：茎+白绒球
      stem(c, x, y, 14);
      O(c, x, y - 22, 8, '#f8f8e8');
      O(c, x, y - 22, 5, '#e8e8d0');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        R(c, x + Math.cos(a) * 9 - 0.5, y - 22 + Math.sin(a) * 9 - 0.5, 1.5, 1.5, '#fff');
      }
      break;
    }
    case 'mosspea': {                                // 葫芦藓：苔藓射手
      stem(c, x, y);
      leaf(c, x - 4, y - 4);
      shooterHead(c, x, y, '#4a7a3a', '#3a6a2c');
      O(c, x - 3, y - 27, 2, '#7ab05a'); O(c, x + 3, y - 30, 2, '#7ab05a'); // 头顶苔藓
      break;
    }
    case 'mossbox': {                                // 苔藓方框：绿苔壳（一般不单独出现，套植物上）
      c.strokeStyle = '#6a8a4a'; c.lineWidth = 4; c.strokeRect(x - 18, y - 34, 36, 36); c.lineWidth = 1;
      break;
    }
    case 'venombud': {                               // 毒液花：紫芯小花
      stem(c, x, y, 10);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        O(c, x + Math.cos(a) * 6, y - 15 + Math.sin(a) * 6, 3, '#7a4a9a');
      }
      O(c, x, y - 15, 4, '#3a1a4a');
      break;
    }
    case 'toxin': {                                  // 毒素菇：紫蘑菇+毒斑
      R(c, x - 3, y - 13, 6, 13, '#c8b8d8');
      O(c, x, y - 17, 11, '#7a4a9a');
      c.fillStyle = '#5a2a7a'; c.beginPath(); c.arc(x, y - 17, 11, Math.PI, 0); c.fill();
      O(c, x - 5, y - 20, 2.5, '#c86af8'); O(c, x + 4, y - 15, 2, '#c86af8');
      break;
    }
    case 'specialpea': {                             // 特种豌豆：三炮口
      stem(c, x, y);
      leaf(c, x - 4, y - 4);
      shooterHead(c, x, y, '#2a5a3a', '#1a4a28');
      R(c, x + 6, y - 29, 9, 4, '#1a4a28');          // 上炮口
      R(c, x + 6, y - 19, 9, 4, '#1a4a28');          // 下炮口
      break;
    }
    case 'soulweed': {                               // 蓝魂草：蓝色小魂火
      R(c, x - 2, y - 10, 4, 10, '#3a5aa8');
      O(c, x, y - 16, 8, '#4a6ac8');
      O(c, x, y - 17, 5, '#8aaef8');
      O(c, x - 1, y - 19, 2.5, '#d8e8ff');
      break;
    }
    case 'soulbox': {
      c.strokeStyle = '#5a7ad8'; c.lineWidth = 4; c.strokeRect(x - 18, y - 34, 36, 36); c.lineWidth = 1;
      break;
    }
    case 'copycarrot': {                             // 复制胡萝卜：橙萝卜+问号
      TRI(c, x - 6, y, x + 6, y, x, y - 22, '#e8782a');
      R(c, x - 2, y - 28, 2, 8, '#4a9a34'); R(c, x + 2, y - 28, 2, 8, '#4a9a34');
      c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center';
      c.fillText('?', x, y - 4);
      break;
    }
    case 'venomspike': {                             // 毒液地刺：紫尖刺+毒滴
      for (const dx of [-12, -6, 0, 6, 12])
        TRI(c, x + dx - 3, y, x + dx, y - 12, x + dx + 3, y, '#6a3a8a');
      R(c, x - 14, y - 2, 28, 3, '#3a1a4a');
      O(c, x - 6, y - 14, 1.5, '#c86af8'); O(c, x + 6, y - 14, 1.5, '#c86af8');
      break;
    }
    case 'icespike': {                               // 冰地刺：冰蓝尖刺
      for (const dx of [-12, -6, 0, 6, 12])
        TRI(c, x + dx - 3, y, x + dx, y - 12, x + dx + 3, y, '#6aa8d8');
      R(c, x - 14, y - 2, 28, 3, '#3a6a8a');
      O(c, x, y - 14, 1.5, '#d8f0ff');
      break;
    }
    case 'sunear': {                                 // 光穗草：金色麦穗+光晕
      R(c, x - 2, y - 24, 4, 24, '#3a8a34');
      for (let i = 0; i < 4; i++) {
        O(c, x - 5 + (i % 2) * 10, y - 26 - Math.floor(i / 2) * 5, 3, '#e8c85a');
      }
      O(c, x, y - 31, 3.5, '#ffd76a');
      c.strokeStyle = 'rgba(255,215,106,.5)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(x, y - 16, 14, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1;
      break;
    }
    case 'sunbloom': {                               // 阳光蓓蕾：金色花蕾，洒阳光时左右摇摆
      const sway = p.t > 0 ? (Math.floor(p.t * 4) % 2 ? 3 : -3) : 0;
      R(c, x - 2 + sway * 0.3, y - 16, 4, 16, '#3a8a34');
      O(c, x + sway, y - 20, 9, '#ffd76a');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + sway * 0.1;
        O(c, x + sway + Math.cos(a) * 9, y - 20 + Math.sin(a) * 9, 2.5, '#ffec9a');
      }
      O(c, x + sway, y - 20, 4.5, '#e8a83a');
      break;
    }
    // —— 通用解锁植物：树桩四件套 = 木桩 + 元素装饰 ——
    case 'icetorch': case 'futuretorch': case 'swordtorch': case 'watertorch': {
      const col = p.kind === 'icetorch' ? '#7ac8e8' : p.kind === 'futuretorch' ? '#8a5aff' : p.kind === 'swordtorch' ? '#c8a03a' : '#4ab8e8';
      R(c, x - 5, y - 22, 10, 22, '#8a5a2a');                    // 木桩
      R(c, x - 7, y - 4, 14, 4, '#5f3f1c');                     // 桩座
      O(c, x, y - 26, 6, col);                                  // 顶部元素球
      O(c, x - 1.5, y - 28, 1.8, '#fff');
      if (p.kind === 'swordtorch') R(c, x + 4, y - 30, 3, 10, '#c8d8e8'); // 扬刀：插一把小刀
      if (p.kind === 'icetorch') TRI(c, x - 4, y - 32, x, y - 38, x + 4, y - 32, '#b8e8f8');
      break;
    }
    case 'peachsword': {                                       // 桃花剑客：粉衣+伸出的剑
      stem(c, x, y, 8);
      O(c, x, y - 18, 8, '#f8a8b8');
      R(c, x - 4, y - 24, 8, 3, '#d83a6a');                     // 桃花头巾
      const sw = (p.swing ?? 0) > 0 ? 6 : 0;                    // 挥剑特效
      R(c, x + 6, y - 26 - sw, 3, 16 + sw, '#c8d8e8');          // 长剑
      R(c, x + 4, y - 12, 7, 2.5, '#8a5a2a');                   // 剑柄
      break;
    }
    case 'bananacannon': {                                     // 香蕉炮：香蕉+炮管
      O(c, x - 2, y - 8, 10, '#e8d83a');
      R(c, x - 8, y - 16, 4, 3, '#8a6a20');                     // 香蕉斑
      R(c, x + 2, y - 14, 3, 3, '#8a6a20');
      if ((p.rest ?? 0) <= 0) {                                // 休息时熄火变灰
        R(c, x + 8, y - 20, 10, 7, '#4a4a52');
        R(c, x + 16, y - 18, 4, 3, '#2a2a30');
      } else {
        R(c, x + 8, y - 22, 12, 9, '#7a4a1a');                  // 炮管
        R(c, x + 19, y - 20, 4, 5, '#3a2a12');
        O(c, x + 10, y - 26, 3, '#f8882a');                    // 火苗
      }
      break;
    }
    case 'wapple': {                                             // 苹果守卫（狂野）：红苹果拳手，叶子拳头朝右出拳
      R(c, x - 8, y - 8, 5, 8, '#6a2a1a'); R(c, x + 3, y - 8, 5, 8, '#6a2a1a'); // 果梗腿
      R(c, x - 9, y - 2, 7, 2, '#4a1a0e'); R(c, x + 2, y - 2, 7, 2, '#4a1a0e'); // 脚
      O(c, x - 5.5, y - 22, 9, '#d83a2a'); O(c, x + 5.5, y - 22, 9, '#d83a2a'); // 苹果左右两瓣（中间凹一口）
      O(c, x, y - 18, 11, '#d83a2a');                            // 苹果下半
      c.fillStyle = '#a8241a'; c.beginPath(); c.arc(x, y - 18, 11, Math.PI * 0.3, Math.PI * 0.7); c.fill(); // 底部阴影
      O(c, x - 7, y - 26, 3.5, '#f87868');                       // 高光
      R(c, x - 1.25, y - 35, 2.5, 7, '#6a4a22');                 // 果梗
      c.fillStyle = '#4a9a34'; c.beginPath(); c.ellipse(x + 6.5, y - 34, 5.5, 2.5, -0.5, 0, Math.PI * 2); c.fill(); // 叶
      c.strokeStyle = '#4a1a0e'; c.lineWidth = 2; c.beginPath(); // 生气眉
      c.moveTo(x - 7, y - 25.5); c.lineTo(x - 2, y - 23); c.moveTo(x + 7, y - 25.5); c.lineTo(x + 2, y - 23); c.stroke(); c.lineWidth = 1;
      R(c, x - 5, y - 22, 2.5, 3.5, '#2a1a12'); R(c, x + 2.5, y - 22, 2.5, 3.5, '#2a1a12'); // 眼
      R(c, x - 4, y - 16, 8, 4, '#4a1a0e'); R(c, x - 3, y - 15.5, 6, 3, '#fff'); // 咬紧的牙
      R(c, x - 15, y - 17, 6, 3.5, '#3a7a24'); O(c, x - 14, y - 16, 4.5, '#5ab040'); // 后手：拳套护身
      const jab = (p.swing ?? 0) > 0 ? 6 : 0;                    // 出拳：拳头往右戳
      R(c, x + 9, y - 17, 5 + jab, 4, '#3a7a24'); O(c, x + 14 + jab, y - 15, 5, '#5ab040'); // 前手：朝僵尸
      break;
    }
    // —— 伦敦世界 ——
    case 'tnut': {                                             // 铁质坚果：铁灰大椭球
      O(c, x, y - 13, 14, p.goldArmor ? '#f8d83a' : '#7a8a9a');
      O(c, x, y - 15, 12, p.goldArmor ? '#ffe97a' : '#9ab0c0');
      if (p.goldArmor) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 14, 15, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1; }
      R(c, x - 3, y - 14, 2, 2, '#2a3a4a'); R(c, x + 3, y - 14, 2, 2, '#2a3a4a');
      break;
    }
    case 'epopper': {                                          // 电能豆射手：蓝头+电弧
      stem(c, x, y);
      leaf(c, x - 4, y - 4);
      shooterHead(c, x, y, '#4ab8e8', '#2a8ab8');
      c.strokeStyle = '#8ae8ff'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x + 8, y - 34); c.lineTo(x + 11, y - 28); c.lineTo(x + 8, y - 28); c.lineTo(x + 12, y - 20); c.stroke(); c.lineWidth = 1;
      break;
    }
    case 'cactus': {                                           // 仙人掌刺滚球：仙人掌+顶上刺球
      R(c, x - 5, y - 24, 10, 24, '#3a9a4a');
      R(c, x - 8, y - 20, 3, 8, '#3a9a4a'); R(c, x + 5, y - 18, 3, 6, '#3a9a4a'); // 仙掌臂
      for (const dx of [-4, 0, 4]) TRI(c, x + dx - 1.5, y - 30, x + dx, y - 36, x + dx + 1.5, y - 30, '#e8f0d8'); // 顶刺
      O(c, x, y - 27, 5, '#7ab05a');
      break;
    }
    case 'sponge': {                                           // 吸水海绵：黄海绵块+水滴
      R(c, x - 10, y - 16, 20, 16, '#e8c85a');
      R(c, x - 10, y - 16, 20, 3, '#f8e8a0');
      R(c, x - 6, y - 12, 3, 3, '#c8a83a'); R(c, x + 2, y - 10, 3, 3, '#c8a83a');
      O(c, x + 8, y - 20, 2.5, '#4ab8e8');                     // 水滴
      break;
    }
    case 'xnut': {                                             // 坚俑：站在方座上的兵马俑（铠甲+右侧发髻）
      R(c, x - 12, y - 5, 24, 5, '#6e5c40');                   // 方座
      R(c, x - 12, y - 5, 24, 1.5, '#8a7654');
      R(c, x - 12, y - 25, 3, 20, '#94805e'); R(c, x + 9, y - 25, 3, 20, '#94805e'); // 两侧衣袖
      R(c, x - 9, y - 27, 18, 22, '#a89270');                  // 铠甲
      for (let i = 0; i < 5; i++) R(c, x - 9, y - 25 + i * 4, 18, 1.5, '#7e6a4c'); // 甲片横纹
      R(c, x - 4, y - 22, 8, 6, '#8a7654');                    // 胸前交叠的双手
      R(c, x - 6, y - 37, 12, 11, '#b8a27c');                  // 脸
      R(c, x - 6, y - 38, 12, 4, '#4a3a26');                   // 头发
      R(c, x + 2, y - 41, 5, 4, '#4a3a26');                    // 右侧发髻
      R(c, x - 4, y - 32, 2, 2, '#2a2016'); R(c, x + 2, y - 32, 2, 2, '#2a2016'); // 眼
      R(c, x - 3, y - 28, 6, 1, '#4a3a26');                    // 八字胡
      if (p.hp < PLANTS.xnut.hp * 0.5) { R(c, x - 5, y - 24, 2, 10, '#5f4a2c'); R(c, x + 3, y - 18, 2, 9, '#5f4a2c'); } // 半血：裂纹
      if (p.hp < PLANTS.xnut.hp * 0.25) R(c, x - 1, y - 14, 2, 9, '#5f4a2c');
      break;
    }
    // —— 西安世界：生菜三件套 ——
    case 'icelett': case 'goldlett': case 'shine': {
      const col = p.kind === 'icelett' ? '#b8e8f8' : p.kind === 'goldlett' ? '#f8d83a' : '#f8f8ff';
      R(c, x - 2, y - 8, 4, 8, '#4a7a3a');                     // 菜帮
      for (let i = 0; i < 5; i++) {                            // 散叶
        const a = -Math.PI / 2 + (i - 2) * 0.5;
        O(c, x + Math.cos(a) * 9, y - 14 + Math.sin(a) * 7, 4.5, col);
      }
      O(c, x, y - 15, 4, p.kind === 'shine' ? '#fff' : col);
      if (p.kind === 'shine') { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y - 15, 13, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1; }
      break;
    }
    // —— 翡翠之城：立绘在 jadeSprites.ts（套壳/梯子这些通用叠层照旧画在函数末尾）——
    case 'jexc': case 'jshooter': case 'jnut': case 'jlett': case 'jbox': case 'jwhirl':
      drawJadePlant(c, p, x, y);
      break;
    default: {
      O(c, x, y - 10, 12, PLANTS[p.kind].color);
      break;
    }
  }
  // 苔藓壳/蓝魂壳
  if ((p.moss ?? 0) > 0) {
    c.strokeStyle = '#6a8a4a'; c.lineWidth = 4;
    c.strokeRect(x - 18, y - 34, 36, 36); c.lineWidth = 1;
  }
  if ((p.soul ?? 0) > 0) {
    c.strokeStyle = '#5a7ad8'; c.lineWidth = 5;
    c.strokeRect(x - 19, y - 35, 38, 38); c.lineWidth = 1;
    O(c, x - 19, y - 35, 3, '#8aaef8'); O(c, x + 19, y - 35, 3, '#8aaef8');
  }
  // 南瓜壳：画成橙色大边框角（套在植物外面）；翡翠方框走的是同一层壳，画成翡翠色
  if ((p.pumpkin ?? 0) > 0) {
    const pc = p.jbox ? '#3ac88a' : '#e88a2a';
    c.strokeStyle = pc; c.lineWidth = 4;
    c.strokeRect(x - 18, y - 34, 36, 36); c.lineWidth = 1;
    c.fillStyle = pc;
    for (const [cx, cy] of [[-18, -34], [18, -34], [-18, 2], [18, 2]]) { c.beginPath(); c.arc(x + cx, y + cy, 4, 0, Math.PI * 2); c.fill(); }
  }
  // 架上的梯子：又大又显眼，斜靠在植物上；木梯僵尸架的是木色，铁梯僵尸（伦敦）架的是铁灰色
  if (p.laddered) {
    const lx = x + 2, rail = p.ironLadder ? '#7f8c9e' : '#a07830';
    R(c, lx - 8, y - 40, 4, 42, rail); R(c, lx + 8, y - 40, 4, 42, rail);
    for (let i = 0; i < 5; i++) R(c, lx - 8, y - 36 + i * 9, 20, 3, p.ironLadder ? '#c4cdd8' : '#c8a85a');
    R(c, lx - 8, y - 40, 20, 3, p.ironLadder ? '#5d6878' : '#8a6428');
  }
  if ((p.chew ?? 0) > 0) { c.fillStyle = '#fff'; c.font = '9px sans-serif'; c.textAlign = 'center'; c.fillText('嚼…', x, y - 36); }
  if (p.kind === 'wevo') { // 进化菇阶段点：白→黄→橙
    const cols = ['#f8f8f8', '#f8d83a', '#f8882a'];
    O(c, x + 10, y - 18, 4, cols[p.stage ?? 0] ?? '#f8f8f8');
  }
}

/** 僵尸小人：方块头+身子+前伸双臂+两条腿；big=巨人大一号 */
function zBody(c: C, x: number, base: number, z: Zombie): void {
  const big = z.kind === 'white' || z.kind === 'red' || z.kind === 'diamond' || z.kind === 'mech' || z.kind === 'wmech' || z.kind === 'camel' || z.kind === 'jwhite' || z.kind === 'jred';
  const s = big ? (z.kind === 'camel' ? 1.4 : 1.9) : 1;
  // 冻住时：冰冻=蓝、金冻=金、翡翠冰冻（翡翠之城）=绿
  const skin = z.charm ? '#e87ab8' : z.freezeT > 0 ? (z.gold ? '#f8d83a' : z.emerald ? '#7ae8a8' : '#7ab8e8') : (WILD && WILD_Z[z.kind]?.color) || (ALIEN && ALIEN_Z[z.kind]?.color) || ZOMBIES[z.kind].color;
  const bob = Math.sin(z.x * 6) * 1.5;                // 走路颠簸
  const h = 14 * s, bw = 16 * s;
  // 腿
  R(c, x - 6 * s, base - 8 * s + bob, 5 * s, 8 * s, '#3a3a3a');
  R(c, x + 1 * s, base - 8 * s - bob, 5 * s, 8 * s, '#333');
  // 身子
  R(c, x - bw / 2, base - 8 * s - h, bw, h, skin);
  // 前伸双臂（朝左，对着家）
  R(c, x - bw / 2 - 8 * s, base - 8 * s - h + 3, 8 * s, 3.5 * s, skin);
  R(c, x - bw / 2 - 8 * s, base - 8 * s - h + 8, 8 * s, 3.5 * s, skin);
  // 头
  const hy = base - 8 * s - h - 9 * s;
  if (z.bean) {                                    // 掉豆的最强僵尸：头顶金星标记
    O(c, x, hy - 6 * s, 5 * s, '#ffd700');
    c.fillStyle = '#a07000'; c.font = `${7 * s}px sans-serif`; c.textAlign = 'center';
    c.fillText('豆', x, hy - 3 * s);
  }
  R(c, x - 6 * s, hy, 12 * s, 9 * s, skin);
  // 眼睛（一大一小更呆）
  R(c, x - 4.5 * s, hy + 2.5 * s, 3 * s, 3 * s, '#fff');
  R(c, x + 1 * s, hy + 3 * s, 2.5 * s, 2.5 * s, '#fff');
  // 瞳孔：魅惑=蓝；红眼巨人=红，绿眼巨人（翡翠之城）=绿；其余黑
  const pupil = z.charm ? '#3a8ae8' : z.kind === 'jred' ? '#2ae85a' : z.kind === 'red' ? '#f00' : '#222';
  R(c, x - 3.8 * s, hy + 3.3 * s, 1.6 * s, 1.6 * s, pupil);
  R(c, x + 1.8 * s, hy + 3.8 * s, 1.4 * s, 1.4 * s, pupil);
  // 嘴
  R(c, x - 2 * s, hy + 7 * s, 4 * s, 1 * s, '#222');
  // 装备
  const top = hy;
  if (z.kind === 'cone') TRI(c, x - 6 * s, top, x + 6 * s, top, x, top - 9 * s, '#e8823a');           // 路障
  if (z.kind === 'bucket') { R(c, x - 6 * s, top - 7 * s, 12 * s, 7 * s, '#9a9a9a'); R(c, x - 6 * s, top - 7 * s, 12 * s, 2 * s, '#7a7a7a'); } // 铁桶
  if (LADDER_KINDS.includes(z.kind) && !z.usedLadder) { // 背着梯子：木梯僵尸是木色，铁梯僵尸（伦敦）是铁灰色
    const lc = z.kind === 'ironladder' ? '#8f9bad' : '#b89a5a';
    R(c, x + 7 * s, top - 4 * s, 2 * s, 26 * s, lc); R(c, x + 12 * s, top - 4 * s, 2 * s, 26 * s, lc);
    for (const dy of [0, 7, 14, 21]) R(c, x + 7 * s, top - 4 * s + dy * s, 7 * s, 1.5 * s, lc);
  }
  if (z.kind === 'digger') R(c, x - 9 * s, top - 3 * s, 5 * s, 3 * s, '#8a6a3a');                       // 矿工镐把
  if (z.kind === 'sunzombie') {                          // 阳光僵尸：发白+头顶小太阳
    O(c, x + 7 * s, top - 4 * s, 3.5 * s, '#ffd700');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      O(c, x + 7 * s + Math.cos(a) * 5.5 * s, top - 4 * s + Math.sin(a) * 5.5 * s, 1.2 * s, '#ffd700');
    }
  }
  if (z.kind === 'diamond') {                          // 蓝钻甲：蓝头盔+钻石剑
    R(c, x - 6 * s, top - 3 * s, 12 * s, 4 * s, '#5a8af8');
    R(c, x - bw / 2 - 14 * s, base - 8 * s - h + 4, 10 * s, 2.5 * s, '#7ad8f8');
    TRI(c, x - bw / 2 - 16 * s, base - 8 * s - h + 4, x - bw / 2 - 14 * s, base - 8 * s - h + 2, x - bw / 2 - 14 * s, base - 8 * s - h + 8, '#7ad8f8');
  }
  if (z.kind === 'yeti') { O(c, x - 4 * s, top + 1 * s, 2 * s, '#fff'); O(c, x + 4 * s, top + 1 * s, 2 * s, '#fff'); } // 雪人毛
  if (z.kind === 'balloon') {                          // 头顶气球+线
    c.strokeStyle = '#8a4a6a'; c.beginPath(); c.moveTo(x, top); c.lineTo(x, top - 14 * s); c.stroke();
    O(c, x, top - 20 * s, 7 * s, '#c85a8a'); O(c, x - 2 * s, top - 23 * s, 2 * s, '#e89ab8');
  }
  if (z.kind === 'mech') {                                  // 机甲：驾驶舱罩+天线+指示灯
    c.strokeStyle = '#888'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, top, 8 * s, Math.PI, 0); c.stroke(); c.lineWidth = 1;
    R(c, x - 1 * s, top - 12 * s, 2 * s, 4 * s, '#888'); O(c, x, top - 13 * s, 2 * s, '#c84af8');
    R(c, x - 5 * s, top + 4 * s, 3 * s, 3 * s, '#c84af8');
  }
  if (z.kind === 'bike') {                             // 自行车：两个轮子+车架
    O(c, x - 8, base - 4, 6, 'transparent');
    c.strokeStyle = '#333'; c.lineWidth = 3;
    c.beginPath(); c.arc(x - 10, base - 4, 6, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(x + 12, base - 4, 6, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(x - 10, base - 4); c.lineTo(x + 2, base - 12); c.lineTo(x + 12, base - 4); c.stroke(); c.lineWidth = 1;
  }
  if (z.kind === 'pistol' || z.kind === 'car') {      // 手枪僵尸/老爷车手枪僵尸：手里一把手枪，枪口朝左
    R(c, x - bw / 2 - 9 * s, base - 8 * s - h, 7 * s, 3 * s, '#222');      // 枪管
    R(c, x - bw / 2 - 4 * s, base - 8 * s - h + 3, 2.5 * s, 4 * s, '#333'); // 握把
    if ((z.flashT ?? 0) > 0) {                         // 刚开火：枪口火光
      O(c, x - bw / 2 - 11, base - 8 * s - h + 1.5, 3.5, '#ffe97a');
      O(c, x - bw / 2 - 11, base - 8 * s - h + 1.5, 1.6, '#fff');
    }
  }
  if (z.kind === 'car') {                              // 老爷车：方盒子车身盖住腿、三个轮子、车头灯朝左
    R(c, x - 22, base - 16, 10, 3, '#8a3a2a');         // 车头引擎盖
    R(c, x + 13, base - 16, 9, 3, '#8a3a2a');          // 车尾
    R(c, x - 22, base - 13, 44, 9, '#7a2a2a');         // 车身
    R(c, x - 22, base - 13, 44, 2, '#a84a3a');         // 车身上沿高光
    R(c, x - 25, base - 9, 4, 4, '#555');              // 前保险杠
    O(c, x - 22, base - 11, 2.5, '#ffe97a');           // 车头灯
    for (const wx of [-15, 0, 15]) { O(c, x + wx, base - 4, 5, '#222'); O(c, x + wx, base - 4, 2, '#999'); } // 轮子
  }
  if (z.kind === 'camel') {                            // 骑骆驼僵尸：驼峰+长脖子
    R(c, x - 4 * s, top - 8 * s, 10 * s, 8 * s, '#8a5a2a');   // 驼峰
    R(c, x + 8 * s, top - 16 * s, 4 * s, 14 * s, '#a8763a'); // 长脖子
    O(c, x + 10 * s, top - 18 * s, 4 * s, '#b8763a');       // 驼头
  }
  if (z.kind === 'kneel') {                            // 跪射兵马俑：手里的弓
    c.strokeStyle = '#6a4a2a'; c.lineWidth = 2;
    c.beginPath(); c.arc(x - bw / 2 - 10 * s, base - 8 * s - h + 6, 7 * s, -0.6, 1.8); c.stroke(); c.lineWidth = 1;
    R(c, x - bw / 2 - 14 * s, base - 8 * s - h + 4, 8 * s, 1.5 * s, '#e8e0c8'); // 弓弦
  }
  if (z.kind === 'terro') {                            // 兵马俑：俑脸高冠
    R(c, x - 5 * s, top - 5 * s, 10 * s, 5 * s, '#5a3a1a');
    R(c, x - 2 * s, top - 8 * s, 4 * s, 4 * s, '#7a4a2a');
  }
  // 翡翠之城专属配件（法师帽/翡翠甲/矿车）：画在 jadeSprites.ts
  if (z.kind === 'jpotion' || z.kind === 'jarmor' || z.kind === 'jcart') jadeZParts(c, x, base, z, { s, top, bw, h });
  // 状态条：冰冻=冰壳、金冻=金壳、翡翠冰冻=翡翠绿壳、减速=蓝条、中毒=绿条、麻痹=电光
  if (z.freezeT > 0) { c.strokeStyle = z.gold ? '#f8d83a' : z.emerald ? '#5ae8a0' : '#9adcf8'; c.lineWidth = 2; c.strokeRect(x - bw / 2 - 1, base - 8 * s - h - 9 * s - 1, bw + 2, h + 10 * s + 2); c.lineWidth = 1; }
  if (z.zapT != null && z.zapT > 0) { c.strokeStyle = '#8ae8ff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 6, base - 8 * s - h - 14); c.lineTo(x - 3, base - 8 * s - h - 8); c.lineTo(x - 5, base - 8 * s - h - 8); c.lineTo(x - 2, base - 8 * s - h - 2); c.stroke(); c.lineWidth = 1; }
  if (z.slowT > 0) R(c, x - 10, base - 8 * s - h - 9 * s - 6, 20, 3, '#9adcf8');
  if (z.poisonT > 0) R(c, x - 10, base - 8 * s - h - 9 * s - 10, 20, 3, '#3a9a2a');
  // 血条
  const full = ZOMBIES[z.kind].hp;
  R(c, x - 12, base - 8 * s - h - 9 * s - 4, 24, 2, '#000');
  R(c, x - 12, base - 8 * s - h - 9 * s - 4, 24 * Math.max(0, z.hp / full), 2, '#5ec84a');
  bossHpNum(c, z, x - 14, base - 8 * s - h - 9 * s - 1); // BOSS：血条左边写血量数字
}

/** BOSS 血条左边写出血量数字（右对齐）：BOSS 血动辄上千，血条才 24～60 像素宽，掉几十血肉眼看不出条变了
 *  （2026-12-13 用户报「飞碟好像受不到伤害」——它在掉血，只是条看不出来）。不是 BOSS 就不画 */
function bossHpNum(c: C, z: Zombie, x: number, y: number): void {
  if (!isBossKind(z.kind)) return;
  const n = String(Math.max(0, Math.ceil(z.hp)));
  c.font = 'bold 9px sans-serif'; c.textAlign = 'right';
  c.lineWidth = 2; c.strokeStyle = '#000'; c.strokeText(n, x, y);
  c.fillStyle = '#fff'; c.fillText(n, x, y); c.lineWidth = 1;
}

/** 伦敦火车：纵向穿过轨道列的一列火车（dir=1 向下 / -1 向上），车头在前 */
export function drawTrain(c: C, y: number, x: number, dir: 1 | -1, rowH: number): void {
  const L = rowH * 1.15;                    // 车身长度约一行多
  const headY = dir === 1 ? y - L / 2 : y + L / 2; // 车头位置
  // 车厢（2节）
  for (let i = 0; i < 2; i++) {
    const cy = y + (i - 0.5) * (dir === 1 ? 1 : -1) * L * 0.42;
    R(c, x - 13, cy - 11, 26, 22, i ? '#8a3a2a' : '#a83a2a');
    R(c, x - 13, cy - 11, 26, 4, '#6a2a1a');
    for (const wx of [-8, 0, 8]) R(c, x + wx - 3, cy - 6, 6, 6, '#b8d8e8');
  }
  // 车头：斜前挡 + 烟囱冒烟
  const hy = headY;
  R(c, x - 14, hy - 9, 28, 18, '#c85a2a');
  R(c, x - dir * 16 - 4, hy - 5, 8, 10, '#5a2a1a');            // 前挡
  R(c, x + dir * 8 - 2, hy - 20, 5, 10, '#333');              // 烟囱
  O(c, x + dir * 6, hy, 4, '#ffe97a');                        // 车灯
  c.fillStyle = 'rgba(200,200,200,.5)';
  O(c, x + dir * 10, hy - 24 - (Math.random() * 4), 4 + Math.random() * 3, 'rgba(200,200,200,.5)'); // 烟
}

export function drawZombie(c: C, z: Zombie, x: number, base: number): void {
  if (z.kind === 'jship') {                       // 翡翠之船（翡翠之城 BOSS）：墨绿船身 + 两面浅色硬帆 + 桅顶翡翠旗，船头朝左，贴着草坪右边轻轻颠
    const sx = x - 30, wy = base - 10 + Math.sin(performance.now() / 600) * 1.5; // sx = 船身中心（往左挪一点，船尾才不会被屏幕右边切掉），wy = 吃水线
    c.fillStyle = 'rgba(90,232,160,.18)';         // 船底一圈翡翠色的光（它是悬在草坪上的）
    c.beginPath(); c.ellipse(sx, base - 4, 56, 6, 0, 0, Math.PI * 2); c.fill();
    R(c, sx - 34, wy - 8, 76, 8, '#1f3a2e');      // 船底
    R(c, sx - 44, wy - 22, 92, 15, '#2c5543');    // 船身
    R(c, sx - 46, wy - 24, 96, 3, '#4a8a6a');     // 甲板沿
    R(c, sx - 54, wy - 36, 10, 15, '#2c5543');    // 船头翘起
    O(c, sx - 49, wy - 31, 2.5, '#5ae8a0');       // 船头的翡翠眼
    R(c, sx + 42, wy - 32, 12, 9, '#2c5543');     // 船尾楼
    R(c, sx + 40, wy - 34, 16, 3, '#4a8a6a');
    for (let i = -2; i <= 2; i++) O(c, sx + i * 16, wy - 14, 2.6, '#5ae8a0'); // 船身一排翡翠窗灯
    R(c, sx - 1, wy - 86, 3, 64, '#5a4632');      // 桅杆
    R(c, sx - 26, wy - 72, 50, 32, '#d9f4e1');    // 主帆
    for (let k = 1; k < 4; k++) R(c, sx - 26, wy - 72 + k * 8, 50, 1.5, '#8fcfa4'); // 硬帆的横撑
    R(c, sx - 5, wy - 60, 10, 9, '#2ab878');      // 帆心一块翡翠
    R(c, sx - 17, wy - 86, 34, 12, '#eafbf0');    // 顶帆
    TRI(c, sx + 2, wy - 96, sx + 2, wy - 88, sx + 18, wy - 92, '#3ae89a'); // 桅顶的旗
    const full = ZOMBIES.jship.hp;
    R(c, sx - 30, wy - 106, 60, 3, '#000');
    R(c, sx - 30, wy - 106, 60 * Math.max(0, z.hp / full), 3, '#5ec84a');
    bossHpNum(c, z, sx - 33, wy - 103); // 血条左边写血量数字
    return;
  }
  if (z.kind === 'ufo') {                       // 外星飞碟：3格宽碟身 + 中间顶的屏障舱
    const w = 3 * 26;
    O(c, x, base - 44, 14, '#8ab8ff');          // 顶部屏障舱
    c.fillStyle = '#4a5a8a';
    c.beginPath(); c.ellipse(x, base - 30, w / 2, 16, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a3a6a';
    c.beginPath(); c.ellipse(x, base - 24, w / 2 + 4, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd700';
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(x + i * 22, base - 26, 4, 0, Math.PI * 2); c.fill(); }
    const full = ZOMBIES.ufo.hp;
    R(c, x - 30, base - 60, 60, 3, '#000');
    R(c, x - 30, base - 60, 60 * Math.max(0, z.hp / full), 3, '#5ec84a');
    bossHpNum(c, z, x - 33, base - 57); // 血条左边写血量数字
    return;
  }
  if (z.state === 'dig') {                             // 矿工在地下：只露个安全帽尖
    O(c, x, base - 4, 4, '#8a6a3a');
    R(c, x - 5, base - 6, 10, 3, '#6a4a26');
    return;
  }
  zBody(c, x, base, z);
}
