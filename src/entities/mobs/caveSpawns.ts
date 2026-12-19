/** 天然矿洞持续刷怪（2026-12-19 用户定）— 玩家附近（CAVES.SPAWN_DIST 格内）的每个天然矿洞各自计时，
 *  每 50 秒刷 1 个普通僵尸、每 200 秒刷 1 个苦力怕，白天黑夜都刷。
 *  同一天从 Mobs.ts 原样挪到这里（那边卡在 500 行）：Mobs 每帧喊 tick、每秒喊 refresh，刷出来的怪直接推进 Mobs 那两张表；
 *  「玩家走近洞穴、把洞里原本就存着的怪放出来」那套（spawnCaveMobs）不在这，还在 Mobs.ts */

import * as THREE from 'three';
import { CAVES } from '../../config';
import { isSolid } from '../../world/blocks/Block';
import { World } from '../../world/World';
import { caveKey, inCavePlan, type CavePlan } from '../../world/terrain/caves';
import { Creeper } from './Creeper';
import { Zombie, ZombieKind } from './Zombie';

export class CaveSpawner {
  /** 每个洞的计时（秒），键 = 洞穴区块（caveKey）。只给玩家附近的洞留着，离开范围就删 */
  private timers = new Map<string, { zombie: number; creeper: number }>();
  /** 玩家附近的天然矿洞名单：每秒刷新一次（refresh），计时每帧走（tick） */
  private near: CavePlan[] = [];

  constructor(private world: World, private scene: THREE.Scene) {}

  /** 每帧：附近每个洞计时。到点时洞里的同类怪已经到了上限（普通僵尸 CAVES.CAVE_NORMAL_CAP、苦力怕 CAVES.CAVE_CREEPER_CAP）
   *  就先不刷，计时照样清零——洞穴怪不会被刷掉，不封顶在洞边挂机一会儿就堆满了。
   *  zombies / creepers 传 Mobs 自己那两张表进来：数洞里有几只、把新刷的推进去都用它 */
  tick(dt: number, px: number, pz: number, zombies: Zombie[], creepers: Creeper[]): void {
    if (this.near.length === 0) return;
    for (const plan of this.near) {
      if (this.world.getChunk(plan.cx, plan.cz)?.cave !== plan) continue; // 换过场景、名单还没刷新：这个洞已经不在了
      const t = this.timers.get(caveKey(plan))!;
      t.zombie += dt; t.creeper += dt;
      const inside = <T extends { x: number; y: number; z: number; dead: boolean }>(list: T[]): number =>
        list.filter((m) => !m.dead && inCavePlan(plan, m.x, m.y, m.z)).length;
      if (t.zombie >= CAVES.CAVE_ZOMBIE_EVERY) {
        t.zombie = 0;
        if (inside(zombies.filter((z) => z.kind === 'normal')) < CAVES.CAVE_NORMAL_CAP) this.spawnZombies(plan, 1, 'normal', px, pz, zombies, creepers);
      }
      if (t.creeper >= CAVES.CAVE_CREEPER_EVERY) {
        t.creeper = 0;
        if (inside(creepers) < CAVES.CAVE_CREEPER_CAP) {
          const spot = this.spot(plan, px, pz, zombies, creepers);
          if (spot) {
            const c = new Creeper(spot.x, plan.y0 + 0.05, spot.z);
            creepers.push(c);
            this.scene.add(c.group);
          }
        }
      }
    }
  }

  /** 每秒刷新一次「玩家附近的天然矿洞」名单：离开范围的洞计时作废，回来重新计 */
  refresh(px: number, pz: number): void {
    this.near = this.world.naturalCavesNear(px, pz, CAVES.SPAWN_DIST);
    const nearNow = new Set(this.near.map(caveKey));
    for (const key of [...this.timers.keys()]) if (!nearNow.has(key)) this.timers.delete(key);
    for (const plan of this.near) {
      const key = caveKey(plan);
      if (!this.timers.has(key)) this.timers.set(key, { zombie: 0, creeper: 0 });
    }
  }

  /** 在天然矿洞空腔地板上刷僵尸：每只挑一个离玩家尽量远的空位（见 spot），挑不出空位就少刷。
   *  洞里的计时到点（tick）和「玩家站在洞里时地面补刷的那部分」（Mobs.spawnMix）都走这里 */
  spawnZombies(plan: CavePlan, count: number, kind: ZombieKind, px: number, pz: number, zombies: Zombie[], creepers: Creeper[]): void {
    for (let n = 0; n < count; n++) {
      const spot = this.spot(plan, px, pz, zombies, creepers);
      if (!spot) break;
      const zomb = new Zombie(spot.x, plan.y0 + 0.05, spot.z, kind);
      zomb.inCave = true; // 洞里是暗的：血尸白天也不会化、不会被刷掉
      zombies.push(zomb);
      this.scene.add(zomb.group);
    }
  }

  /** 洞里挑一个刷怪点：空腔地板格里「头顶两格没被堵上、没有别的怪站着」的才算空位，
   *  再从离玩家最远的那一段里（距离不小于最远处的 CAVES.SPAWN_FAR_RATIO）随机挑一格——尽量别在玩家眼前凭空冒出来。
   *  一个空位都没有返回 null */
  private spot(
    plan: CavePlan, px: number, pz: number,
    zombies: { x: number; z: number; dead: boolean }[], creepers: { x: number; z: number; dead: boolean }[],
  ): { x: number; z: number } | null {
    const idx = (ix: number, iy: number, iz: number): number => (iy * plan.len + ix) * plan.wid + iz;
    const free: { x: number; z: number; d: number }[] = [];
    let far = 0;
    for (let ix = 0; ix < plan.len; ix++) {
      for (let iz = 0; iz < plan.wid; iz++) {
        if (!plan.interior[idx(ix, 0, iz)] || (plan.hgt >= 2 && !plan.interior[idx(ix, 1, iz)])) continue;
        const bx = plan.x0 + ix, bz = plan.z0 + iz;
        // 玩家后来在这格垒了方块，就不算空位
        if (isSolid(this.world.getBlock(bx, plan.y0, bz)) || isSolid(this.world.getBlock(bx, plan.y0 + 1, bz))) continue;
        const x = bx + 0.5, z = bz + 0.5;
        const taken = (m: { x: number; z: number; dead: boolean }): boolean => !m.dead && Math.abs(m.x - x) < 0.4 && Math.abs(m.z - z) < 0.4;
        if (zombies.some(taken) || creepers.some(taken)) continue;
        const d = (x - px) ** 2 + (z - pz) ** 2;
        free.push({ x, z, d });
        if (d > far) far = d;
      }
    }
    const farCells = free.filter((c) => c.d >= far * CAVES.SPAWN_FAR_RATIO);
    return farCells[Math.floor(Math.random() * farCells.length)] ?? null;
  }
}
