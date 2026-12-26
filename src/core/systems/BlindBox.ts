/** 盲盒 — 拿着按 L 打开一个，16 签里随机抽一签。能开出什么在 world/economy/blindBox.ts */

import { BLIND_BOX } from '../../world/blocks/Block';
import { rollBlindBox } from '../../world/economy/blindBox';
import type { Inventory } from '../../player/Inventory';
import type { Hud } from '../../ui/hud/Hud';

interface BlindBoxCtx {
  inventory: () => Inventory | null;
  slot: () => number;
  hud: () => Hud | null;
  /** 把奖品放进背包，返回装不下而掉在脚边的数量。 */
  gain: (loot: [number, number][]) => number;
  addCoins: (n: number) => void;
  saveNow: () => void;
}

export class BlindBoxes {
  constructor(private ctx: BlindBoxCtx) {}

  /** 手里拿的是盲盒就打开一个（创造模式不消耗盒子）；返回开没开。
   *  「3 岛币加一个盲盒」那一签：岛币照加，新盒子从 gain 走——原来那摞还在手里就并回去，刚开的是最后一个就重新拿一个 */
  open(): boolean {
    const inv = this.ctx.inventory();
    if (!inv) return false;
    const s = inv.hotbar[this.ctx.slot()];
    if (s?.id !== BLIND_BOX) return false;
    const hud = this.ctx.hud();
    const r = rollBlindBox();
    if (!inv.infinite) {
      s.count--;
      if (s.count <= 0) inv.hotbar[this.ctx.slot()] = null;
    }
    if (r.coins > 0) this.ctx.addCoins(r.coins);
    const overflow = this.ctx.gain(r.loot);
    hud?.refreshHotbar(inv, this.ctx.slot());
    // 背包满了、东西掉在地上的时候把这句带上，不然玩家以为开了个空盒
    const spilled = overflow > 0 ? `（背包满了，${overflow} 个掉在脚边）` : '';
    hud?.showMessage(`盲盒打开：${r.label}${r.coins > 0 ? ` + ${r.coins} 岛币` : ''}${spilled}`, 3.5);
    this.ctx.saveNow();
    return true;
  }
}
