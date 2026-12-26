-- 每个实际发生岛币收支的游戏页面保留最后一次确认，重复或乱序存档不会重复入账。
CREATE TABLE IF NOT EXISTS wallet_sync (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  seq INTEGER NOT NULL,
  net_cents INTEGER NOT NULL,
  PRIMARY KEY (user_id, source)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_coin_log_user_id ON coin_log(user_id, id);
CREATE INDEX IF NOT EXISTS idx_coin_log_sales ON coin_log(user_id, id) WHERE reason = 'card-sale';
