/** 触屏偏好只跟设备走，横竖屏安全区继续由样式层计算。 */
const key = 'mc.touch-layout.v1';
const defaults = { scale: 100, lift: 0, left: false };
let state = { ...defaults };
const clamp = (n: number, lo: number, hi: number, fallback: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback;
function apply() {
  const root = document.documentElement;
  root.style.setProperty('--touch-scale', String(state.scale / 100));
  root.style.setProperty('--touch-lift', state.lift + 'dvh');
  root.toggleAttribute('data-southpaw', state.left);
}
export function touchOptions() {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '{}');
    state = { scale: clamp(raw.scale, 85, 115, 100), lift: clamp(raw.lift, 0, 9, 0), left: raw.left === true };
  } catch {
    /* 隐私模式沿用本次设置 */
  }
  apply();
  const host = document.createElement('div');
  host.className = 'touch-options';
  const left = document.createElement('input');
  left.type = 'checkbox';
  const flip = document.createElement('label');
  flip.append(left, ' 左手操作 · 交换摇杆和动作键');
  const reset = document.createElement('button');
  reset.textContent = '恢复默认布局';
  reset.type = 'button';
  const sliders: { control: HTMLInputElement; value: HTMLOutputElement; field: 'scale' | 'lift' }[] = [];
  const sync = () => {
    left.checked = state.left;
    for (const { control, value, field } of sliders) {
      control.value = String(state[field]);
      value.value = control.value + '%';
    }
  };
  const save = () => {
    apply();
    sync();
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* 无存储仍可用 */
    }
  };
  const slider = (text: string, field: 'scale' | 'lift', min: number, max: number) => {
    const label = document.createElement('label');
    const control = document.createElement('input'),
      value = document.createElement('output');
    control.type = 'range';
    control.min = String(min);
    control.max = String(max);
    control.oninput = () => {
      state[field] = control.valueAsNumber;
      save();
    };
    label.append(text, control, value);
    sliders.push({ control, value, field });
    host.append(label);
  };
  slider('按键大小', 'scale', 85, 115);
  slider('向上移动', 'lift', 0, 9);
  left.onchange = () => {
    state.left = left.checked;
    save();
  };
  reset.onclick = () => {
    state = { ...defaults };
    save();
  };
  host.append(flip, reset);
  sync();
  return { host, sync };
}
