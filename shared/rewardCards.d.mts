export const PERIOD: number;
export const COST: Record<1 | 3, number>;
export const CATEGORY: number[], TIERS: number[], MOON: number[], FRIENDS: number[], NUMBERS: number[];
export const GROUPS: string[];
export type Card = {
  id: number;
  group: number;
  value: number;
  priceCents: number;
  file: string;
  name: string;
  chance: number;
};
export const CARDS: Card[];
export type Album = {
  version: 1;
  rev: number;
  tickets: number;
  progress: number;
  balance: number;
  owned: number[];
  found: number[];
  recent: number[];
};
export type CardWallet = { coins: number; cardSaleId: number; walletRev?: number };
export type Session = {
  state: Album;
  token: string;
  opened: number;
  credited: number;
  localSales: Record<number, { id: number; cents: number }>;
};
export type Operation =
  | { kind: 'sync' }
  | { kind: 'draw'; n: 1 | 3 }
  | { kind: 'exchange'; n: 0 | 1 | 3; selected: number[] }
  | { kind: 'sell'; selected: number[] };
export type Request = Operation & { token: string; elapsed: number; rev: number };
export type Hit = { id: number; first: boolean };
export type Reply = {
  state?: Album;
  credited?: number;
  error?: string;
  drawn?: Hit[];
  wallet?: CardWallet;
  soldCents?: number;
};
export function fresh(): Album;
export function valid(s: unknown): s is Album;
export function total(counts: number[]): number;
export function saleCents(counts: number[]): number;
export function roll(random: (limit: number) => number): number;
export function openSession(previous: Session | null, token: string, now: number): Session;
export function apply(
  session: Session,
  request: Request,
  now: number,
  random: (limit: number) => number,
  credit?: (cents: number) => CardWallet | null,
): Reply;
