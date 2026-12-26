/** 植物大战僵尸·通关结算的文字 — 只算字，不碰面板。
 *  2026-12-20 加铲子时从 PvzPanel.ts 挪过来的（那边又要满了）：结算画面和主界面提示用的是同一个 winLine，改文案只改这里 */

import { LEVELS, PLANTS, bossCoins } from './data';
import { GAME_TABS } from './pool';
import { JADE_BOSS_TEA } from './jade-data';

/** 本关通关解锁的植物名（没有返回 null） */
function unlockName(lvlIdx: number): string | null {
  const ks = LEVELS[lvlIdx]?.unlock;
  return ks && ks.length ? ks.map((k) => PLANTS[k].cn).join('、') : null;
}

/** 通关结算那一行字：结算画面和主界面提示写的是同一句。解锁了新植物就报植物名，否则见 clearLine。
 *  first = 这次是不是第一次通关（重打已经通关过的关不算） */
export function winLine(lvlIdx: number, first: boolean): string {
  const name = unlockName(lvlIdx);
  return name ? `解锁新植物：${name}` : clearLine(lvlIdx, first);
}

/** 这一关是不是它所在世界的最后一关（下一关不属于同一个世界，或者没有下一关） */
export function isLastLevel(lvlIdx: number): boolean {
  const tab = GAME_TABS.find((t) => t.match(LEVELS[lvlIdx]))!;
  const next = LEVELS[lvlIdx + 1];
  return !next || !tab.match(next);
}

/** 没解锁新植物的关，结算写什么。有 BOSS 的关：第一次通关发 BOSS 奖励（岛币按世界，和 Game 里实际发的是同一个数），
 *  重打不再发（2026-12-13 用户定：领取奖励以后，再通这一关也不能再得到奖励）；没有 BOSS 的世界（伦敦、西安）
 *  打到最后一关报「X 全部通关」；其余的关只说这一关没有新植物。
 *  原来除了 BOSS 关一律写「冒险模式全部通关！」——外星/狂野第 1 关、伦敦最后一关、西安 8 关通关都这么写（2026-12-13 用户报障） */
function clearLine(lvlIdx: number, first: boolean): string {
  const lv = LEVELS[lvlIdx];
  if (lv.boss) return first ? `获得 ${bossCoins(lv)} 岛币 + 无尽方块${lv.jade ? ` + 茶叶×${JADE_BOSS_TEA}` : ''}！` : '通关奖励只能领一次，这一关已经领过了';
  return isLastLevel(lvlIdx) ? `${GAME_TABS.find((t) => t.match(lv))!.cn}全部通关！` : '这一关没有新植物';
}
