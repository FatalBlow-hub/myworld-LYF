/** 火焰 — 打火石点红火/蓝色灵火；会烫人、会蔓延、会烧掉可燃气体的方块耐久
 *
 *  2026-12-18 设定：踩进普通火每 1.5 秒掉半颗血，灵火每 1 秒掉半颗血；火周围 3×3×3
 *  里的草方块/木头/叶子/茶方块盯 5 秒后起火（草会先变泥土，草和木头头顶长出新火）；
 *  木头 50 / 草 19 / 叶子 7 / 茶 9 的耐久跟存档走，红火每秒烧 1、蓝火每秒烧 1.5，
 *  烧完了方块和火一起没。火本身是这一层维护的精灵，方块耐久表也放这里统一存档。 */

import * as THREE from 'three';
import { CHUNK, FIRE, PLAYER } from '../../config';
import {
  AIR, DIRT, GRASS, LEAVES, PALM_LEAVES, PLANKS, TEA_HAY, TEA_PLANT, TEA_SPROUT,
  TEA_SPROUT_MID, WOOD, isSolid,
} from '../../world/blocks/Block';
import { FRUIT_LEAF_IDS } from '../../world/blocks/trees';
import type { BlockHit } from '../../interact/BlockPicker';
import { World } from '../../world/World';
import { createFlameTexture } from '../../render/textures/FireTextures';
import type { FlameColor } from '../../render/textures/FireTextures';

interface BurningFire {
  sprite: THREE.Sprite;
  color: FlameColor;
  /** 有燃料时是 Infinity（一直烧到燃料耗尽），没燃料时是剩余秒数 */
  remaining: number;
  /** 正在烧的方块位置 key：火焰所在的下一格 */
  fuelKey: string | null;
}

interface BurningBlock {
  hp: number;
  color: FlameColor;
}

interface SpreadTimer {
  x: number; y: number; z: number;
  color: FlameColor;
  remaining: number;
}

export interface FireSave {
  fires: { key: string; color: FlameColor; remaining: number; fuelKey: string | null }[];
  burn: { key: string; hp: number; color: FlameColor }[];
  spread: { key: string; color: FlameColor; remaining: number }[];
}

/** 可燃物耐久表：草/泥土 19（草被点着后变泥土，接着烧）、木头/木板 50、叶子 7、茶 9 */
const FUEL_HP: Record<number, number> = {
  [GRASS]: 19, [DIRT]: 19,
  [WOOD]: 50, [PLANKS]: 50,
  [LEAVES]: 7, [PALM_LEAVES]: 7,
  [TEA_PLANT]: 9, [TEA_SPROUT]: 9, [TEA_SPROUT_MID]: 9, [TEA_HAY]: 9,
};
for (const id of FRUIT_LEAF_IDS) FUEL_HP[id] = 7;

/** 这些方块被烧到时会从自己头顶冒出新火；叶子/茶只会自己烧没 */
const CATCHES_FIRE = new Set<number>([GRASS, WOOD, PLANKS]);

const parseKey = (key: string): [number, number, number] => {
  const [x, y, z] = key.split(',').map(Number);
  return [x, y, z];
};

const fireSeconds = (color: FlameColor): number => color === 'blue' ? FIRE.SOUL_SECONDS : FIRE.RED_SECONDS;
const burnRate = (color: FlameColor): number => color === 'blue' ? FIRE.BURN.blue : FIRE.BURN.red;

export class FireSystem {
  private fires = new Map<string, BurningFire>();
  /** 正在烧的方块耐久（key = 方块位置），跟存档走 */
  private burn = new Map<string, BurningBlock>();
  /** 附近的火盯了多少秒，到 5 秒就点着 */
  private spreadTimers = new Map<string, SpreadTimer>();
  private textures: Record<FlameColor, THREE.CanvasTexture> = {
    red: createFlameTexture('red'),
    blue: createFlameTexture('blue'),
  };

  constructor(private scene: THREE.Scene) {}

  /** L 打火石：在击中方块的外侧空格点火 */
  ignite(world: World, hit: BlockHit, color: FlameColor): boolean {
    return this.igniteAt(world, hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz, color);
  }

  /** 在指定空格点火（蔓延也走这里）；草方块会先变泥土，木头/草会成为燃料 */
  igniteAt(world: World, x: number, y: number, z: number, color: FlameColor): boolean {
    if (y <= 0 || y >= CHUNK.HEIGHT) return false;
    world.ensureChunk(Math.floor(x / CHUNK.SIZE), Math.floor(z / CHUNK.SIZE));
    if (world.getBlock(x, y, z) !== AIR) return false;
    const key = `${x},${y},${z}`;
    if (this.fires.has(key)) return false;
    let fuelKey: string | null = null;
    const belowKey = `${x},${y - 1},${z}`;
    const below = world.getBlock(x, y - 1, z);
    if (below === GRASS) {
      world.setBlock(x, y - 1, z, DIRT); // 草被火烧过就成泥土
      this.burn.set(belowKey, { hp: FUEL_HP[GRASS], color });
      fuelKey = belowKey;
    } else if (FUEL_HP[below] !== undefined || (below === DIRT && this.burn.has(belowKey))) {
      if (!this.burn.has(belowKey)) this.burn.set(belowKey, { hp: FUEL_HP[below], color });
      fuelKey = belowKey;
    }
    if (!isSolid(world.getBlock(x, y - 1, z))) return false;
    this.addSprite(key, x, y, z, color, fuelKey ? Infinity : fireSeconds(color), fuelKey);
    return true;
  }

  private addSprite(key: string, x: number, y: number, z: number, color: FlameColor,
    remaining: number, fuelKey: string | null): void {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.textures[color], transparent: true, alphaTest: 0.05, depthWrite: false,
    }));
    sprite.position.set(x + 0.5, y + FIRE.HEIGHT / 2, z + 0.5);
    sprite.scale.set(FIRE.WIDTH, FIRE.HEIGHT, 1);
    this.scene.add(sprite);
    this.fires.set(key, { sprite, color, remaining, fuelKey });
  }

  private removeFire(key: string): void {
    const fire = this.fires.get(key);
    if (!fire) return;
    this.scene.remove(fire.sprite);
    fire.sprite.material.dispose();
    this.fires.delete(key);
  }

  /** 玩家身体（含下半身/腿）有没有碰到火：按整个身体 AABB 和火焰格相交判定，不以脚中心点为准。
   *  红火/灵火分别返回颜色，都没碰到返回 null（Health 按不同节奏扣血）。
   *  身体 AABB 以脚 (px,py,pz) 为底面中心，宽 PLAYER.WIDTH、高 PLAYER.HEIGHT；
   *  火焰占格子 (x,y,z) 的整格平面范围、竖直方向 y ~ y+FIRE.HEIGHT。 */
  fireAt(px: number, py: number, pz: number): FlameColor | null {
    const hw = PLAYER.WIDTH / 2;
    const pMinX = px - hw, pMaxX = px + hw;
    const pMinZ = pz - hw, pMaxZ = pz + hw;
    const pMinY = py, pMaxY = py + PLAYER.HEIGHT;
    let hit: FlameColor | null = null;
    for (const [key, fire] of this.fires) {
      const [x, y, z] = parseKey(key);
      // 水平：身体方盒和火格子有重叠（腿擦到格子边缘也算）
      if (pMaxX <= x || pMinX >= x + 1 || pMaxZ <= z || pMinZ >= z + 1) continue;
      // 竖直：身体从脚到头整个高度，和火焰段 y ~ y+FIRE.HEIGHT 有重叠（下半身碰到也算）
      if (pMaxY <= y + 0.15 || pMinY >= y + FIRE.HEIGHT) continue;
      if (fire.color === 'blue') return 'blue'; // 灵火伤害更高，重叠时按灵火算
      hit = 'red';
    }
    return hit;
  }

  /** 每帧：先烧燃料、再蔓延、最后处理被火烤着但本身不起火的叶子/茶 */
  update(dt: number, world: World): void {
    const activeFuel = new Set<string>();
    for (const [key, fire] of [...this.fires]) {
      const [x, y, z] = parseKey(key);
      if (world.getBlock(x, y, z) !== AIR || !isSolid(world.getBlock(x, y - 1, z))) {
        this.removeFire(key);
        continue;
      }
      if (fire.fuelKey) {
        const fuel = this.burn.get(fire.fuelKey);
        if (!fuel) { this.removeFire(key); continue; }
        fuel.hp -= dt * burnRate(fuel.color);
        if (fuel.hp <= 0) {
          const [fx, fy, fz] = parseKey(fire.fuelKey);
          world.setBlock(fx, fy, fz, AIR); // 烧完了方块和火一起没
          this.burn.delete(fire.fuelKey);
          this.removeFire(key);
          continue;
        }
        activeFuel.add(fire.fuelKey);
      } else {
        fire.remaining -= dt;
        if (fire.remaining <= 0) { this.removeFire(key); continue; }
      }
    }

    // 火周围 3×3×3 的可燃物开始计时；已经烧起来的不重复计时
    for (const [fireKey] of this.fires) {
      const [fx, fy, fz] = parseKey(fireKey);
      const color = this.fires.get(fireKey)!.color;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const x = fx + dx, y = fy + dy, z = fz + dz;
            const id = world.getBlock(x, y, z);
            if (FUEL_HP[id] === undefined) continue;
            const key = `${x},${y},${z}`;
            if (activeFuel.has(key) || this.spreadTimers.has(key)) continue;
            if (CATCHES_FIRE.has(id)) {
              // 头顶已经烧起来了就别重复点；烧没了以后还能被新的火重新点着
              if (world.getBlock(x, y + 1, z) !== AIR || this.fires.has(`${x},${y + 1},${z}`)) continue;
            } else if (this.burn.has(key)) continue; // 叶子/茶已经在烧耐久了
            this.spreadTimers.set(key, { x, y, z, color, remaining: FIRE.SPREAD_SECONDS });
          }
        }
      }
    }
    for (const [key, timer] of [...this.spreadTimers]) {
      timer.remaining -= dt;
      if (timer.remaining > 0) continue;
      this.spreadTimers.delete(key);
      this.igniteSpread(world, timer);
    }

    // 叶子/茶这类本身不起火的可燃物：旁边有火就一直掉耐久，烧没了方块消失
    for (const [key, fuel] of [...this.burn]) {
      if (activeFuel.has(key)) continue; // 上面按火焰燃料扣过了，别扣双份
      const [x, y, z] = parseKey(key);
      if (!this.hasFireNear(x, y, z)) continue;
      fuel.hp -= dt * burnRate(fuel.color);
      if (fuel.hp <= 0) {
        world.setBlock(x, y, z, AIR);
        this.burn.delete(key);
      }
    }
  }

  private hasFireNear(x: number, y: number, z: number): boolean {
    for (const key of this.fires.keys()) {
      const [fx, fy, fz] = parseKey(key);
      if (Math.abs(fx - x) <= 1 && Math.abs(fy - y) <= 1 && Math.abs(fz - z) <= 1) return true;
    }
    return false;
  }

  private igniteSpread(world: World, t: SpreadTimer): void {
    const key = `${t.x},${t.y},${t.z}`;
    const id = world.getBlock(t.x, t.y, t.z);
    if (FUEL_HP[id] === undefined) return;
    if (!CATCHES_FIRE.has(id)) {
      // 叶子/茶本身不冒火，但照样烧耐久
      if (!this.burn.has(key)) this.burn.set(key, { hp: FUEL_HP[id], color: t.color });
      return;
    }
    if (world.getBlock(t.x, t.y + 1, t.z) !== AIR) return;
    let fuelKey: string | null = null;
    if (id === GRASS) {
      world.setBlock(t.x, t.y, t.z, DIRT);
      this.burn.set(key, { hp: FUEL_HP[GRASS], color: t.color });
      fuelKey = key;
    } else {
      if (!this.burn.has(key)) this.burn.set(key, { hp: FUEL_HP[id], color: t.color });
      fuelKey = key;
    }
    this.addSprite(`${t.x},${t.y + 1},${t.z}`, t.x, t.y + 1, t.z, t.color, Infinity, fuelKey);
  }

  clear(): void {
    for (const key of [...this.fires.keys()]) this.removeFire(key);
    this.burn.clear();
    this.spreadTimers.clear();
  }

  serialize(): FireSave {
    return {
      fires: [...this.fires].map(([key, f]) => ({
        key, color: f.color, remaining: f.remaining, fuelKey: f.fuelKey,
      })),
      burn: [...this.burn].map(([key, b]) => ({ key, hp: b.hp, color: b.color })),
      spread: [...this.spreadTimers].map(([key, t]) => ({ key, color: t.color, remaining: t.remaining })),
    };
  }

  restore(world: World, data: FireSave | undefined): void {
    this.clear();
    if (!data) return;
    for (const b of data.burn ?? []) this.burn.set(b.key, { hp: b.hp, color: b.color });
    for (const f of data.fires ?? []) {
      const [x, y, z] = parseKey(f.key);
      if (y <= 0 || y >= CHUNK.HEIGHT || world.getBlock(x, y, z) !== AIR) continue;
      world.ensureChunk(Math.floor(x / CHUNK.SIZE), Math.floor(z / CHUNK.SIZE));
      if (!isSolid(world.getBlock(x, y - 1, z))) continue;
      this.addSprite(f.key, x, y, z, f.color, f.fuelKey ? Infinity : f.remaining, f.fuelKey ?? null);
    }
    for (const t of data.spread ?? []) {
      const [x, y, z] = parseKey(t.key);
      this.spreadTimers.set(t.key, { x, y, z, color: t.color, remaining: t.remaining });
    }
  }
}
