/** 按原来的植物功能恢复可见部件，卡面上也能识别用途。 */
import { type C, ink, box, line, shape, oval, wash, tau, leaf, gem, star } from './ink';

export function cob(c: C, rest: boolean) {
  // 香蕉弯曲的果身向上托住炮管，休息时火光熄灭。
  const fruit = rest ? '#b8ac78' : '#ffe03b';
  leaf(c, -5, -1, -0.25, 0.9);
  shape(
    c,
    'M-15 -31 Q-18 -5 9 -18 L13 -10 Q0 7 -14 -5 Q-22 -13 -18 -31Z',
    wash(c, -22, 24, '#fffbb4', fruit, '#ef8d23'),
    ink,
    1.8,
  );
  shape(c, 'M-15 -20Q-14 -4 7 -10', '', '#fff9b4', 1.8);
  line(c, -17, -30, -16, -35, ink, 4);
  for (const x of [-11, -7, -4]) oval(c, x, -7 + Math.sin(x) * 1.3, 0.9, 1.3, '#995625');
  box(c, -6, -24, 20, 11, 4, wash(c, -23, 12, '#ffffab', fruit, '#b67825'), ink, 1.6);
  oval(c, 14, -18.5, 5, 8, fruit, ink, 1.5);
  oval(c, 14.5, -18.5, 2.7, 5.4, '#5e3f2b', ink, 1);
  if (!rest)
    shape(
      c,
      'M-4 -24Q-10 -30 -5 -35L-3 -31L1 -41Q12 -30 3 -24Z',
      wash(c, -39, 14, '#fff490', '#ff8523', '#ee4820'),
      ink,
    );
}
export function excavator(c: C) {
  for (const s of [-1, 1]) {
    line(c, 8 * s, -25, 13 * s, 2, ink, 7);
    line(c, 8 * s, -25, 13 * s, 2, '#df9851', 4);
    box(c, 12 * s - 5, -1, 10, 6, 2, '#557780', ink);
  }
  shape(c, 'M-7 -19L0 5L7 -19Z', wash(c, -18, 20, '#f8fffa', '#5b8e9c'), ink, 1.5);
  for (let i = 0; i < 3; i++) line(c, -6 + i * 1.5, -12 + 5 * i, 6 - i * 1.5, -16 + 5 * i, ink, 2.2);
  box(c, -15, -27, 30, 11, 3, wash(c, -27, 11, '#caffd1', '#168572'), ink, 1.8);
  for (const i of [-10, -4, 4, 10]) oval(c, i, -21, 1.6, 1.6, '#e4ffad', ink, 1);
  gem(c, 0, -33, 10);
}
export function lamp(c: C) {
  box(c, -10, -4, 20, 8, 4, '#1c5961', ink);
  line(c, 0, -1, 0, -23, ink, 7);
  line(c, -1, -1, -1, -23, '#eab661', 3);
  oval(c, 0, -25, 17, 17, '#90fbff55');
  oval(c, 0, -25, 12, 13, wash(c, -37, 24, '#e2ffff', '#4de1f8', '#2454cf'), ink, 1.8);
  oval(c, -4, -31, 4.2, 1.7, '#fff', '', 1, -0.38);
  shape(c, 'M-2 -28L3 -30L-1 -25L4 -25L-4 -18L-1 -23L-5 -23Z', '#ebfffe');
  box(c, -8, -15, 16, 5, 2, '#ffc86a', ink);
}
/** 抛出物和装在托篮里的枫叶、柿子共用同一个造型。叶尖沿局部正 x 轴。 */
export function payload(c: C, persimmon: boolean) {
  if (persimmon) {
    oval(c, 0, 0, 8.5, 7, wash(c, -7, 14, '#ffe679', '#ff8a21', '#de4716'), ink, 1.35);
    shape(c, 'M-7 -6 Q-3 -9 -1 -7 Q2 -10 7 -7 L3 -5 L1 -3 L-2 -5Z', '#83cb4b', ink, 1);
    line(c, -1, -6, 0, -9, ink, 1.5);
    oval(c, -4, -2, 2, 1.1, '#fff8ab', '', 1, -0.5);
  } else {
    shape(
      c,
      'M-9 1L-8 -1L-5 -1L-8 -7L-3 -6L-2 -10L2 -5L5 -7L5 -3L11 0L5 3L5 7L2 5L-2 10L-3 6L-8 7L-5 1Z',
      wash(c, -9, 18, '#fff277', '#ff942d', '#ec4422'),
      '#713222',
      1.1,
    );
    line(c, -6, 0, 6, 0, '#893521', 1.3);
    for (const s of [-1, 1]) line(c, -3, 0, 0, s * 5, '#a54228', 0.95);
  }
}

export function sling(c: C, persimmon: boolean, kick: number) {
  // 左后方装填，顺时针甩向右上，再收臂。开火时不在篮里重复绘制飞出去的果实。
  const swing = kick > 0.72 ? 1 - 0.48 * ((kick - 0.72) / 0.28) ** 2 : (1 - Math.cos((Math.PI * kick) / 0.72)) / 2;
  const a = -0.67 + 1.62 * swing;
  c.save();
  c.translate(0, -15);
  c.rotate(a);
  line(c, 0, 9, 0, -15, ink, 6);
  line(c, 0, 9, 0, -15, '#da894d', 3);
  c.translate(0, -15);
  c.rotate(-a * 0.57);
  if (kick < 0.2) {
    c.save();
    c.translate(0, -5);
    if (!persimmon) c.rotate(-1.25);
    payload(c, persimmon);
    c.restore();
  }
  shape(c, 'M-11 -2Q-2 2 11 -2L7 4Q0 7 -7 4Z', '#c18146', ink, 1.6);
  shape(c, 'M-10 -2Q0 2 10 -2', '', '#ffdc73', 1.5);
  c.restore();
  for (const s of [-1, 1]) {
    line(c, 0, -15, 12 * s, 1, ink, 7);
    line(c, 0, -15, 12 * s, 1, '#b87b42', 3.5);
  }
  box(c, -16, -1, 32, 6, 2, '#e2a05b', ink);
  oval(c, 0, -15, 4, 4, '#ffdb76', ink);
  oval(c, 0, -15, 1.5, 1.5, '#944726');
  leaf(c, 7, -3, 0.95, 1.1);
  leaf(c, 8, -2, 1.48, 0.72, '#d7f45f');
  shape(c, 'M-4 0L1 0L5 2L1 4H-4L-1 2Z', '#733c24');
}
export function inflorescence(c: C, wheat: boolean, tint: string) {
  shape(c, 'M0 4Q-5 -8 1 -30', '', ink, 4.8);
  shape(c, 'M0 4Q-5 -8 1 -30', '', '#87c24a', 2.3);
  leaf(c, -1, -3, -0.72, 1.14);
  leaf(c, 0, -2, 0.84, 1.14);
  if (wheat) {
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y = -15 - i * 5;
        line(c, 5 * s, y, 10 * s, y - 9, '#b07b28', 1);
        oval(c, 4 * s, y, 3.1, 5.5, i % 2 ? '#ffec71' : '#ffc03d', '#7d4f1b', 1.2, -s * 0.76);
      }
    oval(c, 0, -36, 3.5, 6, '#ffde59', '#81491d', 1.3);
    return;
  }
  oval(c, 0, -27, 14, 14, '#fffff69e', '#688773', 1.4);
  for (let j = 0; j < 13; j++) {
    const a = (j * tau) / 13;
    line(c, 0, -27, 13 * Math.sin(a), -27 + 13 * Math.cos(a), '#809b64', 1);
    oval(c, 12 * Math.sin(a), -27 + 12 * Math.cos(a), 3.25, 4, tint, '#759482', 0.82, a);
  }
  oval(c, 0, -27, 4.5, 4.5, '#f5c15a', ink);
}
export function peach(c: C, k: 'wapple' | 'wheal' | 'peachsword') {
  if (k === 'peachsword') {
    line(c, -4, -3, -4, -18, '#426e2e', 5);
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(-4, -19);
      c.rotate((tau * i) / 5);
      shape(
        c,
        'M0 1Q-12 -17 -3 -17L0 -14L4 -17Q12 -16 0 1Z',
        wash(c, -17, 18, '#fff5fa', '#ff8cae', '#ee527f'),
        '#9c3a50',
        1.2,
      );
      c.restore();
    }
    oval(c, -4, -19, 5, 5, '#ffcf5d', '#972e4e', 1.3);
    shape(c, 'M8 -3L9 -30L17 -39L17 -29L12 -3Z', wash(c, -38, 34, '#fdffff', '#7ddddd'), ink);
    line(c, 6, -11, 18, -9, '#884621', 3.5);
    line(c, 6, -11, 18, -9, '#ffce56', 1.6);
    return;
  }
  const apple = k === 'wapple';
  leaf(c, 0, -28, 0.93, 0.91);
  line(c, -1, -26, -5, -36, '#573e25', 3);
  shape(
    c,
    'M0 -27C-16 -37 -22 -9 -7 1L0 3L8 1C24 -14 11 -34 0 -27Z',
    wash(c, -31, 35, apple ? '#ffbe91' : '#fff8bb', apple ? '#ea4934' : '#ffa3ac', apple ? '#9c3233' : '#cd4f70'),
    ink,
    1.75,
  );
  oval(c, -8, -21, 2.5, 4.2, '#fff9e3ad', '', 1, 0.6);
  if (apple) leaf(c, 9, -8, 0.35, 0.82);
  else {
    box(c, -3, -21, 6, 16, 1, '#fffde4');
    box(c, -8, -16, 16, 6, 1, '#fffde4');
  }
}
export function shell(c: C, k: string, tint: string) {
  const pumpkin = k === 'pumpkin',
    spirit = k === 'soulbox';
  const edge = pumpkin ? '#7e4722' : ink;
  box(c, -16, -30, 32, 33, 9, '', edge, 6.5);
  box(c, -16, -30, 32, 33, 9, '', tint, 4.2);
  for (const s of [-1, 1])
    for (const h of [-28, 1]) {
      if (k === 'jbox') gem(c, s * 14, h, 5);
      else if (spirit) star(c, s * 14, h, 4.7, '#adf8ff');
      else oval(c, s * 14, h, 4.2, 4.8, tint, edge, 1.2);
    }
  if (pumpkin) {
    line(c, 0, -29, -2, -37, '#376041', 4);
    leaf(c, 0, -33, 1.12, 0.58);
    for (let i = -1; i <= 1; i++) oval(c, i * 6, 0, 4.2, 5, wash(c, -5, 10, '#ffde55', '#ee6a18'), edge, 1);
  } else if (k === 'mossbox') for (let i = -1; i <= 1; i++) leaf(c, 7 * i, -30, i * 0.76, 0.64);
}
