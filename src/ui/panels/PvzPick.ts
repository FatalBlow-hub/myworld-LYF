/** 植物大战僵尸·选植物页 — 能上下滑动的卡片列表 + 底部出战名单
 *
 *  2026-12-06 用户定：玩家在所有世界拥有的植物全世界通用，卡多到一屏放不下，列表要能上下滑动
 *  （鼠标滚轮 / 按住拖 / 手机手指拖，松手带一点惯性）。本文件只管滚动、画卡片、点选命中；
 *  带了哪些卡、开战、返回还是 PvzPanel 的事。 */

import { PLANTS, PlantKind } from './pvz/data';
import { plantHome } from './pvz/pool';
import { PVZ_W, PVZ_H } from './pvz/draw';

const COLS = 4;                  // 每行 4 张卡（400 宽放得下）
const CARD_W = 91, CARD_H = 46;  // 卡片大小
const STEP_X = 97, STEP_Y = 52;  // 卡片间距（横 / 纵）
const PAD_X = 8;                 // 第一列卡片的左缘
const LIST_Y = 100;              // 没滚动时第一行卡片的 y
const TOP = 94, BOTTOM = 500;    // 列表可视区的上下边：上面是标题，下面是出战名单和开战按钮
const BG = '#101c2a';            // 选卡页底色（边缘渐隐用它）
const DRAG_SLOP = 8;             // 按下后动过这么多像素才算拖动（不然算点击）
const FLING_FRICTION = 5;        // 松手后的惯性：速度每秒乘 e^-5
const FLING_MIN = 40;            // 惯性速度掉到这个数以下就停（像素/秒）
const FLING_MAX = 3000;          // 惯性速度上限（像素/秒）
// 出战名单：两行各 5 个，「序号 + 色块 + 名字」
const CHOSEN_ROW = 5, CHOSEN_Y = 523, CHOSEN_H = 15, CHOSEN_STEP = 77;

type C = CanvasRenderingContext2D;

export class PickList {
  scroll = 0;              // 列表往上卷了多少像素
  private count = 0;       // 一共几张卡
  private max = 0;         // 最多能卷多少
  private vel = 0;         // 松手后的惯性速度（像素/秒，正 = 继续往上卷）
  private dragging = false;
  private moved = false;   // 这次按下之后拖动过（拖过就不算点击）
  private swallow = false; // 刚拖动完：紧跟着的那次 click 吞掉
  private rawY = 0;        // 起步时手指的屏幕 y（像素）
  private startScroll = 0; // 起步时列表卷到哪
  private trail: { y: number; t: number }[] = []; // 最近 100 毫秒手指经过的点：算松手速度用

  constructor(el: HTMLElement, private canvas: HTMLCanvasElement, private active: () => boolean, private redraw: () => void) {
    el.style.touchAction = 'none'; // 列表自己管滑动，不让浏览器把手势抢去做页面滚动
    el.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    el.addEventListener('touchstart', (e) => this.begin(e.touches[0].clientY), { passive: true });
    el.addEventListener('touchmove', (e) => { this.move(e.touches[0].clientY); if (this.dragging && this.moved) e.preventDefault(); }, { passive: false });
    el.addEventListener('touchend', () => this.end());
    el.addEventListener('touchcancel', () => this.end());
    el.addEventListener('mousedown', (e) => { if (e.button === 0) this.begin(e.clientY); });
    window.addEventListener('mousemove', (e) => this.move(e.clientY));
    window.addEventListener('mouseup', () => this.end());
  }

  /** 进入选卡页：一共几张卡、从头开始看 */
  open(count: number): void {
    this.count = count;
    // 最后一行卡片的下沿（留 8 像素）到可视区下边差多少 = 能卷的总量
    this.max = Math.max(0, LIST_Y + Math.ceil(count / COLS) * STEP_Y - (STEP_Y - CARD_H) + 8 - BOTTOM);
    this.scroll = 0; this.vel = 0; this.dragging = false;
  }

  /** 这次按下到松开是在拖列表吗？是的话把紧跟着的那次点击吞掉（问一次就清掉） */
  takeDrag(): boolean { const d = this.swallow; this.swallow = false; return d; }

  /** 每帧：松手后的惯性滑动 */
  update(dt: number): void {
    if (this.dragging || Math.abs(this.vel) < FLING_MIN) { this.vel = 0; return; }
    const before = this.scroll;
    this.set(this.scroll + this.vel * dt);
    if (this.scroll === before) { this.vel = 0; return; } // 卷到头了
    this.vel *= Math.exp(-FLING_FRICTION * dt);
  }

  /** 点中了第几张卡（-1 = 没点中卡片） */
  cardAt(mx: number, my: number): number {
    if (my < TOP || my > BOTTOM || mx < PAD_X || mx >= PAD_X + COLS * STEP_X) return -1;
    const cy = my + this.scroll - LIST_Y, row = Math.floor(cy / STEP_Y), col = Math.floor((mx - PAD_X) / STEP_X);
    const i = row * COLS + col;
    return row >= 0 && i < this.count && cy - row * STEP_Y <= CARD_H && mx - PAD_X - col * STEP_X <= CARD_W ? i : -1;
  }

  /** 点中了出战名单里的第几个（-1 = 没点中名字；n = 名单里有几个） */
  static chosenAt(mx: number, my: number, n: number): number {
    if (my < CHOSEN_Y || my >= CHOSEN_Y + 2 * CHOSEN_H || mx < PAD_X || mx >= PAD_X + CHOSEN_ROW * CHOSEN_STEP) return -1;
    const i = Math.floor((my - CHOSEN_Y) / CHOSEN_H) * CHOSEN_ROW + Math.floor((mx - PAD_X) / CHOSEN_STEP);
    return i < n ? i : -1;
  }

  /** 画布显示大小和内部像素（400×640）的比例：手机上画布缩小了，手指滑过的屏幕像素要换算成画布像素，列表才跟得上手指 */
  private scale(): number {
    const h = this.canvas.getBoundingClientRect().height;
    return h > 0 ? PVZ_H / h : 1;
  }
  private onWheel(e: WheelEvent): void {
    if (!this.active()) return;
    e.preventDefault();
    this.vel = 0;
    this.set(this.scroll + e.deltaY * (e.deltaMode === 1 ? 16 : 1) * this.scale()); // 按行滚的鼠标换算成像素
  }
  private begin(cy: number): void {
    this.swallow = false; this.vel = 0; this.trail = [];
    this.dragging = this.active() && this.max > 0;
    this.moved = false; this.rawY = cy; this.startScroll = this.scroll;
  }
  private move(cy: number): void {
    if (!this.dragging) return;
    if (!this.moved) {
      if (Math.abs(cy - this.rawY) < DRAG_SLOP) return;
      this.moved = true; this.rawY = cy; this.startScroll = this.scroll; // 过了阈值才起步，卡片不会先跳一下
    }
    const y = cy * this.scale(), now = performance.now();
    this.trail.push({ y, t: now });
    while (this.trail.length > 2 && now - this.trail[0].t > 100) this.trail.shift();
    this.set(this.startScroll + (this.rawY - cy) * this.scale());
  }
  private end(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.swallow = this.moved;
    // 松手速度 = 最近 100 毫秒内的平均速度；松手前已经停住（80 毫秒没动）就不给惯性
    const a = this.trail[0], b = this.trail[this.trail.length - 1], now = performance.now();
    this.vel = a && b && now - b.t <= 80 ? Math.max(-FLING_MAX, Math.min(FLING_MAX, (a.y - b.y) / Math.max(1 / 60, (b.t - a.t) / 1000))) : 0;
  }
  private set(v: number): void {
    const next = Math.max(0, Math.min(this.max, v));
    if (next === this.scroll) return;
    this.scroll = next; this.redraw();
  }

  /** 画卡片列表（裁在可视区里）+ 边缘渐隐 + 滚动条 + 出战名单 */
  draw(c: C, list: PlantKind[], picked: PlantKind[], max: number): void {
    c.save();
    c.beginPath(); c.rect(0, TOP, PVZ_W, BOTTOM - TOP); c.clip();
    list.forEach((k, i) => {
      const x = PAD_X + (i % COLS) * STEP_X, y = LIST_Y + Math.floor(i / COLS) * STEP_Y - this.scroll;
      if (y > BOTTOM || y + CARD_H < TOP) return;
      const at = picked.indexOf(k), on = at >= 0, home = plantHome(k);
      const d = PLANTS[k], name = d.cn; // 卡上写卡自己的名字：外星来客的太空版是独立的卡（表在 space-data.ts），带到哪个世界都叫太空名
      c.fillStyle = on ? '#3a7a3a' : '#1a2a3a';
      c.fillRect(x, y, CARD_W, CARD_H);
      c.fillStyle = home.color; c.fillRect(x, y, 3, CARD_H); // 左边一条色带 = 出身世界
      c.strokeStyle = on ? '#ffd700' : '#345';
      c.lineWidth = on ? 3 : 1; c.strokeRect(x, y, CARD_W, CARD_H); c.lineWidth = 1;
      c.fillStyle = d.color; c.fillRect(x + 8, y + 4, 13, 13);
      c.fillStyle = '#fff'; c.font = `bold ${name.length > 5 ? 8 : 10}px sans-serif`; c.textAlign = 'left';
      c.fillText(name, x + 24, y + 14);
      c.fillStyle = '#ffd76a'; c.font = '9px sans-serif';
      c.fillText(`${PLANTS[k].cost} ${PLANTS[k].cur === 'gems' ? '翡翠石' : '阳光'}`, x + 9, y + 38); // 翡翠之城的植物标翡翠石，其余标阳光
      c.fillStyle = home.color; c.font = '8px sans-serif'; c.textAlign = 'right';
      c.fillText(home.cn, x + CARD_W - 5, y + 38); // 右下角标出身
      if (on) { c.fillStyle = '#ffd700'; c.font = 'bold 11px sans-serif'; c.fillText(`${at + 1}`, x + CARD_W - 5, y + 14); }
    });
    c.restore();
    // 上下边缘渐隐：那边还有卡片就淡出一截，提示可以接着滑；右边一根滚动条
    if (this.scroll > 0) this.fade(c, TOP, false);
    if (this.scroll < this.max) this.fade(c, BOTTOM - 18, true);
    if (this.max > 0) {
      const h = BOTTOM - TOP, thumb = Math.max(30, h * h / (h + this.max));
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(PVZ_W - 6, TOP, 4, h);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(PVZ_W - 6, TOP + (h - thumb) * (this.scroll / this.max), 4, thumb);
    }
    // 出战名单：卡片可能滑到屏幕外了，这里一眼看全带了什么；点名字 = 取消带它
    c.fillStyle = '#0a1420'; c.fillRect(4, 504, PVZ_W - 8, 50);
    c.strokeStyle = '#234'; c.strokeRect(4, 504, PVZ_W - 8, 50);
    c.fillStyle = '#8ab'; c.font = '9px sans-serif'; c.textAlign = 'left';
    c.fillText(`出战名单 ${picked.length}/${max}（点名字取消）`, 10, 516);
    picked.forEach((k, i) => {
      const x = PAD_X + (i % CHOSEN_ROW) * CHOSEN_STEP, y = CHOSEN_Y + Math.floor(i / CHOSEN_ROW) * CHOSEN_H;
      c.fillStyle = '#ffd700'; c.font = '9px sans-serif'; c.fillText(`${i + 1}`, x, y + 11);
      c.fillStyle = PLANTS[k].color; c.fillRect(x + 9, y + 3, 7, 8);
      c.fillStyle = '#fff'; c.font = 'bold 9px sans-serif'; c.fillText(PLANTS[k].cn, x + 19, y + 11);
    });
  }

  /** 一条 18 像素高的渐隐带：solidBottom=底色实心的一头在下面 */
  private fade(c: C, y: number, solidBottom: boolean): void {
    const g = c.createLinearGradient(0, y, 0, y + 18);
    g.addColorStop(0, solidBottom ? 'rgba(16,28,42,0)' : BG);
    g.addColorStop(1, solidBottom ? BG : 'rgba(16,28,42,0)');
    c.fillStyle = g; c.fillRect(0, y, PVZ_W, 18);
  }
}
