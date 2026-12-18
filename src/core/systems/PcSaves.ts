/** 每台电脑一份的「植物大战僵尸」存档（2026-12-13 用户定：一台电脑一份存档，新造的电脑打开是全新的）
 *
 *  进度按电脑编号各存各的。没开电脑时读写落在账号级的旧进度上（还没造过电脑的玩家、测试钩子直接开打）。
 *  存档最外层原来的六个通关数（pvz / pvzAlien …）改成「这个玩家历史最高」，只用来判断通关奖励领过没有。 */

import { COMPUTER_SAVE } from '../../config';
import type { SaveData } from '../Save';

/** 一台电脑上的全部进度 */
export interface PcSave {
  level: number;     // 原版通关数
  alien: number;     // 外星来客通关数
  wild: number;      // 狂野世界通关数
  london: number;    // 伦敦世界通关数
  xian: number;      // 西安世界通关数
  jade: number;      // 翡翠之城通关数
  sun: number;       // 阳光罐余额
  unlocks: string[]; // 已领取的通用植物 kind
  pick: string[];    // 上一局带上的植物阵容
}
export type PcWorld = 'level' | 'alien' | 'wild' | 'london' | 'xian' | 'jade';
type PcNum = PcWorld | 'sun';
type PcList = 'unlocks' | 'pick';
export type PcOpenKind = 'kept' | 'fresh' | 'legacy';

const WORLDS: PcWorld[] = ['level', 'alien', 'wild', 'london', 'xian', 'jade'];

const blank = (): PcSave => ({ level: 0, alien: 0, wild: 0, london: 0, xian: 0, jade: 0, sun: 0, unlocks: [], pick: [] });
const count = (v: unknown): number => (typeof v === 'number' && v > 0 ? Math.floor(v) : 0);
const kinds = (v: unknown): string[] => (Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []);

/** 读一份进度：缺的、坏了的字段都按 0 / 空处理 */
function readSave(raw: unknown): PcSave {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    level: count(r.level), alien: count(r.alien), wild: count(r.wild), london: count(r.london),
    xian: count(r.xian), jade: count(r.jade), sun: count(r.sun), unlocks: kinds(r.unlocks), pick: kinds(r.pick),
  };
}

export class PcSaves {
  /** 每台电脑的进度：电脑编号 → 进度 */
  private table = new Map<number, PcSave>();
  /** 账号级历史最高通关数：通关奖励每个玩家每关只发一次，换电脑也不重置，看的就是它 */
  private best: Record<PcWorld, number> = { level: 0, alien: 0, wild: 0, london: 0, xian: 0, jade: 0 };
  /** 账号级的旧进度：更新前进度按玩家存，玩家更新后打开的第一台电脑把它认领走 */
  private legacy = blank();
  /** 当前读写的那份：没开电脑时就是 legacy */
  private cur: PcSave = this.legacy;
  /** 当前开着哪台电脑（0 = 没开） */
  private active = 0;

  /** 读档：每台电脑的进度、账号级的旧进度、历史最高都从存档里认回来；回到「没开电脑」的状态 */
  load(save: SaveData): void {
    this.table.clear();
    for (const [k, v] of Object.entries(save.pcs ?? {})) this.table.set(Number(k), readSave(v));
    this.legacy = readSave({
      level: save.pvz, alien: save.pvzAlien, wild: save.pvzWild, london: save.pvzLondon,
      xian: save.pvzXian, jade: save.pvzJade, sun: save.pvzSun, unlocks: save.pvzUnlocks, pick: save.pvzPick,
    });
    this.cur = this.legacy;
    this.active = 0;
    for (const w of WORLDS) {
      this.best[w] = Math.max(this.legacy[w], ...[...this.table.values()].map((r) => r[w]));
    }
  }

  /** 开一台电脑：切到它的进度。第一次见到的编号先建档——玩家更新后打开的第一台电脑认领旧进度，
   *  之后的都是全新的（新造的电脑打开是全新的存档） */
  open(serial: number): PcOpenKind {
    let rec = this.table.get(serial);
    const kind: PcOpenKind = rec ? 'kept' : this.table.size ? 'fresh' : 'legacy';
    if (!rec) {
      rec = this.table.size ? blank() : { ...this.legacy, unlocks: [...this.legacy.unlocks], pick: [...this.legacy.pick] };
      this.table.set(serial, rec);
    }
    this.cur = rec;
    this.active = serial;
    return kind;
  }

  num(field: PcNum): number { return this.cur[field]; }
  setNum(field: PcNum, v: number): void { this.cur[field] = v; }
  list(field: PcList): string[] { return this.cur[field]; }
  setList(field: PcList, v: string[]): void { this.cur[field] = v; }

  /** 这台电脑上通关：进度只增不减。返回 true = 这个玩家第一次打通到这一关（账号级，换电脑也不重置） */
  win(world: PcWorld, done: number): boolean {
    const first = done > this.best[world];
    if (first) this.best[world] = done;
    this.cur[world] = Math.max(this.cur[world], done);
    return first;
  }

  /** 账号级：这个玩家以前打到过这一关没有（这一关的通关奖励领过没有） */
  cleared(world: PcWorld, done: number): boolean { return done <= this.best[world]; }

  /** 给一台没开过机的电脑发编号：随机取（见 COMPUTER_SAVE），撞上自己已有的电脑就再抽一个 */
  next(): number {
    let n = 0;
    do { n = 1 + Math.floor(Math.random() * COMPUTER_SAVE.SERIAL_MAX); } while (this.table.has(n));
    return n;
  }

  /** 存档用：每台电脑的进度（拷贝）+ 账号级的历史最高和旧进度里的阳光罐/通用植物/阵容（最外层那几个字段照旧写它们） */
  snapshot(): { pcs: Record<string, PcSave>; best: Record<PcWorld, number>; sun: number; unlocks: string[]; pick: string[] } {
    const pcs = Object.fromEntries([...this.table].map(([k, r]) => [k, { ...r, unlocks: [...r.unlocks], pick: [...r.pick] }]));
    return { pcs, best: { ...this.best }, sun: this.legacy.sun, unlocks: [...this.legacy.unlocks], pick: [...this.legacy.pick] };
  }

  /** 测试钩子：当前开着哪台、每台电脑各存了什么 */
  debug() {
    return { active: this.active, best: { ...this.best }, pcs: Object.fromEntries(this.table) };
  }
}
