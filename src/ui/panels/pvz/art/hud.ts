/** 战斗栏。命中框与画面都从原来的逻辑坐标读取，数值过长时只压缩文字。 */
import { type C, W, H, ink, honey, cream, box, oval, plate, text, shape, wash, line, leaf, solar, gem } from './ink';
import type { PvzSim } from '../engine';
import { CARDS, PLANTS, CACTUS_DMG, CACTUS_EVERY } from '../data';
import { portrait } from './flora';

export const CARDS_Y = 54,
  BOOST_H = 34,
  SHOVEL_X = 140,
  SHOVEL_W = 40;
export function cardLayout(sim: PvzSim) {
  const x0 = 4,
    step = Math.min(44, (W - x0 - 8) / Math.max(1, sim.cards.length));
  return { x0, step, w: step - 4 };
}
function tool(c: C, x: number, w: number, on: boolean) {
  plate(c, x, 8, w, 28, on ? '#ffd963' : '#388673', on ? '#ee9a29' : '#1d554f', 7, on ? '#fff6ab' : ink);
}
function tools(c: C, sim: PvzSim, level: number, bean: boolean, shovel: boolean) {
  box(c, 0, 0, W, 100, 0, wash(c, 0, 102, '#153a3f', '#246053', '#533d29'));
  box(c, 0, 43, W, 55, 4, wash(c, 43, 55, '#b36b38', '#864022'), '#542d20', 2);
  for (const y of [46, 95]) line(c, 0, y, W, y, '#f0b95f', 2);
  box(c, 4, 8, 61, 28, 9, '#102e31', '#608e69', 1);
  solar(c, 17, 22, 11);
  text(c, Math.floor(sim.sun), 45, 23, 14, '#ffde73', 34);
  tool(c, 70, 64, bean);
  c.save();
  c.translate(87, 22);
  shape(c, 'M-6 9C-14 5 -6 -13 6 -9C12 -5 1 12 -6 9Z', '#79cf50', ink);
  for (let i = -1; i <= 1; i++) oval(c, i * 3.7, -i * 4, 3, 3, '#dfff74', '#488c39', 0.9);
  c.restore();
  text(c, '×' + sim.beans, 114, 23, 13, bean ? ink : cream, 29);
  tool(c, SHOVEL_X, SHOVEL_W, shovel);
  c.save();
  c.translate(SHOVEL_X + SHOVEL_W / 2, 22);
  c.rotate(0.65);
  line(c, 0, -10, 0, 6, ink, 5);
  line(c, 0, -9, 0, 5, '#ffa454', 3);
  line(c, -3, -9, 3, -9, ink, 4);
  line(c, -3, -9, 3, -9, honey, 2);
  shape(c, 'M-6 1H6Q7 10 0 12Q-7 10 -6 1Z', wash(c, 1, 10, '#fffffa', '#86b7c0'), ink, 1.3);
  line(c, 0, 2, 0, 8, '#fffcdd', 1.3);
  c.restore();
  const total = sim.level.waves.length,
    span = sim.jade ? 125 : 195;
  text(c, '第 ' + level + ' 关', 188, 16, 12, cream, 47, '', 'left');
  text(c, '第 ' + sim.wave + ' / ' + total + ' 波', 188 + span, 16, 11.5, '#b2f3cd', span - 53, '', 'right');
  box(c, 188, 27, span, 7, 4, '#102932');
  if (sim.wave > 0)
    box(c, 189, 28, (span - 2) * Math.min(1, sim.wave / total), 5, 3, wash(c, 28, 5, '#ffed82', '#f19132'));
  if (sim.jade) {
    gem(c, 332, 22, 9);
    text(c, Math.floor(sim.gems), 368, 22, 14, '#92ffcc', 47);
  }
}
export function renderHud(
  c: C,
  sim: PvzSim,
  sel: number,
  boost: number,
  level: number,
  bean: boolean,
  shovel: boolean,
) {
  tools(c, sim, level, bean, shovel);
  const { x0, step, w } = cardLayout(sim),
    y = CARDS_Y;
  sim.cards.forEach((k, i) => {
    const x = x0 + step * i,
      d = PLANTS[k],
      jade = d.cur === 'gems',
      on = i === sel;
    const ready = sim.freeNext || (jade ? sim.gems : sim.sun) >= d.cost;
    plate(c, x, y, w, 38, on ? '#fffec0' : '#f8f5c7', on ? '#ffce48' : '#dfaa68', 5, on ? '#ffec57' : '#4b3227');
    portrait(c, k, x + w / 2, y + 13, 0.54);
    box(c, x + 1, y + 25, w - 2, 12, 3, on ? '#894217' : '#1b403c');
    (jade ? gem : solar)(c, x + 7, y + 31, 5);
    text(c, sim.freeNext ? 0 : d.cost, x + w * 0.62, y + 31.5, 10, ready ? cream : '#ffac92', w - 15);
    if (!ready) box(c, x + 1, y + 1, w - 2, 24, 3, '#21374d66');
    const cd = sim.cardCd[k];
    if (cd > 0) {
      const h = Math.min(1, cd / Math.max(0.01, d.cd)) * 24;
      box(c, x + 1, y + 25 - h, w - 2, h, 3, '#0c294dbb');
      text(c, Math.ceil(cd) + 's', x + w / 2, y + 14, 12, cream, w - 5, ink);
    }
    if (on) {
      box(c, x - 1, y - 1, w + 2, 40, 6, '', '#fff786', 2);
      line(c, x + 6, y + 39, x + w - 6, y + 39, honey, 2);
    }
  });
  // 卡片少时在木栏末端解释当前选择，不增加可点击区域。
  const edge = x0 + step * sim.cards.length;
  if (edge < 260) {
    const center = (edge + W) / 2;
    const k = sim.cards[sel];
    leaf(c, edge + 21, 82, -0.33, 0.92);
    text(c, k ? PLANTS[k].cn : '选择一张植物卡', center + 6, 67, 12.5, '#fff4bc', W - edge - 55, '#5d341d');
    text(c, k ? '在草坪上选择位置' : '点阳光可以收集能量', center + 6, 83, 10.5, '#ffefd1', W - edge - 46);
  }
  const buffs: string[] = [];
  if (sim.sunRateT > 0) buffs.push('产速×2 ' + Math.ceil(sim.sunRateT) + 's');
  if (sim.atkRateT > 0) buffs.push('攻速×2 ' + Math.ceil(sim.atkRateT) + 's');
  if (sim.freeNext) buffs.push('下一株免费');
  box(c, 0, 99, W, 14, 0, '#153736');
  const count = sim.level.waves.length;
  text(c, buffs.join('   ') || '花园防线', 8, 106.5, 10, '#c8f8da', sim.london ? 168 : 238, '', 'left');
  text(
    c,
    sim.wave < count ? '下一波  ' + Math.max(0, Math.ceil(sim.waveWait)) + ' 秒' : '最后一波',
    390,
    106.5,
    10,
    '#ffe497',
    116,
    '',
    'right',
  );
  box(c, 0, 538, W, 102, 0, wash(c, 538, 102, '#214e45', '#0b2f34'));
  line(c, 0, 538, W, 538, '#ecbe78', 2);
  box(c, 9, 546, W - 18, 25, 7, '#0d2a2dbb', '#477061', 1);
  const card = sim.pendingCards[boost];
  const prompt = shovel
    ? '选中一株植物，使用铲子移除'
    : bean
      ? '点一株植物使用能量豆'
      : card
        ? CARDS[card].desc + '，点草坪使用'
        : sim.cards[sel] === 'cactus'
          ? `仙人掌刺滚球 · 放下向右滚，接触每${CACTUS_EVERY}秒扣${CACTUS_DMG}点`
          : sim.cards[sel]
            ? PLANTS[sim.cards[sel]].cn + '   ·   点草坪种下'
            : '先选植物，再点草坪种下';
  text(c, prompt, 200, 559, 12.5, '#ffdf81', 360);
  text(c, sim.log.at(-1) || '点击金色阳光即可收集', 200, 585, 11.5, '#d4f6d8', 378);
  if (!sim.pendingCards.length) {
    for (const sign of [-1, 1]) leaf(c, 200 + sign * 98, 620, sign * 1.25, 0.8);
    text(c, '每波来袭前会获得助力卡', 200, 618, 11, '#99cbaa');
  }
  sim.pendingCards.forEach((k, i) => {
    const x = W - 8 - (i + 1) * 66,
      y = H - BOOST_H - 4,
      d = CARDS[k];
    plate(c, x, y, 62, BOOST_H, '#fff7c2', '#e3bd80', 6, i === boost ? '#ffff55' : ink);
    box(c, x + 3, y + 4, 3, 26, 1.5, d.color);
    text(c, d.cn, x + 33, y + 11, 10, ink, 53);
    text(c, d.desc, x + 33, y + 24, 8.6, '#754329', 54);
  });
  if (sim.pendingCards.length <= 4 && sim.pendingCards.length) text(c, '助力卡', 45, 618, 13, honey, 66);
}
