/** DIY 手册条目表 — 条目编号就是存档里「学会了哪条」的键（RecipeBook.learned），
 *  这张表的编号错一位，老玩家学会的方法就全串了。玩法删掉时条目只在原位标 removed，不真删（见 Tutorial.removed）。 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);

const { ACTIVE_TUTORIAL_IDS, TUTORIALS, recipeEntryOf } = await load('/src/world/recipes/Tutorials.ts');
const { BLOCKS, BAG_WOOL, ROPE, SAND_BALL } = await load('/src/world/blocks/Block.ts');

test('条目表的锚点编号：下架的白萝卜条目、风怪那两条、手册最后一批（流浪商人）', () => {
  // 这几个编号被老存档引用。要往这些条目前面插新条目，先想清楚老玩家学会的编号怎么对上；
  // 确实要动的话，改这些数的同时得补一条读档时给 learned 重新编号的迁移
  const removedIds = TUTORIALS.map((t, i) => (t.removed ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(removedIds, [169], '下架条目应该只有白萝卜这一条，而且还在 169 号');
  // 2026-12-26 加流浪商人那一批之前的末尾：风怪的雪球配方 212、沙球雪球怎么用 213
  assert.equal(TUTORIALS[213].icon, SAND_BALL);
  assert.equal(TUTORIALS[213].text.startsWith('使用：'), true);
  // 之后追加的 6 条：草莓 / 蓝莓拆籽两条配方、两条种法、流浪商人、盲盒
  assert.equal(TUTORIALS.length, 220);
  assert.deepEqual(TUTORIALS.slice(214).map((t) => t.icon), [425, 430, 425, 430, 435, 435]);
});

test('下架的条目只占编号：文字里写着它已经下架，图标留空（图标指向的东西已经删了）', () => {
  const t = TUTORIALS[169];
  assert.equal(t.removed, true);
  assert.match(t.text, /白萝卜/);
  assert.equal(t.icon, undefined);
});

test('在架的条目 = 全部条目去掉下架的（编号还是表里的原编号）', () => {
  const expected = TUTORIALS.map((_, i) => i).filter((i) => !TUTORIALS[i].removed);
  assert.deepEqual(ACTIVE_TUTORIAL_IDS, expected);
  assert.equal(ACTIVE_TUTORIAL_IDS.includes(169), false);
});

test('白萝卜条目前后两条还挨着它：前一条羊毛腰包、后一条拴动物的绳索', () => {
  assert.equal(TUTORIALS[168].icon, BAG_WOOL);
  assert.equal(TUTORIALS[170].icon, ROPE);
  assert.equal(TUTORIALS[170].removed, undefined);
});

test('在架条目用到的图标和材料都是方块表里真有的东西（不留指向已删物品的图标）', () => {
  for (const [i, t] of TUTORIALS.entries()) {
    if (t.removed) continue;
    if (t.icon != null) assert.ok(BLOCKS[t.icon], `${i} 号条目的图标 ${t.icon} 不在方块表里`);
    for (const [id] of t.needs ?? []) assert.ok(BLOCKS[id], `${i} 号条目的材料 ${id} 不在方块表里`);
  }
});

test('按产物找合成条目：找得到的是在架的「合成：…」那一条；已删的东西找不到', () => {
  const id = recipeEntryOf(SAND_BALL);
  assert.ok(id >= 0);
  assert.ok(TUTORIALS[id].text.startsWith('合成：'));
  assert.equal(ACTIVE_TUTORIAL_IDS.includes(id), true);
  assert.equal(recipeEntryOf(337), -1);
});

test('条目文字没有重复（表末尾按文字去重，重了就说明有条目被悄悄吞掉、编号会少一个）', () => {
  const texts = TUTORIALS.map((t) => t.text);
  assert.equal(new Set(texts).size, texts.length);
});
