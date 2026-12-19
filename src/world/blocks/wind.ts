/** 风怪一族的小物件（ID 421~424）— 2026-12-19 用户设定：沙球 / 雪球，和它们各自专属的 DIY 手册
 *
 *  纯数据、无逻辑：被 blocks.data.ts 合并进 BLOCKS 表（和盔甲一样，本文件不许 import blocks.data 的运行时值，只允许 import type）。
 *  其余各归各家：配方在 recipes/windRecipes.ts，图标在 render/textures/WindTextures.ts，
 *  扔球和砸人在 entities/projectiles/Balls.ts，扔球的怪在 entities/mobs/wind.ts。
 *  两本专属手册只从风怪身上掉（不进创造面板）：捡到直接学会对应球的做法，不会进背包（core/actions/Pickup.ts） */

import type { BlockDef } from './data';

export const SAND_BALL = 421;        // 沙球：沙子×3，能扔
export const SNOW_BALL = 422;        // 雪球：雪块×3，能扔
export const SAND_BALL_MANUAL = 423; // 沙球 DIY 手册：沙风怪掉，捡到直接学会做沙球
export const SNOW_BALL_MANUAL = 424; // 雪球 DIY 手册：风雪怪掉，捡到直接学会做雪球

/** 能拿在手里的两种球（进创造面板用） */
export const WIND_ITEM_IDS = [SAND_BALL, SNOW_BALL];

/** 球 → 它专属的那本手册 */
export const BALL_MANUAL: Record<number, number> = { [SAND_BALL]: SAND_BALL_MANUAL, [SNOW_BALL]: SNOW_BALL_MANUAL };
/** 专属手册 → 它教的那种球 */
export const MANUAL_BALL: Record<number, number> = { [SAND_BALL_MANUAL]: SAND_BALL, [SNOW_BALL_MANUAL]: SNOW_BALL };

/** 是不是能扔的球（沙球 / 雪球） */
export const isWindBall = (id: number): boolean => id in BALL_MANUAL;
/** 是不是风怪掉的专属手册（捡到直接学，不进背包） */
export const isWindManual = (id: number): boolean => id in MANUAL_BALL;

const itemDef = (cn: string, tex: string): BlockDef => ({
  cn, tex: { top: tex, side: tex }, solid: false, seeThrough: true, hardness: 0, item: true,
});

export const WIND_BLOCKS: Record<number, BlockDef> = {
  [SAND_BALL]: itemDef('沙球', 'ball_sand'),
  [SNOW_BALL]: itemDef('雪球', 'ball_snow'),
  [SAND_BALL_MANUAL]: itemDef('沙球DIY手册', 'manual_ball_sand'),
  [SNOW_BALL_MANUAL]: itemDef('雪球DIY手册', 'manual_ball_snow'),
};
