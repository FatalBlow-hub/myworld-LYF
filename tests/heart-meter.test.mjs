import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { heartSlice } = await load('/src/ui/hud/HeartMeter.ts');
const { Health } = await load('/src/player/stats/Health.ts');
const { createBody } = await load('/src/player/motion/Physics.ts');
const { COOKED_MEAT, PEACH, RAW_MEAT, RICE_GRAIN } = await load('/src/world/blocks/Block.ts');

test('每扣 1 点只减少半颗心，回 1 点精准填回同一半', () => {
  assert.deepEqual(heartSlice(9, 20, 19), { fill: 50, left: 50, right: 100 });
  assert.deepEqual(heartSlice(9, 19, 18), { fill: 0, left: 0, right: 50 });
  assert.deepEqual(heartSlice(9, 18, 19), { fill: 50, left: 0, right: 50 });
  assert.deepEqual(heartSlice(9, 19, 20), { fill: 100, left: 50, right: 100 });
  assert.deepEqual(heartSlice(8, 20, 19), { fill: 100, left: 100, right: 100 });
  assert.deepEqual(heartSlice(0, 1, 0), { fill: 0, left: 0, right: 50 });
});

test('吃生肉扣半颗，稻粒补半颗，满血时只显示实际增量，保留小数血量', () => {
  const health = new Health('survival');
  const changes = [];
  health.onHpChange = (from, to) => changes.push([from, to]);
  health.eat(RAW_MEAT);
  assert.equal(health.hearts, 9.5);
  health.eat(RICE_GRAIN);
  health.eat(COOKED_MEAT);
  health.damage(1);
  health.eat(PEACH);
  assert.equal(health.hearts, 9.75);
  assert.deepEqual(heartSlice(9, 19, 19.5), { fill: 75, left: 50, right: 75 });
  health.eat(COOKED_MEAT);
  assert.deepEqual(changes, [[20, 19], [19, 20], [20, 19], [19, 19.5], [19.5, 20]]);
});

test('盔甲全挡、同步存档和重生不显示治疗，低血量恢复从第 10 秒开始逐次提示', () => {
  const health = new Health('survival');
  const body = createBody(0, 0, 0);
  const changes = [];
  health.onHpChange = (from, to) => changes.push([from, to]);
  health.hp = 3;
  health.mobDamageFilter = () => 0;
  health.damage(2, true);
  health.update(9, body, 0, true);
  assert.deepEqual(changes, []);
  health.update(1, body, 0, true);
  health.update(6, body, 0, true);
  health.update(20, body, 0, true);
  health.respawn(true);
  assert.deepEqual(changes, [[3, 4], [4, 5]]);
});
