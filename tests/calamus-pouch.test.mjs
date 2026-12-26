import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { Survival } = await load('/src/core/actions/Survival.ts');
const { Health } = await load('/src/player/stats/Health.ts');
const { Inventory } = await load('/src/player/Inventory.ts');
const { createBody } = await load('/src/player/motion/Physics.ts');
const { hurtPlayer } = await load('/src/player/stats/damage.ts');
const { POUCH_CALAMUS, RAW_MEAT, SHIELD_CALAMUS, AIR, LAVA } = await load('/src/world/blocks/Block.ts');
const { VOID_Y, HEALTH } = await load('/src/config/index.ts');

function setup(count = 1, mode = 'survival') {
  const state = { respawns: 0, messages: [], hpChanges: [] };
  const health = new Health(mode, () => state.respawns++);
  health.onHpChange = (from, to) => state.hpChanges.push([from, to]);
  const body = createBody(9, 1, 4);
  const spawn = { x: 0.5, y: 1, z: 0.5 };
  const inventory = new Inventory(mode);
  inventory.armor[0] = { id: POUCH_CALAMUS, count, durability: 1 };
  const survival = new Survival({
    health, inventory,
    hunger: { enabled: false, value: 1, update: () => 0, eat() {} },
    hud: { showMessage: text => state.messages.push(text) },
    world: { ensureChunk() {}, getBlock: () => AIR, hitsBox: (_x, y) => y < 1 },
    burning: () => false,
    respawn: () => { if (!survival.tryPouch(body, spawn)) health.respawn(true); },
  });
  const rescue = () => survival.tryPouch(body, spawn);
  return { state, health, body, inventory, survival, rescue, spawn };
}

test('护甲挡住或血条未空时不消耗。致命一击恢复 5 颗心，保留位置和装备栈', () => {
  const { state, health, inventory, body, rescue } = setup(2);
  health.hp = 2;
  health.mobDamageFilter = n => Math.max(0, n - 5);
  assert.equal(hurtPlayer(health, 5, true).hurt, false);
  assert.equal(rescue(), false);
  assert.equal(inventory.armor[0].count, 2);
  assert.equal(hurtPlayer(health, 20, true).died, true);
  assert.equal(rescue(), true);
  assert.deepEqual([body.x, body.y, body.z], [9, 1, 4]);
  assert.equal(health.hearts, 5);
  assert.equal(health.fatalHit, undefined);
  assert.deepEqual(state.hpChanges.at(-1), [0, 10]);
  assert.equal(health.damage(20), false);
  assert.equal(rescue(), false);
  assert.equal(inventory.armor[0].count, 1);
  health.update(HEALTH.RESPAWN_INVINCIBLE, body, 0, true);
  health.damage(10);
  assert.equal(rescue(), true);
  assert.equal(inventory.armor[0], null);
  assert.equal(state.respawns, 0);
});

test('背包、快捷栏和其他装备都不能替代佩戴的香囊，创造模式不消耗', () => {
  const { health, inventory, rescue } = setup();
  inventory.hotbar[0] = inventory.armor[0];
  inventory.storage[0] = { id: POUCH_CALAMUS, count: 4 };
  inventory.armor[0] = { id: SHIELD_CALAMUS, count: 1 };
  health.damage(20);
  assert.equal(rescue(), false);
  assert.equal(inventory.hotbar[0].count, 1);
  assert.equal(inventory.storage[0].count, 4);
  const creative = setup(1, 'creative');
  creative.body.y = VOID_Y - 1;
  assert.equal(creative.rescue(), false);
  assert.equal(creative.inventory.armor[0].count, 1);
});

test('摔落、中毒、岩浆和食物造成的死亡共用救命分支，最后一个用完后照常重生', () => {
  for (const cause of ['fall', 'poison', 'lava', 'food']) {
    const { health, inventory, body, survival, state } = setup();
    health.hp = 1;
    if (cause === 'poison') health.poison(1, 1, 1);
    if (cause === 'lava') body.swampId = LAVA;
    if (cause === 'food') survival.eatFrom(body, [{ id: RAW_MEAT, count: 1 }], 0);
    else survival.tickVitals(1, body, cause === 'fall' ? 6 : 0, true);
    assert.equal(health.hp, 10, cause);
    assert.equal(inventory.armor[0], null);
    assert.equal(state.respawns, 0);
    assert.match(state.messages.at(-1), /菖蒲香囊.*5 颗心/);
    body.swampId = 0;
    survival.tickVitals(3, body, 30, true);
    assert.equal(state.respawns, 1);
    assert.equal(health.hp, HEALTH.MAX_HP);
  }
});

test('坠出世界时在当前地图落点恢复 10 点，清零落差且不重复扣除', () => {
  const { health, inventory, body, spawn, rescue } = setup(2);
  body.y = VOID_Y - 1;
  body.vy = -8;
  assert.equal(rescue(), true);
  assert.deepEqual([body.x, body.y, body.z, body.vy, body.fellFrom], [spawn.x, spawn.y, spawn.z, 0, spawn.y]);
  assert.equal(health.hp, 10);
  assert.equal(rescue(), false);
  assert.equal(inventory.armor[0].count, 1);
});
