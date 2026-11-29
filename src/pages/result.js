// Natija va xatolar tahlili (#/attempt/<id>/result). To'g'ri javob va tushuntirish faqat topshirilgandan keyin serverdan keladi.
import { h } from '../utils/dom.js';
import { asyncView } from '../utils/async-view.js';
import { StatCard } from '../components/stat-card.js';
import { attemptsApi } from '../services/attempts.js';
import { isUuid } from '../modules/route-match.js';
import { formatInt, formatPercent } from '../utils/format.js';
import { formatSpent } from '../modules/test-engine/timer.js';
import { describeResponse, describeKey, verdictOf, VERDICT_LABEL } from '../modules/test-engine/review.js';
import { NotFoundPage } from './section.js';

const lines = (arr) => h('ul', { class: 'answer-lines' }, ...arr.map((t) => h('li', {}, t)));

export function reviewCard(q, i) {
  const verdict = verdictOf(q);
  const mine = describeResponse(q, q.response);
  const key = describeKey(q, q.correct_answer);
  return h('article', { class: `card review ${verdict}` },
    h('div', { class: 'review-head' },
      h('span', { class: 't-muted' }, `Savol ${i + 1}`),
      h('span', { class: `badge ${verdict}` }, VERDICT_LABEL[verdict]),
      h('span', { class: 't-muted' }, `${q.points_awarded == null ? '\u2014' : Number(q.points_awarded)} / ${Number(q.points)} ball`)),
    h('p', { class: 'q-body' }, q.body),
    q.media_url && h('img', { class: 'q-media', src: q.media_url, alt: q.media_alt ?? '' }),
    h('div', {}, h('p', { class: 't-muted' }, 'Sizning javobingiz'), mine ? lines(mine) : h('p', {}, 'Javob berilmagan')),
    verdict !== 'correct' && key && h('div', {}, h('p', { class: 't-muted' }, verdict === 'pending' ? 'Namunaviy javob / mezon' : 'To\u2018g\u2018ri javob'), lines(key)),
    q.explanation && h('div', { class: 'explain' }, h('p', { class: 't-muted' }, 'Tushuntirish'), h('p', {}, q.explanation)));
}

function render(data) {
  const r = data.result;
  return [
    h('h1', { class: 't-display' }, 'Natija'),
    h('p', { class: 't-lead' }, data.test.title + (r.status === 'expired' ? ' \u00b7 vaqt tugagan' : '')),
    h('section', { class: 'card score' },
      h('p', { class: 'stat-value big' }, `${Number(r.score)} / ${Number(r.max_score)}`),
      h('p', { class: 't-muted' }, 'olingan ball / maksimal ball')),
    h('div', { class: 'grid' },
      StatCard('Aniqlik', formatPercent(r.accuracy_percent == null ? null : Number(r.accuracy_percent)), r.accuracy_percent == null ? 'Hali baholanmagan' : ''),
      StatCard('To\u2018g\u2018ri javoblar', formatInt(r.correct_count)),
      StatCard('Noto\u2018g\u2018ri javoblar', formatInt(r.wrong_count)),
      StatCard('Javobsiz savollar', formatInt(r.unanswered_count)),
      StatCard('Sarflangan vaqt', formatSpent(r.time_spent_seconds))),
    r.pending_review_count > 0 && h('div', { class: 'alert alert-ok', role: 'status' },
      `${r.pending_review_count} ta batafsil javob tekshiruvni kutmoqda. Ball hozircha faqat avtomatik baholangan savollar bo\u2018yicha hisoblangan.`),
    h('h2', { class: 't-title' }, 'Savollar tahlili'),
    h('div', { class: 'stack' }, ...data.questions.map(reviewCard)),
    h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/dashboard' }, 'Bosh sahifa')),
  ];
}

export function ResultPage(path, params, deps = { api: attemptsApi }) {
  if (!isUuid(params?.id)) return NotFoundPage();
  return h('div', { class: 'page' }, asyncView(() => deps.api.getReview(params.id), render));
}
