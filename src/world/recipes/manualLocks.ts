/** 要先学会手册才能做的配方（2026-12-20 用户定，原话：「玩家还没有获得 DIY 手册的那条，就不能直接制作。」）。
 *
 *  ⚠️ 范围是 AI 按上下文定的：只锁沙球 / 雪球这两条（它们的做法来自风怪掉的专属手册），别的配方照旧不用先学会。
 *  用户要是想所有配方都这样，得另外想开局引导——新玩家一条手册都没学，全锁的话连木板、工作台都做不了。
 *  以后要让别的配方也先学会才能做，把产物编号加进 MANUAL_LOCKED 就行。
 *
 *  判定在背包面板的合成结果格（Panel，用 isLockedMatch）：没学会的结果格照常显示产物、压暗带 🔒，点了只提示不出货；
 *  拆解不受影响（手里现成的球拆回沙子不用会做法）；创造模式不锁（东西本来就能随便拿）。
 *  「学会了没有」由 RecipeBook.hasRecipe 回答（按手册里「合成：… → X」那条条目算）；这个文件不认识 RecipeBook，
 *  只收一个回调，免得 world 依赖 ui 绕成循环 */

import { SAND_BALL, SNOW_BALL } from '../blocks/Block';

/** 做法没学会就做不了的配方（按产物编号） */
export const MANUAL_LOCKED = new Set<number>([SAND_BALL, SNOW_BALL]);

/** 这一条合成结果是不是「做法还没学会、做不了」。knows = 某个产物的做法学会了没有；不传等于不锁。
 *  只看合成，拆解永远不算锁 */
export function isLockedMatch(
  match: { gives: [number, number][]; uncraft: boolean } | null,
  knows: ((out: number) => boolean) | undefined,
): boolean {
  if (!match || match.uncraft || !knows) return false;
  const out = match.gives[0][0];
  return MANUAL_LOCKED.has(out) && !knows(out);
}
