/** 风怪的模型（沙风怪 / 风雪怪，2026-12-19 用户定）：身体是一个上宽下窄的龙卷风（一节一节的八棱柱，整体会转，里面卷着几粒碎块），
 *  顶上一个沙色 / 雪色的僵尸头（白眼珠 + 黄 / 蓝瞳孔），没有脚，两只手是两个迷你沙块 / 雪块。
 *  只管长相和转圈；怎么走、怎么扔球在 wind.ts */

import * as THREE from 'three';
import { WIND } from '../../config';
import type { ZombieKind } from './Zombie';

export interface WindParts {
  /** 会转的龙卷风（每帧改它的 rotation.y） */
  funnel: THREE.Group;
  /** 两只手：原地一上一下地飘 */
  hands: THREE.Mesh[];
  /** 手平时在多高（从脚底往上算） */
  handY: number;
}

interface Look {
  /** 龙卷风的几节：深浅交替，转起来才看得出在转 */
  body: number[];
  /** 卷在风里的碎块 */
  chip: number;
  head: number;
  hand: number;
  /** 瞳孔：沙风怪黄、风雪怪蓝 */
  pupil: number;
}

const LOOKS: Record<'sandwind' | 'snowwind', Look> = {
  sandwind: { body: [0xd9c27a, 0xcdb267, 0xe3cf8e], chip: 0xa8904c, head: 0xd9c27a, hand: 0xd9c27a, pupil: 0xffd020 },
  snowwind: { body: [0xf4f8ff, 0xdfe8f6, 0xffffff], chip: 0xb8c8e0, head: 0xf4f8ff, hand: 0xf4f8ff, pupil: 0x3080ff },
};

const FUNNEL_TOP = 1.34;    // 龙卷风顶到多高（头就坐在上面）
const FUNNEL_SEGMENTS = 6;  // 龙卷风分几节
const R_BOTTOM = 0.14;      // 贴地那一圈多粗
const R_TOP = 0.52;         // 顶上那一圈多粗
const CHIPS = 8;            // 卷在风里的碎块有几粒

const paints = new Map<number, THREE.MeshLambertMaterial>();
const mat = (c:number) => {
  if (!paints.has(c)) paints.set(c, new THREE.MeshLambertMaterial({color:c,flatShading:true}));
  return paints.get(c)!;
};
const cube = new THREE.BoxGeometry(1,1,1);
const segments: THREE.CylinderGeometry[] = [];

const box = (parent: THREE.Object3D, w: number, h: number, l: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
  const mesh = new THREE.Mesh(cube, m);
  mesh.scale.set(w,h,l);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
};

/** 搭一只风怪：往 group 里加龙卷风、头、两只手。头的位置和普通僵尸一样（中心 1.55 高，脸朝 -z），血条/受击盒子不用改 */
export function buildWindMesh(group: THREE.Group, kind: ZombieKind): WindParts {
  const look = LOOKS[kind as 'sandwind' | 'snowwind'] ?? LOOKS.sandwind;
  // 龙卷风：一节一节摞起来，越往上越粗。t = 高度比例（0 在地上、1 在顶上），1.5 次方 = 下面细得久、上面猛地张开
  const funnel = new THREE.Group();
  group.add(funnel);
  const segH = FUNNEL_TOP / FUNNEL_SEGMENTS;
  const radius = (t: number): number => R_BOTTOM + (R_TOP - R_BOTTOM) * t ** 1.5;
  const bodyMats = look.body.map(mat);
  for (let i = 0; i < FUNNEL_SEGMENTS; i++) {
    const seg = new THREE.Mesh(segments[i] ??= new THREE.CylinderGeometry(radius((i + 1) / FUNNEL_SEGMENTS), radius(i / FUNNEL_SEGMENTS), segH, 8), bodyMats[i % bodyMats.length]);
    seg.position.y = segH * (i + 0.5);
    seg.castShadow = true;
    funnel.add(seg);
  }
  // 卷在风里的碎块：贴着龙卷风外壁螺旋着往上排，跟着一起转
  const chipMat = mat(look.chip);
  for (let i = 0; i < CHIPS; i++) {
    const t = (i + 0.5) / CHIPS;
    const r = radius(t) + 0.03;
    const a = i * 2.4; // 每块错开一个角度
    box(funnel, 0.1, 0.1, 0.1, Math.cos(a) * r, t * FUNNEL_TOP, Math.sin(a) * r, chipMat);
  }
  // 头：沙色 / 雪色，白眼珠里嵌一粒黄 / 蓝瞳孔，底下一道嘴（尺寸、位置照普通僵尸的头）
  box(group, 0.42, 0.42, 0.42, 0, 1.55, 0, mat(look.head));
  const white = mat(0xffffff);
  const pupil = mat(look.pupil);
  box(group, 0.11, 0.1, 0.01, -0.11, 1.6, -0.215, white);   // 左眼珠
  box(group, 0.11, 0.1, 0.01, 0.11, 1.6, -0.215, white);    // 右眼珠
  box(group, 0.05, 0.06, 0.01, -0.11, 1.6, -0.222, pupil);  // 左瞳孔
  box(group, 0.05, 0.06, 0.01, 0.11, 1.6, -0.222, pupil);   // 右瞳孔
  box(group, 0.15, 0.04, 0.01, 0, 1.44, -0.215, mat(0x2a1a1a)); // 嘴
  // 两只手：迷你沙块 / 雪块，飘在身体两边（球就是从这只手的高度扔出去的，见 WIND.HAND_HEIGHT）
  const handMat = mat(look.hand);
  const handY = WIND.HAND_HEIGHT;
  const hands = [
    box(group, 0.22, 0.22, 0.22, -0.5, handY, -0.1, handMat),
    box(group, 0.22, 0.22, 0.22, 0.5, handY, -0.1, handMat),
  ];
  return { funnel, hands, handY };
}

/** 每帧：龙卷风转圈、两只手一上一下地飘。t = 这只怪自己的计时（Zombie 的 hoverT，每只错开一点，不会齐刷刷） */
export function spinWind(parts: WindParts, t: number): void {
  parts.funnel.rotation.y = t * WIND.SPIN_SPEED;
  parts.hands.forEach((h, i) => { h.position.y = parts.handY + Math.sin(t * 4 + i * Math.PI) * 0.08; });
}
