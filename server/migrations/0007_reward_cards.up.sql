-- 权益卡独立于小岛存档，同一账号在不同设备上共用卡册
CREATE TABLE IF NOT EXISTS reward_cards (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
