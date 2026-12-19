/** 盔甲 — 装备栏的盔甲格（用户 2026-12-19 定）：僵尸、苦力怕、河豚这些怪物打玩家时，先打在盔甲上。
 *
 *  盔甲的血量记在物品的 durability 上（满血见 ARMOR_HP）：怪物每打一下先从盔甲上扣，扣到 0 盔甲碎掉（从装备栏消失），
 *  这一击多出来的那一点才落到玩家身上；无尽盔甲血量无限，永远打不碎。
 *  摔落、岩浆、火烧、溺水、中毒这些不走这里（用户说的是「僵尸之类的怪物攻击」）。
 *  盔甲的血不会自己回满，也拆不开修；创造模式、春卷那种免伤期间怪物打不进来，也不扣盔甲的血（见 Health.damage）。 */

import { ARMOR } from '../../config';
import { ARMOR_HP, BLOCKS } from '../../world/blocks/Block';
import type { Inventory } from '../../player/Inventory';

export class ArmorSystem {
  /** inventory 晚绑定（Game 构造时背包还没建，每次进岛都会换一个新的）；onEvent = 往 HUD 上喊一句话 */
  constructor(private inventory: () => Inventory | null, private onEvent: (text: string, seconds: number) => void) {}

  /** 怪物打过来 damage 点：先从盔甲上扣，返回还要落到玩家身上的点数（0 = 盔甲全挡了） */
  absorb(damage: number): number {
    const inv = this.inventory();
    const s = inv?.bodyArmor;
    if (!s || damage <= 0) return damage;
    const name = BLOCKS[s.id].cn;
    // 在箱子里 / 地上存过一轮的盔甲可能没带耐久：按满血算
    const hp = s.durability ?? ARMOR_HP[s.id];
    if (!Number.isFinite(hp)) {
      this.onEvent(`${name}挡住了！`, 0.8);
      return 0;
    }
    const left = hp - damage;
    if (left > 0) {
      s.durability = left;
      this.onEvent(`${name}挡住了（还剩 ${left}）`, 0.8);
      return 0;
    }
    inv!.armor[ARMOR.SLOT] = null; // 血扣光了：盔甲碎掉
    this.onEvent(`${name}碎了！`, 2);
    return -left;
  }
}
