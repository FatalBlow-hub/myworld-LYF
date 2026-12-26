/** 表现层只读模拟状态。计时以本关的 elapsed 为准，暂停、切关都不会残留动画。 */
import { payload } from './botany';
import type { PvzSim, Plant, Zombie, Proj } from '../engine';
import { type C, X, Y, CW, CH, ink, box, oval, shape, line, wash, solar, text } from './ink';
const colors: Record<Proj['kind'], string> = {
  pea: '#91e541',
  ice: '#66edff',
  aqua: '#40d2ff',
  venom: '#d5ff4b',
  moss: '#8de055',
  jade: '#41ffbf',
  knife: '#ff9634',
  arrow: '#a3ffe8',
  bomb: '#ff934a',
  minibomb: '#ffd35c',
  fire: '#ff6925',
  pear: '#fff43a',
  epea: '#56eaff',
};
type Burst = { x: number; y: number; t: number; col: string; loud: boolean };
const session = new WeakMap<PvzSim, Particles>();
export function effects(sim: PvzSim) {
  let fx = session.get(sim);
  if (!fx) {
    fx = new Particles();
    session.set(sim, fx);
  }
  fx.begin(sim);
  return fx;
}
class Particles {
  private mobs = new WeakMap<Zombie, { hp: number; hit: number }>();
  private plants = new WeakMap<Plant, { prev: number; shot: number }>();
  private flights = new Map<Proj, number>();
  private bursts: Burst[] = [];
  private last = -1;
  clock = 0;
  begin(s: PvzSim) {
    this.clock = document.body.classList.contains('noMotion') ? 0 : s.elapsed;
    if (this.last === s.elapsed) return;
    this.last = s.elapsed;
    if (!this.clock) {
      this.bursts.length = 0;
      this.flights.clear();
      return;
    }
    for (const z of s.zombies) {
      const state = this.mobs.get(z) ?? { hp: z.hp, hit: -1 };
      if (state.hp > z.hp) {
        state.hit = s.elapsed;
        this.add(z.x, z.row, z.freezeT > 0 ? '#99faff' : '#ffeb86', !!z.dead);
      }
      state.hp = z.hp;
      this.mobs.set(z, state);
    }
    for (const p of s.plants) {
      const mark = this.plants.get(p) ?? { prev: p.t, shot: -1 };
      if (mark.prev > p.t) mark.shot = s.elapsed;
      mark.prev = p.t;
      this.plants.set(p, mark);
    }
    const active = new Set(s.projs);
    for (const pr of this.flights.keys())
      if (!active.has(pr)) {
        if (pr.x <= 8.8 && pr.x >= -0.4)
          this.add(pr.x, pr.row, colors[pr.kind], pr.kind === 'bomb' || pr.kind === 'minibomb' || pr.kind === 'fire');
        this.flights.delete(pr);
      }
    for (const pr of active) if (!this.flights.has(pr)) this.flights.set(pr, pr.x);
  }
  private add(x: number, r: number, col: string, loud: boolean) {
    if (this.bursts.length >= 48) this.bursts.shift();
    this.bursts.push({ x: X + (x + 0.5) * CW, y: Y + (r + 0.5) * CH, t: this.clock, col, loud });
  }
  hit(z: Zombie) {
    return this.clock ? Math.max(0, 1 - (this.clock - (this.mobs.get(z)?.hit ?? -1)) * 7) : 0;
  }
  kick(p: Plant) {
    return this.clock ? Math.max(0, 1 - (this.clock - (this.plants.get(p)?.shot ?? -1)) * 4.5) : 0;
  }
  paint(c: C) {
    this.bursts = this.bursts.filter((b) => this.clock - b.t < 0.42);
    c.save();
    for (const b of this.bursts) {
      const u = (this.clock - b.t) / 0.42;
      const size = b.loud ? 31 : 14;
      c.globalAlpha = (1 - u) * 0.94;
      if (b.loud) oval(c, b.x, b.y, 4 + size * u, 4 + size * u, '#ffb74544', '#ffea96', 3 * (1 - u));
      for (let i = 0; i < (b.loud ? 12 : 6); i++) {
        const a = i * 2.4 + b.x,
          r = (0.65 + 0.32 * Math.sin(i * 9)) * size * (1 - (1 - u) ** 3);
        const x = b.x + Math.cos(a) * r,
          y = b.y + Math.sin(a) * r + u * u * 14;
        line(c, x, y, x + Math.cos(a) * 4, y + Math.sin(a) * 4, i % 2 ? b.col : '#fffbc7', 2.8 * (1 - u));
      }
    }
    c.restore();
  }
  projectile(c: C, p: Proj) {
    const col = colors[p.kind],
      start = p.launchCol ?? this.flights.get(p) ?? p.x;
    const lob = p.kind === 'knife' || p.kind === 'bomb';
    const u = lob && start !== p.tx ? Math.max(0, Math.min(1, (p.x - start) / (p.tx - start))) : 0;
    c.save();
    const thrown = p.kind === 'knife';
    const lift = thrown ? (17 + 64 * u) * (1 - u) : 84 * u * (1 - u);
    c.translate(X + (p.x + 0.5) * CW, Y + (p.row + 0.5) * CH - 4 - lift);
    // 沿抛物线切线倾斜，叶尖和拖尾始终保持朝右前进，近距离也不会翻面。
    if (thrown) c.rotate(Math.atan2(128 * u - 47, Math.max(2 * CW, (p.tx - start) * CW)));
    if (p.vx < 0) c.scale(-1, 1);
    const r = p.kind === 'bomb' ? 6.5 : 4.6;
    if (this.clock) {
      for (let i = 1; i <= 3; i++) {
        c.globalAlpha = 0.52 - i * 0.12;
        oval(c, -i * 4, 0, 5, 4 - i, col);
      }
      c.globalAlpha = 1;
    }
    if (thrown) {
      if (p.space) oval(c, 0, 0, 10, 10, '#b9ffff6a', '#8bffdf', 1.2);
      c.scale(0.78, 0.78);
      payload(c, !!p.persimmon);
      c.restore();
      return;
    }
    if (p.kind === 'arrow') {
      shape(c, 'M-9 -3L2 -2L2 -5L9 0L2 5L2 2L-8 3Z', col, ink, 1);
      line(c, -3, 0, 6, 0, '#fff');
      c.restore();
      return;
    }
    if (p.kind === 'fire' || p.kind === 'bomb') shape(c, 'M2 -3L-8 -7L-5 -3L-17 -1L-4 5L6 1Z', '#ff852a', '#ffeb69', 1);
    if (p.space || p.kind === 'jade') oval(c, 0, 0, r + 3, r + 3, '#cdffde55', '#8bffdf', 0.9);
    oval(c, 0, 0, r, r, wash(c, -r, 2 * r, '#fcfff1', col, '#5e7659'), ink, 1);
    oval(c, 1, -2, 1.6, 1, '#fff');
    if (p.kind === 'epea') shape(c, 'M2 -10L-4 0H4L-2 10', '', '#dffeff', 2);

    c.restore();
  }
}
export function drawSun(c: C, x: number, y: number, value: number, t: number) {
  oval(c, x, y, 20, 20, '#ffee673e');
  solar(c, x, y, 17 + Math.sin(t * 4));
  text(c, value, x, y + 0.6, 10, '#72401b', 18);
}
export function frost(c: C, x: number, y: number) {
  box(c, x - 16, y - 32, 32, 35, 7, '#95ffec77', '#cefff5', 2);
  line(c, x - 11, y - 17, x - 3, y - 26, '#fff', 2.4);
  line(c, x - 9, y - 12, x + 1, y - 23, '#fff', 1.2);
}
