/** 全局配置 — 生物数值：动物/僵尸系/鱼鸟/苦力怕（2026-10-29 从 config.ts 拆出） */

/** 鱼：四种都住在海里（水里游来游去），下水按 P 打，打死掉对应的鱼物品 */
export const FISH = {
  HP: 4,              // 一拳头一条（空手一拳 4 血）
  COUNT: 6,           // 玩家周围海里最多几条
  SPEED: 1.2,         // 游动速度（慢悠悠）
  SPAWN_NEAR: 6,      // 刷在玩家这几格外
  SPAWN_FAR: 24,      // 这几格内
  DRY_SECONDS: 3,     // 离开水能扑腾几秒才死
  STING_RANGE: 0.9,   // 河豚扎人半径
  STING_DAMAGE: 1,    // 扎一下掉多少血
  STING_COOLDOWN: 2,  // 扎一次歇几秒
};


/** 鸟：三种都会飞不动只会蹦跶（先当地上走的小动物做）；命比别的动物短 */
export const BIRD = {
  HP: 6,             // 鸟皮薄，3 拳就死
  LIFE_SECONDS: 90,  // 寿命 90 秒，寿终正寝不掉东西
  FEATHER_CHANCE: 0.5, // 普通鸟/虎皮鹦鹉掉羽毛的概率
  BREED_EVERY: 25,   // 鸟命短，25 秒就生一胎（不然来不及传宗接代）
};


/** 打火石：L 点火；2026-12-18 起火会蔓延、烧方块耐久，踩进去还会掉血 */
export const FIRE = {
  RED_SECONDS: 10,
  SOUL_SECONDS: 15,
  WIDTH: 0.65,
  HEIGHT: 0.95,
  /** 踩进火里：普通火每 1.5 秒扣半颗血，灵火每 1 秒扣半颗血 */
  HURT: { damage: 1, redEvery: 1.5, blueEvery: 1 },
  /** 火周围 3×3×3 的可燃物，盯着烧这么多秒后起火 */
  SPREAD_SECONDS: 5,
  /** 火每秒烧掉的方块耐久：普通火 1、灵火 1.5 */
  BURN: { red: 1, blue: 1.5 },
};


export const ANIMAL = {
  COUNT: 8,           // 玩家周围保持几只动物（边跑边补，等于无限生成）
  SPEED: 1.4,         // 闲逛速度
  PUNCH_DAMAGE: 2,    // 空手一拳扣多少血
  HIT_COOLDOWN: 0.4,  // 攻击间隔（秒）
  DROP_AGE: 45,       // 掉落物几秒后消失
  RESPAWN_EVERY: 1,   // 每隔几秒检查一次要不要补动物
  SPAWN_NEAR: 12,     // 新动物至少离你几格（防止在眼前凭空蹦出来）
  SPAWN_FAR: 48,      // 新动物最远刷在几格外
  DESPAWN_DIST: 70,   // 离玩家超过几格的动物消失
  CHUNK_CHANCE: 0.5,  // 新生成的区块有一半概率本来就住着动物
  CHUNK_PACK: 2,      // 一个区块自带最多几只
  BREED_EVERY: 50,    // 成年动物每隔几秒生一只宝宝
  GROW_SECONDS: 30,   // 宝宝几秒长成成年
  MAX_TOTAL: 30,      // 动物总数上限（生太多会卡，到了就不再生）
  FOLLOW_DIST: 5,     // 驯服的羊离玩家超过几格就跟上去
  FOLLOW_SPEED: 4,    // 跟着玩家的速度（比闲逛快）
  TELEPORT_DIST: 25,  // 跟丢超过几格就直接传送到玩家脚边
};


export const ZOMBIE = {
  COUNT: 4,           // 玩家周围最多几只僵尸
  HP: 12,             // 僵尸血量（空手 6 拳打死）
  SPEED: 2.2,         // 追人速度（比人慢，跑得掉）
  AGGRO: 14,          // 几格内会发现你然后追过来
  ATTACK_DIST: 1.4,   // 几格内能挠到你
  ATTACK_EVERY: 0.8,  // 攻击间隔（秒）
  DAMAGE: 2,          // 挠一下掉多少血（1 颗心）
  MEAT_MIN: 3,        // 打死至少掉几个生肉
  MEAT_EXTRA: 1 / 3,  // 多掉 1 个生肉的概率
  COOKED_CHANCE: 1 / 10, // 掉熟肉的概率
};


export const BLOODZOMBIE = {
  COUNT: 2,                        // 玩家周围最多几只血尸
  HP: Math.round(ZOMBIE.HP * 1.5),      // 18 血：普通僵尸的 1.5 倍（空手 9 拳）
  SPEED: ZOMBIE.SPEED * 1.5,            // 3.3：跑得快，追人更凶
  DAMAGE: Math.round(ZOMBIE.DAMAGE * 1.5), // 3：挠一下 1 颗半心
  MEAT_EXTRA: 0.5,                 // 血尸肉在 1 个基础上多掉 1 个的概率
};


export const STARZOMBIE = {
  COUNT: 2,                    // 玩家周围最多几只星空尸
  HP: ZOMBIE.HP * 3,           // 36 血：普通僵尸的 3 倍
  DAMAGE: ZOMBIE.DAMAGE,       // 攻击和普通僵尸一样疼（1 倍）
  AGGRO: 18,                   // 几格内发现你（会瞬移所以放宽一点）
  TELEPORT_EVERY: 3,           // 不会走路：每 3 秒瞬移一次
  TELEPORT_NEAR: 2.5,          // 瞬移落点离你几格（贴脸挠人）
  TELEPORT_TRIES: 10,          // 瞬移找落点最多试几次
};


export const CORRUPT = {
  COUNT: 1,                       // 玩家周围最多几个腐败人（一次一个就够吓人）
  HP: ZOMBIE.HP * 2,              // 24 血：僵尸的两倍
  LAST_SECONDS: 10,               // 只在黑夜最后几秒出现
  LIVE_SECONDS: 100,              // 出现后活多久就自己消失（打不死它就跑了）
  RANGE: 3,                       // 玩家走进几格内开始吐老鼠
  SUMMON_EVERY: 3,                // 每隔几秒吐一只老鼠
  MAX_RATS: 5,                    // 同时在场的老鼠上限（太多会卡）
  NUGGETS: 6,                     // 打死腐败人掉几个铁粒
};


export const RAT = {
  HP: 1,                          // 老鼠 1 滴血：一拳就死
  SPEED: ZOMBIE.SPEED * 2,        // 4.4：僵尸的两倍快
  NUGGETS: 1,                     // 打死一只掉 1 个铁粒
};


export const RUBBER_DROP = {
  CHANCE: 0.60, // 砍树掉橡胶的概率（每挖掉一块木头掷一次）
  MIN: 1,       // 掉的话最少掉几个
  MAX: 2,       // 最多掉几个
};


export const MANUAL = {
  DROP_CHANCE: 0.5, // 打死动物掉 DIY 手册的概率
  GOLD_CHANCE: 0.01,

};


/** 猫（2026-11-01 设定）：五种毛色纯外观、属性全一样；打死掉生肉，还有概率摸下一根丝线 */
export const CAT = {
  COLORS: 5,          // 毛色变体数（橙/黑/白/黄/橙黑花斑），生成概率均等
  SILK_CHANCE: 0.125, // 额外掉 1 根丝线的概率
  BREED_EVERY: 30,    // 成年猫每隔几秒生一只小猫（2026-11-01 设定：猫比别的动物勤快）
  NEAR_RADIUS: 10,    // 保底范围：玩家方圆几格内一只猫都没有就补刷
  SPAWN_NEAR: 4,      // 保底补刷在最近几格外（得落在 NEAR_RADIUS 里，不然刚生完又判定"没猫"）
  SPAWN_FAR: 9,       // 保底补刷在最远几格内
};


/** 狼之利爪（2026-11-01 设定）：腐败人掉狼星碎片，三个碎片加一个羊毛合成，戴着攻击翻倍 */
export const WOLF = {
  SHARD_CHANCE: 1, // 腐败人必掉 1 个狼星碎片（2026-11-02 从 12.5% 调满）
  DMG_MULT: 2,         // 戴上狼之利爪后的攻击倍率
};


/** 羊牛猪保底（2026-11-01 设定）：玩家方圆 10 格内一只都没有就补刷一只 */
export const NEAR_HOOFED = {
  RADIUS: 10,     // 判定范围（格）
  SPAWN_NEAR: 10, // 补刷离玩家最近几格
  SPAWN_FAR: 16,  // 补刷最远几格
};


/** 僵尸掉深绿颜料的概率（1/20） */
export const DEEPGREEN_DROP = 0.05;


/** 苦力怕（2026-12-18 用户定）：天然矿洞里 1~3 只；玩家离它 5×5 格内就点燃，6 秒后爆炸；
 *  5×5×5 格内的方块（石头也算）直接炸没，里面的生物直接扣 10 点血 */
export const CREEPER = {
  TRIGGER_RADIUS: 2.5,  // 5×5 格：以苦力怕为中心、玩家水平方向切比雪夫距离 ≤ 2.5 格
  TRIGGER_Y: 3,         // 垂直方向最多差 3 格（防止隔着地面误触发）
  FUSE_SECONDS: 6,      // 点燃后 6 秒爆炸
  BLAST_RADIUS: 2,      // 5×5×5：以爆炸格为中心 ±2 格（每轴 5 格）
  DAMAGE: 10,           // 炸到的生物直接扣 10 点
  HP: 20,               // 苦力怕血量（玩家也能提前打死它）
};
