/** 背包面板 — 按 9 打开：装备栏+3D 小人 / 2×2 合成（含拆解）/ 3×9 储物 / 快捷栏；对着工作台按 M 变成 3×3 大合成台。鼠标左键拿放，键盘 4/6 选格子、K 分一个 */

import { type Stack, BLOCKS, COMPUTER, LIQUID_FILL, WAISTBAG_CAPACITY, WAISTBAG_SLOT, isWornArmor } from '../../world/blocks/Block';
import { ARMOR_SLOTS, category, type BagActions } from './BagItems';
import { CraftMatch, matchCraft } from '../../world/recipes/Recipes';
import { scaleMismatchHint } from '../../world/recipes/craftHints';
import { isLockedMatch } from '../../world/recipes/manualLocks';
import { Atlas } from '../../render/textures/Textures';
import { Inventory, Slots, stackMaxFor } from '../../player/Inventory';
import { Controller } from '../../player/motion/Controller';
import { STACK_MAX, WAISTBAG } from '../../config';
import { CHARACTER_NAMES, CharacterKind } from '../../entities/creatures/Character';
import { CharacterPreview } from './CharacterPreview';
import { createHeldEl, bindSlot, renderStack } from '../hud/slots';
import { BagLayout, bagHeader } from './BagLayout';
import { creativePanel, outfitInfo } from './Catalog';

/** 面板要用的人物信息：现在是谁、点一下换成谁（存档由外面负责写） */
export interface AvatarHost {
  kind(): CharacterKind;
  swap(): void;
}

export class Panel {
  private el: HTMLDivElement;
  private win: HTMLDivElement;
  private layout?: BagLayout;
  actions?: BagActions;
  private enter = (e: KeyboardEvent) => {
    if (e.key==='Enter' && !e.repeat && e.target===document.body && this.visible && this.layout) {
      e.preventDefault();
      this.layout.use();
    }
  };
  private capacity = 0;
  private heldEl: HTMLDivElement;
  private resultEl: HTMLDivElement | null = null;
  private resultBadge: HTMLDivElement | null = null;
  /** 每个格子元素对应背包里哪组格子的哪一格 */
  private slotRefs: { el: HTMLDivElement; slots: Slots; i: number }[] = [];
  /** 键盘选中框停在第几格（储物 27 + 快捷栏 9 连成一条，共 36 格） */
  private sel = 0;
  /** 工作台模式：合成格是 3×3 的 craftBig 而不是背包里的 2×2
   *  benchMode：'none' = 背包 2×2；'table' = 普通/星空/黄金工作台（只能做道具配方）；
   *  'food' = 美食工作台（只能做美食配方） */
  private bigMode = false;
  private benchMode: 'none' | 'table' | 'food' = 'none';
  /** 装备栏旁边那个 3D 小人（懒建 WebGL 上下文，面板关了停渲染） */
  private preview = new CharacterPreview();
  visible = false;
  /** 合成格点不出东西时的提示（比如泡茶的瓶子和茶叶数量不一样多），由外面接到 HUD 上 */
  onNotice: ((text: string) => void) | null = null;
  /** 某个产物的做法学会了没有（没学会的配方锁着做不了，见 recipes/manualLocks.ts）；由 Game 接到手册上，没接等于不锁 */
  knowsRecipe: ((out: number) => boolean) | null = null;

  constructor(private inv: Inventory, private atlas: Atlas, private avatar?: AvatarHost) {
    this.el = document.createElement('div');
    this.el.className = 'inv-overlay';
    this.el.style.display = 'none';
    this.win = document.createElement('div');
    this.win.className = 'inv-window';
    this.win.setAttribute('role', 'dialog');
    const frame=document.createElement('div');
    frame.className='pack-frame';
    frame.append(this.win);
    this.el.appendChild(frame);
    this.el.classList.add('pack-overlay');
    this.heldEl = createHeldEl(this.el);
    // 点面板外的空白处也能关门（手机上没有 ESC 键）
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.close(); });
    document.body.appendChild(this.el);
  }

  /** 按模式重摆面板内容（普通背包 / 工作台 3×3） */
  private buildContent(): void {
    const win = this.win;
    win.innerHTML = '';
    win.scrollTop = 0;
    win.className = 'inv-window backpack';
    this.layout = undefined;
    const title = this.bigMode
      ? this.benchMode === 'food'
        ? '美食工作台'
        : '工作台'
      : this.inv.infinite
        ? '创造背包'
        : '我的背包';
    win.setAttribute('aria-label', title);
    const head=bagHeader(win, title, () => this.close(), this.inv.infinite ? undefined : () => this.splitBtn());
    const main = document.createElement('div');
    main.className = 'bench-body';
    this.capacity = this.inv.waistbagCapacity;
    this.slotRefs = [];
    this.resultEl = null;
    this.resultBadge = null;

    if (this.bigMode) {
      const craft = document.createElement('div');
      craft.className = 'craft-area';
      const grid = document.createElement('div');
      grid.className = 'craft-grid';
      grid.style.gridTemplateColumns = 'repeat(3, var(--cell))';
      this.inv.craftBig.forEach((_, i) => grid.appendChild(this.makeSlot(this.inv.craftBig, i)));
      craft.appendChild(grid);
      const arrow = document.createElement('span');
      arrow.className = 'craft-arrow';
      arrow.textContent = '➜';
      craft.appendChild(arrow);
      this.resultEl = this.makeResultSlot();
      craft.appendChild(this.resultEl);
      main.appendChild(craft);
    } else if (this.inv.infinite) {
      creativePanel(main,this.buildAvatar(),this.inv,this.atlas,()=>this.refresh());
    } else {
      win.classList.add('satchel');
      this.layout = new BagLayout(
        this.inv,
        this.atlas, head,
        () => this.refresh(),
        (visible) => (visible && this.avatar ? this.preview.start() : this.preview.stop()),
        index => { this.sel = index; },
        ()=>{this.close();this.actions?.book()},
        this.actions, this.recipeLock(),
      );
      this.buildSurvival(this.layout);
    }
    const creative = !this.bigMode && this.inv.infinite;
    const pack = creative ? document.createElement('div') : this.layout?.pack ?? main;
    if (creative) { pack.className = 'creative-slots'; main.append(pack); }
    pack.append(this.buildGrid(this.inv.storage, 9, 'storage'));
    const bar = document.createElement('div');
    bar.className = 'bag-caption';
    bar.textContent = '快捷栏';
    this.layout?.attachBar(bar);
    pack.append(bar, this.buildGrid(this.inv.hotbar, 9, 'hotbar'));
    if (this.layout && this.capacity > 0) {
      const title = document.createElement('div');
      title.className = 'bag-caption';
      title.textContent = '腰包 · ' + this.capacity + ' 格';
      pack.append(title, this.buildGrid(this.inv.waistbag, WAISTBAG.GRID_COLUMNS, 'waistbag', this.capacity));
    }
    win.append(this.layout?.main ?? main);
  }
  private buildSurvival(layout: BagLayout): void {
    const left = document.createElement('div');
    left.className = 'inv-left';
    const armorCol = document.createElement('div');
    armorCol.className = 'armor-col';
    for (const { at, fits, title } of ARMOR_SLOTS) {
      const s = this.makeSlot(this.inv.armor, at, fits);
      s.title = title;
      s.dataset.empty = title.split('（')[0];
      armorCol.appendChild(s);
    }
    left.appendChild(armorCol);
    left.appendChild(this.buildAvatar());
    const desc=document.createElement('div');
    desc.className='wear-info';
    left.querySelector('.avatar-col')!.append(desc);
    layout.equipment.appendChild(left);

    const craft = document.createElement('div');
    craft.className = 'craft-area';
    const grid = document.createElement('div');
    grid.className = 'craft-grid';
    for (let i = 0; i < 4; i++) grid.appendChild(this.makeSlot(this.inv.craftIn, i));
    craft.appendChild(grid);
    const arrow = document.createElement('span');
    arrow.className = 'craft-arrow';
    arrow.textContent = '➜';
    craft.appendChild(arrow);
    this.resultEl = this.makeResultSlot();
    craft.appendChild(this.resultEl);
    layout.manual.appendChild(craft);
  }

  /** 装备栏旁边的小人：3D 预览 + 下面一行「人物：谁」，点一下换另一个人 */
  private buildAvatar(): HTMLDivElement {
    const col = document.createElement('div');
    col.className = 'avatar-col';
    this.preview.armor=this.inv.armor; col.appendChild(this.preview.element);
    if (this.avatar) {
      this.preview.setKind(this.avatar.kind());
      const btn = document.createElement('button');
      btn.className = 'avatar-swap';
      const label = () => `人物：${CHARACTER_NAMES[this.avatar!.kind()]}`;
      btn.textContent = label();
      btn.title = '点一下换成另一个人物';
      btn.onclick = () => {
        this.avatar!.swap();
        this.preview.setKind(this.avatar!.kind());
        btn.textContent = label();
      };
      col.appendChild(btn);
      if (!this.layout) this.preview.start();
    }
    return col;
  }
  private buildGrid(slots: Slots, cols: number, cls: string, limit = slots.length): HTMLDivElement {
    const grid = document.createElement('div');
    grid.className = `inv-grid ${cls}`;
    grid.style.gridTemplateColumns = `repeat(${cols}, var(--cell))`;
    for (let i = 0; i < Math.min(slots.length, limit); i++) grid.appendChild(this.makeSlot(slots, i));
    return grid;
  }
  private makeSlot(slots: Slots, i: number, fits?: (id: number) => boolean): HTMLDivElement {
    const el = document.createElement('div');
    el.className = 'slotbox';
    const ref = { el, slots, i };
    // 点过哪格白框就停哪格：手机没有键盘选格，「分 1 个」按钮靠白框知道目标
    const markSel = () => {
      const idx = this.selRefs().indexOf(ref);
      if (idx >= 0) this.sel = idx;
    };
    const blocksBagChange=()=>{
      if(slots!==this.inv.armor || i!==WAISTBAG_SLOT) return false;
      const size=WAISTBAG_CAPACITY[this.inv.held?.id??0]??0;
      if(!this.inv.waistbag.slice(size,this.inv.waistbagCapacity).some(Boolean)) return false;
      this.onNotice?.('请先清空多余腰包格');
      return true;
    };
    bindSlot(el, () => {
      if (blocksBagChange()) return;
      if (this.layout?.making && slots===this.inv.hotbar) this.layout.select('物品');
      markSel();
      const stack = slots[i];
      if (this.layout?.filter && slots === this.inv.storage && stack && category(stack.id) !== this.layout.filter) {
        this.layout.filter = 0;
      }
      this.inv.click(slots, i, STACK_MAX, fits);
      this.refresh();
    }, () => {
      if (blocksBagChange()) return;
      markSel();
      this.inv.clickOne(slots, i, STACK_MAX, fits);
      this.refresh();
    });
    this.slotRefs.push(ref);
    return el;
  }

  /** 当前用的合成格：普通背包 2×2 / 工作台 3×3 */
  private craftGrid(): Slots {
    return this.bigMode ? this.inv.craftBig : this.inv.craftIn;
  }

  /** 合成结果格：能合成/拆解就显示产物，点一下拿走 */
  private makeResultSlot(): HTMLDivElement {
    const el = document.createElement('div');
    el.className = 'slotbox result';
    this.resultBadge = document.createElement('div');
    this.resultBadge.className = 'uncraft-badge';
    el.appendChild(this.resultBadge);
    const takeResult = () => {
      const m = this.currentMatch();
      if (m) {
        // 做法还没学会的配方（沙球 / 雪球）：材料摆对了也做不了，先学会手册那条
        if (isLockedMatch(m, this.recipeLock())) {
          this.onNotice?.(`这个做法还没学会：先捡到「${BLOCKS[m.gives[0][0]].cn}DIY手册」才能做`);
          return;
        }
        this.inv.craft(m, this.craftGrid());
        this.refresh();
        return;
      }
      // 结果格是空的还被点了，看看是哪种情况，说清楚差在哪：
      // ① 格子里有挨过打的盔甲（血量不满的盔甲拆不回材料）；② 「放几个出几个」的配方材料数量不一样多（比如 1 个瓶子 + 2 个茶叶）
      if (this.craftGrid().some(isWornArmor)) { this.onNotice?.('挨过打的盔甲拆不回材料（血量不满），满血的才能拆'); return; }
      const counts = this.gridCounts();
      const hint = counts.size ? scaleMismatchHint(counts, this.benchMode === 'food' ? 'food' : 'none') : null;
      if (hint) this.onNotice?.(hint);
    };
    bindSlot(el, takeResult, takeResult); // 右键/长按点结果格也是合成
    return el;
  }

  /** 合成格里每种东西各有几个 */
  private gridCounts(): Map<number, number> {
    const counts = new Map<number, number>();
    this.craftGrid().forEach((s) => {
      if (s) counts.set(s.id, (counts.get(s.id) ?? 0) + s.count);
    });
    return counts;
  }

  /** 配方锁怎么判：创造模式不锁（东西本来就能随便拿，合成只是玩）；生存模式问 Game 那边「这条做法学会了没有」 */
  private recipeLock(): ((out: number) => boolean) | undefined {
    return this.inv.infinite ? undefined : (this.knowsRecipe ?? undefined);
  }
  private currentMatch(): CraftMatch | null {
    const counts = this.gridCounts();
    if (counts.size === 0) return null;
    // 开过机的电脑放进合成格，不给拆解结果（拆成芯片和铁粒，它上面的存档就找不回来了；没开过机的新电脑照旧能拆）
    if (this.craftGrid().some((s) => s?.id === COMPUTER && !!s.pc)) return null;
    if (this.craftGrid().some(isWornArmor)) return null; // 挨过打的盔甲不给拆解结果（满血的照旧能拆回材料）
    if (this.craftGrid().some((s) => s && s.id in LIQUID_FILL) && this.craftGrid().filter(Boolean).length !== 1) return null;
    return matchCraft(counts, this.craftGrid(), this.benchMode === 'food' ? 'food' : 'none');
  }

  open(selected = 0): void {
    this.bigMode = false;
    this.benchMode = 'none';
    this.buildContent();
    this.visible = true;
    this.sel = this.inv.storage.length+selected;
    if (this.layout&&!this.selStack())this.sel=Math.max(0,this.selRefs().findIndex(r=>r.slots[r.i]));
    window.addEventListener('keydown',this.enter);
    this.el.style.display = 'flex';
    this.refresh();
  }

  /** 对着工作台按 M：打开 3×3 大合成台 */
  openTable(): void {
    this.bigMode = true;
    this.benchMode = 'table';
    this.buildContent();
    this.visible = true;
    this.sel = 0;
    this.el.style.display = 'flex';
    this.refresh();
  }

  /** 对着美食工作台按 M：打开 3×3 美食台（只认 bench:'food' 的配方） */
  openFoodTable(): void {
    this.bigMode = true;
    this.benchMode = 'food';
    this.buildContent();
    this.visible = true;
    this.sel = 0;
    this.el.style.display = 'flex';
    this.refresh();
  }

  close(): void {
    this.visible = false;
    this.preview.stop();
    window.removeEventListener('keydown',this.enter);
    this.inv.returnHeld();
    this.el.style.display = 'none';
    this.heldEl.style.display = 'none';
  }

  /** 键盘能选的格子：储物 27 + 快捷栏 9，按画面顺序连成一条 */
  private selRefs(): { el: HTMLDivElement; slots: Slots; i: number }[] {
    return this.slotRefs.filter((r) => r.slots === this.inv.storage || r.slots === this.inv.hotbar);
  }

  /** 面板开着时的键盘操作（9 / ESC 关门由 PanelStack 统一处理） */
  handleKeys(controller: Controller, tryMagic: (s: { id: number; count: number } | null) => boolean): void {
    if(this.layout&&controller.take('book'))this.layout.toggleCraft();
    if(this.layout?.making)return;
    if (controller.take('prevSlot')||controller.take('turnLeft')) this.moveSel(-1);
    if (controller.take('nextSlot')||controller.take('turnRight')) this.moveSel(1);
    if (controller.take('split')) this.splitSel();
    // 背包里也能用隐藏配方：白框停在 64 生肉上按 M 照样变铁粒
    if (controller.take('door') && tryMagic(this.selStack())) this.refresh();
  }

  moveSel(dir: number): void {
    const n = this.inv.storage.length + this.inv.hotbar.length;
    for(let step=0;step<n;step++){
      this.sel = (this.sel + dir + n) % n;
      const s=this.selStack();
      if(!this.layout?.filter||this.sel>=this.inv.storage.length||s&&category(s.id)===this.layout.filter)break;
    }
    this.refresh();
  }

  /** 键盘白框现在指着的那摞（储物栏/快捷栏），空格返回 null */
  selStack(): Stack | null {
    const r = this.selRefs()[this.sel];
    return r ? r.slots[r.i] : null;
  }

  /** 手机「分 1 个」按钮：手上捏着 → 优先放回白框那格，不行就找第一个能放的格子；空手 → 白框那摞分 1 个（同键盘 K） */
  splitBtn(): void {
    const h = this.inv.held;
    if (!h) return this.splitSel();
    if (h.id in LIQUID_FILL) return; // 液体容器整个走，不拆
    const refs = this.selRefs();
    const order = [refs[this.sel], ...refs.filter((r) => r !== refs[this.sel])];
    for (const r of order) {
      const t = r.slots[r.i];
      if (t && (t.id !== h.id || t.count >= stackMaxFor(h.id))) continue;
      if (t) t.count++;
      else r.slots[r.i] = { ...h, count: 1 };
      h.count--;
      if (h.count <= 0) this.inv.held = null;
      this.refresh();
      return;
    }
  }

  /** K：从选中这摞分 1 个出去 —— 先试右边，再左边，都不行就找背包里第一个能放的格子 */
  splitSel(): void {
    const refs = this.selRefs();
    const from = refs[this.sel];
    const s = from.slots[from.i];
    if (!s || s.id in LIQUID_FILL) return;
    // 格子能接 = 空的，或者是同类且没堆满
    const canTake = (slots: Slots, j: number) => {
      const t = slots[j];
      return !t || (t.id === s.id && t.count < stackMaxFor(s.id));
    };
    const put = (slots: Slots, j: number): boolean => {
      if (!canTake(slots, j)) return false;
      const t = slots[j];
      if (t) t.count++;
      else slots[j] = { ...s, count: 1 };
      s.count--;
      if (s.count <= 0) from.slots[from.i] = null;
      this.refresh();
      return true;
    };
    // 旁边 = 同一行的右一格、左一格（行尾不算有右边）
    if (from.i % 9 !== 8 && put(from.slots, from.i + 1)) return;
    if (from.i % 9 !== 0 && put(from.slots, from.i - 1)) return;
    // 旁边都占了 → 整个背包从头找第一个能放的格子（跳过自己这格）
    for (const r of refs) {
      if (r !== from && put(r.slots, r.i)) return;
    }
  }

  /** 把所有格子的图标和数量刷新一遍，顺便画上键盘选中框（创造模式不画数量） */
  refresh(): void {
    if (this.layout && this.capacity !== this.inv.waistbagCapacity) {
      this.buildContent();
      this.layout.select('装备');
    }
    const hide = this.inv.infinite;
    const desc=this.layout?.equipment.querySelector<HTMLElement>('.wear-info');
    if(desc)outfitInfo(this.inv,desc);
    this.layout?.update(this.selRefs()[this.sel], ARMOR_SLOTS);
    this.slotRefs.forEach(({ el, slots, i }) => {
      const stack = slots[i];
      if(slots===this.inv.storage)el.classList.toggle('faded',!!(stack&&this.layout?.filter&&category(stack.id)!==this.layout.filter));
      if (slots !== this.inv.armor) el.title = stack ? BLOCKS[stack.id].cn : '';
      renderStack(el, stack, this.atlas, hide);
    });
    this.selRefs().forEach((r, idx) => r.el.classList.toggle('sel', idx === this.sel));
    if (this.resultEl) {
      const m = this.currentMatch();
      const locked = isLockedMatch(m, this.recipeLock());
      // 拆解显示第一个产物 + ↩ 角标；合成显示成品；做法没学会的（锁着的）产物压暗 + 🔒 角标
      renderStack(
        this.resultEl,
        m ? { id: m.gives[0][0], count: m.uncraft ? 0 : m.gives[0][1] } : null,
        this.atlas,
        hide,
      );
      // renderStack 每次都清空整格，角标会跟着被清掉——画完得把它放回去，不然 ↩ / 🔒 永远显示不出来
      this.resultEl.appendChild(this.resultBadge!);
      this.resultBadge!.textContent = m?.uncraft ? '↩' : locked ? '🔒' : '';
      this.resultEl.classList.toggle('locked', locked);
    }
    if (this.inv.held) {
      renderStack(this.heldEl, this.inv.held, this.atlas, hide);
      this.heldEl.style.display = 'block';
    } else {
      this.heldEl.style.display = 'none';
    }
  }
}
