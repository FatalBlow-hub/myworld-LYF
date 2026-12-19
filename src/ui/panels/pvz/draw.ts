/** 植物大战僵尸·画布渲染 — 卡片栏/草坪/植物/僵尸/弹道/阳光/助力卡/腐败球/播报 */

import { COLS, ROWS, PLANTS, CARDS, RAIL_COL, BANANA_FLASH_T, BANANA_FLASH_ALPHA } from './data';
import { JADE_TILES, JADE_EXC_VALUE } from './jade-data';
import { PvzSim, SunToken } from './engine';
import { drawPlant, drawZombie, drawTrain, setAlien, setWild, setXian } from './sprites';
import { drawJadeGround, drawWhirl, drawPotion, drawJadeIce } from './jadeSprites';
import { trainWarn } from './london';

export const PVZ_W = 400, PVZ_H = 640; // 竖屏电脑：上面信息栏+卡片栏，中间草坪，底下助力卡
const CARD_H = 50;          // 顶部信息栏高（阳光/豆子/波次）
const CARDS_Y = 54;         // 植物卡片栏 y（信息栏下面一整行）
const GX = 20, GY = 120;    // 草坪左上角（9×40=360 居中留边）
const CW = 40, CH = 76;     // 格子宽高（竖屏：宽收窄、高拉长）
const BOOST_H = 34;         // 助力卡条高（屏幕底右）

/** 植物卡的排布：卡多就自动挤一挤，保证全部塞得进屏幕 */
function cardLayout(sim: PvzSim): { x0: number; step: number; w: number } {
  const x0 = 4;
  const step = Math.min(44, (PVZ_W - x0 - 8) / Math.max(1, sim.cards.length));
  return { x0, step, w: step - 4 };
}

export function cellAt(mx: number, my: number): { row: number; col: number } | null {
  const col = Math.floor((mx - GX) / CW), row = Math.floor((my - GY) / CH);
  return row >= 0 && row < ROWS && col >= 0 && col < COLS ? { row, col } : null;
}
/** 卡片栏命中测试：返回卡片序号（对应 sim.cards 下标） */
export function cardAt(sim: PvzSim, mx: number, my: number): number {
  if (my < CARDS_Y || my > CARDS_Y + 38) return -1;
  const { x0, step, w } = cardLayout(sim);
  for (let i = 0; i < sim.cards.length; i++) {
    const x = x0 + i * step;
    if (mx >= x && mx <= x + w) return i;
  }
  return -1;
}
/** 助力卡命中测试：返回 pendingCards 下标 */
export function boostAt(sim: PvzSim, mx: number, my: number): number {
  if (my < PVZ_H - BOOST_H - 4 || my > PVZ_H - 4) return -1;
  for (let i = 0; i < sim.pendingCards.length; i++) {
    const x = PVZ_W - 8 - (i + 1) * 66;
    if (mx >= x && mx <= x + 62) return i;
  }
  return -1;
}
/** 阳光命中测试 */
export function sunAt(sim: PvzSim, mx: number, my: number): SunToken | null {
  return sim.suns.find((s) => Math.hypot(mx - (GX + s.x * CW + CW / 2), my - (GY + s.y * CH + CH / 2)) < 22) ?? null;
}

/** 能量豆按钮命中测试（在太阳数右边） */
export function beanAt(mx: number, my: number): boolean { return mx >= 70 && mx <= 134 && my >= 8 && my <= 36; }

export function drawPvz(c: CanvasRenderingContext2D, sim: PvzSim, sel: number, boostSel: number, levelNo: number, beanMode = false): void {
  setAlien(sim.alien); setWild(sim.wild); setXian(sim.xian);
  // 背景：白天草地（外星深蓝夜空 / 狂野黄昏 / 伦敦灰地 / 西安红黄 / 翡翠之城墨绿）
  c.fillStyle = sim.jade ? '#1f4a3a' : sim.alien ? '#141c44' : sim.wild ? '#5a3a1a' : sim.london ? '#3a3f44' : sim.xian ? '#7a2a1a' : '#2a5424';
  c.fillRect(0, 0, PVZ_W, PVZ_H);
  // 草坪格子（翡翠之城：淡绿和纯白交错，最左两列是深绿地块——翡翠能源开挖器只能种在那儿，别的植物也能种）
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    c.fillStyle = sim.jade ? (col < JADE_TILES ? '#1e6b3c' : (r + col) % 2 ? '#c8f5c0' : '#ffffff')
      : sim.waterTiles.has(`${r},${col}`) ? '#2a5a8a'
      : sim.london ? ((r + col) % 2 ? '#6a6f75' : '#7d838a')
      : sim.xian ? ((r + col) % 2 ? '#c83a2a' : '#e8b83a')
      : sim.wild && col === 4 && sim.wildOrange ? '#e86a1a' : sim.wild ? ((r + col) % 2 ? '#e8c84a' : '#f8e08a') : sim.alien ? ((r + col) % 2 ? '#3a5ab8' : '#4a6ad8') : (r + col) % 2 ? '#4a8038' : '#55a044';
    c.fillRect(GX + col * CW, GY + r * CH, CW - 1, CH - 1);
  }
  // 香蕉炮开火特效：所在一整行地板变黄，再慢慢淡回原本的地板颜色（2026-12-13 用户定）。
  // 照着格子的样子一格一格盖（留出格线）；打完之后计时不再走，所以不在打的时候一律不画
  for (let r = 0; r < ROWS; r++) {
    if (sim.rowFlash[r] <= 0 || sim.result !== 'play') continue;
    c.fillStyle = `rgba(255,236,20,${(BANANA_FLASH_ALPHA * sim.rowFlash[r] / BANANA_FLASH_T).toFixed(3)})`;
    for (let col = 0; col < COLS; col++) c.fillRect(GX + col * CW, GY + r * CH, CW - 1, CH - 1);
  }
  // 翡翠之城：深绿地块的矿纹 + 矿车僵尸铺下的轨道（铺过轨道的格子种不了植物）
  if (sim.jade) drawJadeGround(c, sim, { x: GX, y: GY, w: CW, h: CH }, JADE_TILES);
  // 伦敦：轨道列（第5列）画成铁轨 + 上方红绿灯
  if (sim.london) {
    const rx = GX + RAIL_COL * CW;
    c.fillStyle = '#4a4a52'; c.fillRect(rx, GY, CW - 1, ROWS * CH); // 轨道底色
    c.fillStyle = '#2a2a30';
    for (let r = 0; r < ROWS; r++) c.fillRect(rx + 4, GY + r * CH + CH / 2 - 3, CW - 9, 6); // 枕木轨道
    // 红绿灯：绿=安全，红=火车要来了/在跑
    const warn = trainWarn(sim);
    c.fillStyle = '#222'; c.fillRect(rx + CW / 2 - 8, GY - 16, 16, 14);
    c.fillStyle = warn ? '#e83a3a' : '#3ae85a';
    c.beginPath(); c.arc(rx + CW / 2, GY - 9, 4, 0, Math.PI * 2); c.fill();
    if (warn) { c.fillStyle = '#fff'; c.font = '8px sans-serif'; c.textAlign = 'center'; c.fillText(`${Math.ceil(sim.trainT)}s`, rx + CW / 2, GY - 20); }
  }
  // 房子线（最左一列内缘）
  c.fillStyle = '#5a7a4a';
  c.fillRect(GX - 6, GY, 4, ROWS * CH);
  // 毒液地块：绿色毒渍
  for (const key of sim.venomTiles) {
    const [r, col] = key.split(',').map(Number);
    c.fillStyle = 'rgba(90,160,40,.55)';
    c.fillRect(GX + col * CW + 2, GY + r * CH + 2, CW - 5, CH - 5);
    c.fillStyle = 'rgba(40,90,20,.5)';
    c.beginPath(); c.arc(GX + col * CW + CW / 2, GY + r * CH + CH / 2, 10, 0, Math.PI * 2); c.fill();
  }

  // 阳光（天上掉的 + 植物产的，点一个收一个）：小太阳+光线
  for (const s of sim.suns) {
    const x = GX + s.x * CW + CW / 2, y = GY + s.y * CH + CH / 2;
    c.strokeStyle = '#f8e04a'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      c.beginPath(); c.moveTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
      c.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); c.stroke();
    }
    c.lineWidth = 1;
    c.fillStyle = '#f0d43a';
    c.beginPath(); c.arc(x, y, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f8e88a';
    c.beginPath(); c.arc(x - 2, y - 2, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#a87a10';
    c.font = 'bold 10px sans-serif'; c.textAlign = 'center';
    c.fillText(String(s.value), x, y + 4);
  }
  // 植物
  for (const p of sim.plants) {
    const px = GX + p.col * CW + CW / 2, py = GY + p.row * CH + CH / 2 + 14;
    drawPlant(c, p, px, py);
    if ((p.freezeT ?? 0) > 0) drawJadeIce(c, px, py); // 被药水法师的翡翠药水冻住：罩一块翡翠冰块，这 1 秒不攻击
    if (p.kind === 'jexc' && (p.swing ?? 0) > 0) { // 翡翠能源开挖器刚产完：头顶冒一个「+75」往上飘、1 秒淡掉（翡翠之石直接入账不用点，不加这个看不出它产了）
      c.globalAlpha = Math.min(1, p.swing!); c.fillStyle = '#a8ffd8'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
      c.fillText(`+${JADE_EXC_VALUE}`, px, py - 46 - (1 - p.swing!) * 12); c.globalAlpha = 1;
    }
    if ((p.boostT ?? 0) > 0) { // 吃了能量豆：金圈闪闪
      c.strokeStyle = '#ffd700'; c.lineWidth = 2;
      c.strokeRect(px - CW / 2 + 2, py - CH / 2 - 12, CW - 4, CH - 2); c.lineWidth = 1;
    }
  }
  // 僵尸
  for (const z of sim.zombies) if (!z.dead && z.state !== 'gone') drawZombie(c, z, GX + z.x * CW + CW / 2, GY + z.row * CH + CH - 6);
  // 翡翠之城：旋风萝卜的旋风（沿行往右飘）+ 药水法师的药水瓶（从法师那边抛物线飞向目标植物，落地进度 t：0→1）
  for (const w of sim.whirls) drawWhirl(c, GX + w.x * CW + CW / 2, GY + w.row * CH + CH / 2, w.rot);
  for (const b of sim.potions) {
    const k = Math.min(1, b.t);
    drawPotion(c, GX + (b.x0 + (b.col - b.x0) * k) * CW + CW / 2, GY + b.row * CH + CH - 24 - Math.sin(Math.PI * k) * 60, k);
  }
  // 僵尸的子弹（伦敦手枪僵尸/老爷车）：和枪口一样高、朝左飞的铅弹，后面拖一道黄弹道
  for (const s of sim.zshots) {
    const x = GX + s.x * CW + CW / 2, y = GY + s.row * CH + CH - 26;
    c.strokeStyle = '#ffd76a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 8, y); c.lineTo(x + 2, y); c.stroke(); c.lineWidth = 1;
    c.fillStyle = '#222'; c.beginPath(); c.arc(x, y, 2.5, 0, Math.PI * 2); c.fill();
  }
  // 腐败球
  for (const b of sim.balls) {
    const x = GX + b.x * CW + CW / 2, y = GY + b.row * CH + CH / 2;
    c.fillStyle = '#3a1a4a';
    c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#8a4ac8'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1;
    c.fillStyle = '#fff'; c.font = '9px sans-serif'; c.textAlign = 'center';
    c.fillText(String(b.hp), x, y + 3);
  }
  // 伦敦火车：画在轨道列上（车头朝行进方向）
  for (const t of sim.trains) drawTrain(c, GY + t.y * CH + CH / 2, GX + RAIL_COL * CW + CW / 2, t.dir, CH);
  // 弹道
  for (const pr of sim.projs) {
    const x = GX + pr.x * CW + CW / 2, y = GY + pr.row * CH + CH / 2 - 6;
    c.fillStyle = pr.kind === 'ice' ? '#9adcf8' : pr.kind === 'venom' ? '#3a9a2a'
      : pr.kind === 'knife' ? '#e8823a' : pr.kind === 'arrow' ? '#5ad8a8' : pr.kind === 'bomb' ? '#f8f8d8'
      : pr.kind === 'fire' ? '#f8882a' : pr.kind === 'pear' ? '#c8e85a' : pr.kind === 'aqua' ? '#4ab8e8'
      : pr.kind === 'epea' ? '#8ae8ff' : pr.kind === 'roller' ? '#3a9a4a' : pr.kind === 'jade' ? '#2ad88a' : '#5ec84a';
    if (pr.kind === 'jade') { // 翡翠子弹：带一圈翡翠光晕（弹体颜色上面那串已经选好了）
      c.fillStyle = 'rgba(90,232,160,.35)'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2ad88a';
    }
    if (pr.kind === 'epea') { // 电能豆：带电弧闪电
      c.strokeStyle = '#8ae8ff'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x - 2, y - 2); c.lineTo(x + 2, y - 2); c.lineTo(x - 1, y + 8); c.stroke(); c.lineWidth = 1;
    }
    c.beginPath(); c.arc(x, y, pr.kind === 'knife' || pr.kind === 'bomb' || pr.kind === 'roller' ? 6 : 4, 0, Math.PI * 2); c.fill();
  }
  // 顶部：阳光数 + 植物卡栏 + 关卡/播报
  c.fillStyle = 'rgba(0,0,0,.55)';
  c.fillRect(0, 0, PVZ_W, CARD_H);
  c.fillStyle = '#f0d43a'; c.font = 'bold 18px sans-serif'; c.textAlign = 'left';
  c.fillText(`☀️ ${Math.floor(sim.sun)}`, 6, 30);
  if (sim.jade) { // 翡翠之城：右上角另记一笔翡翠之石（这个世界的专属货币，翡翠植物用它买）。画完把对齐方式拨回左对齐，下面几行文字都靠它
    c.fillStyle = '#5ae8a0'; c.textAlign = 'right';
    c.fillText(`💎 ${Math.floor(sim.gems)}`, PVZ_W - 8, 30);
    c.textAlign = 'left';
  }
  // 能量豆按钮：点一下再点植物放大招
  c.fillStyle = beanMode ? '#3a8a3a' : '#2a5a8a';
  c.fillRect(70, 8, 64, 28);
  c.strokeStyle = '#ffd700'; c.strokeRect(70, 8, 64, 28);
  c.fillStyle = '#fff'; c.font = '13px sans-serif';
  c.fillText(`🫛×${sim.beans}`, 78, 27);
  c.fillStyle = '#fff'; c.font = '13px sans-serif';
  c.fillText(`第 ${levelNo} 关 · 第 ${sim.wave}/${sim.level.waves.length} 波`, 6, 44);
  const { x0, step, w } = cardLayout(sim);
  sim.cards.forEach((k, i) => {
    const x = x0 + i * step, d = PLANTS[k];
    const afford = (sim.freeNext || (d.cur === 'gems' ? sim.gems : sim.sun) >= d.cost) && sim.cardCd[k] <= 0; // 翡翠植物看翡翠之石够不够
    c.fillStyle = sel === i ? '#ffe97a' : afford ? d.color : '#555';
    c.fillRect(x, CARDS_Y, w, 38);
    c.fillStyle = '#fff'; c.font = `${w < 34 ? 8 : 10}px sans-serif`; c.textAlign = 'center';
    c.fillText(d.cn.slice(0, w < 34 ? 2 : 4), x + w / 2, CARDS_Y + 13); // 卡上写卡自己的名字（太空版有自己的名字，带去别的世界也不变）
    c.fillText(sim.freeNext ? '0' : `${d.cost}`, x + w / 2, CARDS_Y + 26);
    if (sim.cardCd[k] > 0) { c.fillStyle = '#8af'; c.fillText(`${Math.ceil(sim.cardCd[k])}s`, x + w / 2, CARDS_Y + 36); }
  });
  // 助力卡：屏幕底右侧一排，点卡再点草坪格激活
  sim.pendingCards.forEach((k, i) => {
    const x = PVZ_W - 8 - (i + 1) * 66, y = PVZ_H - BOOST_H - 4;
    const d = CARDS[k];
    c.fillStyle = boostSel === i ? '#ffe97a' : d.color;
    c.fillRect(x, y, 62, BOOST_H);
    c.fillStyle = '#222'; c.font = `bold ${d.cn.length > 6 ? 8 : 10}px sans-serif`; c.textAlign = 'center'; // 名字长（今日翡翠闪耀日）就缩小一号
    c.fillText(d.cn, x + 31, y + 14);
    c.font = '8px sans-serif';
    c.fillText(d.desc.slice(0, 8), x + 31, y + 27);
  });
  // 增益计时 + 播报
  c.fillStyle = '#8af'; c.font = '10px sans-serif'; c.textAlign = 'left';
  const buffs: string[] = [];
  if (sim.sunRateT > 0) buffs.push(`产速×2 ${Math.ceil(sim.sunRateT)}s`);
  if (sim.atkRateT > 0) buffs.push(`攻速×2 ${Math.ceil(sim.atkRateT)}s`);
  if (sim.freeNext) buffs.push('下一株免费');
  if (buffs.length) c.fillText(buffs.join(' · '), 8, 108);
  c.fillStyle = '#ffe97a'; c.font = 'bold 14px sans-serif';
  const last = sim.log[sim.log.length - 1];
  if (last) c.fillText(last, 8, PVZ_H - 8);
}
