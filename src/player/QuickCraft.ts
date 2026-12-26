/** 背包和手册共用的基础快捷配方。数量、产物和解锁条件都从正式配方读取。 */
import { Inventory } from './Inventory';
import { BLOCKS, CHEST, CRAFTING_TABLE, PLANKS, STICK } from '../world/blocks/Block';
import { matchCraft, RECIPES } from '../world/recipes/Recipes';
import { isLockedMatch } from '../world/recipes/manualLocks';

export const basics = RECIPES.filter(
  (r) =>
    [PLANKS, STICK, CRAFTING_TABLE, CHEST].includes(r.out) &&
    r.needs.length === 1 &&
    !r.pattern &&
    !r.scale &&
    r.bench !== 'food' &&
    !r.quiet,
);

export function prepareCraft(inv: Inventory, out: number, knows?: (out: number) => boolean) {
  const recipe = basics.find((r) => r.out === out);
  if (!recipe || inv.infinite) return '不可用';
  const [[id, count]] = recipe.needs;
  const from = [{ id, count }, null, null, null];
  const match = matchCraft(new Map(recipe.needs), from);
  if (!match || match.uncraft || match.gives[0][0] !== out || isLockedMatch(match, knows)) return '未解锁';
  if (inv.held && inv.held.id !== id) return '先放下物品';
  const total = inv.countOf(id) + (inv.held?.count ?? 0);
  if (total < count) return `缺 ${count - total} ${BLOCKS[id].cn}`;

  // 在副本中先扣材料再检查余量。能利用刚腾出的空格，也不会挤掉手里剩下的材料。
  const draft = new Inventory(inv.mode);
  const groups = ['hotbar', 'storage', 'waistbag'] as const;
  for (const key of [...groups, 'armor'] as const) {
    inv[key].forEach((s, i) => (draft[key][i] = s ? { ...s } : null));
  }
  const remaining = (inv.held?.count ?? 0) - count;
  if (remaining < 0) draft.take(id, -remaining);
  if (remaining > 0) {
    if (!draft.hasRoom(id, remaining)) return '背包已满';
    draft.add(id, remaining);
  }
  if (!draft.craft(match, from) || !draft.hasRoom(out, match.gives[0][1])) return '背包已满';
  draft.returnHeld();
  return draft;
}

/** 点击时重新检查材料。保留原数组引用，避免已打开的面板继续读旧数据。 */
export function quickCraft(inv: Inventory, out: number, knows?: (out: number) => boolean): string {
  const draft = prepareCraft(inv, out, knows);
  if (typeof draft === 'string') return draft;
  for (const key of ['hotbar', 'storage', 'waistbag'] as const) {
    draft[key].forEach((stack, i) => (inv[key][i] = stack));
  }
  inv.held = null;
  return `已制作 ${BLOCKS[out].cn} × ${basics.find((r) => r.out === out)!.outCount}`;
}
