/** NPC 落脚点 — 四季旅者、流浪商人共用：在玩家周围的环带里找一块站得上去的实地（数值在 config.NPC_SPOT）。
 *  原来是 TravelerSys 里的三个私有方法，2026-12-26 加流浪商人时抽出来，省得再抄一份 */

import { CHUNK, NPC_SPOT, SEASON_FOOD, WANDER_TRADER } from '../../config';
import { isLiquid, isSolid } from '../../world/blocks/Block';
import type { World } from '../../world/World';
import type { PlayerBody } from '../../player/motion/Physics';

/** 从 fromY 往下扫到第一个实心方块，返回它上面那格的 y；全是空气/水就返回 null（落不了脚） */
export function solidGroundY(world: World, x: number, z: number, fromY: number): number | null {
  const bx = Math.floor(x), bz = Math.floor(z);
  for (let y = Math.min(CHUNK.HEIGHT - 1, Math.floor(fromY)); y >= 0; y--) {
    const id = world.getBlock(bx, y, bz);
    if (isLiquid(id)) return null; // 海底的石头也实心，不能让商人站在水下
    if (isSolid(id)) return y + 1;
  }
  return null;
}

/** 给 NPC 挑落脚点：玩家周围 near ~ far 格的环带里挨个方位找有实地的点；全落空（四面全是海）就退回复活点旁。
 *  返回的 y 已经是能站的地面高度：先从玩家头顶往下找到地面，再从地面上方 LOOK_UP 格往下确认一次——
 *  地面上正好摞着别的东西时站到它顶上，而不是站进去 */
export function pickNpcSpot(
  world: World, body: PlayerBody, spawn: { x: number; y: number; z: number }, near: number, far: number,
  other?: { x: number; z: number },
): { x: number; y: number; z: number } {
  // 同一天到访时，两人的 M 键对话范围不要重叠。
  const occupied = (x: number, z: number) =>
    other && Math.hypot(x - other.x, z - other.z) < SEASON_FOOD.TALK_DIST + WANDER_TRADER.TALK_DIST;
  for (let i = 0; i < NPC_SPOT.DIRECTIONS; i++) {
    const ang = (i / NPC_SPOT.DIRECTIONS) * Math.PI * 2 + Math.random() * NPC_SPOT.JITTER;
    const d = near + Math.random() * (far - near);
    const x = body.x + Math.cos(ang) * d, z = body.z + Math.sin(ang) * d;
    if (occupied(x, z)) continue;
    const y = solidGroundY(world, x, z, body.y + NPC_SPOT.LOOK_DOWN);
    if (y === null) continue;
    const top = solidGroundY(world, x, z, y + NPC_SPOT.LOOK_UP);
    if (top !== null && top + 1 < CHUNK.HEIGHT) return { x, y: top, z };
  }
  const x = spawn.x + NPC_SPOT.SPAWN_DX, z = spawn.z + NPC_SPOT.SPAWN_DZ;
  return { x: occupied(x, z) ? spawn.x - NPC_SPOT.SPAWN_DX : x, y: spawn.y, z };
}
