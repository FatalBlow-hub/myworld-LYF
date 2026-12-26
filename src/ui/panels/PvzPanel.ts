/** 植物大战僵尸·面板 — 选关/卡片点选/格子种植/助力卡/输赢结算（PanelStack 登记成员）
 *
 *  打开方式：电脑开机后的游戏菜单点「植物大战僵尸」。
 *  助力卡：每波来前 1 秒抽一张，显示在屏幕底右——点卡再点草坪任意一格激活，一次性。
 *  选卡页（2026-12-06 用户定）：玩家在所有世界拥有的植物全世界通用，列表能上下滑动——
 *  卡池怎么排在 pvz/pool.ts，滚动和排版在 PvzPick.ts。 */

import { PvzSim } from './pvz/engine';
import { LEVELS, VENOM_FROM, VENOM_COL, LONDON_FROM, XIAN_FROM, JADE_FROM, ALIEN_FROM, WILD_FROM, WILD_ORANGE_FROM, META_UNLOCKS, PvzProgress, PlantKind } from './pvz/data';
import { ownedCards, GAME_TABS, worldsLeft, PvzWorld } from './pvz/pool';
import { PickList } from './PvzPick';
import { atlas, squad, outcome, stageCell, claimCell, TAB_X, TAB_STEP, TAB_W } from './pvz/art/book';
import { paper, density, plate, text } from './pvz/art/ink';
import { forget } from './pvz/art/scenery';
import { drawPvz, cellAt, cardAt, boostAt, sunAt, beanAt, shovelAt, PVZ_W, PVZ_H } from './pvz/draw';
import { winLine } from './pvz/result'; // 结算/通关那几句文字（2026-12-20 挪到单独文件）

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
  private shovelMode = false; // 点了铲子按钮，下一株点的植物铲掉（不退阳光，2026-12-20 用户定）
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
    this.el.className = 'tnt-overlay garden-game';
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-label', '游戏内电脑，花园守卫战');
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
    this.boostSel = -1; this.shovelMode = false;
    this.toastT = 0;
    paper(this.ctx, density(window.devicePixelRatio));
    this.el.style.display = 'flex';
    this.draw();
    if (note) { this.say(note); this.toastT = OPEN_NOTE_T; }
  }

  close(): void {
    this.visible = false;
    this.sim = null;
    this.el.style.display = 'none';
    forget(this.canvas);
    this.canvas.width = this.canvas.height = 1;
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
    this.boostSel = -1; this.shovelMode = false;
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
        const { x, y, w, h } = stageCell(j);
        if (mx >= x && mx <= x + w && my >= y && my <= y + h) {
          if (this.playable(i)) this.startLevel(i);
          else if (jadeLocked) this.say('翡翠之城要等其它世界全部通关才开');
          this.draw(); return;
        }
      }
      // 通用植物领取按钮
      for (let k = 0; k < META_UNLOCKS.length; k++) {
        const b = claimCell(k);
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
    // 铲子（2026-12-20 用户定）：点按钮拿起来，再点一株植物铲掉，不退阳光。拿着铲子时卡片 / 助力卡 / 能量豆都不选，反过来也一样
    if (shovelAt(mx, my)) {
      this.shovelMode = !this.shovelMode; this.sel = -1; this.boostSel = -1; this.beanMode = false;
      this.say(this.shovelMode ? '拿着铲子：点一株植物铲掉，不退阳光' : '收回铲子');
      return;
    }
    if (beanAt(mx, my)) { this.beanMode = !this.beanMode; this.sel = -1; this.boostSel = -1; this.shovelMode = false; this.say(this.beanMode ? '点一株植物放大招' : '取消放大招'); return; }
    const sun = sunAt(sim, mx, my);
    if (sun) { sim.collectSun(sun); return; }
    const bi = boostAt(sim, mx, my);
    if (bi >= 0) { this.boostSel = this.boostSel === bi ? -1 : bi; this.sel = -1; this.shovelMode = false; return; }
    const ci = cardAt(sim, mx, my);
    if (ci >= 0) { this.sel = this.sel === ci ? -1 : ci; this.boostSel = -1; this.shovelMode = false; return; }
    const cell = cellAt(mx, my);
    if (cell && this.shovelMode) {
      const err = sim.dig(cell.row, cell.col);
      if (err) this.say(err); else this.shovelMode = false; // 铲到了就收回铲子；点到空格子不收回，接着铲
      return;
    }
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
    this.shovelMode = false;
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
    plate(c, PVZ_W / 2 - w / 2, ty, w, 28, '#204c47', '#142f38', 10, '#ffdb73');
    text(c, this.toastText, PVZ_W / 2, ty + 14, 13, '#ffed9b', w - 16);
    c.restore();
  }

  private paint(): void {
    const c = this.ctx;
    if (this.stage === 'levels') {
      atlas(c, this.gameTab, this.prog(), this.d.sun(), this.d.unlocks(), i => this.playable(i));
      return;
    }
    if (this.stage === 'pick') {
      squad(c, this.worldOf(this.lvlIdx), this.levelNo(this.lvlIdx), this.picked.length, PICK_MAX);
      this.pickList.draw(c, this.unlockList, this.picked, PICK_MAX);
      return;
    }
    if (!this.sim) return;
    drawPvz(c, this.sim, this.sel, this.boostSel, this.levelNo(this.lvlIdx), this.beanMode, this.shovelMode);
    if (this.stage === 'win' || this.stage === 'lose') {
      const won = this.stage === 'win';
      outcome(c, won, won ? '第 ' + this.levelNo(this.lvlIdx) + ' 关通过！' : '僵尸进屋了！',
        won ? winLine(this.lvlIdx, this.wonFirst) : '调整阵容，再试一次吧');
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
  debugDig(row: number, col: number): string | null { return this.sim?.dig(row, col) ?? 'no sim'; } // 铲子：铲掉这一格的植物（不退阳光）
  debugSun(n: number): void { if (this.sim) this.sim.sun += n; }
  debugGems(n: number): void { if (this.sim) this.sim.gems += n; } // 翡翠之城：送/扣翡翠之石
  debugSkip(s: number): void { if (this.sim) { this.sim.update(s); } }
  debugCard(kind: string): void { this.sim?.pendingCards.push(kind as never); }
  debugUseCard(i: number): void { this.sim?.useCard(i); }
}
