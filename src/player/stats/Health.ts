/** 生命 — 血条、氧气、伤害结算；创造模式同一套事件进来但全部免疫 */

import { EAT_HP, FIRE, FoodEffect, HEALTH, SEASON_FOOD, SURVIVAL, SWAMP_HURT, SWAY } from '../../config';
import { LAVA, SWAMP_DEEP, SWAMP_LIGHT, SWAMP_MID, SWAMP_PHANTOM } from '../../world/blocks/Block';
import { PlayerBody } from '../motion/Physics';
import { TimedEffects } from './TimedEffects';

export type GameMode = 'survival' | 'creative';

export interface HealthEvents {
  /** 本帧死了吗（血量扣到 0） */
  died: boolean;
  /** 本帧受伤了吗（HUD 可以闪一下） */
  hurt: boolean;
  cause?: string;
}

/** 每种泽液的扣血节奏表（溺泽液不在表里——它是"水"，憋气扣血走溺水那套） */
const SWAMP_RULE: Record<number, { dmg: number; every: number }> = {
  [SWAMP_LIGHT]: SWAMP_HURT.LIGHT,
  [SWAMP_MID]: SWAMP_HURT.MID,
  [SWAMP_PHANTOM]: SWAMP_HURT.PHANTOM,
  [SWAMP_DEEP]: SWAMP_HURT.DEEP,
  [LAVA]: { dmg: 6, every: 1 }, // 泡岩浆每秒 6 血
};

export class Health {
  hp = HEALTH.MAX_HP;
  oxygen = HEALTH.OXYGEN_MAX;
  private drownTimer = 0;
  private invincible = 0;
  private regenT = 0; // 自动回血计时
  private field = false;
  private mobGuardT = 0;
  private spawnGuardT = 0;
  private recoveryT = SURVIVAL.RECOVERY_DELAY;
  private recovering = false;
  private lowAir = false;
  /** 仅用于当前重生提示，记录盔甲、护盾结算后的致命伤害。 */
  fatalHit?: { before: number; amount: number };
  /** 只通知实际扣血和治疗。读档、场景初始化及重生直接设置 hp，静默同步。 */
  onHpChange?: (before: number, after: number) => void;
  private swampT = 0; // 泡在泽液里的扣血计时
  private fireT = 0;  // 踩在火里的扣血计时（红火 1.5 秒、灵火 1 秒各扣半颗心）
  private fireId = 0; // 上一帧踩的火，中途换火/离火都重新计时
  private poisons = new TimedEffects(); // 中的毒（药水瓶砸的/喝的）
  private nightT = 0;                    // 夜视剩余秒数（吃夜光蓝菇）
  private slows = new TimedEffects();    // 食物给的缓慢回血（红花蜜茶/水果拼盘/茶）：每份各算各的，攒够一步回一次
  private swampId = 0;
  /** 春节卷：免伤期间也不消耗饥饿 */
  noHungerT = 0;
  /** 负面豁免剩余秒数（春卷/圣诞甜饼）：沼泽扣血与星空尸主动攻击都失效 */
  cleanseT = 0;
  private atkT = 0;
  private atkMult = 1;
  /** 伤害拦截器（菖蒲护盾）：传入原伤害返回实扣血量（0 = 这次全挡了）；不设就原样扣 */
  damageBlocker: ((amount: number) => number) | null = null;
  /** 怪物攻击拦截器（盔甲，2026-12-19）：和 damageBlocker 同一个约定，但只在 damage(..., mob = true) 时过。
   *  排在护盾前面：怪物打来的伤害先落到盔甲上，剩下的再过护盾、扣血 */
  mobDamageFilter: ((amount: number) => number) | null = null;

  constructor(private mode: GameMode, private onRespawn?: () => void) {}

  /** 统一的伤害入口：摔落/溺水/怪物攻击都走这里。
   *  mob = true 表示这一下是怪物打的（僵尸挠、苦力怕炸、河豚扎）：创造模式和免伤期间在下面第一行就挡掉，不惊动盔甲；
   *  挡不住的先过盔甲（mobDamageFilter），剩下的再过菖蒲护盾（damageBlocker） */
  damage(amount: number, mob = false): boolean {
    if (this.mode === 'creative' || this.hp <= 0 || this.invincible > 0 || this.spawnGuardT > 0) return false;
    if (mob && this.mobGuardT > 0) return false;
    if (mob && this.mobDamageFilter) amount = this.mobDamageFilter(amount);
    if (this.damageBlocker) amount = this.damageBlocker(amount);
    if (amount <= 0) return false;
    this.changeHp(-amount);
    if (mob && this.field) this.mobGuardT = SURVIVAL.HIT_GUARD;
    return true;
  }

  private changeHp(delta: number): void {
    const before = this.hp;
    this.hp = Math.min(HEALTH.MAX_HP, Math.max(0, before + delta));
    if (before === this.hp) return;
    if (this.hp < before) {
      if (this.hp === 0) this.fatalHit = { before, amount: -delta };
      this.recoveryT = SURVIVAL.RECOVERY_DELAY;
    }
    this.onHpChange?.(before, this.hp);
  }

  get hearts(): number {
    return this.hp / HEALTH.HP_PER_HEART;
  }

  get showStats(): boolean {
    return this.mode === 'survival';
  }

  update(dt: number, body: PlayerBody, fallDistance: number, field = false, fed = true): HealthEvents {
    const ev: HealthEvents = { died: false, hurt: false };
    const hurt = (amount: number, cause: string) => {
      if (this.damage(amount)) { ev.hurt = true; ev.cause = cause; }
    };
    this.field = field && this.showStats;
    // 帧间隔累减会有浮点尾差，到 0.5 秒边界就允许下一击。
    this.mobGuardT = this.field && this.mobGuardT - dt > 1e-9 ? this.mobGuardT - dt : 0;
    this.spawnGuardT = this.field ? Math.max(0, this.spawnGuardT - dt) : 0;
    this.invincible = Math.max(0, this.invincible - dt);
    this.noHungerT = Math.max(0, this.noHungerT - dt);
    this.cleanseT = Math.max(0, this.cleanseT - dt);
    this.atkT = Math.max(0, this.atkT - dt);

    // 泡在泽液里按各自的节奏掉血（离开泽液计时清零；春卷/甜饼的负面豁免期间不掉）
    if (this.swampId !== body.swampId) this.swampT = 0;
    this.swampId = body.swampId;
    const rule = SWAMP_RULE[body.swampId];
    if (rule && this.cleanseT <= 0) {
      this.swampT += dt;
      while (this.swampT + 1e-9 >= rule.every) {
        this.swampT = Math.max(0, this.swampT - rule.every);
        hurt(rule.dmg, body.swampId === LAVA ? '岩浆' : '泽液');
      }
      if (body.swampId === SWAMP_PHANTOM) body.swayT = SWAY.LINGER; // 泡幻泽液一直头晕
    } else {
      this.swampT = 0;
    }

    // 踩进火里：普通火 1.5 秒扣半颗血，灵火 1 秒扣半颗血；离开火或换了火种重新计时
    if (body.fireId !== this.fireId) { this.fireT = 0; this.fireId = body.fireId; }
    const fireEvery = body.fireId === 2 ? FIRE.HURT.blueEvery : body.fireId === 1 ? FIRE.HURT.redEvery : 0;
    if (fireEvery > 0) {
      this.fireT += dt;
      while (this.fireT + 1e-9 >= fireEvery) {
        this.fireT = Math.max(0, this.fireT - fireEvery);
        hurt(FIRE.HURT.damage, body.fireId === 2 ? '灵火' : '火焰');
      }
    } else {
      this.fireT = 0;
    }

    // 中毒效果发作：每种的毒自己数自己的秒
    this.poisons.update(dt, (amount) => hurt(amount, '中毒'));
    this.nightT = Math.max(0, this.nightT - dt); // 夜视倒计时

    // 食物给的缓慢回血：每份各算各的，攒够一步回一次（红花蜜茶 6 秒回 2 点 = 每 3 秒半颗心；茶每秒跳 1 颗整心）
    this.slows.update(dt, (amount) => {
      if (this.showStats && this.hp > 0) this.changeHp(amount);
    });
    body.swayPhase = body.swayT > 0 ? (body.swayPhase + dt) % SWAY.CYCLE : 0;

    // 氧气：头在水里慢慢耗，露出水面快速回满；喝了防溺瓶不耗氧
    if (body.headInWater && body.breathT <= 0) {
      this.oxygen = Math.max(0, this.oxygen - dt);
    } else {
      this.oxygen = Math.min(HEALTH.OXYGEN_MAX, this.oxygen + dt * 4);
      this.drownTimer = 0;
    }

    // 缺氧后按节奏扣血（防溺瓶没过期就不会缺氧）
    if (this.oxygen <= 0 && body.headInWater && body.breathT <= 0) {
      this.drownTimer += dt;
      if (this.drownTimer >= HEALTH.DROWN_INTERVAL) {
        this.drownTimer = 0;
        hurt(HEALTH.DROWN_DAMAGE, '溺水');
      }
    }

    // 摔落：超过安全高度才扣血
    const fall = this.field ? SURVIVAL : HEALTH;
    if (fallDistance > fall.FALL_SAFE) {
      const dmg = Math.round((fallDistance - fall.FALL_SAFE) * fall.FALL_DAMAGE);
      if (dmg > 0) hurt(dmg, '摔落');
    }

    this.lowAir = this.field && body.headInWater && body.breathT <= 0 && this.oxygen <= SURVIVAL.LOW_OXYGEN;
    const injured = this.showStats && this.hp > 0 && this.hp < HEALTH.MAX_HP;
    // 离开火、泽液、缺氧和中毒后重新计时，不能一边受持续伤害一边靠自动回血抵消。
    this.recovering = this.field && this.lowHealth && fed && !rule && !fireEvery && !this.lowAir && !this.poisons.remaining;
    if (!this.recovering) this.recoveryT = SURVIVAL.RECOVERY_DELAY;
    else if (!ev.hurt) {
      this.recoveryT -= dt;
      while (this.recoveryT <= 1e-9 && this.lowHealth) {
        this.changeHp(HEALTH.REGEN_HP);
        this.recoveryT += SURVIVAL.RECOVERY_EVERY;
      }
    }
    if (!this.field && injured) {
      this.regenT += dt;
      if (this.regenT >= HEALTH.REGEN_EVERY) {
        this.regenT = 0;
        this.changeHp(HEALTH.REGEN_HP);
      }
    }

    if (this.hp <= 0) ev.died = true;
    return ev;
  }

  /** 中一份毒：每 every 秒扣 dmg，持续 dur 秒（毒药用） */
  poison(dmg: number, every: number, dur: number): void {
    this.poisons.add(dmg, every, dur);
  }

  /** 夜视：接下来 dur 秒里看得见黑夜（吃夜光蓝菇 / 蘑菇拼盘的柔光照明） */
  nightVision(dur: number): void {
    this.nightT = Math.max(this.nightT, dur);
  }

  /** 缓慢回血：接下来 seconds 秒里一共回 total 点，每攒够 step 点回一次（缺省 1 点 = 半颗心；茶给 2 = 整颗心一秒一跳）。
   *  连着吃几份各算各的、互不覆盖（2026-12-13 之前是所有慢慢回血共用一个「最快的速率」，喝完茶再吃别的会被带快） */
  slowHeal(seconds: number, total: number, step = 1): void {
    this.slows.add(step, (step * seconds) / total, seconds);
  }

  /** 解毒：把身上中的毒一次清掉，返回清掉了几份（蒲公英凉茶） */
  curePoison(): number {
    return this.poisons.clear();
  }

  private get lowHealth(): boolean {
    return this.hp > 0 && this.hp <= SURVIVAL.LOW_HP;
  }

  get survivalHint(): string {
    if (this.lowAir) return '快上浮换气';
    if (this.field && this.lowHealth) return '血量低，先撤退';
    return '';
  }

  activeEffects():[string,number][]{
    return [
      ['重生保护', this.spawnGuardT], ['防连击', this.mobGuardT],
      ['回血', this.recovering && this.lowHealth ? this.recoveryT : 0],
      ['中毒',this.poisons.remaining],['夜视',this.nightT],['恢复',this.slows.remaining],['强攻',this.atkT],
    ];
  }
  get isNightVision(): boolean {
    return this.nightT > 0;
  }

  /** 春卷 / 圣诞甜饼：seconds 秒免伤、noHunger 秒不消耗饥饿、cleanse 秒负面豁免 */
  seasonShield(seconds: number, noHunger: number, cleanse: number): void {
    this.invincible = Math.max(this.invincible, seconds);
    this.noHungerT = Math.max(this.noHungerT, noHunger);
    this.cleanseT = Math.max(this.cleanseT, cleanse);
  }

  /** 丰收拼盘：接下来 seconds 秒里攻击力乘 mult */
  attackBoost(seconds: number, mult: number): void {
    this.atkT = Math.max(this.atkT, seconds);
    this.atkMult = Math.max(this.atkMult, mult);
  }

  /** 当前攻击倍率（MobCombat 用；没加成时是 1） */
  get attackMultiplier(): number {
    return this.atkT > 0 ? this.atkMult : 1;
  }

  /** 负面豁免生效中：沼泽/幻泽液扣血与星空尸主动攻击都不生效 */
  get isCleanse(): boolean {
    return this.cleanseT > 0;
  }

  /** 吃东西：按 EAT_HP 表回血/扣血，返回食物效果（不能吃返回 null） */
  eat(itemId: number): FoodEffect | null {
    const fx = EAT_HP[itemId];
    if (fx === undefined) return null;
    if (this.showStats) this.changeHp(fx.hp);
    return fx;
  }

  /** 香囊只救一次命，不走满血重生，也不重置饥饿。坠出世界会直接判死，血条可能还没归零。 */
  reviveWithPouch(fellOut: boolean): boolean {
    if (!this.showStats || (this.hp > 0 && !fellOut)) return false;
    this.fatalHit = undefined;
    this.recovering = false;
    this.regenT = 0;
    this.recoveryT = SURVIVAL.RECOVERY_DELAY;
    this.hp = 0;
    this.changeHp(SEASON_FOOD.POUCH_HEAL);
    // 沿用基础重生保护，防止围攻或持续伤害在刚救回的同一帧再次扣血。
    this.invincible = Math.max(this.invincible, HEALTH.RESPAWN_INVINCIBLE);
    return true;
  }

  /** 重生：满血满氧，毒也解了，送几秒无敌（顺便通知饥饿复位） */
  respawn(field = false): void {
    this.fatalHit = undefined;
    this.hp = HEALTH.MAX_HP;
    this.oxygen = HEALTH.OXYGEN_MAX;
    this.drownTimer = 0;
    this.swampT = 0;
    this.fireT = 0; this.fireId = 0;
    this.poisons.clear();
    this.swampId = 0;
    this.regenT = 0;
    this.mobGuardT = 0;
    this.spawnGuardT = field && this.showStats ? SURVIVAL.RESPAWN_GUARD : 0;
    this.recovering = this.lowAir = false;
    this.recoveryT = SURVIVAL.RECOVERY_DELAY;
    this.slows.clear(); // 死前吃下的慢慢回血也作废
    this.invincible = HEALTH.RESPAWN_INVINCIBLE;
    this.onRespawn?.();
  }
}
