/** 发射类植物。以旧版草图中的花茎、侧面豆荚和向右的发射口为基准。
 *  局部坐标 (16,-18) 对应普通豆弹出发点，所有卡片和战斗共用造型。 */
import type { PlantKind } from '../data';
import { type C, ink, leaf, shape, wash, oval, line, gem } from './ink';

type Palette = [string, string, string];
const pea: Palette = ['#e4ff88', '#85d52f', '#24833c'];
const strains: Partial<Record<PlantKind, Palette>> = {
  pea,
  snow: ['#f0ffff', '#87e7ff', '#3784da'],
  venom: ['#e6ff72', '#8cbf2a', '#3a772a'],
  specialpea: ['#fff789', '#e8b740', '#a06624'],
  mosspea: ['#e5fa7d', '#83bd37', '#326d4b'],
  wpea: ['#fcfb7c', '#b9cf39', '#647627'],
  wdbl: ['#ffef9d', '#ffae38', '#b05626'],
  lpea: ['#f1ffff', '#a1bfca', '#4a6577'],
  hydropea: ['#bbfff2', '#23cfd8', '#236994'],
  epopper: ['#beffff', '#4b9bed', '#4430ac'],
  jshooter: ['#a5ffd0', '#38df98', '#106757'],
};
const cosmic: Palette = ['#f4caff', '#ac83ff', '#564bb2'];
function kernel(c: C, x: number, y: number, r: number, p: Palette) {
  oval(c, x, y, r, r, wash(c, y - r, r * 2, ...p), ink, 0.95);
  oval(c, x - 0.24 * r, y - 0.43 * r, 0.36 * r, 0.2 * r, '#fffddb', '', 1, -0.4);
}
function stem(c: C) {
  shape(c, 'M-2 5Q3 -7 -8 -17L-3 -19Q8 -10 2 5Z', wash(c, -17, 22, '#287338', '#9edb3f'), ink, 1.5);
  shape(c, 'M1 -4 Q3 -14 13 -10 Q10 -3 1 -4Z', '#7fcb3e', '#235435', 1.15);
  shape(c, 'M2 -4 Q7 -10 13 -10 Q10 -4 2 -4Z', '#439444');
  shape(c, 'M-1 0 Q-9 -12 -15 -5 C-22 3 -11 3 -12 -3', '', '#205839', 2.1);
  shape(c, 'M-1 0 Q-9 -12 -15 -5 C-22 3 -11 3 -12 -3', '', '#a8e657', 0.88);
}
function calyx(c: C, k: PlantKind, p: Palette) {
  const [light, mid, shade] = p;
  if (k === 'snow') {
    shape(c, 'M-14 -23L-19 -34L-10 -30L-9 -43L-2 -33L3 -39L4 -28Z', '#ddfcff', '#205075', 1.55);
    shape(c, 'M-10 -31L-9 -40L-6 -31L1 -36L-1 -27Z', '#74daff');
  } else if (k === 'epopper') {
    shape(c, 'M-15 -21L-18 -32L-10 -30L-6 -42L-3 -33L5 -35L2 -23Z', '#ffe955', ink);
  } else if (k === 'wpea') {
    shape(c, 'M-6 -24 Q-17 -38 -8 -42 Q-15 -41 -19 -36 Q-20 -27 -12 -21Z', '#e4f4f8', ink);
    shape(c, 'M-15 -29 L-11 -22L-5 -28Z', '#e69d2a');
  } else if (k === 'hydropea') {
    shape(c, 'M-12 -22C-23 -26 -12 -32 -13 -40Q2 -28 -5 -22Z', '#75f7fe', ink);
    oval(c, -16, -34, 2, 2.6, '#d9ffff', ink, 1);
  } else {
    leaf(c, -10, -24, -0.7, 0.75, light, shade);
    leaf(c, -12, -23, -1.57, 0.48, mid, shade);
    shape(c, 'M-9 -29C-10 -41 3 -41 2 -36 Q1 -32 -2 -35', '', ink, 2.8);
    shape(c, 'M-9 -29C-10 -41 3 -41 2 -36 Q1 -32 -2 -35', '', light, 1.15);
  }
}
function funnel(c: C, x: number, y: number, r: number, p: Palette, angle: number) {
  const [light, mid, shade] = p;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r);
  shape(c, 'M-9 -4Q-4 -3 0 -7L1 7Q-3 4 -10 4', wash(c, -6, 12, light, mid, shade), ink, 1.45);
  oval(c, 0, 0, 4.5, 7.4, wash(c, -7, 14, light, mid), ink, 1.4);
  oval(c, 0.65, 0, 2.7, 5.1, '#163e35', '#48722a', 0.7);
  oval(c, 1, 1.3, 1.8, 2.45, shade);
  oval(c, -1, -5, 1.35, 0.7, '#fffde1', '', 1, -0.8);
  c.restore();
}
function seedPod(c: C, k: PlantKind, p: Palette) {
  const [light, mid, shade] = p;
  calyx(c, k, p);
  // 豆荚沿上缘露出三颗种子，荚尖自然卷起成喇叭口。
  shape(
    c,
    'M-16 -20 C-18 -31 -8 -35 0 -31 Q6 -28 8 -23 L13 -24L11 -12 Q6 -13 2 -11 C-9 -6 -15 -12 -16 -20Z',
    wash(c, -32, 23, light, mid, shade),
    ink,
    1.8,
  );
  shape(c, 'M-14 -18Q-10 -10 4 -16Q-7 -6 -14 -18Z', shade);
  shape(c, 'M-14 -25 Q-10 -33 -3 -30Q-11 -27 -14 -25Z', '#fffed3ad');
  for (let j = 0; j < 3; j++) kernel(c, -9 + j * 5.6, -29.3 + (j === 1 ? -1 : 1), 3.55, p);
  shape(c, 'M-14 -25C-8 -29 0 -28 6 -24 L2 -20Q-3 -26 -14 -25Z', mid);
  shape(c, 'M-14 -25Q-5 -30 5 -24', '', light, 1.35);
  if (k === 'lpea') {
    shape(c, 'M-11 -26L-12 -31Q-4 -37 5 -29L7 -23Q1 -27 -11 -26Z', wash(c, -34, 10, '#fbffff', '#7f94a1'), ink);
    for (const x of [-7, 0]) oval(c, x, -29, 1.2, 1.2, '#496078');
  }
  if (k === 'venom') {
    for (const [x, y, r] of [
      [-12, -17, 2],
      [-8, -14, 1.3],
      [1, -27, 1.8],
    ])
      oval(c, x, y, r, r, '#843091', '#4e275b', 0.55);
    shape(c, 'M13 -13Q9 -6 14 -6 Q18 -7 13 -13Z', '#b9fa37', ink, 1);
  }
  if (k === 'mosspea') {
    for (let i = 0; i < 5; i++)
      oval(c, -13 + i * 3.4, -14 + Math.sin(i) * 1.6, 2.6, 2.4, i % 2 ? '#759f24' : '#a5cd42', '#30572a', 0.9);
  }
  // 保留旧稿的一只侧眼，不加人脸、帽檐、衣领或手臂。
  oval(c, -5.6, -20.4, 3, 4.25, '#fcffe4', ink, 1.35);
  oval(c, -4.7, -20.1, 1.98, 3, ink);
  oval(c, -4.2, -21.4, 0.85, 1, '#ffffff');
  if (k === 'jshooter') gem(c, -4, -31, 5.5);
  if (k === 'epopper') shape(c, 'M0 -28L-4 -24H1L-2 -19L5 -25H1L4 -28Z', '#ffed69', '#284487', 0.85);
  if (k === 'specialpea') {
    funnel(c, 12, -27, 0.76, p, -0.22);
    funnel(c, 12, -9, 0.76, p, 0.22);
    funnel(c, 16, -18, 0.84, p, 0);
  } else if (k === 'wdbl') {
    funnel(c, 13.5, -24, 0.86, p, -0.1);
    funnel(c, 13.5, -12, 0.86, p, 0.1);
  } else funnel(c, 14, -18, 1, p, 0);
}
function arrowGrass(c: C) {
  for (const a of [-0.48, -0.15, 0.28]) leaf(c, -2, -3, a, 1.85, '#c3fc79', '#439254');
  for (let i = -1; i < 2; i++) {
    c.save();
    c.translate(0, -19 + i * 8);
    c.rotate(i * 0.13);
    line(c, -9, 0, 12, 0, ink, 3.1);
    line(c, -9, 0, 12, 0, '#e5cb7c', 1.15);
    shape(c, 'M-5 0L-10 -3L-15 -3L-12 0L-15 3L-10 3Z', '#e9ffe3', ink, 1);
    shape(c, 'M9 -4L19 0L9 4L11 0Z', '#7df6b4', ink, 1.3);
    c.restore();
  }
}
function orange(c: C) {
  leaf(c, -2, -30, -1.04, 0.79);
  leaf(c, -2, -30, 0.48, 0.7);
  oval(c, -3, -20, 13.5, 13, wash(c, -33, 27, '#ffe058', '#ff9c21', '#d55b23'), ink, 1.7);
  shape(c, 'M-13 -23Q-11 -29 -6 -29', '', '#fff5a3', 2.2);
  for (let i = 0; i < 4; i++) oval(c, -12 + i * 3, -13 + Math.sin(i), 0.8, 1, '#ba5224');
  oval(c, -5, -20, 1.8, 2.8, ink);
  oval(c, -4.3, -21, 0.65, 0.9, '#fff');
  funnel(c, 14, -18, 1, ['#fffc95', '#ffc529', '#f78320'], 0);
}
export function shooter(c: C, k: PlantKind, space: boolean) {
  stem(c);
  if (k === 'arrow') arrowGrass(c);
  else if (k === 'wjuice') orange(c);
  else seedPod(c, k, space ? cosmic : (strains[k] ?? pea));
}
