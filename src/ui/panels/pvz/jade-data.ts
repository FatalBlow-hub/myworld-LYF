/** 植物大战僵尸·翡翠之城数据表 — 专属植物/僵尸/助力卡/关卡/数值（2026-12-13 用户定稿）
 *
 *  独立新世界：只新增，不改原有世界、植物、僵尸、关卡和数值（那边的表在 data.ts）。
 *  这里只 import data.ts 的类型，不拿它的运行时值——data.ts 要展开下面这几张表，反过来引会循环，
 *  所以倍率都写成算好的结果，算式留在注释里。
 *  关卡表照旧写原版僵尸名（basic/cone/bucket/white/red/bike），刷出来时按 JADE_REMAP 换成翡翠之城的专属僵尸。 */

import type { PlantDef, PlantKind, ZDef, CardDef, LevelDef, ZKind } from './data';

export type JadePlantKind = 'jexc' | 'jshooter' | 'jnut' | 'jlett' | 'jbox' | 'jwhirl';
export type JadeZKind = 'jbasic' | 'jpotion' | 'jarmor' | 'jwhite' | 'jred' | 'jcart' | 'jship';
export type JadeCardKind = 'gems150' | 'emFreeze' | 'emShiny';
/** 六种翡翠植物的种类集合（卡池、变身西瓜这些要按「是不是翡翠植物」筛的地方用） */
export const JADE_KINDS: ReadonlySet<PlantKind> = new Set<PlantKind>(['jexc', 'jshooter', 'jnut', 'jlett', 'jbox', 'jwhirl']);

/** 翡翠之城的六种专属植物：都用翡翠之石买（cur: 'gems'），只在翡翠之城能带 */
export const JADE_PLANTS: Record<JadePlantKind, PlantDef> = {
  jexc:     { cn: '翡翠能源开挖器', cost: 50,  hp: 6,   cd: 5,  color: '#3ac88a', cur: 'gems' }, // 每 22 秒 +75 翡翠之石（2026-12-13 用户改：原来每秒 +3）；只能种在最左两列深绿地块
  jshooter: { cn: '翡翠射手',     cost: 400, hp: 6,   cd: 5,  color: '#2ab878', cur: 'gems' }, // 每 3 秒一颗翡翠子弹，命中冻 1 秒
  jnut:     { cn: '翡翠坚果',     cost: 175, hp: 240, cd: 12, color: '#4ad89a', cur: 'gems' }, // 血量 = 原版坚果 80 × 3
  jlett:    { cn: '玉冻生菜',     cost: 0,   hp: 3,   cd: 51, color: '#a8f0c8', cur: 'gems' }, // 种在地上等僵尸：谁先碰到谁被翡翠冰块冻 20 秒，生菜用完消失
  jbox:     { cn: '翡翠方框',     cost: 200, hp: 180, cd: 8,  color: '#1f9a6a', cur: 'gems' }, // 和南瓜方框一样套在植物外面；血量 = 南瓜方框 60 × 3
  jwhirl:   { cn: '旋风萝卜',     cost: 375, hp: 6,   cd: 5,  color: '#e8f0e0', cur: 'gems' }, // 每 5 秒放一个右旋旋风
};

/** 翡翠之城的专属僵尸（矿工僵尸保持不变，关卡表里照旧写 digger） */
export const JADE_ZOMBIES: Record<JadeZKind, ZDef> = {
  jbasic:  { cn: '淡绿普通僵尸',     hp: 20,   speed: 0.15,  eatDps: 2,   color: '#8ae07a' }, // 普通僵尸 10 × 2
  jpotion: { cn: '翡翠药水法师僵尸', hp: 28,   speed: 0.15,  eatDps: 2,   color: '#3aa86a' }, // 血量规则没给：按它顶替的路障僵尸算（28）；行为在 jade.ts
  jarmor:  { cn: '翡翠之甲僵尸',     hp: 120,  speed: 0.15,  eatDps: 2,   color: '#2a8a5a' }, // 普通僵尸 10 × 12
  jwhite:  { cn: '巨人僵尸',         hp: 150,  speed: 0.08,  eatDps: 999, color: '#d8d8e8' }, // 白眼巨人 75 × 2；砸植物不吃
  jred:    { cn: '绿眼巨人',         hp: 300,  speed: 0.08,  eatDps: 999, color: '#c83a3a' }, // 红眼巨人 150 × 2；眼睛是绿的
  jcart:   { cn: '矿车僵尸',         hp: 60,   speed: 0.075, eatDps: 999, color: '#5a6a7a' }, // 自行车僵尸改的：血量、车速（普通走路速度的一半）照旧，在自己铺的轨道上 ×2；碾植物
  jship:   { cn: '翡翠之船',         hp: 9999, speed: 0,     eatDps: 0,   color: '#2c5543' }, // 翡翠之城 BOSS（2026-12-13 用户改：原来是腐败机甲 3333 血）——行为同外星飞碟，逻辑和数值见 boss.ts 和下面的 JADE_SHIP_*
};

/** 关卡表里的原版僵尸 → 翡翠之城换成的专属僵尸（药水法师顶路障的位置、翡翠之甲顶铁桶、矿车顶自行车） */
export const JADE_REMAP: Partial<Record<ZKind, JadeZKind>> = {
  basic: 'jbasic', cone: 'jpotion', bucket: 'jarmor', white: 'jwhite', red: 'jred', bike: 'jcart', balloon: 'jbasic',
};

export const JADE_CARD_DEFS: Record<JadeCardKind, CardDef> = {
  gems150:  { cn: '翡翠小补',       desc: '立刻+150翡翠石', color: '#5ae8a0' },
  emFreeze: { cn: '翡翠冻',         desc: '全场冻5秒(车免疫)', color: '#3ac88a' },
  emShiny:  { cn: '今日翡翠闪耀日', desc: '屏幕内僵尸直接死亡', color: '#ffe97a' },
};
/** 助力卡池：第 1～4 关三张随机抽；第 5 关 BOSS 关没有「今日翡翠闪耀日」 */
export const JADE_CARDS: JadeCardKind[] = ['gems150', 'emFreeze', 'emShiny'];
export const JADE_CARDS_BOSS: JadeCardKind[] = ['gems150', 'emFreeze'];

/** 翡翠之城 5 关：前 4 关每通一关解锁一种植物，第 5 关 BOSS。
 *  波次是我排的（规则里没给）。firstDelay = 第一波推迟的秒数：这个世界的射手要 400 翡翠之石、开挖器要 22 秒才出第一笔，
 *  照通用的「开局 60 秒第一波」，第一波到的时候还买不起射手，所以前几关让玩家先把经济铺起来。
 *  配平的粗算（开挖器每 22 秒产 75，2026-12-13 用户改）：开局 50 翡翠之石只买得起 1 台，到手立刻再买，满铺 10 台要到 88 秒左右，
 *  第一个射手大约 110 秒、之后每 22 秒多 2 个；一只淡绿普通 20 血要一个射手打 60 秒、药水法师 28 血 84 秒
 *  （都赶得及在它走完 9 格之前），翡翠之甲 120 血要同一行 4 个射手或用坚果/生菜拖住 */
export const JADE_LEVELS: LevelDef[] = [
  { jade: true, firstDelay: 60, unlock: ['jnut'], waves: [{ basic: 1 }, { basic: 2 }] },                                                          // 1 教学关：只有淡绿普通僵尸 → 翡翠坚果
  { jade: true, firstDelay: 60, unlock: ['jlett'], waves: [{ basic: 2 }, { basic: 2, cone: 1 }, { cone: 2, basic: 2 }] },                          // 2 药水法师登场 → 玉冻生菜
  { jade: true, firstDelay: 60, unlock: ['jbox'], waves: [{ basic: 2, cone: 1 }, { bucket: 1, basic: 1 }, { bucket: 1, cone: 2, digger: 1 }] },    // 3 翡翠之甲、矿工登场 → 翡翠方框
  { jade: true, firstDelay: 75, unlock: ['jwhirl'], waves: [{ bucket: 1, cone: 1 }, { bike: 1, bucket: 1, basic: 2 }, { white: 1, cone: 2, digger: 1 }, { red: 1 }] }, // 4 巨人、矿车登场，绿眼巨人压轴 → 旋风萝卜
  { jade: true, unlock: [], waves: [{ basic: 1, cone: 1 }, { bucket: 1 }, { white: 1, digger: 1 }], boss: true },                                 // 5 BOSS：翡翠之船（9999 血，20 秒驶来，每 45 秒行动一次）
];

// —— 翡翠之城数值 ——
export const JADE_START = 50;         // 普通关开局自带多少翡翠之石
export const JADE_START_SUN = 25;     // 普通关也有阳光系统，但开局只有 25
export const JADE_BOSS_START = 900;    // 第 5 关 BOSS 关开局自带多少翡翠之石（2026-12-13 用户定）
export const JADE_BOSS_START_SUN = 50; // 第 5 关 BOSS 关开局阳光（2026-12-13 用户定；原来三场 BOSS 的 500 管不到它）
export const JADE_BOSS_COINS = 99;    // 打通翡翠之城（第 5 关 BOSS 第一次通关）给多少岛币（2026-12-13 用户定；别的 BOSS 关是 55/100/30）
export const JADE_BOSS_TEA = 5;       // 同上：另给几个茶叶（无尽方块照别的 BOSS 关一样给 1 个）
export const JADE_TILES = 2;          // 最左几列是深绿地块：翡翠能源开挖器只能种在这里（别的植物也能种，2026-12-19 用户改）
export const JADE_EXC_EVERY = 22;    // 翡翠能源开挖器几秒产一次（2026-12-13 用户改：原来每秒 +3）
export const JADE_EXC_VALUE = 75;    // 翡翠能源开挖器一次产多少翡翠之石（直接入账，不用点）
export const JADE_SHOOT_EVERY = 3;    // 翡翠射手几秒发一颗
export const JADE_FREEZE = 1;         // 翡翠子弹命中：冻几秒
export const JADE_LETT_FREEZE = 20;   // 玉冻生菜：碰到的僵尸冻几秒
export const JADE_CARD_GEMS = 150;    // 翡翠小补：加多少翡翠之石
export const JADE_CARD_FREEZE = 5;    // 翡翠冻：全场冻几秒
export const JADE_WHIRL_EVERY = 5;    // 旋风萝卜几秒放一个旋风
export const JADE_WHIRL_SPEED = 0.15; // 旋风每秒前进几格（= 普通僵尸走路速度）
export const JADE_WHIRL_PUSH = 1;     // 旋风命中：把僵尸往后推几格
export const JADE_WHIRL_DMG = 2;      // 旋风命中伤害（= 豌豆子弹 1 × 2）
export const JADE_POTION_EVERY = 3;   // 药水法师：扔出一瓶后隔几秒才能扔下一瓶
export const JADE_POTION_FREEZE = 1;  // 药水瓶落到的植物被冻几秒（这段时间不能攻击）
export const JADE_POTION_FLY = 1;     // 药水瓶在空中转着飞几秒
export const JADE_CART_MUL = 2;       // 矿车僵尸在自己铺的轨道上：速度 ×2

// —— 第 5 关 BOSS「翡翠之船」（2026-12-13 用户定：和未来 boss——外星飞碟——一样，不过它是一艘船；
//    用户原话「你不要告诉我很难，因为就是需要很难」）。其余照飞碟：停在草坪右边不吃不走、每秒最多吃 12.5 伤害（和飞碟共用 UFO_DMG_CAP）、只在后三排换行 ——
export const JADE_SHIP_ARRIVE = 20;    // 开局几秒驶来（机甲/僵王是 60 秒）
export const JADE_SHIP_ACT_EVERY = 45; // 每几秒行动一次：一行动 = 千巨向前 + 随机召唤一只僵尸
export const JADE_SHIP_GIANTS = 5;     // 「千巨向前」：一次召唤几个巨人（一排一个）
export const JADE_SHIP_ROW_EVERY = 5;  // 每几秒换一次行（飞碟也是 5 秒）
