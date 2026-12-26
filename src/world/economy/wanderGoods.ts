/** 流浪商人的货 — 七样里每次来随机挑三样卖（2026-12-26 用户设定；价钱在 config.WANDER_TRADER.PRICE）
 *
 *  纯计算，不碰 DOM：带哪三样由「第几个游戏日」决定，同一天里进出去大厅、重开游戏，货都不变——
 *  不然站他旁边进出一次岛就能重摇，摇到无尽之块再买 */

import { WANDER_TRADER } from '../../config';
import { BLIND_BOX, BLUEBERRY_SEED, COBBLE, ENDLESS_BLOCK, IRON_NUGGET, STRAWBERRY_SEED } from '../blocks/Block';
import { DIY_GOLD_MANUAL } from '../recipes/GoldenItems';

/** 一样货：卖什么、多少钱（岛币） */
export interface WanderGood { id: number; price: number }

/** 七样货，顺序照用户报的。黄金 DIY 手册在能学的都学会以后买不了，那一步在商人系统里判 */
export const WANDER_GOODS: WanderGood[] = [
  { id: STRAWBERRY_SEED, price: WANDER_TRADER.PRICE.STRAWBERRY_SEED }, // 草莓籽 6.5
  { id: BLUEBERRY_SEED, price: WANDER_TRADER.PRICE.BLUEBERRY_SEED },   // 蓝莓籽 4.5
  { id: COBBLE, price: WANDER_TRADER.PRICE.COBBLE },                   // 圆石 4.5
  { id: DIY_GOLD_MANUAL, price: WANDER_TRADER.PRICE.GOLD_MANUAL },     // 黄金 DIY 手册 20
  { id: ENDLESS_BLOCK, price: WANDER_TRADER.PRICE.ENDLESS_BLOCK },     // 无尽之块 543
  { id: IRON_NUGGET, price: WANDER_TRADER.PRICE.IRON_NUGGET },         // 铁粒 10.5
  { id: BLIND_BOX, price: WANDER_TRADER.PRICE.BLIND_BOX },             // 盲盒 20（能开出什么见 blindBox.ts）
];

/** 小型带种子的随机数（mulberry32）：同一个种子出同一个序列，只用来挑货，不讲究密码学 */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 带种子的洗牌（Fisher–Yates）：返回新数组，不改原来的 */
export function shuffleSeeded<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const rnd = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 第 dayIndex 个游戏日（几月几日折成的序号，见 Calendar.dayOfYear）他带哪几样：七样洗一遍取前 PICKS 样，同一天永远一样 */
export function wanderGoodsOf(dayIndex: number, picks: number = WANDER_TRADER.PICKS): WanderGood[] {
  const seed = Math.imul(dayIndex + 1, 2654435761) >>> 0; // 乘个质数把相邻日子岔开
  return shuffleSeeded(WANDER_GOODS, seed).slice(0, picks);
}
