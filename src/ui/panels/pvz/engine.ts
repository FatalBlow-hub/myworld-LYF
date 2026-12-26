/** 植物大战僵尸·模拟引擎 — 无 DOM 的纯逻辑：格子/阳光/植物/僵尸/弹道/波次/助力卡/BOSS
 *
 *  坐标口径：列是整数格子（0..8），僵尸 x 是浮点列号，从右往左走（x 变小）。
 *  5 行 9 列，左边是家——任何僵尸 x<0 就输。
 *  定稿节奏（2026-11-04）：开局 60 秒第一波；普通波隔 40 秒、最后一波前隔 60 秒；
 *  每波来前 1 秒抽一张助力卡，点卡再点任意草坪格激活，一次性。
 *  2026-12-04 拆分：植物/僵尸/弹道/BOSS 逻辑分别在 plants/zombies/combat/boss.ts，
 *  通用解锁植物在 extra.ts，伦敦世界（水潭+火车）在 london.ts，翡翠之城（翡翠之石/深绿地块/矿车轨道）在 jade.ts。 */

import {
  COLS, ROWS, PLANTS, ZOMBIES, CARD_KINDS, PlantKind, ZKind, CardKind, LevelDef,
  START_SUN, BOSS_START_SUN, SKY_SUN_EVERY, SKY_SUN_LIVE, SUN_VALUE,
  FIRST_WAVE, WAVE_GAP, FINAL_GAP, CARD_BEFORE_WAVE, FREEZE_T,
  MECH_ARRIVE, VENOM_PLANTS, LONDON_WATER, TRAIN_EVERY, LONDON_REMAP,
  SHINE_FREEZE, XIAN_REMAP, BALL_FROST_DMG,
  UFO_DMG_CAP, WILD_TILE_PLANTS, ALIEN_HP_BONUS, VEHICLES, SUNEARD_AURA, BANANA_FLASH_T, plantCn,
  unlockedCards, alienCards, wildCards, londonCards, xianCards, jadeCards,
} from './data';
import { JADE_START, JADE_START_SUN, JADE_BOSS_START, JADE_BOSS_START_SUN, JADE_TILES, JADE_REMAP, JADE_CARDS, JADE_CARDS_BOSS, JADE_KINDS } from './jade-data';
import { SPACE_BASE, SPACE_HOLE_T, SPACE_HOLE_EVERY } from './space-data';
import { applyCard, useBeanOn } from './cards';
import { tickPlants } from './plants';
import { tickZombies, tickZShots } from './zombies';
import { tickProjs, tickBalls, tickRollers } from './combat';
import { maybeSpawnBoss, isBossKind } from './boss';
import { tickTrains } from './london';
import { tickJade } from './jade';

export interface Plant { kind: PlantKind; row: number; col: number; hp: number; t: number; blackhole?: number; holeT?: number; pokes?: number; armed?: boolean; chew?: number; pumpkin?: number; moss?: number; soul?: number; laddered?: boolean; ironLadder?: boolean; done?: boolean; drops?: number; boostT?: number; turbo?: number; prod?: number; spray?: number; age?: number; stage?: number; swing?: number; rest?: number; goldArmor?: boolean; freezeT?: number; jbox?: boolean; space?: boolean } // space = 太空版植物（外星来客的卡种出来的）：种类照原版结算，多一层太空效果
export interface Zombie { kind: ZKind; row: number; x: number; hp: number; slowT: number; poisonT: number; freezeT: number; eatT: number; state: string; charm?: boolean; usedLadder?: boolean; soulSlowT?: number; summonT?: number; ballT?: number; rowT?: number; shootT?: number; zapT?: number; gold?: boolean; dead?: boolean; bean?: boolean; pullX?: number; pullRow?: number; dmgAcc?: number; dmgT?: number; walked?: number; flashT?: number; emerald?: boolean; castT?: number }
export interface Proj { kind: 'pea' | 'ice' | 'venom' | 'knife' | 'arrow' | 'bomb' | 'moss' | 'minibomb' | 'fire' | 'pear' | 'aqua' | 'epea' | 'jade'; row: number; x: number; vx: number; tx: number; dmg: number; launchCol?: number; persimmon?: boolean; hits?: Set<Zombie>; space?: boolean; wait?: number; pierce?: boolean; ice?: boolean; ballHits?: Set<CorruptBall> } // ballHits：穿透弹已经打过的腐败球（同一个球只挨一下）
export interface SunToken { x: number; y: number; ty: number; live: number; value: number } // x/y 是格子单位的自由坐标（不一定在格心）
export interface CactusBall { row: number; col: number; x: number; contacts: Map<Zombie, number> }
export interface CorruptBall { row: number; x: number; hp: number }
export interface Train { y: number; dir: 1 | -1 } // 伦敦火车：沿第5列纵向穿行
export interface ZShot { row: number; x: number; vx: number; dmg: number } // 僵尸的子弹（手枪僵尸/老爷车）：从右往左飞，dmg<0 = 报废
export interface Whirl { row: number; x: number; rot: number; gone?: boolean } // 翡翠之城：旋风萝卜放出的旋风，沿本行往右飘
export interface Potion { row: number; x0: number; col: number; t: number } // 翡翠之城：药水法师的药水瓶，从 x0 转着圈飞到本行第 col 格（t：0 起飞 → 1 落地）

export type SimResult = 'play' | 'win' | 'lose';

/** 冰冻卡免疫：车（自行车/骆驼/老爷车/矿车）和各路BOSS 不被冻住 */
const FREEZE_IMMUNE: ZKind[] = [...VEHICLES, 'mech', 'wmech', 'ufo', 'jship'];

export class PvzSim {
  sun = START_SUN;
  elapsed = 0;
  wave = 0;                    // 已经放出去几波（0=还没刷）
  waveWait = FIRST_WAVE; // 距下一波秒数（助力卡可调）
  private drewCard = false;    // 下一波的助力卡抽了没
  plants: Plant[] = [];
  zombies: Zombie[] = [];
  projs: Proj[] = [];
  suns: SunToken[] = [];
  rollers: CactusBall[] = []; // 只跟随本局，种下即滚，不占格子
  balls: CorruptBall[] = [];   // 机甲喷的腐败球
  pendingCards: CardKind[] = []; // 抽到手还没用的助力卡
  venomTiles = new Set<string>(); // 毒液地块 "r,c"：毒死的僵尸留下 / 19关起第5列自带
  waterTiles = new Set<string>(); // 伦敦水潭 "r,c"：只能吸水海绵填平
  trains: Train[] = [];        // 伦敦火车（轨道列纵向穿行）
  zshots: ZShot[] = [];        // 僵尸的子弹（伦敦手枪僵尸/老爷车手枪僵尸开的枪）
  trainT = TRAIN_EVERY;        // 距下一列火车秒数
  trainDir: 1 | -1 = 1;         // 火车上下交替方向
  beans = 0;                     // 能量豆数量：每波最强僵尸掉一颗
  get alien(): boolean { return !!this.level.alien; } // 外星来客模式：换皮+改机制
  get wild(): boolean { return !!this.level.wild; }   // 狂野世界模式
  get london(): boolean { return !!this.level.london; } // 伦敦世界：水潭+火车
  get xian(): boolean { return !!this.level.xian; }   // 西安世界：兵马俑
  get jade(): boolean { return !!this.level.jade; }   // 翡翠之城：翡翠之石 + 深绿地块（开挖器只能种在那儿）+ 矿车轨道
  gems = JADE_START;            // 翡翠之石（翡翠之城专属货币；普通关开局 50、BOSS 关 900，别的世界用不到）
  railTiles = new Map<string, Zombie>(); // 矿车僵尸铺下的轨道 "r,c" → 哪只矿车铺的（铺过轨道的格子不能种植物）
  whirls: Whirl[] = [];         // 旋风萝卜放出的旋风
  potions: Potion[] = [];       // 药水法师扔出、还在空中飞的药水瓶
  wildOrange = false; // 狂野菇解锁关起：第5列橙色地板
  private hasVenomCol = false; // 本关自带毒液列（原版19关起/外星第5关起的第5列）：有它毒系才只能种这一列
  private delayed: { kind: ZKind; t: number }[] = []; // 波次里的迟到僵尸（如红眼巨人晚10秒）
  private beanKind: ZKind | null = null; // 本波掉豆的"最强僵尸"种类
  private beanGiven = false;             // 本波标记掉豆的僵尸生成了没
  cards: PlantKind[];
  cardCd: Record<string, number> = {};
  // 助力卡增益
  sunRateT = 0;                // 产阳光 ×2 剩余秒
  atkRateT = 0;                // 攻击 ×2 剩余秒
  freeNext = false;            // 下一株免费
  rowFlash: number[] = [0, 0, 0, 0, 0]; // 香蕉炮开火特效：每一行地板还剩几秒是黄的（0 = 原色）
  result: SimResult = 'play';
  kills = 0;
  log: string[] = [];          // 最近的战斗播报（面板上方滚动条）

  constructor(public level: LevelDef, doneLevels: number, venomCol = -1, picked?: PlantKind[]) {
    this.cards = picked ?? (level.alien ? alienCards(doneLevels)
      : level.wild ? wildCards(doneLevels)
      : level.london ? londonCards(doneLevels)
      : level.xian ? xianCards(doneLevels)
      : level.jade ? jadeCards(doneLevels)
      : unlockedCards(doneLevels));
    for (const k of this.cards) this.cardCd[k] = 0;
    this.hasVenomCol = venomCol >= 0;
    if (venomCol >= 0) for (let r = 0; r < ROWS; r++) this.venomTiles.add(`${r},${venomCol}`);
    if (level.london) for (const [r, c] of LONDON_WATER) this.waterTiles.add(`${r},${c}`);
    if (level.boss) this.waveWait = FIRST_WAVE + MECH_ARRIVE; // BOSS 60 秒登场，登场后再等 60 秒
    if (level.firstDelay) this.waveWait += level.firstDelay; // 关卡自己要求第一波再晚一点（翡翠之城：等玩家先把翡翠之石经济铺起来）
    if (level.boss) this.sun = BOSS_START_SUN;                // BOSS 关开局阳光 500（普通关 65）
    if (level.jade) { // 翡翠之城开局（2026-12-13 用户定）：普通关 25 阳光 + 50 翡翠之石；第 5 关 BOSS 关 50 阳光 + 900 翡翠之石（上面那句 BOSS 500 阳光被这里盖掉）
      this.sun = level.boss ? JADE_BOSS_START_SUN : JADE_START_SUN;
      this.gems = level.boss ? JADE_BOSS_START : JADE_START;
    }
  }

  plantAt(row: number, col: number): Plant | undefined {
    return this.plants.find((p) => p.row === row && p.col === col);
  }

  /** 点卡片再点格子。返回失败原因（null=种下了） */
  plant(kind: PlantKind, row: number, col: number): string | null {
    const d = PLANTS[kind];
    const gems = d.cur === 'gems'; // 用翡翠之石买的植物（翡翠之城专属）
    if (!this.freeNext && (gems ? this.gems : this.sun) < d.cost) return gems ? '翡翠之石不够' : '阳光不够';
    if (this.cardCd[kind] > 0) return '还在冷却';
    const card = kind;                 // 卡：太空卡有自己的名字和冷却，下面按「种出来是什么植物」算
    kind = SPACE_BASE[kind] ?? kind;   // 太空卡（外星来客的植物，全世界能带）→ 按原版植物结算，挂上太空标记 p.space
    let space = kind !== card;
    const cur = this.plantAt(row, col);
    const isShell = kind === 'pumpkin' || kind === 'mossbox' || kind === 'soulbox' || kind === 'jbox';
    // 翡翠之城：最左两列是深绿地块，翡翠能源开挖器只能种在那儿（2026-12-13 用户定）。别的植物也能种在深绿地块上
    // （2026-12-19 用户改：原来只有开挖器能种）——和普通格子一样一格一株、套壳要套在别的植物上，这格种了别的植物开挖器就放不进去；
    // 矿车僵尸铺过轨道的格子不能种植物
    const jadeTile = this.jade && col < JADE_TILES;
    if (kind === 'jexc' && !jadeTile) return '翡翠能源开挖器只能种在最左两列的深绿地块上';
    if (this.railTiles.has(`${row},${col}`)) return '这格铺了轨道，种不了植物';
    // 特种地板限制：毒系（外星叫紫色太空地板）只能种毒液列；狂野菇/猛猖地刺/进化菇只能种橙色地板（第5列）。
    // 2026-12-06 植物全世界通用：本关没有这种地板（别的世界，或还没出这一列的关）就不限制，哪里都能种
    if (this.hasVenomCol && VENOM_PLANTS.includes(kind) && !this.venomTiles.has(`${row},${col}`)) return this.alien ? '要种在紫色太空地板上' : '要种在毒液地块上';
    if (this.wildOrange && WILD_TILE_PLANTS.includes(kind) && col !== 4) return '要种在橙色地板上';
    // 伦敦水潭：只有吸水海绵能下水，其他植物都不行
    const onWater = this.london && this.waterTiles.has(`${row},${col}`);
    if (onWater && kind !== 'sponge') return '水潭里种不了，先用吸水海绵填平';
    if (kind === 'sponge' && !onWater) return '吸水海绵只能种在水潭上';
    if (isShell) {
      if (!cur || isShell && cur.kind === kind || cur.pumpkin != null || cur.moss != null || cur.soul != null) return '要套在别的植物上';
    } else if (cur) return '这格有植物了';
    if (this.freeNext) this.freeNext = false; else if (gems) this.gems -= d.cost; else this.sun -= d.cost;
    this.cardCd[card] = d.cd;
    if (kind === 'melon' && !space) {
      // 变身西瓜：随机变成本局已解锁的植物（变身西瓜自己除外）；变到太空卡也一样按原版植物结算、带太空效果。
      // 翡翠植物不参与（它们有自己的种植规则：开挖器只能种深绿地块、翡翠方框只能套在植物上）
      const pool = this.cards.filter((k) => k !== 'melon' && !JADE_KINDS.has(k));
      const to = pool[Math.floor(Math.random() * pool.length)] ?? 'pea';
      kind = SPACE_BASE[to] ?? to;
      space = kind !== to;
      this.pushLog(`变身西瓜变成了${PLANTS[to].cn}！`);
    }
    if (kind === 'cactus') {
      // 也处理变身西瓜抽到刺滚球的情况，费用和冷却仍归实际打出的卡。
      this.rollers.push({ row, col, x: col, contacts: new Map() });
      return null;
    }
    if (kind === 'pumpkin' && cur) { cur.pumpkin = PLANTS.pumpkin.hp; return null; }
    if (kind === 'mossbox' && cur) { cur.moss = PLANTS.mossbox.hp; return null; }
    if (kind === 'soulbox' && cur) { cur.soul = PLANTS.soulbox.hp; return null; }
    if (kind === 'jbox' && cur) { cur.pumpkin = PLANTS.jbox.hp; cur.jbox = true; return null; } // 翡翠方框：走南瓜壳那一层（啃咬结算共用），只是画成翡翠色
    if (kind === 'sponge' && onWater) {
      // 吸水海绵：填平水潭，用完即消失（不占格子）
      this.waterTiles.delete(`${row},${col}`);
      this.pushLog('吸水海绵把水潭填平了！');
      return null;
    }
    if (kind === 'iceshroom') {
      // 冰霜菇：种下去当场炸开寒气，冻住全场（自行车免疫），自己消耗掉
      this.freezeAll();
      // 寒气也冻坏腐败球：场上每颗 -3（满血球一下炸掉，2026-12-05 用户定）
      for (const b of this.balls) { b.hp -= BALL_FROST_DMG; if (b.hp <= 0) this.pushLog('冰霜菇把腐败球冻爆了！'); }
      this.balls = this.balls.filter((b) => b.hp > 0);
      this.pushLog('冰霜菇炸开寒气，全场冻结！');
      return null;
    }
    if (kind === 'shine') {
      // 闪耀菇：种下立刻全场金冻，自己消耗掉。两种生菜 2026-12-06 起改成种在地上等僵尸碰（用户定），
      // 走下面的普通种植流程，「谁碰到谁被冻」的结算在 zombies.ts 的啃咬分支
      for (const z of this.zombies) if (!z.dead && z.state !== 'gone') { z.freezeT = SHINE_FREEZE; z.gold = true; }
      this.pushLog('闪耀菇闪了一下，全场僵尸金冻了！');
      return null;
    }
    if (kind === 'melon' && space) {
      // 太空西瓜：种下去原地变成黑洞——转 6.5 秒，每 0.5 秒吸周围僵尸 1 血，转完消失（结算在 plants.ts；不挡路，见 zombies.ts）
      this.pushLog('太空西瓜变成了黑洞！');
      this.plants.push({ kind, space, row, col, hp: PLANTS.melon.hp, t: 0, chew: 0, blackhole: SPACE_HOLE_T, holeT: SPACE_HOLE_EVERY });
      return null;
    }
    this.plants.push({ kind, space, row, col, hp: PLANTS[kind].hp, t: 0, chew: 0 });
    return null;
  }

  /** 铲子（2026-12-20 用户定：「添加铲子可以铲掉植物，而且不给阳光」）：把这一格的植物铲掉。**不退阳光 / 翡翠之石**，
   *  卡片的冷却也不还。套着壳的（南瓜壳 / 苔藓盒 / 灵魂盒 / 翡翠方框）连壳一起铲掉——壳不是独立的植物，是记在那株植物身上的
   *  一层（见 plant）。返回失败原因（null = 铲掉了） */
  dig(row: number, col: number): string | null {
    const p = this.plantAt(row, col);
    if (!p) return '这格没有植物';
    this.plants.splice(this.plants.indexOf(p), 1);
    this.pushLog(`铲掉了${plantCn(p.kind, p.space)}，不退阳光`);
    return null;
  }

  /** 点天上/植物产出的阳光收起来 */
  collectSun(s: SunToken): void { this.sun += s.value; this.suns.splice(this.suns.indexOf(s), 1); }

  /** 用手上的助力卡：点卡再点草坪任意一格（格子的位置不重要，仪式一下） */
  /** 能量豆点植物放大招；返回错误文案或 null */
  useBean(row: number, col: number): string | null { return useBeanOn(this, row, col); }

  useCard(i: number): void {
    const kind = this.pendingCards[i];
    if (!kind) return;
    this.pendingCards.splice(i, 1);
    this.pushLog(applyCard(this, kind)); // 卡面效果在 cards.ts
  }

  freezeAll(): void {
    for (const z of this.zombies) if (!z.dead && !FREEZE_IMMUNE.includes(z.kind)) z.freezeT = FREEZE_T;
  }

  /** 翡翠冰冻（翡翠之城）：绿色翡翠冰块把僵尸冻住 sec 秒；免疫规则和冰冻卡一样——车（含矿车）和 BOSS 冻不住 */
  emeraldFreeze(z: Zombie, sec: number): void {
    if (z.dead || FREEZE_IMMUNE.includes(z.kind)) return;
    z.freezeT = sec; z.gold = false; z.emerald = true;
  }

  /** 矿车僵尸脚下这格是不是它自己铺的轨道（是 → 2 倍速，见 zombies.ts；轨道怎么铺在 jade.ts） */
  onOwnRail(z: Zombie): boolean {
    const col = Math.floor(z.x);
    return col >= 0 && col < COLS && this.railTiles.get(`${z.row},${col}`) === z;
  }

  /** 气球破了：腐败者落地变普通僵尸 */
  popBalloon(z: Zombie): void {
    z.kind = 'basic'; z.hp = ZOMBIES.basic.hp;
    this.pushLog('气球破了，腐败者落地变成普通僵尸！');
  }

  pushLog(t: string): void { this.log.push(t); if (this.log.length > 3) this.log.shift(); }

  /** 香蕉炮开火：让第 row 行的地板闪一下黄色（计时在 update 里每帧扣，画法在 draw.ts） */
  flashRow(row: number): void { this.rowFlash[row] = BANANA_FLASH_T; }

  spawnZombie(kind: ZKind, row?: number): Zombie {
    // 换皮：西安 路障→兵马俑、自行车→骆驼；伦敦 路障→手枪僵尸、自行车→老爷车手枪僵尸（2026-12-05）；
    // 翡翠之城 普通→淡绿普通、路障→药水法师、铁桶→翡翠之甲、白眼/红眼→巨人/绿眼巨人、自行车→矿车（2026-12-13）；
    // 外星/狂野/伦敦/西安的气球一律→普通僵尸（2026-12-04 全局改动）
    if (this.level.jade && JADE_REMAP[kind]) kind = JADE_REMAP[kind]!;
    else if (this.level.xian && XIAN_REMAP[kind]) kind = XIAN_REMAP[kind]!;
    else if (this.level.london && LONDON_REMAP[kind]) kind = LONDON_REMAP[kind]!;
    else if (kind === 'balloon' && (this.alien || this.wild || this.london || this.xian)) kind = 'basic';
    const z: Zombie = {
      kind, row: row ?? Math.floor(Math.random() * ROWS), x: COLS + 0.5,
      hp: ZOMBIES[kind].hp + (this.level.alien ? ALIEN_HP_BONUS : 0), slowT: 0, poisonT: 0, freezeT: 0, eatT: 0, state: 'walk',
    };
    if (kind === 'digger') z.state = 'dig';
    this.zombies.push(z);
    return z;
  }

  private spawnWave(): void {
    const w = this.level.waves[this.wave];
    if (!w) return;
    // 只有第一波的血量最高僵尸标金星掉豆（一局就一颗，打完才有）
    const kinds = this.wave === 0
      ? [...Object.keys(w) as ZKind[], ...(this.level.delayed ?? []).filter((d) => d.wave === this.wave).map((d) => d.kind)]
      : [];
    this.beanKind = kinds.length ? kinds.reduce((a, b) => (ZOMBIES[a].hp >= ZOMBIES[b].hp ? a : b)) : null;
    this.beanGiven = false;
    let i = 0;
    for (const [kind, n] of Object.entries(w) as [ZKind, number][]) {
      for (let k = 0; k < n; k++) {
        const z = this.spawnZombie(kind);
        z.x += (i++) * 0.4;
        if (!this.beanGiven && kind === this.beanKind) { z.bean = true; this.beanGiven = true; }
      }
    }
    this.level.delayed?.forEach((d) => { if (d.wave === this.wave) this.delayed.push({ kind: d.kind, t: d.t }); });
    this.wave++;
    // 下一波等待：关卡自定义 gaps 优先，否则最后一波前 60 秒、普通 40 秒
    this.waveWait = this.level.gaps?.[this.wave] ?? (this.wave === this.level.waves.length - 1 ? FINAL_GAP : WAVE_GAP);
    this.drewCard = false;
    this.pushLog(`第 ${this.wave} 波来了！`);
  }

  /** 产阳光植物把阳光蹦在自己旁边（自由落点，不吸格心） */
  sunNear(p: Plant, value: number): void {
    const x = Math.max(0.4, Math.min(COLS - 0.4, p.col + (Math.random() - 0.5) * 1.6));
    const y = Math.max(0.4, Math.min(ROWS - 0.4, p.row + 0.5 + (Math.random() - 0.5) * 0.9));
    this.suns.push({ x, y, ty: y, live: SKY_SUN_LIVE, value });
  }

  /** 光穗草光环：自己 3×3 里有光穗草 → 阳光植物产速×1.25。
   *  原版/伦敦/狂野的向日葵和阳光小花都吃（2026-12-06 植物全世界通用后它们会同场） */
  sunEarMul(p: Plant): number {
    return (p.kind === 'sunflower' || p.kind === 'sunbud' || p.kind === 'lsun' || p.kind === 'wsun')
      && this.plants.some((q) => q.kind === 'sunear' && q !== p && Math.abs(q.row - p.row) <= 1 && Math.abs(q.col - p.col) <= 1) ? SUNEARD_AURA : 1;
  }

  update(dt: number): void {
    if (this.result !== 'play') return;
    this.elapsed += dt;
    // 波次：严格按表走——开局60秒、普通间隔40秒、最后一波前60秒，残留僵尸不清
    if (this.wave < this.level.waves.length) {
      this.waveWait -= dt;
      if (!this.drewCard && this.waveWait <= CARD_BEFORE_WAVE) {
        this.drewCard = true;
        // 翡翠之城只抽它自己的三张助力卡（BOSS 关没有「今日翡翠闪耀日」）；别的世界照旧全卡池
        const pool = this.jade ? (this.level.boss ? JADE_CARDS_BOSS : JADE_CARDS) : CARD_KINDS;
        this.pendingCards.push(pool[Math.floor(Math.random() * pool.length)]);
      }
      if (this.waveWait <= 0) this.spawnWave();
    }
    for (const k in this.cardCd) if (this.cardCd[k] > 0) this.cardCd[k] -= dt;
    if (this.sunRateT > 0) this.sunRateT -= dt;
    if (this.atkRateT > 0) this.atkRateT -= dt;
    for (let r = 0; r < ROWS; r++) if (this.rowFlash[r] > 0) this.rowFlash[r] -= dt; // 香蕉炮留下的黄色一行慢慢退掉
    // 天上掉阳光：从屏幕顶慢慢飘到草坪上某个随机位置
    if ((this.elapsed % SKY_SUN_EVERY) < dt) {
      this.suns.push({ x: 0.3 + Math.random() * (COLS - 0.6), y: -0.6, ty: 0.4 + Math.random() * (ROWS - 0.8), live: SKY_SUN_LIVE, value: SUN_VALUE });
    }
    for (const s of this.suns) {
      if (s.y < s.ty) s.y = Math.min(s.ty, s.y + 1.2 * dt); // 还在飘
      else s.live -= dt;                                   // 落地了才开始倒计时
    }
    this.suns = this.suns.filter((s) => s.live > 0);
    // 迟到僵尸到点出场
    for (const d of this.delayed) { d.t -= dt; if (d.t <= 0) { const z = this.spawnZombie(d.kind); if (!this.beanGiven && d.kind === this.beanKind) { z.bean = true; this.beanGiven = true; } this.pushLog(`${ZOMBIES[d.kind].cn}姗姗来迟！`); } }
    this.delayed = this.delayed.filter((d) => d.t > 0);
    maybeSpawnBoss(this);
    tickPlants(this, dt);
    tickJade(this, dt); // 翡翠之城：药水瓶落地/旋风/矿车铺轨道/药水法师施法（别的世界直接返回）
    // 僵尸和球都在移动，记下帧初位置，按相对位移算真正碰在一起的时间。
    const starts = this.rollers.length ? this.zombies.map((z) => z.x) : null;
    tickZombies(this, dt);
    if (starts) tickRollers(this, dt, starts);
    tickZShots(this, dt);
    tickProjs(this, dt);
    tickBalls(this, dt);
    tickTrains(this, dt);
    // 输赢判定
    if (this.zombies.some((z) => !z.dead && z.x < 0.1 && z.state !== 'gone' && !z.charm)) this.result = 'lose';
    if (this.level.boss) {
      if (this.zombies.some((z) => isBossKind(z.kind) && z.dead)) this.result = 'win'; // BOSS爆了直接通关
    } else if (this.wave >= this.level.waves.length && !this.delayed.length && this.zombies.every((z) => z.dead)) {
      this.result = 'win';
    }
  }

  atkInterval(base: number): number { return this.atkRateT > 0 ? base / 2 : base; }

  hurt(z: Zombie, dmg: number): void {
    if (z.dead) return;
    if (z.kind === 'ufo' || z.kind === 'jship') { // 限伤：每秒最多吃 12.5（飞碟和翡翠之船共用）。额度在这里累加，1 秒窗口按真实时间在 boss.ts 里走。
      // 2026-12-13 修：原来窗口是「每挨一下扣 0.016」当成过了一帧——可豌豆几秒才挨一下，要 63 下才满一个窗口，
      // 结果前 13 下算数、后 50 下全被吞掉；用户报「飞碟好像受不到伤害」，一测 100 发豌豆只掉 26 血
      if ((z.dmgAcc ?? 0) >= UFO_DMG_CAP) return;
      z.dmgAcc = (z.dmgAcc ?? 0) + dmg;
    }
    z.hp -= dmg;
    if (z.hp <= 0) {
      z.dead = true; this.kills++;
      // 阳光僵尸：打死直接入账 25 阳光
      if (z.kind === 'sunzombie') { this.sun += SUN_VALUE; this.pushLog('击败阳光僵尸，+25 阳光！'); }
      // 本波最强僵尸：掉一颗能量豆（手里最多攒 1 颗，不用就浪费；下局重新算）
      if (z.bean) {
        if (this.beans < 1) { this.beans++; this.pushLog('打败最强僵尸，拿到一颗能量豆！'); }
        else this.pushLog('已经有能量豆了，这颗浪费了！');
      }
      // 被毒死的僵尸脚下变毒液地块
      if (z.poisonT > 0) this.venomTiles.add(`${z.row},${Math.max(0, Math.min(COLS - 1, Math.floor(z.x)))}`);
    }
  }
}
