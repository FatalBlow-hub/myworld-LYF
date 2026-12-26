import { sprite } from '../../render/art/ItemArt';

const key = 'bw_starlit_skin';
const root = document.documentElement;
function label(el: HTMLButtonElement) {
  const night = root.dataset.skin !== 'wood';
  el.innerHTML =
    '<img alt="" src="' + sprite(night ? 'sun' : 'moon') + '"><span>' + (night ? '暖木' : '星夜') + '</span>';
  el.title = night ? '切换到暖木色' : '切换到星夜蓝';
  el.setAttribute('aria-label', el.title);
}

/** 只在本机保存皮肤，不随账号或岛屿存档同步。 */
export function initSkin() {
  let wood = false;
  try {
    wood = localStorage.getItem(key) === 'wood';
  } catch {
    /* 禁用存储时只保留本次选择 */
  }
  root.dataset.skin = wood ? 'wood' : 'night';
}

export function skinButton(compact = false) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = compact ? 'skin-toggle compact' : 'skin-toggle';
  label(el);
  el.onclick = () => {
    const skin = root.dataset.skin === 'wood' ? 'night' : 'wood';
    root.dataset.skin = skin;
    try {
      localStorage.setItem(key, skin);
    } catch {
      /* 私密窗口也允许切换 */
    }
    document.querySelectorAll<HTMLButtonElement>('.skin-toggle').forEach(label);
  };
  return el;
}
