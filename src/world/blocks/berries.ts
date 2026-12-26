/** 流浪商人这一批新东西（ID 425~435）— 2026-12-26 用户设定：草莓 / 蓝莓两样庄稼（籽、苗、中苗、成株、果实）+ 盲盒
 *
 *  和茶一族一样单独成表（blocks.data.ts 早过 500 行红线了）。这里只管编号和方块数据，其余各归各家：
 *  长大走庄稼通用的 CROP_NEXT（data.ts 里把 BERRY_CROP_NEXT 并进去，每 CROP.GROW_EVERY 秒长一级）；
 *  贴图在 render/textures/BerryTextures.ts；吃的效果在 config/food.ts 的 EAT_HP；拆籽配方在 recipes/berryRecipes.ts；
 *  卖籽的商人在 core/systems/WanderTrader.ts；盲盒能开出什么在 world/economy/blindBox.ts（那边要用到别的方块编号，所以编号定义在这里）。
 *  取号前 grep 过各表：425 以前最大的是风怪的两本手册（424）。 */

import { BERRY } from '../../config';
import type { BlockDef } from './data';

export const STRAWBERRY_SEED = 425;   // 草莓籽：流浪商人卖；对草地/泥土按 L 种下
export const STRAWBERRY_SPROUT = 426; // 草莓苗：种下后的第一阶段
export const STRAWBERRY_MID = 427;    // 草莓中苗：第二阶段
export const STRAWBERRY_PLANT = 428;  // 草莓植（成熟）：挖掉得 2 个草莓
export const STRAWBERRY = 429;        // 草莓：吃 +1 颗心 +0.5 饥饿；一个能拆成 3 颗籽
export const BLUEBERRY_SEED = 430;    // 蓝莓籽：流浪商人卖
export const BLUEBERRY_SPROUT = 431;  // 蓝莓苗
export const BLUEBERRY_MID = 432;     // 蓝莓中苗
export const BLUEBERRY_PLANT = 433;   // 蓝莓植（成熟）：挖掉得 3 个蓝莓
export const BLUEBERRY = 434;         // 蓝莓：吃 +半颗心 +0.5 饥饿；一个能拆成 2 颗籽
export const BLIND_BOX = 435;         // 盲盒：流浪商人卖，拿着按 L 打开，随机得一样东西

/** 创造面板里能直接拿的：两种籽、两种果、盲盒（苗 / 中苗 / 成株是长在地里的阶段，不放进去） */
export const BERRY_ITEM_IDS = [STRAWBERRY_SEED, STRAWBERRY, BLUEBERRY_SEED, BLUEBERRY, BLIND_BOX];

/** 手里拿的是哪种籽 → 种下去长出的苗（PlayerActions 的 L 键按它分流） */
export const BERRY_SEED_SPROUT: Record<number, number> = { [STRAWBERRY_SEED]: STRAWBERRY_SPROUT, [BLUEBERRY_SEED]: BLUEBERRY_SPROUT };

/** 生长链（并进 data.ts 的 CROP_NEXT）：苗 → 中苗 → 成株；成株不在表里 = 熟了不再长 */
export const BERRY_CROP_NEXT: Record<number, number> = {
  [STRAWBERRY_SPROUT]: STRAWBERRY_MID,
  [STRAWBERRY_MID]: STRAWBERRY_PLANT,
  [BLUEBERRY_SPROUT]: BLUEBERRY_MID,
  [BLUEBERRY_MID]: BLUEBERRY_PLANT,
};

/** 挖掉这些方块固定掉几个（data.ts 的 dropCountOf 查这张表；不在表里的照旧 1 个或随机） */
export const CROP_YIELD: Record<number, number> = {
  [STRAWBERRY_PLANT]: BERRY.STRAWBERRY_DROPS,
  [BLUEBERRY_PLANT]: BERRY.BLUEBERRY_DROPS,
};

const itemDef = (cn: string, tex: string): BlockDef => ({
  cn, tex: { top: tex, side: tex }, solid: false, seeThrough: true, hardness: 0, item: true,
});
// 长在地里的阶段和茶草一样是交叉薄片：能穿过、放方块时会被顶替；没长成的挖掉退回 1 颗籽，长成的掉果子
const stage = (cn: string, tex: string, drop: number): BlockDef => ({
  cn, tex: { top: tex, side: tex }, solid: false, seeThrough: true, hardness: 0.05, shape: 'cross', targetable: true, drop,
});

export const BERRY_BLOCKS: Record<number, BlockDef> = {
  [STRAWBERRY_SEED]: itemDef('草莓籽', 'strawberry_seed'),
  [STRAWBERRY_SPROUT]: stage('草莓苗', 'strawberry_sprout', STRAWBERRY_SEED),
  [STRAWBERRY_MID]: stage('草莓中苗', 'strawberry_mid', STRAWBERRY_SEED),
  [STRAWBERRY_PLANT]: stage('草莓植', 'strawberry_plant', STRAWBERRY),
  [STRAWBERRY]: itemDef('草莓', 'strawberry'),
  [BLUEBERRY_SEED]: itemDef('蓝莓籽', 'blueberry_seed'),
  [BLUEBERRY_SPROUT]: stage('蓝莓苗', 'blueberry_sprout', BLUEBERRY_SEED),
  [BLUEBERRY_MID]: stage('蓝莓中苗', 'blueberry_mid', BLUEBERRY_SEED),
  [BLUEBERRY_PLANT]: stage('蓝莓植', 'blueberry_plant', BLUEBERRY),
  [BLUEBERRY]: itemDef('蓝莓', 'blueberry'),
  // 盲盒能摞 64 个（不在任何「独占一格」的表里），拿着按 L 打开
  [BLIND_BOX]: itemDef('盲盒', 'blind_box'),
};
