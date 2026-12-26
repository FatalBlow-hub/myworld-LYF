/** 选关与配队页。只接收解锁状态和进度快照，点击和发奖仍由面板处理。 */
import { LEVELS, META_UNLOCKS, PLANTS, type PvzProgress, type PlantKind } from '../data';
import { type PvzWorld, GAME_TABS, worldsLeft, plantHome } from '../pool';
import { JADE_BOSS_COINS, JADE_BOSS_TEA } from '../jade-data';
import { scene } from './scenery';
import { portrait } from './flora';
import {
  type C,
  W,
  H,
  ink,
  cream,
  honey,
  box,
  plate,
  text,
  line,
  leaf,
  solar,
  star,
  gem,
  oval,
  shape,
  wash,
} from './ink';
export const TAB_X = 6,
  TAB_STEP = 65,
  TAB_W = 61;
export const stageCell = (i: number) => ({ x: 35 + (i % 5) * 66, y: 104 + Math.floor(i / 5) * 56, w: 52, h: 42 });
export const claimCell = (k: number) => ({ x: 10 + k * 64, y: 486, w: 60, h: 50 });
function lock(c: C, x: number, y: number, k = 1) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  box(c, -3, -6, 6, 10, 3, '', '#d4ece6', 1.8);
  box(c, -5, -1, 10, 8, 2, '#b4d6d3', ink, 0.8);
  line(c, 0, 2, 0, 4, ink, 1.7);
  c.restore();
}
function stage(c: C, i: number, n: number, done: number, ok: boolean) {
  const b = stageCell(n),
    lv = LEVELS[i],
    passed = done > n,
    focus = ok && !passed;
  const name = lv.boss ? '首领' : String(n + 1);
  c.save();
  c.translate(b.x, b.y);
  if (focus) {
    oval(c, 26, 22, 34, 30, '#fff2a960');
    plate(c, 0, 0, b.w, b.h, '#fff396', '#ffae2a', 11, '#693b20');
    box(c, 1, 1, 50, 40, 9, '', '#fffccb', 2);
    leaf(c, 6, 4, -0.9, 0.68);
    leaf(c, 7, 3, 0.1, 0.5);
  } else if (passed) {
    plate(c, 0, 0, b.w, b.h, '#8be782', '#24966b', 10, '#105044');
    oval(c, 45, 5, 7, 7, '#155843', '#fce390', 1);
    shape(c, 'M42 5L44 7L48 3', '', cream, 1.6);
  } else {
    box(c, 0, 2, 52, 42, 10, '#1228397a');
    box(c, 0, 0, 52, 42, 10, wash(c, 0, 42, '#305868e3', '#123a45e6'), '#133c46', 1.6);
    box(c, 1.5, 1.5, 49, 38, 9, '', '#d0f2de38', 1);
    lock(c, 9, 9, 0.76);
  }
  if (lv.special) star(c, 42, 9, 6);
  if (lv.boss) shape(c, 'M15 5L21 9L26 4L32 9L37 5L35 13H17Z', '#ff9061', '#722e22', 1.3);
  const unlock = lv.unlock[0];
  const size = lv.boss ? 13 : focus ? 25 : 19;
  text(
    c,
    name,
    unlock ? 20 : 26,
    lv.boss ? 27 : 21.5,
    size,
    focus ? '#803b1a' : passed ? cream : '#d9e9e4',
    lv.boss ? 40 : 29,
    passed ? '#25604a' : '',
  );
  if (unlock) portrait(c, unlock, 41, 30, 0.48);
  c.restore();
}
export function atlas(
  c: C,
  world: PvzWorld,
  prog: PvzProgress,
  sun: number,
  owned: PlantKind[],
  playable: (i: number) => boolean,
) {
  scene(c, world);
  box(c, 0, 0, W, 55, 0, wash(c, 0, 55, '#154b5d99', '#154b5d00'));
  portrait(c, 'sunflower', 31, 29, 1.14);
  text(c, '植物大战僵尸', 132, 29, 23, '#fff4ba', 156, '#20423c');
  plate(c, 217, 17, 47, 24, '#2b7064', '#135552', 9);
  text(c, '选关', 240, 29, 12);
  box(c, 288, 13, 101, 31, 15, '#123d44', '#fff5bd', 1.4);
  solar(c, 305, 28, 12);
  text(c, Math.floor(sun), 350, 29, 15, honey, 63);
  const left = worldsLeft(prog);
  GAME_TABS.forEach(({ key, cn }, i) => {
    const x = TAB_X + i * TAB_STEP,
      on = world === key;
    plate(c, x, 58, TAB_W, 26, on ? '#ffea88' : '#326565', on ? '#ffb239' : '#133e49', 7);
    text(c, cn, x + TAB_W / 2, 71, 11.5, on ? '#683218' : cream, 54);
    if (key === 'jade' && left.length) lock(c, x + 55, 58, 0.8);
  });
  const tab = GAME_TABS.find((a) => a.key === world)!;
  let n = 0;
  LEVELS.forEach((lv, i) => {
    if (tab.match(lv)) {
      stage(c, i, n++, prog[world], playable(i));
    }
  });
  if (world === 'jade') {
    const parts = left.map((w) => w.cn + ' ' + w.done + '/' + w.total);
    plate(c, 30, 156, 340, parts.length ? 70 : 36, '#226b60', '#104441', 11);
    text(
      c,
      parts.length
        ? '其他五个世界全通关后开启'
        : '首次通关奖励  ' + JADE_BOSS_COINS + ' 岛币、无尽方块、茶叶 × ' + JADE_BOSS_TEA,
      200,
      174,
      13,
      honey,
      318,
    );
    if (parts.length) {
      text(c, parts.slice(0, 3).join('   '), 200, 194, 11.5);
      text(c, parts.slice(3).join('   '), 200, 211, 11.5);
    }
  }
  if (n <= 15) {
    portrait(c, LEVELS.find((l) => tab.match(l))?.unlock[0] ?? 'sunbud', 83, 375, 2.35);
    portrait(c, 'pea', 144, 389, 1.5);
  }
  box(c, 118, 433, 164, 21, 10, '#123a39e6');
  text(c, tab.cn + '    ' + Math.min(prog[world], n) + ' / ' + n, 200, 444, 11.6, cream);
  leaf(c, 18, 475, 0.48, 0.7);
  text(c, '通用植物', 31, 470, 13, cream, 80, '', 'left');
  text(c, '解锁后可在各个世界使用', 386, 470, 10.5, '#bae1ce', 224, '', 'right');
  META_UNLOCKS.forEach((u, k) => {
    const { x, y, w, h } = claimCell(k),
      has = owned.includes(u.kind),
      met = u.met(prog),
      poor = sun < u.cost;
    const lit = !has && met;
    plate(c, x, y, w, h, lit ? '#ffe693' : has ? '#48875d' : '#336259', lit ? '#e79e3f' : '#143c40', 7);
    portrait(c, u.kind, x + 13, y + 15, 0.53);
    const fill = lit ? ink : cream;
    text(c, u.cn, x + 40, y + 11, 10, fill, 36);
    if (!has) {
      solar(c, x + 29, y + 23, 5.5);
      text(c, u.cost, x + 44, y + 23, 10, lit ? ink : honey, 22);
    }
    const ratio = Math.min(1, u.prog(prog) / u.target);
    box(c, x + 5, y + 30, 50, 3, 1.5, '#12383d');
    if (ratio) box(c, x + 5, y + 30, 50 * ratio, 3, 1.5, '#88e271');
    text(
      c,
      has ? '已领取' : met ? (poor ? '缺阳光' : '领取') : u.prog(prog) + ' / ' + u.target,
      x + 30,
      y + 42,
      10,
      lit ? '#702e15' : '#c2f7dd',
      52,
    );
  });
  line(c, 16, 550, 384, 550, '#ffffff24');
  star(c, 25, 566, 6);
  text(c, '特殊关', 54, 566, 11);
  lock(c, 106, 565, 0.85);
  text(c, '待解锁', 135, 566, 11);
  portrait(c, 'sunbud', 190, 566, 0.44);
  text(c, '关卡奖励', 225, 566, 11);
  text(c, 'Esc / M 退出', 346, 566, 11, '#b7e0d7', 80);
  box(c, 12, 584, 376, 43, 10, '#0a242c9e', '#4d796c', 1);
  text(c, '点阳光收集能量，选一张植物卡后点草坪种下', 200, 597, 11.5, cream);
  text(c, '用铲子移除植物，点助力卡再点草坪使用', 200, 615, 11, '#afddcf');
}
/** 短卡池下的空地展示实际已选成员。完整名单仍在原触控区。 */
export function lineup(c: C, picked: PlantKind[], count: number) {
  if (count > 20) return;
  const k = Math.min(count > 16 ? 1.18 : count > 12 ? 1.78 : 2.52, 6.9 / Math.max(1, picked.length));
  picked.forEach((kind, i) => {
    const x = 200 + (i - (picked.length - 1) / 2) * k * 48,
      y = 414 + Math.cos(i * 2.5) * 6;
    oval(c, x, y, 18 * k, 4 * k, '#2155344a');
    portrait(c, kind, x, y - 21 * k, k);
  });
  const d = PLANTS[picked[picked.length - 1]];
  if (d) {
    const name = d.cn;
    text(c, '已选   ' + name, 188, 478, 14, cream, 278, '', 'right');
    (d.cur === 'gems' ? gem : solar)(c, 212, 478, 10);
    text(c, d.cost + (d.cur === 'gems' ? ' 翡翠石' : ' 阳光'), 229, 478, 13, honey, 133, '', 'left');
  } else text(c, '至少选择一株植物', 200, 478, 13, cream, 290);
}
export function squad(c: C, world: PvzWorld, number: number, n: number, max: number) {
  scene(c, world);
  plate(c, 30, 20, 70, 30, '#427c69', '#165053', 9);
  text(c, '‹  返回', 65, 35, 14);
  text(c, '第 ' + number + ' 关', 186, 34, 23, cream, 145, ink);
  box(c, 288, 20, 88, 30, 15, ink);
  text(c, '已选 ' + n + ' / ' + max, 332, 35, 12, honey);
  const tab = GAME_TABS.find((t) => t.key === world)!;
  plate(c, 13, 58, 374, 26, '#276361', '#153e42', 8);
  text(c, tab.cn + '    ·    点卡片加入队伍，再点一次取消', 200, 71, 12);

  plate(c, 120, 560, 160, 38, n ? '#ffe779' : '#739893', n ? '#ffac27' : '#537473', 13);
  text(c, '开始战斗', 200, 579, 17, n ? '#653016' : ink);
}
export function token(c: C, k: PlantKind, x: number, y: number, w: number, h: number, at: number) {
  const d = PLANTS[k],
    home = plantHome(k),
    on = at >= 0;
  plate(c, x, y, w, h, on ? '#fff2bb' : '#26504e', on ? '#fbc267' : '#10383f', 7, on ? '#703d23' : ink);
  const tint = on ? ink : cream;
  oval(c, x + 19, y + 23, 15.5, 16.5, on ? '#ffe28a' : '#addac929', on ? '#db9332' : '#b8ecd14d', 1);
  portrait(c, k, x + 19, y + 23, 0.74);
  text(c, d.cn, x + 61, y + 10.5, 10.5, tint, 53);
  (d.cur === 'gems' ? gem : solar)(c, x + 48, y + 24, 6);
  text(c, d.cost, x + 68, y + 24, 11, tint, 30);
  box(c, x + 38, y + 32, 46, 10, 4, on ? '#975526' : '#0e2d32');
  text(c, home.cn, x + 61, y + 37.5, 8.5, on ? cream : '#c5f3da', 42);
  if (on) {
    oval(c, x + 6, y + 7, 7, 7, '#14744f', '#fff6a4', 1);
    text(c, at + 1, x + 6, y + 7.3, 9.2, cream, 11);
  }
}
export function outcome(c: C, won: boolean, title: string, detail: string) {
  box(c, 0, 0, W, H, 0, '#081d28af');
  plate(c, 20, 174, 360, 175, '#2c6b58', '#0c373d', 20, '#ffdb82');
  for (const side of [-1, 1]) leaf(c, 200 + side * 40, 189, side * 1.13, 1.7);
  portrait(c, won ? 'sunflower' : 'nut', 200, 168, 1.93);
  text(c, title, 200, 239, 26, won ? '#ffea85' : '#ffb69f', 328, ink);
  text(c, detail, 200, 279, 14.5, cream, 330);
  text(c, '点击画面返回选关', 200, 322, 12, '#bfe9d6');
}
