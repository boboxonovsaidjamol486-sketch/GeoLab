// Savol JSON formatini tekshirish. Import tizimi (Phase 8) shu modulni ishlatadi.
// Maqsad: xatoni bazaga yozishdan OLDIN, aniq joyi bilan ko'rsatish.
//
// Fayl shakli:  { "version": 1, "section": "grade-8", "questions": [ ... ] }
// Savol shakli va misollar: docs/QUESTION_FORMAT.md
import { normalizeText, sha256Hex } from './text.js';

export const QUESTION_TYPES = ['single_choice', 'multiple_choice', 'short_answer', 'numerical', 'long_answer', 'image', 'matching', 'true_false'];
export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const SECTION_SLUGS = ['grade-8', 'grade-9', 'grade-10', 'national'];
export const MAX_QUESTIONS_PER_FILE = 500;
export const TRUE_FALSE_OPTIONS = ['To\u2018g\u2018ri', 'Noto\u2018g\u2018ri'];

const COMMON = ['type', 'body', 'topic', 'difficulty', 'points', 'explanation', 'source', 'media'];
const BY_TYPE = {
  single_choice: ['options', 'correct'], image: ['options', 'correct'], true_false: ['options', 'correct'],
  multiple_choice: ['options', 'correct'], short_answer: ['accepted', 'case_sensitive'],
  numerical: ['value', 'tolerance'], matching: ['left', 'right', 'pairs'], long_answer: ['rubric'],
};
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isIdx = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const textList = (arr) => arr.map((x) => (x && typeof x === 'object' ? x.text : x));

// Bitta savolni tekshiradi. Qaytadi: { errors: [string], value: normallashtirilgan savol | null }
export function validateQuestion(q) {
  const errors = [];
  if (!q || typeof q !== 'object' || Array.isArray(q)) return { errors: ['Savol obyekt bo\u2018lishi kerak.'], value: null };
  const type = q.type;
  if (!QUESTION_TYPES.includes(type)) return { errors: [`"type" noto\u2018g\u2018ri yoki yo\u2018q (ruxsat etilgan: ${QUESTION_TYPES.join(', ')}).`], value: null };

  const allowed = new Set([...COMMON, ...BY_TYPE[type]]);
  for (const k of Object.keys(q)) if (!allowed.has(k)) errors.push(`Noma\u2019lum yoki bu tur uchun ortiqcha maydon: "${k}".`);

  if (!isStr(q.body)) errors.push('"body" (savol matni) bo\u2018sh bo\u2018lmasligi kerak.');
  else if (q.body.length > 5000) errors.push('"body" 5000 belgidan oshmasin.');
  const difficulty = q.difficulty ?? 'medium';
  if (!DIFFICULTIES.includes(difficulty)) errors.push(`"difficulty" ${DIFFICULTIES.join('/')} dan biri bo\u2018lsin.`);
  const points = q.points ?? 1;
  if (typeof points !== 'number' || !(points > 0) || points > 100) errors.push('"points" 0 dan katta va 100 dan oshmaydigan son bo\u2018lsin.');
  if (q.topic != null && !(typeof q.topic === 'string' && /^[a-z0-9-]+$/.test(q.topic))) errors.push('"topic" kichik lotin harf, raqam va "-" dan iborat slug bo\u2018lsin.');
  if (q.explanation != null && typeof q.explanation !== 'string') errors.push('"explanation" matn bo\u2018lsin.');
  if (q.source != null && typeof q.source !== 'string') errors.push('"source" matn bo\u2018lsin.');

  let media = null;
  if (q.media != null) {
    if (!isStr(q.media?.url)) errors.push('"media.url" kerak.');
    else if (!isStr(q.media?.alt)) errors.push('"media.alt" (rasmning matnli tavsifi) kerak: ko\u2018rmaydigan foydalanuvchilar uchun.');
    else media = { url: q.media.url.trim(), alt: q.media.alt.trim() };
  }
  if (type === 'image' && !media && !errors.some((e) => e.startsWith('"media'))) errors.push('"image" turida "media" majburiy.');

  let options = [];
  let answer = null;

  if (['single_choice', 'multiple_choice', 'image', 'true_false'].includes(type)) {
    let opts = q.options;
    if (type === 'true_false' && opts == null) opts = TRUE_FALSE_OPTIONS;
    if (!Array.isArray(opts) || opts.length < 2 || opts.length > 10) errors.push('"options" 2 tadan 10 tagacha variantdan iborat massiv bo\u2018lsin.');
    else {
      const texts = textList(opts);
      if (!texts.every(isStr)) errors.push('Har bir variant bo\u2018sh bo\u2018lmagan matn bo\u2018lsin (yoki {"text": "..."}).');
      else {
        if (new Set(texts.map((s) => normalizeText(s))).size !== texts.length) errors.push('Variantlar orasida takrorlanuvchi matn bor.');
        if (type === 'true_false' && texts.length !== 2) errors.push('"true_false" da aynan 2 ta variant bo\u2018lsin.');
        options = texts.map((s, i) => ({ side: null, position: i, body: s.trim() }));
        const c = q.correct;
        if (type === 'multiple_choice') {
          if (!Array.isArray(c) || c.length === 0 || !c.every((i) => isIdx(i, texts.length)) || new Set(c).size !== c.length)
            errors.push('"correct" variant indekslarining bo\u2018sh bo\u2018lmagan, takrorlanmaydigan massivi bo\u2018lsin (0 dan boshlanadi).');
          else answer = { optionIndexes: [...c].sort((a, b) => a - b) };
        } else if (type === 'true_false' && typeof c === 'boolean') {
          answer = { optionIndex: c ? 0 : 1 };
        } else if (!isIdx(c, texts.length)) {
          errors.push('"correct" to\u2018g\u2018ri variant indeksi bo\u2018lsin (0 dan boshlanadi' + (type === 'true_false' ? ', yoki true/false' : '') + ').');
        } else answer = { optionIndex: c };
      }
    }
  } else if (type === 'short_answer') {
    if (!Array.isArray(q.accepted) || q.accepted.length === 0 || !q.accepted.every(isStr)) errors.push('"accepted" bo\u2018sh bo\u2018lmagan matnlar massivi bo\u2018lsin.');
    else if (q.case_sensitive != null && typeof q.case_sensitive !== 'boolean') errors.push('"case_sensitive" true/false bo\u2018lsin.');
    else answer = { accepted: q.accepted.map((s) => s.trim()), caseSensitive: q.case_sensitive ?? false };
  } else if (type === 'numerical') {
    if (typeof q.value !== 'number' || !Number.isFinite(q.value)) errors.push('"value" son bo\u2018lsin.');
    else if (q.tolerance != null && !(typeof q.tolerance === 'number' && q.tolerance >= 0)) errors.push('"tolerance" manfiy bo\u2018lmagan son bo\u2018lsin.');
    else answer = { value: q.value, tolerance: q.tolerance ?? 0 };
  } else if (type === 'matching') {
    const L = q.left, R = q.right;
    const okList = (a) => Array.isArray(a) && a.length >= 2 && a.length <= 10 && textList(a).every(isStr);
    if (!okList(L) || !okList(R)) errors.push('"left" va "right" 2..10 ta bo\u2018sh bo\u2018lmagan matndan iborat massiv bo\u2018lsin.');
    else {
      const lt = textList(L).map((s) => s.trim()), rt = textList(R).map((s) => s.trim());
      options = [...lt.map((body, i) => ({ side: 'left', position: i, body })), ...rt.map((body, i) => ({ side: 'right', position: i, body }))];
      const p = q.pairs;
      const wellFormed = Array.isArray(p) && p.every((x) => Array.isArray(x) && x.length === 2 && isIdx(x[0], lt.length) && isIdx(x[1], rt.length));
      if (!wellFormed) errors.push('"pairs" [chap_indeks, o\u2018ng_indeks] juftliklari massivi bo\u2018lsin.');
      else if (new Set(p.map((x) => x[0])).size !== lt.length || p.length !== lt.length) errors.push('"pairs" da har bir chap element aynan bir marta uchrashi kerak.');
      else answer = { pairs: [...p].sort((a, b) => a[0] - b[0]) };
    }
  } else if (type === 'long_answer') {
    if (q.rubric != null && typeof q.rubric !== 'string') errors.push('"rubric" matn bo\u2018lsin.');
    else answer = { rubric: q.rubric ?? null };
  }

  if (errors.length) return { errors, value: null };
  return {
    errors,
    value: {
      type, body: q.body.trim(), topic: q.topic ?? null, difficulty, points,
      explanation: q.explanation?.trim() || null, source: q.source?.trim() || null,
      media, options, answer,
    },
  };
}

// Takroriy savollarni aniqlash uchun barqaror xesh: tur + matn + variantlar (tartibdan mustaqil).
export async function contentHash(question) {
  const norm = (s) => normalizeText(s);
  const side = (s) => question.options.filter((o) => o.side === s).map((o) => norm(o.body)).sort();
  const parts = question.type === 'matching'
    ? [question.type, norm(question.body), 'L', ...side('left'), 'R', ...side('right')]
    : [question.type, norm(question.body), ...question.options.map((o) => norm(o.body)).sort()];
  return sha256Hex(parts.join('\u0001'));
}

// Fayl darajasidagi tekshiruv (versiya, bo\u2018lim, savollar soni). Xato matnlari ro\u2018yxati; bo\u2018sh = fayl shakli to\u2018g\u2018ri.
// Phase 8: import tizimi ham shuni ishlatadi, shuning uchun alohida eksport qilingan (qoida bitta joyda).
export function checkDocumentShape(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['Fayl JSON obyekt bo\u2018lishi kerak: {"version":1,"section":"...","questions":[...]}.'];
  if (doc.version !== 1) return ['"version" 1 ga teng bo\u2018lishi kerak.'];
  if (!SECTION_SLUGS.includes(doc.section)) return [`"section" quyidagilardan biri bo\u2018lsin: ${SECTION_SLUGS.join(', ')}.`];
  if (!Array.isArray(doc.questions) || doc.questions.length === 0) return ['"questions" bo\u2018sh bo\u2018lmagan massiv bo\u2018lsin.'];
  if (doc.questions.length > MAX_QUESTIONS_PER_FILE) return [`Bitta faylda ${MAX_QUESTIONS_PER_FILE} tadan ortiq savol bo\u2018lmasin.`];
  return [];
}

// Butun fayl: { valid: [{index, question, contentHash}], invalid: [{index, errors}], duplicates: [{index, of}] }
export async function validateQuestionSet(doc) {
  const fileErrors = checkDocumentShape(doc);
  if (fileErrors.length) return { fileErrors, section: null, valid: [], invalid: [], duplicates: [] };

  const valid = [], invalid = [], duplicates = [];
  const seen = new Map();
  for (const [index, raw] of doc.questions.entries()) {
    const { errors, value } = validateQuestion(raw);
    if (!value) { invalid.push({ index, errors }); continue; }
    const hash = await contentHash(value);
    if (seen.has(hash)) { duplicates.push({ index, of: seen.get(hash) }); continue; }
    seen.set(hash, index);
    valid.push({ index, question: value, contentHash: hash });
  }
  return { fileErrors: [], section: doc.section, valid, invalid, duplicates };
}
