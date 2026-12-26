/** 只在内存库里跑，覆盖登录玩家的存档写回和读档。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { attachGameState } from '../server/gamestate.mjs';
import { validWalletChange } from '../server/walletSync.mjs';

function setup(t) {
  const db = new Database(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  db.exec("INSERT INTO users (id, name, pass, created_at) VALUES (1, 'test', '', 0)");
  return { db, ...attachGameState({ db }) };
}

test('卖卡交易回滚、余额上限、过期存档及出售后购物', (t) => {
  const { db, creditCardSale, cardWallet, syncFromSave, applyToSave } = setup(t);
  syncFromSave(1, { coins: 3.75 });
  const stale = applyToSave(1, {});
  assert.throws(
    db.transaction(() => {
      creditCardSale(1, 180);
      throw new Error('模拟扣卡失败');
    }),
    /模拟扣卡失败/,
  );
  assert.equal(cardWallet(1).coins, 3.75);
  const wallet = creditCardSale(1, 360);
  assert.equal(wallet.coins, 7.35);
  assert.equal(creditCardSale(1, 100_000_000), null);
  assert.equal(syncFromSave(1, stale).coins, 7.35);
  assert.equal(syncFromSave(1, { ...wallet, coins: 6.15 }).coins, 6.15);
  assert.equal(applyToSave(1, {}).coins, 6.15);
  assert.equal(db.prepare("SELECT count(*) AS n FROM coin_log WHERE reason='card-sale'").get().n, 1);
});

test('同账号两端消费和卖卡交错，断线重传和旧存档不重扣', (t) => {
  const { db, syncFromSave, cardWallet, creditCardSale } = setup(t);
  const desktop = 'a'.repeat(32);
  const phone = 'b'.repeat(32);
  const commit = db.transaction((source, seq, netCents) =>
    syncFromSave(1, { coins: 10 }, { account: 'test', source, seq, netCents }),
  );
  syncFromSave(1, { coins: 10 });
  const sold = creditCardSale(1, 1330);
  assert.equal(commit(desktop, 2, -375).coins, 19.55);
  assert.equal(commit(phone, 1, -125).coins, 18.3);
  assert.equal(commit(desktop, 1, -250).coins, 18.3);
  assert.equal(commit(phone, 1, -125).coins, 18.3);
  assert.deepEqual(cardWallet(1, desktop).receipt, { seq: 2, netCents: -375 });
  assert.ok(cardWallet(1).walletRev > sold.walletRev);
  assert.equal(cardWallet(1).cardSaleId, sold.cardSaleId);
  assert.equal(commit(desktop, 3, -355).coins, 18.5);
  assert.equal(commit(desktop, 4, 50000).coins, 18.5);
  const change = { source: desktop, seq: 3, netCents: 10, account: 'test' };
  assert.ok(validWalletChange(change, 'test'));
  assert.ok(!validWalletChange(change, 'other'));
  assert.ok(!validWalletChange({ ...change, source: '' }, 'test'));
  assert.ok(!validWalletChange({ ...change, netCents: 1.5 }, 'test'));
});

test('客户端余额只叠加未确认的收支，忽略乱序通知，切回前台可补齐', async (t) => {
  const { load, shutdown } = await import('./helpers/load.mjs');
  t.after(shutdown);
  const { WalletSync } = await load('/src/core/walletSync.ts');
  let coins = 10;
  const wallet = new WalletSync('test', { coins, cardSaleId: 0, walletRev: 1 });
  wallet.enterIsland(
    () => coins,
    (state) => {
      coins = state.coins;
    },
  );
  coins = 8.75;
  const purchase = wallet.change();
  const sale = { coins: 13.3, walletRev: 2, cardSaleId: 2, receipt: { seq: 0, netCents: 0 } };
  wallet.accept(sale);
  assert.equal(coins, 12.05);
  coins = 11.55;
  wallet.accept({ ...sale, coins: 12.05, walletRev: 3, receipt: purchase });
  wallet.accept(sale);
  assert.equal(coins, 11.55);
  assert.equal(wallet.change().netCents, -175);
  wallet.accept({ coins: 15.15, walletRev: 5, cardSaleId: 5, receipt: wallet.change() });
  assert.equal(coins, 15.15);
  assert.equal(wallet.change().netCents, -175);
});

test('云存档保留买籽后的半枚岛币，重复保存和读档都不丢', (t) => {
  const { syncFromSave, applyToSave, publicState, db } = setup(t);
  syncFromSave(1, { coins: 12 });
  const save = { coins: 12 - 4.5 };
  syncFromSave(1, save);
  assert.equal(save.coins, 7.5);
  syncFromSave(1, save);
  assert.equal(publicState(1).coins, 7.5);
  assert.equal(applyToSave(1, { coins: 0 }).coins, 7.5);
  assert.deepEqual(db.prepare("SELECT reported, accepted FROM coin_log WHERE reason = 'save-sync'").all(), [
    { reported: 7.5, accepted: 7.5 },
  ]);
});

test('云存档首次写入也保留两位小数，涨幅 500 通过、500.01 拦截', (t) => {
  const { syncFromSave, applyToSave, db } = setup(t);
  assert.equal(syncFromSave(1, { coins: 12.129 }).coins, 12.13);
  assert.equal(syncFromSave(1, { coins: 512.13 }).coins, 512.13);
  const save = { coins: 1012.14 };
  syncFromSave(1, save);
  assert.equal(save.coins, 512.13);
  assert.equal(applyToSave(1, {}).coins, 512.13);
  assert.deepEqual(
    db.prepare('SELECT reported, accepted, delta, reason FROM coin_log ORDER BY id DESC LIMIT 1').get(),
    { reported: 1012.14, accepted: 512.13, delta: -500.01, reason: 'rejected-spike' },
  );
});

test('岛币上限、负值和无效上报仍按原规则处理', (t) => {
  const { syncFromSave } = setup(t);
  assert.equal(syncFromSave(1, { coins: 1_000_000.01 }).coins, 1_000_000);
  assert.equal(syncFromSave(1, { coins: -0.25 }).coins, 0);
  assert.equal(syncFromSave(1, { coins: Infinity }).coins, 0);
});
