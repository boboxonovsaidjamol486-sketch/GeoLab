// Matnli PDF dan qatorlarni ajratish (unpdf = serverless uchun pdf.js). Faqat server ishlatadi.
// PDF'da "qator" tushunchasi yo'q: matn bo'laklari koordinata bilan keladi, biz ularni y bo'yicha qatorlarga yig'amiz.
// Skanerlangan PDF (rasm) matnsiz bo'ladi: uni "scanned" deb belgilaymiz va OCR kerak deymiz. Hech qachon "muvaffaqiyatli" deb yolg'on aytmaymiz.
import { getDocumentProxy } from 'unpdf';

export const MAX_PDF_PAGES = 200;
const MIN_CHARS_PER_PAGE = 25;      // bundan kam bo'lsa sahifa "matnsiz" hisoblanadi

// bytes: Uint8Array
// Qaytadi: { pages:[{n,chars,lines:[string]}], lines:[{text,page}], emptyPages:[n], scanned:boolean, warnings:[] }
export async function extractPdfLines(bytes) {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
  if (!head.includes('%PDF-')) throw new Error('pdf:not_pdf');
  let pdf;
  try { pdf = await getDocumentProxy(new Uint8Array(bytes)); } catch (e) {
    if (/password/i.test(String(e?.name) + String(e?.message))) throw new Error('pdf:encrypted');
    throw new Error('pdf:corrupt');
  }
  if (pdf.numPages > MAX_PDF_PAGES) throw new Error('pdf:too_many_pages');
  const pages = [], lines = [], emptyPages = [], warnings = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    const ls = [];
    let line = '', lastY = null, lastEnd = null;
    const flush = () => { const t = line.replace(/\s+/g, ' ').trim(); if (t) ls.push(t); line = ''; lastEnd = null; };
    for (const it of content.items) {
      if (typeof it.str !== 'string') continue;
      const y = it.transform[5], x = it.transform[4];
      if (lastY !== null && Math.abs(y - lastY) > Math.max(2, (it.height || 10) * 0.5)) flush();
      else if (lastEnd !== null && x - lastEnd > (it.height || 10) * 0.2 && !line.endsWith(' ') && !it.str.startsWith(' ')) line += ' ';
      line += it.str; lastY = y; lastEnd = x + (it.width || 0);
      if (it.hasEOL) { flush(); lastY = null; }
    }
    flush();
    const chars = ls.join('').length;
    pages.push({ n, chars, lines: ls });
    if (chars < MIN_CHARS_PER_PAGE) emptyPages.push(n);
    for (const text of ls) lines.push({ text, page: n });
  }
  const all = lines.map((l) => l.text).join('');
  const garbled = (all.match(/[�-]/g) ?? []).length;
  if (all.length && garbled / all.length > 0.05) warnings.push('PDF matnida o‘qib bo‘lmaydigan belgilar ko‘p (shrift kodlanishi buzilgan bo‘lishi mumkin). Natijani diqqat bilan tekshiring.');
  const scanned = emptyPages.length === pdf.numPages;
  if (!scanned && emptyPages.length) warnings.push(`${emptyPages.length} ta sahifada matn topilmadi (sahifalar: ${emptyPages.slice(0, 20).join(', ')}). Ular rasm/skaner bo‘lishi mumkin: ularning savollari ajratilmadi.`);
  return { pages, lines, emptyPages, scanned, warnings };
}
