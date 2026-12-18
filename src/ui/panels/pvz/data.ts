/** 植物大战僵尸·数据表 — 全部植物/僵尸/关卡/助力卡数值（2026-11-04 用户定稿）
 *
 *  纯数据无逻辑：engine.ts 读表跑模拟，draw.ts 读表画图。
 *  数值口径：豌豆伤害=1；植物血按"僵尸每秒啃 2 点"折算；僵尸血=豌豆命中次数。
 *  全局：只有白天；天上掉阳光 32 秒一个、要点才收；产阳光植物把阳光刷在旁边的格子。 */

import { JADE_PLANTS, JADE_ZOMBIES, JADE_CARD_DEFS, JADE_LEVELS, JADE_BOSS_COINS, type JadePlantKind, type JadeZKind, type JadeCardKind } from './jade-data';
import { SPACE_PLANTS, SPACE_SKIN, type SpaceKind } from './space-data';

// —— 植物 ——
export type PlantKind =
  | 'sunflower' | 'sunbud' | 'pea' | 'snow' | 'venom' | 'nut' | 'potato' | 'catapult'
  | 'umbrella' | 'spike' | 'chomper' | 'hypno' | 'melon' | 'pumpkin' | 'gloom' | 'bamboo'
  | 'arrow' | 'iceshroom' | 'dandelion'
  | 'mosspea' | 'mossbox' | 'venombud' | 'toxin' | 'specialpea' | 'soulweed' | 'soulbox' | 'copycarrot'
  | 'sunbloom'
  | 'sunear' | 'venomspike' | 'icespike'
  // 狂野世界
  | 'wsun' | 'wpea' | 'wnut' | 'wdbl' | 'wboom' | 'wheal' | 'wapple' | 'wjuice' | 'wthrow'
  | 'wtorch' | 'wpear' | 'wshroom' | 'wspike' | 'wevo'
  // 通用解锁植物（选关界面领取后全世界可用）
  | 'icetorch' | 'futuretorch' | 'swordtorch' | 'watertorch' | 'peachsword' | 'bananacannon'
  // 伦敦世界
  | 'lsun' | 'lpea' | 'tnut' | 'cactus' | 'sponge' | 'epopper' | 'espike' | 'hydropea'
  // 西安世界
  | 'icelett' | 'goldlett' | 'shine' | 'xnut'
  | JadePlantKind // 翡翠之城（表在 jade-data.ts）
  // 外星来客的太空版植物：原版植物各有一个太空版，是独立的卡，全世界都能带（表在 space-data.ts，2026-12-13）
  | SpaceKind;

/** 只能种在毒液地块上的植物 */
export const VENOM_PLANTS: PlantKind[] = ['mosspea', 'mossbox', 'venombud', 'toxin'];

export interface PlantDef {
  cn: string;      // 名字
  cost: number;    // 阳光价
  hp: number;      // 被啃的血量
  cd: number;      // 卡片冷却秒（0=无冷却）
  color: string;   // 小图标底色
  cur?: 'gems';    // 用什么买：不写=阳光；gems=翡翠之石（翡翠之城专属货币，2026-12-13）
}

export const PLANTS: Record<PlantKind, PlantDef> = {
  sunflower: { cn: '像素向日葵', cost: 50, hp: 6, cd: 5, color: '#f0c53a' },
  sunbud:    { cn: '阳光小花',   cost: 25, hp: 3, cd: 10, color: '#f8e88a' },
  pea:       { cn: '豌豆发射器', cost: 100, hp: 6, cd: 5, color: '#4aa832' },
  snow:      { cn: '寒冰发射器', cost: 125, hp: 6, cd: 5, color: '#7ac8e8' },
  venom:     { cn: '毒液发射器', cost: 125, hp: 6, cd: 5, color: '#2a7a2a' },
  nut:       { cn: '木质坚果',   cost: 50, hp: 80, cd: 12, color: '#8a5a2a' },
  potato:    { cn: '土豆TNT',    cost: 25, hp: 3, cd: 30, color: '#c8a04a' },
  catapult:  { cn: '枫叶投手',   cost: 100, hp: 6, cd: 5, color: '#e8823a' },
  umbrella:  { cn: '香菇保护伞', cost: 100, hp: 8, cd: 8, color: '#b08a55' },
  spike:     { cn: '柳条刺刺',   cost: 100, hp: 999, cd: 5, color: '#7a5a3a' }, // 地刺不被啃（巨人/冰车会砸/碾）
  chomper:   { cn: '柳条大嘴花', cost: 150, hp: 6, cd: 8, color: '#8a3a8a' },
  hypno:     { cn: '粉伞伞',     cost: 125, hp: 6, cd: 8, color: '#e87ab8' },
  melon:     { cn: '变身西瓜',   cost: 95, hp: 6, cd: 8, color: '#3aa84a' },
  pumpkin:   { cn: '南瓜方框',   cost: 125, hp: 60, cd: 8, color: '#e88a2a' },
  gloom:     { cn: '氢能灯',     cost: 150, hp: 6, cd: 8, color: '#4a4ac8' },
  bamboo:    { cn: '竹子坚盾',   cost: 100, hp: 160, cd: 12, color: '#c8b04a' },
  arrow:     { cn: '箭羽草',     cost: 125, hp: 6, cd: 5, color: '#3a8a6a' },
  iceshroom: { cn: '冰霜菇',     cost: 75, hp: 6, cd: 30, color: '#b8e8f8' },
  dandelion: { cn: '蒲公英炸弹', cost: 125, hp: 6, cd: 5, color: '#f8f8d8' },
  // —— 二期毒液/蓝魂系（2026-11-05 定稿）——
  mosspea:    { cn: '葫芦藓',     cost: 75, hp: 6, cd: 5, color: '#4a7a3a' },
  mossbox:    { cn: '苔藓方框',   cost: 75, hp: 60, cd: 8, color: '#6a8a4a' },
  venombud:   { cn: '毒液花',     cost: 50, hp: 6, cd: 5, color: '#5a3a8a' },
  toxin:      { cn: '毒素菇',     cost: 100, hp: 6, cd: 8, color: '#7a4a9a' },
  specialpea: { cn: '特种豌豆',   cost: 175, hp: 6, cd: 5, color: '#2a5a3a' },
  soulweed:   { cn: '蓝魂草',     cost: 75, hp: 6, cd: 8, color: '#4a6ac8' },
  soulbox:    { cn: '蓝魂方框',   cost: 125, hp: 60, cd: 8, color: '#5a7ad8' },
  copycarrot: { cn: '复制胡萝卜', cost: 65, hp: 80, cd: 8, color: '#e8782a' },
  sunbloom:   { cn: '阳光蓓蕾',   cost: 50, hp: 6, cd: 55, color: '#ffd76a' },
  sunear:     { cn: '光穗草',     cost: 75, hp: 6, cd: 8, color: '#e8c85a' },
  venomspike: { cn: '毒液地刺',   cost: 125, hp: 999, cd: 5, color: '#6a3a8a' },
  icespike:   { cn: '冰地刺',     cost: 125, hp: 999, cd: 5, color: '#6aa8d8' },
  // —— 狂野世界 ——
  wsun:     { cn: '向野葵',     cost: 75,  hp: 6, cd: 5,  color: '#e8a03a' },
  wpea:     { cn: '扬刀豌豆',   cost: 100, hp: 6, cd: 5,  color: '#3a982a' },
  wnut:     { cn: '青龙坚果',   cost: 50,  hp: 80, cd: 12, color: '#4a9a5a' },
  wdbl:     { cn: '多发豌豆',   cost: 125, hp: 6, cd: 5,  color: '#5ab83a' },
  wboom:    { cn: '爆炸坚果',   cost: 150, hp: 80, cd: 12, color: '#b83a2a' },
  wheal:    { cn: '治疗桃子',   cost: 150, hp: 6, cd: 8,  color: '#f8a8b8' },
  wapple:   { cn: '苹果守卫',   cost: 115, hp: 8, cd: 8,  color: '#d83a2a' },
  wjuice:   { cn: '橙子汁喷手', cost: 125, hp: 6, cd: 8,  color: '#f8882a' },
  wthrow:   { cn: '柿子投手',   cost: 150, hp: 6, cd: 5,  color: '#e8682a' },
  wtorch:   { cn: '火炬树桩',   cost: 100, hp: 8, cd: 8,  color: '#8a4a1a' },
  wpear:    { cn: '梨子树桩',   cost: 100, hp: 8, cd: 8,  color: '#a8c84a' },
  wshroom:  { cn: '狂野菇',     cost: 150, hp: 6, cd: 5,  color: '#c85a8a' },
  wspike:   { cn: '猛猖地刺',   cost: 100, hp: 999, cd: 5, color: '#8a6a2a' },
  wevo:     { cn: '进化菇',     cost: 75,  hp: 6, cd: 8,  color: '#f8f8f8' },
  // —— 通用解锁植物（主页领取，价格=局内单价；香蕉炮例外：2026-12-13 起局内 165、阳光罐照旧 125）——
  icetorch:     { cn: '冰炬',     cost: 75,  hp: 8, cd: 8, color: '#7ac8e8' },  // 冰冻树桩：子弹穿过变冰
  futuretorch:  { cn: '未来炬',   cost: 105, hp: 8, cd: 8, color: '#8a5aff' },  // 未来树桩：子弹穿过复制一发
  swordtorch:   { cn: '扬刀树桩', cost: 85,  hp: 8, cd: 8, color: '#c8a03a' },  // 子弹穿过提速+伤害×1.5
  watertorch:   { cn: '水豆树桩', cost: 65,  hp: 8, cd: 8, color: '#4ab8e8' },  // 子弹穿过变水豆(1.5倍可穿透)
  peachsword:   { cn: '桃花剑客', cost: 85,  hp: 6, cd: 5, color: '#f8a8b8' },  // 近战前3格 1.5倍伤 0.75秒
  bananacannon: { cn: '香蕉炮',   cost: 165, hp: 6, cd: 20, color: '#e8d83a' }, // 全排30倍伤 后歇10秒；2026-12-13 用户定：局内 165 阳光、种植冷却 20 秒（阳光罐领取价照旧 125，见 META_UNLOCKS）；开火时所在一整行地板闪黄（BANANA_FLASH_*）
  // —— 伦敦世界 ——
  lsun:     { cn: '向日葵',     cost: 50,  hp: 6,   cd: 5,  color: '#f0c53a' },
  lpea:     { cn: '铁豆射手',   cost: 125, hp: 6,   cd: 5,  color: '#8a9ab8' }, // 子弹伤害2.5倍
  tnut:     { cn: '铁质坚果',   cost: 75,  hp: 160, cd: 12, color: '#6a7a9a' }, // 2倍坚果血；大招→金甲10倍
  cactus:   { cn: '仙人掌刺滚球', cost: 100, hp: 6,  cd: 10, color: '#3a9a4a' }, // 滚动刺球 1.5倍伤 冷却10秒
  sponge:   { cn: '吸水海绵',   cost: 25,  hp: 6,   cd: 14, color: '#e8c85a' }, // 只种水潭：填平水面(用完即消失)
  epopper:  { cn: '电能豆射手', cost: 150, hp: 6,   cd: 5,  color: '#4ab8e8' }, // 电豌豆麻痹0.5秒；1/3概率击退0.5格
  espike:   { cn: '电地刺',     cost: 165, hp: 999, cd: 5,  color: '#5a8ab8' }, // 地刺3倍伤害（2026-12-13 用户定：阳光 100 → 165）
  hydropea: { cn: '水豆射手',   cost: 150, hp: 6,   cd: 5,  color: '#3ab8d8' }, // 1.5倍伤 可穿透
  // —— 西安世界 ——
  icelett:  { cn: '冰冻生菜',   cost: 0,   hp: 3,   cd: 16, color: '#b8e8f8' }, // 种在地上等僵尸：谁先碰到谁被冻10秒，生菜用完消失
  goldlett: { cn: '金冻生菜',   cost: 10,  hp: 3,   cd: 10, color: '#f8d83a' }, // 同上，碰到金冻20秒并扣4血
  shine:    { cn: '闪耀菇',     cost: 25,  hp: 3,   cd: 10, color: '#f8f8ff' }, // 种下立刻全场金冻20秒，自己消失
  xnut:     { cn: '坚俑',       cost: 15,  hp: 160, cd: 20, color: '#a89270' }, // 站桩兵马俑：2倍坚果血，纯防御
  ...JADE_PLANTS, // 翡翠之城：用翡翠之石买，表在 jade-data.ts
  ...SPACE_PLANTS, // 外星来客的太空版植物：表在 space-data.ts
};

// —— 僵尸 ——
export type ZKind =
  | 'basic' | 'cone' | 'bucket' | 'yeti' | 'ladder' | 'digger' | 'bike'
  | 'balloon' | 'white' | 'red' | 'diamond' | 'mech' | 'sunzombie' | 'ufo' | 'wmech'
  // 伦敦世界：关卡表照旧写路障(cone)/自行车(bike)/木梯(ladder)，刷出来时换成这三种（见 LONDON_REMAP）
  | 'pistol' | 'car' | 'ironladder'
  // 西安世界
  | 'terro' | 'kneel' | 'camel'
  | JadeZKind; // 翡翠之城（表在 jade-data.ts）

export interface ZDef {
  cn: string; hp: number; speed: number; eatDps: number;
  color: string; flying?: boolean; // flying=不能被地面攻击打（豌豆/刺刺），投手/箭羽草/炸弹能打
}

/** 车速 = 普通僵尸走路速度(0.15)的一半：自行车和老爷车都按这个走（2026-12-05 用户定） */
const HALF_WALK = 0.15 / 2;

export const ZOMBIES: Record<ZKind, ZDef> = {
  basic:   { cn: '普通僵尸',   hp: 10, speed: 0.15, eatDps: 2, color: '#6a8a4a' },
  cone:    { cn: '血尸',       hp: 28, speed: 0.15, eatDps: 2, color: '#a83a3a' },          // 路障
  bucket:  { cn: '圆石盾血尸', hp: 55, speed: 0.15, eatDps: 2, color: '#8a8a8a' },          // 铁桶
  yeti:    { cn: '雪傀儡',     hp: 30, speed: 0.12, eatDps: 2, color: '#e8f0f8' },          // 雪人：走几格回头跑
  ladder:  { cn: '木梯僵尸',   hp: 28, speed: 0.2, eatDps: 2, color: '#b89a5a' },           // 碰到挡路的植物就架梯翻过去（2026-12-06 起所有植物都管用）；伦敦刷成铁梯僵尸
  digger:  { cn: '木镐僵尸',   hp: 28, speed: 0.25, eatDps: 2, color: '#5a4a3a' },          // 矿工：挖地道偷后排
  bike:    { cn: '自行车僵尸', hp: 60, speed: HALF_WALK, eatDps: 999, color: '#4a6a9a' },      // 冰车：碾压植物；车速=普通僵尸一半
  balloon: { cn: '气球腐败者', hp: 20, speed: 0.12, eatDps: 0, color: '#c85a8a', flying: true }, // 气球破了落地变普通僵尸
  white:   { cn: '白眼巨人',   hp: 75, speed: 0.08, eatDps: 999, color: '#d8d8e8' },         // 巨人砸植物不吃
  red:     { cn: '红眼巨人',   hp: 150, speed: 0.08, eatDps: 999, color: '#c83a3a' },        // 红眼更硬
  diamond: { cn: '蓝钻甲巨人', hp: 266, speed: 0.08, eatDps: 999, color: '#3a6ad8' },        // 小BOSS
  sunzombie: { cn: '阳光僵尸', hp: 10, speed: 0.15, eatDps: 2, color: '#e8e8d8' },           // 16关起混编：打死掉25阳光
  ufo:     { cn: '外星飞碟',   hp: 1666, speed: 0.15, eatDps: 0, color: '#4a5a8a' },         // 外星BOSS：召唤+限伤+百车向前
  wmech:   { cn: '狂野僵王',   hp: 1225, speed: 0, eatDps: 0, color: '#e8e8e8' },            // 狂野BOSS：白橙红黑
  mech:    { cn: '腐败机甲',   hp: 1111, speed: 0, eatDps: 0, color: '#2a1a3a' },            // BOSS：站右侧召唤+喷腐败球
  // —— 伦敦世界（关卡表写 cone/bike/ladder，刷出来时按 LONDON_REMAP 换成这三种）——
  pistol:  { cn: '手枪僵尸',   hp: 28, speed: 0.15, eatDps: 0, color: '#4a4a52' },          // 替代路障：不吃植物，走 3 格打一发
  car:     { cn: '老爷车手枪僵尸', hp: 60, speed: HALF_WALK, eatDps: 0, color: '#7a2a2a' }, // 替代自行车：开枪规则同手枪僵尸
  ironladder: { cn: '铁梯僵尸', hp: 28, speed: 0.2, eatDps: 2, color: '#9aa6b8' },          // 替代木梯僵尸（2026-12-06 用户定）：血量速度一样，架的是铁梯
  // —— 西安世界 ——
  terro:   { cn: '普通兵马俑', hp: 10, speed: 0.15, eatDps: 2, color: '#c8863a' },
  kneel:   { cn: '跪射兵马俑', hp: 28, speed: 0.15, eatDps: 2, color: '#a86a3a' },           // 远程：停在3格外跪射植物
  camel:   { cn: '骑骆驼僵尸', hp: 70, speed: 0.38, eatDps: 999, color: '#b87a4a' },         // 像自行车：碾压植物（西安没有自行车）
  ...JADE_ZOMBIES, // 翡翠之城（表在 jade-data.ts）
};

/** 车：自行车/骆驼/老爷车/矿车 —— 冰冻卡冻不住；地刺能扎爆它们的车轮 */
export const VEHICLES: ZKind[] = ['bike', 'camel', 'car', 'jcart'];

// —— 助力卡：每波僵尸刷新前 1 秒随机抽一张，点卡再点草坪格激活，一次性 ——
export type CardKind =
  | 'sun150' | 'sunRate' | 'atkRate' | 'nutDrop' | 'peaDrop' | 'daytime'
  | 'freeze' | 'tntDrop' | 'hourglass' | 'wind' | 'freePlant'
  | JadeCardKind; // 翡翠之城专属的三张（表在 jade-data.ts）

export interface CardDef { cn: string; desc: string; color: string }

export const CARDS: Record<CardKind, CardDef> = {
  sun150:    { cn: '阳光小补', desc: '立刻+150阳光', color: '#f0c53a' },
  sunRate:   { cn: '产速增加', desc: '产阳光速度×2，30秒', color: '#f8e88a' },
  atkRate:   { cn: '攻速增加', desc: '攻击速度×2，24秒', color: '#e8823a' },
  nutDrop:   { cn: '防守急补', desc: '随机2空格出坚果', color: '#8a5a2a' },
  peaDrop:   { cn: '攻击急补', desc: '随机2空格出豌豆', color: '#4aa832' },
  daytime:   { cn: '今天白天', desc: '气球全破+产速×2，25秒', color: '#ffe97a' },
  freeze:    { cn: '冰冻一瞬', desc: '全场冻4秒(车免疫)', color: '#9adcf8' },
  tntDrop:   { cn: 'TNT预埋',  desc: '随机2空格出土豆TNT', color: '#c8a04a' },
  hourglass: { cn: '延时沙漏', desc: '下波僵尸晚来12秒', color: '#b8a8f8' },
  wind:      { cn: '自然大风', desc: '僵尸后退2格(巨人免疫)', color: '#a8d8a8' },
  freePlant: { cn: '免费种苗', desc: '下一株植物免费', color: '#d8f8d8' },
  ...JADE_CARD_DEFS, // 翡翠之城专属：只有翡翠之城的关卡抽得到，池子在 jade-data.ts
};
export const CARD_KINDS = Object.keys(CARDS) as CardKind[];

// —— 关卡：unlock=通关奖励（新植物）；waves=每波刷的怪；gaps=第 n 波之后隔多少秒再放下一波；firstDelay=第一波再晚来几秒（不写=照通用节奏）——
export interface LevelDef { unlock: PlantKind[]; waves: Partial<Record<ZKind, number>>[]; boss?: boolean; special?: boolean; alien?: boolean; wild?: boolean; london?: boolean; xian?: boolean; jade?: boolean; delayed?: { wave: number; kind: ZKind; t: number }[]; gaps?: Record<number, number>; firstDelay?: number }

const mix = (z: Partial<Record<ZKind, number>>) => z;

export const LEVELS: LevelDef[] = [
  { unlock: ['sunflower', 'pea'], waves: [mix({ basic: 1 }), mix({ basic: 2 })] },                                    // 1 教学
  { unlock: ['nut'], waves: [mix({ basic: 2 }), mix({ basic: 2, cone: 1 })] },                                        // 2
  { unlock: ['potato'], waves: [mix({ basic: 2, cone: 1 }), mix({ basic: 2, cone: 2 })] },                            // 3
  { unlock: ['sunbud'], waves: [mix({ basic: 2 }), mix({ basic: 2, cone: 2 })] },                                     // 4
  { unlock: ['chomper'], waves: [mix({ basic: 2, cone: 1 }), mix({ basic: 2, cone: 2, bucket: 1 })] },                // 5
  { unlock: ['catapult'], waves: [mix({ basic: 2, cone: 2 }), mix({ basic: 2, bucket: 1 }), mix({ basic: 1, cone: 1, ladder: 1 })] }, // 6
  { unlock: ['spike'], waves: [mix({ basic: 2, cone: 1 }), mix({ cone: 2, bucket: 1 }), mix({ ladder: 1, bike: 1 })] }, // 7
  { unlock: ['melon'], special: true, waves: [mix({ basic: 2, cone: 1 }), mix({ bucket: 1, bike: 1 }), mix({ basic: 2, cone: 1 })] }, // ★ 特殊关
  { unlock: ['umbrella'], waves: [mix({ basic: 2, cone: 2 }), mix({ bucket: 1, digger: 1 }), mix({ yeti: 1 })] },     // 8
  { unlock: ['iceshroom'], waves: [mix({ basic: 2, cone: 1 }), mix({ bucket: 1, yeti: 1 }), mix({ digger: 1 })] },    // 9
  { unlock: ['hypno'], waves: [mix({ basic: 2, cone: 2 }), mix({ bucket: 1, yeti: 1 }), mix({ balloon: 1 })] },       // 10
  { unlock: ['snow'], waves: [mix({ basic: 2, cone: 2 }), mix({ bucket: 1, bike: 1 }), mix({ balloon: 2 })] },        // 11
  { unlock: ['venom'], waves: [mix({ basic: 2, cone: 1 }), mix({ ladder: 1, digger: 1 }), mix({ yeti: 1, balloon: 1 })] }, // 12
  { unlock: ['dandelion'], waves: [mix({ basic: 2, cone: 2 }), mix({ bucket: 1 }), mix({ balloon: 2 })] },            // 13
  { unlock: ['pumpkin'], waves: [mix({ basic: 2, cone: 2 }), mix({ bucket: 2, ladder: 1 }), mix({ bike: 1, digger: 1, white: 1 })] }, // 14
  { unlock: ['gloom'], waves: [mix({ cone: 2, bucket: 1 }), mix({ yeti: 1 }), mix({ balloon: 2, white: 1 })] },                 // 15
  { unlock: ['arrow'], waves: [mix({ basic: 1, sunzombie: 1, cone: 2 }), mix({ ladder: 1, bike: 1 }), mix({ digger: 1, yeti: 1 }), mix({ balloon: 1, white: 1 })] }, // 16
  { unlock: ['bamboo'], waves: [mix({ basic: 1, sunzombie: 1, cone: 2 }), mix({ ladder: 1, bike: 1 }), mix({ digger: 1, yeti: 1 }), mix({ balloon: 1, white: 1, red: 1 })] }, // 17
  // —— 二期新关（2026-11-05 定稿）：18~25 关 + 小BOSS ——
  { unlock: ['mosspea'], waves: [mix({ basic: 1, sunzombie: 1 }), mix({ basic: 2 }), mix({ basic: 2, sunzombie: 1 })] }, // 18
  { unlock: ['venombud'], waves: [mix({ basic: 1, sunzombie: 1 }), mix({ basic: 2, ladder: 1 }), mix({ basic: 2, sunzombie: 1, ladder: 1 })] }, // 19
  { unlock: ['toxin'], waves: [mix({ basic: 1, sunzombie: 1 }), mix({ ladder: 1 }), mix({ basic: 1, sunzombie: 1, balloon: 1 })] }, // 20
  { unlock: ['specialpea'], waves: [mix({ basic: 1, sunzombie: 1 }), mix({ ladder: 2 }), mix({ basic: 1, sunzombie: 1, balloon: 1 })] }, // 21
  { unlock: ['soulweed'], waves: [mix({ basic: 1, sunzombie: 1 }), mix({ ladder: 2 }), mix({ basic: 1, sunzombie: 1, digger: 1 })] }, // 22
  { unlock: ['soulbox'], waves: [mix({ sunzombie: 1 }), mix({ basic: 1 }), mix({ basic: 1, sunzombie: 1 }), mix({ diamond: 1 })] }, // 23 小BOSS
  { unlock: ['mossbox'], waves: [mix({ basic: 1, sunzombie: 1, digger: 1 }), mix({ ladder: 2, balloon: 1 }), mix({ basic: 2, sunzombie: 1, digger: 1, white: 1 })] }, // 24
  { unlock: ['copycarrot'], waves: [mix({ basic: 1, sunzombie: 1, ladder: 1 }), mix({ digger: 2 }), mix({ balloon: 2, basic: 1, sunzombie: 1, red: 1 })] }, // 25
  { special: true, unlock: ['sunbloom'], waves: [mix({ basic: 5 }), mix({ basic: 10 }), mix({ bucket: 10, cone: 10 }), mix({ ladder: 10, white: 1 })], delayed: [{ wave: 3, kind: 'red', t: 10 }] }, // ★ 最后的普通关
  // —— 三期难关（金色特殊关之后、BOSS 之前）——
  { unlock: ['sunear'], waves: [mix({ basic: 3, cone: 2 }), mix({ bucket: 2, basic: 4 }), mix({ cone: 3, bucket: 2, white: 2 }), mix({ bucket: 3, cone: 4, white: 2, red: 1 })] }, // 29
  { unlock: ['venomspike'], waves: [mix({ basic: 4, cone: 2 }), mix({ cone: 3, bucket: 2, balloon: 2 }), mix({ bucket: 3, balloon: 2, white: 2 }), mix({ bucket: 4, balloon: 3, white: 3, red: 1 })] }, // 30
  { unlock: [], waves: [mix({ basic: 1, sunzombie: 1, cone: 1 }), mix({ bucket: 1 }), mix({ balloon: 2 })], boss: true }, // 最终BOSS 腐败机甲
  // —— 外星来客（26 起）：从易到难爬坡，新僵尸一个个登场 ——
  { alien: true, unlock: [], waves: [mix({ basic: 1 }), mix({ basic: 2 })] },                                                     // 26 外星1：热身
  { alien: true, unlock: ['alpotato'], waves: [mix({ basic: 2 }), mix({ basic: 2, cone: 1 })] },                                    // 27 太空TNT
  { alien: true, unlock: ['albud'], waves: [mix({ basic: 2, cone: 1 }), mix({ cone: 2 }), mix({ basic: 2, balloon: 1 })] },        // 28 月光小花（太空气球登场）
  { alien: true, unlock: ['alnut'], waves: [mix({ cone: 2 }), mix({ basic: 2, ladder: 1 }), mix({ cone: 2, ladder: 1 })] },           // 29 太空坚果（木梯登场）
  { alien: true, unlock: ['alcatapult'], waves: [mix({ bucket: 2 }), mix({ bucket: 2, cone: 2 }), mix({ bucket: 3 })] },              // 30 超时空投手（铁桶关，起铺紫色地板）
  { alien: true, unlock: ['aldandelion'], waves: [mix({ bucket: 2, bike: 1 }), mix({ bike: 1, balloon: 2 }), mix({ bucket: 2, balloon: 2 }), mix({ bike: 2, bucket: 2 })] }, // 31 太空蒲公英（悬浮自行车登场，4波）
  { alien: true, unlock: ['almossbox'], waves: [mix({ cone: 2, digger: 1 }), mix({ digger: 2, bucket: 1 }), mix({ digger: 2, balloon: 2 })] }, // 32 太空方框（矿工登场）
  { alien: true, unlock: ['alspike', 'almosspea'], waves: [mix({ bucket: 2, yeti: 1 }), mix({ yeti: 1, balloon: 2 }), mix({ yeti: 2, bucket: 2 })] }, // 33 太空地刺+太空藓（雪傀儡登场）
  { alien: true, unlock: ['alspecialpea'], waves: [mix({ cone: 3, white: 1 }), mix({ bucket: 3, white: 1 }), mix({ bucket: 2, bike: 1, white: 1 }), mix({ white: 2, bike: 1 })] }, // 34 超时空特种豌豆（蓝眼巨人登场，4波）
  { alien: true, unlock: ['alsoulbox'], waves: [mix({ bucket: 3, red: 1 }), mix({ white: 1, red: 1, balloon: 2 }), mix({ red: 1, bike: 1, balloon: 2 }), mix({ red: 2, white: 1 })] }, // 35 超时空方框（紫眼巨人登场，4波）
  { alien: true, unlock: ['almelon'], waves: [mix({ white: 2, red: 1 }), mix({ bike: 2, white: 2, digger: 1 }), mix({ red: 2, bucket: 3, bike: 1 }), mix({ red: 2, white: 2, balloon: 2 })] }, // 36 太空西瓜（全员硬仗，4波）
  { alien: true, unlock: [], waves: [], boss: true },                    // 37 外星BOSS 飞碟（无波次只有飞碟）
  // —— 狂野世界（38 起）：牛仔主题，易到难 ——
  { wild: true, unlock: [], waves: [mix({ basic: 1 }), mix({ basic: 2 })] },                                              // 38 狂野1
  { wild: true, unlock: ['wnut'], waves: [mix({ basic: 2 }), mix({ basic: 2, cone: 1 })] },                               // 39 青龙坚果
  { wild: true, unlock: ['wdbl'], waves: [mix({ basic: 2, cone: 1 }), mix({ cone: 2 }), mix({ basic: 2, bucket: 1 })] },    // 40 多发豌豆
  { wild: true, unlock: ['wboom'], waves: [mix({ cone: 2 }), mix({ basic: 2, ladder: 1 }), mix({ cone: 2, bucket: 1 })] },  // 41 爆炸坚果
  { wild: true, unlock: ['wheal'], waves: [mix({ bucket: 2 }), mix({ bucket: 2, cone: 2 }), mix({ bucket: 3, balloon: 1 })] }, // 42 治疗桃子
  { wild: true, unlock: ['wapple'], waves: [mix({ bucket: 2, bike: 1 }), mix({ bike: 1, balloon: 2 }), mix({ bike: 2, bucket: 2 })] }, // 43 苹果守卫
  { wild: true, unlock: ['wjuice'], waves: [mix({ cone: 2, digger: 1 }), mix({ digger: 2, bucket: 1 }), mix({ digger: 2, bike: 1 })] }, // 44 橙子汁喷手
  { wild: true, unlock: ['wthrow'], waves: [mix({ bucket: 2, yeti: 1 }), mix({ yeti: 1, balloon: 2 }), mix({ yeti: 2, bucket: 2 })] }, // 45 柿子投手
  { wild: true, unlock: ['wtorch', 'wpear'], waves: [mix({ cone: 3, white: 1 }), mix({ bucket: 3, white: 1 }), mix({ white: 2, bike: 1 })] }, // 46 火炬+梨炬（橙列从这关起）
  { wild: true, unlock: ['wshroom'], waves: [mix({ bucket: 3, red: 1 }), mix({ white: 1, red: 1, balloon: 2 }), mix({ red: 2, white: 1 })] }, // 47 狂野菇
  { wild: true, unlock: ['wspike', 'wevo'], waves: [mix({ white: 2, red: 1 }), mix({ bike: 2, white: 2, digger: 1 }), mix({ red: 2, white: 2, balloon: 2 })] }, // 48 猛猖地刺+进化菇
  { wild: true, unlock: [], waves: [], boss: true },                     // 49 狂野僵王（无波次）
  // —— 伦敦世界（54 起，共 7 关）：灰色地板+4水潭+第5列轨道火车；没有 BOSS（2026-12-05：去掉 BOSS 关、补两关）——
  // 僵尸换皮见 LONDON_REMAP：表里照旧写路障(cone)/自行车(bike)/木梯(ladder)，刷出来是手枪僵尸/老爷车手枪僵尸/铁梯僵尸
  { london: true, unlock: ['sponge'], waves: [mix({ basic: 2 }), mix({ basic: 2, cone: 1 })] },                                                  // 54 伦敦1 通关→吸水海绵
  { london: true, unlock: ['tnut'], waves: [mix({ basic: 2, cone: 1 }), mix({ cone: 2, bucket: 1 }), mix({ basic: 2, cone: 2 })] },            // 55 伦敦2 →铁质坚果
  { london: true, unlock: ['espike'], waves: [mix({ cone: 2, bucket: 1 }), mix({ bucket: 2, basic: 2 }), mix({ digger: 1, cone: 2 })] },        // 56 伦敦3 →电地刺
  { london: true, unlock: ['hydropea'], waves: [mix({ bucket: 2, cone: 2 }), mix({ bike: 1, bucket: 2 }), mix({ cone: 3, bucket: 1 })] },         // 57 伦敦4 →水豆射手
  { london: true, unlock: ['epopper'], waves: [mix({ bucket: 2, white: 1 }), mix({ white: 1, cone: 3 }), mix({ red: 1, bucket: 2, cone: 2 })] }, // 58 伦敦5 →电能豆（原本连刺滚球一起给，2026-12-05 拆一半给第 6 关）
  { london: true, unlock: ['cactus'], waves: [mix({ bucket: 2, cone: 3 }), mix({ bike: 1, white: 1, cone: 2 }), mix({ bucket: 2, white: 1, cone: 3 })] }, // 59 伦敦6 →刺滚球（新增）
  { london: true, unlock: [], waves: [mix({ bucket: 3, cone: 3 }), mix({ bike: 2, white: 1, digger: 1 }), mix({ red: 1, bucket: 2, white: 1, cone: 3 })] },                                                              // 60 伦敦7 收官关：纯打一场、不解锁植物（新增；原 BOSS 关去掉）
  // —— 西安世界（61 起，共 12 关）：红黄地板+兵马俑；第 2 关解锁坚俑，之后每 3 关解锁一个生菜/菇；没有 BOSS（2026-12-05：第 12 关由跪射 BOSS 改成普通关）——
  // 图鉴只有三种专属：普通兵马俑(basic/cone→terro)、跪射兵马俑(kneel)、骑骆驼僵尸(bike→camel)；木桶保留；西安没有自行车僵尸
  { xian: true, unlock: [], waves: [mix({ basic: 2 }), mix({ basic: 2, cone: 1 })] },                                                    // 61 西安1
  { xian: true, unlock: ['xnut'], waves: [mix({ basic: 2, cone: 1 }), mix({ cone: 2, bucket: 1 }), mix({ basic: 2, kneel: 1 })] },         // 62 西安2 跪射登场 →坚俑
  { xian: true, unlock: ['icelett'], waves: [mix({ basic: 2, cone: 1, kneel: 1 }), mix({ cone: 2, bucket: 1 }), mix({ basic: 2, cone: 2, kneel: 1 })] }, // 63 西安3 冰冻生菜
  { xian: true, unlock: [], waves: [mix({ cone: 2, bucket: 1, kneel: 1 }), mix({ bucket: 2, basic: 2 }), mix({ cone: 2, kneel: 2 })] },       // 64 西安4
  { xian: true, unlock: [], waves: [mix({ bucket: 2, cone: 2 }), mix({ bike: 1, bucket: 2 }), mix({ cone: 3, bucket: 1, kneel: 1 })] },        // 65 西安5 骑骆驼登场
  { xian: true, unlock: ['goldlett'], waves: [mix({ bucket: 2, cone: 2, kneel: 1 }), mix({ cone: 3, kneel: 1 }), mix({ bucket: 3, cone: 2 })] }, // 66 西安6 金冻生菜
  { xian: true, unlock: [], waves: [mix({ cone: 3, bucket: 1, kneel: 1 }), mix({ bucket: 2, kneel: 2 }), mix({ kneel: 2, cone: 3 })] },       // 67 西安7
  { xian: true, unlock: [], waves: [mix({ bucket: 3, cone: 2, kneel: 1 }), mix({ kneel: 2, bucket: 2 }), mix({ cone: 3, bucket: 2, bike: 1 })] }, // 68 西安8
  { xian: true, unlock: ['shine'], waves: [mix({ bucket: 3, kneel: 2 }), mix({ kneel: 2, cone: 3 }), mix({ kneel: 3, bucket: 2 })] },          // 69 西安9 闪耀菇
  { xian: true, unlock: [], waves: [mix({ kneel: 2, bucket: 3, bike: 1 }), mix({ bike: 2, kneel: 2 }), mix({ kneel: 3, bucket: 2, bike: 1 })] }, // 70 西安10
  { xian: true, unlock: [], waves: [mix({ kneel: 3, bucket: 2, bike: 1 }), mix({ bike: 2, kneel: 3, bucket: 1 }), mix({ kneel: 3, bucket: 3 })] }, // 71 西安11
  { xian: true, unlock: [], waves: [mix({ cone: 3, bucket: 2, kneel: 2 }), mix({ bucket: 3, kneel: 3 }), mix({ bike: 2, kneel: 3, bucket: 2 }), mix({ kneel: 4, bucket: 3, bike: 2 })] },                                                              // 72 西安12 收官关（原跪射 BOSS 关，2026-12-05 改成普通关：4 波硬仗）
  ...JADE_LEVELS, // 翡翠之城（73 起，共 5 关）：表在 jade-data.ts
];
/** LEVELS 下标 73 起是翡翠之城关卡（共 5 关：73-77，第 5 关是 BOSS） */
export const JADE_FROM = LEVELS.length - JADE_LEVELS.length;

/** 初始就解锁的卡（第 1 关的奖励就是它俩，等于开局自带） */
export const BASE_CARDS: PlantKind[] = ['sunflower', 'pea'];

/** 已通关关卡数 → 本局能用的卡片列表（基础卡 + 已打通关卡的奖励，本关奖励通关后才给） */
export function unlockedCards(doneLevels: number): PlantKind[] {
  const set = new Set<PlantKind>(BASE_CARDS);
  for (let i = 0; i < doneLevels && i < LEVELS.length; i++) LEVELS[i].unlock.forEach((k) => set.add(k));
  return [...set];
}

// —— 节奏常量 ——
export const ROWS = 5, COLS = 9;
export const START_SUN = 65;   // 普通关开局阳光（2026-12-06 用户定：50 → 65）；BOSS 关另见 BOSS_START_SUN
export const BOSS_START_SUN = 500; // BOSS 关开局阳光（2026-12-06 用户定）：腐败机甲/外星飞碟/狂野僵王三场都是 500
export const SKY_SUN_EVERY = 32;   // 天上掉阳光的间隔（定稿：32秒一个）
export const SKY_SUN_LIVE = 12;    // 阳光在地上亮多久
export const SUN_VALUE = 25;       // 天上阳光/向日葵 一个值多少
export const SUNBUD_VALUE = 15;    // 阳光小花产的值
export const SUNFLOWER_EVERY = 24; // 向日葵产一粒
export const SUNBUD_EVERY = 15;    // 阳光小花产一粒
export const POTATO_ARM = 15;      // 土豆 TNT 成型要几秒
export const POTATO_DMG = 22;      // 土豆 TNT 爆炸伤害（普通僵尸正好炸死，血尸掉一截）
export const CHOMPER_CHEW = 40;    // 大嘴花嚼几秒
export const Z_EAT_DPS = 2;        // 僵尸啃植物秒伤（表里有特例）
export const FIRST_WAVE = 60;      // 开局几秒刷第一波（BOSS关=机甲登场后再等60秒）
export const WAVE_GAP = 40;        // 普通波间隔：放出后10秒+冷却30秒
export const FINAL_GAP = 60;       // 最后一波前：放出后10秒+冷却50秒
export const CARD_BEFORE_WAVE = 1; // 波前 1 秒抽助力卡
export const SUN_RATE_T = 30;      // 产速增加卡持续
export const ATK_RATE_T = 24;      // 攻速增加卡持续
export const DAYTIME_T = 25;       // 今天是白天卡持续
export const FREEZE_T = 4;         // 冰冻秒数
export const HOURGLASS_DELAY = 12; // 沙漏推迟秒数
export const WIND_PUSH = 2;        // 大风吹退格数
export const MECH_SUMMON_EVERY = 10;// 僵王每10秒召唤一只（普通/路障/木桶）
export const MECH_BALL_EVERY = 50; // 僵王每50秒喷一颗腐败球
export const MECH_ROW_EVERY = 10;  // 机甲换行间隔
export const MECH_POOL: ZKind[] = ['basic', 'cone', 'bucket']; // 僵王只召唤这三种
export const BALL_HP = 3;          // 腐败球血量：寒冰弹一发 -1（3 发打爆）
export const BALL_FROST_DMG = 3;   // 冰霜菇种下时的寒气对每颗腐败球扣多少（满血球一下炸掉，2026-12-05 用户定）
export const BALL_AQUA_DMG = 1.5;  // 水豆子弹打腐败球一发扣多少（两发打爆，2026-12-05 用户定）
export const MECH_ARRIVE = 60;     // 腐败机甲开局几秒登场（登场后第一波再等60秒）
export const BALL_SPEED = 0.075;   // 腐败球每秒滚几格：普通僵尸速度(0.15)的一半
// —— 二期常量 ——
export const VENOM_COL = 4;        // 19 关起第 5 列整列是毒液地块（含 BOSS 关）
export const VENOM_FROM = 18;      // 关卡下标 ≥18 自带毒液列
export const MOSSPEA_INT = 0.93;   // 葫芦藓攻速=豌豆 2/3
export const MOSSPEA_DMG = 0.5;    // 葫芦藓单发=半格
export const MOSSPEA_POISON = 2;   // 葫芦藓命中附毒 2 秒
export const TOXIN_POISON = 15;    // 毒素菇被吃附毒 15 秒
export const VENOMBUD_EVERY = 17;  // 毒液花产阳光间隔
export const SOUL_FREEZE = 5;      // 蓝魂草被吃冻结秒
export const SOUL_SLOW = 10;       // 蓝魂草冻结后减速秒
export const SOUL_DMG = 0.5;       // 蓝魂草固定扣半格
export const SOUL_SLOW_RATE = 2 / 3; // 蓝魂方框啃咬双减速
export const COPY_DELAY = 3;       // 复制胡萝卜种下几秒后生效
export const SUNEARD_EVERY = 22;   // 光穗草产阳光间隔
export const SUNEARD_VALUE = 50;   // 光穗草一次产多少
export const SUNEARD_AURA = 1.25;  // 3×3 内阳光植物产速×1.25（冷却-20%）
export const VSPIKE_POISON = 3;    // 毒液地刺附毒秒数
export const ISPIKE_SLOW = 2;      // 冰地刺减速秒数
// —— 能量豆大招表：dur=持续秒 int=大招攻击/产出间隔；不表里的植物放不了（一次性/防御类都不行）——
export const BEAN_T: Partial<Record<PlantKind, { dur: number; int: number }>> = {
  pea: { dur: 9, int: 0.5 }, snow: { dur: 9, int: 0.5 }, venom: { dur: 9, int: 0.5 },
  catapult: { dur: 9, int: 0.5 }, dandelion: { dur: 9, int: 0.5 }, mosspea: { dur: 5, int: 0.5 },
  sunbud: { dur: 7.2, int: 0.9 }, sunflower: { dur: 8, int: 1 }, venombud: { dur: 8, int: 1 },
  specialpea: { dur: 12, int: 1 / 6 }, // 特种豌豆大招：12 秒每 1/6 秒一颗（保留 50% 特殊弹）
  arrow: { dur: 9, int: 0.5 },         // 箭羽草大招：9 秒每 0.5 秒一支
  gloom: { dur: 9, int: 0.9 },         // 氢能灯大招：9 秒 5×5 毒雾每 0.9 秒扣 1 血
  // —— 狂野世界能开大的：射手/产阳光类套原版加速模板 ——
  wsun: { dur: 8, int: 1 }, wpea: { dur: 9, int: 0.5 }, wdbl: { dur: 9, int: 0.5 },
  wthrow: { dur: 9, int: 0.5 }, wshroom: { dur: 9, int: 0.5 }, wevo: { dur: 9, int: 0.5 },
  wapple: { dur: 9, int: 0.5 }, // 苹果守卫近战变 0.5 秒一刀
  // —— 伦敦世界能开大的：射手/产阳光类套原版加速模板 ——
  lsun: { dur: 8, int: 1 }, lpea: { dur: 9, int: 0.5 }, epopper: { dur: 9, int: 0.5 },
  hydropea: { dur: 9, int: 0.5 },
  // —— 通用解锁植物 ——
  peachsword: { dur: 9, int: 0.4 }, // 桃花剑客大招：0.4 秒一剑
};

// ══════════ 外星来客（打穿 BOSS 后解锁的新游戏）══════════
export const ALIEN_FROM = 30;         // LEVELS 里从下标 30 起是外星关卡（原版 0-29 共 30 关）
export const ALIEN_HP_BONUS = 5;      // 外星僵尸每只多 5 血
export const ALIEN_SPEED_MUL = 1.25;  // 紫眼巨人/悬浮自行车速度 ×5/4
export const UFO_SUMMON = 10;         // 飞碟每 10 秒召唤一只（2026-12-13 用户定：原来 2.5 秒——刷出来的僵尸挡在飞碟前面又清不完，这一关打不穿）
export const UFO_DMG_CAP = 12.5;      // 飞碟每秒最多吃 12.5 伤害（翡翠之船共用这一个数：用户定「和未来 boss 一样」）
export const UFO_BIKE_EVERY = 202.5;  // 「百车向前」每 202.5 秒召唤一列悬浮自行车
export const SPACE_DMG = 0.5;         // 太空效果=毒液效果（持续掉血）
/** BOSS 关通关奖励的岛币，按世界：结算提示和发奖共用这一处，免得两边写岔（翡翠之城 2026-12-13 用户定：99 岛币 + 茶叶，见 jade-data.ts） */
export function bossCoins(lv: LevelDef): number { return lv.alien ? 100 : lv.wild ? 30 : lv.jade ? JADE_BOSS_COINS : 55; }

/** 外星版僵尸外观：颜色+中文名（太空皮肤） */
export const ALIEN_Z: Partial<Record<ZKind, { cn: string; color: string }>> = {
  basic: { cn: '太空僵尸', color: '#9ad8f8' }, cone: { cn: '太空路障', color: '#8a5ad8' },
  bucket: { cn: '太空铁桶', color: '#2a2a2a' }, balloon: { cn: '太空气球', color: '#2a4a9a' },
  white: { cn: '蓝眼巨人', color: '#6aaaf8' }, red: { cn: '紫眼巨人', color: '#a04ae8' },
  bike: { cn: '悬浮自行车', color: '#4a9ae8' }, mech: { cn: '腐败机甲', color: '#2a1a3a' },
  ufo: { cn: '外星飞碟', color: '#4a5a8a' },
};

/** 狂野版僵尸皮肤：牛仔帽/木桶/骑牛（属性不变） */
export const WILD_Z: Partial<Record<ZKind, { cn: string; color: string }>> = {
  cone: { cn: '牛仔帽僵尸', color: '#c8842a' }, bucket: { cn: '木桶僵尸', color: '#8a5a2a' },
  bike: { cn: '骑牛僵尸', color: '#b87a4a' }, wmech: { cn: '狂野僵王', color: '#e8e8e8' },
};

/** 这株植物叫什么：太空版报太空名（它种出来是按原版种类结算的，名字得从太空皮取；太空皮在 space-data.ts 的 SPACE_SKIN） */
export const plantCn = (kind: PlantKind, space?: boolean): string => (space && SPACE_SKIN[kind]?.cn) || PLANTS[kind].cn;

/** 外星版已解锁植物（按外星关卡进度）：给的都是太空版的卡（al 开头，表在 space-data.ts） */
export function alienCards(doneLevels: number): PlantKind[] {
  const out: PlantKind[] = ['alpea', 'alsun']; // 第一关开场自带太空豌豆+太空向月葵
  for (let i = ALIEN_FROM; i <= doneLevels && i < LEVELS.length; i++) out.push(...LEVELS[i].unlock);
  return out;
}

// ══════════ 狂野世界 ══════════
export const WILD_FROM = 42;        // LEVELS 下标 42 起是狂野关卡（外星 30-41 共 12 关）
export const WILD_ORANGE_FROM = 51; // 解锁狂野菇那关（下标51，含）起第5列橙色
export const WILD_TILE_PLANTS: PlantKind[] = ['wshroom', 'wspike', 'wevo']; // 只能种在橙色地板上
export const WSUN_INT = 22, WSUN_MIN = 10;   // 向野葵：22秒起步每次-1秒，最低10秒
export const WPEA_RATE = 0.02;               // 扬刀豌豆每发+2%攻速
export const WSHROOM_RATE = 0.05;            // 狂野菇每发+5%
export const WSPIKE_RATE = 0.03;             // 猛猖地刺每打一下+3%
export const WJUICE_SPRAY = 3, WJUICE_CD = 15, WJUICE_DELAY = 0.5; // 橙汁：等0.5秒喷3秒冷却15秒
export const WEVO_T = [3, 2, 1.5], WEVO_AGE = [18, 16]; // 进化菇阶段攻速+升阶秒数
/** 狂野版已解锁植物 */
export function wildCards(doneLevels: number): PlantKind[] {
  const out: PlantKind[] = ['wsun', 'wpea']; // 狂野第1关开场自带
  for (let i = WILD_FROM; i <= doneLevels && i < LEVELS.length; i++) out.push(...LEVELS[i].unlock);
  return out;
}

// ══════════ 伦敦世界 ══════════
export const LONDON_FROM = 54;       // LEVELS 下标 54 起是伦敦关卡（共7关：54-60，没有 BOSS）
export const LONDON_WATER: [number, number][] = [[0, 2], [1, 6], [3, 1], [4, 7]]; // 每局固定4个水潭 [行,列]
export const RAIL_COL = 4;           // 第5列是轨道（左起第5列=下标4），可以种植物
export const TRAIN_EVERY = 32;       // 每32秒一列火车
export const TRAIN_WARN = 3;         // 火车来前几秒亮红灯预警
export const TRAIN_SPEED = 1.5;      // 火车每秒走几格（纵向穿过轨道列）
export const LPEA_DMG = 2.5;         // 铁豆射手子弹伤害
export const TNUT_HP_MUL = 2, TNUT_GOLD_HP = 800; // 铁质坚果2倍血；大招金甲=普通坚果10倍(80*10)
export const CACTUS_DMG = 1.5, CACTUS_EVERY = 10, CACTUS_VX = 7, CACTUS_DWELL = 0.2; // 刺滚球
export const EPOPPA_STUN = 0.5;      // 电能豆麻痹秒数
export const KNOCK_MAX_X = COLS - 0.5; // 击退最多把僵尸退到草坪右缘（再往外就出屏了；屏幕外走进来的僵尸不受影响）
export const EPOPPA_KNOCK_CHANCE = 1 / 3; // 电能豆命中后击退的概率（2026-12-06 用户定）
export const EPOPPA_KNOCK_DIST = 0.5;      // 击退距离：把僵尸往后（背离家门，往右）推 0.5 格
export const ESPIKE_DPS_MUL = 3;     // 电地刺伤害倍数
export const HYDRO_DMG = 1.5, HYDRO_PIERCE = 0.3; // 水豆射手伤害/穿透概率
/** 伦敦换皮（2026-12-05）：关卡表照旧写路障/自行车，刷出来时换成手枪僵尸/老爷车手枪僵尸——都不吃植物、只会开枪；
 *  2026-12-06 用户定：木梯在伦敦刷成铁梯僵尸（血量速度同木梯，架的是铁梯） */
export const LONDON_REMAP: Partial<Record<ZKind, ZKind>> = { cone: 'pistol', bike: 'car', ladder: 'ironladder' };
/** 会架梯子的僵尸：木梯僵尸 / 铁梯僵尸（碰到挡路的植物就架梯翻过去，对所有植物都管用） */
export const LADDER_KINDS: ZKind[] = ['ladder', 'ironladder'];
/** 开枪僵尸（手枪僵尸/老爷车手枪僵尸） */
export const GUNNER_KINDS: ZKind[] = ['pistol', 'car'];
export const PISTOL_WALK = 3, PISTOL_EVERY = 2, PISTOL_DMG = 1, PISTOL_VX = 5; // 往前走几格打一发 / 被植物挡住几秒开一枪 / 一发扣几点血 / 子弹每秒飞几格
/** 伦敦版已解锁植物（按伦敦关卡进度，doneLevels=绝对下标） */
export function londonCards(doneLevels: number): PlantKind[] {
  const out: PlantKind[] = ['lsun', 'lpea']; // 伦敦第1关开场自带向日葵+铁豆射手
  for (let i = LONDON_FROM; i <= doneLevels && i < LEVELS.length; i++) out.push(...LEVELS[i].unlock);
  return out;
}

// ══════════ 西安世界 ══════════
export const XIAN_FROM = 61;         // LEVELS 下标 61 起是西安关卡（共12关：61-72，没有 BOSS；伦敦补了两关所以整体后移一格）
export const XIAN_REMAP: Partial<Record<ZKind, ZKind>> = { basic: 'terro', cone: 'terro', bike: 'camel', balloon: 'terro' }; // 西安换皮：路障/自行车/气球都没有（气球→普通兵马俑）
export const KNEEL_RANGE = [1.2, 3.4] as const;  // 跪射兵马俑停在离植物这个距离开火
export const KNEEL_EVERY = 1.1, KNEEL_DMG = 4;  // 跪射间隔/每发伤害
export const KNEEL_MAX_X = COLS - 0.5; // 跪射兵马俑走上草坪（x 不超过它）才会停下跪射：草坪右边是刷怪区，停在那儿就是看不见、子弹也够不着的隐形僵尸（2026-12-06 用户报障）
// 生菜效果（2026-12-06 用户定）：两种生菜种在地上、僵尸碰到才冻；冰冻 10 秒，金冻一律 20 秒（金冻生菜、闪耀菇都是）
export const LETTUCE_FREEZE = 10, GOLD_FREEZE = 20, SHINE_FREEZE = 20, GOLD_DMG = 4; // 冰冻生菜碰到冻几秒 / 金冻生菜 / 闪耀菇全场金冻 / 金冻生菜附带的伤害
/** 西安版已解锁植物 */
export function xianCards(doneLevels: number): PlantKind[] {
  const out: PlantKind[] = ['pea', 'sunflower']; // 西安第1关开场自带豌豆+向日葵
  for (let i = XIAN_FROM; i <= doneLevels && i < LEVELS.length; i++) out.push(...LEVELS[i].unlock);
  return out;
}

/** 翡翠之城版已解锁植物（按翡翠之城关卡进度，doneLevels=绝对下标）：开局自带翡翠能源开挖器 + 翡翠射手 */
export function jadeCards(doneLevels: number): PlantKind[] {
  const out: PlantKind[] = ['jexc', 'jshooter'];
  for (let i = JADE_FROM; i <= doneLevels && i < LEVELS.length; i++) out.push(...LEVELS[i].unlock);
  return out;
}

// ══════════ 通用解锁植物（选关界面领取）══════════
/** 六个世界的通关进度（0~各自总关数）。 peachsword 的「全部关卡合计 45 关」照旧只数原来五个世界，翡翠之城不计入 */
export interface PvzProgress { main: number; alien: number; wild: number; london: number; xian: number; jade: number }
export interface MetaUnlock {
  kind: PlantKind; cn: string; cost: number;
  need: string;                 // 条件说明（界面显示）
  met: (p: PvzProgress) => boolean;
  prog: (p: PvzProgress) => number; // 当前进度数（显示 x/y 用）
  target: number;
}
export const META_UNLOCKS: MetaUnlock[] = [
  { kind: 'icetorch', cn: '冰炬', cost: 75, need: '通关原版冒险15关', target: 15,
    met: (p) => p.main >= 15, prog: (p) => p.main },
  { kind: 'futuretorch', cn: '未来炬', cost: 105, need: '通关外星来客10关', target: 10,
    met: (p) => p.alien >= 10, prog: (p) => p.alien },
  { kind: 'swordtorch', cn: '扬刀树桩', cost: 85, need: '通关狂野世界10关', target: 10,
    met: (p) => p.wild >= 10, prog: (p) => p.wild },
  { kind: 'watertorch', cn: '水豆树桩', cost: 65, need: '通关伦敦世界4关', target: 4,
    met: (p) => p.london >= 4, prog: (p) => p.london },
  { kind: 'peachsword', cn: '桃花剑客', cost: 85, need: '全部关卡合计通关45关', target: 45,
    met: (p) => p.main + p.alien + p.wild + p.london + p.xian >= 45,
    prog: (p) => p.main + p.alien + p.wild + p.london + p.xian },
  { kind: 'bananacannon', cn: '香蕉炮', cost: 125, need: '通关西安世界4关', target: 4,
    met: (p) => p.xian >= 4, prog: (p) => p.xian },
];
/** 通用树桩植物：子弹穿过自己才触发效果（不攻击） */
export const TORCH_PLANTS: PlantKind[] = ['icetorch', 'futuretorch', 'swordtorch', 'watertorch'];
/** 香蕉炮开火特效（2026-12-13 用户定）：所在一整行地板变黄，再慢慢淡回原本的地板颜色 */
export const BANANA_FLASH_T = 1.2;      // 黄色淡回原色一共几秒
export const BANANA_FLASH_ALPHA = 0.7;  // 刚开火那一下黄色的不透明度（之后按剩余时间等比变淡）
