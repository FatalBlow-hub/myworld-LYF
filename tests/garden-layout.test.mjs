/** 记录小游戏沿用的交互坐标，不需要 DOM、账号或存档。 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { PVZ_W, PVZ_H, beanAt, shovelAt, cardAt, cellAt, sunAt, boostAt } = await load('/src/ui/panels/pvz/draw.ts');
const { stageCell, claimCell } = await load('/src/ui/panels/pvz/art/book.ts');
const { density } = await load('/src/ui/panels/pvz/art/ink.ts');
const { PickList } = await load('/src/ui/panels/PvzPick.ts');

test('画布物理宽高翻倍时，关卡、领取按钮和阵容仍按原坐标命中', () => {
  assert.deepEqual([PVZ_W, PVZ_H], [400, 640]);
  for (const [dpr, scale] of [[1, 2], [2, 2], [2.5, 3], [4, 3]]) {
    assert.equal(density(dpr), scale);
  }
  assert.deepEqual(stageCell(0), { x: 35, y: 104, w: 52, h: 42 });
  assert.deepEqual(stageCell(29), { x: 299, y: 384, w: 52, h: 42 });
  assert.deepEqual(claimCell(5), { x: 330, y: 486, w: 60, h: 50 });
  assert.equal(PickList.chosenAt(323, 545, 10), 9);
  assert.equal(PickList.chosenAt(323, 545, 9), -1);
});

test('战场 45 格、工具、植物卡和助力卡沿用原有热区', () => {
  const sim = { cards: Array(10).fill('pea'), pendingCards: ['freeze'], suns: [{ x: 2, y: 1 }] };
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      assert.deepEqual(cellAt(40 + 40 * col, 158 + 76 * row), { row, col });
    }
  }
  assert.equal(cellAt(380, 499), null);
  assert.equal(cellAt(20, 500), null);
  assert.equal(sunAt(sim, 120, 234), sim.suns[0]);
  assert.equal(cardAt(sim, 370, 74), 9);
  assert.equal(cardAt(sim, 20, 93), -1);
  assert.equal(cardAt({ cards: ['pea', 'nut'] }, 50, 64), 1);
  assert.equal(boostAt(sim, 350, 618), 0);
  assert.equal(boostAt(sim, 350, 595), -1);
  assert.ok(beanAt(70, 8) && !beanAt(135, 8));
  assert.ok(shovelAt(180, 36) && !shovelAt(181, 36));
});
