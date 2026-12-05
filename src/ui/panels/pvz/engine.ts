/** 植物大战僵尸·模拟引擎 — 无 DOM 的纯逻辑：格子/阳光/植物/僵尸/弹道/波次/助力卡/BOSS
 *
 *  坐标口径：列是整数格子（0..8），僵尸 x 是浮点列号，从右往左走（x 变小）。
 *  5 行 9 列，左边是家——任何僵尸 x<0 就输。
 *  定稿节奏（2026-11-04）：开局 60 秒第一波；普通波隔 40 秒、最后一波前隔 60 秒；
 *  每波来前 1 秒抽一张助力卡，点卡再点任意草坪格激活，一次性。
 *  2026-12-04 拆分：植物/僵尸/弹道/BOSS 逻辑分别在 plants/zombies/combat/boss.ts，
 *  通用解锁植物在 extra.ts，伦敦世界（水潭+火车）在 london.ts。 */

import {
  COLS, ROWS, PLANTS, ZOMBIES, CARD_KINDS, PlantKind, ZKind, CardKind, LevelDef,
  START_SUN, SKY_SUN_EVERY, SKY_SUN_LIVE, SUN_VALUE,
  FIRST_WAVE, WAVE_GAP, FINAL_GAP, CARD_BEFORE_WAVE, FREEZE_T,
  MECH_ARRIVE, VENOM_PLANTS, LETTUCE_PLANTS, LONDON_WATER, TRAIN_EVERY, LONDON_REMAP,
  LETTUCE_FREEZE, GOLD_FREEZE, SHINE_FREEZE, GOLD_DMG, XIAN_REMAP, BALL_FROST_DMG,
  UFO_DMG_CAP, WILD_TILE_PLANTS, ALIEN_HP_BONUS, VEHICLES,
  unlockedCards, alienCards, wildCards, londonCards, xianCards,
} from './data';
import { applyCard, useBeanOn } from './cards';
import { tickPlants } from './plants';
import { tickZombies, tickZShots } from './zombies';
import { tickProjs, tickBalls } from './combat';
import { maybeSpawnBoss, isBossKind } from './boss';
import { tickTrains } from './london';

export interface Plant { kind: PlantKind; row: number; col: number; hp: number; t: number; blackhole?: number; holeT?: number; pokes?: number; armed?: boolean; chew?: number; pumpkin?: number; moss?: number; soul?: number; laddered?: boolean; done?: boolean; drops?: number; boostT?: number; turbo?: number; prod?: number; spray?: number; age?: number; stage?: number; swing?: number; rest?: number; goldArmor?: boolean }
export interface Zombie { kind: ZKind; row: number; x: number; hp: number; slowT: number; poisonT: number; freezeT: number; eatT: number; state: string; charm?: boolean; usedLadder?: boolean; soulSlowT?: number; summonT?: number; ballT?: number; rowT?: number; shootT?: number; zapT?: number; gold?: boolean; dead?: boolean; bean?: boolean; pullX?: number; pullRow?: number; dmgAcc?: number; dmgT?: number; walked?: number; flashT?: number }
export interface Proj { kind: 'pea' | 'ice' | 'venom' | 'knife' | 'arrow' | 'bomb' | 'moss' | 'minibomb' | 'fire' | 'pear' | 'aqua' | 'epea' | 'roller'; row: number; x: number; vx: number; tx: number; dmg: number; hits?: Set<Zombie>; space?: boolean; wait?: number; pierce?: boolean; ice?: boolean; ballHits?: Set<CorruptBall> } // ballHits：穿透弹已经打过的腐败球（同一个球只挨一下）
export interface SunToken { x: number; y: number; ty: number; live: number; value: number } // x/y 是格子单位的自由坐标（不一定在格心）
export interface CorruptBall { row: number; x: number; hp: number }
export interface Train { y: number; dir: 1 | -1 } // 伦敦火车：沿第5列纵向穿行
export interface ZShot { row: number; x: number; vx: number; dmg: number } // 僵尸的子弹（手枪僵尸/老爷车）：从右往左飞，dmg<0 = 报废

export type SimResult = 'play' | 'win' | 'lose';

/** 冰冻卡免疫：车（自行车/骆驼/老爷车）和各路BOSS 不被冻住 */
const FREEZE_IMMUNE: ZKind[] = [...VEHICLES, 'mech', 'wmech', 'ufo'];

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
  wildOrange = false; // 狂野菇解锁关起：第5列橙色地板
  private delayed: { kind: ZKind; t: number }[] = []; // 波次里的迟到僵尸（如红眼巨人晚10秒）
  private beanKind: ZKind | null = null; // 本波掉豆的"最强僵尸"种类
  private beanGiven = false;             // 本波标记掉豆的僵尸生成了没
  cards: PlantKind[];
  cardCd: Record<string, number> = {};
  // 助力卡增益
  sunRateT = 0;                // 产阳光 ×2 剩余秒
  atkRateT = 0;                // 攻击 ×2 剩余秒
  freeNext = false;            // 下一株免费
  result: SimResult = 'play';
  kills = 0;
  log: string[] = [];          // 最近的战斗播报（面板上方滚动条）

  constructor(public level: LevelDef, doneLevels: number, venomCol = -1, picked?: PlantKind[]) {
    this.cards = picked ?? (level.alien ? alienCards(doneLevels)
      : level.wild ? wildCards(doneLevels)
      : level.london ? londonCards(doneLevels)
      : level.xian ? xianCards(doneLevels)
      : unlockedCards(doneLevels));
    for (const k of this.cards) this.cardCd[k] = 0;
    if (venomCol >= 0) for (let r = 0; r < ROWS; r++) this.venomTiles.add(`${r},${venomCol}`);
    if (level.london) for (const [r, c] of LONDON_WATER) this.waterTiles.add(`${r},${c}`);
    if (level.boss) this.waveWait = FIRST_WAVE + MECH_ARRIVE; // BOSS 60 秒登场，登场后再等 60 秒
  }

  plantAt(row: number, col: number): Plant | undefined {
    return this.plants.find((p) => p.row === row && p.col === col);
  }

  /** 点卡片再点格子。返回失败原因（null=种下了） */
  plant(kind: PlantKind, row: number, col: number): string | null {
    const d = PLANTS[kind];
    if (!this.freeNext && this.sun < d.cost) return '阳光不够';
    if (this.cardCd[kind] > 0) return '还在冷却';
    const cur = this.plantAt(row, col);
    const isShell = kind === 'pumpkin' || kind === 'mossbox' || kind === 'soulbox';
    // 特种地板限制：外星=太空藓要紫地板；狂野=菇/地刺/进化菇要橙地板（第5列）；原版=毒系要毒液地块
    const needTile = this.alien ? kind === 'mosspea' : this.wild ? WILD_TILE_PLANTS.includes(kind) : VENOM_PLANTS.includes(kind);
    const onTile = this.wild ? this.wildOrange && col === 4 : this.venomTiles.has(`${row},${col}`);
    if (needTile && !onTile) return this.alien ? '要种在紫色太空地板上' : this.wild ? '要种在橙色地板上' : '要种在毒液地块上';
    // 伦敦水潭：只有吸水海绵能下水，其他植物都不行
    const onWater = this.london && this.waterTiles.has(`${row},${col}`);
    if (onWater && kind !== 'sponge') return '水潭里种不了，先用吸水海绵填平';
    if (kind === 'sponge' && !onWater) return '吸水海绵只能种在水潭上';
    if (isShell) {
      if (!cur || isShell && cur.kind === kind || cur.pumpkin != null || cur.moss != null || cur.soul != null) return '要套在别的植物上';
    } else if (cur) return '这格有植物了';
    if (this.freeNext) this.freeNext = false; else this.sun -= d.cost;
    this.cardCd[kind] = d.cd;
    if (kind === 'melon') {
      // 变身西瓜：随机变成本局已解锁的植物（变身西瓜自己除外）
      const pool = this.cards.filter((k) => k !== 'melon');
      kind = pool[Math.floor(Math.random() * pool.length)] ?? 'pea';
      this.pushLog(`变身西瓜变成了${PLANTS[kind].cn}！`);
    }
    if (kind === 'pumpkin' && cur) { cur.pumpkin = PLANTS.pumpkin.hp; return null; }
    if (kind === 'mossbox' && cur) { cur.moss = PLANTS.mossbox.hp; return null; }
    if (kind === 'soulbox' && cur) { cur.soul = PLANTS.soulbox.hp; return null; }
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
    if (LETTUCE_PLANTS.includes(kind)) {
      // 西安生菜：种下立刻冻僵尸，自己消耗掉
      if (kind === 'shine') {
        for (const z of this.zombies) if (!z.dead && z.state !== 'gone') { z.freezeT = SHINE_FREEZE; z.gold = true; }
        this.pushLog('闪耀菇闪了一下，全场僵尸金冻了！');
      } else if (kind === 'goldlett') {
        for (const z of this.zombies) if (!z.dead && z.row === row && z.state !== 'gone') { z.freezeT = GOLD_FREEZE; z.gold = true; this.hurt(z, GOLD_DMG); }
        this.pushLog('金冻生菜冻住了这一行僵尸！');
      } else {
        for (const z of this.zombies) if (!z.dead && z.row === row && z.state !== 'gone') z.freezeT = LETTUCE_FREEZE;
        this.pushLog('冰冻生菜冻住了这一行僵尸！');
      }
      return null;
    }
    this.plants.push({ kind, row, col, hp: PLANTS[kind].hp, t: 0, chew: 0 });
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

  /** 气球破了：腐败者落地变普通僵尸 */
  popBalloon(z: Zombie): void {
    z.kind = 'basic'; z.hp = ZOMBIES.basic.hp;
    this.pushLog('气球破了，腐败者落地变成普通僵尸！');
  }

  pushLog(t: string): void { this.log.push(t); if (this.log.length > 3) this.log.shift(); }

  spawnZombie(kind: ZKind, row?: number): Zombie {
    // 换皮：西安 路障→兵马俑、自行车→骆驼；伦敦 路障→手枪僵尸、自行车→老爷车手枪僵尸（2026-12-05）；
    // 外星/狂野/伦敦/西安的气球一律→普通僵尸（2026-12-04 全局改动）
    if (this.level.xian && XIAN_REMAP[kind]) kind = XIAN_REMAP[kind]!;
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

  update(dt: number): void {
    if (this.result !== 'play') return;
    this.elapsed += dt;
    // 波次：严格按表走——开局60秒、普通间隔40秒、最后一波前60秒，残留僵尸不清
    if (this.wave < this.level.waves.length) {
      this.waveWait -= dt;
      if (!this.drewCard && this.waveWait <= CARD_BEFORE_WAVE) {
        this.drewCard = true;
        this.pendingCards.push(CARD_KINDS[Math.floor(Math.random() * CARD_KINDS.length)]);
      }
      if (this.waveWait <= 0) this.spawnWave();
    }
    for (const k in this.cardCd) if (this.cardCd[k] > 0) this.cardCd[k] -= dt;
    if (this.sunRateT > 0) this.sunRateT -= dt;
    if (this.atkRateT > 0) this.atkRateT -= dt;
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
    tickZombies(this, dt);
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
    if (z.kind === 'ufo') { // 限伤：每秒最多 12.5
      z.dmgT = (z.dmgT ?? 1) - 0.016; if (z.dmgT <= 0) { z.dmgT = 1; z.dmgAcc = 0; }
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
