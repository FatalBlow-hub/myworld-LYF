import {
  CARDS,
  COST,
  GROUPS,
  MOON,
  NUMBERS,
  TIERS,
  CATEGORY,
  FRIENDS,
  PERIOD,
  total,
  saleCents,
  type Album,
  type Hit,
} from '../../../shared/rewardCards.mjs';

const symbols = {
  back: '<path d="m14.5 5-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  star: '<path fill="#ffda77" stroke="#ffefbf" d="m12 2 3.1 6.6 7 1-5 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5-5 7-1Z"/>',
  ticket:
    '<g transform="rotate(-16 12 12)" fill="#ffda84" stroke="#b66926" stroke-width="1.3"><path d="M2 5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6Z"/><path d="M16 6v12" stroke-dasharray="1.5 2.5"/><path d="m9 8 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#fffdea" stroke="none"/></g>',
  gem: '<path d="M2 9 7 3h10l5 6-10 12Z" fill="#ffeb9a" stroke="#ffcf66"/><path d="M2 9h20L12 21Z" fill="#ffb442" stroke="none"/><path d="m7 9 5-6 5 6-5 12Z" fill="#fff7b0" stroke="none"/>',
  history: '<path d="M3 5v5h5M3 10a9 9 0 1 1 1 7m8-10v5l4 2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01"/>',
  album: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  trade: '<path d="M3 8h17l-5-5m6 13H4l5 5"/>',
  coin: '<circle cx="12" cy="12" r="10" fill="#f7b63e" stroke="#ffe69e"/><circle cx="12" cy="12" r="7" stroke="#cb791f" fill="#ffda68"/><path d="M12 7 16 12 12 17 8 12Z" fill="#fff4b2" stroke="#cc7b25" stroke-width="1"/>',
};
export function icon(key: keyof typeof symbols) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round">${symbols[key]}</svg>`;
}
export const fmt = (n: number) => n.toLocaleString('en-US');
export const price = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
export const sum = (counts: number[]) => counts.reduce((a, b) => a + b, 0);
const image = (id: number) => {
  const card = CARDS[id];
  const url = new URL(`./art/${card.file}.webp`, import.meta.url).href;
  return `<img src="${url}" alt="${card.name}，含金量 ${fmt(card.value)}" draggable="false">`;
};
export const shell = (cloud: boolean) => `
  <div class="rc-main">
    <div class="rc-top">
      <div class="rc-logo"><button data-act="exit" aria-label="返回主菜单">${icon('back')}</button>权益卡</div>
      <div class="rc-nav">
        <button data-act="draw">${icon('star')}抽卡</button>
        <button data-act="album">${icon('album')}卡册 <small data-found></small></button>
        <button data-act="trade">${icon('trade')}兑换</button>
        <button data-act="sell">${icon('coin')}卖卡</button>
      </div>
      <div class="rc-wallet">
        <span title="抽奖机会" aria-label="抽奖机会">${icon('ticket')}<b data-count>—</b></span>
        <span title="已存含金量" aria-label="已存含金量">${icon('gem')}<b data-money>—</b></span>
        <button data-act="help" aria-label="抽卡规则">${icon('help')}</button>
      </div>
    </div>
    <div class="rc-content" tabindex="-1"></div>
    <div class="rc-foot">
      <span>${cloud ? '账号自动保存' : '本机自动保存'}<small data-quota></small></span>
      <span class="rc-time">${icon('ticket')}<b data-seconds></b> 秒后 +1<i><em></em></i></span>
      <button data-act="history">${icon('history')}抽卡记录</button>
    </div>
  </div>
  <div class="rc-shade" hidden><div class="rc-popup" role="dialog" aria-modal="true"></div></div>
  <div class="rc-toast" role="status" hidden></div>`;

export function stage(hits: Hit[]) {
  return `<div class="rc-stage">
    <div class="rc-heading"><span>${hits.length ? '抽卡结果' : '星愿卡池'}</span></div>
    <div class="rc-scene">
      <div class="rc-halo"></div>
      ${
        hits.length
          ? `<div class="rc-hits" aria-live="polite">${hits
              .map(
                ({ id, first }, i) =>
                  `<button data-act="detail" data-id="${id}" style="animation-delay:${i * 90}ms">
          ${image(id)}${first ? '<b>新卡</b>' : ''}
        </button>`,
              )
              .join('')}</div>`
          : `<div class="rc-fan">
        ${[5, 1, 4, 9].map((id) => `<button data-act="detail" data-id="${id}">${image(id)}</button>`).join('')}
        <div class="rc-back"></div>
      </div>`
      }
    </div>
    <div class="rc-caption">${hits.length ? '已放入卡册 · 点击卡面查看详情' : '角色卡 10 款 · 字母数字卡 15 款'}</div>
    <div class="rc-draw">
      ${([1, 3] as const).map((n) => `<button class="rc-cta" data-act="pull" data-n="${n}">${n === 1 ? '抽一次' : '三连抽'}<span>${icon('ticket')}× ${n}</span></button>`).join('')}
    </div>
  </div>`;
}

export function collection(
  state: Album,
  group: number,
  trading: boolean,
  selected: number[],
  selling = false,
) {
  const list = CARDS.filter((c) => (group < 0 || group === c.group) && (!trading || state.owned[c.id]));
  return `<div class="rc-collection ${trading ? 'rc-trading' : ''} ${selling ? 'rc-selling' : ''}">
    <div class="rc-shelf">
      <div class="rc-tools">${
        trading
          ? `<b>${selling ? '待售卡片' : '放入卡片'}</b><button data-act="repeat">${selling ? '只选重复卡' : '只放重复卡'}</button><button data-act="all">${selling ? '全选' : '全放'}</button><button data-act="clear">清空</button>`
          : `<b>我的卡册</b><span>已收集 ${state.found.filter(Boolean).length} / 25 种　持有 ${fmt(sum(state.owned))} 张</span>`
      }</div>
      <div class="rc-filters">${['全部', ...GROUPS]
        .map(
          (name, i) =>
            `<button data-act="filter" data-id="${i - 1}" aria-pressed="${group === i - 1}">${name}</button>`,
        )
        .join('')}</div>
      <div class="rc-scroll">
        ${
          list.length
            ? `<div class="rc-grid">${list
                .map(
                  ({ id, name, priceCents }) =>
                    `<div class="rc-item ${state.found[id] ? '' : 'rc-unseen'}" data-card="${id}">
          <button class="rc-face" data-act="${trading ? 'plus' : 'detail'}" data-id="${id}" aria-label="${selling ? '选中' : trading ? '放入' : '查看'}${name}${selling ? '，每张 ' + price(priceCents) + ' 岛币' : ''}">
            ${image(id)}<span>${state.found[id] ? '× ' + fmt(state.owned[id]) : '未收集'}</span>
          </button>
          ${selling ? `<div class="rc-price">${icon('coin')}${price(priceCents)} 岛币</div>` : ''}
          ${
            trading
              ? `<div class="rc-qty">
            <button data-act="minus" data-id="${id}" aria-label="移出${name}">−</button>
            <b>${selected[id]}</b><button data-act="plus" data-id="${id}" aria-label="增加${name}">＋</button>
          </div>`
              : ''
          }
        </div>`,
                )
                .join('')}</div>`
            : `<div class="rc-empty">${sum(state.owned) ? '还没有这一类卡片' : selling ? '还没有可出售的卡片' : '还没有可放入的卡片'}<button data-act="draw">去抽卡</button></div>`
        }
      </div>
    </div>
    ${trading ? '<div class="rc-checkout"></div>' : ''}
  </div>`;
}

export function saleBasket(coins: number, selected: number[], destination: string) {
  const cents = saleCents(selected);
  const next = (Math.round(coins * 100) + cents) / 100;
  const full = next > 1_000_000;
  return `<div class="rc-tally"><span>卖出 ${fmt(sum(selected))} 张可得</span>
    <strong>${icon('coin')}${price(cents)} 岛币</strong>
    <small>${destination}余额 ${fmt(coins)} → ${fmt(next)}</small></div>
    <button class="rc-cta rc-sale" data-act="offer" ${!cents || full ? 'disabled' : ''}>${full ? '超出岛币上限' : '卖出换岛币'}</button>
    <small class="rc-sale-hint">卖出的卡不再用于兑换，图鉴记录保留</small>`;
}

export function saleConfirm(coins: number, selected: number[], destination: string, owned: number[]) {
  const cents = saleCents(selected);
  const last = selected.filter((n, i) => n && n === owned[i]).length;
  const lines = CARDS.filter((c) => selected[c.id])
    .map(
      (c) =>
        `<div class="rc-line"><span>${c.name}${selected[c.id] === owned[c.id] ? '<small>卖光</small>' : ''}</span><span>${price(c.priceCents)} × ${fmt(selected[c.id])} = <b>${price(c.priceCents * selected[c.id])} 岛币</b></span></div>`,
    )
    .join('');
  return `<h3>卖出 ${fmt(sum(selected))} 张卡</h3>
    <div class="rc-lines">${lines}</div>
    <p>获得 <b>${price(cents)} 岛币</b>，${destination}余额将变为 <b data-sale-next>${fmt((Math.round(coins * 100) + cents) / 100)}</b>。</p>
    <p>${last ? `其中有 <b>${last} 种卡会卖光</b>。图鉴记录保留。` : ''}卖出后无法取回，不增加含金量。</p>
    <div class="rc-confirm"><button data-act="hide">取消</button>
      <button class="rc-cta" data-act="confirm-sell">确认卖出</button></div>`;
}

export function basket(balance: number, selected: number[]) {
  const value = total(selected);
  const money = balance + value;
  return `<div class="rc-tally"><span>可用含金量</span><strong>${icon('gem')}${fmt(money)}</strong>
    <small>已存 ${fmt(balance)} ＋ ${sum(selected)} 张卡 ${fmt(value)}</small></div>
    <button class="rc-deposit" data-act="buy" data-n="0" ${value ? '' : 'disabled'}>只存入</button>
    ${([1, 3] as const)
      .map((n) => {
        const left = money - COST[n];
        return `<button class="rc-offer" data-act="buy" data-n="${n}" ${left < 0 ? 'disabled' : ''}>
        <span>兑换 ${n} 次</span><b>${icon('gem')}${fmt(COST[n])}</b>
        <small>${left < 0 ? '还差 ' + fmt(-left) : '兑换后剩余 ' + fmt(left)}</small></button>`;
      })
      .join('')}`;
}

export function detail(state: Album, id: number) {
  const card = CARDS[id];
  return `<div class="rc-detail">${image(id)}<div><small>${GROUPS[card.group]} · ${state.found[id] ? '已收集' : '图鉴预览'}</small>
    <h3>${card.name}</h3>
    <p>含金量 <b>${fmt(card.value)}</b></p><p>卖价 <b>${price(card.priceCents)} 岛币</b></p><p>单抽概率 <b>${card.chance}%</b></p>
    <p>当前持有 <b>${fmt(state.owned[id])} 张</b></p><p>累计抽到 <b>${fmt(state.found[id])} 张</b></p></div></div>`;
}

export function history(state: Album) {
  return `<h3>抽卡记录</h3><p>最近 12 张，最新的排在前面</p>
    ${
      state.recent
        .map(
          (i) => `<button class="rc-record" data-act="detail" data-id="${i}">
      <span>${GROUPS[CARDS[i].group]}</span>${CARDS[i].name}<b>${icon('gem')}${fmt(CARDS[i].value)}</b></button>`,
        )
        .join('') || '<p>还没有抽卡记录</p>'
    }`;
}
export function rules() {
  const odds = (names: string[], rates: number[]) =>
    names.map((name, i) => name + ' ' + rates[i] + '%').join('、');
  return `<h3>抽卡规则</h3>
    <p>首次进入获得 3 次机会。只在权益卡页面可见时计时，每 ${PERIOD / 1000} 秒增加 1 次。返回主菜单或切到后台会保留进度。</p>
    <h4>每抽独立计算，三连抽规则相同</h4>
    <p>${odds(['萌可', '卡通人物', '字母数字'], CATEGORY)}。</p>
    <p>抽中萌可后，${odds(
      CARDS.slice(0, 5).map((c) => c.name),
      MOON,
    )}。</p>
    <p>抽中卡通人物后，5 个角色各占 ${FRIENDS[0]}%。</p>
    <p>抽中字母数字卡后，${odds(GROUPS.slice(2), TIERS)}。三档分别按同一组概率抽数字，${odds(['1', '2', '3', '4', '5'], NUMBERS)}。</p>
    <h4>用卡片兑换机会</h4>
    <p>卡面数值就是含金量。点卡片可放入，确认后扣除对应卡片。${fmt(COST[1])} 兑换 1 次，${fmt(COST[3])} 兑换 3 次。余量永久保留，收集记录也会保留。</p>
    <h4>卖卡赚岛币</h4>
    <p>点「卖卡」查看每张卡的岛币售价。选好数量，核对清单后确认卖出。卖卡和兑换各自消耗卡片，两种收益只能选一种。「全选」和「只选重复卡」按当前分类重新选择，后者会为每种卡留一张。</p>`;
}
