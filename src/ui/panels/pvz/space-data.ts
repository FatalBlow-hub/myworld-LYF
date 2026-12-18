/** 植物大战僵尸·外星来客太空植物数据表 — 13 种太空版植物 + 太空西瓜黑洞（2026-12-13 用户报障后重做）
 *
 *  原来外星来客的植物只是「原版植物换一层皮」：只有在外星关卡里才叫太空豌豆、才有太空效果，
 *  带到别的世界就变回豌豆发射器（用户：「未来世界的植物在别的世界带不了」「宇宙西瓜怎么是变身西瓜」）。
 *  现在每种太空版各是一张独立的卡：解锁后全世界都能带，名字和太空效果走到哪都跟着。
 *  数值（造价/血量/冷却）照原版植物抄——原版改了这里要跟着改，每行末尾写了照的是谁。
 *  和 jade-data.ts 一样只 import data.ts 的类型，不拿它的运行时值（data.ts 要展开这张表，反过来引会循环）。 */

import type { PlantDef, PlantKind } from './data';

export type SpaceKind =
  | 'alpea' | 'alsun' | 'alpotato' | 'albud' | 'alnut' | 'alcatapult' | 'aldandelion'
  | 'almossbox' | 'alspike' | 'alspecialpea' | 'almosspea' | 'alsoulbox' | 'almelon';

/** 太空版 → 原版植物：种到地上按原版植物结算（种类、血量、大招都走原版那套），再挂一个太空标记（Plant.space） */
export const SPACE_BASE: Partial<Record<PlantKind, PlantKind>> = {
  alpea: 'pea', alsun: 'sunflower', alpotato: 'potato', albud: 'sunbud', alnut: 'nut', alcatapult: 'catapult',
  aldandelion: 'dandelion', almossbox: 'mossbox', alspike: 'spike', alspecialpea: 'specialpea',
  almosspea: 'mosspea', alsoulbox: 'soulbox', almelon: 'melon',
};

export const SPACE_KINDS = Object.keys(SPACE_BASE) as SpaceKind[];

/** 13 种太空版植物的卡面。太空效果（都在 plants.ts / combat.ts 里看 p.space 或子弹的 space）：
 *  太空豌豆 40% 双发、太空向月葵 40% 多产、太空坚果死了会炸、超时空投手 25% 太空弹、
 *  太空蒲公英全是太空弹、太空地刺带毒、超时空特种豌豆的特种弹带太空效果、太空西瓜变黑洞；
 *  太空TNT / 月光小花 / 太空方框 / 太空藓 / 超时空方框只有名字和长相不一样 */
export const SPACE_PLANTS: Record<SpaceKind, PlantDef> = {
  alpea:        { cn: '太空豌豆',       cost: 100, hp: 6,  cd: 5,  color: '#4aa8e8' }, // 同豌豆发射器
  alsun:        { cn: '太空向月葵',     cost: 50,  hp: 6,  cd: 5,  color: '#8ab8ff' }, // 同像素向日葵
  alpotato:     { cn: '太空TNT',        cost: 25,  hp: 3,  cd: 30, color: '#6a6af8' }, // 同土豆TNT
  albud:        { cn: '月光小花',       cost: 25,  hp: 3,  cd: 10, color: '#b8c8ff' }, // 同阳光小花
  alnut:        { cn: '太空坚果',       cost: 50,  hp: 80, cd: 12, color: '#8a7ae8' }, // 同木质坚果
  alcatapult:   { cn: '超时空投手',     cost: 100, hp: 6,  cd: 5,  color: '#5ac8ff' }, // 同枫叶投手
  aldandelion:  { cn: '太空蒲公英',     cost: 125, hp: 6,  cd: 5,  color: '#d8e8ff' }, // 同蒲公英炸弹
  almossbox:    { cn: '太空方框',       cost: 75,  hp: 60, cd: 8,  color: '#7a6ae8' }, // 同苔藓方框
  alspike:      { cn: '太空地刺',       cost: 100, hp: 999, cd: 5, color: '#5a4ae8' }, // 同柳条刺刺
  alspecialpea: { cn: '超时空特种豌豆', cost: 175, hp: 6,  cd: 5,  color: '#2a6ae8' }, // 同特种豌豆
  almosspea:    { cn: '太空藓',         cost: 75,  hp: 6,  cd: 5,  color: '#4a5ac8' }, // 同葫芦藓
  alsoulbox:    { cn: '超时空方框',     cost: 125, hp: 60, cd: 8,  color: '#6a8aff' }, // 同蓝魂方框
  almelon:      { cn: '太空西瓜',       cost: 95,  hp: 6,  cd: 8,  color: '#1a1a4a' }, // 同变身西瓜
};

/** 太空皮：原版植物 → 太空版的名字/颜色。草坪上的太空版植物按原版种类结算（见 SPACE_BASE），
 *  画光环（sprites.ts）和播报里报名字（data.ts 的 plantCn）要查这张表 */
export const SPACE_SKIN: Partial<Record<PlantKind, { cn: string; color: string }>> = {};
for (const k of SPACE_KINDS) {
  const s = SPACE_PLANTS[k];
  SPACE_SKIN[SPACE_BASE[k]!] = { cn: s.cn, color: s.color };
}

/** 太空西瓜黑洞：种下去原地变成一个黑洞，转这么久；每这么久吸一口，周围 SPACE_HOLE_ROWS 行、
 *  前后各 SPACE_HOLE_RANGE 格内的僵尸各扣 SPACE_HOLE_DMG 血（2026-11-06 外星来客上线时的设定，
 *  当时只写进了变更历史、代码里一直没做，西瓜一直是「变身西瓜」） */
export const SPACE_HOLE_T = 6.5;
export const SPACE_HOLE_EVERY = 0.5;
export const SPACE_HOLE_DMG = 1;
export const SPACE_HOLE_ROWS = 1;      // 上下各几行（1 = 一共 3 行）
export const SPACE_HOLE_RANGE = 1.5;   // 离黑洞左右几格以内（格）
