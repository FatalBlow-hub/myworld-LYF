/**
 * 黑色售卖机一族（ID 315~316）— 2026-10-24 用户设定的新卖法
 *
 * 单独成表是因为 blocks.data.ts 已过 500 行红线（与 blocks.food.ts 同一策略）。
 * 这里只管数据：机器方块、黑色木镐；每日随机刷新的货架逻辑在
 * `world/blackMarket.ts`。原 317~319 的小战士弓已随小战士系统一起移除（编号保留不复用）。
 */

import type { BlockDef } from './data';

/** 黑色售卖机：大厅北墙第五台机器，每天只随机卖一种货（游戏内一天刷新） */
export const VENDING_BLACK = 315;
/** 黑色木镐：能挖 30 个方块，挖满就坏；挖速是徒手的 1.75 倍 */
export const BLACK_PICKAXE = 316;

export const BLACK_BLOCKS: Record<number, BlockDef> = {
  [VENDING_BLACK]: { cn: '黑色售卖机', tex: { top: 'vend_black_top', side: 'vend_black_side', front: 'vend_black_front' }, solid: true, seeThrough: false, hardness: Infinity },
  [BLACK_PICKAXE]:  { cn: '黑色木镐', tex: { top: 'pick_black', side: 'pick_black' }, solid: false, seeThrough: true, hardness: 0, item: true },
};
