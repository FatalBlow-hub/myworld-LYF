/** 植物大战僵尸·僵尸逻辑 — 走位/啃咬/冻结中毒/矿工/跪射/魅惑（从 engine.ts 拆出）
 *
 *  BOSS 站桩行为（机甲/飞碟/僵王）在 boss.ts；地刺吸怪判定读 plant.boostT。
 *  开枪僵尸（伦敦手枪僵尸/老爷车手枪僵尸）不吃植物只会开枪，行为和僵尸子弹结算都在本文件。 */

import {
  COLS, PLANTS, ZOMBIES, ZKind, ALIEN_SPEED_MUL,
  SOUL_FREEZE, SOUL_SLOW, SOUL_SLOW_RATE, SOUL_DMG, TOXIN_POISON, KNEEL_RANGE, KNEEL_EVERY, KNEEL_DMG,
  GUNNER_KINDS, PISTOL_WALK, PISTOL_EVERY, PISTOL_DMG, PISTOL_VX,
} from './data';
import type { PvzSim, Plant, Zombie } from './engine';
import { tickBossZombie, isBossKind } from './boss';

const SPIKE_KINDS = new Set(['spike', 'venomspike', 'icespike', 'espike', 'wspike']);
const CRUSH_KINDS = new Set<ZKind>(['white', 'red', 'diamond', 'bike', 'camel']); // 砸/碾不啃的巨物

/** 跪射兵马俑的目标：同一行、在它前方 1.2~3.4 格、能被打的植物（地刺类不算） */
function kneelTarget(sim: PvzSim, z: Zombie): Plant | undefined {
  let best: Plant | undefined, bd = Infinity;
  for (const p of sim.plants) {
    if (p.row !== z.row || p.hp <= 0 || SPIKE_KINDS.has(p.kind)) continue;
    const dist = z.x - p.col;
    if (dist < KNEEL_RANGE[0] || dist > KNEEL_RANGE[1]) continue;
    if (dist < bd) { bd = dist; best = p; }
  }
  return best;
}

/** 开枪（手枪僵尸/老爷车手枪僵尸共用）：枪口冒一下火光，朝左（家门方向）飞出一发子弹 */
function fireZShot(sim: PvzSim, z: Zombie): void {
  z.flashT = 0.15;
  sim.zshots.push({ row: z.row, x: z.x - 0.45, vx: -PISTOL_VX, dmg: PISTOL_DMG });
}

/** 手枪僵尸/老爷车手枪僵尸：不吃植物。往前每走 PISTOL_WALK 格打一发；
 *  被植物挡住就停下，每 PISTOL_EVERY 秒朝它开一枪（地刺不挡路，照常开过去） */
function tickGunner(sim: PvzSim, z: Zombie, dt: number, speed: number): void {
  const col = Math.max(0, Math.min(COLS - 1, Math.floor(z.x)));
  const plant = sim.plantAt(z.row, col);
  if (plant && !SPIKE_KINDS.has(plant.kind) && Math.abs(z.x - plant.col) <= 0.6 && !plant.laddered) {
    z.state = 'shoot'; z.walked = 0;
    z.shootT = (z.shootT ?? PISTOL_EVERY) - dt;
    if (z.shootT <= 0) { z.shootT = PISTOL_EVERY; fireZShot(sim, z); }
    return;
  }
  z.state = 'walk'; z.shootT = PISTOL_EVERY; // 下回贴上植物要重新等满一轮
  z.x -= Math.abs(speed) * dt;
  z.walked = (z.walked ?? 0) + Math.abs(speed) * dt;
  if (z.walked >= PISTOL_WALK) { z.walked = 0; fireZShot(sim, z); }
}

/** 僵尸子弹：从右往左飞，打中本行挡路的植物扣血（地刺贴地、不挡子弹）；飞出家门就消失。
 *  直接打植物本体，不像啃咬那样先打南瓜/苔藓壳——伦敦没有套壳植物；哪天别的世界也用开枪僵尸，这里要补上 */
export function tickZShots(sim: PvzSim, dt: number): void {
  for (const s of sim.zshots) {
    const prev = s.x; s.x += s.vx * dt;
    // 这一帧扫过的路段里最先碰到的那株（列号最大的）
    const hit = sim.plants
      .filter((p) => p.row === s.row && p.hp > 0 && !SPIKE_KINDS.has(p.kind) && prev >= p.col - 0.3 && s.x <= p.col + 0.3)
      .sort((a, b) => b.col - a.col)[0];
    if (hit) {
      hit.hp -= s.dmg;
      if (hit.hp <= 0) sim.pushLog(`僵尸的子弹打烂了${PLANTS[hit.kind].cn}！`);
      s.dmg = -1;
    } else if (s.x < -0.5) s.dmg = -1;
  }
  sim.zshots = sim.zshots.filter((s) => s.dmg >= 0);
}

export function tickZombies(sim: PvzSim, dt: number): void {
  for (const z of sim.zombies) {
    if (z.dead) continue;
    const def = ZOMBIES[z.kind];
    if (z.slowT > 0) z.slowT -= dt;
    if ((z.soulSlowT ?? 0) > 0) z.soulSlowT! -= dt;
    if ((z.zapT ?? 0) > 0) z.zapT! -= dt;
    if ((z.flashT ?? 0) > 0) z.flashT! -= dt; // 枪口火光倒计时
    if (z.poisonT > 0) { z.poisonT -= dt; sim.hurt(z, 0.5 * dt); }
    if (z.freezeT > 0 || (z.zapT ?? 0) > 0) { if (z.freezeT > 0) z.freezeT -= dt; continue; } // 冻住/麻痹：不走不吃
    const speed = def.speed * (sim.alien && (z.kind === 'red' || z.kind === 'bike') ? ALIEN_SPEED_MUL : 1) * (z.slowT > 0 ? 0.5 : 1) * ((z.soulSlowT ?? 0) > 0 ? SOUL_SLOW_RATE : 1) * (z.charm ? -1 : 1);
    // 魅惑僵尸：往右走打别的僵尸
    if (z.charm) {
      z.x += Math.abs(def.speed) * dt;
      const foe = sim.zombies.find((o) => !o.dead && o !== z && o.row === z.row && Math.abs(o.x - z.x) < 0.6 && !o.charm);
      if (foe) sim.hurt(foe, 4 * dt);
      if (z.x > COLS + 0.5) z.dead = true; // 魅惑队友走出草坪=退场算死亡
      continue;
    }
    if (z.state === 'gone') { z.dead = true; continue; }
    // 地刺大招：进了 5×5 范围的僵尸被吸向地刺格子（吸的时候不能走不能吃）
    const pullSpike = sim.plants.find((q) => (q.boostT ?? 0) > 0 && SPIKE_KINDS.has(q.kind)
      && Math.abs(z.row - q.row) <= 2 && Math.abs(z.x - q.col) <= 2.2 && Math.abs(z.x - q.col) > 0.3);
    if (z.pullX == null && pullSpike && !ZOMBIES[z.kind].flying) { z.pullX = pullSpike.col; z.pullRow = pullSpike.row; }
    if (z.pullX != null && !ZOMBIES[z.kind].flying) {
      z.x += Math.sign(z.pullX - z.x) * Math.abs(def.speed) * dt;
      if (Math.abs(z.x - z.pullX) < 0.3) { z.row = z.pullRow ?? z.row; z.pullX = undefined; z.pullRow = undefined; }
      continue;
    }
    // 矿工：挖到最左列冒头往回走（吃后排）
    if (z.state === 'dig') {
      z.x -= 0.45 * dt;
      if (z.x <= 0.5) { z.state = 'back'; }
      continue;
    }
    // BOSS 站桩：机甲/飞碟/僵王/西安跪射BOSS（不吃不走，行为在 boss.ts）
    if (isBossKind(z.kind)) { tickBossZombie(sim, z, dt); continue; }
    if (z.state === 'flee') { z.x += Math.abs(def.speed) * dt; if (z.x > COLS + 0.5) z.state = 'gone'; continue; }
    // 跪射兵马俑：前方 3 格内有植物就停下跪射，不走近身
    if (z.kind === 'kneel') {
      const tgt = kneelTarget(sim, z);
      if (tgt) {
        z.state = 'kneel';
        z.shootT = (z.shootT ?? KNEEL_EVERY) - dt;
        if (z.shootT <= 0) {
          z.shootT = KNEEL_EVERY;
          if (tgt.hp > 0) { tgt.hp -= KNEEL_DMG; if (tgt.hp <= 0) sim.pushLog('跪射兵马俑的箭射爆了一株植物！'); }
        }
        continue;
      }
      z.state = 'walk';
    }
    // 手枪僵尸/老爷车手枪僵尸：不吃植物只会开枪（往前走 3 格一发；贴着植物每 2 秒一发）
    if (GUNNER_KINDS.includes(z.kind)) { tickGunner(sim, z, dt, speed); continue; }
    // 挡路判定：僵尸要走到贴近植物才停下（往左走查脚下格、矿工回头查前面一格），挡住就不走了
    const aheadCol = z.state === 'back' ? Math.ceil(z.x) : Math.floor(z.x);
    const plant = sim.plantAt(z.row, Math.max(0, Math.min(COLS - 1, aheadCol)));
    const isSpike = plant && SPIKE_KINDS.has(plant.kind);
    const blocking = !!plant && !isSpike && Math.abs(z.x - plant.col) <= 0.6 && !plant.laddered && !ZOMBIES[z.kind].flying;
    // 木梯僵尸：碰到坚果/竹盾/铁坚果/坚俑/南瓜壳 → 架梯子翻过去不啃，梯子一次性用完就没了
    if (blocking && z.kind === 'ladder' && !z.usedLadder && (plant!.kind === 'nut' || plant!.kind === 'bamboo' || plant!.kind === 'tnut' || plant!.kind === 'xnut' || (plant!.pumpkin ?? 0) > 0 || (plant!.moss ?? 0) > 0 || (plant!.soul ?? 0) > 0)) {
      plant!.laddered = true;
      z.usedLadder = true;
      sim.pushLog('木梯僵尸架上梯子了，僵尸都能翻过去！');
    } else if (blocking) {
      // 巨人/冰车/骆驼：不啃，直接砸/碾
      const eatRate = (plant!.soul ?? 0) > 0 ? SOUL_SLOW_RATE : 1; // 蓝魂方框：啃它也变慢
      z.eatT += dt * eatRate;
      if (CRUSH_KINDS.has(z.kind)) {
        if (z.eatT >= 1.5) { z.eatT = 0; plant!.hp = 0; sim.pushLog(`${def.cn}砸扁了${PLANTS[plant!.kind].cn}！`); }
      } else {
        // 普通啃咬：先啃各种壳（蓝魂→苔藓→南瓜），壳破才啃本体
        if ((plant!.soul ?? 0) > 0) {
          plant!.soul! -= def.eatDps * dt * eatRate;
          z.soulSlowT = 2; if (plant!.soul! <= 0) sim.pushLog('蓝魂方框被啃破了！');
        } else if ((plant!.moss ?? 0) > 0) {
          plant!.moss! -= def.eatDps * dt;
          z.poisonT = Math.max(z.poisonT, 1); if (plant!.moss! <= 0) sim.pushLog('苔藓方框被啃破了！');
        } else if (plant!.pumpkin != null && plant!.pumpkin > 0) { plant!.pumpkin -= def.eatDps * dt; if (plant!.pumpkin <= 0) sim.pushLog('南瓜方框被啃破了！'); }
        else if (plant!.kind === 'hypno') {
          // 粉伞伞：咬一口就被魅惑，回头替植物打（巨人免疫）
          plant!.hp = 0; z.charm = true; sim.pushLog(`${def.cn}被魅惑了！`);
        } else if (plant!.kind === 'toxin') {
          // 毒素菇：吃掉它的僵尸中毒 15 秒
          plant!.hp = 0; z.poisonT = TOXIN_POISON; sim.pushLog(`${def.cn}吃了毒素菇，中毒了！`);
        } else if (plant!.kind === 'soulweed') {
          // 蓝魂草：吃完冻结 5 秒 + 解冻后减速 10 秒 + 固定扣半格
          plant!.hp = 0; z.freezeT = SOUL_FREEZE; z.slowT = SOUL_FREEZE + SOUL_SLOW; sim.hurt(z, SOUL_DMG);
          sim.pushLog(`${def.cn}被蓝魂草冻住了！`);
        } else {
          plant!.hp -= def.eatDps * dt;
        }
      }
      continue;
    }
    // 没被挡住才走
    if (z.state === 'back') { z.x += Math.abs(def.speed) * dt; if (z.x > COLS + 0.5) z.state = 'gone'; }
    else z.x -= Math.abs(speed) * dt;
    // 雪傀儡：走到中场掉头跑
    if (z.kind === 'yeti' && z.x < COLS - 3 && z.state === 'walk') z.state = 'flee';
    z.eatT = 0;
  }
  // 输了判定在 update 顶部
}
