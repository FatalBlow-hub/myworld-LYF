import { isTipsOn } from '../account/Settings';
/** 探险手记。地图只读已经加载的区块，所有里程碑只授予展示徽章。 */
import { CHUNK, FIELD_VIEW } from '../../config';
import type { World } from '../../world/World';
import type { PlayerBody } from '../../player/motion/Physics';
import type { Atlas } from '../../render/textures/Textures';
import {
  BLOCKS,
  WATER,
  GRASS,
  SAND,
  SNOW,
  STONE,
  DIRT,
  WOOD,
  STAR_SHARD,
  DIY_MANUAL,
  DIY_GOLD_MANUAL,
  GOLD_ARMOR,
  SWORD_DIAMOND,
  BLUE_DIAMOND,
  ENDLESS_BLOCK,
  BLIND_BOX,
} from '../../world/blocks/Block';
import { panelTitle } from '../theme/panelTitle';
import { itemIcon } from './itemIcon';
import type { FieldRecord } from '../../world/FieldRecord';

const badges = [
  ['初拾星光', '拾取物品', 12, STAR_SHARD],
  ['岛屿行者', '在岛上步行', 500, GRASS],
  ['工坊学徒', '收集配方', 10, DIY_MANUAL],
  ['全副武装', '同时穿戴装备', 5, GOLD_ARMOR],
  ['星海守卫', '近战击败怪物', 10, SWORD_DIAMOND],
  ['寻宝猎人', '拾取稀有物品', 3, BLUE_DIAMOND],
] as const;
const rare = new Set([STAR_SHARD, DIY_GOLD_MANUAL, GOLD_ARMOR, SWORD_DIAMOND, BLUE_DIAMOND, ENDLESS_BLOCK, BLIND_BOX]);
const palette: Record<number, string> = {
  [WATER]: '#52c4e4',
  [GRASS]: '#8ab958',
  [SAND]: '#ffd67b',
  [SNOW]: '#e9f8ff',
  [STONE]: '#8d99ae',
  [DIRT]: '#ae7351',
  [WOOD]: '#874c2e',
};
function color(id: number) {
  if (palette[id]) return palette[id];
  const name = BLOCKS[id]?.tex.side ?? '';
  return (palette[id] = name.includes('sakura')
    ? '#fdaeb8'
    : name.includes('leaves')
      ? '#3a8145'
      : name.includes('lava')
        ? '#ee742c'
        : name.includes('ice')
          ? '#a1d8ec'
          : name.includes('plank')
            ? '#d49259'
            : '#878291');
}
const center = FIELD_VIEW.mapRadius,
  span = center * 2 + 1;
function canvas(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
}
const arr = (a: unknown) =>
  Array.isArray(a) ? a.filter((n): n is number => Number.isSafeInteger(n) && n >= 0 && n < 1e9) : [];
export class FieldGuide {
  private mini = document.createElement('button');
  private tile = canvas(span);
  private map = canvas(260);
  private overlay = document.createElement('div');
  private main = document.createElement('div');
  private coords = document.createElement('small');
  private ribbon = document.createElement('div');
  private log = document.createElement('div');
  private panel = '地图';
  private local = false;
  private x = 0;
  private z = 0;
  private y = 0;
  private yaw = 0;
  private mark?: [number, number];
  private progress = badges.map(() => 0);
  private pinned = -1;
  private timer = 0;
  private memo = '';
  private pickups: { id: number; n: number }[] = [];
  private last?: [number, number];
  private notice = 0;
  private walking = 0;
  private recent?: number;
  readonly favorites = new Set<number>();
  get visible() {
    return !this.overlay.hidden;
  }
  constructor(
    private atlas: Atlas,
    private save: () => void,
    private available: () => boolean,
  ) {
    this.mini.className = 'valley-map';
    this.mini.title = '探险手记 · 地图、徽章与拾取记录';
    this.mini.setAttribute('aria-label', this.mini.title);
    this.mini.append(this.map, this.coords);
    this.mini.onclick = () => this.show();
    this.ribbon.className = 'field-ribbon';
    this.log.className = 'field-catch';
    document.getElementById('paused')!.before(this.mini, this.ribbon, this.log);
    this.overlay.hidden = true;
    this.overlay.className = 'inv-overlay field-guide';
    this.main.className = 'inv-window';
    this.overlay.append(this.main);
    document.body.append(this.overlay);
    this.overlay.onmousedown = (e) => {
      if (e.target === this.overlay) this.close();
    };
  }
  show() {
    if (!this.available()) return;
    this.panel = this.local ? '地图' : '徽章';
    this.open();
  }
  close() {
    this.overlay.hidden = true;
  }
  read(data?: FieldRecord) {
    this.close();
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    this.progress = badges.map((b, i) => (Number.isSafeInteger(steps[i]) ? Math.min(b[2], Math.max(0, steps[i])) : 0));
    this.pinned = badges.some((b, i) => data?.pin === i && this.progress[i] >= b[2]) ? data!.pin! : -1;
    this.mark =
      Array.isArray(data?.mark) && data.mark.length === 2 && data.mark.every(Number.isSafeInteger)
        ? [...data.mark]
        : undefined;
    this.favorites.clear();
    for (const i of arr(data?.favorites).slice(0, 512)) this.favorites.add(i);
    this.recent = undefined;
    this.local = false;
    this.last = undefined;
    this.memo = '';
    this.timer = 0;
    this.map.getContext('2d')?.clearRect(0, 0, 260, 260);
    this.pickups = [];
    this.walking = 0;
    this.ribbon.replaceChildren();
    this.log.replaceChildren();
    this.notice = 0;
    this.renderPin();
  }
  record(): FieldRecord {
    return {
      steps: this.progress.slice(),
      pin: this.pinned,
      mark: this.mark ? [...this.mark] : undefined,
      favorites: [...this.favorites],
    };
  }
  private img(id: number) {
    const im = new Image();
    im.src = itemIcon(this.atlas, id);
    im.alt = BLOCKS[id]?.cn ?? '';
    return im;
  }
  private renderPin() {
    this.mini.querySelector('img')?.remove();
    if (this.pinned >= 0) this.mini.append(this.img(badges[this.pinned][3]));
  }
  private advance(i: number, n: number) {
    const [name, , goal, id] = badges[i];
    if (this.progress[i] >= goal) return;
    this.progress[i] = Math.min(goal, Math.max(this.progress[i], n));
    if (this.progress[i] === goal && isTipsOn()) {
      this.ribbon.replaceChildren(this.img(id), '解锁徽章 · ' + name);
      this.notice = 3.3;
    }
  }
  victory() {
    this.advance(4, this.progress[4] + 1);
  }
  pickup(id: number, n: number) {
    this.advance(0, this.progress[0] + n);
    const special = rare.has(id);
    if (special) this.advance(5, this.progress[5] + n);
    if (this.pickups[0]?.id === id && this.recent && performance.now() - this.recent < FIELD_VIEW.pickupMergeMs)
      this.pickups[0].n += n;
    else this.pickups.unshift({ id, n });
    this.recent = performance.now();
    this.pickups.length = Math.min(this.pickups.length, FIELD_VIEW.logRows);
    if (!isTipsOn()) return;
    const row = document.createElement('div');
    if (special) row.className = 'rare-find';
    row.append(this.img(id), (special ? '稀有 · ' : '') + BLOCKS[id].cn + ' × ' + this.pickups[0].n);
    this.log.replaceChildren(row);
  }
  update(dt: number, world: World, b: PlayerBody, local: boolean, learned: number, worn: number) {
    this.notice -= dt;
    if (this.notice <= 0 && this.ribbon.childElementCount) this.ribbon.replaceChildren();
    if (this.recent && performance.now() - this.recent > FIELD_VIEW.pickupShowMs) {
      this.log.replaceChildren();
      this.recent = undefined;
    }
    if (local !== this.local) {
      this.local = local;
      this.timer = 0;
      this.last = undefined;
      this.memo = '';
    }
    if (local && this.last && !b.flying && !b.driving && b.onGround) {
      const d = Math.hypot(b.x - this.last[0], b.z - this.last[1]);
      if (d < 1.2) this.walking += d;
      if (this.walking >= 1) {
        this.advance(1, this.progress[1] + Math.floor(this.walking));
        this.walking %= 1;
      }
    }
    if (local) this.last = [b.x, b.z];
    this.advance(2, learned);
    this.advance(3, worn);
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = FIELD_VIEW.mapPeriod;
    this.x = Math.floor(b.x);
    this.z = Math.floor(b.z);
    this.y = Math.floor(b.y);
    this.yaw = b.yaw;
    this.mini.classList.toggle('ledger', !local);
    this.coords.textContent = local ? this.x + ' · ' + this.z : '手记';
    if (!local) return;
    const stamp = [this.x, this.z, Math.floor(performance.now() / 2000)].join('.');
    if (this.memo !== stamp) {
      this.memo = stamp;
      this.survey(world);
    }
    this.paint(this.map);
  }
  // 以区块为单位缓存俯视投影，移动一格只重新拼图。区块被卸载，投影随之释放。
  private charts = new WeakMap<object, { tile: HTMLCanvasElement; expires: number }>();
  private survey(w: World) {
    const ctx = this.tile.getContext('2d')!,
      size = CHUNK.SIZE,
      now = performance.now();
    const x0 = this.x - center,
      z0 = this.z - center;
    ctx.fillStyle = '#304568';
    ctx.fillRect(0, 0, span, span);
    for (let cz = Math.floor(z0 / size); cz * size < z0 + span; cz++) {
      for (let cx = Math.floor(x0 / size); cx * size < x0 + span; cx++) {
        const chunk = w.getChunk(cx, cz);
        if (!chunk) continue;
        let chart = this.charts.get(chunk);
        if (!chart || chart.expires <= now) {
          const tile = chart?.tile ?? canvas(size);
          const g = tile.getContext('2d')!;
          g.clearRect(0, 0, size, size);
          for (let z = 0; z < size; z++)
            for (let x = 0; x < size; x++) {
              for (let y = CHUNK.HEIGHT - 1; y >= 0; y--) {
                const id = chunk.get(x, y, z);
                if (!id || BLOCKS[id]?.shape === 'cross') continue;
                g.fillStyle = color(id);
                g.fillRect(x, z, 1, 1);
                break;
              }
            }
          chart = { tile, expires: now + FIELD_VIEW.projectionMs };
          this.charts.set(chunk, chart);
        }
        ctx.drawImage(chart.tile, cx * size - x0, cz * size - z0);
      }
    }
  }
  private paint(target: HTMLCanvasElement) {
    const ctx = target.getContext('2d')!,
      size = target.width;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.tile, 0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    if (this.mark) {
      let dx = this.mark[0] - this.x,
        dz = this.mark[1] - this.z;
      const f = size / span / Math.max(1, Math.abs(dx) / (center - 3), Math.abs(dz) / (center - 3));
      ctx.fillStyle = '#ff4660';
      ctx.strokeStyle = '#4d2329';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dx * f, dz * f, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.rotate(-this.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, 12);
    ctx.lineTo(0, 8);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.strokeStyle = '#1d283b';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#fff7c0';
    ctx.fill();
    ctx.restore();
  }
  private open() {
    this.overlay.hidden = false;
    const title = document.createElement('h2');
    title.textContent = '探险手记';
    const tabs = document.createElement('div');
    tabs.className = 'guide-tabs';
    for (const tab of ['地图', '徽章', '拾取记录']) {
      const b = document.createElement('button');
      b.textContent = tab;
      b.setAttribute('aria-pressed', String(this.panel === tab));
      b.onclick = () => {
        this.panel = tab;
        this.open();
      };
      tabs.append(b);
    }
    const area = document.createElement('div');
    area.className = 'guide-content';
    this.main.replaceChildren(
      panelTitle(title, 'book', () => this.close()),
      tabs,
      area,
    );
    if (this.panel === '地图') {
      if (!this.local) {
        area.textContent = '回到自己的岛屿后，即可标记地面位置。';
        return;
      }
      const c = canvas(390);
      this.paint(c);
      const foot = document.createElement('p');
      const line = document.createElement('b');
      line.textContent = '北 ↑　X ' + this.x + '　Y ' + this.y + '　Z ' + this.z;
      foot.textContent = this.mark
        ? '标记点　X ' +
          this.mark[0] +
          '　Z ' +
          this.mark[1] +
          '　相距 ' +
          Math.round(Math.hypot(this.x - this.mark[0], this.z - this.mark[1])) +
          ' 格'
        : '轻点地图标记地点 · 再点可移动';
      c.onclick = (e) => {
        const r = c.getBoundingClientRect();
        this.mark = [
          this.x + Math.floor(((e.clientX - r.left) * span) / r.width) - center,
          this.z + Math.floor(((e.clientY - r.top) * span) / r.height) - center,
        ];
        this.paint(this.map);
        this.save();
        this.open();
      };
      area.append(line, c, foot);
      if (this.mark) {
        const remove = document.createElement('button');
        remove.textContent = '清除标记';
        remove.onclick = () => {
          this.mark = undefined;
          this.paint(this.map);
          this.save();
          this.open();
        };
        area.append(remove);
      }
    } else if (this.panel === '徽章') {
      badges.forEach(([name, desc, goal, id], i) => {
        const b = document.createElement('button');
        b.className = 'guide-row';
        const unlocked = this.progress[i] >= goal;
        b.disabled = !unlocked;
        const info = document.createElement('span');
        info.textContent = name;
        const meter = document.createElement('small');
        meter.textContent = desc + '　' + this.progress[i] + ' / ' + goal;
        meter.style.setProperty('--progress', (100 * this.progress[i]) / goal + '%');
        info.append(meter);
        b.append(this.img(id), info, this.pinned === i ? '摘下' : unlocked ? '佩戴' : '未解锁');
        b.onclick = () => {
          this.pinned = this.pinned === i ? -1 : i;
          this.renderPin();
          this.save();
          this.open();
        };
        area.append(b);
      });
    } else {
      area.textContent = this.pickups.length
        ? '最近 ' + FIELD_VIEW.logRows + ' 次拾取 · 本次游戏'
        : '本次游戏还没有拾取物品';
      for (const { id, n } of this.pickups) {
        const row = document.createElement('div');
        row.className = 'guide-row';
        row.append(this.img(id), BLOCKS[id].cn + ' × ' + n);
        area.append(row);
      }
    }
  }
}
