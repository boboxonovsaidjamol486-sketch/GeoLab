import { h } from '../utils/dom.js';
import { scalePoints, toPath } from '../utils/chart-math.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// points: [{label, value 0..100}]. 2 tadan kam nuqtada grafik chizilmaydi (bo'sh holat).
export function LineChart(points, { title = 'Natijalar dinamikasi', emptyText } = {}) {
  if (points.length < 2) {
    return h('div', { class: 'empty' },
      h('p', { class: 't-title' }, 'Grafik uchun ma\u2018lumot yetarli emas'),
      h('p', { class: 't-muted' }, emptyText ?? 'Kamida ikkita test ishlang, o\u2018sish chizig\u2018i shu yerda paydo bo\u2018ladi.'));
  }
  const W = 640, H = 220;
  const pts = scalePoints(points.map((p) => p.value), W, H);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img',
    'aria-label': `${title}: ${points.map((p) => `${p.label} ${Math.round(p.value)}%`).join(', ')}` });
  [0, 50, 100].forEach((v) => {
    const y = 24 + (H - 48) * (1 - v / 100);
    svg.append(s('line', { x1: 24, x2: W - 24, y1: y, y2: y, class: 'chart-grid' }));
    const t = s('text', { x: 4, y: y + 4, class: 'chart-tick' }); t.textContent = v; svg.append(t);
  });
  svg.append(s('path', { d: toPath(pts), class: 'chart-line', fill: 'none' }));
  pts.forEach((p) => svg.append(s('circle', { cx: p.x, cy: p.y, r: 4, class: 'chart-dot' })));
  return svg;
}
