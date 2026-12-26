/** 雾林来客。各兵种保留各自的装备、状态提示与首领血量，步幅由移动距离驱动。 */
import { ZOMBIES, ALIEN_HP_BONUS, WILD_Z, ALIEN_Z, LADDER_KINDS } from './data';
import type { Zombie, PvzSim } from './engine';
import { isBossKind } from './boss';
import { jadeZParts } from './jadeSprites';
import { type C, ink, cream, honey, star, solar, box, oval, shape, line, leaf, wash, gem, text } from './art/ink';

function meter(c: C, z: Zombie, sim: PvzSim, x: number, y: number, w: number) {
  const f = Math.max(0, Math.min(1, z.hp / (ZOMBIES[z.kind].hp + (sim.alien ? ALIEN_HP_BONUS : 0))));
  box(c, x - w / 2, y, w, 4, 2, '#361f32');
  box(c, x - w / 2 + 1, y + 1, (w - 2) * f, 2, 1, f > 0.5 ? '#8cf46c' : f > 0.25 ? '#ffbb31' : '#ff695a');
  if (isBossKind(z.kind)) text(c, Math.ceil(z.hp), x - w / 2 - 3, y + 1, 10, cream, 44, ink, 'right');
  if (z.bean) star(c, x + w / 2 + 3, y + 2, 5);
  if (z.poisonT > 0) oval(c, x - 10, y - 3, 2, 2, '#b7f652', ink, 0.7);
  if (z.slowT > 0 || (z.soulSlowT ?? 0) > 0) oval(c, x - 4, y - 3, 2, 2, '#8feaff', ink, 0.7);
}
export function drawTrain(c: C, y: number, x: number, dir: 1 | -1, h: number) {
  c.save();
  c.translate(x, y);
  c.scale(1, -dir);
  for (let i = 2; i >= 0; i--) {
    const t = (i - 1) * h * 0.37;
    box(c, -14, t - 12, 28, 26, 5, wash(c, t - 12, 25, '#ff8960', '#ac3443'), ink);
    box(c, -11, t - 10, 22, 18, 3, '#f7d290', '#782f24');
    box(c, -9, t - 8, 18, 14, 3, '#446582');
    line(c, 0, t - 8, 0, t + 6, '#eed6ad', 2);
  }
  oval(c, 0, 37, 9, 5, honey, ink);
  oval(c, 0, 37, 5, 3, cream);
  c.restore();
}
function flagship(c: C, k: string, t: number) {
  if (k === 'ufo') {
    oval(c, 0, -36, 23, 21, wash(c, -55, 34, '#bbffff', '#7585ee', '#163569'), ink, 2);
    oval(c, 3, -37, 15, 13, '#191d46', ink, 2);
    for (const s of [-1, 1]) oval(c, s * 6, -37, 3, 5, '#ffaf54');
    oval(c, -9, -49, 9, 3, '#d0fdff', '', 1, -0.5);
    oval(c, 0, -21, 41, 14, wash(c, -35, 27, '#dcd8fa', '#7661bc', '#433660'), ink, 2);
    oval(c, 0, -23, 39, 9, '#29285b', '#cca7eb');
    for (let i = -2; i <= 2; i++) oval(c, i * 14, -23, 4, 3, Math.sin(i + t * 4) > 0 ? '#ffdd56' : '#60dff5');
    return;
  }
  line(c, 0, -82, 0, -18, '#683b28', 4);
  shape(c, 'M0 -82L23 -74L0 -68Z', '#26e49d', ink);
  shape(c, 'M-3 -71Q-39 -61 -36 -29L-3 -36ZM4 -69L32 -38L4 -32Z', wash(c, -70, 42, '#fff9c8', '#a4efce'), ink, 2);
  gem(c, -17, -47, 8);
  shape(c, 'M-51 -37Q-24 -22 42 -31L33 -5Q8 6 -29 -3Z', wash(c, -36, 39, '#81ba88', '#0e523d', '#153345'), ink, 2);
  shape(c, 'M-46 -31Q-25 -18 39 -26', '', honey, 3);
  for (let n = -2; n <= 2; n++) oval(c, n * 13, -14, 3, 3, '#113638', '#caffad');
  gem(c, -43, -31, 7);
}
function wheels(c: C, z: Zombie) {
  if (z.kind === 'camel') {
    for (const j of [-12, 8]) {
      const stride = Math.sin(z.x * 9) * 3;
      line(c, j, -9, j + stride, 0, ink, 4.5);
      line(c, j, -9, j + stride, -1, '#e3a95a', 2.2);
      line(c, j + 3, -9, j + 4 - stride, -1, '#6f492f', 3);
    }
    shape(
      c,
      'M-12 -16Q-17 -28 -17 -33L-21 -37L-22 -33Q-28 -33 -28 -29Q-34 -28 -32 -24Q-29 -22 -23 -24L-19 -13Q-17 -5 -12 -5H9Q17 -6 16 -15Q14 -27 7 -19Q2 -13 -4 -19Z',
      wash(c, -35, 30, '#ffe4a6', '#d58b41'),
      ink,
      1.5,
    );
    shape(c, 'M-12 -17Q0 -12 9 -18L7 -10L-9 -10Z', '#b5483c', ink, 1.1);
    oval(c, -24, -29, 1.5, 1.8, ink);
    oval(c, -30, -26, 1, 1, ink);
    line(c, -20, -22, -10, -16, '#8f3d27', 1.5);
    gem(c, -2, -13, 3);
    return;
  }
  if (z.kind !== 'car' && z.kind !== 'bike') return;
  shape(c, 'M-16 -7L-6 -17L10 -7H-16L-19 -21', '', ink, 3);
  if (z.kind === 'car') {
    box(c, -20, -17, 37, 12, 4, wash(c, -17, 12, '#db7d4f', '#762f34'), ink, 1.8);
    oval(c, -18, -13, 3, 3, cream, ink);
  }
  for (const i of [-13, 12]) {
    oval(c, i, -5, 7, 7, '#444451', ink, 2);
    oval(c, i, -5, 4, 4, '#a8c6c9', ink);
    const a = z.x * 7;
    line(c, i, -5, i + Math.cos(a) * 4, -5 + Math.sin(a) * 4, ink, 1.5);
  }
}
function costume(c: C, z: Zombie, tint: string, t: number) {
  const k = z.kind;
  if (
    k === 'digger' ||
    k === 'cone' ||
    k === 'bucket' ||
    k === 'diamond' ||
    k === 'mech' ||
    k === 'wmech' ||
    k === 'terro' ||
    k === 'kneel'
  ) {
    const shell = k === 'digger' ? honey : k === 'bucket' ? '#adc7d6' : tint;
    shape(
      c,
      'M-15 -34 Q-10 -50 0 -47 Q13 -47 14 -33L10 -29 Q0 -35 -15 -34Z',
      wash(c, -46, 16, '#fff7cc', shell, '#53424b'),
      ink,
      1.8,
    );
    if (k === 'terro' || k === 'kneel') box(c, -3, -50, 10, 5, 2, '#a26234', ink);
    if (k === 'digger') oval(c, -8, -38, 4, 4, '#fff5b7', ink);
    else gem(c, -5, -38, 4);
    if (k === 'bucket' || k === 'diamond') {
      shape(c, 'M-22 -23L-12 -26L-9 -11L-16 -5L-23 -10Z', '#859caa', ink, 2);
      gem(c, -16, -16, 4);
    }
  }
  if (k === 'balloon') {
    line(c, 6, -33, 12, -51, ink);
    oval(c, 11, -53, 8, 10, wash(c, -63, 20, '#ff9ccb', '#d83360'), ink);
    oval(c, 8, -57, 2, 3, '#fff6ce');
  }
  if (k === 'sunzombie') solar(c, 5, -43, 7);
  if (k === 'pistol' || k === 'car') {
    box(c, -26, -21, 13, 5, 1, '#77888d', ink);
    if ((z.flashT ?? 0) > 0) star(c, -29, -19, 6);
  }
  if (k === 'kneel') {
    shape(c, 'M-18 -31Q-32 -19 -17 -9Z', '', '#542c23', 1.6);
    line(c, -27, -19, -14, -19, cream, 1);
  }
  if (k === 'mech' || k === 'wmech') {
    box(c, -12, -22, 24, 16, 4, tint, ink, 2);
    oval(c, 0, -15, 6, 6, Math.sin(t * 5) > 0 ? '#f39164' : '#ffc471', ink, 2);
  }
  if (k.startsWith('j')) jadeZParts(c, 0, 0, z, { s: 1, top: -41, bw: 21, h: 13 });
}
function walker(c: C, z: Zombie, tint: string, t: number) {
  const k = z.kind,
    fur = k === 'yeti',
    terracotta = k === 'terro' || k === 'kneel';
  const shell = fur ? '#cdefff' : terracotta ? '#ffbd6a' : tint;
  const walk = z.freezeT || z.eatT ? 0 : Math.sin(z.x * 12);
  const reach = z.eatT ? Math.sin(z.eatT * 10) * 3 : 0;
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 4, -10);
    c.rotate(s * walk * 0.61);
    box(c, -3, -2, 6, 10, 2, '#453b49', ink);
    box(c, -6, 5, 10, 5, 2, '#a46742', ink);
    c.restore();
  }
  c.save();
  c.translate(-reach * 0.42, Math.abs(walk) * 1.7);
  if (LADDER_KINDS.includes(k) && !z.usedLadder) {
    const wood = k === 'ironladder' ? '#bbd6dd' : '#e7ac5d';
    c.save();
    c.translate(10, -10);
    c.rotate(0.23);
    for (const x of [-1, 9]) box(c, x, -36, 3, 40, 1, wood, ink, 1);
    for (let j = -34; j < 4; j += 7) box(c, 0, j, 11, 2, 1, wood, ink, 1);
    c.restore();
  }
  box(c, -8, -24, 17, 18, 5, wash(c, -24, 18, shell, '#384359'), ink, 1.8);
  for (const s of [-1, 1]) {
    line(c, 4 * s, -18, -10 + 4 * s - reach, -13 + s * walk * 3, ink, 7);
    line(c, 4 * s, -18, -10 + 4 * s - reach, -13 + s * walk * 3, shell, 4);
    oval(c, -10 + 4 * s - reach, -13 + s * walk * 3, 3.3, 3.1, '#a1d5ac', ink);
  }
  shape(c, 'M-9 -22L7 -23L14 -16L8 -15L2 -18L-4 -17Z', '#fb794c', '#712f2e');
  // 苔甲兜帽、发光的双眼和缺口牙齿
  shape(
    c,
    'M-13 -23 C-17 -39 -5 -47 3 -43Q17 -42 13 -25Q9 -16 -6 -19Z',
    wash(c, -44, 25, '#ecf0b3', shell, '#344255'),
    ink,
    1.9,
  );
  if (k === 'basic' || k === 'jbasic' || k === 'sunzombie') {
    leaf(c, 3, -39, 0.89, 0.63);
    leaf(c, 1, -39, -0.4, 0.4);
  }
  shape(c, 'M-13 -29Q-11 -38 -4 -34 Q6 -36 8 -29 C9 -17 -13 -17 -13 -29Z', '#252339', ink, 1.3);
  const eye = z.charm
    ? '#ff99e1'
    : k === 'red'
      ? '#ff5d4a'
      : k === 'jred'
        ? '#5aff96'
        : k === 'white' || k === 'jwhite'
          ? cream
          : '#ffcf65';
  oval(c, -9, -28, 2, 2.9, eye);
  oval(c, 0, -28, 2.6, 3.25, eye);
  shape(c, 'M-8 -22L-6 -19L-4 -22M-2 -22L0 -19L1 -22', cream);
  shape(c, 'M-8 -39 Q-3 -43 4 -40', '', '#fff7b799', 1.8);
  if (fur) for (let i = -2; i <= 2; i++) oval(c, 5 * i, -37 - Math.cos(i) * 5, 4, 4, cream, ink, 1);
  costume(c, z, tint, t);
  c.restore();
  wheels(c, z);
}
export function drawZombie(c: C, z: Zombie, x: number, y: number, sim: PvzSim, t: number, hit: number) {
  c.save();
  c.translate(x + hit * 2, y);
  const k = z.kind,
    boss = isBossKind(k),
    huge = ['red', 'white', 'jred', 'jwhite', 'diamond', 'mech', 'wmech'].includes(k);
  const scale = huge ? 1.29 : 1;
  oval(c, 0, 0, 15 * scale, 4 * scale, '#09262155');
  if (z.state === 'dig') {
    oval(c, 0, -4, 8, 6, '#eba62f', ink);
    box(c, -10, -5, 18, 4, 2, honey, ink);
    oval(c, -5, -8, 2, 2, cream);
  } else if (k === 'ufo' || k === 'jship') {
    const sx = k === 'jship' ? -28 : 0;
    c.translate(sx, Math.sin(t * 2) * 1.7);
    flagship(c, k, t);
    meter(c, z, sim, 0, k === 'jship' ? -91 : -62, 58);
  } else {
    const tint = z.charm
      ? '#f387b7'
      : (sim.wild && WILD_Z[k]?.color) || (sim.alien && ALIEN_Z[k]?.color) || ZOMBIES[k].color;
    c.save();
    c.scale(z.charm || z.state === 'back' || z.state === 'flee' ? -scale : scale, scale);
    walker(c, z, tint, t);
    c.restore();
    if (z.freezeT > 0) {
      const ice = z.gold ? '#ffea55' : z.emerald ? '#5cffbe' : '#89f2ff';
      c.save();
      c.scale(scale, scale);
      shape(c, 'M-17 -2L-19 -34L-13 -49L-5 -43L5 -51L17 -38L18 -7L10 2Z', ice + '62', ice, 1.8);
      shape(c, 'M-17 -5L-14 -27L-9 -8L-4 -14L-1 -1Z M9 -5L16 -26L16 -6Z', '#e5fffece');
      c.restore();
    }
    if (z.zapT && z.zapT > 0) shape(c, 'M4 -53L-12 -29L-3 -30L-14 -9', '', '#9dfaff', 2);
    meter(c, z, sim, 0, k === 'balloon' ? -68 : -(k === 'jpotion' ? 62 : 52) * scale, boss ? 36 : 25);
  }
  if (hit > 0) {
    c.globalAlpha = hit * 0.78;
    oval(c, -2, -26 * scale, 14 * scale, 17 * scale, '#fffada');
    star(c, -12, -24 * scale, 6, '#fffce7');
  }
  c.restore();
}
