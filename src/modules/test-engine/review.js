// Natijalar sahifasi uchun: foydalanuvchi javobini va to'g'ri javobni o'qiladigan matnga aylantiradi.
const optText = (q) => new Map(q.options.map((o) => [o.id, o.body]));

export function describeResponse(q, r) {
  if (r == null) return null;
  const t = optText(q);
  switch (q.type) {
    case 'single_choice': case 'image': case 'true_false': return r.option_id ? [t.get(r.option_id) ?? '?'] : null;
    case 'multiple_choice': return r.option_ids?.length ? r.option_ids.map((id) => t.get(id) ?? '?') : null;
    case 'matching': {
      const pairs = Object.entries(r.pairs ?? {});
      return pairs.length ? pairs.map(([l, rr]) => `${t.get(l) ?? '?'} \u2192 ${t.get(rr) ?? '?'}`) : null;
    }
    default: return r.text?.trim() ? [r.text] : null; // short_answer, numerical, long_answer
  }
}

export function describeKey(q, k) {
  if (!k) return null;
  const t = optText(q);
  switch (q.type) {
    case 'single_choice': case 'image': case 'true_false': return [t.get(k.option_id) ?? '?'];
    case 'multiple_choice': return (k.option_ids ?? []).map((id) => t.get(id) ?? '?');
    case 'matching': return Object.entries(k.pairs ?? {}).map(([l, r]) => `${t.get(l) ?? '?'} \u2192 ${t.get(r) ?? '?'}`);
    case 'short_answer': return k.accepted ?? [];
    case 'numerical': return [k.tolerance ? `${k.value} (\u00b1${k.tolerance})` : String(k.value)];
    case 'long_answer': return k.rubric ? [k.rubric] : null; // namunaviy javob/mezon
    default: return null;
  }
}

// Savol holati: 'correct' | 'wrong' | 'unanswered' | 'pending'
export function verdictOf(q) {
  if (q.grading === 'pending_review') return 'pending';
  if (describeResponse(q, q.response) === null) return 'unanswered';
  return q.is_correct ? 'correct' : 'wrong';
}
export const VERDICT_LABEL = { correct: 'To\u2018g\u2018ri', wrong: 'Noto\u2018g\u2018ri', unanswered: 'Javobsiz', pending: 'Tekshiruv kutilmoqda' };
