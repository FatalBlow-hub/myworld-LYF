/** 植物大战僵尸·翡翠之城 — 6 种翡翠植物 + 药水法师/矿车僵尸 + 旋风/药水瓶/轨道（2026-12-13 用户定）
 *
 *  翡翠之石（sim.gems）是这个世界的专属货币，买入和扣钱在 engine.plant()；开挖器只能种最左两列的深绿地块、矿车轨道格不能种植物也在那儿。
 *  散在别处顺手处理的：翡翠子弹命中冻结（combat.ts）、玉冻生菜（zombies.ts 啃咬分支）、翡翠方框（走南瓜壳那一层）、
 *  三张助力卡（cards.ts）、被药水冻住的植物这一秒不攻击（plants.ts 开头）。
 *  这里管：开挖器产翡翠之石、翡翠射手开火、旋风萝卜放旋风、药水法师施法、矿车铺轨道。 */

import { COLS, PLANTS, ZOMBIES, KNOCK_MAX_X } from './data';
import {
  JADE_EXC_EVERY, JADE_EXC_VALUE, JADE_SHOOT_EVERY, JADE_WHIRL_EVERY, JADE_WHIRL_SPEED, JADE_WHIRL_PUSH, JADE_WHIRL_DMG,
  JADE_POTION_EVERY, JADE_POTION_FREEZE, JADE_POTION_FLY,
} from './jade-data';
import type { PvzSim, Plant, Zombie } from './engine';
import { isBossKind } from './boss';

const SPIKE_KINDS = new Set(['spike', 'venomspike', 'icespike', 'espike', 'wspike']);

/** 翡翠植物每帧逻辑；返回 true = 已处理（引擎不用再走通用逻辑）。全世界通用后别的世界也可能带过去，所以按种类结算 */
export function tickJadePlants(sim: PvzSim, p: Plant, dt: number, inRow: Zombie[]): boolean {
  switch (p.kind) {
    case 'jexc': // 翡翠能源开挖器：种下 22 秒后产 75 翡翠之石，之后每 22 秒一次，直接入账不用点（2026-12-13 用户改：原来每秒 +3）
      if (p.t >= JADE_EXC_EVERY) { p.t = 0; p.swing = 1; sim.gems += JADE_EXC_VALUE; } // swing：立绘头顶冒「+75」用，1 秒淡掉
      return true;
    case 'jshooter': // 翡翠射手：本行有僵尸就每 3 秒发一颗翡翠子弹（命中冻 1 秒的结算在 combat.ts）
      if (inRow.length && p.t >= sim.atkInterval(JADE_SHOOT_EVERY)) {
        p.t = 0; p.swing = 0.3;
        sim.projs.push({ kind: 'jade', row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: 1 });
      }
      return true;
    case 'jwhirl': // 旋风萝卜：每 5 秒放一个往右飘的旋风（不管本行有没有僵尸）
      if (p.t >= JADE_WHIRL_EVERY) { p.t = 0; p.swing = 0.4; sim.whirls.push({ row: p.row, x: p.col + 0.5, rot: 0 }); }
      return true;
    case 'jnut': case 'jlett': case 'jbox': // 纯防御 / 一次性 / 套壳：没有每帧逻辑
      return true;
    default: return false;
  }
}

/** 翡翠之城每帧（排在 tickZombies 前面）：药水瓶落地 → 旋风前进和命中 → 矿车铺轨道 → 药水法师施法 */
export function tickJade(sim: PvzSim, dt: number): void {
  if (!sim.jade) return;
  tickPotions(sim, dt);
  tickWhirls(sim, dt);
  for (const z of sim.zombies) {
    if (z.dead || z.state === 'gone') continue;
    if (z.kind === 'jcart') layRail(sim, z);
    else if (z.kind === 'jpotion') tickPotionMage(sim, z, dt);
  }
}

/** 药水瓶：在空中转着圈飞 1 秒落到目标格；那株植物还在就把它在翡翠冰块里冻 1 秒（不能攻击）。
 *  飞到半路植物已经没了，这瓶就白扔 */
function tickPotions(sim: PvzSim, dt: number): void {
  for (const b of sim.potions) {
    b.t += dt / JADE_POTION_FLY;
    if (b.t < 1) continue;
    const p = sim.plantAt(b.row, b.col);
    if (!p) continue;
    if ((p.freezeT ?? 0) <= 0) sim.pushLog(`${PLANTS[p.kind].cn}被翡翠药水冻住了，1 秒不能攻击！`);
    p.freezeT = JADE_POTION_FREEZE;
  }
  sim.potions = sim.potions.filter((b) => b.t < 1);
}

/** 旋风：以普通僵尸的走路速度往右飘，碰到第一只僵尸把它往后推 1 格、造成 2 倍豌豆伤害，然后旋风消失。
 *  BOSS 站桩不吃击退（只挨伤害）；往后推最多推到草坪右缘 KNOCK_MAX_X——再往外就出了屏幕，
 *  玩家看到的是僵尸「突然没了」（2026-12-06 报过同样的隐形僵尸问题） */
function tickWhirls(sim: PvzSim, dt: number): void {
  for (const w of sim.whirls) {
    w.x += JADE_WHIRL_SPEED * dt;
    w.rot += dt;
    const hit = sim.zombies.find((z) => !z.dead && z.state !== 'gone' && z.state !== 'dig' && !z.charm
      && z.row === w.row && z.x > 0 && Math.abs(z.x - w.x) < 0.45);
    if (!hit) continue;
    if (ZOMBIES[hit.kind].flying) sim.popBalloon(hit);
    else {
      if (!isBossKind(hit.kind)) hit.x += Math.min(JADE_WHIRL_PUSH, Math.max(0, KNOCK_MAX_X - hit.x));
      sim.hurt(hit, JADE_WHIRL_DMG);
    }
    w.gone = true;
  }
  sim.whirls = sim.whirls.filter((w) => !w.gone && w.x <= COLS + 1);
}

/** 矿车每开到一个格子就在那儿留一段轨道：记下是哪只矿车铺的（站在自己铺的轨道上才 2 倍速，见 engine.onOwnRail）。
 *  铺过轨道的格子这一局都不能再种植物（engine.plant 拦）。草坪右边的刷怪区不算格子 */
function layRail(sim: PvzSim, z: Zombie): void {
  const col = Math.floor(z.x);
  if (col < 0 || col >= COLS) return;
  const key = `${z.row},${col}`;
  if (!sim.railTiles.has(key)) sim.railTiles.set(key, z);
}

/** 药水法师：手里一直存着一瓶药水。有植物正在攻击自己（potionTarget）就朝那株植物扔，扔完等 3 秒才能扔下一瓶；
 *  没有植物攻击自己就不扔、也不进入冷却（castT 只在扔出去之后才开始走），等出现了攻击它的植物马上扔 */
function tickPotionMage(sim: PvzSim, z: Zombie, dt: number): void {
  if (z.freezeT > 0 || (z.zapT ?? 0) > 0 || z.charm) return; // 冻住/麻痹/被魅惑：不施法
  if ((z.castT ?? 0) > 0) { z.castT! -= dt; return; }
  const tgt = potionTarget(sim, z);
  if (!tgt) return;
  z.castT = JADE_POTION_EVERY;
  sim.potions.push({ row: z.row, x0: z.x - 0.2, col: tgt.col, t: 0 });
}

/** 药水法师的施法目标：本行里正在攻击它的植物中离它最近的一株。
 *  射手/投手看「刚开火」——本行有一颗子弹停在自己炮口附近（每一帧都判，不会漏），而且法师就是它前面第一只僵尸（子弹冲它来）；
 *  近战/范围/地刺这类不飞子弹的，按各自的攻击距离算 */
function potionTarget(sim: PvzSim, z: Zombie): Plant | undefined {
  let best: Plant | undefined;
  for (const p of sim.plants) {
    if (p.row !== z.row || p.hp <= 0 || p.col >= z.x) continue;
    const gap = z.x - p.col;
    const justFired = sim.projs.some((pr) => pr.row === p.row && (pr.wait ?? 0) <= 0 && Math.abs(pr.x - (p.col + 0.4)) <= 0.25)
      && !sim.zombies.some((o) => o !== z && !o.dead && !o.charm && o.state !== 'gone' && o.row === p.row && o.x > p.col && o.x < z.x);
    const inReach = (p.kind === 'wapple' && gap <= 2.5) || (p.kind === 'peachsword' && gap <= 3)
      || (p.kind === 'chomper' && gap < 1.2) || (p.kind === 'gloom' && gap <= 1.5)
      || (SPIKE_KINDS.has(p.kind) && gap < 0.5);
    if ((justFired || inReach) && (!best || p.col > best.col)) best = p;
  }
  return best;
}
