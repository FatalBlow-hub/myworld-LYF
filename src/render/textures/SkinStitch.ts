/** 在双倍像素网格上补画脸、领口、缝线和徽纹。所有坐标都相对单个面。 */
import type { CharacterKind } from '../../entities/creatures/Character';
import type { FaceRects, Palette, Rect } from './SkinTextures';

type Canvas = CanvasRenderingContext2D;
type Pen = ReturnType<typeof pen>;
function pen(ctx: Canvas, [x, y]: Rect) {
  return (left: number, top: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * 2 + left, y * 2 + top, w, h);
  };
}
const gold = '#ffcc68',
  milk = '#fff3cf',
  ink = '#24213a',
  frost = '#bbfff7',
  mint = '#73e3b4';
const trim: Record<CharacterKind, string> = {
  steve: '#8be3c7',
  alex: '#ffe3a2',
  prismarine: '#85ffe6',
  ender: '#d688ff',
  bloodmoon: '#ff7254',
  white: '#e1ad54',
  tech: '#58edff',
  crystal: '#caffff',
  dog: '#ff9a39',
  rainbow: '#fff19a',
  ghost: '#a7a9d0',
  pumpkin: '#ffae42',
  starfox: gold,
};
const both = [0, 1];
function spark(p: Pen, x: number, y: number, color: string) {
  p(x, y - 2, 1, 5, color);
  p(x - 2, y, 5, 1, color);
  p(x, y, 1, 1, milk);
}

function petFace(p: Pen, fox: boolean) {
  const dark = fox ? '#a63d65' : '#292940',
    mid = fox ? '#e95b85' : '#52526a';
  const light = fox ? '#ff9f9a' : '#9494a7',
    cheeks = fox ? '#fff1cf' : '#ffc374';
  p(0, 0, 16, 16, mid);
  p(1, 0, 14, 10, fox ? '#fb8390' : '#666979');
  p(0, 0, 16, 1, light);
  p(0, 10, 16, 6, cheeks);
  p(1, 15, 14, 1, fox ? '#f4bd93' : '#c2753c');
  for (const side of both) {
    const b = (x: number, y: number, w: number, h: number, col: string) => p(side ? 16 - x - w : x, y, w, h, col);
    b(0, 2, 2, 5, mid);
    b(0, 8, 2, 2, cheeks);
    b(1, 7, 2, 1, cheeks);
    b(3, 4, 3, 1, light);
    b(2, 6, 4, 1, dark);
    b(3, 6, 3, 4, ink);
    b(3, 9, 2, 1, fox ? '#774267' : '#98521e');
    b(4, 7, 1, 1, '#fff');
    b(3, 7, 1, 1, '#92677a');
    b(1, 10, 3, 1, fox ? '#ff9f8d' : '#c8753b');
    b(6, 9, 2, 2, cheeks);
    b(5, 12, 2, 1, dark);
  }
  p(7, 10, 2, 2, ink);
  p(7, 10, 1, 1, '#74384c');
  if (fox) {
    spark(p, 7, 2, milk);
    p(11, 2, 1, 1, gold);
  } else {
    p(7, 0, 2, 7, '#f2dac8');
    p(6, 10, 4, 1, ink);
    p(7, 13, 2, 2, '#ec645e');
  }
}

/** 头像在售卖机也露出耳尖，正脸仍取自游戏贴图。 */
export function animalIcon(ctx: Canvas, kind: 'starfox' | 'dog') {
  const fox = kind === 'starfox';
  for (const i of both) {
    const x = i ? 41 : 7;
    ctx.fillStyle = fox ? '#d55776' : '#35374b';
    ctx.fillRect(x, 10, 16, 9);
    ctx.fillRect(x + (i ? 5 : 0), 4, 11, 8);
    ctx.fillStyle = fox ? milk : '#f49a39';
    ctx.fillRect(x + (i ? 9 : 0), 1, 7, 6);
    ctx.fillRect(x + 4, 11, 8, 5);
  }
}

export function face(ctx: Canvas, k: CharacterKind, c: Palette, r: Rect) {
  const p = pen(ctx, r);
  if (k === 'starfox' || k === 'dog') return petFace(p, k === 'starfox');
  if (k === 'ghost') {
    p(0, 0, 16, 16, '#c4c6ea');
    p(1, 0, 14, 15, '#faf8ff');
    p(2, 4, 12, 9, '#20182f');
    p(4, 3, 8, 11, '#160e23');
    for (const x of [4, 9]) {
      p(x - 1, 7, 5, 4, '#4b1230');
      p(x, 7, 3, 3, '#ff353c');
      p(x + 1, 7, 1, 2, '#ffe69d');
    }
    return;
  }
  if (k === 'pumpkin') {
    p(0, 0, 16, 16, '#d85913');
    for (const x of [1, 6, 11]) {
      p(x, 0, 4, 15, '#fa8921');
      p(x, 1, 1, 12, '#ffb535');
    }
    for (const s of both) for (let i = 0; i < 3; i++) p(s ? 10 - i : 2 + i, 4 + i, 4, 2, '#3b1b25');
    p(2, 10, 12, 3, '#391a1b');
    for (let i = 0; i < 3; i++) {
      p(i * 4 + 2, 9, 2, 2, '#391a1b');
      p(i * 4 + 3, 12, 2, 2, '#f88d21');
      p(i * 4 + 4, 11, 1, 1, '#ffbf36');
    }
    return;
  }
  p(0, 0, 16, 16, c.skin);
  for (const x of [0, 15]) p(x, 4, 1, 12, c.skinDark);
  p(1, 15, 14, 1, c.skinDark);
  p(0, 0, 16, 5, c.hair);
  p(0, 0, 16, 1, c.hairLight);
  for (const [x, h] of [
    [0, 8],
    [2, 5],
    [4, 4],
    [6, 6],
    [8, 5],
    [10, 4],
    [12, 5],
    [14, 8],
  ]) {
    p(x, 2, 2, h - 2, c.hair);
    p(x, h - 1, 2, 1, c.hairDark);
    if (x % 4 === 0) p(x, 1, 1, 2, c.hairLight);
  }
  if (k === 'rainbow')
    ['#eb4665', '#ff882b', '#ffe331', '#88db5b', '#4eecda', '#6f97ff', '#c880fa'].forEach((col, i) =>
      p(1 + 2 * i, 1, 2, 4, col),
    );
  if (k === 'alex') {
    p(1, 3, 3, 4, c.hair);
    p(1, 4, 1, 7, c.hairLight);
    p(2, 11, 2, 1, '#ce7655');
    p(12, 11, 2, 1, '#ce7655');
  }
  const helmet = k === 'tech' || k === 'crystal' || k === 'prismarine';
  if (helmet) {
    p(0, 3, 16, 2, c.shirtDark);
    p(2, 5, 12, 1, trim[k]);
    p(0, 6, 16, 5, k === 'tech' ? '#191530' : '#163257');
    if (k !== 'tech') spark(p, 8, 3, milk);
  }
  for (const side of both) {
    const x = side ? 10 : 2,
      iris = side ? 10 : 4;
    p(x, 6, 4, 1, c.brow);
    p(x, 8, 4, 2, helmet ? '#34709c' : k === 'ender' ? '#80319d' : k === 'bloodmoon' ? '#b41229' : '#fff8ec');
    p(iris, 8, 2, 3, c.pupil);
    p(iris, 8, 1, 1, '#fff');
    if (helmet) p(x, 8, 4, 1, c.pupil);
  }
  if (k === 'bloodmoon') {
    p(12, 3, 1, 5, '#40132a');
    p(11, 10, 1, 4, '#ef4a36');
  }
  if (k === 'ender') spark(p, 11, 3, '#af63fb');
  p(6, 13, 4, 1, c.mouth);
  if (k === 'tech') for (const x of [5, 7, 9]) p(x, 12, 1, 3, '#6e86ca');
}

function insignia(p: Pen, k: CharacterKind, c: Palette, back: boolean) {
  const edge = trim[k];
  // 肩线和衣褶的明暗沿着身体走。正面与背面分别安排扣件和纹样。
  p(0, 0, 16, 3, c.shirtDark);
  p(2, 2, 12, 1, edge);
  for (const x of [0, 14]) p(x, 3, 2, 17, '#180b332d');
  if (k !== 'rainbow') {
    p(0, 20, 16, 3, c.pantsDark);
    p(1, 20, 14, 1, edge);
    p(6, 20, 4, 3, back ? c.shoe : c.shoeDark);
    if (!back) p(7, 20, 2, 2, gold);
  }
  switch (k) {
    case 'starfox':
      p(0, 0, 16, 8, '#249a92');
      p(0, 1, 16, 4, mint);
      p(2, 5, 12, 2, '#56cba9');
      p(5, 7, 6, 2, '#3bac9d');
      for (let i = 0; i < 10; i++) {
        const x = back ? i + 2 : 12 - i;
        p(x, 2 + i * 2, 2, 2, '#693442');
        p(x, 2 + i * 2, 1, 2, '#d3874d');
      }
      spark(p, back ? 4 : 11, 12, gold);
      if (back) spark(p, 10, 5, milk);
      break;
    case 'steve':
    case 'alex': {
      const cloth = k === 'steve' ? '#225b68' : '#3e572b';
      for (let i = 0; i < 3; i++) {
        p(2 + i * 2, 3 + i * 2, 2, 2, cloth);
        p(12 - i * 2, 3 + i * 2, 2, 2, cloth);
      }
      if (back && k === 'alex') {
        for (let i = 0; i < 7; i++) {
          p(5 + (i % 2), 3 + i * 2, 5, 3, c.hairDark);
          p(6 + (i % 2), 3 + i * 2, 3, 2, c.hair);
        }
        p(6, 16, 4, 1, gold);
      } else {
        p(7, 8, 2, 12, cloth);
        for (const y of [9, 13, 17]) p(7, y, 1, 1, edge);
        p(10, 10, 4, 5, cloth);
        p(10, 10, 4, 1, edge);
        if (k === 'alex') p(2, 12, 3, 6, '#77422c');
      }
      break;
    }
    case 'pumpkin':
    case 'ghost':
    case 'white':
      for (let i = 0; i < 5; i++) {
        p(2 + i, 3 + i, 1, 14, c.shirtDark);
        p(13 - i, 3 + i, 1, 14, c.shirtDark);
      }
      for (const x of [2, 12]) p(x, 4, 2, 16, edge);
      if (k === 'ghost') {
        p(0, 17, 16, 7, c.shirt);
        for (let x = 0; x < 16; x += 3) p(x, 19 + (x % 2), 2, 4, edge);
        p(7, 7, 2, 6, '#653452');
        spark(p, 8, 12, '#ec5453');
      } else if (k === 'white') spark(p, 8, 9, '#3cadb6');
      else {
        p(0, 1, 16, 3, '#882d80');
        p(4, 2, 8, 3, '#ab428e');
        spark(p, 7, 8, edge);
      }
      break;
    case 'dog':
      p(0, 2, 16, 4, '#c86025');
      for (let i = 0; i < 3; i++) p(2 + 2 * i, 5 + 2 * i, 12 - 4 * i, 2, edge);
      p(6, 13, 5, 4, milk);
      for (const x of [4, 7, 10]) p(x, 11, 2, 2, milk);
      break;
    case 'rainbow':
      for (const x of [2, 13]) p(x, 3, 1, 17, '#fff8c697');
      spark(p, 6, 9, milk);
      spark(p, 10, 15, milk);
      break;
    case 'ender':
    case 'bloodmoon':
      for (let y = 0; y < 7; y++) {
        const x = Math.abs(3 - y);
        p(x + 3, y + 6, 10 - 2 * x, 1, edge);
        p(x + 4, y + 6, 8 - 2 * x, 1, c.shirtDark);
      }
      if (k === 'ender') {
        p(7, 7, 2, 5, edge);
        for (const [x, y] of [
          [3, 15],
          [11, 4],
          [5, 17],
          [11, 13],
        ])
          p(x, y, 1, 2, '#8b3dc5');
      } else {
        p(6, 8, 4, 4, '#fb4834');
        p(8, 7, 3, 4, c.shirtDark);
        p(7, 12, 2, 5, edge);
      }
      break;
    case 'tech':
    case 'crystal':
    case 'prismarine':
      p(2, 3, 12, 13, c.pantsDark);
      for (const side of both) {
        for (let i = 0; i < 4; i++) {
          p(side ? 8 + i * 2 : 6 - i * 2, 14 - i, 2, 2, c.shirtLight);
          p(side ? 14 - i : 1 + i, 2 + i, 1, 6, c.shirt);
        }
      }
      if (k === 'tech') {
        p(7, 7, 2, 12, edge);
        p(4, 7, 8, 2, edge);
        p(6, 6, 4, 4, '#8678f6');
        p(7, 7, 2, 2, frost);
      } else {
        for (let i = 0; i < 5; i++) p(5 + Math.abs(2 - i), 5 + i, 6 - 2 * Math.abs(2 - i), 1, edge);
        if (k === 'prismarine') for (const x of [4, 8, 12]) p(x, 16, 1, 3, frost);
      }
      break;
  }
}

export function embroider(
  ctx: Canvas,
  k: CharacterKind,
  c: Palette,
  head: FaceRects,
  torso: FaceRects,
  arms: FaceRects[],
  legs: FaceRects[],
) {
  for (const side of ['back', 'left', 'right'] as const) {
    const p = pen(ctx, head[side]);
    if (k === 'pumpkin') {
      for (const x of [0, 5, 10, 15]) p(x, 0, 1, 16, '#bc4e15');
    } else if (k === 'starfox' || k === 'dog') {
      const cream = k === 'starfox' ? milk : '#efab64';
      p(0, 12, 16, 4, cream);
      for (const x of [1, 5, 9, 13]) p(x, 11 - (x % 3), 2, 4, cream);
    } else if (k === 'tech' || k === 'prismarine' || k === 'crystal') {
      p(0, 3, 16, 3, c.shirtDark);
      p(0, 5, 16, 1, trim[k]);
      p(6, 5, 4, 5, c.shirtDark);
      p(7, 6, 2, 2, trim[k]);
    } else if (k !== 'rainbow') {
      for (const x of [1, 6, 10, 14]) p(x, 1 + (x % 3), 1, 5 + (x % 4), '#fff1db23');
    }
  }
  insignia(pen(ctx, torso.front), k, c, false);
  insignia(pen(ctx, torso.back), k, c, true);
  for (const side of ['front', 'back', 'left', 'right'] as const) {
    for (const arm of arms) {
      const p = pen(ctx, arm[side]);
      p(0, 0, 8, 1, trim[k]);
      if (k === 'starfox') {
        p(0, 1, 8, 4, mint);
        p(0, 5, 8, 2, '#26a58f');
        p(0, 21, 8, 3, milk);
      }
      if (k !== 'rainbow') p(0, c.sleeveRows * 2 - 2, 8, 1, trim[k]);
      if (k === 'tech' || k === 'crystal' || k === 'dog') {
        p(0, 15, 8, 5, c.shirtDark);
        p(0, 16, 8, 1, trim[k]);
        p(3, 15, 2, 3, c.shirtLight);
      }
      if (k === 'white' || k === 'ender' || k === 'bloodmoon') p(3, 2, 2, 4, trim[k]);
      p(0, 0, 1, 24, '#1e18372b');
      p(7, 0, 1, 23, '#ffffea1e');
    }
    for (const leg of legs) {
      const p = pen(ctx, leg[side]),
        boot = 24 - c.shoeRows * 2;
      p(0, 0, 8, 2, '#20153830');
      p(0, 1, 1, 23, '#140e322f');
      p(1, boot - 2, 6, 1, trim[k]);
      p(0, boot, 8, 1, c.shoeDark);
      p(0, 23, 8, 1, c.shoeDark);
      if (side === 'front') {
        p(1, 9, 6, 5, '#130f2b33');
        p(2, 9, 4, 1, '#fff8d94d');
        p(1, boot + 1, 6, 1, '#fffbe04f');
        if (k === 'starfox') p(2, 19, 4, 2, gold);
      } else if (side !== 'back') {
        p(3, 2, 1, boot - 5, c.pantsDark);
        p(4, 3, 1, boot - 7, '#ffeeeb42');
      }
    }
  }
}
