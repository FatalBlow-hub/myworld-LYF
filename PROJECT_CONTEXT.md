# 项目概述 — 方块世界（Minecraft Web）

> 📅 2026-10-18 | 状态: 🚧 迭代中 | 标签: #项目概述 #游戏 #threejs
> **摘要**：Three.js 方块沙盒，生存/创造、存档、合成、联机大厅，已上云，桌面/手机双 UI。

### 目录
- [简介](#简介)
- [技术栈](#技术栈)
- [模块地图](#模块地图)
- [硬约定](#硬约定)
- [部署（云服务器）](#部署云服务器)
- [本地开发](#本地开发)

### 简介
- 浏览器里玩的简化版《我的世界》：走动、挖方块、放方块、开关门，手机上有触屏虚拟按键
- 开局二选一：生存（血条，溺水/摔落扣血）或创造（无敌、背包全方块）
- 注册登录后一个账号一档，存服务器 SQLite；后端不在时自动退回浏览器本地模式

### 技术栈
- 前端：TypeScript / Three.js / Vite；纹理程序化生成（Canvas），无外部素材依赖
- 后端：`server/index.mjs`（纯 Node + better-sqlite3，零框架），数据全在 `server/data.db`

### 模块地图
- 目录规范（2026-10-29 起）：同目录同类文件 ≥5 个按功能进子目录——`world/{blocks,recipes,maps,terrain,economy}` · `render/{textures,mesh,fx}` · `ui/{panels,hud,touch,account}` · `core/{actions,scenes,loops}`（待建 `core/systems/` 承接 Game.ts 拆分）· `entities/{mobs,summons,creatures,projectiles,objects}` · `player/{motion,stats}`
- `world` 区块方块+地形+配方+经济 · `render` 面剔除网格+渲染+特效 · `player` 键盘物理+背包
- `entities` 动物/怪物/召唤物/投掷物/掉落物/人物（史蒂夫·艾力克斯 3D 模型） · `interact` 射线挖放 · `ui` 登录+菜单+HUD+面板+触屏
- `core/Game` 主循环装配 · `server` 静态托管+注册登录+存档接口
- `ui/touch/Platform` 平台判定（手机还是桌面），决定要不要虚拟按键、走哪套 UI 布局

### 硬约定
- 依赖方向：`ui/interact/player → render/world → config`，禁止循环依赖
- 魔法数字集中在 `src/config/`（按域拆 8 文件 + index 转发）；业务文件 ≤500 行；注释中文、代码英文
- 存档格式 v1；测试禁止动正式账号的存档和 localStorage
- 桌面/手机版共用同一份 `src/main.ts` 入口与同一份 bundle：平台判定统一走 `ui/touch/Platform.ts`（`?touch=1` > 手机版域名 > 触屏设备），域名规则写 `config/player.ts` 的 `MOBILE`，禁止再写 `'ontouchstart' in window` 这类裸判定；UI 差异用 CSS 的 `.is-mobile` 分支或 JS 里的 `isMobile()`，不要复制第二份 UI 代码
- 测试分工：白天（7:00–23:00）完成任务后 AI 不跑测试，改完代码提示用户自己验收；夜里（23:00–次日 7:00）AI 先跑单元测试做回归，再用 MCP 浏览器（Playwright）打开游戏验收；发现问题自我迭代修复，直到通过或满 3 轮，仍不行则记录原因次日汇报
- 测试资产：world/recipes/save 等纯逻辑模块逐步沉淀单元测试（改到哪块顺手补哪块），是可以反复跑的长期资产；浏览器验收按任务需要做，不必每次跑
- **自评打分**（2026-12-05 用户定）：每件任务收尾 AI 给自己打分，10 分制，**8.5 分以上才算完成**；不到 8.5 先补到过线，补不了就讲清卡在哪；分数如实、扣分点写明。口径（AI 自定，用户可改）：需求实现 6 + 代码质量 3（交活前自查改动、类型检查/构建通过）+ 收尾 1（文档/清理/如实汇报）。**不设验证分**——用户明确说不需要 AI 测、自己测（当日会话里连说三次），AI 只把该测的点列清楚交给用户
- **浏览器验收走 `window.__game.debug`**（2026-11-02 起）：传送/给物品/跳日期/开电脑/读状态全有现成钩子，别再模拟按键瞄准——用法示例写在 `Game.ts` 的 debug 对象注释里
- 变更历史、接口约定、验证记录 → `docs/变更历史.md`；架构细节 → `docs/架构/架构文档.md`
- 游戏规则与玩法需求 → `docs/架构/需求文档.md`；docs 完整清单 → `docs/README.md`

### 部署（云服务器）
- 腾讯云 `49.235.124.163`（OpenCloudOS，登录用户 root）；本机是 Windows，在 `~/.ssh/config` 里配了别名，`ssh mc` 直连（专用密钥 `~/.ssh/id_ed25519_mc`，只给这台服务器用，和 GitHub 那两把分开）
- ⚠️ **连接方式**：只用 `ssh mc`（别名已带 root + 密钥）。服务器**只开公钥登录、关了密码登录**，且登录用户是 `root` 不是 `尧`——用 `尧@ms.7shu.asia` + 密码那种方式必被拒（`Permission denied (publickey...)`）。要直接动库：`ssh mc` 进去后 `sqlite3 /www/wwwroot/minecraft-web/server/data.db "..."`（命令串避免 `$`，见下方踩坑）
- 站点 `/www/wwwroot/minecraft-web/`；systemd 服务 `minecraft-web`（开机自启+崩溃重启），只听 `127.0.0.1:8787`
- Nginx 配置在 `/www/server/nginx/conf/nginx.conf`（宝塔装的），改完用 `nginx -t` 校验
- 手机版入口：另一个域名（如 `m.7shu.asia`）加一条 A 记录指向本机，Nginx 加一个 `server_name` 反代到同一个 `127.0.0.1:8787` 即可，前端按域名自动切手机 UI，**不需要第二份代码或第二个 html**
- ⚠️ 域名要用**一级子域**：证书是 `*.7shu.asia` 通配（Let's Encrypt，2026-12-14 到期），只覆盖一层；`m.ms.7shu.asia` 这种三层域名会被浏览器判证书不匹配，除非再签一张。到期前记得验证 `certbot renew --dry-run`
- 子域共用登录态已配好（2026-10-16）：`/etc/systemd/system/minecraft-web.service.d/env.conf` 里写 `Environment=COOKIE_DOMAIN=.7shu.asia`（drop-in，不破坏原 unit）；`systemctl show minecraft-web -p Environment` 应同时看到 `HOST PORT COOKIE_DOMAIN` 三项，说明与原 unit 的变量合并生效
- 防沉迷管理员名单也在同一 drop-in（2026-10-18 加）：`Environment=ADMIN_NAMES=longjli001`（逗号分隔可配多个）；控制台入口 `https://ms.7shu.asia/admin.html`，只有名单内账号能进，留空=控制台停用
- 游客游玩默认**关闭**（2026-10-19 加，`GUEST_PLAY` 开关）：未登录只能登录/注册，进不了大厅，WS 拒连无登录 Cookie 的连接（防沉迷管不到没有账号的连接）；要恢复旧游客模式，drop-in 加 `Environment=GUEST_PLAY=1` 后 `systemctl restart minecraft-web`（三层全恢复）
- 域名 `https://ms.7shu.asia` 由管理员配 Nginx 反代 → `127.0.0.1:8787`；证书/防火墙别碰
- 部署（本机 Windows 没有 rsync，改用 scp；本地构建，只传产物和改动的后端文件）：
  ```powershell
  npm run build
  scp -r dist mc:/www/wwwroot/minecraft-web/                  # 前端产物（含 dist/index.html 与 dist/admin.html）
  scp server/index.mjs server/ws.mjs server/addict.mjs server/migrate.mjs mc:/www/wwwroot/minecraft-web/server/
  scp -r server/migrations mc:/www/wwwroot/minecraft-web/server/  # ⚠️ 远端目录已存在时源要写 server/migrations/. ，否则会嵌成 migrations/migrations
  ssh mc 'systemctl restart minecraft-web; curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/'
  ```
- 数据库迁移**重启时自动跑**：`server/migrate.mjs` 幂等执行 `server/migrations/*.up.sql`（记录进 `schema_migrations` 表）；权威 schema 在仓库 `server/schema.sql`（不用传服务器）；回滚 `ssh mc 'cd /www/wwwroot/minecraft-web && node server/migrate.mjs --down 0001'`（回滚要搭配回滚代码）
- 部署前备份：迁移会改 `data.db`（只加表加列），先 `ssh mc 'cp /www/wwwroot/minecraft-web/server/data.db /root/mc-backup/data.db.pre-xxx'`；旧 dist 与 `server/*.mjs` 也备份到 `/root/mc-backup/`，出问题原样拷回再 restart
- 验证：`ssh mc 'curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8787/'` 回 200 即正常；再看 `journalctl -u minecraft-web -n 5` 有 `[migrate]`/`[防沉迷]` 行、`sqlite3 .../server/data.db ".tables"` 有新表、`SELECT name, is_admin FROM users` 管理员就位
- ⚠️ **踩坑**：`ssh mc '远端命令'` 的命令串里**不要出现 `$`**（哪怕外层是单引号，`$(date ...)`、变量都会被本机 PowerShell 层改坏，远端会报 `No such file or directory`）。远端需要动态值就用固定字符串，或先把脚本 scp 上去再执行
- 手机版验证：浏览器开手机版域名（或任意域名加 `?touch=1`）→ 登录开局 → 左下有摇杆、右侧有「挖/放」按钮即切换成功
- 只改 `server/` 里的文件不用 build，scp + restart 即可；改了 `src/` 或 `index.html` 必须先在本机 `npm run build` 再传 dist

### 本地开发
- `npm run server`（后端 :8787）+ `npm run dev`（前端 :5174，/api 自动代理到后端）
- 调手机版 UI：开发地址加 `?touch=1`（`http://localhost:5174/?touch=1`），或 DevTools 切到手机设备模拟
- 验证：`npm run build`（含 TypeScript 检查，Vite 体积提示可忽略）
