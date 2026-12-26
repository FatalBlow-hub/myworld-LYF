/** 快捷合成只用内存背包，不连接账号或读写存档。 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { Inventory, stackMaxFor } = await load('/src/player/Inventory.ts');
const { basics, prepareCraft, quickCraft } = await load('/src/player/QuickCraft.ts');
const { WOOD, PLANKS, CRAFTING_TABLE, CHEST, STICK, STONE, COMPUTER, SAND_BALL } =
  await load('/src/world/blocks/Block.ts');

test('快捷合成仅提供四种基础配方，数量和材料与手动合成一致', () => {
  assert.deepEqual(new Set(basics.map((r) => r.out)), new Set([PLANKS, CRAFTING_TABLE, CHEST, STICK]));
  for (const r of basics) {
    const inv = new Inventory('survival');
    const [[id, count]] = r.needs;
    inv.add(id, count);
    quickCraft(inv, r.out);
    assert.equal(inv.countOf(id), 0);
    assert.equal(inv.countOf(r.out), r.outCount);
    assert.equal(inv.held, null);
  }
});

test('预览不会扣料，制作优先用手里所拿材料，保留电脑编号和手动合成格', () => {
  const inv = new Inventory('survival');
  inv.held = { id: PLANKS, count: 3 };
  inv.storage[0] = { id: PLANKS, count: 2 };
  inv.hotbar[0] = { id: COMPUTER, count: 1, pc: 617 };
  inv.craftIn[0] = { id: WOOD, count: 2 };
  const before = structuredClone({ ...inv });
  prepareCraft(inv, CRAFTING_TABLE);
  assert.deepEqual({ ...inv }, before);
  const bar = inv.hotbar;
  quickCraft(inv, CRAFTING_TABLE);
  assert.equal(inv.hotbar, bar);
  assert.equal(inv.hotbar[0].pc, 617);
  assert.equal(inv.countOf(PLANKS), 1);
  assert.equal(inv.countOf(CRAFTING_TABLE), 1);
  assert.deepEqual(inv.craftIn, before.craftIn);
});

test('满包只允许扣料后能容纳产物的操作', () => {
  const inv = new Inventory('survival');
  for (const slots of [inv.hotbar, inv.storage]) {
    for (let i = 0; i < slots.length; i++) slots[i] = { id: STONE, count: stackMaxFor(STONE) };
  }
  inv.hotbar[0] = { id: WOOD, count: 2 };
  const before = structuredClone({ ...inv });
  assert.equal(quickCraft(inv, PLANKS), '背包已满');
  assert.deepEqual({ ...inv }, before);
  inv.hotbar[0].count = 1;
  quickCraft(inv, PLANKS);
  assert.deepEqual(inv.hotbar[0], { id: PLANKS, count: 4 });
});

test('材料不足、手持其他物品或非快捷配方时保留原物品', () => {
  const inv = new Inventory('survival');
  inv.add(PLANKS, 3);
  quickCraft(inv, CHEST);
  inv.held = { id: COMPUTER, count: 1, pc: 33 };
  quickCraft(inv, STICK);
  quickCraft(inv, SAND_BALL);
  assert.equal(inv.countOf(PLANKS), 3);
  assert.equal(inv.countOf(STICK), 0);
  assert.equal(inv.held.pc, 33);
});
