/** 茶一族（ID 407~410）— 2026-12-13 用户设定：草方块顶上 1% 长茶草，茶叶能卖、能泡茶，5 个压成干茶草方块
 *
 *  单独成表是因为 blocks.data.ts 已过 500 行红线；这里只管数据，其余各归各家：
 *  自然生成在 `terrain/TerrainGen.ts`、食用效果在 `config/food.ts` 的 EAT_HP、
 *  配方在 `recipes/teaRecipes.ts`（手册下标不能插队）、收购价在 `config/economy.ts` 的 SELL_PRICE、
 *  干茶草方块的减速在 `player/motion/Physics.ts`。 */

import type { BlockDef } from './data';

export const TEA_PLANT = 407;  // 茶草（成熟）：长在草方块上的小茶枝，挖掉掉 2 个茶叶
export const TEA_LEAF = 408;   // 茶叶：收购箱 1 个 = 1 岛币；也能种回地里，还能泡茶、压干茶草方块
export const TEA_HAY = 409;    // 干茶草方块：5 个茶叶压成，不挡人、走进去走得慢
export const TEA = 410;        // 茶：玻璃瓶 + 茶叶，喝了慢慢回血，收购箱不收
export const TEA_SPROUT = 413;     // 茶苗：茶叶种下后的第一阶段（50 秒后长成中苗）
export const TEA_SPROUT_MID = 414; // 茶中苗：再经过 190 秒长成真正的茶草

export const TEA_IDS = [TEA_PLANT, TEA_LEAF, TEA_HAY, TEA]; // 创造面板能直接拿的（茶苗/中苗是生长中间态，不放进去）

const itemDef = (cn: string, tex: string): BlockDef => ({
  cn, tex: { top: tex, side: tex }, solid: false, seeThrough: true, hardness: 0, item: true,
});

export const TEA_BLOCKS: Record<number, BlockDef> = {
  // 茶草和杂草/花一样是交叉薄片（能穿过、放方块时会被顶替），挖掉不掉自己、掉茶叶
  [TEA_PLANT]: { cn: '茶草', tex: { top: 'tea_plant', side: 'tea_plant' }, solid: false, seeThrough: true, hardness: 0.05, shape: 'cross', targetable: true, drop: TEA_LEAF },
  [TEA_SPROUT]: { cn: '茶苗', tex: { top: 'tea_sprout', side: 'tea_sprout' }, solid: false, seeThrough: true, hardness: 0.05, shape: 'cross', targetable: true, drop: TEA_LEAF },
  [TEA_SPROUT_MID]: { cn: '茶中苗', tex: { top: 'tea_sprout_mid', side: 'tea_sprout_mid' }, solid: false, seeThrough: true, hardness: 0.05, shape: 'cross', targetable: true, drop: TEA_LEAF },
  [TEA_LEAF]: itemDef('茶叶', 'tea_leaf'),
  // 干茶草方块：没有碰撞（solid = false，人和怪都走得进去），但要 targetable 才点得到、挖得掉
  [TEA_HAY]: { cn: '干茶草方块', tex: { top: 'tea_hay_top', side: 'tea_hay_side', bottom: 'tea_hay_top' }, solid: false, seeThrough: true, hardness: 0.5, targetable: true },
  [TEA]: itemDef('茶', 'tea'),
};
