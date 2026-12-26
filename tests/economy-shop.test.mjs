/** 商店价目 — 收购箱收什么、收多少钱；黑色售卖机每天进什么货（都是纯计算） */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);

const { DRINK_GOODS, STORE_GOODS, fmtCoins, sellListText, sellPriceOf } = await load('/src/world/economy/Shop.ts');
const { BLACK_PICKAXE, BLOCKS, DYE_BLACK, ENDLESS_PICKAXE, JUICE_APPLE, STONE } = await load('/src/world/blocks/Block.ts');
const { SELL_PRICE, SHOP } = await load('/src/config/economy.ts');
const { blackDayKey, blackPriceOf, refreshBlackMarket, rollBlackItem } = await load('/src/world/economy/blackMarket.ts');
const { weekdayOf } = await load('/src/core/loops/Calendar.ts');

test('价目表里的每一样都是方块表里真有的东西，价钱是正数、份数是正整数', () => {
  for (const [id, p] of Object.entries(SELL_PRICE)) {
    assert.ok(BLOCKS[+id], `价目表里的 ${id} 不在方块表里（东西删了价目没删？）`);
    assert.ok(p.coins > 0, `${id} 的价钱不是正数`);
    assert.ok(Number.isInteger(p.per) && p.per >= 1, `${id} 的份数不对`);
  }
});

test('石头卖给收购箱 0.5 岛币一个；价目表里查到什么就是什么', () => {
  assert.deepEqual(SELL_PRICE[STONE], { coins: 0.5, per: 1 });
  assert.deepEqual(sellPriceOf(STONE), { coins: 0.5, per: 1 });
});

test('饮料按买价的半价收；收购箱不收的东西（无尽之镐）返回 null', () => {
  const apple = DRINK_GOODS.find((g) => g.id === JUICE_APPLE);
  assert.deepEqual(sellPriceOf(JUICE_APPLE), { coins: Math.round(apple.price * SHOP.DRINK_SELL_MULT * 100) / 100, per: 1 });
  assert.equal(ENDLESS_PICKAXE in SELL_PRICE, false);
  assert.equal(sellPriceOf(ENDLESS_PICKAXE), null);
});

test('货架和价目文字里没有已经下架的白萝卜', () => {
  assert.equal(BLOCKS[337], undefined);
  assert.equal(337 in SELL_PRICE, false);
  assert.doesNotMatch(sellListText(), /白萝卜/);
  for (const g of [...DRINK_GOODS, ...STORE_GOODS]) assert.notEqual(g.id, 337);
  // 售卖机的商品只剩「卖给你东西」这一种（回收行跟着白萝卜一起去掉了）
  for (const g of [...DRINK_GOODS, ...STORE_GOODS]) assert.equal('sellPrice' in g, false);
});

test('杂货铺的货都限购、图标都点得到东西', () => {
  assert.ok(STORE_GOODS.length > 0);
  for (const g of STORE_GOODS) {
    assert.ok(BLOCKS[g.id], `杂货铺的 ${g.id} 不在方块表里`);
    assert.equal(g.dailyLimit, SHOP.STORE_STOCK);
    assert.ok(g.price > 0);
  }
});

test('黑色售卖机只进黑色木镐和黑颜料两样，不会进别的东西', () => {
  const allowed = new Set([BLACK_PICKAXE, DYE_BLACK]);
  assert.equal(allowed.size, 2, '两个编号不能是同一个');
  for (let i = 0; i < 200; i++) assert.ok(allowed.has(rollBlackItem()));
  // 开局 7 月 8 日是周五，往后数 7 月 11 日才是周一
  const monday = { month: 7, day: 11 }, tuesday = { month: 7, day: 12 };
  assert.equal(weekdayOf(monday), 0);
  assert.equal(weekdayOf(tuesday), 1);
  for (const date of [monday, tuesday, { month: 1, day: 1 }]) {
    const state = refreshBlackMarket(undefined, date);
    assert.equal(state.day, blackDayKey(date));
    assert.ok(allowed.has(state.item));
  }
});

test('同一天货架不变卦：开几次都是同一份状态，卖空了也不会自己补货；过了游戏日才换', () => {
  const monday = { month: 7, day: 11 }, tuesday = { month: 7, day: 12 };
  const morning = refreshBlackMarket(undefined, monday);
  assert.equal(refreshBlackMarket(morning, monday), morning);
  const soldOut = { day: blackDayKey(monday), item: null };
  assert.equal(refreshBlackMarket(soldOut, monday), soldOut);
  const next = refreshBlackMarket(soldOut, tuesday);
  assert.equal(next.day, blackDayKey(tuesday));
  assert.notEqual(next.item, null, '新的一天要重新进货');
});

test('黑色售卖机的卖价：黑色木镐和黑颜料各按配置来；显示岛币时整数不带小数点', () => {
  assert.equal(blackPriceOf(BLACK_PICKAXE), SHOP.BLACK_PICKAXE_PRICE);
  assert.equal(blackPriceOf(DYE_BLACK), SHOP.BLACK_DYE_PRICE);
  assert.equal(fmtCoins(3), '3');
  assert.equal(fmtCoins(0.5), '0.5');
});
