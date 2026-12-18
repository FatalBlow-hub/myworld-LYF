/** 植物大战僵尸·伦敦世界 — 8 种伦敦植物 + 轨道火车 + 水潭规则
 *
 *  场地规则：每局固定 4 个水潭（只能吸水海绵填平）；左起第 5 列是轨道可种植物，
 *  每 32 秒一列火车纵向穿行，碾碎轨道上的植物、撞死轨道列里的僵尸；轨道上方有红绿灯。 */

import {
  COLS, ROWS, plantCn, ZOMBIES, SUNFLOWER_EVERY, SUN_VALUE, BEAN_T,
  RAIL_COL, TRAIN_EVERY, TRAIN_WARN, TRAIN_SPEED, LPEA_DMG, CACTUS_DMG, CACTUS_EVERY, CACTUS_VX,
  ESPIKE_DPS_MUL, HYDRO_DMG, VEHICLES,
} from './data';
import type { PvzSim, Plant, Zombie } from './engine';

const LONDON_KINDS = new Set(['lsun', 'lpea', 'tnut', 'cactus', 'sponge', 'epopper', 'espike', 'hydropea']);

/** 伦敦植物每帧逻辑；返回 true = 已处理（引擎不用再走通用逻辑） */
export function tickLondon(sim: PvzSim, p: Plant, dt: number, inRow: Zombie[]): boolean {
  if (!LONDON_KINDS.has(p.kind)) return false;
  const boosted = (p.boostT ?? 0) > 0;
  const beanInt = boosted ? (BEAN_T[p.kind]?.int ?? 0.5) : 0;
  const sunMul = sim.sunRateT > 0 ? 2 : 1;
  switch (p.kind) {
    case 'lsun': // 向日葵：和普通向日葵完全一样
      if (p.t >= (boosted ? beanInt : SUNFLOWER_EVERY / sunMul / sim.sunEarMul(p))) { p.t = 0; sim.sunNear(p, SUN_VALUE); }
      return true;
    case 'lpea': // 铁豆射手：子弹伤害为豌豆 2.5 倍
      if (inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(1.4))) {
        p.t = 0;
        sim.projs.push({ kind: 'pea', row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: LPEA_DMG });
      }
      return true;
    case 'tnut': // 铁质坚果：纯防御（大招在 cards.ts 变金甲）
      return true;
    case 'cactus': // 仙人掌刺滚球：每 10 秒从左往右发射，速度快、1.5 倍伤、命中停 0.2 秒、不推僵尸
      if (inRow.length && p.t >= CACTUS_EVERY) {
        p.t = 0;
        sim.projs.push({ kind: 'roller', row: p.row, x: p.col + 0.4, vx: CACTUS_VX, tx: COLS + 1, dmg: CACTUS_DMG, hits: new Set() });
      }
      return true;
    case 'sponge': // 吸水海绵：种下就消失（填平水潭在 plant() 里做）
      return true;
    case 'epopper': // 电能豆射手：电豌豆命中麻痹 0.5 秒，1/3 概率往后击退 0.5 格（命中结算在 combat.ts）
      if (inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(1.4))) {
        p.t = 0;
        sim.projs.push({ kind: 'epea', row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: 1 });
      }
      return true;
    case 'espike': { // 电地刺：伤害为普通地刺 3 倍，车（自行车/老爷车）/骆驼照样爆胎
      for (const z of sim.zombies) {
        if (z.dead || z.row !== p.row || Math.abs(z.x - p.col) >= 0.5) continue;
        if (VEHICLES.includes(z.kind)) { sim.hurt(z, 999); p.hp = 0; sim.pushLog('电地刺放了高压电，扎爆了车轮！'); }
        else if (!ZOMBIES[z.kind].flying) sim.hurt(z, 2 * dt * ESPIKE_DPS_MUL);
        if (ZOMBIES[z.kind].flying) sim.popBalloon(z);
      }
      return true;
    }
    case 'hydropea': // 水豆射手：1.5 倍伤，子弹可以穿透僵尸
      if (inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(1.4))) {
        p.t = 0;
        sim.projs.push({ kind: 'aqua', row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: HYDRO_DMG, hits: new Set(), pierce: true });
      }
      return true;
    default: return false;
  }
}

/** 伦敦火车：每 32 秒一列沿轨道列（第5列）纵向穿行，碾植物撞僵尸 */
export function tickTrains(sim: PvzSim, dt: number): void {
  if (!sim.london) return;
  sim.trainT -= dt;
  if (sim.trainT <= 0 && !sim.trains.length) {
    sim.trains.push({ y: sim.trainDir === 1 ? -1.2 : ROWS + 0.2, dir: sim.trainDir });
    sim.trainDir = sim.trainDir === 1 ? -1 : 1; // 下次换方向
    sim.trainT = TRAIN_EVERY;
    sim.pushLog('火车进站了，快离开轨道！');
  }
  for (const t of sim.trains) {
    const prevY = t.y;
    t.y += t.dir * TRAIN_SPEED * dt;
    // 火车身长约 1.4 格：覆盖到的每一行都碾一遍
    const r0 = Math.max(0, Math.floor(Math.min(prevY, t.y) - 0.4));
    const r1 = Math.min(ROWS - 1, Math.floor(Math.max(prevY, t.y) + 0.4));
    for (let r = r0; r <= r1; r++) {
      const p = sim.plantAt(r, RAIL_COL);
      if (p && p.hp > 0) { p.hp = 0; sim.pushLog(`火车碾碎了${plantCn(p.kind, p.space)}！`); }
      for (const z of sim.zombies) {
        if (z.dead || z.row !== r || ZOMBIES[z.kind].flying) continue;
        if (Math.abs(z.x - (RAIL_COL + 0.5)) < 0.9) sim.hurt(z, 999); // 撞死
      }
    }
  }
  sim.trains = sim.trains.filter((t) => t.y > -2 && t.y < ROWS + 2);
}

/** 红绿灯状态：有火车在跑、或 TRAIN_WARN 秒内要来 = 红灯
 *  （trainT 是「距下一列车」的倒计时。2026-12-05 修：原来写成 > TRAIN_EVERY - 3，红灯亮在刚发车的那 3 秒，
 *   车真来之前一直是绿灯，等于从不预警） */
export function trainWarn(sim: PvzSim): boolean {
  return sim.trains.length > 0 || (sim.london && sim.trainT <= TRAIN_WARN);
}
