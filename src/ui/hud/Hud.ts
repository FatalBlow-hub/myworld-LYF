/** HUD — 准星、挖掘进度、血条、氧气、快捷栏（显示背包里真实的东西）、提示消息 */

import { Action, HEALTH, HUNGER, ISLAND_TYPES, IslandType } from '../../config';
import { BLOCKS } from '../../world/blocks/Block';
import { fmtCoins } from '../../world/economy/Shop';
import { Atlas } from '../../render/textures/Textures';
import { Inventory } from '../../player/Inventory';
import { NetStatus } from '../../net/Protocol';
import { isTipsOn } from '../account/Settings';

import { icon, drawIcons } from '../theme/icons';
import { bindingLabel, ACTION_LABEL } from '../account/Keymap';
import type { Controller } from '../../player/motion/Controller';
import { renderStack } from './slots';
import { HeartMeter } from './HeartMeter';
import { isMobile } from '../touch/Platform';

/** 饥饿值保留半格前景。 */
function hungerMeter(value: number, max: number): string {
  const svg = icon('meat');
  return Array.from({ length: max }, (_, i) => {
    const fill = Math.max(0, Math.min(1, value - i));
    if (fill === 1) return '<span>' + svg + '</span>';
    return `<span class="empty">${svg}<b style="clip-path:inset(0 ${100 - fill * 100}% 0 0)">${svg}</b></span>`;
  }).join('');
}

export class Hud {
  private root = document.getElementById('hud')!;
  readonly hearts = new HeartMeter(document.getElementById('hearts')!);
  private oxygenEl = document.getElementById('oxygen')!;
  private hungerEl = document.getElementById('hunger')!;
  private coinsEl = document.getElementById('coins')!;
  private netEl = document.getElementById('net-status')!;
  private visitEl = document.getElementById('visit-owner')!;
  private dateEl = document.getElementById('game-date')!;
  private arenaEl: HTMLElement | null = null;
  private csStateEl: HTMLElement | null = null;
  private netStatus: NetStatus = 'disconnected';
  private onlineList: string[] = [];
  private hotbarEl = document.getElementById('hotbar')!;
  private messageEl = document.getElementById('message')!;
  private pausedEl = document.getElementById('paused')!;
  private minebarEl = document.getElementById('minebar')!;
  private minefillEl = document.getElementById('minefill')!;
  private slotEls: HTMLElement[] = [];
  private lastHotbarSig = '';
  private lastHunger = -1;
  private msgTimer = 0;
  private noticeTimer = 0;

  /** 直接点快捷栏格子选中它（手机上比用 ◀▶ 一格格挪快得多）；由 Game 接线 */
  onSlotPick: ((index: number) => void) | null = null;

  /** 快捷栏 9 个空格子开局，装什么显示什么；hideCount=创造模式不显示数量 */
  constructor(
    private showHealth: boolean,
    private atlas: Atlas,
    private hideCount: boolean,
    controller: Controller,
    private panelOpen: () => boolean,
  ) {
    drawIcons(this.root);
    this.root.style.display = 'block';
    const stats = document.getElementById('stats')!;
    stats.hidden = !showHealth;
    // 触屏沿用旧版左上状态区，跟随余额行自动排开，避免遮住吃、包键。
    if (isMobile()) this.root.querySelector('.balance')!.after(stats, this.oxygenEl);
    this.renderNetStatus();
    this.syncKeys();
    const tap = (action: Action) => {
      controller.press(action);
      controller.release(action);
    };
    this.root.querySelectorAll<HTMLButtonElement>('[data-hud]').forEach((button) => {
      const action = button.dataset.hud as Action;
      button.onclick = () => {
        button.blur();
        if (this.pausedEl.contains(button) && action !== 'pause' && action !== 'save') tap('pause');
        tap(action);
      };
    });
    this.hotbarEl.replaceChildren();
    for (let i = 0; i < 9; i++) {
      const slot = document.createElement('button');
      slot.className = 'slot';
      slot.onclick = () => {
        slot.blur();
        this.onSlotPick?.(i);
      };
      this.hotbarEl.append(slot);
      this.slotEls.push(slot);
    }
  }

  syncKeys(): void {
    const hint = document.getElementById('key-hint')!;
    hint.hidden = !isTipsOn();
    hint.querySelectorAll('kbd').forEach((k) => (k.textContent = bindingLabel(k.dataset.key as Action)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-hud]').forEach((btn) => {
      const key = btn.dataset.hud as Action;
      btn.title = `${btn.getAttribute('aria-label') ?? ACTION_LABEL[key]} · ${bindingLabel(key)}`;
    });
  }

  selectSlot(index: number): void {
    this.slotEls.forEach((el, i) => {
      el.classList.toggle('active', i === index);
      el.setAttribute('aria-pressed', String(i === index));
    });
    document.getElementById('held-label')!.textContent = this.slotEls[index]?.title ?? '';
  }

  /** 只有选中项或物品变化时才重画。 */
  refreshHotbar(inv: Inventory, selected: number): void {
    const sig = inv.hotbar.map((s) => (s ? `${s.id}:${s.count}:${s.durability}` : '_')).join(',') + '|' + selected;
    if (sig === this.lastHotbarSig) return;
    this.lastHotbarSig = sig;
    inv.hotbar.forEach((stack, i) => {
      const el = this.slotEls[i];
      el.title = stack ? BLOCKS[stack.id].cn : '';
      el.setAttribute('aria-label', `第 ${i + 1} 格 · ${el.title || '空'}`);
      renderStack(el, stack, this.atlas, this.hideCount);
    });
    this.selectSlot(selected);
  }

  /** 挖掘进度 0~1，0 隐藏进度条 */
  setProgress(p: number): void {
    if (p <= 0) {
      this.minebarEl.style.display = 'none';
      return;
    }
    this.minebarEl.style.display = 'block';
    this.minefillEl.style.width = `${Math.min(100, p * 100)}%`;
  }

  update(dt: number, hp: number, oxygen: number, hunger = HUNGER.MAX): void {
    if (this.showHealth) {
      this.hearts.set(hp);
      if (hunger !== this.lastHunger) {
        this.lastHunger = hunger;
        this.hungerEl.innerHTML = hungerMeter(hunger, HUNGER.MAX);
      }
      if (oxygen < HEALTH.OXYGEN_MAX) {
        const bubbles = Math.ceil((oxygen / HEALTH.OXYGEN_MAX) * 10);
        this.oxygenEl.textContent = '●'.repeat(bubbles) + '○'.repeat(10 - bubbles);
      } else {
        this.oxygenEl.textContent = '';
      }
    }
    if (this.msgTimer > 0) {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.messageEl.textContent = '';
    }
  }

  /** 刷新岛币余额显示（🪙 图标 + 数字） */
  setCoins(n: number): void {
    this.coinsEl.textContent = fmtCoins(n) + ' 岛币';
  }

  /** 刷新左上角的日期 + 季节（跨天、睡醒、读档时调） */
  setDate(text: string): void {
    document.getElementById('season')!.hidden = !text.startsWith('☀');
    this.dateEl.textContent = text.replace(/^☀️?\s*/, '');
  }

  /** CS 大赛状态条：第几局 / 比分 / CS 币 / 当前阶段（传 null 收起） */
  setCsState(text: string | null): void {
    if (!this.csStateEl) {
      const el = document.createElement('div');
      el.id = 'cs-state';
      el.style.cssText =
        'position:absolute;top:10px;left:50%;transform:translateX(-50%);' +
        'font-size:16px;font-weight:bold;color:#8fe8ff;text-shadow:1px 1px 3px #000;display:none;';
      this.root.appendChild(el);
      this.csStateEl = el;
    }
    if (text === null) {
      this.csStateEl.style.display = 'none';
      return;
    }
    this.csStateEl.style.display = 'block';
    this.csStateEl.textContent = text;
  }

  /** 竞技场倒计时：传秒数显示在顶部正中，传 null 收起（大厅/岛上不显示） */
  setArenaTimer(sec: number | null): void {
    if (!this.arenaEl) {
      const el = document.createElement('div');
      el.id = 'arena-timer';
      el.style.cssText =
        'position:absolute;top:10px;left:50%;transform:translateX(-50%);' +
        'font-size:20px;font-weight:bold;color:#ffd24a;text-shadow:1px 1px 3px #000;display:none;';
      this.root.appendChild(el);
      this.arenaEl = el;
    }
    if (sec === null) {
      this.arenaEl.style.display = 'none';
      return;
    }
    this.arenaEl.style.display = 'block';
    this.arenaEl.textContent = `⏳ ${sec} 秒`;
  }

  /** force=必须显示（玩家自己选的手册提示这种），普通提示语会被设置里的开关拦掉 */
  showMessage(text: string, seconds = 2.5, force = false): void {
    if (!force && !isTipsOn()) return;
    // 面板打开时世界和 HUD 计时均会停下。交易、合成等反馈需在弹窗上方独立消退。
    if (this.pausedEl.style.display === 'flex' || this.panelOpen()) {
      const notice = document.getElementById('panel-notice')!;
      notice.textContent = text;
      clearTimeout(this.noticeTimer);
      this.noticeTimer = window.setTimeout(() => (notice.textContent = ''), seconds * 1000);
      return;
    }
    this.messageEl.textContent = text;
    this.msgTimer = seconds;
  }

  /** 开局专属岛屿欢迎提示 */
  showIslandGreeting(islandType: IslandType): void {
    this.showMessage(`你来到了${ISLAND_TYPES[islandType].cn}！`);
  }

  /** 进出大厅场景提示 */
  showHallSwitch(inHall: boolean, islandType: IslandType): void {
    this.showMessage(inHall ? '来到大厅' : `回到自己的岛（${ISLAND_TYPES[islandType].cn}）`);
  }

  setPaused(paused: boolean, scene: string): void {
    const hall = this.pausedEl.querySelector('button[data-hud="hall"]')!;
    hall.textContent =
      scene === 'arena' || scene === 'cs'
        ? '退出比赛'
        : scene === 'hall' || scene === 'void'
          ? '回到小岛'
          : '前往大厅';
    this.pausedEl.style.display = paused ? 'flex' : 'none';
    for (const child of this.root.children) {
      if (child !== this.pausedEl && child instanceof HTMLElement) child.inert = paused;
    }
  }

  /** 串门时挂上「参观 XX 的岛」常驻标签；回大厅/回自己岛传 null 摘掉 */
  setVisitOwner(name: string | null): void {
    this.setVisitLabel(name ? `🏝 参观 ${name} 的岛 · 按 ${bindingLabel('hall')} 回大厅` : '');
  }

  /** 串门标签自定义文案：岛主迎客（🏠 XX 在你家做客）、快照降级（本人走了）等场景用 */
  setVisitLabel(text: string): void {
    this.visitEl.textContent = text;
  }

  /** 更新联机连接状态与在线名单（固定位置状态灯：绿=已连接、黄=重连中、红=已断开） */
  setNetState(status: NetStatus, online?: string[]): void {
    this.netStatus = status;
    if (online) this.onlineList = online;
    this.renderNetStatus();
  }

  private renderNetStatus(): void {
    if (this.netStatus === 'connected') {
      const count = this.onlineList.length;
      const suffix = count > 0 ? ` ${count} 人在线` : '';
      this.netEl.textContent = `●${suffix || ' 已连接'}`;
      this.netEl.style.color = '#a9ed86';
      this.netEl.title = count > 0 ? `在线：${this.onlineList.join('、')}` : '已连接';
    } else if (this.netStatus === 'reconnecting') {
      this.netEl.textContent = '○ 重连中';
      this.netEl.style.color = '#ffd54a';
      this.netEl.title = '正在尝试重连服务器…';
    } else {
      this.netEl.textContent = '● 已断开';
      this.netEl.style.color = '#ffa391';
      this.netEl.title = '未连接服务器';
    }
  }
}
