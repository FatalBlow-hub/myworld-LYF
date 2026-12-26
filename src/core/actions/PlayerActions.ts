/** 玩家对方块做的事 — 挖掘进度 / 放置 / 使用（门箱炉/工作台/染色台/床）/ 拆容器撒货 / 隐藏配方。
 *  留在 core 层是因为这些动作会直接开 UI 面板（工作台、染色台），按依赖铁律下层不能反向依赖 ui。 */

import * as THREE from 'three';
import { BLACK_PICK, ENDLESS_PICK, GOLDEN, HASTE, ISLAND, PLAYER, RUBBER_DROP, SEASON_FOOD, SNOWFLAKE_DROP, STACK_MAX, VisitPerm } from '../../config';
import { FireSystem } from '../../entities/objects/Fire';
import { ItemDrop } from '../../entities/objects/ItemDrop';
import { DropSink, spawnDrop } from '../../entities/objects/drops';
import { BlockHit, mine, place, placeSeaweed, plantBerry, plantCarrot, plantSeed, plantTea, pourWater, useDoor } from '../../interact/BlockPicker';
import { scoopBucket } from '../../interact/LiquidBuckets';
import { Controller } from '../../player/motion/Controller';
import { Inventory } from '../../player/Inventory';
import { PlayerBody, collidesAABB } from '../../player/motion/Physics';
import type { SceneMode } from '../Game';
import { ContainerPanel } from '../../ui/panels/Container';
import { DyePanel } from '../../ui/panels/DyePanel';
import { Hud } from '../../ui/hud/Hud';
import { Panel } from '../../ui/panels/Panel';
import { RecipeBook } from '../../ui/panels/RecipeBook';
import {
  AIR, ARENA_BOX, BAMBOO, BLACK_PICKAXE, BLOCKS, BOTTLE_WATER, BUCKET, BUY_BOX, CARROT, CHALLENGE_DOOR, CHALLENGE_HOUSE, CHALLENGE_STONE, CHEM_DECOMP, CRAFTING_TABLE,
  DIRT, DYE_TABLE, DYEABLE_CARPETS, COMPUTER, ENDLESS_BLOCK, ENDLESS_PICKAXE, FIRESTARTER_IDS, FOOD_TABLE, FRUIT_LEAF_IDS, FRUIT_OF_LEAF, GLASS_BOTTLE, GLASS_BUCKET, GRASS, HYDROGEN, ICE, ICE_CREAM_MACHINE, IRON_NUGGET,
  isSolid, LEAVES, MAPLE_LEAF, MELON_SEED, MELON_STAGE1, PETAL_SAKURA, PUMPKIN_SEED, PUMPKIN_STAGE1, RAW_MEAT, SLOW_NET, WILLOW_LEAVES,
  RICE_GRAIN, RUBBER, SAND, SAPLING_IDS, SEAWEED, SNOW, SNOWFLAKE, SOUL_CHEST, SOUL_FIRESTARTER, SPECIES_BY_SAPLING, STAR_DYE_TABLE, STAR_TABLE, STICK, LIQUID_FILL,
  TANK, TRAP_BLOCK_IDS, VENDING_BLACK, VENDING_DRINK, VENDING_SPECIAL, VENDING_STORE, VISIT_LIST_BLOCKS, WATER_BUCKET, WILLOW_TRAP, WOOD,
  BEAD_IDS, BEAD_FIREWORK, TEA_LEAF, BERRY_BLOCKS, BERRY_SEED_SPROUT, BLIND_BOX,
  dropCountOf, isBed, isChest, isDoor, isFurnace, Slots,
} from '../../world/blocks/Block';
import { GOLD_CHEM_DECOMP, GOLD_DYE_TABLE, GOLD_PICKAXE, ICE_MOLECULE } from '../../world/recipes/GoldenItems';
import { bambooAbove } from '../../world/terrain/bamboo';
import { ignitePortal } from '../../world/maps/Portal';
import { SPORE_GROW_SECONDS, SPORE_IDS, SPORE_TO_PLANT } from '../../world/terrain/mushrooms';
import { metaFromYaw } from '../../world/recipes/Shapes';
import { World } from '../../world/World';
import { seasonOf } from '../loops/Calendar';
import { DayCycle } from '../loops/DayCycle';
import { isFruitInSeason } from '../loops/SeasonRules';

export interface PlayerActionDeps {
  world: World;
  controller: Controller;
  scene: THREE.Scene;
  hud: Hud;
  panel: Panel;
  container: ContainerPanel;
  dyePanel: DyePanel;
  inventory: Inventory;
  /** 快捷栏选到哪格（只读） */
  slot: () => number;
  book: RecipeBook;
  day: DayCycle;
  /** 当前掉落物列表（会被整体替换，所以用 getter） */
  drops: () => ItemDrop[];
  /** 点火/烧火系统（放打火石用） */
  fires: FireSystem;
  /** 把坦克放到地上当载具（指着的格子放得下才行） */
  parkTank: (hit: BlockHit) => boolean;
  /** L 盖挑战房：指着 5×5 平地才盖得起来 */
  buildChallenge: (hit: BlockHit | null) => boolean;
  /** M 按挑战门：交门票进屋开打 / 免费出来 / 打架中不开门 */
  useChallengeDoor: (x: number, y: number, z: number) => void;
  /** 挖穿了挑战房的哪一格：整间收走（返回 true = 那一格确实属于盖好的挑战房）；doneMsg = 收完喊的话 */
  takeChallengeHouse: (x: number, y: number, z: number, doneMsg: string) => boolean;
  /** 睡过的床设成重生点 */
  setBedSpawn: (x: number, y: number, z: number) => void;
  /** DIY 手册是不是集齐了（集齐解锁隐藏配方） */
  bookFull: () => boolean;
  /** 当前所在岛屿的专属水果 ID（只有站在自己的岛或岛主岛才返回水果 ID，否则返回 null） */
  islandFruit: () => number | null;
  /** 当前好友岛的访客挖掘权限（在好友岛时返回 VisitPerm，自己岛或随机陌生岛返回 null） */
  visitPerm?: () => VisitPerm | null;
  /** 玩家身体（读挖掘加速之类的临时状态用） */
  body?: () => PlayerBody;
  /** 现在是不是站在大厅里（大厅是公共区域，方块禁挖禁放） */
  inHall: () => boolean;
  /** 当前场景（美食工作台只允许 island / visit） */
  sceneMode: () => SceneMode;
  /** 对着售卖机按 M：打开对应货架（special = 特殊物品售卖机，drink = 饮料售卖机） */
  openShop: (kind: 'special' | 'drink' | 'store' | 'black') => void;
  /** 对着收购箱按 M：打开收购界面 */
  openBuyBox: () => void;

  /** 手里拿的是盲盒就打开一个（流浪商人卖的，2026-12-26）；开没开返回给调用方 */
  openBlindBox: () => boolean;
  /** 对着红焰大赛箱按 M：打开大赛面板（极限季节挑战 / CS 大赛） */
  openArena: () => void;
  /** 手持柳条陷阱按 L：先选伪装成什么方块，再落地 */
  openTrapPicker: (hit: BlockHit) => void;
  /** 放下彩珠礼花：在世界坐标处炸一束烟花（无伤害） */
  launchFirework: (x: number, y: number, z: number) => void;
  /** 对着电脑方块按 M：开机进游戏菜单——「躲避 TNT」/「植物大战僵尸」（x,y,z 是电脑坐标：双人配对用，植物大战僵尸也按它认出是哪一台电脑） */
  openComputer: (x: number, y: number, z: number) => void;
  /** 教程埋点：动作真做成了才发（'dig'挖掉/'place'放出/'door'开关门/'sleep'睡着） */
  onEvent?: (name: string) => void;
}

export class PlayerActions {
  /** 正在挖的格子 key 和进度（按住 P 攒进度） */
  mineKey = '';
  mineProgress = 0;
  private pickaxeCooldown = 0;

  constructor(private d: PlayerActionDeps) {}

  /** 美食工作台只能在自由岛用：大赛（cs）/极限挑战（arena）/灵魂虚空/大厅都不行 */
  private benchAllowed(): boolean {
    const s = this.d.sceneMode();
    return s === 'island' || s === 'visit';
  }

  /** 校验访客在好友岛上是否允许挖该方块（true = 允许挖） */
  private canVisitorMine(blockId: number): boolean {
    const perm = this.d.visitPerm?.() ?? null;
    if (!perm) return true;
    const ownerFruit = this.d.islandFruit();
    const isFruitRelated = blockId === LEAVES || FRUIT_LEAF_IDS.includes(blockId) || (ownerFruit !== null && blockId === ownerFruit);
    if (perm.mode === 'none') {
      return perm.fruitException ? !isFruitRelated : false;
    }
    if (perm.mode === 'all') {
      return perm.fruitException ? isFruitRelated : true;
    }
    // list 模式：树叶、果树树叶、南瓜、西瓜、小麦（RICE_MATURE 那一系列）、胡萝卜、岛主的水果
    // （果树树叶也要能挖：外岛规则——果树树叶正常掉对应果实）
    return VISIT_LIST_BLOCKS.has(blockId) || FRUIT_LEAF_IDS.includes(blockId)
      || (ownerFruit !== null && blockId === ownerFruit);
  }

  /** 掉落物归宿（每次现取，列表可能被换掉） */
  private get sink(): DropSink {
    return { scene: this.d.scene, drops: this.d.drops() };
  }

  /** 中断挖掘进度（攻击活物、开坦克时调用） */
  cancelMining(): void {
    this.mineKey = '';
    this.mineProgress = 0;
    this.d.hud.setProgress(0);
  }

  advanceTool(dt: number): void {
    this.pickaxeCooldown = Math.max(0, this.pickaxeCooldown - dt);
  }

  /** 按住 P 挖方块：指着一个方块攒进度，攒满才掉；拿着铁桶指到水 = 盛水 */
  updateMining(dt: number, hitX: number | null, hitY: number | null, hitZ: number | null, waterHit: BlockHit | null): void {
    const { controller, hud, world, inventory } = this.d;
    if (!controller.isDown('mine')) {
      this.cancelMining();
      return;
    }
    if (this.d.inHall()) {
      this.cancelMining();
      hud.showMessage('大厅是公共区域，不能挖方块', 1.5);
      return;
    }
    // 拿着液体容器，指线上碰到液体 = 盛起来：水用铁桶或玻璃瓶；泽液铁桶/玻璃桶/玻璃瓶都行，同种最多装满不混装
    const held = inventory.hotbar[this.d.slot()];
    const wantsLiquid = held && (held.id === BUCKET || held.id === GLASS_BUCKET || held.id === GLASS_BOTTLE || held.id in LIQUID_FILL);
    if (wantsLiquid && waterHit) {
      if (controller.take('mine')) scoopBucket(world, inventory, this.d.slot(), waterHit, (text) => hud.showMessage(text));
      this.cancelMining();
      return;
    }
    if (hitX === null) {
      this.cancelMining();
      return;
    }
    const id = world.getBlock(hitX!, hitY!, hitZ!);
    if (!this.canVisitorMine(id)) {
      this.cancelMining();
      hud.showMessage('访客权限不允许挖这个方块');
      return;
    }
    const key = `${hitX},${hitY},${hitZ}`;
    if (key !== this.mineKey) {
      this.mineKey = key;
      this.mineProgress = 0;
    }
    const hardness = BLOCKS[id].hardness;
    if (!Number.isFinite(hardness)) return; // 基岩挖不动
    const creative = inventory.infinite;
    // 2026-12-18 用户定：镐必须放装备栏第 3 格才生效，拿在手上（快捷栏）不再生效
    const weapon = inventory.weapon;
    const goldPickaxe = weapon?.id === GOLD_PICKAXE;
    if (goldPickaxe && this.pickaxeCooldown > 0) return;
    const blackPick = weapon?.id === BLACK_PICKAXE;
    const endlessPick = weapon?.id === ENDLESS_PICKAXE;
    // 挖掘加速（水果拼盘那 6 秒）：倍率叠在镐子上
    const haste = this.d.body && this.d.body().hasteT > 0 ? HASTE.MULT : 1;
    const pickSpeed = endlessPick ? ENDLESS_PICK.SPEED : goldPickaxe ? GOLDEN.PICKAXE_SPEED : blackPick ? BLACK_PICK.SPEED : 1;
    const speed = pickSpeed * haste;
    this.mineProgress += creative ? hardness : dt * speed;
    hud.setProgress(this.mineProgress / hardness);
    if (this.mineProgress >= hardness) {
      if (isChest(id) || isFurnace(id)) this.spillContainer(hitX!, hitY!, hitZ!);
      // 竹子在挖断前先数一下上面还接着几节：断了下半截没支撑，整根会跟着倒，这些照数进包
      const bambooFallen = id === BAMBOO ? bambooAbove(world, hitX!, hitY!, hitZ!) : 0;
      // 电脑的编号记在这一格的 meta 里，下面 mine 会把这格清空：先读出来，挖下来的才是原来那一台（它上面的存档按编号各存各的）
      const pc = id === COMPUTER ? world.getMeta(hitX!, hitY!, hitZ!) : 0;
      const drop = mine(world, { x: hitX!, y: hitY!, z: hitZ!, nx: 0, ny: 0, nz: 0 });
      // 挑战房整间收（2026-12-13 用户定）：挖到的是盖好的挑战房，挖穿一块整间就拆完，还一个「挑战房」道具；
      // 不再一块一块掉挑战石/挑战门（散放的挑战石/挑战门照旧一块一块挖、掉自己）。
      // 要在 mine 之后问：那一格已经变成空气了，按坐标认它原来属于哪间房
      const packed = (id === CHALLENGE_STONE || id === CHALLENGE_DOOR)
        && this.d.takeChallengeHouse(hitX!, hitY!, hitZ!, creative ? '挑战房整间拆掉了' : '挑战房整间收进背包了！');
      // 树冠按季节给你东西：夏天攒樱花花瓣、秋天攒枫叶，春天/冬天还是掉树叶本体（2026-10-27 设定）
      // 柳树四季常青不换装（2026-10-31 设定）：夏秋挖它不掉花瓣/枫叶，照常掉柳叶本体
      const season = seasonOf(this.d.day.date);
      const canopy = id === LEAVES || id === WILLOW_LEAVES || id in FRUIT_OF_LEAF;
      const seasonCanopy = canopy && id !== WILLOW_LEAVES;
      // 夏秋挖树冠：树叶本体照样掉，另有 12.5% 概率额外掉樱花花瓣/枫叶（2026-11-04 设定）
      const seasonPick = seasonCanopy && Math.random() < SEASON_FOOD.PETAL_CHANCE
        ? (season === 'summer' ? PETAL_SAKURA : season === 'autumn' ? MAPLE_LEAF : AIR) : AIR;
      // 柳条陷阱：挖掉不返还伪装方块，而是把陷阱本体收回去（设定原文）
      const wasTrap = TRAP_BLOCK_IDS.includes(id);
      if (wasTrap && !creative) {
        inventory.add(WILLOW_TRAP, 1);
        hud.showMessage('挖掉一个柳条陷阱');
      }
      if (seasonPick !== AIR && !creative) {
        inventory.add(seasonPick, 1);
        hud.showMessage(`叶子里藏着一片${BLOCKS[seasonPick].cn}！`);
      }
      // 无尽方块、电脑、莓果和退回的种籽：装不下的部分留在原地，电脑保留存档编号。
      if (!wasTrap && drop !== AIR && !creative) {
        const count = packed ? 1 : dropCountOf(id);
        const keep = drop === ENDLESS_BLOCK || drop === COMPUTER || id in BERRY_BLOCKS;
        const take = keep ? Math.min(count, inventory.roomFor(drop)) : count;
        if (take > 0) inventory.add(packed ? CHALLENGE_HOUSE : drop, take, undefined, pc);
        if (take < count) {
          spawnDrop(this.sink, drop, count - take, hitX! + 0.5, hitY! + 0.5, hitZ! + 0.5, pc);
          hud.showMessage(`背包满了，${BLOCKS[drop].cn}×${count - take} 掉在地上`, 3);
        }
      }
      // 冬季挖树冠：12.5% 掉一颗红/黄/蓝装饰珠子（设定：挖桦树叶掉，现用普通树叶代替）
      if (canopy && season === 'winter' && !creative && Math.random() < SEASON_FOOD.BEAD_CHANCE) {
        const beadId = BEAD_IDS[Math.floor(Math.random() * BEAD_IDS.length)];
        inventory.add(beadId, 1);
        hud.showMessage(`叶子里藏着一颗${BLOCKS[beadId].cn}！`);
      }
      // 冬季挖带细雪的树冠：普通树叶 15% / 柳树叶 12.5% 额外掉一朵雪花（2026-10-31 设定柳树冬天枝条挂细雪）
      if ((id === LEAVES || id === WILLOW_LEAVES) && season === 'winter' && !creative
        && Math.random() < (id === LEAVES ? SEASON_FOOD.BIRCH_SNOWFLAKE_CHANCE : SEASON_FOOD.WILLOW_SNOWFLAKE_CHANCE)) {
        inventory.add(SNOWFLAKE, 1);
        hud.showMessage('树叶里藏着一朵雪花！');
      }
      // 挖普通树叶的杂项：10% 概率掉 1 个木棍（2026-10-28 起普通树不再掉水果，水果只能从果树来）
      if (id === LEAVES && !creative && Math.random() < ISLAND.LEAF_STICK_CHANCE) {
        inventory.add(STICK, 1);
      }
      this.d.onEvent?.('dig'); // 教程：真挖掉了才算
      if (bambooFallen > 0 && !creative) inventory.add(BAMBOO, bambooFallen);
      // 砍树额外掉橡胶：每挖掉一块木头掷一次骰子，中了掉 1~2 个
      if (id === WOOD && !creative && Math.random() < RUBBER_DROP.CHANCE) {
        const n = RUBBER_DROP.MIN + Math.floor(Math.random() * (RUBBER_DROP.MAX - RUBBER_DROP.MIN + 1));
        inventory.add(RUBBER, n);
        hud.showMessage(`树干里蹦出 ${n} 块橡胶！`);
      }
      // 挖树叶掉水果：只果树树叶按自己的品种掉（15%，果子本来就挂在叶子上）；
      // 普通树叶不再掉水果（2026-10-28 设定：普通树掉落与果树分开，改掉木棍杂项）
      // 外岛（随机岛/好友岛）同样生效：果树品种固定，只有到对应季节才掉（桃子春、苹果/梨夏、橘子/柿子秋）
      if (id in FRUIT_OF_LEAF) {
        const fruitId = FRUIT_OF_LEAF[id];
        const chance = ISLAND.FRUIT_LEAF_CHANCE;
        const inSeason = fruitId !== null && isFruitInSeason(fruitId, seasonOf(this.d.day.date));
        if (fruitId !== null && inSeason && Math.random() < chance) {
          spawnDrop(this.sink, fruitId, 1, hitX! + 0.5, hitY! + 0.5, hitZ! + 0.5);
        }
      }
      // 挖雪地偶尔掉一朵雪花（设定：每块雪 0.1%）；冬季岛满地是雪，看运气
      if (id === SNOW && !creative && Math.random() < SNOWFLAKE_DROP.CHANCE) {
        inventory.add(SNOWFLAKE, 1);
        hud.showMessage('雪地里挖到一朵雪花！', 3);
      }
      if (goldPickaxe) this.pickaxeCooldown = GOLDEN.PICKAXE_COOLDOWN;
      // 黑色木镐：每挖掉一个方块记 1 点耐久，挖满 30 个就散架（创造模式不磨）
      if (blackPick && !creative) {
        const cur = inventory.weapon;
        if (cur?.id === BLACK_PICKAXE) {
          cur.durability = (cur.durability ?? BLACK_PICK.USES) - 1;
          if (cur.durability <= 0) {
            inventory.armor[2] = null;
            hud.showMessage('黑色木镐挖满 30 个方块，坏掉了', 3);
          }
        }
      }
      this.cancelMining();
    }
  }

  /** L = 放：普通方块放旁边；稻粒种水面、水草种水底、水桶倒水这些特殊物品走自己的路；盲盒按 L 就地打开 */
  placeItem(hit: BlockHit | null, body: PlayerBody): void {
    const { controller, world, inventory, hud } = this.d;
    if (!controller.take('place')) return;
    // 盲盒不是方块：拿着按 L 就打开，不用对着什么东西，大厅里、朋友岛上也能开——所以排在「大厅不能放方块」前面
    if (inventory.hotbar[this.d.slot()]?.id === BLIND_BOX) { this.d.openBlindBox(); return; }
    if (!hit) return;
    if (this.d.inHall()) {
      hud.showMessage('大厅是公共区域，不能放方块', 1.5);
      return;
    }
    const perm = this.d.visitPerm?.() ?? null;
    if (perm && perm.place !== true) {
      hud.showMessage('访客不允许放置方块');
      return;
    }
    const stack = inventory.hotbar[this.d.slot()];
    if (stack?.id === FOOD_TABLE && !this.benchAllowed()) {
      hud.showMessage('美食工作台只能在自由岛上用');
      return;
    }
    const spend = () => {
      if (!inventory.infinite) {
        stack!.count--;
        if (stack!.count <= 0) inventory.hotbar[this.d.slot()] = null;
      }
    };
    if (!stack) {
      hud.showMessage('手里是空的，先挖点方块吧');
    } else if (stack.id === SLOW_NET) {
      // 减速网（2026-11-01 设定）：要 3×3 平整空地才铺得下，铺上去之后怪走进范围就慢一半
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      let ok = true;
      for (let dx = -1; dx <= 1 && ok; dx++) {
        for (let dz = -1; dz <= 1 && ok; dz++) {
          if (!isSolid(world.getBlock(x + dx, y - 1, z + dz))) { hud.showMessage('要 3×3 全是实地才能铺减速网'); ok = false; break; }
          if (world.getBlock(x + dx, y, z + dz) !== AIR) { hud.showMessage('网上面 3×3 要全空，草和水都不能有'); ok = false; break; }
        }
      }
      if (ok) {
        world.setBlock(x, y, z, SLOW_NET);
        spend();
        hud.showMessage('减速网铺好了，怪踩进这一片就慢半');
      }
    } else if (stack.id === WILLOW_TRAP) {
      // 柳条陷阱：先挑伪装（沙子/雪块/草方块/泥土/圆石），选完才落地
      this.d.openTrapPicker(hit);
    } else if (stack.id === BEAD_FIREWORK) {
      // 彩珠礼花：放下就炸开一束红黄蓝烟花，纯装饰不伤人
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      world.setBlock(x, y, z, AIR);
      this.d.launchFirework(x + 0.5, y + 0.5, z + 0.5);
      spend();
      hud.showMessage('彩珠礼花炸开了！');
    } else if (FIRESTARTER_IDS.includes(stack.id)) {
      const blue = stack.id === SOUL_FIRESTARTER;
      // 灵魂打火石先试传送门：点火点在灵魂蓝木门框内腔里就把门框点亮
      if (blue && ignitePortal(world, hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz)) {
        hud.showMessage('灵魂传送门点亮了！走进去就能到灵魂虚空', 3);
        return;
      }
      const lit = this.d.fires.ignite(world, hit, blue ? 'blue' : 'red');
      hud.showMessage(lit ? (blue ? '灵火点燃了，蓝火会烧15秒' : '点燃红火，会烧10秒') : '要对着实地方块旁边的空格点火');
    } else if (stack.id === RICE_GRAIN) {
      // 稻粒不是方块：往水里播种，根要泡在水里才种得下
      if (plantSeed(world, hit)) spend();
      else hud.showMessage('稻谷要种在水面上');
    } else if (stack.id === CARROT) {
      // 胡萝卜不是方块：种在草地或泥土上
      if (plantCarrot(world, hit)) spend();
      else hud.showMessage('胡萝卜要种在草地上或泥土上');
    } else if (stack.id === TEA_LEAF) {
      // 茶叶也能种回地里：先长成茶苗，50 秒变中苗，再 190 秒长成茶草
      if (plantTea(world, hit)) {
        spend();
        hud.showMessage('茶叶种下了，50 秒长成中苗，再过 190 秒长成茶草', 3);
      } else hud.showMessage('茶叶要种在草地上或泥土上（上面得空着）');
    } else if (stack.id in BERRY_SEED_SPROUT) {
      // 草莓籽 / 蓝莓籽（流浪商人卖的，2026-12-26）：种在草地或泥土上，和胡萝卜一个节奏长大（苗 → 中苗 → 成株）
      if (plantBerry(world, hit, BERRY_SEED_SPROUT[stack.id])) {
        spend();
        hud.showMessage(`${BLOCKS[stack.id].cn}种下了，半天长成中苗，再过半天就能收`, 3);
      } else hud.showMessage(`${BLOCKS[stack.id].cn}要种在草地上或泥土上（上面得空着）`);
    } else if (SPORE_IDS.includes(stack.id)) {
      // 蘑菇孢子（分五种）：种在草地或泥土上，10 秒后长出这一种蘑菇（玩家种的冬天也不消失）
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      const ground = world.getBlock(hit.x, hit.y, hit.z);
      if ((ground === GRASS || ground === DIRT) && world.getBlock(x, y, z) === AIR) {
        world.plantSpore(x, y, z, SPORE_TO_PLANT[stack.id], SPORE_GROW_SECONDS);
        spend();
        hud.showMessage('孢子种下了，过 10 秒就会长出蘑菇');
      } else {
        hud.showMessage('孢子要种在草地或泥土上（上面得空着）');
      }
    } else if (SAPLING_IDS.includes(stack.id)) {
      // 果树苗：普通果树种在草地/泥土上，椰子树苗只能种在沙滩（沙子）上；
      // 种下去会慢慢长大，四周要留空位，贴着别的树就长不大
      const sp = SPECIES_BY_SAPLING[stack.id];
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      const soil = world.getBlock(x, y - 1, z);
      const soilOk = sp.sandOnly ? soil === SAND : (soil === GRASS || soil === DIRT);
      if (world.getBlock(x, y, z) === AIR && soilOk) {
        world.setBlock(x, y, z, stack.id);
        spend();
      } else {
        hud.showMessage(sp.sandOnly ? '椰子树苗要种在沙滩（沙子）上' : `${BLOCKS[stack.id].cn}要种在草地上或泥土上`);
      }
    } else if (stack.id === PUMPKIN_SEED || stack.id === MELON_SEED) {
      // 南瓜籽/西瓜籽：对着草地或泥土种下，苗长在土上面那格
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      const soil = world.getBlock(x, y - 1, z);
      if (world.getBlock(x, y, z) === AIR && (soil === GRASS || soil === DIRT)) {
        world.setBlock(x, y, z, stack.id === PUMPKIN_SEED ? PUMPKIN_STAGE1 : MELON_STAGE1);
        spend();
      } else {
        hud.showMessage(`${BLOCKS[stack.id].cn}要种在草地上或泥土上`);
      }
    } else if (stack.id in LIQUID_FILL) {
      // 装满的液体容器 = 倒出一格液体；倒空了变回它本来的空容器（铁桶/玻璃桶/玻璃瓶）
      // 创造模式的容器一直倒不完；玻璃瓶只能装 1 格，倒完就变回空瓶
      const fill = LIQUID_FILL[stack.id];
      if (pourWater(world, hit, fill.liquid)) {
        if (!inventory.infinite) {
          stack.count--;
          if (stack.count <= 0) { stack.id = fill.bucket; stack.count = 1; }
          else hud.showMessage(`倒出一格${BLOCKS[fill.liquid].cn}，容器里还剩 ${stack.count} 格`);
        }
      } else {
        hud.showMessage('这里倒不了');
      }
    } else if (stack.id === SEAWEED) {
      // 水草要指着水底的实地，种在它头顶那格水里
      if (placeSeaweed(world, hit)) spend();
      else hud.showMessage('水草要种在水底，脚下得是实地');
    } else if (stack.id === TANK) {
      // 坦克不是方块：放地上当车开，对着它按 M 上车
      if (this.d.parkTank(hit)) spend();
      else hud.showMessage('坦克要放在空地上');
    } else if (stack.id === CHALLENGE_HOUSE) {
      // 挑战房：要 5×5 平地 + 上面 7 层全空 + 场内没活物（盖不起来会提示原因）
      if (this.d.buildChallenge(hit)) spend();
    } else if (place(world, hit, stack.id, body, metaFromYaw(body.yaw), stack.pc)) {
      this.d.onEvent?.('place'); // 教程：真放进世界才算
      spend();
    } else if (stack.id === BAMBOO) {
      hud.showMessage('竹子要种在泥土或草地上（可以接在别的竹子上往上长）');
    } else if (isBed(stack.id)) {
      hud.showMessage('床要横着占两格：指的地方和你脸朝的前面那格都得是空的');
    }
  }

  /** M 键 = 使用：门→开关，箱子→开背包界面，熔炉→开烧制界面，工作台→3×3 大合成台，染色台→染地毯 */
  useBlock(hitX: number, hitY: number, hitZ: number): void {
    const { world, container, panel, inventory, dyePanel, hud, day, book } = this.d;
    const id = world.getBlock(hitX, hitY, hitZ);
    if (id === VENDING_SPECIAL) {
      this.d.openShop('special');       // 特殊物品售卖机：买皮肤等特殊商品
      return;
    }
    if (id === VENDING_DRINK) {
      this.d.openShop('drink');         // 饮料售卖机：买 7 种饮料
      return;
    }
    if (id === BUY_BOX) {
      this.d.openBuyBox();              // 收购箱：东西放进去自动换岛币
      return;
    }
    if (id === VENDING_STORE) {
      this.d.openShop('store');         // 杂货铺：基础建材，每种每天限购 1 个
      return;
    }
    if (id === VENDING_BLACK) {
      this.d.openShop('black');         // 黑色售卖机：每天只随机卖一种货，卖完等明天
      return;
    }
    if (id === ARENA_BOX) {
      this.d.openArena();               // 红焰大赛箱：极限季节挑战 / CS 大赛
      return;
    }
    if (id === CHALLENGE_DOOR) {
      this.d.useChallengeDoor(hitX, hitY, hitZ); // 挑战门：交门票/出门/打架不开
    } else if (isDoor(id)) {
      // 开关门后门板会压到人就翻回去（开着的门板现在也挡人，夹进去会卡死；2026-12-13）
      const door: BlockHit = { x: hitX, y: hitY, z: hitZ, nx: 0, ny: 0, nz: 0 };
      const b = this.d.body?.();
      const squashed = (): boolean => !!b && collidesAABB(world, b.x, b.y, b.z, PLAYER.WIDTH, PLAYER.HEIGHT, true);
      const wasIn = squashed();
      useDoor(world, door);
      if (!wasIn && squashed()) {
        useDoor(world, door);
        hud.showMessage('门板会夹到你，挪开一步再开关门', 2.5);
      } else {
        this.d.onEvent?.('door'); // 教程：开关门
      }
    } else if (isChest(id)) {
      container.openChest(world.chestAt(hitX, hitY, hitZ), id === SOUL_CHEST);
    } else if (isFurnace(id)) {
      container.openFurnace(world.furnaceAt(hitX, hitY, hitZ));
    } else if (id === ICE_CREAM_MACHINE) {
      container.openIceMachine(world.machineAt(hitX, hitY, hitZ));
    } else if (id === CHEM_DECOMP || id === GOLD_CHEM_DECOMP) {
      const held = inventory.hotbar[this.d.slot()];
      if (held?.id === WATER_BUCKET || held?.id === BOTTLE_WATER) {
        if (!inventory.infinite) {
          held.count--;
          if (held.count <= 0) { held.id = LIQUID_FILL[held.id].bucket; held.count = 1; }
        }
        inventory.add(HYDROGEN, 1);
        const manual = book.recordWaterUse();
        if (manual) book.showPaper(manual, true);
        hud.showMessage(manual ?? '倒了一格水进去，分解出氢气！氢气瓶 +1');
      } else if (id === GOLD_CHEM_DECOMP && held?.id === ICE) {
        if (!inventory.infinite) {
          held.count--;
          if (held.count <= 0) inventory.hotbar[this.d.slot()] = null;
        }
        inventory.add(ICE_MOLECULE, 1);
        hud.showMessage('冰分解成了冰分子！');
      } else {
        hud.showMessage(id === GOLD_CHEM_DECOMP
          ? '拿着水桶分解水，或拿着冰对它按 M 分解冰分子'
          : '拿着水桶对它按 M，把水倒进去分解出氢气');
      }
    } else if (id === CRAFTING_TABLE || id === STAR_TABLE) {
      panel.openTable(); // 星空工作台和普通工作台一样开 3×3 大合成台
    } else if (id === FOOD_TABLE) {
      // 美食工作台：只做美食配方，且只在自由岛生效（大赛/虚空/大厅开不了）
      if (this.benchAllowed()) panel.openFoodTable();
      else hud.showMessage('美食工作台只能在自由岛上用');
    } else if (id === DYE_TABLE || id === STAR_DYE_TABLE || id === GOLD_DYE_TABLE) {
      const star = id !== DYE_TABLE;
      const gold = id === GOLD_DYE_TABLE;
      const taken = inventory.takeAny(DYEABLE_CARPETS);
      if (taken === null && !star) hud.showMessage('背包里没有地毯，染不了色');
      else dyePanel.open(taken, star, gold);
    } else if (id === COMPUTER) {
      // 电脑：按 M 开机——黑屏→蓝屏→「躲避 TNT」小游戏；有客人同屏时对方也按 M 就是双人
      this.d.openComputer(hitX, hitY, hitZ);
    } else if (isBed(id)) {
      // 床：天黑了按 M = 睡觉，屏幕黑一下就天亮；白天不让睡
      if (!day.trySleep()) {
        hud.showMessage('天还没黑，睡不着');
      } else {
        this.d.onEvent?.('sleep'); // 教程：真睡着了才算
        // 睡过这张床 → 它就是重生点（换一张床睡就换成新的）
        this.d.setBedSpawn(hitX, hitY, hitZ);
        hud.showMessage('重生点已设置，晚安');
      }
    }
  }

  /** 拆掉的容器把存货撒地上（掉落物形式） */
  spillContainer(x: number, y: number, z: number): void {
    const { world } = this.d;
    const sink = this.sink;
    const pk = `${x},${y},${z}`;
    const spill = (slots: Slots | undefined) => {
      slots?.forEach((s) => {
        if (s) spawnDrop(sink, s.id, s.count, x + 0.5, y + 0.5, z + 0.5, s.pc); // 电脑带着编号落地
      });
    };
    spill(world.chests.get(pk));
    const f = world.furnaces.get(pk);
    if (f) spill(f.slots);
  }

  /** 把一摞 64 生肉变 3 铁粒（手册集齐才解锁的隐藏配方）。成功返回 true */
  meatMagic(s: { id: number; count: number } | null): boolean {
    if (s?.id === RAW_MEAT && s.count === STACK_MAX && this.d.bookFull()) {
      s.id = IRON_NUGGET;
      s.count = 3;
      this.d.hud.showMessage('秘方生效！64 个生肉变成了 3 个铁粒');
      return true;
    }
    return false;
  }

  /** 集齐 DIY 手册后的隐藏配方：手里拿一整摞（64）生肉按 M → 变成 3 个铁粒 */
  tryMeatMagic(): boolean {
    return this.meatMagic(this.d.inventory.hotbar[this.d.slot()]);
  }
}
