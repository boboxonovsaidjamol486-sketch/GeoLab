// Savollarni import qilish sahifasi (Phase 8): fayl tanlash -> tahlil -> preview/tahrirlash -> tasdiq -> hisobot.
// Bu sahifa faqat qulaylik beradi; haqiqiy tekshiruv va yozish Edge Function + bazada (brauzerga ishonilmaydi).
import { h } from '../utils/dom.js';
import { asyncView } from '../utils/async-view.js';
import { SECTIONS } from '../config/sections.js';
import { parseJsonText, analyzeDocument, STATUS, countItems } from '../modules/import/pipeline.js';
import { importsApi, mapImportError } from '../services/imports.js';

const LABEL = {
  [STATUS.VALID]: ['Yaroqli', 'correct'], [STATUS.INVALID]: ['Xato', 'wrong'], [STATUS.MISSING_ANSWER]: ['Javob yo‘q', 'wrong'],
  [STATUS.DUP_FILE]: ['Takroriy (fayl)', 'pending'], [STATUS.DUP_DB]: ['Takroriy (baza)', 'pending'], [STATUS.NEEDS_REVIEW]: ['Ko‘rib chiqing', 'pending'],
};
const FILTERS = [['all', 'Hammasi'], [STATUS.VALID, 'Yaroqli'], [STATUS.NEEDS_REVIEW, 'Ko‘rib chiqish'], [STATUS.MISSING_ANSWER, 'Javobsiz'], [STATUS.INVALID, 'Xato'], ['dup', 'Takroriy']];
const CHOICE = ['single_choice', 'image', 'multiple_choice'];
const short = (s, n = 110) => (s.length > n ? s.slice(0, n) + '…' : s);
const MAX_FILE = { json: 5 * 1024 * 1024, docx: 10 * 1024 * 1024, pdf: 10 * 1024 * 1024 };

export function ImportPage(_path, _params, api = importsApi) {
  return h('div', { class: 'page' },
    h('nav', { class: 'crumbs', 'aria-label': 'Joylashuv' }, h('a', { href: '#/dashboard' }, 'Bosh sahifa'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', {}, 'Import')),
    h('h1', { class: 't-display' }, 'Savollarni import qilish'),
    asyncView(() => api.whoami(), (importer) => importer ? ImportFlow(api) : h('div', { class: 'empty' },
      h('p', { class: 't-title' }, 'Ruxsat yo‘q'),
      h('p', { class: 't-muted' }, 'Savollarni faqat loyiha egasi qo‘shgan importerlar import qila oladi. Ruxsat berish: docs/IMPORT.md.'))));
}

function ImportFlow(api) {
  const root = h('div', { class: 'stack' });
  // ---- holat ----
  const S = { stage: 'pick', section: 'grade-8', filename: '', source: 'json', items: [], warnings: [], fileErrors: [], analysis: null, server: null, filter: 'all', busy: false, error: '', report: null };
  const statusOf = (i) => S.server?.get(i.index) ?? S.analysis.items[i.index];

  // Joriy savollarni qayta tahlil qiladi (lokal, tezkor). Server natijasi eskirgani uchun bekor qilinadi.
  async function reanalyze() {
    S.analysis = await analyzeDocument({ version: 1, section: S.section, questions: S.items.map((x) => x.q) }, { expectedSection: S.section, meta: S.items.map((x) => ({ review: x.review })) });
    S.server = null;
  }
  const draw = () => root.replaceChildren(...(S.stage === 'pick' ? Pick() : S.stage === 'review' ? Review() : Report()));
  const fail = (err) => { console.error(err); S.error = mapImportError(err); S.busy = false; draw(); };

  // ---- 1. fayl tanlash ----
  async function load(file) {
    S.error = ''; S.busy = true; draw();
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      if (!MAX_FILE[ext]) throw Object.assign(new Error('x'), { friendly: 'Faqat .json, .docx va .pdf fayllar qabul qilinadi.' });
      if (file.size > MAX_FILE[ext]) throw Object.assign(new Error('x'), { friendly: `Fayl ${MAX_FILE[ext] / 1024 / 1024} MB dan katta.` });
      let doc, meta = [];
      S.warnings = [];
      if (ext === 'json') {
        const r = parseJsonText(await file.text());
        if (r.error) throw Object.assign(new Error('x'), { friendly: r.error });
        doc = r.doc; S.warnings = r.warnings;
      } else {
        const r = await api.parseDocument(file, S.section);
        doc = r.document; meta = r.meta; S.warnings = r.warnings;
      }
      S.filename = file.name; S.source = ext;
      if (ext === 'json' && doc?.section && doc.section !== S.section && Array.isArray(doc.questions))
        throw Object.assign(new Error('x'), { friendly: `Faylda bo‘lim "${doc.section}", siz tanlagan bo‘lim "${S.section}". Bo‘limlar aralashmasligi uchun to‘g‘ri bo‘limni tanlang.` });
      const probe = await analyzeDocument(doc, { expectedSection: S.section });
      if (probe.fileErrors.length) throw Object.assign(new Error('x'), { friendly: probe.fileErrors[0] });
      S.items = doc.questions.map((q, i) => ({ q, review: meta[i]?.review ?? [] }));
      await reanalyze();
      S.stage = 'review'; S.filter = 'all'; S.busy = false; draw();
    } catch (err) { if (err.friendly) { S.error = err.friendly; S.busy = false; draw(); } else fail(err); }
  }
  function Pick() {
    const input = h('input', { class: 'input', id: 'imp-file', type: 'file', accept: '.json,.docx,.pdf', disabled: S.busy });
    const sel = h('select', { class: 'input', id: 'imp-section', onchange: (e) => { S.section = e.target.value; } }, ...SECTIONS.map((s) => h('option', { value: s.slug, ...(s.slug === S.section ? { selected: true } : {}) }, s.title)));
    return [
      h('section', { class: 'card' },
        h('h2', { class: 't-title' }, '1. Bo‘lim va fayl'),
        h('p', { class: 't-muted' }, 'Bitta fayl = bitta bo‘lim. JSON (docs/QUESTION_FORMAT.md), Word (.docx) yoki matnli PDF yuklang. Hech narsa tasdiqlamaguncha bazaga yozilmaydi.'),
        h('div', { class: 'field' }, h('label', { for: 'imp-section' }, 'Bo‘lim'), sel),
        h('div', { class: 'field' }, h('label', { for: 'imp-file' }, 'Fayl (.json, .docx, .pdf)'), input),
        h('button', { class: 'btn', type: 'button', disabled: S.busy, onclick: () => { const f = input.files?.[0]; if (!f) { S.error = 'Avval fayl tanlang.'; draw(); } else load(f); } }, S.busy ? 'Tahlil qilinmoqda…' : 'Tahlil qilish'),
        S.error && h('div', { class: 'alert alert-bad', role: 'alert' }, S.error)),
      h('p', { class: 't-muted' }, 'Skanerlangan (rasmli) PDF faqat serverda OCR sozlangan bo‘lsagina o‘qiladi; aks holda aniq xabar chiqadi.'),
    ];
  }

  // ---- 2. preview va tahrirlash ----
  const C = () => countItems(S.items.map((_, i) => statusOf({ index: i })));
  function Counter(label, value) { return h('div', { class: 'card' }, h('p', { class: 't-muted' }, label), h('p', { class: 'stat-value' }, String(value))); }

  function Card(item, i) {
    const st = statusOf({ index: i });
    const [text, tone] = LABEL[st.status];
    const q = item.q;
    const notes = [...(st.errors ?? []), ...(st.status === STATUS.NEEDS_REVIEW ? item.review.map((r) => r.message) : [])];
    const ta = h('textarea', { class: 'input', rows: 8, 'aria-label': `${i + 1}-savol JSON`, spellcheck: 'false' }, JSON.stringify(q, null, 2));
    const editMsg = h('p', { class: 'field-error', role: 'alert' });
    const apply = h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => {
      try { item.q = JSON.parse(ta.value); } catch (e) { editMsg.textContent = 'JSON xato: ' + e.message; return; }
      await reanalyze(); draw();
    } }, 'O‘zgarishni qo‘llash');
    // To'g'ri javobni tezkor tanlash (hujjatdan javobsiz chiqqan savollar uchun asosiy yo'l)
    const quick = CHOICE.includes(q?.type) && Array.isArray(q.options) && q.options.length >= 2 && h('fieldset', { class: 'stack' },
      h('legend', { class: 't-muted' }, 'To‘g‘ri javob'),
      ...q.options.map((o, k) => {
        const multi = q.type === 'multiple_choice';
        const cur = multi ? Array.isArray(q.correct) && q.correct.includes(k) : q.correct === k && q.needs_answer !== true;
        return h('label', { class: 'row' }, h('input', { type: multi ? 'checkbox' : 'radio', name: `c-${i}`, ...(cur ? { checked: true } : {}),
          onchange: async () => {
            delete item.q.needs_answer;
            if (multi) { const s = new Set(Array.isArray(item.q.correct) ? item.q.correct : []); s.has(k) ? s.delete(k) : s.add(k); item.q.correct = [...s].sort((a, b) => a - b); if (!item.q.correct.length) { delete item.q.correct; item.q.needs_answer = true; } }
            else item.q.correct = k;
            item.review = item.review.filter((r) => !['missing_answer', 'conflicting_answers', 'answer_not_in_options'].includes(r.code));
            await reanalyze(); draw();
          } }), `${'ABCDEFGHIJ'[k]}) ${typeof o === 'object' ? o?.text : o}`);
      }));
    return h('article', { class: `card review ${tone}` },
      h('div', { class: 'review-head' }, h('strong', {}, `${i + 1}.`), h('span', { class: `badge ${tone}` }, text), q?.type && h('span', { class: 't-muted' }, q.type)),
      h('p', { class: 'q-body' }, short(String(q?.body ?? '(matn yo‘q)'))),
      notes.length > 0 && h('ul', { class: 'answer-lines' }, ...notes.map((n) => h('li', {}, n))),
      h('details', {}, h('summary', {}, 'Tahrirlash'), h('div', { class: 'stack' }, quick, ta, editMsg,
        h('div', { class: 'row' }, apply,
          st.status === STATUS.NEEDS_REVIEW && h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => { item.review = []; await reanalyze(); draw(); } }, 'Ko‘rib chiqdim'),
          h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => { S.items.splice(i, 1); if (!S.items.length) { S.stage = 'pick'; draw(); return; } await reanalyze(); draw(); } }, 'O‘chirish')))));
  }

  async function check() {
    S.busy = true; S.error = ''; draw();
    try {
      const idx = S.items.map((_, i) => i).filter((i) => S.analysis.items[i].status === STATUS.VALID);
      if (!idx.length) throw Object.assign(new Error('x'), { friendly: 'Tekshiriladigan yaroqli savol yo‘q.' });
      const r = await api.preview({ section: S.section, document: { version: 1, section: S.section, questions: idx.map((i) => S.items[i].q) }, filename: S.filename, source: S.source });
      S.server = new Map(r.items.map((it) => [idx[it.index], { ...S.analysis.items[idx[it.index]], status: it.status, errors: it.errors }]));
      S.busy = false; draw();
    } catch (err) { if (err.friendly) { S.error = err.friendly; S.busy = false; draw(); } else fail(err); }
  }

  function Review() {
    const c = C();
    const matches = (i) => { const s = statusOf({ index: i }).status; return S.filter === 'all' || s === S.filter || (S.filter === 'dup' && (s === STATUS.DUP_FILE || s === STATUS.DUP_DB)); };
    const ack = h('input', { type: 'checkbox', id: 'imp-confirm' });
    const atomic = h('input', { type: 'checkbox', id: 'imp-atomic' });
    const go = h('button', { class: 'btn', type: 'button', disabled: true, onclick: () => commit(!!atomic.checked) }, `Import qilish (${c.valid})`);
    ack.addEventListener('change', () => { go.disabled = !ack.checked || S.busy; });
    return [
      h('section', { class: 'card' }, h('h2', { class: 't-title' }, '2. Preview'),
        h('p', { class: 't-muted' }, `${S.filename} · ${SECTIONS.find((s) => s.slug === S.section).title}${S.server ? ' · server tekshiruvi o‘tdi' : ' · server tekshiruvi hali o‘tmagan'}`),
        S.warnings.map((w) => h('div', { class: 'alert', role: 'status' }, w))),
      h('div', { class: 'grid' }, Counter('Aniqlangan savollar', c.total), Counter('Yaroqli', c.valid), Counter('Xato', c.invalid), Counter('Takroriy', c.duplicates),
        Counter('Ko‘rib chiqish kerak', c.needsReview), Counter('To‘g‘ri javobsiz', c.missingAnswer)),
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Filtr' }, ...FILTERS.map(([id, label]) => h('button', { class: 'tab', type: 'button', ...(S.filter === id ? { 'aria-current': 'page' } : {}), onclick: () => { S.filter = id; draw(); } }, label))),
      h('div', { class: 'stack' }, ...S.items.map((it, i) => matches(i) && Card(it, i))),
      S.error && h('div', { class: 'alert alert-bad', role: 'alert' }, S.error),
      h('section', { class: 'card confirm' }, h('h2', { class: 't-title' }, '3. Tasdiqlash'),
        h('p', { class: 't-muted' }, 'Faqat "Yaroqli" savollar yoziladi. Xato, javobsiz, takroriy va ko‘rib chiqilmagan savollar o‘tkazib yuboriladi (hisobotda sabab bilan).'),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', type: 'button', disabled: S.busy || !c.valid, onclick: check }, S.busy ? 'Tekshirilmoqda…' : 'Serverda tekshirish'),
          h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { S.stage = 'pick'; S.error = ''; draw(); } }, 'Boshqa fayl')),
        S.server && c.valid > 0 && h('div', { class: 'stack' },
          h('label', { class: 'row', for: 'imp-confirm' }, ack, `Men ko‘rib chiqdim va ${c.valid} ta savolni "${SECTIONS.find((s) => s.slug === S.section).title}" bo‘limiga yozishni tasdiqlayman.`),
          h('label', { class: 'row', for: 'imp-atomic' }, atomic, 'Hammasi yoki hech narsa (bittasi xato bersa, hech narsa yozilmaydi)'), go),
        !S.server && c.valid > 0 && h('p', { class: 't-muted' }, 'Import tugmasi serverda tekshirishdan keyin chiqadi (mavzular va bazadagi takroriylar shunda aniqlanadi).')),
    ];
  }

  // ---- 3. import ----
  async function commit(atomic) {
    S.busy = true; S.error = ''; draw();
    try {
      const idx = S.items.map((_, i) => i).filter((i) => statusOf({ index: i }).status === STATUS.VALID);
      const r = await api.commit({ section: S.section, document: { version: 1, section: S.section, questions: idx.map((i) => S.items[i].q) }, filename: S.filename, source: S.source, confirmedValidCount: idx.length, atomic });
      // Hisobotdagi indekslarni asl fayl tartibiga qaytaramiz
      const body = (n) => String(S.items[idx[n]]?.q?.body ?? '');
      const rows = [];
      const sent = new Set();
      for (const it of r.report.items) { if (it.index < idx.length) { sent.add(idx[it.index]); rows.push({ ...it, index: idx[it.index], body: body(it.index) }); } }
      S.items.forEach((x, i) => { if (!sent.has(i)) { const st = statusOf({ index: i }); rows.push({ index: i, status: 'skipped', reason: st.errors?.[0] ?? LABEL[st.status][0], body: String(x.q?.body ?? '') }); } });
      rows.sort((a, b) => a.index - b.index);
      S.report = { ...r.report, rows, filename: S.filename, section: S.section, total: S.items.length, skippedTotal: rows.filter((x) => x.status === 'skipped').length };
      S.stage = 'report'; S.busy = false; draw();
    } catch (err) {
      if (err.code === 'preview_changed') { S.server = null; S.busy = false; S.error = err.message; draw(); } else fail(err);
    }
  }
  function Report() {
    const r = S.report;
    const tone = r.failed ? 'wrong' : r.status === 'nothing_imported' ? 'pending' : 'correct';
    const HEAD = { completed: 'Import yakunlandi', completed_with_errors: 'Import qisman yakunlandi', rolled_back: 'Import bekor qilindi (hech narsa yozilmadi)', nothing_imported: 'Yangi savol yozilmadi' };
    const download = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify({ ...r, rows: undefined, items: r.rows }, null, 2)], { type: 'application/json' }));
      const a = h('a', { href: url, download: `import-hisobot-${r.import_id}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return [
      h('section', { class: `card review ${tone}` }, h('h2', { class: 't-title' }, HEAD[r.status] ?? 'Import yakunlandi'),
        h('p', { class: 't-muted' }, `${r.filename} · ${SECTIONS.find((s) => s.slug === r.section).title}`)),
      h('div', { class: 'grid' }, Counter('Faylda jami', r.total), Counter('Yozildi', r.inserted), Counter('Takroriy', r.duplicates), Counter('Xato (bazada)', r.failed), Counter('O‘tkazib yuborildi', r.skippedTotal)),
      h('ul', { class: 'list' }, ...r.rows.map((x) => h('li', {}, h('span', {}, `${x.index + 1}. ${short(x.body, 70)}`), h('span', { class: 't-muted' }, `${{ inserted: 'yozildi', duplicate: 'takroriy', failed: 'xato', skipped: 'o‘tkazildi', rolled_back: 'bekor qilindi' }[x.status] ?? x.status}${x.reason ? ': ' + x.reason : ''}`)))),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: download }, 'Hisobotni yuklab olish (JSON)'),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { Object.assign(S, { stage: 'pick', items: [], server: null, report: null, error: '' }); draw(); } }, 'Yangi import')),
    ];
  }

  draw();
  return root;
}
