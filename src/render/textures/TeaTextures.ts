/** 茶一族贴图 — 草地上的茶草 / 茶叶图标 / 干茶草方块（侧面分层、顶面一堆压紧的叶片）/ 一瓶茶（2026-12-13 用户设定） */

import { Painter, TILE } from './TextureUtils';
import { bottle } from './ShopTextures';

export const TEA_TILE_NAMES = [
  'tea_plant', 'tea_leaf', 'tea_hay_top', 'tea_hay_side', 'tea', 'tea_sprout', 'tea_sprout_mid',
];

// 鲜叶三种绿：受光面 / 叶身 / 叶背，外加嫩芽的鹅黄绿。只用在茶叶图标和茶瓶身上那片叶子——
// 这套浅绿和草方块顶面（#5fa832）、杂草是同一个颜色，长在地里的茶草不能用（见下面 PLANT）
const LEAF_LIGHT = '#7cc452';
const LEAF_MID = '#4e9e3c';
const LEAF_DARK = '#2f6e28';
const VEIN = '#a2dc72';
const BUD = '#dced8a';
const BUD_TIP = '#f1f7b0';
const STEM = '#6b8a2e';

// 长在地里的茶草另用一套：墨绿偏蓝的叶子 + 奶白的嫩芽。草方块顶面和杂草都是黄绿，原来用鲜叶那套浅绿，
// 远远看就是一棵杂草，玩家找不到（2026-12-13 用户反馈「跟草长得一模一样」）；色相和明暗都拉开才认得出来
const PLANT = { light: '#4cb890', mid: '#1f7d61', dark: '#0e5140', vein: '#b2f0d4', bud: '#f3eeb0', tip: '#fffce4', stem: '#2a6a52' };

// 干茶：晒干的茶叶是橄榄绿，比鲜叶灰、比草方块暗
const HAY = { light: '#a8b552', mid: '#849436', dark: '#66762a', seam: '#47551c', shine: '#c4cf70' };

/** 一片 4 格宽、3 格高的叶子，从 (sx, sy) 旁边长出来：dir = 1 长在它右边（叶尖朝右），-1 长在它左边。
 *  上面一行受光、中间一行叶身带尖、下面一行叶背。调用方保证 (sx, sy) 离格子边至少 4 格，叶子不会画到隔壁贴图上。 */
const leaf = (c: CanvasRenderingContext2D, x: number, y: number, sx: number, sy: number, dir: 1 | -1): void => {
  const px = (dx: number, dy: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x + (dir > 0 ? sx + dx : sx - dx - w + 1), y + sy + dy, w, h);
  };
  px(1, 0, 3, 1, LEAF_LIGHT);
  px(1, 1, 4, 1, LEAF_MID);
  px(1, 1, 1, 1, VEIN); // 叶脉：靠茎的一格提亮
  px(2, 2, 3, 1, LEAF_DARK);
};

/** 茶草上的一片大叶子：6 格宽、4 格高，从茎旁边长出来。茎占 sx 和 sx+1 两列；dir = 1 朝右长，-1 朝左长。
 *  上面一行受光、第二行叶身（靠茎的一格是叶脉）、下面两行叶背，底下那行收窄成叶尖。
 *  叶尖离茎 7 格，所以茎在正中间（sx = 7）时两边都不会画出格子 */
const bigLeaf = (c: CanvasRenderingContext2D, x: number, y: number, sx: number, sy: number, dir: 1 | -1): void => {
  const px = (dx: number, dy: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x + (dir > 0 ? sx + 2 + dx : sx - dx - w), y + sy + dy, w, h);
  };
  px(1, 0, 4, 1, PLANT.light);
  px(0, 1, 6, 1, PLANT.mid);
  px(0, 1, 1, 1, PLANT.vein);
  px(0, 2, 5, 1, PLANT.dark);
  px(1, 3, 3, 1, PLANT.dark);
};

export const TEA_PAINTERS: Record<string, Painter> = {
  // 茶草：一根直立的茶枝，左右交替生着四片大叶，顶上一颗奶白嫩芽。比杂草高（长满一格）、叶子宽、颜色深一大截，
  // 远远看是「草地上一棵深色、顶上发白的小树」，和矮矮一丛的黄绿杂草、红白两色的小花都分得开
  tea_plant: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = PLANT.stem;
    c.fillRect(x + 7, y + 3, 2, TILE - 3);
    c.fillStyle = PLANT.bud;
    c.fillRect(x + 6, y + 1, 4, 3);
    c.fillStyle = PLANT.tip;
    c.fillRect(x + 7, y, 2, 2);
    // [着生高度, 方向]：从茎上长出来，右一片左一片交替往下；最后一片到格子底（sy + 4 = 16）
    const sprout: [number, 1 | -1][] = [[5, 1], [7, -1], [10, 1], [12, -1]];
    for (const [sy, dir] of sprout) bigLeaf(c, x, y, 7, sy, dir);
  },

  // 茶苗：刚种下的小嫩芽——短茎 + 两片小叶 + 一点嫩尖
  tea_sprout: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = PLANT.stem;
    c.fillRect(x + 7, y + 9, 2, 7);
    c.fillStyle = PLANT.mid;
    c.fillRect(x + 4, y + 8, 3, 2);
    c.fillRect(x + 9, y + 8, 3, 2);
    c.fillStyle = PLANT.light;
    c.fillRect(x + 4, y + 8, 2, 1);
    c.fillRect(x + 10, y + 8, 2, 1);
    c.fillStyle = PLANT.bud;
    c.fillRect(x + 6, y + 6, 4, 3);
    c.fillStyle = PLANT.tip;
    c.fillRect(x + 7, y + 5, 2, 2);
  },

  // 茶中苗：茎长高了一截，长出四片小叶，顶上还没结嫩芽
  tea_sprout_mid: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = PLANT.stem;
    c.fillRect(x + 7, y + 5, 2, 11);
    const leaves: [number, 1 | -1][] = [[7, 1], [10, -1], [12, 1], [14, -1]];
    for (const [sy, dir] of leaves) {
      const lx = dir > 0 ? x + 9 : x + 1;
      c.fillStyle = PLANT.mid;
      c.fillRect(lx, y + sy, 6, 2);
      c.fillStyle = PLANT.light;
      c.fillRect(dir > 0 ? lx + 1 : lx, y + sy, 4, 1);
      c.fillStyle = PLANT.dark;
      c.fillRect(dir > 0 ? lx + 4 : lx, y + sy + 1, 2, 1);
    }
    c.fillStyle = PLANT.bud;
    c.fillRect(x + 7, y + 3, 2, 3);
  },

  // 茶叶（物品）：一根从左下斜到右上的茶枝，茎上侧三片叶、下侧三片叶，顶上带嫩芽（照用户给的参考图，不要篓子）
  tea_leaf: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    const px = (dx: number, dy: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(x + dx, y + dy, w, h);
    };
    for (let i = 0; i < 11; i++) px(3 + i, 13 - i, 1, 1, STEM); // 茎
    px(13, 2, 2, 2, BUD);
    px(13, 1, 2, 1, BUD_TIP);
    for (const [sx, sy] of [[5, 10], [8, 7], [11, 4]]) leaf(c, x, y, sx, sy, -1); // 茎上侧，叶尖朝左
    for (const [sx, sy] of [[4, 12], [7, 9], [10, 6]]) leaf(c, x, y, sx, sy, 1);  // 茎下侧，叶尖朝右
  },

  // 干茶草方块顶面：压紧的一堆茶叶——小叶子一排压一排，奇偶排错开半片
  tea_hay_top: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.save();
    c.beginPath();
    c.rect(x, y, TILE, TILE);
    c.clip(); // 探出格子边的叶片裁掉，不许画到隔壁贴图上
    c.fillStyle = HAY.seam;
    c.fillRect(x, y, TILE, TILE);
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) {
        const lx = col * 3 + (row % 2) * 2 - 1;
        const ly = row * 3 - 1;
        c.fillStyle = HAY.light; c.fillRect(x + lx, y + ly, 3, 1);
        c.fillStyle = HAY.mid;   c.fillRect(x + lx, y + ly + 1, 4, 1);
        c.fillStyle = HAY.dark;  c.fillRect(x + lx + 1, y + ly + 2, 3, 1);
      }
    }
    c.restore();
  },

  // 干茶草方块侧面：四层压实的茶叶，每层 3 格厚 + 1 格深的层缝；层里按 4 格一个节拍排叶片（受光沿 → 叶尖高光 → 叶身 → 阴影）
  tea_hay_side: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    const offset = [0, 1, 3, 2]; // 每层的叶片错开，上下不对缝
    for (let b = 0; b < 4; b++) {
      const ty = b * 4;
      for (let i = 0; i < TILE; i++) {
        const k = (i + offset[b]) % 4;
        c.fillStyle = k === 0 ? HAY.light : HAY.mid;
        c.fillRect(x + i, y + ty, 1, 1);
        c.fillStyle = k === 1 ? HAY.shine : HAY.mid;
        c.fillRect(x + i, y + ty + 1, 1, 1);
        c.fillStyle = k >= 2 ? HAY.dark : HAY.mid;
        c.fillRect(x + i, y + ty + 2, 1, 1);
      }
      c.fillStyle = HAY.seam;
      c.fillRect(x, y + ty + 3, TILE, 1);
    }
  },

  // 茶：一瓶黄绿的茶汤，瓶身上贴一片茶叶（瓶身画法和果汁、花茶同一套）
  tea: (c, x, y) => {
    bottle('#8fae2e')(c, x, y);
    c.fillStyle = LEAF_DARK;
    c.fillRect(x + 7, y + 9, 2, 1);
    c.fillRect(x + 6, y + 10, 4, 1);
    c.fillRect(x + 7, y + 11, 2, 1);
    c.fillStyle = LEAF_LIGHT;
    c.fillRect(x + 7, y + 10, 1, 1);
  },
};
