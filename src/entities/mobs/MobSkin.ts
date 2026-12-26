import * as T from 'three';
import { joint, part } from '../../render/art/VoxelParts';
import type { ZombieKind } from './Zombie';
import { buildWindMesh, spinWind, type WindParts } from './windMesh';

// 肤色、暗斑、衣服、裤子、眼睛、亮边
const palettes = {
  normal: [0x73ac51, 0x345640, 0x1b9481, 0x394677, 0xff6133, 0xb5de70],
  blood: [0x9e303e, 0x491529, 0x552133, 0x32162b, 0xff461f, 0xffb542],
  star: [0x484592, 0x211c53, 0x273589, 0x222048, 0x49eeff, 0xbaadff],
  corrupt: [0x594064, 0x2d203b, 0x301d3e, 0x191529, 0xd35aff, 0x9b62de],
};
const ink = 0x211c33;
const sides = [-1, 1];
type Kind = ZombieKind | 'creeper';
export class MobSkin {
  readonly body: T.Group;
  private head: T.Group;
  private legs: T.Group[] = [];
  private arms: T.Group[] = [];
  private ring?: T.Group;
  private halo?: T.Group;
  private wind?: WindParts;
  private phase = 0;
  private recoil = 0;
  private strike = 0;
  private cloud?: T.Group;
  private flash?: T.Mesh;
  constructor(
    parent: T.Group,
    private kind: Kind,
  ) {
    this.body = joint(parent);
    this.head = joint(this.body, 0, 31, 0);
    if (kind === 'sandwind' || kind === 'snowwind') this.wind = this.storm(kind);
    else if (kind === 'ghost') this.ghost();
    else if (kind === 'rat') this.rat();
    else if (kind === 'creeper') this.bud();
    else this.humanoid(kind);
  }

  private humanoid(k: keyof typeof palettes) {
    const [skin, dark, coat, pants, eye, rim] = palettes[k];
    part(this.head, k + 'face', 'cloth', (b) => {
      b.box(0, 0, 0, 9.5, 9, 9, skin);
      b.box(0, 4.2, 0.25, 9.7, 1, 8.9, dark);
      b.box(-3.4, 3.1, -4.45, 2.9, 2.5, 0.6, dark);
      b.box(-1.5, 3.9, -4.6, 1.3, 1.3, 0.45, dark);
      b.box(3.4, 3.1, -4.5, 1.5, 1.2, 0.24, rim);
      b.box(2.6, 2.3, -4.5, 0.75, 0.7, 0.24, rim);
      b.box(-3.6, -1.4, -4.5, 1, 0.85, 0.28, dark);
      b.box(0, -2.65, -4.58, 4.7, 1.3, 0.31, ink);
      b.box(0.65, -2.15, -4.84, 1.1, 0.65, 0.32, 0xe1dab7);
      b.box(-1.45, -2.21, -4.82, 0.72, 0.6, 0.32, 0xe1dab7);
      for (const s of sides) {
        b.box(2.32 * s, 0.45, -4.58, 3.15, 2, 0.45, ink, s * 0.09);
        b.box(2.24 * s, 1.35, -4.91, 3.85, 0.7, 0.32, dark, s * 0.21);
        b.box(4.75 * s, 1, 1, 0.32, 2, 2.4, dark);
        b.box(4.8 * s, -2, -2, 0.3, 1.1, 1.4, rim);
        b.box(2.4 * s, 0.8, 4.51, 1.25, 1.2, 0.26, dark);
      }
      if (k === 'blood')
        for (const s of sides) {
          b.box(s * 4.6, 4.65, 0, 2.45, 5.4, 2.8, dark, -s * 0.43);
          b.box(s * 5.76, 7.42, 0, 1.41, 2.15, 1.8, 0xff8550, s * 0.18);
          b.box(s * 1.7, -3.19, -4.91, 0.83, 2, 0.42, 0xffe3ab);
        }
      if (k === 'star') b.box(0, 3, -4.85, 1.7, 1.7, 0.49, 0xffbe4c, 0.785);
      if (k === 'corrupt') for (let i = 0; i < 3; i++) b.box(3 + i, 3 - i * 0.6, 1 + i, 1.3, 5 - i, 1.4, rim, -0.65);
    });
    part(this.head, k + 'eyes', 'light', (b) => {
      for (const s of sides) {
        b.box(s * 2.22, 0.23, -4.88, 1.7, 1, 0.25, eye, s * 0.08);
        b.box(s * 1.91, 0.35, -5.04, 0.54, 0.74, 0.15, 0xfffac9);
      }
      if (k === 'blood')
        for (let i = 0; i < 4; i++) b.box(2.9 - i * 0.52, -0.84 - i * 0.66, -4.76, 0.55, 0.91, 0.21, eye, -0.42);
      if (k === 'star') b.box(0, 3, -5.2, 0.9, 0.9, 0.19, eye, 0.785);
    });
    part(this.body, k + 'tunic', 'cloth', (b) => {
      b.box(0, 19.8, 0, 10, 14, 5.6, coat);
      b.box(0, 25.7, -2.88, 4.2, 2.3, 0.4, skin);
      b.box(0, 24.2, -2.89, 2, 1, 0.4, dark);
      b.box(0, 15.2, 0, 10.25, 1.35, 5.92, 0x452940);
      b.box(-1.2, 15.15, -3, 2.05, 1.56, 0.39, 0xd8ac5e);
      b.box(-2.2, 20, 0.03, 2.5, 11.5, 6.03, dark, -0.31);
      for (let j = 0; j < 5; j++) {
        b.box(-4 + j * 2, 13.3, 0, 1.98, (j % 3) + 1.1, 5.85, coat);
        b.box(2.7 - (j % 2), 17 + j * 1.2, -2.86, 1.1, 0.78, 0.33, j % 2 ? skin : dark);
      }
      if (k === 'corrupt')
        for (const s of sides)
          for (let i = 0; i < 4; i++) b.box(s * (4 + i), 24 - i * 0.3, 1, 1.8, 8 - i, 2, i % 2 ? rim : dark, -s * 0.48);
    });
    if (k !== 'normal') {
      part(this.body, k + 'sigil', 'light', (b) => {
        for (const s of sides) {
          b.box(s * 1.12, 21, -3.21, 0.75, 3, 0.24, eye, s * 0.57);
          b.box(s * 1.12, 18.6, -3.21, 0.75, 3, 0.24, rim, -s * 0.57);
          b.box(s * 0.75, 21, 3.1, 0.55, 6, 0.35, eye, -s * 0.35);
        }
        b.box(0, 19.8, -3.35, 1.45, 1.45, 0.5, eye, 0.785);
      });
      this.motes(eye, k === 'corrupt' ? 0x6f297e : rim);
      if (k === 'star') {
        const halo = (this.halo = joint(this.head, 0, 6, 0));
        part(halo, 'constellation', 'light', (b) => {
          for (let j = 0; j < 28; j++) {
            const t = (j * Math.PI) / 14,
              x = 7.4 * Math.cos(t),
              z = 7.4 * Math.sin(t),
              y = x * 0.21;
            const size = j % 7 === 0 ? 1.46 : 0.45;
            b.box(x, y, z, size, size, size, j % 7 === 0 ? 0xffca4f : eye, 0.785);
          }
        });
      }
      if (k === 'blood')
        part(this.body, 'fissures', 'light', (b) => {
          for (const s of sides) {
            for (let j = 0; j < 6; j++)
              b.box(
                (3.61 + (j % 2) * 0.58) * s,
                25 - j * 1.81,
                -3.32,
                0.52,
                2,
                0.36,
                j % 3 ? 0xff2e16 : 0xff902b,
                j % 2 ? 0.39 : -0.39,
              );
          }
        });
      if (k === 'corrupt')
        part(this.body, 'amethyst', 'metal', (b) => {
          for (const s of sides) {
            for (let j = 0; j < 3; j++) {
              const w = 1.98 - j * 0.33;
              b.box(
                (7.25 + j * 1.8) * s,
                28 - j * 1.7,
                0.7,
                w,
                8 - j * 0.8,
                2.05,
                j === 1 ? 0x8435d5 : 0xa760ff,
                -s * (0.4 + j * 0.18),
              );
              b.box((8.8 + j * 1.87) * s, 31.3 - j * 2.5, 0.7, w * 0.85, 1.6, 2.06, 0xf9aaff, -s * (0.4 + j * 0.18));
            }
          }
        });
    }
    for (const s of sides) {
      const arm = joint(this.body, s * 6.65, 24.6, 0);
      this.arms.push(arm);
      part(arm, k + 'arm' + s, 'cloth', (b) => {
        b.box(0, -6, 0, 3.52, 12, 3.64, skin);
        b.box(0, -1.5, 0, 4.1, 5.3, 4.4, coat);
        b.box(0.6 * s, -4.3, 0, 2, 1.2, 4.07, dark);
        b.box(0, -10.5, 0, 3.88, 1.54, 4, dark);
        if (s < 0) for (let i = 0; i < 2; i++) b.box(0, -6 - i * 1.6, 0, 3.81, 1.1, 3.91, 0xd7bf90, 0.07);
        for (let i = 0; i < 3; i++) b.box(i * 1.17 - 1.17, -12, 0, 0.91, 1.5, 3.3, dark);
      });
      const leg = joint(this.body, 2.6 * s, 13, 0);
      if (k === 'blood')
        part(leg, 'bloodlegcrack' + s, 'light', (b) => {
          b.box(0.28 * s, -6.1, -2.49, 0.49, 3.5, 0.27, eye, -s * 0.25);
          b.box(0.43 * s, -8.5, -2.49, 0.5, 1.9, 0.27, eye, s * 0.56);
        });
      this.legs.push(leg);
      part(leg, k + 'leg', 'cloth', (b) => {
        b.box(0, -6, 0, 4.7, 12, 4.4, pants);
        b.box(0, -7, -2.19, 3, 2.5, 0.33, dark);
        b.box(0, -11.6, -0.45, 4.93, 2.8, 5.6, ink);
        b.box(0, -10.45, 0, 4.97, 0.68, 4.67, dark);
      });
    }
  }

  private motes(c: number, r: number) {
    const a = (this.ring = joint(this.body, 0, 19, 0));
    part(a, this.kind + 'bits', 'light', (b) => {
      for (let i = 0; i < 18; i++) {
        const rad = 9 + (i % 4),
          s = i % 4 === 0 ? 0.92 : 0.45;
        b.box(Math.sin(i * 2.4) * rad, i * 1.8 - 14, Math.cos(i * 2.4) * rad, s, s, s, i % 2 ? c : r, i * 0.72);
      }
    });
    if (this.kind === 'corrupt' || this.kind === 'ghost') {
      this.cloud = joint(this.body);
      part(this.cloud, this.kind + 'veil', 'aura', (b) => {
        for (let i = 0; i < 8; i++)
          b.box(Math.sin(i * 2.4) * 7, 4 + i * 1.6, Math.cos(i * 2.4) * 7, 3.4, 3.1, 3.2, r, i * 0.62);
      });
    }
  }

  private ghost() {
    this.head.position.y = 1.16;
    part(this.head, 'veil', 'spirit', (b) => {
      b.box(0, 0, 0, 11.7, 10, 9, 0xc2fffa);
      b.box(0, 5, 0, 8, 2, 7, 0xe9ffff);
      b.box(0, -8, 0, 10, 7, 7, 0x8de6ef);
      for (const s of sides) b.box(s * 6, -7, 0, 3, 7, 5, 0xb8f5fa, s * 0.4);
    });
    part(this.head, 'mask', 'light', (b) => {
      b.box(0, 0.22, -4.55, 9, 5.7, 0.4, 0x23345c);
      for (const s of sides) b.box(s * 2, 0.46, -4.9, 1.19, 2.56, 0.38, 0x52ffef);
      b.box(0, 3.61, -4.92, 1.45, 1.45, 0.42, 0xffdf75, 0.785);
    });
    for (let i = 0; i < 5; i++) {
      const tail = joint(this.head, i * 2 - 4, -11, 0);
      this.legs.push(tail);
      part(tail, 'mist' + i, 'spirit', (b) => b.box(0, -2, 0, 1.97, 5 + (i % 2) * 3, 6.8, 0x6ebdde));
    }
    this.motes(0xc2ffff, 0x4a99eb);
  }
  private rat() {
    part(this.body, 'ratfur', 'cloth', (b) => {
      b.box(0, 3.2, 0, 6, 4.5, 9, 0x523877);
      b.box(0, 3, -5.4, 4.8, 3.9, 4.1, 0x8b6da7);
      b.box(0, 2.6, -7.7, 1.7, 1, 0.9, ink);
      for (let i = 0; i < 4; i++) b.box(0, 5.37, -2 + i * 1.5, 1.21, 1.7 - i * 0.22, 1.21, 0xb869d3, 0, 0.39);
      for (const side of sides) b.box(2.59 * side, 2.51, -7.44, 2.9, 0.27, 0.26, 0xead9fa, side * 0.13);
      for (const s of sides) {
        b.box(2 * s, 5.2, -4.9, 1.9, 2.3, 1.4, 0xf297ac, s * 0.21);
        b.box(2.36 * s, 0.75, 0, 1, 1.55, 6, 0x38243d);
      }
    });
    part(this.body, 'rateyes', 'light', (b) => {
      for (const s of sides) b.box(1.49 * s, 3.4, -7.56, 0.81, 1, 0.35, 0xff405f);
    });
    const tail = joint(this.body, 0, 3, 4);
    this.legs.push(tail);
    part(tail, 'rattail', 'metal', (b) => {
      b.box(0, 0.6, 2, 0.75, 0.7, 4, 0xe693bd, 0, -0.3);
      b.box(0.8, 1.3, 4, 2.26, 0.68, 0.75, 0xc769aa);
    });
  }
  private storm(k: 'snowwind' | 'sandwind') {
    const wind = buildWindMesh(this.body, k);
    const ice = k === 'snowwind',
      primary = ice ? 0x5989c3 : 0x8f5130,
      accent = ice ? 0xacffff : 0xffce55;
    part(this.body, k + 'crown', 'metal', (b) => {
      for (const s of sides) {
        b.box(4.3 * s, 32, 0, 1.47, 6, 7, primary);
        b.box(4.7 * s, 35, 0, 1.36, 6, 2, accent, -s * 0.36);
        b.box(2 * s, 34, -4.6, 4.6, 1.2, 1, primary, s * 0.22);
      }
      b.box(0, 35, -4.7, 2.3, 2.3, 1, accent, 0.785);
      b.box(0, 26, 0, 12, 2, 9.64, primary);
      if (ice) {
        for (let i = -2; i <= 2; i++)
          b.box(i * 2.1, 35, 1, 1.33, 11 - Math.abs(i) * 2, 1.52, i % 2 ? accent : 0x79d6fc, -i * 0.35);
      } else {
        b.box(0, 29, -4.33, 9, 2.76, 1.08, 0xa9572d);
        b.box(0, 30, -4.65, 9.26, 0.78, 1.07, 0xf89140);
        b.box(-6, 28, 3, 6, 2, 1.38, 0xc36231, -0.43);
      }
    });
    part(wind.funnel, k + 'shards', 'light', (b) => {
      for (let i = 1; i < 18; i++) {
        const r = 3 + i * 0.5;
        b.box(Math.sin(i * 2.3) * r, i * 1.27, Math.cos(i * 2.3) * r, 0.79, ice ? 2.18 : 1.19, 1.14, accent, i);
      }
    });
    this.motes(accent, primary);
    return wind;
  }
  /** 爆炸怪的树冠、发光种子与藤蔓。 */
  private bud() {
    this.head.position.y = 1.39;
    part(this.body, 'budmain', 'cloth', (b) => {
      b.box(0, 14, 0, 9.8, 17, 7.5, 0x417344);
      for (const s of sides) {
        b.box(4 * s, 14, -3.7, 1.7, 15, 1.5, 0x91c936, s * 0.13);
        for (const t of sides) b.box(s * 3.5, 3.4, 2.7 * t, 4.22, 6.8, 4.67, 0x295046);
      }
    });
    part(this.head, 'budhead', 'cloth', (b) => {
      b.box(0, 0, 0, 12, 11, 10.6, 0x72b447);
      b.box(0, 0.2, -5.5, 10, 5.7, 0.8, 0x153e3a);
      for (const s of sides) {
        b.box(s * 4.7, 4, 1, 4, 6.3, 4, 0x9aca43, -s * 0.55);
        b.box(s * 2.6, 3.2, -5.9, 6.2, 1.65, 2, 0x397246, s * 0.27);
      }
      b.box(0, 6, 0, 2.4, 4.2, 2, 0xff9231);
    });
    this.flash = part(this.body, 'budlight', 'light', (b) => {
      for (const s of sides) b.box(s * 2.46, 28, -6, 1.4, 2.6, 0.42, 0xffe86c);
      b.box(0, 15, -4.1, 4.9, 4.9, 1.2, 0xff9f1a, 0.785);
      b.box(0, 15, -4.8, 2.9, 2.9, 1, 0xffff91, 0.785);
    });
  }
  hit() {
    this.recoil = 0.26;
  }
  attack() {
    this.strike = 0.32;
  }
  update(t: number, dt: number, walk: number, warn = false) {
    this.recoil = Math.max(0, this.recoil - dt);
    this.strike = Math.max(0, this.strike - dt);
    const hit = Math.sin((this.recoil / 0.26) * Math.PI),
      swing = Math.sin((this.strike / 0.32) * Math.PI);
    this.phase += Math.min(walk, 0.3) * 5.35;
    const step = Math.sin(this.phase) * Math.min(1, (walk / (dt || 1)) * 0.74);
    this.body.rotation.x = -hit * 0.31 + swing * 0.15;
    this.body.position.y = Math.abs(step) * 0.04 + 0.013 * Math.sin(t * 2) + hit * 0.08;
    this.head.rotation.y = Math.sin(t * 1.69) * 0.08;
    this.head.rotation.z = 0.046 * Math.sin(t * 2.21);
    this.head.position.z = -swing * 0.08;
    if (this.flash) this.flash.visible = !warn || Math.sin(t * 25) > -0.54;
    if (this.wind) {
      spinWind(this.wind, t);
      this.wind.hands[0].position.z = -0.1 - swing * 0.34;
    }
    this.arms.forEach((arm, i) => {
      arm.rotation.x = 1.22 + 0.37 * swing + 0.11 * Math.sin(t * 3 + i) + step * (i ? 0.22 : -0.22) + (warn ? 0.32 : 0);
      arm.rotation.z = (i ? 1 : -1) * (0.1 + swing * 0.24);
    });
    this.legs.forEach((leg, i) => {
      if (this.kind === 'rat') leg.rotation.y = 0.39 * Math.sin(t * 6);
      else if (this.kind === 'ghost') leg.rotation.x = -0.34 + Math.sin(i * 1.8 + t * 3) * 0.29;
      else leg.rotation.x = (i ? 1 : -1) * step * 0.57;
    });
    if (this.halo) this.halo.rotation.y = t * 1.38;
    if (this.ring) {
      this.ring.rotation.y = t * 0.86;
      this.ring.position.y = 0.92 + Math.sin(t * 2) * 0.16;
    }
    if (this.cloud) {
      this.cloud.rotation.y = -t * 0.38;
      this.cloud.position.y = Math.sin(t * 1.4) * 0.12;
    }
  }
}
