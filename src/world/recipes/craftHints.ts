/** 合成提示 — 点了结果格却什么都没有时，帮玩家看出材料差在哪（2026-12-19 随「泡茶改成放几个出几个」一起加）
 *
 *  matchCraft 对不上只给 null，合成格里是什么原因看不出来。这里只管一种情况：
 *  「放几个出几个」的批量配方，材料种类都对、只是各种材料不是同一个倍数（比如 1 个玻璃瓶 + 2 个茶叶泡茶）。 */

import { BLOCKS } from '../blocks/Block';
import { RECIPES } from './Recipes';

/** 「放几个出几个」的配方材料种类都对、数量却不是同一个倍数时，返回给玩家看的提示；不是这种情况返回 null。
 *  bench 和 matchCraft 同义：'none' = 背包 2×2 / 普通工作台，'food' = 美食工作台 */
export function scaleMismatchHint(counts: Map<number, number>, bench: 'none' | 'food' = 'none'): string | null {
  for (const r of RECIPES) {
    // 只有一种材料的批量配方（几个羊毛出几块地毯）放多少都是整数倍，不会差；带摆法的配方另有规则
    if (!r.scale || r.pattern || r.needs.length < 2) continue;
    if (bench === 'food' ? r.bench !== 'food' : r.bench === 'food') continue;
    if (r.needs.length !== counts.size || r.needs.some(([id]) => !counts.has(id))) continue;
    const ks = r.needs.map(([id, c]) => (counts.get(id) ?? 0) / c);
    if (ks.every((k) => k === ks[0] && Number.isInteger(k))) continue; // 正好是同一个倍数：这个能做，不用提示
    const names = r.needs.map(([id]) => BLOCKS[id].cn);
    const per = r.needs.map(([, c]) => c);
    // 每种材料每份要几个都一样（泡茶：1 瓶 + 1 茶叶）就说「一样多」；不一样才把每份的用量写出来
    const how = per.every((c) => c === per[0])
      ? `${names.join('和')}要一样多`
      : `${names.map((n, i) => `${n}×${per[i]}`).join(' + ')}算一份`;
    return `${how}：放几个出几个`;
  }
  return null;
}
