/** 击退和电豆共用草坪边界。排队进场的僵尸保留出生间隔，不能被定在屏幕外。 */
import type { Zombie } from './engine';
import { KNOCK_MAX_X, ZOMBIES } from './data';
import { isBossKind } from './boss';

export function electricTarget(z: Zombie): boolean {
  // 机甲的固定站位比草坪边缘靠右 0.1 格，但在画面内，仍可正常命中。
  return !z.dead && !z.charm && z.state !== 'gone' && !ZOMBIES[z.kind].flying
    && (z.x <= KNOCK_MAX_X || isBossKind(z.kind));
}

export function pushBack(z: Zombie, distance: number): void {
  if (z.dead || z.charm || z.state === 'gone' || isBossKind(z.kind) || z.x >= KNOCK_MAX_X) return;
  z.x = Math.min(KNOCK_MAX_X, z.x + distance);
}
