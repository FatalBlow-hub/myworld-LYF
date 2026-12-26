/** 植物大战僵尸·僵尸逻辑 — 走位/啃咬/冻结中毒/矿工/跪射/魅惑（从 engine.ts 拆出）
 *
 *  BOSS 站桩行为（机甲/飞碟/僵王）在 boss.ts；地刺吸怪判定读 plant.boostT。
 *  开枪僵尸（伦敦手枪僵尸/老爷车手枪僵尸）不吃植物只会开枪，行为和僵尸子弹结算都在本文件。 */

import {
  COLS, plantCn, ZOMBIES, ZKind, ALIEN_SPEED_MUL,
  SOUL_FREEZE, SOUL_SLOW, SOUL_SLOW_RATE, SOUL_DMG, TOXIN_POISON, KNEEL_RANGE, KNEEL_EVERY, KNEEL_DMG, KNOCK_MAX_X,
  GUNNER_KINDS, PISTOL_WALK, PISTOL_EVERY, PISTOL_DMG, PISTOL_VX, LADDER_KINDS, LETTUCE_FREEZE, GOLD_FREEZE, GOLD_DMG,
} from './data';
import { JADE_CART_MUL, JADE_LETT_FREEZE } from './jade-data';
import type { PvzSim, Plant, Zombie } from './engine';
import { tickDamageWindow, tickBossZombie, isBossKind } from './boss';

const SPIKE_KINDS = new Set(['spike', 'venomspike', 'icespike', 'espike', 'wspike']);
/** 不挡路的植物：地刺那一类 + 太空西瓜黑洞（黑漩涡没有实体：僵尸直接走过去，子弹和箭也不打它） */
const passable = (p: Plant): boolean => SPIKE_KINDS.has(p.kind) || (p.blackhole ?? 0) > 0;
const CRUSH_KINDS = new Set<ZKind>(['white', 'red', 'diamond', 'bike', 'camel', 'jwhite', 'jred', 'jcart']); // 砸/碾不啃的巨物（含翡翠之城的巨人、矿车）

/** 跪射兵马俑的目标：同一行、在它前方 1.2~3.4 格、能被打的植物（地刺类不算） */
function kneelTarget(sim: PvzSim, z: Zombie): Plant | undefined {
  let best: Plant | undefined, bd = Infinity;
  for (const p of sim.plants) {
    if (p.row !== z.row || p.hp <= 0 || passable(p)) continue;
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
  if (z.x <= KNOCK_MAX_X && plant && !passable(plant) && Math.abs(z.x - plant.col) <= 0.6 && !plant.laddered) {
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
      .filter((p) => p.row === s.row && p.hp > 0 && !passable(p) && prev >= p.col - 0.3 && s.x <= p.col + 0.3)
      .sort((a, b) => b.col - a.col)[0];
    if (hit) {
      hit.hp -= s.dmg;
      if (hit.hp <= 0) sim.pushLog(`僵尸的子弹打烂了${plantCn(hit.kind, hit.space)}！`);
      s.dmg = -1;
    } else if (s.x < -0.5) s.dmg = -1;
  }
  sim.zshots = sim.zshots.filter((s) => s.dmg >= 0);
}

export function tickZombies(sim: PvzSim, dt: number): void {
  for (const z of sim.zombies) {
    if (z.dead) continue;
    if (z.state === 'gone') { z.dead = true; continue; }
    tickDamageWindow(z, dt);
    const def = ZOMBIES[z.kind];
    if (z.slowT > 0) z.slowT -= dt;
    if ((z.soulSlowT ?? 0) > 0) z.soulSlowT! -= dt;
    if ((z.zapT ?? 0) > 0) z.zapT! -= dt;
    if ((z.flashT ?? 0) > 0) z.flashT! -= dt; // 枪口火光倒计时
    if (z.poisonT > 0) { z.poisonT -= dt; sim.hurt(z, 0.5 * dt); }
    if (z.freezeT > 0 || (z.zapT ?? 0) > 0) { if (z.freezeT > 0) z.freezeT -= dt; continue; } // 冻住/麻痹：不走不吃
    // 翡翠之城的矿车僵尸：站在自己铺的轨道上速度 ×2（轨道在 jade.ts 里铺，engine.onOwnRail 判是不是自己的）
    const speed = def.speed * (sim.alien && (z.kind === 'red' || z.kind === 'bike') ? ALIEN_SPEED_MUL : 1) * (z.kind === 'jcart' && sim.onOwnRail(z) ? JADE_CART_MUL : 1) * (z.slowT > 0 ? 0.5 : 1) * ((z.soulSlowT ?? 0) > 0 ? SOUL_SLOW_RATE : 1) * (z.charm ? -1 : 1);
    // 魅惑僵尸：往右走打别的僵尸
    if (z.charm) {
      z.x += Math.abs(def.speed) * dt;
      const foe = sim.zombies.find((o) => !o.dead && o !== z && o.row === z.row && Math.abs(o.x - z.x) < 0.6 && !o.charm);
      if (foe) sim.hurt(foe, 4 * dt);
      if (z.x > COLS + 0.5) z.dead = true; // 魅惑队友走出草坪=退场算死亡
      continue;
    }
    // 地刺大招：进了 5×5 范围的僵尸被吸向地刺格子（吸的时候不能走不能吃）
    const pullSpike = sim.plants.find((q) => (q.boostT ?? 0) > 0 && SPIKE_KINDS.has(q.kind)
      && Math.abs(z.row - q.row) <= 2 && Math.abs(z.x - q.col) <= 2.2 && Math.abs(z.x - q.col) > 0.3);
    if (z.pullX == null && pullSpike && !isBossKind(z.kind) && !ZOMBIES[z.kind].flying) { z.pullX = pullSpike.col; z.pullRow = pullSpike.row; }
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
    if (z.state === 'flee') { z.x += Math.abs(def.speed) * dt; if (z.x > COLS + 0.5) { z.state = 'gone'; z.dead = true; } continue; }
    // 跪射兵马俑：前方 3 格内有植物就停下跪射，不走近身。
    // 必须先走上草坪才会停（KNOCK_MAX_X）：草坪右边是刷怪区，停在那儿就是「看不见、子弹飞不到、还在射植物」的隐形僵尸，
    // 这关就打不完了（2026-12-06 用户报障；被电能豆击退出草坪的也要重新走进来）
    if (z.kind === 'kneel') {
      const tgt = z.x <= KNOCK_MAX_X ? kneelTarget(sim, z) : undefined;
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
    const isSpike = plant && passable(plant);
    const blocking = z.x <= KNOCK_MAX_X && !!plant && !isSpike && Math.abs(z.x - plant.col) <= 0.6 && !plant.laddered && !ZOMBIES[z.kind].flying;
    // 木梯僵尸/铁梯僵尸（伦敦）：碰到挡路的植物就架梯子翻过去不啃——对所有植物都管用（2026-12-06 用户定；
    // 原来只限坚果/竹盾/铁坚果/坚俑和三种壳）。梯子一次性，用完再碰别的植物只能硬啃；
    // 地刺类不挡路，僵尸本来就走过去，轮不到架梯子
    if (blocking && LADDER_KINDS.includes(z.kind) && !z.usedLadder) {
      plant!.laddered = true;
      plant!.ironLadder = z.kind === 'ironladder'; // 铁梯僵尸架的是铁梯（画成铁灰色）
      z.usedLadder = true;
      sim.pushLog(`${def.cn}架上梯子了，僵尸都能翻过去！`);
    } else if (blocking) {
      // 巨人/冰车/骆驼：不啃，直接砸/碾
      const eatRate = (plant!.soul ?? 0) > 0 ? SOUL_SLOW_RATE : 1; // 蓝魂方框：啃它也变慢
      z.eatT += dt * eatRate;
      if (CRUSH_KINDS.has(z.kind)) {
        if (z.eatT >= 1.5) { z.eatT = 0; plant!.hp = 0; sim.pushLog(`${def.cn}砸扁了${plantCn(plant!.kind, plant!.space)}！`); }
      } else {
        // 普通啃咬：先啃各种壳（蓝魂→苔藓→南瓜），壳破才啃本体
        if ((plant!.soul ?? 0) > 0) {
          plant!.soul! -= def.eatDps * dt * eatRate;
          z.soulSlowT = 2; if (plant!.soul! <= 0) sim.pushLog('蓝魂方框被啃破了！');
        } else if ((plant!.moss ?? 0) > 0) {
          plant!.moss! -= def.eatDps * dt;
          z.poisonT = Math.max(z.poisonT, 1); if (plant!.moss! <= 0) sim.pushLog('苔藓方框被啃破了！');
        } else if (plant!.pumpkin != null && plant!.pumpkin > 0) { plant!.pumpkin -= def.eatDps * dt; if (plant!.pumpkin <= 0) sim.pushLog(plant!.jbox ? '翡翠方框被啃破了！' : '南瓜方框被啃破了！'); }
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
        } else if (plant!.kind === 'icelett' || plant!.kind === 'goldlett' || plant!.kind === 'jlett') {
          // 西安生菜（2026-12-06 用户定）：种在地上等僵尸，谁先碰到谁被冻住，生菜用完消失——
          // 冰冻生菜冻 10 秒；金冻生菜金冻 20 秒并扣 4 血。巨人/车是砸不是啃，走不到这一步。
          // 翡翠之城的玉冻生菜（2026-12-13）同一套：碰到的僵尸被翡翠冰块冻 20 秒，不扣血
          plant!.hp = 0;
          if (plant!.kind === 'goldlett') { z.freezeT = GOLD_FREEZE; z.gold = true; sim.hurt(z, GOLD_DMG); sim.pushLog(`${def.cn}碰到了金冻生菜，被金冻了！`); }
          else if (plant!.kind === 'jlett') { sim.emeraldFreeze(z, JADE_LETT_FREEZE); sim.pushLog(`${def.cn}碰到了玉冻生菜，被翡翠冰块冻住了！`); }
          else { z.freezeT = LETTUCE_FREEZE; sim.pushLog(`${def.cn}碰到了冰冻生菜，被冻住了！`); }
        } else {
          plant!.hp -= def.eatDps * dt;
        }
      }
      continue;
    }
    // 没被挡住才走。木镐僵尸回头走出屏幕＝死亡（2026-12-06 用户定）：按被打死结算——算击杀，
    // 它要是本局标金星的「最强僵尸」，能量豆照掉（以前是悄悄退场，这一局的豆就拿不到了）
    if (z.state === 'back') { z.x += Math.abs(def.speed) * dt; if (z.x > COLS + 0.5) sim.hurt(z, z.hp); }
    else z.x -= Math.abs(speed) * dt;
    // 雪傀儡：走到中场掉头跑
    if (z.kind === 'yeti' && z.x < COLS - 3 && z.state === 'walk') z.state = 'flee';
    z.eatT = 0;
  }
  // 输了判定在 update 顶部
}
