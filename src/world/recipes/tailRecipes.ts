/** 配方表末尾的那几批 — 丝线 / 科技 / 茶 / 盔甲 / 风怪 / 草莓蓝莓这几族的 DIY 配方拢成一份，Recipes.ts 只在数组最末尾展开它这一个。
 *
 *  ⚠️ 这里的顺序 = RECIPES 里的顺序，只能往末尾追加、不能插队：手册条目下标是存档键（见 Tutorials.ts），
 *  RECIPES 和 TUTORIALS 两边都是按「新的一族排在最后」来的。
 *  Recipes.ts 正好卡在 500 行，2026-12-19 加风怪配方时把这几批挪到这里；以后再加新的一族，在这个文件末尾添一行就行 */

import type { Recipe } from './Recipes';
import { SILK_RECIPES } from './silkRecipes';
import { TECH_RECIPES } from './techRecipes';
import { TEA_RECIPES } from './teaRecipes';
import { ARMOR_RECIPES } from './armorRecipes';
import { WIND_RECIPES } from './windRecipes';
import { BERRY_RECIPES } from './berryRecipes';

export const TAIL_RECIPES: Recipe[] = [
  ...SILK_RECIPES,   // 丝线 DIY（2026-11-01 设定批次）：绷带/牵引绳索/减速网/三根鱼竿/狼之利爪
  ...TECH_RECIPES,   // 科技 DIY（2026-11-01 设定批次·二）：芯片/电脑/无尽之剑
  ...TEA_RECIPES,    // 茶 DIY（teaRecipes.ts，2026-12-13）：干茶草方块 / 茶
  ...ARMOR_RECIPES,  // 盔甲 DIY（armorRecipes.ts，2026-12-19）：铁/金/无尽盔甲
  ...WIND_RECIPES,   // 风怪 DIY（windRecipes.ts，2026-12-19）：沙球 / 雪球
  ...BERRY_RECIPES,  // 草莓 / 蓝莓拆籽（berryRecipes.ts，2026-12-26）：果子 → 籽
];
