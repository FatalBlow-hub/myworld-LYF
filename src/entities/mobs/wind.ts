/** 风怪（沙风怪 / 风雪怪）— 2026-12-19 用户设定：沙漠里刷沙风怪、雪地里刷风雪怪，沙子色 / 雪色的龙卷风顶着个僵尸头，
 *  没有脚，隔着距离朝玩家扔球。两种怪都是 Zombie 的一种 kind（打它、拴它、存档都跟着僵尸走），这里只放它们共用的几段逻辑：
 *  哪块地面刷哪种、5×5×5 里发现玩家、保持 3 格按 WIND.THROW_EVERY 的间隔扔球、打死掉什么。模型在 windMesh.ts，数值在 config.WIND */

import { WIND, ZOMBIE } from '../../config';
import { SAND, SNOW } from '../../world/blocks/Block';
import { BALL_MANUAL, SAND_BALL, SNOW_BALL } from '../../world/blocks/wind';
import { biomeAt } from '../../world/terrain/TerrainGen';
import type { ZombieKind } from './Zombie';

export function isWindKind(kind: ZombieKind): boolean {
  return kind === 'sandwind' || kind === 'snowwind';
}

/** 这种风怪扔的是哪种球（沙风怪扔沙球、风雪怪扔雪球） */
export const windBallOf = (kind: ZombieKind): number => (kind === 'snowwind' ? SNOW_BALL : SAND_BALL);

/** 这块地面刷不刷风怪（用户定：沙漠里刷沙风怪、雪地里刷风雪怪）：雪块 → 风雪怪；沙子还得是沙漠群系才算——
 *  沙滩上也铺着沙子，那不算沙漠；别的地面返回 null（照旧刷普通僵尸）。x/z 是刷怪点的世界坐标 */
export function windKindFor(ground: number, x: number, z: number): ZombieKind | null {
  if (ground === SNOW) return 'snowwind';
  if (ground === SAND && biomeAt(Math.floor(x), Math.floor(z)) === 'desert') return 'sandwind';
  return null;
}

/** 玩家在不在风怪的 5×5×5 里：以怪为中心、每边 5 格的立方体（上下按两者脚底的高度差算，不到 2.5 格就算在） */
export function windSees(x: number, y: number, z: number, px: number, py: number, pz: number): boolean {
  const half = WIND.DETECT / 2;
  return Math.abs(px - x) < half && Math.abs(pz - z) < half && Math.abs(py - y) < half;
}

/** 风怪这一帧怎么动（沙风怪 / 风雪怪共用）。x/y/z 是怪的位置，px/py/pz 是玩家脚底；sees = 玩家这帧在不在它的 5×5×5 里；
 *  aggro / throwT 是它上一帧的状态（盯上了没有 / 离下一个球还有几秒）。
 *  返回：aggro = 这帧盯上了没有，throwT = 离下一个球还有几秒，throwNow = 这帧要扔球，
 *  yaw = 该朝哪边（脸朝着玩家），move = 沿着朝向走多快（+1 追上去、-1 倒退、0 站着不动）；没盯上时 yaw / move 不用看 */
export function windAct(
  x: number, y: number, z: number,
  px: number, py: number, pz: number,
  sees: boolean, aggro: boolean, throwT: number, dt: number,
): { yaw: number; move: number; aggro: boolean; throwT: number; throwNow: boolean } {
  if (!aggro) {
    if (!sees) return { yaw: 0, move: 0, aggro: false, throwT, throwNow: false };
    throwT = WIND.FIRST_THROW; // 刚发现玩家：缓一会儿再扔第一个球
  }
  const dist = Math.hypot(px - x, pz - z);
  // 玩家跑出普通僵尸的追击范围就放弃（回去瞎逛）；AI 自己定的，用户只说了发现距离和保持距离
  if (dist >= ZOMBIE.AGGRO) return { yaw: 0, move: 0, aggro: false, throwT, throwNow: false };
  throwT -= dt;
  const throwNow = throwT <= 0;
  if (throwNow) throwT = WIND.THROW_EVERY;
  // 保持距离：离玩家不到 3 格就倒退、超过 3 格就追上去，贴着 3 格上下半格以内站着不动
  const move = dist < WIND.KEEP_DIST - WIND.HOLD ? -1 : dist > WIND.KEEP_DIST + WIND.HOLD ? 1 : 0;
  return { yaw: Math.atan2(-(px - x), -(pz - z)), move, aggro: true, throwT, throwNow };
}

/** 风怪被打死掉什么（用户定）：5 个沙子 / 雪块 + 一本手册——对应球的做法还没学会时掉它专属的 DIY 手册（捡到直接学会那条配方），
 *  已经会了就改掉一本普通随机 DIY 手册（canDropManual = 还有方法能教才掉；manualId = 金色还是普通按概率定），都是 Mobs 现成的那两套 */
export function windLoot(
  kind: ZombieKind,
  hasLearned: (out: number) => boolean,
  canDropManual: () => boolean,
  manualId: () => number,
): [number, number][] {
  const snow = kind === 'snowwind';
  const ball = windBallOf(kind);
  const manual = hasLearned(ball) ? (canDropManual() ? manualId() : null) : BALL_MANUAL[ball];
  const out: [number, number][] = [[snow ? SNOW : SAND, WIND.DROP_COUNT]];
  if (manual !== null) out.push([manual, 1]);
  return out;
}
