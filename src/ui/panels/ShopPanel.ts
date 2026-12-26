/** 售卖机面板 — 对着售卖机按 M 打开：一行一个商品（图标+名字+价格+购买按钮），顶上显示余额 */

import { describe, ARMOR_SLOTS } from './BagItems';
import { panelTitle } from '../theme/panelTitle';
import { itemIcon } from '../hud/itemIcon';
import { skinHeadIcon } from '../../render/textures/SkinTextures';
import { Atlas } from '../../render/textures/Textures';
import { BLOCKS } from '../../world/blocks/Block';
import { orderLimit, ShopGood, fmtCoins } from '../../world/economy/Shop';
import { isMobile } from '../touch/Platform';

export class ShopPanel {
  private el: HTMLDivElement;
  private win: HTMLDivElement;
  /** 上次打开的货架：限量买掉一件后按它重画，余额栏的刷新逻辑也复用 */
  private lastTitle = '';
  private lastGoods: ShopGood[] = [];
  private lastEmptyText: string | undefined;
  private remainingOf: ((g: ShopGood) => number | undefined) | undefined;
  visible = false;

  /** onBuy 负责扣钱发货（钱不够也在里面提示）；coins 只读当前余额用来显示 */
  constructor(
    private atlas: Atlas,
    private coins: () => number,
    private onBuy: (good: ShopGood, n: number) => void,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'inv-overlay';
    this.el.style.display = 'none';
    this.win = document.createElement('div');
    this.win.className = 'inv-window trade-market';
    this.el.appendChild(this.win);
    this.el.addEventListener('mousedown', (e) => {
      if (e.target === this.el) this.close();
    });
    document.body.appendChild(this.el);
  }

  /** 打开一台售卖机：title = 机器名字，goods = 货架，remainingOf = 每日限量查询（杂货铺用），
   *  emptyText = 货架是空的时候显示的话（黑色售卖机卖空时说「明天再来」） */
  open(title: string, goods: ShopGood[], remainingOf?: (g: ShopGood) => number | undefined, emptyText?: string): void {
    this.lastTitle = title;
    this.lastGoods = goods;
    this.remainingOf = remainingOf;
    this.lastEmptyText = emptyText;
    this.win.innerHTML = '';
    const t = document.createElement('p');
    t.className = 'inv-sub';
    t.textContent = `${title} · 余额 ${fmtCoins(this.coins())} 岛币`;
    this.win.append(panelTitle(t, 'coin', () => this.close()));

    if (goods.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'inv-sub';
      empty.textContent = emptyText ?? '还没进货，下次再来看看吧';
      this.win.appendChild(empty);
    }
    for (const g of goods) this.win.appendChild(this.makeRow(g));

    const hint = document.createElement('div');
    hint.className = 'inv-hint';
    hint.textContent = isMobile() ? '点购买拿货 · 点空白关闭' : '点购买拿货 · 9/ESC 或点空白关闭';
    this.win.appendChild(hint);
    this.visible = true;
    this.el.style.display = 'flex';
  }

  private makeRow(g: ShopGood): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'trade-row';
    row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:4px 2px;';

    const img = document.createElement('img');
    img.src = g.unlock ? skinHeadIcon(g.unlock) : itemIcon(this.atlas, g.id!);
    img.style.cssText = 'width:32px;height:32px;image-rendering:pixelated;';
    row.appendChild(img);

    const name = document.createElement('span');
    name.style.cssText = 'flex:1;text-align:left;font-size:14px;';
    const left = this.remainingOf?.(g);
    // 限量商品：名字后面挂"今天还能买 N 个"，买完了按钮直接灰掉
    const soldOut = left !== undefined && left <= 0;
    const limitNote = left !== undefined && left > 0 ? `（今天还能买 ${left} 个）` : '';
    name.textContent = (g.label ?? BLOCKS[g.id!].cn) + (g.note && !soldOut ? `（${g.note}）` : '') + limitNote;
    if (g.id && !g.fulfil && !g.pool && BLOCKS[g.id]) {
      const { kind, stats } = describe(
        { id: g.id, count: 1 },
        ARMOR_SLOTS.find((a) => a.fits(g.id!)),
      );
      const sub = document.createElement('small');
      sub.textContent = [kind, ...stats.filter(([k]) => k !== '持有数量').map(([k, v]) => k + ' ' + v)].join(' · ');
      name.append(sub);
    }
    row.appendChild(name);

    const btn = document.createElement('button');
    btn.textContent = `${fmtCoins(g.price)} 岛币 购买`;
    btn.style.cssText =
      'padding:6px 10px;font-size:13px;cursor:pointer;border-radius:6px;border:1px solid #888;background:#3e8a46;color:#fff;';
    if (soldOut) {
      btn.disabled = true;
      btn.textContent = g.soldNote ?? '今天买过了';
      btn.style.background = '#5a5a5a';
      btn.style.cursor = 'default';
    } else {
      const max = orderLimit(g, left);
      const count = document.createElement('input');
      count.type = 'number';
      count.min = '1';
      count.max = String(max);
      count.value = '1';
      count.setAttribute('aria-label', (g.label ?? BLOCKS[g.id ?? 0]?.cn ?? '商品') + '购买数量');
      count.oninput = () => {
        const ok = Number.isSafeInteger(count.valueAsNumber) && count.valueAsNumber >= 1 && count.valueAsNumber <= max;
        btn.disabled = !ok;
        btn.textContent = ok
          ? fmtCoins(Math.round(g.price * count.valueAsNumber * 100) / 100) + ' 岛币 购买'
          : '输入 1–' + max;
      };
      if (max > 1) {
        count.title = '每次最多 ' + max + ' 个';
        count.inputMode = 'numeric';
        row.append(count);
      }
      btn.addEventListener('click', () => this.onBuy(g, count.valueAsNumber));
    }
    row.appendChild(btn);
    return row;
  }

  /** 买完刷新余额那一行（不重建整个面板，免得闪） */
  refreshCoins(): void {
    const t = this.win.querySelector('.inv-sub');
    if (t) t.textContent = t.textContent?.replace(/余额 .*$/, `余额 ${fmtCoins(this.coins())} 岛币`) ?? '';
  }

  /** 限量商品买掉一件后整面板重画一次：余额、剩余次数、按钮的灰/亮都一起更新 */
  refresh(): void {
    if (!this.visible) return;
    const top = this.win.scrollTop;
    this.open(this.lastTitle, this.lastGoods, this.remainingOf, this.lastEmptyText);
    this.win.scrollTop = top;
  }

  close(): void {
    this.visible = false;
    this.el.style.display = 'none';
  }
}
