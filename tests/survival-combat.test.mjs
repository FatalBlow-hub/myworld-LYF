import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, shutdown } from './helpers/load.mjs';

after(shutdown);
const { hurtPlayer } = await load('/src/player/stats/damage.ts');
const { Health } = await load('/src/player/stats/Health.ts');
const { createBody } = await load('/src/player/motion/Physics.ts');
const { MobCombat } = await load('/src/core/actions/MobCombat.ts');
const { Survival } = await load('/src/core/actions/Survival.ts');
const { Zombie } = await load('/src/entities/mobs/Zombie.ts');
const { inMobAttackRange } = await load('/src/entities/mobs/attackRange.ts');
const { AIR, DIRT, LAVA, SWORD_SAKURA } = await load('/src/world/blocks/Block.ts');
const { ANIMAL, HEALTH, SURVIVAL, ZOMBIE } = await load('/src/config/index.ts');

function player() {
  const health = new Health('survival');
  const body = createBody(0.5, 0, 0.5);
  const tick = (dt, fall = 0, fed = true) => health.update(dt, body, fall, true, fed);
  tick(0);
  return { health, body, tick };
}

test('怪物打穿盔甲才触发保护，连击不重复磨甲，环境伤害仍然有效', () => {
  const { health, tick } = player();
  let armor = 3;
  let hits = 0;
  health.mobDamageFilter = n => {
    hits++;
    const absorbed = Math.min(armor, n);
    armor -= absorbed;
    return n - absorbed;
  };
  assert.equal(health.damage(2, true), false);
  assert.equal(health.damage(2, true), true);
  assert.equal(health.damage(3, true), false);
  assert.equal(hits, 2);
  assert.equal(health.damage(1), true);
  assert.equal(health.hp, HEALTH.MAX_HP - 2);
  tick(0.49);
  assert.equal(health.damage(3, true), false);
  tick(0.01);
  assert.equal(health.damage(3, true), true);
});

test('半血、低于半血和最后半颗心都能存活，伤害抵消后才判断死亡', () => {
  const { health, tick } = player();
  for (const hp of [10, 9, 5, 4, 1]) {
    health.hp = hp;
    assert.equal(tick(0.1).died, false);
    assert.equal(health.hp, hp);
  }
  health.hp = 9;
  health.mobDamageFilter = amount => amount - 2;
  assert.equal(hurtPlayer(health, 10, true).died, false);
  assert.equal(health.hp, 1);
  tick(0.5);
  assert.equal(hurtPlayer(health, 5, true).died, true);
  assert.deepEqual(health.fatalHit, { before: 1, amount: 3 });
  health.respawn(true);
  assert.equal(health.fatalHit, undefined);
});

test('安全第 10 秒首次回血，之后每 6 秒回 1 点，超过两颗心立即停止', () => {
  const { health, tick } = player();
  const remaining = () => health.activeEffects().find(([name]) => name === '回血')[1];
  health.hp = 2;
  tick(9.99);
  assert.equal(health.hp, 2);
  tick(0.01);
  assert.equal(health.hp, 3);
  tick(5.99);
  assert.equal(health.hp, 3);
  tick(0.01);
  assert.equal(health.hp, 4);
  tick(6);
  assert.equal(health.hp, 5);
  assert.equal(remaining(), 0);
  assert.equal(health.survivalHint, '');
  tick(90);
  assert.equal(health.hp, 5);
  health.damage(1);
  tick(9);
  assert.equal(health.hp, 4);
  tick(1);
  assert.equal(health.hp, 5);
});

test('再次受伤、挨饿或持续危险后要重新等满 10 秒', () => {
  const { health, tick, body } = player();
  health.hp = 4;
  tick(9);
  health.damage(1);
  tick(9);
  assert.equal(health.hp, 3);
  tick(10, 0, false);
  assert.equal(health.hp, 3);
  health.poison(1, 15, 14);
  tick(12);
  assert.equal(health.hp, 3);
  health.curePoison();
  body.headInWater = true;
  health.oxygen = 5;
  tick(1);
  assert.equal(health.survivalHint, '快上浮换气');
  body.headInWater = false;
  tick(9);
  assert.equal(health.hp, 3);
  tick(1);
  assert.equal(health.hp, 4);
});

test('野外摔落与致死原因，致命伤不被同帧食物慢回抹掉', () => {
  const { health, tick, body } = player();
  assert.equal(tick(0.01, 4).hurt, false);
  assert.equal(tick(0.01, 6).cause, '摔落');
  assert.equal(health.hp, HEALTH.MAX_HP - 3);
  health.hp = 1;
  body.swampId = LAVA;
  health.slowHeal(1, 1);
  assert.deepEqual(tick(1), { hurt: true, died: true, cause: '岩浆' });
});

test('离开野外清除额外保护，比赛不加快回血也不挡连击', () => {
  const { health, body, tick } = player();
  health.respawn(true);
  tick(3);
  assert.equal(health.damage(2, true), false);
  health.update(0, body, 0, false);
  assert.equal(health.damage(2, true), true);
  assert.equal(health.damage(2, true), true);
  health.update(10, body, 4, false);
  assert.equal(health.hp, HEALTH.MAX_HP - 4 - HEALTH.FALL_DAMAGE);
});

const floor = {
  ensureChunk() {},
  hitsBox: (_x, y) => y < 0,
  getBlock: (_x, y) => y < 0 ? DIRT : AIR,
};

test('抬手可躲开、受击可打断，必须重新抬手才会命中', () => {
  const z = new Zombie(0.5, 0, 0.5);
  const tick = (dt, x = 1.5) => z.update(dt, floor, x, 0, 0.5, true, true);
  assert.equal(tick(0), false);
  assert.equal(z.windingUp, true);
  assert.equal(tick(ZOMBIE.WINDUP, 6.6), false); // 距离僵尸中心 6.1 格
  assert.equal(z.windingUp, false);
  tick(0);
  z.hurt(1, 0);
  assert.equal(z.windingUp, false);
  assert.equal(tick(0), false);
  assert.equal(tick(ZOMBIE.WINDUP), true);
  assert.equal(tick(0), false);
});

test('僵尸攻击框随朝向旋转，前后各 6 格、左右各 1.4 格、高 3 格', () => {
  const hit = (x, z, yaw, y = 0) => inMobAttackRange(0, 0, 0, x, y, z, yaw);
  for (const sign of [1, -1]) {
    assert.equal(hit(0, sign * 6, 0), true);
    assert.equal(hit(0, sign * 6.01, 0), false);
    assert.equal(hit(sign * 1.39, 0, 0), true);
    assert.equal(hit(sign * 1.4, 0, 0), false);
    assert.equal(hit(sign * 6, 0, Math.PI / 2), true);
    assert.equal(hit(sign * 6.01, 0, Math.PI / 2), false);
    assert.equal(hit(0, sign * 1.41, Math.PI / 2), false);
    assert.equal(hit(4.2 * sign, 4.2 * sign, Math.PI / 4), true);
    assert.equal(hit(4.3 * sign, 4.3 * sign, Math.PI / 4), false);
    assert.equal(hit(sign, -sign, Math.PI / 4), false);
  }
  assert.equal(hit(0, 2.9, 0, 2.99), true);
  assert.equal(hit(0, 2.9, 0, 3), false);
  assert.equal(hit(0, 2.9, 0, -2), false);
  assert.equal(hit(0, 1.41), false); // 其他怪物沿用原来的范围
});

test('三种僵尸抬手后可横移躲开，仍在前后范围内会命中，老鼠和幽灵鬼不加长', () => {
  for (const kind of ['normal', 'blood', 'star']) {
    const z = new Zombie(0.5, 0, 0.5, kind);
    z.tpT = 3; // 避免瞬移改变测试位置
    const tick = (dt, x, depth) => z.update(dt, floor, x, 0, depth, true, true);
    assert.equal(tick(0, 6.5, 0.5), false);
    assert.equal(z.windingUp, true);
    assert.equal(tick(ZOMBIE.WINDUP, 2, 2), false);
    assert.equal(z.windingUp, false);
    assert.equal(tick(0, 6.5, 0.5), false);
    assert.equal(tick(ZOMBIE.WINDUP, -5.5, 0.5), true);
  }
  for (const kind of ['rat', 'ghost']) {
    const z = new Zombie(0.5, 0, 0.5, kind);
    assert.equal(z.update(0, floor, 3, 0, 0.5, true, false), false);
  }
});

test('抬手期间补墙能挡近战，挑战怪保留原来的即时命中', () => {
  const z = new Zombie(0.5, 0, 0.5);
  const wall = { ...floor, getBlock: (_x, y) => y === 1 ? DIRT : AIR };
  assert.equal(z.update(0, floor, 0.5, 2, 0.5, true, true), false);
  assert.equal(z.windingUp, true);
  assert.equal(z.update(0.4, wall, 0.5, 2, 0.5, true, true), false);
  assert.equal(z.windingUp, false);
  assert.equal(z.update(0, floor, 1, 0, 0.5, true, false), true);
});

test('重生绕开岩浆、火与无支撑的落点，保留原床坐标并清除控制', () => {
  const { health, body, tick } = player();
  const spawn = { x: 0.5, y: 0, z: 0.5 };
  const world = {
    ...floor,
    getBlock: (x, y, z) => x === 0 && y === 0 && z === 0 ? LAVA : floor.getBlock(x, y),
    hitsBox: (x, y) => y < 0 && x >= 0,
  };
  const survival = new Survival({ health, world, burning: (x, _y, z) => z !== 0.5 });
  body.flipT = body.frozenT = body.speedBoostT = 3;
  body.speedBoostMult = 0.5;
  survival.revive(body, spawn, true);
  assert.equal(body.x, 1.5);
  assert.equal(body.z, 0.5);
  assert.equal(spawn.x, 0.5);
  assert.equal(body.flipT + body.frozenT + body.speedBoostT, 0);
  tick(SURVIVAL.RESPAWN_GUARD);
  assert.equal(health.damage(1), true);
});

function melee(weapon) {
  let tap = false;
  const controls = { take: key => key === 'mine' && tap, isDown: () => false };
  const combat = new MobCombat(controls, { weapon, hotbar: [] }, () => 0, {}, {});
  return (mob, dt, press = false, dist = 1) => {
    tap = press;
    combat.update(mob && { mob, dist }, { yaw: 0 }, dt, () => {});
    return combat.struck;
  };
}

test('移开准星继续冷却，提前轻点仅对同一目标生效一次', () => {
  const tick = melee();
  const foe = { hurt() {} };
  assert.equal(tick(foe, 0, true), true);
  tick(null, ANIMAL.HIT_COOLDOWN);
  assert.equal(tick(foe, 0, true), true);
  assert.equal(tick(foe, 0.3, true), false);
  assert.equal(tick(foe, 0.1), true);
  assert.equal(tick(foe, 0.4), false);
  tick(foe, 0, true);
  tick(foe, 0.3, true);
  assert.equal(tick({ hurt() {} }, 0.1), false);
});

test('樱花剑超出距离不变成空手攻击，也不消耗下一刀和耐久', () => {
  const sword = { id: SWORD_SAKURA, durability: 8 };
  const tick = melee(sword);
  const foe = { hurt() {} };
  assert.equal(tick(foe, 0, true, 3.5), false);
  assert.equal(sword.durability, 8);
  assert.equal(tick(foe, 0, true, 3), true);
  assert.equal(sword.durability, 7);
});

test('野外击退不能把怪物塞进墙里', () => {
  const z = new Zombie(0.5, 0, 0.5);
  const wall = { ...floor, hitsBox: (_x, y, minZ) => y < 0 || minZ < 0 };
  z.update(0, wall, 0.5, 0, 1.5, true, true);
  z.hurt(1, 0);
  for (let i = 0; i < 6; i++) z.update(ZOMBIE.RECOIL_TIME / 6, wall, 0.5, 0, 1.5, true, true);
  assert.ok(z.z >= z.w / 2 && z.z < 0.5);
});
