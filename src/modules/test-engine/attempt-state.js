// Test ishlash holati (DOM'siz, shuning uchun to'liq test qilinadi).
// answers: serverdan {savol_id: {response, is_flagged}}. response null = javob berilmagan.
export function createAttemptState({ questions, answers = {} }) {
  const qs = [...questions].sort((a, b) => a.position - b.position);
  const known = new Set(qs.map((q) => q.id));
  const responses = new Map();
  const flags = new Set();
  let index = 0;
  const at = (i) => Math.min(qs.length - 1, Math.max(0, i));

  const api = {
    questions: qs,
    get index() { return index; },
    current: () => qs[index],
    goTo(i) { index = at(i); return qs[index]; },
    next() { return api.goTo(index + 1); },
    prev() { return api.goTo(index - 1); },
    hasNext: () => index < qs.length - 1,
    hasPrev: () => index > 0,
    responseOf: (id) => responses.get(id) ?? null,
    isAnswered: (id) => responses.has(id),
    isFlagged: (id) => flags.has(id),
    setResponse(id, r) { if (!known.has(id)) return; if (r == null) responses.delete(id); else responses.set(id, r); },
    setFlag(id, on) { if (!known.has(id)) return; if (on) flags.add(id); else flags.delete(id); },
    toggleFlag(id) { api.setFlag(id, !flags.has(id)); return flags.has(id); },
    answeredCount: () => responses.size,
    unansweredCount: () => qs.length - responses.size,
    flaggedCount: () => flags.size,
    // Serverga yuboriladigan TO'LIQ holat (faqat belgi yuborilsa ham javob o'chib ketmasligi uchun)
    itemFor: (id) => ({ question_id: id, response: responses.get(id) ?? null, is_flagged: flags.has(id) }),
    allItems: () => qs.filter((q) => responses.has(q.id) || flags.has(q.id)).map((q) => api.itemFor(q.id)),
    applyItem(item) { api.setResponse(item.question_id, item.response); api.setFlag(item.question_id, !!item.is_flagged); },
    statusList: () => qs.map((q, i) => ({ id: q.id, number: i + 1, answered: responses.has(q.id), flagged: flags.has(q.id), current: i === index })),
  };
  for (const q of qs) {
    const a = answers[q.id];
    if (a) { api.setResponse(q.id, a.response); api.setFlag(q.id, a.is_flagged); }
  }
  return api;
}
