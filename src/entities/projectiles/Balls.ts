/** 沙球 / 雪球 — 直着飞的小球（2026-12-19 用户定）：没有重力、一直向前，飞满 10 秒就消失，撞到实心方块也碎。
 *  沙风怪 / 风雪怪按 WIND.THROW_EVERY 的间隔朝玩家扔一个：沙球扣 1 颗心，雪球扣半颗心 + 3 秒内移速减半（扣血和减速归 Game，见 update 的 onHitPlayer）；
 *  玩家手里拿着球按 P 也能扔：砸中僵尸之类的怪物（僵尸一族 + 苦力怕）扣 5 点。
 *  怪扔的球只认玩家，玩家扔的球只认怪——两边对不上，不会自己砸自己 */

import * as THREE from 'three';
import { PLAYER, WIND } from '../../config';
import { BLOCKS, SAND_BALL, SNOW_BALL, isSolid, isWindBall } from '../../world/blocks/Block';
import { World } from '../../world/World';
import { PlayerBody } from '../../player/motion/Physics';
import { Controller } from '../../player/motion/Controller';
import { Inventory } from '../../player/Inventory';
import { Hud } from '../../ui/hud/Hud';
import { Mobs } from '../mobs/Mobs';
import { Zombie, ZOMBIE_NAMES } from '../mobs/Zombie';
import { windBallOf } from '../mobs/wind';

/** 能被球砸的怪（僵尸一族和苦力怕都是这个样子；动物不算怪，不挨球） */
interface Hittable {
  x: number; y: number; z: number;
  w: number; h: number;
  group: THREE.Group;
  hp: number;
  dead: boolean;
}

interface Flying {
  kind: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  left: number;        // 还能飞几秒（≤ 0 = 该收走了）
  fromPlayer: boolean; // 玩家扔的只打怪；怪扔的只打玩家
  mesh: THREE.Mesh;
}

/** 球的颜色：沙黄 / 雪白（图标和风怪的两只手是同一组颜色） */
const BALL_COLOR: Record<number, number> = { [SAND_BALL]: 0xd9c27a, [SNOW_BALL]: 0xf4f8ff };
/** 球的形状全场共用一份，每种球一个材质（球有来有回，不每次新建、不用每次销毁） */
const BALL_GEO = new THREE.SphereGeometry(WIND.BALL_SIZE, 8, 6);
const BALL_MAT: Record<number, THREE.MeshLambertMaterial> = {
  [SAND_BALL]: new THREE.MeshLambertMaterial({ color: BALL_COLOR[SAND_BALL] }),
  [SNOW_BALL]: new THREE.MeshLambertMaterial({ color: BALL_COLOR[SNOW_BALL] }),
};

export class Balls {
  private flying: Flying[] = [];

  constructor(
    private scene: THREE.Scene,
    private mobs: Mobs,
    /** 玩家扔的球砸中怪了：给玩家看的提示 */
    private onHitMob: (msg: string) => void,
  ) {}

  /** 手里拿着沙球/雪球时按 P 扔出去；返回 true 表示这帧的攻击输入被它接管（不出拳、不挖方块） */
  handleInput(controller: Controller, inventory: Inventory, slot: number, body: PlayerBody, hud: Hud): boolean {
    const held = inventory.hotbar[slot];
    if (!held || !isWindBall(held.id)) return false;
    if (controller.take('mine')) {
      this.throwFromPlayer(held.id, body);
      if (!inventory.infinite) {
        held.count--;
        if (held.count <= 0) inventory.hotbar[slot] = null;
      }
      hud.showMessage(`${BLOCKS[held.id].cn}扔出去了！`, 0.6);
    }
    return true;
  }

  /** 玩家扔：从眼睛朝看的方向直着飞出去 */
  private throwFromPlayer(kind: number, body: PlayerBody): void {
    const cp = Math.cos(body.pitch);
    this.launch(kind, body.x, body.y + PLAYER.EYE, body.z,
      -Math.sin(body.yaw) * cp, Math.sin(body.pitch), -Math.cos(body.yaw) * cp, true);
  }

  /** 风怪到点扔球：z 是扔球的怪（沙风怪扔沙球、风雪怪扔雪球），px/py/pz 是玩家脚底的位置——球从怪的手飞向玩家胸口。
   *  x/y/z 传怪自己的位置，不用再读怪身上的字段 */
  throwFromMob(z: Zombie, px: number, py: number, pz: number): void {
    const ox = z.x, oy = z.y + WIND.HAND_HEIGHT, oz = z.z;
    const tx = px, ty = py + PLAYER.HEIGHT / 2, tz = pz;
    const len = Math.hypot(tx - ox, ty - oy, tz - oz) || 1;
    this.launch(windBallOf(z.kind), ox, oy, oz, (tx - ox) / len, (ty - oy) / len, (tz - oz) / len, false);
  }

  /** 朝 (dx,dy,dz) 方向放一个球出来（方向要归一化）；速度是玩家走路速度的 WIND.BALL_SPEED_MULT 倍 */
  private launch(kind: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, fromPlayer: boolean): void {
    if (!BALL_MAT[kind]) return; // 不认识的球不扔
    const mesh = new THREE.Mesh(BALL_GEO, BALL_MAT[kind]);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    const speed = PLAYER.SPEED * WIND.BALL_SPEED_MULT;
    this.flying.push({ kind, x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, left: WIND.BALL_LIFE, fromPlayer, mesh });
  }

  /** 每帧：球直着往前飞（分小步推进，飞得快，一步迈太大会从人身上穿过去）；撞到实心方块、砸中目标、飞满时间、掉出世界，哪个先来就消失。
   *  body = 玩家（怪扔的球拿它判砸没砸中，砸中了喊 onHitPlayer）；没有玩家时球照飞、只是打不到人 */
  update(dt: number, world: World, body: PlayerBody | null, onHitPlayer: (kind: number) => void): void {
    for (const p of this.flying) {
      for (let remaining = dt; remaining > 0 && p.left > 0;) {
        const step = Math.min(remaining, WIND.BALL_STEP);
        remaining -= step;
        p.left -= step;
        p.x += p.vx * step; p.y += p.vy * step; p.z += p.vz * step;
        if (p.y < 0 || p.left <= 0) { p.left = -1; break; }
        if (isSolid(world.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))) { p.left = -1; break; }
        if (p.fromPlayer) {
          const m = this.hitMob(p);
          if (!m) continue;
          m.hp -= WIND.BALL_DMG;
          if (m.hp <= 0) m.dead = true; // 打死了由 Mobs 下一帧收走、掉东西（和药水瓶砸死一样）
          this.onHitMob(`${m instanceof Zombie ? ZOMBIE_NAMES[m.kind] : '苦力怕'}被球砸中，扣了 ${WIND.BALL_DMG} 点血`);
          p.left = -1;
        } else if (body && this.hitPlayer(p, body)) {
          onHitPlayer(p.kind);
          p.left = -1;
        }
      }
      if (p.left > 0) {
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.x += dt * 12;
      }
    }
    for (const p of this.flying) if (p.left <= 0) this.scene.remove(p.mesh);
    this.flying = this.flying.filter((p) => p.left > 0);
  }

  /** 换场景：天上的球全收走 */
  clear(): void {
    for (const p of this.flying) this.scene.remove(p.mesh);
    this.flying = [];
  }

  /** 玩家扔的球砸没砸中怪：只认僵尸一族和苦力怕，按怪自己的碰撞盒算，横向放宽半个球 */
  private hitMob(p: Flying): Hittable | null {
    const pad = WIND.BALL_SIZE * 0.5;
    for (const m of [...this.mobs.zombies, ...this.mobs.creepers]) {
      if (m.dead) continue;
      const half = (m.w * m.group.scale.x) / 2 + pad;
      if (Math.abs(p.x - m.x) < half && Math.abs(p.z - m.z) < half
        && p.y >= m.y && p.y <= m.y + m.h * m.group.scale.y) return m;
    }
    return null;
  }

  /** 怪扔的球砸没砸中玩家：按玩家整个身子的盒子算（宽 PLAYER.WIDTH、高 PLAYER.HEIGHT，从脚底往上），横向放宽半个球 */
  private hitPlayer(p: Flying, body: PlayerBody): boolean {
    const half = PLAYER.WIDTH / 2 + WIND.BALL_SIZE * 0.5;
    return Math.abs(p.x - body.x) < half && Math.abs(p.z - body.z) < half
      && p.y >= body.y && p.y <= body.y + PLAYER.HEIGHT;
  }
}
