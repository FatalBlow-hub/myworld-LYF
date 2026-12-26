import { ARMOR, SKATES } from '../../config';
import { Inventory, stackMaxFor } from '../../player/Inventory';
import {
  ALL_ITEMS,
  ARMOR_HP,
  BLOCKS,
  ROLLER_SKATES,
  isArmor,
  SWORD_OF,
  WAISTBAG_CAPACITY,
} from '../../world/blocks/Block';
import type { Atlas } from '../../render/textures/Textures';
import type { Tutorial } from '../../world/recipes/Tutorials';
import { itemIcon } from '../hud/itemIcon';
import { bindSlot } from '../hud/slots';
import { category, groups } from './BagItems';

function search(label: string) {
  const el = document.createElement('input');
  el.type = 'search';
  el.placeholder = label;
  el.setAttribute('aria-label', label);
  el.maxLength = 32;
  el.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      el.blur();
    }
  };
  return el;
}
function tools() {
  const row = document.createElement('div');
  row.className = 'catalog-tools';
  return row;
}

export function creativePanel(
  host: HTMLElement,
  avatar: HTMLElement,
  inv: Inventory,
  atlas: Atlas,
  refresh: () => void,
) {
  const input = search('物品名或编号');
  const row = tools(),
    categoryList = document.createElement('select'),
    count = document.createElement('small');
  categoryList.setAttribute('aria-label', '物品分类');
  groups.forEach((text, i) => categoryList.add(new Option(text, String(i))));
  row.append(input, categoryList, count);
  const grid = document.createElement('div');
  grid.className = 'inv-grid creative';
  grid.style.gridTemplateColumns = 'repeat(8,var(--cell))';
  const ids = [...new Set(ALL_ITEMS)];
  const render = () => {
    const q = input.value.trim();
    const filter = Number(categoryList.value);
    const matches = ids.filter(
      (id) => (!filter || category(id) === filter) && (!q || String(id) === q || BLOCKS[id].cn.includes(q)),
    );
    count.textContent = matches.length + ' 件';
    grid.replaceChildren(
      ...matches.map((id) => {
        const cell = document.createElement('div');
        cell.title = BLOCKS[id].cn;
        cell.className = 'slotbox';
        const img = new Image();
        img.src = itemIcon(atlas, id);
        img.alt = cell.title;
        cell.append(img);
        const take = (n: number) => {
          inv.held =
            id === ROLLER_SKATES
              ? { id, count: 1, durability: SKATES.MAX_FALLS }
              : isArmor(id)
                ? { id, count: 1, durability: ARMOR_HP[id] }
                : { id, count: n };
          refresh();
        };
        bindSlot(
          cell,
          () => take(stackMaxFor(id)),
          () => take(1),
        );
        return cell;
      }),
    );
    if (!matches.length) {
      const msg = document.createElement('small');
      msg.textContent = '没有匹配的物品';
      msg.style.gridColumn = '1/-1';
      grid.append(msg);
    }
    grid.scrollTop = 0;
  };
  input.oninput = categoryList.onchange = render;
  render();
  const body = document.createElement('div');
  body.className = 'inv-top';
  body.append(avatar, grid);
  host.append(row, body);
}

export function outfitInfo(inv: Inventory, el: HTMLElement) {
  const text: string[] = [];
  const gear = inv.armor[ARMOR.SLOT],
    w = inv.weapon,
    bag = inv.armor[1];
  if (gear) {
    const hp = gear.durability ?? ARMOR_HP[gear.id];
    text.push('护甲 ' + (Number.isFinite(hp) ? Math.ceil(hp) : '∞'));
  }
  if (w) text.push(SWORD_OF[w.id] ? '攻击 × ' + SWORD_OF[w.id].mult : BLOCKS[w.id].cn);
  if (bag) text.push('腰包 ' + WAISTBAG_CAPACITY[bag.id] + ' 格');
  el.textContent = text.length ? text.join('\n') : '拖动查看全身';
}

/** 收藏使用手册的稳定下标，黄金配方分独立区段。未解锁的卡片不能从搜索反推出配方。 */
export class RecipeFinder {
  readonly bar = tools();
  private search = search('搜名称或材料');
  private favoritesOnly = false;
  private ready = false;
  private favorite = document.createElement('button');
  private available = document.createElement('button');
  private favs = new Set<number>();
  private persist = () => {};
  constructor(private refresh: () => void) {
    this.bar.append(this.search, this.favorite, this.available);
    this.favorite.textContent = '★ 收藏';
    this.available.textContent = '材料齐全';
    this.favorite.onclick = () => {
      this.favoritesOnly = !this.favoritesOnly;
      this.update();
    };
    this.available.onclick = () => {
      this.ready = !this.ready;
      this.update();
    };
    this.search.oninput = () => this.refresh();
  }
  private update() {
    this.favorite.setAttribute('aria-pressed', String(this.favoritesOnly));
    this.available.setAttribute('aria-pressed', String(this.ready));
    this.refresh();
  }
  bind(favorites: Set<number>, save: () => void) {
    this.favs = favorites;
    this.persist = save;
    this.search.value = '';
    this.ready = this.favoritesOnly = false;
    this.favorite.setAttribute('aria-pressed', 'false');
    this.available.setAttribute('aria-pressed', 'false');
  }
  match(t: Tutorial, i: number, known: boolean, inv: Inventory | null) {
    const q = this.search.value.trim();
    if (!known) return !q && !this.favoritesOnly && !this.ready;
    if (this.favoritesOnly && !this.favs.has(i)) return false;
    if (this.ready && (!inv || !t.needs?.length || !t.needs.every(([id, n]) => inv.countOf(id) >= n))) return false;
    return (
      !q ||
      t.text.includes(q) ||
      !!(t.icon && BLOCKS[t.icon]?.cn.includes(q)) ||
      !!t.needs?.some(([id]) => BLOCKS[id]?.cn.includes(q))
    );
  }
  detail(el: HTMLElement, i: number, t: Tutorial, inv: Inventory | null) {
    el.textContent = t.text;
    const fav = document.createElement('button');
    fav.className = 'pin-recipe';
    const sync = () => {
      fav.textContent = this.favs.has(i) ? '★ 已收藏' : '☆ 收藏';
    };
    sync();
    fav.onclick = () => {
      if (this.favs.has(i)) this.favs.delete(i);
      else this.favs.add(i);
      this.persist();
      if (this.favoritesOnly) this.update();
      else sync();
    };
    el.prepend(fav);
    if (inv && t.needs?.length) {
      const missing = t.needs.map(([id, n]) => ({ id, n: n - inv.countOf(id) })).filter((v) => v.n > 0);
      const line = document.createElement('small');
      line.style.display = 'block';
      line.textContent = missing.length
        ? '还缺 ' + missing.map(({ id, n }) => BLOCKS[id].cn + ' × ' + n).join('、')
        : '材料齐全';
      el.append(line);
    }
  }
}
