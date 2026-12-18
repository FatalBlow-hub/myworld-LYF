/** 植物大战僵尸·弹道逻辑 — 子弹飞行/命中/穿透/腐败球（从 engine.ts 拆出）
 *
 *  2026-12-04 新弹种：aqua 水豆(可穿透) / epea 电能豆(麻痹) / roller 仙人掌刺球(穿透+命中停顿)。
 *  通用树桩（冰炬/未来炬/扬刀/水豆）在子弹穿过自己那一列时改造子弹，逻辑在 extra.ts。 */

import { COLS, plantCn, ZOMBIES, BALL_SPEED, BALL_AQUA_DMG, CACTUS_DWELL, EPOPPA_STUN, EPOPPA_KNOCK_CHANCE, EPOPPA_KNOCK_DIST, KNOCK_MAX_X, MOSSPEA_POISON } from './data';
import { JADE_FREEZE } from './jade-data';
import type { PvzSim } from './engine';
import { torchPass } from './extra';
import { wildTorchPass } from './wild';
import { isBossKind } from './boss';

export function tickProjs(sim: PvzSim, dt: number): void {
  for (const pr of sim.projs) {
    if ((pr.wait ?? 0) > 0) { pr.wait! -= dt; continue; } // 未来炬复制的子弹延迟0.1秒/刺球命中停顿
    // 抛物线弹（飞刀/蒲公英炸弹）：缓动飞向落点，落地瞬间才算命中（能越过坚果砸到后面的怪/气球）
    const landing = pr.kind === 'knife' || pr.kind === 'bomb';
    if (landing) pr.x += (pr.tx - pr.x) * Math.min(1, dt * 4);
    else {
      const prevX = pr.x; pr.x += pr.vx * dt;
      { // 狂野火炬/梨炬：植物全世界通用后（2026-12-06）哪个世界都可能带着，子弹穿过就变
        const c = wildTorchPass(sim, pr.kind, pr.row, prevX, pr.x, pr.dmg);
        if (c.kind !== pr.kind) { pr.kind = c.kind as never; pr.dmg = c.dmg; }
      }
      torchPass(sim, pr, prevX, pr.x); // 通用树桩：子弹穿过才触发
    }
    const landed = !landing || Math.abs(pr.tx - pr.x) < 0.15;
    // 子弹先拦腐败球：寒冰弹一发 -1（3 发打爆）；水豆一发 -1.5（两发打爆，穿透型水豆打穿继续飞）
    if (pr.kind === 'ice' || pr.kind === 'aqua') {
      // ballHits：穿透弹飞得慢，会连着好几帧留在球的判定范围里——记下打过的球，保证一个球只挨这一下
      const ball = sim.balls.find((b) => b.hp > 0 && b.row === pr.row && Math.abs(b.x - pr.x) < 0.45 && !pr.ballHits?.has(b));
      if (ball) {
        ball.hp -= pr.kind === 'ice' ? 1 : BALL_AQUA_DMG;
        if (ball.hp <= 0) sim.pushLog(pr.kind === 'ice' ? '寒冰打爆了腐败球！' : '水豆打爆了腐败球！');
        if (pr.kind === 'ice' || !pr.pierce) { pr.dmg = -1; continue; }
        (pr.ballHits ??= new Set()).add(ball);
      }
    }
    // 穿透弹（箭羽草/水豆穿透版/刺球）：打穿这一行所有僵尸，每只只结算一次
    if (pr.kind === 'arrow' || pr.kind === 'roller' || (pr.kind === 'aqua' && pr.pierce)) {
      for (const z of sim.zombies) {
        if (z.dead || z.row !== pr.row || Math.abs(z.x - pr.x) >= 0.45 || z.x <= 0 || z.charm || pr.hits!.has(z)) continue;
        if (pr.kind === 'roller' && ZOMBIES[z.kind].flying) continue; // 地面刺球打不到气球
        pr.hits!.add(z);
        if (ZOMBIES[z.kind].flying) sim.popBalloon(z); // 穿透弹打破气球后继续飞
        else {
          sim.hurt(z, pr.dmg);
          if (pr.ice) z.slowT = Math.max(z.slowT, 4); // 冰炬改造的子弹附冰
          if (pr.kind === 'roller') pr.wait = CACTUS_DWELL; // 命中停 0.2 秒再继续滚
        }
      }
    } else if (landing) {
      if (landed) {
        const hit = sim.zombies.find((z) => !z.dead && z.row === pr.row && Math.abs(z.x - pr.x) < 0.45 && z.x > 0 && !z.charm);
        if (hit) {
          if (ZOMBIES[hit.kind].flying) sim.popBalloon(hit);
          else {
            if (pr.space) hit.poisonT = Math.max(hit.poisonT, 3); // 超时空投手/太空蒲公英的太空弹：和直线弹一样附带太空效果（原来漏了，2026-12-13）
            sim.hurt(hit, pr.dmg);
          }
          pr.dmg = -1;
        }
      }
    } else {
      // 直线弹（豌豆/冰/毒/藓/小炸/电/水）：打同行第一个活僵尸（小炸弹能崩气球），不打魅惑队友
      const hit = sim.zombies.find((z) => !z.dead && z.row === pr.row && Math.abs(z.x - pr.x) < 0.45 && z.x > 0 && !z.charm
        && (pr.kind === 'minibomb' || !ZOMBIES[z.kind].flying));
      if (hit) {
        if (ZOMBIES[hit.kind].flying) { sim.popBalloon(hit); pr.dmg = -1; }
        else {
          // 先上状态再扣血：这一下要是把僵尸打死了，hurt() 里结算死亡时才知道它是「中毒死的」——毒死的僵尸脚下留毒液地块。
          // 原来是先扣血后上毒，被毒液弹/藓弹/太空弹一发打死的僵尸不留地块（2026-12-13 用户报障：
          // 受到太空效果死的僵尸不会留下毒液，原版 19 关起毒系植物没地方种）
          if (pr.kind === 'ice' || pr.ice) hit.slowT = 4;
          if (pr.kind === 'venom') hit.poisonT = 5;
          if (pr.space) hit.poisonT = Math.max(hit.poisonT, 3); // 太空子弹附带太空效果
          if (pr.kind === 'moss') hit.poisonT = Math.max(hit.poisonT, MOSSPEA_POISON);
          sim.hurt(hit, pr.dmg);
          if (pr.kind === 'epea') hit.zapT = EPOPPA_STUN; // 电能豆麻痹 0.5 秒
          if (pr.kind === 'jade') sim.emeraldFreeze(hit, JADE_FREEZE); // 翡翠子弹：绿色翡翠冰块冻 1 秒（车/BOSS 免疫）
          // 电能豆 1/3 概率把僵尸往后击退 0.5 格（2026-12-06 用户定）；BOSS 站桩不吃击退——
          // 它们的位置不会自己走回来，被推出右边界（x>10）后子弹够不着，这关就打不赢了。
          // 击退最多退到草坪右缘（KNOCK_MAX_X）：再往外就出屏了，玩家看到的是僵尸「突然隐身」（2026-12-06 用户报障）；
          // 屏幕外正在走进来的僵尸(x>右缘)算出来是 0，不会被反过来拽进草坪
          if (pr.kind === 'epea' && !hit.dead && !isBossKind(hit.kind) && Math.random() < EPOPPA_KNOCK_CHANCE) hit.x += Math.min(EPOPPA_KNOCK_DIST, Math.max(0, KNOCK_MAX_X - hit.x));
          pr.dmg = -1;
        }
      }
    }
    if (pr.x > COLS + 1 || (landing && landed)) pr.dmg = -1;
  }
  sim.projs = sim.projs.filter((p) => p.dmg >= 0);
  sim.balls = sim.balls.filter((b) => b.hp > 0);
}

/** 腐败球：沿行慢慢往家滚，碾过谁毁谁；打掉它的办法：寒冰弹 3 发 / 水豆 2 发 / 种冰霜菇一下（判定在 tickProjs 和 engine.plant） */
export function tickBalls(sim: PvzSim, dt: number): void {
  for (const b of sim.balls) {
    b.x -= BALL_SPEED * dt;
    const col = Math.floor(b.x);
    if (col >= 0 && col < COLS) {
      const p = sim.plantAt(b.row, col);
      if (p) { p.hp = 0; p.pumpkin = 0; sim.pushLog(`腐败球碾碎了${plantCn(p.kind, p.space)}！`); }
    }
    if (b.x < -0.5) b.hp = 0;
  }
  sim.balls = sim.balls.filter((b) => b.hp > 0);
}
