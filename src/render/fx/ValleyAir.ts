import * as T from 'three';
import { FIELD_VIEW, type QualityTier, type SeasonIslandId } from '../../config';

const colors = { spring: 0xffc6d9, summer: 0xc5ec86, autumn: 0xff9832, winter: 0xd5f6ff };
const caps = FIELD_VIEW.airParticles;
const limit = caps.high;
/** 只用一个点云画季节微粒，入夜切成萤火。低画质关闭局部点光。 */
export class ValleyAir {
  private points: T.Points<T.BufferGeometry, T.PointsMaterial>;
  private pos = new T.BufferAttribute(new Float32Array(limit * 3), 3);
  private seed = Array.from({ length: limit }, () => [Math.random() * 24, Math.random() * 24, Math.random() * 8]);
  private lamp = new T.PointLight(0xffeb90, 0, 4, 0.95);
  constructor(scene: T.Scene) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', this.pos);
    const mat = new T.PointsMaterial({ size: 0.052, transparent: true, depthWrite: false });
    this.points = new T.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.lamp.visible = false;
    scene.add(this.points, this.lamp);
  }
  update(
    visible: boolean,
    t: number,
    x: number,
    y: number,
    z: number,
    day: number,
    season: SeasonIslandId,
    tier: QualityTier,
  ) {
    const fire = day < 0.34 && season !== 'winter';
    this.points.visible = visible && (fire || season !== 'winter');
    this.lamp.visible = visible && fire && tier !== 'low';
    if (!this.points.visible) return;
    const n = caps[tier];
    this.points.geometry.setDrawRange(0, n);
    const m = this.points.material;
    m.size = fire ? 0.065 : season === 'summer' ? 0.036 : 0.06;
    m.color.setHex(fire ? 0xfff28c : colors[season]);
    m.opacity = fire ? 0.8 + 0.18 * Math.sin(t * 2.4) : 0.65;
    const loop = (x: number, r: number) => x - r * Math.floor(x / r + 0.5);
    for (let i = 0; i < n; i++) {
      const [u, v, h] = this.seed[i],
        wave = t * 0.8 + i * 11;
      const px = x + loop(u + Math.sin(wave) + t * (fire ? 0.09 : 0.53) - x, 24);
      const pz = z + loop(v + 0.7 * Math.cos(wave * 0.7) - z, 24);
      const py = fire ? y + 0.18 + h * 0.36 + Math.sin(wave * 1.8) * 0.27 : y + 2 + loop(h - t * 0.7, 8);
      this.pos.setXYZ(i, px, py, pz);
      if (i === 0 && this.lamp.visible) {
        this.lamp.position.set(x + Math.cos(t * 0.63) * 1.68, y + 1.35, z + Math.sin(t * 0.63) * 1.68);
        this.lamp.intensity = 0.51 + 0.14 * Math.sin(t * 3.21);
        this.pos.setXYZ(i, this.lamp.position.x, this.lamp.position.y, this.lamp.position.z);
      }
    }
    this.pos.needsUpdate = true;
  }
}

export const starlight = `
  vec2 skyUV = dir.xz / max(dir.y+.44,.35);
  vec2 grid = skyUV * 92.0;
  vec2 p = abs(fract(grid)-.5);
  float seed = fract(sin(dot(floor(grid),vec2(32.17,63.33)))*2381.19);
  float light = smoothstep(.965,1.0,seed) * smoothstep(.035,.35,dir.y);
  float star = 1.0-smoothstep(.05,.23,max(p.x,p.y));
  float blink=.76+.24*sin(uClock*2.7+seed*261.0);
  col += vec3(.8,.88,1.)*star*light*blink*(1.0-uDay);
  vec3 moon=normalize(vec3(-.32,.44,-.85));
  float r = length(dir-moon);
  col += (1.0-uDay)*vec3(.47,.71,1.)*(.19*exp(-8.*r)+1.-smoothstep(.052,.054,r));
  col += vec3(1.,.86,.53)*(1.0-smoothstep(.039,.041,length(dir-normalize(uSunDir))))*uDay;
`;
