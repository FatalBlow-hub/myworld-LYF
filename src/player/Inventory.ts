/** 背包 — 格子制：快捷栏 9 格 + 储物 27 格 + 装备 5 格 + 合成 2×2，鼠标捏着东西搬来搬去 */

import { ARMOR, BLACK_PICK, SKATES, STACK_MAX } from '../config';
import { ARMOR_HP, BLACK_PICKAXE, COMPUTER, ENDLESS_PICKAXE, FISH_ROD_USES, LIQUID_FILL, ROLLER_SKATES, Slots, Stack, SWORD_OF, WAISTBAG_CAPACITY, WAISTBAG_SLOT, isArmor, isWaistbag, isWornArmor, liquidCapOf } from '../world/blocks/Block';

/** 一格最多叠几个：液体容器装的是"格数"（瓶 1 格、桶 3 格）；轮滑鞋/黑色木镐/剑/钓鱼竿/腰包/盔甲独占一格，耐久另外记录；
 *  电脑也独占一格（2026-12-13 起）：一台电脑一个编号、各存各的，摞在一起就分不清谁是谁了 */
export function stackMaxFor(id: number): number {
  if (id in LIQUID_FILL) return liquidCapOf(LIQUID_FILL[id].bucket);
  if (id === ROLLER_SKATES || id === BLACK_PICKAXE || id === ENDLESS_PICKAXE || id === COMPUTER || id in SWORD_OF || id in FISH_ROD_USES || isWaistbag(id) || isArmor(id)) return 1;
  return STACK_MAX;
}
import { CraftMatch } from '../world/recipes/Recipes';
import { GameMode } from './stats/Health';

export type { Slots, Stack };

function newStack(id: number, count: number, durability?: number, pc?: number): Stack {
  // 轮滑鞋按摔倒次数记耐久；黑色木镐按挖掉的方块数记耐久（挖满 30 个就没了）；剑按还能砍几刀记；鱼竿按还能钓几条记；
  // 盔甲按还剩多少血记（2026-12-19，满血见 ARMOR_HP；无尽盔甲 Infinity）
  if (id === ROLLER_SKATES) return { id, count, durability: durability ?? SKATES.MAX_FALLS };
  if (id === BLACK_PICKAXE) return { id, count, durability: durability ?? BLACK_PICK.USES };
  if (id === ENDLESS_PICKAXE) return { id, count, durability: Infinity };
  if (id in ARMOR_HP) return { id, count, durability: durability ?? ARMOR_HP[id] };
  const sword = SWORD_OF[id];
  if (sword) return { id, count, durability: durability ?? sword.uses };
  const rod = FISH_ROD_USES[id];
  if (rod) return { id, count, durability: durability ?? rod };
  return pc ? { id, count, pc } : { id, count }; // 电脑编号：没开过机的新电脑没有
}

export class Inventory {
  readonly hotbar: Slots = Array(9).fill(null);   // 快捷栏（手上拿的）
  readonly storage: Slots = Array(27).fill(null); // 储物格 3×9
  /** 装备栏（按存档下标）：0 头盔、1 腰包、2 武器、3 靴子、4 盔甲。2026-12-19 加盔甲时加在最后，老存档（4 格）读进来直接能用；
   *  面板上从上往下怎么排见 Panel 的 ARMOR_ORDER（盔甲显示在第二格） */
  readonly armor: Slots = Array(5).fill(null);
  readonly waistbag: Slots = Array(10).fill(null); // 腰包最多 10 格，容量由装备的腰包决定
  readonly craftIn: Slots = Array(4).fill(null);  // 合成 2×2（背包面板里那个小的）
  readonly craftBig: Slots = Array(9).fill(null); // 工作台 3×3（对着工作台按 M）
  /** 鼠标上"捏着"的一摞东西 */
  held: Stack | null = null;

  constructor(public mode: GameMode) {}

  get infinite(): boolean {
    return this.mode === 'creative';
  }

  /** 武器/镐的生效位：装备栏从上往下第 3 格（护腿位，index 2）。
   *  2026-12-18 用户定：剑和镐必须放这里才生效，拿在手上（快捷栏）不管用。 */
  get weapon(): Stack | null {
    return this.armor[2];
  }

  /** 身上穿的盔甲（铁/金/无尽）；没穿返回 null。怪物打玩家时先扣它的血，见 core/systems/Armor.ts */
  get bodyArmor(): Stack | null {
    return this.armor[ARMOR.SLOT];
  }

  get waistbagCapacity(): number {
    return WAISTBAG_CAPACITY[this.armor[WAISTBAG_SLOT]?.id ?? 0] ?? 0;
  }

  /** 捡东西进包：先往同类的堆上叠，再塞空格；快捷栏优先。
   *  pc = 电脑编号：现成的一台电脑换一副新面孔进包（挖下来的、地上捡的）时要带上，不带就成了没开过机的新电脑 */
  add(id: number, n = 1, durability?: number, pc?: number): void {
    n = this.mergeInto(this.hotbar, id, n);
    n = this.mergeInto(this.storage, id, n);
    n = this.fillEmpty(this.hotbar, id, n, durability, undefined, pc);
    n = this.fillEmpty(this.storage, id, n, durability, undefined, pc);
    if (this.waistbagCapacity && !isWaistbag(id)) {
      n = this.mergeInto(this.waistbag, id, n, this.waistbagCapacity);
      this.fillEmpty(this.waistbag, id, n, durability, this.waistbagCapacity, pc);
    }
  }

  /** 背包还能再装几个这种东西：空格 + 同类没堆满的格子，加起来算 */
  roomFor(id: number): number {
    let room = 0;
    const groups = [this.hotbar, this.storage];
    if (this.waistbagCapacity && !isWaistbag(id)) groups.push(this.waistbag.slice(0, this.waistbagCapacity));
    for (const slots of groups) {
      for (const s of slots) {
        if (!s) room += stackMaxFor(id);
        else if (!(id in LIQUID_FILL) && s.id === id && s.count < stackMaxFor(id)) room += stackMaxFor(id) - s.count;
      }
    }
    return room;
  }

  /** 背包还装得下这么多吗：同类没满的堆 + 空格加起来够不够 */
  hasRoom(id: number, n = 1): boolean {
    return this.roomFor(id) >= n;
  }

  private mergeInto(slots: Slots, id: number, n: number, limit = slots.length): number {
    if (id in LIQUID_FILL || isWaistbag(id)) return n;
    for (let i = 0; i < limit && n > 0; i++) {
      const s = slots[i];
      if (s && s.id === id && s.count < stackMaxFor(id)) {
        const move = Math.min(stackMaxFor(id) - s.count, n);
        s.count += move;
        n -= move;
      }
    }
    return n;
  }

  private fillEmpty(slots: Slots, id: number, n: number, durability?: number, limit = slots.length, pc?: number): number {
    for (let i = 0; i < limit && n > 0; i++) {
      if (!slots[i]) {
        const move = Math.min(stackMaxFor(id), n);
        slots[i] = newStack(id, move, durability, pc);
        n -= move;
      }
    }
    return n;
  }

  /** 鼠标左键点格子：空手→拿起整摞；捏着→放下/同类合并/不同交换；max 是这格最多放几个；fits 限制这格只收什么 */
  click(slots: Slots, i: number, max = STACK_MAX, fits?: (id: number) => boolean): void {
    const cur = slots[i];
    const h = this.held;
    if (!h) {
      if (cur) {
        slots[i] = null;
        this.held = cur;
      }
      return;
    }
    if (fits && !fits(h.id)) return; // 这格只收指定的东西（比如靴子格只收轮滑鞋）
    const filled = h.id in LIQUID_FILL;
    if (filled && h.count > max) return;
    if (filled && cur?.id === h.id) {
      slots[i] = h; this.held = cur;
      return;
    }
    const lim = (id: number) => Math.min(max, stackMaxFor(id));
    if (!cur) {
      const move = Math.min(lim(h.id), h.count);
      slots[i] = { ...h, count: move };
      h.count -= move;
      if (h.count <= 0) this.held = null;
      return;
    }
    if (cur.id === h.id) {
      // Math.max(0, …)：老档里摞在一起的电脑（一格好几个）改成一格一个以后，这里的余量会是负数，不拦着就把数量挪反了
      const move = Math.max(0, Math.min(lim(cur.id) - cur.count, h.count));
      cur.count += move;
      h.count -= move;
      if (h.count <= 0) this.held = null;
      return;
    }
    // 不同类：交换；格子装不下整摞时，装不下的先塞回背包
    const keep = Math.min(lim(h.id), h.count);
    if (h.count > keep) this.giveBack({ ...h, count: h.count - keep });
    slots[i] = { ...h, count: keep };
    this.held = cur;
  }

  /** 右键/长按：手上捏着 → 只放 1 个进格子；空手 → 拿起半摞（凑配方数量用） */
  clickOne(slots: Slots, i: number, max = STACK_MAX, fits?: (id: number) => boolean): void {
    const cur = slots[i];
    const h = this.held;
    if (!h) {
      if (!cur) return;
      if (cur.count <= 1 || cur.id in LIQUID_FILL) {
        slots[i] = null;
        this.held = cur;
        return;
      }
      const half = Math.ceil(cur.count / 2);
      this.held = { ...cur, count: half };
      cur.count -= half;
      return;
    }
    // 液体容器的 count 是液位不是数量，不能拆，按整个处理
    if (h.id in LIQUID_FILL) { this.click(slots, i, max, fits); return; }
    if (fits && !fits(h.id)) return;
    if (!cur) {
      slots[i] = { ...h, count: 1 };
      h.count--;
    } else if (cur.id === h.id && cur.count < Math.min(max, stackMaxFor(h.id))) {
      cur.count++;
      h.count--;
    } else {
      return; // 格子是别的东西或满了：右键不交换，免得误操作
    }
    if (h.count <= 0) this.held = null;
  }

  /** 点合成结果：材料从合成格里扣掉（背包 2×2 或工作台 3×3），产物到鼠标上；拆解的产物直接进背包 */
  craft(match: CraftMatch, from: Slots): boolean {
    if (match.consume.some(([id, n]) => n <= 0 || from.reduce((sum, s) => sum + (s?.id === id ? s.count : 0), 0) < n)) return false;
    if (from.some((s) => s && s.id in LIQUID_FILL) && from.filter(Boolean).length !== 1) return false;
    if (match.uncraft) {
      // 开过机的电脑不许拆：拆成芯片和铁粒，它上面的存档就找不回来了（没开过机的新电脑照旧能拆）
      if (from.some((s) => s?.id === COMPUTER && !!s.pc)) return false;
      // 挨过打的盔甲不许拆（2026-12-19）：快碎的时候拆掉重做，材料就白回来了；满血的照旧能拆，做错了可以退
      if (from.some(isWornArmor)) return false;
      const check = new Inventory(this.mode);
      for (const key of ['hotbar', 'storage'] as const) {
        this[key].forEach((s, i) => { check[key][i] = s ? { ...s } : null; });
        if (from === this[key]) for (const [id, n] of match.consume) check.removeFrom(check[key], id, n);
      }
      for (const [id, n] of match.gives) {
        if (!check.hasRoom(id, n)) return false;
        check.add(id, n);
      }
      for (const [id, n] of match.consume) this.removeFrom(from, id, n);
      for (const [id, n] of match.gives) this.add(id, n);
      return true;
    }
    const out = match.gives[0];
    if (this.held && (this.held.id !== out[0] || this.held.count + out[1] > stackMaxFor(out[0]))) {
      return false; // 手上捏着别的东西，没法拿成品
    }
    for (const [id, n] of match.consume) this.removeFrom(from, id, n);
    this.held = this.held
      ? { ...this.held, count: this.held.count + out[1] }
      : newStack(out[0], out[1]);
    return true;
  }

  /** 从一组格子里扣掉 n 个某种东西（合成/拆解用） */
  removeFrom(slots: Slots, id: number, n: number): void {
    for (let i = 0; i < slots.length && n > 0; i++) {
      const s = slots[i];
      if (s && s.id === id) {
        const take = Math.min(s.count, n);
        s.count -= take;
        n -= take;
        if (s.count <= 0) slots[i] = null;
      }
    }
  }

  /** 背包里某种东西一共有几个（快捷栏、储物区和已装备腰包） */
  countOf(id: number): number {
    let n = 0;
    const bag = this.waistbagCapacity ? this.waistbag.slice(0, this.waistbagCapacity) : [];
    for (const s of [...this.hotbar, ...this.storage, ...bag]) if (s?.id === id) n += s.count;
    return n;
  }

  /** 从背包里扣掉 n 个某种东西（快捷栏优先）；调用前先 countOf 确认够数 */
  take(id: number, n: number): void {
    const groups = [this.hotbar, this.storage];
    if (this.waistbagCapacity) groups.push(this.waistbag);
    for (const slots of groups) {
      const have = Math.min(n, slots.reduce((sum, stack) => sum + (stack?.id === id ? stack.count : 0), 0));
      this.removeFrom(slots, id, have);
      n -= have;
      if (n <= 0) return;
    }
  }

  /** 从背包（快捷栏优先）拿走 1 个列表里任意一种东西，返回拿走的 id；一个都没有返回 null */
  takeAny(ids: number[]): number | null {
    const groups = [this.hotbar, this.storage];
    if (this.waistbagCapacity) groups.push(this.waistbag);
    for (const slots of groups) {
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (s && ids.includes(s.id)) {
          const taken = s.id;
          s.count--;
          if (s.count <= 0) slots[i] = null;
          return taken;
        }
      }
    }
    return null;
  }

  /** 把背包里某种东西全清掉（CS 大赛进场/散场时清道具用），返回清掉的总数 */
  removeAll(id: number): number {
    let n = 0;
    const bag = this.waistbagCapacity ? this.waistbag.slice(0, this.waistbagCapacity) : [];
    for (const slots of [this.hotbar, this.storage, bag]) {
      for (let i = 0; i < slots.length; i++) {
        if (slots[i]?.id === id) { n += slots[i]!.count; slots[i] = null; }
      }
    }
    if (this.held?.id === id) { n += this.held.count; this.held = null; }
    return n;
  }

  /** 把现成的一摞东西还回背包（关面板时手上捏着的、收购箱不收的）：耐久、电脑编号都跟着走。
   *  老档里摞成一堆的独占格物品（电脑）整摞放进一个空格、或者并到另一堆同样的——一格一个地拆，格子不够就丢了 */
  giveBack(s: Stack): void {
    const max = stackMaxFor(s.id);
    if (s.count > max) {
      // 腰包只算穿在身上的那几格（没解锁的格子放了东西也看不见）
      const usable: [Slots, number][] = [[this.hotbar, this.hotbar.length], [this.storage, this.storage.length], [this.waistbag, this.waistbagCapacity]];
      for (const [slots, n] of usable) {
        const pile = slots.slice(0, n).find((x) => x && x !== s && x.id === s.id && x.count > max);
        if (pile) { pile.count += s.count; return; }
      }
      for (const [slots, n] of usable) {
        const i = slots.slice(0, n).findIndex((x) => !x);
        if (i >= 0) { slots[i] = s; return; }
      }
    }
    this.add(s.id, s.count, s.durability, s.pc);
  }

  /** 关面板时手上还捏着东西 → 塞回包里 */
  returnHeld(): void {
    if (this.held) {
      this.giveBack(this.held);
      this.held = null;
    }
  }

  /** 读档用：把一格放多了的独占格物品拆开（电脑 2026-12-13 起一格一台，老档里是摞在一起的）；
   *  背包塞不下的剩下的原样留着——放的时候一次放一台，不会丢 */
  splitOverfull(): void {
    const groups: Slots[] = [this.hotbar, this.storage];
    if (this.waistbagCapacity) groups.push(this.waistbag);
    for (const slots of groups) {
      for (const s of slots) {
        if (s?.id !== COMPUTER || s.count <= 1) continue;
        const extra = Math.min(s.count - 1, this.roomFor(COMPUTER));
        s.count -= extra;
        this.add(COMPUTER, extra, undefined, s.pc);
      }
    }
  }
}
