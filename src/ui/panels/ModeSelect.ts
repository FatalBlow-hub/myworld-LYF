/** 只在确认没有覆盖风险后显示。家长已限制的模式直接禁用。 */
import type { GameMode } from '../../player/stats/Health';
import type { Home } from '../theme/Home';
import { icon } from '../theme/icons';

export function chooseMode(home: Home, blocked: boolean, pick: (mode: GameMode) => void): void {
  const layer = home.show(
    '选择游戏模式',
    'cube',
    `
    <button class="mode-choice" data-mode="survival">${icon('heart')}<span>生存模式<small>采集材料、制作工具，留意生命和饱食度，小心夜里的怪物。</small></span></button>
    <button class="mode-choice" data-mode="creative" ${blocked ? 'disabled' : ''}>${icon('spark')}<span>创造模式<small>${blocked ? '家长已关闭创造模式' : '自由飞行，所有方块随手可用，无需担心饥饿或受伤。'}</small></span></button>
    <button class="block" data-cancel>返回</button>`,
  );
  for (const b of layer.querySelectorAll<HTMLButtonElement>('[data-mode]:enabled')) {
    b.onclick = () => {
      home.destroy();
      pick(b.dataset.mode as GameMode);
    };
  }
  layer.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = () => home.dismiss();
}
