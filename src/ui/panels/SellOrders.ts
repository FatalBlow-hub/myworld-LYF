import { BLOCKS } from '../../world/blocks/Block';
import type { Inventory } from '../../player/Inventory';
import { fmtCoins, sellPriceOf } from '../../world/economy/Shop';

/** 收购箱原来的放入即卖保留。按份卖可跨多个格子，不碰装备和手持物。 */
export class SellOrders {
  readonly row = document.createElement('div');
  private item = document.createElement('select');
  private count = document.createElement('input');
  private sell = document.createElement('button');
  private label = document.createElement('small');
  private sig = '';
  constructor(
    private inv: Inventory,
    paid: (coins: number) => void,
    refresh: () => void,
  ) {
    this.row.className = 'sell-orders';
    this.item.setAttribute('aria-label', '出售物品');
    this.count.setAttribute('aria-label', '出售份数');
    this.count.type = 'number';
    this.count.value = '1';
    this.count.min = '1';
    this.row.append(this.item, this.count, this.sell, this.label);
    this.item.onchange = () => {
      this.count.value = '1';
      this.preview();
    };
    this.count.oninput = () => this.preview();
    this.sell.onclick = () => {
      const order = this.preview();
      if (!order) return;
      this.inv.take(order.id, order.n);
      paid(order.value);
      this.count.value = '1';
      this.sig = '';
      refresh();
    };
  }
  private preview() {
    const id = Number(this.item.value),
      price = sellPriceOf(id);
    const batches = this.count.valueAsNumber;
    const max = price ? Math.floor(this.inv.countOf(id) / price.per) : 0;
    this.count.max = String(max);
    this.sell.disabled = true;
    this.label.textContent = this.inv.held
      ? '先放下手中物品'
      : price
        ? '每份 ' + price.per + ' 个 · 可卖 ' + max + ' 份'
        : this.item.options.length > 1
          ? '先选物品，再输入份数'
          : '暂时没有可出售的物品';
    this.sell.textContent = '按份出售';
    if (this.inv.held || !price || batches > max || batches < 1 || !Number.isSafeInteger(batches)) return;
    const value = Math.round(batches * price.coins * 100) / 100;
    this.sell.textContent = '卖 ' + batches * price.per + ' 个 · ' + fmtCoins(value) + ' 岛币';
    this.sell.disabled = false;
    return { id, value, n: batches * price.per };
  }
  update() {
    const inv = this.inv;
    const items = new Map<number, number>();
    for (const s of [...inv.storage, ...inv.hotbar, ...inv.waistbag.slice(0, inv.waistbagCapacity)]) {
      if (s && sellPriceOf(s.id)) items.set(s.id, (items.get(s.id) ?? 0) + s.count);
    }
    const sig = Array.from(items, ([id, n]) => id + ':' + n).join(',') + !!inv.held;
    if (this.sig === sig) return;
    this.sig = sig;
    const previous = Number(this.item.value);
    this.item.replaceChildren(
      new Option('选择物品', ''),
      ...[...items].map(([id, n]) => new Option(BLOCKS[id].cn + ' × ' + n, String(id))),
    );
    if (items.has(previous)) this.item.value = String(previous);
    else this.count.value = '1';
    this.preview();
  }
}
