import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { buildVoidRealm, voidPlatformSpot, VOID_SPAWN } = await load('/src/world/maps/VoidRealm.ts');
const { VOID_REALM } = await load('/src/config/scenes.ts');
const { SOUL_PLANKS, SOUL_PORTAL } = await load('/src/world/blocks/Block.ts');

test('灵魂虚空恰好铺满 14×14，回程门与落点都在平台上', () => {
  const blocks = new Map();
  const world = {
    terrainGen: true,
    setBlock(x, y, z, id) { blocks.set([x, y, z].join(','), { x, y, z, id }); },
  };
  buildVoidRealm(world);
  assert.equal(world.terrainGen, false);
  assert.equal(VOID_REALM.PLATFORM, 14);
  const y = VOID_REALM.PLATFORM_Y;
  const floor = [...blocks.values()].filter(b => b.y === y);
  assert.equal(floor.length, 196);
  for (let x = -7; x < 7; x++) {
    for (let z = -7; z < 7; z++) {
      assert.equal(blocks.get([x, y, z].join(','))?.id, SOUL_PLANKS);
    }
  }
  const gate = [...blocks.values()].filter(b => b.id === SOUL_PORTAL);
  assert.equal(gate.length, 6);
  for (const cell of gate) {
    assert.equal(cell.x, 5);
    assert.ok(cell.z === -1 || cell.z === 0);
    assert.ok(cell.y >= y + 1 && cell.y <= y + 3);
  }
  for (const spot of [VOID_SPAWN, ...Array.from({ length: 32 }, voidPlatformSpot)]) {
    assert.equal(spot.y, y + 1);
    assert.equal(blocks.get([Math.floor(spot.x), y, Math.floor(spot.z)].join(','))?.id, SOUL_PLANKS);
  }
});
