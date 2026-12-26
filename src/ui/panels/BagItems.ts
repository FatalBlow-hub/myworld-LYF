/** 背包物品分类、详情和原位操作。整理只移动整摞引用，保留液体、耐久和电脑编号。 */
import { ARMOR, BLACK_PICK, EAT_HP, ENDLESS_PICK, GOLDEN, HEALTH, POTION, SEASON_FOOD, SKATES } from '../../config';
import { type Inventory, type Slots } from '../../player/Inventory';
import {
  ALL_SWORD_IDS,
  ARMOR_HP,
  BLACK_PICKAXE,
  BLOCKS,
  ENDLESS_PICKAXE,
  FISH_ROD_USES,
  GLASS_CONE,
  GOLD_PICKAXE,
  PLANKS,
  MUSHROOM_RED,
  POTION_IDS,
  POTION_BREATH,
  POTION_DEADLY,
  POTION_ICE,
  POTION_PHANTOM,
  POUCH_CALAMUS,
  ROLLER_SKATES,
  SWORD_OF,
  WAISTBAG_CAPACITY,
  WAISTBAG_SLOT,
  WOOD,
  isArmor,
  isHeadwear,
  isWaistbag,
  type Stack,
} from '../../world/blocks/Block';

export type BagActions = {
  active: () => number;
  coins: () => number;
  eat: (slots: Slots, i: number) => void;
  book: () => void;
};
export type Place = { slots: Slots; i: number };
export type Equipment = { at: number; fits: (id: number) => boolean; title: string };
export const groups = ['全部', '装备', '方块', '材料', '食物', '道具'];
export const isWeapon = (id: number) =>
  ALL_SWORD_IDS.includes(id) || [GOLD_PICKAXE, BLACK_PICKAXE, ENDLESS_PICKAXE, GLASS_CONE].includes(id);

export function category(id: number) {
  if (isWeapon(id) || isArmor(id) || isHeadwear(id) || isWaistbag(id) || id === ROLLER_SKATES) return 1;
  if (EAT_HP[id]) return 4;
  const b = BLOCKS[id];
  if (
    POTION_IDS.includes(id) ||
    id in FISH_ROD_USES ||
    /桶|瓶|打火石|手册|绳|盲盒|坦克|球|网|陷阱|绷带|步枪|手枪|炸弹/.test(b.cn)
  )
    return 5;
  if (b.item || b.shape === 'cross') return 3;
  return 2;
}

export function describe(s: Stack, gear?: Equipment) {
  const { id, count } = s;
  const b = BLOCKS[id],
    food = EAT_HP[id],
    sword = SWORD_OF[id];
  let kind = groups[category(id)];
  let stats: (string | number)[][] = [
    ['持有数量', count],
    ['用途', b.item ? '制作与使用' : '放置'],
  ];
  const durability = (n: number) => ['剩余耐久', Number.isFinite(n) ? n : '无限'];
  const boost = (x: number) => (x > 0 ? '+' + x : String(x));
  if (id === POUCH_CALAMUS) {
    kind = '装备 · 头盔格';
    stats = [
      ['致命伤时', `恢复 ${SEASON_FOOD.POUCH_HEAL / HEALTH.HP_PER_HEART} 颗心`],
      ['消耗', '每次救命 1 个'],
    ];
  } else if (gear) {
    kind += ' · ' + gear.title.split('（')[0] + '格';
    if (sword) stats = [['攻击力', '× ' + sword.mult], durability(s.durability ?? sword.uses)];
    else if (isArmor(id))
      stats = [
        ['护甲生命值', Number.isFinite(ARMOR_HP[id]) ? (s.durability ?? ARMOR_HP[id]) : '无限'],
        ['防护', '怪物攻击'],
      ];
    else if (isWaistbag(id))
      stats = [
        ['储物容量', WAISTBAG_CAPACITY[id] + ' 格'],
        ['用途', '额外收纳'],
      ];
    else if (id === ROLLER_SKATES) stats = [durability(s.durability ?? SKATES.MAX_FALLS), ['用途', '滑行']];
    else if ([GOLD_PICKAXE, BLACK_PICKAXE, ENDLESS_PICKAXE].includes(id)) {
      const speed =
        id === GOLD_PICKAXE ? GOLDEN.PICKAXE_SPEED : id === BLACK_PICKAXE ? BLACK_PICK.SPEED : ENDLESS_PICK.SPEED;
      kind = '工具 · 武器格';
      stats = [
        ['挖掘速度', '× ' + speed],
        durability(s.durability ?? (id === BLACK_PICKAXE ? BLACK_PICK.USES : Infinity)),
      ];
    } else stats[1] = ['用途', '穿戴'];
  } else if (food) {
    stats = [
      ['生命值', boost(food.hp)],
      ['饱食度', boost(food.hunger)],
    ];
    if (food.hp < 0 || id === MUSHROOM_RED) kind += ' · 食用有风险';
  } else if (id in FISH_ROD_USES) stats = [['用途', '钓鱼'], durability(s.durability ?? FISH_ROD_USES[id])];
  else if (id === WOOD || id === PLANKS) stats[1] = ['用途', id === WOOD ? '制作木板' : '木作合成'];
  else if (category(id) === 3) stats[1] = ['用途', '制作材料'];
  else if (POTION_IDS.includes(id)) {
    const safe = id === POTION_BREATH;
    const effect = safe
      ? '水下呼吸'
      : id === POTION_ICE
        ? '冻结并扣血'
        : id === POTION_PHANTOM
          ? '眩晕并扣血'
          : '持续扣血';
    const seconds = safe
      ? POTION.BREATH
      : id === POTION_ICE
        ? GOLDEN.FREEZE_SECONDS
        : id === POTION_PHANTOM
          ? POTION.HALLUCINATE
          : id === POTION_DEADLY
            ? POTION.DEADLY.dur
            : POTION.POISON.dur;
    kind = safe ? '药水' : '药水 · 饮用有风险';
    stats = [
      ['饮用效果', effect],
      ['持续时间', seconds + ' 秒'],
    ];
  }
  return { kind, stats };
}

export function sortBag(inv: Inventory, byCount: boolean) {
  inv.storage.sort((a, b) => {
    if (!a || !b) return Number(!a) - Number(!b);
    return (byCount ? b.count - a.count : category(a.id) - category(b.id)) || a.id - b.id;
  });
}

export function exchange(from: Place, slots: Slots, i: number) {
  const swap = slots[i];
  slots[i] = from.slots[from.i];
  from.slots[from.i] = swap;
}

/** 装备栏在面板上从上往下怎么排：at = inv.armor 的存档下标，fits = 这格只收什么，title = 鼠标放上去的说明。
 *  2026-12-19 加了盔甲格：盔甲显示在从头盔往下第 2 格，剑和镐照旧第 3 格，腰包挪到第 4 格（靴子第 5 格）。
 *  存档下标没动（盔甲记在数组最后），老存档直接能用；想换摆法只改这张表。
 *  头盔格原来什么都收（等于多一格储物），同一天改成只收狼之利爪 / 菖蒲护盾 / 菖蒲香囊（用户定） */
export const ARMOR_SLOTS: Equipment[] = [
  { at: 0, fits: isHeadwear, title: '头盔（只能戴狼之利爪 / 菖蒲护盾 / 菖蒲香囊）' },
  {
    at: ARMOR.SLOT,
    fits: isArmor,
    title: '盔甲（怪物打你先扣盔甲的血；数字是还剩多少血，扣到 0 就碎；无尽盔甲打不碎）',
  },
  { at: 2, fits: isWeapon, title: '武器（剑/镐放这格才生效，拿手上不管用）' },
  { at: WAISTBAG_SLOT, fits: isWaistbag, title: '腰包（穿上后增加储物格）' },
  { at: 3, fits: (id: number) => id === ROLLER_SKATES, title: '靴子（只能放轮滑鞋）' },
];
