/** 血条只绘制结算出的生命值。每颗心的底图和填色常驻，变化时仅高亮改变的部分。 */
import { HEALTH } from '../../config';
import { sprite } from '../../render/art/ItemArt';

const count = Math.ceil(HEALTH.MAX_HP / HEALTH.HP_PER_HEART);

/** 每个心格中，已填部分和本次发生变化的区间，均按宽度百分比计算。 */
export function heartSlice(index: number, before: number, after: number) {
  const percent = (hp: number) => 100 * Math.min(1, Math.max(0, hp / HEALTH.HP_PER_HEART - index));
  const from = percent(before);
  const fill = percent(after);
  return { fill, left: Math.min(from, fill), right: Math.max(from, fill) };
}

export class HeartMeter {
  private value = -1;
  private cells: HTMLElement[];

  constructor(private root: HTMLElement) {
    root.setAttribute('role', 'meter');
    root.setAttribute('aria-label', '生命值');
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', String(HEALTH.MAX_HP));
    root.style.setProperty('--heart-art', 'url("' + sprite('heart') + '")');
    this.cells = Array.from({ length: count }, () => {
      const cell = document.createElement('span');
      cell.append(document.createElement('b'));
      return cell;
    });
    root.replaceChildren(...this.cells);
  }

  /** 不传 before 的是读档或重生等同步，不能把换场景算成一次治疗。 */
  set(hp: number, before = hp): void {
    if (hp === this.value && before === hp) return;
    this.value = hp;
    this.root.setAttribute('aria-valuenow', String(hp));
    this.root.setAttribute('aria-valuetext', hp + ' / ' + HEALTH.MAX_HP + ' 点血');
    const direction = hp > before ? 'heal' : 'hurt';
    this.root.querySelector('em')?.remove();
    this.cells.forEach((cell, index) => {
      const { fill, left, right } = heartSlice(index, before, hp);
      const red = cell.firstElementChild as HTMLElement;
      red.style.clipPath = `inset(0 ${100 - fill}% 0 0)`;
      cell.querySelector('i')?.remove();
      if (right === left) return;
      const flash = document.createElement('i');
      flash.className = direction;
      flash.style.clipPath = `inset(0 ${100 - right}% 0 ${left}%)`;
      flash.onanimationend = () => flash.remove();
      cell.append(flash);
    });
    if (hp === before) return;
    const delta = document.createElement('em');
    delta.className = direction;
    delta.setAttribute('aria-hidden', 'true');
    delta.textContent = (hp > before ? '+' : '−') + Math.abs(hp - before);
    delta.onanimationend = () => delta.remove();
    this.root.append(delta);
  }
}
