/** 游戏日历 — 纯计算：季节、往后翻日子、HUD 上的日期那一行（星期几） */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);

const { START_DATE, advanceDate, dateLabel, monthInSeason, seasonOf, weekdayOf } = await load('/src/core/loops/Calendar.ts');

test('开局是 7 月 8 日：夏季、周五', () => {
  assert.deepEqual(START_DATE, { month: 7, day: 8 });
  assert.equal(seasonOf(START_DATE), 'summer');
  assert.equal(dateLabel(START_DATE), '☀️ 7月8日 · 夏季 · 周五');
});

test('星期 7 天一轮，0 = 周一', () => {
  for (let i = 0; i < 21; i++) {
    assert.equal(weekdayOf(advanceDate(START_DATE, i)), (4 + i) % 7);
  }
  assert.equal(weekdayOf({ month: 1, day: 1 }), 0, '1 月 1 日是第 0 天，算周一');
});

test('往后翻日子会跨月、跨年，也能往前翻', () => {
  assert.deepEqual(advanceDate({ month: 7, day: 10 }), { month: 8, day: 1 });
  assert.deepEqual(advanceDate({ month: 12, day: 10 }), { month: 1, day: 1 });
  assert.deepEqual(advanceDate({ month: 7, day: 10 }, -9), { month: 7, day: 1 });
  assert.deepEqual(advanceDate({ month: 7, day: 8 }, -1), { month: 7, day: 7 });
});

test('四季按月份分：12~2 冬、3~5 春、6~8 夏、9~11 秋；每季第二个月旅者来', () => {
  const cases = [[12, 'winter'], [1, 'winter'], [2, 'winter'], [3, 'spring'], [5, 'spring'], [6, 'summer'], [8, 'summer'], [9, 'autumn'], [11, 'autumn']];
  for (const [month, season] of cases) assert.equal(seasonOf({ month, day: 1 }), season);
  assert.equal(monthInSeason({ month: 1, day: 1 }), 1, '1 月是冬季第二个月');
  assert.equal(monthInSeason({ month: 12, day: 1 }), 0);
  assert.equal(monthInSeason({ month: 8, day: 1 }), 2);
});
