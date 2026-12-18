/** 植物大战僵尸·卡池 — 选卡界面能带哪些卡（2026-12-06 用户定：玩家在所有世界拥有的植物，在所有世界都能通用）
 *
 *  排法：当前世界的卡排最前（默认带的是上一局的阵容，一局没打过才带卡池前 10 张，见 PvzPanel.defaultPick），其它世界里通关过至少 1 关的
 *  按原版→外星→狂野→伦敦→西安→翡翠之城追加（没玩过的世界不算拥有：新号打原版第一关不会冒出伦敦的铁豆射手），
 *  最后是选关页领取的通用植物。吸水海绵只能填水潭，伦敦以外没有水潭，不带。
 *  翡翠之城的六种植物是例外（2026-12-13）：它们用翡翠之石买，规则里写的是「本世界专属内容」，所以不往别的世界带；
 *  别的世界的植物照旧可以带进翡翠之城（花阳光）。 */

import {
  ALIEN_FROM, WILD_FROM, LONDON_FROM, XIAN_FROM, JADE_FROM, META_UNLOCKS, LEVELS, PlantKind, PvzProgress, LevelDef,
  unlockedCards, alienCards, wildCards, londonCards, xianCards, jadeCards,
} from './data';
import { JADE_KINDS } from './jade-data';
import { SPACE_BASE } from './space-data';

export type PvzWorld = 'main' | 'alien' | 'wild' | 'london' | 'xian' | 'jade';

/** 六个世界的栏目标签：名字 + 怎么从关卡表里认出它。选关页分栏、结算文字、翡翠之城的开锁条件共用这一张表 */
export const GAME_TABS: { key: PvzWorld; cn: string; match: (lv: LevelDef) => boolean }[] = [
  { key: 'main', cn: '原版冒险', match: (lv) => !lv.alien && !lv.wild && !lv.london && !lv.xian && !lv.jade },
  { key: 'alien', cn: '外星来客', match: (lv) => !!lv.alien },
  { key: 'wild', cn: '狂野世界', match: (lv) => !!lv.wild },
  { key: 'london', cn: '伦敦', match: (lv) => !!lv.london },
  { key: 'xian', cn: '西安', match: (lv) => !!lv.xian },
  { key: 'jade', cn: '翡翠之城', match: (lv) => !!lv.jade },
];

/** 翡翠之城要等其它五个世界全部通关才开（2026-12-13 用户定）。返回还没全通的世界（名字、已通关/总关数）；空数组 = 开了 */
export function worldsLeft(p: PvzProgress): { cn: string; done: number; total: number }[] {
  return GAME_TABS.filter((t) => t.key !== 'jade')
    .map((t) => ({ cn: t.cn, done: p[t.key], total: LEVELS.filter(t.match).length }))
    .filter((w) => w.done < w.total);
}

/** 某一关的选卡列表。world=这一关属于哪个世界；p=六个世界各自的通关数；claimed=已领取的通用植物 */
export function ownedCards(world: PvzWorld, p: PvzProgress, claimed: PlantKind[]): PlantKind[] {
  // 各世界照旧的算法：开局送的 + 已通关关卡的奖励（后几个传「已通关的最后一关」在 LEVELS 里的下标）
  const each: [PvzWorld, PlantKind[]][] = [
    ['main', unlockedCards(p.main)],
    ['alien', alienCards(ALIEN_FROM - 1 + p.alien)],
    ['wild', wildCards(WILD_FROM - 1 + p.wild)],
    ['london', londonCards(LONDON_FROM - 1 + p.london)],
    ['xian', xianCards(XIAN_FROM - 1 + p.xian)],
    ['jade', jadeCards(JADE_FROM - 1 + p.jade)],
  ];
  const out = [...each.find(([w]) => w === world)![1]];
  for (const [w, cards] of each) if (w !== world && p[w] > 0) out.push(...cards);
  out.push(...claimed);
  return [...new Set(out)].filter((k) => (world === 'jade' || !JADE_KINDS.has(k)) && (world === 'london' || k !== 'sponge'));
}

const LONDON_KINDS = new Set<PlantKind>(['lsun', 'lpea', 'tnut', 'cactus', 'sponge', 'epopper', 'espike', 'hydropea']);
const XIAN_KINDS = new Set<PlantKind>(['icelett', 'goldlett', 'shine', 'xnut']);
/** 选卡卡片上标出身用（全世界通用后只是提示它来自哪个世界）。外星来客的太空版植物（al 开头，2026-12-13 起是独立的卡）标「外星」 */
export function plantHome(k: PlantKind): { cn: string; color: string } {
  if (SPACE_BASE[k]) return { cn: '外星', color: '#8a7ae8' };
  if (k.startsWith('w')) return { cn: '狂野', color: '#f8a03a' };
  if (LONDON_KINDS.has(k)) return { cn: '伦敦', color: '#9ac0f0' };
  if (XIAN_KINDS.has(k)) return { cn: '西安', color: '#f0a070' };
  if (JADE_KINDS.has(k)) return { cn: '翡翠', color: '#5ae8a0' };
  if (META_UNLOCKS.some((u) => u.kind === k)) return { cn: '通用', color: '#ffd700' };
  return { cn: '原版', color: '#8ad0f8' };
}
