/** 科技 DIY 配方 — 芯片/电脑/无尽之剑（2026-11-01 设定批次·二）
 *
 *  ⚠️ 这一段必须整段展开在 RECIPES 数组**末尾**：手册条目下标是存档键，插中间会把老档的已学记录全打乱。 */

import {
  CHIP, COMPUTER, ENDLESS_BLOCK, ENDLESS_PICKAXE, HYDROGEN, ICE, ICE_CREAM_MACHINE,
  IRON_INGOT, IRON_NUGGET, STAR_SHARD, STICK, SWORD_ENDLESS,
} from '../blocks/Block';
import type { Recipe } from './Recipes';

export const TECH_RECIPES: Recipe[] = [
  { out: CHIP, outCount: 1, needs: [[STAR_SHARD, 1], [IRON_NUGGET, 2]] },           // 芯片 = 星星碎片×1 + 铁粒×2（2026-11-02 从狼星碎片改的）
  { out: COMPUTER, outCount: 1, needs: [[CHIP, 1], [IRON_NUGGET, 10]] },            // 电脑 = 芯片×1 + 铁粒×10
  { out: SWORD_ENDLESS, outCount: 1, needs: [[ENDLESS_BLOCK, 2], [STICK, 1]] },     // 无尽之剑 = 无尽方块×2 + 木棍×1
  // 无尽之镐（2026-12-18）：3 无尽方块 + 2 木棍，按金稿 T 字形摆（上排三个无尽方块、中间列下面两个木棍）
  {
    out: ENDLESS_PICKAXE, outCount: 1, needs: [[ENDLESS_BLOCK, 3], [STICK, 2]],
    pattern: [ENDLESS_BLOCK, ENDLESS_BLOCK, ENDLESS_BLOCK, null, STICK, null, null, STICK, null],
  },
  // 冰淇淋机（2026-12-18）：芯片×1 + 铁锭×5 + 冰×1 + 氢气瓶×1
  { out: ICE_CREAM_MACHINE, outCount: 1, needs: [[CHIP, 1], [IRON_INGOT, 5], [ICE, 1], [HYDROGEN, 1]] },
];
