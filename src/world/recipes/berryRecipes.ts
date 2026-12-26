/** 草莓 / 蓝莓的拆籽配方 — 一个草莓拆成 3 颗草莓籽、一个蓝莓拆成 2 颗蓝莓籽（2026-12-26 用户设定）
 *
 *  ⚠️ 和前面几族一样：这一段必须整段展开在 RECIPES 数组**末尾**（tailRecipes.ts 里排在最后）——手册条目下标是存档键，插中间会把老档的已学记录全打乱。
 *  两条都是道具类配方：背包 2×2 和普通工作台就能做；带 scale，放几个果子就出几份籽 */

import { BLUEBERRY, BLUEBERRY_SEED, STRAWBERRY, STRAWBERRY_SEED } from '../blocks/Block';
import { BERRY } from '../../config';
import type { Recipe } from './Recipes';

export const BERRY_RECIPES: Recipe[] = [
  { out: STRAWBERRY_SEED, outCount: BERRY.STRAWBERRY_SEEDS, needs: [[STRAWBERRY, 1]], scale: true },
  { out: BLUEBERRY_SEED, outCount: BERRY.BLUEBERRY_SEEDS, needs: [[BLUEBERRY, 1]], scale: true },
];
