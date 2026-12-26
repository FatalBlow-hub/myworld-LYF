import * as T from 'three';
import { joint, part } from './VoxelParts';
import endlessColors from './endlessColors.json';
import { ARMOR } from '../../config';
import {
  type Slots,
  SWORD_OF,
  SWORD_BLOOD,
  SWORD_DIAMOND,
  SWORD_ENDLESS,
  SWORD_GOLD,
  SWORD_SAKURA,
  SWORD_SNOW,
  SWORD_WOOD,
  BLACK_PICKAXE,
  ENDLESS_PICKAXE,
  GOLD_PICKAXE,
  GLASS_CONE,
  GOLD_ARMOR,
  ENDLESS_ARMOR,
  BAG_STAR,
  BAG_GOLD,
  BAG_MAPLE,
  BAG_SAKURA,
  WAISTBAG_SLOT,
  WOLF_CLAW,
  SHIELD_CALAMUS,
} from '../../world/blocks/Block';

// 和物品图标共用红到紫的七色。只在生成装备几何时分色，不增加每帧的绘制调用。
const rainbow = endlessColors.map(hex => parseInt(hex.slice(1), 16));
const dark = 0x302744,
  brass = 0xf29525,
  gold = 0xffd252,
  cream = 0xfff5c8,
  ice = 0x71ffff;
const hues: Record<number, number> = {
  [SWORD_WOOD]: 0xe99b4c,
  [SWORD_GOLD]: gold,
  [SWORD_DIAMOND]: 0x39cefc,
  [SWORD_BLOOD]: 0xff3454,
  [SWORD_SNOW]: 0x92d8ff,
  [SWORD_SAKURA]: 0xff64b1,
  [GOLD_PICKAXE]: gold,
  [BLACK_PICKAXE]: 0x535273,
  [GLASS_CONE]: ice,
};
const sides = [-1, 1];
export class Outfit {
  private parts: T.Group[] = [];
  private current: number[] = [];
  private cycle = 0;
  private phase = 0;
  private tool = 0;
  constructor(
    private chest: T.Group,
    private head: T.Group,
    private right: T.Group,
    private left: T.Group,
    private legs: T.Group[],
  ) {}
  private anchor(target: T.Group, x = 0, y = 0, z = 0) {
    const obj = joint(target, x, y, z);
    this.parts.push(obj);
    return obj;
  }
  private equip(armor: Slots) {
    this.current = armor.map((s) => s?.id ?? 0);
    for (const p of this.parts) p.removeFromParent();
    this.parts = [];
    const [cap, , weapon, shoes] = this.current;
    const plate = this.current[ARMOR.SLOT],
      pouch = this.current[WAISTBAG_SLOT];
    this.tool = weapon;
    if (plate) {
      const endless = plate === ENDLESS_ARMOR;
      const trim = plate === GOLD_ARMOR ? brass : endless ? 0x452275 : 0x758ab0;
      const shine = plate === GOLD_ARMOR ? gold : endless ? rainbow[1] : 0xe0edf9;
      const mail = this.anchor(this.chest);
      part(mail, 'mail' + plate, 'metal', (b) => {
        b.box(0, 0.1, 0, 9.9, 13.45, 5.8, trim);
        if (endless) {
          // 甲片环绕躯干，背面和侧面同样可见。下摆略收窄，留出深紫色的边。
          rainbow.forEach((color, i) => {
            const inset = Math.max(0, i - 3) * 0.12;
            b.box(0, 5.6 - i * 1.85, 0, 10.4 - inset, 1.85, 6.2 - inset, color);
          });
        } else {
          b.box(0, 2.6, 0, 10.4, 6, 6.2, shine);
          b.box(0, 5.3, 0, 10.56, 1.2, 6.39, cream);
          for (let i = 0; i < 3; i++) b.box(0, -1.1 - i * 1.54, 0, 10 - i * 0.22, 0.77, 6.1, shine);
        }
        for (const s of sides) {
          b.box(s * 2.61, 2.61, -3.35, 5.7, 1.22, 0.6, cream, s * 0.49);
          b.box(s * 2.29, 1.28, 3.26, 1.1, 7.2, 0.54, trim, s * 0.35);
        }
        b.box(0, 1, -3.62, 3.84, 3.84, 0.71, dark, 0.785);
        b.box(0, 1, -3.91, 3.06, 3.06, 0.77, gold, 0.785);
      });
      part(mail, 'breastgem', 'light', (b) => {
        b.box(0, 1, -4.4, 2.12, 2.12, 0.52, ice, 0.785);
        b.box(0, 1, 3.49, 2.24, 2.24, 0.6, ice, 0.785);
      });
      for (const arm of [this.left, this.right]) {
        part(this.anchor(arm), 'pauldron' + plate, 'metal', (b) => {
          b.box(0, -1.5, 0, 5.65, 4, 5.8, trim);
          b.box(0, -0.8, 0, 5.95, 2.6, 6.2, shine);
          if (endless) b.box(0, -2.49, 0, 5.83, 0.78, 6.04, rainbow[2]);
          b.box(0, 0.42, 0, 5.36, 0.73, 5.41, endless ? rainbow[0] : cream);
          b.box(0, -9.4, 0, 4.97, 2.5, 4.97, endless ? rainbow[5] : trim);
          b.box(0, -10.5, 0, 5.18, 0.85, 5.2, endless ? rainbow[6] : shine);
        });
      }
    }
    if (cap) {
      const c = cap === WOLF_CLAW ? 0xebf4ff : cap === SHIELD_CALAMUS ? 0x60de9c : 0xffb94e;
      part(this.anchor(this.head), 'crown' + cap, 'metal', (b) => {
        b.box(0, 7.8, 0, 9.55, 1.48, 9.57, dark);
        for (const s of sides) b.box(s * 4.27, 9.13, 0, 1.47, 3.75, 2.07, c, -s * 0.38);
        b.box(0, 7.78, -5.03, 2.17, 2.17, 0.65, c, 0.785);
      });
    }
    if (pouch) {
      const c =
        pouch === BAG_STAR
          ? 0x844bf6
          : pouch === BAG_GOLD
            ? gold
            : pouch === BAG_MAPLE
              ? 0xe35524
              : pouch === BAG_SAKURA
                ? 0xff68aa
                : 0x974d30;
      const g = this.anchor(this.chest, 0, -5.1, 0);
      part(g, 'belt' + pouch, 'cloth', (b) => {
        b.box(0, 0, 0, 10.6, 1.8, 6.4, dark);
        for (const s of sides) {
          b.box(s * 2.4, 0, 3.9, 4.32, 4, 2.78, c);
          b.box(s * 2.4, 0.7, 5.2, 4.36, 1.4, 0.52, brass);
        }
        b.box(-2.8, -0.31, -3.94, 5, 4.2, 2.5, c);
        b.box(-2.8, 0.5, -5.28, 5.16, 1.35, 0.52, gold);
        if (pouch !== BAG_STAR) b.box(-2.8, -0.2, -5.72, 1.65, 1.65, 0.54, ice, 0.785);
      });
      if (pouch === BAG_STAR)
        part(g, 'starpin', 'light', (b) => {
          for (const x of [-2.4, 2.4]) {
            b.box(x, 0, 5.56, 0.65, 2.84, 0.31, cream);
            b.box(x, 0, 5.57, 2.42, 0.68, 0.32, gold);
          }
          b.box(-2.8, -0.21, -5.78, 2.78, 0.73, 0.4, gold);
          b.box(-2.8, -0.21, -5.82, 0.75, 3.39, 0.41, gold);
          b.box(-2.8, -0.21, -5.92, 1.35, 1.35, 0.42, cream, 0.785);
        });
    }
    if (shoes)
      for (const leg of this.legs) {
        part(this.anchor(leg), 'rollers', 'metal', (b) => {
          b.box(0, -10.56, -0.63, 5.1, 4.3, 6.8, 0xfa494b);
          b.box(0, -11.84, -0.66, 5.18, 1.13, 7, cream);
          for (const s of sides) {
            b.box(0, -13, s * 2 - 0.63, 5.38, 1.58, 1.7, dark);
            b.box(0, -13, s * 2 - 0.63, 5.65, 0.85, 0.9, ice);
          }
        });
      }
    if (weapon) this.blade(weapon);
  }
  private blade(id: number) {
    const pivot = this.anchor(this.right, 0, -11.32, -1.64);
    pivot.rotation.x = -Math.PI / 2;
    pivot.rotation.z = -0.32;
    const c = hues[id] ?? 0xbcd7ee,
      sword = !!SWORD_OF[id];
    part(pivot, 'grip' + id, 'metal', (b) => {
      b.box(0, 1.1, 0, 1.55, 8.3, 1.57, 0x632b29);
      b.box(0, -2.4, 0, 2.3, 1.1, 2.32, gold);
      if (sword) {
        b.box(0, 3.31, 0, 8.4, 1.5, 2.33, brass);
        b.box(0, 3.99, 0, 8.73, 0.68, 2.39, gold);
        b.box(0, 4, 0, 3.3, 3.3, 2.49, dark, 0.785);
        if (id === SWORD_ENDLESS) {
          const h = 12.4 / rainbow.length;
          rainbow.forEach((color, i) => b.box(0, 17 - h * (i + 0.5), 0, 3.19, h, 1.18, color));
          b.box(0, 17, 0, 1.69, 2, 1.13, rainbow[0]);
        } else {
          b.box(0, 10.8, 0, 3.19, 12.4, 1.18, c);
          b.box(0, 17, 0, 1.69, 2, 1.13, c);
        }
      } else if (id === GLASS_CONE) {
        for (let j = 0; j < 6; j++) b.box(0, 4 + j * 1.41, 0, 3.34 - 0.5 * j, 1.5, 2.6 - 0.4 * j, c);
      } else {
        b.box(0, 8, 0, 1.67, 10, 1.67, 0xbd7f46);
        b.box(0, 13, 0, 3.22, 3.25, 3.36, gold);
        for (const s of sides) {
          if (id === ENDLESS_PICKAXE) {
            // 正面看左红右紫。越靠近尖端越细长，厚度逐段收窄，避免交接处两色闪烁。
            b.box(s * 2, 13, 0, 2.4, 3.1, 2.3, rainbow[3]);
            b.box(s * 3.82, 12.49, 0, 2.5, 2.68, 2.2, rainbow[3 - s], -s * 0.36);
            b.box(s * 5.64, 10.96, 0, 2.9, 2.26, 2.1, rainbow[3 - 2 * s], -s * 0.72);
            b.box(s * 7.36, 8.71, 0, 3.54, 1.84, 2, rainbow[3 - 3 * s], -s * 1.08);
          } else {
            for (let j = 0; j < 4; j++)
              b.box(s * (2 + j * 1.82), 13 - j * j * 0.51, 0, 2.24, 3.1 - j * 0.42, 2.2, c, -s * j * 0.36);
          }
        }
      }
    });
    part(pivot, 'edge' + id, id === SWORD_ENDLESS || id === ENDLESS_PICKAXE ? 'light' : 'metal', (b) => {
      b.box(0, sword ? 4 : 2.7, -1.35, 1.85, 1.85, 0.34, ice, 0.785);
      if (sword) {
        b.box(-1.17, 11.05, 0, 0.72, 11.8, 1.38, id === SWORD_ENDLESS ? ice : cream);
        b.box(0, 17.83, 0, 1.64, 1.64, 1.18, ice, 0.785);
      } else if (id !== GLASS_CONE) b.box(0, 14.38, 0, 7, 0.75, 2.43, cream);
    });
  }
  update(dt: number, armor: Slots, distance: number, attack: boolean, skating: boolean) {
    if (this.current.length !== armor.length || armor.some((s, i) => (s?.id ?? 0) !== this.current[i]))
      this.equip(armor);
    this.phase += distance * 4.34;
    const step = Math.sin(this.phase) * Math.min(1, (distance / (dt || 1)) * 0.25);
    this.legs.forEach((leg, i) => {
      leg.rotation.x = step * (i ? 1 : -1) * (skating ? 0.21 : 0.62);
      leg.rotation.z = skating ? (i ? -1 : 1) * (0.13 + step * 0.09) : 0;
    });
    const sword = SWORD_OF[this.tool];
    this.cycle = Math.max(0, this.cycle - dt);
    const length = sword?.cooldown ?? 0.4;
    if (attack && !this.cycle) this.cycle = length;
    const p = Math.min(1, this.cycle / length),
      swing = Math.sin(Math.PI * p);
    this.right.rotation.z = 0.11 + swing * (sword ? 0.58 : 0.18);
    this.right.rotation.x += (this.tool ? 0.59 : 0) - step * 0.16 + swing * (sword ? 1.07 : 1.54);
    this.chest.rotation.y = swing * (sword ? 0.55 : 0.19);
    this.left.rotation.x += step * 0.43 - swing * 0.38;
  }
}
