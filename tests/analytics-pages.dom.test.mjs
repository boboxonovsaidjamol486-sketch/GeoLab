import test from 'node:test';
import assert from 'node:assert/strict';
let JSDOM; try { ({ JSDOM } = await import('jsdom')); } catch { /* jsdom yo'q */ }
const t = JSDOM ? test : test.skip;
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)); };
const mount = async (el) => { const dom = globalThis.__dom; document.body.append(el); await flush(); return el; };
const fresh = () => { const dom = new JSDOM('<!doctype html><body></body>'); globalThis.document = dom.window.document; globalThis.__dom = dom; return dom; };
const clean = (el) => assert.doesNotMatch(el.textContent, /\bfalse\b|undefined|NaN|\bnull\b/, 'ekranda texnik qiymat chiqib qolgan');

const overview = {
  totalTests: 3, attempts: 4, avgScore: 58.33, accuracy: 47.06, totalSeconds: 300,
  recent: [{ attemptId: 'a1', title: 'Z test', sectionSlug: 'grade-9', scorePercent: 100, finishedAt: '2026-11-14T10:00:00Z' }],
  trend: [{ label: '12.11', value: 50 }, { label: '14.11', value: 100 }],
  recommendations: [{ title: 'Takrorlang: Mavzu Ikki', text: '8-sinf \u00b7 aniqlik 60%', href: '#/section/grade-8/mistakes' }],
  bySection: { 'grade-8': { totalTests: 2, attempts: 3, avgScore: 44.44, accuracy: 43.75, topicsDone: 2, topicsTotal: 2 }, 'grade-9': { totalTests: 1, attempts: 1, avgScore: 100, accuracy: 100, topicsDone: 1, topicsTotal: 1 },
    'grade-10': { totalTests: 0, attempts: 0, avgScore: null, accuracy: null, topicsDone: 0, topicsTotal: 0 }, national: { totalTests: 0, attempts: 0, avgScore: null, accuracy: null, topicsDone: 0, topicsTotal: 0 } },
};

t('dashboard: haqiqiy ma\u2019lumot: kartalar, grafik, bo\u2018lim progressi, oxirgi test havolasi, tavsiya', async () => {
  fresh(); const { DashboardPage } = await import('../src/pages/dashboard.js');
  const el = await mount(DashboardPage(null, null, { getOverview: async () => overview }));
  const cards = Object.fromEntries([...el.querySelectorAll('.stat')].map((c) => [c.querySelector('.t-muted').textContent, c.querySelector('.stat-value').textContent]));
  assert.deepEqual(cards, { 'Mavjud testlar': '3', 'Ishlangan testlar': '4', 'O\u2018rtacha natija': '58%', 'Umumiy aniqlik': '47%', 'Test ishlash vaqti': '5 daq' });
  assert.ok(el.querySelector('svg.chart'), 'o\u2018sish grafigi chizilgan');
  assert.equal(el.querySelectorAll('a.card').length, 4);
  assert.equal(el.querySelector('a.card[href="#/section/grade-8"] [role=progressbar]').getAttribute('aria-valuenow'), '100');
  assert.match(el.querySelector('a.card[href="#/section/grade-10"]').textContent, /Boshlanmagan/);
  assert.equal(el.querySelector('a[href="#/attempt/a1/result"]').textContent, 'Z test (10-sinf)'.replace('10-sinf', '9-sinf'));
  assert.equal(el.querySelector('a[href="#/section/grade-8/mistakes"]').textContent, 'Takrorlang: Mavzu Ikki');
  clean(el);
});
t('dashboard: natijasiz foydalanuvchi: "\u2014", bo\u2018sh holatlar, soxta raqam yo\u2018q', async () => {
  fresh(); const { DashboardPage } = await import('../src/pages/dashboard.js'); const { emptyOverview } = await import('../src/services/stats.js');
  const el = await mount(DashboardPage(null, null, { getOverview: async () => emptyOverview() }));
  const vals = [...el.querySelectorAll('.stat-value')].map((v) => v.textContent);
  assert.deepEqual(vals, ['0', '0', '\u2014', '\u2014', '0 daq']);
  assert.match(el.textContent, /Kamida ikkita test ishlang/); assert.match(el.textContent, /Hali test ishlanmagan\./); assert.match(el.textContent, /tavsiyalar shu yerda chiqadi/);
  clean(el);
});
t('dashboard: xato bo\u2018lsa tushunarli xabar va "Qayta urinish"', async () => {
  fresh(); const { DashboardPage } = await import('../src/pages/dashboard.js');
  let calls = 0;
  const el = await mount(DashboardPage(null, null, { getOverview: async () => { if (++calls === 1) throw new TypeError('Failed to fetch'); return overview; } }));
  assert.ok(el.querySelector('.alert-bad'));
  [...el.querySelectorAll('button')].find((b) => b.textContent === 'Qayta urinish').click(); await flush();
  assert.equal(calls, 2); assert.ok(el.querySelector('svg.chart'));
});

// ---------- Statistika tabi ----------
const section = {
  summary: { attempts: 3, avg_score_percent: 44.44, accuracy_percent: 43.75, total_seconds: 270, avg_seconds_per_question: 18.0 },
  topics: [{ topic_id: 't2', title: 'Mavzu Ikki', answered: 5, correct: 3, wrong: 2, accuracy_percent: 60 }, { topic_id: 't1', title: 'Mavzu Bir', answered: 6, correct: 4, wrong: 2, accuracy_percent: 66.67 }, { topic_id: 't9', title: 'Mukammal', answered: 4, correct: 4, wrong: 0, accuracy_percent: 100 }],
  difficulty: [{ difficulty: 'easy', answered: 3, correct: 2, accuracy_percent: 66.67 }, { difficulty: 'hard', answered: 2, correct: 2, accuracy_percent: 100 }],
  trend: [{ title: 'X test', accuracy_percent: 50, delta: null }, { title: 'X test', accuracy_percent: 33.33, delta: -16.67 }, { title: 'X test', accuracy_percent: 50, delta: 16.67 }],
};
const series = [{ period_start: '2026-11-12', attempts: 1, questions_answered: 4, accuracy_percent: 50, seconds: 120 }, { period_start: '2026-11-13', attempts: 0, questions_answered: 0, accuracy_percent: null, seconds: 0 }, { period_start: '2026-11-14', attempts: 1, questions_answered: 4, accuracy_percent: 75, seconds: 90 }];
t('statistika tabi: kartalar, progress davri almashadi, mavzular, qiyinlik, o\u2018zgarish', async () => {
  fresh(); const { statsTab } = await import('../src/pages/stats-tab.js');
  const calls = [];
  const api = { getSectionAnalytics: async () => section, getProgress: async (...a) => { calls.push(a); return series; } };
  const el = await mount(statsTab('grade-8', { api }));
  const cards = Object.fromEntries([...el.querySelectorAll('.stat')].map((c) => [c.querySelector('.t-muted').textContent, c.querySelector('.stat-value').textContent]));
  assert.equal(cards['Ishlangan testlar'], '3'); assert.equal(cards['Aniqlik'], '44%'); assert.equal(cards['Test ishlash vaqti'], '4 daq'); assert.equal(cards['Savol boshiga o\u2018rtacha vaqt'], '18 s');
  assert.deepEqual(calls[0], ['grade-8', 'day', 14]);
  assert.ok(el.querySelector('svg.chart'), 'progress grafigi'); assert.match(el.textContent, /14\.11: 1 ta test/); assert.doesNotMatch(el.textContent, /13\.11: 0 ta/, 'faolsiz davr ro\u2018yxatda yo\u2018q');
  const btn = (txt) => [...el.querySelectorAll('button')].find((b) => b.textContent === txt);
  assert.equal(btn('Kunlik').getAttribute('aria-pressed'), 'true');
  btn('Haftalik').click(); await flush();
  assert.deepEqual(calls.at(-1), ['grade-8', 'week', 12]); assert.equal(btn('Haftalik').getAttribute('aria-pressed'), 'true'); assert.equal(btn('Kunlik').getAttribute('aria-pressed'), 'false');
  btn('Oylik').click(); await flush(); assert.deepEqual(calls.at(-1), ['grade-8', 'month', 12]);
  const worst = [...el.querySelectorAll('section')].find((s) => s.textContent.includes('Eng ko\u2018p xato')).querySelectorAll('li');
  assert.deepEqual([...worst].map((l) => l.textContent), ['Mavzu Ikki2 ta xato', 'Mavzu Bir2 ta xato'], 'xatosiz mavzu bu ro\u2018yxatga kirmaydi');
  const bars = [...el.querySelectorAll('.rowbar [role=progressbar]')];
  assert.equal(bars.length, 5); assert.equal(bars[0].getAttribute('aria-valuenow'), '60');
  assert.match(el.textContent, /Oson/); assert.match(el.textContent, /Qiyin/); assert.doesNotMatch(el.textContent, /O\u2018rtacha\s*\d/);
  const deltas = [...el.querySelectorAll('.delta')];
  assert.deepEqual(deltas.map((d) => d.textContent), ['\u25b2 +16,7', '\u25bc \u221216,7']);
  assert.match(deltas[1].getAttribute('aria-label'), /16,7 punkt past/); assert.match(el.textContent, /birinchi natija/);
  clean(el);
});
t('statistika tabi: urinish yo\u2018q bo\u2018lsa bo\u2018sh holat; progress xatosi butun sahifani buzmaydi', async () => {
  fresh(); const { statsTab } = await import('../src/pages/stats-tab.js');
  const empty = await mount(statsTab('national', { api: { getSectionAnalytics: async () => ({ ...section, summary: { attempts: 0 }, topics: [], difficulty: [], trend: [] }) } }));
  assert.match(empty.textContent, /Statistika hali yo.q/); assert.equal(empty.querySelectorAll('.stat').length, 0);
  const broken = await mount(statsTab('grade-8', { api: { getSectionAnalytics: async () => section, getProgress: async () => { throw new TypeError('Failed to fetch'); } } }));
  assert.equal(broken.querySelectorAll('.stat').length, 5, 'kartalar ko\u2018rinadi'); assert.ok(broken.querySelector('.alert-bad'), 'progress qismida xato ko\u2018rsatiladi');
});

// ---------- Xatolar daftari ----------
const mk = (i, extra = {}) => ({ id: `q${i}`, type: 'single_choice', body: `Xato savol ${i}`, points: 1, topic_title: 'Mavzu', options: [{ id: 'a', side: null, position: 0, body: 'Variant A' }, { id: 'b', side: null, position: 1, body: 'Variant B' }],
  times_wrong: 2, times_correct: 1, response: { option_id: 'b' }, is_correct: false, grading: 'auto_graded', points_awarded: 0, resolved: false, correct_answer: { option_id: 'a' }, explanation: `IZOH-${i}`, ...extra });
t('xatolar daftari: sahifalash, tarix filtri, to\u2018g\u2018ri javob va tushuntirish', async () => {
  fresh(); const { mistakesTab } = await import('../src/pages/mistakes-tab.js');
  const calls = []; const all = Array.from({ length: 12 }, (_, i) => mk(i + 1, i === 11 ? { resolved: true } : {}));
  const api = { listMistakes: async (slug, o) => { calls.push({ slug, ...o }); const src = o.includeResolved ? all : all.slice(0, 5); return { total: src.length, items: src.slice(o.offset, o.offset + o.limit) }; } };
  const el = await mount(mistakesTab('grade-8', { api: api }));
  assert.deepEqual(calls[0], { slug: 'grade-8', includeResolved: false, limit: 10, offset: 0 });
  assert.equal(el.querySelectorAll('.review').length, 5);
  const first = el.querySelector('.review');
  assert.match(first.textContent, /Sizning javobingiz\s*Variant B/); assert.match(first.textContent, /To\u2018g\u2018ri javob\s*Variant A/); assert.match(first.textContent, /IZOH-1/);
  assert.match(el.textContent, /2 marta xato, 1 marta to\u2018g\u2018ri/);
  const more = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Yana ko\u2018rsatish'); assert.equal(more.hidden, true, 'hammasi yuklangan');
  const cb = el.querySelector('input[type=checkbox]'); cb.checked = true; cb.dispatchEvent(new globalThis.__dom.window.Event('change', { bubbles: true })); await flush();
  assert.deepEqual(calls.at(-1), { slug: 'grade-8', includeResolved: true, limit: 10, offset: 0 });
  assert.equal(el.querySelectorAll('.review').length, 10); assert.equal(more.hidden, false);
  more.click(); await flush();
  assert.deepEqual(calls.at(-1), { slug: 'grade-8', includeResolved: true, limit: 10, offset: 10 });
  assert.equal(el.querySelectorAll('.review').length, 12); assert.equal(more.hidden, true);
  assert.match(el.textContent, /oxirgi marta to\u2018g\u2018ri ishlangan/);
  clean(el);
});
t('xatolar daftari: bo\u2018sh holat, xato va qayta urinish; savol matni HTML sifatida talqin qilinmaydi', async () => {
  fresh(); const { mistakesTab } = await import('../src/pages/mistakes-tab.js');
  const empty = await mount(mistakesTab('grade-8', { api: { listMistakes: async () => ({ total: 0, items: [] }) } }));
  assert.match(empty.textContent, /Hal qilinmagan xato yo.q/);
  let n = 0;
  const flaky = await mount(mistakesTab('grade-8', { api: { listMistakes: async () => { if (++n === 1) throw new TypeError('Failed to fetch'); return { total: 1, items: [mk(1, { body: '<img src=x onerror=alert(1)>' })] }; } } }));
  assert.ok(flaky.querySelector('.alert-bad'));
  [...flaky.querySelectorAll('button')].find((b) => b.textContent === 'Qayta urinish').click(); await flush();
  assert.equal(flaky.querySelectorAll('.review').length, 1); assert.equal(flaky.querySelector('img'), null); assert.equal(flaky.querySelector('.alert-bad'), null);
});
