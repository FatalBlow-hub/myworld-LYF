import { skinButton } from './skin';
/** 登录、选档和模式页共用同一片天空。所有监听随页面一起释放。 */
import { brand } from './brand';
import { drawIcons, icon, IconName } from './icons';
import { SettingsPanel } from '../panels/SettingsPanel';
import { getKeymap, bindingLabel, ACTION_LABEL } from '../account/Keymap';
import { isMobile } from '../touch/Platform';
import { syncMotion } from './motion';
import { CHALLENGE, type Action } from '../../config';

export function menuButton(action: string, title: string, symbol: IconName, detail?: string): string {
  const main = detail !== undefined;
  return `<button class="block action ${main ? 'green' : ''}" data-${action}>
    <i>${icon(symbol)}</i><span>${title}${main ? `<small>${detail}</small>` : ''}</span>
    <i>${icon(main ? 'play' : 'arrow')}</i></button>`;
}

const touchKeys = [
  ['移动', '拖动摇杆'],
  ['看四周', '拖动空白处'],
  ['挖掘或攻击', '按住「挖」'],
  ['放置物品', '点「放」'],
  ['开门、上车、睡觉', '点「用」'],
  ['切换物品', '点下方格子'],
  ['背包与合成', '点下方「包」'],
  ['制作手册', '点顶排「书」'],
  ['保存、回家、切视角', '点「存」「家」「三」'],
  ['大厅、聊天、送礼', '点「厅」「聊」「给」'],
  ['设置、暂停', '点「设」「停」'],
  ['信箱', '点「停」后打开信箱'],
  ['拆分一摞物品', '长按格子'],
  ['创造模式飞行', '点「跳」或「降」'],
];

export class Home {
  readonly el = document.createElement('div');
  readonly content: HTMLElement;
  private settings?: SettingsPanel;
  private readonly events = new AbortController();
  private dialog?: HTMLElement;
  private focusBack?: HTMLElement;

  constructor(auth = false) {
    syncMotion();
    this.el.id = 'home';
    this.el.className = auth ? 'auth' : 'start-menu';
    this.el.innerHTML = `
      <div class="sky" aria-hidden="true"></div><div id="glints" aria-hidden="true"></div>
      <header><div class="account-area"></div><div class="tools">
        <button class="block square" data-full title="全屏" aria-label="全屏"></button>
        ${auth ? '' : '<button class="block square" data-settings title="设置" aria-label="设置"><i data-i="gear"></i></button>'}
      </div></header>
      <section class="hero">${brand}<div class="home-content"></div></section>
      <footer><span>${auth ? '' : '<kbd>↑</kbd> <kbd>↓</kbd> 选择　 <kbd>Enter</kbd> 确认'}</span>
      <button class="guideKey" data-keys><i data-i="pad"></i>操作说明</button></footer>`;
    this.content = this.el.querySelector('.home-content')!;
    drawIcons(this.el);
    this.el.querySelector('header .tools')!.prepend(skinButton(true));
    const glints = this.el.querySelector('#glints')!;
    for (let i = 0; i < 22; i++) {
      const e = document.createElement('span');
      e.style.cssText = `left:${((i * 43) % 93) + 4}%;top:${((i * 19) % 80) + 10}%;animation-delay:-${i * 0.88}s`;
      glints.append(e);
    }
    const full = this.el.querySelector<HTMLButtonElement>('[data-full]')!;
    const updateFull = () => {
      const on = !!document.fullscreenElement;
      full.innerHTML = '<i>' + icon(on ? 'exit' : 'full') + '</i>';
      full.title = on ? '退出全屏' : '全屏';
      full.setAttribute('aria-label', full.title);
    };
    full.hidden = !document.fullscreenEnabled;
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        this.show('全屏显示', 'full', '<p>当前窗口无法进入全屏，请检查浏览器权限。</p>');
      }
    };
    updateFull();
    const { signal } = this.events;
    document.addEventListener('fullscreenchange', updateFull, { signal });
    this.el.querySelector<HTMLElement>('[data-settings]')?.addEventListener('click', () => this.openSettings());
    this.el.querySelector<HTMLElement>('[data-keys]')!.onclick = () => this.instructions();
    window.addEventListener('keydown', (e) => this.keys(e, auth), { signal });
    document.body.appendChild(this.el);
  }

  profile(name: string, open: () => void): void {
    const area = this.el.querySelector('.account-area')!;
    area.innerHTML = `<button class="block profile"><i>${icon('avatar')}</i><span></span><i>${icon('down')}</i></button>`;
    const btn = area.querySelector('button')!;
    btn.querySelector('span')!.textContent = name;
    btn.title = name + ' · 存档管理';
    btn.setAttribute('aria-label', btn.title);
    btn.onclick = open;
  }

  show(title: string, symbol: IconName, body: string): HTMLElement {
    if (!this.dialog) this.focusBack = document.activeElement as HTMLElement;
    this.dialog?.remove();
    const layer = document.createElement('div');
    layer.className = 'home-shade';
    layer.innerHTML = `<section class="sky-card" role="dialog" aria-modal="true" aria-labelledby="home-title">
      <div class="sky-title">${icon(symbol)}<h2 id="home-title">${title}</h2>
      <button class="sky-close" aria-label="关闭">${icon('close')}</button></div>
      <div class="sky-body">${body}</div></section>`;
    layer.onclick = (e) => {
      if (e.target === layer) this.dismiss();
    };
    const x = layer.querySelector<HTMLButtonElement>('.sky-close')!;
    x.onclick = () => this.dismiss();
    this.el
      .querySelectorAll<HTMLElement>(':scope > header,:scope > footer,:scope > .hero')
      .forEach((el) => (el.inert = true));
    this.el.append(layer);
    this.dialog = layer;
    x.focus({ preventScroll: true });
    return layer;
  }

  dismiss(): void {
    this.dialog?.remove();
    this.dialog = undefined;
    this.el.querySelectorAll<HTMLElement>('[inert]').forEach((el) => (el.inert = false));
    this.focusBack?.focus({ preventScroll: true });
  }

  destroy(): void {
    this.events.abort();
    this.settings?.close();
    this.settings?.el.remove();
    this.el.remove();
  }

  private openSettings(): void {
    this.settings ??= new SettingsPanel(() => {
      this.el.inert = false;
      this.el.querySelector<HTMLButtonElement>('[data-settings]')?.focus({ preventScroll: true });
    });
    this.el.inert = true;
    this.settings.open();
  }

  private instructions(): void {
    const layer = this.show(
      '操作说明',
      'pad',
      `
      <div class="auth-tabs"><button data-pc>键盘</button><button data-touch>触屏</button></div>
      <div class="key-list"></div><p></p><p></p><p></p>`,
    );
    const pc = layer.querySelector<HTMLButtonElement>('[data-pc]')!;
    const phone = layer.querySelector<HTMLButtonElement>('[data-touch]')!;
    const list = layer.querySelector('.key-list')!;
    const render = (touch: boolean) => {
      pc.classList.toggle('on', !touch);
      phone.classList.toggle('on', touch);
      const rows = touch
        ? touchKeys
        : (Object.keys(getKeymap()) as Action[]).map((a) => [ACTION_LABEL[a], bindingLabel(a)]);
      list.replaceChildren();
      for (const [action, key] of rows) {
        const row = document.createElement('div'),
          k = document.createElement('kbd');
        k.textContent = key;
        row.append(action, k);
        list.append(row);
      }
      const [place, use, mine] = touch
        ? ['放', '用', '挖']
        : [bindingLabel('place'), bindingLabel('door'), bindingLabel('mine')];
      const tips = layer.querySelectorAll('p');
      tips[0].textContent =
        (touch ? '横屏时视野更宽。' : '点画面锁定鼠标，按 Esc 解锁。') +
        `选中稻粒对水按「${place}」种水稻，胡萝卜则种在草地或泥土里。`;
      tips[1].textContent = `坦克放到地上后按「${use}」上下车，拿炮弹按「${place}」装弹，按「${mine}」开炮。`;
      tips[2].textContent = `在 ${CHALLENGE.SIZE}×${CHALLENGE.SIZE} 空地放置挑战房。对门按「${use}」，交 ${CHALLENGE.MEAT_COST} 生肉开始挑战。中途不能离开。`;
    };
    pc.onclick = () => render(false);
    phone.onclick = () => render(true);
    render(isMobile());
  }

  private keys(e: KeyboardEvent, auth: boolean): void {
    if (this.el.inert && !this.settings?.visible) return;
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.isComposing ||
      document.querySelector('#addict-lock,#addict-remind')
    )
      return;
    if (this.settings?.visible) {
      if (e.repeat) return;
      if (e.key === 'Escape' || getKeymap().settings.includes(e.code)) this.settings.close();
      return;
    }
    if (this.dialog && e.key === 'Escape') {
      e.preventDefault();
      this.dismiss();
      return;
    }
    if (auth && !this.dialog) return;
    const buttons = [
      ...(this.dialog ?? this.content).querySelectorAll<HTMLButtonElement>(
        'button:not(:disabled):not(.sky-close):not([hidden])',
      ),
    ];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (!buttons.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      buttons[i < 0 ? (dir === 1 ? 0 : buttons.length - 1) : (i + dir + buttons.length) % buttons.length].focus();
    } else if (e.key === 'Enter' && !this.dialog && !(document.activeElement instanceof HTMLButtonElement)) {
      e.preventDefault();
      buttons[0].click();
    } else if (!auth && !this.dialog && getKeymap().settings.includes(e.code) && !e.repeat) this.openSettings();
  }
}
