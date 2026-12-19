/** 茶 DIY 配方 — 5 个茶叶压成干茶草方块；玻璃瓶 + 茶叶泡一瓶茶（2026-12-13 用户设定）
 *
 *  ⚠️ 和丝线/科技一样：这一段必须整段展开在 RECIPES 数组**末尾**——手册条目下标是存档键，插中间会把老档的已学记录全打乱。
 *  两条都是道具类配方（不带 bench）：背包 2×2 和普通工作台就能做，跟果汁一个待遇（花茶要美食工作台，这瓶不用）。 */

import { GLASS_BOTTLE, TEA, TEA_HAY, TEA_LEAF } from '../blocks/Block';
import type { Recipe } from './Recipes';

export const TEA_RECIPES: Recipe[] = [
  { out: TEA_HAY, outCount: 1, needs: [[TEA_LEAF, 5]], scale: true },           // 干茶草方块 = 茶叶×5（放 10 个出 2 块）
  // 茶 = 玻璃瓶×1 + 茶叶×1，放几个出几个（2026-12-19 用户改：瓶子和茶叶要一样多）。
  // 原来不是批量配方，走的是「材料放多了也照做、多的留在格子里」那条兜底：茶叶一挖就是 2 个，整摞放进去 + 1 个瓶子，
  // 做完 1 瓶茶格子里还剩 1 个茶叶，玩家以为多出来一个。现在数量不一样多就不出结果（点结果格会提示，见 craftHints.ts）
  { out: TEA, outCount: 1, needs: [[GLASS_BOTTLE, 1], [TEA_LEAF, 1]], scale: true },
];
