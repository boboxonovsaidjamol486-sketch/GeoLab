// DOCX (Office Open XML) dan matn qatorlarini ajratish. Faqat server (Edge Function) ishlatadi.
// DOCX = ZIP; asosiy matn word/document.xml da. Faqat shu fayl ochiladi (boshqa ZIP yozuvlari e'tiborsiz: zip-bomba himoyasi).
import { unzipSync } from 'fflate';

export const MAX_DOCX_XML_BYTES = 20 * 1024 * 1024;   // ochilgan document.xml chegarasi

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()]);

const P = /<w:p(?:\s[^>]*?)?(?<!\/)>([\s\S]*?)<\/w:p>/g;
const TR = /<w:tr(?:\s[^>]*?)?(?<!\/)>([\s\S]*?)<\/w:tr>/g;
const R = /<w:r(?:\s[^>]*?)?(?<!\/)>([\s\S]*?)<\/w:r>/g;
const TOKEN = /<w:t(?:\s[^>]*?)?>([^<]*)<\/w:t>|<w:tab\s*\/>|<w:(?:br|cr)\b[^>]*\/>/g;
const BOLD = /<w:b(?:\s([^>]*?))?\/?>/;

function runIsBold(runXml) {
  const rpr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(runXml)?.[1] ?? '';
  const m = BOLD.exec(rpr);
  return !!m && !/w:val="(?:0|false|off)"/i.test(m[1] ?? '');
}

// Bitta paragraf: { text, bold (barcha ko'rinadigan belgilar qalin), image }
function paragraph(xml) {
  let text = '', boldChars = 0, chars = 0;
  for (const r of xml.matchAll(R)) {
    const bold = runIsBold(r[1]);
    for (const t of r[1].matchAll(TOKEN)) {
      const piece = t[1] !== undefined ? decode(t[1]) : t[0].startsWith('<w:tab') ? ' ' : '\n';
      text += piece;
      const n = piece.replace(/\s/g, '').length;
      chars += n; if (bold) boldChars += n;
    }
  }
  return { text, bold: chars > 0 && boldChars === chars, image: /<w:(?:drawing|pict|object)\b/.test(xml) };
}

// bytes: Uint8Array. Qaytadi: { lines:[{text,bold,image}], warnings:[] } yoki Error('docx:...')
export function extractDocxLines(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('docx:not_zip');
  let files;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' && f.originalSize <= MAX_DOCX_XML_BYTES });
  } catch { throw new Error('docx:corrupt'); }
  const doc = files['word/document.xml'];
  if (!doc) throw new Error('docx:no_document');
  const xml = new TextDecoder('utf-8').decode(doc);
  const body = xml.replace(/<w:sdtPr>[\s\S]*?<\/w:sdtPr>/g, '');
  const warnings = [];
  const lines = [];
  let i = 0;
  // Jadval qatori (<w:tr>) bitta qator bo'ladi: "1 | B" kabi javoblar jadvali shunda o'qiladi. Qolgan paragraflar alohida qator.
  const pieces = [...body.matchAll(new RegExp(`${TR.source}|${P.source}`, 'g'))];
  for (const m of pieces) {
    if (m[0].startsWith('<w:tr')) {
      const cells = [...m[1].matchAll(P)].map((p) => paragraph(p[1]));
      lines.push({ text: cells.map((c) => c.text.trim()).filter(Boolean).join(' '), bold: false, image: cells.some((c) => c.image) });
    } else lines.push(paragraph(m[2]));
    i++;
  }
  const autoNum = (body.match(/<w:numPr>/g) ?? []).length;
  if (autoNum) warnings.push(`Hujjatda Word'ning avtomatik raqamlashi ishlatilgan (${autoNum} ta band). Bunday raqam/harflar matnda yo‘q, shuning uchun savol va variantlar noto‘g‘ri ajralishi mumkin. Matnli raqamlash (1., A)) ishlating.`);
  if (!i) warnings.push('Hujjatda matn topilmadi.');
  return { lines, warnings };
}
