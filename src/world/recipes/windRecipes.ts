/** 风怪 DIY 配方 — 沙子×3 → 沙球；雪块×3 → 雪球（2026-12-19 用户设定）
 *
 *  ⚠️ 和丝线/科技/茶/盔甲一样：这一段必须整段展开在 RECIPES 数组**末尾**——手册条目下标是存档键，插中间会把老档的已学记录全打乱
 *  （统一经 tailRecipes.ts 追加；手册那边的条目同样排在最后一桶，见 Tutorials.ts 的 endEntries）。
 *  两条都是道具类配方（不带 bench）：背包 2×2 和普通工作台就能做，一摞 3 个放一格就够 */

import { SAND, SNOW } from '../blocks/Block';
import { SAND_BALL, SNOW_BALL } from '../blocks/wind';
import type { Recipe } from './Recipes';

export const WIND_RECIPES: Recipe[] = [
  { out: SAND_BALL, outCount: 1, needs: [[SAND, 3]] }, // 沙球 = 沙子×3
  { out: SNOW_BALL, outCount: 1, needs: [[SNOW, 3]] }, // 雪球 = 雪块×3
];
