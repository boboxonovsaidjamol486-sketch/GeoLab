// Hujjat matni (qatorlar) -> savol JSON qoralamalari. DOCX va PDF uchun umumiy.
// Qoida: javobni HECH QACHON o'ylab topmaydi. Aniq ko'rsatilmagan yoki o'zaro zid bo'lsa, savol "needs_answer" bo'ladi.
//
// Qo'llab-quvvatlanadigan yozuv (matnli raqamlash):
//   1. Savol matni            ("1)" , "1." , "Savol 1:" ham bo'ladi)
//   A) variant   B) variant   ("A." , "(A)" , "a)" ham bo'ladi)
//   Javob: B                  ("To'g'ri javob: B,D" | "Answer: B" | true/false savolda "Javob: To'g'ri")
//   Izoh: tushuntirish        ("Tushuntirish:" | "Explanation:")
// To'g'ri javob belgilari: variant oxirida/boshida * yoki ✓ yoki (to'g'ri); DOCX da qalin variant; hujjat oxiridagi "Javoblar" jadvali (1-B 2-C).
// Aniqlanmaydi (qo'lda tahrirlanadi): moslashtirish (matching), rasm fayli o'zi, Word'ning avtomatik raqamlashi.

const LETTERS = 'ABCDEFGHIJ';
const APOS = "['ʻʼ‘’`´]";
const RE = {
  question: /^(?:savol\s*)?(\d{1,4})\s*[.)\-:]\s*(\S.*)$/i,
  option: /^\(?([A-Ja-j])[.)]\s*(.*)$/,
  answer: new RegExp(`^(?:to${APOS}?g${APOS}?ri\\s+javob|javob|answer|correct\\s+answer|correct)\\s*[:=]\\s*(.+)$`, 'i'),
  explanation: /^(?:izoh|izohi|tushuntirish|sharh|explanation)\s*[:=]\s*(.*)$/i,
  keyHeading: /^(?:javoblar(?:\s+kaliti)?|kalitlar|answers?(?:\s+key)?|keys?)\s*:?$/i,
  keyPair: /(\d{1,4})\s*[-–.):=]?\s*([A-Ja-j](?:\s*[,;/]\s*[A-Ja-j])*)(?![A-Za-z])/g,
  marker: new RegExp(`^(?:[*+✓✔]\\s*)|(?:\\s*[*✓✔])$|\\s*\\((?:to${APOS}?g${APOS}?ri|correct|\\+)\\)$`, 'i'),
};
const TRUE_WORDS = new RegExp(`^(?:to${APOS}?g${APOS}?ri|rost|true|ha|yes)$`, 'i');
const FALSE_WORDS = new RegExp(`^(?:noto${APOS}?g${APOS}?ri|yolg${APOS}?on|false|yo${APOS}?q|no)$`, 'i');

const flag = (code, message) => ({ code, message });
const letterIdx = (l) => LETTERS.indexOf(l.toUpperCase());
const parseLetters = (s) => [...new Set((s.match(/[A-Ja-j]/g) ?? []).map(letterIdx))].sort((a, b) => a - b);

// lines: [{ text, bold?, image? }]  ->  { questions:[...], meta:[{number,line,review:[]}], warnings:[] }
export function parseQuestionLines(lines, { ocr = false } = {}) {
  const warnings = [];
  const clean = lines.map((l, i) => ({ ...l, text: String(l.text ?? '').replace(/\s+/g, ' ').trim(), no: i + 1 })).filter((l) => l.text || l.image);

  // 1) Hujjat oxiridagi javoblar jadvali
  const keyAt = clean.findIndex((l) => RE.keyHeading.test(l.text));
  const keyMap = new Map();
  let body = clean;
  if (keyAt >= 0) {
    body = clean.slice(0, keyAt);
    for (const l of clean.slice(keyAt + 1)) for (const m of l.text.matchAll(RE.keyPair)) keyMap.set(Number(m[1]), parseLetters(m[2]));
    if (!keyMap.size) warnings.push('"Javoblar" bo‘limi topildi, lekin undan javob ajratib bo‘lmadi (kutilgan shakl: 1-B 2-C).');
  }

  // 2) Savollarga bo'lish
  const raw = [];
  let cur = null, mode = null, lastNo = 0;
  const open = (no, text, line) => { cur = { number: no, line, body: text, options: [], answerLine: null, explanation: '', images: 0, flags: [] }; raw.push(cur); mode = 'body'; lastNo = no; };
  for (const l of body) {
    const t = l.text;
    if (l.image && !t) { if (cur) cur.images++; continue; }
    const q = RE.question.exec(t);
    if (q && (!cur || Number(q[1]) > lastNo)) {
      if (cur && Number(q[1]) !== lastNo + 1) cur.flags.push(flag('numbering_gap', `Raqamlashda tushib qolish: ${lastNo}-savoldan keyin ${q[1]}-savol keldi.`));
      open(Number(q[1]), q[2], l.no); if (l.image) cur.images++; continue;
    }
    if (!cur) { warnings.push(`${l.no}-qator savoldan oldin keldi va e‘tiborga olinmadi: "${t.slice(0, 60)}"`); continue; }
    if (l.image) cur.images++;
    const ex = RE.explanation.exec(t);
    if (ex) { cur.explanation = ex[1]; mode = 'explanation'; continue; }
    const an = RE.answer.exec(t);
    if (an) { if (cur.answerLine !== null) cur.flags.push(flag('multiple_answer_lines', 'Bir nechta "Javob:" qatori bor.')); cur.answerLine = an[1].trim(); mode = 'answer'; continue; }
    const op = RE.option.exec(t);
    if (op && mode !== 'explanation') {
      const want = LETTERS[cur.options.length];
      if (op[1].toUpperCase() === want || (cur.options.length > 0 && /^[A-Ja-j]$/.test(op[1]) && mode === 'option')) {
        if (op[1].toUpperCase() !== want) cur.flags.push(flag('option_letters', `Variant harflari tartibi buzilgan (kutilgan ${want}, topilgan ${op[1].toUpperCase()}).`));
        const marked = RE.marker.test(op[2]);
        cur.options.push({ text: op[2].replace(RE.marker, '').trim(), marked, bold: !!l.bold }); mode = 'option'; continue;
      }
    }
    // Davomi (qator o'tkazilgan matn)
    if (mode === 'body') cur.body += ' ' + t;
    else if (mode === 'option') { const o = cur.options.at(-1); if (RE.marker.test(t)) o.marked = true; o.text += ' ' + t.replace(RE.marker, '').trim(); }
    else if (mode === 'explanation') cur.explanation += ' ' + t;
    else cur.flags.push(flag('stray_text', `Noaniq matn: "${t.slice(0, 50)}"`));
  }

  // 3) Har bir savolni JSON shakliga keltirish
  const questions = [], meta = [];
  for (const r of raw) {
    const review = [...r.flags];
    const q = { body: r.body.trim() };
    if (ocr) review.push(flag('ocr_source', 'Matn OCR orqali olingan: xatolar bo‘lishi mumkin, diqqat bilan tekshiring.'));
    if (r.images) review.push(flag('image_detected', `Savolda rasm bor (${r.images} ta). Rasm import qilinmaydi: kerak bo‘lsa "image" turi va media.url/alt ni qo‘lda kiriting.`));
    if (q.body.length < 10) review.push(flag('short_body', 'Savol matni juda qisqa: to‘liq ajratilmagan bo‘lishi mumkin.'));
    if (r.explanation.trim()) q.explanation = r.explanation.trim();

    const opts = r.options;
    if (opts.length > 0 && opts.length < 2) review.push(flag('too_few_options', 'Faqat 1 ta variant topildi (kamida 2 kerak).'));
    if (opts.length > 10) review.push(flag('too_many_options', '10 tadan ortiq variant topildi.'));
    if (opts.some((o) => !o.text)) review.push(flag('empty_option', 'Bo‘sh variant bor (matn rasm bo‘lishi mumkin).'));

    // Javob nomzodlari: har manba alohida; zid bo'lsa tanlamaymiz.
    const cands = [];
    if (r.answerLine !== null) cands.push({ src: 'Javob qatori', idx: opts.length ? parseLetters(r.answerLine) : null, text: r.answerLine });
    const marked = opts.map((o, i) => (o.marked ? i : -1)).filter((i) => i >= 0);
    if (marked.length) cands.push({ src: 'belgi (*, ✓)', idx: marked });
    if (keyMap.has(r.number) && opts.length) cands.push({ src: '"Javoblar" jadvali', idx: keyMap.get(r.number) });
    const bold = opts.map((o, i) => (o.bold ? i : -1)).filter((i) => i >= 0);
    if (bold.length && bold.length < opts.length) cands.push({ src: 'qalin shrift', idx: bold });

    let answered = false;
    if (opts.length >= 2) {
      const sets = new Set(cands.map((c) => JSON.stringify(c.idx)));
      if (cands.length === 0) review.push(flag('missing_answer', 'To‘g‘ri javob hujjatda ko‘rsatilmagan.'));
      else if (sets.size > 1) review.push(flag('conflicting_answers', 'To‘g‘ri javob manbalari bir-biriga zid: ' + cands.map((c) => `${c.src} → ${c.idx.map((i) => LETTERS[i]).join(',') || '?'}`).join('; ')));
      else {
        const idx = cands[0].idx;
        if (!idx.length || idx.some((i) => i >= opts.length)) review.push(flag('answer_not_in_options', 'Ko‘rsatilgan javob harfi variantlar orasida yo‘q yoki o‘qib bo‘lmadi.'));
        else {
          answered = true;
          q.options = opts.map((o) => o.text);
          if (idx.length === 1) { q.type = 'single_choice'; q.correct = idx[0]; } else { q.type = 'multiple_choice'; q.correct = idx; }
          if (cands.length === 1 && cands[0].src === 'qalin shrift') review.push(flag('answer_from_bold', 'To‘g‘ri javob faqat qalin shrift asosida aniqlandi: tasdiqlang.'));
        }
      }
      if (!answered) { q.type = 'single_choice'; q.options = opts.map((o) => o.text); }
    } else if (opts.length === 0) {
      const a = r.answerLine?.trim();
      if (!a) { q.type = 'short_answer'; review.push(flag('missing_answer', 'Variantlar ham, javob ham topilmadi.')); }
      else if (TRUE_WORDS.test(a) || FALSE_WORDS.test(a)) { q.type = 'true_false'; q.correct = TRUE_WORDS.test(a); answered = true; }
      else if (/^-?\d+(?:[.,]\d+)?$/.test(a)) { q.type = 'numerical'; q.value = Number(a.replace(',', '.')); answered = true; review.push(flag('type_guessed', 'Tur taxmin qilindi (sonli javob). To‘g‘riligini tekshiring.')); }
      else { q.type = 'short_answer'; q.accepted = a.split(/\s*(?:;|\s\/\s)\s*/).filter(Boolean); answered = true; review.push(flag('type_guessed', 'Tur taxmin qilindi (qisqa javob). Batafsil javob (long_answer) bo‘lishi mumkin.')); }
    } else { q.type = 'single_choice'; q.options = opts.map((o) => o.text); }

    if (!answered) q.needs_answer = true;
    questions.push(q); meta.push({ number: r.number, line: r.line, review });
  }
  if (!questions.length) warnings.push('Hujjatdan birorta savol ajratib bo‘lmadi. Kutilgan shakl: "1. Savol", "A) variant", "Javob: B".');
  return { questions, meta, warnings };
}
