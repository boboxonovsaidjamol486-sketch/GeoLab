// Import Edge Function'lariga murojaat (Phase 8). Brauzer bazaga SAVOL YOZMAYDI: hammasi server orqali,
// foydalanuvchi JWT si bilan. Bu yerda hech qanday maxfiy kalit yo'q (faqat public anon key va foydalanuvchi sessiyasi).
import { ENV } from '../config/env.js';
import { getSession } from './auth.js';

export class ImportApiError extends Error {
  constructor(code, message, details = {}) { super(message); this.name = 'ImportApiError'; this.code = code; this.details = details; }
}

export function createImportsApi({
  getToken = async () => (await getSession())?.access_token,
  fetchImpl = (...a) => fetch(...a),
  baseUrl = () => `${ENV.SUPABASE_URL}/functions/v1`,
  anonKey = () => ENV.SUPABASE_ANON_KEY,
} = {}) {
  async function call(fn, { query = '', body, contentType = 'application/json' }) {
    const token = await getToken();
    if (!token) throw new ImportApiError('unauthenticated', 'Avval tizimga kiring.');
    let res;
    try {
      res = await fetchImpl(`${baseUrl()}/${fn}${query}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, apikey: anonKey(), 'content-type': contentType }, body });
    } catch { throw new ImportApiError('network', 'Serverga ulanib bo‘lmadi. Internetni tekshiring.'); }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      const e = data?.error;
      throw new ImportApiError(e?.code ?? `http_${res.status}`, e?.message ?? `Server xatosi (${res.status}).`, e ?? {});
    }
    return data;
  }
  const json = (payload) => call('import-questions', { body: JSON.stringify(payload) });
  return {
    whoami: async () => (await json({ action: 'whoami' })).importer,
    // Faylni serverga yuboradi (DOCX/PDF). Server turini va mazmunini o'zi tekshiradi.
    parseDocument: (file, section) => call('parse-document', {
      query: `?section=${encodeURIComponent(section)}`, body: file,
      contentType: file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    preview: ({ section, document, filename, source }) => json({ action: 'preview', section, document, filename, source_format: source }),
    commit: ({ section, document, filename, source, confirmedValidCount, atomic }) =>
      json({ action: 'commit', section, document, filename, source_format: source, confirm: true, confirmed_valid_count: confirmedValidCount, atomic: !!atomic }),
  };
}
export const importsApi = createImportsApi();

export function mapImportError(err) {
  if (err instanceof ImportApiError) {
    if (err.code === 'ocr_required') return err.message;
    return err.message;
  }
  return 'Kutilmagan xato. Qayta urinib ko‘ring.';
}
