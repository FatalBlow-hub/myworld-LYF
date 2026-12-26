import { icon, type IconName } from './icons';

/** 各面板仍持有自己的标题节点，余额、配方进度等变化时可单独更新。 */
export function panelTitle(title: HTMLElement, symbol: IconName, close: () => void): HTMLDivElement {
  const head = document.createElement('div');
  head.className = 'bag-title';
  head.innerHTML = icon(symbol);
  const x = document.createElement('button');
  x.className = 'sky-close';
  x.setAttribute('aria-label', '关闭');
  x.innerHTML = icon('close');
  x.onclick = close;
  head.append(title, x);
  return head;
}
