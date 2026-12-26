import {
  apply,
  openSession,
  PERIOD,
  valid,
  type Album,
  type CardWallet,
  type Operation,
  type Reply,
  type Request,
} from '../../../shared/rewardCards.mjs';
import { CARD_STORAGE, creditLocalCards, localWallet, readCardSession } from '../../core/cardWallet';
import { readSave } from '../../core/Save';

// 立即退出再进入时，先让上一局的最后一次进度提交完成，再换会话令牌。
let saving: Promise<void> | undefined;

async function cloud(account: string, action: Request | { kind: 'open' }) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 12000);
  try {
    const response = await fetch('/api/reward-cards', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...action, account }),
      signal: ctrl.signal,
    });
    const data: Reply & { token?: string } = await response.json();
    if (!valid(data.state)) throw new Error(data.error || '读取卡册失败，请重新进入');
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

// 显示中的计时基于单调时钟。向服务端发本次累计值而非时间差，切后台和手动退出可以重复提交。
export class CardSession {
  private time = 0;
  private since: number | null = null;
  private credited = 0;
  private token = '';
  private readonly events = new AbortController();
  private interval?: number;
  private syncing = false;
  private lastSave = 0;
  private closed = false;
  state!: Album;
  wallet: CardWallet = { coins: 0, cardSaleId: 0 };

  constructor(
    private account: string | undefined,
    private update: () => void,
    private failed: (error: unknown) => void,
    private slot = 1,
    private onWallet?: (wallet: CardWallet) => void,
  ) {}

  private updateWallet(wallet: CardWallet) {
    if ((wallet.walletRev ?? 0) < (this.wallet.walletRev ?? 0)) return;
    this.wallet = wallet;
    if (this.account && !this.closed) this.onWallet?.(wallet);
  }

  async start() {
    if (this.account) {
      await saving;
      if (this.closed) return;
      const data = await cloud(this.account, { kind: 'open' });
      if (!data.token || !data.state) throw new Error('无法打开云端卡册');
      this.token = data.token;
      this.state = data.state;
      if (data.wallet) this.updateWallet(data.wallet);
    } else {
      const token = crypto.getRandomValues(new Uint32Array(4)).join('-');
      const session = openSession(readCardSession(), token, Date.now());
      this.updateWallet(localWallet(this.slot, readSave(this.slot), session));
      localStorage.setItem(CARD_STORAGE, JSON.stringify(session));
      this.token = token;
      this.state = session.state;
    }
    if (this.closed) return;
    const { signal } = this.events;
    document.addEventListener('visibilitychange', this.visibility, { signal });
    window.addEventListener('pagehide', this.pause, { signal });
    window.addEventListener('pageshow', this.visibility, { signal });
    const guard = new MutationObserver(this.visibility);
    guard.observe(document.body, { childList: true });
    signal.addEventListener('abort', () => guard.disconnect());
    this.visibility();
    this.interval = window.setInterval(() => {
      if (this.since === null) return;
      this.update();
      if (!this.syncing && (this.elapsed - this.lastSave >= 6000 || this.pending >= PERIOD)) {
        void this.sync();
      }
    }, 200);
  }

  private get elapsed() {
    return Math.floor(this.time + (this.since === null ? 0 : performance.now() - this.since));
  }

  private get pending() {
    return this.state.progress + Math.max(0, this.elapsed - this.credited);
  }

  get countdown() {
    return Math.ceil((PERIOD - (this.pending % PERIOD)) / 1000);
  }

  get progressPercent() {
    return ((this.pending % PERIOD) * 100) / PERIOD;
  }

  get tickets() {
    return this.state.tickets + Math.floor(this.pending / PERIOD);
  }

  private pause = () => {
    if (this.since === null) return;
    this.time += performance.now() - this.since;
    this.since = null;
    saving = this.sync();
  };

  private visibility = () => {
    if (document.hidden || document.querySelector('#addict-lock,#addict-remind')) this.pause();
    else if (!this.closed && this.since === null) this.since = performance.now();
  };

  private async sync() {
    this.syncing = true;
    try {
      await this.send({ kind: 'sync' });
    } catch (err) {
      if (!this.closed) this.failed(err);
    } finally {
      this.syncing = false;
    }
  }

  async send(op: Operation): Promise<Reply> {
    const request = { ...op, rev: this.state.rev, elapsed: this.elapsed, token: this.token };
    let reply: Reply;
    if (this.account) {
      reply = await cloud(this.account, request);
    } else {
      const session = readCardSession();
      if (!session || !valid(session.state)) throw new Error('无法读取本地卡册');
      reply = apply(
        session,
        request,
        Date.now(),
        (limit) => Math.floor(Math.random() * limit),
        (cents) => creditLocalCards(this.slot, readSave(this.slot), session, cents),
      );
      if (reply.state) localStorage.setItem(CARD_STORAGE, JSON.stringify(session));
    }
    if (!reply.state || reply.credited === undefined) throw new Error(reply.error || '请重新打开卡册');
    if (reply.wallet) this.updateWallet(reply.wallet);
    // 较早发出的进度响应可能晚于抽卡结果返回。
    if (reply.state.rev >= this.state.rev && reply.credited >= this.credited) {
      this.state = reply.state;
      this.credited = reply.credited;
      this.lastSave = request.elapsed;
      if (!this.closed) this.update();
    }
    return reply;
  }

  close() {
    this.closed = true;
    this.events.abort();
    clearInterval(this.interval);
    this.pause();
  }
}
