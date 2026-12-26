/** 苦力怕 — 天然矿洞里的绿皮怪：玩家走进它的攻击范围（MOB_ATTACK：横向 2.8×2.8、从脚底往上 3 格）
 *  就点燃，6 秒后爆炸（清掉 5×5×5 方块、里面的其它生物扣 10 点；炸不炸得到玩家也按那个攻击范围算，归 Game 判） */

import { MobSkin } from './MobSkin';
import * as THREE from 'three';
import { CREEPER } from '../../config';
import { rayHitBox } from '../objects/hitbox';
import { inMobAttackRange } from './attackRange';

const W = 0.62; // 碰撞宽
const H = 1.7;  // 碰撞高

export class Creeper {
  readonly group = new THREE.Group();
  hp = CREEPER.HP;
  dead = false;
  x: number; y: number; z: number;
  /** 自己的碰撞盒宽高（和 Zombie 一样摆成公开字段：沙球/雪球砸没砸中按它判，见 projectiles/Balls.ts） */
  readonly w = W;
  readonly h = H;
  /** 点燃剩余秒数；< 0 = 还没点燃 */
  fuse = -1;
  private t = 0;
  private yaw = 0;
  readonly fullHp=CREEPER.HP;
  private skin = new MobSkin(this.group,'creeper');

  constructor(x: number, y: number, z: number) {
    this.x = x; this.y = y; this.z = z;
    this.syncMesh();
  }

  /** 挨打：扣血；被打死就不爆炸 */
  hurt(dmg: number, _fromYaw?: number): void {
    this.skin.hit();
    this.hp -= dmg;
    if (this.hp <= 0) this.dead = true;
  }

  /** 每帧：玩家走进攻击范围就点燃，6 秒后返回 true（该爆炸了）。
   *  px/py/pz 是玩家脚底的位置；点燃和炸到玩家使用同一个范围。 */
  update(dt: number, px: number, py: number, pz: number): boolean {
    if (this.dead) return false;
    this.t += dt;
    this.skin.update(this.t,dt,0,this.fuse>=0);
    if (this.fuse < 0) {
      const near = inMobAttackRange(this.x, this.y, this.z, px, py, pz);
      if (near) {
        this.fuse = CREEPER.FUSE_SECONDS;
        this.yaw = Math.atan2(-(px - this.x), -(pz - this.z)); // 点燃后盯着玩家
      }
    } else {
      this.fuse -= dt;
      if (this.fuse <= 0) return true;
    }
    this.syncMesh();
    return false;
  }

  private syncMesh(): void {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.yaw;
    // 点燃后一胀一缩地闪，提醒玩家要炸了
    const swell = this.fuse >= 0 ? 1 + Math.sin(this.t * 18) * 0.08 : 1;
    this.group.scale.setScalar(swell);
  }
}

/** 射线打苦力怕 */
export function rayHitCreeper(
  creepers: Creeper[],
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxDist: number,
): { creeper: Creeper; dist: number } | null {
  const r = rayHitBox(creepers, W, H, ox, oy, oz, dx, dy, dz, maxDist);
  return r ? { creeper: r.target, dist: r.dist } : null;
}
