import { variant } from '../textures/Valley';
/** 区块网格化 — 把方块数据变成三角形：普通方块只画看得见的面，异形方块按碰撞盒画 */

import * as THREE from 'three';
import { AO_CURVE, BAMBOO_FX, CHUNK, FACE_SHADE, WIND_FX } from '../../config';
import { AIR, BLOCKS, BlockDef, DANDELION, POPPY, SEAWEED, TALL_GRASS, WATER, isSwamp } from '../../world/blocks/Block';
import { BAMBOO_NODE_RING, Box, FOUNTAIN_WATER, META_DIRS, renderBoxes } from '../../world/recipes/Shapes';
import { World } from '../../world/World';
import { Atlas } from '../textures/Textures';

/** 立方体 6 个面的顶点（单位格），配合三角索引 0-1-2 / 0-2-3 */
const FACES = [
  { n: [1, 0, 0],  v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], tex: 'side' },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], tex: 'side' },
  { n: [0, 1, 0],  v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], tex: 'top' },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], tex: 'bottom' },
  { n: [0, 0, 1],  v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], tex: 'side' },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], tex: 'side' },
] as const;

/** 面法线 → 方向序号（META_DIRS 的顺序：-z +x +z -x）；上下返回 -1 */
function dirIndex(n: readonly number[]): number {
  if (n[2] === -1) return 0;
  if (n[0] === 1) return 1;
  if (n[2] === 1) return 2;
  if (n[0] === -1) return 3;
  return -1;
}

const QUAD_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const WATER_TOP_DIP = 0.12; // 水面比顶面矮一点，更像水
const CROP_DIP = 0.2;       // 长在水上的植物（水稻）往下沉这么多，杆子像插在水里
const EPS = 1e-4;

interface GeoArrays {
  pos: number[];
  normal: number[];
  uv: number[];
  color: number[];
  effect: number[];
  index: number[];
}

function createGeoArrays(): GeoArrays {
  return { pos: [], normal: [], uv: [], color: [], effect: [], index: [] };
}

const DEFAULT_AO: readonly [number, number, number, number] = [1, 1, 1, 1];
const DEFAULT_EFFECT: readonly [number, number, number, number] = [0, 0, 0, 0];
const CANOPY = [.28,.28,.28,.28] as const;
const WATER_TOP_EFFECT: readonly [number, number, number, number] = [1, 1, 1, 1];
const CROSS_FRONT_EFFECT: readonly [number, number, number, number] = [0, 0, 1, 1];
const CROSS_BACK_EFFECT: readonly [number, number, number, number] = [1, 1, 0, 0];
const WILD_PLANTS = new Set<number>([TALL_GRASS, DANDELION, POPPY, SEAWEED]);

/** 属于液体族（水 + 五种泽液） */
function isLiquid(id: number): boolean {
  return id === WATER || isSwamp(id);
}

/** 面法线 → 面方向明暗系数（顶 1.0 / ±z 0.86 / ±x 0.76 / 底 0.6） */
function faceShade(n: readonly number[]): number {
  if (n[1] === 1) return FACE_SHADE.TOP;
  if (n[1] === -1) return FACE_SHADE.BOTTOM;
  if (n[2] !== 0) return FACE_SHADE.SIDE_Z;
  return FACE_SHADE.SIDE_X;
}

function pushQuad(
  g: GeoArrays,
  verts: number[][],
  normal: readonly number[],
  uvRect: [number, number, number, number],
  flipY = false,
  ao: readonly [number, number, number, number] = DEFAULT_AO,
  shade = 1,
  effects: readonly [number, number, number, number] = DEFAULT_EFFECT,
  light = 1,
): void {
  const base = g.pos.length / 3;
  for (let i = 0; i < 4; i++) {
    g.pos.push(verts[i][0], verts[i][1], verts[i][2]);
    g.normal.push(normal[0], normal[1], normal[2]);
    g.uv.push(
      uvRect[0] + QUAD_UV[i][0] * (uvRect[2] - uvRect[0]),
      uvRect[1] + (flipY ? 1 - QUAD_UV[i][1] : QUAD_UV[i][1]) * (uvRect[3] - uvRect[1]),
    );
    const c = ao[i] * shade * light;
    g.color.push(c, c, c);
    g.effect.push(effects[i]);
  }
  if (ao[0] + ao[2] < ao[1] + ao[3]) {
    g.index.push(base + 1, base + 2, base + 3, base, base + 1, base + 3);
  } else {
    g.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

function toGeometry(g: GeoArrays): THREE.BufferGeometry | null {
  if (g.index.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.normal, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(g.color, 3));
  geo.setAttribute('aEffect', new THREE.Float32BufferAttribute(g.effect, 1));
  geo.setIndex(g.index);
  return geo;
}

function texOf(tex: BlockDef['tex'], faceTex: string): string {
  return faceTex === 'top' ? tex.top : faceTex === 'bottom' ? (tex.bottom ?? tex.side) : tex.side;
}

/** 邻居是不是不透光的完整方块（是的话贴着的面不用画） */
function opaqueCube(id: number): boolean {
  const d = BLOCKS[id];
  return !!d && d.solid && !d.seeThrough && !d.shape && !d.doorPanel;
}

/** 天空光等级上限（0 = 完全没光，封闭洞穴/室内就是 0） */
const SKY_MAX = 15;

/**
 * 算一个区块的天空光（0~15）：先按列从上往下灌直射天光（遇到不透光方块就挡住），
 * 再从有光格向四周做 BFS 衰减扩散（每走一格 -1，最多传 14 格）。
 * 只算本区块内部；区块外的边界格子用“头顶有没有遮挡”兜底。
 */
function computeSkyLight(world: World, cx: number, cz: number): Uint8Array {
  const S = CHUNK.SIZE, H = CHUNK.HEIGHT;
  const light = new Uint8Array(S * H * S);
  const opaque = new Uint8Array(S * H * S);
  const baseX = cx * S, baseZ = cz * S;
  const queue: number[] = [];
  for (let x = 0; x < S; x++) {
    for (let z = 0; z < S; z++) {
      let open = true;
      for (let y = H - 1; y >= 0; y--) {
        const i = (y * S + z) * S + x;
        const op = lightOpaque(world.getBlock(baseX + x, y, baseZ + z));
        opaque[i] = op ? 1 : 0;
        if (op) open = false;
        else if (open) {
          light[i] = SKY_MAX;
          queue.push(i);
        }
      }
    }
  }
  let head = 0;
  while (head < queue.length) {
    const i = queue[head++];
    const l = light[i];
    if (l <= 1) continue;
    const nl = l - 1;
    const x = i % S;
    const z = Math.floor(i / S) % S;
    const y = Math.floor(i / (S * S));
    const relax = (ni: number): void => {
      if (opaque[ni] || light[ni] >= nl) return;
      light[ni] = nl;
      queue.push(ni);
    };
    if (x > 0) relax(i - 1);
    if (x < S - 1) relax(i + 1);
    if (z > 0) relax(i - S);
    if (z < S - 1) relax(i + S);
    if (y > 0) relax(i - S * S);
    if (y < H - 1) relax(i + S * S);
  }
  return light;
}

/** 天空光/不透光判定（形状方块、玻璃、水、门、花草都算透光） */
function lightOpaque(id: number): boolean {
  const d = BLOCKS[id];
  return !!d && d.solid && !d.seeThrough && !d.shape && !d.doorPanel;
}

/** 采样完整方块某面 4 个顶点的 AO 亮度系数（沿法线偏移到相邻空气格后看两正交侧邻 + 对角邻） */
function sampleFaceAO(world: World, wx: number, y: number, wz: number, face: (typeof FACES)[number]): [number, number, number, number] {
  const [nx, ny, nz] = face.n;
  const ax = wx + nx, ay = y + ny, az = wz + nz;
  const out: [number, number, number, number] = [1, 1, 1, 1];
  for (let i = 0; i < 4; i++) {
    const [vx, vy, vz] = face.v[i];
    const sx = nx === 0 ? (vx ? 1 : -1) : 0;
    const sy = ny === 0 ? (vy ? 1 : -1) : 0;
    const sz = nz === 0 ? (vz ? 1 : -1) : 0;
    let s1 = 0, s2 = 0;
    if (nx !== 0) {
      s1 = opaqueCube(world.getBlock(ax, ay + sy, az)) ? 1 : 0;
      s2 = opaqueCube(world.getBlock(ax, ay, az + sz)) ? 1 : 0;
    } else if (ny !== 0) {
      s1 = opaqueCube(world.getBlock(ax + sx, ay, az)) ? 1 : 0;
      s2 = opaqueCube(world.getBlock(ax, ay, az + sz)) ? 1 : 0;
    } else {
      s1 = opaqueCube(world.getBlock(ax + sx, ay, az)) ? 1 : 0;
      s2 = opaqueCube(world.getBlock(ax, ay + sy, az)) ? 1 : 0;
    }
    const corner = (s1 && s2) ? 0 : (opaqueCube(world.getBlock(ax + sx, ay + sy, az + sz)) ? 1 : 0);
    const occ = (s1 && s2) ? 3 : (s1 + s2 + corner);
    out[i] = AO_CURVE[occ];
  }
  return out;
}

/** 盒子的某个面贴在格子边界上吗（贴了才需要查邻居遮挡） */
function onBoundary(b: Box, n: readonly number[]): boolean {
  if (n[0] === 1) return b[3] >= 1 - EPS;
  if (n[0] === -1) return b[0] <= EPS;
  if (n[1] === 1) return b[4] >= 1 - EPS;
  if (n[1] === -1) return b[1] <= EPS;
  if (n[2] === 1) return b[5] >= 1 - EPS;
  return b[2] <= EPS;
}

/** 画一个盒子（在格子内的任意小盒子），六个面按遮挡和贴图规则出 */
function emitBox(g: GeoArrays, atlas: Atlas, world: World, wx: number, y: number, wz: number, b: Box, def: BlockDef, meta: number, light = 1): void {
  const frontIdx = def.oriented ? (meta + 2) % 4 : -9; // 正面朝放方块的人
  // 床头那格（meta≥4）换成枕头贴图
  const texSet = (def.shape === 'bed' && meta >= 4 && def.texHead) ? def.texHead : def.tex;
  for (const face of FACES) {
    const n = face.n;
    if (onBoundary(b, n)) {
      const nid = world.getBlock(wx + n[0], y + n[1], wz + n[2]);
      if (opaqueCube(nid)) continue;
    }
    let tex = texOf(texSet, face.tex);
    if (dirIndex(n) === frontIdx && def.tex.front) tex = def.tex.front;
    const verts = face.v.map(([vx, vy, vz]) => [
      wx + b[0] + vx * (b[3] - b[0]),
      y + b[1] + vy * (b[4] - b[1]),
      wz + b[2] + vz * (b[5] - b[2]),
    ]);
    pushQuad(g, verts, n, atlas.uv(tex), false, DEFAULT_AO, def.glow ? 1 : faceShade(n), DEFAULT_EFFECT, def.glow ? 1 : light);
  }
}

export interface ChunkMesh {
  opaque: THREE.BufferGeometry | null;
  water: THREE.BufferGeometry | null;
  /** 会发光的方块（星空系列）：不受光照影响，夜里也亮 */
  glow: THREE.BufferGeometry | null;
}

/** 为一个区块生成三套网格：不透明、半透明（水/玻璃）、发光各一套 */
export function meshChunk(world: World, cx: number, cz: number, atlas: Atlas): ChunkMesh {
  const solid = createGeoArrays();
  const water = createGeoArrays();
  const glow = createGeoArrays();
  const baseX = cx * CHUNK.SIZE;
  const baseZ = cz * CHUNK.SIZE;
  const sky = computeSkyLight(world, cx, cz);
  const S = CHUNK.SIZE, H = CHUNK.HEIGHT;
  const skyAt = (lx: number, y: number, lz: number): number => {
    if (y < 0 || y >= H) return 0;
    if (lx >= 0 && lx < S && lz >= 0 && lz < S) return sky[(y * S + lz) * S + lx] / SKY_MAX;
    // 区块外：头顶（含本格）没有不透光方块就算有直射天光
    const wx = baseX + lx, wz = baseZ + lz;
    for (let yy = H - 1; yy >= y; yy--) if (lightOpaque(world.getBlock(wx, yy, wz))) return 0;
    return 1;
  };

  for (let y = 0; y < CHUNK.HEIGHT; y++) {
    for (let z = 0; z < CHUNK.SIZE; z++) {
      for (let x = 0; x < CHUNK.SIZE; x++) {
        const wx = baseX + x;
        const wz = baseZ + z;
        const id = world.getBlock(wx, y, wz);
        if (id === AIR) continue;
        const def = BLOCKS[id];
        const meta = world.getMeta(wx, y, wz);

        // 花草：两张交叉薄片，不走盒子逻辑；底下是水就往水里沉一点（水稻像插在水里）
        if (def.shape === 'cross') {
          const dip = world.getBlock(wx, y - 1, wz) === WATER ? CROP_DIP : 0;
          emitCross(solid, atlas, wx, y - dip, wz, id, def.tex.side, false, undefined, skyAt(x, y, z));
          continue;
        }

        // 异形方块：按渲染盒画（星空床/星空地毯等发光异形走 glow 层）
        if (def.shape || def.doorPanel) {
          const shapeTarget = def.glow ? glow : solid;
          const shapeLight = def.glow ? 1 : skyAt(x, y, z);
          for (const b of renderBoxes(id, meta)) emitBox(shapeTarget, atlas, world, wx, y, wz, b, def, meta, shapeLight);
          if (def.shape === 'fence') emitFenceBars(shapeTarget, atlas, world, wx, y, wz, def, meta, shapeLight);
          // 喷泉水面画到半透明层，真·透明水，顶面打标参与波浪波光
          if (def.shape === 'fountain') for (const b of FOUNTAIN_WATER) emitPlainBox(water, atlas, wx, y, wz, b, 'water', true, shapeLight);
          if (def.shape === 'bamboo') {
            // 竹节箍：比杆子粗一圈的小盒子，一节套一节才看得出竹节
            emitPlainBox(shapeTarget, atlas, wx, y, wz, BAMBOO_NODE_RING, 'bamboo_node', false, shapeLight);
            // 竹叶只长在梢头：最顶上一大丛，顶下一节一小丛，再往下就是光杆
            if (world.getBlock(wx, y + 1, wz) !== id) {
              emitCross(solid, atlas, wx, y, wz, id, 'bamboo_leaves', true, BAMBOO_FX.LEAF_SPAN, shapeLight);
            } else if (world.getBlock(wx, y + 2, wz) !== id) {
              emitCross(solid, atlas, wx, y, wz, id, 'bamboo_leaves_small', true, BAMBOO_FX.SMALL_LEAF_SPAN, shapeLight);
            }
          }
          continue;
        }

        const target = def.alphaBlend ? water : def.glow ? glow : solid;
        for (const face of FACES) {
          const nid = world.getBlock(wx + face.n[0], y + face.n[1], wz + face.n[2]);
          const nd = BLOCKS[nid];
          if (nd?.solid && !nd.seeThrough && !nd.shape && !nd.doorPanel) continue;
          // 同种透明方块贴在一起时不画中间的面（水-水、玻璃-玻璃）
          if (nid === id && def.seeThrough) continue;

          let texKey = texOf(def.tex, face.tex);
          if (def.oriented && dirIndex(face.n) === (meta + 2) % 4 && def.tex.front) {
            texKey = def.tex.front;
          }
          const uvRect = atlas.uv(variant(texKey,wx,y,wz));
          const verts = face.v.map(([vx, vy, vz]) => {
            // 水面下沉一点（最上面一层水才下沉）
            const dip = id === WATER && face.n[1] === 1 && world.getBlock(wx, y + 1, wz) !== WATER
              ? WATER_TOP_DIP : 0;
            return [wx + vx, y + vy - dip, wz + vz];
          });
          const ao = def.glow ? DEFAULT_AO : sampleFaceAO(world, wx, y, wz, face);
          const shade = def.glow ? 1 : faceShade(face.n);
          const effects = isLiquid(id) && face.n[1] === 1 && !isLiquid(nid) ? WATER_TOP_EFFECT : texKey.startsWith('leaves') ? CANOPY : DEFAULT_EFFECT;
          const light = def.glow ? 1 : skyAt(x + face.n[0], y + face.n[1], z + face.n[2]);
          pushQuad(target, verts, face.n, uvRect, false, ao, shade, effects, light);
        }
      }
    }
  }

  return { opaque: toGeometry(solid), water: toGeometry(water), glow: toGeometry(glow) };
}

/** 画一个六面都出的盒子、指定贴图：给喷泉的水面用（不查遮挡，反正藏在造型里） */
function emitPlainBox(
  g: GeoArrays,
  atlas: Atlas,
  wx: number,
  y: number,
  wz: number,
  b: Box,
  tex: string,
  markTopWater = false,
  light = 1,
): void {
  const uvRect = atlas.uv(tex);
  for (const face of FACES) {
    const verts = face.v.map(([vx, vy, vz]) => [
      wx + b[0] + vx * (b[3] - b[0]),
      y + b[1] + vy * (b[4] - b[1]),
      wz + b[2] + vz * (b[5] - b[2]),
    ]);
    const effects = markTopWater && face.n[1] === 1 ? WATER_TOP_EFFECT : DEFAULT_EFFECT;
    pushQuad(g, verts, face.n, uvRect, false, DEFAULT_AO, 1, effects, light);
  }
}

/** 基于世界坐标 (wx, wz) 的确定性哈希（0~1），保证同一格植物角度/偏移/高度恒定 */
function hashCoord(wx: number, wz: number, salt: number): number {
  let h = Math.imul(wx ^ salt, 374761393) + Math.imul(wz ^ (salt << 1), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 花草画成两张交叉的斜面薄片，带确定性随机角度/格内微移（野生植物带随机高度），底边钉死顶边随风摆。
 *  centered = 薄片钉在格子正中不偏移：竹叶要长在竹竿上，偏了就显得杆叶分家。
 *  span = 薄片半宽（缺省 WIND_FX.HALF_SPAN；竹叶给大一点，探出格子才像一丛）。 */
function emitCross(g: GeoArrays, atlas: Atlas, wx: number, y: number, wz: number, id: number, tex: string, centered = false, span?: number, light = 1): void {
  const uvRect = atlas.uv(tex);
  const theta = hashCoord(wx, wz, 1) * Math.PI;
  const jitter = centered ? 0 : WIND_FX.OFFSET_MAX;
  const ox = (hashCoord(wx, wz, 2) * 2 - 1) * jitter;
  const oz = (hashCoord(wx, wz, 3) * 2 - 1) * jitter;
  const h = WILD_PLANTS.has(id)
    ? WIND_FX.HEIGHT_MIN + hashCoord(wx, wz, 4) * (WIND_FX.HEIGHT_MAX - WIND_FX.HEIGHT_MIN)
    : 1;
  const cx = wx + 0.5 + ox;
  const cz = wz + 0.5 + oz;
  const r = span ?? WIND_FX.HALF_SPAN;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const dirs: [number, number][] = [[c, s], [-s, c]];
  for (const [dx, dz] of dirs) {
    const rx = dx * r;
    const rz = dz * r;
    const verts = [
      [cx - rx, y, cz - rz],
      [cx + rx, y, cz + rz],
      [cx + rx, y + h, cz + rz],
      [cx - rx, y + h, cz - rz],
    ];
    const n = [-dz, 0, dx];
    pushQuad(g, verts, n, uvRect, false, DEFAULT_AO, 1, CROSS_FRONT_EFFECT, light);
    // 背面：顶点倒过来画一遍，法线取反，贴图上下翻转，effect 数组同步反序保证底0顶1
    pushQuad(g, [...verts].reverse(), [-n[0], n[1], -n[2]], uvRect, true, DEFAULT_AO, 1, CROSS_BACK_EFFECT, light);
  }
}

/** 栅栏往四周伸横杆：旁边是栅栏或实心方块就伸过去 */
function emitFenceBars(g: GeoArrays, atlas: Atlas, world: World, wx: number, y: number, wz: number, def: BlockDef, meta: number, light = 1): void {
  // 朝 +x 方向的两根横杆（高一低）
  const base: Box[] = [
    [0.5, 0.62, 0.4375, 1, 0.82, 0.5625],
    [0.5, 0.32, 0.4375, 1, 0.52, 0.5625],
  ];
  for (let m = 0; m < 4; m++) {
    const d = META_DIRS[m];
    const nid = world.getBlock(wx + d[0], y, wz + d[2]);
    const nd = BLOCKS[nid];
    if (!(nd?.shape === 'fence' || (nd?.solid && !nd?.item))) continue;
    for (const b of base) emitBox(g, atlas, world, wx, y, wz, rotateBar(b, (m - 1 + 4) % 4), def, meta, light);
  }
}

/** 横杆绕中心旋转 rot 个 90° */
function rotateBar(b: Box, rot: number): Box {
  let [x0, y0, z0, x1, y1, z1] = b;
  for (let i = 0; i < rot % 4; i++) {
    const nx0 = 1 - z1, nz0 = x0, nx1 = 1 - z0, nz1 = x1;
    x0 = Math.min(nx0, nx1); x1 = Math.max(nx0, nx1);
    z0 = Math.min(nz0, nz1); z1 = Math.max(nz0, nz1);
  }
  return [x0, y0, z0, x1, y1, z1];
}
