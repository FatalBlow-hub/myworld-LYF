// 账号和本地小游戏共用同一份规则。顺序用于存档，新增卡只能在末尾追加。
export const PERIOD = 29000;
export const COST = { 1: 9999, 3: 25250 };
export const GROUPS = ['萌可', '卡通人物', 'R', 'CR', 'CCR'];
export const CATEGORY = [15, 20, 65];
export const TIERS = [90, 7, 3];
export const MOON = [30, 25, 20, 15, 10];
export const FRIENDS = [20, 20, 20, 20, 20];
export const NUMBERS = [36, 25, 21, 14, 4];
const values = [
  [100, 355, 755, 1356, 2567],
  [1666, 1777, 878, 1999, 3333],
  [100, 355, 755, 1356, 2567],
  [2666, 3000, 3666, 4888, 5999],
  [8888, 10250, 12588, 14662, 15866],
];
// 按卡面从左到右排列。含金量和岛币是两套独立价格，岛币用百分之一枚结算。
const prices = [
  [3.3, 3.6, 1.8, 4.0, 6.7],
  [5.3, 3.8, 3.3, 4.0, 13.3],
  [0.2, 0.7, 1.5, 2.7, 5.1],
  [5.3, 6.0, 7.3, 9.7, 12.0],
  [17.8, 20.5, 25.2, 29.3, 31.7],
];
const names = [
  ['爱心萌可', '月光萌可', '星光萌可', '银光萌可', '极光萌可'],
  ['星黛露', 'Hello Kitty', '布丁狗', '库洛米', '玲娜贝儿'],
];
const files = ['moon', 'friend', 'r', 'cr', 'ccr'];
export const CARDS = values.flatMap((row, group) =>
  row.map((value, i) => {
    const weight = [MOON, FRIENDS][group] ?? NUMBERS;
    const pool = group < 2 ? CATEGORY[group] : (CATEGORY[2] * TIERS[group - 2]) / 100;
    return {
      id: group * 5 + i,
      group,
      value,
      priceCents: Math.round(prices[group][i] * 100),
      file: files[group] + (i + 1),
      name: names[group]?.[i] ?? GROUPS[group] + (i + 1),
      chance: Number(((pool * weight[i]) / 100).toFixed(4)),
    };
  }),
);

// 每一步在自己的池中滚一次，字母与数字独立。
function choose(weights, random) {
  let r = random(100);
  for (let i = 0; i < weights.length; i++) {
    if (r < weights[i]) return i;
    r -= weights[i];
  }
  throw new Error('抽卡权重无效');
}
export function roll(random) {
  const group = choose(CATEGORY, random);
  if (group === 0) return choose(MOON, random);
  if (group === 1) return 5 + choose(FRIENDS, random);
  return 10 + 5 * choose(TIERS, random) + choose(NUMBERS, random);
}
export function fresh() {
  return {
    version: 1,
    rev: 0,
    tickets: 3,
    progress: 0,
    balance: 0,
    owned: CARDS.map(() => 0),
    found: CARDS.map(() => 0),
    recent: [],
  };
}
const natural = (n) => Number.isSafeInteger(n) && n >= 0;
export function valid(s) {
  return (
    s?.version === 1 &&
    [s.rev, s.tickets, s.progress, s.balance].every(natural) &&
    s.progress < PERIOD &&
    [s.owned, s.found].every((a) => Array.isArray(a) && a.length === CARDS.length && a.every(natural)) &&
    s.owned.every((n, i) => n <= s.found[i]) &&
    Array.isArray(s.recent) &&
    s.recent.length <= 12 &&
    s.recent.every((i) => natural(i) && i < CARDS.length)
  );
}
export function total(counts) {
  return counts.reduce((sum, count, i) => sum + count * CARDS[i].value, 0);
}

export function saleCents(counts) {
  return counts.reduce((sum, count, i) => sum + count * CARDS[i].priceCents, 0);
}

function canSpend(s, selected) {
  return (
    Array.isArray(selected) &&
    selected.length === CARDS.length &&
    selected.every((count, i) => natural(count) && count <= s.owned[i])
  );
}

// 只记主动上报的前台累计毫秒。重复、迟到的进度包不增加时间，离开后无需按墙钟补发。
export function openSession(previous, token, now) {
  if (previous && !valid(previous.state)) throw new Error('卡册数据需要恢复');
  return {
    state: previous ? previous.state : fresh(),
    token,
    opened: now,
    credited: 0,
    localSales: previous?.localSales ?? {},
  };
}
export function apply(session, request, now, random, credit) {
  const s = session.state;
  if (request.token !== session.token) return { error: '卡册已在别处打开，请重新进入' };
  if (!natural(request.elapsed)) return { error: '计时无效' };
  const elapsed = Math.min(request.elapsed, Math.max(0, now - session.opened));
  const add = Math.max(0, elapsed - session.credited);
  session.credited += add;
  const progress = s.progress + add;
  s.tickets += Math.floor(progress / PERIOD);
  s.progress = progress % PERIOD;
  const result = { state: s, credited: session.credited };
  if (request.kind === 'sync') return result;
  if (s.rev !== request.rev) return { ...result, error: '卡册有更新，请核对后再操作' };
  const n = request.n;
  if (request.kind === 'draw') {
    if (n !== 1 && n !== 3) return { ...result, error: '请选择单抽或三连抽' };
    if (s.tickets < n) return { ...result, error: '抽奖机会不足' };
    const drawn = Array.from({ length: n }, () => roll(random));
    s.tickets -= n;
    result.drawn = drawn.map((id) => {
      const first = !s.found[id];
      s.owned[id]++;
      s.found[id]++;
      return { id, first };
    });
    s.recent = [...drawn.reverse(), ...s.recent].slice(0, 12);
  } else if (request.kind === 'sell') {
    const { selected } = request;
    if (!canSpend(s, selected)) return { ...result, error: '卡片数量不符，请重新选择' };
    const cents = saleCents(selected);
    if (!cents || !natural(cents)) return { ...result, error: '请先选择要卖的卡' };
    if (!credit) return { ...result, error: '暂时不能卖卡' };
    const wallet = credit(cents);
    if (!wallet) return { ...result, error: '出售后超出岛币上限，请减少数量' };
    s.owned = s.owned.map((count, i) => count - selected[i]);
    result.wallet = wallet;
    result.soldCents = cents;
  } else if (request.kind === 'exchange') {
    const selected = request.selected;
    if (n !== 0 && n !== 1 && n !== 3) return { ...result, error: '兑换选项无效' };
    if (!canSpend(s, selected)) {
      return { ...result, error: '卡片数量不符，请重新选择' };
    }
    const amount = total(selected);
    if (n === 0 && !amount) return { ...result, error: '请先放入卡片' };
    const left = s.balance + amount - (n === 0 ? 0 : COST[n]);
    if (left < 0 || !natural(left)) return { ...result, error: '含金量不足' };
    s.owned = s.owned.map((count, i) => count - selected[i]);
    s.balance = left;
    s.tickets += n;
  } else return { ...result, error: '无法识别操作' };
  s.rev++;
  return result;
}
