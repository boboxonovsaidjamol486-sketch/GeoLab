// Savol turlarini ko'rsatish. Mijoz FAQAT ko'rsatadi va javobni yig'adi; to'g'rilikni server tekshiradi.
//
// renderQuestion(question, {value, onChange, disabled}) => { el, getResponse(), setResponse(r), isAnswered() }
// question (serverdan): { id, type, body, points, media_url, media_alt, options: [{id, side, position, body}] }
// Javob shakllari serverdagi public.grade_answer bilan bir xil (supabase/migrations/...0007).
import { h } from '../../utils/dom.js';

let seq = 0;
const nextName = () => `q${++seq}`;
const byPos = (a, b) => a.position - b.position;

function choice(q, multi, ctx) {
  const name = nextName();
  const items = [...q.options].sort(byPos).map((o) => {
    const id = `${name}-${o.id}`;
    const input = h('input', { type: multi ? 'checkbox' : 'radio', name, id, value: o.id });
    input.addEventListener('change', ctx.emit);
    return { o, input, row: h('label', { class: 'q-opt', for: id }, input, h('span', {}, o.body)) };
  });
  return {
    nodes: [multi && h('p', { class: 't-muted' }, 'Bir nechta javobni tanlang.'), ...items.map((i) => i.row)],
    get() {
      const ids = items.filter((i) => i.input.checked).map((i) => i.o.id);
      if (!ids.length) return null;
      return multi ? { option_ids: ids } : { option_id: ids[0] };
    },
    set(r) {
      const sel = new Set(multi ? r?.option_ids ?? [] : r?.option_id ? [r.option_id] : []);
      items.forEach((i) => { i.input.checked = sel.has(i.o.id); });
    },
  };
}

function text(q, ctx, { multiline = false, numeric = false } = {}) {
  const input = multiline
    ? h('textarea', { class: 'input', rows: 6, maxlength: 5000, 'aria-label': 'Javobingiz' })
    : h('input', { class: 'input', type: 'text', maxlength: 200, 'aria-label': 'Javobingiz', autocomplete: 'off',
        ...(numeric ? { inputmode: 'decimal' } : {}) });
  input.addEventListener('input', ctx.emit);
  return {
    nodes: [numeric && h('p', { class: 't-muted' }, 'Sonni kiriting (kasr uchun nuqta yoki vergul).'), input],
    get: () => (input.value.trim() ? { text: input.value } : null),
    set: (r) => { input.value = r?.text ?? ''; },
  };
}

function matching(q, ctx) {
  const left = q.options.filter((o) => o.side === 'left').sort(byPos);
  const right = q.options.filter((o) => o.side === 'right').sort(byPos);
  const name = nextName();
  const rows = left.map((l) => {
    const id = `${name}-${l.id}`;
    const select = h('select', { class: 'input', id },
      h('option', { value: '' }, 'Tanlang\u2026'),
      ...right.map((r) => h('option', { value: r.id }, r.body)));
    select.addEventListener('change', ctx.emit);
    return { l, select, row: h('div', { class: 'q-match' }, h('label', { for: id }, l.body), select) };
  });
  return {
    nodes: rows.map((r) => r.row),
    get() {
      const pairs = Object.fromEntries(rows.filter((r) => r.select.value).map((r) => [r.l.id, r.select.value]));
      return Object.keys(pairs).length ? { pairs } : null;
    },
    set(r) { rows.forEach((x) => { x.select.value = r?.pairs?.[x.l.id] ?? ''; }); },
  };
}

const BUILDERS = {
  single_choice: (q, c) => choice(q, false, c),
  image: (q, c) => choice(q, false, c),
  true_false: (q, c) => choice(q, false, c),
  multiple_choice: (q, c) => choice(q, true, c),
  short_answer: (q, c) => text(q, c),
  numerical: (q, c) => text(q, c, { numeric: true }),
  long_answer: (q, c) => text(q, c, { multiline: true }),
  matching: matching,
};

export function renderQuestion(q, { value = null, onChange = () => {}, disabled = false } = {}) {
  const build = BUILDERS[q.type];
  if (!build) throw new Error(`Noma\u2019lum savol turi: ${q.type}`);
  let api;
  const part = build(q, { emit: () => onChange(api.getResponse()) });
  const el = h('fieldset', { class: 'q', disabled },
    h('legend', { class: 'q-body' }, q.body),
    q.media_url && h('img', { class: 'q-media', src: q.media_url, alt: q.media_alt ?? '' }),
    ...part.nodes);
  api = { el, getResponse: part.get, setResponse: part.set, isAnswered: () => part.get() !== null };
  if (value) part.set(value);
  return api;
}
