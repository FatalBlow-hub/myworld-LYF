/** 植物大战僵尸·BOSS 逻辑 — 机甲/飞碟/僵王 的站桩行为与登场判定
 *
 *  2026-12-04 全局改动：僵王（机甲/狂野僵王）每 10 秒只召唤普通/路障/木桶僵尸，
 *  每 50 秒喷一颗腐败球；气球僵尸在外星/狂野/伦敦/西安世界一律换成普通僵尸（engine 处理）。
 *  2026-12-05：伦敦/西安不再有 BOSS 关（西安跪射 BOSS 已下线），这里只剩飞碟和两种僵王。 */

import {
  ROWS, COLS, ZOMBIES, ZKind,
  MECH_SUMMON_EVERY, MECH_BALL_EVERY, MECH_ROW_EVERY, MECH_POOL, BALL_HP,
  MECH_ARRIVE, UFO_SUMMON, UFO_BIKE_EVERY,
} from './data';
import type { PvzSim, Zombie } from './engine';

const BOSS_KINDS = new Set<ZKind>(['ufo', 'mech', 'wmech']);
export const isBossKind = (k: ZKind): boolean => BOSS_KINDS.has(k);

/** BOSS 登场：外星飞碟 3 秒降临；机甲/僵王 60 秒登场（登场后第一波再等 60 秒） */
export function maybeSpawnBoss(sim: PvzSim): void {
  if (!sim.level.boss) return;
  if (sim.zombies.some((z) => isBossKind(z.kind))) return;
  const arrive = sim.alien ? 3 : MECH_ARRIVE;
  if (sim.elapsed < arrive) return;
  if (sim.alien) {
    const u = sim.spawnZombie('ufo', ROWS - 2);
    u.x = COLS - 0.6;
    sim.pushLog('外星飞碟降临了！');
    return;
  }
  const m = sim.spawnZombie(sim.wild ? 'wmech' : 'mech', 2);
  m.x = COLS - 0.4; m.summonT = MECH_SUMMON_EVERY; m.ballT = MECH_BALL_EVERY; m.rowT = MECH_ROW_EVERY;
  sim.pushLog('腐败机甲登场了！');
}

/** BOSS 每帧行为：召唤/喷球/换行；站桩不吃不走 */
export function tickBossZombie(sim: PvzSim, z: Zombie, dt: number): void {
  if (z.kind === 'ufo') {
    z.summonT = (z.summonT ?? UFO_SUMMON) - dt;
    z.ballT = (z.ballT ?? UFO_BIKE_EVERY) - dt;
    z.rowT = (z.rowT ?? 5) - dt;
    if (z.summonT <= 0) {
      z.summonT = UFO_SUMMON;
      const pool: ZKind[] = ['basic', 'cone', 'white', 'bucket']; // 气球在外星世界已全局替换成普通僵尸
      sim.spawnZombie(pool[Math.floor(Math.random() * pool.length)], z.row);
      sim.pushLog('飞碟召唤了一只僵尸！');
    }
    if (z.ballT <= 0) { // 百车向前：一列悬浮自行车
      z.ballT = UFO_BIKE_EVERY;
      for (let r = 0; r < ROWS; r++) sim.spawnZombie('bike', r);
      sim.pushLog('百车向前！一整列悬浮自行车杀过来了！');
    }
    if (z.rowT <= 0) { z.rowT = 5; z.row = ROWS - 1 - Math.floor(Math.random() * 3); } // 只在最后3排换行
    return;
  }
  // 僵王（机甲/狂野僵王）：每10秒召唤普通/路障/木桶，每50秒喷腐败球，10秒换行
  z.summonT = (z.summonT ?? MECH_SUMMON_EVERY) - dt;
  z.ballT = (z.ballT ?? MECH_BALL_EVERY) - dt;
  z.rowT = (z.rowT ?? MECH_ROW_EVERY) - dt;
  if (z.summonT <= 0) {
    z.summonT = MECH_SUMMON_EVERY;
    const k = MECH_POOL[Math.floor(Math.random() * MECH_POOL.length)];
    sim.spawnZombie(k);
    sim.pushLog(`僵王召唤了${ZOMBIES[k].cn}！`);
  }
  if (z.ballT <= 0) {
    z.ballT = MECH_BALL_EVERY;
    sim.balls.push({ row: z.row, x: z.x, hp: BALL_HP });
    sim.pushLog('僵王喷出腐败球！');
  }
  if (z.rowT <= 0) { z.rowT = MECH_ROW_EVERY; z.row = Math.floor(Math.random() * ROWS); }
}
