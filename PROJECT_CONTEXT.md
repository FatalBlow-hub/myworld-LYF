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

- `ui/hud/FieldGuide` 探险手记（G 或点小地图）和 `CombatHud` 负责野外信息。手记、收藏复用 v1 的可选 `field`。怪物外观在 `entities/mobs/MobSkin`，角色装备在 `render/art/Outfit`，地表在 `render/textures/Valley`。细节见架构文档「野外模型、装备和探险手记」。

### 硬约定
- 依赖方向：`ui/interact/player → render/world → config`，禁止循环依赖
- 魔法数字集中在 `src/config/`（按域拆 8 文件 + index 转发）；业务文件 ≤500 行；注释中文、代码英文
- **加新方块/物品先对一遍编号**：ID 常量散在 `src/world/blocks/*.ts` 各张表里，没有总表；取号前 grep 一遍各文件已用的数，别看着某段注释顺手往下排。`BLOCKS` 是对象字面量，撞号时后面的悄悄盖掉前面的、不报错（2026-12-13 踩过：11-05 岩浆用了 359/360，和 `seasonfood.ts` 的春卷/菖蒲叶撞号，一个多月里夏天水面上的菖蒲叶被画成「岩浆桶」、春卷在背包里显示成「岩浆」还能当岩浆放到地上；已改到 411/412，老档世界里的 359 读档时认成岩浆）。目前最大编号 435（425~429 草莓、430~434 蓝莓、435 盲盒在 `blocks/berries.ts`，421 沙球、422 雪球、423 沙球DIY手册、424 雪球DIY手册，都在 `blocks/wind.ts`；418 铁盔甲、419 金盔甲、420 无尽盔甲在 `blocks/armor.ts`；416 冰淇淋机、417 冰淇淋；415 无尽之镐、413 茶苗、414 茶中苗；252~254 小战士蛋、317~319 小战士弓已随小战士系统移除，编号保留不复用；337 白萝卜 2026-12-25 随炒股玩法去掉，同样保留不复用——读档时 `Save.ts` 的 `REMOVED_ITEMS` 靠这些编号清老档，复用了的话清的就是新东西）
- **电脑一台一份存档**（2026-12-13 用户定：新造的电脑打开是全新的存档）：每台「电脑」方块一个随机编号，放在地上记在方块那格的 `meta` 里，拿在手里 / 在箱子里记在物品的 `Stack.pc` 上；「植物大战僵尸」的进度按编号存在存档的 `pcs` 里（`core/systems/PcSaves.ts`），最外层的 `pvz*` 只剩「这个玩家历史最高」，管通关奖励每个玩家每关只发一次。**凡是让物品换一副新面孔的代码**（进包 `inventory.add`、掉地上 `spawnDrop`、从容器退回背包）都要把 `pc` 带上，不带这台电脑就变成没开过机的新电脑、存档找不回来；通关奖励按玩家算，别改回按电脑的进度算（多造电脑就能反复领）
- **武器/镐的生效位 = 装备栏第 3 格**（2026-12-18 用户定）：剑（含樱花/无尽）、金稿/黑稿/无尽镐、玻璃锥必须放进背包里小人旁边竖排第 3 格（`inv.armor[2]`，`Inventory.weapon` getter）才生效，拿在快捷栏手上不管用；面板 `fits` 限制该格只收武器类。攻击/挖掘判定统一读 `inventory.weapon` 而非 `hotbar[slot]`，耐久扣在 `armor[2]` 上；无尽剑/无尽镐靠 `Infinity` 耐久不磨损（存档 JSON 存不住 Infinity，读档按种类补回）。改武器判定别漏 `MobCombat`、`PlayerActions` 两处
- **装备栏 5 格 + 盔甲**（2026-12-19 用户定）：存档下标没动——0 头盔、1 腰包、2 武器、3 靴子，4 盔甲（加在数组最后，老存档的 4 格直接能用）。面板上从上往下显示 头盔、盔甲、武器、腰包、靴子（顺序表 `ARMOR_SLOTS` 在 `ui/panels/BagItems.ts`，换摆法只改它；**这个摆法是 AI 在用户没回答时定的**：盔甲按用户说的放第二格，剑和镐照旧第三格，腰包挪到第四格）。盔甲三件（铁 / 金 / 无尽，`blocks/armor.ts`，血量表 `ARMOR_HP` 记在物品的耐久上，满血 = 玩家满血 × `config.ARMOR` 的倍数，无尽 = Infinity）只在**怪物打玩家**时生效：`hurtPlayer(health, dmg, true)` → `Health.mobDamageFilter` → `core/systems/Armor.ts` 先扣盔甲的血，扣到 0 盔甲碎，剩下的才落到玩家身上；摔落 / 岩浆 / 火烧 / 溺水 / 中毒不传第三个参数、不经过盔甲。以后加「怪物打玩家」的新伤害源，记得传 `true`。挨过打的盔甲不能拆回材料（`isWornArmor`，`Inventory.craft` 和 `Panel.currentMatch` 各拦一道）。头盔格（下标 0）只收 `HEADWEAR_IDS` 三样——狼之利爪 / 菖蒲护盾 / 菖蒲香囊（`isHeadwear`，2026-12-19 用户定：除了这三个别的都带不上去）；游戏里没有叫「头盔」的物品，这格就是「戴在头上」的饰品格，以后加戴在头上的新东西要把它加进这张表，不然放不进去
- **天然矿洞持续刷怪**（2026-12-19 用户定；2026-12-26 用户改成「洞里和洞外附近都要刷」，原话：「在矿洞附近按照矿洞内的概率刷怪，不要往矿洞内刷怪。」→「矿洞内现在也要会刷僵尸。就是矿洞内和矿洞外都要刷僵尸。」）：玩家附近（`CAVES.SPAWN_DIST` 48 格内）的每个天然矿洞有**两套计时各走各的**——洞里一套、洞外附近一套，都是每 50 秒刷 1 个普通僵尸、每 200 秒刷 1 个苦力怕（`CAVES.CAVE_ZOMBIE_EVERY` / `CAVE_CREEPER_EVERY`），白天黑夜都刷；每一侧普通僵尸满 8（`CAVE_NORMAL_CAP`）、苦力怕满 3（`CAVE_CREEPER_CAP`）就先不刷，计时清零。洞里刷在空腔地板上（算洞穴怪）；洞外附近刷在石丘外壳外 `CAVES.NEAR_DIST` = 4 格以内的地面（`caves.ts` 的 `caveOuterRect` / `caveEdgeDist` / `nearCavePlan`；离玩家不到 `NEAR_PLAYER_DIST` = 12 格的格子不要，找不到空位过 `NEAR_RETRY` 秒再找），刷出来的是普通地面僵尸（离远了照样被刷掉；苦力怕和原来一样不会被刷掉）。玩家站在洞里时地面补刷的僵尸 / 血尸仍有 `SURFACE_SPAWN_RATIO` = 75% 落在洞内（`Mobs.spawnMix`，`World.naturalCaveAt`）。地面补刷的落点（`Zombie.ts` 的 `spawnZombies`）站着或头顶那格是实心方块的不要——以前落点撞上石丘会把怪塞进石头里。计时和「附近的洞」名单在 `entities/mobs/caveSpawns.ts`（`CaveSpawner`，2026-12-19 为了让 `Mobs.ts` 回到 500 行以内原样挪出来的；`Mobs` 每帧喊 `tick`、每秒喊 `refresh`；「走近洞穴放出存着的怪」那套还在 `Mobs.spawnCaveMobs`）。洞穴怪的 `inCave` 标记**不进存档**，由 `Mobs.update` 每帧按「怪现在在不在洞里」纠正（`World.caveAt`）：在洞里的算洞穴怪（不被刷掉、血尸白天不化），走出洞口的就是普通地面僵尸——改怪物存档 / 刷怪逻辑时别绕开这条
- **近战规则**（2026-12-26 用户定，原话：「双方采用一致的近战遮挡判定；连续被打断两次后，下一次攻击免疫打断；怪物受到玩家攻击时自动挣脱」）：① **遮挡双方一套**——只认实心方块（开着的门、牌子、火把、花草不挡近战）。玩家那一刀：准星射线从眼睛出发，够到怪碰撞盒之前不穿实心方块（`Game.ts` 用 `attackRange.meleeRayBlocked`）；怪物出手前查 `attackRange.meleeVisible`：从**玩家眼睛**往怪身上脚 / 腰 / 头三层 × 左右三档共 9 个采样点连线，有一条通就够得着（`MELEE_OCCLUSION`）。所以「玩家眼睛看得到它哪一点，它就能从那儿挠到玩家」；以前的「怪物中心 → 玩家中心」一条线已删（墙上的洞、矮墙会让玩家打得着、怪挠不着）。② **连续被打断 `ZOMBIE.INTERRUPTS_TO_ARMOR` = 2 次后，下一次攻击免疫打断**：挨打、抬手到一半被绳索拴住都算打断，打出一下才清零（跑开、躲到墙后不清零）；免疫的那一下 `Zombie.unstoppable` 为真，HUD 显示「不可打断」。③ **拴着的怪挨玩家的打会自己挣脱**（`Zombie.hurt` → `brokeFree` → `Mobs.onBreakFree` 提示），免疫打断的那一下绳索拴不住。`Zombie.leashed` 是 getter / setter，**别绕开它改字段（已经没有字段）**，存档读写照旧走它。`Zombie.ts` 已到 430 行左右，往里加东西先看 500 行上限
- **风怪（沙风怪 / 风雪怪）和沙球 / 雪球**（2026-12-19 用户定）：两种怪是僵尸的两个新 kind（`sandwind` / `snowwind`，`entities/mobs/Zombie.ts`——打它、拴它、存档都跟着僵尸走），行动在 `entities/mobs/wind.ts`、模型在 `windMesh.ts`、数值在 `config.WIND`（2026-12-19 晚用户改成血量 = 僵尸 × `WIND.HP_MULT` = 60、每 `WIND.THROW_EVERY` = 1.5 秒扔一个）。只从「玩家周围补刷普通僵尸」那条路出来（`spawnZombies` 的 `surface` 参数：先按 `WIND.SPAWN_RATIO` 掷骰，再看落点地面 + 群系，`windKindFor`——沙子还得是沙漠群系，沙滩不算），占普通僵尸的名额；不贴身挠人，靠 `windThrow` 旗子让 `Mobs.onWindThrow` 去 `Balls.throwFromMob`。球在 `entities/projectiles/Balls.ts`：怪扔的只打玩家（走 `hurtPlayer(…, true)` 先扣盔甲；雪球的减速借 `body.speedBoost*` 那套倍率），玩家手里拿着球按 P 扔、只打僵尸一族和苦力怕（动物不挨球）。两本专属手册（423 / 424）不进创造面板也不进背包，捡到 `RecipeBook.learnRecipe` 直接学会那一条配方；风怪掉不掉它看 `RecipeBook.hasRecipe`。以后加「指名教某条配方」的手册照这个路子。**三处存放位置要记住**：① 配方表末尾那几批（丝线 / 科技 / 茶 / 盔甲 / 风怪 / 浆果）现在拢在 `recipes/tailRecipes.ts`（`Recipes.ts` 卡在 500 行），新的一族追加在那个文件末尾、顺序不能动；② 手册条目最末尾是 `Tutorials.ts` 的 `berryEntries`（214~219）。新条目排在整批后面，别往旧的配方循环里插，否则会改变后面手写条目的编号（存档键）；**玩法删掉时条目也不真删**——在原位标 `removed: true` 占着编号（2026-12-25 白萝卜那条，169 号），显示 / 抽手册 / 算「集齐」只认 `ACTIVE_TUTORIAL_IDS`（手册标题现在是 x/219）；③ `Mobs.ts` 现在两个会话都会往里加东西，动它之前先看一眼行数
- **配方锁：没学会手册那条就不能做**（2026-12-20 用户定，原话：「玩家还没有获得 DIY 手册的那条，就不能直接制作。」）：名单在 `recipes/manualLocks.ts` 的 `MANUAL_LOCKED`，**目前只有沙球 / 雪球**——范围是 AI 按上下文定的（用户的话也可以读成「所有配方都要先学会」，但新玩家开局一条手册都没学，全锁的话连木板、工作台都做不了；用户要全锁，得先想开局引导）。判定在背包面板的合成结果格（`Panel.ts` 的 `isLockedMatch`，全游戏合成只有这一个出口，工作台 / 美食工作台也走它）：结果格显示产物但压暗带 🔒，点了只提示不出货；拆解不锁、创造模式不锁。「学会了没有」由 `RecipeBook.hasRecipe` 回答，`Panel.knowsRecipe` 在 `Game` 里接上。以后加「打过某种怪 / 捡到某本手册才学会做法」的配方，记得把产物加进 `MANUAL_LOCKED`，不然手册只是图鉴
- **第一/第三视角跟着存档走**（2026-12-19 用户定）：存档字段 `view`（`'third'` / `'first'`，类型 `Save.ViewMode`），`Game.begin` 按 `save.view === 'first'` 恢复，其余一律第三视角；切换（`toggleView`）后立即 `saveNow`。以后加「跟着玩家走的小设置」照这个路子：`SaveData` 加可选字段 + `buildSave` 透传 + `saveCarryOnly` 里也写一份（大厅 / 外岛切的要并回本岛存档）
- **流浪商人**（2026-12-26）每个游戏周一在自己的岛上待一天，走近按 M 或点「用」。`WANDER_TRADER` 管时间、距离、定价及货架数量。`wanderGoodsOf` 按游戏日从七件货里抽三件，同日读档或回岛不换货。黄金 DIY 手册直接学会一条，三条学齐就停售。盲盒按 L 开，`BLIND_BOX_TICKETS` 有 16 签，沙子占两签。草莓和蓝莓接入 `CROP_NEXT`，产量和拆籽数量在 `BERRY`。
- 存档格式 v1；测试禁止动正式账号的存档和 localStorage
- **存档号与快捷栏分开**（2026-12-26）。`Game.begin` 从菜单取得 `saveSlot`（1~3），本地整档和大厅随身存档都用它读写。`SaveData.slot` 只记录快捷栏下标（0~8）。服务端 `gamestate.mjs` 和客户端统一把岛币保留两位小数，防止买籽后读档少半枚。
- 桌面/手机版共用同一份 `src/main.ts` 入口与同一份 bundle：平台判定统一走 `ui/touch/Platform.ts`（`?touch=1` > 手机版域名 > 触屏设备），域名规则写 `config/player.ts` 的 `MOBILE`，禁止再写 `'ontouchstart' in window` 这类裸判定；UI 差异用 CSS 的 `.is-mobile` 分支或 JS 里的 `isMobile()`，不要复制第二份 UI 代码
- 测试分工：白天（7:00–23:00）完成任务后 AI 不跑测试，改完代码提示用户自己验收；夜里（23:00–次日 7:00）AI 先跑单元测试做回归，再用 MCP 浏览器（Playwright）打开游戏验收；发现问题自我迭代修复，直到通过或满 3 轮，仍不行则记录原因次日汇报
- 测试资产：world/recipes/save 等纯逻辑模块逐步沉淀单元测试（改到哪块顺手补哪块），是可以反复跑的长期资产；浏览器验收按任务需要做，不必每次跑
- **单元测试跑法**（2026-12-25 起）：`npm test` = `node --test "tests/*.test.mjs"`——测试是纯 `.mjs`，用 `tests/helpers/load.mjs`（vite 的 SSR 加载器）把 `src` 下的 TS 原样读进 Node，不装新依赖、不监听端口、不读 `vite.config.ts`；断言用 `node:assert/strict`，用过加载器的文件通过 `after(shutdown)` 清理。存档测试用内存里的模拟浏览器存储，服务端岛币测试用 `better-sqlite3` 在 `:memory:` 执行 `server/schema.sql`。碰 DOM / WebGL 的面板类走浏览器验收
- **浏览器验收用什么**：ego-browser（别用应用内浏览器，也别开 5174）；用 `npx vite preview --port 4173 --strictPort --host 127.0.0.1` 把构建产物另起一个地址，那个地址上的 localStorage 和正式站、开发地址都是分开的，在上面随便造临时存档不会碰到正式账号；测完把自己留的测试存档删掉（只删点名的键，不按整个站点清）
- **自评打分**（2026-12-05 用户定）：每件任务收尾 AI 给自己打分，10 分制，**8.5 分以上才算完成**；不到 8.5 先补到过线，补不了就讲清卡在哪；分数如实、扣分点写明。口径（AI 自定，用户可改）：需求实现 6 + 代码质量 3（交活前自查改动、类型检查/构建通过）+ 收尾 1（文档/清理/如实汇报）。**不设验证分**——用户明确说不需要 AI 测、自己测（当日会话里连说三次），AI 只把该测的点列清楚交给用户
- **做完任务自动部署**（2026-12-19 用户定，原话：「我每次跟你，让你做完任务就自动部署。」）：每件任务改完、自评过了线，就直接按「部署（云服务器）」那一节的流程传上线，不用等用户再说「部署」；只有用户当场说了不部署 / 只改代码，或者改的只是文档、后端没动前端，才不传。部署完在汇报里写明上线时间、包名、三个入口的核对结果
- **浏览器验收走 `window.__game.debug`**（2026-11-02 起）：传送/给物品/跳日期/开电脑/读状态全有现成钩子，别再模拟按键瞄准——用法示例写在 `Game.ts` 的 debug 对象注释里
- 变更历史、接口约定、验证记录 → `docs/变更历史.md`；架构细节 → `docs/架构/架构文档.md`
- 游戏规则与玩法需求 → `docs/架构/需求文档.md`；docs 完整清单 → `docs/README.md`

### 部署（云服务器）
- 腾讯云 `49.235.124.163`（OpenCloudOS，登录用户 root）；本机是 Windows，在 `~/.ssh/config` 里配了别名，`ssh mc` 直连（专用密钥 `~/.ssh/id_ed25519_mc`，只给这台服务器用，和 GitHub 那两把分开）
- ⚠️ **连接方式**：只用 `ssh mc`（别名已带 root + 密钥）。服务器**只开公钥登录、关了密码登录**，且登录用户是 `root` 不是 `尧`——用 `尧@ms.7shu.asia` + 密码那种方式必被拒（`Permission denied (publickey...)`）。要直接动库：`ssh mc` 进去后 `sqlite3 /www/wwwroot/minecraft-web/server/data.db "..."`（命令串避免 `$`，见下方踩坑）
- 站点 `/www/wwwroot/minecraft-web/`；systemd 服务 `minecraft-web`（开机自启+崩溃重启），只听 `127.0.0.1:8787`
- Nginx 配置在 `/www/server/nginx/conf/nginx.conf`（宝塔装的），改完用 `nginx -t` 校验
- 手机版入口：另一个域名（如 `m.7shu.asia`）加一条 A 记录指向本机，Nginx 加一个 `server_name` 反代到同一个 `127.0.0.1:8787` 即可，前端按域名自动切手机 UI，**不需要第二份代码或第二个 html**
- ⚠️ 域名要用**一级子域**：证书是 `*.7shu.asia` 通配（Let's Encrypt，2027-03-08 到期；2026-12-13 从线上证书核对过，之前记的 12-14 是续期前的旧日期），只覆盖一层；`m.ms.7shu.asia` 这种三层域名会被浏览器判证书不匹配，除非再签一张。到期前记得验证 `certbot renew --dry-run`
- 子域共用登录态已配好（2026-10-16）：`/etc/systemd/system/minecraft-web.service.d/env.conf` 里写 `Environment=COOKIE_DOMAIN=.7shu.asia`（drop-in，不破坏原 unit）；`systemctl show minecraft-web -p Environment` 应同时看到 `HOST PORT COOKIE_DOMAIN` 三项，说明与原 unit 的变量合并生效
- 防沉迷管理员名单也在同一 drop-in（2026-10-18 加）：`Environment=ADMIN_NAMES=longjli001`（逗号分隔可配多个）；控制台入口 `https://ms.7shu.asia/admin.html`，只有名单内账号能进，留空=控制台停用
- 游客游玩默认**关闭**（2026-10-19 加，`GUEST_PLAY` 开关）：未登录只能登录/注册，进不了大厅，WS 拒连无登录 Cookie 的连接（防沉迷管不到没有账号的连接）；要恢复旧游客模式，drop-in 加 `Environment=GUEST_PLAY=1` 后 `systemctl restart minecraft-web`（三层全恢复）
- 域名 `https://ms.7shu.asia` 由管理员配 Nginx 反代 → `127.0.0.1:8787`；证书/防火墙别碰
- 部署（本机 Windows 没有 rsync，改用 scp；本地构建，只传产物和改动的后端文件）：
  ```powershell
  npm run build
  scp -r dist/. mc:/www/wwwroot/minecraft-web/dist/           # 前端产物（远端静态根目录是 .../dist，含 index.html 与 admin.html）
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
- ⚠️ **两个会话同时在一个工作区时，`dist` 随时会被对方的 `npm run build` 换掉**（2026-12-06 踩过：核对完自己的构建，上传前那一秒对方重新构建了，结果传上去的是对方的包）。上传前必须在**同一条命令里**再核对一次 `dist/index.html` 指向的 `main-*.js` 就是刚核对过的那个包名，不一样就停下来查清楚。只改前端时不用 restart（服务器每次请求都从磁盘读文件）：先传 `assets` 再传 html，传完核对 `127.0.0.1:8787` 和两个公网域名指向新包、远程与本地 sha256 一致。`scp -r dist` 只增不删，服务器上旧包会越积越多（2026-12-06 磁盘已用 82%），备份入口页（index.html / admin.html）就够回滚。反过来也一样：**对方部署时会把你已经写完的改动一起带上线**（2026-12-13 踩过：翡翠之城 16:53 写完、变更记录还写着未上云，16:57 被对方的部署带上线了）——没自查完的半成品别留在工作区；用户让部署时先看线上是不是已经有自己的东西（`curl -s https://ms.7shu.asia/ | grep -o 'assets/main-[A-Za-z0-9_-]*\.js'` 拿到包名，抓下来 grep 自己的新字符串），再重新构建对比 sha256，一致就只做核对、不用重复上传
- ⚠️ **连后端一起部署时的三条**（2026-12-26 踩过）：① **没有后端差异就不要 restart**——先比本地和线上的 `server/*.mjs` 哈希（`ssh mc "cd /www/wwwroot/minecraft-web && sha256sum server/*.mjs"`），只传不一样的；那天对方 18:24:08 刚部署完（含重启），我的脚本 18:24:34 又无条件重启了一次，在线玩家 26 秒内被断了两次。② 用户说「部署 / 传」到真正动手之间可能隔了几分钟，**开跑前先 curl 一次线上包名**：对方很可能已经把工作区里的东西传上去了，这时只剩核对。③ 工作区里有别的会话正在改的文件时，等它停手 20 秒再构建，构建完确认构建期间源码没再变才传（最多重试 3 轮）。写部署脚本的两个坑：别用 `bash <<'EOF'` 把脚本喂给标准输入（第一条 `ssh` 会把脚本后半段吞掉，用 `bash -c "$(cat <<'EOF' … EOF)"`，并给每条 `ssh` / `scp` 加 `< /dev/null`）；zsh 下 `set -- $var` 不拆词，逐个变量写死

### 本地开发
- `npm run server`（后端 :8787）+ `npm run dev`（前端 :5174，/api 自动代理到后端）
- 调手机版 UI：开发地址加 `?touch=1`（`http://localhost:5174/?touch=1`），或 DevTools 切到手机设备模拟
- 验证：`npm run build`（含 TypeScript 检查，Vite 体积提示可忽略）
- ⚠️ **`src/` 下不能留编译出来的 `.js`**（2026-12-06 踩过）：用 tsc 把 `.ts` 编成 `.js` 跑冒烟时，被 `import type` 带到的文件也会一起编译出来（一次留下了 11 个）；Vite 解析不带后缀的 `import '../config'` 时 `.js` 排在 `.ts` 前面（实测），同名 `.js` 会盖住源码进包，之后改 `.ts` 不生效。tsc 输出一律指到 `/tmp`，跑完 `find src -name '*.js'` 确认没残留
