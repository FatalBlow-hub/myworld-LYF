/** DIY 手册条目表 — 每条"制作方法"的文字 + 卡片信息（图标/材料/分类/季节标记）
 *
 *  从 Recipes.ts 拆出来：那边只管配方数据，这边管手册怎么讲、卡片怎么摆。
 *  追加新条目一律放在 list.push 末尾，别打乱存档里学会的条目编号。 */

import {
  BAG_WOOL, BED_IDS, BLOCKS, CARPET_STAR, CARROT_SEED,
  CHEM_DECOMP, COAL_CHUNK, COAL_DUST, COAL_FIRESTARTER, COBBLE, COBBLE_SHARD,
  DYE_DEEPGREEN, GLASS, GLASS_BOTTLE, GLASS_BUCKET, GLASS_CONE, GS_BUCKET_MID, HYDROGEN,
  HYDROGEN_FIRESTARTER, IRON_NUGGET, MANG_FIRESTARTER, MANG_SHARD, MELON, MELON_SLICE,
  POTION_BREATH, POTION_DEADLY, POTION_PHANTOM, POTION_POISON, PUMPKIN, PUMPKIN_SLICE,
  RAW_MEAT, RICE_SEED, ROLLER_SKATES, ROPE, RUBBER, FOOD_TABLE, SOUL_DYE, SOUL_FIRESTARTER,
  STAR_DYE_TABLE, STAR_FIRESTARTER, STAR_SHARD, STAR_WOOL, STICK, SWAMP_DEEP, SWAMP_LIGHT,
  SWAMP_MID, SWAMP_PHANTOM, SWORD_WOOD, TANK, TANK_BULLET, WATER_BUCKET, WOOD,
  WOOL_IDS, WOOL_WHITE, COMPUTER, ENDLESS_BLOCK, ENDLESS_PICKAXE, TEA, TEA_HAY, TEA_LEAF, TEA_PLANT, LAVA, LAVA_BUCKET,
  FISH_COD, MUSHROOM_SPORE, PUMPKIN_SEED, APPLE_SAP1,
  CHIP, ICE, ICE_CREAM, ICE_CREAM_MACHINE, IRON_INGOT, RICE_GRAIN, SNOW,
  ARMOR_HP, ENDLESS_ARMOR, GOLD_ARMOR, IRON_ARMOR, SAND_BALL, SNOW_BALL,
  STRAWBERRY, STRAWBERRY_SEED, STRAWBERRY_SPROUT, STRAWBERRY_MID, STRAWBERRY_PLANT,
  BLUEBERRY, BLUEBERRY_SEED, BLUEBERRY_SPROUT, BLUEBERRY_MID, BLUEBERRY_PLANT, BLIND_BOX,
} from '../blocks/data';
import { WANDER_GOODS } from '../economy/wanderGoods';
import { BERRY, BLIND_BOX as BOX, HEALTH, WANDER_TRADER, WIND } from '../../config';
import { RECIPES, SMELT, UNCRAFT } from './Recipes';
import { catOf, festOf, TutorialCat, FestTag } from './manualCats';

/** DIY 手册里能学到的所有"制作方法"：合成 + 拆解 + 熔炉烧制 + 小知识，写成一行中文说明 */
export interface Tutorial {
  /** 一句话配方，比如 "木板×4 → 工作台×1" */
  text: string;
  /** 卡片上画的物品图标（block id；小知识没有就不画） */
  icon?: number;
  /** 材料清单：材料齐了卡片角落会亮绿色对勾 */
  needs?: [number, number][];
  /** 分到哪一页 Tab（默认其他） */
  cat?: TutorialCat;
  /** 季节标记：snow=雪花（冬天）、pumpkin=南瓜（秋天） */
  fest?: FestTag;
  /** 已下架的条目：编号留在表里不复用（玩法删了，可它后面还排着几十条，真删会把老存档里学会的编号挤错一位）。
   *  下架条目手册里不显示、抽手册抽不到、不算进「集齐」——显示和计数只认 ACTIVE_TUTORIAL_IDS */
  removed?: boolean;
}

export const TUTORIALS: Tutorial[] = (() => {
  const name = (id: number) => BLOCKS[id].cn;
  const list: Tutorial[] = [];
  const swampEntries: Tutorial[] = [];
  const swampRecipes = new Set([GLASS, GLASS_CONE, GLASS_BOTTLE, GLASS_BUCKET, POTION_POISON, POTION_PHANTOM, POTION_DEADLY, POTION_BREATH, DYE_DEEPGREEN]);
  const swampUncraft = new Set([GLASS, SWAMP_LIGHT, SWAMP_PHANTOM, SWAMP_DEEP]);
  const islandUncraft = new Set([PUMPKIN, PUMPKIN_SLICE, MELON, MELON_SLICE]);
  // 排在整本手册最末尾的条目（2026-12-13 起）：老条目的编号一个都不动。
  // 不能按配方顺序插（后面还跟着床/拆解/小知识那些手写条目），也不能 list.push（后面还排着沼泽那批）。
  // 茶一族的两条配方走这里，茶和沙漠岩浆的说明接在它们后面
  const tailRecipes = new Set([TEA_HAY, TEA]);
  const tailEntries: Tutorial[] = [];
  // 最后一桶（2026-12-19 起）：排在整本手册的最末尾，前面三桶里所有条目的编号都不动。
  // 盔甲的三条配方走这里（它们的配方在 RECIPES 最末尾），不能进 tailEntries——那桶后面还接着茶/沙漠岩浆那些手写条目，会把它们挤后头
  const endRecipes = new Set([IRON_ARMOR, GOLD_ARMOR, ENDLESS_ARMOR]);
  const endEntries: Tutorial[] = [];
  // 再往后一桶（2026-12-19 加风怪时开）：endEntries 里在配方循环后面还接着「盔甲怎么穿」那条说明，
  // 新配方挤进那一桶会把它和以后手写条目的编号往后推，所以沙球/雪球的两条配方另开一桶，排在 endEntries 后面
  const lastRecipes = new Set([SAND_BALL, SNOW_BALL]);
  const lastEntries: Tutorial[] = [];
  // 再往后一桶（2026-12-26 加流浪商人时开）：草莓 / 蓝莓的拆籽配方 + 商人怎么用。lastEntries 里配方后面还接着手写条目，
  // 新条目挤进去会把它们的编号往后推，所以另开一桶排在最后
  const berryRecipes = new Set([STRAWBERRY_SEED, BLUEBERRY_SEED]);
  const berryEntries: Tutorial[] = [];
  for (const r of RECIPES) {
    // 7 种床的配方只差地毯颜色，合成一条讲清楚，不然手册里看着像重复
    if (BED_IDS.includes(r.out) || r.quiet) continue;
    const needs = r.needs.map(([id, n]) => `${name(id)}×${n}`).join(' + ');
    // 材料种类超过 4 种的，2×2 小格子摆不下，得用工作台开 3×3 大合成台
    // 美食配方只能放在美食工作台上做（2026-10-28 起）
    const big = r.bench === 'food' ? '（要美食工作台）' : r.needs.length > 4 ? '（要 3×3 大合成台）' : '';
    const batch = r.scale ? '（放几个出几个）' : '';
    const bucket = swampRecipes.has(r.out) ? swampEntries : tailRecipes.has(r.out) ? tailEntries
      : endRecipes.has(r.out) ? endEntries : lastRecipes.has(r.out) ? lastEntries
      : berryRecipes.has(r.out) ? berryEntries : list;
    bucket.push({
      text: `合成：${needs} → ${name(r.out)}×${r.outCount}${big}${batch}`,
      icon: r.out, needs: r.needs, cat: catOf(r.out), fest: festOf(r.needs),
    });
  }
  list.push({ text: `合成：${name(WOOD)}×3 + 地毯×1 → 床×1（地毯什么颜色，床就什么颜色）`, icon: BED_IDS[0], cat: 'build' });
  for (const [id, gives] of Object.entries(UNCRAFT)) {
    // 8 种彩色羊毛的拆法也一样，只差颜色，合并成一条
    if (WOOL_IDS.includes(Number(id)) || islandUncraft.has(Number(id))) continue;
    const outs = gives.map(([g, n]) => `${name(g)}×${n}`).join(' + ');
    (swampUncraft.has(Number(id)) ? swampEntries : list).push({
      text: `拆解：${name(Number(id))} → ${outs}`, icon: Number(id), cat: catOf(Number(id)),
    });
  }
  list.push({ text: `拆解：彩色羊毛 → ${name(WOOL_WHITE)}×1 + 同色颜料×1`, icon: WOOL_WHITE, cat: 'build' });
  // 隐藏配方预告：告诉玩家集齐手册有奖励，才有动力全收集
  list.push({ text: '秘方：手册集齐后，拿一整摞（64 个）生肉按 M → 铁粒×3', icon: IRON_NUGGET, needs: [[RAW_MEAT, 64]], cat: 'small' });
  for (const [id, out] of Object.entries(SMELT)) {
    list.push({ text: `熔炉：${name(Number(id))} → ${name(out)}`, icon: Number(out), needs: [[Number(id), 1]], cat: catOf(Number(out)) });
  }
  // 拆解器不是合成用的：拿水桶对它按 M，电解出一瓶氢气（加在最后，别打乱存档里的方法顺序号）
  list.push({ text: `使用：拿水桶对 ${name(CHEM_DECOMP)} 按 M → ${name(HYDROGEN)}×1`, icon: HYDROGEN, cat: 'small' });
  list.push({ text: `掉落：砍树有 60% 概率掉 1~2 个${name(RUBBER)}，做轮子用`, icon: RUBBER, cat: 'misc' });
  list.push({ text: `使用：拿着${name(TANK_BULLET)}对坦克按 L 装弹（开着车也行），按 P 开炮`, icon: TANK, cat: 'equip' });
  list.push({ text: `星空染色台：能染${name(CARPET_STAR)}，还能把颜料融合成新颜色（红+黄=橙、蓝+白+粉=星空色……）`, icon: STAR_DYE_TABLE, cat: 'build' });
  list.push({ text: `合成：${name(STAR_SHARD)}×1 + 任意羊毛×1 → ${name(STAR_WOOL)}×1`, icon: STAR_WOOL, cat: 'build' }); // 加在最后，别打乱存档里的方法顺序号
  list.push({ text: `使用：挑战房要 5×5 平地 + 上面全空才能放；对门按 M 交 10 生肉打 4 关，中途不许出来`, cat: 'misc' });
  // 种地两条：加在最后，别打乱存档里的方法顺序号
  list.push({ text: `使用：拿着稻粒对水按 L 种水稻，半天长一截；黄了挖掉收 5~10 粒，吃一粒回半颗心`, icon: RICE_SEED, cat: 'method' });
  list.push({ text: `使用：拿着胡萝卜对草地或泥土按 L 种地里；叶子底下露橙尖尖就是熟了，挖掉收 1~3 根，吃一根回 1 颗心`, icon: CARROT_SEED, cat: 'method' });
  list.push({ text: `掉落：打鸟掉生肉和羽毛——普通鸟掉 1~2 肉、虎皮鹦鹉掉 2 肉，一半概率掉同色羽毛；乌鸦必掉 1 肉 + 1 黑羽毛`, cat: 'misc' });
  // 2026-12-19 用户定：倒出来的就只有这一格（悬空往下掉时整格掉下去，不会越流越多），补在桶的两条说明后面，条目编号不动
  list.push({ text: `使用：拿铁桶或玻璃瓶对水按 P 盛一格水，铁桶最多装 3 格、玻璃瓶只能装 1 格（数字就是水量）；对地面按 L 倒出一格，倒出来的就只有这一格，悬空往下掉时整格掉下去，不会越流越多`, icon: WATER_BUCKET, cat: 'small' });
  list.push({ text: `矿石：地下石头层约 5% 会生成煤矿，挖煤矿掉 1 个煤块；煤块能做煤条（3个合1）、煤炭（2个合1）和煤粉（1个拆3），做熔炉要用煤粉`, icon: COAL_CHUNK, cat: 'misc' });
  list.push({ text: `掉落：睡醒只掉1颗碎片，${name(STAR_SHARD)}和${name(MANG_SHARD)}各有1/2概率，分别能做星能灯/芒能灯`, icon: STAR_SHARD, cat: 'misc' });
  // —— 沼泽系列：加在最后，别打乱存档里的方法顺序号 ——
  swampEntries.push({ text: '拆解：把装满液体的桶或瓶放进合成格，得到空容器和里面全部液体；一次拆一个，背包要留空位', icon: GLASS_BUCKET, cat: 'small' });
  swampEntries.push({ text: `地形：草地上有圆形沼泽，越往中间越毒——淡沼泽液、沼泽液、幻泽液、深泽液、溺泽液`, icon: SWAMP_MID, cat: 'misc' });
  swampEntries.push({ text: `使用：拿铁桶、玻璃桶或玻璃瓶对泽液按 P 盛一格，桶最多 3 格、瓶只能 1 格，同一种才能混装；对地面按 L 倒出，倒出来的就只有这一格，不会越流越多`, icon: GS_BUCKET_MID, cat: 'small' });
  swampEntries.push({ text: `掉落：打僵尸有 1/20 概率掉${name(DYE_DEEPGREEN)}，黑颜料+绿颜料也能融出来`, icon: DYE_DEEPGREEN, cat: 'misc' });
  swampEntries.push({ text: `使用：药水瓶按 E 喝、按 P 扔——毒药瓶每3秒扣1血共15秒，剧毒瓶每2秒扣2血共14秒；幻药瓶让怪减速一半、每5秒扣1血共15秒，自己喝幻觉6秒；防溺瓶水下呼吸60秒`, icon: POTION_POISON, cat: 'small' });
  swampEntries.push({ text: `使用：${name(GLASS_CONE)}是小刀，攻击是拳头的 1.5 倍，但用一次有 2/3 概率碎掉`, icon: GLASS_CONE, cat: 'equip' });
  list.push({ text: `装备：${name(ROLLER_SKATES)}放背包左边最下面那个格子穿上，走路变 1.5 倍快；连滑 10 秒会摔一跤，耐久显示还能摔几次，摔 3 次鞋就烂了`, icon: ROLLER_SKATES, cat: 'equip' });
  // 打火石做法追加在最后，避免打乱以前学会的方法编号
  list.push({ text: `合成：${name(COBBLE)}×1 → ${name(COBBLE_SHARD)}×2`, icon: COBBLE_SHARD, needs: [[COBBLE, 1]], cat: 'small' });
  list.push({ text: `合成：${name(COBBLE_SHARD)}×2 + ${name(COAL_DUST)}×1 → ${name(COAL_FIRESTARTER)}×1`, icon: COAL_FIRESTARTER, needs: [[COBBLE_SHARD, 2], [COAL_DUST, 1]], cat: 'equip' });
  list.push({ text: `合成：${name(COBBLE_SHARD)}×2 + ${name(MANG_SHARD)}×1 → ${name(MANG_FIRESTARTER)}×1`, icon: MANG_FIRESTARTER, needs: [[COBBLE_SHARD, 2], [MANG_SHARD, 1]], cat: 'equip' });
  list.push({ text: `合成：${name(COBBLE_SHARD)}×2 + ${name(STAR_SHARD)}×1 → ${name(STAR_FIRESTARTER)}×1`, icon: STAR_FIRESTARTER, needs: [[COBBLE_SHARD, 2], [STAR_SHARD, 1]], cat: 'equip' });
  list.push({ text: `合成：${name(COAL_FIRESTARTER)}×1 + ${name(SOUL_DYE)}×1 → ${name(SOUL_FIRESTARTER)}×1`, icon: SOUL_FIRESTARTER, needs: [[COAL_FIRESTARTER, 1], [SOUL_DYE, 1]], cat: 'equip' });
  list.push({ text: `合成：${name(COBBLE)}×2 + ${name(HYDROGEN)}×1 → ${name(HYDROGEN_FIRESTARTER)}×1`, icon: HYDROGEN_FIRESTARTER, needs: [[COBBLE, 2], [HYDROGEN, 1]], cat: 'equip' });
  list.push({ text: `使用：拿任意打火石对着方块按 L 点火；普通红火烧10秒，灵火蓝火烧15秒，不会蔓延，打火石不消耗`, icon: COAL_FIRESTARTER, cat: 'equip' });
  // 剑的说明追加在最后，别打乱以前学会的方法编号
  list.push({ text: `战斗：剑都是「材料×2 + ${name(STICK)}×1」合成的——木剑1.5倍拳、铁/雪花/血剑2倍、金剑2.5倍、钻石剑3倍；砍一刀磨1点耐久，用完剑断。雪花剑能把怪冻慢1秒，血腥之剑偶尔砍出4倍暴击`, icon: SWORD_WOOD, cat: 'equip' });
  // 腰包做法追加在最后，别打乱以前学会的方法编号
  list.push({ text: `装备：${name(WOOL_WHITE)}×4 + ${name(STICK)}×1 → ${name(BAG_WOOL)}（8格，穿在装备栏从头盔往下数第 4 格；光放羊毛会变成地毯，记得加根木棍当包带）；羊毛腰包 + 任意颜料×1 染成同颜色的腰包，+ 玻璃/杂草/树叶/竹子/白羽毛/橡胶/芒星碎片/星星碎片 包出对应材质的腰包`, icon: BAG_WOOL, needs: [[WOOL_WHITE, 4], [STICK, 1]], cat: 'equip' });
  // 白萝卜炒股（2026-10-24 加，2026-12-25 用户定去掉）：这条只占着编号、不真删，理由见 Tutorial.removed
  list.push({ text: '使用：黑色售卖机每周一卖白萝卜，盯着每天的回收价赚差价（已下架）', removed: true });
  // 绳索与美食工作台追加在最后，别打乱以前学会的方法编号
  list.push({ text: `使用：拿着${name(ROPE)}对准牛/猪/羊/鸟按 M 拴住，动物会跟着你走；再按 M 一次就放开（蒲公英驯服那套不受影响）`, icon: ROPE, cat: 'small' });
  list.push({ text: `使用：${name(FOOD_TABLE)}是独立的功能台——只能做美食配方，普通工作台做不了美食；它也做不了道具配方。只在自由岛能用，带不进大赛`, icon: FOOD_TABLE, cat: 'build' });
  // 科技一族（2026-11-01 第二批）：电脑玩法 + 无尽方块出处（2026-12-13 起是长在石头层里的，不再是挖石头随机掉），加在最后别打乱编号
  // 2026-12-13 起电脑一台一份存档（各存各的植物大战僵尸进度），这句补在同一条里：条目编号不变
  list.push({ text: `使用：对${name(COMPUTER)}按 M 开机——黑屏过一秒蓝屏就能玩「躲避 TNT」：←→ 键左右躲黑色 TNT，被砸中就爆炸；撑过 120 秒进无尽模式，每多活 10 秒得 3 岛币。有客人同屏时蓝屏变 3 秒，对方也按 M 就是双人同屏玩。开机菜单下半屏是「植物大战僵尸」：一台电脑一份存档，各存各的，新造的电脑打开是全新的；挖起来搬走，存档跟着电脑走；只能在自己的岛上玩`, icon: COMPUTER, cat: 'misc' });
  list.push({ text: `出处：地下石头层里每 1000 块石头约有 1 块其实是${name(ENDLESS_BLOCK)}，和矿石一样看得见，挖下来就是它；两个加一根木棍合成无尽之剑（攻击 2.5 倍、耐久无限永不磨损）`, icon: ENDLESS_BLOCK, cat: 'misc' });
  // 茶一族的两条说明：和上面的两条配方一起排在最末尾
  tailEntries.push({ text: `掉落：草地上大约每 100 个草方块有 1 个顶上长着${name(TEA_PLANT)}（叶子比杂草宽、顶尖是颗嫩芽），挖掉得 2 个${name(TEA_LEAF)}；收购箱只收茶叶（1 个 = 1 岛币），压成${name(TEA_HAY)}或泡成${name(TEA)}以后就不收了`, icon: TEA_LEAF, cat: 'misc' });
  tailEntries.push({ text: `使用：${name(TEA_HAY)}不挡人，人和怪都走得进去，但人在里面走得慢（移速减半）；${name(TEA)}按 E 喝，3 秒里每秒回 1 颗心`, icon: TEA_HAY, cat: 'misc' });
  // 沙漠岩浆（2026-12-13 用户定：沙漠里不泡在水下的表层沙子 1% 本身就是岩浆）
  tailEntries.push({ text: `地形：沙漠里不泡在水里、头顶露天的沙子，大约每 100 格有 1 格本身就是${name(LAVA)}；挖沙子还有 3% 的概率挖出底下藏着的一格。泡进去每秒扣 6 血，僵尸踩到每秒扣 3 血；拿铁桶对着岩浆按 P 舀成${name(LAVA_BUCKET)}，按 L 倒出来`, icon: LAVA, cat: 'misc' });
  // —— 2026-12-18 新增：种植与驯服的方法，统一归到「方法」页；追加在最后别打乱老编号 ——
  tailEntries.push({ text: `方法：拿着${name(TEA_LEAF)}对草地或泥土按 L 种下 → 茶苗，50 秒长成茶中苗，再过 190 秒长成${name(TEA_PLANT)}；苗/中苗挖掉返还 1 个茶叶，长成茶草后挖掉得 2 个茶叶`, icon: TEA_LEAF, cat: 'method' });
  tailEntries.push({ text: `方法：拿着${name(MUSHROOM_SPORE)}等孢子对草地或泥土按 L 种下，10 秒后长出对应的蘑菇；玩家亲手种的蘑菇冬天也不会消失`, icon: MUSHROOM_SPORE, cat: 'method' });
  tailEntries.push({ text: `方法：拿着树苗对草地或泥土按 L 种下，四周留够空位才会慢慢长成大树；椰子树苗只能种在沙滩（沙子）上`, icon: APPLE_SAP1, cat: 'method' });
  tailEntries.push({ text: `方法：拿着${name(PUMPKIN_SEED)}或西瓜籽对草地或泥土按 L 种下，60 秒长一截，长成整颗南瓜/西瓜后挖掉就能收`, icon: PUMPKIN_SEED, cat: 'method' });
  tailEntries.push({ text: `方法：拿着${name(FISH_COD)}或生小丑鱼对着猫按 M 喂它就能驯服小猫；驯服后按 M 在「原地等待」和「跟着走」之间切换`, icon: FISH_COD, cat: 'method' });
  // 武器/镐改为装备栏第三格生效（2026-12-18 用户定），无尽之镐说明追加在最后别打乱编号
  tailEntries.push({ text: `装备：所有剑和镐都要放在背包里小人旁边竖排的第 3 格（护腿位）才生效，拿在手上不管用——按 B 开背包挪进去；每次砍怪/挖方块磨 1 点耐久，用完就断（无尽之剑/无尽之镐耐久无限，永不磨损）`, icon: SWORD_WOOD, cat: 'equip' });
  tailEntries.push({ text: `合成：${name(ENDLESS_BLOCK)}×3 + ${name(STICK)}×2 按金稿的 T 字形摆（上排三个无尽方块、中间列下面两个木棍）→ ${name(ENDLESS_PICKAXE)}；挖速是空手的 3.5 倍、耐久无限、收购箱不收，放装备栏第 3 格生效`, icon: ENDLESS_PICKAXE, cat: 'equip', needs: [[ENDLESS_BLOCK, 3], [STICK, 2]] });
  // 火会蔓延 + 冰淇淋机（2026-12-18 用户定）：都追在末尾，别打乱老编号
  tailEntries.push({ text: `使用：打火石点的火不再自己熄灭就完事——踩进普通红火每 1.5 秒掉半颗心，蓝灵火每 1 秒掉半颗心；火周围 3×3×3 里的草/木头/叶子/茶方块盯 5 秒也会烧起来（草先变泥土），木头能烧 50 秒、草 19 秒、叶子 7 秒、茶 9 秒，灵火烧得比红火快一半`, icon: COAL_FIRESTARTER, cat: 'method' });
  tailEntries.push({ text: `合成：${name(CHIP)}×1 + ${name(IRON_INGOT)}×5 + ${name(ICE)}×1 + ${name(HYDROGEN)}×1 → ${name(ICE_CREAM_MACHINE)}；放地上对着按 M 开机，一格放${name(SNOW)}、一格放${name(RICE_GRAIN)}就出${name(ICE_CREAM)}，机器用不坏可以一直做；吃一个 +1 饥饿 +1 颗心`, icon: ICE_CREAM_MACHINE, cat: 'equip', needs: [[CHIP, 1], [IRON_INGOT, 5], [ICE, 1], [HYDROGEN, 1]] });
  // 盔甲怎么穿（2026-12-19 用户定）：接在三条盔甲配方后面，排在整本手册最后。血量数字从 ARMOR_HP 里取，改配置文字跟着变
  endEntries.push({ text: `装备：三件盔甲都穿在背包里小人旁边、从头盔往下数第 2 格；僵尸、苦力怕、河豚这些怪物打你时先扣盔甲的血（格子上显示的数字就是还剩多少血），扣到 0 盔甲就碎掉——铁盔甲 ${ARMOR_HP[IRON_ARMOR]} 血、金盔甲 ${ARMOR_HP[GOLD_ARMOR]} 血（你满血 ${HEALTH.MAX_HP}），无尽盔甲打不碎。摔落、岩浆、火烧、溺水、中毒这些不经过盔甲，照旧扣你的血；盔甲的血不会自己回满`, icon: IRON_ARMOR, cat: 'equip' });
  // 沙球 / 雪球怎么用（2026-12-19 用户定）：接在两条配方后面，排在整本手册最后。数字从 config.WIND 里取，改配置文字跟着变
  lastEntries.push({ text: `使用：手里拿着${name(SAND_BALL)}或${name(SNOW_BALL)}按 P 扔出去，球直着飞、最多飞 ${WIND.BALL_LIFE} 秒，砸中僵尸之类的怪物扣 ${WIND.BALL_DMG} 点血。沙漠里的沙风怪会朝你扔沙球（中一下扣 ${WIND.SAND_DMG} 点血，整 1 颗心），雪地里的风雪怪会朝你扔雪球（中一下扣 ${WIND.SNOW_DMG} 点血，半颗心，${WIND.SNOW_SLOW.seconds} 秒内走路速度减半）——球撞到方块就碎，躲在方块后面砸不到；打死它们掉 ${WIND.DROP_COUNT} 个沙子/雪块和一本手册`, icon: SAND_BALL, cat: 'equip' });
  // —— 2026-12-26 流浪商人这一批：草莓 / 蓝莓怎么种、商人怎么用、盲盒能开出什么；排在整本手册的最末尾。数字从 config 里取 ——
  const grow = (seed: number, sprout: number, mid: number, plant: number, fruit: number, drops: number, eat: string): string =>
    `方法：拿着${name(seed)}对草地或泥土按 L 种下 → ${name(sprout)}，半天长成${name(mid)}，再过半天长成${name(plant)}；挖掉${name(plant)}得 ${drops} 个${name(fruit)}（苗 / 中苗挖掉退回 1 颗籽）。${name(fruit)}按 E 吃，${eat} +0.5 饥饿`;
  berryEntries.push({ text: grow(STRAWBERRY_SEED, STRAWBERRY_SPROUT, STRAWBERRY_MID, STRAWBERRY_PLANT, STRAWBERRY, BERRY.STRAWBERRY_DROPS, '回 1 颗心'), icon: STRAWBERRY_SEED, cat: 'method' });
  berryEntries.push({ text: grow(BLUEBERRY_SEED, BLUEBERRY_SPROUT, BLUEBERRY_MID, BLUEBERRY_PLANT, BLUEBERRY, BERRY.BLUEBERRY_DROPS, '回半颗心'), icon: BLUEBERRY_SEED, cat: 'method' });
  const goodsLine = WANDER_GOODS.map(({ id, price }) => `${name(id)} ${price}`).join('、');
  berryEntries.push({ text: `使用：流浪商人每逢${['周一', '周二', '周三', '周四', '周五', '周六', '周日'][WANDER_TRADER.WEEKDAY]}来你的岛上待一天（屏幕左上角的日期写着星期），站到他旁边按 M 就能买东西——七样货里随机挑 ${WANDER_TRADER.PICKS} 样：${goodsLine} 岛币；能学的金色做法都学会以后，金色DIY手册就买不了了`, icon: BLIND_BOX, cat: 'misc' });
  berryEntries.push({ text: `使用：拿着${name(BLIND_BOX)}按 L 打开，随机得一样：石头、圆石、${name(ENDLESS_BLOCK)}、铁粒、泥土、${name(BLUEBERRY_SEED)}、${name(STRAWBERRY_SEED)}、${BOX.CARROTS} 个胡萝卜、${BOX.RICE_GRAIN} 个${name(RICE_GRAIN)}、玻璃、沙子（概率是别的两倍）、钓鱼竿、生河豚、${BOX.RAW_MEAT} 个生肉，或者 ${BOX.COINS} 岛币加一个盲盒`, icon: BLIND_BOX, cat: 'misc' });
  // 兜底：说明文字一模一样的只留一条
  return [...new Map([...list, ...swampEntries, ...tailEntries, ...endEntries, ...lastEntries, ...berryEntries].map((t) => [t.text, t])).values()];
})();

/** 还挂在手册里的条目编号（跳过已下架的）：手册显示、抽 DIY 手册、算「集齐」都只认这些；编号还是 TUTORIALS 里的原编号 */
export const ACTIVE_TUTORIAL_IDS: number[] = TUTORIALS.map((_, i) => i).filter((i) => !TUTORIALS[i].removed);

/** 某个产物的「合成：… → X」条目在 TUTORIALS 里的编号（风怪的专属手册指名要教的那一条）；手册里没有这条配方返回 -1 */
export const recipeEntryOf = (out: number): number =>
  TUTORIALS.findIndex((t) => t.icon === out && t.text.startsWith('合成：'));
