/** 本地三档与云端单档共用外观，各自保留读写规则。 */
import { firstCraft } from './FirstCraft';
import type { GameMode } from '../../player/stats/Health';
import { ISLAND_TYPES, type IslandType } from '../../config';
import { chooseMode } from './ModeSelect';
import { Home, menuButton } from '../theme/Home';
import { icon } from '../theme/icons';
import type { CardWallet } from '../../../shared/rewardCards.mjs';

async function openCards(home: Home, slot: number, account?: string, onWallet?: (wallet: CardWallet) => void) {
  const button = home.content.querySelector<HTMLButtonElement>('[data-rewards]')!;
  button.disabled = true;
  try {
    const { RewardCards } = await import('../cards/RewardCards');
    if (home.el.isConnected && !home.content.closest('[inert]')) new RewardCards(home.el, account, slot, onWallet);
  } catch {
    home.show('权益卡', 'spark', '<p>卡册加载失败，请检查网络并刷新重试。</p>');
  } finally {
    button.disabled = false;
  }
}

type Summary = { mode: GameMode; islandType?: IslandType };
type LocalSave = Summary & { slot: number };
function describe(save: Summary): string {
  const name = save.islandType ? ISLAND_TYPES[save.islandType]?.cn : undefined;
  return (name ?? '我的小岛') + ' · ' + (save.mode === 'survival' ? '生存' : '创造') + '模式';
}
function confirmAction(home: Home, title: string, warning: string, yes: string, run: () => void): void {
  const layer = home.show(
    title,
    'cube',
    `<p class="warning">${warning}</p>
    <div class="confirm-row"><button class="block" data-cancel>取消</button><button class="block red" data-confirm>${yes}</button></div>`,
  );
  layer.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = () => home.dismiss();
  const ok = layer.querySelector<HTMLButtonElement>('[data-confirm]')!;
  ok.onclick = () => {
    ok.disabled = true;
    run();
  };
}

export interface MenuActions {
  onContinue: (slot: number) => void;
  onHall: (slot: number) => void;
  onPickMode: (mode: GameMode) => void;
  onTutorial: (slot?: number) => void;
  onRestore: () => void;
  onDelete: (slot: number) => void;
}
interface LocalOptions {
  saves: LocalSave[];
  nextSlot: number | null;
  hall: boolean;
}

export class Menu {
  private home = new Home();
  private current?: LocalSave;
  constructor(
    private actions: MenuActions,
    private opts: LocalOptions,
  ) {
    this.current = opts.saves[0];
    this.render();
  }
  private render(): void {
    const { home, actions, current: s, opts } = this;
    home.profile(s ? '存档 ' + s.slot : '本地存档', () => this.manage());
    const newGame = () => chooseMode(home, false, actions.onPickMode);
    home.content.innerHTML = `<nav aria-label="主菜单">
      ${s ? menuButton('continue', '继续游戏', 'cube', describe(s)) : menuButton('new', '开始游戏', 'cube', '创建你的第一座小岛')}
      ${s && opts.hall ? menuButton('hall', '联机大厅', 'globe') : menuButton('manage', '存档管理', 'bag')}
      ${menuButton('rewards', '权益卡', 'spark')}
      ${menuButton('tutorial', '新手教程', 'book')}</nav>`;
    home.content.onclick = (e) => {
      const b = (e.target as Element).closest('button');
      if (!b) return;
      if (b.hasAttribute('data-rewards')) return void openCards(home, s?.slot ?? opts.nextSlot ?? 1);
      if (b.hasAttribute('data-manage')) this.manage();
      else if (b.hasAttribute('data-new')) newGame();
      else if (b.hasAttribute('data-tutorial')) firstCraft(home, () => actions.onTutorial(s?.slot), !!s);
      else if (s) {
        home.destroy();
        if (b.hasAttribute('data-hall')) actions.onHall(s.slot);
        else actions.onContinue(s.slot);
      }
    };
  }
  private manage(): void {
    const { home, actions, opts } = this;
    const layer = home.show(
      '本地存档',
      'bag',
      `
      ${opts.saves
        .map(
          (s) => `<div class="save-entry">
          <button class="mode-choice" aria-pressed="${this.current === s}" data-slot="${s.slot}">${icon('cube')}<span>存档 ${s.slot}${this.current === s ? ' · 当前' : ''}<small>${describe(s)}</small></span></button>
          <button class="quiet danger" data-del="${s.slot}" aria-label="删除存档 ${s.slot}">删除</button></div>`,
        )
        .join('')}
      ${opts.nextSlot !== null ? '<button class="block green" data-add>＋ 新建存档 ' + opts.nextSlot + '</button>' : ''}
      <button class="quiet" data-restore>从备份找回存档</button>`,
    );
    layer.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(
      (b) =>
        (b.onclick = () => {
          this.current = opts.saves.find((s) => s.slot === Number(b.dataset.slot));
          home.dismiss();
          this.render();
        }),
    );
    layer.querySelectorAll<HTMLButtonElement>('[data-del]').forEach(
      (b) =>
        (b.onclick = () => {
          const slot = Number(b.dataset.del);
          confirmAction(home, '删除存档 ' + slot, '小岛和物品将一起删除，无法撤销。', '确认删除', () =>
            actions.onDelete(slot),
          );
        }),
    );
    const add = layer.querySelector<HTMLButtonElement>('[data-add]');
    if (add) add.onclick = () => chooseMode(home, false, actions.onPickMode);
    layer.querySelector<HTMLButtonElement>('[data-restore]')!.onclick = () =>
      confirmAction(home, '找回存档', '找到的备份将覆盖对应的本地存档。', '恢复备份', actions.onRestore);
  }
}

export interface AccountMenuActions {
  onCardWallet: (wallet: CardWallet) => void;
  onContinue: () => void;
  onHall: () => void;
  onPickMode: (mode: GameMode) => void;
  onDelete: () => void;
  onTutorial: () => void;
  onLogout: () => void;
}
export class AccountMenu {
  constructor(
    actions: AccountMenuActions,
    opts: { name: string; save: Summary | null; creativeBlocked: boolean },
  ) {
    const { save, name, creativeBlocked } = opts;
    const home = new Home();
    const start = () => chooseMode(home, creativeBlocked, actions.onPickMode);
    home.profile(name, () => {
      const layer = home.show(
        '账号与存档',
        'avatar',
        `
        <div class="account-info"><b></b><p>${save ? describe(save) : '还没有存档'}</p></div>
        ${save ? '<button class="block green" data-continue>继续游戏</button>' : '<button class="block green" data-new>开始游戏</button>'}
        <button class="block" data-logout>退出登录</button>
        ${save ? '<div class="danger-row"><button class="quiet danger" data-restart>重新开档</button><button class="quiet danger" data-del>删除存档</button></div>' : ''}`,
      );
      layer.querySelector('b')!.textContent = name;
      layer.querySelector<HTMLButtonElement>('[data-logout]')!.onclick = actions.onLogout;
      if (!save) {
        layer.querySelector<HTMLButtonElement>('[data-new]')!.onclick = start;
        return;
      }
      layer.querySelector<HTMLButtonElement>('[data-continue]')!.onclick = () => {
        home.destroy();
        actions.onContinue();
      };
      layer.querySelector<HTMLButtonElement>('[data-restart]')!.onclick = () =>
        confirmAction(
          home,
          '重新开档',
          '这个账号只有一个存档。选择新模式后将覆盖当前小岛的全部进度，服务器只保留最近一次备份。',
          '继续选模式',
          start,
        );
      layer.querySelector<HTMLButtonElement>('[data-del]')!.onclick = () =>
        confirmAction(
          home,
          '删除存档',
          '这个账号的小岛、物品和进度将被永久删除，服务器也不会保留。',
          '确认删除',
          actions.onDelete,
        );
    });
    home.content.innerHTML = `<nav aria-label="主菜单">
      ${save ? menuButton('continue', '继续游戏', 'cube', describe(save)) + menuButton('hall', '联机大厅', 'globe') : menuButton('new', '开始游戏', 'cube', '创建你的第一座小岛')}
      ${menuButton('rewards', '权益卡', 'spark')}
      ${menuButton('tutorial', '新手教程', 'book')}
      ${creativeBlocked ? '<p class="account-note">家长已关闭创造模式</p>' : ''}</nav>`;
    home.content.onclick = (e) => {
      const b = (e.target as Element).closest('button');
      if (!b) return;
      if (b.hasAttribute('data-rewards')) return void openCards(home, 1, name, actions.onCardWallet);
      if (!save && b.hasAttribute('data-new')) {
        start();
        return;
      }
      if (b.hasAttribute('data-tutorial')) {
        firstCraft(home, actions.onTutorial, !!save);
        return;
      }
      home.destroy();
      if (save && b.hasAttribute('data-hall')) actions.onHall();
      else if (save) actions.onContinue();
    };
  }
}
