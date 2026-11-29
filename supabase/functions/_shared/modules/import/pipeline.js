// Import konveyeri (Phase 8): JSON matnini o'qish va butun fayl bo'yicha har bir savolga HOLAT berish.
// Tekshiruv qoidalari YAGONA: question-engine/schema.js. Bu fayl faqat uni "fayl darajasida" ishlatadi:
//   brauzer (tezkor preview) va Edge Function (haqiqiy, ishonchli tekshiruv) bir xil kodni ishlatadi.
// Bu fayl supabase/functions/_shared/modules/ ga NUSXALANADI (scripts/sync-shared.mjs); test nusxalar farqini ushlaydi.
import { validateQuestion, contentHash, checkDocumentShape, SECTION_SLUGS } from '../question-engine/schema.js';

export const MAX_JSON_BYTES = 5 * 1024 * 1024;

// Holatlar. Faqat 'valid' bazaga yoziladi.
export const STATUS = {
  VALID: 'valid',                      // yaroqli, import qilinadi
  INVALID: 'invalid',                  // format xatosi (errors ichida sabablar)
  MISSING_ANSWER: 'missing_answer',    // to'g'ri javob yo'q ("needs_answer": true yoki javob maydoni yo'q)
  DUP_FILE: 'duplicate_in_file',       // shu faylda oldin uchragan
  DUP_DB: 'duplicate_in_db',           // bazada bor (unique section_id + content_hash)
  NEEDS_REVIEW: 'needs_review',        // yaroqli, lekin hujjatdan ajratishda shubhali (inson ko'rib chiqishi shart)
};

const ANSWER_FIELDS = { single_choice: ['correct'], image: ['correct'], true_false: ['correct'], multiple_choice: ['correct'], short_answer: ['accepted'], numerical: ['value'], matching: ['pairs'] };

// JSON matnini o'qiydi. Xato bo'lsa joyini (qator, ustun) aytadi.
export function parseJsonText(text) {
  if (typeof text !== 'string') return { error: 'Fayl matn emas.' };
  if (new TextEncoder().encode(text).length > MAX_JSON_BYTES) return { error: `Fayl ${MAX_JSON_BYTES / 1024 / 1024} MB dan katta.` };
  let s = text.replace(/^﻿/, '').trim();
  const warnings = [];
  const fence = s.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);   // AI ba'zan ```json bloki bilan qaytaradi
  if (fence) { s = fence[1]; warnings.push('Fayl ``` bloki ichida edi; blok olib tashlandi.'); }
  if (!s) return { error: 'Fayl bo‘sh.' };
  try { return { doc: JSON.parse(s), warnings }; } catch (e) {
    // Brauzer/Node xabarlari bir xil emas (ba'zilarida joy ko'rsatilmaydi), shuning uchun joyni o'zimiz topamiz.
    const pos = jsonErrorPosition(s);
    const before = s.slice(0, pos).split('\n');
    const near = s.slice(pos, pos + 20).split('\n')[0];
    return { error: `JSON sintaksis xatosi: ${before.length}-qator, ${before.at(-1).length + 1}-ustun${near ? ` ("${near}" yaqinida)` : ' (fayl kutilmaganda tugadi)'}.` };
  }
}

// Birinchi sintaksis xatosining joyini (indeks) topadi. Faqat JSON.parse xato bergandan keyin chaqiriladi.
export function jsonErrorPosition(s) {
  let i = 0;
  const ws = () => { while (i < s.length && ' \t\n\r'.includes(s[i])) i++; };
  const bad = () => { throw i; };
  const lit = (w) => { if (s.startsWith(w, i)) i += w.length; else bad(); };
  const str = () => {
    i++;
    while (i < s.length && s[i] !== '"') {
      if (s[i] === '\\') { i++; if (s[i] === 'u') { if (!/^[0-9a-fA-F]{4}$/.test(s.slice(i + 1, i + 5))) bad(); i += 4; } else if (!'"\\/bfnrt'.includes(s[i] ?? '')) bad(); }
      else if (s[i] < ' ') bad();
      i++;
    }
    if (i >= s.length) bad(); i++;
  };
  const val = () => {
    ws(); const c = s[i];
    if (c === '{') {
      i++; ws(); if (s[i] === '}') { i++; return; }
      for (;;) { ws(); if (s[i] !== '"') bad(); str(); ws(); if (s[i] !== ':') bad(); i++; val(); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return; } bad(); }
    } else if (c === '[') {
      i++; ws(); if (s[i] === ']') { i++; return; }
      for (;;) { val(); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return; } bad(); }
    } else if (c === '"') str();
    else if (c === 't') lit('true'); else if (c === 'f') lit('false'); else if (c === 'n') lit('null');
    else { const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.slice(i)); if (!m) bad(); i += m[0].length; }
  };
  try { val(); ws(); if (i < s.length) bad(); } catch (at) { return typeof at === 'number' ? at : 0; }
  return 0;
}

const hasAnswerField = (q) => (ANSWER_FIELDS[q?.type] ?? []).some((f) => q[f] !== undefined && q[f] !== null);

// Butun hujjatni tahlil qiladi.
//  doc            : { version, section, questions }
//  opts.expectedSection : foydalanuvchi tanlagan bo'lim (fayldagi bilan mos bo'lishi shart)
//  opts.knownTopics     : Set<slug> | null. Berilsa, noma'lum mavzu xato hisoblanadi.
//  opts.loadExistingHashes : async (hashes[]) => Set<hash>. Bazadagi takroriylarni aniqlaydi (server beradi).
//  opts.meta            : hujjat parseridan: [{review:[{code,message}]}] savollar bilan bir xil tartibda.
// Qaytadi: { fileErrors, section, items:[{index,status,errors,review,question,contentHash,duplicateOf}], counts }
export async function analyzeDocument(doc, opts = {}) {
  const empty = (fileErrors) => ({ fileErrors, section: null, items: [], counts: countItems([]) });
  const shapeErrors = checkDocumentShape(doc);
  if (shapeErrors.length) return empty(shapeErrors);
  if (opts.expectedSection && doc.section !== opts.expectedSection)
    return empty([`Fayldagi bo‘lim "${doc.section}", siz tanlagan bo‘lim "${opts.expectedSection}". Bo‘limlar aralashmasligi uchun import to‘xtatildi.`]);

  const items = [];
  const seen = new Map();
  for (const [index, raw] of doc.questions.entries()) {
    const review = opts.meta?.[index]?.review ?? [];
    const base = { index, errors: [], review, question: null, contentHash: null, duplicateOf: null };
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && 'needs_answer' in raw && typeof raw.needs_answer !== 'boolean') {
      items.push({ ...base, status: STATUS.INVALID, errors: ['"needs_answer" true/false bo‘lsin.'] }); continue;
    }
    // Tashqi AI javobi manbada yo'q savolga "needs_answer": true qo'yadi: bu import qilinmaydi va jim yo'qotilmaydi.
    if (raw?.needs_answer === true) {
      items.push({ ...base, status: STATUS.MISSING_ANSWER, errors: ['To‘g‘ri javob manbada ko‘rsatilmagan ("needs_answer": true). Javobni kiriting va belgini olib tashlang.'] }); continue;
    }
    const { errors, value } = validateQuestion(raw);
    if (!value) {
      const missing = raw && typeof raw === 'object' && ANSWER_FIELDS[raw.type] && !hasAnswerField(raw);
      items.push({ ...base, status: missing ? STATUS.MISSING_ANSWER : STATUS.INVALID, errors }); continue;
    }
    if (opts.knownTopics && value.topic && !opts.knownTopics.has(value.topic)) {
      items.push({ ...base, status: STATUS.INVALID, errors: [`Mavzu "${value.topic}" bu bo‘limda mavjud emas.`] }); continue;
    }
    const hash = await contentHash(value);
    if (seen.has(hash)) { items.push({ ...base, status: STATUS.DUP_FILE, question: value, contentHash: hash, duplicateOf: seen.get(hash), errors: [`${seen.get(hash) + 1}-savol bilan bir xil.`] }); continue; }
    seen.set(hash, index);
    items.push({ ...base, status: review.length ? STATUS.NEEDS_REVIEW : STATUS.VALID, question: value, contentHash: hash });
  }

  if (opts.loadExistingHashes) {
    const cand = items.filter((i) => i.status === STATUS.VALID || i.status === STATUS.NEEDS_REVIEW);
    const existing = cand.length ? await opts.loadExistingHashes(cand.map((i) => i.contentHash)) : new Set();
    for (const i of cand) if (existing.has(i.contentHash)) { i.status = STATUS.DUP_DB; i.errors = ['Bazada allaqachon mavjud.']; }
  }
  return { fileErrors: [], section: doc.section, items, counts: countItems(items) };
}

export function countItems(items) {
  const c = { total: items.length, valid: 0, invalid: 0, duplicates: 0, duplicatesInFile: 0, duplicatesInDb: 0, needsReview: 0, missingAnswer: 0 };
  for (const i of items) {
    if (i.status === STATUS.VALID) c.valid++;
    else if (i.status === STATUS.INVALID) c.invalid++;
    else if (i.status === STATUS.MISSING_ANSWER) c.missingAnswer++;
    else if (i.status === STATUS.NEEDS_REVIEW) c.needsReview++;
    else if (i.status === STATUS.DUP_FILE) { c.duplicates++; c.duplicatesInFile++; }
    else if (i.status === STATUS.DUP_DB) { c.duplicates++; c.duplicatesInDb++; }
  }
  return c;
}

export { SECTION_SLUGS };
