/** 仙人掌球。卡面和战场共用棱瓣与花朵，旋转只作用在球上，阴影留在地面。 */
import { type C, ink, oval, shape, line, wash, tau } from './ink';

export const RADIUS = 16;

export function cactusBall(c: C) {
  c.save();
  c.translate(0, -RADIUS);
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    shape(c, 'M-2 -13 L0 -20 L2 -13Z', '#ffe197', '#4c402a', 1.2);
  }
  oval(c, 0, 0, 15, 15, wash(c, -15, 30, '#c1f578', '#44bc75', '#126454'), ink, 1.7);
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    shape(c, 'M0 -14 C15 -13 15 13 0 14 Q14 1 0 -14', '#145f4ba8');
    shape(c, 'M1 -14 Q9 0 1 14', '', '#106447', 1.4);
    shape(c, 'M2 -13 Q10 -2 5 7', '', '#94ea65', 1.3);
    for (const [x, y] of [
      [8, -8],
      [10, 1],
      [7, 9],
    ]) {
      oval(c, x, y, 1.7, 1.5, '#36783a');
      line(c, x, y, x + 2.2, y - 1.8, '#fff2a5', 1.3);
    }
    c.restore();
  }
  for (const y of [-7, 1, 9]) {
    oval(c, 0, y, 1.9, 1.7, '#3a763c');
    line(c, 0, y, -1.4, y - 2.2, '#fff8c7', 1.3);
    line(c, 0, y, 1.8, y - 1.6, '#ffe66f', 1.3);
  }
  // 偏心的小花让滚动方向在小尺寸下也容易看清。
  c.translate(-5.5, -12.5);
  for (let i = 0; i < 5; i++) {
    c.rotate(tau / 5);
    oval(c, 0, -3, 2.25, 3.1, i % 2 ? '#fd5996' : '#ff8bae', '#803752', 1);
  }
  oval(c, 0, 0, 2.5, 2.5, '#ffdd55', '#8f432a', 1);
  oval(c, -0.5, -0.9, 1.2, 0.65, '#fff8ba');
  c.restore();
}
