/** 流浪商人这一批 — 七选三的货架、盲盒 16 签、草莓 / 蓝莓两样庄稼的数据（2026-12-26 用户设定）。
 *  用内存里的世界和背包测试播种、收获、食用和开盒。NPC 出场和面板交互走浏览器验收。 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);

const { wanderGoodsOf, shuffleSeeded, WANDER_GOODS } = await load('/src/world/economy/wanderGoods.ts');
const { BLIND_BOX_TICKETS, rollBlindBox } = await load('/src/world/economy/blindBox.ts');
const {
  BERRY_SEED_SPROUT, WATER, BERRY_ITEM_IDS, BERRY_BLOCKS, BLIND_BOX, BLUEBERRY, BLUEBERRY_MID, BLUEBERRY_PLANT, BLUEBERRY_SEED, BLUEBERRY_SPROUT,
  BLOCKS, CROP_NEXT, DIY_GOLD_MANUAL, ENDLESS_BLOCK, FISH_PUFFER, FISH_ROD, IRON_NUGGET, STRAWBERRY, STRAWBERRY_MID, STRAWBERRY_PLANT, STRAWBERRY_SEED,
  STRAWBERRY_SPROUT, COBBLE, DIRT, GLASS, RAW_MEAT, RICE_GRAIN, SAND, STONE, CARROT, dropCountOf,
} = await load('/src/world/blocks/Block.ts');
const { BERRY, BLIND_BOX: BOX, CALENDAR, EAT_HP, WANDER_TRADER } = await load('/src/config/index.ts');
const { RECIPES, matchCraft } = await load('/src/world/recipes/Recipes.ts');
const { recipeEntryOf, TUTORIALS } = await load('/src/world/recipes/Tutorials.ts');
const { BERRY_PAINTERS, BERRY_TILE_NAMES } = await load('/src/render/textures/BerryTextures.ts');
const { pickNpcSpot } = await load('/src/core/systems/npcSpot.ts');

const { World } = await load('/src/world/World.ts');
const { PlayerActions } = await load('/src/core/actions/PlayerActions.ts');
const { Survival } = await load('/src/core/actions/Survival.ts');
const { Inventory } = await load('/src/player/Inventory.ts');
const { Hunger } = await load('/src/player/stats/Hunger.ts');
const { Health } = await load('/src/player/stats/Health.ts');
const { BlindBoxes } = await load('/src/core/systems/BlindBox.ts');
const { Pickup } = await load('/src/core/actions/Pickup.ts');

const ids = (goods) => goods.map((g) => g.id);

test('七样货、价钱照用户说的；每样都不重复、都是方块表里真有的东西', () => {
  assert.deepEqual(WANDER_GOODS.map((g) => [g.id, g.price]), [
    [STRAWBERRY_SEED, 6.5], [BLUEBERRY_SEED, 4.5], [COBBLE, 4.5], [DIY_GOLD_MANUAL, 20],
    [ENDLESS_BLOCK, 543], [IRON_NUGGET, 10.5], [BLIND_BOX, 20],
  ]);
  for (const g of WANDER_GOODS) assert.ok(BLOCKS[g.id], `${g.id} 不在方块表里`);
});

test('每次来带三样、互不重复，都从七样里出', () => {
  const all = new Set(ids(WANDER_GOODS));
  for (let day = 0; day < 400; day++) {
    const got = ids(wanderGoodsOf(day));
    assert.equal(got.length, WANDER_TRADER.PICKS);
    assert.equal(new Set(got).size, got.length);
    for (const id of got) assert.ok(all.has(id));
  }
});

test('同一天货不变（进出大厅、重开游戏都一样），不同的日子会换货', () => {
  for (const day of [0, 70, 365, 9999]) assert.deepEqual(wanderGoodsOf(day), wanderGoodsOf(day));
  const seen = new Set();
  for (let day = 0; day < 30; day++) seen.add(ids(wanderGoodsOf(day)).join(','));
  assert.ok(seen.size >= 10, `一个月里只出现了 ${seen.size} 种组合，随机得不够`);
  // 游戏里每月只有 10 天，只有商人来的那天买得到东西。
  const appeared = new Set();
  for (let day = WANDER_TRADER.WEEKDAY; day < 12 * CALENDAR.MONTH_DAYS; day += 7) {
    for (const id of ids(wanderGoodsOf(day))) appeared.add(id);
  }
  assert.deepEqual([...appeared].sort(), [...ids(WANDER_GOODS)].sort());
});

test('带种子的洗牌：不改原数组、结果是个排列、同种子同结果', () => {
  const src = [1, 2, 3, 4, 5, 6, 7];
  const a = shuffleSeeded(src, 42), b = shuffleSeeded(src, 42);
  assert.deepEqual(src, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), src);
  assert.notDeepEqual(shuffleSeeded(src, 42), shuffleSeeded(src, 43));
});

test('盲盒 16 签：用户点名的每样一签，沙子两签，数量照用户说的', () => {
  assert.equal(BLIND_BOX_TICKETS.length, 16);
  const count = (id) => BLIND_BOX_TICKETS.filter((t) => t.loot.length === 1 && t.loot[0][0] === id).length;
  for (const id of [STONE, COBBLE, ENDLESS_BLOCK, IRON_NUGGET, DIRT, BLUEBERRY_SEED, STRAWBERRY_SEED, GLASS, FISH_ROD, FISH_PUFFER]) {
    assert.equal(count(id), 1, `${BLOCKS[id].cn} 应该只有一签`);
  }
  assert.equal(count(SAND), BOX.SAND_WEIGHT, '沙子占两签');
  const of = (id) => BLIND_BOX_TICKETS.find((t) => t.loot[0]?.[0] === id).loot[0][1];
  assert.equal(of(CARROT), 3);
  assert.equal(of(RICE_GRAIN), 30);
  assert.equal(of(RAW_MEAT), 63);
});

test('「三岛币加一个盲盒」那一签：给 3 岛币，东西还是一个盲盒；别的签不给岛币', () => {
  const coin = BLIND_BOX_TICKETS.filter((t) => t.coins > 0);
  assert.deepEqual(coin, [{ label: '盲盒×1', loot: [[BLIND_BOX, 1]], coins: 3 }]);
  for (const t of BLIND_BOX_TICKETS) for (const [id, n] of t.loot) assert.ok(BLOCKS[id] && n > 0, `盲盒里的 ${id}×${n} 不对`);
});

test('摇签覆盖得到每一签（沙子那两签名字一样，按第几签数），边界不越界', () => {
  const got = new Set();
  for (let i = 0; i < 16; i++) got.add(BLIND_BOX_TICKETS.indexOf(rollBlindBox(() => (i + 0.5) / 16)));
  assert.equal(got.size, 16);
  assert.equal(rollBlindBox(() => 0).label, '石头×1');
  assert.equal(rollBlindBox(() => 0.999999).coins, 3, '最后一签是「3 岛币加一个盲盒」');
  assert.ok(rollBlindBox(() => 1), '随机数正好是 1 也不能开出 undefined');
});

test('草莓 / 蓝莓：苗 → 中苗 → 成株，成株不再长；成株收果，没收成的挖掉退回 1 颗籽', () => {
  assert.equal(CROP_NEXT[STRAWBERRY_SPROUT], STRAWBERRY_MID);
  assert.equal(CROP_NEXT[STRAWBERRY_MID], STRAWBERRY_PLANT);
  assert.equal(CROP_NEXT[BLUEBERRY_SPROUT], BLUEBERRY_MID);
  assert.equal(CROP_NEXT[BLUEBERRY_MID], BLUEBERRY_PLANT);
  for (const plant of [STRAWBERRY_PLANT, BLUEBERRY_PLANT]) assert.equal(CROP_NEXT[plant], undefined);
  assert.equal(dropCountOf(STRAWBERRY_PLANT), 2);
  assert.equal(dropCountOf(BLUEBERRY_PLANT), 3);
  assert.equal(BLOCKS[STRAWBERRY_PLANT].drop, STRAWBERRY);
  assert.equal(BLOCKS[BLUEBERRY_PLANT].drop, BLUEBERRY);
  for (const [seed, sprout] of [[STRAWBERRY_SEED, STRAWBERRY_SPROUT], [BLUEBERRY_SEED, BLUEBERRY_SPROUT]]) {
    assert.equal(BERRY_SEED_SPROUT[seed], sprout);
    for (const stage of [sprout, CROP_NEXT[sprout]]) {
      assert.equal(BLOCKS[stage].drop, seed);
      assert.equal(dropCountOf(stage), 1);
      assert.equal(BLOCKS[stage].shape, 'cross');
    }
  }
});

test('草莓 +1 颗心、蓝莓 + 半颗心，都 +0.5 饥饿', () => {
  assert.deepEqual({ ...EAT_HP[STRAWBERRY] }, { hunger: 0.5, hp: 2 });
  assert.deepEqual({ ...EAT_HP[BLUEBERRY] }, { hunger: 0.5, hp: 1 });
});

test('一个草莓拆 3 颗籽、一个蓝莓拆 2 颗籽：配方排在整张表的最末尾，能放几个出几个', () => {
  assert.deepEqual(BERRY.STRAWBERRY_SEEDS, 3);
  assert.deepEqual(BERRY.BLUEBERRY_SEEDS, 2);
  assert.deepEqual(RECIPES.slice(-2), [
    { out: STRAWBERRY_SEED, outCount: 3, needs: [[STRAWBERRY, 1]], scale: true },
    { out: BLUEBERRY_SEED, outCount: 2, needs: [[BLUEBERRY, 1]], scale: true },
  ]);
  assert.equal(TUTORIALS[recipeEntryOf(STRAWBERRY_SEED)].text.startsWith('合成：草莓'), true);
});

test('每种新东西都有贴图；创造面板拿得到籽、果、盲盒，拿不到长在地里的阶段', () => {
  for (const [id, def] of Object.entries(BERRY_BLOCKS)) {
    assert.ok(BERRY_TILE_NAMES.includes(def.tex.top), `${id} 的贴图 ${def.tex.top} 没登记`);
    assert.ok(BERRY_PAINTERS[def.tex.top], `${id} 的贴图 ${def.tex.top} 没有画法`);
  }
  for (const name of BERRY_TILE_NAMES) assert.ok(BERRY_PAINTERS[name], `贴图 ${name} 没有画法`);
  assert.deepEqual([...BERRY_ITEM_IDS].sort(), [BLIND_BOX, BLUEBERRY, BLUEBERRY_SEED, STRAWBERRY, STRAWBERRY_SEED].sort());
  for (const stage of [STRAWBERRY_SPROUT, STRAWBERRY_MID, STRAWBERRY_PLANT, BLUEBERRY_SPROUT, BLUEBERRY_MID, BLUEBERRY_PLANT]) {
    assert.equal(BERRY_ITEM_IDS.includes(stage), false);
  }
});

test('新编号不和老东西撞：425~435 以前最大的是 424', () => {
  const berryIds = Object.keys(BERRY_BLOCKS).map(Number).sort((a, b) => a - b);
  assert.deepEqual(berryIds, [425, 426, 427, 428, 429, 430, 431, 432, 433, 434, 435]);
});

test('NPC 落脚点：站在玩家周围 8~12 格的环带里、落在地面上面一格；四面全是空气就退回复活点旁', () => {
  const realRandom = Math.random;
  const flat = { getBlock: (_x, y) => (y <= 30 ? DIRT : 0) }; // y ≤ 30 全是泥土，地面在 31
  const body = { x: 100.5, y: 31, z: -20.5 };
  const spawn = { x: 0, y: 40, z: 0 };
  try {
    Math.random = () => 0; // 偏转 0、距离取最近
    const a = pickNpcSpot(flat, body, spawn, 8, 12);
    const d = Math.hypot(a.x - body.x, a.z - body.z);
    assert.ok(d >= 8 - 1e-9 && d <= 12 + 1e-9, `离玩家 ${d} 格`);
    assert.equal(a.y, 31);
    Math.random = () => 0.999; // 距离取最远
    const b = pickNpcSpot(flat, body, spawn, 8, 12);
    assert.ok(Math.hypot(b.x - body.x, b.z - body.z) <= 12 + 1e-9);
  } finally {
    Math.random = realRandom;
  }
  const sea = { getBlock: () => 0 };
  assert.deepEqual(pickNpcSpot(sea, body, spawn, 8, 12), { x: spawn.x + 2.5, y: spawn.y, z: spawn.z + 0.5 });
  // 地面上正好摞着一格东西：站到它顶上，而不是站进去
  const stacked = { getBlock: (_x, y) => (y <= 30 ? DIRT : y === 31 ? STONE : 0) };
  Math.random = () => 0;
  try {
    assert.equal(pickNpcSpot(stacked, body, spawn, 8, 12).y, 32);
  } finally {
    Math.random = realRandom;
  }
});

test('商人避开旅者的对话范围和水下的海床', (t) => {
  t.mock.method(Math, 'random', () => 0);
  const body = { x: 0, y: 31, z: 0 };
  const flat = { getBlock: (_x, y) => y <= 30 ? DIRT : 0 };
  const traveler = pickNpcSpot(flat, body, body, 8, 12);
  const trader = pickNpcSpot(flat, body, body, 8, 12, traveler);
  assert.ok(Math.hypot(trader.x - traveler.x, trader.z - traveler.z) >= 6);
  const sea = { getBlock: (_x, y) => y <= 25 ? STONE : y <= 30 ? WATER : 0 };
  assert.deepEqual(pickNpcSpot(sea, body, body, 8, 12), { x: 2.5, y: 31, z: 0.5 });
});

test('最后一个盲盒开出返盒签，只加一次钱、只显示一次，并在结算后存档', (t) => {
  t.mock.method(Math, 'random', () => 0.999);
  const inventory = new Inventory('survival');
  inventory.add(BLIND_BOX);
  const pickup = new Pickup({ inventory });
  const messages = [], saved = [];
  let coins = 6.5;
  const boxes = new BlindBoxes({
    inventory: () => inventory, slot: () => 0,
    hud: () => ({ refreshHotbar() {}, showMessage: (text) => messages.push(text) }),
    gain: (loot) => { pickup.gainAll(loot, assert.fail); return 0; },
    addCoins: (n) => { coins += n; },
    saveNow: () => saved.push([coins, inventory.countOf(BLIND_BOX)]),
  });
  assert.equal(boxes.open(), true);
  assert.deepEqual(messages, ['盲盒打开：盲盒×1 + 3 岛币']);
  assert.deepEqual(saved, [[9.5, 1]]);
});

function garden() {
  const world = new World();
  world.terrainGen = false;
  world.setBlock(0, 30, 0, DIRT);
  const inventory = new Inventory('survival'), drops = [];
  const deps = {
    inventory, world, drops: () => drops, scene: { add() {} }, slot: () => 0,
    day: { date: { month: 7, day: 8 } }, inHall: () => false,
    hud: { showMessage() {}, setProgress() {} },
    controller: { take: () => true, isDown: () => true },
  };
  return { ...deps, actions: new PlayerActions(deps) };
}

for (const [seed, fruit, yieldCount, hp, seeds] of [
  [STRAWBERRY_SEED, STRAWBERRY, 2, 2, 3],
  [BLUEBERRY_SEED, BLUEBERRY, 3, 1, 2],
]) {
  test(`${BLOCKS[fruit].cn}从播种到收果、吃掉一个、剩下的拆籽`, () => {
    const d = garden();
    const { world, inventory, actions } = d;
    inventory.add(seed);
    const hit = { x: 0, y: 30, z: 0, nx: 0, ny: 1, nz: 0 };
    actions.placeItem(hit, {});
    assert.equal(inventory.countOf(seed), 0);
    assert.equal(world.getBlock(0, 31, 0), BERRY_SEED_SPROUT[seed]);
    world.growCrops();
    world.growCrops();
    actions.updateMining(0.1, 0, 31, 0, null);
    assert.equal(world.getBlock(0, 31, 0), 0);
    assert.equal(inventory.countOf(fruit), yieldCount);
    const health = new Health('survival'), hunger = new Hunger('survival');
    health.hp = 10; hunger.value = 3;
    new Survival({ ...d, health, hunger }).eatKey({});
    assert.equal(health.hp, 10 + hp);
    assert.equal(hunger.value, 3.5);
    assert.equal(inventory.countOf(fruit), yieldCount - 1);
    const match = matchCraft(new Map([[fruit, yieldCount - 1]]));
    assert.equal(inventory.craft(match, inventory.hotbar), true);
    assert.deepEqual(inventory.held, { id: seed, count: seeds * (yieldCount - 1) });
    assert.equal(inventory.countOf(fruit), 0);
  });
}

test('重复播种不盖掉原株，收蓝莓时只能再装 1 个，另 2 个留在原地', () => {
  const { world, inventory, actions, drops } = garden();
  world.setBlock(0, 31, 0, BLUEBERRY_PLANT);
  inventory.add(STRAWBERRY_SEED);
  actions.placeItem({ x: 0, y: 31, z: 0, nx: 0, ny: 1, nz: 0 }, {});
  assert.equal(inventory.countOf(STRAWBERRY_SEED), 1);
  assert.equal(world.getBlock(0, 31, 0), BLUEBERRY_PLANT);
  inventory.add(BLUEBERRY, 63);
  inventory.add(STONE, inventory.roomFor(STONE));
  actions.updateMining(0.1, 0, 31, 0, null);
  assert.equal(inventory.countOf(BLUEBERRY), 64);
  assert.deepEqual(drops().map((d) => [d.itemId, d.count]), [[BLUEBERRY, 2]]);
});
