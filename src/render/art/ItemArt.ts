/** 同一物品在背包、商店、制作手册和地面掉落上共用同一张图。 */
import {
  BLOCKS,
  BAMBOO_SHOOT_PLANT,
  MUSHROOM_SPORE,
  DIY_GOLD_CRAFT_TABLE,
  DIY_GOLD_DYE_TABLE,
  DIY_GOLD_CHEM_DECOMP,
  DIY_GOLD_PICKAXE,
  TRAP_BLOCK_IDS,
} from '../../world/blocks/Block';
import type { Atlas } from '../textures/Textures';
import sprites from './sprites.json';

const byId: Partial<Record<number, keyof typeof sprites>> = {
  [BAMBOO_SHOOT_PLANT]: 'bamboo_plant',
  [MUSHROOM_SPORE]: 'legacy_spore',
  [DIY_GOLD_CRAFT_TABLE]: 'manual_gold_workbench_side',
  [DIY_GOLD_DYE_TABLE]: 'manual_gold_dye_side',
  [DIY_GOLD_CHEM_DECOMP]: 'manual_gold_chem_decomp',
  [DIY_GOLD_PICKAXE]: 'manual_gold_pickaxe',
};
// 换季时世界会原地切换叶子的纹理，背包里的图标继续对应原来的树种。
for (const [id,def] of Object.entries(BLOCKS)) {
  const key=def.tex.side;
  if(key.startsWith('leaves')&&Object.hasOwn(sprites,key))byId[Number(id)]=key as keyof typeof sprites;
}
const urls = new WeakMap<Atlas, Map<number, string>>();
export const sprite = (key: keyof typeof sprites) => 'data:image/png;base64,' + sprites[key];

/** 单独绘制的图标优先。台阶、楼梯和伪装陷阱会复用普通方块的纹理，不能只按纹理名判断。 */
export function itemIcon(atlas: Atlas, id: number): string {
  const def = BLOCKS[id];
  if (!def) return sprite('pack');
  let cache = urls.get(atlas);
  if (!cache) {
    cache = new Map();
    urls.set(atlas, cache);
  }
  const old = cache.get(id);
  if (old) return old;
  const key =
    byId[id] ??
    (TRAP_BLOCK_IDS.includes(id)
      ? 'trap_' + def.tex.side
      : def.shape === 'stairs' || def.shape === 'slab'
        ? def.tex.side + '_' + def.shape
        : def.tex.side === 'furnace_side'
          ? (def.tex.front ?? def.tex.side)
          : def.tex.side);
  const custom = Object.hasOwn(sprites, key);
  const url = custom ? sprite(key as keyof typeof sprites) : renderItem(atlas, id);
  cache.set(id, url);
  return url;
}

function renderItem(atlas: Atlas, id: number) {
  const b = BLOCKS[id],
    shape = b.shape;
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return atlas.iconFor(id);
  g.imageSmoothingEnabled = false;
  const side = atlas.tileCanvas(b.tex.front ?? b.tex.side);
  // 保持液体容器的透明区域及植物轮廓，实心材料按各面投影。
  const flat =
    b.item ||
    shape === 'cross' ||
    shape === 'ladder' ||
    shape === 'sign' ||
    shape === 'bamboo' ||
    (b.oriented && b.tex.side === 'door');
  if (flat) {
    g.drawImage(side, 4, 3, 40, 40);
  } else if (shape === 'fence') {
    for (const x of [5, 32]) g.drawImage(side, x, 5, 10, 37);
    for (const y of [9, 26]) g.drawImage(side, 5, y, 37, 7);
  } else {
    const box = (x: number, y: number, w: number, d: number, h: number) => {
      const face = (
        image: HTMLCanvasElement,
        alpha: number,
        u: number,
        v: number,
        width: number,
        height: number,
      ) => {
        g.drawImage(image, u, v, width, height, u, v, width, height);
        if (alpha) {
          g.fillStyle = 'rgba(25,14,55,' + alpha + ')';
          g.fillRect(u, v, width, height);
        }
      };
      const ox = 24 + (x - y) * 1.25,
        oy = 3 + (x + y) * 0.57 + (16 - h) * 1.28;
      g.setTransform(1.25, 0.57, 0, 1.28, ox - 1.25 * d, oy + 0.57 * d);
      face(side, 0.09, 0, 0, w, h);
      g.setTransform(-1.25, 0.57, 0, 1.28, ox + 1.25 * w, oy + 0.57 * w);
      face(atlas.tileCanvas(b.tex.side), 0.29, 0, 0, d, h);
      g.setTransform(1.25, 0.57, -1.25, 0.57, ox, oy);
      face(atlas.tileCanvas(b.tex.top), 0, 0, 0, w, d);
    };
    const h = shape === 'slab' ? 8 : shape === 'carpet' ? 3 : shape === 'bed' ? 9 : 16;
    if (shape === 'stairs') {
      box(0, 0, 16, 8, 16);
      box(0, 8, 16, 8, 8);
    } else box(0, 0, 16, 16, h);
  }
  // 内缘朝左上提亮，右下压暗，最外面留两格墨色描边。
  const original = g.getImageData(0, 0, 48, 48);
  const out = g.createImageData(48, 48);
  const a = original.data,
    o = out.data;
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < 48 && y < 48 && a[(y * 48 + x) * 4 + 3] > 48;
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const i = 4 * (y * 48 + x);
      if (!filled(x, y)) {
        if (
          filled(x - 1, y) ||
          filled(x + 1, y) ||
          filled(x, y - 1) ||
          filled(x, y + 1) ||
          filled(x - 1, y - 1) ||
          filled(x + 1, y - 1) ||
          filled(x, y - 2)
        )
          o.set([21, 20, 45, 255], i);
        continue;
      }
      const high = !filled(x, y - 1) || !filled(x - 1, y);
      const low = !filled(x + 1, y) || !filled(x, y + 1);
      const lum = 0.3 * a[i] + 0.58 * a[i + 1] + 0.12 * a[i + 2];
      for (let j = 0; j < 3; j++) {
        const val = a[i + j] + (a[i + j] - lum) * 0.18;
        o[i + j] = high
          ? val * 0.63 + [97, 88, 74][j]
          : low
            ? val * 0.58
            : val * (1.13 - y * 0.004) + [6, 3, 8][j];
      }
      o[i + 3] = 255;
    }
  g.putImageData(out, 0, 0);
  return c.toDataURL();
}
