/** 存档用菜单指定的账号编号，存档内容里的 slot 只记快捷栏下标。 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { SaveController } = await load('/src/core/systems/SaveController.ts');
const { readSave } = await load('/src/core/Save.ts');
const { World } = await load('/src/world/World.ts');
const { Inventory } = await load('/src/player/Inventory.ts');
const { BLUEBERRY_SEED } = await load('/src/world/blocks/Block.ts');

test('读账号 2 后交易、去大厅换快捷栏、回岛保存，始终只写账号 2', (t) => {
  // 在 Node 内存里模拟两个账号，不读写浏览器或磁盘的真实存档。
  const files = new Map([['blockworld-save-1', '保留原档']]);
  for (const [key, value] of Object.entries({
    window: {},
    localStorage: { getItem: (k) => files.get(k) ?? null, setItem: (k, v) => files.set(k, v) },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }

  const world = new World(), inv = new Inventory('survival');
  const body = { x: 0, y: 30, z: 0, yaw: 0, pitch: 0 };
  const noop = () => {};
  const empty = () => [];
  let scene = 'island', hotbar = 0, coins = 12;
  const saves = new SaveController({
    started: () => true, scene: () => scene, body: () => body, spawn: () => body, setSpawn: noop,
    inventory: () => inv, world: () => world, scene3d: () => ({}),
    health: () => ({ hp: 13, oxygen: 15 }), hunger: () => ({ value: 3.5, enabled: true }),
    appearance: () => ({ character: 'steve', owned: [] }),
    book: () => ({ learnedIds: empty, goldenLearnedIds: empty, goldenTaskIds: empty,
      goldenWaterUseCount: () => 0, importLearned: noop, importGoldenState: noop }),
    mobs: () => ({ animals: [], zombies: [], creepers: [] }), drops: empty,
    vehicles: () => ({ tanks: [] }), fires: () => ({ serialize: empty, restore: noop }),
    challenge: () => ({ serialize: noop, restore: noop }), net: () => null,
    day: () => ({ date: { month: 10, day: 2 }, time: 15 }), paused: () => false, view: () => 'first',
    saveSlot: () => 2, hotbarSlot: () => hotbar, islandType: () => 'persimmon', setIslandType: noop,
    coins: () => coins, setCoins: (n) => { coins = n; }, quota: noop, setQuota: noop, market: noop, setMarket: noop,
  });
  saves.saveNow();
  assert.equal(saves.restoreSaveState(readSave(2)).slot, 0);
  hotbar = 8;
  inv.add(BLUEBERRY_SEED);
  coins -= 4.5;
  saves.saveNow();
  assert.equal(readSave(2).slot, 8);
  assert.equal(readSave(2).coins, 7.5);
  scene = 'hall';
  hotbar = 5;
  saves.saveNow();
  scene = 'island';
  coins = 0;
  inv.hotbar.fill(null);
  assert.equal(saves.restoreSaveState(readSave(2)).slot, 5);
  assert.equal(coins, 7.5);
  assert.equal(inv.countOf(BLUEBERRY_SEED), 1);
  saves.saveNow();
  assert.equal(files.get('blockworld-save-1'), '保留原档');
  assert.deepEqual([...files.keys()], ['blockworld-save-1', 'blockworld-save-2']);
});
