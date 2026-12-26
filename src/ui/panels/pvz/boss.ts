/** 植物大战僵尸·BOSS 逻辑 — 机甲/飞碟/僵王/翡翠之船 的站桩行为与登场判定
 *
 *  2026-12-04 全局改动：僵王（机甲/狂野僵王）每 10 秒只召唤普通/路障/木桶僵尸，
 *  每 50 秒喷一颗腐败球；气球僵尸在外星/狂野/伦敦/西安世界一律换成普通僵尸（engine 处理）。
 *  2026-12-05：伦敦/西安不再有 BOSS 关（西安跪射 BOSS 已下线），这里只剩飞碟和两种僵王。
 *  2026-12-13：翡翠之城的 BOSS 换成「翡翠之船」——行为同飞碟，45 秒行动一次（千巨向前 + 随机召唤任何一个僵尸）。 */

import {
  ROWS, COLS, ZOMBIES, ZKind,
  MECH_SUMMON_EVERY, MECH_BALL_EVERY, MECH_ROW_EVERY, MECH_POOL, BALL_HP,
  MECH_ARRIVE, UFO_SUMMON, UFO_BIKE_EVERY,
} from './data';
import { JADE_SHIP_ARRIVE, JADE_SHIP_ACT_EVERY, JADE_SHIP_GIANTS, JADE_SHIP_ROW_EVERY } from './jade-data';
import type { PvzSim, Zombie } from './engine';

const BOSS_KINDS = new Set<ZKind>(['ufo', 'mech', 'wmech', 'jship']); // jship = 翡翠之城的翡翠之船（见 tickBossZombie）
export const isBossKind = (k: ZKind): boolean => BOSS_KINDS.has(k);

/** 翡翠之船随机召唤的池子：僵尸表里除 BOSS 以外的全部种类，哪个世界的都算（刷出来照旧按翡翠之城换皮：
 *  普通→淡绿普通、路障→药水法师……）。从表里现取，以后加新僵尸不用来这里补 */
const JADE_SHIP_POOL: ZKind[] = (Object.keys(ZOMBIES) as ZKind[]).filter((k) => !BOSS_KINDS.has(k));

/** BOSS 登场：外星飞碟 3 秒降临；翡翠之船 20 秒驶来；机甲/僵王 60 秒登场（登场后第一波再等 60 秒） */
export function maybeSpawnBoss(sim: PvzSim): void {
  if (!sim.level.boss) return;
  if (sim.zombies.some((z) => isBossKind(z.kind))) return;
  const arrive = sim.jade ? JADE_SHIP_ARRIVE : sim.alien ? 3 : MECH_ARRIVE;
  if (sim.elapsed < arrive) return;
  if (sim.alien) {
    const u = sim.spawnZombie('ufo', ROWS - 2);
    u.x = COLS - 0.6;
    sim.pushLog('外星飞碟降临了！');
    return;
  }
  if (sim.jade) {
    const s = sim.spawnZombie('jship', ROWS - 2);
    s.x = COLS - 0.6; s.summonT = JADE_SHIP_ACT_EVERY; // 第一次行动在驶来 45 秒后
    sim.pushLog('翡翠之船驶来了！');
    return;
  }
  const m = sim.spawnZombie(sim.wild ? 'wmech' : 'mech', 2);
  m.x = COLS - 0.4; m.summonT = MECH_SUMMON_EVERY; m.ballT = MECH_BALL_EVERY; m.rowT = MECH_ROW_EVERY;
  sim.pushLog('腐败机甲登场了！');
}

/** 限伤按对局时间刷新。连续电击能暂停首领行动，但不能让限伤额度永久用尽。 */
export function tickDamageWindow(z: Zombie, dt: number): void {
  if (z.kind !== 'ufo' && z.kind !== 'jship') return;
  z.dmgT = (z.dmgT ?? 1) - dt;
  if (z.dmgT <= 1e-9) {
    z.dmgT = 1 + (Math.min(0, z.dmgT) % 1);
    z.dmgAcc = 0;
  }
}

/** BOSS 每帧行为：召唤/喷球/换行；站桩不吃不走 */
export function tickBossZombie(sim: PvzSim, z: Zombie, dt: number): void {
  if (z.kind === 'jship') {
    // 翡翠之船：照飞碟的那一套（限伤额度的 1 秒窗口、每 5 秒在后三排换行），但 45 秒才行动一次。
    // 一行动 = 千巨向前（五排各一个巨人）+ 随机召唤一只僵尸（哪一种都有可能，落在船自己这一排）
    z.rowT = (z.rowT ?? JADE_SHIP_ROW_EVERY) - dt;
    z.summonT = (z.summonT ?? JADE_SHIP_ACT_EVERY) - dt;
    if (z.rowT <= 0) { z.rowT = JADE_SHIP_ROW_EVERY; z.row = ROWS - 1 - Math.floor(Math.random() * 3); }
    if (z.summonT <= 0) {
      z.summonT = JADE_SHIP_ACT_EVERY;
      for (let i = 0; i < JADE_SHIP_GIANTS; i++) sim.spawnZombie('white', i % ROWS); // 千巨向前：一排一个（数字大过排数就从头再排一轮）；关卡表的 white 刷出来是翡翠之城的巨人僵尸
      sim.pushLog(`千巨向前！${JADE_SHIP_GIANTS} 个巨人僵尸冲过来了！`);
      const k = JADE_SHIP_POOL[Math.floor(Math.random() * JADE_SHIP_POOL.length)];
      const s = sim.spawnZombie(k, z.row);
      sim.pushLog(`翡翠之船召唤了${ZOMBIES[s.kind].cn}！`);
    }
    return;
  }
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
    const s = sim.spawnZombie(k); // 刷出来可能换过皮（伦敦/西安/翡翠之城），播报按换完皮的名字写
    sim.pushLog(`僵王召唤了${ZOMBIES[s.kind].cn}！`);
  }
  if (z.ballT <= 0) {
    z.ballT = MECH_BALL_EVERY;
    sim.balls.push({ row: z.row, x: z.x, hp: BALL_HP });
    sim.pushLog('僵王喷出腐败球！');
  }
  if (z.rowT <= 0) { z.rowT = MECH_ROW_EVERY; z.row = Math.floor(Math.random() * ROWS); }
}
