import { h } from '../utils/dom.js';
import { asyncView } from '../utils/async-view.js';
import { attemptsApi } from '../services/attempts.js';
import { mapGeoError } from '../utils/geo-errors.js';
import { formatInt } from '../utils/format.js';

const KIND = { practice: 'Mashq', mixed: 'Aralash test', timed_exam: 'Vaqtli imtihon', daily_challenge: 'Kunlik savol' };
const DIFF = { easy: 'Oson', medium: 'O\u2018rtacha', hard: 'Qiyin' };

export const formatLimit = (s) => {
  if (s == null) return 'Cheklanmagan';
  return s % 60 === 0 ? `${s / 60} daqiqa` : `${Math.floor(s / 60)} daq ${s % 60} s`;
};
const fact = (k, v) => h('div', {}, h('dt', { class: 't-muted' }, k), h('dd', {}, v));

// Test boshlashdan oldin foydalanuvchi nomi, mavzusi, savollar soni, vaqt limiti, umumiy ball va qiyinlikni ko'radi.
function TestCard(t, active, { api, navigate }) {
  const msg = h('p', { class: 'field-error', role: 'alert' });
  const btn = h('button', { class: 'btn', type: 'button' }, active ? 'Davom ettirish' : 'Boshlash');
  btn.addEventListener('click', async () => {
    btn.disabled = true; msg.textContent = '';
    try { const r = await api.startAttempt(t.id); navigate(`#/attempt/${r.attempt_id}`); }
    catch (err) { console.error(err); msg.textContent = mapGeoError(err); btn.disabled = false; }
  });
  return h('article', { class: 'card' },
    h('p', { class: 't-muted' }, KIND[t.kind] ?? t.kind),
    h('h3', { class: 't-title' }, t.title),
    t.description && h('p', { class: 't-muted' }, t.description),
    h('dl', { class: 'facts' },
      fact('Mavzu', t.topics?.title ?? 'Aralash'),
      fact('Savollar soni', formatInt(t.question_count)),
      fact('Vaqt limiti', formatLimit(t.time_limit_seconds)),
      fact('Umumiy ball', formatInt(Number(t.total_points))),
      fact('Qiyinlik', DIFF[t.difficulty] ?? 'Aralash')),
    active && h('p', { class: 't-muted' }, 'Davom etayotgan urinishingiz bor.'),
    btn, msg);
}

export function testsTab(slug, { api = attemptsApi, navigate = (hash) => { location.hash = hash; } } = {}) {
  return asyncView(
    async () => { const [tests, active] = await Promise.all([api.listTests(slug), api.listActiveAttempts()]); return { tests, active }; },
    ({ tests, active }) => {
      if (!tests.length) return h('div', { class: 'empty' }, h('p', { class: 't-title' }, 'Testlar hali yo\u2018q'), h('p', { class: 't-muted' }, 'Bu bo\u2018limda tayyor testlar qo\u2018shilgach, shu yerda ko\u2018rinadi.'));
      const byTest = new Map(active.map((a) => [a.test_id, a]));
      return h('div', { class: 'grid' }, ...tests.map((t) => TestCard(t, byTest.get(t.id), { api, navigate })));
    });
}
