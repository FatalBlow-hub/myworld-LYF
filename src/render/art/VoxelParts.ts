import * as T from 'three';

/** 方块角色共用的零件。按每格 20 个像素建模，一组同材质细节只提交一次绘制。 */
const cube = new T.BoxGeometry(1, 1, 1);
const materials = new Map<string, T.Material>();
const shapes = new Map<string, T.BufferGeometry>();
const unit = 1 / 20;

function grain() {
  const data = new Uint8Array(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    const n = (i * 73 + (i % 16) * Math.floor(i / 16) * 7) % 43;
    const v = n < 3 ? 182 : n < 10 ? 217 : n < 19 ? 236 : 255;
    data.set([v, v, v, 255], i * 4);
  }
  const texture = new T.DataTexture(data, 16, 16);
  texture.needsUpdate = true;
  texture.magFilter = texture.minFilter = T.NearestFilter;
  return texture;
}
const noise = grain();
type Finish = 'cloth' | 'metal' | 'light' | 'spirit' | 'aura';
function material(type: Finish) {
  let mat = materials.get(type);
  if (!mat) {
    const ghost = type === 'spirit' || type === 'aura';
    const opts = {
      vertexColors: true,
      transparent: ghost,
      depthWrite: !ghost,
      opacity: type === 'aura' ? 0.32 : ghost ? 0.76 : 1,
    };
    mat =
      type === 'light' || ghost
        ? new T.MeshBasicMaterial({ ...opts, toneMapped: false })
        : new T.MeshLambertMaterial({ ...opts, map: type === 'cloth' ? noise : null });
    materials.set(type, mat);
  }
  return mat;
}
export class Blocks {
  private pos: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private tint: number[] = [];
  private index: number[] = [];
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, roll = 0, pitch = 0) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, 0, roll));
    const c = new T.Color(color),
      a = cube.attributes,
      v = new T.Vector3(),
      scale = new T.Vector3(w, h, d),
      base = this.pos.length / 3;
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).multiply(scale).applyMatrix4(m);
      this.pos.push((x + v.x) * unit, (y + v.y) * unit, (z + v.z) * unit);
      v.fromBufferAttribute(a.normal, i).transformDirection(m);
      this.normal.push(v.x, v.y, v.z);
      this.uv.push(a.uv.getX(i), a.uv.getY(i));
      const shade = 1 - 0.12 * Math.abs(v.x) + Math.min(v.y, 0) * 0.24;
      this.tint.push(c.r * shade, c.g * shade, c.b * shade);
    }
    for (const i of cube.index!.array) this.index.push(base + i);
  }
  geometry() {
    const g = new T.BufferGeometry();
    for (const [key, values, size] of [
      ['position', this.pos, 3],
      ['normal', this.normal, 3],
      ['uv', this.uv, 2],
      ['color', this.tint, 3],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(values, size));
    g.setIndex(this.index);
    return g;
  }
}
export function part(parent: T.Object3D, key: string, type: Finish, draw: (b: Blocks) => void) {
  let geo = shapes.get(key);
  if (!geo) {
    const blocks = new Blocks();
    draw(blocks);
    geo = blocks.geometry();
    shapes.set(key, geo);
  }
  const mesh = new T.Mesh(geo, material(type));
  mesh.castShadow = type === 'metal' || type === 'cloth';
  mesh.receiveShadow = mesh.castShadow;
  parent.add(mesh);
  return mesh;
}
export function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x * unit, y * unit, z * unit);
  parent.add(g);
  return g;
}

/** 死亡时仅留模型做倒地动画，判定、掉落和经验立即由游戏处理。 */
const dying = new WeakMap<T.Scene, { group: T.Group; time: number }[]>();
export function fall(scene: T.Scene, group: T.Group) {
  const list = dying.get(scene) ?? [];
  list.push({ group, time: 0 });
  dying.set(scene, list);
}
export function updateFallen(scene: T.Scene, dt: number, clear = false) {
  const list = dying.get(scene);
  if (!list) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i],
      p = Math.min(1, (e.time += dt) / 0.43);
    e.group.rotation.z = -p * p * 1.35;
    e.group.scale.setScalar(1 - p ** 4);
    if (p === 1 || clear) {
      e.group.removeFromParent();
      list.splice(i, 1);
    }
  }
}
