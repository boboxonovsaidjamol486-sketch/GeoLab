// OCR arxitekturasi. Maxfiy kalit FAQAT Edge Function secret'ida (OCR_API_KEY); brauzerga hech qachon berilmaydi.
//
// Provayder sozlanmagan bo'lsa OCR "ishlamaydi" va aniq shunday deb aytiladi (ocr_not_configured).
// Yoqish:  supabase secrets set OCR_PROVIDER=google-vision OCR_API_KEY=...   (docs/IMPORT.md)
//
// DIQQAT: google-vision adapteri haqiqiy Google xizmatiga qarshi SINALMAGAN (kalit yo'q edi). U soxta (mock) javoblar bilan
// tekshirilgan: so'rov shakli va javobni o'qish. Haqiqiy kalit bilan birinchi sinov docs/IMPORT.md dagi ro'yxat bo'yicha qo'lda qilinadi.
export const OCR_PAGES_PER_REQUEST = 5;   // Google files:annotate bir so'rovda ko'pi bilan 5 sahifa

export const ocrConfigured = (env) => env?.OCR_PROVIDER === 'google-vision' && !!env?.OCR_API_KEY;

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

// Qaytadi: { ok:true, lines:[{text,page}] } | { ok:false, code, message }
export async function runOcr(bytes, { env, numPages, fetchImpl = fetch }) {
  if (!ocrConfigured(env)) return { ok: false, code: 'ocr_not_configured', message: 'OCR sozlanmagan: skanerlangan PDF o‘qilmaydi.' };
  const maxPages = Number(env.OCR_MAX_PAGES) || 20;
  if (numPages > maxPages) return { ok: false, code: 'ocr_too_large', message: `OCR uchun PDF ${maxPages} sahifadan oshmasin (hozir ${numPages}).` };
  const content = b64(bytes);
  const lines = [];
  for (let from = 1; from <= numPages; from += OCR_PAGES_PER_REQUEST) {
    const pages = Array.from({ length: Math.min(OCR_PAGES_PER_REQUEST, numPages - from + 1) }, (_, i) => from + i);
    let res;
    try {
      res = await fetchImpl(`https://vision.googleapis.com/v1/files:annotate?key=${encodeURIComponent(env.OCR_API_KEY)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ requests: [{ inputConfig: { content, mimeType: 'application/pdf' }, features: [{ type: 'DOCUMENT_TEXT_DETECTION' }], pages, imageContext: { languageHints: ['uz', 'ru', 'en'] } }] }),
      });
    } catch { return { ok: false, code: 'ocr_failed', message: 'OCR xizmatiga ulanib bo‘lmadi.' }; }
    if (!res.ok) return { ok: false, code: 'ocr_failed', message: `OCR xizmati xato qaytardi (HTTP ${res.status}).` };   // javob matni (kalit bo'lishi mumkin) logga/foydalanuvchiga chiqarilmaydi
    const data = await res.json().catch(() => null);
    const out = data?.responses?.[0];
    if (!out || out.error) return { ok: false, code: 'ocr_failed', message: 'OCR xizmati javobni o‘qiy olmadi.' };
    (out.responses ?? []).forEach((r, i) => {
      const text = r?.fullTextAnnotation?.text ?? '';
      for (const t of text.split('\n')) if (t.trim()) lines.push({ text: t, page: pages[i] });
    });
  }
  if (!lines.length) return { ok: false, code: 'ocr_empty', message: 'OCR hech qanday matn topmadi.' };
  return { ok: true, lines };
}
