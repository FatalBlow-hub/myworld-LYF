/** 玩家和怪物各自的近战范围判定，以及双方共用的近战遮挡判定。 */
import { MELEE_OCCLUSION, MOB_ATTACK, PLAYER, ZOMBIE } from '../../config';
import { raycastBlock } from '../../interact/BlockPicker';
import type { World } from '../../world/World';

/** 近战遮挡的射线（玩家和怪物共用）：从 (ox,oy,oz) 朝 (dx,dy,dz) 走 maxDist（按这个向量的长度算，1 = 正好走到终点），
 *  这一路上有没有实心方块。只认实心方块——开着的门、牌子、火把、花草点得到但不是实心，不挡近战（2026-12-26 用户定） */
export function meleeRayBlocked(
  world: World, ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number, maxDist: number,
): boolean {
  return raycastBlock(world, ox, oy, oz, dx, dy, dz, maxDist, true) !== null;
}

/** 怪身上只要有一个采样点能从 (ox,oy,oz) 连一条不穿实心方块的线，就算近战够得着。
 *  采样点 = 脚、腰、头三层（MELEE_OCCLUSION.HEIGHTS）× 中间和左右两侧（左右沿和视线垂直的方向偏）。
 *  怪物出手前查它（Zombie.melee）；玩家那一刀用的是同一种射线沿着准星查（Game 里的 meleeRayBlocked），
 *  所以「玩家眼睛能看到它哪一点」= 「它能从那儿挠到玩家」 */
export function meleeVisible(
  world: World, ox: number, oy: number, oz: number,
  tx: number, ty: number, tz: number, w: number, h: number,
): boolean {
  const ax = ox - tx, az = oz - tz;
  const len = Math.hypot(ax, az) || 1;
  const side = (w / 2) * MELEE_OCCLUSION.SIDE;
  const sx = (-az / len) * side, sz = (ax / len) * side;
  for (const frac of MELEE_OCCLUSION.HEIGHTS) {
    for (const k of [-1, 0, 1]) {
      const clear = !meleeRayBlocked(world, ox, oy, oz, tx + sx * k - ox, ty + h * frac - oy, tz + sz * k - oz, 1);
      if (clear) return true;
    }
  }
  return false;
}

/** 玩家向上、向下打都按脚下所在层比较，避免落地时残留的小数让三格高台偶尔能打到。 */
export function inPlayerMeleeHeight(playerY: number, targetY: number): boolean {
  return Math.abs(Math.floor(playerY) - Math.floor(targetY)) < PLAYER.MELEE_HEIGHT;
}

/** 只有僵尸近战传入朝向。苦力怕、河豚、老鼠和幽灵鬼保持原来的方形判定。 */
export function inMobAttackRange(
  mx: number, my: number, mz: number,
  tx: number, ty: number, tz: number,
  zombieYaw?: number,
): boolean {
  if (ty >= my + MOB_ATTACK.HEIGHT || ty + PLAYER.HEIGHT <= my) return false;
  const dx = tx - mx, dz = tz - mz;
  if (zombieYaw === undefined) {
    return Math.abs(dx) < MOB_ATTACK.WIDTH / 2 && Math.abs(dz) < MOB_ATTACK.DEPTH / 2;
  }
  // 将目标位移投影到模型的左右轴与前后轴，斜着站时宽度也不变。
  const sin = Math.sin(zombieYaw), cos = Math.cos(zombieYaw);
  const side = dx * cos - dz * sin;
  const depth = dx * sin + dz * cos;
  return Math.abs(side) < MOB_ATTACK.WIDTH / 2 && Math.abs(depth) <= ZOMBIE.ATTACK_REACH;
}
