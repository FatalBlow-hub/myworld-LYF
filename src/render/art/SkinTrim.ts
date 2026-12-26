/** 人物自带的立体装饰。共用网格和材质，不占装备栏，不改变角色判定。 */
import type { Group, Mesh } from 'three';
import type { CharacterKind } from '../../entities/creatures/Character';
import { ARMOR } from '../../config';
import { type Slots, WAISTBAG_SLOT } from '../../world/blocks/Block';
import { part, joint, type Blocks } from './VoxelParts';

const cream = 0xffefce,
  gold = 0xffc354,
  dark = 0x30213d,
  teal = 0x226966;
const mirror = [-1, 1];

function headwear(b: Blocks, k: CharacterKind) {
  switch (k) {
    case 'starfox':
    case 'dog': {
      const fox = k === 'starfox';
      const fur = fox ? 0xf5798e : 0x46435c;
      for (const s of mirror) {
        // 根部接入头顶，耳廓逐层收窄。耳尖在头饰前方。
        b.box(s * 2.85, 8.32, -2.36, 2.65, 1.86, 1.82, fur, -s * 0.19);
        b.box(s * 3.25, 9.37, -2.36, 1.8, fox ? 1.87 : 1.22, 1.56, fur, -s * 0.19);
        if (fox) b.box(s * 3.61, 10.46, -2.36, 1.02, 1.16, 1.3, cream, -s * 0.19);
        b.box(s * 3, 8.7, -3.27, 1.24, 1.79, 0.26, fox ? 0xffc6a8 : 0xf8a342, -s * 0.25);
        if (fox) {
          b.box(s * 3.8, 2.05, -3.53, 1.24, 1.08, 1.25, cream, s * 0.3);
          b.box(s * 4.13, 2.76, -3.45, 0.95, 0.73, 1.03, cream, s * 0.38);
        }
      }
      break;
    }
    case 'steve':
    case 'alex': {
      const hair = k === 'alex' ? 0xd97726 : 0x492e23;
      b.box(0, 7.58, 0, 8.36, 1.05, 8.36, hair);
      b.box(-1.1, 6.92, -4.02, 3.6, 1.43, 0.62, hair, 0.11);
      b.box(2.82, 6.82, -4, 1.55, 2, 0.52, hair, -0.08);
      if (k === 'alex') {
        b.box(-4, 5.45, -2.85, 0.55, 4.4, 2.39, hair);
        b.box(-3.09, 6.18, -4.15, 1.4, 0.4, 0.55, gold, 0.22);
      }
      break;
    }
    case 'pumpkin':
      b.box(0, 8.31, 0, 1.75, 1.5, 1.71, 0x694827, 0.15);
      b.box(-1.23, 8.62, -0.62, 2.1, 0.54, 1.4, 0x7da739, -0.37);
      break;
    case 'ghost':
      b.box(0, 7.55, 0, 8.6, 1.45, 8.61, 0xf1efff);
      for (const s of mirror) b.box(s * 3.96, 3.8, 0, 0.66, 7.28, 8.4, 0xcac7ef);
      break;
    case 'rainbow':
      for (const s of mirror) {
        b.box(4 * s, 4.9, 0, 0.95, 3.26, 3.15, dark);
        b.box(4.53 * s, 4.9, 0, 0.44, 2.33, 2.26, s === 1 ? 0xff5796 : 0x6efdef);
      }
      b.box(0, 8, 0, 8.65, 0.73, 1.38, dark);
      break;
    case 'white':
    case 'ender':
    case 'bloodmoon': {
      const stone = k === 'white' ? 0x5edfcf : k === 'ender' ? 0xa469ff : 0xff5441;
      b.box(0, 6.67, 0, 8.32, 0.6, 8.3, k === 'white' ? gold : dark);
      b.box(0, 6.58, -4.29, 1.1, 1.1, 0.45, stone, 0.785);
      break;
    }
    case 'tech':
    case 'prismarine':
    case 'crystal': {
      const rim = k === 'tech' ? 0x4f4b89 : k === 'crystal' ? 0x62cfff : 0x4fd3ae;
      b.box(0, 5.93, 0, 8.64, 0.66, 8.53, rim);
      for (const s of mirror) {
        b.box(s * 4, 4.62, 0, 1, 2.4, 2.5, 0x213656);
        b.box(s * 4.5, 4.63, 0, 0.27, 1.57, 1.55, rim, 0.0, 0.78);
        if (k === 'prismarine') b.box(s * 3.57, 6.86, 0, 1, 2.89, 1.05, rim, -s * 0.35);
        if (k === 'crystal') {
          b.box(s * 3.75, 7.1, -2, 1.13, 3.95, 1.34, rim, -s * 0.42);
          b.box(s * 4.42, 8.61, -2, 0.72, 1.2, 1.12, 0xb3fcff, -s * 0.42);
        }
      }
      break;
    }
  }
}

function garment(b: Blocks, k: CharacterKind) {
  if (k === 'starfox') {
    // 薄荷披肩、斜挎邮袋。袋面采用四角星形的黄铜搭扣。
    b.box(0, 4.95, 0, 8.57, 1.61, 4.81, teal);
    b.box(0, 5.29, 0, 8.86, 1.1, 5.13, 0x8ceaba);
    b.box(0, 3.84, 0, 6.72, 0.85, 4.69, 0x56c6a5);
    b.box(-0.3, 0.55, -2.33, 1.03, 9.4, 0.38, 0x72354b, 0.64);
    b.box(-0.3, 0.55, -2.58, 0.51, 9.4, 0.19, 0xffb461, 0.64);
    b.box(1.99, -3.23, -2.73, 4.12, 3.8, 1.42, 0x773f4c);
    b.box(1.99, -3.12, -3.4, 3.68, 3.1, 0.35, 0xc06537);
    b.box(1.99, -2.1, -3.63, 4, 1.53, 0.29, 0xf58b3f);
    b.box(2, -2.9, -3.92, 0.62, 2.74, 0.32, gold);
    b.box(2, -2.9, -3.92, 2.47, 0.63, 0.33, gold);
    b.box(2, -2.9, -4.06, 1.21, 1.21, 0.29, cream, 0.785);
    b.box(0, 3.67, -2.64, 1.1, 1.1, 0.48, gold, 0.785);
    return;
  }
  if (k === 'alex' || k === 'steve') {
    b.box(0, -4.76, 0, 8.26, 1.26, 4.38, 0x53362e);
    b.box(0.33, -4.76, -2.28, 1.79, 1.12, 0.36, 0xe4ae57);
    b.box(0.33, -4.76, -2.49, 0.91, 0.56, 0.19, 0x77432f);
    b.box(k === 'steve' ? 2.63 : -2.63, -4.31, -2.51, 2.12, 2.21, 1.22, 0x965537);
    b.box(k === 'steve' ? 2.63 : -2.63, -3.81, -3.12, 2.2, 0.83, 0.21, 0xc97a41);
    return;
  }
  if (k === 'tech' || k === 'prismarine' || k === 'crystal') {
    const trim = k === 'prismarine' ? 0x78efca : k === 'crystal' ? 0x6fcbff : 0x8263ec;
    for (const s of mirror) b.box(s * 2.61, 3.45, -2.23, 3.92, 0.82, 0.58, trim, s * 0.55);
    b.box(0, 2.13, -2.5, 2.8, 2.8, 0.55, 0x193755, 0.785);
    b.box(0, 2.13, -2.9, 2.05, 2.05, 0.4, trim, 0.785);
    b.box(0, 2.13, -3.15, 1.04, 1.04, 0.39, 0xc1ffff, 0.785);
    return;
  }
  const cloth = {
    dog: 0xf07c27,
    white: 0xfff8d9,
    ghost: 0xdeddfc,
    rainbow: 0x463481,
    bloodmoon: 0x601428,
    pumpkin: 0x883589,
    ender: 0x462270,
  }[k];
  b.box(0, 5.26, 0, 8.58, 1.22, 4.93, cloth);
  for (const s of mirror) b.box(s * 1.91, 4.36, -2.31, 4.43, 1.07, 0.77, cloth, s * 0.39);
  b.box(0, 3.41, -2.84, 1.35, 1.35, 0.45, k === 'ghost' ? 0x782642 : gold, 0.785);
}

/** VoxelParts 的单位是 1/20 格，装饰换算到角色关节的贴图单位。 */
export class SkinTrim {
  private top: Mesh;
  private coat: Mesh;
  private tail?: Group;
  constructor(
    private kind: CharacterKind,
    body: Group,
    head: Group,
    px: number,
  ) {
    this.top = part(head, 'skin-head-' + kind, 'metal', (b) => headwear(b, kind));
    this.coat = part(body, 'skin-coat-' + kind, 'metal', (b) => garment(b, kind));
    this.top.scale.setScalar(20 * px);
    this.coat.scale.setScalar(20 * px);
    if (kind === 'starfox') {
      this.tail = joint(body);
      this.tail.position.set(-px, -4.6 * px, 1.5 * px);
      this.tail.scale.setScalar(20 * px);
      part(this.tail, 'skin-fox-tail', 'metal', (b) => {
        b.box(-1.1, -0.7, 2.2, 3.17, 2.62, 4.71, 0xbd4764, 0.34, 0.25);
        b.box(-3, -1.42, 4.65, 4.96, 3.73, 3.82, 0xe45677, 0.06, 0.04);
        b.box(-5.68, -0.4, 5.52, 4.83, 4.57, 4.3, 0xfb7b88, -0.46, 0.03);
        b.box(-7.58, 1.3, 5.61, 3.58, 3.48, 3.64, cream, -0.56);
        b.box(-8.67, 2.99, 5.72, 2.07, 2.71, 2.4, cream, -0.49);
      });
    }
  }
  update(time: number, armor?: Slots) {
    this.top.visible = !armor?.[0] || this.kind === 'starfox' || this.kind === 'dog';
    this.coat.visible = !armor?.[ARMOR.SLOT] && !armor?.[WAISTBAG_SLOT];
    if (this.tail) {
      this.tail.rotation.y = Math.sin(time * 2.3) * 0.19;
      this.tail.rotation.z = Math.sin(time * 2.3 + 0.6) * 0.082;
    }
  }
}
