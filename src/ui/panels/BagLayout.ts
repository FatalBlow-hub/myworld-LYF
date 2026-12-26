/** 星辉行囊。左侧保留真实格位，右侧展示详情、角色或手动合成。 */
import { EAT_HP, STACK_MAX } from '../../config';
import type { Inventory } from '../../player/Inventory';
import { basics, prepareCraft, quickCraft } from '../../player/QuickCraft';
import { BLOCKS, type Stack, POTION_BREATH, WAISTBAG_SLOT, WAISTBAG_CAPACITY } from '../../world/blocks/Block';
import { fmtCoins } from '../../world/economy/Shop';
import type { Atlas } from '../../render/textures/Textures';
import { sprite } from '../../render/art/ItemArt';
import { panelTitle } from '../theme/panelTitle';
import { icon } from '../theme/icons';
import { skinButton } from '../theme/skin';
import { itemIcon } from '../hud/itemIcon';
import { bindingLabel } from '../account/Keymap';
import { isMobile } from '../touch/Platform';
import {
  category,
  describe,
  exchange,
  groups,
  sortBag,
  type Equipment,
  type BagActions,
  type Place,
} from './BagItems';

type Page = '物品' | '装备' | '合成' | '手动';
function div(cls: string) {
  const el = document.createElement('div');
  el.className = cls;
  return el;
}
function button(label: string, fn: () => void, cls = 'bag-control') {
  const b = document.createElement('button');
  b.className = cls;
  b.innerHTML = label;
  b.onclick = () => {
    b.blur();
    fn();
  };
  return b;
}
function image(url: string) {
  return '<img alt="" src="' + url + '">';
}

export function bagHeader(win: HTMLElement, title: string, close: () => void, split?: () => void) {
  const name = document.createElement('h2');
  name.textContent = title;
  const head = panelTitle(name, 'bag', close);
  const x = head.querySelector('button')!;
  if (split && isMobile()) head.insertBefore(button('分 1 个', split, 'split-one'), x);
  head.insertBefore(skinButton(), x);
  win.append(head);
  return head;
}

export class BagLayout {
  readonly main = div('bag-main');
  readonly pack = div('bag-pack');
  readonly equipment = div('bag-equipment');
  readonly manual = div('bag-manual');
  private detail = div('item-display');
  private quick = div('bag-recipes');
  private controls = div('bag-actions');
  private tabs = div('bag-filters');
  private used = div('bag-used');
  private money = div('bag-money');
  private status = div('bag-status');
  private page: Page = '物品';
  private byCount = false;
  private recipe = 0;
  private message = '';
  private selected: Place | undefined;
  private primary?: HTMLButtonElement;
  filter = 0;

  constructor(
    private inv: Inventory,
    private atlas: Atlas,
    head: HTMLElement,
    private refresh: () => void,
    private preview: (visible: boolean) => void,
    private focus: (index: number) => void,
    private openBook: () => void,
    private actions?: BagActions,
    private knows?: (out: number) => boolean,
  ) {
    head.querySelector('h2')!.after(this.used, this.money);
    const side = div('bag-side');
    side.append(this.detail, this.equipment, this.manual);
    this.status.setAttribute('role', 'status');
    this.pack.append(this.tabs, this.quick);
    this.main.append(this.pack, side, this.status);
    this.select('物品');
  }

  attachBar(bar: HTMLElement) {
    bar.append(this.controls);
  }

  get making() {
    return this.page === '合成';
  }
  get inspecting() {
    return this.page === '物品';
  }

  select(page: Page) {
    this.page = page;
    this.preview(page === '装备');
    this.equipment.hidden = page !== '装备';
    this.manual.hidden = page !== '手动';
    this.detail.hidden = page === '装备' || page === '手动';
    const quick = page === '合成';
    this.quick.hidden = !quick;
    this.tabs.hidden = quick;
    this.main.classList.toggle('making', quick);
    this.message = '';
    if (page !== '物品') this.filter = 0;
  }

  private go(page: Page) {
    this.select(page === this.page ? '物品' : page);
    this.refresh();
  }

  toggleCraft() {
    this.go('合成');
  }
  use() {
    this.primary?.click();
  }

  private hint() {
    const mobile = isMobile();
    if (this.page === '手动') return '按配方放好材料，点右边的成品取出';
    if (this.page === '装备') return '点物品拿起，再放入装备栏。剑和镐只在武器格生效';
    if (this.page === '合成') return '选择配方，按库存制作。完整配方请看制作手册';
    if (this.inv.held) return mobile ? '轻点放下 · 长按放一个' : '左键放下 · 右键放一个';
    return mobile
      ? '轻点拿起整摞 · 长按拿一半'
      : '左键拿起整摞 · 右键拿一半　' +
          bindingLabel('prevSlot').split('/')[0] +
          ' / ' +
          bindingLabel('nextSlot').split('/')[0] +
          ' 选格　Enter 使用　' +
          bindingLabel('split') +
          ' 分一个';
  }

  private toolbar() {
    const { storage } = this.inv;
    const tabs = groups.map((label, i) => {
      const b = button(label, () => {
        this.filter = i;
        const next = storage.findIndex((s) => s && (!i || category(s.id) === i));
        if (next !== -1) this.focus(next);
        else this.message = '储物格中暂无这类物品';
        this.refresh();
      });
      b.setAttribute('aria-pressed', String(i === this.filter));
      return b;
    });
    const sort = button(image(sprite('sort')) + '整理', () => {
      const selected = this.selected;
      const s = selected?.slots[selected.i];
      this.byCount = !this.byCount;
      sortBag(this.inv, this.byCount);
      if (selected?.slots === storage && s) this.focus(storage.indexOf(s));
      this.message = this.byCount ? '已按数量从多到少整理' : '已按物品类别整理';
      this.refresh();
    });
    sort.disabled = !!this.inv.held;
    sort.title = '按数量或类别整理储物格';
    this.tabs.replaceChildren(...tabs, sort);
    this.controls.replaceChildren();
    for (const [page, label] of [
      ['装备', '装备栏'],
      ['手动', '手动合成'],
      ['合成', '合成手册'],
    ] as const) {
      const b = button(
        page === this.page ? icon('bag') + '我的背包' : (page === '合成' ? icon('book') : '') + label,
        () => this.go(page),
      );
      b.setAttribute('aria-pressed', String(page === this.page));
      this.controls.append(b);
    }
    if (this.page === '合成') this.controls.prepend(button('全部配方', this.openBook));
  }

  private show(
    id: number | null,
    title: string,
    kind: string,
    stats: (string | number)[][],
    label: string,
    action?: () => void,
    tag = '',
  ) {
    const url = id !== null ? itemIcon(this.atlas, id) : sprite('pack');
    const banner = div('item-scene');
    banner.innerHTML = image(url) + '<i></i><i></i>';
    if (tag) {
      const badge = document.createElement('small');
      badge.textContent = tag;
      banner.append(badge);
    }
    const info = div('item-info');
    info.innerHTML =
      '<h3>' +
      title +
      '</h3><p>' +
      kind +
      '</p>' +
      stats.map(([key, value]) => '<div><span>' + key + '</span><b>' + value + '</b></div>').join('');
    this.primary = button((action ? image(url) : '') + label, () => action?.(), 'bag-primary');
    this.primary.disabled = !action;
    info.append(this.primary);
    this.detail.replaceChildren(banner, info);
  }

  private crafting() {
    const { inv, atlas } = this;
    this.quick.replaceChildren(
      ...basics.map((r, i) => {
        const [[id, count]] = r.needs;
        const b = button(
          image(itemIcon(atlas, r.out)) +
            '<span>' +
            BLOCKS[r.out].cn +
            ' × ' +
            r.outCount +
            '<small>' +
            image(itemIcon(atlas, id)) +
            BLOCKS[id].cn +
            ' × ' +
            count +
            '</small></span>',
          () => {
            this.recipe = i;
            this.refresh();
          },
          'bag-recipe',
        );
        b.setAttribute('aria-pressed', String(this.recipe === i));
        return b;
      }),
    );
    const r = basics[this.recipe];
    const [[id, count]] = r.needs;
    const n = inv.countOf(id) + (inv.held?.id === id ? inv.held.count : 0);
    const state = prepareCraft(inv, r.out, this.knows);
    const make = () => {
      this.message = quickCraft(inv, r.out, this.knows);
      this.refresh();
      this.flash();
    };
    this.show(
      r.out,
      BLOCKS[r.out].cn + ' × ' + r.outCount,
      '木作 · 基础配方',
      [
        [BLOCKS[id].cn + '库存', n],
        ['材料可做', Math.floor(n / count) + ' 次'],
      ],
      typeof state === 'string' ? state : '合成一次',
      typeof state === 'string' ? undefined : make,
    );
  }

  private flash() {
    if (!document.body.classList.contains('motion')) return;
    this.detail
      .querySelector('img')
      ?.animate?.([{ scale: '1' }, { scale: '1.15', filter: 'brightness(1.6)' }, { scale: '1' }], {
        duration: 380,
      });
  }

  private item(s: Stack, gear: Equipment | undefined) {
    const { inv, selected, actions } = this;
    const { id } = s,
      { kind, stats } = describe(s, gear);
    const held = !!inv.held;
    const bar = selected?.slots === inv.hotbar;
    const tag = held ? '已拿起' : bar ? '快捷栏 ' + (selected.i + 1) : '';
    const show = (label: string, fn?: () => void) => this.show(id, BLOCKS[id].cn, kind, stats, label, fn, tag);
    if (gear) {
      const capacity = WAISTBAG_CAPACITY[id] ?? 0;
      if (gear.at === WAISTBAG_SLOT && inv.waistbag.slice(capacity).some(Boolean)) {
        show('请先清空多余腰包格');
        return;
      }
      show('装备到' + gear.title.split('（')[0] + '格', () => {
        if ((held ? inv.held : selected?.slots[selected.i]) !== s) {
          this.refresh();
          return;
        }
        if (held && inv.armor[gear.at]?.id === id && s.count === 1 && inv.armor[gear.at]?.count === 1) {
          inv.held = inv.armor[gear.at];
          inv.armor[gear.at] = s;
        } else if (held) inv.click(inv.armor, gear.at, STACK_MAX, gear.fits);
        else if (selected) exchange(selected, inv.armor, gear.at);
        this.message = '已装备' + BLOCKS[id].cn;
        this.refresh();
        if (!inv.held && selected && !selected.slots[selected.i] && gear.at !== WAISTBAG_SLOT) {
          this.show(id, BLOCKS[id].cn, kind, stats, '查看装备栏', () => this.go('装备'), '已装备');
        }
        this.flash();
      });
    } else if (actions && (EAT_HP[id] || id === POTION_BREATH)) {
      show(id === POTION_BREATH ? '饮用一瓶' : '食用一个', () => {
        // 拿起后原格已空，仍可对手里这一摞使用详情页的食用按钮。
        if (held && inv.held === s) {
          const hand = [inv.held];
          actions.eat(hand, 0);
          inv.held = hand[0];
        } else if (!held && selected?.slots[selected.i] === s) actions.eat(selected.slots, selected.i);
        this.refresh();
      });
    } else if (held) {
      show('手动合成', () => this.go('手动'));
    } else if (selected) {
      const target = bar ? inv.storage : inv.hotbar;
      let i = target.findIndex((s) => !s);
      if (i < 0 && !bar) i = actions?.active() ?? 0;
      if (i < 0) {
        show('储物格已满');
        return;
      }
      const label = bar ? '收回背包' : target[i] ? '替换快捷栏第 ' + (i + 1) + ' 格' : '放入快捷栏';
      show(label, () => {
        exchange(selected, target, i);
        this.filter = 0;
        this.focus(i + (bar ? 0 : inv.storage.length));
        this.refresh();
      });
    }
  }

  update(selected: Place | undefined, armor: Equipment[]) {
    this.selected = selected;
    const { inv } = this;
    const s = inv.held ?? (selected ? selected.slots[selected.i] : null);
    this.used.textContent = inv.storage.filter(Boolean).length + ' / ' + inv.storage.length;
    this.money.innerHTML = icon('coin') + fmtCoins(this.actions?.coins() ?? 0);
    this.primary = undefined;
    this.toolbar();
    if (this.page === '合成') this.crafting();
    else if (this.inspecting) {
      if (s)
        this.item(
          s,
          armor.find((a) => a.fits(s.id)),
        );
      else
        this.show(
          null,
          '选择一件物品',
          '查看属性和用途',
          [
            ['储物空格', inv.storage.filter((x) => !x).length],
            ['已穿戴', inv.armor.filter(Boolean).length + ' 件'],
          ],
          '查看合成',
          () => this.go('合成'),
        );
    }
    this.status.textContent = this.message || this.hint();
    this.message = '';
  }
}
