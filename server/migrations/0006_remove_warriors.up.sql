-- 0006 小战士系统移除（2026-12-18）：清掉所有玩家存档里的 warriors / archers 字段，以及旧僵尸开关字段
UPDATE saves SET data = json_remove(data, '$.warriors', '$.archers', '$.zombieAttack', '$.zombieSpawn') WHERE json_valid(data);
UPDATE saves SET backup = json_remove(backup, '$.warriors', '$.archers', '$.zombieAttack', '$.zombieSpawn') WHERE backup IS NOT NULL AND json_valid(backup);
