import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { CARDS, roll, openSession, apply, valid, total, saleCents } from '../shared/rewardCards.mjs';
import { attachCards } from '../server/cards.mjs';
import { attachGameState } from '../server/gamestate.mjs';

const start = () => openSession(null, 'first', 0);
const request = (s, action, elapsed = 0, now = s.opened + elapsed) =>
  apply(s, { token: s.token, rev: s.state.rev, elapsed, ...action }, now, () => 0);
const empty = () => CARDS.map(() => 0);

test('穷举三次百分位，25 种卡的绝对概率与卡册显示一致', () => {
  const counts = empty();
  for (let i = 0; i < 1_000_000; ++i) {
    let value = i;
    const id = roll((limit) => {
      assert.equal(limit, 100);
      const digit = value % 100;
      value = Math.floor(value / 100);
      return digit;
    });
    counts[id]++;
  }
  assert.deepEqual(
    counts,
    [
      45000, 37500, 30000, 22500, 15000, 40000, 40000, 40000, 40000, 40000, 210600, 146250, 122850, 81900,
      23400, 16380, 11375, 9555, 6370, 1820, 7020, 4875, 4095, 2730, 780,
    ],
  );
  assert.deepEqual(
    CARDS.map((c) => c.chance),
    counts.map((n) => n / 10000),
  );
  assert.deepEqual(
    CARDS.map((c) => c.value),
    [
      100, 355, 755, 1356, 2567, 1666, 1777, 878, 1999, 3333, 100, 355, 755, 1356, 2567, 2666, 3000, 3666,
      4888, 5999, 8888, 10250, 12588, 14662, 15866,
    ],
  );
  for (const { file } of CARDS) {
    const img = readFileSync(new URL('../src/ui/cards/art/' + file + '.webp', import.meta.url));
    assert.equal(img.subarray(8, 12).toString(), 'WEBP');
  }
});

test('首次 3 次，退回菜单保留毫秒，切后台不补发，迟到请求不叠加', () => {
  let s = start();
  assert.equal(s.state.tickets, 3);
  const sync = { kind: 'sync' };
  request(s, sync, 17900);
  request(s, sync, 3000, 95000);
  assert.equal(s.state.progress, 17900);
  s = openSession(s, 'second', 86400000);
  assert.ok(request(s, { ...sync, token: 'first' }, 80000).error);
  request(s, sync, 11099);
  assert.equal(s.state.tickets, 3);
  request(s, sync, 11100);
  request(s, sync, 11100);
  assert.equal(s.state.tickets, 4);
  assert.equal(s.state.progress, 0);
  request(s, sync, 80000, s.opened + 12000);
  assert.equal(s.state.progress, 900);
  request(s, sync, 70100, s.opened + 5000000);
  assert.equal(s.state.tickets, 6);
  assert.equal(s.state.progress, 1000);
});

test('三连抽逐张判定首次收集，重发、机会不足都不会重复扣费', () => {
  const s = start();
  const op = { kind: 'draw', n: 3 };
  assert.deepEqual(
    request(s, op).drawn.map((x) => x.first),
    [true, false, false],
  );
  assert.equal(s.state.tickets, 0);
  assert.ok(request(s, { ...op, rev: 0 }, 87000).error);
  assert.equal(s.state.owned[0], 3);
  assert.equal(s.state.tickets, 3);
  request(s, op);
  assert.ok(request(s, { kind: 'draw', n: 1 }).error);
  assert.ok(request(s, { kind: 'draw', n: -1 }).error);
  assert.equal(s.state.tickets, 0);
  assert.equal(s.state.found[0], 6);
  assert.equal(s.state.recent.length, 6);
  assert.ok(valid(s.state));
});

test('选择、存入及两档直接兑换都保留余量，不足和无效数量不扣卡', () => {
  const s = start();
  const data = s.state;
  data.owned[15] = data.found[15] = 1;
  data.owned[24] = data.found[24] = 3;
  const exchange = (n, selected) => request(s, { kind: 'exchange', n, selected });
  const pick = empty();
  pick[15] = 1;
  const before = structuredClone(data);
  for (const invalid of [[], [1], null, ...[-1, 0.5, 2, '1'].map((n) => pick.with(15, n))]) {
    assert.ok(exchange(0, invalid).error);
  }
  assert.ok(exchange(1, pick).error);
  assert.ok(exchange(2, pick).error);
  assert.deepEqual(data, before);
  exchange(0, pick);
  assert.equal(data.balance, 2666);
  assert.equal(data.tickets, 3);
  const high = empty().with(24, 2);
  assert.equal(total(high), 31732);
  exchange(3, high);
  assert.equal(data.balance, 9148);
  assert.equal(data.tickets, 6);
  assert.equal(data.owned[24], 1);
  exchange(1, empty().with(24, 1));
  assert.equal(data.balance, 15015);
  exchange(1, empty());
  assert.equal(data.balance, 5016);
  assert.equal(data.tickets, 8);
  assert.equal(total(data.owned), 0);
  assert.equal(data.found[24], 3);
  assert.ok(valid(data));
});

test('SQLite 内存库按账号隔离，重开保留卡片，停用、锁定和旧会话不允许操作', async (t) => {
  const db = new Database(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  db.exec("INSERT INTO users(id,name,pass,created_at) VALUES (1,'one','',0),(2,'two','',0)");
  const sql = readFileSync(new URL('../server/migrations/0007_reward_cards.up.sql', import.meta.url), 'utf8');
  db.exec(sql);
  db.exec(sql);
  const send = (res, status, data) => Object.assign(res, { status, data });
  const handle = attachCards({
    db,
    gs: attachGameState({ db }),
    currentUser: (req) => req.user,
    readBody: (req) => req.body,
    send,
    sendErr: send,
    limited: () => false,
    API_LIMIT: 120,
    addict: { isLockedByName: (name) => name === 'locked' },
  });
  const one = { id: 1, name: 'one' };
  const two = { id: 2, name: 'two' };
  const call = async (user, body = { kind: 'open' }) => {
    const res = { setHeader() {} };
    await handle(
      {
        user,
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: { account: user?.name, ...body },
      },
      res,
      'local',
    );
    return res;
  };
  assert.equal((await call(null)).status, 401);
  assert.equal((await call({ ...one, banned: 1 })).status, 403);
  assert.equal((await call({ ...one, name: 'locked' })).status, 403);
  assert.equal((await call(one, { kind: 'open', account: 'two' })).status, 409);
  const a = await call(one);
  const draw = { kind: 'draw', n: 1, rev: 0, elapsed: 0, token: a.data.token };
  const result = await call(one, draw);
  assert.equal(result.data.state.tickets, 2);
  assert.equal((await call(two)).data.state.tickets, 3);
  assert.equal((await call(two, draw)).status, 409);
  const again = await call(one);
  assert.deepEqual(again.data.state, result.data.state);
  assert.equal((await call(one, { ...draw, rev: 1 })).status, 409);
  db.exec('DELETE FROM users WHERE id=1');
  assert.equal(db.prepare('SELECT count(*) AS n FROM reward_cards').get().n, 1);

  const { token } = (await call(two)).data;
  const drawn = (await call(two, { ...draw, token })).data;
  const card = CARDS[drawn.drawn[0].id];
  const sale = { kind: 'sell', token, rev: 1, elapsed: 0, selected: drawn.state.owned };
  const sold = await call(two, sale);
  assert.equal(sold.status, 200);
  assert.equal(sold.data.soldCents, card.priceCents);
  assert.equal((await call(two, sale)).status, 409);
  const reopened = (await call(two)).data;
  assert.equal(reopened.wallet.coins, card.priceCents / 100);
  assert.deepEqual(reopened.state.owned, empty());
  assert.equal(reopened.state.found[card.id], 1);
});

test('25 个岛币价独立于含金量，拒绝空选、负数、超量和重复出售', () => {
  assert.deepEqual(
    CARDS.map((c) => c.priceCents),
    [
      330, 360, 180, 400, 670, 530, 380, 330, 400, 1330, 20, 70, 150, 270, 510, 530, 600, 730, 970, 1200,
      1780, 2050, 2520, 2930, 3170,
    ],
  );
  const session = start();
  const selected = empty().with(10, 3).with(24, 1);
  session.state.owned = selected.slice();
  session.state.found = selected.slice();
  session.state.balance = 250;
  let credits = 0;
  const credit = (cents) => ({ coins: (credits += cents) / 100, cardSaleId: 1 });
  const sell = (counts, callback = credit) =>
    apply(
      session,
      { kind: 'sell', selected: counts, token: 'first', rev: 0, elapsed: 0, price: 999 },
      0,
      () => 0,
      callback,
    );
  for (const bad of [empty(), [], selected.with(1, -1), selected.with(10, 4), selected.with(10, 0.2)]) {
    assert.ok(sell(bad).error);
  }
  assert.ok(sell(selected, () => null).error);
  assert.equal(credits, 0);
  assert.deepEqual(session.state.owned, selected);
  assert.equal(saleCents(selected), 3230);
  assert.equal(sell(selected).soldCents, 3230);
  assert.ok(sell(selected).error);
  assert.equal(credits, 3230);
  assert.deepEqual(session.state.owned, empty());
  assert.deepEqual(session.state.found, selected);
  assert.equal(session.state.balance, 250);
  assert.equal(session.state.tickets, 3);
});

test('本机卖卡只记入选中的小岛，刷新、进岛、再次出售不重领', async (t) => {
  const { load, shutdown } = await import('./helpers/load.mjs');
  const { localWallet, creditLocalCards } = await load('/src/core/cardWallet.ts');
  t.after(shutdown);
  const session = start();
  const original = { coins: 7.55 };
  const sell = (save, cents) => {
    const wallet = creditLocalCards(2, save, session, cents);
    session.state.rev++;
    return wallet;
  };
  assert.equal(sell(original, 20).coins, 7.75);
  const next = sell(original, 330);
  assert.equal(next.coins, 11.05);
  assert.deepEqual(localWallet(2, original, openSession(session, 'another', 5)), next);
  assert.deepEqual(localWallet(2, next, session), next);
  assert.equal(localWallet(1, original, session).coins, 7.55);
  assert.equal(sell(next, 380).coins, 14.85);
});

test('界面计时只累计前台时间，连发切后台事件、休息提醒和退出均不多计', async (t) => {
  const { load, shutdown } = await import('./helpers/load.mjs');
  const { CardSession } = await load('/src/ui/cards/CardSession.ts');
  t.after(shutdown);
  let now = 0,
    observing,
    stored,
    guard = false;
  const doc = Object.assign(new EventTarget(), { hidden: false, querySelector: () => guard });
  const win = Object.assign(new EventTarget(), { setInterval: () => undefined });
  t.mock.method(Date, 'now', () => now);
  for (const [key, value] of Object.entries({
    window: win,
    document: doc,
    performance: { now: () => now },
    localStorage: { getItem: () => stored ?? null, setItem: (_, v) => (stored = v) },
    MutationObserver: class {
      constructor(cb) {
        observing = cb;
      }
      observe() {}
      disconnect() {
        observing = undefined;
      }
    },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]));
  }
  const game = new CardSession(undefined, () => {}, assert.fail);
  await game.start();
  now += 11200;
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('pagehide'));
  now += 200000;
  assert.equal(game.tickets, 3);
  assert.equal(game.countdown, 18);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  now += 11800;
  guard = true;
  observing();
  now += 90000;
  guard = false;
  observing();
  assert.equal(game.countdown, 6);
  now += 6000;
  assert.equal(game.tickets, 4);
  now += 503;
  game.close();
  now += 100000;
  const restored = new CardSession(undefined, () => {}, assert.fail);
  await restored.start();
  assert.equal(restored.tickets, 4);
  assert.equal(restored.state.progress, 503);
  restored.close();
});
