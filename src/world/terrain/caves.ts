/** 洞穴生成 — 僵尸洞穴（地下第 6~14 层）与天然矿洞（地表石丘，侧面开门洞）
 *
 *  两个结构都完全落在一个区块内部，生成区块地形后直接改写 chunk.data，并把洞里的怪记在
 *  chunk.cave 上，由 World/Mobs 在玩家走近时放出来。
 *  天然矿洞（2026-12-18 用户改定）：不再埋在地下，而是坐在地表、外壳露出地表形成一座石丘；
 *  在地表最高的一侧开一个 2 格高的门洞通到外面，玩家能直接走进去。僵尸洞穴维持原地下设定。 */

import { CAVES, CHUNK } from '../../config';
import { AIR, STONE } from '../blocks/Block';
import { Chunk } from '../Chunk';

export type CaveMobKind = 'normal' | 'blood' | 'corrupt' | 'creeper';

export interface CaveMobSpawn {
  kind: CaveMobKind;
  x: number; y: number; z: number;
}

/** 天然矿洞门洞：开在外壳哪一面、沿墙方向的起止格（世界坐标） */
export interface CaveDoor {
  side: 'x-' | 'x+' | 'z-' | 'z+';
  a0: number; a1: number;
}

export interface CavePlan {
  cx: number; cz: number;
  kind: 'zombie' | 'natural';
  /** 内部空腔的最小角（世界坐标） */
  x0: number; y0: number; z0: number;
  /** 结构最底层 y（地下洞=外壳底，地表洞=填平起伏的石台底） */
  baseY: number;
  len: number; wid: number; hgt: number;
  shell: number;
  /** 内部每个格子是不是空气（索引 = (iy * len + ix) * wid + iz） */
  interior: Uint8Array;
  mobs: CaveMobSpawn[];
  /** 只有天然矿洞有门洞；僵尸洞穴是封闭地下洞，为 null */
  door: CaveDoor | null;
}

/** 洞穴所在区块的键（"cx,cz"，和存档里 spawnedCaves 存的是同一种键） */
export function caveKey(plan: CavePlan): string {
  return `${plan.cx},${plan.cz}`;
}

/** 这个位置是不是在洞穴的空腔里（连外壳内沿那一圈也算，门口站着的怪还算洞里的） */
export function inCavePlan(plan: CavePlan, x: number, y: number, z: number): boolean {
  return x >= plan.x0 - 1 && x <= plan.x0 + plan.len
    && z >= plan.z0 - 1 && z <= plan.z0 + plan.wid
    && y >= plan.y0 - 1 && y <= plan.y0 + plan.hgt;
}

/** 石丘（连外壳）在地上的四至：方块下标 minX ~ maxX、minZ ~ maxZ。天然矿洞是地表石丘，这一圈就是它在地上占的那一片 */
export function caveOuterRect(plan: CavePlan): { minX: number; minZ: number; maxX: number; maxZ: number } {
  return {
    minX: plan.x0 - plan.shell, minZ: plan.z0 - plan.shell,
    maxX: plan.x0 + plan.len + plan.shell - 1, maxZ: plan.z0 + plan.wid + plan.shell - 1,
  };
}

/** 这一块离石丘（连外壳）几格：在石丘那一片里是 0，往外按横、竖里较大的那个算（走方格的距离） */
export function caveEdgeDist(plan: CavePlan, x: number, z: number): number {
  const r = caveOuterRect(plan);
  return Math.max(r.minX - x, x - r.maxX, r.minZ - z, z - r.maxZ, 0);
}

/** 这个位置算不算「这个洞附近」：在石丘里，或者离外壳不超过 range 格（洞外附近刷在哪、上限数几只，都按它量） */
export function nearCavePlan(plan: CavePlan, x: number, z: number, range: number): boolean {
  return caveEdgeDist(plan, Math.floor(x), Math.floor(z)) <= range;
}

/** 确定性伪随机（和 TerrainGen 同一套思路，按区块坐标 + 地形种子算） */
function hash2(x: number, z: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 974634)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function makeRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ri = (rand: () => number, min: number, max: number): number =>
  max <= min ? min : min + Math.floor(rand() * (max - min + 1));

/** 给某个区块规划洞穴：没有就返回 null（每个区块最多一个洞穴） */
export function planCave(
  cx: number, cz: number, seed: number,
  heightAt: (wx: number, wz: number) => number,
): CavePlan | null {
  const roll = hash2(cx * 17 + 3, cz * 19 + 7, seed);
  const kind: 'zombie' | 'natural' | null =
    roll < CAVES.ZOMBIE_CHANCE ? 'zombie'
      : roll < CAVES.ZOMBIE_CHANCE + CAVES.NATURAL_CHANCE ? 'natural' : null;
  if (!kind) return null;

  const rand = makeRand(Math.floor(hash2(cx * 31 + 5, cz * 37 + 11, seed) * 0xffffffff));
  const zombie = kind === 'zombie';
  const len = zombie ? ri(rand, CAVES.ZOMBIE_LEN_MIN, CAVES.ZOMBIE_LEN_MAX) : ri(rand, CAVES.NATURAL_LEN_MIN, CAVES.NATURAL_LEN_MAX);
  const wid = zombie ? ri(rand, CAVES.ZOMBIE_WID_MIN, CAVES.ZOMBIE_WID_MAX) : ri(rand, CAVES.NATURAL_WID_MIN, CAVES.NATURAL_WID_MAX);
  const hgt = zombie ? ri(rand, CAVES.ZOMBIE_H_MIN, CAVES.ZOMBIE_H_MAX) : ri(rand, CAVES.NATURAL_H_MIN, CAVES.NATURAL_H_MAX);
  const shell = zombie ? ri(rand, CAVES.ZOMBIE_SHELL_MIN, CAVES.ZOMBIE_SHELL_MAX) : ri(rand, CAVES.NATURAL_SHELL_MIN, CAVES.NATURAL_SHELL_MAX);
  const outerL = len + shell * 2;
  const outerW = wid + shell * 2;
  if (outerL > CHUNK.SIZE || outerW > CHUNK.SIZE) return null;
  const lx0 = ri(rand, 0, CHUNK.SIZE - outerL);
  const lz0 = ri(rand, 0, CHUNK.SIZE - outerW);
  const baseX = cx * CHUNK.SIZE;
  const baseZ = cz * CHUNK.SIZE;

  // 占地范围内的地表高度：地下洞用来防戳出地表，地表洞用来把石丘架在地表之上
  let minH = CHUNK.HEIGHT;
  let maxH = 0;
  for (let dx = 0; dx < outerL; dx++) {
    for (let dz = 0; dz < outerW; dz++) {
      const h = heightAt(baseX + lx0 + dx, baseZ + lz0 + dz);
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }

  let y0: number;
  let baseY: number;
  let door: CaveDoor | null = null;

  if (zombie) {
    // 地下僵尸洞穴：外壳顶不能戳出地表
    const yMin = CAVES.ZOMBIE_Y_MIN;
    const yHardMax = CAVES.ZOMBIE_Y_MAX - hgt + 1;
    const yMax = Math.min(yHardMax, minH - hgt - shell - 1);
    if (yMax < yMin) return null;
    y0 = ri(rand, yMin, yMax);
    baseY = y0 - shell;
  } else {
    // 地表石丘：门底跟门外地表齐平（玩家平着走进去），空腔地板 = 门底高度
    const x0 = baseX + lx0 + shell;
    const z0 = baseZ + lz0 + shell;
    const doorW = CAVES.NATURAL_DOOR_W;
    const options: { side: CaveDoor['side']; g: number; a0: number; a1: number }[] = [];
    const push = (side: CaveDoor['side'], wx: (a: number) => number, wz: (a: number) => number, a0: number, a1: number): void => {
      let g = 0;
      for (let a = a0; a <= a1; a++) g = Math.max(g, heightAt(wx(a), wz(a)));
      options.push({ side, g, a0, a1 });
    };
    const zc = z0 + ((wid - doorW) >> 1);
    const xc = x0 + ((len - doorW) >> 1);
    // 门外两级平台都要留在本区块内（applyCave 只改当前区块），所以各让出 2 格
    if (lx0 >= 2) push('x-', () => x0 - shell - 1, (a) => a, zc, zc + doorW - 1);
    if (lx0 + outerL <= CHUNK.SIZE - 2) push('x+', () => x0 + len + shell, (a) => a, zc, zc + doorW - 1);
    if (lz0 >= 2) push('z-', (a) => a, () => z0 - shell - 1, xc, xc + doorW - 1);
    if (lz0 + outerW <= CHUNK.SIZE - 2) push('z+', (a) => a, () => z0 + wid + shell, xc, xc + doorW - 1);
    if (options.length === 0) return null;
    options.sort((a, b) => b.g - a.g); // 门外地表越高，门底越高，石丘露出越多
    const chosen = options[0];
    y0 = chosen.g;                     // 门底 = 门外地表，平进
    if (y0 + hgt + shell - 1 >= CHUNK.HEIGHT) return null;
    baseY = Math.max(0, Math.min(minH, y0) - 1);
    door = { side: chosen.side, a0: chosen.a0, a1: chosen.a1 };
  }

  const x0 = baseX + lx0 + shell;
  const z0 = baseZ + lz0 + shell;

  // 内部空腔：天然矿洞是规整空心长方体；僵尸洞穴把边角随机削掉一些，看起来不规则
  const interior = new Uint8Array(len * hgt * wid);
  const idx = (ix: number, iy: number, iz: number): number => (iy * len + ix) * wid + iz;
  for (let iy = 0; iy < hgt; iy++) {
    for (let ix = 0; ix < len; ix++) {
      for (let iz = 0; iz < wid; iz++) {
        let air = 1;
        if (zombie) {
          const edges = (ix === 0 || ix === len - 1 ? 1 : 0)
            + (iy === 0 || iy === hgt - 1 ? 1 : 0)
            + (iz === 0 || iz === wid - 1 ? 1 : 0);
          if (edges >= 2 && hash2(cx * 131 + ix * 17 + iy * 29, cz * 137 + iz * 19 + iy * 31, seed + 17) < 0.55) air = 0;
        }
        interior[idx(ix, iy, iz)] = air;
      }
    }
  }

  // 洞里刷怪：都站在空腔地板上（脚底 y0，头顶至少留 2 格空气）
  const mobs: CaveMobSpawn[] = [];
  const addMobs = (k: CaveMobKind, count: number): void => {
    for (let n = 0; n < count; n++) {
      for (let tries = 0; tries < 80; tries++) {
        const ix = ri(rand, 0, len - 1);
        const iz = ri(rand, 0, wid - 1);
        if (!interior[idx(ix, 0, iz)]) continue;
        if (hgt >= 2 && !interior[idx(ix, 1, iz)]) continue;
        const x = x0 + ix + 0.5;
        const z = z0 + iz + 0.5;
        if (mobs.some((m) => Math.abs(m.x - x) < 0.4 && Math.abs(m.z - z) < 0.4)) continue;
        mobs.push({ kind: k, x, y: y0 + 0.05, z });
        break;
      }
    }
  };
  if (zombie) {
    addMobs('normal', ri(rand, CAVES.ZOMBIE_NORMAL_MIN, CAVES.ZOMBIE_NORMAL_MAX));
    addMobs('blood', ri(rand, CAVES.ZOMBIE_BLOOD_MIN, CAVES.ZOMBIE_BLOOD_MAX));
    addMobs('corrupt', CAVES.ZOMBIE_CORRUPT);
  } else {
    addMobs('normal', ri(rand, CAVES.NATURAL_NORMAL_MIN, CAVES.NATURAL_NORMAL_MAX));
    addMobs('blood', ri(rand, CAVES.NATURAL_BLOOD_MIN, CAVES.NATURAL_BLOOD_MAX));
    addMobs('creeper', ri(rand, CAVES.NATURAL_CREEPER_MIN, CAVES.NATURAL_CREEPER_MAX));
  }

  return { cx, cz, kind, x0, y0, z0, baseY, len, wid, hgt, shell, interior, mobs, door };
}

/** 把规划好的洞穴写进区块：外壳（石头）+ 空腔（空气），天然矿洞额外开门洞和门外台地 */
export function applyCave(chunk: Chunk, plan: CavePlan): void {
  const baseX = chunk.cx * CHUNK.SIZE;
  const baseZ = chunk.cz * CHUNK.SIZE;
  const outerX0 = plan.x0 - baseX - plan.shell;
  const outerZ0 = plan.z0 - baseZ - plan.shell;
  const outerL = plan.len + plan.shell * 2;
  const outerW = plan.wid + plan.shell * 2;
  const topY = plan.y0 + plan.hgt + plan.shell - 1;
  for (let y = plan.baseY; y <= topY; y++) {
    if (y < 0 || y >= CHUNK.HEIGHT) continue;
    const iy = y - plan.y0;
    for (let ox = 0; ox < outerL; ox++) {
      const lx = outerX0 + ox;
      if (lx < 0 || lx >= CHUNK.SIZE) continue;
      const ix = ox - plan.shell;
      for (let oz = 0; oz < outerW; oz++) {
        const lz = outerZ0 + oz;
        if (lz < 0 || lz >= CHUNK.SIZE) continue;
        const iz = oz - plan.shell;
        let id = STONE;
        if (ix >= 0 && ix < plan.len && iy >= 0 && iy < plan.hgt && iz >= 0 && iz < plan.wid) {
          if (plan.interior[(iy * plan.len + ix) * plan.wid + iz]) id = AIR;
        }
        chunk.data[Chunk.index(lx, y, lz)] = id;
      }
    }
  }

  // 天然矿洞门洞：2 格高，从外壳外表面通到内部空腔；门外再铺一小段平台，落差大也能走进去
  if (plan.door) {
    const d = plan.door;
    const open = (wx: number, wz: number): void => {
      const lx = wx - baseX, lz = wz - baseZ;
      if (lx < 0 || lx >= CHUNK.SIZE || lz < 0 || lz >= CHUNK.SIZE) return;
      for (let y = plan.y0; y <= plan.y0 + 1; y++) {
        if (y >= 0 && y < CHUNK.HEIGHT) chunk.data[Chunk.index(lx, y, lz)] = AIR;
      }
      const fy = plan.y0 - 1; // 脚下铺石头，站得住
      if (fy >= 0 && fy < CHUNK.HEIGHT) chunk.data[Chunk.index(lx, fy, lz)] = STONE;
    };
    if (d.side === 'x-' || d.side === 'x+') {
      const xs = d.side === 'x-' ? plan.x0 - plan.shell : plan.x0 + plan.len;
      for (let s = 0; s < plan.shell; s++) for (let a = d.a0; a <= d.a1; a++) open(xs + s, a);
      const outStart = d.side === 'x-' ? xs - 2 : xs + plan.shell;
      for (let s = 0; s < 2; s++) for (let a = d.a0; a <= d.a1; a++) open(outStart + s, a);
    } else {
      const zs = d.side === 'z-' ? plan.z0 - plan.shell : plan.z0 + plan.wid;
      for (let s = 0; s < plan.shell; s++) for (let a = d.a0; a <= d.a1; a++) open(a, zs + s);
      const outStart = d.side === 'z-' ? zs - 2 : zs + plan.shell;
      for (let s = 0; s < 2; s++) for (let a = d.a0; a <= d.a1; a++) open(a, outStart + s);
    }
  }
}
