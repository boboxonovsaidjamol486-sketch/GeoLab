// parse-document: DOCX/PDF faylni qabul qiladi, savol qoralamalarini qaytaradi (bazaga HECH NARSA yozmaydi).
//   deps = { env, getUser, isImporter, fetchImpl? }
// So'rov: POST ?section=grade-8, tana = xom fayl baytlari, Content-Type = docx yoki pdf MIME, X-Filename (ixtiyoriy).
import { corsHeaders, json, fail, authenticate, readBody } from './http.js';
import { SECTION_SLUGS } from './modules/question-engine/schema.js';
import { extractDocxLines } from './docx-text.js';
import { extractPdfLines } from './pdf-text.js';
import { parseQuestionLines } from './document-parser.js';
import { ocrConfigured, runOcr } from './ocr.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const KINDS = { [DOCX_MIME]: 'docx', 'application/pdf': 'pdf' };

export function createParseHandler(deps) {
  return async function handle(req) {
    const cors = corsHeaders(deps.env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Faqat POST.', cors);

    const auth = await authenticate(req, deps, cors);
    if (auth.response) return auth.response;
    if (!(await deps.isImporter(auth.user.id))) return fail(403, 'forbidden', 'Sizda savollarni import qilish huquqi yo‘q.', cors);

    const section = new URL(req.url).searchParams.get('section');
    if (!SECTION_SLUGS.includes(section)) return fail(400, 'bad_section', 'Noma‘lum bo‘lim.', cors);
    const kind = KINDS[(req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()];
    if (!kind) return fail(415, 'unsupported_type', 'Faqat .docx va .pdf qabul qilinadi.', cors);

    const read = await readBody(req, MAX_FILE_BYTES);
    if (read.tooLarge) return fail(413, 'too_large', 'Fayl 10 MB dan katta.', cors);
    const bytes = read.bytes;
    // Fayl turi e'lon qilingan MIME ga emas, HAQIQIY mazmuniga (magic bytes) qarab tekshiriladi.
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    const isPdf = new TextDecoder('latin1').decode(bytes.slice(0, 1024)).includes('%PDF-');
    if ((kind === 'docx' && !isZip) || (kind === 'pdf' && !isPdf)) return fail(415, 'content_mismatch', 'Fayl mazmuni e‘lon qilingan turga mos emas.', cors);

    try {
      let lines, warnings = [], ocr = false, stats = {};
      if (kind === 'docx') {
        ({ lines, warnings } = extractDocxLines(bytes));
      } else {
        const pdf = await extractPdfLines(bytes);
        warnings = pdf.warnings;
        stats = { pages: pdf.pages.length, emptyPages: pdf.emptyPages };
        lines = pdf.lines;
        if (pdf.scanned) {
          if (!ocrConfigured(deps.env)) return fail(422, 'ocr_required', 'Bu skanerlangan PDF (matn qatlami yo‘q). Uni o‘qish uchun OCR kerak, lekin serverda OCR sozlanmagan. Matnli PDF/DOCX yuklang yoki savollarni JSON qiling.', cors, { ocrConfigured: false, ...stats });
          const o = await runOcr(bytes, { env: deps.env, numPages: pdf.pages.length, fetchImpl: deps.fetchImpl });
          if (!o.ok) return fail(422, o.code, o.message, cors, { ocrConfigured: true, ...stats });
          lines = o.lines; ocr = true;
          warnings = [...warnings, 'Matn OCR orqali olindi: har bir savol qo‘lda tekshirilishi shart.'];
        }
      }
      const parsed = parseQuestionLines(lines, { ocr });
      return json(200, {
        ok: true, format: kind, ocr,
        document: { version: 1, section, questions: parsed.questions }, meta: parsed.meta,
        warnings: [...warnings, ...parsed.warnings], stats: { ...stats, lines: lines.length, questions: parsed.questions.length },
      }, cors);
    } catch (e) {
      const code = /^(?:docx|pdf):(\w+)$/.exec(String(e?.message))?.[1];
      const msgs = { not_zip: 'Fayl .docx emas.', corrupt: 'Fayl buzilgan yoki o‘qib bo‘lmaydi.', no_document: 'Bu to‘g‘ri Word hujjat emas.', encrypted: 'PDF parol bilan himoyalangan.', too_many_pages: 'PDF 200 sahifadan oshmasin.', not_pdf: 'Fayl PDF emas.' };
      if (code && msgs[code]) return fail(422, `file_${code}`, msgs[code], cors);
      console.error('parse-document xatosi:', e?.message);
      return fail(500, 'parse_failed', 'Faylni qayta ishlashda xatolik.', cors);
    }
  };
}
