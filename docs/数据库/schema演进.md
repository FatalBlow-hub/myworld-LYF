# Schema 演进 — 方块世界服务端

> 📅 2026-10-18 | 状态: 🚧 持续更新 | 标签: #数据库 #schema #迁移
> **摘要**：data.db 的表结构变更留痕，与 server/migrations/ 迁移脚本一一对应

## 约定

- 权威全量 schema：`server/schema.sql`（新建库直接依据）
- 增量迁移：`server/migrations/NNN-xxx.up.sql` + 同名 `.down.sql`（回滚），由 `server/migrate.mjs` 启动时幂等执行
- 改 schema 必须走迁移脚本，禁止手动改库；变更在此表留痕一行

## 变更记录

| 版本 | 日期 | 变更 | 迁移脚本 | 风险 | 关联里程碑 |
| --- | --- | --- | --- | --- | --- |
| 0008 | 2026-12-26 | 新增 `wallet_sync`，按账号和页面记录最后确认的收支序号及累计净额。为 `coin_log` 添加按账号查最新流水和卖卡流水的索引。 | `migrations/0008_wallet_sync.up.sql` | 仅加表和索引。回退程序时保留回执，避免旧页面重发交易。 | 同账号岛币跨设备同步 |
| 0007 | 2026-12-26 | 新增 `reward_cards`，每个账号一行，外键随账号删除。记录卡册、含金量、机会、计时余量和当前会话。 | `migrations/0007_reward_cards.up.sql` | 低。仅加表，回退服务时保留表，执行 down 会删除所有卡册。 | 权益卡小游戏 |
| 0006 | 2026-12-18 | 移除小战士系统：清掉所有玩家 `saves.data` / `saves.backup` 里的 `warriors`、`archers` 字段，以及旧僵尸开关字段 `zombieAttack`、`zombieSpawn`（不可逆，回滚脚本为空操作） | `migrations/0006_remove_warriors.up.sql` | 中（会改写所有玩家存档 JSON，不可恢复；只删字段不删账号/岛币/背包） | 去掉所有小战士（含玩家存档） |
| 0005 | 2026-11-06 | 玩家偏好设置：新增 `user_settings`（一账号一行，settings 是不透明 JSON 大字段）——首个用途是自定义按键（keymap 只存与默认不同的动作）；以后加新偏好往 JSON 里加字段即可，不用再迁移 | `migrations/0005_settings.up.sql` | 低（只加一张表） | PC 端自定义按键 |
| 0001 | 2026-10-18 | 幼儿防沉迷：新增 `playtime_daily`（当天累计在线秒数 + 家长加时）、`addict_config`（每账号每日上限/开关）；`users` 加 `is_admin`（管理员标记，名单由 `ADMIN_NAMES` 环境变量同步） | `migrations/0001_addict.up.sql` | 低（只加表加列，带默认值，不碰既有数据） | 幼儿防沉迷 + 家长控制台 |
| 0003 | 2026-10-18 | 游戏状态权威化：新增 `game_state`（权威岛币 / 曾开创造 / 家长禁创造 / 强制僵尸）与 `coin_log`（岛币变化审计，含异常暴涨拦截记录） | `migrations/0003_gamestate.up.sql` | 低（新增两张表；岛币权威值首次同步以存档值为起点） | 家长控制台第二步 |
| 0002 | 2026-10-18 | 控制台账号管理：`users` 加 `banned`（家长停用账号，登录拒绝 + 通行证作废 + 在线踢下线） | `migrations/0002_ban.up.sql` | 低（加一列，默认 0） | 家长控制台第一步 |
| 0000 | 2026-10-14 | 初始 schema：`users` / `sessions` / `saves`（账号系统上云时成型，原以内联 DDL 建表，本次整理补录） | —（已在线运行） | — | 账号系统上云 |

## 回滚方式

```bash
node server/migrate.mjs --down 0001   # 删两张防沉迷表；users.is_admin 保守保留（删列高风险，见 down 脚本注释）
```

注意：回滚要搭配回滚旧代码一起用，新代码读不到表会报错。
