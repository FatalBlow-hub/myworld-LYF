/** 活物总管 — 动物、僵尸、苦力怕和鱼的生成/消失/每帧更新/被打死掉东西，Game 只管喊它干活 */

import * as THREE from 'three';
import { ANIMAL, BIRD, BLOODZOMBIE, CAT, CAVES, CHUNK, CREEPER, CORRUPT, DAY, DEEPGREEN_DROP, FISH, MANUAL, NEAR_HOOFED, RAT, STARZOMBIE, WOLF, ZOMBIE } from '../../config';
import { AIR, BLOOD_MEAT, COOKED_MEAT, DIY_MANUAL, DYE_DEEPGREEN, FEATHER_BLACK, GLOW_SHROOM, IRON_NUGGET, RAW_MEAT, SILK, SNOWFLAKE, SOUL_DYE, STAR_SHARD, WOLF_STAR_SHARD } from '../../world/blocks/Block';
import { STAR_ZOMBIE_GLOW_CHANCE } from '../../world/terrain/mushrooms';
import { DIY_GOLD_MANUAL as GOLD_MANUAL } from '../../world/recipes/GoldenItems';
import { World } from '../../world/World';
import type { CavePlan } from '../../world/terrain/caves';
import { Animal, BIRD_KINDS, rayHitAnimal, spawnAnimals } from '../creatures/Animal';
import { FISH_ITEM, Fish, rayHitFish, spawnFish } from '../creatures/Fish';
import { Creeper, rayHitCreeper } from './Creeper';
import { Zombie, ZombieKind, rayHitZombie, spawnZombies } from './Zombie';

export interface MobHit {
  mob: Animal | Zombie | Fish | Creeper;
  dist: number;
}

export class Mobs {
  animals: Animal[] = [];
  zombies: Zombie[] = [];
  /** 天然矿洞里的苦力怕 */
  creepers: Creeper[] = [];
  /** 海里的鱼：下水按 P 打，打死掉生鱼 */
  fish: Fish[] = [];
  /** 负面豁免期间（春卷/圣诞甜饼）让星空尸不主动追人 */
  calmStars = false;
  private timer = 0; // 补刷倒计时

  constructor(
    private world: World,
    private scene: THREE.Scene,
    /** 掉一个掉落物（掉落物归 Game 管） */
    private onDrop: (id: number, n: number, x: number, y: number, z: number) => void,
    /** 僵尸挠到玩家了（扣血 + 提示归 Game 管；kind 区分是哪种僵尸） */
    private onPlayerHit: (damage: number, kind: ZombieKind) => void,
    /** 还有没有手册能教的方法（学全了就不再掉 DIY 手册） */
    private canDropManual: () => boolean = () => true,
    /** 河豚扎到玩家了（扣血 + 提示归 Game 管） */
    private onPufferSting: (damage: number) => void = () => {},
    /** 苦力怕爆炸了（方块已经炸没，玩家受伤/提示归 Game 管） */
    private onCreeperExplode: (x: number, y: number, z: number) => void = () => {},
  ) {}

  /** 新生成的区块可能本来就住着动物：一半概率撒 1~2 只 */
  onChunkGen(cx: number, cz: number): void {
    if (this.animals.length >= ANIMAL.COUNT || Math.random() >= ANIMAL.CHUNK_CHANCE) return;
    const n = Math.min(1 + Math.floor(Math.random() * ANIMAL.CHUNK_PACK), ANIMAL.COUNT - this.animals.length);
    this.animals.push(...spawnAnimals(
      this.world, this.scene,
      cx * CHUNK.SIZE + CHUNK.SIZE / 2, cz * CHUNK.SIZE + CHUNK.SIZE / 2,
      n, 0, CHUNK.SIZE / 2,
    ));
  }

  /** 新档开局：出生点周围补撒动物（区块自带的不算够才补） */
  spawnInitial(x: number, z: number): void {
    const n = ANIMAL.COUNT - this.animals.length;
    if (n > 0) this.animals.push(...spawnAnimals(this.world, this.scene, x, z, n));
  }

  /** 把玩家走近的洞穴里的怪放出来（每个洞穴只放一次） */
  private spawnCaveMobs(px: number, pz: number): void {
    for (const plan of this.world.takeNearbyCaveSpawns(px, pz, CAVES.SPAWN_DIST)) {
      for (const m of plan.mobs) {
        if (m.kind === 'creeper') {
          const c = new Creeper(m.x, m.y, m.z);
          this.creepers.push(c);
          this.scene.add(c.group);
        } else {
          const z = new Zombie(m.x, m.y, m.z, m.kind);
          z.inCave = true; // 洞里是暗的：血尸白天也不会化
          this.zombies.push(z);
          this.scene.add(z.group);
        }
      }
    }
  }

  /** 在天然矿洞空腔地板上刷僵尸：随机挑脚下是实心、头顶两格空的地板格 */
  private spawnZombiesInCave(plan: CavePlan, count: number, kind: ZombieKind): void {
    const idx = (ix: number, iy: number, iz: number): number => (iy * plan.len + ix) * plan.wid + iz;
    for (let n = 0; n < count; n++) {
      for (let tries = 0; tries < 60; tries++) {
        const ix = Math.floor(Math.random() * plan.len);
        const iz = Math.floor(Math.random() * plan.wid);
        if (!plan.interior[idx(ix, 0, iz)]) continue;
        if (plan.hgt >= 2 && !plan.interior[idx(ix, 1, iz)]) continue;
        const x = plan.x0 + ix + 0.5;
        const z = plan.z0 + iz + 0.5;
        if (this.zombies.some((o) => Math.abs(o.x - x) < 0.4 && Math.abs(o.z - z) < 0.4)) continue;
        const zomb = new Zombie(x, plan.y0 + 0.05, z, kind);
        zomb.inCave = true; // 洞里是暗的：血尸白天也不会化、不会被刷掉
        this.zombies.push(zomb);
        this.scene.add(zomb.group);
        break;
      }
    }
  }

  /** 每帧：活物都走起来 + 定时检查「走远的消失、不够数的补刷」
   *  night = 现在是黑夜；dayTime = 游戏内第几秒（腐败人只在黑夜尾巴上刷） */
  update(dt: number, px: number, py: number, pz: number, night: boolean, dayTime: number): void {
    const babies: Animal[] = [];
    for (const a of this.animals) {
      a.update(dt, this.world, px, py, pz);
      // 成年动物倒计时生宝宝；总数到上限就不生了
      if (!a.dead && a.adult) {
        a.breedT -= dt;
        if (a.breedT <= 0 && this.animals.length + babies.length < ANIMAL.MAX_TOTAL) {
          a.breedT = a.isBird ? BIRD.BREED_EVERY : a.kind === 'cat' ? CAT.BREED_EVERY : ANIMAL.BREED_EVERY;
          babies.push(a.giveBirth(this.scene));
        }
      }
    }
    this.animals.push(...babies);
    // 寿终正寝的动物（鸟活够 90 秒）：化成烟，不掉东西
    if (this.animals.some((a) => a.dead)) {
      for (const a of this.animals.filter((a) => a.dead)) {
        if (a.hp <= 0) this.kill(a);
        else this.scene.remove(a.group);
      }
      this.animals = this.animals.filter((a) => !a.dead);
    }

    // 玩家走近洞穴：把洞里存着的僵尸/血尸/腐败人/苦力怕放出来
    this.spawnCaveMobs(px, pz);

    const summoned: Zombie[] = [];
    for (const z of this.zombies) {
      // 春卷/圣诞甜饼的负面豁免期间：星空尸不主动追人（其他怪照常）
      const starCalm = this.calmStars && z.kind === 'star';
      if (z.update(dt, this.world, px, pz, !starCalm)) this.onPlayerHit(z.damage, z.kind);
      // 腐败人：玩家走进 3 格内立刻吐第一只老鼠，之后每 3 秒一只
      if (!z.dead && z.kind === 'corrupt') {
        const inRange = Math.hypot(px - z.x, pz - z.z) < CORRUPT.RANGE;
        const ratCount = this.zombies.filter((r) => r.kind === 'rat').length + summoned.length;
        if (inRange && ratCount < CORRUPT.MAX_RATS) {
          z.summonT -= dt;
          if (z.summonT <= 0) {
            z.summonT = CORRUPT.SUMMON_EVERY;
            summoned.push(...spawnZombies(this.world, this.scene, z.x, z.z, 1, 0.5, 1.5, 'rat'));
          }
        }
      }
    }
    this.zombies.push(...summoned);

    // 苦力怕：玩家靠近 5×5 格就点燃，6 秒后爆炸
    for (const c of [...this.creepers]) {
      if (c.update(dt, px, py, pz)) this.explodeCreeper(c);
    }
    if (this.creepers.some((c) => c.dead)) {
      for (const c of this.creepers.filter((c) => c.dead)) this.scene.remove(c.group);
      this.creepers = this.creepers.filter((c) => !c.dead);
    }

    // 死掉的僵尸：寿终正寝的（silent）化成烟不掉东西；打死/毒死的走 kill 掉东西
    if (this.zombies.some((z) => z.dead)) {
      for (const z of this.zombies.filter((z) => z.dead)) {
        if (z.silent) {
          this.scene.remove(z.group);
          this.zombies = this.zombies.filter((x) => x !== z);
        } else {
          this.kill(z);
        }
      }
    }

    // 鱼在水里游；河豚扎到玩家就喊 Game 扣血
    for (const f of this.fish) {
      if (f.update(dt, this.world, px, py, pz)) this.onPufferSting(FISH.STING_DAMAGE);
    }
    // 死鱼（打死的/离水扑腾死的）走 kill：变成一条生鱼掉出来
    if (this.fish.some((f) => f.dead)) {
      for (const f of this.fish.filter((f) => f.dead)) this.kill(f);
    }

    // 血尸/星空尸只在晚上出没：天亮了就全部化掉（化成烟，不掉东西）
    // 挑战房和洞穴里的不化（洞里没有日光）
    // 腐败人和老鼠是黑夜尾巴上才来的，出现了就不走，得玩家自己打死
    const dayBurn = (z: Zombie) => (z.kind === 'blood' || z.kind === 'star') && !z.inChallenge && !z.inCave;
    if (!night && this.zombies.some(dayBurn)) {
      for (const z of this.zombies) {
        if (dayBurn(z)) this.scene.remove(z.group);
      }
      this.zombies = this.zombies.filter((z) => !dayBurn(z));
    }

    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = ANIMAL.RESPAWN_EVERY;

    const far2 = ANIMAL.DESPAWN_DIST * ANIMAL.DESPAWN_DIST;
    const keepNear = <T extends { x: number; z: number; group: THREE.Group }>(list: T[], keep?: (e: T) => boolean): T[] =>
      list.filter((e) => {
        if (keep?.(e)) return true;
        if ((e.x - px) ** 2 + (e.z - pz) ** 2 <= far2) return true;
        this.scene.remove(e.group);
        return false;
      });
    this.animals = keepNear(this.animals, (a) => a.tamed || a.leashed); // 驯服的/被绳索拴住的不会被刷掉
    this.zombies = keepNear(this.zombies, (z) => z.leashed || z.inCave); // 被绳索拴住的/洞穴怪不会被刷掉
    this.fish = keepNear(this.fish);

    // 动物补在草/雪/泥土地上；僵尸什么地面都能刷
    const need = ANIMAL.COUNT - this.animals.length;
    if (need > 0) {
      this.animals.push(...spawnAnimals(this.world, this.scene, px, pz, need, ANIMAL.SPAWN_NEAR, ANIMAL.SPAWN_FAR));
    }
    // 羊牛猪保底（2026-11-01 设定）：玩家方圆 10 格内一只羊/牛/猪都没有，就补刷一只在 10~16 格外
    if (this.animals.length < ANIMAL.MAX_TOTAL && !this.animals.some((a) => !a.dead && !a.isBird
      && (a.kind === 'cow' || a.kind === 'pig' || a.kind === 'sheep')
      && Math.hypot(a.x - px, a.z - pz) <= NEAR_HOOFED.RADIUS)) {
      this.animals.push(...spawnAnimals(this.world, this.scene, px, pz, 1,
        NEAR_HOOFED.SPAWN_NEAR, NEAR_HOOFED.SPAWN_FAR, ['cow', 'pig', 'sheep']));
    }
    // 猫保底（2026-11-01 设定）：玩家方圆 10 格内一只猫都没有，就补一只到 4~9 格处（必须在圈里，不然白补）
    if (this.animals.length < ANIMAL.MAX_TOTAL && !this.animals.some((a) => !a.dead
      && a.kind === 'cat' && Math.hypot(a.x - px, a.z - pz) <= CAT.NEAR_RADIUS)) {
      this.animals.push(...spawnAnimals(this.world, this.scene, px, pz, 1, CAT.SPAWN_NEAR, CAT.SPAWN_FAR, ['cat']));
    }
    // 周围一只鸟都没有就定向补 2 只（老动物不会老死，名额被它们占满时鸟永远刷不出来；鸟 90 秒老死不会挤爆）
    if (!this.animals.some((a) => a.isBird) && this.animals.length < ANIMAL.MAX_TOTAL) {
      this.animals.push(...spawnAnimals(this.world, this.scene, px, pz, 2, ANIMAL.SPAWN_NEAR, ANIMAL.SPAWN_FAR, BIRD_KINDS));
    }
    // 海里补鱼：只刷在水里，岸上一只都不会有
    const needF = FISH.COUNT - this.fish.length;
    if (needF > 0) {
      this.fish.push(...spawnFish(this.world, this.scene, px, pz, needF, FISH.SPAWN_NEAR, FISH.SPAWN_FAR));
    }
    // 玩家站在天然矿洞里：补刷的僵尸/血尸有 75% 落在洞内空腔（其余照旧刷玩家周围）
    const cave = this.world.naturalCaveAt(px, py, pz);
    const spawnMix = (need: number, kind: ZombieKind, ratio: number, cap: number): void => {
      if (need <= 0) return;
      // 洞内已有同类先占额度，且不超过上限；剩下的才补到玩家周围
      const inCaveHave = this.zombies.filter((z) => z.kind === kind && z.inCave).length;
      const wantIn = cave ? Math.min(cap - inCaveHave, Math.round(need * ratio)) : 0;
      const inCave = Math.max(0, wantIn);
      if (inCave > 0) this.spawnZombiesInCave(cave!, inCave, kind);
      const outside = need - inCave;
      if (outside > 0) this.zombies.push(...spawnZombies(this.world, this.scene, px, pz, outside, ANIMAL.SPAWN_NEAR, ANIMAL.SPAWN_FAR, kind));
    };
    const needZ = ZOMBIE.COUNT - this.zombies.filter((z) => z.kind === 'normal' && !z.inCave).length;
    spawnMix(needZ, 'normal', CAVES.SURFACE_SPAWN_RATIO, CAVES.CAVE_NORMAL_CAP);
    // 特殊僵尸只有晚上才刷：血尸和星空尸各补各的；腐败人只在黑夜最后几秒冒头
    if (night) {
      const needB = BLOODZOMBIE.COUNT - this.zombies.filter((z) => z.kind === 'blood' && !z.inCave).length;
      spawnMix(needB, 'blood', CAVES.SURFACE_SPAWN_RATIO, CAVES.CAVE_BLOOD_CAP);
      const needS = STARZOMBIE.COUNT - this.zombies.filter((z) => z.kind === 'star').length;
      if (needS > 0) {
        this.zombies.push(...spawnZombies(this.world, this.scene, px, pz, needS, ANIMAL.SPAWN_NEAR, ANIMAL.SPAWN_FAR, 'star'));
      }
      if (dayTime >= DAY.LENGTH - CORRUPT.LAST_SECONDS) {
        const needC = CORRUPT.COUNT - this.zombies.filter((z) => z.kind === 'corrupt' && !z.inCave).length;
        if (needC > 0) {
          this.zombies.push(...spawnZombies(this.world, this.scene, px, pz, needC, ANIMAL.SPAWN_NEAR, ANIMAL.SPAWN_FAR, 'corrupt'));
        }
      }
    }
  }

  /** 苦力怕爆炸：5×5×5 格内方块直接变空气，范围内的生物（僵尸/动物/别的苦力怕）各扣 10 点；玩家伤害交给 Game */
  private explodeCreeper(c: Creeper): void {
    if (c.dead) return;
    c.dead = true;
    const cx = Math.floor(c.x), cy = Math.floor(c.y), cz = Math.floor(c.z);
    const R = CREEPER.BLAST_RADIUS;
    for (let dx = -R; dx <= R; dx++) {
      for (let dy = -R; dy <= R; dy++) {
        for (let dz = -R; dz <= R; dz++) {
          const x = cx + dx, y = cy + dy, z = cz + dz;
          if (y < 0 || y >= CHUNK.HEIGHT) continue;
          if (this.world.getBlock(x, y, z) !== AIR) this.world.setBlock(x, y, z, AIR);
        }
      }
    }
    const ex = cx + 0.5, ey = cy + 0.5, ez = cz + 0.5;
    const inBlast = (x: number, y: number, z: number): boolean =>
      Math.abs(x - ex) <= R + 0.5 && Math.abs(z - ez) <= R + 0.5 && Math.abs(y - ey) <= R + 0.5;
    for (const z of this.zombies) {
      if (z.dead || !inBlast(z.x, z.y, z.z)) continue;
      z.hp -= CREEPER.DAMAGE;
      if (z.hp <= 0) z.dead = true;
    }
    for (const a of this.animals) {
      if (a.dead || !inBlast(a.x, a.y, a.z)) continue;
      a.hp -= CREEPER.DAMAGE;
      if (a.hp <= 0) a.dead = true;
    }
    for (const o of this.creepers) {
      if (o === c || o.dead || !inBlast(o.x, o.y, o.z)) continue;
      o.hp -= CREEPER.DAMAGE;
      if (o.hp <= 0) o.dead = true;
    }
    this.scene.remove(c.group);
    this.creepers = this.creepers.filter((x) => x !== c);
    this.onCreeperExplode(ex, ey, ez);
  }

  /** 指着谁：动物、僵尸、苦力怕、鱼谁近算谁 */
  rayHit(
    ox: number, oy: number, oz: number,
    dx: number, dy: number, dz: number,
    maxDist: number,
  ): MobHit | null {
    const a = rayHitAnimal(this.animals, ox, oy, oz, dx, dy, dz, maxDist);
    const z = rayHitZombie(this.zombies, ox, oy, oz, dx, dy, dz, maxDist);
    const c = rayHitCreeper(this.creepers, ox, oy, oz, dx, dy, dz, maxDist);
    const f = rayHitFish(this.fish, ox, oy, oz, dx, dy, dz, maxDist);
    let best: MobHit | null = null;
    if (a) best = { mob: a.animal, dist: a.dist };
    if (z && (!best || z.dist < best.dist)) best = { mob: z.zombie, dist: z.dist };
    if (c && (!best || c.dist < best.dist)) best = { mob: c.creeper, dist: c.dist };
    if (f && (!best || f.dist < best.dist)) best = { mob: f.fish, dist: f.dist };
    return best;
  }

  /** 掉哪本手册：金色还是普通按概率定 */
  private manualId(): number {
    return Math.random() < MANUAL.GOLD_CHANCE ? GOLD_MANUAL : DIY_MANUAL;
  }

  /** 钓上来的鱼：把咬钩那只从海里摘走（钓鱼系统用），不走路不掉落 */
  removeFish(f: Fish): void {
    this.scene.remove(f.group);
    this.fish = this.fish.filter((x) => x !== f);
  }

  /** 一只活物被打死掉什么 */
  private lootOf(mob: Animal | Zombie | Fish | Creeper): [number, number][] {
    const out: [number, number][] = [];
    // 苦力怕不掉东西
    if (mob instanceof Creeper) return out;
    // 鱼：掉自己那一种生鱼
    if (mob instanceof Fish) {
      out.push([FISH_ITEM[mob.kind], 1]);
      return out;
    }
    if (mob instanceof Zombie) {
      if (mob.noLoot) return out;  // 挑战房的怪不掉东西
      // 幽灵鬼（灵魂虚空）：必掉 1 个灵魂蓝颜料 + 一半概率掉 1 朵雪花；不掺和普通僵尸的掉落池
      if (mob.kind === 'ghost') {
        out.push([SOUL_DYE, 1]);
        if (Math.random() < 0.5) out.push([SNOWFLAKE, 1]);
        return out;
      }
      // 所有僵尸都有 1/20 概率掉一颗深绿颜料（沼泽特产）
      if (Math.random() < DEEPGREEN_DROP) out.push([DYE_DEEPGREEN, 1]);
      // 腐败人：掉 6 个铁粒；腐败老鼠：掉 1 个铁粒
      if (mob.kind === 'corrupt') {
        out.push([IRON_NUGGET, CORRUPT.NUGGETS]);
        // 狼星碎片（2026-11-01 设定）：12.5% 概率额外掉一个灰白色的星星碎片
        if (Math.random() < WOLF.SHARD_CHANCE) out.push([WOLF_STAR_SHARD, 1]);
        return out;
      }
      if (mob.kind === 'rat') { out.push([IRON_NUGGET, RAT.NUGGETS]); return out; }
      // 星空尸：必掉 1 颗星星碎片 + 1 个生肉，10% 概率再掉一朵夜光蓝菇
      if (mob.kind === 'star') {
        out.push([STAR_SHARD, 1], [RAW_MEAT, 1]);
        if (Math.random() < STAR_ZOMBIE_GLOW_CHANCE) out.push([GLOW_SHROOM, 1]);
        return out;
      }
      // 血尸：掉 1~2 个血尸肉 + 必掉 1 本 DIY 手册
      if (mob.kind === 'blood') {
        out.push([BLOOD_MEAT, 1 + (Math.random() < BLOODZOMBIE.MEAT_EXTRA ? 1 : 0)]);
        if (this.canDropManual()) out.push([this.manualId(), 1]);
        return out;
      }
      out.push([RAW_MEAT, ZOMBIE.MEAT_MIN + (Math.random() < ZOMBIE.MEAT_EXTRA ? 1 : 0)]);
      if (Math.random() < ZOMBIE.COOKED_CHANCE) out.push([COOKED_MEAT, 1]);
      // 僵尸 100% 掉 2 本 DIY 手册（方法学全了就不掉）
      if (this.canDropManual()) out.push([this.manualId(), 1], [this.manualId(), 1]);
      return out;
    }
    // 猫（2026-11-01 设定）：固定 1 生肉；二次随机掉落原文写「75% 概率 +1 个生肉 / 25% 概率 +1 个生肉」，
    // 两档相同，按原文照写 = 固定再掉 1 个（要改成 25% 档掉别的，改这一行就行）+ 12.5% 摸下丝线
    if (mob.kind === 'cat') {
      out.push([RAW_MEAT, 1]); // 固定掉落
      out.push([RAW_MEAT, 1]); // 二次随机掉落（75%/25% 两档都是 +1）
      if (Math.random() < CAT.SILK_CHANCE) out.push([SILK, 1]);
      return out;
    }
    // 鸟：普通鸟掉 1~2 生肉 + 一半概率掉自己的羽毛；虎皮鹦鹉必掉 2 生肉；乌鸦必掉 1 生肉 + 1 黑羽毛
    if (mob.isBird) {
      const meat = mob.kind === 'budgie' ? 2 : mob.kind === 'crow' ? 1 : 1 + (Math.random() < 0.5 ? 1 : 0);
      out.push([RAW_MEAT, meat]);
      if (mob.kind === 'crow') out.push([FEATHER_BLACK, 1]);
      else if (Math.random() < BIRD.FEATHER_CHANCE) out.push([mob.feather, 1]);
    } else {
      out.push([RAW_MEAT, 1 + Math.floor(Math.random() * 3)]);
      if (mob.kind === 'sheep') out.push([mob.woolId, 1]);
    }
    // 一半概率掉 DIY 手册：捡了能学会一个制作方法；方法学全了就不再掉
    if (Math.random() < MANUAL.DROP_CHANCE && this.canDropManual()) out.push([this.manualId(), 1]);
    return out;
  }

  /** 活物被打死：消失 + 掉东西（僵尸掉得多，还可能掉熟肉） */
  kill(mob: Animal | Zombie | Fish | Creeper): void {
    this.scene.remove(mob.group);
    if (mob instanceof Fish) this.fish = this.fish.filter((x) => x !== mob);
    else if (mob instanceof Zombie) this.zombies = this.zombies.filter((x) => x !== mob);
    else if (mob instanceof Creeper) { this.creepers = this.creepers.filter((x) => x !== mob); return; }
    else this.animals = this.animals.filter((x) => x !== mob);
    const loot = this.lootOf(mob);
    if (!loot.length) return;
    for (const [id, n] of loot) this.onDrop(id, n, mob.x, mob.y, mob.z);
  }
}
