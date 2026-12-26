/** 花园画笔。画布像素密度独立于交互所用的 400×640 坐标。 */
export type C = CanvasRenderingContext2D;
export type Dye = string | CanvasGradient;
export const ink = '#193535',
  cream = '#fff5ce',
  honey = '#ffcf50';
export const W = 400,
  H = 640,
  X = 20,
  Y = 120,
  CW = 40,
  CH = 76;
export const tau = 2 * Math.PI;

export function density(dpr: number): number {
  return dpr > 2 ? 3 : 2;
}
export function paper(c: C, scale: number, w = W, h = H): void {
  c.canvas.width = w * scale;
  c.canvas.height = h * scale;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
}
export function layer(scale: number, draw: (ctx: C) => void, w = W, h = H) {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')!;
  paper(c, scale, w, h);
  draw(c);
  return canvas;
}
export function wash(c: C, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((cl, i) => g.addColorStop(i / (colors.length - 1), cl));
  return g;
}
function brush(c: C, fill: Dye, edge: string, size: number, p?: Path2D) {
  if (fill) {
    c.fillStyle = fill;
    p ? c.fill(p) : c.fill();
  }
  if (edge) {
    c.lineWidth = size;
    c.strokeStyle = edge;
    p ? c.stroke(p) : c.stroke();
  }
}
export function box(c: C, x: number, y: number, w: number, h: number, r: number, f: Dye, e = '', a = 1.5) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  brush(c, f, e, a);
}
export function oval(c: C, x: number, y: number, w: number, h: number, f: Dye, e = '', a = 1.5, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, rot, 0, tau);
  brush(c, f, e, a);
}
const paths = new Map<string, Path2D>();
/** 复用静态轮廓，不把逐帧变化的坐标写进路径表。 */
export function shape(c: C, d: string, f: Dye, e = '', a = 1.5) {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  brush(c, f, e, a, p);
}
export function line(c: C, x: number, y: number, u: number, v: number, color: string, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  brush(c, '', color, w);
}
export function text(
  c: C,
  s: string | number,
  x: number,
  y: number,
  size: number,
  f: Dye = cream,
  max = 390,
  edge = '',
  align: CanvasTextAlign = 'center',
) {
  c.font = '800 ' + size + 'px "Trebuchet MS","PingFang SC","Microsoft Yahei",sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (edge) {
    c.lineWidth = Math.max(1.8, size * 0.18);
    c.strokeStyle = edge;
    c.strokeText(String(s), x, y, max);
  }
  c.fillStyle = f;
  c.fillText(String(s), x, y, max);
  c.textBaseline = 'alphabetic';
}
export function plate(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  top: string,
  bottom: string,
  r = 7,
  edge = ink,
) {
  box(c, x, y + 2, w, h, r, '#132f33a0');
  box(c, x, y, w, h, r, wash(c, y, h, top, bottom), edge, 1.6);
  box(c, x + 1.5, y + 1.4, w - 3, h - 4, r * 0.78, '', '#ffffea66', 1);
}
export function star(c: C, x: number, y: number, r: number, tint = honey) {
  c.save();
  c.translate(x, y);
  c.scale(r / 10, r / 10);
  shape(c, 'M0 -10 L3 -4 L10 -3 L5 2 L6 9 L0 6 L-6 9 L-5 2 L-10 -3 L-3 -4Z', tint, '#8b4722', 1.6);
  shape(c, 'M0 -8 L0 0 L-6 -2 L-2 -3Z', '#fffad3');
  c.restore();
}
export function solar(c: C, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.scale(r / 10, r / 10);
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8);
    shape(c, 'M-2 -6 L0 -10 L2 -6Z', '#ffed78', '#b35d1d', 0.7);
  }
  oval(c, 0, 0, 6.8, 6.8, wash(c, -7, 14, '#fff785', '#ffb621'), '#9e5520', 1);
  oval(c, -2, -2.7, 2.7, 1.5, '#ffffdb', '', 1, -0.58);
  c.restore();
}
export function gem(c: C, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.scale(r / 8, r / 8);
  shape(c, 'M-8 -3L-4 -7H4L8 -3L0 8Z', '#20daa4', '#064b51');
  shape(c, 'M-8 -3L-4 -7H4L1 -3ZM-3 -3L0 7L2 -3Z', '#c1ffcf');
  c.restore();
}
export function leaf(c: C, x: number, y: number, angle: number, k = 1, light = '#b6ed59', dark = '#38954e') {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(k, k);
  shape(c, 'M0 0 Q-10 -12 0 -19 Q10 -13 0 0Z', dark, '#205139', 1.35);
  shape(c, 'M0 -2 Q-7 -11 0 -18Z', light);
  line(c, 0, -2, 0, -12, '#e6ffae99');
  c.restore();
}
