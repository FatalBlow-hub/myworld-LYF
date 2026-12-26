import type { Home } from '../theme/Home';
import { icon } from '../theme/icons';
import { Inventory } from '../../player/Inventory';
import { basics, quickCraft } from '../../player/QuickCraft';
import { PLANKS } from '../../world/blocks/Block';

/** 练习只用临时背包。正式教程仍由 Game 启动，不给存档注入练习材料。 */
export function firstCraft(home: Home, start: () => void, hasSave: boolean): void {
  const recipe = basics.find((r) => r.out === PLANKS)!;
  const [[wood, n]] = recipe.needs;
  const practice = new Inventory('survival');
  practice.hotbar[1] = { id: wood, count: n };
  const view = home.show(
    '新手教程',
    'book',
    `<div class="practice">
   <strong>做出第一块木板</strong>
   <p role="status"></p>
   <button class="block green" data-practice></button>
   <small>练习材料仅在这里使用，不影响存档。</small>
 </div>
 <button class="block" data-learn>${icon('play')}${hasSave ? '进入小岛学操作' : '创建生存小岛学操作'}</button>`,
  );
  const action = view.querySelector<HTMLButtonElement>('[data-practice]')!;
  const text = view.querySelector('p')!;
  const learn = view.querySelector<HTMLButtonElement>('[data-learn]')!;
  learn.onclick = () => {
    home.destroy();
    start();
  };
  text.textContent = '1 / 3　先选中快捷栏里的木头。';
  action.innerHTML = icon('cube') + '木头 × ' + n;
  action.onclick = () => {
    text.textContent = '2 / 3　打开背包，查看能做的东西。';
    action.innerHTML = icon('bag') + '打开背包';
    action.onclick = () => {
      text.textContent = `3 / 3　在「合成」里用 ${n} 块木头做 ${recipe.outCount} 块木板。`;
      action.innerHTML = icon('book') + '制作木板';
      action.onclick = () => {
        text.textContent = quickCraft(practice, PLANKS);
        if (!practice.countOf(PLANKS)) return;
        action.hidden = true;
        view.querySelector('strong')!.textContent = '练习完成！';
        learn.classList.add('green');
        learn.focus();
      };
    };
  };
}
