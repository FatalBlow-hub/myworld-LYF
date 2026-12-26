/** 保留逻辑图块的 16 格布局，在上传显卡前绘制 32 格细节。 */
export const DETAIL = 32;
const ground = ['grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'cobble', 'snow'];
export const variants = ground.flatMap((name) => Array.from({ length: 5 }, (_, i) => name + '~' + (i + 1)));
export function variant(name: string, x: number, y: number, z: number) {
  if (!ground.includes(name)) return name;
  let hash = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(y, 181117);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  const k = ((hash ^ (hash >>> 16)) >>> 0) % 6;
  return k ? name + '~' + k : name;
}
export function detailAtlas(base: HTMLCanvasElement, names: readonly string[], cols: number) {
  const atlas = document.createElement('canvas');
  atlas.width = base.width * 2;
  atlas.height = base.height * 2;
  const g = atlas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(base, 0, 0, atlas.width, atlas.height);
  names.forEach((key, i) => {
    const [name, s] = key.split('~'),
      n = Number(s || 0);
    const x = (i % cols) * DETAIL,
      y = Math.floor(i / cols) * DETAIL;
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, DETAIL, DETAIL);
    g.clip();
    let seed = (i + 3493) * 121;
    const rnd = (m: number) => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) % m;
    function dot(x: number, y: number, c: string, w = 1, h = 1) {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    }
    if (ground.includes(name)) {
      const grass = name.startsWith('grass'),
        side = name === 'grass_side';
      const palettes: Record<string, string[]> = {
        grass_top: ['#7fba40', '#7ab53c', '#79b442', '#83bc45', '#78b744', '#78b338'],
        stone: ['#9194a2', '#8a909f', '#9698a2', '#8f95a0', '#8e94a1', '#888f9b'],
        sand: ['#f3d694', '#f5d898', '#f7dc99', '#f2d696', '#f2d495', '#f4d595'],
        dirt: ['#a56841', '#ae7048', '#ac6743', '#a76943', '#a16b46', '#ad6840'],
        snow: ['#e0f5ff', '#e4f6fe', '#e6fbff', '#e7f8ff', '#e9faff', '#dff4ff'],
      };
      if (name !== 'cobble') dot(0, 0, palettes[side ? 'dirt' : name][n], 32, 32);
      if (side)
        for (let j = 0; j < 8; j++) {
          const depth = 7 + rnd(6);
          dot(j * 4, 0, '#633d34', 4, depth + 2);
          dot(j * 4, 0, '#498338', 4, depth);
          dot(j * 4, 0, palettes.grass_top[n], 4, depth - 3);
          dot(j * 4, 0, '#b3d75b', 4, 1);
        }
      for (let k = 0; k < 69; k++) {
        const u = rnd(37) - 3,
          v = rnd(35) - 2;
        const col = k % 3 ? '#2d224718' : '#fff4ab29';
        dot(u, v, col, 1 + rnd(5), 1 + rnd(2));
      }
      if (grass) {
        for (let j = 0; j < (side ? 4 : 13); j++) {
          const u = rnd(28),
            v = rnd(side ? 5 : 29) + 2;
          dot(u, v, '#4d903c', 3);
          dot(u + 1, v - 1, '#579637', 1, 2);
          dot(u + 2, v - 2, '#b6dc53', 2);
          dot(u + 2, v - 1, '#9ad34d');
          if (n === 3 && j < 3) dot(u, v - 1, '#fff384', 2);
        }
      }
      if (name === 'stone' || name === 'cobble') {
        let u = 5 + rnd(18),
          v = 3 + rnd(11);
        for (let j = 0; j < 5; j++) {
          const w = 1 + rnd(4),
            d = rnd(7) - 3;
          dot(u, v, '#4a466ba8', w, 2);
          dot(u, v + 2, '#cbcddd9e', w);
          u += d;
          v += 2;
        }
        if (n === 2 || n === 5)
          for (let j = 0; j < 9; j++) {
            const a = 5 + rnd(9),
              b = 18 + rnd(8);
            dot(a, b, '#556d4e', 2, 3);
            dot(a, b, '#8b9f63', 3, 1);
          }
      }
      if (side || name === 'dirt' || name === 'sand')
        for (let j = 0; j < 12; j++) {
          const a = rnd(30),
            v = side ? 15 + rnd(16) : rnd(31);
          dot(a, v, '#55333444', 3, 2);
          dot(a, v - 1, '#fff4c666', 2);
        }
    } else if (name.startsWith('planks') || name === 'wood_side' || name === 'brick') {
      for (let j = 0; j < 24; j++) {
        const c = j % 2 ? '#ffe09644' : '#44203a40',
          v = 1 + rnd(7);
        dot(rnd(31), rnd(31), c, name === 'wood_side' ? 1 : v, name === 'wood_side' ? v : 1);
      }
    } else if (name.startsWith('leaves')) {
      g.globalCompositeOperation = 'source-atop';
      for (let j = 0; j < 44; j++) {
        const u = rnd(31),
          v = rnd(31);
        dot(u, v, '#34275040', 2, 2);
        dot(u + 1, v - 1, '#fff7955b', 2);
      }
    }
    g.restore();
  });
  return atlas;
}
