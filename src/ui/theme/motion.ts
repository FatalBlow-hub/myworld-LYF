/** 菜单动画是本设备的显示偏好。未指定时跟随系统。 */
const key = 'bw_menu_motion';
export function syncMotion(value?: boolean): boolean {
  let enabled = value ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    if (value === undefined) {
      const saved = localStorage.getItem(key);
      if (saved !== null) enabled = saved === 'on';
    } else localStorage.setItem(key, value ? 'on' : 'off');
  } catch {
    /* 禁用本地存储时，仍可在当前页面切换。 */
  }
  document.body.classList.toggle('motion', enabled);
  document.body.classList.toggle('noMotion', !enabled);
  return enabled;
}
