/** 盲盒 — 流浪商人卖的，拿着按 L 打开，随机得一样（2026-12-26 用户设定：16 签等概率，沙子「概率占两个，相当于两个」）
 *
 *  纯计算，不碰 DOM。真正开盒（扣盒子、发货、加岛币）在 core/systems/BlindBox.ts */

import { BLIND_BOX as BOX } from '../../config';
import {
  BLOCKS, BLIND_BOX, BLUEBERRY_SEED, CARROT, COBBLE, DIRT, ENDLESS_BLOCK, FISH_PUFFER, FISH_ROD, GLASS,
  IRON_NUGGET, RAW_MEAT, RICE_GRAIN, SAND, STONE, STRAWBERRY_SEED,
} from '../blocks/Block';

/** 开出来的一样东西：label 是给提示语看的名字；loot 是进背包的东西；coins 是另外给的岛币 */
export interface BlindBoxReward {
  label: string;
  loot: [number, number][];
  coins: number;
}

const stack = (id: number, n: number): BlindBoxReward => ({ label: `${BLOCKS[id].cn}×${n}`, loot: [[id, n]], coins: 0 });
const one = (id: number): BlindBoxReward => stack(id, 1);

/** 16 签，顺序照用户报的（沙子按配置占几签）。用户说的「麦粒」就是游戏里的稻粒、「普通钓鱼竿」就是钓鱼竿 */
export const BLIND_BOX_TICKETS: BlindBoxReward[] = [
  one(STONE),
  one(COBBLE),
  one(ENDLESS_BLOCK),
  one(IRON_NUGGET),
  one(DIRT),
  one(BLUEBERRY_SEED),
  one(STRAWBERRY_SEED),
  stack(CARROT, BOX.CARROTS),
  stack(RICE_GRAIN, BOX.RICE_GRAIN),
  one(GLASS),
  ...Array.from({ length: BOX.SAND_WEIGHT }, () => one(SAND)),
  one(FISH_ROD),
  one(FISH_PUFFER),
  stack(RAW_MEAT, BOX.RAW_MEAT),
  // 岛币由开盒提示单独显示，物品名只来自盒子本身。
  { ...one(BLIND_BOX), coins: BOX.COINS },
];

/** 摇一签：rng 默认用 Math.random（测试里可以换成定死的） */
export function rollBlindBox(rng: () => number = Math.random): BlindBoxReward {
  return BLIND_BOX_TICKETS[Math.min(BLIND_BOX_TICKETS.length - 1, Math.floor(rng() * BLIND_BOX_TICKETS.length))];
}
