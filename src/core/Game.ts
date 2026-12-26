import { FieldGuide } from '../ui/hud/FieldGuide';
import { CombatHud } from '../ui/hud/CombatHud';
import { updateFallen } from '../render/art/VoxelParts';
import { bindDropArt } from '../render/art/DropArt';
/** 游戏主循环 — 把所有模块装配起来，每帧按固定顺序驱动它们 */

import * as THREE from 'three';
import { ARENA, CHUNK, CREEPER, CS, DAY, ISLAND_TYPES, IslandType, MOUSE, PLAYER, PVP, SURVIVAL, VOID_Y, VisitPerm, WIND, WOLF, WORLD_SEED } from '../config';
import { World } from '../world/World';
import { VOID_ARENA_SPAWN } from '../world/maps/ArenaMaps';
import { Arena } from './scenes/Arena';
import { ArenaPanel } from '../ui/panels/ArenaPanel';
import { Knife } from '../entities/projectiles/Knife';
import { Fireworks } from '../render/fx/Fireworks';
import { CsOnline } from './scenes/CsOnline';
import { CsRoomAction, CsRoomPanel } from '../ui/panels/CsRoomPanel';
import { heightAt, randomGrassSpawn, setTerrainConfig } from '../world/terrain/TerrainGen';
import { PLANT_TO_MUSHROOM } from '../world/terrain/mushrooms';
import { createAtlas, Atlas } from '../render/textures/Textures';
import { ChunkMeshCache } from '../render/mesh/ChunkMeshCache';
import { Renderer } from '../render/Renderer';
import { Controller } from '../player/motion/Controller';
import { PlayerBody, createBody, stepPhysics } from '../player/motion/Physics';
import { MouseLook } from '../player/motion/MouseLook';
import { SkateSystem, wearingSkates } from '../player/motion/Skates';
import { cameraFallRoll, cameraYawSway } from '../player/motion/CameraEffects';
import { WorldCycles } from '../world/terrain/WorldCycles';
import { GameMode, Health } from '../player/stats/Health';
import { Hunger } from '../player/stats/Hunger';
import { Inventory } from '../player/Inventory';
import { pick, pickWater } from '../interact/BlockPicker';
import { runMenuFlow } from './actions/Menus';
import { accountWallet } from './walletSync';
import type { CardWallet } from '../../shared/rewardCards.mjs';
import { SceneRouter } from './systems/SceneRouter';
import { SaveController } from './systems/SaveController';
import { CsLocalSystem } from './systems/CsLocal';
import { GiftsSystem } from './systems/Gifts';
import { TrapSystem } from './systems/Traps';
import { ArmorSystem } from './systems/Armor';
import { SeasonWeatherSystem } from './systems/SeasonWeather';
import { EconomySystem } from './systems/Economy';
import { TravelerSystem } from './systems/TravelerSys';
import { WanderTraderSystem } from './systems/WanderTrader';
import { BlindBoxes } from './systems/BlindBox';
import { Fishing } from './systems/Fishing';
import { TouchControls } from '../ui/touch/TouchControls';
import { isMobile } from '../ui/touch/Platform';
import { Hud } from '../ui/hud/Hud';
import { logout } from '../ui/account/Auth';
import { getSettings, onSettingsChange } from '../ui/account/Settings';
import { bindingLabel, getKeymap, keyLabel } from '../ui/account/Keymap';
import { Tutorial, TutorialStep } from '../ui/panels/Tutorial';
import { Panel } from '../ui/panels/Panel';
import { Mobs } from '../entities/mobs/Mobs';
import { ItemDrop } from '../entities/objects/ItemDrop';
import { CHARACTER_NAMES, CharacterModel, VisitAvatar, createCharacter, pickCharacter } from '../entities/creatures/Character';
import { ContainerPanel } from '../ui/panels/Container';
import { DyePanel } from '../ui/panels/DyePanel';
import { RecipeBook } from '../ui/panels/RecipeBook';
import { PanelStack } from '../ui/panels/PanelStack';
import { HallMenu } from '../ui/panels/HallMenu';
import { VisitMenu } from '../ui/panels/VisitMenu';
import { GivePanel } from '../ui/panels/GivePanel';
import { ChatPanel } from '../ui/panels/ChatPanel';
import { BoardPanel } from '../ui/panels/BoardPanel';
import { SettingsPanel } from '../ui/panels/SettingsPanel';
import { ShopQuota } from '../world/economy/shopLimits';
import { BlackMarketState } from '../world/economy/blackMarket';
import { Appearance } from './Appearance';
import { SaveData, randomIslandType, readSave, writeSave } from './Save';
import type { ViewMode } from './Save';
import { dateLabel, seasonOf } from './loops/Calendar';
import { DayCycle } from './loops/DayCycle';
import { VisitSync } from './scenes/VisitSync';
import { PlayerActions } from './actions/PlayerActions';
import { Pickup } from './actions/Pickup';
import { Survival } from './actions/Survival';
import { MobCombat } from './actions/MobCombat';
import { Vehicles } from './scenes/Vehicles';
import { Challenge } from './scenes/Challenge';
import { Potions } from '../entities/projectiles/Potions';
import { Balls } from '../entities/projectiles/Balls';
import { BAG_GLASS, SNOW_BALL, isSolid, WAISTBAG_SLOT, WOLF_CLAW } from '../world/blocks/Block';
import { DIY_GOLD_PICKAXE } from '../world/recipes/GoldenItems';
import { spawnDrop } from '../entities/objects/drops';
import { ZOMBIE_NAMES } from '../entities/mobs/Zombie';
import { inMobAttackRange, meleeRayBlocked } from '../entities/mobs/attackRange';
import { FireSystem } from '../entities/objects/Fire';
import { hurtPlayer } from '../player/stats/damage';
import { NetClient } from '../net/Client';
import { TntGame } from '../ui/panels/TntGame';
import { PvzPanel } from '../ui/panels/PvzPanel';
import {
  LEVELS as PVZ_LEVELS, PlantKind as PvzPlantKind,
  ALIEN_FROM as PVZ_ALIEN_FROM, WILD_FROM as PVZ_WILD_FROM, LONDON_FROM as PVZ_LONDON_FROM, XIAN_FROM as PVZ_XIAN_FROM, JADE_FROM as PVZ_JADE_FROM,
  bossCoins as pvzBossCoins,
} from '../ui/panels/pvz/data';
import { JADE_BOSS_TEA } from '../ui/panels/pvz/jade-data';
import { ENDLESS_BLOCK } from '../world/blocks/tech';
import { TEA_LEAF } from '../world/blocks/tea';
import { probeAuth } from '../ui/account/Auth';
import type { PcWorld } from './systems/PcSaves';

/** 植物大战僵尸第 i 关打完算哪个世界的第几关：通关回调和「奖励领过没有」共用，关卡表一挪也对得上 */
function levelProgress(i: number): { world: PcWorld; done: number } {
  const lv = PVZ_LEVELS[i];
  const world: PcWorld = lv.alien ? 'alien' : lv.wild ? 'wild' : lv.london ? 'london' : lv.xian ? 'xian' : lv.jade ? 'jade' : 'level';
  const base = lv.alien ? PVZ_ALIEN_FROM : lv.wild ? PVZ_WILD_FROM : lv.london ? PVZ_LONDON_FROM : lv.xian ? PVZ_XIAN_FROM : lv.jade ? PVZ_JADE_FROM : 0;
  return { world, done: i - base + 1 };
}

export type SceneMode = 'island' | 'hall' | 'visit' | 'void' | 'arena' | 'cs'; // cs=红焰大赛的 CS 沙漠场地


export class Game {
  private renderer: Renderer;
  private controller = new Controller();
  private world = new World();
  private atlas: Atlas = createAtlas();
  private guide = new FieldGuide(this.atlas, () => this.saveNow(), () => this.started && !this.paused && !this.panels.busy);
  private meters = new CombatHud(this.atlas);
  private chunkMeshes: ChunkMeshCache;
  private highlight: THREE.LineSegments;
  private body: PlayerBody | null = null;
  private health: Health | null = null;
  private hunger: Hunger | null = null;
  private inventory: Inventory | null = null;
  private hud: Hud | null = null;
  private panel: Panel | null = null;
  private spawn = { x: 8.5, y: 40, z: 8.5 };
  private slot = 0; private paused = false; private started = false; private lastTime = 0;
  private islandType: IslandType = 'apple';
  /** 场景路由 + 存档控制器（二期抽出）：场景流转与存档账本的读写都委托过去 */
  private router!: SceneRouter;
  private saves!: SaveController;
  /** 自己的 3D 形象（史蒂夫/艾力克斯）：背包里的小人和好友见到的都是它 */
  private appearance = new Appearance();
  /** 访岛时站在岛主重生点旁的岛主小人 */
  private visitAvatar = new VisitAvatar();
  /** 第三视角下看到的自己（玩家自己的 3D 小人）；第一视角时藏起来 */
  private selfModel: CharacterModel | null = null;
  /** 视角：默认第三人称（看得到自己整个人），点「三」/按 N 切到第一人称。
   *  跟着存档走（2026-12-19 用户定）：存档里是第一视角，重进就还是第一视角 */
  private viewMode: ViewMode = 'third';
  /** 第三视角相机锁定的朝向（开局正面方向）：相机角度固定不随玩家转身转，玩家转身只转模型 */
  private viewYaw: number | null = null;
  /** 真·双人同屏：位置/方块互播、对面小人的渲染与收尾（会话断了自动退回快照模式） */
  private visitSync: VisitSync;
  private pvpHitCooldown = 0; // 误伤攻击间隔（秒）
  private playerActions: PlayerActions | null = null; private pickup: Pickup | null = null;
  private survival: Survival | null = null; private combat: MobCombat | null = null;
  private fires!: FireSystem; private mobs: Mobs; private vehicles!: Vehicles;
  /** 沙球 / 雪球（2026-12-19）：风怪扔的 + 玩家自己扔的，直着飞的小球 */
  private balls!: Balls;
  private challenge!: Challenge; private potions!: Potions; private fishing!: Fishing;
  private drops: ItemDrop[] = [];
  private worldCycles = new WorldCycles(); private skates = new SkateSystem();
  private container: ContainerPanel | null = null; private dyePanel: DyePanel | null = null;
  private hallMenu: HallMenu | null = null; private visitMenu: VisitMenu | null = null;
  private givePanel: GivePanel | null = null; // 「送礼物」面板：同屏有人时按 C /「给」打开
  private chatPanel: ChatPanel | null = null; // 访岛聊天：同屏有人时按 0 /「聊」开输入框
  private tntGame: TntGame | null = null; // 电脑「躲避 TNT」小游戏：对电脑方块按 M 开机
  private pvz: PvzPanel | null = null;    // 电脑「植物大战僵尸」：开机菜单第二项
  private book = new RecipeBook(this.atlas); private net: NetClient | null = null; private panels = new PanelStack();
  /** PC 端鼠标视角；手机版不建（用虚拟按键转视角），保持 null */
  private mouseLook: MouseLook | null = null;
  /** 手机版触屏控制（摇杆 + 视角板）；PC 不建，保持 null */
  private touch: TouchControls | null = null;
  /** 天气与换季系统（降雪/柳絮/换季换叶） */
  private weather!: SeasonWeatherSystem;
  /** 红焰大赛：极限季节挑战（进图快照背包、倒计时、刷怪、结算） */
  private arena: Arena | null = null;
  private arenaPanel: ArenaPanel | null = null;
  /** 枫叶飞刀（一次性投掷物） */
  private knife: Knife | null = null;
  /** 四季节日：礼花特效 */
  private fireworks: Fireworks | null = null;
  /** 玩法子系统（构造器里建好，ctx 全走 getter 晚绑定） */
  private trapSys!: TrapSystem;
  /** 盔甲：怪物打来的伤害先落到装备栏里的盔甲上（2026-12-19 用户定）。背包每次进岛都会换新的，所以晚绑定 */
  private armorSys = new ArmorSystem(() => this.inventory, (text, seconds) => this.hud?.showMessage(text, seconds));
  private travelerSys!: TravelerSystem;
  /** 流浪商人（2026-12-26 用户定）：每逢周一来自己岛上待一天，七样货里挑三样卖；盲盒是他卖的，拿着按 L 打开 */
  private wanderTrader!: WanderTraderSystem;
  private blindBoxes!: BlindBoxes;
  /** CS 本地大赛系统（CsMatch + CS 商店 + 开枪点亮视野） */
  private csLocal!: CsLocalSystem;
  /** 联机送礼系统 */
  private gifts!: GiftsSystem;
  /** CS 联机：房间面板 + 对局（真人对战） */
  private csOnline: CsOnline | null = null;
  private csRoomPanel: CsRoomPanel | null = null;
  private csIsOnline = false;
  /** 大厅留言板 / 信箱（B / V 打开，登录后才有内容） */
  private boardPanel: BoardPanel | null = null;
  private settingsPanel: SettingsPanel | null = null;
  /** 新手教程任务清单（新档自动弹/菜单可重看，跟动作无关的走/看由它自己每帧检测） */
  private tutorial = new Tutorial();
  /** 商店经济系统（岛币/售卖机/收购箱/限量与黑市记账） */
  /** 岛币增减的转发：调用点众多，保留 Game 上的同名方法 */
  private addCoins(n: number): void { this.economy.addCoins(n); }
  private economy!: EconomySystem;
  // 岛币与记账的存取都委托给经济系统，Save/restore 路径不用改
  private get coins(): number { return this.economy.coins; }
  private set coins(v: number) { this.economy.coins = v; }
  private get shopQuota(): ShopQuota | undefined { return this.economy.quota; }
  private set shopQuota(v: ShopQuota | undefined) { this.economy.quota = v; }
  private get blackMarket(): BlackMarketState | undefined { return this.economy.blackMarket; }
  private set blackMarket(v: BlackMarketState | undefined) { this.economy.blackMarket = v; }
  // 场景与存档的读写委托给路由/存档控制器，本类与全项目的读法保持不变
  private get fieldSurvival(): boolean {
    return !!this.health?.showStats && (this.scene === 'void' || (this.scene === 'island' && !this.challenge.active));
  }
  private get scene(): SceneMode { return this.router.scene; }
  private get visitIslandType(): IslandType | null { return this.router.visitIslandType; }
  private get visitOwner(): string | null { return this.router.visitOwner; }
  private get visitPerm(): VisitPerm | null { return this.router.visitPerm; }
  private get everCreative(): boolean { return this.saves.everCreative; }
  private set everCreative(v: boolean) { this.saves.everCreative = v; }
  private get islandSave(): SaveData | null { return this.saves.islandSave; }
  private set islandSave(v: SaveData | null) { this.saves.islandSave = v; }
  /** 菜单选定的账号槽位，只有 begin 能切换。存档里的 slot 是快捷栏下标。 */
  private saveSlot = 1;
  private day = new DayCycle(
    () => this.hud?.showMessage('天黑了！小心血尸和星空尸出没，对着床按 M 可以睡觉', 3),
    () => { this.survival!.wakeUp(this.body!, this.spawn); this.pickup!.dropStarShard(this.spawn.x, this.spawn.y, this.spawn.z); },
    () => this.onNewDay(), // 跨天/睡醒：刷新日期，季节变了还要换叶
  );

  /** 自动化测试钩子：浏览器里 `__game.debug.xxx()` 直接读状态/做操作，
   *  不用再模拟真人按键瞄准（2026-11-02 起验收都走这里）。
   *  示例：
   *    __game.debug.state()                  → 场景/位置/日期/岛币/血量/背包快照
   *    __game.debug.give(404, 1); __game.debug.select(0)   → 拿一台电脑到手上
   *    __game.debug.setBlock(x,y,z,404); __game.debug.openComputer(x,y,z) → 直接开机
   *    __game.debug.tnt()                    → TNT 局内状态（screen/elapsed/coop/奖励次数）
   *    __game.debug.computers()              → 每台电脑各存了什么植物大战僵尸进度（active = 当前开着的那台的编号）
   *    __game.debug.setDate(7, 1)            → 跳到 7 月 1 日（测旅者窗口）
   *  注意：这只是测试后门，正式玩法不从这里走；addCoins 只给验收记账用 */
  readonly debug = {
    /** 当前状态快照（测试断言用） */
    state: (): Record<string, unknown> => {
      const b = this.body;
      return {
        scene: this.scene,
        pos: b ? { x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2) } : null,
        yaw: b ? +b.yaw.toFixed(2) : 0, pitch: b ? +b.pitch.toFixed(2) : 0,
        date: { ...this.day.date }, season: seasonOf(this.day.date), time: +this.day.time.toFixed(2),
        coins: this.economy ? this.coins : null, hp: this.health?.hp ?? null, hunger: this.hunger?.value ?? null,
        slot: this.slot,
        hotbar: this.inventory?.hotbar.map((s) => (s ? { id: s.id, n: s.count } : null)) ?? [],
        creative: this.inventory?.infinite ?? false,
        view: this.viewMode,
        traveler: this.travelerSys?.debugInfo() ?? null,
        trader: this.wanderTrader?.debugInfo() ?? null,
        tnt: this.tntGame?.debugState() ?? null,
      };
    },
    /** 传送到指定坐标（速度清零，免得继续飘） */
    teleport: (x: number, y: number, z: number): void => {
      const b = this.body; if (!b) return;
      b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0;
    },
    /** 直接定视角：yaw 左右转、pitch 抬头低头（弧度，会自动夹到能看的范围） */
    look: (yaw: number, pitch: number): void => {
      const b = this.body; if (!b) return;
      b.yaw = yaw; b.pitch = Math.max(-PLAYER.LOOK_LIMIT, Math.min(PLAYER.LOOK_LIMIT, pitch));
    },
    /** 给物品进背包（跟捡到一个一样） */
    give: (id: number, n = 1): void => { this.inventory?.add(id, n); },
    /** 选中快捷栏第几格（0~8） */
    select: (i: number): void => {
      this.slot = Math.max(0, Math.min(8, i));
      this.hud?.selectSlot(this.slot);
    },
    /** 读/写某个坐标的方块 */
    blockAt: (x: number, y: number, z: number): number => this.world.getBlock(x, y, z),
    setBlock: (x: number, y: number, z: number, id: number): void => { this.world.setBlock(x, y, z, id); },
    /** 从高空往下找第一块实地，返回站得上去的 y（找不到返回 null） */
    groundAt: (x: number, z: number, fromY = CHUNK.HEIGHT - 1): number | null => {
      for (let y = Math.min(CHUNK.HEIGHT - 1, Math.floor(fromY)); y >= 0; y--) {
        if (isSolid(this.world.getBlock(Math.floor(x), y, Math.floor(z)))) return y + 1;
      }
      return null;
    },
    /** 跳游戏日期：月 1~12、日 1~10（测旅者/季节窗口用） */
    setDate: (month: number, day: number): void => {
      this.day.setDate({ month, day });
      this.hud?.setDate(dateLabel(this.day.date));
    },
    /** 直接开电脑小游戏（等效对电脑方块按 M） */
    openComputer: (x: number, y: number, z: number): void => { this.tntGame?.open(x, y, z); },
    /** TNT 小游戏局内状态（没开机返回 null） */
    tnt: () => this.tntGame?.debugState() ?? null,
    /** 当前开着哪台电脑（0 = 没开）、账号级历史最高、每台电脑各存了什么植物大战僵尸进度 */
    computers: (): Record<string, unknown> => this.saves.computers(),
    /** TNT 测试专用：把小人摆到某一列 / 快进 n 秒 */
    tntMove: (col: number): void => this.tntGame?.debugMove(col),
    tntSkip: (seconds: number): void => this.tntGame?.debugSkip(seconds),
    /** 植物大战僵尸测试专用：读状态 / 开第 i 关（可指定带哪些卡） / 种植物 / 送麦粒 / 快进 */
    pvz: () => this.pvz?.debugState() ?? null,
    pvzStart: (i: number, picked?: string[]): void => this.pvz?.debugStart(i, picked),
    pvzPlant: (k: string, r: number, c: number): string | null => this.pvz?.debugPlant(k, r, c) ?? null,
    pvzDig: (r: number, c: number): string | null => this.pvz?.debugDig(r, c) ?? null, // 植物大战僵尸·铲子：铲掉这一格的植物（不退阳光）
    pvzSun: (n: number): void => this.pvz?.debugSun(n),
    pvzGems: (n: number): void => this.pvz?.debugGems(n), // 翡翠之城：加/扣翡翠之石
    pvzSkip: (s: number): void => this.pvz?.debugSkip(s),
    /** 活体动物清单（测猫保底/繁殖用） */
    mobs: (): { kind: string; x: number; z: number }[] =>
      this.mobs.animals.filter((a) => !a.dead).map((a) => ({ kind: a.kind, x: +a.x.toFixed(1), z: +a.z.toFixed(1) })),
    /** 旅者在不在场 + 位置 */
    traveler: () => this.travelerSys.debugInfo(),
    /** 流浪商人在不在场、位置、这次带的货 */
    trader: () => this.wanderTrader.debugInfo(),
    /** 岛币记账（验收奖励/商店用，能加能扣） */
    addCoins: (n: number): void => this.addCoins(n),
    /** 立即写存档 */
    save: (): void => this.saveNow(),
    /** 切换第三/第一视角 */
    toggleView: (): void => this.toggleView(),
  };

  constructor(container: HTMLElement) {
    // 自定义按键：先用本地缓存的键表建反查（服务器那份在登录流程拉到后再盖过来），
    // 设置一变就重建；暂停菜单的「按 X 回主菜单」跟着当前键表走
    const applyKeys = (): void => {
      const map = getKeymap();
      this.controller.rebind(map);
      this.hud?.syncKeys();
      // 暂停菜单里两个按钮的键位提示跟着当前键表走
      const quit = document.querySelector('#quitbtn .kbd-only');
      if (quit) quit.textContent = ` · 按 ${keyLabel(map.quit[0])}`;
      const settings = document.querySelector('#settingsbtn .kbd-only');
      if (settings) settings.textContent = ` · 按 ${keyLabel(map.settings[0])}`;
    };
    applyKeys();
    onSettingsChange(applyKeys);
    this.renderer = new Renderer(container);
    bindDropArt(this.renderer.scene,this.atlas);
    this.chunkMeshes = new ChunkMeshCache(this.renderer.scene, this.atlas, this.renderer.clock);
    this.weather = new SeasonWeatherSystem(this.renderer.scene, {
      world: () => this.world, sceneMode: () => this.scene, season: () => seasonOf(this.day.date),
      inventory: () => this.inventory, hud: () => this.hud,
      dropAt: (id, n, x, y, z) => this.dropAt(id, n, x, y, z),
    });
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002));
    this.highlight = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x111111 }));
    this.highlight.visible = false;
    this.renderer.scene.add(this.highlight);
    // 下面三处是怪物打玩家（僵尸挠 / 河豚扎 / 苦力怕炸）：hurtPlayer 第三个参数传 true，伤害先落到盔甲上（ArmorSystem），
    // 盔甲扣完了剩下的才扣玩家的血；摔落、岩浆、溺水那些不走盔甲
    this.mobs = new Mobs(
      this.world, this.renderer.scene, (id, n, x, y, z) => this.dropAt(id, n, x, y, z),
      (dmg, kind) => {
        const r = hurtPlayer(this.health!, dmg, true);
        if (r.hurt) this.hud!.showMessage(`${ZOMBIE_NAMES[kind]} · −${r.lost} 血`, 0.8);
        if (r.died) this.respawn(ZOMBIE_NAMES[kind]);
      },
      () => this.book.hasMore(),
      // 河豚扎人：掉血 + 提示
      (dmg) => {
        const r = hurtPlayer(this.health!, dmg, true);
        if (r.hurt) this.hud!.showMessage(`河豚 · −${r.lost} 血`, 0.8);
        if (r.died) this.respawn('河豚');
      },
      // 苦力怕爆炸：方块已经在 Mobs 里炸没，这里结算玩家伤害。x/y/z 是苦力怕自己的脚底位置，
      // 苦力怕炸人和点燃用相同的范围（横向 2.8×2.8、从脚底往上 3 格）
      (x, y, z) => {
        const b = this.body;
        if (!b) return;
        const hit = inMobAttackRange(x, y, z, b.x, b.y, b.z);
        this.hud?.showMessage('苦力怕爆炸了！', 1.5);
        if (!hit) return;
        const r = hurtPlayer(this.health!, CREEPER.DAMAGE, true);
        if (r.hurt) this.hud!.showMessage(`苦力怕爆炸 · −${r.lost} 血`, 1.5);
        if (r.died) this.respawn('苦力怕爆炸');
      },
      // 风怪（沙风怪 / 风雪怪）到点扔球：球从怪的手飞向玩家，砸中了在 hitByBall 里结算（也是怪物打玩家，先扣盔甲）
      (z, px, py, pz) => this.balls.throwFromMob(z, px, py, pz),
      // 沙球 / 雪球的做法学会了没有：会了，风怪就改掉一本普通 DIY 手册
      (out) => this.book.hasRecipe(out),
      // 被拴着的怪挨了玩家的打、挣脱了绳索：提示一句（它马上就能还手了）
      (z) => this.hud!.showMessage(`${ZOMBIE_NAMES[z.kind]}挣脱了绳索！`, 1.5),
    );
    this.vehicles = new Vehicles(this.renderer.scene, this.mobs);
    this.challenge = this.createChallenge();
    this.potions = new Potions(this.renderer.scene, this.mobs, (msg) => this.hud!.showMessage(msg, 1.5));
    this.balls = new Balls(this.renderer.scene, this.mobs, (msg) => this.hud!.showMessage(msg, 1.2));
    this.fishing = new Fishing(this.renderer.scene, this.mobs, (msg) => this.hud?.showMessage(msg, 1.5));
    this.fires = new FireSystem(this.renderer.scene);
    this.visitSync = new VisitSync({
      scene: this.renderer.scene,
      world: this.world,
      day: this.day,
      net: () => this.net,
      onPeerAlive: (name, role) => {
        if (role === 'guest') {
          this.visitAvatar.clear(this.renderer.scene); // 真人就位，迎客雕像下岗
          this.hud?.showMessage(`和 ${name} 见面啦！`, 2.5);
        } else {
          this.hud?.showMessage(`${name} 上岛了！`, 2.5);
        }
      },
      onPeerEnd: (reason, name, role) => {
        const label = name ?? '对方';
        if (role === 'host') {
          this.hud?.setVisitLabel('');
          this.hud?.showMessage(reason === 'left' ? `${label} 回去了` : `${label} 掉线了`, 2.5);
        } else {
          // 人走了岛还在：退回"看快照"模式，标签换成快照版免得误以为还是同屏
          this.hud?.setVisitLabel(`🏝 ${this.visitOwner ?? ''} 的岛（本人已离开）· 按 H 回大厅`);
          this.hud?.showMessage(`${label}${reason === 'left' ? '离开' : '掉线'}了，你现在看到的是他岛的快照`, 3.5);
        }
      },
    });
    // —— 玩法子系统：陷阱/护盾、召唤物、旅者（ctx 全走 getter，晚绑定到 begin() 里才赋值的字段） ——
    this.trapSys = new TrapSystem(this.atlas, {
      world: () => this.world, mobs: () => this.mobs, inventory: () => this.inventory,
      hud: () => this.hud, slot: () => this.slot,
    });
    this.travelerSys = new TravelerSystem(this.atlas, {
      scene: this.renderer.scene, world: () => this.world, book: this.book, coins: () => this.coins,
      addCoins: (n) => this.addCoins(n), inventory: () => this.inventory, hud: () => this.hud,
      spawn: () => this.spawn, body: () => this.body, sceneMode: () => this.scene,
      season: () => seasonOf(this.day.date), date: () => this.day.date, controller: this.controller,
    });
    this.wanderTrader = new WanderTraderSystem({
      scene: this.renderer.scene, world: () => this.world, book: this.book, hud: () => this.hud,
      spawn: () => this.spawn, body: () => this.body, sceneMode: () => this.scene,
      date: () => this.day.date, controller: this.controller,
      openStall: (title, goods) => this.economy.openStall(title, goods),
    });
    this.blindBoxes = new BlindBoxes({
      inventory: () => this.inventory, slot: () => this.slot, hud: () => this.hud,
      gain: (loot) => {
        const b = this.body!;
        let overflow = 0;
        this.pickup!.gainAll(loot, (id, n) => { overflow += n; this.dropAt(id, n, b.x, b.y, b.z); });
        return overflow;
      },
      addCoins: (n) => this.addCoins(n), saveNow: () => this.saveNow(),
    });
    // —— 二期：场景路由 + 存档控制器（ctx 全走 getter，晚绑定） ——
    this.saves = new SaveController({
      started: () => this.started, scene: () => this.scene, body: () => this.body,
      inventory: () => this.inventory, health: () => this.health, hunger: () => this.hunger,
      appearance: () => this.appearance, book: () => this.book, mobs: () => this.mobs,
      vehicles: () => this.vehicles, challenge: () => this.challenge, world: () => this.world,
      fires: () => this.fires, scene3d: () => this.renderer.scene, drops: () => this.drops, day: () => this.day,
      field: () => this.guide.record(), paused: () => this.paused, saveSlot: () => this.saveSlot, hotbarSlot: () => this.slot, islandType: () => this.islandType, view: () => this.viewMode,
      spawn: () => this.spawn, setSpawn: (p) => { this.spawn = p; }, setIslandType: (t) => { this.islandType = t; },
      coins: () => this.coins, setCoins: (v) => { this.coins = v; },
      quota: () => this.shopQuota, setQuota: (v) => { this.shopQuota = v; },
      market: () => this.blackMarket, setMarket: (v) => { this.blackMarket = v; },
      net: () => this.net,
    });
    this.router = new SceneRouter({
      world: this.world, chunkMeshes: this.chunkMeshes, scene3d: this.renderer.scene, mobs: this.mobs,
      panels: this.panels, visitSync: this.visitSync, visitAvatar: this.visitAvatar, weather: this.weather,
      body: () => this.body, hud: () => this.hud, health: () => this.health, hunger: () => this.hunger,
      inventory: () => this.inventory, survival: () => this.survival!, arena: () => this.arena,
      csLocal: () => this.csLocal, csOnline: () => this.csOnline, csRoomPanel: () => this.csRoomPanel,
      hallMenu: () => this.hallMenu, net: () => this.net,
      csIsOnline: () => this.csIsOnline, setCsIsOnline: (v) => { this.csIsOnline = v; },
      islandType: () => this.islandType, date: () => this.day.date,
      coins: () => this.coins, setCoins: (v) => { this.coins = v; }, addCoins: (n) => this.addCoins(n),
      saveNow: () => this.saveNow(), clearScene: () => this.clearScene(),
      restoreSaveState: (save) => {
        // 从大厅、比赛回岛时随身余额会保留，流水号也跟着人走。
        this.saves.restoreSaveState({ ...save, cardSaleId: this.saves.cardSaleId });
      },
      restoreBody: (save) => this.saves.restoreBodyFromSave(save),
      islandSave: () => this.islandSave, saveSlot: () => this.saveSlot, hotbarSlot: () => this.slot,
      everCreative: () => this.everCreative, setEverCreative: (v) => { this.everCreative = v; },
      spawn: () => this.spawn, setSpawn: (p) => { this.spawn = p; },
    });
  }

  private createChallenge(): Challenge {
    return new Challenge(this.renderer.scene, this.mobs, () => {
      const text = this.book.unlockTask(DIY_GOLD_PICKAXE);
      if (text) { this.book.showPaper(text, true); this.hud?.showMessage('挑战通关！获得金稿子 DIY 手册'); }
    });
  }

  async start(): Promise<void> {
    await runMenuFlow((...args) => this.begin(...args));
    const who = await probeAuth();
    document.getElementById('logoutbtn')!.hidden = who === 'off' || !who.name;
    // 老档没记过形象就按账号名固定挑一个（同一个名字每次进来都是同一个样子），随即写进档
    if (who !== 'off' && who.name && !this.appearance.characterFromSave) {
      this.appearance.set(pickCharacter(who.name));
      this.persistCharacter();
    }
    const denyMsgs: Record<string, string> = {
      offline: '对方现在不在线，等他上线再试', rejected: '对方拒绝了你的访问申请',
      creative: '验证失败：双方中有人开启过创造模式', timeout: '对方未响应，申请已超时作废',
      self: '不能申请访问自己', nosave: '对方还没有岛屿存档', noname: '没有人叫这个名字',
      gone: '对方已掉线，申请作废了',
    };
    this.net = new NetClient(who !== 'off' && who.name ? who.name : undefined, {
      onMessage: (msg) => {
        if (msg.t === 'wallet.changed' || msg.t === 'welcome') void accountWallet?.refresh();
      },
      onStatusChange: (status, prev) => {
        this.hud?.setNetState(status, status === 'connected' ? this.net?.getOnlineList() : []); // 断线时别再显示旧的幽灵名单
        if (status === 'connected' && this.router.consumePendingHall()) this.router.enterHall();
        if (status === 'connected' && prev === 'reconnecting') {
          this.hud?.showMessage('已重新连接服务器', 1.5);
          if (this.scene === 'hall') this.net?.joinHallQueue();
          if (this.visitSync.active) this.visitSync.onPeerEnd('offline'); // 断线时服务器已拆会话，本地跟着收摊退回快照
        } else if (status === 'reconnecting' && prev === 'connected') this.hud?.showMessage('与服务器断开，重连中…', 1.5);
      },
      onOnlineChange: (online, ev) => {
        this.hud?.setNetState(this.net!.getStatus(), online);
        if (ev?.type === 'online') this.hud?.showMessage(`${ev.name} 上线了`, 1.5);
        else if (ev?.type === 'offline') this.hud?.showMessage(`${ev.name} 下线了`, 1.5);
      },
      onHallQueue: (queue, pos) => this.hallMenu?.setQueueState(this.scene === 'hall', queue, pos),
      onHallHead: () => { if (this.scene === 'hall') { this.hud?.showMessage('轮到你啦！请选择目的地', 2.5); this.hallMenu?.open(); } },
      onHallMatched: (id, type) => { if (this.scene === 'hall') this.router.enterVisit(id, type); },
      // —— CS 联机房间 ——
      onCsRoom: (room) => { this.csOnline!.onRoom(room); this.csRoomPanel?.setRoom(room); },
      onCsError: (msg) => this.hud?.showMessage(msg, 2.5),
      onCsPhase: (phase, seconds, round) => this.csOnline!.onPhase(phase, seconds, round),
      onCsPos: (name, x, y, z, yaw) => this.csOnline!.onPos(name, x, y, z, yaw),
      onCsHit: (from, target, dmg, hp, alive) => this.csOnline!.onHit(from, target, dmg, hp, alive),
      onCsRound: (winner, scoreA, scoreB) => this.csOnline!.onRound(winner, scoreA, scoreB),
      onCsEnd: (winner) => this.csOnline!.onEnd(winner),
      onHallError: (msg) => this.hud?.showMessage(msg, 2.5),
      onVisitIncoming: (from) => { this.hud?.showMessage(`${from} 申请访问你的岛屿`, 2.5); this.visitMenu?.openRequest(from); },
      onVisitRequested: () => { this.router.clearVisitAck(); this.hud?.showMessage('对方收到了申请，等他同意…', 2.5); },
      onVisitApproved: (owner, perm, ticket, pos) => {
        this.router.clearVisitAck();
        // 批准来了但在哪都照去：在大厅正常进，回了本岛先存档再去（以前只认大厅，回本岛的批准被静默吞掉，客人永远等不到）
        if (this.scene === 'visit') return;
        if (this.scene === 'island') this.saveNow();
        void this.router.enterFriendVisit(owner, perm, ticket, pos);
      },
      onVisitGuest: (guest, perm) => this.router.onGuestArriving(guest, perm),
      onVisitPeer: (m) => this.visitSync.onPeerPos(m),
      onVisitBlocks: (cells) => this.visitSync.onRemoteBlocks(cells),
      onVisitEnd: (reason, name) => { this.visitSync.onPeerEnd(reason, name); this.tntGame?.onPeerGone(); },
      onVisitHit: (from) => this.gifts.onPeerHit(from),
      onVisitGive: (from, gift) => this.gifts.onPeerGive(from, gift),
      onVisitChat: (from, text) => {
        this.chatPanel?.push(from, text);
        this.hud?.showMessage(`${from} 发来消息了，${isMobile() ? '点暂停菜单里的聊天回复' : '按 ' + bindingLabel('chat') + ' 回复'}`, 2.5);
      },
      onVisitTnt: (_from, d) => this.tntGame?.onPeerMsg(d),
      onVisitDenied: (reason) => { this.router.clearVisitAck(); this.hud?.showMessage(denyMsgs[reason] ?? '对方拒绝/未响应', 3); },
    }, this.everCreative);
    this.net.connect();
    addEventListener('beforeunload', () => this.saveNow());
    this.lastTime = performance.now();
    const loop = (t: number) => {
      const dt = Math.min((t - this.lastTime) / 1000, 0.05);
      this.lastTime = t; this.tick(dt); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private begin(mode: GameMode, save: SaveData | undefined, slot: number, toHall = false, tutorial = false, wallet?: CardWallet): void {
    this.fires.clear(); this.saveSlot = slot;
    this.guide.read(save?.field); this.meters.reset();
    this.everCreative = Boolean(mode === 'creative' || save?.everCreative || save?.mode === 'creative');
    this.appearance.load(save);
    // 视角跟着存档走（2026-12-19 用户定）：存档里是第一视角就还是第一视角；新档 / 没这个字段的老档默认第三视角
    this.viewMode = save?.view === 'first' ? 'first' : 'third';
    this.viewYaw = null; // 相机朝向在首帧按玩家当前朝向锁定，之后固定不随转身转
    this.rebuildSelfModel();
    this.hunger = new Hunger(mode); this.health = new Health(mode, () => this.hunger!.respawn());
    this.health.damageBlocker = (amount) => this.trapSys.shieldBlock(amount); // 菖蒲护盾：50% 免 1 点伤害
    this.health.mobDamageFilter = (amount) => this.armorSys.absorb(amount);   // 盔甲：怪物打来的伤害先落到盔甲上，剩下的才过护盾、扣血
    this.inventory = new Inventory(mode);
    this.economy = new EconomySystem(this.atlas, {
      inventory: () => this.inventory, hud: () => this.hud, slot: () => this.slot,
      container: () => this.container, appearance: () => this.appearance,
      date: () => this.day.date, saveNow: () => this.saveNow(),
    });
    this.book.bindInventory(this.inventory);
    this.book.finder.bind(this.guide.favorites, () => this.saveNow());
    this.book.onText = (m) => this.hud?.showMessage(m, 3, true); // 手册"只显示一行字"模式；玩家自己选的，force 过提示语开关
    this.hud = new Hud(this.health.showStats, this.atlas, this.inventory.infinite, this.controller, () => this.panels.busy);
    this.hud.setDate(dateLabel(this.day.date)); // 新档开局先显示 7 月 8 日；读档会在下面再刷一次
    // 手机上直接点快捷栏那一格就选中它（比 ◀▶ 一格格挪快，所以触屏不再放换格子键）
    const hudRef = this.hud;
    this.health.onHpChange = (before, after) => hudRef.hearts.set(after, before);
    hudRef.onSlotPick = (i) => { this.slot = i; hudRef.selectSlot(i); };
    if (this.net) this.hud.setNetState(this.net.getStatus(), this.net.getOnlineList());
    this.panel = new Panel(this.inventory, this.atlas, {
      kind: () => this.appearance.character,
      swap: () => this.swapCharacter(),
    });
    this.panel.onNotice = (text) => this.hud?.showMessage(text, 2.5); // 合成格点不出东西时说原因（泡茶的瓶子和茶叶要一样多）
    this.panel.actions = {
      coins: () => this.coins,
      active: () => this.slot,
      eat: (slots, i) => this.survival!.eatFrom(this.body!, slots, i),
      book: () => { this.book.open(); this.tutorial.mark('book'); },
    };
    this.panel.knowsRecipe = (out) => this.book.hasRecipe(out); // 做法没学会的配方锁着做不了（沙球 / 雪球，2026-12-20 用户定）
    this.arenaPanel = new ArenaPanel(this.atlas, () => this.coins, () => seasonOf(this.day.date),
      (kind) => this.router.enterArena(kind), (mode) => this.router.enterCs(mode), () => this.openCsRoom());
    this.csRoomPanel = new CsRoomPanel((action, code) => this.csRoomAction(action, code));
    this.csOnline = new CsOnline(this.renderer.scene, this.world, () => this.inventory!, () => this.hud,
      () => this.net, {
        hurtPlayer: (dmg) => {
          const r = hurtPlayer(this.health!, dmg);
          if (r.hurt) this.hud?.showMessage('中弹了！', 0.6);
          if (r.died) {
            if (this.body) this.csLocal.markDown(this.body.x, this.body.z);
            this.respawn();
          }
        },
        muzzle: () => { this.csLocal.markMuzzle(); },
        onEnd: (won) => this.router.leaveCsOnline(won),
        onPhase: (phase) => this.router.onCsOnlinePhase(phase),
      });
    this.csLocal = new CsLocalSystem(this.atlas, {
      scene: this.renderer.scene, world: () => this.world, inventory: () => this.inventory,
      hud: () => this.hud, controller: this.controller, slot: () => this.slot,
      hurtPlayer: (dmg) => {
        const r = hurtPlayer(this.health!, dmg);
        if (r.hurt) this.hud?.showMessage('中弹了！', 0.6);
        if (r.died) {
          // 阵亡定点：本小局就钉在这，等下一小局复位
          if (this.body) this.csLocal.markDown(this.body.x, this.body.z);
          this.respawn();
        }
      },
      onEnd: (won) => this.router.leaveCs(won),
      revivePlayer: () => { this.health?.respawn(); this.hunger?.respawn(); },
      online: () => this.csOnline, isOnline: () => this.csIsOnline,
    });
    this.gifts = new GiftsSystem({
      hud: () => this.hud, inventory: () => this.inventory, slot: () => this.slot,
      coins: () => this.coins, addCoins: (n) => this.addCoins(n), net: () => this.net,
      visitSync: () => this.visitSync, health: () => this.health,
      onDeath: (from) => this.respawn(from + ' 的误伤'), saveNow: () => this.saveNow(),
    });
    this.fireworks = new Fireworks(this.renderer.scene);
    this.knife = new Knife(this.renderer.scene, this.mobs, (msg) => this.hud?.showMessage(msg, 1.2));
    this.arena = new Arena(this.renderer.scene, this.mobs, () => this.inventory!, () => this.hud, {
      addCoins: (n) => this.addCoins(n),
      onEnd: (result) => this.router.leaveArena(result),
    });
    this.container = new ContainerPanel(this.inventory, this.atlas);
    this.container.onNotice = (text) => this.hud?.showMessage(text, 2.5);
    this.dyePanel = new DyePanel(this.inventory, (t) => this.hud!.showMessage(t));
    this.hallMenu = new HallMenu({
      onRandom: () => this.router.pickRandomIsland(),
      onFriend: (name) => this.router.pickFriendIsland(name),
      onCancel: () => { if (this.scene === 'hall') this.net?.leaveHallQueue(); },
      onlineNames: () => (this.net?.getStatus() === 'connected' ? this.net.getOnlineList() : []), // 断线时名单是幽灵，别让人点
      selfName: () => this.net?.getName() ?? '',
    });
    this.visitMenu = new VisitMenu({
      onReply: (visitor, accept, perm) => {
        if (accept && this.scene === 'island') this.saveNow();
        // 报个落地参考点：在自己岛上就报实时站位，在大厅/别人家就报存档里的位置（都是岛的坐标系）
        const pos = !accept ? undefined
          : this.scene === 'island' && this.body ? { x: this.body.x, y: this.body.y, z: this.body.z }
          : (this.islandSave ?? readSave(this.saveSlot))?.body;
        this.net?.replyVisit(visitor, accept, perm, this.everCreative || this.inventory?.mode === 'creative', pos);
      },
    });
    this.givePanel = new GivePanel({
      atlas: this.atlas,
      coins: () => this.coins,
      inventory: () => this.inventory!,
      peerName: () => this.visitSync.peer || null,
      onGive: (gift) => this.gifts.doGive(gift),
    });
    this.chatPanel = new ChatPanel({
      peerName: () => this.visitSync.peer || null,
      onSend: (text) => {
        if (!this.visitSync.active) { this.hud?.showMessage('身边没有人，说了也听不见', 2); return false; }
        return this.net?.sendVisitChat(text) ?? false;
      },
    });
    // 电脑「躲避 TNT」小游戏（2026-11-01 设定批次）：M 开机黑屏→蓝屏→开玩；同屏有人时对方也按 M 双人同玩
    this.tntGame = new TntGame({
      controller: this.controller,
      visitActive: () => this.visitSync.active,
      myName: () => this.net?.getName() ?? '',
      peerName: () => this.visitSync.peer || '对方',
      send: (d) => this.net?.sendVisitTnt(d) ?? false,
      addCoins: (n) => this.addCoins(n),
      toast: (text) => this.hud?.showMessage(text, 2.5),
      onPickPvz: (comp) => this.openPvzOn(comp),
    });
    // 植物大战僵尸：通关进度进存档（SaveController 台账；2026-12-13 起每台电脑各存各的，见 openPvzOn），解锁靠关卡奖励表
    this.pvz = new PvzPanel({
      progress: () => this.saves.pvzLevel,
      alienProgress: () => this.saves.pvzAlien,
      wildProgress: () => this.saves.pvzWild,
      londonProgress: () => this.saves.pvzLondon,
      xianProgress: () => this.saves.pvzXian,
      jadeProgress: () => this.saves.pvzJade,
      sun: () => this.saves.pvzSun,
      spendSun: (n) => { if (this.saves.pvzSun < n) return false; this.saves.pvzSun -= n; return true; },
      unlocks: () => this.saves.pvzUnlocks as PvzPlantKind[],
      onClaim: (k) => { this.saves.pvzUnlocks = [...this.saves.pvzUnlocks, k]; this.saveNow(); },
      // 上一局带上的植物阵容：下一关选卡页默认照它带（2026-12-13 用户定），开始战斗时记下来
      lastPick: () => this.saves.pvzPick as PvzPlantKind[],
      onPick: (k) => { this.saves.pvzPick = [...k]; this.saveNow(); },
      // 账号级：这一关的通关奖励这个玩家领过没有（换一台电脑也不重置）
      rewardClaimed: (i) => { const { world, done } = levelProgress(i); return this.saves.pvzRewardClaimed(world, done); },
      onWin: (i, text, firstClear) => { // text = 结算那一行字，和面板上写的是同一句；firstClear = 这次能领通关奖励（这台电脑上第一次通关，而且这个玩家以前没领过）
        const lv = PVZ_LEVELS[i];
        // 进度记在当前这台电脑上，只增不减；账号级的「历史最高」跟着涨，通关奖励以后就按它判断领没领过
        const { world, done } = levelProgress(i);
        this.saves.pvzWin(world, done);
        // 阳光罐：每过一关攒阳光，BOSS 关多给；攒够了就能在选关界面领通用植物（重打照给——这不是通关奖励）。阳光罐是这台电脑自己的
        this.saves.pvzSun += lv.boss ? 50 : 20;
        // 通关奖励（岛币 + 无尽方块）每个玩家每关只发一次：重打已经通关过的 BOSS 关不再给，换一台新电脑打也不重发（2026-12-13 用户定：
        // 领取奖励以后，再通这一关也不能再得到奖励）。有 BOSS 的是原版/外星/狂野/翡翠之城（伦敦、西安 2026-12-05 起
        // 没有 BOSS 关，各自的 BOSS 奖励随之取消）。翡翠之城打通（2026-12-13 用户定）：99 岛币 + 1 个无尽方块 + 5 个茶叶
        if (lv.boss && firstClear) {
          const coins = pvzBossCoins(lv); // 外星100/狂野30/原版55/翡翠之城99
          const tea = lv.jade ? JADE_BOSS_TEA : 0;
          this.addCoins(coins);
          // 东西进背包，装不下的掉在脚边：这奖励只能领一次，背包满了也不能悄悄丢掉
          const inv = this.inventory, b = this.body;
          const full = inv && (inv.roomFor(ENDLESS_BLOCK) < 1 || inv.roomFor(TEA_LEAF) < tea) ? '（背包满了，装不下的掉在脚边）' : '';
          this.pickup?.gainAll(
            tea ? [[ENDLESS_BLOCK, 1], [TEA_LEAF, tea]] : [[ENDLESS_BLOCK, 1]],
            (id, n) => { if (b) this.dropAt(id, n, b.x, b.y, b.z); },
          );
          this.hud?.showMessage(`通关奖励：${coins} 岛币 + 无尽方块${tea ? ` + 茶叶×${tea}` : ''}！${full}`, 4);
        } else {
          this.hud?.showMessage(text, 4); // 没通关奖励的关，或者 BOSS 关的重打：主界面提示和结算画面同一句
        }
        this.saveNow();
      },
    });
    this.panels.register({ name: 'give', isOpen: () => this.givePanel!.visible, close: () => this.givePanel!.close() });
    this.panels.register({ name: 'chat', isOpen: () => this.chatPanel!.visible, close: () => this.chatPanel!.close() });
    this.panels.register({ name: 'tnt', isOpen: () => this.tntGame!.isOpen(), close: () => this.tntGame!.close(), update: (dt) => this.tntGame!.update(dt) });
    this.panels.register({ name: 'pvz', isOpen: () => this.pvz!.isOpen(), close: () => this.pvz!.close(), update: (dt) => this.pvz!.update(dt) });
    this.panels.register({ name: 'visitRequest', isOpen: () => this.visitMenu!.requestVisible, close: () => this.visitMenu!.closeRequest() });
    this.panels.register({ name: 'visitPerm', isOpen: () => this.visitMenu!.permVisible, close: () => this.visitMenu!.closePerm() });
    this.panels.register({ name: 'hallMenu', isOpen: () => this.hallMenu!.visible, close: () => this.hallMenu!.close() });
    this.panels.register({name: 'guide', isOpen: () => this.guide.visible, close: () => this.guide.close(), closeKeys: ['guide']});
    this.panels.register({ name: 'inventory', isOpen: () => this.panel!.visible, close: () => this.panel!.close(), keys: (c) => this.panel!.handleKeys(c, (s) => this.playerActions!.meatMagic(s)) });
    this.panels.register({ name: 'container', isOpen: () => this.container!.visible, close: () => this.container!.close(), closeKeys: ['door'], update: (dt) => { this.world.updateFurnaces(dt); this.container!.refresh(); } });
    this.panels.register({ name: 'dye', isOpen: () => this.dyePanel!.visible, close: () => this.dyePanel!.close() });
    this.panels.register({ name: 'shop', isOpen: () => this.economy.shopPanel.visible, close: () => this.economy.shopPanel.close() });
    this.panels.register({ name: 'arena', isOpen: () => this.arenaPanel!.visible, close: () => this.arenaPanel!.close(), closeKeys: ['door'] });
    this.panels.register({ name: 'trap', isOpen: () => this.trapSys.panel.visible, close: () => { this.trapSys.panel.close(); } });
    this.panels.register({ name: 'traveler', isOpen: () => this.travelerSys.panel.visible, close: () => this.travelerSys.panel.close() });
    this.panels.register({ name: 'csShop', isOpen: () => this.csLocal.shopPanel.visible, close: () => this.csLocal.shopPanel.close() });
    this.panels.register({ name: 'csRoom', isOpen: () => this.csRoomPanel!.visible, close: () => this.csRoomPanel!.close() });
    this.panels.register({ name: 'book', isOpen: () => this.book.visible, close: () => this.book.close(), closeKeys: ['book'] });
    this.boardPanel = new BoardPanel();
    this.panels.register({ name: 'board', isOpen: () => this.boardPanel!.visible, close: () => this.boardPanel!.close(), closeKeys: ['board', 'mail'] });
    this.settingsPanel = new SettingsPanel();
    this.panels.register({ name: 'settings', isOpen: () => this.settingsPanel!.visible, close: () => this.settingsPanel!.close(), closeKeys: ['settings'] });
    this.panels.register({ name: 'sleep', isOpen: () => this.day.sleeping, close: () => {}, update: (dt) => this.day.update(dt, this.renderer) });
    this.survival = new Survival({
      controller: this.controller, inventory: this.inventory, health: this.health, hunger: this.hunger, hud: this.hud,
      burning: (x, y, z) => this.fires.fireAt(x, y, z) !== null,
      world: this.world, slot: () => this.slot, setSpawn: (p) => { this.spawn = p; }, respawn: (cause) => this.respawn(cause),
      onEvent: (n) => this.tutorial.mark(n as TutorialStep),
    });
    this.pickup = new Pickup({received:(id,n)=>this.guide.pickup(id,n), world: this.world, scene: this.renderer.scene, inventory: this.inventory, hud: this.hud, book: this.book, drops: () => this.drops });
    this.playerActions = new PlayerActions({
      world: this.world, controller: this.controller, scene: this.renderer.scene,
      hud: this.hud, panel: this.panel, container: this.container, dyePanel: this.dyePanel,
      inventory: this.inventory, slot: () => this.slot, book: this.book, day: this.day, drops: () => this.drops, fires: this.fires,
      parkTank: (hit) => this.vehicles.parkTank(this.world, hit, this.body!.yaw),
      buildChallenge: (hit) => this.challenge.build(this.world, hit, this.body!, this.hud!),
      useChallengeDoor: (x, y, z) => this.challenge.useDoor(x, y, z, this.body!, this.inventory!, this.hud!),
      takeChallengeHouse: (x, y, z, msg) => this.challenge.dismantle(this.world, x, y, z, this.hud!, msg),
      setBedSpawn: (x, y, z) => this.survival!.setBedSpawn(x, y, z),
      bookFull: () => this.book.hasAllNormal(),
      islandFruit: () => ISLAND_TYPES[this.scene === 'visit' && this.visitIslandType ? this.visitIslandType : this.islandType].fruitId,
      visitPerm: () => (this.scene === 'visit' && this.visitOwner ? this.visitPerm : null),
      inHall: () => this.scene === 'hall',
      sceneMode: () => this.scene,
      openShop: (kind) => this.economy.openShop(kind),
      openBuyBox: () => this.economy.openBuyBox(),
      openBlindBox: () => this.blindBoxes.open(),
      openArena: () => this.openArena(),
      openTrapPicker: (hit) => this.trapSys.openTrapPicker(hit),
      launchFirework: (x, y, z) => this.fireworks?.burst(x, y, z),
      openComputer: (x, y, z) => this.tntGame?.open(x, y, z),
      body: () => this.body!,
      onEvent: (n) => this.tutorial.mark(n as TutorialStep),
    });
    this.combat = new MobCombat(this.controller, this.inventory, () => this.slot, this.hud, this.mobs,
      // 丰收拼盘的 10 秒攻击 ×1.25；戴着狼之利爪（2026-11-01 设定）常驻再翻倍
      () => (this.inventory?.armor[0]?.id === WOLF_CLAW ? WOLF.DMG_MULT : 1) * this.health!.attackMultiplier);
    // 读档会立刻按存档坐标生成区块，得先把本岛果树品种喂给地形生成器，不然家门口不长果树
    if (save?.islandType && save.islandType in ISLAND_TYPES) {
      setTerrainConfig(WORLD_SEED, false, ISLAND_TYPES[save.islandType].leafId);
    }
    if (save) {
      const r = this.saves.restoreSaveState(save);
      this.slot = Number.isInteger(r.slot) && r.slot >= 0 && r.slot < this.inventory.hotbar.length ? r.slot : 0;
      this.paused = r.paused; this.day.time = r.dayTime;
      this.day.setDate(r.date); // 存档里是哪天就从哪天接着过
      this.hud.setDate(dateLabel(this.day.date));
    } else {
      this.coins = wallet?.coins ?? 0;
      this.saves.cardSaleId = wallet?.cardSaleId ?? 0;
      this.islandType = randomIslandType();
      this.book.importLearned([]); this.book.importGoldenState([], [], 0);
      const gs = randomGrassSpawn();
      this.spawn = { x: gs.x, y: heightAt(Math.floor(gs.x), Math.floor(gs.z)) + 1, z: gs.z };
    }
    // 开局定好地形参数：本岛种子 + 本岛果树/竹林/雪地规则（四季岛按规则表来）
    setTerrainConfig(WORLD_SEED, false, ISLAND_TYPES[this.islandType].leafId);
    this.router.applyIslandTerrain(this.islandType);
    this.hud.selectSlot(this.slot);
    this.hud.refreshHotbar(this.inventory, this.slot);
    this.hud.setCoins(this.coins);
    this.hud.setPaused(this.paused, this.scene);
    this.hud.showIslandGreeting(this.islandType);
    document.getElementById('quitbtn')!.onclick = () => this.quitToMenu();
    document.getElementById('logoutbtn')!.onclick = () => this.logoutToLogin();
    document.getElementById('settingsbtn')!.onclick = () => this.settingsPanel?.open();
    this.body = createBody(this.spawn.x, this.spawn.y, this.spawn.z);
    if (save) this.saves.restoreBodyFromSave(save);
    this.body.flying = this.inventory.infinite;
    // 先定好本季的树叶贴图与蘑菇季节（蘑菇只按日期季节长：秋季长、入冬全消）
    this.weather.initSeason(this.day.date);
    this.router.streamChunks(Infinity);
    this.chunkMeshes.rebuildDirty(this.world);
    if (!save) this.mobs.spawnInitial(this.spawn.x, this.spawn.z);
    this.controller.active = true;
    if (isMobile()) {
      this.touch = new TouchControls(this.controller);
      // 生存模式下「降」是废键（descend 只在飞行时生效），不占地方
      this.touch.setFlying(this.body!.flying);
    } else {
      // PC：鼠标视角。第一次必须点一下画面才锁得住（浏览器只在用户手势里允许 requestPointerLock）
      this.mouseLook = new MouseLook(this.renderer.canvas);
      this.mouseLook.onLockFail = () => this.hud?.showMessage('这次没锁上鼠标，再点一下画面试试', 3);
      this.hud?.showMessage(MOUSE.HINT, 4);
    }
    this.started = true;
    accountWallet?.enterIsland(() => this.coins, (state) => {
      const changed = this.coins !== state.coins;
      const sold = state.cardSaleId > this.saves.cardSaleId;
      this.saves.cardSaleId = state.cardSaleId;
      if (this.islandSave) Object.assign(this.islandSave, state);
      if (!changed) return;
      this.coins = state.coins;
      this.hud?.setCoins(this.coins);
      this.economy.shopPanel.refreshCoins();
      this.travelerSys.refreshWallet();
      this.givePanel?.refreshCoins();
      this.arenaPanel?.refreshCoins();
      if (sold) this.hud?.showMessage('卖卡收入已同步', 2);
    });
    this.saveNow();
    if (toHall) this.router.enterHallWhenReady();
    // 新手教程：菜单点「教程」强制开；或者没看过教程的新档自动弹（老档/看过的号不打扰）
    if (tutorial || (!save && !getSettings().tutorialDone)) this.tutorial.start(this.body!);
  }

  /** 翻到新的一天：刷新 HUD 日期；黑色售卖机换货（昨天的清空）；召唤物刷新替换；季节变了才换叶；入冬把地图上的蘑菇全清掉（设定：冬季蘑菇全部消失） */
  private onNewDay(): void {
    this.hud?.setDate(dateLabel(this.day.date));
    this.economy.refreshMarketForNewDay();
    this.weather.onNewDay(this.day.date, this.world, (w) => this.chunkMeshes.rebuildDirty(w));
  }

  /** 背包里点「人物」换一个形象：史蒂夫 ↔ 艾力克斯，换完马上写进档（在大厅/副本岛时也照写） */
  private swapCharacter(): void {
    this.appearance.swap();
    this.persistCharacter();
    this.rebuildSelfModel();
    this.hud?.showMessage(`换成了${CHARACTER_NAMES[this.appearance.character]}`, 1.5);
  }

  /** 重建第三视角里自己的小人（换人物形象/开局时调） */
  private rebuildSelfModel(): void {
    if (this.selfModel) {
      this.renderer.scene.remove(this.selfModel.group);
      this.selfModel.dispose();
    }
    this.selfModel = createCharacter(this.appearance.character);
    this.selfModel.group.visible = this.viewMode === 'third';
    this.renderer.scene.add(this.selfModel.group);
  }

  /** 切换第三视角（玩家正面，看得到整个人）/ 第一视角；切完马上落盘，刷新/重进还是这个视角 */
  private toggleView(): void {
    this.viewMode = this.viewMode === 'third' ? 'first' : 'third';
    if (this.selfModel) this.selfModel.group.visible = this.viewMode === 'third';
    this.hud?.showMessage(this.viewMode === 'third' ? '第三视角 · 固定机位' : '第一视角', 1.5);
    this.saveNow();
  }

  /** 只改人物形象也要落盘：在自己岛上就整档存，在大厅/副本岛就只把人物字段写回本岛存档——
   *  当前穿着的皮肤 + 包里拥有哪些皮肤一起写，两个字段永远不分开 */
  private persistCharacter(): void {
    if (this.scene === 'island') { this.saveNow(); return; }
    const save = this.islandSave ?? readSave(this.saveSlot);
    if (!save) return;
    save.character = this.appearance.character;
    save.skins = [...this.appearance.owned];
    this.islandSave = save;
    writeSave(this.saveSlot, save);
  }

  /** 清空当前世界网格与场内所有活物、掉落物、飞行药水、载具、火焰 */
  private clearScene(): void {
    this.visitSync.leave(); // 换场景=离开同屏：跟对端打完招呼再收摊
    this.givePanel?.close(); // 没人可送了，礼物面板顺手关掉
    this.playerActions?.cancelMining(); this.highlight.visible = false;
    this.visitAvatar.clear(this.renderer.scene);
    for (const a of this.mobs.animals) this.renderer.scene.remove(a.group);
    updateFallen(this.renderer.scene, 0, true);
    this.renderer.skates.reset();
    this.mobs.animals.length = 0;
    for (const z of this.mobs.zombies) this.renderer.scene.remove(z.group);
    this.mobs.zombies.length = 0;
    for (const d of this.drops) d.dispose();
    this.drops.length = 0; this.potions.update(100, this.world); this.balls.clear();
    for (const t of this.vehicles.tanks) this.renderer.scene.remove(t.group);
    this.vehicles.tanks.length = 0; this.vehicles.riding = null;
    for (const c of this.mobs.creepers) this.renderer.scene.remove(c.group);
    this.mobs.creepers.length = 0;
    for (const f of this.mobs.fish) this.renderer.scene.remove(f.group);
    this.mobs.fish.length = 0;       // 鱼不存档：回岛/串门之后海里重新刷
    this.fires.clear(); this.challenge = this.createChallenge();
    this.fishing.clear(); // 浮标跟着旧场景一起收
    this.weather.clearParticles(); // 柳絮是场景内的粒子，换场景必须清干净
    this.trapSys.clear(); // 陷阱跟着旧世界一起作废
    this.fireworks?.clear();
    this.travelerSys.hide();
    this.wanderTrader.hide();
    this.csLocal.abort(); // 换场景就把比赛收掉（没在比赛里时是个空操作）
    if (this.csIsOnline) { this.csIsOnline = false; this.csOnline?.abort(); }
    this.world.clear(); this.chunkMeshes.clear();
  }

  /** 对着红焰大赛箱按 M：打开大赛面板（季节门禁与余额都在面板里显示） */
  private openArena(): void {
    if (this.arena?.active || this.csLocal.matchActive) { this.hud?.showMessage('比赛进行中，先把这场打完', 2); return; }
    this.arenaPanel?.open();
  }

  /** 打开联机房间面板（建房 / 加入） */
  private openCsRoom(): void {
    if (this.net?.getStatus() !== 'connected') { this.hud?.showMessage('没连上服务器，联机对战用不了', 2.5); return; }
    this.csRoomPanel?.open(this.net?.getName() ?? '');
    this.csRoomPanel?.setRoom(null);
  }

  /** 房间面板上的操作：建房 / 加入 / 开赛 / 退出 */
  private csRoomAction(action: CsRoomAction, code: string): void {
    const cs = this.csOnline!;
    if (action === 'create1') cs.create('1v1');
    else if (action === 'create3') cs.create('3v3');
    else if (action === 'join') {
      if (!/^\d{4}$/.test(code)) { this.hud?.showMessage('房间号是 4 位数字', 2); return; }
      cs.join(code);
    } else if (action === 'start') {
      if (this.coins < CS.FEE && !this.inventory?.infinite) { this.hud?.showMessage(`岛币不够，开赛每人 ${CS.FEE} 个`, 2.5); return; }
      cs.start();
    } else {
      cs.leave();
      this.csRoomPanel?.setRoom(null);
    }
  }

  private dropAt(id: number, n: number, x: number, y: number, z: number): void { spawnDrop({ scene: this.renderer.scene, drops: this.drops }, id, n, x, y + 0.5, z); }
  /** 电脑开机菜单里选了「植物大战僵尸」：先切到这台电脑的存档，再开面板（2026-12-13 用户定：一台电脑一份存档，
   *  新造的电脑打开是全新的）。电脑编号记在方块那格的 meta 里：没开过机的电脑还没有编号，第一次开机领一个新的；
   *  玩家更新后打开的第一台电脑把账号级的旧进度认领走，之后的都是全新的。
   *  只在自己的岛上能玩：别人电脑上的存档是别人的，访客改不了（以前访客能玩，赢了不存进度却照发 BOSS 奖励，能反复刷） */
  private openPvzOn(c: { x: number; y: number; z: number }): void {
    if (this.scene !== 'island') { this.hud?.showMessage('植物大战僵尸只能在自己的岛上、用自己的电脑玩', 3); return; }
    let serial = this.world.getMeta(c.x, c.y, c.z);
    if (!serial) { serial = this.saves.newComputer(); this.world.setMeta(c.x, c.y, c.z, serial); }
    const kind = this.saves.useComputer(serial);
    this.saveNow(); // 编号和这份存档的归属马上落盘，免得刚开机就刷新，这台电脑又变成新的
    this.pvz!.open(kind === 'fresh' ? '这是一台新电脑，进度从零开始' : kind === 'legacy' ? '这台电脑继承了你以前的进度' : undefined);
  }
  /** 存档统一走存档控制器（自动存/手动存/场景切换前存全在这条路上） */
  private saveNow(): void { this.saves.saveNow(); }
  private quitToMenu(): void { this.saveNow(); location.reload(); }
  /** 退出登录：先存档，再让服务器作废通行证，刷新回到登录界面（暂停菜单里那个低调的「退出登录」） */
  private logoutToLogin(): void { this.saveNow(); void logout().then(() => location.reload()); }
  private goHome(): void {
    if (this.challenge.active) { this.hud!.showMessage('挑战中不能回城，先完成挑战'); return; }
    const body = this.body!;
    this.survival!.wakeUp(body, this.spawn); this.vehicles.riding?.setPose(body.x, body.y, body.z, body.yaw);
    body.fellFrom = body.y; this.hud!.showMessage('嗖——回到重生点！');
  }
  /** 被风怪扔的球砸中（2026-12-19 用户定）：这是怪物打玩家，hurtPlayer 第三个参数传 true——先扣盔甲。
   *  沙球扣整 1 颗心；雪球扣半颗心，并且 3 秒内走路速度减半（借吃食物加速的那套倍率，把倍率改成 0.5；
   *  正在吃的加速会被它顶掉，3 秒后倍率回到 1） */
  private hitByBall(kind: number): void {
    const snow = kind === SNOW_BALL;
    const dmg = snow ? WIND.SNOW_DMG : WIND.SAND_DMG;
    const r = hurtPlayer(this.health!, dmg, true);
    if (r.hurt) {
      if (snow) {
        this.body!.speedBoostT = WIND.SNOW_SLOW.seconds;
        this.body!.speedBoostMult = WIND.SNOW_SLOW.mult;
      }
      this.hud?.showMessage(snow
        ? `雪球 · −${r.lost} 血 · 减速 ${WIND.SNOW_SLOW.seconds} 秒`
        : `沙球 · −${r.lost} 血`, 1.5);
    }
    if (r.died) this.respawn(snow ? '风雪怪的雪球' : '沙风怪的沙球');
  }
  private respawn(cause?: string): void {
    // 极限挑战里死掉：算这场失败，结算后送回大厅（不走本岛的死亡重生）
    if (this.scene === 'arena') { this.arena?.onPlayerDeath(); return; }
    // CS 大赛里中弹倒下：本小局出局，等下一小局复活（不重生、不回大厅）
    if (this.scene === 'cs') {
      if (this.csIsOnline) {
        // 联机版血量由服务端管，本地只把血顶回 1 点避免每帧重复判死
        if (this.health && this.health.hp <= 0) this.health.hp = 1;
        return;
      }
      this.csLocal.match.onPlayerDeath();
      return;
    }
    // 先结算佩戴的香囊，成功后留在当前场景，跳过回岛、挑战失败和普通重生。
    if (this.survival!.tryPouch(this.body!, this.spawn)) { this.saveNow(); return; }
    // 灵魂虚空里死掉/掉下去：先被拉回自己岛（读档+保背包），再在床边/复活点重生
    const field = this.fieldSurvival;
    const fatal = field && cause && this.health?.fatalHit;
    if (fatal) cause += `（剩 ${fatal.before} 血，受到 ${fatal.amount} 点伤害）`;
    if (this.scene === 'void') this.router.leaveVoid();
    const body = this.body!; this.challenge.onPlayerDeath(this.hud!);
    const wasRiding = this.vehicles.riding !== null;
    const keptRiding = wasRiding && !this.vehicles.stowOnDeath(this.inventory!);
    this.survival!.revive(body, this.spawn, field);
    this.skates.reset();
    const tank = keptRiding ? ' · 背包满，仍在坦克上' : wasRiding ? ' · 坦克已收回' : '';
    const guard = field ? ' · 保护 ' + SURVIVAL.RESPAWN_GUARD + ' 秒' : '';
    this.hud!.showMessage((cause ? '死因 · ' + cause : '你倒下了') + ' · 已重生' + guard + tank, 3);
  }
  private renderFrame(body: PlayerBody, dt = 0): void {
    const roll = cameraFallRoll(body.skateFallT);
    if (this.viewMode === 'third' && this.selfModel) {
      // 第三视角：相机角度固定在开局正面方向（锁定后不随玩家转身转），玩家转身只转模型
      // 于是镜头里能看到玩家转成侧面/背面；相机位置跟着玩家平移，不会让人出画面
      this.selfModel.group.visible = true;
      this.selfModel.group.position.set(body.x, body.y, body.z);
      this.selfModel.group.rotation.y = body.yaw; // 模型正面朝 -z，跟玩家实际朝向一致，转身照常转
      const active=!this.paused&&!this.panels.busy;
      this.selfModel.update(dt,this.inventory!.armor,active?Math.hypot(body.vx,body.vz):0,
        active && (this.controller.isDown('mine') || !!this.combat?.struck), body.skating);
      if (this.viewYaw === null) {
        this.viewYaw = body.yaw; // 首帧锁定相机朝向：展示玩家正面，之后不再随转身变
      }
      const fx = -Math.sin(this.viewYaw), fz = -Math.cos(this.viewYaw);
      const tx = body.x, ty = body.y + 1.0, tz = body.z;
      const camY = body.y + 1.35;
      let dist = 3.6;
      // 相机撞墙就拉近，别钻进方块里
      for (let d = 0.6; d <= dist; d += 0.25) {
        const bx = Math.floor(tx + fx * d), bz = Math.floor(tz + fz * d);
        if (isSolid(this.world.getBlock(bx, Math.floor(camY), bz)) || isSolid(this.world.getBlock(bx, Math.floor(body.y + 0.9), bz))) {
          dist = Math.max(0.35, d - 0.35);
          break;
        }
      }
      this.renderer.updateCameraLookAt(tx + fx * dist, camY, tz + fz * dist, tx, ty, tz, roll);
    } else {
      if (this.selfModel) this.selfModel.group.visible = false;
      this.renderer.updateCamera(body.x, body.y + PLAYER.EYE, body.z, body.yaw + cameraYawSway(body.swayT, body.swayPhase), body.pitch, roll);
    }
    this.renderer.skates.update(dt, body, this.viewMode === 'third' && this.renderer.quality.tier !== 'low' && !this.paused && !this.panels.busy);
    updateFallen(this.renderer.scene, dt);
    this.renderer.render(); this.controller.endFrame();
  }
  private tick(dt: number): void {
    if (!this.started) { this.renderer.render(); return; }
    this.saves.autosave(dt);
    this.router.tickPendingHall(dt);
    if (this.controller.take('save')) { this.saveNow(); this.hud!.showMessage('进度已保存 ✓', 1); this.tutorial.mark('save'); }
    const body = this.body!, health = this.health!, hud = this.hud!, panel = this.panel!;
    // 面板/暂停时必须解锁鼠标，不然指针被锁着，界面上的按钮根本点不到
    if (this.panels.busy || this.paused) { this.mouseLook?.exit(); this.touch?.cancelLook(); }
    if (this.panels.handleFrame(dt, this.controller)) { this.renderFrame(body, dt); return; }
    if (this.controller.take('pause')) { this.paused = !this.paused; hud.setPaused(this.paused, this.scene); }
    if (this.paused && this.controller.take('quit')) this.quitToMenu();
    if (!this.paused && this.controller.take('inventory')) { panel.open(this.slot); this.tutorial.mark('inventory'); }
    if (!this.paused && this.controller.take('guide')) this.guide.show();
    if (!this.paused && this.controller.take('book')) { this.book.open(); this.tutorial.mark('book'); }
    if (!this.paused && this.controller.take('board')) this.boardPanel?.toggle('board'); // T 大厅留言板
    if (!this.paused && this.controller.take('mail')) this.boardPanel?.toggle('mail');   // V 我的信箱
    if (this.controller.take('settings')) this.settingsPanel?.toggle();  // B 设置（暂停时也能开）
    if (!this.paused) {
      if (this.controller.take('hall')) {
        if (this.scene === 'hall') this.router.leaveHall();
        else if (this.scene === 'void') this.router.leaveVoid(); // 虚空里按 H 也是回家
        else if (this.scene === 'arena') this.arena?.abort(); // 比赛里按 H = 放弃（不退报名费）
        else if (this.scene === 'cs') {
          this.csLocal.closeShop();
          if (this.csIsOnline) { this.csIsOnline = false; this.csOnline?.abort(); }
          else this.csLocal.abort();
          this.router.enterHall();
        }
        else this.router.enterHall();
      }
      if (this.controller.take('give')) {
        if (this.visitSync.active) this.givePanel?.open();
        else hud.showMessage('身边没有人可以收礼物', 2);
      }
      if (this.controller.take('chat')) {
        if (this.visitSync.active) this.chatPanel?.open();
        else hud.showMessage('身边没有人，说了也听不见', 2);
      }
      this.survival!.toggleHungerKey();
      if (this.controller.take('toggleView')) this.toggleView();
      if (this.controller.take('respawn')) this.goHome();
      this.day.update(dt, this.renderer); this.worldCycles.update(dt, this.world);
      // 先按新日期更新两位 NPC，再响应 M。只消费按下事件，快速点按也能对话。
      this.travelerSys.tick(dt);
      this.wanderTrader.tick(dt, this.travelerSys.position);
      this.travelerSys.tryTalk();
      this.wanderTrader.tryTalk();
      // 夜视（吃夜光蓝菇）与 CS 开枪都把世界临时提到大白天亮度，效果过后自动回到昼夜
      const vision = this.health!.isNightVision || this.csLocal.lightT > 0;
      this.renderer.setDaylight(vision ? 1 : this.day.daylight());
      // 局部天光：封闭洞穴/无窗室内完全没光（角色、怪物也一起黑），有窗/洞口按距离透一点光
      const openness=this.world.skyLightAt(body.x,body.y+PLAYER.EYE,body.z)/15;
      this.renderer.setLocalLight(vision ? 1 : openness);
      this.renderer.air.update((this.scene==='island'||this.scene==='visit')&&openness>.55&&!body.headInWater,
        this.renderer.clock.value,body.x,body.y,body.z,this.day.daylight(),seasonOf(this.day.date),this.renderer.quality.tier);
      this.world.tickSpores(dt, (x, y, z, plantId) => {
        const mushroom = PLANT_TO_MUSHROOM[plantId];
        if (mushroom) this.world.setBlock(x, y, z, mushroom);
      });
      this.world.tickTea(dt);
      body.driving = this.vehicles!.riding !== null; body.skating = wearingSkates(this.inventory!.armor);
      body.glassBag = this.inventory!.armor[WAISTBAG_SLOT]?.id === BAG_GLASS;
      // 视角要在算物理前加进朝向，移动方向才跟视线一致：PC 走鼠标，手机走视角板
      this.mouseLook?.applyTo(body);
      this.touch?.applyLookTo(body);
      const pev = stepPhysics(body, this.world, this.controller, dt);
      this.trapSys.updateTraps(dt, body); // 柳条陷阱：踩上就困住 3 秒，到点自毁
      // CS 大赛：阵亡后本小局只能看着（钉在原地等下一小局）
      if (this.scene === 'cs' && (this.csIsOnline ? this.csOnline!.down : this.csLocal.localDown)) {
        body.x = this.csLocal.downX; body.z = this.csLocal.downZ;
        body.vx = 0; body.vz = 0;
      }
      const skateMessage = this.skates.update(body, this.inventory!.armor, dt, pev.horizontalDistance > 0);
      if (skateMessage) hud.showMessage(skateMessage, 1.5);
      // 火先烧这一帧（蔓延/烧完），再判定玩家踩没踩火、按红火/灵火不同节奏扣血
      this.fires.update(dt, this.world);
      const onFire = this.fires.fireAt(body.x, body.y, body.z);
      body.fireId = onFire === 'blue' ? 2 : onFire === 'red' ? 1 : 0;
      this.survival!.tickVitals(dt, body, pev.fallDistance, this.fieldSurvival);
      // 竞技场「星空的世界」：掉下台面不判死，直接把人捞回台子中央
      if (this.scene === 'arena' && this.arena?.kind === 'void' && body.y < ARENA.FLOOR_Y - ARENA.FALL_RESET) {
        body.x = VOID_ARENA_SPAWN.x; body.y = VOID_ARENA_SPAWN.y; body.z = VOID_ARENA_SPAWN.z;
        body.vx = body.vy = body.vz = 0; body.fellFrom = body.y;
        hud.showMessage('掉下去啦，被拉回台面', 1.5);
      } else if (body.y < VOID_Y) this.respawn('坠出世界');
      const cp = Math.cos(body.pitch), dx = -Math.sin(body.yaw) * cp, dy = Math.sin(body.pitch), dz = -Math.cos(body.yaw) * cp;
      const mob = this.mobs.rayHit(body.x, body.y + PLAYER.EYE, body.z, dx, dy, dz, PLAYER.REACH);
      const hit = pick(this.world, body), waterHit = pickWater(this.world, body);
      const blockDist = hit?.t ?? Infinity; // 比较表面距离，不能隔着墙角出拳
      const riding = this.vehicles.riding !== null;
      this.vehicles.update(dt, this.world, body, this.controller, this.inventory!, hud,
        Math.min(blockDist, mob?.dist ?? Infinity), this.slot, () => this.hud!.refreshHotbar(this.inventory!, this.slot));
      // 手持枫叶飞刀时 P 是甩飞刀（一次性），手持鱼竿时 P 全归钓鱼，手持沙球/雪球时 P 是扔球，其余情况才是扔药水
      // （钓鱼每帧都要问到：换了手/骑上载具时它自己把鱼线收走，骑载具时不接 P）
      const knifeHandled = !riding && this.knife!.handleInput(this.controller, this.inventory!, this.slot, body, hud);
      const fishingHandled = this.fishing.handleInput(this.controller, this.inventory!, this.slot, body, hud, this.world, riding);
      const potionHandled = knifeHandled || fishingHandled
        || (!riding && this.balls.handleInput(this.controller, this.inventory!, this.slot, body, hud))
        || (!riding && this.potions.handleInput(this.controller, this.inventory!, this.slot, body, hud, hit, this.highlight));
      // 近战遮挡和怪物用同一套射线（attackRange.meleeRayBlocked）：只看实心方块，不能隔着墙出拳；门、牌子、花草
      // 点得到但不是实心，不挡近战。以前这里拿挖掘用的拾取射线比距离，隔着开着的门 / 花草打不到怪，怪却能挠人
      // （2026-12-26 用户定：双方采用一致的近战遮挡判定）
      const aimed = mob && !meleeRayBlocked(this.world, body.x, body.y + PLAYER.EYE, body.z, dx, dy, dz, mob.dist) ? mob : null;
      const target = !potionHandled && !riding ? aimed : null;
      const hpBefore = target?.mob.hp ?? 0;
      this.playerActions!.advanceTool(dt);
      this.combat!.update(target, body, dt, (a) => this.survival!.useAnimal(a), (animal) => this.survival!.useAnimalRope(animal));
      if (target) {
        this.highlight.visible = false; this.playerActions!.cancelMining();
        if (hpBefore > target.mob.hp) {
          this.meters.hit(hpBefore - Math.max(0, target.mob.hp));
          if (target.mob.dead && 'fullHp' in target.mob) this.guide.victory();
        }
      } else if (!potionHandled) {
        if (hit) { this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); this.highlight.visible = true; }
        else this.highlight.visible = false;
        if (riding) this.playerActions!.cancelMining();
        else this.playerActions!.updateMining(dt, hit?.x ?? null, hit?.y ?? null, hit?.z ?? null, waterHit);
      }
      this.playerActions!.placeItem(hit, body);
      if (!riding && this.controller.take('door')) {
        if (!this.playerActions!.tryMeatMagic() && hit) this.playerActions!.useBlock(hit.x, hit.y, hit.z);
      }
      // 误伤：岛主开了开关且同屏有人时，出拳打到对面小人就发「visit.hit」（伤害由对面自己结算）
      this.pvpHitCooldown = Math.max(0, this.pvpHitCooldown - dt);
      if (this.visitPerm?.friendly && this.visitSync.active && this.pvpHitCooldown <= 0 && this.controller.isDown('mine')
        && this.visitSync.hitPeer(body, dx, dy, dz, PVP.HIT_DISTANCE)) {
        this.pvpHitCooldown = PVP.HIT_COOLDOWN;
        this.net?.sendVisitHit();
        hud.showMessage('打到对方啦！', 0.8);
      }
      this.survival!.eatKey(body); this.slot = this.survival!.hotbarKeys(this.slot);
      this.tutorial.frame(body); // 教程：走没走够、转没转够每帧查（其余步骤靠事件打钩）
      // 灵魂传送门穿越 + 虚空幽灵鬼补货（含传送冷却），都在路由的 voidTick 里
      this.router.voidTick(dt, body);
      if (this.scene === 'island' || this.scene === 'void' || this.scene === 'arena') {
        // 虚空里 mobs 只更新已有的怪（spawn 的地面探测在虚空全落空，不会乱刷）
        this.mobs.update(dt, body.x, body.y, body.z, this.scene === 'island' && this.day.time >= DAY.NIGHT_FROM, this.day.time, this.fieldSurvival);
      }
      this.potions.update(dt, this.world); this.knife!.update(dt, this.world);
      // 沙球 / 雪球往前飞；风怪扔的砸中玩家时结算扣血和减速（放在 mobs.update 后面：怪刚举的「扔球」旗子这一帧就扔出去）
      this.balls.update(dt, this.world, body, (kind) => this.hitByBall(kind));
      this.fishing.update(dt, body);
      this.fireworks!.update(dt);
      if (this.scene === 'cs') this.csLocal.tick(dt, body);
      this.mobs.calmStars = health.isCleanse; // 春卷/甜饼的负面豁免期间星空尸不主动
      this.weather.snowTick(dt, body);
      this.weather.fluffTick(dt, body);
      this.visitAvatar.update(dt, body.x, body.z);
      this.visitSync.update(dt, body, this.appearance.character, this.day.time);
      // CS 大赛里禁止捡方块：地上的东西一律不吸（场上本来也不该有掉落物）
      if (this.scene !== 'cs') this.drops = this.pickup!.update(dt, body);
      if (this.scene === 'island') this.challenge.update(dt, body, this.inventory!, hud);
      if (this.scene === 'arena') this.arena!.update(dt, body);
      if (this.scene !== 'hall') this.router.streamChunks(2);
      this.chunkMeshes.rebuildDirty(this.world); this.world.updateFurnaces(dt);
      hud.refreshHotbar(this.inventory!, this.slot);
      this.meters.target(aimed, this.mobs, body);
      this.meters.gearState(this.inventory!, this.slot, body, health);
      this.guide.update(dt, this.world, body, this.scene === 'island', this.book.progressCount, this.inventory!.armor.filter(Boolean).length);
      hud.update(dt, health.hp, health.oxygen, this.hunger!.value);
    }
    this.renderFrame(body, dt);
  }
}

