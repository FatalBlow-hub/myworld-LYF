/** 存档控制器 — 整档/随身轻量存档、读档恢复、自动存档计时与 everCreative 台账（2026-10-29 二期从 Game.ts 抽出） */

import { SAVE } from '../../config';
import { World } from '../../world/World';
import { Mobs } from '../../entities/mobs/Mobs';
import { ItemDrop } from '../../entities/objects/ItemDrop';
import { FireSystem } from '../../entities/objects/Fire';
import { RecipeBook } from '../../ui/panels/RecipeBook';
import { Vehicles } from '../scenes/Vehicles';
import { Challenge } from '../scenes/Challenge';
import { NetClient } from '../../net/Client';
import { Health } from '../../player/stats/Health';
import { Hunger } from '../../player/stats/Hunger';
import { Inventory } from '../../player/Inventory';
import { PlayerBody } from '../../player/motion/Physics';
import { Appearance } from '../Appearance';
import { SaveData, applySave, buildSave, readSave, writeSave } from '../Save';
import { PcSaves } from './PcSaves';
import type { ViewMode } from '../Save';
import type { IslandType } from '../../config';
import type { PcOpenKind, PcWorld } from './PcSaves';
import type { DayCycle } from '../loops/DayCycle';
import type { SceneMode } from '../Game';
import type { ShopQuota } from '../../world/economy/shopLimits';
import type { BlackMarketState } from '../../world/economy/blackMarket';

type Pos = { x: number; y: number; z: number };

interface SaveCtx {
  started: () => boolean;
  scene: () => SceneMode;
  body: () => PlayerBody | null;
  inventory: () => Inventory | null;
  health: () => Health | null;
  hunger: () => Hunger | null;
  appearance: () => Appearance;
  book: () => RecipeBook;
  mobs: () => Mobs;
  vehicles: () => Vehicles;
  challenge: () => Challenge;
  world: () => World;
  fires: () => FireSystem;
  scene3d: () => import('three').Scene;
  drops: () => ItemDrop[];
  day: () => DayCycle;
  paused: () => boolean;
  /** 第一/第三视角：跟着存档走（2026-12-19 用户定：第一视角也要有存档） */
  view: () => ViewMode;
  field?: () => SaveData['field'];
  /** 账号槽位由菜单指定。快捷栏选中的格子才写进 SaveData.slot。 */
  saveSlot: () => number;
  hotbarSlot: () => number;
  islandType: () => IslandType;
  spawn: () => Pos;
  setSpawn: (p: Pos) => void;
  setIslandType: (t: IslandType) => void;
  /** 岛币与商店记账（真实账本在经济系统，Game 以 getter/setter 委托） */
  coins: () => number;
  setCoins: (v: number) => void;
  quota: () => ShopQuota | undefined;
  setQuota: (v: ShopQuota | undefined) => void;
  market: () => BlackMarketState | undefined;
  setMarket: (v: BlackMarketState | undefined) => void;
  net: () => NetClient | null;
}

export class SaveController {
  cardSaleId = 0;
  private islandSaveValue: SaveData | null = null;
  private saveTimer = SAVE.EVERY;
  private everCreativeValue = false;
  /** 植物大战僵尸的进度：每台电脑一份（2026-12-13 用户定：一台电脑一份存档，新造的电脑打开是全新的）。
   *  下面 pvz* 的读写都落在「当前开着的那台电脑」上；没开电脑时落在账号级的旧进度上 */
  private pc = new PcSaves();

  constructor(private ctx: SaveCtx) {}

  get islandSave(): SaveData | null { return this.islandSaveValue; }
  set islandSave(v: SaveData | null) { this.islandSaveValue = v; }
  get everCreative(): boolean { return this.everCreativeValue; }
  set everCreative(v: boolean) { this.everCreativeValue = v; }
  get pvzLevel(): number { return this.pc.num('level'); }
  set pvzLevel(v: number) { this.pc.setNum('level', v); }
  get pvzAlien(): number { return this.pc.num('alien'); }
  set pvzAlien(v: number) { this.pc.setNum('alien', v); }
  get pvzWild(): number { return this.pc.num('wild'); }
  set pvzWild(v: number) { this.pc.setNum('wild', v); }
  get pvzLondon(): number { return this.pc.num('london'); }
  set pvzLondon(v: number) { this.pc.setNum('london', v); }
  get pvzXian(): number { return this.pc.num('xian'); }
  set pvzXian(v: number) { this.pc.setNum('xian', v); }
  get pvzJade(): number { return this.pc.num('jade'); }
  set pvzJade(v: number) { this.pc.setNum('jade', v); }
  get pvzSun(): number { return this.pc.num('sun'); }
  set pvzSun(v: number) { this.pc.setNum('sun', v); }
  get pvzUnlocks(): string[] { return this.pc.list('unlocks'); }
  set pvzUnlocks(v: string[]) { this.pc.setList('unlocks', v); }
  get pvzPick(): string[] { return this.pc.list('pick'); }
  set pvzPick(v: string[]) { this.pc.setList('pick', v); }

  /** 开电脑玩植物大战僵尸：切到这台电脑的进度。返回这次是接着上回的（kept）、全新的（fresh）、还是认领了旧进度（legacy） */
  useComputer(serial: number): PcOpenKind { return this.pc.open(serial); }
  /** 给一台没开过机的电脑发编号 */
  newComputer(): number { return this.pc.next(); }
  /** 通关：这台电脑的进度只增不减。返回这个玩家是不是第一次打通到这一关——通关奖励每个玩家每关只发一次，换电脑也不重置 */
  pvzWin(world: PcWorld, done: number): boolean { return this.pc.win(world, done); }
  /** 账号级：这一关的通关奖励这个玩家领过没有 */
  pvzRewardClaimed(world: PcWorld, done: number): boolean { return this.pc.cleared(world, done); }
  /** 测试钩子：当前开着哪台电脑、每台电脑各存了什么 */
  computers() { return this.pc.debug(); }

  /** 每帧自动存档计时（SAVE.EVERY 秒一次；1 键手动存走 Game.saveNow 同一条路） */
  autosave(dt: number): void {
    this.saveTimer -= dt;
    if (this.saveTimer <= 0) { this.saveTimer = SAVE.EVERY; this.saveNow(); }
  }

  /** 把当前本岛状态打包存进浏览器（在大厅/副本岛时不覆盖本岛地形，只把随身收获并回存档） */
  saveNow(): void {
    if (!this.ctx.started() || !this.ctx.body() || !this.ctx.inventory() || !this.ctx.health() || !this.ctx.hunger()) return;
    const scene = this.ctx.scene();
    if (scene === 'arena' || scene === 'cs') return; // 比赛里背包是空的，存档会把真档冲掉：这场不算，直接跳过
    if (scene !== 'island') { this.saveCarryOnly(); return; }
    const inv = this.ctx.inventory()!;
    if (inv.mode === 'creative') this.everCreativeValue = true;
    this.ctx.net()?.setEverCreative(this.everCreativeValue);
    // 最外层的通关数 = 这个玩家历史最高（只管通关奖励领过没有）；每台电脑自己的进度在 pcs 里
    const pc = this.pc.snapshot();
    const data = buildSave({
      mode: inv.mode, everCreative: this.everCreativeValue, islandType: this.ctx.islandType(),
      character: this.ctx.appearance().character, skins: this.ctx.appearance().owned, spawn: this.ctx.spawn(), body: this.ctx.body()!,
      coins: this.ctx.coins(),
      health: this.ctx.health()!, hunger: this.ctx.hunger()!, slot: this.ctx.hotbarSlot(), inv,
      world: this.ctx.world(), fires: this.ctx.fires(), animals: this.ctx.mobs().animals, zombies: this.ctx.mobs().zombies, drops: this.ctx.drops(),
      tanks: this.ctx.vehicles().tanks, challenge: this.ctx.challenge(), learned: this.ctx.book().learnedIds(),
      creepers: this.ctx.mobs().creepers,
      golden: { learned: this.ctx.book().goldenLearnedIds(), tasks: this.ctx.book().goldenTaskIds(), waterUses: this.ctx.book().goldenWaterUseCount() },
      paused: this.ctx.paused(), dayTime: this.ctx.day().time, date: this.ctx.day().date, view: this.ctx.view(),
      shopQuota: this.ctx.quota(),
      blackMarket: this.ctx.market(),
      pvzLevel: pc.best.level, pvzAlien: pc.best.alien, pvzWild: pc.best.wild,
      pvzLondon: pc.best.london, pvzXian: pc.best.xian, pvzJade: pc.best.jade,
      pvzSun: pc.sun, pvzUnlocks: pc.unlocks, pvzPick: pc.pick, pcs: pc.pcs,
    });
    if (this.cardSaleId) data.cardSaleId = this.cardSaleId;
    if (this.ctx.field) data.field = this.ctx.field();
    this.islandSaveValue = JSON.parse(JSON.stringify(data)) as SaveData;
    writeSave(this.ctx.saveSlot(), data);
  }

  /** 在大厅/外岛时的轻量存档：不动本岛的地形和房子，只把随身背包、岛币、血条饿条并回本岛存档——
   *  不然在外岛摘的桃子、挣的岛币，一刷新页面或退出登录就全没了 */
  private saveCarryOnly(): void {
    const save = readSave(this.ctx.saveSlot()) ?? this.islandSaveValue;
    if (!save) return;
    const inv = this.ctx.inventory()!;
    const clone = (s: typeof inv.hotbar) => s.map((x) => (x ? { ...x } : null));
    save.inv = {
      hotbar: clone(inv.hotbar), storage: clone(inv.storage), armor: clone(inv.armor),
      waistbag: clone(inv.waistbag), craftIn: clone(inv.craftIn), craftBig: clone(inv.craftBig),
      held: inv.held ? { ...inv.held } : null,
    };
    save.coins = this.ctx.coins();
    save.cardSaleId = this.cardSaleId;
    save.hp = this.ctx.health()!.hp; save.oxygen = this.ctx.health()!.oxygen;
    save.hunger = this.ctx.hunger()!.value; save.hungerOn = this.ctx.hunger()!.enabled;
    save.slot = this.ctx.hotbarSlot(); save.mode = inv.mode;
    save.everCreative = this.everCreativeValue || inv.mode === 'creative';
    save.character = this.ctx.appearance().character; save.skins = [...this.ctx.appearance().owned];
    if (this.ctx.field) save.field = this.ctx.field();
    save.view = this.ctx.view(); // 在大厅/外岛切的视角也记下来
    // 商店记账也跟着随身走：不然在大厅买的限量货/黑色售卖机买的货，一换场景记录就丢了（能重复买）
    save.shopQuota = this.ctx.quota();
    save.blackMarket = this.ctx.market();
    this.islandSaveValue = JSON.parse(JSON.stringify(save)) as SaveData;
    writeSave(this.ctx.saveSlot(), save);
  }

  /** 读档：把整份 SaveData 灌回各模块，返回供 begin 续接的 paused/dayTime/date 等 */
  restoreSaveState(save: SaveData) {
    const r = applySave(save, {
      inv: this.ctx.inventory()!, health: this.ctx.health()!, hunger: this.ctx.hunger()!, world: this.ctx.world(),
      fires: this.ctx.fires(), scene: this.ctx.scene3d(),
      animals: this.ctx.mobs().animals, zombies: this.ctx.mobs().zombies, drops: this.ctx.drops(),
      tanks: this.ctx.vehicles().tanks, challenge: this.ctx.challenge(),
      creepers: this.ctx.mobs().creepers,
    });
    this.ctx.setSpawn(r.spawn); this.ctx.setIslandType(r.islandType);
    this.ctx.setCoins(r.coins);
    this.cardSaleId = save.cardSaleId ?? 0;
    this.ctx.setQuota(r.shopQuota);
    this.ctx.setMarket(r.blackMarket);
    this.everCreativeValue = this.everCreativeValue || r.everCreative || this.ctx.inventory()!.mode === 'creative';
    this.pc.load(save); // 植物大战僵尸：每台电脑的进度和账号级的旧进度认回来，回到「没开电脑」的状态
    this.ctx.book().importLearned(r.learned);
    this.ctx.book().importGoldenState(r.golden?.learned, r.golden?.tasks, r.golden?.waterUses);
    return r;
  }

  /** 读档后把人放回存档坐标（速度清零、落地参考点复位） */
  restoreBodyFromSave(save: SaveData): void {
    const body = this.ctx.body()!, b = save.body;
    body.x = b.x; body.y = b.y; body.z = b.z; body.yaw = b.yaw; body.pitch = b.pitch;
    body.vx = body.vy = body.vz = 0; body.fellFrom = b.y;
    body.speedBoostT = b.boostT ?? 0; body.speedBoostMult = b.boostMult ?? 1;
    body.flying = this.ctx.inventory()!.infinite;
  }
}
