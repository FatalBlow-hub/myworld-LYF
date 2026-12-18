/** 物理 — 玩家是个长方体盒子：受重力、撞方块会停下、水里能游、能自动跨上一格台阶 */

import { PLAYER, SKATES, TANK, TEA_HAY_SPEED, WAISTBAG } from '../../config';
import { LAVA, SWAMP_DROWN, TEA_HAY, WATER, isLadder, isSwamp } from '../../world/blocks/Block';
import { World } from '../../world/World';
import { Controller } from './Controller';

export interface PlayerBody {
  /** 脚底位置 */
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** 朝向：yaw 左右转，pitch 抬头低头 */
  yaw: number; pitch: number;
  onGround: boolean;
  inWater: boolean;
  headInWater: boolean;
  /** 创造模式开着：无重力悬浮，空格升 Shift 降 */
  flying: boolean;
  /** 离地后到达过的最高点，用来算摔了多远 */
  fellFrom: number;
  /** 吃腌菜桶/橙子等食物的加速倒计时：>0 时按 speedBoostMult 倍率加速 */
  speedBoostT: number;
  /** 食物加速倍率（默认 1） */
  speedBoostMult: number;
  /** 穿着轮滑鞋（装备栏靴子格里是真货）→ 走路速度 ×1.5 */
  skating: boolean;
  /** 轮滑摔倒爬不起来的剩余秒数（>0 = 正躺着） */
  skateFallT: number;
  /** 玻璃腰包穿在腰包格时减速 */
  glassBag: boolean;
  /** 开着坦克：速度乘 2 */
  driving: boolean;
  /** 身体泡着的泽液 ID（0 = 没在泽液里），碰泽液扣血就靠它 */
  swampId: number;
  /** 正踩着的火（0 = 没踩火，1 = 普通红火，2 = 蓝色灵火）；Game 每帧从 FireSystem 读回来给 Health 扣血 */
  fireId: number;
  /** 幻泽液头晕倒计时：>0 时镜头左右摇摆 */
  swayT: number;
  swayPhase: number;
  /** 防溺药水倒计时：>0 时水下不耗氧气 */
  breathT: number;
  frozenT: number;
  /** 挖掘加速剩余秒数（水果拼盘）：>0 时挖得快 */
  hasteT: number;
  /** 方向反转剩余秒数（颠倒香蕉液）：>0 时前进变后退、左右转互换 */
  flipT: number;
}

export function createBody(x: number, y: number, z: number): PlayerBody {
  return { x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: false, inWater: false, headInWater: false, flying: false, fellFrom: y, speedBoostT: 0, speedBoostMult: 1, skating: false, skateFallT: 0, glassBag: false, driving: false, swampId: 0, fireId: 0, swayT: 0, swayPhase: 0, breathT: 0, frozenT: 0, hasteT: 0, flipT: 0 };
}

export interface FrameEvents {
  /** 本帧落地的掉落距离，没落地为 0 */
  fallDistance: number;
  /** 本帧实际水平移动距离（撞墙不算滑行） */
  horizontalDistance: number;
}

/** 宽 w、高 h 的盒子在 (x,y,z) 会不会卡进实心方块（玩家和动物共用，含异形碰撞盒）。
 *  leaf = 开着的门板也算（默认不算：小怪/动物照旧能挤过门板） */
export function collidesAABB(world: World, x: number, y: number, z: number, w: number, h: number, leaf = false): boolean {
  const hw = w / 2;
  return world.hitsBox(x - hw, y, z - hw, x + hw, y + h, z + hw, leaf);
}

/** 玩家的盒子占没占实心方块 */
function collides(world: World, x: number, y: number, z: number): boolean {
  return collidesAABB(world, x, y, z, PLAYER.WIDTH, PLAYER.HEIGHT);
}

/** 玩家的盒子是不是「只」卡在开着的门板里（别的实心方块都没碰到）：老存档里站在门板上的、传送落进门板的都算 */
function inOpenLeaf(world: World, x: number, y: number, z: number): boolean {
  return !collides(world, x, y, z) && collidesAABB(world, x, y, z, PLAYER.WIDTH, PLAYER.HEIGHT, true);
}

/** 会走路的盒子（动物/僵尸共用）水平挪一步：撞墙就试试抬 1 格跨上去 */
export function stepWalk(
  world: World,
  x: number, y: number, z: number,
  dx: number, dz: number,
  w: number, h: number,
): { x: number; y: number; z: number; moved: boolean } {
  if (!collidesAABB(world, x + dx, y, z + dz, w, h)) {
    return { x: x + dx, y, z: z + dz, moved: true };
  }
  if (!collidesAABB(world, x + dx, y + 1, z + dz, w, h) &&
      !collidesAABB(world, x, y + 1, z, w, h)) {
    return { x: x + dx, y: y + 1, z: z + dz, moved: true };
  }
  return { x, y, z, moved: false };
}

function isWaterAt(world: World, x: number, y: number, z: number): boolean {
  const id = world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
  return id === WATER || id === SWAMP_DROWN; // 溺泽液和水一样：能游泳也会憋气
}

/** 这格是什么泽液（不是泽液返回 0） */
function swampAt(world: World, x: number, y: number, z: number): number {
  const half = PLAYER.WIDTH / 2;
  for (let bx = Math.floor(x - half); bx < x + half; bx++) {
    for (let bz = Math.floor(z - half); bz < z + half; bz++) {
      for (let by = Math.floor(y); by < y + PLAYER.HEIGHT; by++) {
        const id = world.getBlock(bx, by, bz);
        if (isSwamp(id) || id === LAVA) return id;
      }
    }
  }
  return 0;
}

/** 身体（长方体）有没有泡在干茶草方块里：它没有碰撞，人能整个走进去，但走得慢 */
function inTeaHay(world: World, x: number, y: number, z: number): boolean {
  const half = PLAYER.WIDTH / 2;
  for (let bx = Math.floor(x - half); bx < x + half; bx++) {
    for (let bz = Math.floor(z - half); bz < z + half; bz++) {
      for (let by = Math.floor(y); by < y + PLAYER.HEIGHT; by++) {
        if (world.getBlock(bx, by, bz) === TEA_HAY) return true;
      }
    }
  }
  return false;
}

function isLadderAt(world: World, x: number, y: number, z: number): boolean {
  return isLadder(world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)));
}

/** 一轴一轴地挪，撞了就退回；水平方向撞墙且在地面时尝试跨上一格 */
function moveAxis(body: PlayerBody, world: World, axis: 'x' | 'y' | 'z', delta: number): boolean {
  if (delta === 0) return false;
  const old = body[axis];
  // 开着的门板只挡「走进去」：挪之前就站在门板里（老存档/传送）的放行，不然一进游戏就卡死，永远走不出来
  const inLeaf = inOpenLeaf(world, body.x, body.y, body.z);
  body[axis] += delta;
  if (!collidesAABB(world, body.x, body.y, body.z, PLAYER.WIDTH, PLAYER.HEIGHT, !inLeaf)) return false;
  body[axis] = old;

  // 水平方向撞墙 + 站地上 → 试试抬高 1 格走过去（走楼梯的感觉）
  if (axis !== 'y' && body.onGround) {
    body.y += 1;
    body[axis] += delta;
    if (!collidesAABB(world, body.x, body.y, body.z, PLAYER.WIDTH, PLAYER.HEIGHT, !inLeaf)) return false;
    body[axis] = old;
    body.y -= 1;
  }
  return true; // 真撞上了
}

/** 每帧更新：读按键意图 → 改速度 → 移动+碰撞 → 返回本帧事件 */
export function stepPhysics(body: PlayerBody, world: World, input: Controller, dt: number): FrameEvents {
  // 临时状态倒计时：挖掘加速 / 方向反转
  body.hasteT = Math.max(0, body.hasteT - dt);
  body.flipT = Math.max(0, body.flipT - dt);
  const flipped = body.flipT > 0; // 颠倒香蕉液：往右转变成往左转
  // 转向与视线（键盘当摇杆用）
  if (input.isDown('turnLeft')) body.yaw += (flipped ? -1 : 1) * PLAYER.TURN_SPEED * dt;
  if (input.isDown('turnRight')) body.yaw -= (flipped ? -1 : 1) * PLAYER.TURN_SPEED * dt;
  if (input.isDown('lookUp')) body.pitch += PLAYER.LOOK_SPEED * dt;
  if (input.isDown('lookDown')) body.pitch -= PLAYER.LOOK_SPEED * dt;
  body.pitch = Math.max(-PLAYER.LOOK_LIMIT, Math.min(PLAYER.LOOK_LIMIT, body.pitch));

  // 身体在水里吗：脚踩水或腰泡水算游泳，眼泡水算"头在水里"
  body.inWater = isWaterAt(world, body.x, body.y + 0.2, body.z) || isWaterAt(world, body.x, body.y + 0.9, body.z);
  body.headInWater = isWaterAt(world, body.x, body.y + PLAYER.EYE, body.z);
  // 人站在梯子格子里就算在爬（梯子不是实心，能走进去贴着墙）
  const onLadder =
    isLadderAt(world, body.x, body.y + 0.1, body.z) ||
    isLadderAt(world, body.x, body.y + 0.9, body.z) ||
    isLadderAt(world, body.x, body.y + PLAYER.EYE, body.z);

  // 泡在什么泽液里：脚踩到或腰泡到都算"碰到"（扣血按泽液种类来）
  body.swampId = swampAt(world, body.x, body.y, body.z);
  body.inWater ||= body.swampId !== 0;
  body.headInWater ||= body.swampId === SWAMP_DROWN;

  // 水平速度：直接给速度（街机手感），水里打个折，吃腌菜桶/橙子跑得快，泡在干茶草方块里走得慢
  body.speedBoostT = Math.max(0, body.speedBoostT - dt);
  if (body.speedBoostT <= 0) body.speedBoostMult = 1;
  body.swayT = Math.max(0, body.swayT - dt);   // 幻泽液头晕倒计时
  body.breathT = Math.max(0, body.breathT - dt); // 防溺药水倒计时
  body.frozenT = Math.max(0, body.frozenT - dt);
  const flip = flipped ? -1 : 1; // 颠倒香蕉液：前进就是后退、往右就是往左
  const fwd = body.frozenT > 0 ? 0 : flip * ((input.isDown('forward') ? 1 : 0) - (input.isDown('back') ? 1 : 0));
  const strafe = body.frozenT > 0 ? 0 : flip * ((input.isDown('strafeRight') ? 1 : 0) - (input.isDown('strafeLeft') ? 1 : 0));
  const fx = -Math.sin(body.yaw);  // 前方（yaw=0 时朝 -z）
  const fz = -Math.cos(body.yaw);
  const rx = Math.cos(body.yaw);   // 右手边：前向量绕 Y 转 -90°
  const rz = -Math.sin(body.yaw);
  const boost = body.speedBoostT > 0 ? body.speedBoostMult : 1;
  const skateMult = body.skating && !body.driving ? SKATES.SPEED_MULT : 1;
  const bagMult = body.glassBag ? WAISTBAG.GLASS_SPEED : 1;
  // 泡在干茶草方块里：没有碰撞，但脚/身子/头有一部分在里面就走得慢（创造模式飞行不算走路）
  const hayMult = body.flying ? 1 : inTeaHay(world, body.x, body.y, body.z) ? TEA_HAY_SPEED : 1;
  const speed = PLAYER.SPEED * boost * (body.driving ? TANK.SPEED_MULT : 1) * skateMult * bagMult * hayMult * (body.inWater ? 0.55 : body.flying ? PLAYER.FLY_MOVE : 1);
  // 前后 + 横移合成一个方向；斜着走要归一化，不然对角线会比直线快 1.41 倍
  let mx = fwd * fx + strafe * rx;
  let mz = fwd * fz + strafe * rz;
  const mlen = Math.hypot(mx, mz);
  if (mlen > 1) { mx /= mlen; mz /= mlen; }
  body.vx = mx * speed;
  body.vz = mz * speed;
  // 轮滑摔倒躺着：动不了也跳不了（倒计时结束自己站起来）
  if (body.skateFallT > 0) {
    body.skateFallT = Math.max(0, body.skateFallT - dt);
    body.vx = 0; body.vz = 0;
  }

  // 垂直速度：摔倒期间保持躺着，其他时候按飞行/水中/陆地规则更新
  if (body.skateFallT > 0 || body.frozenT > 0) {
    body.vy = 0;
  } else if (body.flying && !body.inWater) {
    const rise = (input.isDown('jump') ? 1 : 0) - (input.isDown('descend') ? 1 : 0);
    body.vy = rise * PLAYER.FLY_SPEED;
  } else if (body.inWater) {
    body.vy -= PLAYER.WATER_GRAVITY * dt;
    body.vy *= Math.max(0, 1 - PLAYER.WATER_DRAG * dt);
    if (input.isDown('jump')) body.vy = PLAYER.SWIM_UP;
  } else if (onLadder) {
    // 爬梯子：按住↑往上爬、↓往下爬，松开就挂住不动（也不会摔）
    body.vy = fwd * PLAYER.CLIMB;
  } else {
    body.vy -= PLAYER.GRAVITY * dt;
    if (input.isDown('jump') && body.onGround && body.skateFallT <= 0) {
      body.vy = PLAYER.JUMP;
      body.onGround = false;
    }
  }

  // 离地后记住最高点，落地时算摔落距离；在梯子上不算"悬空"，摔不了
  if (!body.onGround && body.y > body.fellFrom) body.fellFrom = body.y;
  if (onLadder) body.fellFrom = body.y;

  const events: FrameEvents = { fallDistance: 0, horizontalDistance: 0 };
  const wasFalling = body.vy < 0;

  const startX = body.x;
  const startZ = body.z;
  moveAxis(body, world, 'x', body.vx * dt);
  moveAxis(body, world, 'z', body.vz * dt);
  events.horizontalDistance = Math.hypot(body.x - startX, body.z - startZ);
  const hitY = moveAxis(body, world, 'y', body.vy * dt);
  if (hitY) {
    if (wasFalling && !body.onGround && !body.inWater) {
      events.fallDistance = Math.max(0, body.fellFrom - body.y);
    }
    if (body.vy < 0) {
      body.onGround = true;
      body.fellFrom = body.y;
    }
    body.vy = 0;
  } else if (body.vy !== 0 || body.inWater) {
    body.onGround = false;
  }

  // 掉出世界兜底：拉回出生高度（理论上一辈子不该触发）
  if (body.y < -10) {
    body.y = 80;
    body.vy = 0;
  }

  return events;
}
