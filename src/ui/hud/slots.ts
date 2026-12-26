/** 格子渲染 — 背包/箱子/熔炉面板共用的小格子画法 */

import { itemIcon } from './itemIcon';
import { BLOCKS, POUCH_CALAMUS, Stack } from '../../world/blocks/Block';
import { Atlas } from '../../render/textures/Textures';

/** 往一个格子元素里画图标+数量；hideCount=true 时（创造模式）不画数字 */
export function renderStack(el: HTMLElement, stack: Stack | null, atlas: Atlas, hideCount = false): void {
  el.innerHTML = '';
  if (el.classList.contains('slotbox')) {
    const label = stack
      ? BLOCKS[stack.id].cn + (stack.count > 1 ? ' × ' + stack.count : '')
      : el.dataset.empty || (el.classList.contains('result') ? '合成结果' : '空格');
    el.setAttribute('aria-label', label);
  }
  if (!stack) return;
  const img = document.createElement('img');
  img.src = itemIcon(atlas, stack.id);
  img.alt = BLOCKS[stack.id].cn;
  el.appendChild(img);
  // 旧档香囊可能留有按秒计的耐久，现在只显示实际个数。
  const durability = stack.id === POUCH_CALAMUS ? undefined : stack.durability;
  if (durability !== undefined || (!hideCount && stack.count > 1)) {
    const n = document.createElement('b');
    n.className = 'count';
    // 耐久 Infinity（无尽之剑）画"∞"而不是一串 Infinity 字样
    n.textContent =
      durability !== undefined
        ? Number.isFinite(durability)
          ? String(durability)
          : '∞'
        : String(stack.count);
    el.appendChild(n);
  }
}

/** 给格子绑点击：左键/轻点 = onClick（拿起或整摞放下）；右键/手机长按 = onAlt（放 1 个或拿起半摞） */
export function bindSlot(el: HTMLElement, onClick: () => void, onAlt?: () => void): void {
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) (e.shiftKey && onAlt ? onAlt : onClick)();
  });
  // 长按触发过的瞬间记下来，抬手后浏览器合成的 mousedown 要吞掉，不然会连点两次
  let longPress = false;
  let touching = false;
  let altAt = 0;
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    // 有些手机在计时器之外还会派发原生长按菜单。
    if (!touching && Date.now() - altAt >= 800) onAlt?.();
  });
  el.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (e.button !== 0) return; // 右键走 contextmenu
    if (Date.now() - altAt < 800) return; // 刚长按完，这次是手指抬起合成的假点击
    onClick();
  });
  if (onAlt) {
    let timer = 0;
    let sx = 0;
    let sy = 0;
    const cancel = () => {
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
    };
    el.addEventListener(
      'touchstart',
      (e) => {
        touching = true;
        longPress = false;
        altAt = 0;
        const t = e.touches[0];
        if (t) {
          sx = t.clientX;
          sy = t.clientY;
        }
        cancel();
        timer = window.setTimeout(() => {
          timer = 0;
          longPress = true;
          onAlt();
        }, 400);
      },
      { passive: true },
    );
    // 手指长按总会小幅抖动，挪出 12px 才算"想拖动"，不然手机上的长按永远触发不了
    el.addEventListener(
      'touchmove',
      (e) => {
        const t = e.touches[0];
        if (t && Math.hypot(t.clientX - sx, t.clientY - sy) > 12) cancel();
      },
      { passive: true },
    );
    const end = (e: TouchEvent) => {
      cancel();
      touching = false;
      if (!longPress) return;
      // 以松手为准。即使拿住超过一秒，也不会再触发一次整摞拿放。
      altAt = Date.now();
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end);
  }
}

/** 创建"鼠标上捏着的东西"浮动元素 */
export function createHeldEl(host: HTMLElement): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'held-item';
  el.style.display = 'none';
  // 用同一个中心点跟随鼠标、触笔和手指，第一次点下时也能定位。
  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    el.style.left = Math.max(0, Math.min(window.innerWidth - 36, e.clientX - 18)) + 'px';
    el.style.top = Math.max(0, Math.min(window.innerHeight - 36, e.clientY - 18)) + 'px';
  };
  host.addEventListener('pointerdown', move, { capture: true, passive: true });
  host.addEventListener('pointermove', move, { passive: true });
  document.body.appendChild(el);
  return el;
}
