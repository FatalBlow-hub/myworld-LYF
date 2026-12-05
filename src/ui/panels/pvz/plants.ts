/** 植物大战僵尸·植物逻辑 — 每帧结算产阳光/发射/啃咬特例/死亡清理（从 engine.ts 拆出）
 *
 *  狂野植物走 wild.ts，通用解锁植物（桃花剑客/香蕉炮）走 extra.ts，
 *  伦敦植物走 london.ts；本文件只管原版+外星共用的通用逻辑。 */

import {
  COLS, PLANTS, ZOMBIES, PlantKind, POTATO_ARM, POTATO_DMG, CHOMPER_CHEW,
  SUN_VALUE, SUNBUD_VALUE, SUNFLOWER_EVERY, SUNBUD_EVERY, MOSSPEA_INT, MOSSPEA_DMG,
  VENOMBUD_EVERY, COPY_DELAY,
  SUNEARD_EVERY, SUNEARD_VALUE, SUNEARD_AURA, VSPIKE_POISON, ISPIKE_SLOW, BEAN_T,
} from './data';
import type { PvzSim, Zombie } from './engine';
import { tickWild, wildDeath } from './wild';
import { tickExtra } from './extra';
import { tickLondon } from './london';

const SPIKE_KINDS: PlantKind[] = ['spike', 'venomspike', 'icespike', 'espike', 'wspike'];

export function tickPlants(sim: PvzSim, dt: number): void {
  for (const p of sim.plants) {
    p.t += dt;
    if ((p.boostT ?? 0) > 0) p.boostT! -= dt; // 能量豆大招倒计时
    if ((p.swing ?? 0) > 0) p.swing! -= dt;   // 近战攻击特效倒计时
    const boosted = (p.boostT ?? 0) > 0;
    const beanInt = boosted ? (BEAN_T[p.kind]?.int ?? 0.5) : 0;
    const inRow = sim.zombies.filter((z) => !z.dead && z.row === p.row && z.x > p.col && z.state !== 'gone' && !z.charm);
    const inRowGround = inRow.filter((z) => !ZOMBIES[z.kind].flying); // 地面射手不会对气球开火
    if (sim.wild && tickWild(sim, p, dt, inRowGround)) continue;
    if (tickExtra(sim, p, dt, inRow, inRowGround)) continue;
    if (sim.london && tickLondon(sim, p, dt, inRowGround)) continue;
    const sunMul = sim.sunRateT > 0 ? 2 : 1;
    // 光穗草光环：3×3 内的向日葵/阳光小花产速×1.25
    const earMul = (p.kind === 'sunflower' || p.kind === 'sunbud' || p.kind === 'lsun')
      && sim.plants.some((q) => q.kind === 'sunear' && q !== p && Math.abs(q.row - p.row) <= 1 && Math.abs(q.col - p.col) <= 1) ? SUNEARD_AURA : 1;
    if (p.kind === 'sunflower' || p.kind === 'lsun') {
      // 伦敦向日葵和原版完全一样（含大招模板走 BEAN_T.lsun）
      const every = p.kind === 'lsun' ? (boosted ? beanInt : SUNFLOWER_EVERY / sunMul / earMul) : (boosted ? beanInt : SUNFLOWER_EVERY / sunMul / earMul);
      if (p.t >= every) { p.t = 0; sim.sunNear(p, SUN_VALUE); if (sim.alien && Math.random() < 0.4) sim.sunNear(p, SUN_VALUE); }
    }
    if (p.kind === 'sunbud' && p.t >= (boosted ? beanInt : SUNBUD_EVERY / sunMul / earMul)) { p.t = 0; sim.sunNear(p, SUNBUD_VALUE); }
    if (p.kind === 'sunear' && p.t >= SUNEARD_EVERY / sunMul) { p.t = 0; sim.sunNear(p, SUNEARD_VALUE); }
    if (p.kind === 'venombud' && p.t >= (boosted ? beanInt : VENOMBUD_EVERY / sunMul)) { p.t = 0; sim.sunNear(p, SUN_VALUE); }
    if (p.kind === 'sunbloom') {
      // 阳光蓓蕾：种下就转圈，5 秒内每半秒洒一个 15 阳光（共 150），洒完消失
      const drops = Math.min(10, Math.floor(p.t / 0.5));
      while ((p.drops ?? 0) < drops) { p.drops = (p.drops ?? 0) + 1; sim.sunNear(p, 15); }
      if (p.t >= 5.2) { p.hp = 0; sim.pushLog('阳光蓓蕾洒完阳光，消失了'); }
    }
    if (p.kind === 'mosspea' && inRowGround.length && p.t >= (boosted ? beanInt : sim.atkInterval(MOSSPEA_INT))) {
      p.t = 0;
      sim.projs.push({ kind: 'moss', row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: MOSSPEA_DMG });
    }
    if (p.kind === 'specialpea' && inRowGround.length && p.t >= (boosted ? beanInt : sim.atkInterval(1.4))) {
      p.t = 0;
      const roll = () => Math.random() < 0.5 ? 'pea' as const
        : (['venom', 'ice', 'minibomb'] as const)[Math.floor(Math.random() * 3)];
      // 吃豆：12 秒每 1/6 秒单发；平时：一次三连发
      const shots = boosted ? 1 : 3;
      for (let n = 0; n < shots; n++) {
        const kind = roll();
        sim.projs.push({ kind, row: p.row, x: p.col + 0.4 + n * 0.15, vx: 3.5, tx: COLS + 1, dmg: kind === 'minibomb' ? 2 : 1, space: sim.alien && kind !== 'pea' });
      }
    }
    if (p.kind === 'copycarrot' && !p.done && p.t >= COPY_DELAY) {
      for (const q of sim.plants) {
        if (Math.abs(q.row - p.row) <= 1 && Math.abs(q.col - p.col) <= 1) { q.kind = 'copycarrot'; q.hp = PLANTS.copycarrot.hp; q.done = true; }
      }
      sim.pushLog('复制胡萝卜把周围的植物都变成了自己！');
    }
    if ((p.kind === 'pea' || p.kind === 'snow' || p.kind === 'venom') && inRowGround.length && p.t >= (boosted ? beanInt : sim.atkInterval(1.4))) {
      p.t = 0;
      const kind = p.kind === 'snow' ? 'ice' : p.kind === 'venom' ? 'venom' : 'pea';
      const space = sim.alien && p.kind === 'pea';
      sim.projs.push({ kind, row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: 1, space });
      if (space && Math.random() < 0.4) sim.projs.push({ kind: 'pea', row: p.row, x: p.col + 0.55, vx: 3.5, tx: COLS + 1, dmg: 1, space: true }); // 太空豌豆40%双发
    }
    if (p.kind === 'arrow' && inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(1.4))) {
      p.t = 0;
      sim.projs.push({ kind: 'arrow', row: p.row, x: p.col + 0.4, vx: 3.5, tx: COLS + 1, dmg: 1, hits: new Set() });
    }
    if (p.kind === 'catapult' && inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(2.0))) {
      p.t = 0;
      const z = inRow.sort((a, b) => a.x - b.x)[0];
      sim.projs.push({ kind: 'knife', row: p.row, x: p.col, vx: 0, tx: z.x, dmg: 2, space: sim.alien && Math.random() < 0.25 }); // 抛物线直达落点，不被坚果挡
    }
    if (p.kind === 'dandelion' && inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(3.5))) {
      p.t = 0;
      const z = inRow.sort((a, b) => a.x - b.x)[0];
      sim.projs.push({ kind: 'bomb', row: p.row, x: p.col, vx: 0, tx: z.x, dmg: 2, space: sim.alien }); // 蒲公英炸弹：飘到僵尸头顶炸，能打气球
    }
    if (p.kind === 'potato') {
      if (!p.armed && p.t >= POTATO_ARM) { p.armed = true; sim.pushLog('土豆TNT成型了！'); }
      if (p.armed) {
        const hit = sim.zombies.find((z) => !z.dead && z.row === p.row && !z.charm && z.state !== 'dig' && z.state !== 'gone' && !ZOMBIES[z.kind].flying && Math.abs(z.x - p.col) < 0.85);
        if (hit) {
          // 只炸自己这一格：伤害=一个普通僵尸的满血——普通僵尸炸死，血尸/巨人只掉一截
          for (const z of sim.zombies.filter((z) => !z.dead && z.row === p.row && !ZOMBIES[z.kind].flying && Math.abs(z.x - p.col) <= 0.9)) sim.hurt(z, POTATO_DMG);
          p.hp = 0; sim.pushLog('轰！土豆TNT炸了');
        }
      }
    }
    if (p.kind === 'gloom' && p.t >= (boosted ? beanInt : sim.atkInterval(1))) {
      p.t = 0;
      // 氢能灯毒雾：平时 3×3 每秒 1 血；吃豆后 5×5 每 0.9 秒 1 血
      for (const z of sim.zombies) if (!z.dead && Math.abs(z.row - p.row) <= (boosted ? 2 : 1) && Math.abs(z.x - p.col) <= (boosted ? 2.5 : 1.5)) sim.hurt(z, 1);
    }
    if (SPIKE_KINDS.includes(p.kind) && p.kind !== 'espike' && p.kind !== 'wspike') {
      for (const z of sim.zombies) {
        if (z.dead || z.row !== p.row || Math.abs(z.x - p.col) >= 0.5) continue;
        if (z.kind === 'bike' || z.kind === 'camel') { sim.hurt(z, 999); p.hp = 0; sim.pushLog(`${PLANTS[p.kind].cn}扎爆了车轮！`); } // 自行车/骆驼免疫毒/减速，只爆胎
        else if (!ZOMBIES[z.kind].flying) {
          sim.hurt(z, 2 * dt);
          if (p.kind === 'venomspike' || (sim.alien && p.kind === 'spike')) z.poisonT = Math.max(z.poisonT, VSPIKE_POISON);
          if (p.kind === 'icespike') z.slowT = Math.max(z.slowT, ISPIKE_SLOW);
        }
        if (ZOMBIES[z.kind].flying) sim.popBalloon(z);
      }
    }
    if (p.kind === 'chomper' && p.t >= sim.atkInterval(0.4)) {
      p.t = 0;
      if ((p.chew ?? 0) > 0) { p.chew = (p.chew ?? 0) - 0.4; }
      else {
        const near = (z: Zombie) => !z.dead && z.row === p.row && Math.abs(z.x - p.col) < 1.2 && !z.charm && !ZOMBIES[z.kind].flying;
        // 嘴边有大块头（巨人/车/机甲）优先咬它：吞不下只能啃，每口 30，吞小怪才去嚼
        const big = sim.zombies.find((z) => near(z) && (z.kind === 'white' || z.kind === 'red' || z.kind === 'diamond' || z.kind === 'bike' || z.kind === 'camel' || z.kind === 'mech'));
        if (big) sim.hurt(big, 30);
        else {
          const prey = sim.zombies.find(near);
          if (prey) { prey.dead = true; sim.kills++; p.chew = CHOMPER_CHEW; sim.pushLog('大嘴花吞下了一只僵尸！'); }
        }
      }
    }
  }
  // 被啃完/炸完的植物清理（死前触发爆炸类效果）
  for (const p of sim.plants) {
    if (p.hp > 0) continue;
    if (sim.alien && p.kind === 'nut') { // 太空坚果：爆了（土豆雷范围伤害）
      for (const z of sim.zombies) if (!z.dead && z.row === p.row && Math.abs(z.x - p.col) < 0.45 && !ZOMBIES[z.kind].flying) sim.hurt(z, POTATO_DMG);
      sim.pushLog('太空坚果爆了！');
    }
    if (sim.wild) wildDeath(sim, p); // 爆炸坚果：3×3 炸
  }
  sim.plants = sim.plants.filter((p) => p.hp > 0);
}
