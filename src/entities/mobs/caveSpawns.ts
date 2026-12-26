/** 天然矿洞持续刷怪（2026-12-19 用户定）— 玩家附近（CAVES.SPAWN_DIST 格内）的每个天然矿洞各自计时，
 *  每 50 秒刷 1 个普通僵尸、每 200 秒刷 1 个苦力怕，白天黑夜都刷。
 *  2026-12-26 用户定：洞里和洞外附近都要刷——每个洞两套计时各走各的（节奏、上限用的是同一组数）：
 *  「洞里」刷在空腔地板上（2026-12-19 的老规矩，刷出来的算洞穴怪）；「洞外附近」刷在石丘外壳外 CAVES.NEAR_DIST 格以内的地面上
 *  （caves.ts 的 caveEdgeDist），刷出来的就是普通的地面僵尸 / 苦力怕（僵尸离远了照样被刷掉）。
 *  2026-12-19 从 Mobs.ts 原样挪到这里（那边卡在 500 行）：Mobs 每帧喊 tick、每秒喊 refresh，刷出来的怪直接推进 Mobs 那两张表；
 *  「玩家走近洞穴、把洞里原本就存着的怪放出来」那套（spawnCaveMobs）不在这，还在 Mobs.ts */

import * as THREE from 'three';
import { CAVES, CHUNK } from '../../config';
import { isLiquid, isSolid } from '../../world/blocks/Block';
import { World } from '../../world/World';
import { caveEdgeDist, caveKey, caveOuterRect, inCavePlan, nearCavePlan, type CavePlan } from '../../world/terrain/caves';
import { Creeper } from './Creeper';
import { Zombie, ZombieKind } from './Zombie';

type Mob = { x: number; y: number; z: number; dead: boolean };
/** 洞里、洞外附近各自的计时（秒） */
type Timers = { zombie: number; creeper: number };
/** 一个能站的格子：x / z 在格子正中，y 是脚底那一层 */
type Cell = { x: number; y: number; z: number };

export class CaveSpawner {
  /** 每个洞两套计时：in 洞里、out 洞外附近。键 = 洞穴区块（caveKey）。只给玩家附近的洞留着，离开范围就删 */
  private timers = new Map<string, { in: Timers; out: Timers }>();
  /** 玩家附近的天然矿洞名单：每秒刷新一次（refresh），计时每帧走（tick） */
  private near: CavePlan[] = [];

  constructor(private world: World, private scene: THREE.Scene) {}

  /** 每帧：附近每个洞，洞里、洞外附近各自计时。到点时那一侧的同类怪已经到了上限（普通僵尸 CAVES.CAVE_NORMAL_CAP、
   *  苦力怕 CAVES.CAVE_CREEPER_CAP）就先不刷，计时照样清零——洞里的怪不会被刷掉，不封顶在洞边挂机一会儿就堆满了。
   *  到点却找不到能站的空位，就过 CAVES.NEAR_RETRY 秒再找。
   *  zombies / creepers 传 Mobs 自己那两张表进来：数有几只、把新刷的推进去都用它 */
  tick(dt: number, px: number, pz: number, zombies: Zombie[], creepers: Creeper[]): void {
    if (this.near.length === 0) return;
    for (const plan of this.near) {
      if (this.world.getChunk(plan.cx, plan.cz)?.cave !== plan) continue; // 换过场景、名单还没刷新：这个洞已经不在了
      const t = this.timers.get(caveKey(plan))!;
      for (const inside of [true, false]) {
        const zt = inside ? t.in : t.out;
        zt.zombie += dt; zt.creeper += dt;
        if (zt.zombie >= CAVES.CAVE_ZOMBIE_EVERY) {
          zt.zombie = 0;
          if (this.count(plan, zombies.filter((z) => z.kind === 'normal'), inside) < CAVES.CAVE_NORMAL_CAP
              && !this.spawnZombies(plan, 1, 'normal', px, pz, zombies, creepers, inside)) {
            zt.zombie = CAVES.CAVE_ZOMBIE_EVERY - CAVES.NEAR_RETRY;
          }
        }
        if (zt.creeper >= CAVES.CAVE_CREEPER_EVERY) {
          zt.creeper = 0;
          if (this.count(plan, creepers, inside) < CAVES.CAVE_CREEPER_CAP) {
            const s = this.spot(plan, px, pz, zombies, creepers, inside);
            if (s) {
              const c = new Creeper(s.x, s.y + 0.05, s.z);
              creepers.push(c);
              this.scene.add(c.group);
            } else {
              zt.creeper = CAVES.CAVE_CREEPER_EVERY - CAVES.NEAR_RETRY;
            }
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
      if (!this.timers.has(key)) this.timers.set(key, { in: { zombie: 0, creeper: 0 }, out: { zombie: 0, creeper: 0 } });
    }
  }

  /** 在天然矿洞刷僵尸：每只挑一个离玩家尽量远的空位（见 spot），挑不出空位就少刷。返回至少刷出来一只没有。
   *  inside = true 刷在洞里空腔的地板上——洞里的计时到点（tick）和「玩家站在洞里时地面补刷的那部分」（Mobs.spawnMix）都走这里；
   *  inside = false 刷在洞外附近，只有洞外的计时到点走这里 */
  spawnZombies(plan: CavePlan, count: number, kind: ZombieKind, px: number, pz: number, zombies: Zombie[], creepers: Creeper[], inside = true): boolean {
    let spawned = 0;
    for (let n = 0; n < count; n++) {
      const s = this.spot(plan, px, pz, zombies, creepers, inside);
      if (!s) break;
      const zomb = new Zombie(s.x, s.y + 0.05, s.z, kind);
      zomb.inCave = inside; // 洞里是暗的：血尸白天也不会化、不会被刷掉。洞外的就是普通地面僵尸（Mobs.update 每帧按位置纠正这个标记）
      zombies.push(zomb);
      this.scene.add(zomb.group);
      spawned++;
    }
    return spawned > 0;
  }

  /** 这个洞的某一侧（洞里 / 洞外附近）活着几只怪：洞里按空腔范围算（inCavePlan）；
   *  洞外附近 = 离石丘外壳 CAVES.NEAR_DIST 格以内、但不在洞里的（石丘顶上站着的也算洞外） */
  private count(plan: CavePlan, list: Mob[], inside: boolean): number {
    return list.filter((m) => !m.dead && (inside
      ? inCavePlan(plan, m.x, m.y, m.z)
      : nearCavePlan(plan, m.x, m.z, CAVES.NEAR_DIST) && !inCavePlan(plan, m.x, m.y, m.z))).length;
  }

  /** 挑一个刷怪点：能站的格子里「没有别的怪站着」的才算空位，再从离玩家最远的那一段里
   *  （距离不小于最远处的 CAVES.SPAWN_FAR_RATIO）随机挑一格——尽量别在玩家眼前凭空冒出来。
   *  洞外的格子离玩家不到 CAVES.NEAR_PLAYER_DIST 的不要。一个空位都没有返回 null */
  private spot(plan: CavePlan, px: number, pz: number, zombies: Mob[], creepers: Mob[], inside: boolean): Cell | null {
    const free: (Cell & { d: number })[] = [];
    let far = 0;
    for (const c of inside ? this.insideCells(plan) : this.outsideCells(plan)) {
      const taken = (m: Mob): boolean => !m.dead && Math.abs(m.x - c.x) < 0.4 && Math.abs(m.y - c.y) < 1.5 && Math.abs(m.z - c.z) < 0.4;
      if (zombies.some(taken) || creepers.some(taken)) continue;
      const d = (c.x - px) ** 2 + (c.z - pz) ** 2;
      if (!inside && d < CAVES.NEAR_PLAYER_DIST ** 2) continue;
      free.push({ ...c, d });
      if (d > far) far = d;
    }
    const farCells = free.filter((c) => c.d >= far * CAVES.SPAWN_FAR_RATIO);
    return farCells[Math.floor(Math.random() * farCells.length)] ?? null;
  }

  /** 洞里能站的格子：空腔地板格（门底那一层）里「头顶两格没被堵上」的 */
  private insideCells(plan: CavePlan): Cell[] {
    const idx = (ix: number, iy: number, iz: number): number => (iy * plan.len + ix) * plan.wid + iz;
    const out: Cell[] = [];
    for (let ix = 0; ix < plan.len; ix++) {
      for (let iz = 0; iz < plan.wid; iz++) {
        if (!plan.interior[idx(ix, 0, iz)] || (plan.hgt >= 2 && !plan.interior[idx(ix, 1, iz)])) continue;
        const bx = plan.x0 + ix, bz = plan.z0 + iz;
        // 玩家后来在这格垒了方块，就不算空位
        if (isSolid(this.world.getBlock(bx, plan.y0, bz)) || isSolid(this.world.getBlock(bx, plan.y0 + 1, bz))) continue;
        out.push({ x: bx + 0.5, y: plan.y0, z: bz + 0.5 });
      }
    }
    return out;
  }

  /** 洞外附近能站的格子：石丘外壳外 CAVES.NEAR_DIST 格以内的每一列，找得到地面的（见 groundY） */
  private outsideCells(plan: CavePlan): Cell[] {
    const out: Cell[] = [];
    const r = caveOuterRect(plan);
    for (let bx = r.minX - CAVES.NEAR_DIST; bx <= r.maxX + CAVES.NEAR_DIST; bx++) {
      for (let bz = r.minZ - CAVES.NEAR_DIST; bz <= r.maxZ + CAVES.NEAR_DIST; bz++) {
        if (caveEdgeDist(plan, bx, bz) === 0) continue; // 石丘自己那一片：里面是洞、顶上是外壳，都不归洞外管
        const y = this.groundY(bx, bz, plan.y0);
        if (y !== null) out.push({ x: bx + 0.5, y, z: bz + 0.5 });
      }
    }
    return out;
  }

  /** (bx, bz) 这一列从门底往上 CAVES.NEAR_LOOK_UP 格往下扫，第一块站得上的地面（脚下是实心、上面两格空着、不是水）的 y；
   *  扫到门底往下 CAVES.NEAR_LOOK_DOWN 格还没有返回 null */
  private groundY(bx: number, bz: number, y0: number): number | null {
    for (let y = y0 + CAVES.NEAR_LOOK_UP; y >= y0 - CAVES.NEAR_LOOK_DOWN; y--) {
      if (y < 1 || y + 2 >= CHUNK.HEIGHT) continue;
      if (!isSolid(this.world.getBlock(bx, y - 1, bz))) continue;
      const feet = this.world.getBlock(bx, y, bz), head = this.world.getBlock(bx, y + 1, bz);
      if (isSolid(feet) || isSolid(head) || isLiquid(feet) || isLiquid(head)) continue;
      return y;
    }
    return null;
  }
}
