/** 怪物的攻击范围 — 主世界里所有会打玩家的怪物共用一个盒子（用户 2026-12-19 定）
 *
 *  盒子：以怪物自己为中心，横向 MOB_ATTACK.WIDTH × MOB_ATTACK.DEPTH（宽 × 长），
 *  竖着从怪物自己的脚底往上 MOB_ATTACK.HEIGHT 这么高。
 *  目标（玩家）：横向看他的中心点在不在盒子里；竖着看他整个人（脚到头）和这 3 格有没有交叠。
 *  僵尸一族（Zombie.update）、苦力怕（点燃 + 炸到人）、河豚（扎人）都走这里，要改大小只动 config。 */

import { MOB_ATTACK, PLAYER } from '../../config';

/** (mx,my,mz) = 怪物自己的位置（my 是脚底）；(tx,ty,tz) = 玩家的位置（ty 是脚底）。返回玩家在不在攻击范围里 */
export function inMobAttackRange(mx: number, my: number, mz: number, tx: number, ty: number, tz: number): boolean {
  return Math.abs(tx - mx) < MOB_ATTACK.WIDTH / 2
    && Math.abs(tz - mz) < MOB_ATTACK.DEPTH / 2
    && ty < my + MOB_ATTACK.HEIGHT   // 玩家的脚还在盒子顶下面
    && ty + PLAYER.HEIGHT > my;      // 玩家的头还在盒子底上面（脚底以下的够不着：隔着地板挠不到下面的人）
}
