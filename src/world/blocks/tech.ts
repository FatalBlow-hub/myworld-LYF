/** 科技一族 — 芯片/电脑/无尽方块（2026-11-01 设定批次）
 *
 *  纯数据、无逻辑：被 blocks.data.ts 合并进 BLOCKS 表。
 *  注意：本文件不许 import blocks.data 的运行时值（会形成循环），只允许 import type。
 *  无尽之剑不在这里——它是武器，定义和战斗属性都在 blocks.swords.ts 跟其他剑一起。 */

import type { BlockDef } from './data';

// —— 芯片与电脑（403~404）——
export const CHIP = 403;      // 芯片：星星碎片×1 + 铁粒×2，做电脑的核心件
export const COMPUTER = 404;  // 电脑：占一格能放地上，对它按 M 开机玩「躲避 TNT」

// —— 无尽方块（405）——
export const ENDLESS_BLOCK = 405; // 生成时就长在石头层里（每 1000 块石头约 1 块，ORE.ENDLESS_CHANCE）：两个加一根木棍合成无尽之剑

// —— 无尽之镐（415）：3 无尽方块 + 2 木棍按金稿 T 字形合成，挖速 3.5 倍、耐久无限、不能卖 ——
export const ENDLESS_PICKAXE = 415;

// —— 冰淇淋机与冰淇淋（416/417，2026-12-18）：机器放 1 雪块 + 1 稻粒（游戏里的小麦）出 1 个冰淇淋 ——
export const ICE_CREAM_MACHINE = 416;
export const ICE_CREAM = 417;

const itemDef = (cn: string, tex: string): BlockDef => ({
  cn, tex: { top: tex, side: tex }, solid: false, seeThrough: true, hardness: 0, item: true,
});

export const TECH_BLOCKS: Record<number, BlockDef> = {
  [CHIP]: itemDef('芯片', 'chip'),
  // 电脑：顶面画键盘、侧面画显示器（屏幕是黑的，开机动画在 UI 层不在方块上）
  [COMPUTER]: { cn: '电脑', tex: { top: 'computer_top', side: 'computer_side' }, solid: true, seeThrough: false, hardness: 1 },
  // 无尽方块：彩虹纹路的实心方块，在石头层里天然生成，挖掉掉自己
  [ENDLESS_BLOCK]: { cn: '无尽方块', tex: { top: 'endless_block', side: 'endless_block' }, solid: true, seeThrough: false, hardness: 2 },
  // 无尽之镐：纯工具，只能放装备栏第 3 格生效，耐久无限、挖速 3.5 倍
  [ENDLESS_PICKAXE]: { cn: '无尽之镐', tex: { top: 'pickaxe_endless', side: 'pickaxe_endless' }, solid: false, seeThrough: true, hardness: 0, item: true },
  // 冰淇淋机：实心机器，放地上对着按 M 打开，两格原料换一格冰淇淋
  [ICE_CREAM_MACHINE]: { cn: '冰淇淋机', tex: { top: 'ice_cream_machine_top', side: 'ice_cream_machine_side' }, solid: true, seeThrough: false, hardness: 1.2 },
  [ICE_CREAM]: { cn: '冰淇淋', tex: { top: 'ice_cream', side: 'ice_cream' }, solid: false, seeThrough: true, hardness: 0, item: true },
};
