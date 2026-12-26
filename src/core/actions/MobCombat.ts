/** 生物战斗 — 玩家挥拳/用玻璃锥/拿剑攻击，并处理羊/猫的 M 键互动，以及拿胡萝卜驯服腐败老鼠 */

import { ANIMAL, CONE, HAMSTER, MELEE_BUFFER } from '../../config';
import { BLOCKS, CARROT, GLASS_CONE, LEAD_ROPE, ROPE, SWORD_OF } from '../../world/blocks/Block';
import { PlayerBody } from '../../player/motion/Physics';
import { Controller } from '../../player/motion/Controller';
import { Inventory } from '../../player/Inventory';
import { Hud } from '../../ui/hud/Hud';
import { Animal } from '../../entities/creatures/Animal';
import { inPlayerMeleeHeight } from '../../entities/mobs/attackRange';
import { MobHit, Mobs } from '../../entities/mobs/Mobs';
import { Zombie } from '../../entities/mobs/Zombie';

export class MobCombat {
  private hitCooldown = 0;
  private queued?: MobHit['mob'];
  struck = false;

  constructor(
    private controller: Controller,
    private inventory: Inventory,
    private slot: () => number,
    private hud: Hud,
    private mobs: Mobs,
    /** 当前攻击倍率（丰收拼盘 10 秒 ×1.25；没有加成时返回 1） */
    private atkMult: () => number = () => 1,
  ) {}

  update(
    mob: MobHit | null, body: PlayerBody, dt: number, useSheep: (sheep: Animal) => void,
    useAnimalRope?: (animal: Animal) => void,
  ): void {
    this.struck = false;
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    // 移开准星也走冷却。只记住同一目标、冷却末尾的一次轻点，离开目标即取消。
    if (!mob || mob.mob.dead) { this.queued = undefined; return; }
    if (this.queued !== mob.mob) this.queued = undefined;
    const weapon = this.inventory.weapon;
    const sword = weapon ? SWORD_OF[weapon.id] : undefined;
    const inReach = inPlayerMeleeHeight(body.y, mob.mob.y)
      && (sword?.reach === undefined || mob.dist <= sword.reach);
    if (!inReach) this.queued = undefined;
    if (this.controller.take('mine') && this.hitCooldown <= MELEE_BUFFER && inReach) this.queued = mob.mob;
    if (inReach && (this.controller.isDown('mine') || this.queued) && this.hitCooldown <= 1e-9) {
      this.queued = undefined;
      this.struck = true;
      // 樱花剑出手更快（0.33 秒一刀），其余武器跟空手同节奏（0.4 秒）
      this.hitCooldown = sword?.cooldown ?? ANIMAL.HIT_COOLDOWN;
      if (sword) {
        let dmg = ANIMAL.PUNCH_DAMAGE * sword.mult * this.atkMult();
        // 血腥之剑：20% 概率这一刀变 4 倍
        if (sword.critChance && sword.critMult && Math.random() < sword.critChance) {
          dmg *= sword.critMult;
          this.hud.showMessage('血腥暴击！');
        }
        mob.mob.hurt(dmg, body.yaw);
        // 雪花剑：被打的怪 1 秒走路减半速（鱼没有 slowT，不减速）
        if (sword.slowSeconds && 'slowT' in mob.mob) mob.mob.slowT = Math.max(mob.mob.slowT, sword.slowSeconds);
        // 砍一刀磨 1 点耐久，耐久用完剑断（创造模式不磨；无尽之剑耐久 Infinity 永不磨损）
        if (!this.inventory.infinite && Number.isFinite(sword.uses)) {
          weapon!.durability = (weapon!.durability ?? sword.uses) - 1;
          if (weapon!.durability <= 0) {
            this.inventory.armor[2] = null;
            this.hud.showMessage(`${BLOCKS[weapon!.id].cn}断了！`);
          }
        }
      } else if (weapon?.id === GLASS_CONE) {
        mob.mob.hurt(ANIMAL.PUNCH_DAMAGE * CONE.DMG_MULT * this.atkMult(), body.yaw);
        if (!this.inventory.infinite) {
          if (Math.random() < CONE.SURVIVE) this.hud.showMessage('玻璃锥没碎，还能再用！');
          else {
            weapon!.count--;
            if (weapon!.count <= 0) this.inventory.armor[2] = null;
            this.hud.showMessage('玻璃锥扎碎了！');
          }
        }
      } else {
        mob.mob.hurt(ANIMAL.PUNCH_DAMAGE * this.atkMult(), body.yaw);
      }
      if (mob.mob.dead) this.mobs.kill(mob.mob);
    }
    // 手里拿牵引绳索按 M（2026-11-01 设定）：拴动物跟普通绳索一样，怪物也能拴走（掉落物依旧不行——它不是活物）
    if (this.inventory.hotbar[this.slot()]?.id === LEAD_ROPE && this.controller.take('door')) {
      if (mob.mob instanceof Animal) useAnimalRope?.(mob.mob);
      else if (mob.mob instanceof Zombie && !mob.mob.inChallenge) {
        // 正在出「免疫打断」那一下的怪拴不住（2026-12-26 用户定：不然拴一下打一下、再拴一下，怪永远出手不了）
        if (mob.mob.unstoppable) this.hud.showMessage('它这一下拦不住，绳索拴不住！');
        else {
          mob.mob.leashed = !mob.mob.leashed;
          this.hud.showMessage(mob.mob.leashed ? '拴住了！它会跟着你走' : '解开了牵引绳索');
        }
      }
      return;
    }
    // 手里拿胡萝卜对准腐败老鼠按 M（2026-12-19 用户定；用户定了不写进手册）：一根胡萝卜 50% 把它驯服成仓鼠。
    // 排在牵引绳索后面：拿着绳索按 M 还是拴老鼠；挑战房里的老鼠不归这套（和拴绳索一样）。
    // dead 要判：上面按着攻击键时同一帧会先把老鼠打死（它只有 1 滴血），死老鼠不能再变仓鼠
    if (mob.mob instanceof Zombie && mob.mob.kind === 'rat' && !mob.mob.inChallenge && !mob.mob.dead
        && this.inventory.hotbar[this.slot()]?.id === CARROT && this.controller.take('door')) {
      this.tameRat(mob.mob);
      return;
    }
    // 手里拿绳索对准动物按 M：拴住/放开（所有动物都能拴，不等同于驯服）
    if (useAnimalRope && mob.mob instanceof Animal && this.inventory.hotbar[this.slot()]?.id === ROPE
        && this.controller.take('door')) {
      useAnimalRope(mob.mob);
      return;
    }
    if (mob.mob instanceof Animal && (mob.mob.kind === 'sheep' || mob.mob.kind === 'cat') && this.controller.take('door')) {
      useSheep(mob.mob);
    }
  }

  /** 拿胡萝卜驯服腐败老鼠（2026-12-19 用户定）：一根胡萝卜 50% 成功——腐败老鼠原地变成金黄色的仓鼠，
   *  一直跟着玩家；没成功胡萝卜也算被它吃了。创造模式不消耗胡萝卜（和驯羊/驯猫一样） */
  private tameRat(rat: Zombie): void {
    const s = this.inventory.hotbar[this.slot()]!;
    if (!this.inventory.infinite) {
      s.count--;
      if (s.count <= 0) this.inventory.hotbar[this.slot()] = null;
    }
    if (Math.random() < HAMSTER.TAME_CHANCE) {
      this.mobs.tameRat(rat);
      this.hud.showMessage('腐败老鼠变成了仓鼠！它会一直跟着你');
    } else {
      this.hud.showMessage('腐败老鼠把胡萝卜吃了，没驯服成功');
    }
  }
}
