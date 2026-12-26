/** PVZ 助力卡效果 — 从 engine.ts 拆出的卡面逻辑（控制文件行数） */
import type { PvzSim } from './engine';
import {
  ROWS, COLS, PLANTS, CARDS, CardKind, PlantKind, BEAN_T, TNUT_GOLD_HP,
  SUN_RATE_T, ATK_RATE_T, DAYTIME_T, HOURGLASS_DELAY, WIND_PUSH, plantCn,
} from './data';
import { SPACE_SKIN } from './space-data';
import { JADE_CARD_GEMS, JADE_CARD_FREEZE } from './jade-data';
import { pushBack } from './knockback';
import { isBossKind } from './boss';

/** 使用一张助力卡（一次性生效），返回提示文案 */
export function applyCard(sim: PvzSim, kind: CardKind): string {
  const d = CARDS[kind];
  switch (kind) {
    case 'sun150': sim.sun += 150; break;
    case 'sunRate': sim.sunRateT = Math.max(sim.sunRateT, SUN_RATE_T); break;
    case 'daytime':
      sim.sunRateT = Math.max(sim.sunRateT, DAYTIME_T);
      for (const z of sim.zombies) if (!z.dead && z.kind === 'balloon') sim.popBalloon(z);
      break;
    case 'atkRate': sim.atkRateT = Math.max(sim.atkRateT, ATK_RATE_T); break;
    case 'nutDrop': dropPlant(sim, 'nut'); break;
    case 'peaDrop': dropPlant(sim, 'pea'); break;
    case 'tntDrop': dropPlant(sim, 'potato'); break;
    case 'freeze': sim.freezeAll(); break;
    case 'hourglass': if (sim.wave < sim.level.waves.length) sim.waveWait += HOURGLASS_DELAY; break;
    case 'wind':
      for (const z of sim.zombies) {
        if (z.dead || z.kind === 'white' || z.kind === 'red' || z.kind === 'diamond' || z.kind === 'jwhite' || z.kind === 'jred') continue;
        pushBack(z, WIND_PUSH);
      }
      break;
    case 'freePlant': sim.freeNext = true; break;
    // —— 翡翠之城专属三张（2026-12-13 用户定）——
    case 'gems150': sim.gems += JADE_CARD_GEMS; break; // 翡翠小补：直接 +150 翡翠之石
    case 'emFreeze': // 翡翠冻：全场僵尸被翡翠冰块冻 5 秒（车和 BOSS 照旧免疫）
      for (const z of sim.zombies) if (!z.dead && z.state !== 'gone') sim.emeraldFreeze(z, JADE_CARD_FREEZE);
      break;
    case 'emShiny': // 今日翡翠闪耀日：屏幕内（已经走上草坪）的僵尸直接死亡；还在屏幕外往里走的不算，所以不等于直接通关。
      for (const z of sim.zombies) if (!z.dead && z.state !== 'gone' && z.x < COLS - 0.5 && !isBossKind(z.kind)) sim.hurt(z, z.hp);
      break;
  }
  return `用了助力卡「${d.cn}」！`;
}

/** 随机两个空格子白送一棵植物 */
function dropPlant(sim: PvzSim, kind: PlantKind): void {
  const empty: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!sim.plantAt(r, c)) empty.push([r, c]);
  for (let n = 0; n < 2 && empty.length; n++) {
    const [r, c] = empty.splice(Math.floor(Math.random() * empty.length), 1)[0];
    // 外星来客的关卡里白送的是太空版（带太空效果，和这一关的植物一致）；别的世界照旧送原版
    sim.plants.push({ kind, space: sim.alien && SPACE_SKIN[kind] !== undefined, row: r, col: c, hp: PLANTS[kind].hp, t: 0, chew: 0 });
  }
}

/** 能量豆点植物放大招；返回错误文案或 null（成功） */
export function useBeanOn(sim: PvzSim, row: number, col: number): string | null {
  const p = sim.plantAt(row, col);
  if (!p) return '这里没有植物';
  if (sim.beans <= 0) return '没有能量豆';
  if (p.kind === 'sunbloom') {
    // 阳光蓓蕾大招：在随机空格复制一个自己（复制出来的照常洒阳光）
    const empty: [number, number][] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!sim.plantAt(r, c)) empty.push([r, c]);
    if (!empty.length) return '草坪满了，没地方复制';
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    sim.plants.push({ kind: 'sunbloom', row: r, col: c, hp: PLANTS.sunbloom.hp, t: 0 });
  } else if (p.kind === 'spike' || p.kind === 'venomspike' || p.kind === 'icespike' || p.kind === 'wspike') { // 猛猖地刺也吸怪
    // 地刺大招：把 5×5 范围内的僵尸吸到自己格子上（全到才结束）
    p.boostT = 30;
  } else if (p.kind === 'toxin') {
    // 毒素菇大招：全屏僵尸中毒 5 秒（植物还在，被吃照常附毒）
    for (const z of sim.zombies) if (!z.dead && z.state !== 'gone') z.poisonT = Math.max(z.poisonT, 5);
  } else if (p.kind === 'soulweed') {
    // 蓝魂草大招：全屏僵尸先冻 1 秒再缓 4 秒
    for (const z of sim.zombies) if (!z.dead && z.state !== 'gone') { z.freezeT = Math.max(z.freezeT, 1); z.slowT = Math.max(z.slowT, 5); }
  } else if (p.kind === 'tnut') {
    // 铁质坚果大招：变金甲坚果，血量=普通坚果10倍
    p.goldArmor = true; p.hp = TNUT_GOLD_HP;
  } else {
    const d = BEAN_T[p.kind];
    if (!d) return '这棵植物放不了大招';
    p.boostT = d.dur;
  }
  sim.beans--;
  sim.pushLog(`${plantCn(p.kind, p.space)}吃了能量豆，放大招了！`);
  return null;
}
