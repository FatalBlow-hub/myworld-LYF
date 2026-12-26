/** 游戏内情况，来自账号存档 JSON + 服务端权威状态（0003） */
export interface GameStat {
  name: string;
  banned: boolean;
  hasSave: boolean;
  updatedAt: number | null;
  mode: 'survival' | 'creative' | null;
  everCreative: boolean;
  character: string | null;
  islandType: string | null;
  coins: number;
  creativeBlocked: boolean;
  hp: number | null;
  itemCount: number;
  tanks: number;
  learned: number;
}

/** 展示用的中文映射（不引游戏 config，控制台保持独立入口） */
export const CN: Record<string, string> = {
  survival: '生存',
  creative: '创造',
  steve: '史蒂夫',
  alex: '艾力克斯',
  prismarine: '海晶史蒂夫',
  ender: '末影史蒂夫',
  bloodmoon: '血月史蒂夫',
  white: '白衣使者',
  tech: '科技史蒂夫',
  crystal: '蓝色水晶盔甲史蒂夫',
  dog: '嘉宾犬人',
  rainbow: '彩色史蒂夫',
  ghost: '万圣节鬼版',
  pumpkin: '万圣节南瓜头',
  starfox: '星邮小狐',
  apple: '苹果岛',
  peach: '桃子岛',
  orange: '橘子岛',
};
