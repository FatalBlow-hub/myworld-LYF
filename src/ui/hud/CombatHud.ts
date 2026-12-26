import type { PlayerBody } from '../../player/motion/Physics';
import type { Health } from '../../player/stats/Health';
import type { Inventory } from '../../player/Inventory';
import type { Atlas } from '../../render/textures/Textures';
import type { MobHit, Mobs } from '../../entities/mobs/Mobs';
import { Zombie, ZOMBIE_NAMES } from '../../entities/mobs/Zombie';
import { Creeper } from '../../entities/mobs/Creeper';
import { ARMOR_HP, BLOCKS, GLASS_CONE, POUCH_CALAMUS, SWORD_OF, BLACK_PICKAXE } from '../../world/blocks/Block';
import { BLACK_PICK, CORRUPT, FIELD_VIEW } from '../../config';
import { itemIcon } from './itemIcon';
import { isWeapon } from '../panels/BagItems';

export class CombatHud {
  private gear = document.createElement('div');
  private status = document.createElement('div');
  private foe = document.createElement('div');
  private floats = document.createElement('div');
  private crosshair = document.getElementById('crosshair')!;
  private hitTimer = 0;
  private last = '';
  private danger = '';
  private effects = '';
  constructor(private atlas: Atlas) {
    this.gear.className = 'wear-strip';
    this.status.className = 'status-strip';
    this.foe.className = 'foe-meter';
    this.floats.className = 'combat-floats';
    document.getElementById('readouts')!.querySelector('.balance')!.after(this.gear, this.status);
    document.getElementById('paused')!.before(this.foe, this.floats);
  }

  reset() {
    clearTimeout(this.hitTimer);
    this.crosshair.classList.remove('melee-hit');
    this.last = this.effects = this.danger = '';
    for (const el of [this.gear, this.status, this.foe, this.floats]) el.replaceChildren();
  }

  gearState(inv: Inventory, slot: number, body: PlayerBody, h: Health) {
    const weapon = inv.weapon,
      plate = inv.bodyArmor,
      pouches = inv.armor[0]?.id === POUCH_CALAMUS ? inv.armor[0].count : 0,
      s = inv.hotbar[slot];
    const inactive = s && isWeapon(s.id) && s.id !== weapon?.id;
    const key = [weapon?.id, weapon?.count, weapon?.durability, plate?.id, plate?.durability, pouches, inactive].join('/');
    if (key !== this.last) {
      this.last = key;
      this.gear.replaceChildren();
      const badge = (id: number, value: number, capacity: number) => {
        const el = document.createElement('span'),
          im = new Image();
        const label = BLOCKS[id].cn;
        im.src = itemIcon(this.atlas, id);
        im.alt = label;
        const v = Number.isFinite(value) ? String(Math.ceil(value)) : '∞';
        el.title = label + ' · ' + v;
        el.append(im, v);
        el.classList.toggle('fragile', Number.isFinite(value) && capacity > 1 && value <= capacity * 0.2);
        this.gear.append(el);
      };
      if (weapon) {
        const id = weapon.id;
        const max =
          SWORD_OF[id]?.uses ?? (id === BLACK_PICKAXE ? BLACK_PICK.USES : id === GLASS_CONE ? weapon.count : Infinity);
        badge(id, weapon.durability ?? max, max);
      }
      if (plate) badge(plate.id, plate.durability ?? ARMOR_HP[plate.id], ARMOR_HP[plate.id]);
      if (pouches > 0) badge(POUCH_CALAMUS, pouches, pouches);
      if (inactive) {
        const tag = document.createElement('span');
        tag.className = 'not-worn';
        tag.textContent = '手持未装备';
        this.gear.append(tag);
      }
    }
    const all: [string, number][] = [
      [body.speedBoostMult < 1 ? '减速' : '急速', body.speedBoostT],
      ['快挖', body.hasteT],
      ['水息', body.breathT],
      ['冻结', body.frozenT],
      ['幻觉', body.swayT],
      ['反向', body.flipT],
      ['净化', h.cleanseT],
      ...h.activeEffects(),
    ];
    // 防连击仅半秒，按十分之一秒显示，避免误显示为 1 秒。
    const buffs = all.filter(([, t]) => t > 0).map(([name, t]) => {
      const seconds = name === '防连击' ? (Math.ceil(t * 10) / 10).toFixed(1) : Math.ceil(t);
      return name + ' ' + seconds + 's';
    });
    if (h.survivalHint) buffs.unshift(h.survivalHint);
    const text = buffs.join('|');
    if (text === this.effects) return;
    this.effects = text;
    this.status.replaceChildren(
      ...buffs.map((str) => {
        const el = document.createElement('span');
        if (str === h.survivalHint) el.className = 'urgent';
        el.textContent = str;
        return el;
      }),
    );
  }

  target(hit: MobHit | null, mobs: Mobs, body: PlayerBody) {
    let target = hit?.mob;
    const d = (m: Zombie | Creeper) => Math.hypot(body.x - m.x, body.z - m.z, body.y - m.y);
    let fuse: Creeper | undefined;
    for (const c of mobs.creepers) {
      if (!c.dead && c.fuse >= 0 && (!fuse || c.fuse < fuse.fuse) && d(c) < FIELD_VIEW.dangerDistance) fuse = c;
    }
    // 背后抬手也提醒，保留当前瞄准的敌人血量，爆炸倒计时优先。
    const threat = mobs.zombies.find((z) => z.windingUp && z.warning);
    if (fuse) target = fuse;
    else if (threat && (!(target instanceof Zombie || target instanceof Creeper) || target.dead)) target = threat;
    if (!(target instanceof Zombie || target instanceof Creeper) || target.dead) {
      if (this.danger) {
        this.foe.replaceChildren();
        this.danger = '';
      }
      return;
    }
    const name = target instanceof Zombie ? ZOMBIE_NAMES[target.kind] : '苦力怕';
    let warn =
      target instanceof Creeper
        ? target.fuse < 0
          ? ''
          : '爆炸 ' + Math.max(0, target.fuse).toFixed(1) + 's'
        : (target.warning === '近身危险' &&
            (target.usesZombieReach ? !target.inMeleeRange(body.x, body.y, body.z) : d(target) > 2)) ||
          (target.warning === '召唤' && d(target) > CORRUPT.RANGE)
          ? ''
          : target.warning;
    if (threat && !fuse) {
      const behind = (threat.x - body.x) * Math.sin(body.yaw) + (threat.z - body.z) * Math.cos(body.yaw) > 0;
      warn = (behind ? '身后 · ' : '') + ZOMBIE_NAMES[threat.kind] + threat.warning; // 「即将攻击」或免疫打断那一下的「不可打断」
    }
    const value = Math.max(0, Math.ceil(target.hp)),
      cap = target.fullHp;
    const key = name + value + '/' + cap + warn;
    if (key === this.danger) return;
    this.danger = key;
    this.foe.classList.toggle('warning', !!warn);
    this.foe.innerHTML =
      '<b>' +
      name +
      '</b><span>' +
      value +
      ' / ' +
      cap +
      '</span><i><em style="width:' +
      Math.min(100, (100 * value) / cap) +
      '%"></em></i>';
    if (warn) {
      const small = document.createElement('small');
      small.textContent = warn;
      this.foe.append(small);
    }
  }

  hit(value: number) {
    if (value <= 0) return;
    this.crosshair.classList.add('melee-hit');
    clearTimeout(this.hitTimer);
    this.hitTimer = window.setTimeout(() => this.crosshair.classList.remove('melee-hit'), FIELD_VIEW.hitMarkerMs);
    const n = document.createElement('b');
    n.textContent = '−' + +value.toFixed(2);
    n.style.marginLeft = (this.floats.childElementCount % 2 ? -33 : 26) + 'px';
    this.floats.append(n);
    setTimeout(() => n.remove(), 850);
  }
}
