// 同一账号的每个游戏页面只上报自己累计挣到、花掉的净额。卖卡收入由服务端单独入账。
// 采用累计值，断线重发、并发写档乱序都不要求客户端重放购买记录。
const sourcePattern = /^[0-9a-f]{32}$/;

export function validWalletChange(change, account) {
  return (
    change?.account === account &&
    typeof change.source === 'string' &&
    sourcePattern.test(change.source) &&
    Number.isSafeInteger(change.seq) &&
    change.seq >= 0 &&
    Number.isSafeInteger(change.netCents) &&
    (change.seq > 0 || change.netCents === 0)
  );
}

export function attachWalletSync(db) {
  const last = db.prepare(
    'SELECT seq, net_cents AS netCents FROM wallet_sync WHERE user_id = ? AND source = ?',
  );
  const put = db.prepare(`INSERT INTO wallet_sync (user_id, source, seq, net_cents) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, source) DO UPDATE SET seq = excluded.seq, net_cents = excluded.net_cents`);
  const revision = db.prepare('SELECT id FROM coin_log WHERE user_id = ? ORDER BY id DESC LIMIT 1');

  function receipt(userId, source) {
    if (!source || !sourcePattern.test(source)) return undefined;
    return last.get(userId, source) ?? { seq: 0, netCents: 0 };
  }

  // 和余额、存档放在同一事务。旧请求即使晚到，也不能再次改变余额。
  function takeChange(userId, change) {
    const prev = receipt(userId, change.source);
    if (change.seq <= prev.seq) return 0;
    const cents = change.netCents - prev.netCents;
    if (!Number.isSafeInteger(cents)) throw new Error('岛币变化无效');
    put.run(userId, change.source, change.seq, change.netCents);
    return cents;
  }
  return { receipt, takeChange, revision: (id) => revision.get(id)?.id ?? 0 };
}
