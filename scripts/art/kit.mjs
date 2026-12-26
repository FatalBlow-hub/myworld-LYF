// 独立对战模式与旧存档中的柳条，同样按 40 像素透明底绘制。
export function kit({
  draw,
  copyArt,
  box,
  p,
  rect,
  line,
  gleam,
  oval,
  gold,
  wood,
  leaf,
  violet,
  rock,
  dark,
  aqua,
  red,
  blue,
  white,
}) {
  draw('willow_branch', () => {
    line(wood[1], 4, 6, 34, 14, 18, 25, 10, 35, 6);
    line(wood[4], 2, 6, 33, 14, 17, 25, 9, 35, 5);
    for (const [x, y] of [
      [11, 17],
      [19, 12],
      [28, 7],
      [33, 5],
    ]) {
      p(leaf[1], x, y, x + 6, y + 5, x + 3, y + 19, x, y + 9);
      p(leaf[3], x, y, x + 5, y + 4, x + 3, y + 15, x + 1, y + 8);
      line(leaf[4], 2, x, y + 1, x + 2, y + 8);
    }
    p(leaf[3], 12, 18, 4, 16, 4, 9, 8, 10);
    line(leaf[4], 1, 5, 10, 10, 15);
  });
  draw('cs_ammo', () => {
    for (const [x, y] of [
      [5, 14],
      [15, 9],
      [25, 12],
    ]) {
      p(wood[2], x + 1, y, x + 4, y - 7, x + 7, y, x + 7, y + 5, x + 1, y + 5);
      rect(wood[5], x + 3, y - 3, 2, 6);
      box(gold, x, y + 2, 9, 19);
      rect(gold[1], x, y + 16, 9, 2);
      rect(gold[5], x + 2, y + 4, 2, 10);
    }
    gleam(18, 14, 2);
  });
  draw('cs_flash', () => {
    box(dark, 10, 12, 17, 23);
    box(aqua, 11, 15, 15, 16);
    for (const y of [17, 22, 27]) rect(blue[0], 14, y, 10, 2);
    box(rock, 13, 7, 11, 6);
    line(rock[2], 3, 14, 7, 28, 7, 31, 19);
    gleam(28, 11, 5);
    gleam(6, 21, 2);
  });
  draw('cs_grenade', () => {
    oval(rock[2], 13, 9, 6);
    oval(dark[1], 13, 9, 3);
    box(dark, 14, 7, 12, 9);
    line(rock[4], 4, 16, 7, 29, 7, 34, 22);
    oval(leaf[0], 18, 24, 12);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x = 15 + i * (7 - Math.abs(j));
        box(i + j > 0 ? dark : leaf, x, 21 + j * 7, 6, 6, 1);
      }
    rect(gold[3], 11, 13, 15, 3);
  });
  draw('cs_pistol', () => {
    line(dark[1], 9, 14, 17, 10, 31);
    line(wood[3], 5, 13, 18, 10, 30);
    box(rock, 5, 8, 29, 10);
    rect(dark[0], 8, 16, 24, 3);
    box(dark, 30, 10, 6, 8, 1);
    line(rock[1], 2, 14, 24, 20, 24, 23, 18);
    rect(gold[3], 18, 19, 2, 3);
    for (let x = 9; x < 16; x += 3) rect(rock[1], x, 12, 2, 4);
    gleam(27, 9, 2);
  });
  for (const ak of [true, false])
    draw(ak ? 'cs_ak47' : 'cs_rifle', () => {
      const trim = ak ? wood : blue;
      line(dark[1], 5, 18, 18, 21, 23, ak ? 27 : 23, ak ? 26 : 30);
      line(rock[2], 2, 18, 18, 21, 23, ak ? 27 : 23, ak ? 26 : 30);
      box(trim, 2, 18, 10, 10);
      line(dark[2], 4, 9, 22, 10, 32);
      line(rock[1], 4, 16, 16, 36, 6);
      line(dark[2], 10, 11, 21, 21, 16);
      line(rock[3], 3, 10, 18, 21, 13);
      line(trim[2], 6, 21, 15, 29, 11);
      line(trim[4], 2, 21, 13, 29, 9);
      if (!ak) line(dark[2], 5, 12, 12, 20, 8);
      rect(ak ? red[3] : aqua[4], 14, 18, 4, 2);
      gleam(31, 7, 2, white);
    });
  copyArt('cs_toxic', 'venom', violet, leaf, gold, dark);
}
