/** 开局前的菜单流程 — 先问服务器"我是谁"，再按结果走本地 3 槽位菜单 / 登录界面 / 账号菜单 */

import { GameMode } from '../../player/stats/Health';
import { Auth, logout, probeAuth } from '../../ui/account/Auth';
import { pullSettings } from '../../ui/account/Settings';
import { AccountMenu, Menu } from '../../ui/panels/Menu';
import { forgetLocalSales, localWallet, readCardSession } from '../cardWallet';
import { connectWallet } from '../walletSync';
import type { CardWallet } from '../../../shared/rewardCards.mjs';
import { MAX_SLOTS, SaveData, deleteSave, listSaves, restoreBackups, setServerMode, syncServerSave } from '../Save';

/** 菜单选好之后：mode + 存档 + 槽位 + 是否直接去大厅 + 是否开新手教程 → 开局（2026-12-18 起默认始终有怪物） */
export type BeginGame = (mode: GameMode, save: SaveData | undefined, slot: number, toHall?: boolean, tutorial?: boolean, wallet?: CardWallet) => void;

/** 本地模式：浏览器存档 + 老的 3 槽位菜单（后端没开时的退路）；hallOk=false 时不显示大厅按钮 */
export async function showLocalMenu(start: BeginGame, hallOk: boolean): Promise<void> {
  // 浏览器里的档被清了的话，先从项目 saves/ 文件夹把备份搬回来
  await restoreBackups();
  const saves = listSaves();
  const begin: BeginGame = (mode, save, slot, hall, tutorial) => {
    let wallet: CardWallet | undefined;
    try {
      wallet = localWallet(slot, save, readCardSession());
    } catch { /* 卡册不可读时仍可进入原存档 */ }
    if (save && wallet) Object.assign(save, wallet);
    start(mode, save, slot, hall, tutorial, wallet);
  };
  const used = new Set(saves.map((s) => s.slot));
  const nextSlot = [1, 2, 3].slice(0, MAX_SLOTS).find((s) => !used.has(s)) ?? null;
  new Menu(
    {
      // 继续游戏：直接读档；开新档才走模式选择页
      onContinue: (slot) => {
        const s = saves.find((x) => x.slot === slot)!;
        begin(s.data.mode, s.data, slot);
      },
      onHall: (slot) => {
        const s = saves.find((x) => x.slot === slot)!;
        begin(s.data.mode, s.data, slot, true);
      },
      onPickMode: (mode) => begin(mode, undefined, nextSlot!),
      // 新手教程：有档就读当前选中的档带着教程玩，没档就开个生存新档
      onTutorial: (slot) => {
        const s = saves.find(item => item.slot === slot) ?? saves[0];
        if (s) begin(s.data.mode, s.data, s.slot, false, true);
        else if (nextSlot !== null) begin('survival', undefined, nextSlot, false, true);
      },
      onRestore: () => void restoreBackups(true).then(() => location.reload()),
      onDelete: (slot) => {
        try {
          forgetLocalSales(slot);
        } catch { /* 卡册损坏或存储不可用时，不阻止删除原小岛 */ }
        deleteSave(slot);
        location.reload(); // 刷新一下菜单就重新算空位了
      },
    },
    {
      saves: saves.map((s) => ({ slot: s.slot, mode: s.data.mode, islandType: s.data.islandType })),
      nextSlot,
      hall: hallOk, // 后端在才显示「大厅」按钮（排队要走联机）
    },
  );
}

/** 家长在游戏里设的强制项（禁创造）：游戏启动时拉一次，应用到开局
 *  服务端读档时也会覆盖，这里再应用一遍 = 「下次进游戏就生效」 */
export interface GameConfig {
  walletRev?: number;
  coins: number;
  cardSaleId?: number;
  everCreative: boolean;
  creativeBlocked: boolean;
}

/** 拉家长配置：没登录或后端不在就当没设置，不挡正常玩 */
async function fetchGameConfig(): Promise<GameConfig | null> {
  try {
    const r = await fetch('/api/game/config', { cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()) as GameConfig;
  } catch {
    return null;
  }
}

/** 服务器模式：已登录账号的菜单 — 服务器档先搬到本地 1 号槽再开玩，写档自动传回服务器 */
export async function showAccountMenu(name: string, begin: BeginGame): Promise<void> {
  setServerMode(true); // 从这开始，写档/删档都会同步到服务器
  // 偏好设置（自定义按键等）也一起拉：服务器那份盖过本地缓存，菜单键位说明按新键表画
  const [save, cfg] = await Promise.all([syncServerSave(name), fetchGameConfig(), pullSettings()]);
  // 家长设置优先：禁创造 → 强制生存（2026-12-18 起默认始终有怪物，不再有僵尸开关）
  const modeOf = (m: GameMode): GameMode => (cfg?.creativeBlocked ? 'survival' : m);
  const started = save ? { ...save, mode: modeOf(save.mode) } : null;
  let wallet: CardWallet | undefined;
  const updateWallet = (newWallet: CardWallet) => {
    wallet = newWallet;
    if (started) Object.assign(started, wallet);
  };
  // 配置和小岛并发读取，取流水较新的那份。菜单停留期间也要接收其他设备的交易。
  const latest = cfg && (!started || (cfg.walletRev ?? 0) > (started.walletRev ?? 0)) ? cfg : started;
  const live = connectWallet(name, {
    coins: latest?.coins ?? 0, cardSaleId: latest?.cardSaleId ?? 0, walletRev: latest?.walletRev ?? 0,
  });
  live.subscribe(updateWallet);
  new AccountMenu(
    {
      onCardWallet: (next) => live.accept(next),
      onContinue: () => begin(started!.mode, started!, 1),
      onHall: () => begin(started!.mode, started!, 1, true),
      onPickMode: (mode) => {
        // 第一次建岛带上预先卖卡的收入。明确选择重新开档时，按原规则重置旧岛资产。
        const initial = started ? { coins: 0, cardSaleId: started.cardSaleId ?? 0 } : wallet;
        begin(modeOf(mode), undefined, 1, false, false, initial);
      },
      // 新手教程：有档就读档带着教程玩，没档就开生存新档（家长禁创造时反正是生存）
      onTutorial: () => {
        if (started) begin(started.mode, started, 1, false, true);
        else begin(modeOf('survival'), undefined, 1, false, true, wallet);
      },
      onDelete: () => {
        deleteSave(1);
        location.reload();
      },
      onLogout: () => void logout().then(() => location.reload()),
    },
    {
      name,
      save: started ? { mode: started.mode, islandType: started.islandType } : null,
      creativeBlocked: !!cfg?.creativeBlocked,
    },
  );
}

/** 进游戏第一道门：后端没跑 → 本地菜单；后端在但没登录 → 登录界面；已登录 → 账号菜单 */
export async function runMenuFlow(begin: BeginGame): Promise<void> {
  const who = await probeAuth();
  if (who === 'off') {
    await showLocalMenu(begin, false); // 后端没跑：纯本地，大厅要联机所以不显示
  } else if (!who.name) {
    new Auth({
      onDone: () => location.reload(), // 登录成功刷新重进，带着 Cookie 走账号流程
      // 游客游玩开关（服务端 GUEST_PLAY，默认关）：关时不传 onLocal，登录页不给「不登录」入口
      onLocal: who.guest ? () => void showLocalMenu(begin, true) : undefined,
    });
  } else {
    await showAccountMenu(who.name, begin);
  }
}
