/** 黑色售卖机一族贴图 — 黑色售卖机机器 + 黑色木镐
 *  机器沿用大厅铁壳售货机造型换黑漆；镐是物品图标，透明底小图案。 */

import { Painter, fill, shade, speckle } from './TextureUtils';

export const BLACKMARKET_TILE_NAMES = [
  'vend_black_top', 'vend_black_side', 'vend_black_front',
  'pick_black',
];

/** 机器铁壳：和另外四台同一个画法，换成近黑的外壳 */
const vendBlackBody = (shell: string): Painter => (c, x, y) => {
  fill(c, x, y, shell);
  speckle(c, x, y, [shade(shell, 10), shade(shell, -14)], 35);
  c.fillStyle = '#0d0d12';
  c.fillRect(x, y + 14, 16, 2); // 底座
};

export const BLACKMARKET_PAINTERS: Record<string, Painter> = {
  vend_black_top: vendBlackBody('#26262e'),
  vend_black_side: vendBlackBody('#1f1f27'),
  // 正面：一扇亮着神秘金光的取货窗（今天进的是什么货，开面板才知道）
  vend_black_front: (c, x, y) => {
    BLACKMARKET_PAINTERS.vend_black_side(c, x, y);
    c.fillStyle = '#101018'; c.fillRect(x + 3, y + 3, 10, 8);   // 取货窗
    c.fillStyle = '#f8e8a0'; c.fillRect(x + 7, y + 5, 2, 4);    // 窗里的问号竖笔
    c.fillRect(x + 6, y + 4, 2, 2);                              // 问号的小弯钩
    c.fillStyle = '#d8b830'; c.fillRect(x + 7, y + 10, 2, 1);    // 问号下面的点
    c.fillStyle = '#e8e8f0'; c.fillRect(x + 3, y + 12, 10, 1);   // 取货口
  },
  // 黑色木镐：深色木柄 + 乌黑镐头，比普通镐子哑光
  pick_black: (c, x, y) => {
    c.fillStyle = '#5a4028'; c.fillRect(x + 7, y + 6, 2, 8);    // 木柄
    c.fillStyle = '#7a5836'; c.fillRect(x + 7, y + 6, 1, 8);    // 柄上高光
    c.fillStyle = '#1c1c22';                                      // 镐头：一条拱起来的黑横梁
    c.fillRect(x + 3, y + 3, 10, 2);
    c.fillRect(x + 2, y + 4, 3, 3);
    c.fillRect(x + 11, y + 4, 3, 3);
    c.fillStyle = '#3c3c48';                                      // 镐头高光
    c.fillRect(x + 4, y + 3, 6, 1);
    c.fillRect(x + 3, y + 5, 1, 1);
    c.fillRect(x + 12, y + 5, 1, 1);
  },
};

