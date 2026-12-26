/** 花园守卫。卡片和战场共用一份高清立绘，叶片与主体分别运动。 */
import { cob, excavator, lamp, sling, inflorescence, peach, shell } from './botany';
import { cactusBall, RADIUS } from './roll';
import { shooter } from './pods';
import { JADE_EXC_EVERY } from '../jade-data';
import { PLANTS, type PlantKind } from '../data';
import { SPACE_BASE, SPACE_SKIN } from '../space-data';
import type { Plant, CactusBall } from '../engine';
import { type C, CW, CH, X, Y, box, oval, shape, line, leaf, wash, layer, ink, tau, star, gem, text } from './ink';

function eyes(c: C, x: number, y: number, s = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (const j of [-1, 1]) {
    oval(c, 4.5 * j, 0, 1.75, 2.7, '#1d2440');
    oval(c, 4.5 * j + 0.6, -0.95, 0.72, 0.95, '#fff');
    oval(c, 7 * j, 2.5, 1.85, 1, '#ff8c6acc');
  }
  shape(c, 'M-1.5 2Q0 4 1.6 1.8', '', ink, 1.1);
  c.restore();
}
function crown(c: C, tint: string, k: PlantKind) {
  const small = k === 'sunbud' || k === 'venombud';
  const petal = k === 'venombud' ? '#df87f8' : k === 'lsun' ? '#ffb739' : tint;
  c.save();
  c.translate(0, small ? -17 : -21);
  if (k === 'sunbloom') {
    for (const a of [-0.73, 0.73, 0]) {
      c.save();
      c.translate(0, 10);
      c.rotate(a);
      shape(c, 'M0 0 Q-16 -10 0 -27 Q16 -12 0 0Z', wash(c, -28, 29, '#fffed0', '#ffcf38', '#ee701f'), '#824221', 1.6);
      shape(c, 'M-1 -22Q-7 -12 -2 -6', '', '#fff5a9', 1.6);
      c.restore();
    }
    for (const side of [-1, 1]) leaf(c, 0, 11, side * 1.07, 0.98);
    c.restore();
    return;
  }
  if (small) c.scale(0.76, 0.76);
  const count = small ? 6 : k === 'wsun' ? 10 : 12;
  for (let j = 0; j < count; j++) {
    c.rotate(tau / count);
    shape(c, 'M-3 -6C-7 -11 -5 -17 0 -19Q7 -15 3 -6Z', wash(c, -19, 13, '#fff998', petal, '#ec8420'), '#793818', 1.25);
    shape(c, 'M-1 -11Q-3 -16 0 -17Z', '#fffbe0');
  }
  oval(
    c,
    0,
    0,
    11,
    10.7,
    wash(c, -11, 22, ...(k === 'venombud' ? ['#c667d9', '#66206d'] : ['#edb95c', '#bc6931', '#713622'])),
    '#713c1c',
    1.6,
  );
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14;
    oval(c, 8.7 * Math.cos(a), 8.4 * Math.sin(a), 0.86, 1.15, '#ffe29c99', '', 1, a);
  }
  for (const s of [-1, 1]) {
    oval(c, s * 3.9, -1, 1.48, 2.1, '#39212b');
    oval(c, s * 3.9 + 0.45, -1.8, 0.6, 0.66, '#fffadf');
  }
  shape(c, 'M-1.7 2Q0 4.6 1.7 2', '', '#442725', 1.15);
  c.restore();
  if (!small) leaf(c, 0, -1, 1.11, 0.8);
}

function timber(c: C, k: PlantKind, tint: string, gold: boolean) {
  if (k === 'bamboo') {
    for (let j = -1; j <= 1; j++) {
      const x = 10 * j - 5,
        top = j === 0 ? -38 : -29;
      box(c, x, top, 10, -top + 4, 3, wash(c, top, 37, '#e4fa8d', '#a7c232', '#50782b'), ink, 1.5);
      line(c, x + 3, top + 2, x + 3, 0, '#f6ffad', 1.3);
      for (let i = top + 6; i < 4; i += 11) box(c, x - 0.5, i, 11, 3, 1.5, '#e7d666', '#405e24', 1);
    }
    leaf(c, 0, -23, -1, 0.96);
    leaf(c, 2, -24, 0.95, 0.86);
    return;
  }
  if (k === 'xnut') {
    box(c, -15, -4, 30, 8, 2, '#b9825e', ink);
    box(c, -12, -31, 24, 30, 6, wash(c, -32, 32, '#f1bf8f', '#ac6445'), ink);
    box(c, -13, -33, 26, 7, 2, '#91503b', ink);
    box(c, 2, -40, 10, 7, 2, '#c9754b', ink);
    for (let i = 0; i < 2; i++)
      for (let j = -1; j <= 1; j++) box(c, j * 7 - 3.5, -14 + 6 * i, 7, 6, 1, '#d49266', '#633728', 1);
    eyes(c, 1, -21, 0.86);
    return;
  }
  const metal = k === 'tnut',
    jade = k === 'jnut';
  const shell = gold ? '#f8bd3a' : metal ? '#98afbd' : jade ? '#20bb81' : k === 'nut' ? '#bd7432' : tint;
  const shadow = metal ? '#43576c' : jade ? '#036655' : '#6c3422';
  shape(
    c,
    'M0 -33C-16 -31 -20 -1 -9 3Q0 7 10 3C22 -6 13 -30 0 -33Z',
    wash(c, -33, 38, gold ? '#fff7b9' : metal ? '#e8fbff' : jade ? '#c3ffee' : '#ffe199', shell, shadow),
    ink,
    1.95,
  );
  if (metal) {
    shape(c, 'M-14 -20Q0 -16 14 -20 M-14 -5Q0 -2 14 -5', '', shadow, 1.25);
    for (const s of [-1, 1]) oval(c, 11 * s, -9, 1.3, 1.3, '#fff8d2', shadow, 1);
  } else if (jade) {
    shape(c, 'M0 -32L-12 -19L-6 -24L-2 -16L6 -27L12 -20Z', '#9cffe5');
    shape(c, 'M-11 -4L-6 -8L0 3L9 -8L13 -6L7 3H-8Z', '#39d498');
  } else {
    // 坚果按天然果壳分瓣，两侧留木纹，去掉脸框、头盔和胸甲。
    shape(c, 'M-2 -30 Q-14 -21 -11 -8 M2 -29Q12 -21 11 -9M-6 -6Q-5 0 0 3L4 -5', '', shadow, 1.3);
    shape(c, 'M-3 -27Q-9 -22 -8 -16M3 -27Q8 -22 8 -18', '', '#ffe6a0', 1.8);
    leaf(c, 1, -30, 0.96, 0.67);
    if (k === 'wboom') {
      line(c, -1, -32, -4, -39, ink, 2);
      star(c, -5, -39, 4);
    }
    if (k === 'wnut') shape(c, 'M-9 -6L-3 -3L2 -7L9 -5', '', '#b8ff7e', 2);
  }
  eyes(c, 0, -12, 0.98);
}

function cap(c: C, k: PlantKind, tint: string) {
  box(c, -9, -22, 18, 25, 8, wash(c, -20, 23, '#db9b5f', '#fff6ce', '#eabe89'), ink);
  eyes(c, 1, -8, 0.9);
  shape(
    c,
    'M-17 -18Q-12 -35 0 -35Q13 -35 17 -18 C19 -10 -18 -10 -17 -18Z',
    wash(c, -35, 22, '#ffdfaa', tint, '#74345d'),
    ink,
    1.7,
  );
  oval(c, -6, -26, 4.6, 2.7, '#ffffca', '', 1, -0.58);
  oval(c, 9, -20, 2.7, 2, '#fff0b5');
  if (k === 'shine') star(c, 3, -30, 5);
  if (k === 'iceshroom') {
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(3, -27);
      c.rotate((i * tau) / 6);
      line(c, 0, -7, 0, 7, '#33709a', 3);
      line(c, 0, -6, 0, 6, '#edffff', 1.5);
      c.restore();
    }
  }
  if (k === 'hypno') shape(c, 'M-2 -17C-17 -22 6 -37 7 -23C8 -16 -4 -18 -1 -24Q1 -27 3 -24', '', '#ffcce1', 1.9);
  if (k === 'wshroom') shape(c, 'M-7 -32L-4 -40L0 -33L6 -41L8 -34Z', '#ffba56', ink, 1.3);
  if (k === 'toxin') for (const s of [-1, 1]) oval(c, 9 * s, -19, 2.3, 2.4, '#c1fa50', ink, 1);
}
function tower(c: C, k: PlantKind, tint: string, rest: boolean) {
  const fire = k === 'icetorch' ? '#66deff' : k === 'watertorch' ? '#318fff' : tint;
  box(c, -11, -20, 22, 24, 5, wash(c, -20, 25, '#ffc86c', '#b57039', '#93412f'), ink, 1.8);
  for (let i = -8; i <= 8; i += 4) line(c, i, -17, i + 1, 1, '#62332977', 1.2);
  box(c, -13, -23, 26, 8, 4, '#fdd584', ink);
  eyes(c, 1, -8);
  if (k === 'wpear') {
    leaf(c, 0, -36, 0.93, 0.62);
    shape(
      c,
      'M-9 -26Q-2 -35 -4 -37Q-1 -41 4 -36C3 -32 12 -28 8 -22Q-3 -16 -9 -23Z',
      wash(c, -37, 17, '#ecff86', '#91c934'),
      ink,
    );
    oval(c, -4, -26, 1.3, 2.4, '#f8ffcb');
    return;
  }
  if (!rest) {
    shape(c, 'M-5 -19Q-14 -25 -6 -36L-4 -28Q2 -32 1 -43Q18 -27 6 -19Z', wash(c, -41, 23, fire, fire, '#ffe64c'), ink);
    shape(c, 'M-3 -20L-1 -31L5 -20Z', '#fffebe');
    if (k === 'futuretorch') star(c, 1, -27, 5);
    if (k === 'swordtorch') shape(c, 'M-2 -22L-1 -37L5 -43L5 -28L3 -22Z', '#eef8ff', ink, 1);
    if (k === 'watertorch') oval(c, 0, -28, 5, 5, '#55e6ff', '#1872ac');
    if (k === 'icetorch') shape(c, 'M-11 -22L-10 -33L-4 -24L7 -34L10 -22Z', '#cafafa', '#0c6294');
  }
}
function fruit(c: C, k: PlantKind, tint: string) {
  if (k === 'copycarrot' || k === 'jwhirl') {
    shape(c, 'M-3 4 Q-27 -32 -2 -30Q17 -29 4 -3Z', wash(c, -28, 30, '#fff6be', tint, '#f3803d'), ink, 2);
    for (const a of [-0.9, 0, 0.72]) leaf(c, -1, -27, a, 0.8);
    if (k === 'copycarrot') text(c, '?', 0, -17, 15, '#fffacb', 13, ink);
    else eyes(c, 0, -18);
    return;
  }
  if (k === 'cactus') return cactusBall(c);
  if (k === 'chomper') {
    shape(c, 'M0 4Q5 -6 -6 -17', '', ink, 6);
    shape(c, 'M0 4Q5 -6 -6 -17', '', '#72b932', 3);
    leaf(c, -9, -18, -0.57, 1.05);
    leaf(c, -10, -15, -1.13, 0.7);
    shape(c, 'M15 -30Q-14 -43 -15 -20Q-15 0 17 -9L3 -21Z', wash(c, -34, 26, '#f193c3', tint, '#75294e'), ink, 2);
    shape(c, 'M5 -24L9 -18L13 -28 M4 -17L6 -21L13 -11', '#fff8da', ink, 1);
    for (const x of [-4, 1, 6]) oval(c, x, -31, 1.7, 1.2, '#ffe89f');
    oval(c, -5, -24, 3, 4, '#fffab9', ink);
    oval(c, -4, -24, 1.5, 2, ink);
    return;
  }
  if (k === 'spike' || k.endsWith('spike')) {
    box(c, -16, -7, 32, 9, 4, '#8c673f', ink);
    for (let j = -12; j <= 12; j += 8) {
      c.save();
      c.translate(j, -4);
      shape(c, 'M-4 0L1 -18L5 0Z', wash(c, -19, 20, '#fffbe8', tint), ink);
      c.restore();
    }
    if (k === 'espike') shape(c, 'M-14 -13L-6 -8L0 -13L5 -7L14 -13', '', '#86ffff', 1.7);
    if (k === 'venomspike') oval(c, -9, -17, 2.3, 3.4, '#cf50e6', ink, 1);
    if (k === 'wspike') for (const x of [-12, -4, 4, 12]) oval(c, x, -9, 2, 2, '#ffa732', ink, 1);
    eyes(c, 0, -4, 0.85);
    return;
  }
  if (k === 'icelett' || k === 'goldlett' || k === 'jlett' || k === 'soulweed') {
    for (let j = -2; j <= 2; j++) leaf(c, 0, -5, j * 0.58, 1.52, tint, k === 'goldlett' ? '#cc872b' : '#3699a0');
    oval(c, 0, -7, 10, 9, tint, ink);
    eyes(c, 0, -8);
    return;
  }
  if (k === 'sponge') {
    box(c, -14, -28, 28, 31, 5, wash(c, -28, 32, '#fff590', '#f9b229'), ink, 1.6);
    for (const [x, y] of [
      [-9, -22],
      [1, -17],
      [8, -8],
      [-7, -6],
    ])
      oval(c, x, y, 2, 2, '#cd8a21');
    shape(c, 'M9 -39Q-2 -24 9 -23Q20 -23 9 -39Z', '#74efff', '#246ea0', 1.35);
    return;
  }
  if (k === 'potato') {
    line(c, 0, -15, 0, -31, ink, 3);
    oval(c, 0, -31, 4.5, 4.5, '#fa503a', ink);
    oval(c, 1, -33, 1, 1, '#fff');
    oval(c, 0, -10, 15, 13, wash(c, -24, 28, '#fff2be', tint, '#914633'), ink, 1.8);
    eyes(c, 1, -10, 0.95);
    return;
  }
  if (k === 'melon') {
    oval(c, 0, -13, 16, 15, wash(c, -28, 29, '#b6f154', tint, '#226134'), ink, 1.8);
    shape(c, 'M-5 -27Q-16 -13 -5 0M6 -26Q16 -13 6 0M-2 -26Q-6 -15 -2 0', '', '#276334', 2.5);
    text(c, '?', 0, -12, 18, '#fffac0', 14, ink);
    leaf(c, 0, -27, 0.92, 0.6);
  }
}

function body(c: C, k: PlantKind, space: boolean, gold: boolean, rest: boolean, kick = 0) {
  const tint = (space && SPACE_SKIN[k]?.color) || PLANTS[k].color;
  if (space) {
    oval(c, 0, -16, 19, 22, '#70b8ff72', '#befff7');
    oval(c, 0, -13, 20, 7, '', '#7be6eb', 1.45, 0.16);
  }

  switch (k) {
    case 'sunflower':
    case 'sunbud':
    case 'sunbloom':
    case 'wsun':
    case 'lsun':
    case 'venombud':
      line(c, 0, 4, 0, -19, ink, 6);
      line(c, 0, 4, 0, -19, '#7cbb38', 3);
      crown(c, tint, k);
      break;
    case 'pea':
    case 'snow':
    case 'venom':
    case 'specialpea':
    case 'mosspea':
    case 'arrow':
    case 'wpea':
    case 'wdbl':
    case 'lpea':
    case 'hydropea':
    case 'epopper':
    case 'jshooter':
    case 'wjuice':
      shooter(c, k, space);
      break;
    case 'nut':
    case 'tnut':
    case 'xnut':
    case 'wnut':
    case 'wboom':
    case 'bamboo':
    case 'jnut':
      timber(c, k, tint, gold);
      break;
    case 'umbrella':
    case 'wshroom':
    case 'wevo':
    case 'shine':
    case 'toxin':
    case 'hypno':
    case 'iceshroom':
      cap(c, k, tint);
      break;
    case 'icetorch':
    case 'futuretorch':
    case 'watertorch':
    case 'swordtorch':
    case 'wtorch':
    case 'wpear':
      tower(c, k, tint, rest);
      break;
    case 'catapult':
    case 'wthrow':
      sling(c, k === 'wthrow', kick);
      break;
    case 'dandelion':
    case 'sunear':
      inflorescence(c, k === 'sunear', tint);
      break;
    case 'bananacannon':
      cob(c, rest);
      break;
    case 'jexc':
      excavator(c);
      break;
    case 'peachsword':
    case 'wapple':
    case 'wheal':
      peach(c, k);
      break;
    case 'gloom':
      lamp(c);
      break;
    case 'pumpkin':
    case 'jbox':
    case 'mossbox':
    case 'soulbox':
      shell(c, k, tint);
      break;
    default:
      fruit(c, k, tint);
  }
  if (space) {
    // 只在茎前画轨道近端，避免挡住侧眼和发射口。
    shape(c, 'M-18 -19 C-22 -13 -17 -6 -4 -5 Q16 -3 19 -12', '', '#b6ffff', 1.7);
    star(c, -13, -7, 3.5);
  }
}
const portraits = new Map<string, HTMLCanvasElement>();
function sprite(kind: PlantKind, space = false, gold = false, rest = false) {
  const key = kind + Number(space) + Number(gold) + Number(rest);
  let img = portraits.get(key);
  if (!img) {
    img = layer(
      3,
      (c) => {
        c.translate(24, 46);
        body(c, kind, space, gold, rest);
      },
      48,
      54,
    );
    portraits.set(key, img);
  }
  return img;
}
export function rollingCactus(c: C, ball: CactusBall, animate: boolean) {
  c.save();
  c.translate(X + (ball.x + 0.5) * CW, Y + (ball.row + 1) * CH - 8);
  oval(c, 0, 0, 16, 4, '#17371455');
  oval(c, 0, -1, 10, 2.8, '#15311c69');
  c.translate(0, -RADIUS);
  if (animate) c.rotate(((ball.x - ball.col) * CW) / RADIUS);
  c.drawImage(sprite('cactus'), -24, -46 + RADIUS, 48, 54);
  c.restore();
}
function roots(c: C, sway: number) {
  leaf(c, 0, 5, -1.22 + sway, 0.91);
  leaf(c, 1, 5, 1.21 + sway, 0.85, '#d1ff69');
  leaf(c, 0, 5, -1.75 + sway, 0.58);
  leaf(c, 1, 5, 1.66 + sway, 0.58);
}
export function portrait(c: C, k: PlantKind, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y + 16 * s);
  c.scale(s, s);
  if (k !== 'cactus') roots(c, 0);
  // 大图按当前画布直接描路径，卡片和战场的高频小图用缓存。
  if (s > 1) body(c, SPACE_BASE[k] ?? k, !!SPACE_BASE[k], false, false);
  else c.drawImage(sprite(SPACE_BASE[k] ?? k, !!SPACE_BASE[k]), -24, -46, 48, 54);
  c.restore();
}
export function guardian(c: C, p: Plant, x: number, y: number, clock: number, kick: number) {
  c.save();
  c.translate(x, y);
  const phase = clock * 2.55 + p.row * 1.9 + p.col;
  const sway = (p.freezeT ?? 0) > 0 || !clock ? 0 : Math.sin(phase);
  oval(c, 0, 6, 17, 5, '#16351644');
  oval(c, 0, 5, 12, 3, '#12321e48');
  if (p.blackhole) {
    oval(c, 0, -8, 16, 14, '#181439', '#7b6aff', 2);
    oval(c, 0, -8, 18, 6, '', '#b996ff', 2, clock * 3);
    c.restore();
    return;
  }
  if (p.kind === 'potato' && !p.armed) {
    oval(c, 0, 0, 11, 5, '#a57541', ink);
    line(c, 1, 0, 1, -9, ink, 2);
    oval(c, 1, -10, 3, 3, '#ff6244', ink);
  } else {
    roots(c, sway * 0.09);
    c.save();
    if (kick && (p.kind === 'catapult' || p.kind === 'wthrow')) {
      // 抛射时仅转动支点上的投臂，底座留在原地。
      body(c, p.kind, !!p.space, false, false, kick);
    } else {
      c.rotate(0.038 * sway - 0.12 * kick + ((p.swing ?? 0) > 0 && p.kind !== 'jexc' ? 0.19 : 0));
      c.drawImage(sprite(p.kind, p.space, p.goldArmor, (p.rest ?? 0) > 0), -24, -46 + sway - kick * 2, 48, 54);
    }
    c.restore();
  }
  for (const [hp, col] of [
    [p.moss, '#84af43'],
    [p.soul, '#7ba9ff'],
    [p.pumpkin, p.jbox ? '#42edab' : '#ff9230'],
  ] as const) {
    if (!hp) continue;
    box(c, -17, -36, 34, 42, 9, '', ink, 4.5);
    box(c, -17, -36, 34, 42, 9, '', col, 2.7);
    for (const s of [-1, 1]) gem(c, s * 15, -34, 3);
  }
  if (p.laddered) {
    const rail = p.ironLadder ? '#bccede' : '#df974c';
    for (const j of [-6, 10]) box(c, j, -41, 3, 45, 1, rail, ink, 1);
    for (let i = -37; i < 5; i += 8) box(c, -5, i, 17, 3, 1, rail, ink, 1);
  }
  if ((p.chew ?? 0) > 0)
    for (let j = 0; j < 3; j++) oval(c, 6 + j * 4, -35 + Math.sin(clock * 10 + j), 1.5, 1.5, '#fff', ink, 0.7);
  if (p.kind === 'wevo') star(c, 9, -27, 5, ['#fff', '#ffdd35', '#fd8622'][p.stage ?? 0]);
  if (p.kind === 'wapple' && (p.swing ?? 0) > 0) oval(c, 16, -9, 6, 6, '#eb6049', ink);
  if (p.kind === 'jexc') {
    if ((p.swing ?? 0) > 0) oval(c, 0, -33, 10, 10, '#9affc968');
    box(c, -13, 6, 26, 4, 2, ink);
    box(c, -12, 7, 24 * Math.min(1, p.t / JADE_EXC_EVERY), 2, 1, '#68ffbd');
  }
  if (p.kind === 'jwhirl' && (p.swing ?? 0) > 0) oval(c, 0, -20, 19, 8, '', '#e2ffff', 2, clock * 5);
  if (p.hp < PLANTS[p.kind].hp / 2 && p.kind.endsWith('nut')) shape(c, 'M-7 -30L-5 -25L-8 -23L-5 -16', '', ink, 1.5);
  if (p.kind.startsWith('w')) oval(c, 0, 6, 16, 4, '', '#ffb437ab', 1.7);
  c.restore();
}
