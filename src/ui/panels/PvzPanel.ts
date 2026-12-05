/** 植物大战僵尸·面板 — 选关/卡片点选/格子种植/助力卡/输赢结算（PanelStack 登记成员）
 *
 *  打开方式：电脑开机后的游戏菜单点「植物大战僵尸」。
 *  助力卡：每波来前 1 秒抽一张，显示在屏幕底右——点卡再点草坪任意一格激活，一次性。 */

import { PvzSim } from './pvz/engine';
import { LEVELS, VENOM_FROM, VENOM_COL, PLANTS, ALIEN_P, unlockedCards, alienCards, wildCards, londonCards, xianCards, LONDON_FROM, XIAN_FROM, ALIEN_FROM, WILD_FROM, WILD_ORANGE_FROM, META_UNLOCKS, PvzProgress, PlantKind } from './pvz/data';
import { drawPvz, cellAt, cardAt, boostAt, sunAt, beanAt, PVZ_W, PVZ_H } from './pvz/draw';

export interface PvzDeps {
  /** 已通关的最高关数（存档持久化） */
  progress: () => number;
  alienProgress: () => number;
  wildProgress: () => number;
  londonProgress: () => number;
  xianProgress: () => number;
  /** 通用解锁植物：阳光罐余额 / 扣阳光 / 已领取列表 / 领取回写 */
  sun: () => number;
  spendSun: (n: number) => boolean;
  unlocks: () => PlantKind[];
  onClaim: (k: PlantKind) => void;
  /** 过了一关：回写进度（Game 里 saveNow + 提示解锁；boss 关 Game 另发通关奖励） */
  onWin: (levelIdx: number, unlockName: string | null) => void;
}

type Stage = 'levels' | 'pick' | 'play' | 'win' | 'lose';
type GameTab = 'main' | 'alien' | 'wild' | 'london' | 'xian';
const PER_ROW = 5;      // 选关每行按钮数（竖屏 400 宽放 5 个）
/** 五个游戏的关卡下标段 + 栏目标签 */
const GAME_TABS: { key: GameTab; cn: string; match: (lv: (typeof LEVELS)[0]) => boolean }[] = [
  { key: 'main', cn: '原版冒险', match: (lv) => !lv.alien && !lv.wild && !lv.london && !lv.xian },
  { key: 'alien', cn: '外星来客', match: (lv) => !!lv.alien },
  { key: 'wild', cn: '狂野世界', match: (lv) => !!lv.wild },
  { key: 'london', cn: '伦敦', match: (lv) => !!lv.london },
  { key: 'xian', cn: '西安', match: (lv) => !!lv.xian },
];
const PICK_COLS = 4;    // 竖屏选卡每行卡片数（400 宽放 4 张）
const PICK_MAX = 10;    // 最多带 10 张卡上场
const TOAST_T = 2;      // 面板内提示停留秒数

export class PvzPanel {
  visible = false;

  private el: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sim: PvzSim | null = null;
  private stage: Stage = 'levels';
  private sel = -1;          // 卡片栏选中的植物卡
  private boostSel = -1;     // 选中的助力卡
  private beanMode = false;  // 点了能量豆按钮，下一株点的植物放大招
  private lvlIdx = -1;
  private resultT = 0;
  private picked: PlantKind[] = [];    // 选卡阶段挑好的植物
  private unlockList: PlantKind[] = []; // 已解锁的全部植物
  private toastText = '';  // 面板内提示文字
  private toastT = 0;      // 提示剩余秒数（最后半秒淡出）

  constructor(private d: PvzDeps) {
    this.el = document.createElement('div');
    this.el.className = 'tnt-overlay';
    this.canvas = document.createElement('canvas');
    this.canvas.width = PVZ_W; this.canvas.height = PVZ_H;
    this.el.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.el.addEventListener('click', (e) => this.onClick(e));
    document.body.appendChild(this.el);
  }

  isOpen(): boolean { return this.visible; }

  open(): void {
    this.visible = true;
    this.stage = 'levels';
    this.sim = null;
    this.sel = -1;
    this.boostSel = -1;
    this.toastT = 0;
    this.el.style.display = 'flex';
    this.draw();
  }

  close(): void {
    this.visible = false;
    this.sim = null;
    this.el.style.display = 'none';
  }

  /** 可玩的关卡：各世界按各自通关进度爬 */
  private gameTab: GameTab = 'main'; // 选关分栏：原版/外星来客/狂野世界/伦敦/西安
  /** 这关可玩吗：主线按主线进度；外星/狂野/伦敦/西安各自爬 */
  private playable(i: number): boolean {
    const lv = LEVELS[i];
    if (lv.alien) return i - ALIEN_FROM <= this.d.alienProgress();
    if (lv.wild) return i - WILD_FROM <= this.d.wildProgress();
    if (lv.london) return i - LONDON_FROM <= this.d.londonProgress();
    if (lv.xian) return i - XIAN_FROM <= this.d.xianProgress();
    return i <= this.d.progress();
  }

  private startLevel(i: number): void {
    this.lvlIdx = i;
    // 像 PVZ 一样先进选卡界面：已解锁的卡摆出来，最多挑 10 张（默认带上前 10 张）
    // 通用解锁植物（主页领取的）所有世界都能用，追加在世界专属卡后面
    const lv = LEVELS[i];
    const claimed = this.d.unlocks();
    const base = lv.alien ? alienCards(ALIEN_FROM - 1 + this.d.alienProgress())
      : lv.wild ? wildCards(WILD_FROM - 1 + this.d.wildProgress())
      : lv.london ? londonCards(LONDON_FROM - 1 + this.d.londonProgress())
      : lv.xian ? xianCards(XIAN_FROM - 1 + this.d.xianProgress())
      : unlockedCards(this.d.progress());
    this.unlockList = [...new Set([...base, ...claimed])];
    this.picked = this.unlockList.slice(0, PICK_MAX);
    this.stage = 'pick';
  }

  private confirmPick(): void {
    if (!this.picked.length) { this.say('至少选 1 张卡'); return; }
    const i = this.lvlIdx;
    // 原版 19 关起第5列毒液地块；外星版第5关（下标30）起第5列紫色太空地板
    // 毒液/紫色地板列：原版19关起、外星第5关（下标35）起；狂野没有毒液列（它用橙色列）
    const lv2 = LEVELS[i];
    const tileCol = !lv2.wild && !lv2.london && !lv2.xian && i >= VENOM_FROM && (!lv2.alien || i >= ALIEN_FROM + 4) ? VENOM_COL : -1;
    this.sim = new PvzSim(LEVELS[i], this.d.progress(), tileCol, this.picked);
    this.sim.wildOrange = i >= WILD_ORANGE_FROM; // 狂野菇解锁关起第5列橙色
    this.stage = 'play';
    this.sel = -1;
    this.boostSel = -1;
  }

  /** 选卡界面的格子位置 */
  /** 游戏内第几关（1 起）：各世界从各自第 1 关数 */
  private levelNo(i: number): number {
    const lv = LEVELS[i];
    return lv.alien ? i - ALIEN_FROM + 1 : lv.wild ? i - WILD_FROM + 1 : lv.london ? i - LONDON_FROM + 1 : lv.xian ? i - XIAN_FROM + 1 : i + 1;
  }

  private pickCell(i: number): { x: number; y: number } {
    // 植物多了自动压缩行距，免得盖住「开始战斗」按钮
    const rowH = this.unlockList.length > 28 ? 46 : 52;
    return { x: 8 + (i % PICK_COLS) * 97, y: 100 + Math.floor(i / PICK_COLS) * rowH };
  }

  private onClick(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (PVZ_W / r.width);
    const my = (e.clientY - r.top) * (PVZ_H / r.height);
    if (this.stage === 'levels') {
      for (let g = 0; g < GAME_TABS.length; g++) { // 点栏目切换游戏（5个挤一排）
        const bx = 6 + g * 78;
        if (mx >= bx && mx <= bx + 74 && my >= 58 && my <= 84) {
          this.gameTab = GAME_TABS[g].key; this.draw(); return;
        }
      }
      const list = LEVELS.map((lv, i) => i).filter((i) => GAME_TABS.find((t) => t.key === this.gameTab)!.match(LEVELS[i]));
      for (let j = 0; j < list.length; j++) {
        const i = list[j];
        const x = 35 + (j % PER_ROW) * 66, y = 104 + Math.floor(j / PER_ROW) * 56;
        if (mx >= x && mx <= x + 52 && my >= y && my <= y + 42 && this.playable(i)) { this.startLevel(i); this.draw(); return; }
      }
      // 通用植物领取按钮
      for (let k = 0; k < META_UNLOCKS.length; k++) {
        const b = this.claimCell(k);
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { this.tryClaim(k); this.draw(); return; }
      }
      return;
    }
    if (this.stage === 'pick') {
      // 返回按钮
      if (mx >= 30 && mx <= 100 && my >= 20 && my <= 50) { this.stage = 'levels'; this.draw(); return; }
      // 开战按钮
      if (mx >= PVZ_W / 2 - 80 && mx <= PVZ_W / 2 + 80 && my >= 560 && my <= 598) { this.confirmPick(); return; }
      for (let i = 0; i < this.unlockList.length; i++) {
        const { x, y } = this.pickCell(i);
        if (mx >= x && mx <= x + 91 && my >= y && my <= y + 46) {
          const k = this.unlockList[i], at = this.picked.indexOf(k);
          if (at >= 0) this.picked.splice(at, 1);
          else if (this.picked.length < PICK_MAX) this.picked.push(k);
          else this.say(`最多带 ${PICK_MAX} 张卡`);
          this.draw();
          return;
        }
      }
      return;
    }
    if (this.stage === 'win' || this.stage === 'lose') {
      if (this.resultT <= 0) { this.stage = 'levels'; this.sim = null; this.draw(); }
      return;
    }
    const sim = this.sim!;
    if (beanAt(mx, my)) { this.beanMode = !this.beanMode; this.sel = -1; this.boostSel = -1; this.say(this.beanMode ? '点一株植物放大招' : '取消放大招'); return; }
    const sun = sunAt(sim, mx, my);
    if (sun) { sim.collectSun(sun); return; }
    const bi = boostAt(sim, mx, my);
    if (bi >= 0) { this.boostSel = this.boostSel === bi ? -1 : bi; this.sel = -1; return; }
    const ci = cardAt(sim, mx, my);
    if (ci >= 0) { this.sel = this.sel === ci ? -1 : ci; this.boostSel = -1; return; }
    const cell = cellAt(mx, my);
    if (cell && this.beanMode) {
      const err = sim.useBean(cell.row, cell.col);
      if (err) this.say(err);
      this.beanMode = false;
      return;
    }
    if (cell && this.boostSel >= 0) { sim.useCard(this.boostSel); this.boostSel = -1; return; }
    if (cell && this.sel >= 0) {
      const err = sim.plant(sim.cards[this.sel], cell.row, cell.col);
      if (err) this.say(err);
      else this.sel = -1;
      return;
    }
    this.sel = -1;
    this.boostSel = -1;
  }

  update(dt: number): void {
    if (!this.visible) return;
    // 提示条倒计时：战斗/结算两屏本来每帧都重画，选关/选卡两屏只在提示挂着时重画（含淡出）
    if (this.toastT > 0) { this.toastT -= dt; if (this.stage === 'levels' || this.stage === 'pick') this.draw(); }
    if (this.stage === 'win' || this.stage === 'lose') {
      this.resultT -= dt;
      if (this.resultT <= -3) { this.stage = 'levels'; this.sim = null; }
      this.draw();
      return;
    }
    if (this.stage !== 'play' || !this.sim) return;
    this.sim.update(dt);
    if (this.sim.result === 'win') {
      this.stage = 'win'; this.resultT = 2;
      this.d.onWin(this.lvlIdx, unlockName(this.lvlIdx));
    } else if (this.sim.result === 'lose') {
      this.stage = 'lose'; this.resultT = 2;
    }
    this.draw();
  }

  /** 通用植物领取按钮的位置（选关界面底部一排） */
  private claimCell(k: number): { x: number; y: number; w: number; h: number } {
    const w = 60, gap = 4;
    return { x: 10 + k * (w + gap), y: 486, w, h: 50 };
  }

  /** 五个世界的通关进度（给 META_UNLOCKS 条件用） */
  private prog(): PvzProgress {
    return { main: this.d.progress(), alien: this.d.alienProgress(), wild: this.d.wildProgress(), london: this.d.londonProgress(), xian: this.d.xianProgress() };
  }

  /** 点领取：条件够 + 阳光够 → 扣阳光入账 */
  private tryClaim(k: number): void {
    const u = META_UNLOCKS[k];
    if (this.d.unlocks().includes(u.kind)) return;
    const p = this.prog();
    if (!u.met(p)) { this.say(`还没达成：${u.need}`); return; }
    if (!this.d.spendSun(u.cost)) { this.say(`阳光不够（要 ${u.cost}，现在 ${Math.floor(this.d.sun())}）`); return; }
    this.d.onClaim(u.kind);
    this.say(`领取成功：${u.cn}！所有世界都能用了`);
  }

  /** 面板内提示：画在画布上。不能走 HUD 的 toast——它在 #hud(z-index 5) 里，
   *  被这层全屏遮罩(z-index 12) 盖住看不见，点错了就像按钮没反应 */
  private say(text: string): void {
    this.toastText = text; this.toastT = TOAST_T;
    this.draw();
  }

  private draw(): void {
    this.paint();
    if (this.toastT > 0 && this.toastText) this.paintToast();
  }

  /** 提示条：选关页贴着领取区上方、战斗页在草坪下面、其余居中；最后半秒淡出 */
  private paintToast(): void {
    const c = this.ctx;
    c.save();
    c.globalAlpha = Math.min(1, this.toastT / 0.5);
    c.font = 'bold 13px sans-serif'; c.textAlign = 'center';
    const w = Math.min(PVZ_W - 16, c.measureText(this.toastText).width + 24);
    const ty = this.stage === 'play' ? 512 : this.stage === 'levels' ? 432 : PVZ_H / 2 - 14;
    c.fillStyle = 'rgba(0,0,0,.85)'; c.fillRect(PVZ_W / 2 - w / 2, ty, w, 28);
    c.strokeStyle = '#ffd700'; c.strokeRect(PVZ_W / 2 - w / 2, ty, w, 28);
    c.fillStyle = '#ffe97a'; c.fillText(this.toastText, PVZ_W / 2, ty + 19);
    c.restore();
  }

  private paint(): void {
    const c = this.ctx;
    if (this.stage === 'levels') {
      c.fillStyle = '#101c2a'; c.fillRect(0, 0, PVZ_W, PVZ_H);
      c.fillStyle = '#ffe97a'; c.font = 'bold 24px sans-serif'; c.textAlign = 'center';
      c.fillText('植物大战僵尸 · 选关', PVZ_W / 2, 40);
      // 阳光罐：通用植物领取用的钱
      c.fillStyle = '#f0d43a'; c.font = 'bold 14px sans-serif'; c.textAlign = 'right';
      c.fillText(`☀️罐 ${Math.floor(this.d.sun())}`, PVZ_W - 10, 30);
      for (let g = 0; g < GAME_TABS.length; g++) { // 五个游戏分栏（挤一排）
        const bx = 6 + g * 78, on = this.gameTab === GAME_TABS[g].key;
        c.fillStyle = on ? '#2a6a9a' : '#1a3a4a';
        c.fillRect(bx, 58, 74, 26);
        c.strokeStyle = on ? '#ffd700' : '#345'; c.strokeRect(bx, 58, 74, 26);
        c.fillStyle = '#ffe97a'; c.font = '12px sans-serif';
        c.fillText(GAME_TABS[g].cn, bx + 37, 75);
      }
      const list = LEVELS.map((lv, i) => i).filter((i) => GAME_TABS.find((t) => t.key === this.gameTab)!.match(LEVELS[i]));
      for (let j = 0; j < list.length; j++) {
        const i = list[j];
        const x = 35 + (j % PER_ROW) * 66, y = 104 + Math.floor(j / PER_ROW) * 56;
        const ok = this.playable(i);
        const lv = LEVELS[i];
        c.fillStyle = ok ? (lv.boss ? '#8a2a2a' : lv.special ? '#8a6a2a' : this.gameTab === 'london' ? '#4a6a8a' : this.gameTab === 'xian' ? '#8a4a3a' : '#2a6a9a') : '#333';
        c.fillRect(x, y, 52, 42);
        c.fillStyle = ok ? '#fff' : '#777'; c.font = 'bold 14px sans-serif';
        c.fillText(lv.boss ? 'BOSS' : lv.special ? '★' : `${this.levelNo(i)}`, x + 26, y + 24);
        if (lv.unlock[0]) { c.font = '9px sans-serif'; c.fillText('🎁', x + 26, y + 37); }
      }
      // 通用植物领取区：达成条件的显示「领取」，点了扣阳光入账
      c.fillStyle = '#8ab'; c.font = '11px sans-serif'; c.textAlign = 'left';
      c.fillText('🏆 通用植物（达成条件后领取，全世界通用）', 10, 478);
      const claimed = this.d.unlocks();
      const prog = this.prog();
      META_UNLOCKS.forEach((u, k) => {
        const b = this.claimCell(k);
        const has = claimed.includes(u.kind), met = u.met(prog);
        c.fillStyle = has ? '#2a4a3a' : met ? '#6a5a2a' : '#1a2a3a';
        c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = has ? '#3a6a4a' : met ? '#ffd700' : '#345';
        c.strokeRect(b.x, b.y, b.w, b.h);
        c.fillStyle = has ? '#7a9a8a' : met ? '#ffe97a' : '#667';
        c.font = 'bold 10px sans-serif'; c.textAlign = 'center';
        c.fillText(u.cn, b.x + b.w / 2, b.y + 14);
        c.font = '8px sans-serif';
        c.fillText(has ? '已领取' : `${u.cost}☀`, b.x + b.w / 2, b.y + 26);
        c.fillText(has ? '' : `${u.prog(prog)}/${u.target}`, b.x + b.w / 2, b.y + 37);
        // 能领的亮绿「领取」；阳光罐不够的写成橙色「缺阳光」，一眼看出点了也领不了
        if (met && !has) { const poor = this.d.sun() < u.cost; c.fillStyle = poor ? '#e8a83a' : '#3a9a3a'; c.font = 'bold 9px sans-serif'; c.fillText(poor ? '缺阳光' : '领取', b.x + b.w / 2, b.y + 46); }
      });
      // 底下三行说明：整体离领取按钮下沿(536)远一点——原来第一行(540)正好压在按钮里的「领取」两个字上
      c.font = '12px sans-serif'; c.fillStyle = '#8ab';
      c.fillText('灰色是还没解锁的关 · ★是特殊关 · 点按钮开打 · ESC/再按 M 退出', PVZ_W / 2, 552);
      c.fillText('点天上掉下来的阳光收钱，点卡片再点格子种植物', PVZ_W / 2, 578);
      c.fillText('每波僵尸来前会抽到助力卡：点卡再点草坪任意一格使用', PVZ_W / 2, 604);
      return;
    }
    if (this.stage === 'pick') {
      c.fillStyle = '#101c2a'; c.fillRect(0, 0, PVZ_W, PVZ_H);
      c.fillStyle = '#ffe97a'; c.font = 'bold 24px sans-serif'; c.textAlign = 'center';
      c.fillText(`第 ${this.levelNo(this.lvlIdx)} 关 · 选植物`, PVZ_W / 2, 50);
      c.font = '13px sans-serif'; c.fillStyle = '#cfeaff';
      c.fillText(`点亮卡片 = 带上场，最多 ${PICK_MAX} 张（已选 ${this.picked.length}/${PICK_MAX}）`, PVZ_W / 2, 76);
      c.fillStyle = '#2a6a9a'; c.fillRect(30, 20, 70, 30);
      c.fillStyle = '#fff'; c.font = '13px sans-serif'; c.fillText('←返回', 65, 40);
      this.unlockList.forEach((k, i) => {
        const { x, y } = this.pickCell(i);
        const at = this.picked.indexOf(k), on = at >= 0;
        c.fillStyle = on ? '#3a7a3a' : '#1a2a3a';
        c.fillRect(x, y, 91, 46);
        c.strokeStyle = on ? '#ffd700' : '#345';
        c.lineWidth = on ? 3 : 1; c.strokeRect(x, y, 91, 46); c.lineWidth = 1;
        const isAlien = !!LEVELS[this.lvlIdx]?.alien; // 外星版选卡显示太空名/太空色
        c.fillStyle = (isAlien && ALIEN_P[k]?.color) || PLANTS[k].color; c.fillRect(x + 4, y + 4, 13, 13);
        c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'left';
        c.fillText((isAlien && ALIEN_P[k]?.cn) || PLANTS[k].cn, x + 20, y + 14);
        c.fillStyle = '#ffd76a'; c.font = '9px sans-serif';
        c.fillText(`${PLANTS[k].cost} 阳光`, x + 5, y + 38);
        if (on) { c.fillStyle = '#ffd700'; c.font = 'bold 12px sans-serif'; c.textAlign = 'right'; c.fillText(`${at + 1}`, x + 87, y + 14); }
      });
      const canGo = this.picked.length > 0;
      c.fillStyle = canGo ? '#4a9a3a' : '#444';
      c.fillRect(PVZ_W / 2 - 80, 560, 160, 38);
      c.fillStyle = '#fff'; c.font = 'bold 17px sans-serif'; c.textAlign = 'center';
      c.fillText('开始战斗', PVZ_W / 2, 584);
      return;
    }
    if (!this.sim) return;
    drawPvz(c, this.sim, this.sel, this.boostSel, this.levelNo(this.lvlIdx), this.beanMode);
    if (this.stage === 'win' || this.stage === 'lose') {
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, PVZ_W, PVZ_H);
      c.font = 'bold 34px sans-serif'; c.textAlign = 'center';
      if (this.stage === 'win') {
        c.fillStyle = '#ffe97a';
        c.fillText(`第 ${this.levelNo(this.lvlIdx)} 关通过！`, PVZ_W / 2, 180);
        c.font = '18px sans-serif';
        const name = unlockName(this.lvlIdx);
        const lv = LEVELS[this.lvlIdx];
        // 有 BOSS 的只剩原版/外星/狂野（伦敦、西安 2026-12-05 起)：通关奖励按世界发
        const reward = lv.alien ? '获得 100 岛币 + 无尽方块！' : lv.wild ? '获得 30 岛币 + 无尽方块！' : '获得 55 岛币 + 无尽方块！';
        c.fillText(name ? `解锁新植物：${name}` : lv.boss ? reward : '冒险模式全部通关！', PVZ_W / 2, 220);
      } else {
        c.fillStyle = '#e85a4a';
        c.fillText('僵尸进屋了！', PVZ_W / 2, 180);
        c.font = '16px sans-serif'; c.fillStyle = '#fff';
        c.fillText('点画面回选关，再来一次', PVZ_W / 2, 216);
      }
    }
  }

  /** 测试钩子：面板/战局状态（自动化验收用） */
  debugState() {
    const s = this.sim;
    return {
      stage: this.stage, lvl: this.lvlIdx, sun: s?.sun ?? 0, wave: s?.wave ?? 0,
      plants: s?.plants.length ?? 0, zombies: s?.zombies.filter((z) => !z.dead).length ?? 0,
      kills: s?.kills ?? 0, result: s?.result ?? null, sel: this.sel,
      pendingCards: s?.pendingCards ?? [], balls: s?.balls.length ?? 0,
      progress: this.d.progress(),
    };
  }
  /** 测试钩子：直接开打第 i 关 / 种植物 / 收阳光 / 送阳光 / 塞助力卡 */
  debugStart(i: number): void { this.startLevel(i); this.confirmPick(); }
  debugPlant(kind: string, row: number, col: number): string | null { return this.sim?.plant(kind as never, row, col) ?? 'no sim'; }
  debugSun(n: number): void { if (this.sim) this.sim.sun += n; }
  debugSkip(s: number): void { if (this.sim) { this.sim.update(s); } }
  debugCard(kind: string): void { this.sim?.pendingCards.push(kind as never); }
  debugUseCard(i: number): void { this.sim?.useCard(i); }
}

/** 本关通关解锁的植物名（没有返回 null） */
function unlockName(lvlIdx: number): string | null {
  const ks = LEVELS[lvlIdx]?.unlock;
  return ks && ks.length ? ks.map((k) => PLANTS[k].cn).join('、') : null;
}
