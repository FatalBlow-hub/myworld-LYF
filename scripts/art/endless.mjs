import palette from '../../src/render/art/endlessColors.json' with { type: 'json' };

// 保留原图的切面明暗。色带只画在金属层，描边、护手和宝石沿用各自的颜色。
const bands = palette.map(hex => {
  const rgb = hex.slice(1).match(/../g).map(channel => parseInt(channel, 16));
  return [0.42, 0.64, 0.88, 1, 1.18, 1.52].map(light =>
    rgb.map(c => {
      const v = light <= 1 ? c * light : c + (255 - c) * (light - 1);
      return Math.round(v).toString(16).padStart(2, '0');
    }).join(''),
  );
});

export function rainbowMetal(image, position, shades) {
  const tones = new Map();
  for (const scale of shades) scale.forEach((color, i) => {
    if (color) tones.set(color, i);
  });
  image.a.forEach((color, i) => {
    const tone = tones.get(color);
    if (tone === undefined) return;
    const t = position(i % image.w, Math.floor(i / image.w));
    const band = Math.max(0, Math.min(bands.length - 1, Math.floor(t * bands.length)));
    image.a[i] = bands[band][tone];
  });
}
