// Bo'lim statistikasi: davrlar bo'yicha progress, mavzular, qiyinlik, testlar orasidagi o'zgarish, tezlik.
// Hamma hisob serverda; bu yerda faqat ko'rsatish.
import { h } from '../utils/dom.js';
import { asyncView } from '../utils/async-view.js';
import { statsApi } from '../services/stats.js';
import { StatCard } from '../components/stat-card.js';
import { LineChart } from '../components/line-chart.js';
import { formatInt, formatPercent, formatDuration } from '../utils/format.js';

const PERIODS = [{ id: 'day', label: 'Kunlik', limit: 14 }, { id: 'week', label: 'Haftalik', limit: 12 }, { id: 'month', label: 'Oylik', limit: 12 }];
const DIFF = { easy: 'Oson', medium: 'O\u2018rtacha', hard: 'Qiyin' };
const pct = (v) => (v == null ? null : Number(v));
const fmt1 = (n) => String(Math.round(Math.abs(n) * 10) / 10).replace('.', ',');

// period_start "YYYY-MM-DD" matn sifatida qayta ishlanadi (vaqt zonasi bilan adashmaslik uchun Date ishlatilmaydi)
export const periodLabel = (s, period) => (period === 'month' ? `${s.slice(5, 7)}.${s.slice(0, 4)}` : `${s.slice(8, 10)}.${s.slice(5, 7)}`);

function barRow(label, value, detail) {
  const v = value == null ? 0 : Math.round(value);
  return h('li', { class: 'rowbar' },
    h('span', {}, label),
    h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': v, 'aria-label': `${label}: aniqlik` }, h('i', { style: `width:${v}%` })),
    h('span', { class: 't-muted' }, detail));
}

function progressSection(slug, api) {
  let period = 'day';
  const buttons = PERIODS.map((p) => h('button', { type: 'button', class: 'btn btn-ghost', 'aria-pressed': String(p.id === period), onclick: () => { period = p.id; sync(); } }, p.label));
  const body = h('div', { class: 'stack' });
  function sync() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(PERIODS[i].id === period)));
    const cfg = PERIODS.find((p) => p.id === period);
    body.replaceChildren(asyncView(() => api.getProgress(slug, period, cfg.limit), (series) => {
      const active = series.filter((s) => s.attempts > 0);
      const pts = series.filter((s) => s.accuracy_percent != null).map((s) => ({ label: periodLabel(s.period_start, period), value: pct(s.accuracy_percent) }));
      return [
        LineChart(pts, { title: `${cfg.label} progress`, emptyText: 'Grafik uchun kamida ikki davrda natija kerak.' }),
        active.length === 0 ? h('p', { class: 't-muted' }, 'Tanlangan davrda test ishlanmagan.')
          : h('ul', { class: 'list' }, ...active.map((s) => h('li', {},
              h('span', {}, `${periodLabel(s.period_start, period)}: ${s.attempts} ta test, ${formatInt(s.questions_answered)} ta javob, ${formatDuration(s.seconds)}`),
              h('strong', {}, formatPercent(pct(s.accuracy_percent)))))),
      ];
    }));
  }
  sync();
  return h('section', { class: 'card stack' },
    h('div', { class: 'attempt-head' }, h('h2', { class: 't-title' }, 'Progress'), h('div', { class: 'row', role: 'group', 'aria-label': 'Davr' }, ...buttons)), body);
}

function render(slug, api, d) {
  const s = d.summary;
  if (!s.attempts) return h('div', { class: 'empty' }, h('p', { class: 't-title' }, 'Statistika hali yo\u2018q'), h('p', { class: 't-muted' }, 'Bu bo\u2018limda birinchi testni topshirganingizdan keyin statistika shu yerda paydo bo\u2018ladi.'));
  const worst = d.topics.filter((t) => t.wrong > 0).slice(0, 3);
  return [
    h('div', { class: 'grid' },
      StatCard('Ishlangan testlar', formatInt(s.attempts)),
      StatCard('Aniqlik', formatPercent(pct(s.accuracy_percent))),
      StatCard('O\u2018rtacha natija', formatPercent(pct(s.avg_score_percent))),
      StatCard('Test ishlash vaqti', formatDuration(s.total_seconds)),
      StatCard('Savol boshiga o\u2018rtacha vaqt', s.avg_seconds_per_question == null ? '\u2014' : `${String(Number(s.avg_seconds_per_question)).replace('.', ',')} s`)),
    progressSection(slug, api),
    h('section', { class: 'card stack' }, h('h2', { class: 't-title' }, 'Eng ko\u2018p xato qilinayotgan mavzular'),
      worst.length === 0 ? h('p', { class: 't-muted' }, 'Xato qilingan mavzu yo\u2018q.')
        : h('ul', { class: 'list' }, ...worst.map((t) => h('li', {}, h('span', {}, t.title), h('strong', {}, `${t.wrong} ta xato`))))),
    h('section', { class: 'card stack' }, h('h2', { class: 't-title' }, 'Mavzular bo\u2018yicha aniqlik'),
      d.topics.length === 0 ? h('p', { class: 't-muted' }, 'Mavzular bo\u2018yicha ma\u2019lumot yo\u2018q.')
        : h('ul', { class: 'list' }, ...d.topics.map((t) => barRow(t.title, pct(t.accuracy_percent), `${formatPercent(pct(t.accuracy_percent))} \u00b7 ${t.correct}/${t.answered}`)))),
    h('section', { class: 'card stack' }, h('h2', { class: 't-title' }, 'Qiyinlik darajasi bo\u2018yicha'),
      d.difficulty.length === 0 ? h('p', { class: 't-muted' }, 'Ma\u2019lumot yo\u2018q.')
        : h('ul', { class: 'list' }, ...d.difficulty.map((x) => barRow(DIFF[x.difficulty] ?? x.difficulty, pct(x.accuracy_percent), `${formatPercent(pct(x.accuracy_percent))} \u00b7 ${x.correct}/${x.answered}`)))),
    h('section', { class: 'card stack' }, h('h2', { class: 't-title' }, 'Testlar orasidagi o\u2018zgarish'),
      h('ul', { class: 'list' }, ...d.trend.slice().reverse().map((x) => {
        const delta = x.delta == null ? null : Number(x.delta);
        const cls = delta == null ? '' : delta >= 0 ? 'up' : 'down';
        return h('li', {},
          h('span', {}, `${x.title} \u00b7 ${formatPercent(pct(x.accuracy_percent))}`),
          delta == null ? h('span', { class: 't-muted' }, 'birinchi natija')
            : h('strong', { class: `delta ${cls}`, 'aria-label': `oldingi testdan ${fmt1(delta)} punkt ${delta >= 0 ? 'yuqori' : 'past'}` }, `${delta >= 0 ? '\u25b2 +' : '\u25bc \u2212'}${fmt1(delta)}`));
      }))),
  ];
}

export function statsTab(slug, { api = statsApi } = {}) {
  return asyncView(() => api.getSectionAnalytics(slug), (d) => render(slug, api, d));
}
