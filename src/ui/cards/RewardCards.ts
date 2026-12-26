/// <reference types="vite/client" />
import './cards.css';
import {
  CARDS,
  saleCents,
  total,
  COST,
  type CardWallet,
  type Hit,
  type Operation,
} from '../../../shared/rewardCards.mjs';
import { CardSession } from './CardSession';
import { accountWallet } from '../../core/walletSync';
import {
  basket,
  collection,
  detail,
  fmt,
  history,
  icon,
  price,
  rules,
  saleBasket,
  saleConfirm,
  shell,
  stage,
  sum,
} from './cardViews';

type Page = 'draw' | 'album' | 'trade' | 'sell';
export class RewardCards {
  private readonly root = document.createElement('div');
  private readonly main: HTMLElement;
  private readonly content: HTMLElement;
  private readonly shade: HTMLElement;
  private readonly popup: HTMLElement;
  private session!: CardSession;
  private ready = false;
  private busy = false;
  private page: Page = 'draw';
  private filter = -1;
  private hits: Hit[] = [];
  private selected = CARDS.map(() => 0);
  private messageTimer?: number;
  private stopWallet?: () => void;
  private oldFocus?: HTMLElement;
  private readonly guard = new MutationObserver(() => {
    this.root.inert = !!document.querySelector('#addict-lock,#addict-remind');
    if (!this.root.inert && document.activeElement === document.body) {
      (this.shade.hidden ? this.content : this.get('.rc-close')).focus({ preventScroll: true });
    }
  });

  constructor(
    private home: HTMLElement,
    private account?: string,
    private slot = 1,
    private onWallet?: (wallet: CardWallet) => void,
  ) {
    this.root.className = 'rc-game';
    this.root.setAttribute('aria-label', '权益卡');
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.innerHTML = shell(!!account);
    this.main = this.get('.rc-main');
    this.content = this.get('.rc-content');
    this.shade = this.get('.rc-shade');
    this.popup = this.get('.rc-popup');
    this.root.onclick = (e) => {
      if (e.target === this.shade) return this.hide();
      const button = (e.target as Element).closest('button');
      if (button && !button.disabled) this.click(button.dataset);
    };
    this.root.onkeydown = (e) => {
      if (e.key === 'Escape' && !e.repeat && !this.busy) {
        e.preventDefault();
        if (!this.shade.hidden) this.hide();
        else if (this.ready && this.page !== 'draw') this.navigate('draw');
        else this.exit();
      }
    };
    this.home.inert = true;
    this.guard.observe(document.body, { childList: true });
    document.body.append(this.root);
    void this.open();
  }

  private get<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.root.querySelector<T>(selector)!;
  }

  private async open() {
    this.ready = false;
    this.content.innerHTML = '<div class="rc-empty">正在打开卡册…</div>';
    this.content.focus();
    const session = new CardSession(
      this.account,
      () => this.tick(),
      (err) => this.error(err),
      this.slot,
      this.onWallet,
    );
    this.session = session;
    try {
      await session.start();
      if (!this.root.isConnected) return;
      this.ready = true;
      this.root.dataset.playing = '';
      this.navigate('draw');
      if (this.account) {
        this.stopWallet = accountWallet?.subscribe((wallet) => {
          session.wallet = wallet;
          if (this.page !== 'sell' || this.busy) return;
          this.refreshBasket();
          // 只修改预计余额，保留玩家勾选的卡、弹窗滚动位置和焦点。
          const label = this.popup.querySelector('[data-sale-next]');
          if (label && !this.shade.hidden) {
            const next = (Math.round(wallet.coins * 100) + saleCents(this.selected)) / 100;
            label.textContent = next > 1_000_000 ? '超出岛币上限' : fmt(next);
            this.get<HTMLButtonElement>('[data-act="confirm-sell"]').disabled = next > 1_000_000;
          }
        });
      }
    } catch (err) {
      this.error(err);
    }
  }

  private error(err: unknown) {
    if (!this.root.isConnected) return;
    this.stopWallet?.();
    this.ready = false;
    delete this.root.dataset.playing;
    this.session.close();
    this.hide();
    this.hits = [];
    this.selected.fill(0);
    this.content.innerHTML = `<div class="rc-empty"><span></span><button data-act="retry">重新读取卡册</button></div>`;
    this.get('.rc-empty span').textContent =
      err instanceof Error && /[\u4e00-\u9fff]/.test(err.message)
        ? err.message
        : '卡册连接中断，请重新读取并核对记录';
    this.get('[data-act="retry"]').focus();
  }

  private exit() {
    this.stopWallet?.();
    this.session.close();
    this.guard.disconnect();
    clearTimeout(this.messageTimer);
    this.root.remove();
    this.home.inert = false;
    this.home.querySelector<HTMLButtonElement>('[data-rewards]')?.focus({ preventScroll: true });
  }

  private tick() {
    if (!this.ready) return;
    const { state, tickets, countdown } = this.session;
    const write = (selector: string, text: string) => {
      const el = this.get(selector);
      if (el.textContent !== text) el.textContent = text;
    };
    write('[data-count]', fmt(tickets));
    write('[data-seconds]', String(countdown));
    write('[data-money]', fmt(state.balance));
    write('[data-found]', state.found.filter(Boolean).length + '/25');
    this.get('.rc-time em').style.width = this.session.progressPercent + '%';
    this.content.querySelectorAll<HTMLButtonElement>('[data-act="pull"]').forEach((b) => {
      b.disabled = this.busy || tickets < Number(b.dataset.n);
    });
  }

  private navigate(page: Page) {
    if (page === 'draw' && this.page === 'draw') this.hits = [];
    if (page !== this.page && (page === 'sell' || this.page === 'sell')) this.selected.fill(0);
    this.page = page;
    this.filter = -1;
    this.main
      .querySelectorAll<HTMLButtonElement>('.rc-nav button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.act === page)));
    this.render();
  }

  private render() {
    const selling = this.page === 'sell';
    const trading = this.page === 'trade' || selling;
    this.content.innerHTML =
      this.page === 'draw'
        ? stage(this.hits)
        : collection(this.session.state, this.filter, trading, this.selected, selling);
    if (trading) this.refreshBasket();
    this.tick();
    // 换页和筛选会替换原来聚焦的按钮，确保 Esc 仍由卡册处理。
    if (!this.root.contains(document.activeElement)) this.content.focus({ preventScroll: true });
  }

  private get destination() {
    return this.account ? '小岛' : '本地存档 ' + this.slot + ' 的';
  }

  private refreshBasket() {
    const { balance, owned } = this.session.state;
    this.get('.rc-checkout').innerHTML =
      this.page === 'sell'
        ? saleBasket(this.session.wallet.coins, this.selected, this.destination)
        : basket(balance, this.selected);
    for (const item of this.content.querySelectorAll<HTMLElement>('[data-card]')) {
      const id = Number(item.dataset.card);
      const count = this.selected[id];
      item.classList.toggle('rc-chosen', count > 0);
      item.querySelector('b')!.textContent = String(count);
      item.querySelector<HTMLButtonElement>('[data-act="minus"]')!.disabled = count === 0;
      item
        .querySelectorAll<HTMLButtonElement>('[data-act="plus"]')
        .forEach((b) => (b.disabled = count === owned[id]));
    }
  }

  private show(markup: string) {
    if (this.shade.hidden) this.oldFocus = document.activeElement as HTMLElement;
    this.popup.innerHTML = `<button class="rc-close" data-act="hide" aria-label="关闭">${icon('close')}</button>${markup}`;
    this.shade.hidden = false;
    this.main.inert = true;
    this.popup.scrollTop = 0;
    this.get('.rc-close').focus({ preventScroll: true });
  }
  private hide() {
    if (this.shade.hidden) return;
    this.shade.hidden = true;
    this.main.inert = false;
    (this.oldFocus?.isConnected ? this.oldFocus : this.content).focus({ preventScroll: true });
  }
  private toast(text: string) {
    const node = this.get('.rc-toast');
    node.textContent = text;
    node.hidden = false;
    clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => (node.hidden = true), 2600);
  }

  private confirm(n: 0 | 1 | 3) {
    const cost = n === 0 ? 0 : COST[n];
    const amount = total(this.selected);
    const left = this.session.state.balance + amount - cost;
    if (left < 0 || (!n && !amount)) return;
    this.show(`<h3>${n ? '兑换 ' + n + ' 次抽奖机会' : '存入含金量'}</h3>
      ${amount ? `<p>将消耗 ${sum(this.selected)} 张卡，存入 ${fmt(amount)} 含金量。已点亮的图鉴会保留，卡片无法取回。</p>` : ''}
      <p>${cost ? '扣除 ' + fmt(cost) + ' 后，' : ''}含金量余额为 <b>${fmt(left)}</b>。</p>
      <div class="rc-confirm"><button data-act="hide">取消</button>
        <button class="rc-cta" data-act="confirm" data-n="${n}">确认${n ? '兑换' : '存入'}</button></div>`);
  }

  private async perform(op: Operation) {
    this.busy = true;
    this.main.setAttribute('aria-busy', 'true');
    this.tick();
    try {
      const reply = await this.session.send(op);
      if (!this.ready || !this.root.isConnected) return;
      if (reply.error) {
        this.toast(reply.error);
      } else if (reply.drawn) {
        this.hits = reply.drawn;
      } else if (reply.soldCents) {
        this.selected.fill(0);
        this.toast('岛币 +' + price(reply.soldCents) + ' · 余额 ' + fmt(this.session.wallet.coins));
      } else if (op.kind === 'exchange') {
        this.selected.fill(0);
        this.toast((op.n ? '抽奖机会 +' + op.n : '已存入') + ' · 余额 ' + fmt(this.session.state.balance));
      }
      this.render();
      this.content.focus({ preventScroll: true });
    } catch (err) {
      this.error(err);
    } finally {
      this.busy = false;
      this.main.removeAttribute('aria-busy');
      this.tick();
    }
  }

  private click({ act, id: raw, n: count }: DOMStringMap) {
    if (this.busy) return;
    if (act === 'exit') return this.exit();
    if (act === 'retry') return void this.open();
    if (!this.ready) return;
    const id = Number(raw);
    const n = Number(count) as 0 | 1 | 3;
    const state = this.session.state;
    switch (act) {
      case 'draw':
      case 'trade':
      case 'sell':
      case 'album':
        return this.navigate(act);
      case 'help':
        return this.show(rules());
      case 'history':
        return this.show(history(state));
      case 'hide':
        return this.hide();
      case 'detail':
        return this.show(detail(state, id));
      case 'pull':
        if (n) void this.perform({ kind: 'draw', n });
        return;
      case 'filter':
        this.filter = id;
        return this.render();
      case 'buy':
        return this.confirm(n);
      case 'offer':
        return this.show(
          saleConfirm(this.session.wallet.coins, this.selected, this.destination, state.owned),
        );
      case 'confirm-sell':
        this.hide();
        return void this.perform({ kind: 'sell', selected: [...this.selected] });
      case 'confirm':
        this.hide();
        return void this.perform({ kind: 'exchange', n, selected: [...this.selected] });
      case 'repeat':
      case 'all':
      case 'clear':
        this.selected = state.owned.map((q, i) => {
          // 在分类下批量选售时，不要把屏幕外的其他类别一起卖掉。
          if (act === 'clear' || (this.page === 'sell' && this.filter >= 0 && CARDS[i].group !== this.filter))
            return 0;
          return act === 'all' ? q : Math.max(0, q - 1);
        });
        return this.refreshBasket();
      case 'minus':
      case 'plus':
        this.selected[id] = Math.min(
          state.owned[id],
          Math.max(0, this.selected[id] + (act === 'plus' ? 1 : -1)),
        );
        this.refreshBasket();
        if (!this.root.contains(document.activeElement)) this.content.focus({ preventScroll: true });
    }
  }
}
