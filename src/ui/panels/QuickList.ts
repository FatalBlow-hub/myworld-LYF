import type { Inventory } from '../../player/Inventory';
import { basics, prepareCraft, quickCraft } from '../../player/QuickCraft';
import type { Atlas } from '../../render/textures/Textures';
import { BLOCKS } from '../../world/blocks/Block';
import { itemIcon } from '../hud/itemIcon';

export function quickList(
  inv: Inventory,
  atlas: Atlas,
  knows: ((id: number) => boolean) | undefined,
  refresh: (notice: string) => void,
) {
  const list = document.createElement('div');
  list.className = 'quick-list';
  for (const recipe of basics) {
    const {
      out,
      outCount,
      needs: [[id, count]],
    } = recipe;
    const row = document.createElement('button');
    const state = prepareCraft(inv, out, knows);
    const have = inv.countOf(id) + (inv.held?.id === id ? inv.held.count : 0);
    row.disabled = typeof state === 'string';
    row.innerHTML = `<img alt="" src="${itemIcon(atlas, out)}"><span>${BLOCKS[out].cn} × ${outCount}
    <small>${BLOCKS[id].cn} ${have}/${count}</small></span><b>${typeof state === 'string' ? state : '制作'}</b>`;
    row.onclick = () => refresh(quickCraft(inv, out, knows));
    list.append(row);
  }
  return list;
}
