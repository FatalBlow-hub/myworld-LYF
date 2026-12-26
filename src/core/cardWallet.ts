import type { CardWallet, Session } from '../../shared/rewardCards.mjs';
import type { SaveData } from './Save';

export const CARD_STORAGE = 'bw_reward_cards_v1';
export function readCardSession(): Session | null {
  const raw = localStorage.getItem(CARD_STORAGE);
  return raw === null ? null : JSON.parse(raw);
}

// 本地卡册和小岛分开保存。扣卡和待入账金额一次写进卡册，避免两次写入之间刷新丢钱。
// 小岛保存已计入的流水号，再次开局只需合并还没记过的收入。本机流水为负值，云端为正。
export function localWallet(slot: number, save?: SaveData | null, session?: Session | null): CardWallet {
  const base = { coins: save?.coins ?? 0, cardSaleId: save?.cardSaleId ?? 0 };
  const receipt = session?.localSales?.[slot];
  if (!receipt || receipt.id === base.cardSaleId) return base;
  return { coins: (Math.round(base.coins * 100) + receipt.cents) / 100, cardSaleId: receipt.id };
}

export function creditLocalCards(
  slot: number,
  save: SaveData | null,
  session: Session,
  cents: number,
): CardWallet | null {
  const wallet = localWallet(slot, save, session);
  const coins = (Math.round(wallet.coins * 100) + cents) / 100;
  if (coins > 1_000_000) return null;
  const prior = session.localSales[slot];
  const pending = prior && prior.id !== save?.cardSaleId ? prior.cents : 0;
  const cardSaleId = -(session.state.rev + 1);
  session.localSales[slot] = { id: cardSaleId, cents: pending + cents };
  return { coins, cardSaleId };
}

export function forgetLocalSales(slot: number) {
  const session = readCardSession();
  if (!session?.localSales?.[slot]) return;
  delete session.localSales[slot];
  localStorage.setItem(CARD_STORAGE, JSON.stringify(session));
}
