/** 水平按目标中心点判定，竖直按玩家脚到头与攻击范围是否重叠判定。 */
import { MOB_ATTACK, PLAYER, ZOMBIE } from '../../config';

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
