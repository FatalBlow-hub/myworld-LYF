/** 植物大战僵尸·通用解锁植物 — 选关界面领取后全世界可用的 6 种
 *
 *  树桩四件套（冰炬/未来炬/扬刀/水豆）：不攻击，子弹「穿过自己那一列」时改造子弹；
 *  桃花剑客：近战攻击前方三格；香蕉炮：全排 30 倍伤后熄火 10 秒，开火时所在一整行地板闪黄（sim.flashRow）。 */

import {
  ZOMBIES, TORCH_PLANTS, HYDRO_DMG, HYDRO_PIERCE, BEAN_T,
} from './data';
import type { PvzSim, Plant, Zombie, Proj } from './engine';

const PEACH_RANGE = 3, PEACH_DMG = 1.5, PEACH_EVERY = 0.75;
const BANANA_DMG = 30, BANANA_REST = 10;

/** 通用植物每帧逻辑；返回 true = 已处理（引擎不用再走通用逻辑） */
export function tickExtra(sim: PvzSim, p: Plant, dt: number, inRow: Zombie[], _inRowGround: Zombie[]): boolean {
  const boosted = (p.boostT ?? 0) > 0;
  const beanInt = boosted ? (BEAN_T[p.kind]?.int ?? 0.5) : 0;
  switch (p.kind) {
    case 'peachsword': {
      // 桃花剑客：0.75 秒一次剑刺，打前方三格内所有僵尸（含气球），伤害=豌豆1.5倍
      if (inRow.length && p.t >= (boosted ? beanInt : sim.atkInterval(PEACH_EVERY))) {
        p.t = 0; p.swing = 0.35;
        for (const z of inRow) {
          if (z.x - p.col > PEACH_RANGE || z.x <= p.col) continue;
          if (ZOMBIES[z.kind].flying) sim.popBalloon(z);
          else sim.hurt(z, PEACH_DMG);
        }
      }
      return true;
    }
    case 'bananacannon': {
      // 香蕉炮：休息结束且本行有僵尸 → 按由近到远全排各挨 30 倍伤，然后熄火 10 秒
      if ((p.rest ?? 0) > 0) { p.rest! -= dt; return true; }
      if (inRow.length) {
        p.swing = 0.5;
        sim.flashRow(p.row); // 开火特效：所在一整行地板变黄，再慢慢淡回原色（2026-12-13 用户定）
        const sorted = [...inRow].sort((a, b) => a.x - b.x); // 近→远
        for (const z of sorted) {
          if (ZOMBIES[z.kind].flying) sim.popBalloon(z);
          else sim.hurt(z, BANANA_DMG);
        }
        p.rest = BANANA_REST;
        sim.pushLog('香蕉炮轰了整排僵尸，然后熄火休息了！');
      }
      return true;
    }
    default: return false;
  }
}

/** 子弹从 prevX 飞到 x 这段路上，穿过了哪些树桩就触发哪些效果（就地改造 pr） */
export function torchPass(sim: PvzSim, pr: Proj, prevX: number, x: number): void {
  for (const tp of sim.plants) {
    if (tp.row !== pr.row || tp.col < prevX || tp.col >= x) continue;
    if (!TORCH_PLANTS.includes(tp.kind)) continue;
    switch (tp.kind) {
      case 'icetorch':
        // 冰炬：火焰豌豆变普通豌豆；其他子弹附冰属性（命中减速）
        if (pr.kind === 'fire') { pr.kind = 'pea'; pr.dmg = 1; }
        else pr.ice = true;
        break;
      case 'futuretorch':
        // 未来炬：复制一颗一模一样的子弹，0.1 秒后从当前位置发射
        sim.projs.push({ ...pr, x: pr.x, hits: pr.hits ? new Set(pr.hits) : undefined, ballHits: pr.ballHits ? new Set(pr.ballHits) : undefined, wait: 0.1 });
        break;
      case 'swordtorch':
        // 扬刀树桩：子弹提速 + 伤害×1.5
        pr.vx *= 1.5; pr.dmg *= 1.5;
        break;
      case 'watertorch':
        // 水豆树桩：子弹变水豆，伤害=豌豆1.5倍，有概率穿透
        if (pr.kind !== 'aqua') {
          pr.kind = 'aqua'; pr.dmg = HYDRO_DMG;
          pr.pierce = pr.pierce || Math.random() < HYDRO_PIERCE;
          if (pr.pierce && !pr.hits) pr.hits = new Set();
        }
        break;
    }
  }
}
