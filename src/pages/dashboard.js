import { h } from '../utils/dom.js';
import { SECTIONS } from '../config/sections.js';
import { getOverview as realGetOverview } from '../services/stats.js';
import { asyncView } from '../utils/async-view.js';
import { StatCard } from '../components/stat-card.js';
import { LineChart } from '../components/line-chart.js';
import { formatInt, formatPercent, formatDuration } from '../utils/format.js';

const sectionTitle = (slug) => SECTIONS.find((s) => s.slug === slug)?.short ?? slug;

function progressCard(s, d) {
  const pct = d.topicsTotal ? Math.round((d.topicsDone / d.topicsTotal) * 100) : 0;
  return h('a', { class: `card tone-${s.tone}`, href: `#/section/${s.slug}` },
    h('h3', { class: 't-title' }, s.title),
    h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100,
      'aria-valuenow': pct, 'aria-label': `${s.short}: ishlangan mavzular ulushi` },
      h('i', { style: `width:${pct}%` })),
    h('p', { class: 't-muted' }, `Mavzular qamrovi: ${d.topicsDone} / ${d.topicsTotal}`),
    h('p', { class: 't-muted' }, d.attempts === 0
      ? 'Boshlanmagan'
      : `${d.attempts} ta test \u00b7 aniqlik ${formatPercent(d.accuracy)}`));
}

function render(o) {
  return [
    h('div', { class: 'grid' },
      StatCard('Mavjud testlar', formatInt(o.totalTests)),
      StatCard('Ishlangan testlar', formatInt(o.attempts)),
      StatCard('O\u2018rtacha natija', formatPercent(o.avgScore)),
      StatCard('Umumiy aniqlik', formatPercent(o.accuracy)),
      StatCard('Test ishlash vaqti', formatDuration(o.totalSeconds))),
    h('section', { class: 'card' }, h('h2', { class: 't-title' }, 'O\u2018sish grafigi'), LineChart(o.trend)),
    h('section', { class: 'stack' }, h('h2', { class: 't-title' }, 'Bo\u2018limlar bo\u2018yicha progress'),
      h('div', { class: 'grid' }, ...SECTIONS.map((s) => progressCard(s, o.bySection[s.slug])))),
    h('section', { class: 'card' }, h('h2', { class: 't-title' }, 'Oxirgi testlar'),
      o.recent.length === 0
        ? h('p', { class: 't-muted' }, 'Hali test ishlanmagan.')
        : h('ul', { class: 'list' }, ...o.recent.map((r) =>
            h('li', {}, h('a', { href: `#/attempt/${r.attemptId}/result` }, `${r.title} (${sectionTitle(r.sectionSlug)})`), h('strong', {}, formatPercent(r.scorePercent)))))),
    h('section', { class: 'card' }, h('h2', { class: 't-title' }, 'Davom ettirish tavsiyalari'),
      o.recommendations.length === 0
        ? h('p', { class: 't-muted' }, 'Test ishlaganingizdan keyin zaif mavzular bo\u2018yicha tavsiyalar shu yerda chiqadi.')
        : h('ul', { class: 'list' }, ...o.recommendations.map((r) =>
            h('li', {}, h('a', { href: r.href }, r.title), h('span', { class: 't-muted' }, r.text))))),
  ];
}

export function DashboardPage(_path, _params, deps = { getOverview: realGetOverview }) {
  return h('div', { class: 'page' },
    h('h1', { class: 't-display' }, 'Bosh sahifa'),
    h('p', { class: 't-lead' }, 'Barcha bo\u2018limlar bo\u2018yicha umumiy natijalaringiz.'),
    asyncView(deps.getOverview, render));
}
