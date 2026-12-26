import { randomInt, randomUUID } from 'node:crypto';
import { openSession, valid, apply } from '../shared/rewardCards.mjs';

// 与小岛分表。会话、扣卡、余额和新增机会一起提交，客户端不提交抽取结果或面值。
export function attachCards({
  db,
  currentUser,
  send,
  sendErr,
  readBody,
  limited,
  API_LIMIT,
  addict,
  gs,
  walletChanged,
}) {
  const get = db.prepare('SELECT data FROM reward_cards WHERE user_id = ?');
  const put = db.prepare(`INSERT INTO reward_cards(user_id, data, updated_at) VALUES(?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at`);
  const transact = db.transaction((id, request) => {
    const now = Date.now();
    const row = get.get(id);
    let session = row ? JSON.parse(row.data) : null;
    let response;
    if (request.kind === 'open') {
      session = openSession(session, randomUUID(), now);
      response = { token: session.token, state: session.state, credited: 0, wallet: gs.cardWallet(id) };
    } else {
      if (!session || !valid(session.state)) return { error: '请重新打开卡册' };
      response = apply(session, request, now, randomInt, (cents) => gs.creditCardSale(id, cents));
      if (!response.state) return response;
      if (request.kind === 'sync') response.wallet = gs.cardWallet(id);
    }
    put.run(id, JSON.stringify(session), Math.floor(now / 1000));
    return response;
  });
  return async function handleCards(req, res, ip) {
    res.setHeader('cache-control', 'no-store');
    if (req.method !== 'POST') return sendErr(res, 405, '请使用 POST');
    if (!req.headers['content-type']?.startsWith('application/json'))
      return sendErr(res, 415, '请求格式错误');
    if (limited(ip, 'cards', API_LIMIT)) return sendErr(res, 429, '稍等一下再抽吧');
    const user = currentUser(req);
    if (!user) return sendErr(res, 401, '请重新登录');
    if (user.banned || addict.isLockedByName(user.name)) return sendErr(res, 403, '当前账号暂时不能游戏');
    const request = await readBody(req);
    if (!request || request.account !== user.name) return sendErr(res, 409, '账号已改变，请刷新页面');
    const result = transact.immediate(user.id, request);
    // 只有扣卡和入账都已提交，才通知同一账号的其余页面。
    if (result.soldCents) walletChanged?.(user.id);
    send(res, result.error ? 409 : 200, result);
  };
}
