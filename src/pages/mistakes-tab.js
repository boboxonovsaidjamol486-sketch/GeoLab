// Xatolar daftari: noto'g'ri javob berilgan savollar. To'g'ri javob va tushuntirish bilan.
import { h } from '../utils/dom.js';
import { statsApi } from '../services/stats.js';
import { mapGeoError } from '../utils/geo-errors.js';
import { reviewCard } from './result.js';

const PAGE = 10;

export function mistakesTab(slug, { api = statsApi } = {}) {
  let includeResolved = false, items = [], total = 0, loading = false;
  const list = h('div', { class: 'stack' });
  const status = h('div', { 'aria-live': 'polite' });
  const moreBtn = h('button', { class: 'btn btn-ghost', type: 'button', hidden: true, onclick: () => load(false) }, 'Yana ko\u2018rsatish');
  const toggle = h('input', { type: 'checkbox', id: `resolved-${slug}` });
  toggle.addEventListener('change', () => { includeResolved = toggle.checked; load(true); });

  const card = (q, i) => h('div', { class: 'stack' }, reviewCard(q, i),
    h('p', { class: 't-muted' }, `${q.topic_title ? q.topic_title + ' \u00b7 ' : ''}${q.times_wrong} marta xato, ${q.times_correct} marta to\u2018g\u2018ri` + (q.resolved ? ' \u00b7 oxirgi marta to\u2018g\u2018ri ishlangan' : '')));

  async function load(reset) {
    if (loading) return;
    loading = true; status.replaceChildren(h('div', { class: 'skeleton', role: 'status', 'aria-label': 'Yuklanmoqda' }));
    try {
      const r = await api.listMistakes(slug, { includeResolved, limit: PAGE, offset: reset ? 0 : items.length });
      items = reset ? r.items : [...items, ...r.items]; total = r.total;
      status.replaceChildren();
      list.replaceChildren(...(items.length ? items.map(card) : [h('div', { class: 'empty' },
        h('p', { class: 't-title' }, includeResolved ? 'Xatolar yo\u2018q' : 'Hal qilinmagan xato yo\u2018q'),
        h('p', { class: 't-muted' }, 'Noto\u2018g\u2018ri javob bergan savollaringiz test topshirilgach shu yerda to\u2018planadi.'))]));
      moreBtn.hidden = items.length >= total;
    } catch (err) {
      console.error(err);
      status.replaceChildren(h('div', { class: 'alert alert-bad', role: 'alert' }, mapGeoError(err)),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => load(reset) }, 'Qayta urinish'));
    } finally { loading = false; }
  }

  const root = h('div', { class: 'stack' },
    h('label', { class: 'q-opt', for: toggle.id }, toggle, h('span', {}, 'Keyinroq to\u2018g\u2018ri ishlangan savollarni ham ko\u2018rsatish (xatolar tarixi)')),
    list, status, moreBtn);
  load(true);
  return root;
}
