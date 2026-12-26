/** 只在内存库里跑，覆盖登录玩家的存档写回和读档。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { attachGameState } from '../server/gamestate.mjs';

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
