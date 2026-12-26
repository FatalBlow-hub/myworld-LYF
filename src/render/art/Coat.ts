import * as THREE from 'three';

type Fur = 'feather' | 'fur' | 'scale' | 'wool' | 'tabby';
const maps = new Map<Fur, THREE.DataTexture>();
/** 共用灰阶点阵，叠在每个物种自己的毛色上。保留羽毛、染色羊毛与掉落的对应关系。 */
function pattern(kind: Fur) {
  const old = maps.get(kind);
  if (old) return old;
  const a = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const i = 4 * (x + y * 16),
        k = (x * 19 + y * 29 + x * y * 7) % 33;
      const scale = (x + ((y >> 2) % 2) * 2) % 4;
      let v = 242 + (k % 12);
      if (kind === 'feather') v = y % 4 === 3 && scale !== 3 ? 193 : scale === 0 ? 233 : 255;
      if (kind === 'scale') v = (y + (scale % 3)) % 4 === 3 ? 188 : k < 11 ? 255 : 233;
      if (kind === 'wool') v = (y + Number(scale === 2)) % 4 === 3 ? 219 : k < 11 ? 245 : 255;
      if (kind === 'tabby' && y < 7 && x % 5 < 2 && y < 7 - (x % 5) * 3) v = 184;
      if (kind === 'fur' && k < 5) v = 218;
      a.set([v, Math.min(255, v + 1), Math.min(255, v + (255 - v) * 0.16), 255], i);
    }
  const tex = new THREE.DataTexture(a, 16, 16);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  maps.set(kind, tex);
  return tex;
}

export function coat(group: THREE.Group, kind: Fur) {
  const map = pattern(kind);
  for (const m of group.children) {
    if (!(m instanceof THREE.Mesh) || !(m.geometry instanceof THREE.BoxGeometry)) continue;
    const { width, height, depth } = m.geometry.parameters;
    if (Math.max(width, height, depth) < 0.22) continue;
    if (m.material instanceof THREE.MeshLambertMaterial) m.material.map = map;
  }
}
