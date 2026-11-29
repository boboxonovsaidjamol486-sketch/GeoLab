// import-questions: JSON hujjatni tekshiradi (preview) va tasdiqdan keyin bazaga yozadi (commit).
// Platformadan mustaqil: bog'liqliklar (deps) tashqaridan beriladi => Node testlari soxta deps bilan ishlaydi.
//   deps = { env, getUser(token), isImporter(userId), listTopics(section), findExistingHashes(section, hashes), importRpc(args) }
import { analyzeDocument, STATUS, MAX_JSON_BYTES } from './modules/import/pipeline.js';
import { SECTION_SLUGS } from './modules/question-engine/schema.js';
import { corsHeaders, json, fail, authenticate, readBody } from './http.js';

const SOURCES = ['json', 'docx', 'pdf'];

export function createImportHandler(deps) {
  return async function handle(req) {
    const cors = corsHeaders(deps.env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Faqat POST.', cors);

    const auth = await authenticate(req, deps, cors);
    if (auth.response) return auth.response;
    const userId = auth.user.id;
    const importer = await deps.isImporter(userId);

    const read = await readBody(req, MAX_JSON_BYTES + 1024);
    if (read.tooLarge) return fail(413, 'too_large', 'So‘rov juda katta (5 MB gacha).', cors);
    let body;
    try { body = JSON.parse(new TextDecoder().decode(read.bytes)); } catch { return fail(400, 'bad_json', 'So‘rov JSON emas.', cors); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'bad_request', 'So‘rov JSON obyekt bo‘lsin.', cors);

    if (body.action === 'whoami') return json(200, { ok: true, importer }, cors);   // oddiy foydalanuvchi ham so'ray oladi (menyu uchun)
    if (!importer) return fail(403, 'forbidden', 'Sizda savollarni import qilish huquqi yo‘q.', cors);
    if (body.action !== 'preview' && body.action !== 'commit') return fail(400, 'bad_action', '"action": preview | commit.', cors);

    const { section, document: doc, filename } = body;
    const source = body.source_format ?? 'json';
    if (!SECTION_SLUGS.includes(section)) return fail(400, 'bad_section', 'Noma‘lum bo‘lim.', cors);
    if (!SOURCES.includes(source)) return fail(400, 'bad_source', 'Noma‘lum manba turi.', cors);

    // Server tomonida QAYTA tekshiruv: brauzer natijasiga ishonilmaydi.
    const analysis = await analyzeDocument(doc, {
      expectedSection: section,
      knownTopics: new Set(await deps.listTopics(section)),
      loadExistingHashes: (hashes) => deps.findExistingHashes(section, hashes),
    });
    if (analysis.fileErrors.length) return fail(422, 'invalid_file', analysis.fileErrors[0], cors, { fileErrors: analysis.fileErrors });

    const summary = analysis.items.map(({ index, status, errors, duplicateOf }) => ({ index, status, errors, duplicateOf }));
    if (body.action === 'preview') return json(200, { ok: true, mode: 'preview', section, counts: analysis.counts, items: summary }, cors);

    // ---- commit: aniq tasdiq shart ----
    const valid = analysis.items.filter((i) => i.status === STATUS.VALID);
    if (body.confirm !== true) return fail(400, 'confirmation_required', 'Import tasdiqlanmagan (confirm: true kerak).', cors);
    if (body.confirmed_valid_count !== valid.length)
      return fail(409, 'preview_changed', `Siz ko‘rgan preview'da ${body.confirmed_valid_count} ta yaroqli savol edi, hozir ${valid.length} ta. Qayta tekshiring.`, cors, { counts: analysis.counts });
    if (!valid.length) return fail(422, 'nothing_to_import', 'Import qilinadigan yaroqli savol yo‘q.', cors, { counts: analysis.counts });

    const { data, error } = await deps.importRpc({
      p_user: userId, p_section: section,
      p_questions: valid.map((i) => ({ index: i.index, content_hash: i.contentHash, question: i.question })),
      p_options: { filename: typeof filename === 'string' ? filename.slice(0, 200) : null, source_format: source, atomic: body.atomic === true },
    });
    if (error) {
      console.error('import_questions xatosi:', error.message);   // tafsilot faqat logda; foydalanuvchiga umumiy matn
      if (String(error.message).includes('geo:not_importer')) return fail(403, 'forbidden', 'Sizda savollarni import qilish huquqi yo‘q.', cors);
      return fail(500, 'import_failed', 'Import bajarilmadi. Bazaga hech narsa yozilmagan bo‘lishi mumkin; qayta urinib ko‘ring.', cors);
    }
    // Hisobot: bazadan kelgan natija + bazaga yuborilmagan savollar (sabab bilan).
    const skipped = analysis.items.filter((i) => i.status !== STATUS.VALID).map(({ index, status, errors }) => ({ index, status: 'skipped', skip_reason: status, reason: errors[0] ?? null }));
    const items = [...data.items, ...skipped].sort((a, b) => a.index - b.index);
    return json(200, { ok: true, mode: 'commit', section, report: { ...data, items, skipped: skipped.length, analysis: analysis.counts } }, cors);
  };
}
