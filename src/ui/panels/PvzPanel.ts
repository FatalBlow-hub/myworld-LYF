/** 植物大战僵尸·面板 — 选关/卡片点选/格子种植/助力卡/输赢结算（PanelStack 登记成员）
 *
 *  打开方式：电脑开机后的游戏菜单点「植物大战僵尸」。
 *  助力卡：每波来前 1 秒抽一张，显示在屏幕底右——点卡再点草坪任意一格激活，一次性。
 *  选卡页（2026-12-06 用户定）：玩家在所有世界拥有的植物全世界通用，列表能上下滑动——
 *  卡池怎么排在 pvz/pool.ts，滚动和排版在 PvzPick.ts。 */

import { PvzSim } from './pvz/engine';
import { LEVELS, VENOM_FROM, VENOM_COL, PLANTS, LONDON_FROM, XIAN_FROM, JADE_FROM, ALIEN_FROM, WILD_FROM, WILD_ORANGE_FROM, META_UNLOCKS, PvzProgress, PlantKind, bossCoins } from './pvz/data';
import { ownedCards, GAME_TABS, worldsLeft, PvzWorld } from './pvz/pool';
import { PickList } from './PvzPick';
import { JADE_BOSS_COINS, JADE_BOSS_TEA } from './pvz/jade-data';
import { drawPvz, cellAt, cardAt, boostAt, sunAt, beanAt, PVZ_W, PVZ_H } from './pvz/draw';

export interface PvzDeps {
  /** 已通关的最高关数（存档持久化） */
  progress: () => number;
  alienProgress: () => number;
  wildProgress: () => number;
  londonProgress: () => number;
  xianProgress: () => number;
  jadeProgress: () => number;
  /** 通用解锁植物：阳光罐余额 / 扣阳光 / 已领取列表 / 领取回写 */
  sun: () => number;
  spendSun: (n: number) => boolean;
  unlocks: () => PlantKind[];
  onClaim: (k: PlantKind) => void;
  /** 上一局带上的植物阵容（存档持久化）：下一关选卡页默认照它带（2026-12-13 用户定），点「开始战斗」时回写 */
  lastPick: () => PlantKind[];
  onPick: (k: PlantKind[]) => void;
  /** 过了一关：回写进度（Game 里 saveNow，并在主界面提示同一句结算）。
   *  text = 结算那一行字（见 winLine）；firstClear = 这次通关能不能领通关奖励——这台电脑上是第一次通关，
   *  而且这个玩家以前没领过（见 rewardClaimed）。最后一关的通关奖励（岛币 + 无尽方块，翡翠之城另加茶叶）只发这一次，重打不再给 */
  onWin: (levelIdx: number, text: string, firstClear: boolean) => void;
  /** 账号级：这一关的通关奖励这个玩家领过没有。进度是每台电脑一份的（2026-12-13 用户定），但奖励每个玩家每关只发一次，
   *  换一台新电脑也不重置——不然多造几台电脑就能反复领 */
  rewardClaimed: (levelIdx: number) => boolean;
}

type Stage = 'levels' | 'pick' | 'play' | 'win' | 'lose';
type GameTab = PvzWorld; // 选关分栏 = 世界；六个世界的标签表 GAME_TABS 在 pvz/pool.ts
const PER_ROW = 5;      // 选关每行按钮数（竖屏 400 宽放 5 个）
const TAB_X = 6, TAB_STEP = 65, TAB_W = 61; // 栏目标签的起点/间距/宽度：六个挤一排（6 + 6×65 − 4 = 392，正好收在屏幕里）
const PICK_MAX = 10;    // 最多带 10 张卡上场
const TOAST_T = 2;      // 面板内提示停留秒数
const OPEN_NOTE_T = 5;  // 开面板那句提示（新电脑 / 继承了旧进度）停留秒数：比普通提示长，要让人读完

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
  private wonFirst = true; // 这次通关能不能领通关奖励（重打已通关的关不算；这个玩家在别的电脑上领过也不算）：最后一关的奖励只发这一次
  private picked: PlantKind[] = [];    // 选卡阶段挑好的植物
  private unlockList: PlantKind[] = []; // 这关能带的全部植物（全世界通用，见 pvz/pool.ts）
  private pickList: PickList;          // 选卡页能滑动的卡片列表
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
    this.pickList = new PickList(this.el, this.canvas, () => this.visible && this.stage === 'pick', () => this.draw());
    document.body.appendChild(this.el);
  }

  isOpen(): boolean { return this.visible; }

  /** 打开面板。note = 在面板里挂一句提示（比如「这是一台新电脑，进度从零开始」） */
  open(note?: string): void {
    this.visible = true;
    this.stage = 'levels';
    this.sim = null;
    this.sel = -1;
    this.boostSel = -1;
    this.toastT = 0;
    this.el.style.display = 'flex';
    this.draw();
    if (note) { this.say(note); this.toastT = OPEN_NOTE_T; }
  }

  close(): void {
    this.visible = false;
    this.sim = null;
    this.el.style.display = 'none';
  }

  /** 可玩的关卡：各世界按各自通关进度爬 */
  private gameTab: GameTab = 'main'; // 选关分栏：原版/外星来客/狂野世界/伦敦/西安/翡翠之城
  /** 第 i 关属于哪个世界 */
  private worldOf(i: number): GameTab {
    const lv = LEVELS[i];
    return lv.alien ? 'alien' : lv.wild ? 'wild' : lv.london ? 'london' : lv.xian ? 'xian' : lv.jade ? 'jade' : 'main';
  }
  /** 这关可玩吗：主线按主线进度；外星/狂野/伦敦/西安各自爬；
   *  翡翠之城要等其它五个世界全部通关才开（2026-12-13 用户定），开了以后再按它自己的进度爬 */
  private playable(i: number): boolean {
    const lv = LEVELS[i];
    if (lv.alien) return i - ALIEN_FROM <= this.d.alienProgress();
    if (lv.wild) return i - WILD_FROM <= this.d.wildProgress();
    if (lv.london) return i - LONDON_FROM <= this.d.londonProgress();
    if (lv.xian) return i - XIAN_FROM <= this.d.xianProgress();
    if (lv.jade) return !worldsLeft(this.prog()).length && i - JADE_FROM <= this.d.jadeProgress();
    return i <= this.d.progress();
  }

  /** 这个世界已经通关几关（存档里的数）。回写进度之前问它，才知道这一关是不是第一次通关 */
  private clearedCount(i: number): number { return this.prog()[this.worldOf(i)]; }

  private startLevel(i: number): void {
    this.lvlIdx = i;
    // 像 PVZ 一样先进选卡界面：能带的卡摆出来，最多挑 10 张
    // 2026-12-06 用户定：玩家在所有世界拥有的植物全世界通用——当前世界的卡排最前，别的世界的跟在后面
    this.unlockList = ownedCards(this.worldOf(i), this.prog(), this.d.unlocks());
    this.picked = this.defaultPick();
    this.pickList.open(this.unlockList.length);
    this.stage = 'pick';
  }

  /** 这一关默认带哪些卡：沿用上一局带的阵容（2026-12-13 用户定：除非玩家要改，否则不变）。这一关带不了的卡
   *  （比如换了世界）先去掉，空出来的位置用卡池里排在前面的补到原来的张数；一局都没打过，照旧带卡池前 10 张 */
  private defaultPick(): PlantKind[] {
    const prev = this.d.lastPick();
    const last = prev.filter((k) => this.unlockList.includes(k));
    if (!last.length) return this.unlockList.slice(0, PICK_MAX);
    const picked = last.slice(0, PICK_MAX);
    for (const k of this.unlockList) {
      if (picked.length >= Math.min(PICK_MAX, prev.length)) break; // 补到上一局的张数（不是「这一关还带得走的那几张」的张数）
      if (!picked.includes(k)) picked.push(k);
    }
    return picked;
  }

  /** remember=false：不把这次的阵容记成「上一局」（测试钩子直接开打时用，别把玩家自己的阵容冲掉） */
  private confirmPick(remember = true): void {
    if (!this.picked.length) { this.say('至少选 1 张卡'); return; }
    if (remember) this.d.onPick([...this.picked]); // 记下这一局的阵容，下一关默认照它带
    const i = this.lvlIdx;
    // 原版 19 关起第5列毒液地块；外星版第5关（下标30）起第5列紫色太空地板
    // 毒液/紫色地板列：原版19关起、外星第5关（下标35）起；狂野/伦敦/西安/翡翠之城都没有毒液列（狂野用橙色列）
    const lv2 = LEVELS[i];
    const tileCol = !lv2.wild && !lv2.london && !lv2.xian && !lv2.jade && i >= VENOM_FROM && (!lv2.alien || i >= ALIEN_FROM + 4) ? VENOM_COL : -1;
    this.sim = new PvzSim(LEVELS[i], this.d.progress(), tileCol, this.picked);
    // 狂野菇解锁关起第5列橙色——只在狂野关卡里算。以前只看下标：伦敦/西安（现在还有翡翠之城）的下标都在它后面，
    // 带过去的狂野菇/猛猖地刺/进化菇会被硬限制在第5列，可那儿根本没有橙色地板
    this.sim.wildOrange = !!lv2.wild && i >= WILD_ORANGE_FROM;
    this.stage = 'play';
    this.sel = -1;
    this.boostSel = -1;
  }

  /** 游戏内第几关（1 起）：各世界从各自第 1 关数 */
  private levelNo(i: number): number {
    const lv = LEVELS[i];
    return lv.alien ? i - ALIEN_FROM + 1 : lv.wild ? i - WILD_FROM + 1 : lv.london ? i - LONDON_FROM + 1 : lv.xian ? i - XIAN_FROM + 1 : lv.jade ? i - JADE_FROM + 1 : i + 1;
  }

  private onClick(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (PVZ_W / r.width);
    const my = (e.clientY - r.top) * (PVZ_H / r.height);
    if (this.stage === 'levels') {
      for (let g = 0; g < GAME_TABS.length; g++) { // 点栏目切换游戏（六个挤一排）
        const bx = TAB_X + g * TAB_STEP;
        if (mx >= bx && mx <= bx + TAB_W && my >= 58 && my <= 84) {
          this.gameTab = GAME_TABS[g].key; this.draw(); return;
        }
      }
      const list = LEVELS.map((lv, i) => i).filter((i) => GAME_TABS.find((t) => t.key === this.gameTab)!.match(LEVELS[i]));
      const jadeLocked = this.gameTab === 'jade' && worldsLeft(this.prog()).length > 0; // 翡翠之城还没开：点了要说一声为什么
      for (let j = 0; j < list.length; j++) {
        const i = list[j];
        const x = 35 + (j % PER_ROW) * 66, y = 104 + Math.floor(j / PER_ROW) * 56;
        if (mx >= x && mx <= x + 52 && my >= y && my <= y + 42) {
          if (this.playable(i)) this.startLevel(i);
          else if (jadeLocked) this.say('翡翠之城要等其它世界全部通关才开');
          this.draw(); return;
        }
      }
      // 通用植物领取按钮
      for (let k = 0; k < META_UNLOCKS.length; k++) {
        const b = this.claimCell(k);
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { this.tryClaim(k); this.draw(); return; }
      }
      return;
    }
    if (this.stage === 'pick') {
      if (this.pickList.takeDrag()) return; // 刚才是在拖列表，不算点击
      // 返回按钮
      if (mx >= 30 && mx <= 100 && my >= 20 && my <= 50) { this.stage = 'levels'; this.draw(); return; }
      // 开战按钮
      if (mx >= PVZ_W / 2 - 80 && mx <= PVZ_W / 2 + 80 && my >= 560 && my <= 598) { this.confirmPick(); return; }
      const chosen = PickList.chosenAt(mx, my, this.picked.length); // 点出战名单里的名字 = 取消带它（卡片可能滑到屏幕外了）
      if (chosen >= 0) { this.picked.splice(chosen, 1); this.draw(); return; }
      const i = this.pickList.cardAt(mx, my);
      if (i >= 0) {
        const k = this.unlockList[i], at = this.picked.indexOf(k);
        if (at >= 0) this.picked.splice(at, 1);
        else if (this.picked.length < PICK_MAX) this.picked.push(k);
        else this.say(`最多带 ${PICK_MAX} 张卡`);
        this.draw();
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
    if (this.stage === 'pick') this.pickList.update(dt); // 选卡页：松手后的惯性滑动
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
      // 先问「打这关之前通关了几关」再让 Game 回写进度。能不能领通关奖励分两头看：这台电脑上是不是第一次通关，
      // 和这个玩家以前领没领过——奖励每个玩家每关只发一次：重打不再给，换一台新电脑打也不重发（2026-12-13 用户定）
      this.wonFirst = this.levelNo(this.lvlIdx) > this.clearedCount(this.lvlIdx) && !this.d.rewardClaimed(this.lvlIdx);
      this.d.onWin(this.lvlIdx, winLine(this.lvlIdx, this.wonFirst), this.wonFirst);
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

  /** 六个世界的通关进度（给卡池和 META_UNLOCKS 条件用） */
  private prog(): PvzProgress {
    return { main: this.d.progress(), alien: this.d.alienProgress(), wild: this.d.wildProgress(), london: this.d.londonProgress(), xian: this.d.xianProgress(), jade: this.d.jadeProgress() };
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
      c.textAlign = 'center'; // 阳光罐那行是右对齐的：下面的栏目标签和关卡按钮要回到居中（原来没切回来，字都往左偏，第一个栏目还被屏幕左边切掉一点）
      const left = this.gameTab === 'jade' ? worldsLeft(this.prog()) : []; // 翡翠之城还差哪些世界没全通（空 = 已开）
      for (let g = 0; g < GAME_TABS.length; g++) { // 六个游戏分栏（挤一排）
        const bx = TAB_X + g * TAB_STEP, on = this.gameTab === GAME_TABS[g].key;
        c.fillStyle = on ? '#2a6a9a' : '#1a3a4a';
        c.fillRect(bx, 58, TAB_W, 26);
        c.strokeStyle = on ? '#ffd700' : '#345'; c.strokeRect(bx, 58, TAB_W, 26);
        const locked = GAME_TABS[g].key === 'jade' && left.length > 0; // 没开的翡翠之城：标签变灰 + 一把小锁
        c.fillStyle = locked ? '#777' : '#ffe97a'; c.font = '12px sans-serif';
        c.fillText(GAME_TABS[g].cn, bx + TAB_W / 2, 75);
        if (locked) { c.font = '8px sans-serif'; c.textAlign = 'right'; c.fillText('🔒', bx + TAB_W - 1, 67); c.textAlign = 'center'; }
      }
      const list = LEVELS.map((lv, i) => i).filter((i) => GAME_TABS.find((t) => t.key === this.gameTab)!.match(LEVELS[i]));
      for (let j = 0; j < list.length; j++) {
        const i = list[j];
        const x = 35 + (j % PER_ROW) * 66, y = 104 + Math.floor(j / PER_ROW) * 56;
        const ok = this.playable(i);
        const lv = LEVELS[i];
        c.fillStyle = ok ? (lv.boss ? '#8a2a2a' : lv.special ? '#8a6a2a' : this.gameTab === 'london' ? '#4a6a8a' : this.gameTab === 'xian' ? '#8a4a3a' : this.gameTab === 'jade' ? '#2a7a5a' : '#2a6a9a') : '#333';
        c.fillRect(x, y, 52, 42);
        c.fillStyle = ok ? '#fff' : '#777'; c.font = 'bold 14px sans-serif';
        c.fillText(lv.boss ? 'BOSS' : lv.special ? '★' : `${this.levelNo(i)}`, x + 26, y + 24);
        if (lv.unlock[0]) { c.font = '9px sans-serif'; c.fillText('🎁', x + 26, y + 37); }
        // 每个世界的最后一关通关后打个勾（2026-12-13 用户定）：这个世界全通了，最后一关的通关奖励已经领过
        if (isLastLevel(i) && this.levelNo(i) <= this.clearedCount(i)) {
          c.fillStyle = '#3aff6a'; c.font = 'bold 14px sans-serif'; c.textAlign = 'right';
          c.fillText('✓', x + 50, y + 15);
          c.textAlign = 'center';
        }
      }
      if (this.gameTab === 'jade') { // 翡翠之城：没开就在按钮下面写清楚还差哪几个世界；开了就写打通给什么
        c.textAlign = 'center';
        if (left.length) {
          c.fillStyle = '#ffe97a'; c.font = '12px sans-serif';
          c.fillText('🔒 要等其它世界全部通关才开', PVZ_W / 2, 172);
          const parts = left.map((w) => `${w.cn} ${w.done}/${w.total}`);
          c.fillStyle = '#8ab'; c.font = '10px sans-serif';
          c.fillText(`还没全通：${parts.slice(0, 3).join(' · ')}`, PVZ_W / 2, 190);
          if (parts.length > 3) c.fillText(parts.slice(3).join(' · '), PVZ_W / 2, 204);
        } else {
          c.fillStyle = '#8ab'; c.font = '11px sans-serif';
          c.fillText(`首次通关：${JADE_BOSS_COINS} 岛币 + 无尽方块 + 茶叶×${JADE_BOSS_TEA}`, PVZ_W / 2, 172);
        }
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
      // 底下三行说明：整体离领取按钮下沿(536)远一点——原来第一行(540)正好压在按钮里的「领取」两个字上。
      // 画布只有 400 宽，每行都得留出余量（2026-12-13 加了 ✓ 的说明后把「点按钮开打」挪到第二行）
      c.font = '12px sans-serif'; c.fillStyle = '#8ab';
      c.fillText('灰=没解锁 · ★=特殊关 · ✓=已全通 · ESC/再按 M 退出', PVZ_W / 2, 552);
      c.fillText('点按钮开打 · 点天上掉下来的阳光收钱，点卡片再点格子种植物', PVZ_W / 2, 578);
      c.fillText('每波僵尸来前会抽到助力卡：点卡再点草坪任意一格使用', PVZ_W / 2, 604);
      return;
    }
    if (this.stage === 'pick') {
      c.fillStyle = '#101c2a'; c.fillRect(0, 0, PVZ_W, PVZ_H);
      c.fillStyle = '#ffe97a'; c.font = 'bold 24px sans-serif'; c.textAlign = 'center';
      c.fillText(`第 ${this.levelNo(this.lvlIdx)} 关 · 选植物`, PVZ_W / 2, 50);
      c.font = '13px sans-serif'; c.fillStyle = '#cfeaff';
      c.fillText(`${GAME_TABS.find((t) => t.key === this.worldOf(this.lvlIdx))!.cn} · 点亮卡片 = 带上场，最多 ${PICK_MAX} 张（已选 ${this.picked.length}/${PICK_MAX}）`, PVZ_W / 2, 76);
      c.fillStyle = '#2a6a9a'; c.fillRect(30, 20, 70, 30);
      c.fillStyle = '#fff'; c.font = '13px sans-serif'; c.fillText('←返回', 65, 40);
      // 能滑动的卡片列表 + 出战名单：排版和滚动都在 PvzPick
      this.pickList.draw(c, this.unlockList, this.picked, PICK_MAX);
      const canGo = this.picked.length > 0;
      c.fillStyle = canGo ? '#4a9a3a' : '#444';
      c.fillRect(PVZ_W / 2 - 80, 560, 160, 38);
      c.fillStyle = '#fff'; c.font = 'bold 17px sans-serif'; c.textAlign = 'center';
      c.fillText('开始战斗', PVZ_W / 2, 584);
      c.fillStyle = '#8ab'; c.font = '11px sans-serif';
      c.fillText('所有世界拥有的植物这里都能带 · 滚轮 / 上下拖动看更多', PVZ_W / 2, 618);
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
        c.fillText(winLine(this.lvlIdx, this.wonFirst), PVZ_W / 2, 220);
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
      stage: this.stage, lvl: this.lvlIdx, sun: s?.sun ?? 0, gems: s?.gems ?? 0, wave: s?.wave ?? 0,
      plants: s?.plants.length ?? 0, zombies: s?.zombies.filter((z) => !z.dead).length ?? 0,
      kills: s?.kills ?? 0, result: s?.result ?? null, sel: this.sel,
      pendingCards: s?.pendingCards ?? [], balls: s?.balls.length ?? 0,
      progress: this.d.progress(),
      jadeLocked: worldsLeft(this.prog()).length > 0, // 翡翠之城开了没（其它五个世界全部通关才开）
      // 选卡页：这关能带的全部植物 / 已经带上的（按顺序）/ 列表卷了多少像素 / 上一局带的阵容（默认照它带）
      pool: this.unlockList, picked: [...this.picked], scroll: this.pickList.scroll, lastPick: this.d.lastPick(),
    };
  }
  /** 测试钩子：直接开打第 i 关（picked 可指定带哪些卡，不带 = 默认前 10 张）/ 种植物 / 收阳光 / 送阳光 / 塞助力卡 */
  debugStart(i: number, picked?: string[]): void {
    this.startLevel(i);
    if (picked) this.picked = picked.filter((k) => this.unlockList.includes(k as PlantKind)) as PlantKind[];
    this.confirmPick(false); // 测试钩子开打：不把这次的阵容记成「上一局」
  }
  debugPlant(kind: string, row: number, col: number): string | null { return this.sim?.plant(kind as never, row, col) ?? 'no sim'; }
  debugSun(n: number): void { if (this.sim) this.sim.sun += n; }
  debugGems(n: number): void { if (this.sim) this.sim.gems += n; } // 翡翠之城：送/扣翡翠之石
  debugSkip(s: number): void { if (this.sim) { this.sim.update(s); } }
  debugCard(kind: string): void { this.sim?.pendingCards.push(kind as never); }
  debugUseCard(i: number): void { this.sim?.useCard(i); }
}

/** 本关通关解锁的植物名（没有返回 null） */
function unlockName(lvlIdx: number): string | null {
  const ks = LEVELS[lvlIdx]?.unlock;
  return ks && ks.length ? ks.map((k) => PLANTS[k].cn).join('、') : null;
}

/** 通关结算那一行字：结算画面和主界面提示写的是同一句。解锁了新植物就报植物名，否则见 clearLine。
 *  first = 这次是不是第一次通关（重打已经通关过的关不算） */
function winLine(lvlIdx: number, first: boolean): string {
  const name = unlockName(lvlIdx);
  return name ? `解锁新植物：${name}` : clearLine(lvlIdx, first);
}

/** 这一关是不是它所在世界的最后一关（下一关不属于同一个世界，或者没有下一关） */
function isLastLevel(lvlIdx: number): boolean {
  const tab = GAME_TABS.find((t) => t.match(LEVELS[lvlIdx]))!;
  const next = LEVELS[lvlIdx + 1];
  return !next || !tab.match(next);
}

/** 没解锁新植物的关，结算写什么。有 BOSS 的关：第一次通关发 BOSS 奖励（岛币按世界，和 Game 里实际发的是同一个数），
 *  重打不再发（2026-12-13 用户定：领取奖励以后，再通这一关也不能再得到奖励）；没有 BOSS 的世界（伦敦、西安）
 *  打到最后一关报「X 全部通关」；其余的关只说这一关没有新植物。
 *  原来除了 BOSS 关一律写「冒险模式全部通关！」——外星/狂野第 1 关、伦敦最后一关、西安 8 关通关都这么写（2026-12-13 用户报障） */
function clearLine(lvlIdx: number, first: boolean): string {
  const lv = LEVELS[lvlIdx];
  if (lv.boss) return first ? `获得 ${bossCoins(lv)} 岛币 + 无尽方块${lv.jade ? ` + 茶叶×${JADE_BOSS_TEA}` : ''}！` : '通关奖励只能领一次，这一关已经领过了';
  return isLastLevel(lvlIdx) ? `${GAME_TABS.find((t) => t.match(lv))!.cn}全部通关！` : '这一关没有新植物';
}
