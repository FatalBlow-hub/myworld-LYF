/** 僵尸 — 绿皮怪：平时瞎逛，走近了会追玩家，贴脸就挠人；死了掉肉。
 *  夜里还出几种特殊怪：血尸（跑得快打得疼）、星空尸（3 秒瞬移、会发光）、
 *  腐败人（黑夜最后 10 秒出现，站着不动吐腐败老鼠）；老鼠血少跑得快。
 *  2026-12-19 起还有两种风怪（沙风怪 / 风雪怪）：龙卷风身体，不挠人，隔着 3 格扔球——逻辑在 wind.ts，模型在 windMesh.ts */

import * as THREE from 'three';
import { BLOODZOMBIE, CORRUPT, GHOST, PLAYER, POTION, RAT, STARZOMBIE, WIND, ZOMBIE } from '../../config';
import { AIR, isSolid, LAVA, SLOW_NET, WATER } from '../../world/blocks/Block';
import { World } from '../../world/World';
import { heightAt } from '../../world/terrain/TerrainGen';
import { collidesAABB, stepWalk } from '../../player/motion/Physics';
import { rayHitBox } from '../objects/hitbox';
import { TimedEffects } from '../../player/stats/TimedEffects';
import { inMobAttackRange, meleeVisible } from './attackRange';
import { isWindKind, windAct, windKindFor, windSees } from './wind';
import { MobSkin } from './MobSkin';

const W = 0.7;  // 人形身体宽
const H = 1.8;  // 人形身高（和玩家一样高）
const RAT_W = 0.6; // 老鼠长（小个子，趴地上跑）
const RAT_H = 0.4;

/** 八种僵尸：normal 白天也刷；blood/star 只有黑夜出没天亮就消失；
 *  corrupt 黑夜尾巴上出现但出现了就不走；rat 是腐败人吐的小老鼠；
 *  ghost 是灵魂虚空里的幽灵鬼：半透明的发光小床单，飘着走；
 *  sandwind / snowwind 是沙漠 / 雪地里的风怪（不挠人，扔球） */
export type ZombieKind = 'normal' | 'blood' | 'star' | 'corrupt' | 'rat' | 'ghost' | 'sandwind' | 'snowwind';

/** 每种僵尸的中文名（提示文案用，别在业务里写三元链） */
export const ZOMBIE_NAMES: Record<ZombieKind, string> = {
  normal: '僵尸',
  blood: '血尸',
  star: '星空尸',
  corrupt: '腐败人',
  rat: '腐败老鼠',
  ghost: '幽灵鬼',
  sandwind: '沙风怪',
  snowwind: '风雪怪',
};

/** 每种僵尸的数值表：血/星空尸只活一个晚上，数值写在配置里 */
const KIND_STATS: Record<ZombieKind, { speed: number; damage: number; hp: number }> = {
  normal: { speed: ZOMBIE.SPEED, damage: ZOMBIE.DAMAGE, hp: ZOMBIE.HP },
  blood: { speed: BLOODZOMBIE.SPEED, damage: BLOODZOMBIE.DAMAGE, hp: BLOODZOMBIE.HP },
  star: { speed: 0, damage: STARZOMBIE.DAMAGE, hp: STARZOMBIE.HP },
  corrupt: { speed: 0, damage: 0, hp: CORRUPT.HP },   // 不走路不挠人，只会吐老鼠
  rat: { speed: RAT.SPEED, damage: ZOMBIE.DAMAGE, hp: RAT.HP },
  ghost: { speed: GHOST.SPEED, damage: GHOST.DAMAGE, hp: GHOST.HP },
  // 风怪：走路速度跟普通僵尸一样，血量是它的 WIND.HP_MULT 倍（2026-12-19 用户先说和僵尸一样、当晚改成 5 倍）；
  // 不贴身挠人所以伤害是 0——它打人靠扔球（球的伤害在 config.WIND）
  sandwind: { speed: ZOMBIE.SPEED, damage: 0, hp: ZOMBIE.HP * WIND.HP_MULT },
  snowwind: { speed: ZOMBIE.SPEED, damage: 0, hp: ZOMBIE.HP * WIND.HP_MULT },
};

export class Zombie {
  readonly group = new THREE.Group();
  /** 哪种僵尸：normal 白天也刷，blood/star/corrupt/rat 是黑夜特殊怪，sandwind/snowwind 是沙漠/雪地里的风怪 */
  readonly kind: ZombieKind;
  readonly usesZombieReach: boolean;
  /** 挠一下扣玩家多少血（血尸更疼，星空尸/老鼠和普通一样，腐败人和风怪不挠人） */
  readonly damage: number;
  /** 自己的碰撞盒宽高：老鼠比人小一圈 */
  readonly w: number;
  readonly h: number;
  private speed: number;
  hp: number;
  dead = false;
  x: number; y: number; z: number;
  private vy = 0;
  private yaw = Math.random() * Math.PI * 2;
  private wanderT = 0;
  private attackT = 0;
  private windupT = 0;
  private recoilT = 0;
  private recoilYaw = 0;
  private field = false;
  get windingUp(): boolean { return this.windupT > 0; }
  private tpT = 0; // 星空尸瞬移倒计时
  summonT = 0;     // 腐败人吐老鼠倒计时（归 Mobs 管）
  private lifeT: number; // 腐败人寿命：出来 100 秒就自己消失
  /** 挑战房的怪：打死了不掉任何东西 */
  noLoot = false;
  /** 寿终正寝（自己烂掉）：dead 了但不清掉落——毒死/打死才掉东西 */
  silent = false;
  /** 挑战房/竞技场里刷出来的怪：白天不化（不受黑夜限制） */
  inChallenge = false;
  /** 洞穴里刷出来的怪：洞里没有日光，血尸/星空尸白天也不化，也不会被刷掉。
   *  走出洞口以后 Mobs 会把它改回 false，当普通地面僵尸管（2026-12-19 起） */
  inCave = false;
  /** 幻药瓶减速倒计时：>0 时速度减半 */
  slowT = 0;
  frozenT = 0;
  /** 踩到柳条陷阱被禁锢的剩余秒数（>0 时原地不动） */
  trapT = 0;
  private roped = false;
  /** 连续被打断了几次（挨打、抬手到一半被绳索拴住都算）；打出一下就清零 */
  private interrupts = 0;
  /** 这一次攻击免疫打断：连续被打断 ZOMBIE.INTERRUPTS_TO_ARMOR 次之后的那一下（2026-12-26 用户定） */
  private windupArmored = false;
  /** 刚挣脱绳索：Mobs 看到就去提示玩家，看完清掉 */
  brokeFree = false;
  /** 被牵引绳索拴住了：不挠人，离主人超过 3 格就跟着走（2026-11-01 设定）。
   *  2026-12-26 用户定：拴着的怪挨玩家的打会自己挣脱（见 hurt）；抬手到一半被拴住算一次打断；
   *  免疫打断的那一下正在出的时候拴不住——不然拴一下打一下、再拴一下，怪永远出手不了 */
  get leashed(): boolean { return this.roped; }
  set leashed(on: boolean) {
    if (on === this.roped) return;
    if (on && this.unstoppable) return;
    this.roped = on;
    if (on && this.windingUp) this.interruptWindup();
  }
  /** 正在出免疫打断的那一下：挨打拴不住也打不断，只能躲开或挡住 */
  get unstoppable(): boolean { return this.windingUp && this.windupArmored; }
  /** 中的毒：每 every 秒扣 dmg 血，还剩 left 秒 */
  private poisons = new TimedEffects();
  /** 幽灵鬼的漂浮相位：每只错开一点，飘起来不会齐刷刷 */
  private hoverT = Math.random() * 6;
  /** 风怪（沙风怪 / 风雪怪）：windAggro = 已经盯上玩家了（发现之后一直追到玩家跑远）；
   *  windThrowT = 离下一个球还有几秒；windThrow = 这一帧要扔球——Mobs 看到这个旗子就去扔（球归 Balls 管） */
  windAggro = false;
  windThrowT = 0;
  windThrow = false;
  private skin:MobSkin;
  readonly fullHp:number;
  private frame=0;
  get warning() {
    if(this.leashed||this.dead||this.frozenT>0||this.trapT>0)return '';
    if(isWindKind(this.kind))return this.windAggro && this.windThrowT<.68?'投掷':'';
    if(this.kind==='corrupt')return this.summonT<.7?'召唤':'';
    if (this.windingUp) return this.windupArmored ? '不可打断' : '即将攻击';
    if(this.kind==='star'&&this.tpT<.45)return '瞬移';
    return !this.field && this.attackT < ZOMBIE.WINDUP ? '近身危险' : '';
  }

  constructor(x: number, y: number, z: number, kind: ZombieKind = 'normal') {
    this.x = x; this.y = y; this.z = z;
    this.kind = kind;
    this.usesZombieReach = kind === 'normal' || kind === 'blood' || kind === 'star';
    const s = KIND_STATS[kind];
    this.speed = s.speed;
    this.damage = s.damage;
    this.fullHp=this.hp = s.hp;
    this.w = kind === 'rat' ? RAT_W : W;
    this.h = kind === 'rat' ? RAT_H : H;
    this.lifeT = kind === 'corrupt' ? CORRUPT.LIVE_SECONDS : Infinity;
    this.skin=new MobSkin(this.group,kind);
    this.syncMesh();
  }

  /** 挨打：扣血 + 被打退一点 */
  hurt(dmg: number, fromYaw: number): void {
    this.skin.hit();
    // 拴着的怪挨了玩家的打：自己把绳子挣开（2026-12-26 用户定，以前能拴住了慢慢打、白拿掉落物）
    if (this.roped) { this.roped = false; this.brokeFree = true; }
    // 已经举起的手被打断，下一次攻击必须重新准备；连续被打断够次数后的那一下不打断
    if (this.windingUp && !this.windupArmored) this.interruptWindup();
    this.hp -= dmg;
    if (this.field) {
      this.recoilT = ZOMBIE.RECOIL_TIME;
      this.recoilYaw = fromYaw;
    } else {
      this.x -= Math.sin(fromYaw) * ZOMBIE.KNOCKBACK;
      this.z -= Math.cos(fromYaw) * ZOMBIE.KNOCKBACK;
    }
    this.vy = 4;
    if (this.hp <= 0) this.dead = true;
  }

  /** 分帧击退，两轴分别试碰撞，靠墙时只沿墙滑动。 */
  private recoil(dt: number, world: World): void {
    const before = this.recoilT / ZOMBIE.RECOIL_TIME;
    this.recoilT = Math.max(0, this.recoilT - dt);
    const after = this.recoilT / ZOMBIE.RECOIL_TIME;
    const step = ZOMBIE.KNOCKBACK * (before * before - after * after);
    const nx = this.x - Math.sin(this.recoilYaw) * step;
    const nz = this.z - Math.cos(this.recoilYaw) * step;
    if (!collidesAABB(world, nx, this.y, this.z, this.w, this.h)) this.x = nx;
    if (!collidesAABB(world, this.x, this.y, nz, this.w, this.h)) this.z = nz;
  }

  /** 中药水毒：每 every 秒扣 dmg，持续 dur 秒 */
  addPoison(dmg: number, every: number, dur: number): void {
    this.poisons.add(dmg, every, dur);
  }

  /** 每帧追踪玩家，返回这一帧是否命中。py 是目标脚底的高度。 */
  update(dt: number, world: World, px: number, py: number, pz: number, hostile = true, field = false): boolean {
    this.frame=dt;
    this.field = field;
    if (!field || this.frozenT > 0 || this.trapT > 0) this.recoilT = 0;
    if (!field || !hostile || this.leashed || this.frozenT > 0 || this.trapT > 0) this.windupT = 0;
    this.wanderT -= dt;
    this.attackT -= dt;
    this.hoverT += dt;
    this.windThrow = false; // 扔球的旗子只管一帧（Mobs 上一帧已经看过了）
    this.slowT = Math.max(0, this.slowT - dt);
    this.frozenT = Math.max(0, this.frozenT - dt);
    this.trapT = Math.max(0, this.trapT - dt);
    // 毒发：每种的毒自己数秒，毒死了正常掉东西
    this.poisons.update(dt, (amount) => {
      this.hp = Math.max(0, this.hp - amount);
      if (this.hp <= 0) this.dead = true;
    });
    // 踩到/泡进岩浆：每秒掉 3 血（岩浆是防御僵尸用的）
    if (world.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)) === LAVA) {
      this.hp = Math.max(0, this.hp - 3 * dt);
      if (this.hp <= 0) this.dead = true;
    }
    if (this.dead) { this.syncMesh(); return false; }
    if (this.frozenT > 0) { this.vy = 0; this.syncMesh(); return false; }
    if (this.trapT > 0) { this.vy = 0; this.syncMesh(); return false; } // 柳条陷阱：原地困住
    const recoiling = this.recoilT > 0;
    if (recoiling) this.recoil(dt, world);
    // 幻药瓶砸中 / 踩进减速网范围：走路慢一半（2026-11-01 设定减速网）
    const speed = this.speed * (this.slowT > 0 || this.nearNet(world) ? POTION.SLOW.mult : 1);
    const ddx = px - this.x;
    const ddz = pz - this.z;
    const dist = Math.hypot(ddx, ddz);

    if (isWindKind(this.kind) && !this.leashed) {
      // 风怪不贴身挠人：盯着玩家、保持 3 格、按 WIND.THROW_EVERY 的间隔扔球（逻辑在 wind.ts）。被绳索拴住的走下面「跟着主人走」那条
      this.actWind(world, px, py, pz, speed, dt, hostile);
    } else if (this.kind === 'star') {
      // 星空尸没有速度不会走路：看到玩家就每 3 秒瞬移到他身边（被拴住时也照瞬移，算跟着主人走）
      if ((hostile || this.leashed) && dist < STARZOMBIE.AGGRO) {
        this.tpT -= dt;
        if (this.tpT <= 0 && !this.windingUp) {
          this.tpT = STARZOMBIE.TELEPORT_EVERY;
          this.teleport(world, px, pz);
        }
        // 瞬移后按新位置瞄准，抬手后保持这一击的方向。
        if (!this.windingUp) this.yaw = Math.atan2(this.x - px, this.z - pz);
      }
    } else if (this.kind === 'corrupt') {
      // 腐败人站着不动：玩家走近了只负责转头盯着，吐老鼠归 Mobs 管
      if (dist < CORRUPT.RANGE * 2) this.yaw = Math.atan2(-ddx, -ddz);
      // 出来 100 秒就自己烂掉消失（不掉东西）
      this.lifeT -= dt;
      if (this.lifeT <= 0) { this.dead = true; this.silent = true; }
    } else if (this.leashed) {
      // 被牵引绳索拴住：跟着主人走，贴到 3 格内就站住等主人（hostile 已被 Mobs 关掉，不会挠人）
      if (dist > 3) {
        this.yaw = Math.atan2(-ddx, -ddz);
        this.step(world, -Math.sin(this.yaw) * speed * dt, 0);
        this.step(world, 0, -Math.cos(this.yaw) * speed * dt);
      }
    } else if (hostile && dist < ZOMBIE.AGGRO) {
      // 僵尸抬手后停止转身，否则会一直朝向玩家，横移也躲不开。
      if (!this.usesZombieReach || !this.windingUp) this.yaw = Math.atan2(-ddx, -ddz);
      if (!this.windingUp && !recoiling) {
        this.step(world, -Math.sin(this.yaw) * speed * dt, 0);
        this.step(world, 0, -Math.cos(this.yaw) * speed * dt);
      }
    } else {
      // 没人就瞎逛
      this.wander(world, speed, dt);
    }

    // 垂直：掉下去或落地
    this.vy -= 24 * dt;
    const ny = this.y + this.vy * dt;
    if (collidesAABB(world, this.x, ny, this.z, this.w, this.h)) {
      this.vy = 0;
    } else {
      this.y = ny;
    }
    const strike = this.melee(dt, world, px, py, pz, hostile);
    if (strike) {
      this.skin.attack();
      this.attackT = ZOMBIE.ATTACK_EVERY;
    }
    this.syncMesh();
    return strike;
  }

  inMeleeRange(px: number, py: number, pz: number): boolean {
    return inMobAttackRange(this.x, this.y, this.z, px, py, pz, this.usesZombieReach ? this.yaw : undefined);
  }

  /** 野外从抬手到落爪都要够得到、中间不隔着实心方块（遮挡判定见 attackRange.meleeVisible）。 */
  private melee(dt: number, world: World, px: number, py: number, pz: number, hostile: boolean): boolean {
    const ready = hostile && !this.leashed && this.damage > 0 && this.attackT <= 0;
    if (!ready || !this.inMeleeRange(px, py, pz)) {
      this.windupT = 0;
      return false;
    }
    if (!this.field) return true;
    // 遮挡和玩家用同一套（attackRange.meleeVisible）：玩家眼睛看得到它身上哪一点，它就能从那儿挠到玩家。
    // 以前是「怪物中心 → 玩家中心」一条线，墙上的洞在眼睛高度时玩家打得着、怪挠不着
    if (!meleeVisible(world, px, py + PLAYER.EYE, pz, this.x, this.y, this.z, this.w, this.h)) {
      this.windupT = 0;
      return false;
    }
    if (!this.windingUp) this.windupT = ZOMBIE.WINDUP;
    else this.windupT = Math.max(0, this.windupT - dt);
    if (this.windupT > 1e-9) return false;
    this.windupT = 0;
    this.interrupts = 0;
    this.windupArmored = false; // 这一下打出去了，连续打断重新数
    return true;
  }

  /** 抬手被打断（挨打 / 抬手到一半被绳索拴住）：这一次作废，连续打断次数 +1，够数后下一次攻击免疫打断 */
  private interruptWindup(): void {
    this.windupT = 0;
    this.interrupts++;
    this.windupArmored = this.interrupts >= ZOMBIE.INTERRUPTS_TO_ARMOR;
  }

  /** 没发现人时瞎逛：每 2~5 秒换个方向，撞到东西就转 90 度（普通僵尸和风怪共用） */
  private wander(world: World, speed: number, dt: number): void {
    if (this.wanderT <= 0) {
      this.wanderT = 2 + Math.random() * 3;
      this.yaw = Math.random() * Math.PI * 2;
    }
    if (!this.step(world, -Math.sin(this.yaw) * speed * 0.5 * dt, 0)) this.yaw += Math.PI / 2;
    if (!this.step(world, 0, -Math.cos(this.yaw) * speed * 0.5 * dt)) this.yaw += Math.PI / 2;
  }

  /** 风怪的行动（沙风怪 / 风雪怪共用，用户 2026-12-19 定）：玩家进到它 5×5×5 里就盯上，之后脸朝着玩家、和他保持 3 格
   *  （近了倒退、远了追），按 WIND.THROW_EVERY 的间隔举一次旗子扔球（windThrow，球由 Mobs 交给 Balls 扔）；没盯上时和普通僵尸一样瞎逛。
   *  hostile = false（春卷/圣诞甜饼的负面豁免之类）时不会新盯上玩家 */
  private actWind(world: World, px: number, py: number, pz: number, speed: number, dt: number, hostile: boolean): void {
    const sees = hostile && windSees(this.x, this.y, this.z, px, py, pz);
    const a = windAct(this.x, this.y, this.z, px, py, pz, sees, this.windAggro, this.windThrowT, dt);
    this.windAggro = a.aggro;
    this.windThrowT = a.throwT;
    this.windThrow = a.throwNow;
    if (!a.aggro) {
      this.wander(world, speed, dt);
      return;
    }
    this.yaw = a.yaw;
    if (a.move !== 0) {
      this.step(world, -Math.sin(this.yaw) * speed * a.move * dt, 0);
      this.step(world, 0, -Math.cos(this.yaw) * speed * a.move * dt);
    }
  }

  private step(world: World, dx: number, dz: number): boolean {
    const r = stepWalk(world, this.x, this.y, this.z, dx, dz, this.w, this.h);
    this.x = r.x; this.y = r.y; this.z = r.z;
    return r.moved;
  }

  /** 脚边 3×3 有没有减速网（网是贴地的一层，怪走进这一圈就慢半） */
  private nearNet(world: World): boolean {
    const bx = Math.floor(this.x), by = Math.floor(this.y + 0.2), bz = Math.floor(this.z);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (world.getBlock(bx + dx, by, bz + dz) === SLOW_NET) return true;
      }
    }
    return false;
  }

  /** 瞬移：找玩家脚边 2~3 格内一个站得住的空地闪过去；找不到就原地待着 */
  private teleport(world: World, px: number, pz: number): void {
    for (let i = 0; i < STARZOMBIE.TELEPORT_TRIES; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = 1 + Math.random() * (STARZOMBIE.TELEPORT_NEAR - 1);
      const nx = px + Math.cos(ang) * d;
      const nz = pz + Math.sin(ang) * d;
      const h = heightAt(Math.floor(nx), Math.floor(nz));
      // 瞬移高度跟地表走（和刷怪同一个算法），别闪到山里面
      if (!collidesAABB(world, nx, h + 0.05, nz, this.w, this.h)) {
        this.x = nx; this.y = h + 0.05; this.z = nz;
        this.vy = 0;
        return;
      }
    }
  }

  private syncMesh(): void {
    // 幽灵鬼是飘的：模型整体抬离地面一截，还慢悠悠地上下浮
    const lift = this.kind === 'ghost' ? 0.28 + Math.sin(this.hoverT * 2) * 0.12 : 0;
    const stride=Math.hypot(this.x-this.group.position.x,this.z-this.group.position.z);
    if(this.windThrow)this.skin.attack();
    if(this.frozenT<=0)this.skin.update(this.hoverT,this.frame,stride,this.windingUp || (this.warning!==''&&this.attackT>0));
    this.group.position.set(this.x, this.y + lift, this.z);
    this.group.rotation.y = this.yaw;
  }
}

/** 射线打僵尸：和打动物同一套，只是盒子更高 */
export function rayHitZombie(
  zombies: Zombie[],
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxDist: number,
): { zombie: Zombie; dist: number } | null {
  const r = rayHitBox(zombies, W, H, ox, oy, oz, dx, dy, dz, maxDist);
  return r ? { zombie: r.target, dist: r.dist } : null;
}

/** 在 (cx,cz) 周围 rMin~rMax 格的圆环里刷僵尸：什么地面都行，水里不行；kind 指定刷哪种。
 *  surface = true（只有玩家周围的地面补刷传）时，刷普通僵尸会按落点的地面换成风怪：沙漠的沙子 → 沙风怪、雪块 → 风雪怪，
 *  换不换按 WIND.SPAWN_RATIO 掷骰子（用户 2026-12-19 定：沙漠里刷沙风怪、雪地里刷风雪怪） */
export function spawnZombies(
  world: World,
  scene: THREE.Scene,
  cx: number,
  cz: number,
  count: number,
  rMin: number,
  rMax: number,
  kind: ZombieKind = 'normal',
  surface = false,
): Zombie[] {
  const out: Zombie[] = [];
  let tries = 0;
  while (out.length < count && tries++ < count * 15) {
    const ang = Math.random() * Math.PI * 2;
    const dist = rMin + Math.random() * (rMax - rMin);
    const x = cx + Math.cos(ang) * dist;
    const z = cz + Math.sin(ang) * dist;
    const fx = Math.floor(x), fz = Math.floor(z);
    const h = heightAt(fx, fz);
    const ground = world.getBlock(fx, h - 1, fz);
    if (ground === AIR || ground === WATER) continue;
    // 站的位置或头顶被方块堵死的也不要（2026-12-26）：高度是按地形算的，落点撞上天然矿洞的石丘时这里其实是石头，
    // 以前会把怪塞进石头里；树干、玩家搭的墙同理
    if (isSolid(world.getBlock(fx, h, fz)) || isSolid(world.getBlock(fx, h + 1, fz))) continue;
    const real = surface && kind === 'normal' && Math.random() < WIND.SPAWN_RATIO ? windKindFor(ground, x, z) : null;
    const zb = new Zombie(x, h + 0.1, z, real ?? kind);
    scene.add(zb.group);
    out.push(zb);
  }
  return out;
}
