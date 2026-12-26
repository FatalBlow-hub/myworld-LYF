/** 花园的模拟回归，只使用独立的内存战局。 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { PvzSim } = await load('/src/ui/panels/pvz/engine.ts');
const { tickPlants } = await load('/src/ui/panels/pvz/plants.ts');
const { tickProjs } = await load('/src/ui/panels/pvz/combat.ts');
const { pushBack } = await load('/src/ui/panels/pvz/knockback.ts');
const { applyCard } = await load('/src/ui/panels/pvz/cards.ts');
const { LEVELS, COLS, KNOCK_MAX_X, ZOMBIES, UFO_DMG_CAP } = await load('/src/ui/panels/pvz/data.ts');

function level(...cards) {
  const sim = new PvzSim(LEVELS[0], 0, -1, cards);
  sim.sun = 500;
  return sim;
}
function mob(sim, x, kind = 'basic', row = 2) {
  const z = sim.spawnZombie(kind, row);
  z.x = x;
  return z;
}
function bolt(sim, x) {
  sim.projs.push({ kind: 'epea', row: 2, x, tx: COLS + 1, vx: 3.5, dmg: 1 });
  tickProjs(sim, 0.01);
}

test('刺滚球放下即走，空行不等怪，原地能重种，滚出右边界后消失', () => {
  const sim = level('cactus', 'pea');
  assert.equal(sim.plant('cactus', 2, 7), null);
  assert.equal(sim.sun, 400);
  assert.equal(sim.cardCd.cactus, 10);
  assert.equal(sim.plant('cactus', 2, 6), '还在冷却');
  assert.equal(sim.plant('pea', 2, 7), null);
  sim.update(1);
  assert.equal(sim.rollers[0].x, 7 + ZOMBIES.basic.speed);
  sim.update(13);
  assert.equal(sim.rollers.length, 0);
  assert.equal(sim.projs.length, 0);
});

test('碰满半秒才伤害，每球每只单独计时，接触中断后不能沿用余数', () => {
  const sim = level('cactus');
  sim.plant('cactus', 2, 3);
  const a = mob(sim, 3.2),
    b = mob(sim, 3.3),
    side = mob(sim, 3.3, 'basic', 1);
  const fly = mob(sim, 3.3, 'balloon'),
    dig = mob(sim, 3.2, 'digger'),
    friend = mob(sim, 3.3);
  friend.charm = true;
  for (const z of sim.zombies) z.freezeT = 5;
  sim.update(0.49);
  assert.deepEqual([a.hp, b.hp], [10, 10]);
  sim.update(0.01);
  assert.deepEqual([a.hp, b.hp], [8, 8]);
  sim.update(0.32);
  b.x = 6;
  sim.update(0.1);
  b.x = 3.3;
  sim.update(0.1);
  assert.deepEqual([a.hp, b.hp], [6, 8]);
  sim.update(1);
  assert.deepEqual([a.hp, b.hp], [2, 4]);
  assert.deepEqual([side.hp, fly.hp, dig.hp, friend.hp], [10, 20, 28, 10]);
});

test('大步长越过一只迎面走来的巨人，只结算两者实际重叠的时长', () => {
  const sim = level('cactus');
  sim.plant('cactus', 2, 1);
  const giant = mob(sim, 2, 'white');
  sim.update(8);
  const hits = Math.floor(1 / (ZOMBIES.white.speed + ZOMBIES.basic.speed) / 0.5);
  assert.equal(giant.hp, ZOMBIES.white.hp - hits * 2);
  assert.equal(sim.rollers[0].contacts.size, 0);
});

for (const kind of ['catapult', 'alcatapult', 'wthrow']) {
  test(kind + ' 只打同行右侧目标，近的优先', () => {
    const sim = level(kind);
    sim.plant(kind, 2, 3);
    mob(sim, 2);
    mob(sim, 4, 'basic', 1);
    tickPlants(sim, 3);
    assert.equal(sim.projs.length, 0);
    mob(sim, 7);
    mob(sim, 5);
    tickPlants(sim, 0.01);
    const p = sim.projs[0];
    assert.deepEqual([p.launchCol, p.x, p.tx, !!p.persimmon], [3, 3, 5, kind === 'wthrow']);
    tickProjs(sim, 0.05);
    assert.ok(p.x > 3 && p.x < 5);
  });
}

test('队列里的僵尸不被电豆锁在画外，进入草坪后仍能被推到边界并击杀', (t) => {
  const sim = level('epopper');
  sim.plant('epopper', 2, 1);
  const z = mob(sim, COLS + 0.3);
  tickPlants(sim, 2);
  assert.equal(sim.projs.length, 0);
  bolt(sim, z.x);
  assert.equal(z.zapT, undefined);
  assert.equal(z.hp, 10);
  sim.projs = [];
  t.mock.method(Math, 'random', () => 0);
  z.x = KNOCK_MAX_X - 0.25;
  bolt(sim, z.x);
  assert.deepEqual([z.hp, z.zapT, z.x], [9, 0.5, KNOCK_MAX_X]);
  sim.wave = sim.level.waves.length;
  for (let i = 0; i < 9; i++) bolt(sim, z.x);
  sim.update(0.01);
  assert.deepEqual([sim.kills, sim.result], [1, 'win']);
});

test('大风与击退都不能把目标推出场，场外待进场者原位，四类首领不位移', () => {
  const sim = level();
  const kinds = ['ufo', 'mech', 'wmech', 'jship'];
  const bosses = kinds.map((k) => mob(sim, 8.4, k));
  const next = mob(sim, 11),
    enemy = mob(sim, 8.4);
  applyCard(sim, 'wind');
  for (const z of sim.zombies) pushBack(z, 0.5);
  assert.equal(enemy.x, KNOCK_MAX_X);
  assert.equal(next.x, 11);
  assert.ok(bosses.every((z) => z.x === 8.4));
});

test('机甲的固定站位仍在电豆射程内，连续麻痹不会卡死飞碟和翡翠船的限伤窗口', () => {
  const mech = level();
  const z = mob(mech, COLS - 0.4, 'mech');
  bolt(mech, z.x);
  assert.equal(z.hp, ZOMBIES.mech.hp - 1);
  for (const kind of ['ufo', 'jship']) {
    const sim = level();
    const boss = mob(sim, 8.4, kind);
    boss.dmgAcc = UFO_DMG_CAP;
    boss.zapT = 2;
    sim.update(1);
    bolt(sim, boss.x);
    assert.equal(boss.hp, ZOMBIES[kind].hp - 1);
  }
});
