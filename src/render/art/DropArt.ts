import * as THREE from 'three';
import { itemIcon } from './ItemArt';
import type { Atlas } from '../textures/Textures';

/** 每个场景中的同种掉落共用贴图。模型只拥有自己的材质，回收时不能释放共享纹理。 */
const scenes = new WeakMap<THREE.Scene, (id: number) => THREE.Texture>();
export function bindDropArt(scene: THREE.Scene, atlas: Atlas) {
  const cache = new Map<number, THREE.Texture>();
  const loader = new THREE.TextureLoader();
  scenes.set(scene, (id) => {
    const old = cache.get(id);
    if (old) return old;
    const map = loader.load(itemIcon(atlas, id));
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = map.magFilter = THREE.NearestFilter;
    cache.set(id, map);
    return map;
  });
}
export const dropArt = (scene: THREE.Scene, id: number) => scenes.get(scene)?.(id);
