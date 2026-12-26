/** 存档的老档清理 — 玩法删掉后，老存档里剩下的东西不能跟着回到游戏里
 *  （2026-12-18 小战士召唤蛋/弓、2026-12-25 白萝卜）。
 *  读档的每条路（本地 / 网页备份 / 服务器 / 朋友岛）都过 migrateSave，所以只测它。 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);

const { migrateSave } = await load('/src/core/Save.ts');
const { BLOCKS, DIRT, STONE } = await load('/src/world/blocks/Block.ts');

/** 已经下架的物品编号（编号保留不复用） */
const REMOVED = { 白萝卜: 337, 小战士召唤蛋: 252, 小战士弓: 317 };

/** 造一份老档：每个能装东西的地方都塞着「7 个泥土 + 5 个已下架的东西」，另有一箱石头和一个掉在地上的石头 */
function legacySave(removedId) {
  const both = [{ id: DIRT, count: 7 }, { id: removedId, count: 5 }];
  return {
    v: 1, mode: 'survival', slot: 0, hp: 20, oxygen: 10, islandType: 'persimmon',
    spawn: { x: 0, y: 0, z: 0 }, body: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
    inv: {
      hotbar: [...both], storage: [...both], armor: [...both], waistbag: [...both],
      craftIn: [...both], craftBig: [...both], held: { id: removedId, count: 3 },
    },
    chunks: {}, meta: {},
    chests: { '0,0,0': [...both], '9,0,0': [{ id: STONE, count: 64 }] },
    furnaces: { '1,0,0': { slots: [...both], progress: 0.5, soul: true } },
    machines: { '2,0,0': [...both] },
    drops: [
      { id: removedId, count: 2, x: 1, y: 2, z: 3, age: 4 },
      { id: STONE, count: 8, x: 5, y: 6, z: 7, age: 0 },
    ],
  };
}

for (const [name, id] of Object.entries(REMOVED)) {
  test(`老档里的${name}（${id}）读档时从背包、箱子、熔炉、冰淇淋机、地上全部清掉`, () => {
    const out = migrateSave(legacySave(id));
    const slotLists = [
      out.inv.hotbar, out.inv.storage, out.inv.armor, out.inv.waistbag, out.inv.craftIn, out.inv.craftBig,
      ...Object.values(out.chests), ...Object.values(out.furnaces).map((f) => f.slots), ...Object.values(out.machines),
    ];
    for (const slots of slotLists) assert.equal(slots.some((s) => s?.id === id), false, `还有${name}留在格子里`);
    assert.equal(out.inv.held, null, '手里捏着的也要清');
    assert.equal(out.drops.some((d) => d.id === id), false, '掉在地上的也要清');
  });

  test(`清${name}的时候别的东西原地不动：泥土还在原来的下标、石头一箱一堆都在`, () => {
    const out = migrateSave(legacySave(id));
    // 清掉的那一格留成空位，后面的东西不往前挪（不然背包里放东西的位置会变）
    assert.deepEqual(out.inv.hotbar, [{ id: DIRT, count: 7 }, null]);
    assert.deepEqual(out.inv.storage, [{ id: DIRT, count: 7 }, null]);
    assert.deepEqual(out.inv.craftBig, [{ id: DIRT, count: 7 }, null]);
    assert.deepEqual(out.chests['0,0,0'], [{ id: DIRT, count: 7 }, null]);
    assert.deepEqual(out.chests['9,0,0'], [{ id: STONE, count: 64 }]);
    assert.deepEqual(out.furnaces['1,0,0'], { slots: [{ id: DIRT, count: 7 }, null], progress: 0.5, soul: true });
    assert.deepEqual(out.machines['2,0,0'], [{ id: DIRT, count: 7 }, null]);
    assert.deepEqual(out.drops, [{ id: STONE, count: 8, x: 5, y: 6, z: 7, age: 0 }]);
  });
}

test('清理不改原存档对象（返回的是新数组）', () => {
  const raw = legacySave(337);
  const before = JSON.stringify(raw);
  migrateSave(raw);
  assert.equal(JSON.stringify(raw), before);
});

test('清理做几遍结果都一样（存回去再读不会越清越多）', () => {
  const once = migrateSave(legacySave(337));
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(once))), once);
});

test('已下架的编号不能被新东西复用：它们不在方块表里，不然读档时清的就是新东西', () => {
  for (const id of Object.values(REMOVED)) assert.equal(BLOCKS[id], undefined, `编号 ${id} 又被占用了`);
});
