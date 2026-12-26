import type { CardWallet } from '../../shared/rewardCards.mjs';
import { SAVE } from '../config/scenes';

type Receipt = { seq: number; netCents: number };
type Snapshot = CardWallet & { receipt?: Receipt };
type Listener = (wallet: CardWallet) => void;
const cents = (amount: number) => Math.round(amount * 100);

/** 账号级岛币。不改本机多槽位的存档逻辑。每次打开页面换一个独立的收支编号。 */
export class WalletSync {
  private readonly source = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  private seq = 0;
  private netCents = 0;
  private receipt: Receipt = { seq: 0, netCents: 0 };
  private listeners = new Set<Listener>();
  private readCoins?: () => number;
  private reading = false;
  private again = false;

  constructor(
    readonly account: string,
    private wallet: CardWallet,
  ) {}

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    listener(this.wallet);
    return () => this.listeners.delete(listener);
  }

  enterIsland(read: () => number, update: Listener) {
    // 开局后主菜单已销毁，释放它持有的那份存档。
    this.listeners.clear();
    this.readCoins = read;
    // 新建小岛或主动重新开档时，需要先记下游戏对初始余额的调整。
    this.capture();
    this.listeners.add(update);
  }

  // 只累加本页面实际发生的收支，服务器刚刚同步来的岛币不能再次上报。
  private capture() {
    if (!this.readCoins) return;
    const coins = this.readCoins();
    const diff = cents(coins) - cents(this.wallet.coins);
    if (!diff) return;
    this.netCents += diff;
    this.seq++;
    this.wallet = { ...this.wallet, coins };
  }

  change() {
    this.capture();
    return { account: this.account, source: this.source, seq: this.seq, netCents: this.netCents };
  }

  accept(snapshot: Snapshot) {
    const { walletRev = 0, coins, cardSaleId, receipt } = snapshot;
    if (!Number.isFinite(coins) || walletRev < (this.wallet.walletRev ?? 0)) return;
    if (receipt && (receipt.seq < this.receipt.seq || receipt.seq > this.seq)) return;
    this.capture();
    if (receipt) this.receipt = receipt;
    // 服务器余额已包含回执确认的收支。只补还在上传或尚未保存的收支。
    const pending = this.netCents - this.receipt.netCents;
    const next = Math.max(0, cents(coins) + pending) / 100;
    if (
      next === this.wallet.coins &&
      cardSaleId === this.wallet.cardSaleId &&
      walletRev === this.wallet.walletRev
    )
      return;
    this.wallet = { coins: next, cardSaleId, walletRev };
    for (const listener of this.listeners) listener(this.wallet);
  }

  // 合并连续通知。读余额途中又有新交易，完成后再读一次，避免错过最后一笔。
  async refresh() {
    if (this.reading) {
      this.again = true;
      return;
    }
    this.reading = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), SAVE.WALLET_TIMEOUT_MS);
    try {
      const response = await fetch('/api/game/config?source=' + this.source, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) return;
      const state = await response.json();
      if (state.account === this.account && state.receipt) this.accept(state);
    } catch {
      /* 下一次联网、恢复前台或自动存档都会补读 */
    } finally {
      clearTimeout(timeout);
      this.reading = false;
      if (this.again) {
        this.again = false;
        void this.refresh();
      }
    }
  }
}

export let accountWallet: WalletSync | undefined;

export function connectWallet(account: string, initial: CardWallet) {
  const wallet = (accountWallet = new WalletSync(account, initial));
  const resume = () => {
    if (!document.hidden) void wallet.refresh();
  };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', resume);
  return wallet;
}

export async function uploadSave(url: string, save: object) {
  const wallet = accountWallet;
  const body = JSON.stringify({ ...save, walletChange: wallet?.change() });
  const response = await fetch(url, { method: 'POST', body });
  if (!wallet || !response.ok) return;
  const data = await response.json();
  if (data.wallet?.receipt) wallet.accept(data.wallet);
}
