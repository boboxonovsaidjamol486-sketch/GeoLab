// Grafik nuqtalarini SVG koordinatalariga aylantiradi (sof funksiya => test qilinadi).
// values: 0..100 oralig'idagi sonlar. Qaytadi: [{x, y}]
export function scalePoints(values, width, height, pad = 24) {
  const n = values.length;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  return values.map((v, i) => ({
    x: pad + (n === 1 ? innerW / 2 : (innerW * i) / (n - 1)),
    y: pad + innerH * (1 - Math.min(100, Math.max(0, v)) / 100),
  }));
}
export const toPath = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
