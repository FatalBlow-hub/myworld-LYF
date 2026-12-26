/** 流浪商人 — 每逢周一来自己的岛上待一天，七样货里随机挑三样卖（2026-12-26 用户定；「周一来」是 AI 定的，见 config.WANDER_TRADER）。
 *  站到他旁边按 M 开货架。和四季旅者一样是个小人 NPC，两套各管各的，可以同时在岛上 */

import type { Scene } from 'three';
import { WANDER_TRADER } from '../../config';
import type { CharacterKind } from '../../entities/creatures/Character';
import { Traveler } from '../../entities/creatures/Traveler';
import { Controller } from '../../player/motion/Controller';
import type { PlayerBody } from '../../player/motion/Physics';
import type { World } from '../../world/World';
import type { ShopGood } from '../../world/economy/Shop';
import { wanderGoodsOf, WanderGood } from '../../world/economy/wanderGoods';
import { DIY_GOLD_MANUAL } from '../../world/recipes/GoldenItems';
import { dayOfYear, weekdayOf, type GameDate } from '../loops/Calendar';
import type { Hud } from '../../ui/hud/Hud';
import { isMobile } from '../../ui/touch/Platform';
import { pickNpcSpot } from './npcSpot';

/** 商人的形象：蓝水晶盔甲史蒂夫（四季旅者已经用了原版 / 艾利克斯 / 彩虹 / 南瓜头，挑个还没被占的） */
const TRADER_SKIN: CharacterKind = 'crystal';
export const WANDER_TRADER_NAME = '流浪商人';

/** 手册只用到这几下：学一条金色做法、能学的学没学齐、弹白纸 */
interface BookLike {
  learnGolden: () => { text: string; isNew: boolean };
  hasAllRandomGolden: () => boolean;
  showPaper: (text: string, golden?: boolean) => void;
}

type SceneMode = 'island' | 'hall' | 'visit' | 'void' | 'arena' | 'cs';

interface WanderCtx {
  scene: Scene;
  world: () => World;
  book: BookLike;
  hud: () => Hud | null;
  spawn: () => { x: number; y: number; z: number };
  body: () => PlayerBody | null;
  sceneMode: () => SceneMode;
  /** 游戏内日期：周几、第几天都从它算 */
  date: () => GameDate;
  controller: Controller;
  /** 开货架（EconomySystem 的售卖机面板，扣钱 / 发货 / 存档都从那边走） */
  openStall: (title: string, goods: ShopGood[]) => void;
}

export class WanderTraderSystem {
  private npc: Traveler | null = null;
  /** 这次带的货：按游戏日定，同一天进出岛、重开游戏都不换；goodsDay 记着是哪一天的 */
  private goods: WanderGood[] = [];
  private goodsDay = -1;
  /** 已经在哪一天喊过「商人来了」（一天只喊一次，进出大厅再回来不重复喊） */
  private announcedDay = -1;

  constructor(private ctx: WanderCtx) {}

  /** 每帧：只在「自己的岛 + 周一」出现，出现在玩家周围 8~12 格；换场景 / 过了周一即时收人 */
  tick(dt: number, traveler?: { x: number; z: number }): void {
    const date = this.ctx.date();
    const day = dayOfYear(date);
    const want = this.ctx.sceneMode() === 'island' && weekdayOf(date) === WANDER_TRADER.WEEKDAY;
    const body = this.ctx.body();
    // 年末可能连续两个周一。新一天重新选货、避开当天到访的旅者。
    if (this.npc && (!want || this.goodsDay !== day)) this.hide();
    if (!this.npc && want && body) {
      const spot = pickNpcSpot(this.ctx.world(), body, this.ctx.spawn(), WANDER_TRADER.NEAR, WANDER_TRADER.FAR, traveler);
      this.npc = new Traveler(spot.x, spot.y, spot.z, TRADER_SKIN, WANDER_TRADER_NAME);
      this.ctx.scene.add(this.npc.group);
      this.restock(day);
      this.announce(day);
    }
    this.npc?.update(dt, body?.x ?? 0, body?.z ?? 0);
  }

  /** 换上第 day 天该带的货 */
  private restock(day: number): void {
    this.goodsDay = day;
    this.goods = wanderGoodsOf(day);
  }

  /** 商人来了吆喝一声（一天只吆喝一次），不然玩家不知道该去找他 */
  private announce(day: number): void {
    if (this.announcedDay === day) return;
    this.announcedDay = day;
    const action = isMobile() ? '点「用」' : '按 M';
    this.ctx.hud()?.showMessage(`${WANDER_TRADER_NAME}今天在附近，走近${action}交易！`, 4.5);
  }

  /** 测试钩子：商人在不在场、位置、这次带的货（自动化验收用，正常玩法不走这里） */
  debugInfo(): { present: boolean; x?: number; y?: number; z?: number; goods: number[] } {
    const t = this.npc;
    if (!t) return { present: false, goods: [] };
    const p = t.group.position;
    return { present: true, x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), goods: this.goods.map((g) => g.id) };
  }

  hide(): void {
    if (!this.npc) return;
    this.ctx.scene.remove(this.npc.group);
    this.npc.dispose();
    this.npc = null;
  }

  /** 站在商人旁边按 M 开货架（Game 的 tick 里先把 door 键吃掉，免得同时触发方块的"使用"） */
  tryTalk(): void {
    if (!this.npc || this.ctx.sceneMode() !== 'island') return;
    const t = this.npc.group.position;
    const b = this.ctx.body();
    if (!b) return;
    if (Math.hypot(b.x - t.x, b.z - t.z) < WANDER_TRADER.TALK_DIST && this.ctx.controller.take('door')) {
      this.openShop();
    }
  }

  /** 开货架：这次带的三样货。黄金 DIY 手册在能学的都学会以后灰掉买不了（用户定） */
  private openShop(): void {
    this.ctx.openStall(WANDER_TRADER_NAME, this.goods.map((g) => this.toShopGood(g)));
  }

  private toShopGood(g: WanderGood): ShopGood {
    if (g.id !== DIY_GOLD_MANUAL) return { id: g.id, price: g.price };
    return {
      id: g.id, price: g.price,
      note: '随机学会一条还没学的金色做法',
      soldNote: '能学的金色做法都学会了',
      stock: () => this.ctx.book.hasAllRandomGolden() ? 0 : undefined,
      fulfil: () => this.giveGoldenManual(),
    };
  }

  /** 黄金 DIY 手册不进背包：买了直接学一条（和捡到一本一样），学会的那条弹白纸 */
  private giveGoldenManual(): void {
    const learned = this.ctx.book.learnGolden();
    this.ctx.book.showPaper(learned.text, true);
    this.ctx.hud()?.showMessage(learned.isNew ? '买到金色 DIY 手册，学会一条金色做法！' : '买到金色 DIY 手册，复习了一条金色做法', 3);
  }
}
