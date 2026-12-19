/** 盔甲 DIY 配方 — 铁粒×10 → 铁盔甲；金粒×10 → 金盔甲；无尽方块×1 → 无尽盔甲（2026-12-19 用户设定）
 *
 *  ⚠️ 和丝线/科技/茶一样：这一段必须整段展开在 RECIPES 数组**末尾**——手册条目下标是存档键，插中间会把老档的已学记录全打乱
 *  （手册那边的条目同样排在最后一桶，见 Tutorials.ts 的 endEntries）。
 *  三条都是道具类配方（不带 bench）：背包 2×2 和普通工作台就能做，一摞 10 个放一格就够 */

import { ENDLESS_ARMOR, ENDLESS_BLOCK, GOLD_ARMOR, GOLD_NUGGET, IRON_ARMOR, IRON_NUGGET } from '../blocks/Block';
import type { Recipe } from './Recipes';

export const ARMOR_RECIPES: Recipe[] = [
  { out: IRON_ARMOR, outCount: 1, needs: [[IRON_NUGGET, 10]] },     // 铁盔甲 = 铁粒×10（「10 个铁」按铁粒算：剑、镐、桶这些铁装备用的都是铁粒）
  { out: GOLD_ARMOR, outCount: 1, needs: [[GOLD_NUGGET, 10]] },     // 金盔甲 = 金粒×10
  { out: ENDLESS_ARMOR, outCount: 1, needs: [[ENDLESS_BLOCK, 1]] }, // 无尽盔甲 = 无尽方块×1
];
