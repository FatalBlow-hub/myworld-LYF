/** 全局配置 — 世界底座：区块/视距/种子/沼泽/降雪/树木植被参数（2026-10-29 从 config.ts 拆出） */

export const CHUNK = {
  SIZE: 16,      // 区块边长（格）
  HEIGHT: 64,    // 世界高度（格）
};


export const VIEW_DISTANCE = 4;   // 玩家周围生成多少个区块（半径）
export const SEA_LEVEL = 24;      // 海平面高度，低于它的坑会被水填满
export const WORLD_SEED = 20260924; // 地形种子，固定则每次世界一样
export const VOID_Y = -8;           // 挖出世界底掉下去，掉过这条线就算摔死重生
export const STACK_MAX = 64;      // 一格最多叠多少个方块


/** 水桶：桶的叠放数 = 里面有几格水，一桶最多灌 3 格 */
export const BUCKET_WATER_MAX = 3;


export const BAMBOO_FOREST = {
  CELL_SIZE: 96,          // 竹林中心分布网格
  CHANCE: 0.45,           // 每个网格出现竹林的概率
  RADIUS: 6,              // 圆形林地面积约 113 格（100~119 格）
  STALKS_MIN: 10,
  STALKS_MAX: 18,
  SHOOTS_MIN: 1,
  SHOOTS_MAX: 2,
  HEIGHT_MIN: 4,
  HEIGHT_MAX: 5,
};


/** 冬季降雪粒子：只在「冬季 + 站在雪地上」时开，纯视觉，不写世界数据 */
export const SNOWFALL = {
  PARTICLES: 260,   // 同屏雪花数量
  AREA: 22,         // 玩家周围多宽的范围里下雪
  HEIGHT: 14,       // 在玩家头顶多高生成
  BELOW: 6,         // 落到玩家脚下多低就回头顶重生
  FALL_SPEED: 1.8,  // 下落速度（格/秒）
  DRIFT: 0.35,      // 横向飘的速度（格/秒）
  SIZE: 0.12,       // 雪花大小
  COLOR: 0xffffff,
  RECHECK: 0.5,     // 隔几秒重新判断要不要下雪
  // —— 蓝雪花：偶尔从白点里变出来一朵大的六角蓝雪花，落地变成雪花物品 ——
  BLUE_CHANCE: 0.005, // 每颗白点重生时变成蓝雪花的概率（0.5%）
  BLUE_MAX: 4,        // 同屏最多飘几朵蓝雪花
  BLUE_SIZE: 0.45,    // 蓝雪花大小（格，比白点大好认）
  BLUE_SPEED: 1.2,    // 蓝雪花下落速度（比白点慢，飘得显眼）
};


/** 雪花：挖雪地时极低概率掉一朵（冬季岛满地是雪，看运气） */
export const SNOWFLAKE_DROP = {
  CHANCE: 0.001,
};


/** 掉落物：背包塞不下时不硬捡，把剩下的弹开，几秒内不再往玩家身上飞 */
export const PICKUP = {
  REFUSE_SECONDS: 2,
};


/** 椰子树：只长在沙滩（沙子地面、离海平面 2 格以内），树顶挂 3~4 个椰子 */
export const PALM = {
  CHANCE: 0.006,     // 每格沙滩长出椰子树的概率
  HEIGHT_MIN: 5,     // 树干高度（格）
  HEIGHT_MAX: 7,
  COCONUT_MIN: 3,    // 树顶挂几个椰子
  COCONUT_MAX: 4,
};


/** 柳树（沙滩专属树）：只长在沙滩窄带，春天在树冠旁飘柳絮孢子 */
export const WILLOW = {
  CHANCE: 0.012,     // 每格沙滩长出柳树的概率（比椰子树略高一点，柳树矮、成排）
  FLUFF_CHANCE: 1,   // 挖柳树叶必掉 1 个柳絮孢子（留给以后的采集设定用）
};


/** 柳絮孢子粒子：春季柳树附近生成，随风漂移、1 分钟后消散、玩家靠近直接入包 */
export const FLUFF = {
  MAX: 40,           // 同屏最多几颗
  SPAWN_EVERY: 1.2,  // 每隔几秒补一颗
  LIFE: 60,          // 每颗活多久（秒），到点消散
  FALL: 0.15,        // 下落速度（格/秒）
  DRIFT: 0.5,        // 水平漂移速度上限（格/秒）
  PICK_DIST: 1.2,    // 玩家离多近能捡（格）
  NEAR: 8,           // 多近有柳树叶才算"柳树附近"（格）
};


export const WATER_FLOW = {
  EVERY: 0.6,       // 每隔几秒水尝试往下流一次
  GROW: 0.7,        // 地形里原有的液体：70% 概率源头留着、下面多一格水（水越流越多，湖和瀑布靠它不干）
                    // 剩下 30% 整格挪下去（源头没了，水不变多）
  /** 玩家从背包里倒出来 / 放下去的液体，记在方块 meta 里的记号：这一格就只有一格，
   *  悬空往下掉时整格挪下去、不会变多（2026-12-19 用户定：一个水就是一格水，放了就没了）。
   *  不记的话从高处倒一格会长成一整条，舀起来比原来多，一个水等于无限 */
  FINITE_MARK: 1,
};


/** 沼泽地形：一圈圈的毒水塘 */
export const SWAMP = {
  RADIUS: 8,     // 沼泽圆半径：2+2+2+2 四层泽液
  CELL: 64,      // 每 64×64 格地皮里最多一个沼泽
  CHANCE: 0.7,   // 这块地皮长沼泽的概率（草地/雪地上才有）
  FLAT: 1,       // 整圈允许的高低差（格）：0 = 必须完全同高（太苛刻），1 = 容一格小起伏
};


/** 泽液碰一下的伤害节奏（秒/血）；溺泽液不算毒，它是当水喝 */
export const SWAMP_HURT = {
  LIGHT:   { dmg: 0.5, every: 1.5 }, // 淡沼泽液
  MID:     { dmg: 1,   every: 1.5 }, // 沼泽液
  PHANTOM: { dmg: 0.5, every: 3 },   // 幻泽液
  DEEP:    { dmg: 1,   every: 1 },   // 深泽液
};


/** 幻泽液的镜头摇摆：左 30° 1 秒 → 右 30° 1 秒 → 回正 1 秒 */
export const SWAY = {
  ANGLE: Math.PI / 6, // 30 度
  CYCLE: 3,           // 一轮几秒
  LINGER: 4,          // 离开幻泽液后还多晕几秒
};


export const ORE = {
  COAL_CHANCE: 0.05,   // 地下石头层里约 5% 生成看得见的煤矿
  IRON_CHANCE: 0.03,   // 石头层里 3% 是铁矿，哪一层都有
  GOLD_MAX_Y: 20,      // 金矿只埋在 20 层以下
  GOLD_CHANCE: 0.015,
  BLUE_MAX_Y: 12,      // 蓝钻石矿只埋在最底下 12 层
  BLUE_CHANCE: 0.008,
  // 石头层里千分之一其实是无尽方块，和矿石一样看得见、挖下来就是它自己（最稀有的「矿」，先于其它矿石判定）。
  // 2026-12-13 用户定：石头本身就是无尽方块；以前是挖石头时 0.01% 随机掉（2026-11-01 设定），那条已经删了
  ENDLESS_CHANCE: 0.001,
};


/** 沙漠地表岩浆（用户 2026-12-13 定）：沙漠里不泡在水下、头顶露天的表层沙子，这个比例本身就是岩浆 */
export const DESERT_LAVA = {
  SURFACE_CHANCE: 0.01,
};


/** 电脑存档（用户 2026-12-13 定：一台电脑一份存档，新造的电脑打开是全新的） */
export const COMPUTER_SAVE = {
  // 电脑编号的上限：编号在 1 ~ 上限 之间随机取。不用 1、2、3 顺着排，是因为访客能把别人岛上的电脑带回家——
  // 各人顺着排的话，「3 号」在两份存档里是两台不同的电脑，会串档
  SERIAL_MAX: 2147483647,
};


/** 茶草种植生长（用户 2026-12-18 定）：挖茶草得 2 个茶叶，茶叶种下先长成苗，50 秒变中苗，再 190 秒长成茶草 */
export const TEA_GROW = {
  SPROUT_SECONDS: 50,  // 苗 → 中苗
  MID_SECONDS: 190,    // 中苗 → 茶草
  DROP_LEAVES: 2,      // 挖掉成熟茶草掉几个茶叶
};


/** 草莓 / 蓝莓（用户 2026-12-26 定，籽只有流浪商人卖）：种下是苗，长成中苗，再长成成株——走庄稼的通用节奏（CROP.GROW_EVERY 一级，和胡萝卜一样）；
 *  挖掉成株收几个果、一个果能拆回几颗籽。用户没说长多快，AI 定成和胡萝卜一个节奏 */
export const BERRY = {
  STRAWBERRY_DROPS: 2,  // 一株草莓植收 2 个草莓
  STRAWBERRY_SEEDS: 3,  // 一个草莓拆成 3 颗草莓籽
  BLUEBERRY_DROPS: 3,   // 一株蓝莓植收 3 个蓝莓
  BLUEBERRY_SEEDS: 2,   // 一个蓝莓拆成 2 颗蓝莓籽
};


/** 地下洞穴（用户 2026-12-18 定）：僵尸洞穴只在第 6~14 层；天然矿洞哪里都可能出现 */
export const CAVES = {
  ZOMBIE_CHANCE: 0.05,       // 每个区块生成僵尸洞穴的概率（小概率）
  ZOMBIE_Y_MIN: 6,           // 僵尸洞穴最底层
  ZOMBIE_Y_MAX: 14,          // 僵尸洞穴最高层
  ZOMBIE_LEN_MIN: 4, ZOMBIE_LEN_MAX: 6,   // 内部长
  ZOMBIE_WID_MIN: 5, ZOMBIE_WID_MAX: 6,   // 内部宽
  ZOMBIE_H_MIN: 4, ZOMBIE_H_MAX: 5,       // 内部高
  ZOMBIE_SHELL_MIN: 1, ZOMBIE_SHELL_MAX: 2,
  ZOMBIE_NORMAL_MIN: 1, ZOMBIE_NORMAL_MAX: 5,
  ZOMBIE_BLOOD_MIN: 2, ZOMBIE_BLOOD_MAX: 4,
  ZOMBIE_CORRUPT: 1,
  NATURAL_CHANCE: 0.06,      // 每个区块生成天然矿洞的概率
  NATURAL_Y_MIN: 4,          // 旧设定残留（天然矿洞已改为地表石丘，高度随门底地表，这两项不再参与生成）
  NATURAL_Y_MAX: 14,
  NATURAL_LEN_MIN: 4, NATURAL_LEN_MAX: 9,
  NATURAL_WID_MIN: 5, NATURAL_WID_MAX: 9,
  NATURAL_H_MIN: 6, NATURAL_H_MAX: 9,
  NATURAL_SHELL_MIN: 2, NATURAL_SHELL_MAX: 3,
  NATURAL_NORMAL_MIN: 2, NATURAL_NORMAL_MAX: 5,
  NATURAL_BLOOD_MIN: 2, NATURAL_BLOOD_MAX: 3,
  NATURAL_CREEPER_MIN: 1, NATURAL_CREEPER_MAX: 3,
  NATURAL_DOOR_W: 2,         // 天然矿洞（地表石丘）门洞宽：玩家身高 1.8，门开 2 格高
  SURFACE_SPAWN_RATIO: 0.75, // 玩家站在天然矿洞里时，补刷僵尸有多大比例落在洞内（其余刷玩家周围）
  CAVE_NORMAL_CAP: 8,        // 单个天然矿洞的普通僵尸上限（防无限堆积），洞里、洞外附近各算各的：
                             // 洞里那份管洞里的计时刷怪和上面那条补刷进洞里的；洞外附近那份只管洞外的计时刷怪
  CAVE_BLOOD_CAP: 4,         // 单个天然矿洞里血尸上限（只有上面那条补刷会往洞里补血尸）
  SPAWN_DIST: 48,            // 玩家离洞穴区块多近时把洞里的怪放出来
  // —— 持续刷怪（用户 2026-12-19 定）：天然矿洞的怪打掉了还会一直补 ——
  // 2026-12-26 用户定：洞里和洞外附近都要刷——每个洞两套计时各走各的，节奏和上限用的是同一组数
  CAVE_ZOMBIE_EVERY: 50,     // 玩家附近的每个天然矿洞，每 50 秒刷 1 个普通僵尸（白天黑夜都刷）；洞里、洞外附近各刷各的
  CAVE_CREEPER_EVERY: 200,   // 每 200 秒刷 1 个苦力怕；洞里、洞外附近各刷各的
  CAVE_CREEPER_CAP: 3,       // 苦力怕上限，洞里 3 个、洞外附近另外 3 个。
                             // 上限是 AI 自己定的：洞里的怪不会被刷掉，不封顶在洞边挂机一会儿就堆满了；
                             // 到上限先不刷，这一次的计时清零重计（打掉一个，50 秒 / 200 秒后再补）
  SPAWN_FAR_RATIO: 0.5,      // 刷怪点只从离玩家最远的那一段里随机挑（距离不小于最远处的 50%），尽量别在玩家眼前凭空冒出来；洞里、洞外附近都按它挑
  // —— 洞外附近刷在哪（2026-12-26）：石丘外壳外那一圈地面 ——
  NEAR_DIST: 4,              // 刷在石丘外壳外几格以内（绕石丘一圈，门外的平台也算）；洞外附近的上限也按这个范围数怪
  NEAR_PLAYER_DIST: 12,      // 洞外的刷怪点离玩家至少几格，不在眼前凭空冒出来
  NEAR_LOOK_UP: 4,           // 在外壳外找地面：从门底往上几格开始往下扫
  NEAR_LOOK_DOWN: 6,         // ……扫到门底往下几格为止
  NEAR_RETRY: 1,             // 到点却找不到能站的空位（洞里被堵死、洞外整圈都离玩家太近）时，过几秒再找
};
