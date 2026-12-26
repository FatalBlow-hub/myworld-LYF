/** 花园战场。保留原有命中测试，图层按地形、角色、弹道、工具栏依次绘制。 */
import { ROWS, COLS, KNOCK_MAX_X, RAIL_COL, BANANA_FLASH_T, BANANA_FLASH_ALPHA } from './data';
import { JADE_TILES, JADE_EXC_VALUE } from './jade-data';
import type { PvzSim, SunToken } from './engine';
import { drawZombie, drawTrain } from './sprites';
import { drawJadeGround, drawWhirl, drawPotion } from './jadeSprites';
import { trainWarn } from './london';
import { guardian, rollingCactus } from './art/flora';
import { effects, drawSun, frost } from './art/effects';
import { grounds } from './art/scenery';
import { renderHud, CARDS_Y, BOOST_H, SHOVEL_X, SHOVEL_W, cardLayout } from './art/hud';
import { W as PVZ_W, H as PVZ_H, X as GX, Y as GY, CW, CH, oval, box, line, text, ink } from './art/ink';
export { PVZ_W, PVZ_H };

export function cellAt(mx: number, my: number): { row: number; col: number } | null {
  const col = Math.floor((mx - GX) / CW),
    row = Math.floor((my - GY) / CH);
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
export function beanAt(mx: number, my: number): boolean {
  return mx >= 70 && mx <= 134 && my >= 8 && my <= 36;
}

/** 铲子按钮命中测试 */
export function shovelAt(mx: number, my: number): boolean {
  return mx >= SHOVEL_X && mx <= SHOVEL_X + SHOVEL_W && my >= 8 && my <= 36;
}

export function drawPvz(
  c: CanvasRenderingContext2D,
  sim: PvzSim,
  sel: number,
  boostSel: number,
  levelNo: number,
  beanMode = false,
  shovelMode = false,
): void {
  c.save();
  const fx = effects(sim);
  grounds(c, sim);
  for (let r = 0; r < ROWS; r++) {
    if (sim.rowFlash[r] > 0 && sim.result === 'play') {
      c.globalAlpha = (BANANA_FLASH_ALPHA * sim.rowFlash[r]) / BANANA_FLASH_T;
      box(c, GX, GY + r * CH, CW * COLS, CH, 3, '#fff632');
      c.globalAlpha = 1;
    }
  }
  if (sim.jade) drawJadeGround(c, sim, { x: GX, y: GY, w: CW, h: CH }, JADE_TILES);
  for (const key of sim.venomTiles) {
    const [r, col] = key.split(',').map(Number);
    c.fillStyle = sim.alien ? '#7854d990' : '#74b739aa';
    c.fillRect(GX + col * CW + 2, GY + r * CH + 2, CW - 5, CH - 5);
    c.fillStyle = sim.alien ? '#321e77af' : '#36612b9e';
    c.beginPath();
    c.arc(GX + col * CW + CW / 2, GY + r * CH + CH / 2, 10, 0, Math.PI * 2);
    c.fill();
  }

  // 先画植物，再叠加特殊状态。
  for (const p of sim.plants) {
    const px = GX + p.col * CW + CW / 2,
      py = GY + p.row * CH + CH / 2 + 14;
    guardian(c, p, px, py, fx.clock, fx.kick(p));
    if (shovelMode) {
      c.strokeStyle = 'rgba(255,215,0,.9)';
      c.strokeRect(GX + p.col * CW + 1.5, GY + p.row * CH + 1.5, CW - 4, CH - 4);
    } // 拿着铲子：能铲的格子描一圈金边
    if ((p.freezeT ?? 0) > 0) frost(c, px, py); // 被药水法师的翡翠药水冻住：罩一块翡翠冰块，这 1 秒不攻击
    if (p.kind === 'jexc' && (p.swing ?? 0) > 0) {
      // 翡翠能源开挖器刚产完：头顶冒一个「+75」往上飘、1 秒淡掉（翡翠之石直接入账不用点，不加这个看不出它产了）
      c.globalAlpha = Math.min(1, p.swing!);
      c.fillStyle = '#a8ffd8';
      c.font = 'bold 11px sans-serif';
      c.textAlign = 'center';
      c.fillText(`+${JADE_EXC_VALUE}`, px, py - 46 - (1 - p.swing!) * 12);
      c.globalAlpha = 1;
    }
    if ((p.boostT ?? 0) > 0) {
      // 吃了能量豆：金圈闪闪
      c.strokeStyle = '#ffd700';
      c.lineWidth = 2;
      c.strokeRect(px - CW / 2 + 2, py - CH / 2 - 12, CW - 4, CH - 2);
      c.lineWidth = 1;
    }
  }
  // 重叠时让先吃子弹的僵尸和它的血条在最上方。边缘小标区分等候进场和堆在一起的目标。
  const incoming = Array<number>(ROWS).fill(0),
    stacked = Array<number>(ROWS).fill(0);
  for (let i = sim.zombies.length - 1; i >= 0; i--) {
    const z = sim.zombies[i];
    if (z.dead || z.state === 'gone') continue;
    drawZombie(c, z, GX + (z.x + 0.5) * CW, GY + (z.row + 1) * CH - 6, sim, fx.clock, fx.hit(z));
    if (z.charm || z.state === 'flee' || z.state === 'back') continue;
    if (z.x >= COLS) incoming[z.row]++;
    else if (Math.abs(z.x - KNOCK_MAX_X) <= 0.2) stacked[z.row]++;
  }
  for (const ball of sim.rollers) rollingCactus(c, ball, !!fx.clock);
  for (const w of sim.whirls) drawWhirl(c, GX + w.x * CW + CW / 2, GY + w.row * CH + CH / 2, w.rot);
  for (const b of sim.potions) {
    const k = Math.min(1, b.t);
    drawPotion(
      c,
      GX + (b.x0 + (b.col - b.x0) * k) * CW + CW / 2,
      GY + b.row * CH + CH - 24 - Math.sin(Math.PI * k) * 60,
      k,
    );
  }
  // 僵尸的子弹（伦敦手枪僵尸/老爷车）：和枪口一样高、朝左飞的铅弹，后面拖一道黄弹道
  for (const s of sim.zshots) {
    const x = GX + s.x * CW + CW / 2,
      y = GY + s.row * CH + CH - 26;
    c.strokeStyle = '#ffd76a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 8, y);
    c.lineTo(x + 2, y);
    c.stroke();
    c.lineWidth = 1;
    c.fillStyle = '#222';
    c.beginPath();
    c.arc(x, y, 2.5, 0, Math.PI * 2);
    c.fill();
  }
  // 腐败球
  for (const b of sim.balls) {
    const x = GX + b.x * CW + CW / 2,
      y = GY + b.row * CH + CH / 2;
    c.fillStyle = '#3a1a4a';
    c.beginPath();
    c.arc(x, y, 13, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8a4ac8';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 13, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 1;
    c.fillStyle = '#fff';
    c.font = '9px sans-serif';
    c.textAlign = 'center';
    c.fillText(String(b.hp), x, y + 3);
  }
  // 伦敦火车：画在轨道列上（车头朝行进方向）
  for (const t of sim.trains) drawTrain(c, GY + t.y * CH + CH / 2, GX + RAIL_COL * CW + CW / 2, t.dir, CH);
  // 弹道
  for (const pr of sim.projs) fx.projectile(c, pr);
  fx.paint(c);
  for (let r = 0; r < ROWS; r++) {
    const y = GY + r * CH + 8;
    if (incoming[r]) {
      box(c, 372, y - 6, 26, 13, 5, '#412b2d');
      text(c, '待' + incoming[r], 385, y + 0.5, 10, '#ffd887', 23);
    }
    if (stacked[r] > 1) {
      box(c, 342, y - 6, 26, 13, 5, '#153736');
      text(c, '×' + stacked[r], 355, y + 0.5, 10, '#c8f8da', 23);
    }
  }
  renderHud(c, sim, sel, boostSel, levelNo, beanMode, shovelMode);
  if (sim.london) {
    const x = GX + (RAIL_COL + 0.5) * CW,
      warn = trainWarn(sim);
    box(c, x - 15, 99, 30, 15, 4, ink);
    oval(c, x - (warn ? 7 : 0), 106, 4, 4, warn ? '#ff684a' : '#a2f766');
    if (warn) text(c, Math.ceil(sim.trainT), x + 6, 107, 9, '#fff7b8', 12);
  }
  for (const s of sim.suns) drawSun(c, GX + (s.x + 0.5) * CW, GY + (s.y + 0.5) * CH, s.value, fx.clock);
  if (sel >= 0 || beanMode || shovelMode || boostSel >= 0) line(c, GX, GY - 3, GX + COLS * CW, GY - 3, '#fff999', 1.8);
  c.restore();
}
