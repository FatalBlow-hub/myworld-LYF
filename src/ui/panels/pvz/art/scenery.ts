/** 静态场景只留当前一张。草地花纹使用固定序列，不消耗战斗随机数。 */
import { type C, W, H, X, Y, CW, CH, box, oval, shape, line, leaf, wash, layer, ink, tau } from './ink';
import type { PvzWorld } from '../pool';
import type { PvzSim } from '../engine';
import { COLS, ROWS, RAIL_COL } from '../data';
import { JADE_TILES } from '../jade-data';

const paints: Record<PvzWorld, string[]> = {
  main: ['#4ac8ed', '#ffeeb2', '#74bc51', '#a1db57', '#397940', '#205438', '#d6ec65'],
  alien: ['#30256a', '#de98e9', '#557dc5', '#729ee6', '#293e86', '#18285a', '#b8efff'],
  wild: ['#ee8752', '#ffedbe', '#e8b759', '#fadb76', '#ae672f', '#7f4328', '#ffef9e'],
  london: ['#53789b', '#ffcc99', '#83989b', '#a6b5ac', '#526773', '#243950', '#dad2b4'],
  xian: ['#ee775c', '#ffd989', '#d27e4c', '#efac59', '#9b4530', '#682636', '#ffda74'],
  jade: ['#196778', '#b8ffce', '#8fdcb1', '#d2f3c4', '#219679', '#0d513e', '#f4ffbc'],
};
function dice() {
  let seed = 712;
  return (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (n * seed) / 4294967296;
  };
}
function blossom(c: C, x: number, y: number, r: number, col: string) {
  for (let j = 0; j < 5; j++)
    oval(c, x + Math.cos((j * tau) / 5) * r, y + Math.sin((j * tau) / 5) * r, r * 0.82, r * 0.82, col);
  oval(c, x, y, r * 0.8, r * 0.8, '#ffa021');
}
function mill(c: C, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  shape(c, 'M-15 0L-9 -50H9L15 0Z', '#fff0bb', '#8b5d42', 2);
  shape(c, 'M6 -49L13 0H4Z', '#ebb77b');
  box(c, -4, -14, 8, 16, 4, '#825544');
  shape(c, 'M-16 -46Q-12 -58 0 -67 Q15 -56 16 -46Z', '#ef6242', '#804035', 2);
  c.translate(0, -43);
  c.rotate(0.42);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    shape(c, 'M-1 -9L-3 -36H7L6 -10Z', '#fffbd2', '#996048', 1.3);
    line(c, 0, 0, -2, -36, '#945d3e', 2);
  }
  oval(c, 0, 0, 5, 5, '#ffc23f', '#894f29', 2);
  c.restore();
}
function panorama(c: C, world: PvzWorld) {
  const [sky, mist, turf, lit, mid, deep] = paints[world],
    random = dice();
  box(c, 0, 0, W, H, 0, wash(c, 0, 338, sky, mist));
  oval(c, 303, 182, 68, 68, '#fff6a932');
  oval(c, 303, 182, 51, 51, '#fff4b1');
  for (let i = 0; i < 11; i++) {
    const x = random(W + 60) - 25,
      y = 50 + random(221),
      k = 0.65 + random(1);
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    shape(
      c,
      'M-58 0 Q-55 -12 -31 -10 C-30 -32 -13 -34 -5 -28 C1 -55 41 -41 36 -16 Q55 -18 61 0 Q0 6 -58 0Z',
      '#ffffefad',
    );
    c.restore();
  }
  if (world === 'alien') {
    for (let i = 0; i < 70; i++) oval(c, random(W), random(285), 1, 1, '#e2ffffbc');
    oval(c, 306, 185, 92, 13, '', '#ebc7ff', 6, -0.35);
  }
  shape(c, 'M0 245 Q45 115 126 256 Q188 106 258 260 Q313 197 400 172V480H0Z', mid + '77');
  shape(c, 'M0 270 Q75 173 161 288 Q210 265 281 280 Q345 212 400 250V500H0Z', mid);
  if (world === 'london' || world === 'xian') {
    for (let j = 0; j < 8; j++) {
      const x = 10 + 55 * j,
        y = 188 + random(69);
      box(c, x, y, 34, 110, 2, deep);
      for (let b = 0; b < 3; b++) {
        box(c, x + 5 + b * 9, y + 7, 4, 7, 1, '#ffda8b');
        if (world === 'xian') {
          c.save();
          c.translate(x + 17, y - b * 16);
          shape(c, 'M-29 0 Q-8 1 0 -16 Q13 2 29 0 L20 7H-22Z', '#782535');
          c.restore();
        }
      }
    }
  } else mill(c, 305, 308, 1.36);
  shape(c, 'M0 236 Q108 233 218 310 Q320 302 400 249V475H0Z', turf);
  shape(c, 'M0 327 Q220 335 400 277V490H0Z', lit);
  shape(c, 'M296 304 C262 324 70 330 270 385 Q331 404 67 464 L269 464 C468 354 144 353 296 304Z', '#ffe59b');
  for (let i = 0; i < 52; i++) {
    const x = random(W),
      y = 331 + random(116);
    if (i % 3) blossom(c, x, y, 1.25 + random(1.3), i % 2 ? '#fffbd0' : '#ff9470');
    else oval(c, x, y, 5, 1, mid + '75');
  }
  for (const side of [0, 1]) {
    c.save();
    if (side) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    for (let i = 0; i < 22; i++) {
      const y = 74 + i * 19,
        x = random(28) - 17,
        r = 13 + random(17);
      oval(c, x, y, r, r, deep);
      oval(c, x - 1, y - 5, r * 0.9, r * 0.8, mid);
      oval(c, x - 3, y - 9, r * 0.75, r * 0.52, turf);
      if (i % 2 === 0) blossom(c, x + r * 0.62, y, 2.4, '#fff6cf');
    }
    for (let i = 0; i < 8; i++) {
      const x = 2 + i * 14,
        y = 386 + i * 4;
      line(c, x, y, x, y + 60, '#855238', 10);
      line(c, x, y, x, y + 60, '#f6c07e', 7);
    }
    line(c, 0, 398, 110, 428, '#8f5034', 8);
    line(c, 0, 396, 110, 426, '#ffd68b', 5);
    for (let i = 0; i < 15; i++) {
      const x = i * 10,
        y = 442 + random(35);
      oval(c, x, y, 28, 27, mid);
      oval(c, x - 3, y - 5, 23, 21, turf);
      leaf(c, x, y - 15, random(2) - 1, 0.84, lit, mid);
      if (i % 2) blossom(c, x, y - 13, 3.8, i % 3 ? '#fffced' : '#ff9379');
    }
    c.restore();
  }
  box(c, 0, 454, W, 186, 0, wash(c, 453, 190, '#255c4d', '#0d3336'));
  line(c, 0, 454, 400, 454, '#ffdd88', 3);
}
function garden(c: C, world: PvzWorld) {
  const [, , turf, lit, mid, deep, shine] = paints[world],
    random = dice();
  box(c, 0, 0, W, H, 0, wash(c, 0, H, deep, mid, deep));
  for (let i = 0; i < 136; i++) {
    const x = random(W),
      y = 99 + random(455);
    oval(c, x, y, 17, 11, mid);
    leaf(c, x, y, random(4) - 2, 0.35 + random(0.48), lit, turf);
    if (i % 3 === 0) blossom(c, x, y, 1.4 + random(1.5), i % 2 ? '#fff9cb' : '#ff9062');
  }
  box(c, X - 6, Y - 6, CW * COLS + 12, CH * ROWS + 14, 9, '#935636', ink, 2);
  box(c, X - 5, Y - 5, CW * COLS + 10, CH * ROWS + 9, 8, '#edb769', '#ffdd94');
  box(c, X - 2, Y - 2, CW * COLS + 4, CH * ROWS + 4, 4, deep);
  for (let r = 0; r < ROWS; r++)
    for (let j = 0; j < COLS; j++) {
      const x = X + j * CW,
        y = Y + r * CH;
      c.save();
      c.translate(x, y);
      const tone = world === 'jade' && j < JADE_TILES ? '#3dad76' : (r + j) % 2 ? turf : lit;
      box(c, 0, 0, CW, CH, 0, tone);
      box(c, 0, 0, CW, CH, 0, wash(c, 0, CH, '#ffffc821', '#ffffff00', '#10401f22'));
      line(c, 0, 0.5, CW, 0.5, '#fffaca65');
      line(c, CW - 0.4, 0, CW - 0.4, CH, '#15443034');
      line(c, 0, CH - 1, CW, CH - 1, '#16331d42', 2);
      for (let i = 0; i < 11; i++)
        oval(c, 4 + random(31), 4 + random(68), 0.75 + random(2), 0.8, i % 2 ? '#fffdaa55' : '#1a401920');
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(6 + random(28), 9 + random(61));
        c.scale(0.4 + random(0.55), 0.5 + random(0.6));
        shape(c, 'M-6 -4 L-2 -2L0 -7L1 -2L6 -6L2 0H-2Z', mid + '76');
        line(c, 0, -5, 0.3, -2, shine, 1);
        c.restore();
      }
      if (random(1) < 0.28) blossom(c, 7 + random(26), 8 + random(58), 1.52, '#fffdeb');
      if (world === 'london' || world === 'xian') {
        line(c, 0, 35, 40, 35, '#3d232333');
        line(c, 20, 0, 20, 35, '#3d232333');
      }
      if (world === 'london' && j === RAIL_COL) {
        box(c, 0, 0, 40, 76, 0, '#4e514e');
        for (let k = 5; k < 76; k += 19) box(c, 3, k, 34, 7, 1, '#b08056', '#462f30');
        for (const a of [8, 28]) {
          box(c, a, 0, 4, 76, 0, '#a2b5b7', '#1e3438');
          line(c, a, 0, a, 76, '#e8ede5');
        }
      }
      c.restore();
    }
  for (let i = 0; i < 26; i++) {
    const y = Y + 8 + i * 14.5;
    oval(c, 8, y, 5.4, 7, '#d8c096', '#765435');
    oval(c, 7, y - 2, 4.5, 4, '#f1e5bb');
  }
  for (let i = 0; i < 34; i++) leaf(c, i * 13, 540, Math.sin(i) * 0.9, 0.9 + random(0.7), lit, mid);
}
const memory = new WeakMap<HTMLCanvasElement, { key: string; img: HTMLCanvasElement }>();
export function scene(c: C, world: PvzWorld, play = false) {
  const key = world + play + c.canvas.width;
  let item = memory.get(c.canvas);
  if (item?.key !== key) {
    item = { key, img: layer(c.canvas.width / W, (ctx) => (play ? garden(ctx, world) : panorama(ctx, world))) };
    memory.set(c.canvas, item);
  }
  c.drawImage(item.img, 0, 0, W, H);
}
export function forget(canvas: HTMLCanvasElement) {
  memory.delete(canvas);
}
export function grounds(c: C, sim: PvzSim) {
  scene(
    c,
    sim.jade ? 'jade' : sim.london ? 'london' : sim.wild ? 'wild' : sim.alien ? 'alien' : sim.xian ? 'xian' : 'main',
    true,
  );
  for (const key of sim.waterTiles) {
    const [r, col] = key.split(',').map(Number);
    const x = X + CW * col,
      y = Y + CH * r;
    box(c, x, y, CW, CH, 5, wash(c, y, CH, '#245f9a', '#55e5e4'), '#124259');
    for (let j = 0; j < 4; j++)
      oval(c, x + 20 + Math.sin(sim.elapsed + j) * 5, y + 10 + j * 18, 8, 2, '', '#dbffffae', 1);
  }
  if (sim.wildOrange)
    for (let r = 0; r < ROWS; r++) box(c, X + 4 * CW, Y + r * CH, CW - 1, CH - 1, 4, '#ff7826db', '#ffc73c');
}
