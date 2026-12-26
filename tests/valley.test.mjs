/** 只读纯模块。固定日期、坐标和货架，无需账号或浏览器存储。 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { variant, variants } = await load('/src/render/textures/Valley.ts');
const { orderLimit, DRINK_GOODS, STORE_GOODS, SPECIAL_GOODS } = await load('/src/world/economy/Shop.ts');
const { consumeQuota, remainingOf } = await load('/src/world/economy/shopLimits.ts');
const { STACK_MAX } = await load('/src/config/world.ts');

test('正负区块坐标保持六种稳定地表，功能纹理名称不变', () => {
  for (const name of ['grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'cobble', 'snow']) {
    const names = new Set([name, ...variants.filter((v) => v.startsWith(name + '~'))]);
    const found = new Set();
    for (let x = -128; x <= 128; x++) {
      const key = variant(name, x, 19, -17);
      assert.equal(key, variant(name, x, 19, -17));
      assert.ok(names.has(key));
      found.add(key);
    }
    assert.equal(found.size, 6);
  }
  for (const name of ['air', 'door', 'water', 'leaves_apple']) assert.equal(variant(name, 3, 4, 5), name);
});

test('普通饮料最多买一摞，限购物品、皮肤、特殊发货和抽取仍逐件买', () => {
  for (const g of DRINK_GOODS) assert.equal(orderLimit(g), STACK_MAX);
  for (const g of [...STORE_GOODS, ...SPECIAL_GOODS]) assert.equal(orderLimit(g), 1);
  for (const rule of [{ stock: () => 2 }, { afterBuy() {} }, { fulfil() {} }, { pool: [{ id: 1, weight: 1 }] }]) {
    assert.equal(orderLimit({ price: 2, id: 1, ...rule }), 1);
  }
});

test('一次购买多件会消耗对应份额，库存不足时不能继续提交', () => {
  const item = { id: STORE_GOODS[0].id, price: 2, dailyLimit: 6 };
  const day = '2026-12-26';
  const left = (quota) => remainingOf(quota, item.id, item.dailyLimit, day);
  const q = consumeQuota(undefined, item.id, 4, day);
  assert.equal(orderLimit(item, left(q)), 2);
  assert.equal(orderLimit(item, left(consumeQuota(q, item.id, 2, day))), 0);
});
