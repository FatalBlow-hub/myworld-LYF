/** 只检查皮肤的注册、商店和读档，不创建渲染器。 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { Appearance, STARTER_SKINS } = await load('/src/core/Appearance.ts');
const { CHARACTER_KINDS, CHARACTER_NAMES, isCharacterKind } = await load('/src/entities/creatures/Character.ts');
const { SPECIAL_GOODS } = await load('/src/world/economy/Shop.ts');
const { CN } = await load('/src/admin/GameStat.ts');

test('角色、货架和中文名一致，星邮小狐在特殊物品售卖机单独解锁', () => {
  const sold = SPECIAL_GOODS.filter((g) => g.unlock);
  assert.deepEqual([...STARTER_SKINS, ...sold.map((g) => g.unlock)], CHARACTER_KINDS);
  assert.equal(new Set(CHARACTER_KINDS).size, CHARACTER_KINDS.length);
  assert.ok(CHARACTER_KINDS.every((k) => isCharacterKind(k) && CHARACTER_NAMES[k] && CN[k]));
  assert.equal(sold.find((g) => g.unlock === 'starfox').price, 58);
});

test('旧皮肤不丢失，解锁后可切换，保存再读可继续使用', () => {
  const a = new Appearance();
  a.load({ character: 'dog', skins: ['dog', 'ghost'] });
  assert.equal(a.owns('starfox'), false);
  assert.equal(a.unlock('starfox'), true);
  assert.equal(a.unlock('starfox'), false);
  a.swap();
  assert.equal(a.character, 'ghost');
  a.swap();
  assert.equal(a.character, 'starfox');
  const b = new Appearance();
  b.load({ character: a.character, skins: a.owned });
  assert.deepEqual(b.owned, a.owned);
  assert.equal(b.character, 'starfox');
  b.swap();
  assert.equal(b.character, 'steve');
});
