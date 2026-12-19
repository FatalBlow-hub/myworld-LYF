/** 盔甲一族（ID 418~420）— 2026-12-19 用户设定：铁盔甲 / 金盔甲 / 无尽盔甲，穿在装备栏里，怪物打玩家时先打在盔甲上
 *
 *  纯数据、无逻辑：被 blocks.data.ts 合并进 BLOCKS 表（和科技/茶一族一样，本文件不许 import blocks.data 的运行时值，只允许 import type）。
 *  其余各归各家：穿脱在 ui/panels/Panel.ts 的装备栏，挨打结算在 core/systems/Armor.ts，
 *  配方在 recipes/armorRecipes.ts（手册下标不能插队），图标在 render/textures/ArmorTextures.ts。 */

import { ARMOR, HEALTH } from '../../config';
import type { BlockDef } from './data';

export const IRON_ARMOR = 418;    // 铁盔甲：铁粒×10，血量 = 玩家满血的 10 倍
export const GOLD_ARMOR = 419;    // 金盔甲：金粒×10，血量 = 玩家满血的 20 倍
export const ENDLESS_ARMOR = 420; // 无尽盔甲：无尽方块×1，血量无限（打不碎）

export const ARMOR_IDS = [IRON_ARMOR, GOLD_ARMOR, ENDLESS_ARMOR];

/** 盔甲 ID → 满血时的血量。记在物品的 durability 上（格子上显示的数字就是还剩多少血），挨一下扣一点，扣到 0 盔甲碎；
 *  Infinity = 打不碎（JSON 存不住 Infinity，读档时 Save 按这张表补回） */
export const ARMOR_HP: Record<number, number> = {
  [IRON_ARMOR]: HEALTH.MAX_HP * ARMOR.IRON_MULT,
  [GOLD_ARMOR]: HEALTH.MAX_HP * ARMOR.GOLD_MULT,
  [ENDLESS_ARMOR]: Infinity,
};

/** 是不是三件盔甲之一（装备栏的盔甲格只收它们） */
export const isArmor = (id: number): boolean => id in ARMOR_HP;

/** 这件盔甲是不是挨过打（血量不满）。挨过打的盔甲不许拆回材料（Inventory.craft / Panel 那边拦）：
 *  不然快碎的时候拆掉重做，10 个铁粒就等于一副永远用不完的盔甲。没带耐久的按满血算，无尽盔甲永远是满血 */
export const isWornArmor = (s: { id: number; durability?: number } | null | undefined): boolean =>
  !!s && s.id in ARMOR_HP && (s.durability ?? ARMOR_HP[s.id]) !== ARMOR_HP[s.id];

const itemDef = (cn: string, tex: string): BlockDef => ({
  cn, tex: { top: tex, side: tex }, solid: false, seeThrough: true, hardness: 0, item: true,
});

export const ARMOR_BLOCKS: Record<number, BlockDef> = {
  [IRON_ARMOR]: itemDef('铁盔甲', 'armor_iron'),
  [GOLD_ARMOR]: itemDef('金盔甲', 'armor_gold'),
  [ENDLESS_ARMOR]: itemDef('无尽盔甲', 'armor_endless'),
};
